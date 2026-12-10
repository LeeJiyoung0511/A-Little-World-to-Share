import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useData } from '../data/context';
import type { DecorItem } from '../data/types';
import { Plant, Suitcase, mats } from './parts';
import { SeasonLamp } from '../three/SeasonProps';
import type { Box } from './layout';

/** 장식 오브젝트 종류: 이름, 바닥 크기(반폭 x, 반깊이 z, s=1 기준) */
export const DECOR_TYPES: Record<string, { label: string; half: [number, number] }> = {
  pot: { label: '화분', half: [.3, .3] },
  potTall: { label: '큰 화분', half: [.32, .32] },
  lamp: { label: '가로등', half: [.35, .35] },
  lampLit: { label: '가로등 (불빛)', half: [.35, .35] },
  bench: { label: '벤치', half: [1.18, .4] },
  suitcase: { label: '여행 가방', half: [.42, .18] },
  suitcaseGreen: { label: '초록 가방', half: [.42, .18] },
  globeCase: { label: '지구본 + 가방', half: [.46, .2] },
  trophy: { label: '트로피 받침', half: [.6, .6] },
  planDesk: { label: '기획 노트 책상', half: [.72, .38] },
  cabbageCrate: { label: '배추 상자', half: [.66, .56] },
  xmasTree: { label: '크리스마스 트리', half: [1.0, 1.0] },
};

/** 장식 충돌 박스 (layout.json 에서 계산, 플레이어 충돌에 사용) */
export const decorObstacles: Box[] = [];
function footprint(it: DecorItem): Box | null {
  const t = DECOR_TYPES[it.type]; if (!t || it.y > .4) return null; // 선반 위 물건은 충돌 없음
  const [hx, hz] = [t.half[0] * it.s, t.half[1] * it.s];
  const c = Math.abs(Math.cos(it.ry)), sn = Math.abs(Math.sin(it.ry));
  const ex = hx * c + hz * sn, ez = hx * sn + hz * c;
  return [it.x - ex, it.z - ez, it.x + ex, it.z + ez];
}

/** 전시관 장식 레이어: layout.json 의 오브젝트를 그립니다 */
export function DecorLayer({ christmas }: { christmas: boolean }) {
  const data = useData();
  const items = data.layout.station;
  useEffect(() => {
    decorObstacles.length = 0;
    for (const it of items) { if (it.type === 'xmasTree' && !christmas) continue; const b = footprint(it); if (b) decorObstacles.push(b); }
  }, [items, christmas]);
  return (
    <group>
      {items.map((it) => (it.type === 'xmasTree' && !christmas) ? null : (
        <group key={it.id} position={[it.x, it.y, it.z]} rotation={[0, it.ry, 0]} scale={it.s}>
          <DecorModel type={it.type} />
        </group>
      ))}
    </group>
  );
}

