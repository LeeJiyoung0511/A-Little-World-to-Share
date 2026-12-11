import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useData, useSeason } from '../data/context';
import { useT } from '../data/texts';
import { appStore, openModal, settingsStore, useStore } from '../data/store';
import { categoryOf, isRecorded } from '../data/derive';
import type { Content, ExhibitItem, SeasonInterior } from '../data/types';
import { BOUNDARIES, HALL, OBSTACLES, ZONES, interactables, stationStore, touchInput, wallSlots, zoneAt, type Box } from './layout';
import { ArchedWall, ExhibitFrame, InfoPanel, Lantern, Plant, Suitcase, mats, useInteract } from './parts';
import { departuresBoard, landscape, letter, regionMap, zoneSign, type MapFeature } from './art';
import { runner, signTexture, woodFloor, plaster } from '../three/textures';
import { TigerModel } from '../three/Tiger';
import { SpeechBubble } from '../three/SpeechBubble';
import { Particles } from '../three/Particles';
import { FallingLeaves } from '../three/FallingLeaves';
import { DecorLayer, decorObstacles } from './Decor';
import { SeasonLamp, SeasonTree, WallLamp } from '../three/SeasonProps';
import { clockFace } from '../three/StationBuilding';

export function StationScene({ onExit }: { onExit: () => void }) {
  const quality = useStore(settingsStore, (s) => s.quality);
  return (
    <Canvas
      shadows={quality === 'high'}
      dpr={quality === 'high' ? [1, 1.75] : [1, 1.1]}
      camera={{ fov: 70, near: .05, far: 200, position: [0, 1.55, -2.2] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      aria-label="빈티지 기차역 포트폴리오 전시관 3D 공간"
    >
      <Suspense fallback={null}>
        <Hall onExit={onExit} />
      </Suspense>
    </Canvas>
  );
}

function Hall({ onExit }: { onExit: () => void }) {
  const data = useData();
  const { season, event } = useSeason();
  const quality = useStore(settingsStore, (s) => s.quality);
  const particles = useStore(settingsStore, (s) => s.particles);
  const christmas = event?.id === 'christmas';
  const { scene } = useThree();
  useEffect(() => { scene.background = new THREE.Color(season.id === 'winter' ? '#dfe6ea' : '#f4e4c8'); scene.fog = new THREE.Fog(scene.background as THREE.Color, 40, 95); }, [season, scene]);

  const byStation = useMemo(() => {
    const m = new Map<string, { item: ExhibitItem; content: Content }[]>();
    for (const it of [...data.exhibits.items].sort((a, b) => a.displayOrder - b.displayOrder)) {
      const c = data.contents.find((x) => x.id === it.contentId); if (!c) continue;
      if (!m.has(it.stationId)) m.set(it.stationId, []); m.get(it.stationId)!.push({ item: it, content: c });
    }
    return m;
  }, [data]);
  const openContent = (id: string) => openModal({ type: 'content', contentId: id, context: 'exhibit' });
  const frameFor = (e: { item: ExhibitItem; content: Content }, slot: { x: number; z: number; ry: number }) => {
    const cat = categoryOf(data, e.content.category);
    return <ExhibitFrame key={e.item.id} content={e.content} {...slot} catLabel={cat?.label ?? '작품'} catColor={cat?.color ?? '#c9a24f'} featured={e.item.featured} note={e.item.curatorNote} onOpen={() => openContent(e.content.id)} />;
  };
  const hiQ = quality === 'high';
  const interior = season.interior ?? DEFAULT_INTERIOR;
  return (
    <group key={season.id}>
      <Lights hiQ={hiQ} sun={season.sun} interior={interior} />
      <Outside season={season.id} particles={particles} />
      <Room christmas={christmas} />
      <Departure onExit={onExit} christmas={christmas} />
      <ContestZone items={byStation.get('contest') ?? []} frameFor={frameFor} />
      <LocalZone items={byStation.get('local') ?? []} frameFor={frameFor} story={data.exhibits.localStory} />
      <IncheonZone items={byStation.get('incheon') ?? []} frameFor={frameFor} />
      <FutureZone items={byStation.get('future') ?? []} frameFor={frameFor} season={season.id} />
      <Overflow byStation={byStation} />
      <DecorLayer christmas={christmas} />
      <Player />
    </group>
  );
}

/** 계절별 실내 조명 (seasons.json 의 interior 값) */
function Lights({ hiQ, sun, interior }: { hiQ: boolean; sun: string; interior: SeasonInterior }) {
  const dl = useRef<THREE.DirectionalLight>(null!);
  const { gl } = useThree();
  useEffect(() => { dl.current.target.position.set(0, 0, -22); dl.current.target.updateMatrixWorld(); }, []);
  useEffect(() => { gl.toneMappingExposure = interior.exposure; }, [gl, interior.exposure]);
  useEffect(() => { const l = mats().lamp; l.color.set(interior.lamp).lerp(new THREE.Color('#ffffff'), .35); l.emissive.set(interior.lamp); }, [interior.lamp]);
  return (
    <>
      <hemisphereLight args={[interior.hemi[0], interior.hemi[1], .9]} />
      <ambientLight intensity={.22} color={interior.hemi[0]} />
      <directionalLight ref={dl} position={[26, 22, -14]} intensity={interior.sunIntensity} color={sun} castShadow={hiQ}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-camera-far={90} shadow-bias={-.0006} shadow-normalBias={.09} />
      {[-4, -16, -24, -32, -40].map((z) => <pointLight key={z} position={[0, 4.6, z]} intensity={(hiQ ? 9 : 6) * interior.lampIntensity} distance={11} color={interior.lamp} decay={1.6} />)}
    </>
  );
}

const DEFAULT_INTERIOR: SeasonInterior = { leaves: ['#7f9f6e', '#97b483'], flower: '', flowerKind: 'none', lamp: '#ffcf8f', lampIntensity: 1, sunIntensity: 2.6, hemi: ['#fff3dc', '#a88468'], exposure: 1 };

/** 바닥·천장·벽·트러스·칸막이·카펫 */
function Room({ christmas }: { christmas: boolean }) {
  const data = useData();
  const m = mats();
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: woodFloor([5, 16]), roughness: .72, color: '#f2dcc4' }), []);
  const ceil = useMemo(() => new THREE.MeshStandardMaterial({ map: plaster([4, 12]), color: '#f3e9d8', roughness: 1, side: THREE.DoubleSide }), []);
  const len = -HALL.minZ;
  const H = HALL.height;
  // 측벽 창: 출발역 우측은 큰 아치창(바깥 기차가 보임), 나머지는 고창
  const rightWins = [{ u: 2.4, w: 2.4, y0: 1.1, y1: 3.9 }, { u: 6.0, w: 2.4, y0: 1.1, y1: 3.9 }, { u: 9.6, w: 2.4, y0: 1.1, y1: 3.9 },
    ...[-12, -20, -28, -36].flatMap((z0) => [{ u: -z0 + 2.8, w: 1.3, y0: 4.0, y1: 4.9 }, { u: -z0 + 5.2, w: 1.3, y0: 4.0, y1: 4.9 }])];
  const leftWins = [{ u: 9.6, w: 1.6, y0: 3.9, y1: 4.8 }, ...[-12, -20, -28, -36].flatMap((z0) => [{ u: -z0 + 2.8, w: 1.3, y0: 4.0, y1: 4.9 }, { u: -z0 + 5.2, w: 1.3, y0: 4.0, y1: 4.9 }])];
  const runnerTex = useMemo(() => runner(10), []);
  const signs = useMemo(() => data.exhibits.stations.map((s, i) => zoneSign(s, i)), [data]);
  const clock = useMemo(() => clockFace(), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -len / 2]} material={floor} receiveShadow><planeGeometry args={[14, len]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, .012, -len / 2 + .4]} receiveShadow><planeGeometry args={[2.6, len - 2.4]} /><meshStandardMaterial map={runnerTex} roughness={1} /></mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, H, -len / 2]} material={ceil}><planeGeometry args={[14.6, len]} /></mesh>
      {/* 측벽 */}
      <ArchedWall length={len} height={H} windows={leftWins} position={[-7.3, 0, 0]} rotationY={Math.PI / 2} inside={1} />
      <ArchedWall length={len} height={H} windows={rightWins} position={[7.0, 0, 0]} rotationY={Math.PI / 2} inside={-1} />
      {/* 남쪽 입구 벽 (문) / 북쪽 벽(큰 아치창) */}
      <ArchedWall length={14.6} height={H} windows={[{ u: 7.3, w: 2.6, y0: 0, y1: 2.8 }]} position={[-7.3, 0, 0]} rotationY={0} inside={-1} />
      <ArchedWall length={14.6} height={H} windows={[{ u: 7.3, w: 5.2, y0: .9, y1: 3.2 }]} position={[-7.3, 0, HALL.minZ - .3]} rotationY={0} inside={1} />
      {/* 징두리 판벽 */}
      {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 6.97, .55, -len / 2]} material={m.wainscot} receiveShadow><boxGeometry args={[.06, 1.1, len]} /></mesh>)}
      {[-1, 1].map((sd) => <mesh key={'t' + sd} position={[sd * 6.94, 1.12, -len / 2]} material={m.trim}><boxGeometry args={[.1, .06, len]} /></mesh>)}
      {[-1, 1].map((sd) => <mesh key={'c' + sd} position={[sd * 6.9, H - .15, -len / 2]} material={m.wood}><boxGeometry args={[.2, .3, len]} /></mesh>)}
      {/* 지붕 트러스 */}
      {Array.from({ length: 12 }).map((_, i) => {
        const z = -2 - i * 3.75;
        return (
          <group key={i} position={[0, H - .1, z]}>
            <mesh material={m.wood} castShadow><boxGeometry args={[14, .22, .22]} /></mesh>
            {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 3.4, -.55, 0]} rotation-z={sd * .55} material={m.wood}><boxGeometry args={[.16, 1.4, .16]} /></mesh>)}
          </group>
        );
      })}
      {/* 펜던트 조명 */}
      {[-4, -9, -16, -24, -32, -40].map((z) => <Lantern key={z} position={[0, 4.2, z]} hang={1.35} scale={1.5} />)}
      {/* 구역 경계: 칸막이 + 아치 간판 */}
      {BOUNDARIES.map((z, i) => (
        <group key={z} position={[0, 0, z]}>
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * 6.3, 0, 0]}>
              <mesh position={[0, H / 2, 0]} material={m.wall} castShadow receiveShadow><boxGeometry args={[1.4, H, .5]} /></mesh>
              <mesh position={[0, .55, 0]} material={m.wainscot}><boxGeometry args={[1.42, 1.1, .54]} /></mesh>
              <mesh position={[-sd * .72, H / 2, 0]} material={m.trim}><boxGeometry args={[.14, H, .58]} /></mesh>
            </group>
          ))}
          <mesh position={[0, 4.85, 0]} material={m.trim} castShadow><boxGeometry args={[11.4, .35, .4]} /></mesh>
          <mesh position={[0, 4.15, .22]}><planeGeometry args={[3.4, .86]} /><meshStandardMaterial map={signs[i + 1]} /></mesh>
          <mesh position={[0, 4.15, -.22]} rotation-y={Math.PI}><planeGeometry args={[3.4, .86]} /><meshStandardMaterial map={signs[i + 1]} /></mesh>
          {[-1.7, 1.7].map((x) => <mesh key={x} position={[x, 4.62, 0]} material={m.iron}><cylinderGeometry args={[.012, .012, .5, 4]} /></mesh>)}
          {christmas && <Wreath position={[0, 5.3, .25]} />}
        </group>
      ))}
      {/* 입구 위 시계 */}
      <group position={[0, 4.4, -.05]}>
        <mesh rotation-x={Math.PI / 2} material={m.darkWood}><cylinderGeometry args={[.55, .55, .1, 32]} /></mesh>
        <mesh position={[0, 0, -.06]} rotation-y={Math.PI}><circleGeometry args={[.48, 32]} /><meshStandardMaterial map={clock} /></mesh>
      </group>
    </group>
  );
}

