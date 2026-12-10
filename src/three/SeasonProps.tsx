import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ModelGlow } from '../data/types';
import * as THREE from 'three';
import { useData } from '../data/context';
import { loadNormalized } from './glb';
import { useSeason } from '../data/context';
import { buildLamp, buildLanternHead, buildPot, buildTree, cached, glowMaterial, propMaterial, toSeasonKey, type SeasonKey } from './seasonProps';

/** 현재 계절(설정/날짜 기준) 키 */
export function useSeasonKey(override?: SeasonKey): SeasonKey {
  const { season } = useSeason();
  return override ?? toSeasonKey(season.id);
}

type P = { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number; season?: SeasonKey };

/** 계절 나무 (높이 약 2.4 × scale) */
export function SeasonTree({ position, rotation, scale = 1, season }: P) {
  const s = useSeasonKey(season);
  const model = useSeasonModel(s);
  const geo = useMemo(() => cached(`tree:${s}:1`, () => buildTree(s, 1)), [s]);
  const proc = <mesh geometry={geo} material={propMaterial()} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;
  if (model?.tree) return <GLBProp url={model.tree} height={2.4} fallback={proc} position={position} rotation={rotation} scale={scale} />;
  return proc;
}

/** 계절 화분 (높이 약 1.0, tall 이면 작은 나무 화분 약 1.9) */
export function SeasonPot({ position, rotation, scale = 1, season, tall = false, hi = false }: P & { tall?: boolean; hi?: boolean }) {
  const s = useSeasonKey(season);
  const model = useSeasonModel(s);
  const geo = useMemo(() => cached(`pot:${s}:${tall}`, () => buildPot(s, tall)), [s, tall]);
  const proc = <mesh geometry={geo} material={propMaterial()} position={position} rotation={rotation} scale={scale} castShadow receiveShadow />;
  const url = tall ? (model?.potTall || (hi ? model?.pot : model?.potLow) || model?.pot) : ((hi ? model?.pot : model?.potLow) || model?.pot);
  if (url) return <GLBProp url={url} height={tall ? 1.9 : 1.0} fallback={proc} position={position} rotation={rotation} scale={scale} />;
  return proc;
}

/** 정원 가로등 (높이 약 2.3 × scale). light=true 면 실제 점광원 추가 */
export function SeasonLamp({ position, rotation, scale = 1, season, light = false, intensity = 3 }: P & { light?: boolean; intensity?: number }) {
  const s = useSeasonKey(season);
  const model = useSeasonModel(s);
  const lamp = useMemo(() => cached(`lamp:${s}`, () => buildLamp(s, 1)), [s]);
  if (model?.lamp) {
    return (
      <group position={position} rotation={rotation} scale={scale}>
        <GLBProp url={model.lamp} height={2.3} yaw={model.lampYaw ?? 0} glow={model.lampGlow} lightIntensity={light ? intensity : 0} lightDistance={4.5 * scale} fallback={<ProcLamp lamp={lamp} light={false} intensity={0} />} />
        {light && !model.lampGlow && <pointLight position={[0, 1.75, 0]} color="#ffc878" intensity={intensity} distance={4.5 * scale} decay={1.8} />}
      </group>
    );
  }
  return <ProcLamp lamp={lamp} position={position} rotation={rotation} scale={scale} light={light} intensity={intensity} />;
}
function ProcLamp({ lamp, position, rotation, scale = 1, light, intensity }: { lamp: ReturnType<typeof buildLamp>; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number; light: boolean; intensity: number }) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={lamp.body} material={propMaterial()} castShadow />
      <mesh geometry={lamp.glow} material={glowMaterial()} />
      {light && <pointLight position={lamp.lightPos} color="#ffc878" intensity={intensity} distance={4.5 * scale} decay={1.8} />}
    </group>
  );
}

/** 걸이형 랜턴 (원점 = 고리). hang > 0 이면 위로 줄을 늘어뜨림 */
export function SeasonLantern({ position, rotation, scale = 1, season, hang = 0 }: P & { hang?: number }) {
  const s = useSeasonKey(season);
  const head = useMemo(() => cached(`lantern:${s}`, () => buildLanternHead(s)), [s]);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {hang > 0 && <mesh position={[0, hang / 2, 0]}><cylinderGeometry args={[.008, .008, hang, 4]} /><meshStandardMaterial color="#3b3934" /></mesh>}
      <mesh geometry={head.body} material={propMaterial()} castShadow />
      <mesh geometry={head.glow} material={glowMaterial()} />
    </group>
  );
}