export function DecorModel({ type }: { type: string }) {
  const m = mats();
  switch (type) {
    case 'pot': return <Plant position={[0, 0, 0]} s={1} />;
    case 'potTall': return <Plant position={[0, 0, 0]} s={1} tall />;
    case 'lamp': return <SeasonLamp position={[0, 0, 0]} />;
    case 'lampLit': return <SeasonLamp position={[0, 0, 0]} light />;
    case 'bench': return <Bench position={[0, 0, 0]} ry={0} />;
    case 'suitcase': return <Suitcase position={[0, 0, 0]} />;
    case 'suitcaseGreen': return <Suitcase position={[0, 0, 0]} green />;
    case 'globeCase': return (
      <group>
        <Suitcase position={[0, 0, 0]} rot={1.3} s={1.1} />
        <mesh position={[0, .85, 0]}><sphereGeometry args={[.25, 20, 14]} /><meshStandardMaterial color="#9fc1c4" roughness={.5} /></mesh>
        <mesh position={[0, .85, 0]} rotation-z={.4}><torusGeometry args={[.29, .015, 6, 24]} /><meshStandardMaterial color="#c99b55" metalness={.6} /></mesh>
      </group>
    );
    case 'trophy': return (
      <group>
        <mesh position={[0, .5, 0]} material={m.darkWood} castShadow><cylinderGeometry args={[.55, .6, 1, 20]} /></mesh>
        <mesh position={[0, 1.02, 0]} material={m.brass}><cylinderGeometry args={[.58, .58, .04, 20]} /></mesh>
        <group position={[0, 1.05, 0]}>
          <mesh position={[0, .08, 0]} material={m.brass}><cylinderGeometry args={[.16, .2, .16, 12]} /></mesh>
          <mesh position={[0, .35, 0]} material={m.brass}><cylinderGeometry args={[.03, .05, .4, 8]} /></mesh>
          <mesh position={[0, .68, 0]} material={m.brass} castShadow><cylinderGeometry args={[.24, .1, .35, 16, 1, true]} /></mesh>
          {[-1, 1].map((sd) => <mesh key={sd} position={[sd * .26, .7, 0]} rotation-z={sd * Math.PI / 2} material={m.brass}><torusGeometry args={[.09, .02, 6, 12, Math.PI]} /></mesh>)}
        </group>
      </group>
    );
    case 'planDesk': return (
      <group>
        <mesh position={[0, .75, 0]} material={m.wood} castShadow><boxGeometry args={[1.4, .06, .7]} /></mesh>
        {[-.62, .62].map((x) => <mesh key={x} position={[x, .37, 0]} material={m.darkWood}><boxGeometry args={[.06, .74, .6]} /></mesh>)}
        <mesh position={[-.2, .8, 0]} rotation-y={.2} material={m.cream}><boxGeometry args={[.6, .04, .42]} /></mesh>
        <mesh position={[.35, .82, .05]} material={m.leather}><boxGeometry args={[.3, .08, .4]} /></mesh>
      </group>
    );
    case 'cabbageCrate': return (
      <group>
        <mesh position={[0, .3, 0]} material={m.wood} castShadow><boxGeometry args={[1.3, .6, 1.1]} /></mesh>
        {[[-.3, -.25], [.3, -.25], [-.3, .25], [.3, .25], [0, 0]].map(([x, z], i) => (
          <group key={i} position={[x, .78 + (i === 4 ? .18 : 0), z]} rotation-z={(i - 2) * .2}>
            <mesh scale={[1, 1.5, 1]}><sphereGeometry args={[.2, 14, 10]} /><meshStandardMaterial color="#eef1d8" roughness={.8} /></mesh>
            <mesh position={[0, .1, 0]} scale={[1.1, 1.2, 1.1]}><sphereGeometry args={[.19, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#8fb46b" roughness={.85} /></mesh>
          </group>
        ))}
      </group>
    );
    case 'xmasTree': return <ChristmasTree position={[0, 0, 0]} />;
    default: return <mesh position={[0, .25, 0]}><boxGeometry args={[.5, .5, .5]} /><meshStandardMaterial color="#c9a463" /></mesh>;
  }
}

export function Bench({ position, ry }: { position: [number, number, number]; ry: number }) {
  const m = mats();
  return (
    <group position={position} rotation-y={ry}>
      <mesh position={[0, .45, 0]} material={m.sage} castShadow><boxGeometry args={[2.2, .14, .62]} /></mesh>
      <mesh position={[0, .85, -.3]} rotation-x={-.12} material={m.sage} castShadow><boxGeometry args={[2.2, .7, .1]} /></mesh>
      {[-1.13, 1.13].map((x) => <mesh key={x} position={[x, .5, 0]} material={m.wood} castShadow><boxGeometry args={[.1, 1, .7]} /></mesh>)}
      <mesh position={[.5, .62, -.15]} rotation-x={-.3} material={m.cream}><boxGeometry args={[.45, .4, .14]} /></mesh>
    </group>
  );
}

export function ChristmasTree({ position }: { position: [number, number, number] }) {
  const g = useRef<THREE.Group>(null!);
  useFrame((s) => g.current.children.forEach((c, i) => ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + Math.sin(s.clock.elapsedTime * 2.5 + i) * .8));
  return (
    <group position={position}>
      <mesh position={[0, .3, 0]}><cylinderGeometry args={[.35, .4, .6, 12]} /><meshStandardMaterial color="#98745f" /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[0, 1.0 + i * .75, 0]} castShadow><coneGeometry args={[1.1 - i * .3, 1.2, 14]} /><meshStandardMaterial color="#4f7d5a" roughness={.9} /></mesh>)}
      <mesh position={[0, 3.0, 0]}><octahedronGeometry args={[.18]} /><meshStandardMaterial color="#ffd36b" emissive="#ffc94a" emissiveIntensity={1.5} /></mesh>
      <group ref={g}>
        {Array.from({ length: 22 }).map((_, i) => { const a = i * 2.4, y = .8 + (i / 22) * 2.0, r = 1.0 - (i / 22) * .75; return <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}><sphereGeometry args={[.05, 8, 6]} /><meshStandardMaterial color={['#ffd36b', '#ff8c7a', '#9fd0ff'][i % 3]} emissive={['#ffd36b', '#ff6c5a', '#7fb8ff'][i % 3]} /></mesh>; })}
      </group>
      {[[.7, .3], [-.6, .5], [.2, .8]].map(([x, z], i) => <mesh key={i} position={[x, .18, z]} castShadow><boxGeometry args={[.36, .36, .36]} /><meshStandardMaterial color={['#c8453f', '#e8c58a', '#8fa585'][i]} /></mesh>)}
    </group>
  );
}