function Wreath({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh><torusGeometry args={[.35, .1, 8, 24]} /><meshStandardMaterial color="#4f7d5a" roughness={.9} /></mesh>
      {Array.from({ length: 8 }).map((_, i) => <mesh key={i} position={[Math.cos(i * .785) * .35, Math.sin(i * .785) * .35, .08]}><sphereGeometry args={[.04, 8, 6]} /><meshStandardMaterial color="#c8453f" emissive="#a02020" emissiveIntensity={.3} /></mesh>)}
      <mesh position={[0, -.36, .1]}><boxGeometry args={[.18, .12, .04]} /><meshStandardMaterial color="#c8453f" /></mesh>
    </group>
  );
}

/** 바깥 풍경: 하늘, 지면, 플랫폼, 지나가는 기차, 나무 */
function Outside({ season, particles }: { season: string; particles: boolean }) {
  const train = useRef<THREE.Group>(null!);
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  useFrame((s) => {
    if (reduced) return;
    const t = (s.clock.elapsedTime * 2.2) % 140;
    train.current.position.z = 30 - t; // 천천히 지나감
  });
  const fol = { spring: '#f0bccb', summer: '#7ea36e', autumn: '#d98f50', winter: '#e8eef0' }[season] ?? '#7ea36e';
  const ground = season === 'winter' ? '#e9eeec' : season === 'autumn' ? '#c9bf8a' : '#a9c48e';
  const trees = useMemo(() => Array.from({ length: 26 }, (_, i) => [(i % 2 ? 1 : -1) * (19 + Math.random() * 12), -8 - i * 2.8 + Math.random() * 3, .8 + Math.random() * .7] as [number, number, number]), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -.02, -20]} receiveShadow><planeGeometry args={[220, 220]} /><meshStandardMaterial color={ground} roughness={1} /></mesh>
      {/* 플랫폼 + 철로 (동쪽) */}
      <mesh position={[9.2, .25, -20]} receiveShadow><boxGeometry args={[4, .5, 70]} /><meshStandardMaterial color="#d8c8ab" /></mesh>
      {[12.3, 13.7].map((x) => <mesh key={x} position={[x, .06, -20]}><boxGeometry args={[.12, .1, 120]} /><meshStandardMaterial color="#6b625a" metalness={.5} roughness={.4} /></mesh>)}
      {Array.from({ length: 60 }).map((_, i) => <mesh key={i} position={[13, .02, 38 - i * 2]}><boxGeometry args={[2.4, .06, .3]} /><meshStandardMaterial color="#8a6a52" /></mesh>)}
      <group ref={train} position={[13, 0, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[0, 0, i * 9.2]}>
            <mesh position={[0, 1.7, 0]} castShadow><boxGeometry args={[2.6, 2.6, 8.8]} /><meshStandardMaterial color={i === 0 ? '#7f3a35' : '#9b4a40'} roughness={.6} /></mesh>
            <mesh position={[0, 2.25, 0]}><boxGeometry args={[2.64, .9, 8.4]} /><meshStandardMaterial color="#f1d9a6" roughness={.6} /></mesh>
            {Array.from({ length: 5 }).map((_, k) => <mesh key={k} position={[-1.33, 2.25, -3.2 + k * 1.6]}><boxGeometry args={[.02, .6, 1.1]} /><meshStandardMaterial color="#fff0c9" emissive="#ffd590" emissiveIntensity={.6} /></mesh>)}
            <mesh position={[0, 3.1, 0]}><boxGeometry args={[2.2, .3, 8.6]} /><meshStandardMaterial color="#4a4440" /></mesh>
            {[-3, 3].map((z) => <mesh key={z} position={[0, .45, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[.45, .45, 2.4, 16]} /><meshStandardMaterial color="#3a3633" /></mesh>)}
          </group>
        ))}
      </group>
      {trees.map(([x, z, s], i) => <SeasonTree key={i} position={[x, 0, z]} rotation={[0, i * 1.7, 0]} scale={s * 1.7} />)}
      {/* 플랫폼 가로등 */}
      {[-3, -15, -27, -39].map((z) => <SeasonLamp key={z} position={[10.4, .5, z]} rotation={[0, Math.PI, 0]} />)}
      {/* 원경 언덕 */}
      {[[-40, -70, 30], [10, -85, 40], [50, -60, 26], [45, 10, 30]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -r * .55, z]}><sphereGeometry args={[r, 24, 12]} /><meshStandardMaterial color={season === 'winter' ? '#dfe6e6' : '#9fb88c'} roughness={1} /></mesh>
      ))}
      {particles && season === 'winter' && <Particles kind="snow" count={260} box={[22, 12, 60]} center={[18, 6, -20]} size={.22} />}
      {particles && (season === 'spring' || season === 'summer') && <Particles kind={season === 'spring' ? 'petal' : 'firefly'} count={120} box={[18, 8, 50]} center={[17, 4, -20]} size={.25} />}
      {particles && season === 'autumn' && <FallingLeaves count={110} box={[18, 8, 50]} center={[17, 4, -20]} size={.16} />}
    </group>
  );
}