/**
 * 벽 조명. 계절 모델(wallLamp)이 있으면 벽에 붙는 GLB 조명을, 없으면 fallback(기존 랜턴)을 보여줍니다.
 * position = 벽면 위의 받침판 중심, 로컬 +z = 벽 바깥(실내 쪽). height = 조명 전체 높이.
 */
export function WallLamp({ position, rotation, height = .55, season, fallback, spot }: P & { height?: number; fallback: React.ReactNode; spot?: SpotTarget }) {
  const s = useSeasonKey(season);
  const model = useSeasonModel(s);
  const [bulb, setBulb] = useState<[number, number, number] | null>(null);
  if (!model?.wallLamp) return <>{fallback}</>;
  return (
    <group position={position} rotation={rotation}>
      <GLBProp url={model.wallLamp} height={height} glow={model.wallLampGlow} wall={!spot} fallback={fallback} position={[0, -height / 2, 0]}
        onBulb={spot ? (b, zBack) => setBulb([b[0], b[1] - height / 2, b[2] - zBack]) : undefined} />
      {spot && bulb && <SpotFx bulb={bulb} spot={spot} />}
    </group>
  );
}

/** 스포트라이트가 비출 대상 (WallLamp 좌표계: 원점 = 받침판 중심, z=0 = 벽면) */
export type SpotTarget = { cx: number; cy: number; w: number; h: number; z: number };

