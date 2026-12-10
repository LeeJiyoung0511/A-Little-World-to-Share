import { useT } from '../data/texts';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, MapControls } from '@react-three/drei';
import * as THREE from 'three';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { useData, useSeason } from '../data/context';
import { appStore, openModal, settingsStore, useStore } from '../data/store';
import { contentsByPlace, isRecorded } from '../data/derive';
import type { Place } from '../data/types';
import { LAND_H, MOUNTAINS, SEA_Y, loadProvinces, pointInProvince, project, provinceGeometry, provinceOutline, seeded, type Province } from './geo';
import { paper, woodFloor } from '../three/textures';
import { StationBuilding } from '../three/StationBuilding';
import { TigerModel } from '../three/Tiger';
import { SpeechBubble } from '../three/SpeechBubble';
import { Particles } from '../three/Particles';
import { FallingLeaves } from '../three/FallingLeaves';
import { toSeasonKey } from '../three/seasonProps';
import { GRASS, SeasonGrass } from './Grass';

/** 라벨 DOM 은 화면 전환 시에도 남아있는 별도 레이어에 렌더 (Canvas 언마운트 순서 문제 방지) */
const labelLayer = { get current() { return document.getElementById('map-labels') as HTMLElement; } };
export const HOME_VIEW = { position: new THREE.Vector3(-1.2, 24, 19), target: new THREE.Vector3(-2.2, 0, 1.2) };
const CLUSTER_DIST = 24;

export interface MapApi { flyTo: (pos: THREE.Vector3, target: THREE.Vector3) => void; home: () => void; zoom: (f: number) => void }