/** 01 출발역: 안내데스크(호랑이 직원·자기소개 책자), 행선지 안내판, 벤치 */
function Departure({ onExit, christmas }: { onExit: () => void; christmas: boolean }) {
  const t = useT();
  const data = useData();
  const m = mats();
  const board = useMemo(() => departuresBoard(data.exhibits.stations), [data]);
  const p = data.profile;
  const passport = useMemo(() => signTexture({ w: 760, h: 1000, bg: '#5f7d63', fg: '#f5e7c4', border: '#e8c58a', title: '여권 PASSPORT', sub: '주요 역량', lines: p.highlights.map((h) => `${h.icon} ${h.title}${h.verified ? '' : ' (확인 중)'}`), titleSize: 64, subSize: 34, lineSize: 32, align: 'left' }), [p]);
  const notebook = useMemo(() => signTexture({ w: 900, h: 640, bg: '#efe4cf', fg: '#4a3a2c', border: '#98745f', title: '여행 수첩', sub: '경력 · 기술', lines: [...p.career.map((c) => `${c.period} · ${c.title}`), p.skills.join(' · ')], titleSize: 60, subSize: 32, lineSize: 30, align: 'left' }), [p]);
  const exitSign = useMemo(() => signTexture({ w: 700, h: 200, bg: '#2f3b33', border: '#e8c58a', title: t('station.exit.sign'), sub: 'EXIT → TRAVEL MAP', titleSize: 64, subSize: 30 }), [t('station.exit.sign')]);
  const openProfile = () => openModal({ type: 'panel', panel: 'profile' });
  useInteract('exit-door', [0, 1.4, -.4], '지도로 돌아가기', onExit);
  return (
    <group>
      {/* 출구 문 */}
      <mesh position={[0, 1.4, .02]} onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; onExit(); }}><planeGeometry args={[2.6, 2.8]} /><meshStandardMaterial color="#fff1d2" emissive="#ffe2a8" emissiveIntensity={.8} /></mesh>
      <mesh position={[0, 3.2, -.08]} rotation-y={Math.PI}><planeGeometry args={[1.9, .54]} /><meshStandardMaterial map={exitSign} /></mesh>
      <mesh position={[0, 3.2, -.06]}><planeGeometry args={[1.95, .58]} /><meshStandardMaterial color="#2f3b33" /></mesh>
      {/* 안내데스크: 직원 호랑이 + 말풍선 + 자기소개 책자 */}
      <InfoDesk onOpenBooklet={openProfile} />
      <InfoPanel id="passport" position={[-6.9, 1.85, -9.6]} ry={Math.PI / 2} w={1.15} h={1.5} tex={passport} label="여권 · 주요 역량" onOpen={openProfile} />
      <InfoPanel id="notebook" position={[3.1, 1.3, -4.0]} ry={-.5} w={1.35} h={.96} tex={notebook} label="여행 수첩 · 경력" onOpen={openProfile} stand />
      {/* 행선지 안내판 */}
      <group position={[0, 3.55, -10.2]}>
        {[-1.6, 1.6].map((x) => <mesh key={x} position={[x, 1.2, 0]} material={m.iron}><cylinderGeometry args={[.015, .015, 1.6, 4]} /></mesh>)}
        <mesh material={m.darkWood} castShadow><boxGeometry args={[3.9, 2.15, .12]} /></mesh>
        <mesh position={[0, 0, .08]}><planeGeometry args={[3.7, 2.0]} /><meshStandardMaterial map={board} emissive="#ffffff" emissiveIntensity={.08} emissiveMap={board} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
        <mesh position={[0, 0, -.08]} rotation-y={Math.PI}><planeGeometry args={[3.7, 2.0]} /><meshStandardMaterial map={board} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
        {christmas && Array.from({ length: 14 }).map((_, i) => <mesh key={i} position={[-1.9 + i * .29, 1.1 - Math.sin((i / 13) * Math.PI) * .12, .1]}><sphereGeometry args={[.04, 8, 6]} /><meshStandardMaterial color={['#ffd36b', '#ff8c7a', '#9fe0a0'][i % 3]} emissive={['#ffd36b', '#ff6c5a', '#7fe08a'][i % 3]} emissiveIntensity={1.6} /></mesh>)}
      </group>
    </group>
  );
}


