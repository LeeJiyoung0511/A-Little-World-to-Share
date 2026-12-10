import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { loadGLB } from './glb';
import { createStore } from '../data/store';

/**
 * 탐험가 호랑이 — 단순하고 귀여운 치비 스타일 (오리지널 절차적 모델).
 * 아주 큰 동그란 머리, 반짝이는 눈, ω 입, 작은 콩 몸통과 짧은 팔다리.
 * 계절 구분은 모자 + 스카프 색으로만 (봄 꽃 역무원 모자 / 여름 해바라기 밀짚모자 / 가을 단풍 베레모 / 겨울 털모자).
 * site.json 의 mascotModels 에 계절별 GLB 를 지정하면 <TigerModel> 이 그 모델을 대신 사용합니다.
 */
export type Outfit = 'spring' | 'summer' | 'autumn' | 'winter' | 'explorer';
/** @deprecated 이전 호환: hat 지정 */
export type TigerHat = 'explorer' | 'santa' | 'staff' | 'none';
interface Props {
  walking?: { current: number };
  outfit?: Outfit; hat?: TigerHat; winter?: boolean; reducedMotion?: boolean; wave?: boolean;
  [k: string]: any;
}
const SCARF: Record<Outfit, string> = { spring: '#f4a9b4', summer: '#7fb7e0', autumn: '#e2783a', winter: '#d9483f', explorer: '#a8b5a0' };
const mat = (c: string, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const M = {
  orange: mat('#f6a64e'), cream: mat('#fff3df', .9), stripe: mat('#b0612f', .9), dark: mat('#3b2a22', .4), white: mat('#ffffff', .3),
  pink: mat('#f7a3a8'), nose: mat('#7a4636', .5),
};
const SPH = new THREE.SphereGeometry(1, 28, 20);

export function Tiger({ walking, outfit, hat, winter = false, reducedMotion = false, wave = false, ...rest }: Props) {
  const o: Outfit = outfit ?? (hat === 'santa' ? 'winter' : hat === 'staff' ? 'spring' : winter ? 'winter' : 'explorer');
  const body = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!), eyes = useRef<THREE.Group>(null!);
  const legL = useRef<THREE.Mesh>(null!), legR = useRef<THREE.Mesh>(null!), armL = useRef<THREE.Mesh>(null!), armR = useRef<THREE.Group>(null!), tail = useRef<THREE.Group>(null!);
  const scarf = useMemo(() => mat(SCARF[o], .95), [o]);
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime, w = walking?.current ?? 0, k = reducedMotion ? .3 : 1, ph = t * 9;
    legL.current.position.z = .03 + Math.sin(ph) * .06 * w * k; legR.current.position.z = .03 - Math.sin(ph) * .06 * w * k;
    armL.current.rotation.x = -Math.sin(ph) * .5 * w * k;
    armR.current.rotation.z = wave ? -2.3 + Math.sin(t * 6) * .35 * k : -.3;
    body.current.position.y = Math.abs(Math.sin(ph)) * .04 * w * k + Math.sin(t * 2.2) * .012 * k;
    head.current.rotation.z = Math.sin(t * 1.5) * .06 * k;
    tail.current.rotation.y = Math.sin(t * 3.5) * .5 * k;
    const blink = (t % 3.4) < .12 ? .12 : 1;
    eyes.current.scale.y = THREE.MathUtils.lerp(eyes.current.scale.y, blink, Math.min(1, dt * 30));
  });
  const S = (p: [number, number, number], s: [number, number, number] | number, m: THREE.Material, extra: Record<string, any> = {}) =>
    <mesh position={p} scale={s} material={m} geometry={SPH} castShadow {...extra} />;
  return (
    <group {...rest}>
      <mesh rotation-x={-Math.PI / 2} position-y={.01}><circleGeometry args={[.36, 24]} /><meshBasicMaterial color="#3a2a20" transparent opacity={.16} depthWrite={false} /></mesh>
      <group ref={body}>
        {/* 발 */}
        <mesh ref={legL} position={[-.12, .07, .03]} scale={[.1, .08, .12]} material={M.orange} geometry={SPH} castShadow />
        <mesh ref={legR} position={[.12, .07, .03]} scale={[.1, .08, .12]} material={M.orange} geometry={SPH} castShadow />
        {/* 콩 몸통 + 배 */}
        {S([0, .34, 0], [.25, .26, .22], M.orange)}
        {S([0, .31, .1], [.16, .18, .13], M.cream)}
        {[-1, 1].map((sd) => <mesh key={sd} position={[sd * .2, .4, -.05]} rotation-z={sd * .5} material={M.stripe}><boxGeometry args={[.03, .1, .1]} /></mesh>)}
        {/* 팔 */}
        <mesh ref={armL} position={[-.24, .36, .04]} scale={[.07, .1, .07]} material={M.orange} geometry={SPH} castShadow />
        <group ref={armR} position={[.22, .44, .03]}><mesh position={[0, -.08, 0]} scale={[.07, .1, .07]} material={M.orange} geometry={SPH} castShadow /></group>
        {/* 꼬리 */}
        <group ref={tail} position={[0, .2, -.2]}>
          {S([0, .04, -.06], .055, M.orange)}{S([.02, .1, -.12], .05, M.stripe)}{S([.03, .17, -.15], .045, M.orange)}
        </group>
        {/* 스카프 */}
        <mesh position={[0, .55, 0]} rotation-x={Math.PI / 2} material={scarf}><torusGeometry args={[.17, o === 'winter' ? .06 : .045, 10, 24]} /></mesh>
        <mesh position={[.1, .47, .15]} rotation={[.2, 0, -.3]} material={scarf}><boxGeometry args={[.08, .14, .03]} /></mesh>
        {/* 큰 동그란 머리 */}
        <group ref={head} position={[0, .86, 0]}>
          {S([0, 0, 0], [.42, .37, .38], M.orange)}
          {/* 귀 */}
          {[-1, 1].map((sd) => <group key={sd}>{S([sd * .27, .29, -.02], [.1, .1, .06], M.orange)}{S([sd * .27, .29, .02], [.055, .055, .02], M.cream)}</group>)}
          {/* 이마 줄무늬 3개 + 볼 줄무늬 */}
          {[-.09, 0, .09].map((x, i) => <mesh key={i} position={[x, .27, .25]} rotation={[-.8, 0, x * 2.2]} material={M.stripe}><boxGeometry args={[.035, .1 - Math.abs(x) * .3, .02]} /></mesh>)}
          {[-1, 1].map((sd) => <mesh key={'c' + sd} position={[sd * .39, -.02, .1]} rotation={[0, sd * .5, sd * .2]} material={M.stripe}><boxGeometry args={[.03, .025, .11]} /></mesh>)}
          {/* 주둥이 · 코 · ω 입 */}
          {S([0, -.1, .29], [.15, .1, .09], M.cream)}
          {S([0, -.05, .375], [.035, .025, .02], M.nose)}
          {[-1, 1].map((sd) => <mesh key={'m' + sd} position={[sd * .028, -.11, .372]} rotation={[0, 0, Math.PI]} material={M.dark}><torusGeometry args={[.026, .008, 6, 12, Math.PI]} /></mesh>)}
          {/* 반짝이는 큰 눈 + 볼터치 */}
          <group ref={eyes} position={[0, .04, .338]}>
            {[-1, 1].map((sd) => <group key={sd} position={[sd * .14, 0, 0]} rotation-y={sd * .35}>
              {S([0, 0, 0], [.058, .07, .035], M.dark)}
              {S([.02, .028, .03], .019, M.white)}
              {S([-.016, -.022, .03], .009, M.white)}
            </group>)}
          </group>
          {[-1, 1].map((sd) => <mesh key={'b' + sd} position={[sd * .25, -.08, .28]} scale={[.06, .035, .02]} material={M.pink} geometry={SPH} />)}
          <Hat o={o} />
        </group>
      </group>
    </group>
  );
}

