import { useT } from '../data/texts';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, MapControls } from '@react-three/drei';
import * as THREE from 'three';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { useData, useSeason } from '../data/context';
import { appStore, focusRegion, openModal, settingsStore, useStore } from '../data/store';
import { contentsByPlace, hasVideo, isPublished, isRecorded } from '../data/derive';
import type { Content, Place } from '../data/types';
import { LAND_H, SEA_Y, type Sgg, pointInRing, loadKoreaMap, polylineSegments, project, provinceGeometry, provinceOutline, sggAt, sggTopGeometry, type KoreaMap } from './geo';
import { paper, woodFloor } from '../three/textures';
import { StationBuilding } from '../three/StationBuilding';
import { TigerModel } from '../three/Tiger';
import { SpeechBubble } from '../three/SpeechBubble';
import { Particles } from '../three/Particles';
import { FallingLeaves } from '../three/FallingLeaves';
import { toSeasonKey } from '../three/seasonProps';
import { Sea, type Islet } from './Sea';
import { GRASS, SeasonGrass } from './Grass';

/** 라벨 DOM 은 화면 전환 시에도 남아있는 별도 레이어에 렌더 (Canvas 언마운트 순서 문제 방지) */
const labelLayer = { get current() { return document.getElementById('map-labels') as HTMLElement; } };
export const HOME_VIEW = { position: new THREE.Vector3(-1.2, 24, 19), target: new THREE.Vector3(-2.2, 0, 1.2) };
const CLUSTER_DIST = 24;
/** 지도 호랑이 섬 위치 (육지에서 조금 떨어진 동해 위) */
const TIGER_X = 9.2, TIGER_Z = 6.9;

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
  const [map, setMap] = useState<KoreaMap | null>(null);
  useEffect(() => { loadKoreaMap().then(setMap); }, []);
  const provinces = map?.provinces ?? null;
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
  // 다녀온 시·군·구: 기록된 장소의 좌표가 속한 시·군·구 → 장소 수
  const visited = useMemo(() => {
    const m = new Map<string, number>();
    if (!map) return m;
    for (const p of data.places.filter(isRecorded)) { const [x, z] = project(p.lng, p.lat); const sg = sggAt(x, z, map.sggs); if (sg) m.set(sg.code, (m.get(sg.code) ?? 0) + 1); }
    return m;
  }, [map, data]);
  const visitedSet = useMemo(() => new Set(visited.keys()), [visited]);
  // 지역 강조: 시·군·구를 누르면 그 지역이 떠올라 크게 보임
  const focus = useStore(appStore, (s) => s.focus);
  const openFocus = (sg: Sgg) => {
    if (!map) return;
    const ids = visiblePlaces.filter((p) => { const [x, z] = project(p.lng, p.lat); return sggAt(x, z, map.sggs)?.code === sg.code; }).map((p) => p.id);
    if (!ids.length) return;
    focusRegion({ code: sg.code, name: sg.name, region: map.provinces.find((p) => p.code === sg.sido)?.name ?? '', placeIds: ids });
  };
  useEffect(() => () => focusRegion(null), []);
  const b = data.site.exhibitionBuilding;
  const stationPos = project(b.lng, b.lat);
  // 바다 거품이 둘러쌀 작은 섬: 전시관 섬, 지도 호랑이 섬
  const islets = useMemo<Islet[]>(() => [{ x: stationPos[0], z: stationPos[1], rx: 2.05, rz: 2.05 * .76 }, { x: TIGER_X, z: TIGER_Z, rx: 1.45, rz: 1.45 }], [stationPos[0], stationPos[1]]);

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
      <Sea provinces={provinces} islets={islets} season={toSeasonKey(season.id)} reduced={reduced} />
      {map && <Land map={map} visited={visited} onPick={openFocus} focused={!!focus} seasonLand={GRASS[toSeasonKey(season.id)].land} paleLand={GRASS[toSeasonKey(season.id)].landPale} />}
      {map && <SeasonGrass provinces={map.sggs} active={visitedSet} season={toSeasonKey(season.id)} dense={quality === 'high'} reduced={reduced} />}
      <Clouds reduced={reduced} />
      <group position={[stationPos[0], SEA_Y, stationPos[1]]}>
        <ExhibitionHall onEnter={onEnterStation} christmas={christmas} winter={winter} showLabel={!focus} />
      </group>
      {map && !focus && <Flags places={visiblePlaces} byPlace={byPlace} map={map} reduced={reduced} onPick={openFocus} />}
      {map && <FocusView map={map} places={data.places} byPlace={byPlace} seasonLand={GRASS[toSeasonKey(season.id)].land} reduced={reduced} />}
      <DeskProps winter={winter} christmas={christmas} reduced={reduced} showBubble={!focus} />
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