/** 안내데스크: 뒤 수납장 + 앞 카운터 + 직원 호랑이(말풍선) + 펼쳐지는 자기소개 책자 */
function InfoDesk({ onOpenBooklet }: { onOpenBooklet: () => void }) {
  const t = useT();
  const data = useData();
  const m = mats();
  const { season, event } = useSeason();
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  const sign = useMemo(() => signTexture({ w: 900, h: 220, bg: '#3f5a48', border: '#e8c58a', title: t('station.desk.sign'), sub: t('station.desk.sub'), titleSize: 64, subSize: 32 }), [t('station.desk.sign'), t('station.desk.sub')]);
  const idle = useRef({ current: 0 }).current;
  const X = -5.4, Z = -5.4; // 데스크 중심
  return (
    <group>
      {/* 뒤 수납장 (벽에 붙음) */}
      <group position={[-6.62, 0, Z]}>
        <mesh position={[0, 1.25, 0]} material={m.darkWood} castShadow receiveShadow><boxGeometry args={[.6, 2.5, 3.6]} /></mesh>
        {[0, 1, 2].map((row) => [-1.1, -.37, .37, 1.1].map((zz) => (
          <mesh key={row + ':' + zz} position={[.301, 1.15 + row * .42, zz]} rotation-y={Math.PI / 2}><planeGeometry args={[.62, .34]} /><meshStandardMaterial color="#5a3f30" roughness={.9} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
        )))}
        {[[.0, 1.15, -1.1, '#e8c58a'], [.0, 1.57, .37, '#a8b5a0'], [0, 1.99, -.37, '#b6abc9'], [0, 1.15, 1.1, '#aec7d2']].map(([x, y, zz, c], i) => (
          <mesh key={'b' + i} position={[.2 + (x as number), (y as number) - .04, zz as number]}><boxGeometry args={[.18, .24, .45]} /><meshStandardMaterial color={c as string} roughness={.8} /></mesh>
        ))}
        <mesh position={[.31, 3.05, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[2.6, .64]} /><meshStandardMaterial map={sign} /></mesh>
        <mesh position={[.29, 3.05, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[2.7, .72]} />
        {[-1.2, 1.2].map((zz) => <mesh key={'post' + zz} position={[.2, 2.75, zz]} material={m.iron}><cylinderGeometry args={[.015, .015, .5, 6]} /></mesh>)}<meshStandardMaterial color="#2f3b33" /></mesh>
        <Plant position={[0, 2.5, -1.62]} s={.6} />
        <Plant position={[0, 2.5, 1.62]} s={.6} />
        <WallLamp position={[.3, 2.05, -1.58]} rotation={[0, Math.PI / 2, 0]} height={.48} fallback={<Lantern position={[.45, 2.2, -1.75]} />} />
        <WallLamp position={[.3, 2.05, 1.58]} rotation={[0, Math.PI / 2, 0]} height={.48} fallback={<Lantern position={[.45, 2.2, 1.75]} />} />
      </group>
      {/* 직원 호랑이 */}
      <group position={[-5.75, 0, Z]} rotation-y={Math.PI / 2}>
        <TigerModel url={data.site.mascotModels?.[season.id] || undefined} height={2.25} talk={data.site.mascotModels?.talk ?? [0.2, 4.4]} walking={idle} outfit={season.id} reducedMotion={reduced} wave />
      </group>
      <SpeechBubble lines={data.profile.tigerLines ?? [data.profile.intro]} order="sequence" position={[-5.6, 2.6, Z]} />
      {/* 앞 카운터 (가운데 낮은 부분에 책자) */}
      <group position={[-4.75, 0, Z]}>
        <mesh position={[0, .52, 0]} material={m.wood} castShadow receiveShadow><boxGeometry args={[.55, 1.04, 3.4]} /></mesh>
        {[-1.2, 0, 1.2].map((zz) => <mesh key={zz} position={[.28, .52, zz]} material={m.trim}><boxGeometry args={[.02, .9, .05]} /></mesh>)}
        <mesh position={[0, 1.07, 0]} material={m.brass} receiveShadow><boxGeometry args={[.66, .05, 3.5]} /></mesh>
        <mesh position={[.05, 1.1, 1.25]} material={m.brass}><cylinderGeometry args={[.06, .07, .02, 16]} /></mesh>
        <mesh position={[.05, 1.15, 1.25]} material={m.brass}><sphereGeometry args={[.035, 12, 8]} /></mesh>
        <Booklet position={[.02, 1.1, 0]} onOpen={onOpenBooklet} />
      </group>
    </group>
  );
}

/** 호랑이 말풍선: 소개 문장을 랜덤 순서로 돌아가며 표시 */

/** 펼쳐지는 종이 책자 (클릭/E → 표지가 넘어간 뒤 자기소개 & 경력 팝업) */
function Booklet({ position, onOpen }: { position: [number, number, number]; onOpen: () => void }) {
  const t = useT();
  const data = useData(); const p = data.profile;
  const cover = useRef<THREE.Group>(null!);
  const target = useRef(0);
  const [hover, setHover] = useState(false);
  const coverTex = useMemo(() => signTexture({ w: 512, h: 700, bg: '#5f7d63', fg: '#f5e7c4', border: '#e8c58a', title: t('station.booklet'), sub: `${p.name} · ${p.role}`, titleSize: 64, subSize: 28, radius: 8 }), [p]);
  const pageTex = useMemo(() => signTexture({ w: 512, h: 700, bg: '#fbf4e4', fg: '#4a3a2c', border: '#d8c9ae', align: 'left', title: p.name, sub: p.role, lines: p.highlights.slice(0, 4).map((h) => `${h.icon} ${h.title}`), titleSize: 52, subSize: 24, lineSize: 24, radius: 8 }), [p]);
  const timer = useRef(0);
  const open = () => {
    target.current = 1;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(onOpen, settingsStore.get().reducedMotion ? 0 : 650);
  };
  useInteract('info-booklet', [-4.5, 1.2, -5.4], '자기소개 & 경력 책자 펼치기', open);
  useEffect(() => appStore.subscribe(() => { if (!appStore.get().modal) { clearTimeout(timer.current); timer.current = window.setTimeout(() => { target.current = 0; }, 400); } }), []);
  useEffect(() => () => clearTimeout(timer.current), []);
  useFrame((_, dt) => {
    const c = cover.current; const want = target.current * Math.PI * .97;
    c.rotation.x += (want - c.rotation.x) * Math.min(1, dt * 6);
  });
  const W = .34, D = .46; // 한쪽 면 크기 (z 방향 폭 W, x 방향 길이 D)
  return (
    <group position={position} rotation-y={Math.PI / 2 * 0}
      onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; open(); }} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
      {/* 은은한 테두리 빛 */}
      <mesh position={[0, .002, -W / 2]} rotation-x={-Math.PI / 2}><planeGeometry args={[D + .1, W + .1]} /><meshBasicMaterial color="#ffe3a0" transparent opacity={hover ? .5 : .22} depthWrite={false} /></mesh>
      {/* 뒷표지 + 속지 (오른쪽 절반) */}
      <mesh position={[0, .008, -W / 2]} castShadow><boxGeometry args={[D, .012, W]} /><meshStandardMaterial color="#4f6b54" /></mesh>
      <mesh position={[0, .024, -W / 2 + .005]}><boxGeometry args={[D - .03, .02, W - .02]} /><meshStandardMaterial color="#fbf4e4" /></mesh>
      <mesh position={[0, .0345, -W / 2 + .005]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}><planeGeometry args={[W - .03, D - .04]} /><meshStandardMaterial map={pageTex} /></mesh>
      {/* 앞표지: 책등(z=0)을 축으로 넘어감 */}
      <group ref={cover} position={[0, .036, 0]}>
        <mesh position={[0, .006, -W / 2]} castShadow><boxGeometry args={[D, .012, W]} /><meshStandardMaterial color="#5f7d63" /></mesh>
        <mesh position={[0, .0125, -W / 2]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}><planeGeometry args={[W - .02, D - .02]} /><meshStandardMaterial map={coverTex} /></mesh>
        <mesh position={[0, -.0005, -W / 2]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[D - .02, W - .02]} /><meshStandardMaterial color="#efe4cf" /></mesh>
      </group>
      {/* 책등 */}
      <mesh position={[0, .022, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[.018, .018, D, 10]} /><meshStandardMaterial color="#4f6b54" /></mesh>
    </group>
  );
}



type FrameFor = (e: { item: ExhibitItem; content: Content }, slot: { x: number; z: number; ry: number }) => React.ReactNode;

/** 02 공모전관 */
function ContestZone({ items, frameFor }: { items: { item: ExhibitItem; content: Content }[]; frameFor: FrameFor }) {
  const t = useT();
  const data = useData();
  const m = mats();
  const award = data.profile.highlights.find((h) => h.title.includes('공모전'));
  const intro = useMemo(() => signTexture({ w: 900, h: 1100, bg: '#f4e6c6', fg: '#4a3a2c', border: '#c9a463', align: 'left', title: t('station.contest.title'), sub: award ? award.title + (award.verified ? '' : ' · 근거 확인 중') : '', lines: t('station.contest.body').split('\n').filter(Boolean), titleSize: 72, subSize: 34, lineSize: 32 }), [award, t('station.contest.title'), t('station.contest.body')]);
  const slots = [...wallSlots(-12, 3, 'right'), ...wallSlots(-12, 3, 'left').slice(1)];
  return (
    <group>
      <InfoPanel id="contest-intro" position={[-6.9, 1.8, -13.6]} ry={Math.PI / 2} w={1.1} h={1.35} tex={intro} label="공모전관 안내" onOpen={() => openModal({ type: 'panel', panel: 'contest' })} />
      {items.slice(0, slots.length).map((e, i) => frameFor(e, slots[i]))}
    </group>
  );
}

/** 03 로컬관: 정읍 이야기 흐름 */
function LocalZone({ items, frameFor, story }: { items: { item: ExhibitItem; content: Content }[]; frameFor: FrameFor; story: string[] }) {
  const t = useT();
  const m = mats();
  const cards = useMemo(() => story.map((s, i) => signTexture({ w: 520, h: 640, bg: i % 2 ? '#f4e6c6' : '#eef0e2', fg: '#4a3a2c', border: '#a8b58a', title: String(i + 1).padStart(2, '0'), sub: s, titleSize: 96, subSize: 38, radius: 10 })), [story]);
  const header = useMemo(() => signTexture({ w: 1400, h: 260, bg: '#6f8a67', fg: '#fbf3de', border: '#e8c58a', title: t('station.local.title'), sub: t('station.local.sub'), titleSize: 76, subSize: 38 }), [t('station.local.title'), t('station.local.sub')]);
  const n = cards.length; const span = 6.6; const z0 = -20.7;
  const slots = wallSlots(-20, 3, 'right');
  return (
    <group>
      <InfoPanel id="local-head" position={[-6.9, 3.25, -24]} ry={Math.PI / 2} w={3.6} h={.67} tex={header} label="로컬관 이야기 전체 보기" onOpen={() => openModal({ type: 'panel', panel: 'local' })} />
      {/* 엽서 줄 */}
      <mesh position={[-6.85, 2.62, -24]} rotation-x={Math.PI / 2} material={m.iron}><cylinderGeometry args={[.008, .008, span, 4]} /></mesh>
      {cards.map((t, i) => (
        <InfoPanel key={i} id={'story' + i} position={[-6.86, 1.95, z0 - (i * span) / Math.max(1, n - 1) - (n === 1 ? span / 2 : 0)]} ry={Math.PI / 2} w={.95} h={1.17} tex={t} label={`이야기 ${i + 1}`} onOpen={() => openModal({ type: 'panel', panel: 'local' })} frame="#a8b58a" />
      ))}
      {items.slice(0, 3).map((e, i) => frameFor(e, slots[i]))}
    </group>
  );
}

/** 04 인천관: 큰 인천 상세 지도 + 핀 (장소 데이터에서 인천만 필터) */
function IncheonZone({ items, frameFor }: { items: { item: ExhibitItem; content: Content }[]; frameFor: FrameFor }) {
  const t = useT();
  const data = useData();
  const [features, setFeatures] = useState<MapFeature[] | null>(null);
  useEffect(() => { fetch('./geo/korea-provinces.json').then((r) => r.json()).then((fc) => setFeatures(fc.features.map((f: any) => ({ code: f.properties.code, name: f.properties.name, polys: f.geometry.coordinates })))); }, []);
  const places = useMemo(() => data.places.filter((p) => p.regionCode === 'KR-28'), [data]);
  const recorded = places.filter(isRecorded);
  const videos = data.contents.filter((c) => c.status === 'published' && (c.video?.url || c.video?.embedUrl) && c.placeIds.some((id) => places.some((p) => p.id === id))).length;
  const W = 6.2, Hh = 3.4;
  const map = useMemo(() => features && regionMap({
    features: features.filter((f) => ['KR-28', 'KR-41', 'KR-11'].includes(f.code)), bbox: [126.15, 37.32, 126.85, 37.83], w: 1600, h: 880, focus: 'KR-28',
    pins: places.map((p) => ({ place: p, recorded: isRecorded(p) })), title: t('station.incheon.title'),
    sub: `기록한 장소 ${recorded.length}곳 · 게시 영상 ${videos}편 · 확인 중 ${places.length - recorded.length}곳 (데이터 자동 집계)`,
  }), [features, places, recorded.length, videos]);
  const slots = wallSlots(-28, 3, 'right');
  const cx = -6.86, cz = -32;
  return (
    <group>
      {map && (
        <group position={[cx, 2.15, cz]} rotation-y={Math.PI / 2}>
          <mesh position={[0, 0, -.06]} castShadow><boxGeometry args={[W + .2, Hh + .2, .06]} /><meshStandardMaterial color="#7a5844" /></mesh>
          <mesh onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; openModal({ type: 'panel', panel: 'incheon' }); }}><planeGeometry args={[W, Hh]} /><meshStandardMaterial map={map.texture} roughness={.95} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
          {map.pinUV.map((pu) => {
            const pl = places.find((p) => p.id === pu.id)!;
            return <WallPin key={pu.id} x={(pu.u - .5) * W} y={(.5 - pu.v) * Hh} recorded={isRecorded(pl)} label={pl.name} onOpen={() => openModal({ type: 'place', placeId: pl.id })} world={[cx + .25, 2.15 + (.5 - pu.v) * Hh, cz - (pu.u - .5) * W]} />;
          })}
        </group>
      )}
      {items.slice(0, 3).map((e, i) => frameFor(e, slots[i]))}
    </group>
  );
}
function WallPin({ x, y, recorded, label, onOpen, world }: { x: number; y: number; recorded: boolean; label: string; onOpen: () => void; world: [number, number, number] }) {
  useInteract('wallpin-' + label, world, label, onOpen);
  const [h, setH] = useState(false);
  return (
    <group position={[x, y, .03]} scale={h ? 1.3 : 1} onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; onOpen(); }} onPointerOver={(e) => { e.stopPropagation(); setH(true); }} onPointerOut={() => setH(false)}>
      <mesh position={[0, .12, .06]}><sphereGeometry args={[.08, 14, 10]} /><meshStandardMaterial color={recorded ? '#e3a94f' : '#fdf8ec'} emissive={recorded ? '#c98a2a' : '#000'} emissiveIntensity={.3} /></mesh>
      <mesh position={[0, .04, .06]} rotation-x={Math.PI}><coneGeometry args={[.065, .16, 12]} /><meshStandardMaterial color={recorded ? '#e3a94f' : '#fdf8ec'} /></mesh>
    </group>
  );
}