export function MapScene({ filter, onEnterStation, apiRef }: { filter: string; onEnterStation: () => void; apiRef: React.MutableRefObject<MapApi | null> }) {
  const quality = useStore(settingsStore, (s) => s.quality);
  return (
    <Canvas
      shadows={quality === 'high'}
      dpr={quality === 'high' ? [1, 2] : [1, 1.25]}
      camera={{ fov: 38, near: .1, far: 400, position: HOME_VIEW.position.toArray() }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      aria-label="대한민국 여행 지도 3D 디오라마"
    >
      <Suspense fallback={null}>
        <World filter={filter} onEnterStation={onEnterStation} apiRef={apiRef} />
      </Suspense>
    </Canvas>
  );
}

function World({ filter, onEnterStation, apiRef }: { filter: string; onEnterStation: () => void; apiRef: React.MutableRefObject<MapApi | null> }) {
  const data = useData();
  const { season, event } = useSeason();
  const particles = useStore(settingsStore, (s) => s.particles);
  const quality = useStore(settingsStore, (s) => s.quality);
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  const [provinces, setProvinces] = useState<Province[] | null>(null);
  useEffect(() => { loadProvinces().then(setProvinces); }, []);
  const { scene } = useThree();
  useEffect(() => { scene.background = new THREE.Color(season.sky); scene.fog = new THREE.Fog(season.sky, 55, 110); }, [season, scene]);

  const winter = season.id === 'winter';
  const christmas = event?.id === 'christmas';
  const byPlace = useMemo(() => contentsByPlace(data), [data]);
  const visiblePlaces = useMemo(() => data.places.filter((p) => {
    if (!data.site.showDraftPins && !isRecorded(p)) return false;
    if (filter === 'all') return true;
    return (byPlace.get(p.id) ?? []).some((c) => c.category === filter);
  }), [data, filter, byPlace]);
  const activeRegions = useMemo(() => new Set(data.places.filter(isRecorded).map((p) => p.regionCode)), [data]);
  const b = data.site.exhibitionBuilding;
  const stationPos = project(b.lng, b.lat);

  return (
    <>
      <CameraRig apiRef={apiRef} />
      <hemisphereLight args={['#fff6e6', '#b9a689', .85]} />
      <directionalLight
        position={[-18, 30, 14]} intensity={1.8} color={season.sun} castShadow={quality === 'high'}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={24} shadow-camera-bottom={-24} shadow-bias={-.0005} shadow-normalBias={.04}
      />
      <ambientLight intensity={.25} />
      <Desk />
      <Sea />
      {provinces && <Land provinces={provinces} active={activeRegions} seasonLand={GRASS[toSeasonKey(season.id)].land} paleLand={GRASS[toSeasonKey(season.id)].landPale} winter={winter} />}
      {provinces && <SeasonGrass provinces={provinces} active={activeRegions} season={toSeasonKey(season.id)} dense={quality === 'high'} reduced={reduced} />}
      <Clouds reduced={reduced} />
      <group position={[stationPos[0], SEA_Y, stationPos[1]]}>
        <ExhibitionHall onEnter={onEnterStation} christmas={christmas} winter={winter} />
      </group>
      {provinces && <Pins places={visiblePlaces} provinces={provinces} byPlace={byPlace} />}
      <DeskProps winter={winter} christmas={christmas} reduced={reduced} />
      {particles && season.particle !== 'leaf' && <Particles kind={season.particle} count={quality === 'high' ? 380 : 160} box={[46, 16, 40]} center={[0, 8, 0]} size={season.particle === 'snow' ? .2 : .28} speed={reduced ? .4 : 1} />}
      {particles && season.particle === 'leaf' && <FallingLeaves count={quality === 'high' ? 200 : 90} box={[44, 14, 38]} center={[0, 7, 0]} size={.2} speed={reduced ? .4 : 1} />}
    </>
  );
}

/** 카메라: 이동/확대 + 경계 제한 + 부드러운 비행 + 전시회 복귀 시 위치 복원 */
function CameraRig({ apiRef }: { apiRef: React.MutableRefObject<MapApi | null> }) {
  const controls = useRef<MapControlsImpl>(null!);
  const { camera } = useThree();
  const fly = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null);
  const lastTarget = useRef(HOME_VIEW.target.clone());
  useEffect(() => {
    const saved = appStore.get().mapView;
    if (saved) { camera.position.set(...saved.position); controls.current.target.set(...saved.target); }
    else { camera.position.copy(HOME_VIEW.position); controls.current.target.copy(HOME_VIEW.target); }
    controls.current.update();
    apiRef.current = {
      flyTo: (p, t) => { fly.current = { p: p.clone(), t: t.clone() }; },
      home: () => { fly.current = { p: HOME_VIEW.position.clone(), t: HOME_VIEW.target.clone() }; },
      zoom: (f) => {
        const c = controls.current; const dir = camera.position.clone().sub(c.target);
        const len = THREE.MathUtils.clamp(dir.length() * f, 7, 48);
        fly.current = { p: c.target.clone().add(dir.setLength(len)), t: c.target.clone() };
      },
    };
    const onFly = (e: Event) => { const d = (e as CustomEvent).detail; fly.current = { p: d.p, t: d.t }; };
    window.addEventListener('map-fly', onFly);
    return () => {
      window.removeEventListener('map-fly', onFly);
      appStore.set({ mapView: { position: camera.position.toArray() as [number, number, number], target: lastTarget.current.toArray() as [number, number, number] } });
    };
  }, []);
  useFrame((_, dt) => {
    const c = controls.current; if (!c) return;
    if (fly.current) {
      const k = 1 - Math.pow(.002, dt);
      camera.position.lerp(fly.current.p, k); c.target.lerp(fly.current.t, k);
      if (camera.position.distanceTo(fly.current.p) < .05) fly.current = null;
      c.update();
    }
    // 이동 범위 제한
    lastTarget.current.copy(c.target);
    const t = c.target; const cx = THREE.MathUtils.clamp(t.x, -15, 15), cz = THREE.MathUtils.clamp(t.z, -13, 13);
    if (cx !== t.x || cz !== t.z) { const d = new THREE.Vector3(cx - t.x, 0, cz - t.z); t.add(d); camera.position.add(d); }
  });
  return (
    <MapControls
      ref={controls as any} makeDefault enableDamping dampingFactor={.12} screenSpacePanning={false}
      minDistance={7} maxDistance={48} maxPolarAngle={Math.PI * .36} minPolarAngle={Math.PI * .06}
      minAzimuthAngle={-Math.PI * .3} maxAzimuthAngle={Math.PI * .3} zoomSpeed={.8}
      onStart={() => { fly.current = null; }}
    />
  );
}