/** 땅: 시·도 입체 + 시·군·구 윗면(다녀온 곳만 계절색) + 경계선 */
function Land({ map, visited, seasonLand, paleLand, onPick, focused }: { map: KoreaMap; visited: Map<string, number>; seasonLand: string; paleLand: string; onPick: (sg: Sgg) => void; focused: boolean }) {
  const pap = useMemo(() => paper(), []);
  const provinces = map.provinces;
  const items = useMemo(() => provinces.map((p) => ({ p, geo: provinceGeometry(p, LAND_H), line: provinceOutline(p, LAND_H + .052) })), [provinces]);
  const side = useMemo(() => new THREE.MeshStandardMaterial({ map: pap, color: '#efe0c4', roughness: 1 }), [pap]);
  const topMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: .95 }), []);
  useEffect(() => { topMat.color.set(paleLand); }, [topMat, paleLand]);
  const top = useMemo(() => sggTopGeometry(map.sggs, LAND_H + .043), [map]);
  const innerLines = useMemo(() => polylineSegments(map.lines, LAND_H + .048), [map]);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const col = top.geo.getAttribute('color') as THREE.BufferAttribute;
    const on = new THREE.Color(seasonLand), off = new THREE.Color(paleLand), hi = new THREE.Color('#fff3d0'), c = new THREE.Color();
    top.owner.forEach((si, t) => {
      const sg = map.sggs[si], v = visited.has(sg.code);
      c.copy(v ? on : off);
      // 이웃 시·군·구와 구분되도록 아주 살짝 다른 밝기
      c.offsetHSL(0, 0, ((+sg.code * 7919) % 97 / 97 - .5) * (v ? .03 : .05));
      if (si === hover && !focused) c.lerp(hi, .3);
      for (let k = 0; k < 3; k++) col.setXYZ(t * 3 + k, c.r, c.g, c.b);
    });
    col.needsUpdate = true;
  }, [top, visited, seasonLand, paleLand, hover, map, focused]);
  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.faceIndex == null ? null : top.owner[e.faceIndex] ?? null);
  const hv = hover == null || focused ? null : map.sggs[hover];
  const sidoName = hv ? provinces.find((p) => p.code === hv.sido)?.name ?? '' : '';
  const n = hv ? visited.get(hv.code) ?? 0 : 0;
  return (
    <group>
      {items.map(({ p, geo, line }) => (
        <group key={p.code}>
          <mesh geometry={geo} castShadow receiveShadow material={[topMat, side]} />
          <lineSegments geometry={line}><lineBasicMaterial color="#7f8270" transparent opacity={.85} /></lineSegments>
        </group>
      ))}
      <mesh geometry={top.geo} receiveShadow
        onPointerMove={(e) => { e.stopPropagation(); const i = pick(e); if (i !== hover) setHover(i); }}
        onPointerOut={() => setHover(null)}
        onClick={(e) => {
          if (e.delta > 6) return; const i = pick(e); if (i == null) return;
          const sg = map.sggs[i]; if (focused || !visited.has(sg.code)) return;
          e.stopPropagation();
          onPick(sg);
        }}>
        <meshStandardMaterial vertexColors roughness={.95} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-2} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={innerLines}><lineBasicMaterial color="#8f927c" transparent opacity={.55} /></lineSegments>
      {hv && (
        <Html portal={labelLayer as any} position={[hv.centroid[0], LAND_H + .6, hv.centroid[1]]} center style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
          <div className="region-tag">{sidoName} {hv.name}{n ? <small> · 다녀온 곳 {n}</small> : <small> · 아직 기록이 없는 곳</small>}</div>
        </Html>
      )}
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

function ExhibitionHall({ onEnter, christmas, winter, showLabel }: { onEnter: () => void; christmas: boolean; winter: boolean; showLabel: boolean }) {
  const t = useT();
  const [hover, setHover] = useState(false);
  useEffect(() => { document.body.style.cursor = hover ? 'pointer' : ''; return () => { document.body.style.cursor = ''; }; }, [hover]);
  return (
    <group onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; onEnter(); }} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
      <StationBuilding christmas={christmas} winter={winter} hovered={hover} />
      {showLabel && <Html portal={labelLayer as any} position={[0, 2.85, 0]} center zIndexRange={[20, 0]}>
        <button className={'hall-label' + (hover ? ' on' : '')} onClick={onEnter}>
          <span className="hall-ico" aria-hidden>🚉</span>
          <span><b>{t('map.hall.title')}</b>{t('map.hall.sub') ? <small>{t('map.hall.sub')}</small> : null}</span>
        </button>
      </Html>}
    </group>
  );
}

