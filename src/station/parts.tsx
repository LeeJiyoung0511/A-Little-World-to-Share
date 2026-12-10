import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { signTexture, plaster, woodFloor, brass } from '../three/textures';
import { interactables } from './layout';
import { SeasonLantern, SeasonPot, WallLamp } from '../three/SeasonProps';
import type { Content } from '../data/types';

// ---------- 공용 재질 ----------
let _m: ReturnType<typeof build> | null = null;
function build() {
  return {
    wall: new THREE.MeshStandardMaterial({ map: plaster([1, 1]), color: '#fbf3e6', roughness: .95 }),
    wainscot: new THREE.MeshStandardMaterial({ map: woodFloor([2, 1]), color: '#9a7058', roughness: .75 }),
    trim: new THREE.MeshStandardMaterial({ color: '#5f7d63', roughness: .7 }),
    wood: new THREE.MeshStandardMaterial({ map: woodFloor([1, 1]), color: '#a88466', roughness: .7 }),
    darkWood: new THREE.MeshStandardMaterial({ map: woodFloor([1, 1]), color: '#74533f', roughness: .7 }),
    brass: new THREE.MeshStandardMaterial({ map: brass(), color: '#e8c58a', roughness: .3, metalness: .7 }),
    glass: new THREE.MeshStandardMaterial({ color: '#e9f3ee', roughness: .05, metalness: 0, transparent: true, opacity: .14, depthWrite: false }),
    leaf: new THREE.MeshStandardMaterial({ color: '#7f9f6e', roughness: .9 }),
    leaf2: new THREE.MeshStandardMaterial({ color: '#97b483', roughness: .9 }),
    flower: new THREE.MeshStandardMaterial({ color: '#f4b6c6', roughness: .8 }),
    pot: new THREE.MeshStandardMaterial({ color: '#f3ebdd', roughness: .8 }),
    terracotta: new THREE.MeshStandardMaterial({ color: '#c99273', roughness: .85 }),
    sage: new THREE.MeshStandardMaterial({ color: '#8fa585', roughness: .9 }),
    leather: new THREE.MeshStandardMaterial({ color: '#8a5440', roughness: .6 }),
    leatherG: new THREE.MeshStandardMaterial({ color: '#6f8a67', roughness: .6 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffc066', emissiveIntensity: 1.6 }),
    iron: new THREE.MeshStandardMaterial({ color: '#3b3934', roughness: .5, metalness: .4 }),
    cream: new THREE.MeshStandardMaterial({ color: '#f3ebdd', roughness: .9 }),
  };
}
export const mats = () => (_m ??= build());
/** 계절별 화분 잎·꽃 색 적용 (공유 재질이라 한 번에 모든 화분에 반영) */
export const plantSeason = { flowerKind: 'none' as 'blossom' | 'hydrangea' | 'berry' | 'none' };
export function applyPlantSeason(leaves: string[], flower: string, kind: typeof plantSeason.flowerKind) {
  const m = mats(); m.leaf.color.set(leaves[0]); m.leaf2.color.set(leaves[1] ?? leaves[0]); m.flower.color.set(flower || '#ffffff');
  plantSeason.flowerKind = flower ? kind : 'none';
}

/** 아치형 창 구멍이 있는 벽 (Shape + Extrude) */
export interface ArchWin { u: number; w: number; y0: number; y1: number } // u: 중심(벽 길이 방향), y1: 사각부 상단(아치는 그 위 반원)
export function ArchedWall({ length, height, thickness = .3, windows, position, rotationY, material, inside }: { length: number; height: number; thickness?: number; windows: ArchWin[]; position: [number, number, number]; rotationY: number; material?: THREE.Material; inside: 1 | -1 /* 실내 쪽: +1 = 로컬 z=두께 면, -1 = 로컬 z=0 면 */ }) {
  const m = mats();
  const geo = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(length, 0); s.lineTo(length, height); s.lineTo(0, height); s.closePath();
    for (const w of windows) {
      const h = new THREE.Path(); const r = w.w / 2;
      h.moveTo(w.u - r, w.y0); h.lineTo(w.u + r, w.y0); h.lineTo(w.u + r, w.y1); h.absarc(w.u, w.y1, r, 0, Math.PI, false); h.lineTo(w.u - r, w.y0);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false, curveSegments: 18 });
    // UV 를 월드 크기 기준으로 (텍스처 반복 자연스럽게)
    const uv = g.attributes.uv as THREE.BufferAttribute; const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3.2, pos.getY(i) / 3.2);
    return g;
  }, [length, height, thickness, JSON.stringify(windows)]);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh geometry={geo} material={material ?? m.wall} receiveShadow castShadow />
      {windows.map((w, i) => <WindowFrame key={i} w={w} t={thickness} inside={inside} />)}
    </group>
  );
}
function WindowFrame({ w, t, inside }: { w: ArchWin; t: number; inside: 1 | -1 }) {
  const m = mats(); const r = w.w / 2; const hRect = w.y1 - w.y0;
  const bars = Math.max(1, Math.round(w.w / .8));
  return (
    <group position={[w.u, 0, t / 2]}>
      {/* 유리 */}
      <mesh position={[0, w.y0 + hRect / 2, 0]} material={m.glass}><planeGeometry args={[w.w, hRect]} /></mesh>
      <mesh position={[0, w.y1, 0]} material={m.glass}><circleGeometry args={[r, 24, 0, Math.PI]} /></mesh>
      {/* 창살: 사각부 격자 + 아치부는 아래 중심에서 퍼지는 부채살 (가운데 막대가 사각부로 삐져나오지 않게) */}
      {Array.from({ length: bars - 1 }).map((_, i) => (
        <mesh key={i} position={[-r + (i + 1) * (w.w / bars), w.y0 + hRect / 2, 0]} material={m.trim}><boxGeometry args={[.05, hRect, .06]} /></mesh>
      ))}
      {[.33, .66].map((f) => <mesh key={f} position={[0, w.y0 + hRect * f, 0]} material={m.trim}><boxGeometry args={[w.w - .02, .05, .06]} /></mesh>)}
      <mesh position={[0, w.y1, 0]} material={m.trim}><boxGeometry args={[w.w - .02, .07, .07]} /></mesh>
      <mesh position={[0, w.y1, 0]} material={m.trim}><torusGeometry args={[r - .02, .05, 6, 24, Math.PI]} /></mesh>
      {(bars % 2 === 0 ? (w.w > 1.6 ? [45, 90, 135] : [90]) : (w.w > 1.6 ? [35, 70, 110, 145] : [60, 120])).map((deg) => {
        const a = (deg * Math.PI) / 180, L = r - .07;
        return <mesh key={deg} position={[Math.cos(a) * L / 2, w.y1 + Math.sin(a) * L / 2, 0]} rotation-z={a - Math.PI / 2} material={m.trim}><boxGeometry args={[.045, L, .06]} /></mesh>;
      })}
      <mesh position={[0, w.y1 + .01, 0]} material={m.trim}><cylinderGeometry args={[Math.min(.16, r * .18), Math.min(.16, r * .18), .07, 16, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      {/* 창턱: 벽 두께 전체를 덮고 실내 쪽으로 22cm 돌출 (창 구멍 아랫면이 드러나 깜빡이지 않도록 살짝 위로) */}
      {w.y0 > .1 && <mesh position={[0, w.y0 - .02, inside * .11]} material={m.wood} receiveShadow><boxGeometry args={[w.w + .25, .1, t + .22]} /></mesh>}
    </group>
  );
}

/** 화분: 계절 콘셉트 화분 (작은 화분 / tall = 작은 나무 화분) */
export function Plant({ position, s = 1, tall = false }: { position: [number, number, number]; s?: number; tall?: boolean }) {
  const ry = (Math.abs(position[0] * 3.1 + position[2] * 1.7) % 6.28);
  return <SeasonPot position={position} scale={tall ? s * .95 : s * .85} tall={tall} rotation={[0, ry, 0]} />;
}

/** 걸이 랜턴: 계절 콘셉트 랜턴 사용. position = 예전 랜턴 몸통 중심 기준 */
export function Lantern({ position, hang = 0, scale = 1 }: { position: [number, number, number]; hang?: number; scale?: number }) {
  return <SeasonLantern position={[position[0], position[1] + .34 * scale, position[2]]} hang={hang} scale={scale} />;
}

export function Suitcase({ position, rot = 0, green = false, s = 1 }: { position: [number, number, number]; rot?: number; green?: boolean; s?: number }) {
  const m = mats();
  return (
    <group position={position} rotation-y={rot} scale={s}>
      <mesh position={[0, .25, 0]} material={green ? m.leatherG : m.leather} castShadow><boxGeometry args={[.8, .5, .3]} /></mesh>
      {[-.3, .3].map((x) => <mesh key={x} position={[x, .25, 0]} material={m.darkWood}><boxGeometry args={[.06, .52, .32]} /></mesh>)}
      <mesh position={[0, .54, 0]} material={m.brass}><torusGeometry args={[.08, .015, 6, 12, Math.PI]} /></mesh>
    </group>
  );
}

/** 상호작용 가능한 오브젝트 등록 훅 */
export function useInteract(id: string, pos: [number, number, number], label: string, action: () => void) {
  const a = useRef(action); a.current = action;
  useEffect(() => {
    interactables.set(id, { id, x: pos[0], y: pos[1], z: pos[2], label, action: () => a.current() });
    return () => { interactables.delete(id); };
  }, [id, pos[0], pos[1], pos[2], label]);
}

/** 이미지 텍스처 (실패 시 null) */
export function useImageTexture(url?: string) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) { setTex(null); return; }
    let alive = true;
    new THREE.TextureLoader().setCrossOrigin('anonymous').load(url, (t) => { if (!alive) return; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; setTex(t); }, undefined, () => alive && setTex(null));
    return () => { alive = false; };
  }, [url]);
  return tex;
}