/** 05 미래관: 큰 창, 편지, 앞으로 채워갈 지도, 다음 목적지 이정표 */
function FutureZone({ items, frameFor, season }: { items: { item: ExhibitItem; content: Content }[]; frameFor: FrameFor; season: string }) {
  const t = useT();
  const data = useData();
  const m = mats();
  const view = useMemo(() => landscape(season), [season]);
  const let_ = useMemo(() => letter(data.profile.vision, !!data.profile.visionConfirmed, t('station.future.letter')), [data]);
  const [features, setFeatures] = useState<MapFeature[] | null>(null);
  useEffect(() => { fetch('./geo/korea-provinces.json').then((r) => r.json()).then((fc) => setFeatures(fc.features.map((f: any) => ({ code: f.properties.code, name: f.properties.name, polys: f.geometry.coordinates })))); }, []);
  const filled = useMemo(() => new Set(data.places.filter(isRecorded).map((p) => p.regionCode)), [data]);
  const fillMap = useMemo(() => features && regionMap({ features, bbox: [124.5, 33.0, 130.0, 38.7], w: 900, h: 1100, filled, title: t('station.future.map'), sub: `기록한 시·도 ${filled.size} / ${features.length} · 나머지는 다음 여행지`, labels: true }), [features, filled]);
  const links = useMemo(() => signTexture({ w: 800, h: 900, bg: '#3f5a48', fg: '#f5e7c4', border: '#e8c58a', title: t('station.future.next'), sub: 'Next Stop', lines: ['✉ 연락처' + (data.site.links.email ? '' : ' (준비 중)'), '▶ 네이버 클립 · 인스타그램', '📒 노션 상세 포트폴리오' + (data.site.links.notion ? '' : ' (준비 중)'), '📄 일반 포트폴리오', '🗺 여행 지도로 돌아가기'], titleSize: 80, subSize: 36, lineSize: 40, align: 'left' }), [data]);
  const z = HALL.minZ;
  const slots = wallSlots(-36, 2, 'left', 1.8, 2.5);
  return (
    <group>
      {/* 창 밖 풍경 */}
      <mesh position={[0, 2.6, z - 3]}><planeGeometry args={[12, 9]} /><meshBasicMaterial map={view} toneMapped={false} /></mesh>
      {/* 빛 기둥 */}
      <mesh position={[0, 2.2, z + 2.5]} rotation-x={-.55}><planeGeometry args={[4.6, 6]} /><meshBasicMaterial color="#fff1cf" transparent opacity={.07} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
      {/* 편지 책상 */}
      <group position={[-2.9, 0, -41.5]}>
        <mesh position={[0, .78, 0]} material={m.wood} castShadow><boxGeometry args={[2.4, .08, 1.2]} /></mesh>
        {[[-1.1, -.5], [1.1, -.5], [-1.1, .5], [1.1, .5]].map(([x, zz], i) => <mesh key={i} position={[x, .38, zz]} material={m.darkWood}><boxGeometry args={[.08, .76, .08]} /></mesh>)}
        <mesh position={[.75, .9, -.25]} material={m.brass}><cylinderGeometry args={[.12, .14, .06, 12]} /></mesh>
        <mesh position={[.75, 1.25, -.25]} material={m.brass}><cylinderGeometry args={[.015, .015, .7, 6]} /></mesh>
        <mesh position={[.65, 1.55, -.1]} rotation-x={.6} material={m.brass}><coneGeometry args={[.18, .2, 14, 1, true]} /></mesh>
        <pointLight position={[.6, 1.45, 0]} intensity={2.5} distance={3} color="#ffd59a" />
      </group>
      <InfoPanel id="letter" position={[-2.9, 1.42, -41.05]} ry={0} w={.9} h={1.2} tex={let_} label="미래관 · 다음 여행에게" onOpen={() => openModal({ type: 'panel', panel: 'future' })} stand />
      {fillMap && <InfoPanel id="fillmap" position={[6.86, 2.0, -40]} ry={-Math.PI / 2} w={2.0} h={2.45} tex={fillMap.texture} label="앞으로 채워갈 지도" onOpen={() => openModal({ type: 'panel', panel: 'future' })} />}
      {/* 이정표 */}
      <group position={[3.6, 0, -41.2]}>
        <mesh position={[0, 1.2, 0]} material={m.darkWood} castShadow><cylinderGeometry args={[.07, .09, 2.4, 8]} /></mesh>
        {[['#e8c58a', .3], ['#a8b5a0', -.4], ['#b6abc9', .2]].map(([c, r], i) => (
          <mesh key={i} position={[0, 2.1 - i * .38, 0]} rotation-y={r as number} castShadow><boxGeometry args={[1.2, .26, .06]} /><meshStandardMaterial color={c as string} /></mesh>
        ))}
      </group>
      <InfoPanel id="links" position={[1.9, 1.55, -42.6]} ry={0} w={1.1} h={1.24} tex={links} label="연락처 · SNS · 바로가기" onOpen={() => openModal({ type: 'panel', panel: 'future' })} stand />
      {items.slice(0, 2).map((e, i) => frameFor(e, slots[i]))}
    </group>
  );
}

