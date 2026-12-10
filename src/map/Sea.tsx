import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SEA_Y, type Province } from './geo';
import type { SeasonKey } from '../three/seasonProps';

/**
 * 힐링 게임풍 바다 (파스텔 블루)
 * - 해안까지의 거리 지도로 얕은 물(밝은 색) → 먼 바다(진한 색) 그라데이션
 * - 해안선 거품 띠 + 해안 쪽으로 밀려왔다 빠지는 파도 2겹
 * - 천천히 흐르는 물결 무늬와 깜빡이는 윤슬
 * 색·파도 속도는 계절마다 바뀝니다.
 */

/** 바다 판 크기(월드 좌표): x ±19, z ±17 */
const SEA_W = 38, SEA_D = 34;
/** 거리 지도에 담는 최대 거리(월드 단위) */
const MAX_D = 4;
/** 거리 지도 해상도: 월드 1 단위당 픽셀 */
const PPU = 20;

export type Islet = { x: number; z: number; rx: number; rz: number };

type SeaLook = { shallow: string; mid: string; deep: string; foam: string; line: string; speed: number; sparkle: number };
export const SEA_LOOK: Record<SeasonKey, SeaLook> = {
  spring: { shallow: '#d4eef2', mid: '#aed8e8', deep: '#8fc0dd', foam: '#ffffff', line: '#eef9fb', speed: 1, sparkle: 1 },
  summer: { shallow: '#cbf0f0', mid: '#a2dbe8', deep: '#7fc2e2', foam: '#ffffff', line: '#f0fbfb', speed: 1.15, sparkle: 1.3 },
  autumn: { shallow: '#d8e6e8', mid: '#b4cedb', deep: '#97b5cc', foam: '#fbf8f2', line: '#eaf2f4', speed: .9, sparkle: .8 },
  winter: { shallow: '#d5e5ed', mid: '#b2c8d8', deep: '#93abc3', foam: '#ffffff', line: '#f4f8fa', speed: .65, sparkle: .7 },
};

/** 육지·작은 섬을 그려서 바다의 각 점에서 가장 가까운 해안까지 거리를 계산 (2-pass chamfer) */
function buildDistance(provinces: Province[], islets: Islet[]) {
  const W = SEA_W * PPU, H = SEA_D * PPU;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const px = (x: number) => ((x + SEA_W / 2) / SEA_W) * W;
  const pz = (z: number) => ((z + SEA_D / 2) / SEA_D) * H;
  g.fillStyle = '#fff';
  for (const p of provinces) for (const poly of p.polys) {
    g.beginPath();
    for (const ring of poly) ring.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
    g.fill('evenodd');
  }
  for (const s of islets) { g.beginPath(); g.ellipse(px(s.x), pz(s.z), s.rx * PPU, s.rz * PPU, 0, 0, Math.PI * 2); g.fill(); }
  const img = g.getImageData(0, 0, W, H).data;
  const INF = 1e9, d = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = img[i * 4] > 127 ? 0 : INF;
  const R2 = Math.SQRT2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = d[i]; if (!v) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - W] + 1); if (x > 0) v = Math.min(v, d[i - W - 1] + R2); if (x < W - 1) v = Math.min(v, d[i - W + 1] + R2); }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = d[i]; if (!v) continue;
    if (x < W - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + R2); if (x > 0) v = Math.min(v, d[i + W - 1] + R2); }
    d[i] = v;
  }
  const out = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) out[i] = Math.round(Math.min(1, d[i] / PPU / MAX_D) * 255);
  const tex = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

const NOISE = /* glsl */ `
  float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y);
  }
`;