/** 작품 액자: 세로형 9:16 / 가로형 16:9, 눈높이 배치, 클릭·E 로 상세 열기 */
export function ExhibitFrame({ content, x, z, ry, catLabel, catColor, featured, note, onOpen }: { content: Content; x: number; z: number; ry: number; catLabel: string; catColor: string; featured?: boolean; note?: string; onOpen: () => void }) {
  const m = mats();
  const vertical = (content.video?.orientation ?? 'vertical') === 'vertical';
  const w = vertical ? .96 : 1.9, h = vertical ? 1.7 : 1.07;
  const cy = 1.72;
  const img = useImageTexture(content.thumbnail || undefined);
  const hasVid = !!(content.video?.url || content.video?.embedUrl);
  const placeholder = useMemo(() => signTexture({
    w: vertical ? 540 : 960, h: vertical ? 960 : 540, bg: '#efe4cf', fg: '#5a4636', border: catColor, serif: true, radius: 6,
    badge: catLabel, title: content.title, sub: hasVid ? '▶ 영상 보기' : '영상 · 자료 준비 중', titleSize: vertical ? 64 : 62, subSize: 32,
  }), [content.title, catLabel, catColor, vertical, hasVid]);
  const plaque = useMemo(() => signTexture({ w: 640, h: 170, bg: '#3f5a48', fg: '#f5e7c4', title: content.title, sub: note || catLabel, titleSize: 46, subSize: 28, radius: 14 }), [content.title, note, catLabel]);
  const [hover, setHover] = useState(false);
  const glow = useRef<THREE.Mesh>(null!);
  useFrame((s) => { if (glow.current) (glow.current.material as THREE.MeshBasicMaterial).opacity = (hover ? .45 : featured ? .2 : .06) + Math.sin(s.clock.elapsedTime * 2) * .05; });
  // 월드 좌표 상호작용 지점 (벽에서 앞으로 0.6m)
  const nx = Math.sin(ry), nz = Math.cos(ry);
  useInteract('ex-' + content.id + x + z, [x + nx * .3, cy, z + nz * .3], content.title, onOpen);
  const open = (e: any) => { e.stopPropagation(); if (e.delta > 6) return; onOpen(); };
  return (
    <group position={[x, 0, z]} rotation-y={ry}>
      {/* 은은한 테두리 빛 (상호작용 표시) */}
      <mesh ref={glow} position={[0, cy, .03]}><planeGeometry args={[w + .22, h + .22]} /><meshBasicMaterial color={featured ? '#ffd88a' : '#fff1cf'} transparent opacity={.15} depthWrite={false} /></mesh>
      <mesh position={[0, cy, .06]} material={m.darkWood} castShadow onClick={open} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
        <boxGeometry args={[w + .16, h + .16, .08]} />
      </mesh>
      <mesh position={[0, cy, .125]} onClick={open}><planeGeometry args={[w, h]} /><meshStandardMaterial map={img ?? placeholder} roughness={.8} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
      {hasVid && <mesh position={[0, cy, .14]}><circleGeometry args={[.16, 24]} /><meshBasicMaterial color="#ffffff" transparent opacity={.75} /></mesh>}
      {featured && <mesh position={[w / 2 - .05, cy + h / 2 - .05, .15]}><circleGeometry args={[.1, 5]} /><meshStandardMaterial color="#e8c58a" emissive="#e8b04a" emissiveIntensity={.6} /></mesh>}
      <mesh position={[0, cy - h / 2 - .3, .09]} onClick={open}><planeGeometry args={[Math.max(.95, w * .8), .25]} /><meshStandardMaterial map={plaque} /></mesh>
      <WallLamp position={[0, cy + h / 2 + .44, .02]} height={.5} spot={{ cx: 0, cy: -(h / 2 + .44), w: w + .16, h: h + .16, z: .105 }} fallback={<Lantern position={[0, cy + h / 2 + .42, .3]} />} />
    </group>
  );
}