/** 관당 수용량을 넘는 전시물은 '전체 보기' 스탠드에서 열람 */
function Overflow({ byStation }: { byStation: Map<string, { item: ExhibitItem; content: Content }[]> }) {
  const cap: Record<string, number> = { contest: 5, local: 3, incheon: 3, future: 2, departure: 0 };
  const over = [...byStation.entries()].filter(([id, arr]) => arr.length > (cap[id] ?? 0));
  const tex = useMemo(() => signTexture({ w: 600, h: 400, bg: '#3f5a48', border: '#e8c58a', title: '전체 작품 보기', sub: '이 관의 모든 전시물 목록', titleSize: 64, subSize: 30 }), []);
  return (
    <>
      {over.map(([id]) => {
        const zn = ZONES.find((z) => z.id === id)!;
        return <InfoPanel key={id} id={'over-' + id} position={[2.2, 1.2, zn.z1 + 1.2]} ry={0} w={.9} h={.6} tex={tex} label="전체 작품 보기" onOpen={() => openModal({ type: 'all' })} stand />;
      })}
    </>
  );
}

// ======================== 플레이어 / 카메라 ========================
const EYE = 1.55, RADIUS = .32, SPEED = 3.3;
function collide(x: number, z: number): boolean {
  if (x < HALL.minX + RADIUS + .05 || x > HALL.maxX - RADIUS - .05 || z > HALL.maxZ - RADIUS - .1 || z < HALL.minZ + RADIUS + .1) return true;
  const hit = ([a, b, c, d]: Box) => x > a - RADIUS && x < c + RADIUS && z > b - RADIUS && z < d + RADIUS;
  return OBSTACLES.some(hit) || decorObstacles.some(hit);
}