/** 계절 모자 — 계절 구분의 핵심 */
function Hat({ o }: { o: Outfit }) {
  const m = useMemo(() => ({
    cap: mat('#7a4e36'), brass: new THREE.MeshStandardMaterial({ color: '#e3b866', roughness: .35, metalness: .6 }),
    straw: mat('#ecc777', .9), band: mat('#8a5a3c'), beret: mat('#9a5a34', .9), red: mat('#d9483f', .9), white: mat('#ffffff', 1),
    khaki: mat('#c9ab7a'), yellow: mat('#f5c431'), maple: mat('#e8862f'), leaf: mat('#5f9a4a'),
  }), []);
  const half = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  if (o === 'spring') return (
    <group position={[0, .29, -.02]} rotation-x={-.15}>
      <mesh material={m.cap} castShadow><cylinderGeometry args={[.25, .24, .12, 24]} /></mesh>
      <mesh position={[0, -.04, 0]} material={m.brass}><cylinderGeometry args={[.245, .245, .03, 24]} /></mesh>
      <mesh position={[0, -.06, .21]} rotation-x={.3} scale={[.2, .02, .1]} geometry={SPH} material={m.band} />
      <mesh position={[0, .01, .245]} material={m.brass}><boxGeometry args={[.07, .045, .015]} /></mesh>
      <Flower at={[.17, .05, .16]} s={.055} petal="#ffd1dc" />
    </group>
  );
  if (o === 'summer') return (
    <group position={[0, .25, -.02]} rotation={[-.15, 0, -.08]}>
      <mesh material={m.straw} castShadow><cylinderGeometry args={[.47, .49, .025, 30]} /></mesh>
      <mesh position={[0, .01, 0]} scale={[.25, .18, .25]} geometry={half} material={m.straw} />
      <mesh position={[0, .03, 0]} material={m.band}><cylinderGeometry args={[.255, .255, .04, 24]} /></mesh>
      <group position={[-.22, .09, .12]} rotation={[0, -.9, .2]}>
        {Array.from({ length: 10 }).map((_, i) => { const a = (i / 10) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * .06, Math.sin(a) * .06, 0]} rotation-z={a} scale={[.042, .018, .008]} geometry={SPH} material={m.yellow} />; })}
        <mesh scale={[.034, .034, .015]} geometry={SPH} material={m.band} />
      </group>
    </group>
  );
  if (o === 'autumn') return (
    <group position={[0, .3, -.02]} rotation={[-.15, 0, .15]}>
      <mesh scale={[.32, .1, .3]} geometry={SPH} material={m.beret} castShadow />
      <mesh position={[0, .1, 0]} material={m.beret}><cylinderGeometry args={[.013, .018, .045, 6]} /></mesh>
      <group position={[-.16, .06, .18]} rotation={[-.5, .3, 0]}>
        {Array.from({ length: 5 }).map((_, i) => { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; return <mesh key={i} position={[Math.cos(a) * .03, Math.sin(a) * .03, 0]} rotation-z={a} scale={[.045, .018, .007]} geometry={SPH} material={m.maple} />; })}
      </group>
    </group>
  );
  if (o === 'winter') return (
    <group position={[0, .24, -.02]} rotation={[-.2, 0, .1]}>
      <mesh rotation-x={Math.PI / 2} material={m.white}><torusGeometry args={[.27, .06, 10, 26]} /></mesh>
      <mesh position={[0, .03, 0]} scale={[.27, .24, .27]} geometry={half} material={m.red} castShadow />
      <mesh position={[0, .3, 0]} scale={.075} geometry={SPH} material={m.white} />
      {[-1, 1].map((sd) => <mesh key={sd} position={[-.1 + sd * .035, .08, .23]} rotation-z={sd * .6} scale={[.045, .016, .01]} geometry={SPH} material={m.leaf} />)}
      <mesh position={[-.1, .1, .245]} scale={.02} geometry={SPH} material={m.red} />
    </group>
  );
  return (
    <group position={[0, .26, -.02]} rotation-x={-.12}>
      <mesh material={m.khaki} castShadow><cylinderGeometry args={[.42, .44, .025, 28]} /></mesh>
      <mesh position={[0, .01, 0]} scale={[.25, .19, .25]} geometry={half} material={m.khaki} />
      <mesh position={[0, .03, 0]} material={m.band}><cylinderGeometry args={[.255, .255, .045, 24]} /></mesh>
    </group>
  );
}