/** 장소 깃발: 멀리서는 숨기고(시·군·구 색으로 표시), 가까이 가면 호랑이 깃발이 꽂힘 */
const BIG_FLAG_VIDEOS = 5;
/** 이보다 가까우면 장소별 깃발, 멀면(CLUSTER_DIST 까지) 시·군·구별 깃발 하나 */
const NEAR_DIST = 11;
/**
 * 장소 깃발 3단계
 *  - 멀리: 시·도(수도권) 장소 수 이름표
 *  - 중간: 시·군·구마다 깃발 하나 (영상 5편 이상이면 큰 깃발 + 이름, 제자리 고정)
 *  - 가까이: 장소별 작은 깃발, 거의 같은 자리면 둥글게 펼침
 */
function Flags({ places, byPlace, map, reduced, onPick }: { places: Place[]; byPlace: Map<string, Content[]>; map: KoreaMap; reduced: boolean; onPick: (sg: Sgg) => void }) {
  const { camera, controls } = useThree() as any;
  const [level, setLevel] = useState<'far' | 'mid' | 'near'>('far');
  useFrame(() => {
    const d = controls ? camera.position.distanceTo(controls.target) : 30;
    const l = d > CLUSTER_DIST ? 'far' : d > NEAR_DIST ? 'mid' : 'near';
    if (l !== level) setLevel(l);
  });
  const kit = useFlagKit(reduced);
  const groups = useMemo(() => {
    const m = new Map<string, { sgg: KoreaMap['sggs'][number] | null; places: Place[] }>();
    for (const p of places) {
      const [x, z] = project(p.lng, p.lat); const sg = sggAt(x, z, map.sggs); const key = sg?.code ?? 'none:' + p.id;
      if (!m.has(key)) m.set(key, { sgg: sg, places: [] }); m.get(key)!.places.push(p);
    }
    return [...m.entries()].map(([key, g]) => {
      const vids = new Set<string>();
      for (const p of g.places) for (const c of byPlace.get(p.id) ?? []) if (isPublished(c) && hasVideo(c)) vids.add(c.id);
      const pts = g.places.map((p) => project(p.lng, p.lat));
      return { key, ...g, videos: vids.size, x: pts.reduce((s, q) => s + q[0], 0) / pts.length, z: pts.reduce((s, q) => s + q[1], 0) / pts.length };
    });
  }, [places, byPlace, map]);
  // 화면에서 겹치는 깃발은 서로 살짝 밀어내되 원래 자리 근처에 머물게 함 (간격은 현재 확대 정도에 맞춤)
  const nearFlags = useMemo(() => {
    if (level !== 'near') return [];
    const pts = places.map((p) => { const [x, z] = project(p.lng, p.lat); return { p, x, z, ox: x, oz: z }; });
    declutter(pts, .15);
    return pts;
  }, [level, places]);
  const midFlags = useMemo(() => {
    if (level !== 'mid') return [];
    const pts = groups.map((g) => ({ g, x: g.x, z: g.z, ox: g.x, oz: g.z, r: g.videos >= BIG_FLAG_VIDEOS ? 2 : 1, fixed: g.videos >= BIG_FLAG_VIDEOS }));
    declutter(pts, .2);
    return pts;
  }, [level, groups]);
  if (level === 'far') return <RegionCounts places={places} map={map} />;
  if (level === 'mid') return (
    <group>
      {midFlags.map(({ g, x, z }) => <SggFlag key={g.key} name={g.sgg?.name ?? shortName(g.places[0].name)} x={x} z={z} places={g.places} videos={g.videos} big={g.videos >= BIG_FLAG_VIDEOS} kit={kit} onPick={g.sgg ? () => onPick(g.sgg!) : undefined} />)}
    </group>
  );
  return (
    <group>
      {nearFlags.map((f) => <Flag key={f.p.id} place={f.p} x={f.x} z={f.z} ox={f.ox} oz={f.oz} count={(byPlace.get(f.p.id) ?? []).length} kit={kit} />)}
    </group>
  );
}
/** 겹침 풀기: 가까운 점끼리 밀어내고(최소 간격 gap), 원래 위치 쪽으로 조금씩 당김 */
function declutter(pts: { x: number; z: number; ox: number; oz: number; r?: number; fixed?: boolean }[], gap: number) {
  // 비스듬한 카메라라 남북(z) 간격이 화면에서 더 좁게 보임 → z 를 늘린 공간에서 계산
  const K = 1.7;
  for (const q of pts) { q.z *= K; q.oz *= K; }
  for (let it = 0; it < 120; it++) {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j]; let dx = b.x - a.x, dz = b.z - a.z; let d = Math.hypot(dx, dz);
      const g = gap * ((a.r ?? 1) + (b.r ?? 1)) / 2;
      if (d >= g) continue;
      if (d < 1e-5) { const t = (i * 2.399 + j) % (Math.PI * 2); dx = Math.cos(t); dz = Math.sin(t); d = 1; } else { dx /= d; dz /= d; d = Math.hypot(b.x - a.x, b.z - a.z); }
      if (a.fixed && b.fixed) continue;
      // 고정된 깃발(큰 깃발)은 제자리, 상대만 비킴
      const ma = a.fixed ? 0 : b.fixed ? (g - d) : (g - d) * .5, mb = b.fixed ? 0 : a.fixed ? (g - d) : (g - d) * .5;
      a.x -= dx * ma; a.z -= dz * ma; b.x += dx * mb; b.z += dz * mb;
    }
    for (const q of pts) if (!q.fixed) { q.x += (q.ox - q.x) * .04; q.z += (q.oz - q.z) * .04; }
  }
  for (const q of pts) { q.z /= K; q.oz /= K; }
}
/** 깃발 크기 (작은 깃발 / 큰 깃발), 마우스를 올리면 1.35배 */
const FLAG_SMALL = .4, FLAG_BIG = .82;
function useFlagScale(base: number, hover: boolean) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => { if (ref.current) ref.current.scale.setScalar(base * (hover ? 1.35 : 1)); });
  return ref;
}