function Player() {
  const { camera, gl } = useThree();
  const pos = useRef(new THREE.Vector3(0, 0, -2.2));
  const yaw = useRef(0), pitch = useRef(0);
  const lastTp = useRef(0);
  const keys = useRef(new Set<string>());
  const promptRef = useRef<string | null>(null);
  const targetRef = useRef<string | null>(null);

  useEffect(() => {
    // 전시관에 들어올 때마다 입구 정면(행선지 안내판·철로 카펫이 보이는 방향)으로 초기화
    pos.current.set(0, 0, -2.2); yaw.current = 0; pitch.current = 0;
    stationStore.set({ player: { x: 0, z: -2.2, yaw: 0 }, zone: 'departure' });
    // 이전 방문 때 남은 순간이동 요청은 무시 (주소로 구역을 지정해 들어온 경우만 따름)
    if (!/#\/station\/\w+/.test(location.hash)) lastTp.current = stationStore.get().teleport?.n ?? 0;
    const el = gl.domElement;
    const blocked = () => !!appStore.get().modal;
    const interact = () => { const id = targetRef.current; if (id) { document.exitPointerLock?.(); interactables.get(id)?.action(); } };
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      if (blocked()) return;
      keys.current.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') { if (targetRef.current) { e.preventDefault(); interact(); } }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    const look = (dx: number, dy: number, k: number) => {
      yaw.current -= dx * k;
      // 마우스를 위로(dy<0) 움직이면 위를 봄 — 상하 반전 없음
      pitch.current = THREE.MathUtils.clamp(pitch.current - dy * k, -1.15, 1.15);
    };
    const mm = (e: MouseEvent) => { if (document.pointerLockElement === el && !blocked()) look(e.movementX, e.movementY, .0022); };
    let drag: { x: number; y: number; moved: number; id: number } | null = null;
    const pd = (e: PointerEvent) => { if (blocked()) return; drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; };
    const pm = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId || document.pointerLockElement === el || blocked()) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX; drag.y = e.clientY; look(dx, dy, e.pointerType === 'touch' ? .006 : .004);
    };
    const pu = (e: PointerEvent) => {
      const d = drag; drag = null; if (!d || blocked()) return;
      if (d.moved > 6) return; // 드래그였음
      if (document.pointerLockElement === el) { interact(); return; }
      // 일반 클릭: 오브젝트 클릭(onClick)이 모달을 열지 않았다면 데스크톱에서는 시선 잠금 시작
      setTimeout(() => {
        if (appStore.get().modal) return;
        if (e.pointerType === 'mouse' && el.requestPointerLock) { try { (el.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* 지원 안 함 → 드래그 모드 */ } }
      }, 0);
    };
    const plc = () => stationStore.set({ locked: document.pointerLockElement === el });
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    document.addEventListener('mousemove', mm); document.addEventListener('pointerlockchange', plc);
    el.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
    const unsub = appStore.subscribe(() => { if (appStore.get().modal) { keys.current.clear(); if (document.pointerLockElement) document.exitPointerLock(); } });
    (window as any).__stationInteract = interact;
    return () => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
      document.removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', plc);
      el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
      unsub(); if (document.pointerLockElement) document.exitPointerLock();
      stationStore.set({ player: { x: pos.current.x, z: pos.current.z, yaw: yaw.current }, prompt: null });
    };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, .1);
    const st = stationStore.get();
    if (st.teleport && st.teleport.n !== lastTp.current) {
      lastTp.current = st.teleport.n; pos.current.set(st.teleport.x, 0, st.teleport.z); yaw.current = st.teleport.yaw; pitch.current = 0;
    }
    // 이동 입력
    const k = keys.current; const blocked = !!appStore.get().modal;
    let f = 0, r = 0;
    if (!blocked) {
      if (k.has('KeyW') || k.has('ArrowUp')) f += 1; if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
      if (k.has('KeyD')) r += 1; if (k.has('KeyA')) r -= 1;
      if (k.has('ArrowLeft')) yaw.current += 1.9 * dt; if (k.has('ArrowRight')) yaw.current -= 1.9 * dt;
      f += -touchInput.my; r += touchInput.mx;
      if (touchInput.lookX || touchInput.lookY) { yaw.current -= touchInput.lookX * 2.2 * dt; }
    }
    const len = Math.hypot(f, r); if (len > 1) { f /= len; r /= len; }
    const sp = SPEED * (k.has('ShiftLeft') || k.has('ShiftRight') ? 1.6 : 1);
    const sy = Math.sin(yaw.current), cy = Math.cos(yaw.current);
    const dx = (-sy * f + cy * r) * sp * dt, dz = (-cy * f - sy * r) * sp * dt;
    const p = pos.current;
    if (!collide(p.x + dx, p.z)) p.x += dx;
    if (!collide(p.x, p.z + dz)) p.z += dz;

    // 카메라 (1인칭)
    camera.position.set(p.x, EYE, p.z);
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ');
    (window as any).__stationCam = { x: p.x, z: p.z, yaw: yaw.current };
    // 구역 / 상호작용 대상
    const zone = zoneAt(p.z).id;
    if (zone !== st.zone) stationStore.set({ zone });
    let best: string | null = null, bestD = 3.1;
    const fx = -sy, fz = -cy;
    interactables.forEach((it) => {
      const ddx = it.x - p.x, ddz = it.z - p.z; const d = Math.hypot(ddx, ddz);
      if (d > bestD) return;
      const dot = (ddx * fx + ddz * fz) / (d || 1);
      if (dot > .45 || d < .9) { best = it.id; bestD = d; }
    });
    targetRef.current = best;
    const label = best ? interactables.get(best)!.label : null;
    if (label !== promptRef.current) { promptRef.current = label; stationStore.set({ prompt: label }); }
    if (touchInput.interact) { touchInput.interact = 0; if (best) { interactables.get(best)!.action(); } }
  });

  return null;
}