function Flower({ at, s, petal }: { at: [number, number, number]; s: number; petal: string }) {
  const pm = useMemo(() => mat(petal), [petal]);
  const cm = useMemo(() => mat('#f5c94a'), []);
  return (
    <group position={at}>
      {Array.from({ length: 5 }).map((_, i) => { const a = (i / 5) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * s * .6, Math.sin(a) * s * .6, 0]} scale={[s * .55, s * .55, s * .2]} geometry={SPH} material={pm} />; })}
      <mesh scale={s * .35} geometry={SPH} material={cm} />
    </group>
  );
}

// =============== GLB 마스코트 (선택) ===============
/** 말하는 구간 상태: GLB 애니메이션이 '말하기' 구간에 들어가면 talking=true, 루프마다 loop 가 1 증가 → 말풍선이 따라감 */
export const mascotTalk = createStore<{ active: boolean; talking: boolean; loop: number }>({ active: false, talking: false, loop: 0 });
if (typeof window !== 'undefined') (window as any).__mascotTalk = mascotTalk;

/**
 * 마스코트: url(GLB)이 있으면 그 모델(높이를 height 로 맞춤, 애니메이션 무한 반복),
 * 없거나 실패하면 절차적 Tiger. talk=[시작초, 끝초] 를 주면 그 구간 동안 mascotTalk.talking 이 켜집니다.
 */