function Desk() {
  const wood = useMemo(() => woodFloor([3, 3]), []);
  const pap = useMemo(() => paper(), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-.32} receiveShadow><planeGeometry args={[140, 140]} /><meshStandardMaterial map={wood} color="#c9a585" roughness={.8} /></mesh>
      {/* 종이 지도 시트 (바다 아래 테두리) */}
      <mesh rotation-x={-Math.PI / 2} position-y={-.24} receiveShadow><planeGeometry args={[42, 38]} /><meshStandardMaterial map={pap} color="#efe3c9" roughness={1} /></mesh>
      <mesh position={[0, -.14, 0]} receiveShadow castShadow><boxGeometry args={[39, .2, 35]} /><meshStandardMaterial color="#d9c6a2" roughness={1} /></mesh>
    </group>
  );
}

function Sea() {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#9fc6c8', roughness: .55, metalness: 0, transparent: true, opacity: .96 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 }; (m as any).userData.shader = sh;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float w = sin(vW.x*1.7 + uTime*.6 + sin(vW.z*1.3+uTime*.4)*1.5) * sin(vW.z*2.1 - uTime*.5);
          diffuseColor.rgb += smoothstep(.82,.98,w) * .12;
          float edge = smoothstep(16.0, 19.0, max(abs(vW.x), abs(vW.z)*1.12));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84,.9,.86), edge*.6);`);
    };
    return m;
  }, []);
  useFrame((s) => { const sh = (mat as any).userData.shader; if (sh) sh.uniforms.uTime.value = s.clock.elapsedTime; });
  return <mesh rotation-x={-Math.PI / 2} position-y={SEA_Y} receiveShadow material={mat}><planeGeometry args={[38, 34]} /></mesh>;
}

function Land({ provinces, active, seasonLand, paleLand, winter }: { provinces: Province[]; active: Set<string>; seasonLand: string; paleLand: string; winter: boolean }) {
  const pap = useMemo(() => paper(), []);
  const items = useMemo(() => provinces.map((p) => ({ p, geo: provinceGeometry(p, LAND_H), line: provinceOutline(p, LAND_H + .05) })), [provinces]);
  const side = useMemo(() => new THREE.MeshStandardMaterial({ map: pap, color: '#efe0c4', roughness: 1 }), [pap]);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <group>
      {items.map(({ p, geo, line }) => {
        const on = active.has(p.code);
        const top = new THREE.Color(on ? seasonLand : paleLand);
        if (hover === p.code) top.lerp(new THREE.Color('#fff3d0'), .25);
        return (
          <group key={p.code}>
            <mesh geometry={geo} castShadow receiveShadow material={[new THREE.MeshStandardMaterial({ color: top, roughness: .95 }), side]}
              onPointerOver={(e) => { e.stopPropagation(); setHover(p.code); }} onPointerOut={() => setHover((h) => (h === p.code ? null : h))} />
            <lineSegments geometry={line}><lineBasicMaterial color={on ? '#7d9a6c' : '#c9c8b4'} transparent opacity={.7} /></lineSegments>
          </group>
        );
      })}
      {hover && (() => { const p = provinces.find((x) => x.code === hover)!; return (
        <Html portal={labelLayer as any} position={[p.centroid[0], LAND_H + .6, p.centroid[1]]} center style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
          <div className="region-tag">{p.name}{active.has(p.code) ? '' : <small> · 아직 콘텐츠가 등록되지 않은 지역</small>}</div>
        </Html>); })()}
    </group>
  );
}

function Clouds({ reduced }: { reduced: boolean }) {
  const g = useRef<THREE.Group>(null!);
  const clouds = useMemo(() => [[11, -11], [15, -3], [-15, -10], [14, 8], [-2, 15], [6, 14], [-16, 1]].map(([x, z], i) => ({ x, z, y: 3.4 + (i % 3) * .7, s: .5 + (i % 4) * .15, sp: .1 + (i % 3) * .05 })), []);
  useFrame((_, dt) => {
    if (reduced) return;
    g.current.children.forEach((c, i) => { c.position.x += clouds[i].sp * dt; if (c.position.x > 21) c.position.x = -21; });
  });
  return (
    <group ref={g}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, .7], [.6, -.1, .1, .5], [-.6, -.12, 0, .5], [.25, .25, -.1, .5]].map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]}><sphereGeometry args={[r, 14, 10]} /><meshStandardMaterial color="#ffffff" transparent opacity={.72} roughness={1} depthWrite={false} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function ExhibitionHall({ onEnter, christmas, winter }: { onEnter: () => void; christmas: boolean; winter: boolean }) {
  const t = useT();
  const [hover, setHover] = useState(false);
  useEffect(() => { document.body.style.cursor = hover ? 'pointer' : ''; return () => { document.body.style.cursor = ''; }; }, [hover]);
  return (
    <group onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; onEnter(); }} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
      <StationBuilding christmas={christmas} winter={winter} hovered={hover} />
      <Html portal={labelLayer as any} position={[0, 2.85, 0]} center zIndexRange={[20, 0]}>
        <button className={'hall-label' + (hover ? ' on' : '')} onClick={onEnter}>
          <span className="hall-ico" aria-hidden>🚉</span>
          <span><b>{t('map.hall.title')}</b><small>{t('map.hall.sub')}</small></span>
        </button>
      </Html>
    </group>
  );
}

/** 장소 핀 + 지역 군집 */
function Pins({ places, provinces, byPlace }: { places: Place[]; provinces: Province[]; byPlace: Map<string, any[]> }) {
  const { camera, controls } = useThree() as any;
  const [far, setFar] = useState(true);
  const [close, setClose] = useState(false);
  useFrame(() => {
    const d = controls ? camera.position.distanceTo(controls.target) : 30;
    const f = d > CLUSTER_DIST; if (f !== far) setFar(f);
    const c = d < 12; if (c !== close) setClose(c);
  });
  const clusters = useMemo(() => {
    const m = new Map<string, Place[]>();
    for (const p of places) { if (!m.has(p.regionCode)) m.set(p.regionCode, []); m.get(p.regionCode)!.push(p); }
    const base = [...m.entries()].map(([code, ps]) => {
      const x = ps.reduce((s, p) => s + project(p.lng, p.lat)[0], 0) / ps.length;
      const z = ps.reduce((s, p) => s + project(p.lng, p.lat)[1], 0) / ps.length;
      const prov = provinces.find((pp) => pp.code === code);
      return { code, name: prov?.name ?? ps[0].region, x, z, places: ps, recorded: ps.filter(isRecorded).length };
    });
    // 화면에서 겹치는 가까운 군집(예: 인천·서울·경기)은 하나로 합침
    const SHORT: Record<string, string> = { 충청북도: '충북', 충청남도: '충남', 전라북도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남', 경기도: '경기', 강원도: '강원' };
    const short = (n: string) => SHORT[n] ?? n.replace(/(특별자치도|특별자치시|광역시|특별시)$/, '');
    const merged: typeof base = [];
    for (const c of base.sort((a, b) => b.places.length - a.places.length)) {
      const m = merged.find((o) => Math.hypot(o.x - c.x, o.z - c.z) < 2.2);
      if (!m) { merged.push({ ...c, name: short(c.name) }); continue; }
      const n = m.places.length + c.places.length;
      m.x = (m.x * m.places.length + c.x * c.places.length) / n; m.z = (m.z * m.places.length + c.z * c.places.length) / n;
      m.places = [...m.places, ...c.places]; m.recorded += c.recorded; m.name += '·' + short(c.name); m.code += '+' + c.code;
    }
    return merged;
  }, [places, provinces]);
  if (far) {
    return (
      <group>
        {clusters.map((c) => (
          <group key={c.code} position={[c.x, LAND_H, c.z]}>
            <PinMesh recorded={c.recorded > 0} scale={1.25} />
            <Html portal={labelLayer as any} position={[0, 1.65, 0]} center zIndexRange={[30, 0]}>
              <button className={'cluster' + (c.recorded ? '' : ' pending')} onClick={() => {
                const t = new THREE.Vector3(c.x, 0, c.z);
                window.dispatchEvent(new CustomEvent('map-fly', { detail: { p: t.clone().add(new THREE.Vector3(0, 13, 10)), t } }));
              }}>
                <b>{c.places.length}</b><span>{c.name}</span>
              </button>
            </Html>
          </group>
        ))}
      </group>
    );
  }
  return (
    <group>
      {places.map((p) => <Pin key={p.id} place={p} count={(byPlace.get(p.id) ?? []).length} showLabel={close} />)}
    </group>
  );
}

function Pin({ place, count, showLabel }: { place: Place; count: number; showLabel: boolean }) {
  const [x, z] = project(place.lng, place.lat);
  const [hover, setHover] = useState(false);
  const rec = isRecorded(place);
  const open = (e?: ThreeEvent<MouseEvent>) => { e?.stopPropagation(); if (e && e.delta > 6) return; openModal({ type: 'place', placeId: place.id }); };
  return (
    <group position={[x, LAND_H, z]} onClick={open} onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}>
      <PinMesh recorded={rec} scale={hover ? 1.15 : .85} />
      {(showLabel || hover) && <Html portal={labelLayer as any} position={[0, 1.4, 0]} center zIndexRange={[30, 0]}>
        <button className={'pin-label' + (rec ? '' : ' pending') + (hover ? ' on' : '')} onClick={() => open()} title={place.name}>
          {rec ? '📷' : '…'} {shortName(place.name)}{count > 1 ? <em>{count}</em> : null}
        </button>
      </Html>}
    </group>
  );
}
const shortName = (n: string) => n.replace(/\s*\(.*\)\s*/, '');

function PinMesh({ recorded, scale = 1 }: { recorded: boolean; scale?: number }) {
  const ref = useRef<THREE.Group>(null!);
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  useFrame((s) => { if (!reduced) ref.current.position.y = Math.sin(s.clock.elapsedTime * 2 + ref.current.id) * .05; });
  const color = recorded ? '#e3a94f' : '#fdf8ec';
  return (
    <group scale={scale}>
      <group ref={ref}>
        <mesh position={[0, .95, 0]} castShadow><sphereGeometry args={[.28, 20, 14]} /><meshStandardMaterial color={color} roughness={.4} metalness={recorded ? .2 : 0} transparent={!recorded} opacity={recorded ? 1 : .8} /></mesh>
        <mesh position={[0, .62, 0]} rotation-x={Math.PI} castShadow><coneGeometry args={[.24, .55, 18]} /><meshStandardMaterial color={color} roughness={.4} transparent={!recorded} opacity={recorded ? 1 : .8} /></mesh>
        <mesh position={[0, .96, .2]}><circleGeometry args={[.15, 18]} /><meshStandardMaterial color={recorded ? '#fffaf0' : '#d9d2bf'} emissive={recorded ? '#fff1c8' : '#000'} emissiveIntensity={.4} /></mesh>
        {recorded && <pointLight position={[0, 1.2, 0]} color="#ffd38a" intensity={.6} distance={2.2} />}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={.02}><ringGeometry args={[.12, .2, 20]} /><meshBasicMaterial color={recorded ? '#c98d3b' : '#a9a58f'} transparent opacity={.55} /></mesh>
    </group>
  );
}

/** 책상 위 소품: 여행 수첩, 나침반, 카메라, 탐험가 호랑이 */
function DeskProps({ winter, christmas, reduced }: { winter: boolean; christmas: boolean; reduced: boolean }) {
  const data = useData(); const { season } = useSeason(); void christmas;
  const pap = useMemo(() => paper(), []);
  const journal = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 360; const g = c.getContext('2d')!;
    g.drawImage(pap.image as HTMLCanvasElement, 0, 0, 512, 360);
    g.fillStyle = '#6b5442'; g.font = 'italic 700 38px "Gowun Batang", serif'; g.fillText('Travel Journal', 290, 60);
    g.strokeStyle = 'rgba(107,84,66,.35)'; g.lineWidth = 2;
    for (let y = 100; y < 340; y += 34) { g.beginPath(); g.moveTo(276, y); g.lineTo(490, y); g.stroke(); }
    g.fillStyle = '#a8b5a0'; g.fillRect(30, 50, 200, 140); g.fillStyle = '#e8c58a'; g.fillRect(50, 210, 170, 120);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(254, 0, 4, 360);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [pap]);
  const walk = useRef(0);
  return (
    <group>
      {/* 여행 수첩 */}
      <group position={[-15.5, -.02, 14.5]} rotation-y={.25}>
        <mesh castShadow receiveShadow><boxGeometry args={[7.4, .3, 5.2]} /><meshStandardMaterial color="#8a5e3f" roughness={.7} /></mesh>
        <mesh position={[0, .17, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[7, 4.9]} /><meshStandardMaterial map={journal} roughness={1} /></mesh>
      </group>
      {/* 나침반 */}
      <group position={[16.5, SEA_Y + .17, 13]}>
        <mesh castShadow><cylinderGeometry args={[1.3, 1.3, .3, 32]} /><meshStandardMaterial color="#c99b55" metalness={.6} roughness={.35} /></mesh>
        <mesh position={[0, .16, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.1, 32]} /><meshStandardMaterial color="#f6eedc" /></mesh>
        <mesh position={[0, .2, 0]} rotation-y={.3}><boxGeometry args={[.12, .04, 1.7]} /><meshStandardMaterial color="#c8453f" /></mesh>
      </group>
      {/* 카메라 */}
      <group position={[19.5, SEA_Y + .78, -6]} rotation-y={-.6}>
        <mesh castShadow><boxGeometry args={[2.6, 1.5, 1]} /><meshStandardMaterial color="#3e3a36" roughness={.5} /></mesh>
        <mesh position={[0, 0, .7]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[.5, .55, .6, 24]} /><meshStandardMaterial color="#2c2a28" /></mesh>
        <mesh position={[0, 0, 1.01]} rotation-x={Math.PI / 2}><cylinderGeometry args={[.38, .38, .02, 24]} /><meshStandardMaterial color="#9fc6d0" metalness={.3} roughness={.1} /></mesh>
        <mesh position={[.9, .85, 0]}><boxGeometry args={[.5, .2, .5]} /><meshStandardMaterial color="#c99b55" metalness={.6} roughness={.3} /></mesh>
      </group>
      {/* 탐험가 호랑이 (안내 마스코트) */}
      <mesh position={[8.3, SEA_Y + .05, 5.2]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.45, .4, 9]} /><meshStandardMaterial color="#efe0c4" roughness={1} flatShading /></mesh>
      <mesh position={[8.3, SEA_Y + .27, 5.2]} receiveShadow><cylinderGeometry args={[1.2, 1.25, .06, 9]} /><meshStandardMaterial color={winter ? '#e9efe8' : '#a7c08d'} roughness={1} flatShading /></mesh>
      <group position={[8.3, SEA_Y + .3, 5.2]} rotation-y={-.35}>
        <TigerModel url={data.site.mascotModels?.[season.id] || undefined} height={2.4} talk={data.site.mascotModels?.talk ?? [0.2, 4.4]} walking={walk} outfit={season.id} reducedMotion={reduced} wave />
      </group>
      <SpeechBubble lines={data.profile.mapTigerLines ?? []} order="sequence" position={[7.6, SEA_Y + 3.35, 5.2]} distanceFactor={null} maxDist={80} className="map" />
    </group>
  );
}