export function Sea({ provinces, islets, season, reduced }: { provinces: Province[] | null; islets: Islet[]; season: SeasonKey; reduced: boolean }) {
  const blank = useMemo(() => { const t = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; }, []);
  const dist = useMemo(() => (provinces ? buildDistance(provinces, islets) : null), [provinces, islets]);
  useEffect(() => () => dist?.dispose(), [dist]);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uDist: { value: blank as THREE.Texture },
    uShallow: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() },
    uFoam: { value: new THREE.Color() }, uLine: { value: new THREE.Color() }, uSparkle: { value: 1 },
  }), [blank]);

  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vW;
          uniform float uTime, uSparkle; uniform sampler2D uDist;
          uniform vec3 uShallow, uMid, uDeep, uFoam, uLine;
          ${NOISE}
          float seaFoam;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 suv = vec2((vW.x + ${SEA_W / 2}.0) / ${SEA_W}.0, (vW.z + ${SEA_D / 2}.0) / ${SEA_D}.0);
          float n1 = sNoise(vW.xz * 1.6 + vec2(uTime * .04, -uTime * .03));
          float n2 = sNoise(vW.xz * 5.0 - vec2(uTime * .09, uTime * .05));
          // 해안까지 거리(월드 단위), 경계가 너무 반듯하지 않게 살짝 흔듦
          float d = texture2D(uDist, suv).r * ${MAX_D}.0 + (n1 - .5) * .08;

          // 1) 깊이 그라데이션: 얕은 물 → 중간 → 먼 바다
          vec3 sea = mix(uShallow, uMid, smoothstep(.05, 1.3, d));
          sea = mix(sea, uDeep, smoothstep(1.2, 3.8, d));

          // 2) 물결 무늬: 부드럽게 흐르는 밝은 곡선
          vec2 q = vW.xz * .85;
          float r = sin(q.x * 2.2 + uTime * .5 + sin(q.y * 1.6 + uTime * .35) * 1.7) * sin(q.y * 2.7 - uTime * .42 + sin(q.x * 1.25 - uTime * .2) * 1.3);
          float lines = smoothstep(.80, .95, r) * (.16 + .1 * (1.0 - smoothstep(.3, 2.5, d)));
          sea = mix(sea, uLine, lines);

          // 3) 해안 거품: 해안에 붙은 띠 + 밀려왔다 빠지는 파도 2겹
          float rim = 1.0 - smoothstep(.05, .13 + n2 * .05, d);
          float wave = 0.0;
          for (int k = 0; k < 2; k++) {
            float ph = fract(uTime * .11 + float(k) * .5 + n1 * .12);
            float pos = mix(.85, .08, ph);                         // 바깥 → 해안 쪽으로 이동
            float w = 1.0 - smoothstep(.0, .03 + .025 * n2, abs(d - pos));
            float life = smoothstep(.0, .25, ph) * (1.0 - smoothstep(.7, 1.0, ph));
            wave += w * life * smoothstep(.25, .55, n2 + .2);       // 군데군데 끊긴 거품
          }
          // 파도가 지나간 자리의 젖은 물빛 (해안 가까이 살짝 밝게)
          float wet = (1.0 - smoothstep(.0, .5, d)) * .25;
          sea = mix(sea, uShallow * 1.04, wet);
          seaFoam = clamp(max(rim, wave), 0.0, 1.0);
          sea = mix(sea, uFoam, seaFoam * .92);

          // 4) 윤슬: 먼 바다 쪽에 작은 반짝임이 천천히 깜빡임
          vec2 cell = floor(vW.xz * 2.2); vec2 f = fract(vW.xz * 2.2) - .5;
          float h = sHash(cell); vec2 off = vec2(sHash(cell + 7.1), sHash(cell + 3.7)) - .5;
          float tw = pow(max(0.0, sin(uTime * (1.2 + h) + h * 40.0)), 10.0);
          float spark = step(.9, h) * (1.0 - smoothstep(.02, .09, length(f - off * .6))) * tw * smoothstep(.4, 1.2, d) * uSparkle;
          sea += vec3(spark * .7);

          // 종이 지도 테두리 쪽은 옅게
          float edge = smoothstep(16.0, 19.0, max(abs(vW.x), abs(vW.z) * 1.12));
          sea = mix(sea, vec3(.86, .91, .9), edge * .6);
          diffuseColor.rgb = sea;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // 따뜻한 조명에 바다가 회색빛으로 죽지 않도록 자기 색을 살짝 더함
          totalEmissiveRadiance += diffuseColor.rgb * .16 + uFoam * seaFoam * .3;`);
    };
    return m;
  }, [uniforms]);

  // 계절 색 적용
  useEffect(() => {
    const L = SEA_LOOK[season];
    uniforms.uShallow.value.set(L.shallow); uniforms.uMid.value.set(L.mid); uniforms.uDeep.value.set(L.deep);
    uniforms.uFoam.value.set(L.foam); uniforms.uLine.value.set(L.line); uniforms.uSparkle.value = L.sparkle;
  }, [season, uniforms]);
  useEffect(() => { uniforms.uDist.value = dist ?? blank; }, [dist, blank, uniforms]);

  useFrame((_, dt) => {
    const k = (reduced ? .35 : 1) * SEA_LOOK[season].speed;
    uniforms.uTime.value += Math.min(dt, .1) * k;
  });

  return <mesh rotation-x={-Math.PI / 2} position-y={SEA_Y} receiveShadow material={mat}><planeGeometry args={[SEA_W, SEA_D]} /></mesh>;
}