/** 벽 조명이 아래 작품을 비추는 효과: 빛줄기(원뿔) + 작품 위 빛 웅덩이 + 벽에 번지는 빛 */
function SpotFx({ bulb, spot }: { bulb: [number, number, number]; spot: SpotTarget }) {
  const beam = useMemo(() => {
    // 전구에서 곧장 아래로 떨어지는 타원 원뿔: 좌우로 넓게(Rx), 벽 쪽 깊이(Rz)는 뒤쪽 가장자리가
    // 아래 끝에서야 액자 면에 닿도록 맞춰 벽·액자 속으로 파고들지 않게 함
    const top = new THREE.Vector3(...bulb);
    const bottomY = spot.cy - spot.h * .5 - .15;
    const len = Math.max(.3, top.y - bottomY);
    const rx = spot.w * .78, rz = Math.max(.05, bulb[2] - spot.z - .015);
    const geo = new THREE.CylinderGeometry(.07, 1, len, 48, 1, true);
    geo.translate(0, -len / 2, 0); geo.scale(rx, 1, rz);
    return { geo, top };
  }, [bulb, spot]);
  const mats = useRef<THREE.Material[]>([]);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((st) => {
    const t = st.clock.elapsedTime + seed; const f = 1 + Math.sin(t * 1.7) * .03 + Math.sin(t * 4.3) * .015;
    const [b, p, w] = mats.current as THREE.MeshBasicMaterial[];
    if (b) b.opacity = .2 * f; if (p) p.opacity = .5 * f; if (w) w.opacity = .55 * f;
  });
  return (
    <group>
      {/* 빛줄기 */}
      <mesh geometry={beam.geo} position={beam.top} renderOrder={3}>
        <meshBasicMaterial ref={(m) => { if (m) mats.current[0] = m; }} map={beamTexture()} color="#ffd9a0" transparent opacity={.2} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* 작품 위 빛 웅덩이 */}
      <mesh position={[spot.cx, (bulb[1] + spot.cy - spot.h * .62) / 2, spot.z + .012]} renderOrder={4}>
        <planeGeometry args={[spot.w * 1.7, bulb[1] - spot.cy + spot.h * .62]} />
        <meshBasicMaterial ref={(m) => { if (m) mats.current[1] = m; }} map={poolTexture()} color="#ffd59a" transparent opacity={.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      {/* 액자 둘레 벽면으로 번지는 빛 */}
      <mesh position={[spot.cx, (bulb[1] + spot.cy - spot.h * .75) / 2, .006]} renderOrder={2}>
        <planeGeometry args={[spot.w * 2.8, bulb[1] - spot.cy + spot.h * .75]} />
        <meshBasicMaterial ref={(m) => { if (m) mats.current[2] = m; }} map={poolTexture()} color="#ffc77a" transparent opacity={.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** 빛줄기 텍스처: 위(전구 쪽)가 밝고 아래로 사라짐 */
let _beamTex: THREE.Texture | null = null;
function beamTexture() {
  if (_beamTex) return _beamTex;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 128); // 원기둥 uv: v=1 위, 캔버스 y=0 이 위
  gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.4, 'rgba(255,255,255,.5)'); gr.addColorStop(.8, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  _beamTex = new THREE.CanvasTexture(c); _beamTex.colorSpace = THREE.SRGBColorSpace; return _beamTex;
}
/** 빛 웅덩이 텍스처: 위쪽 가운데가 가장 밝고, 아래로 갈수록 넓게 퍼지며 옅어지는 원뿔형 */
let _poolTex: THREE.Texture | null = null;
function poolTexture() {
  if (_poolTex) return _poolTex;
  const W = 128, H = 192; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1); // 0 = 위
    const half = .12 + v * .4; // 위(전구)는 좁고 아래로 갈수록 넓어짐
    const vert = Math.pow(1 - v, .7) * Math.min(1, v * 8 + .4);
    for (let x = 0; x < W; x++) {
      const u = Math.abs(x / (W - 1) - .5) / half;
      const a = Math.max(0, 1 - u * u) * vert;
      const i = (y * W + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  g.putImageData(img, 0, 0);
  _poolTex = new THREE.CanvasTexture(c); _poolTex.colorSpace = THREE.SRGBColorSpace; return _poolTex;
}

/** 계절 GLB 모델 설정 */
function useSeasonModel(s: SeasonKey) { const d = useData(); return d.site.seasonModels?.[s]; }

/** GLB 소품: 정규화된 원본을 복제해 표시 (로딩 중/실패 시 fallback). glow 가 있으면 전구가 빛나고 빛 번짐을 그립니다. wall=true 면 뒷면을 z=0 에 맞춤 */
function GLBProp({ url, height, yaw = 0, fallback, glow, wall = false, lightIntensity = 0, lightDistance = 4.5, onBulb, ...rest }: { url: string; height: number; yaw?: number; fallback: React.ReactNode; glow?: ModelGlow; wall?: boolean; lightIntensity?: number; lightDistance?: number; onBulb?: (b: [number, number, number], zBack: number) => void; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true; setObj(null); setFailed(false);
    loadNormalized(url, height, yaw).then((o) => { if (!alive) return; if (o) { if (glow) patchGlow(o, glow); setObj(o.clone(true)); } else setFailed(true); });
    return () => { alive = false; };
  }, [url, height, yaw, glow]);
  // 정규화된 좌표계에서의 전구 위치 / 벽 맞춤 오프셋
  const info = useMemo(() => {
    if (!obj) return null;
    const inner = obj.children[0]; inner.updateMatrix(); obj.updateMatrixWorld(true);
    const bulb = glow ? new THREE.Vector3(...glow.c).applyMatrix4(inner.matrix) : null;
    const zBack = (wall || onBulb) ? new THREE.Box3().setFromObject(obj).min.z : 0;
    return { bulb, zBack, r: glow ? (glow.halo ?? glow.r) * inner.scale.x : 0 };
  }, [obj, glow, wall]);
  useEffect(() => { if (info?.bulb && onBulb) onBulb(info.bulb.toArray() as [number, number, number], info.zBack); }, [info]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!obj || !info) return failed ? <>{fallback}</> : null;
  return (
    <group {...rest}>
      <group position-z={-info.zBack}>
        <primitive object={obj} />
        {info.bulb && <Halo position={info.bulb.toArray() as [number, number, number]} r={info.r} color={glow?.color ?? '#ffc56e'} strength={glow?.strength ?? 1} wall={wall} wallZ={info.zBack} />}
        {info.bulb && lightIntensity > 0 && <pointLight position={info.bulb.toArray() as [number, number, number]} color="#ffc878" intensity={lightIntensity} distance={lightDistance} decay={1.8} />}
      </group>
    </group>
  );
}

/** 전구 부분(glow.c 를 중심으로 반지름 glow.r 안의 밝은 색)을 스스로 빛나게 하는 재질 패치 (원본당 한 번) */
function patchGlow(root: THREE.Object3D, glow: ModelGlow) {
  // 압축(quantize)된 모델은 정점 좌표에 노드 변환이 따로 붙어 있으므로, 원본 모델 좌표로 되돌리는 행렬을 함께 넘김
  const inner = root.children[0]; root.updateMatrixWorld(true);
  const invInner = new THREE.Matrix4().copy(inner.matrixWorld).invert();
  root.traverse((c: any) => {
    if (!c.isMesh || c.material.userData.glowPatched) return;
    const m = c.material as THREE.MeshStandardMaterial;
    m.userData.glowPatched = true;
    const k = (glow.strength ?? 1) * 2.6;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlowRel = { value: new THREE.Matrix4().multiplyMatrices(invInner, c.matrixWorld) };
      sh.uniforms.uGlowC = { value: new THREE.Vector3(...glow.c) }; sh.uniforms.uGlowR = { value: glow.r }; sh.uniforms.uGlowK = { value: k };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjPos; uniform mat4 uGlowRel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = (uGlowRel * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjPos; uniform vec3 uGlowC; uniform float uGlowR; uniform float uGlowK;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float gIn = 1.0 - smoothstep(uGlowR * .95, uGlowR * 1.2, distance(vObjPos, uGlowC));
          vec3 gc = diffuseColor.rgb;
          // 전구 색(연노랑·연두)만 골라냄: 분홍 갓(g/r 낮음)·파란 기 있는 색은 제외
          float gBright = smoothstep(.15, .3, gc.g) * smoothstep(.45, .6, gc.g / max(gc.r, .001)) * (1.0 - smoothstep(.55, .75, gc.b / max(gc.g, .001)));
          float gm = gIn * gBright;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, .93, .72), gm * .6);
          totalEmissiveRadiance += vec3(1.0, .78, .42) * gm * uGlowK;`);
    };
    m.customProgramCacheKey = () => 'glow:' + glow.c.join(',') + ':' + glow.r;
    m.needsUpdate = true;
  });
}

/** 전구 주변의 부드러운 빛 번짐 (가산 혼합 스프라이트, 은은하게 일렁임) */
let _haloTex: THREE.Texture | null = null;
function haloTexture() {
  if (_haloTex) return _haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,255,255,.75)'); gr.addColorStop(.45, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  _haloTex = new THREE.CanvasTexture(c); _haloTex.colorSpace = THREE.SRGBColorSpace; return _haloTex;
}
function Halo({ position, r, color, strength, wall = false, wallZ = 0 }: { position: [number, number, number]; r: number; color: string; strength: number; wall?: boolean; wallZ?: number }) {
  const ref = useRef<THREE.Sprite>(null!);
  const core = useRef<THREE.Sprite>(null!);
  const wash = useRef<THREE.Mesh>(null!);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((st) => {
    const t = st.clock.elapsedTime + seed;
    const f = 1 + Math.sin(t * 2.1) * .05 + Math.sin(t * 5.3) * .025;
    if (ref.current) { ref.current.scale.setScalar(r * (wall ? 11 : 9) * f); (ref.current.material as THREE.SpriteMaterial).opacity = (wall ? .85 : .7) * strength * f; }
    if (core.current) (core.current.material as THREE.SpriteMaterial).opacity = .9 * strength * f;
    if (wash.current) (wash.current.material as THREE.MeshBasicMaterial).opacity = .95 * strength * f;
  });
  return (
    <group>
      {/* 넓은 빛 번짐 */}
      <sprite ref={ref} position={position} scale={r * 9} renderOrder={5}>
        <spriteMaterial map={haloTexture()} color={color} transparent opacity={.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {/* 전구 둘레의 밝은 심지 */}
      <sprite ref={core} position={position} scale={r * 2.6} renderOrder={6}>
        <spriteMaterial map={haloTexture()} color="#fff1c8" transparent opacity={.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {/* 벽 조명: 벽면에 번지는 따뜻한 빛 */}
      {wall && (
        <mesh ref={wash} position={[0, position[1] - r * .4, wallZ + .006]} renderOrder={4}>
          <planeGeometry args={[r * 17, r * 19]} />
          <meshBasicMaterial map={haloTexture()} color={color} transparent opacity={.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