/** 텍스트 패널 (벽걸이/스탠드) */
export function InfoPanel({ id, position, ry = 0, w = 1.6, h = 1.0, tex, label, onOpen, stand = false, frame = '#7a5844' }: { id: string; position: [number, number, number]; ry?: number; w?: number; h?: number; tex: THREE.Texture; label: string; onOpen?: () => void; stand?: boolean; frame?: string }) {
  const nx = Math.sin(ry), nz = Math.cos(ry);
  useInteract(id, [position[0] + nx * .3, position[1], position[2] + nz * .3], label, onOpen ?? (() => {}));
  const click = (e: any) => { if (!onOpen) return; e.stopPropagation(); if (e.delta > 6) return; onOpen(); };
  return (
    <group position={position} rotation-y={ry}>
      <mesh position={[0, 0, -.045]} castShadow onClick={click}><boxGeometry args={[w + .1, h + .1, .05]} /><meshStandardMaterial color={frame} roughness={.7} /></mesh>
      <mesh position={[0, 0, .01]} onClick={click}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={.9} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
      {stand && <>
        <mesh position={[-w / 2 + .1, -position[1] / 2, -.1]} rotation-x={-.12} material={mats().darkWood}><boxGeometry args={[.05, position[1] + .2, .05]} /></mesh>
        <mesh position={[w / 2 - .1, -position[1] / 2, -.1]} rotation-x={-.12} material={mats().darkWood}><boxGeometry args={[.05, position[1] + .2, .05]} /></mesh>
        <mesh position={[0, -position[1] / 2, -.35]} rotation-x={.3} material={mats().darkWood}><boxGeometry args={[.05, position[1] + .2, .05]} /></mesh>
      </>}
    </group>
  );
}