export function TigerModel({ url, height = 1.4, talk, ...tigerProps }: Props & { url?: string; height?: number; talk?: [number, number] }) {
  const [glb, setGlb] = useState<{ obj: THREE.Object3D; mixer: THREE.AnimationMixer | null; action: THREE.AnimationAction | null } | null>(null);
  const group = useRef<THREE.Group>(null!);
  const last = useRef({ talking: false, t: 0 });
  useEffect(() => {
    let alive = true; setGlb(null);
    if (!url) return;
    loadGLB(url).then(async (r) => {
      if (!alive || !r) return;
      // 뼈대(스킨)가 있는 모델은 SkeletonUtils 로 복제해야 애니메이션이 제대로 붙음
      const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js');
      const obj = clone(r.scene);
      obj.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } });
      const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3());
      const k = height / (size.y || 1); obj.scale.setScalar(k);
      const box2 = new THREE.Box3().setFromObject(obj); const c = box2.getCenter(new THREE.Vector3());
      obj.position.set(-c.x, -box2.min.y, -c.z);
      let mixer: THREE.AnimationMixer | null = null, action: THREE.AnimationAction | null = null;
      if (r.clips.length) { mixer = new THREE.AnimationMixer(obj); action = mixer.clipAction(r.clips[0]); action.setLoop(THREE.LoopRepeat, Infinity); action.play(); }
      if (!alive) return;
      setGlb({ obj, mixer, action });
      if (talk) mascotTalk.set({ active: true });
    });
    return () => { alive = false; if (talk) mascotTalk.set({ active: false, talking: false }); };
  }, [url, height]);
  useFrame((s, dt) => {
    if (!glb) return;
    if (glb.mixer) {
      glb.mixer.update(tigerProps.reducedMotion ? dt * .6 : dt);
      if (talk && glb.action) {
        const t = glb.action.time; const on = t >= talk[0] && t < talk[1];
        if (on !== last.current.talking) {
          last.current.talking = on;
          mascotTalk.set((st) => ({ talking: on, loop: on ? st.loop + 1 : st.loop }));
        }
      }
    } else if (group.current && !tigerProps.reducedMotion) { group.current.position.y = Math.abs(Math.sin(s.clock.elapsedTime * 2)) * .03; group.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.6) * .03; }
  });
  if (glb) return <group ref={group}><primitive object={glb.obj} /></group>;
  return <group scale={height / 1.4}><Tiger {...tigerProps} /></group>;
}