type FlagKit = ReturnType<typeof useFlagKit>;
const CLOTH_W = .4, CLOTH_H = .27, POLE_H = .72;
/** 깃발 공용 형상·재질 (모든 깃발이 공유) */
function useFlagKit(reduced: boolean) {
  const time = useMemo(() => ({ value: 0 }), []);
  useFrame((s) => { if (!reduced) time.value = s.clock.elapsedTime; });
  return useMemo(() => {
    const cloth = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 10, 4); cloth.translate(CLOTH_W / 2, 0, 0);
    const pole = new THREE.CylinderGeometry(.014, .018, POLE_H, 8); pole.translate(0, POLE_H / 2, 0);
    const knob = new THREE.SphereGeometry(.032, 12, 8);
    // 깃발이 작아도 마우스를 올리기 쉽도록 보이지 않는 판정 상자는 넉넉하게
    const hit = new THREE.BoxGeometry(CLOTH_W + .3, POLE_H + .2, .4); hit.translate(CLOTH_W / 2 - .05, POLE_H / 2, 0);
    const clothMat = (rec: boolean) => {
      const m = new THREE.MeshStandardMaterial({ map: emblem(rec), side: THREE.DoubleSide, roughness: .85 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = time;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float ph = modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3;
          float k = position.x / ${CLOTH_W.toFixed(2)};
          transformed.z += sin(position.x * 14. - uTime * 4.2 + ph) * .035 * k;
          transformed.y += sin(position.x * 9. - uTime * 3.1 + ph) * .012 * k;`);
      };
      return m;
    };
    return {
      cloth, pole, knob, hit,
      clothOn: clothMat(true), clothOff: clothMat(false),
      poleMat: new THREE.MeshStandardMaterial({ color: '#7a5a3e', roughness: .6 }),
      knobMat: new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: .5, roughness: .35 }),
      hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    };
  }, [time]);
}

/** 깃발 천 그림: 크림색 바탕 + 주황 테두리 + 웃는 호랑이 얼굴 (직접 그린 단순 문양) */
function emblem(rec: boolean) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 162; const g = c.getContext('2d')!;
  const main = rec ? '#e98d35' : '#c9c2b0', dark = rec ? '#3a2a20' : '#8a8273';
  g.fillStyle = rec ? '#fff6e2' : '#f1ede4'; g.fillRect(0, 0, 240, 162);
  g.fillStyle = main; g.fillRect(0, 0, 240, 12); g.fillRect(0, 150, 240, 12);
  const cx = 124, cy = 84, R = 50;
  // 귀
  for (const s of [-1, 1]) {
    g.fillStyle = main; g.beginPath(); g.arc(cx + s * 36, cy - 38, 17, 0, Math.PI * 2); g.fill();
    g.fillStyle = rec ? '#ffd9c2' : '#e7e1d4'; g.beginPath(); g.arc(cx + s * 36, cy - 38, 9, 0, Math.PI * 2); g.fill();
  }
  // 얼굴
  g.fillStyle = main; g.beginPath(); g.ellipse(cx, cy, R * 1.08, R, 0, 0, Math.PI * 2); g.fill();
  // 줄무늬
  g.strokeStyle = dark; g.lineWidth = 6; g.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[cx, cy - 48, cx, cy - 30], [cx - 13, cy - 46, cx - 9, cy - 32], [cx + 13, cy - 46, cx + 9, cy - 32],
    [cx - 54, cy - 6, cx - 38, cy - 2], [cx - 53, cy + 10, cx - 39, cy + 8], [cx + 54, cy - 6, cx + 38, cy - 2], [cx + 53, cy + 10, cx + 39, cy + 8]]) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // 주둥이
  g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(cx - 12, cy + 20, 17, 13, 0, 0, Math.PI * 2); g.ellipse(cx + 12, cy + 20, 17, 13, 0, 0, Math.PI * 2); g.fill();
  // 눈·코·입
  g.fillStyle = dark;
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 20, cy - 6, 5, 7, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = rec ? '#d9605a' : '#a59c8a'; g.beginPath(); g.moveTo(cx - 8, cy + 9); g.lineTo(cx + 8, cy + 9); g.lineTo(cx, cy + 17); g.closePath(); g.fill();
  g.strokeStyle = dark; g.lineWidth = 3; g.beginPath(); g.arc(cx - 6, cy + 21, 6, .1 * Math.PI, .9 * Math.PI); g.arc(cx + 6, cy + 21, 6, .1 * Math.PI, .9 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** 작은 깃발: 장소 이름은 마우스를 올렸을 때만 (겹침 방지). 펼쳐진 경우 실제 위치에 작은 점과 가는 선 */
function Flag({ place, x, z, ox, oz, count, kit }: { place: Place; x: number; z: number; ox: number; oz: number; count: number; kit: FlagKit }) {
  const [hover, setHover] = useState(false);
  const ref = useFlagScale(FLAG_SMALL, hover);
  const rec = isRecorded(place);
  const moved = Math.hypot(x - ox, z - oz) > .06;
  const tie = useMemo(() => moved ? new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ox, LAND_H + .05, oz), new THREE.Vector3(x, LAND_H + .05, z)]) : null, [moved, x, z, ox, oz]);
  const open = (e?: ThreeEvent<MouseEvent>) => { e?.stopPropagation(); if (e && e.delta > 6) return; openModal({ type: 'place', placeId: place.id }); };
  return (
    <group>
      {tie && <lineSegments geometry={tie}><lineBasicMaterial color="#8a6a48" transparent opacity={.55} /></lineSegments>}
      {moved && <mesh position={[ox, LAND_H + .052, oz]} rotation-x={-Math.PI / 2}><circleGeometry args={[.022, 10]} /><meshBasicMaterial color={rec ? '#c98d3b' : '#a9a58f'} /></mesh>}
      <group ref={ref} position={[x, LAND_H + .04, z]} onClick={open}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}>
        <mesh geometry={kit.pole} material={kit.poleMat} castShadow />
        <mesh geometry={kit.knob} material={kit.knobMat} position-y={POLE_H + .02} />
        <mesh geometry={kit.cloth} material={rec ? kit.clothOn : kit.clothOff} position-y={POLE_H - CLOTH_H / 2 - .02} castShadow />
        <mesh geometry={kit.hit} material={kit.hitMat} />
        {hover && <Html portal={labelLayer as any} position={[0, POLE_H + .38, 0]} center zIndexRange={[30, 0]}>
          <button className={'pin-label' + (rec ? '' : ' pending') + ' on'} onClick={() => open()} title={place.name}>
            {rec ? '📷' : '…'} {shortName(place.name)}{count > 1 ? <em>{count}</em> : null}
          </button>
        </Html>}
      </group>
    </group>
  );
}
/** 서울·인천·경기는 멀리서 '수도권' 하나로 묶음 */
const CAPITAL = new Set(['KR-11', 'KR-28', 'KR-41']);
/** 멀리서: 시·도별 장소 수 (서울·인천·경기는 수도권으로 묶음, 이름표가 겹치면 벌려 놓고 실선으로 연결) */
function RegionCounts({ places, map }: { places: Place[]; map: KoreaMap }) {
  const items = useMemo(() => {
    const m = new Map<string, { pts: [number, number][]; n: number; rec: number }>();
    for (const p of places) {
      const [x, z] = project(p.lng, p.lat); const sido = sggAt(x, z, map.sggs)?.sido ?? p.regionCode; const code = CAPITAL.has(sido) ? 'capital' : sido;
      if (!m.has(code)) m.set(code, { pts: [], n: 0, rec: 0 });
      const g = m.get(code)!; g.pts.push([x, z]); g.n++; if (isRecorded(p)) g.rec++;
    }
    const SHORT: Record<string, string> = { 충청북도: '충북', 충청남도: '충남', 경상북도: '경북', 경상남도: '경남', 경기도: '경기', 전남광주통합특별시: '전남광주' };
    const short = (n: string) => SHORT[n] ?? n.replace(/(특별자치도|특별자치시|광역시|특별시)$/, '');
    const list = [...m.entries()].map(([code, g]) => {
      const x = g.pts.reduce((s, p) => s + p[0], 0) / g.n, z = g.pts.reduce((s, p) => s + p[1], 0) / g.n;
      return { code, name: code === 'capital' ? '수도권' : short(map.provinces.find((p) => p.code === code)?.name ?? code), n: g.n, rec: g.rec, x, z, lx: x, lz: z };
    }).sort((a, b) => b.n - a.n);
    // 이름표끼리 가까우면 장소가 적은 쪽을 동쪽(바다 반대편)으로 밀어냄. 모든 이름표는 서쪽 전시관 표지판을 피해 살짝 동쪽에 둠
    const MIN = 3.4;
    for (const c of list) c.lx += 1.3;
    for (let it = 0; it < 80; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; let dx = b.lx - a.lx, dz = (b.lz - a.lz) * 1.8; const d = Math.hypot(dx, dz);
      if (d >= MIN) continue;
      dx = d > 1e-3 ? dx / d : 0; dz = d > 1e-3 ? dz / d : 0;
      dx = dx * .5 + .5; dz *= .5; const k = Math.hypot(dx, dz) || 1;
      b.lx += (dx / k) * (MIN - d) * .5; b.lz += (dz / k) * (MIN - d) * .5;
    }
    return list;
  }, [places, map]);
  const H = 1.5;
  return (
    <group>
      {items.map((c) => {
        const moved = Math.hypot(c.lx - c.x, c.lz - c.z) > .15;
        const stem = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.x, LAND_H + .05, c.z), new THREE.Vector3(c.lx, LAND_H + H - .25, c.lz)]);
        return (
          <group key={c.code}>
            <lineSegments geometry={stem}><lineBasicMaterial color={c.rec ? '#c98d3b' : '#a9a58f'} transparent opacity={moved ? .85 : .6} /></lineSegments>
            <mesh position={[c.x, LAND_H + .06, c.z]} rotation-x={-Math.PI / 2}><circleGeometry args={[.09, 16]} /><meshBasicMaterial color={c.rec ? '#c98d3b' : '#a9a58f'} /></mesh>
            <Html portal={labelLayer as any} position={[c.lx, LAND_H + H, c.lz]} center zIndexRange={[30, 0]}>
              <button className={'cluster' + (c.rec ? '' : ' pending')} onClick={() => {
                const t = new THREE.Vector3(c.x, 0, c.z);
                window.dispatchEvent(new CustomEvent('map-fly', { detail: { p: t.clone().add(new THREE.Vector3(0, 13, 10)), t } }));
              }}>
                <b>{c.n}</b><span>{c.name}</span>
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

/**
 * 중간 거리: 시·군·구마다 깃발 하나.
 * 영상 5편 이상이면 큰 깃발 + "🐯 이름" (누르면 장소·영상 목록), 아니면 작은 깃발 (마우스를 올리면 이름, 누르면 그 시·군·구로 확대)
 */
function SggFlag({ name, x, z, places, videos, big, kit, onPick }: { name: string; x: number; z: number; places: Place[]; videos: number; big: boolean; kit: FlagKit; onPick?: () => void }) {
  const [hover, setHover] = useState(false);
  const ref = useFlagScale(big ? FLAG_BIG : FLAG_SMALL, hover);
  const rec = places.some(isRecorded);
  const open = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation(); if (e && e.delta > 6) return;
    if (onPick) { onPick(); return; }
    if (big) { openModal({ type: 'district', name, placeIds: places.map((p) => p.id) }); return; }
    const t = new THREE.Vector3(x, 0, z);
    window.dispatchEvent(new CustomEvent('map-fly', { detail: { p: t.clone().add(new THREE.Vector3(0, 5.6, 4.4)), t } }));
  };
  return (
    <group ref={ref} position={[x, LAND_H + .04, z]} onClick={open}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}>
      <mesh geometry={kit.pole} material={kit.poleMat} castShadow />
      <mesh geometry={kit.knob} material={kit.knobMat} position-y={POLE_H + .02} />
      <mesh geometry={kit.cloth} material={rec ? kit.clothOn : kit.clothOff} position-y={POLE_H - CLOTH_H / 2 - .02} castShadow />
      <mesh geometry={kit.hit} material={kit.hitMat} />
      <Html portal={labelLayer as any} position={big ? [.2, POLE_H + .3, 0] : [.2, POLE_H + .2, 0]} center zIndexRange={[30, 0]}>
        {big
          ? <button className={'pin-label big' + (hover ? ' on' : '')} onClick={() => open()}>🐯 {name}<em>영상 {videos}</em></button>
          : hover ? <button className={'pin-label' + (rec ? '' : ' pending') + ' on'} onClick={() => open()}>{name}</button> : null}
      </Html>
    </group>
  );
}
/**
 * 지역 강조 보기: 고른 시·군·구를 지도에서 떼어 위로 띄우고 크게 키움.
 * 나머지 화면은 어둡게(카메라 앞 반투명 막), 떠오른 지역 위에 장소 깃발과 이름을 넓게 펼쳐 보여줌.
 */
const LIFT = 2.1;
function FocusView({ map, places, byPlace, seasonLand, reduced }: { map: KoreaMap; places: Place[]; byPlace: Map<string, Content[]>; seasonLand: string; reduced: boolean }) {
  const focus = useStore(appStore, (s) => s.focus);
  const { camera, controls } = useThree() as any;
  const [shown, setShown] = useState<string | null>(null);
  const [flagsOn, setFlagsOn] = useState(false);
  const saved = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null);
  const prog = useRef(0);
  const grp = useRef<THREE.Group>(null!), piece = useRef<THREE.Group>(null!), dim = useRef<THREE.Mesh>(null!);
  const kit = useFlagKit(reduced);
  const code = focus?.code ?? shown;
  const sg = code ? map.sggs.find((x) => x.code === code) ?? null : null;
  const pap = useMemo(() => paper(), []);
  // 떠오른 조각은 어둡게 하는 막 위에 그려지도록 투명 목록 + 높은 renderOrder 사용
  const mats = useMemo(() => ({
    top: new THREE.MeshStandardMaterial({ roughness: .9, transparent: true }),
    side: new THREE.MeshStandardMaterial({ map: pap, color: '#efe0c4', roughness: 1, transparent: true }),
    line: new THREE.LineBasicMaterial({ color: '#6f7560', transparent: true }),
    dim: new THREE.MeshBasicMaterial({ color: '#2b2520', transparent: true, opacity: 0, depthTest: false, depthWrite: false }),
    pole: kit.poleMat.clone(), knob: kit.knobMat.clone(), on: kit.clothOn.clone(), off: kit.clothOff.clone(),
  }), [pap, kit]);
  useEffect(() => { for (const m of [mats.pole, mats.knob, mats.on, mats.off]) m.transparent = true; mats.on.onBeforeCompile = kit.clothOn.onBeforeCompile; mats.off.onBeforeCompile = kit.clothOff.onBeforeCompile; }, [mats, kit]);
  useEffect(() => { mats.top.color.set(seasonLand); }, [mats, seasonLand]);
  const view = useMemo(() => {
    if (!sg) return null;
    const [cx, cz] = sg.centroid;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const poly of sg.polys) for (const [x, z] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const S = THREE.MathUtils.clamp(5.6 / Math.max(x1 - x0, (z1 - z0) * 1.25), 1.8, 16);
    const geo = provinceGeometry(sg, LAND_H); geo.translate(-cx, 0, -cz);
    const line = provinceOutline(sg, LAND_H + .05); line.translate(-cx, 0, -cz);
    const ids = new Set(focus?.placeIds ?? []);
    const pts = places.filter((p) => ids.has(p.id)).map((p) => { const [x, z] = project(p.lng, p.lat); const lx = (x - cx) * S, lz = (z - cz) * S; return { p, x: lx, z: lz, ox: lx, oz: lz }; });
    // 겹침 풀기 → 지역 밖으로 밀려난 깃발은 안쪽으로 들여놓기를 몇 번 반복
    const inside = (x: number, z: number) => sg.polys.some((poly) => pointInRing(x / S + cx, z / S + cz, poly[0]));
    for (let r = 0; r < 4; r++) {
      declutter(pts, 1.15);
      for (const q of pts) {
        let n = 0; while (!inside(q.x, q.z) && n++ < 30) { q.x *= .93; q.z *= .93; }
        q.ox = q.x * .5 + q.ox * .5; q.oz = q.z * .5 + q.oz * .5;
      }
    }
    // 카메라는 장소들이 모인 곳을 바라봄 (오른쪽 목록 패널만큼 왼쪽으로 비켜 보이게 x 를 조금 더함)
    const fx = pts.length ? pts.reduce((a, q) => a + q.x, 0) / pts.length : 0, fz = pts.length ? pts.reduce((a, q) => a + q.z, 0) / pts.length : 0;
    return { cx, cz, S, geo, line, pts, fx: THREE.MathUtils.clamp(fx, -1.5, 1.5), fz: THREE.MathUtils.clamp(fz, -1.5, 1.5) };
  }, [sg, places, focus?.placeIds]);
  // 열기: 카메라 위치 저장 후 떠오른 지역으로 이동 / 닫기: 원래 위치로
  useEffect(() => {
    if (focus && view) {
      if (!saved.current && controls) saved.current = { p: camera.position.clone(), t: controls.target.clone() };
      setShown(focus.code);
      const narrow = window.innerWidth < 760;
      const t = new THREE.Vector3(view.cx + view.fx + (narrow ? 0 : 1.3), LIFT, view.cz + view.fz + (narrow ? 1.6 : .3));
      window.dispatchEvent(new CustomEvent('map-fly', { detail: { p: t.clone().add(new THREE.Vector3(0, 7.6, 6.8)), t } }));
    } else if (!focus && saved.current) {
      window.dispatchEvent(new CustomEvent('map-fly', { detail: saved.current })); saved.current = null;
    }
  }, [focus?.code, view]);
  useFrame((_, dt) => {
    const want = focus ? 1 : 0;
    prog.current += (want - prog.current) * (1 - Math.pow(reduced ? .0001 : .004, dt));
    if (!focus && shown && prog.current < .01) { prog.current = 0; setShown(null); }
    const k = prog.current, e = k * k * (3 - 2 * k);
    if (grp.current && view) {
      grp.current.position.set(view.cx, .012 + LIFT * e, view.cz);
      const s = 1 + (view.S - 1) * e; piece.current.scale.set(s, 1 + .5 * e, s);
    }
    if (dim.current) {
      // 화면 전체를 덮는 반투명 막 (카메라 바로 앞)
      dim.current.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1));
      dim.current.quaternion.copy(camera.quaternion);
      mats.dim.opacity = .45 * e;
    }
    const on = !!focus && k > .85; if (on !== flagsOn) setFlagsOn(on);
  });
  if (!sg || !view) return null;
  const topY = (LAND_H + .04) * 1.5;
  const close = () => focusRegion(null);
  return (
    <>
      <mesh ref={dim} renderOrder={1000} material={mats.dim}
        onClick={(e) => {
          if (e.intersections.some((i) => i.object.userData.focusFlag)) return;
          e.stopPropagation();
          if (e.delta > 6) return;
          if (!e.intersections.some((i) => i.object.userData.focusPiece)) close();
        }}
        onPointerMove={(e) => { if (!e.intersections.some((i) => i.object.userData.focusFlag)) e.stopPropagation(); }}>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <group ref={grp}>
        <group ref={piece}>
          <mesh geometry={view.geo} material={[mats.top, mats.side]} renderOrder={1001} userData={{ focusPiece: true }} castShadow />
          <lineSegments geometry={view.line} material={mats.line} renderOrder={1002} />
        </group>
        {flagsOn && view.pts.map((f) => (
          <FocusFlag key={f.p.id} place={f.p} x={f.x} z={f.z} y={topY} count={(byPlace.get(f.p.id) ?? []).length} kit={kit} mats={mats} />
        ))}
      </group>
    </>
  );
}
function FocusFlag({ place, x, z, y, count, kit, mats }: { place: Place; x: number; z: number; y: number; count: number; kit: FlagKit; mats: { pole: THREE.Material; knob: THREE.Material; on: THREE.Material; off: THREE.Material } }) {
  const [hover, setHover] = useState(false);
  const rec = isRecorded(place);
  const open = (e?: ThreeEvent<MouseEvent>) => { e?.stopPropagation(); if (e && e.delta > 6) return; openModal({ type: 'place', placeId: place.id }); };
  const ud = { focusFlag: true };
  return (
    <group position={[x, y, z]} scale={hover ? .62 : .5} onClick={open}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}>
      <mesh geometry={kit.pole} material={mats.pole} renderOrder={1003} userData={ud} />
      <mesh geometry={kit.knob} material={mats.knob} position-y={POLE_H + .02} renderOrder={1003} userData={ud} />
      <mesh geometry={kit.cloth} material={rec ? mats.on : mats.off} position-y={POLE_H - CLOTH_H / 2 - .02} renderOrder={1003} userData={ud} />
      <mesh geometry={kit.hit} material={kit.hitMat} userData={ud} />
      <Html portal={labelLayer as any} position={[.2, POLE_H + .45, 0]} center zIndexRange={[40, 0]}>
        <button className={'pin-label focus' + (rec ? '' : ' pending') + (hover ? ' on' : '')} onClick={() => open()} title={place.name}>
          {shortName(place.name)}{count > 1 ? <em>{count}</em> : null}
        </button>
      </Html>
    </group>
  );
}
const shortName = (n: string) => n.replace(/\s*\(.*\)\s*/, '');

/** 책상 위 소품: 여행 수첩, 나침반, 카메라, 탐험가 호랑이 */
function DeskProps({ winter, christmas, reduced, showBubble }: { winter: boolean; christmas: boolean; reduced: boolean; showBubble: boolean }) {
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
      <mesh position={[TIGER_X, SEA_Y + .05, TIGER_Z]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.45, .4, 9]} /><meshStandardMaterial color="#efe0c4" roughness={1} flatShading /></mesh>
      <mesh position={[TIGER_X, SEA_Y + .27, TIGER_Z]} receiveShadow><cylinderGeometry args={[1.2, 1.25, .06, 9]} /><meshStandardMaterial color={winter ? '#e9efe8' : '#a7c08d'} roughness={1} flatShading /></mesh>
      <group position={[TIGER_X, SEA_Y + .3, TIGER_Z]} rotation-y={-.35}>
        <TigerModel url={data.site.mascotModels?.[season.id] || undefined} height={2.4} talk={data.site.mascotModels?.talk ?? [0.2, 4.4]} walking={walk} outfit={season.id} reducedMotion={reduced} wave />
      </group>
      {showBubble && <SpeechBubble lines={data.profile.mapTigerLines ?? []} order="sequence" position={[TIGER_X - .7, SEA_Y + 3.35, TIGER_Z]} distanceFactor={null} maxDist={80} className="map" />}
    </group>
  );
}
