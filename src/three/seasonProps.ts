/**
 * 계절 소품(나무·화분·조명) 절차적 생성기 — 4계절 Props Set 콘셉트 아트 기반.
 * 소품 하나를 정점 색(vertex color)을 가진 단일 지오메트리로 합쳐 드로우콜을 줄입니다.
 * (발광 부분만 별도 지오메트리) 결과는 계절·종류별로 캐시되어 여러 인스턴스가 공유합니다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
type V3 = [number, number, number];

// ---------- 팔레트 (콘셉트 아트 팔레트 기준) ----------
export const PAL = {
  trunk: '#a8754a', trunkDark: '#8a5d3b', wood: '#a06e45', woodDark: '#7a5238',
  potCream: '#f4ead6', potShade: '#e6d6b8', rope: '#d9a463', soil: '#6b4a34',
  stone: '#b9b2a6', stoneDark: '#9d978c', grass: '#9cbf5e', grassDark: '#7fa64a', snow: '#fbfbf8', snowShade: '#e3ecf2',
  spring: { leaf: ['#9cc65a', '#b5d46e', '#86b24c'], flower: '#f4b6c4', flowerDeep: '#ee9db0', center: '#f7d77a', bell: '#f6efc9', roof: '#8fb556', vine: '#7fae4c' },
  summer: { leaf: ['#6fae3f', '#8cc451', '#5c9a36'], hydra: ['#8fb2ec', '#a7a3e2', '#7fa4e6'], cream: '#f6ecc6', center: '#f2c94c', roof: '#7fa6bf', band: '#a9c4dc', vine: '#6aa040' },
  autumn: { leaf: ['#e88a35', '#f2b13b', '#d65a3a', '#c8742e', '#a7a24a'], mum: '#ef8a2e', mumDeep: '#e0661f', cream: '#f6e6c2', berry: '#c9372c', pumpkin: '#ee8b2b', roof: '#9a9a4a', vine: '#b0a84a' },
  winter: { leaf: ['#4f8a5c', '#679c6c', '#3f7650'], berry: '#d23b33', cone: '#9a6a43', roof: '#5f8f63', band: '#a9c4dc', vine: '#5e9461' },
};

// ---------- 빌더 ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
class Builder {
  parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string | THREE.Color, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    const sc = typeof s === 'number' ? [s, s, s] : s;
    _m.compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')), new THREE.Vector3(sc[0], sc[1], sc[2]));
    g.applyMatrix4(_m);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count; const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.parts.push(g);
    return this;
  }
  build() { const g = mergeGeometries(this.parts, false)!; g.computeBoundingSphere(); return g; }
}
// 결정적 난수
function rng(seed: number) { let s = seed; return () => { const x = Math.sin(s++ * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; }

// ---------- 기본 도형 (공유) ----------
const G = (lod: number) => ({
  sphere: new THREE.SphereGeometry(1, lod > 0 ? 12 : 7, lod > 0 ? 8 : 5),
  leaf: new THREE.SphereGeometry(1, lod > 0 ? 8 : 6, lod > 0 ? 6 : 4),
  cyl: new THREE.CylinderGeometry(1, 1, 1, lod > 0 ? 14 : 8),
  cone: new THREE.ConeGeometry(1, 1, lod > 0 ? 12 : 7),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
});
const GEO = [G(0), G(1)];
let _maple: THREE.BufferGeometry | null = null, _flake: THREE.BufferGeometry | null = null;
/** 단풍잎(5갈래 별 모양 판) */
export function maple() {
  if (_maple) return _maple;
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? .42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  _maple = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .08, bevelSegments: 1 }); _maple.center();
  _maple.rotateX(-Math.PI / 2); return _maple;
}
/** 눈송이 장식 */
function flake() {
  if (_flake) return _flake;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) { const b = new THREE.BoxGeometry(2, .28, .2); b.rotateZ((i * Math.PI) / 3); parts.push(b); }
  for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(.5, .2, .2); const a = (i * Math.PI) / 3; b.rotateZ(a + Math.PI / 4); b.translate(Math.cos(a) * .6, Math.sin(a) * .6, 0); parts.push(b); }
  _flake = mergeGeometries(parts.map((p) => p.toNonIndexed()))!; return _flake;
}

// ---------- 작은 장식 조립 ----------
function flower5(b: Builder, at: V3, size: number, petal: string, center: string, tilt: V3 = [0, 0, 0], lod = 1) {
  const g = GEO[lod];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const local = new THREE.Vector3(Math.cos(a) * size * .55, 0, Math.sin(a) * size * .55).applyEuler(new THREE.Euler(...tilt));
    b.add(g.leaf, petal, [at[0] + local.x, at[1] + local.y, at[2] + local.z], [tilt[0], -a + tilt[1], tilt[2]], [size * .55, size * .18, size * .42]);
  }
  b.add(g.sphere, center, at, [0, 0, 0], size * .28);
}
function hydrangea(b: Builder, at: V3, size: number, colors: string[], r: () => number, lod = 1) {
  const g = GEO[lod]; const n = lod ? 11 : 6;
  for (let i = 0; i < n; i++) {
    const u = r() * Math.PI * 2, v = r() * Math.PI * .45;
    b.add(g.sphere, colors[i % colors.length], [at[0] + Math.cos(u) * Math.sin(v) * size, at[1] + Math.cos(v) * size * .55, at[2] + Math.sin(u) * Math.sin(v) * size], [0, 0, 0], size * .36);
  }
}
function pumpkin(b: Builder, at: V3, size: number, color: string, lod = 1) {
  const g = GEO[lod];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.add(g.sphere, color, [at[0] + Math.cos(a) * size * .35, at[1] + size * .62, at[2] + Math.sin(a) * size * .35], [0, -a, 0], [size * .55, size * .62, size * .45]); }
  b.add(g.cyl, '#6b5a2c', [at[0], at[1] + size * 1.25, at[2]], [0, 0, .2], [size * .07, size * .3, size * .07]);
}
function berries(b: Builder, at: V3, size: number, color: string, n = 4, lod = 1) {
  const r = rng(at[0] * 99 + at[2] * 7);
  for (let i = 0; i < n; i++) b.add(GEO[lod].sphere, color, [at[0] + (r() - .5) * size * 2, at[1] + r() * size, at[2] + (r() - .5) * size * 2], [0, 0, 0], size * .45);
}
function snowCap(b: Builder, at: V3, sx: number, sy = .35, lod = 1) { b.add(GEO[lod].sphere, PAL.snow, at, [0, 0, 0], [sx, sx * sy, sx]); }

// ======================= 나무 =======================
/** 계절 나무. 높이 약 2.4 (scale 1 기준). lod 0 = 지도용 간략형 */
export function buildTree(season: SeasonKey, lod = 1, pale = false): THREE.BufferGeometry {
  const b = new Builder(); const g = GEO[lod]; const r = rng(season.length * 17 + lod);
  const P = PAL[season] as any;
  const tint = (c: string) => (pale ? new THREE.Color(c).lerp(new THREE.Color('#d9dccb'), .55) : new THREE.Color(c));
  // 줄기: 아래가 넓게 퍼진 둥근 몸통 + 옹이
  const trunk = new THREE.LatheGeometry([[0, 0], [.42, 0], [.34, .1], [.24, .35], [.2, .75], [.22, 1.0], [0, 1.02]].map(([x, y]) => new THREE.Vector2(x, y)), lod ? 14 : 8);
  b.add(trunk, tint(PAL.trunk));
  if (lod) {
    b.add(new THREE.TorusGeometry(.075, .028, 6, 14), PAL.trunkDark, [0, .48, .215], [0, 0, 0]);
    b.add(g.sphere, PAL.trunkDark, [0, .48, .205], [0, 0, 0], [.05, .05, .02]);
    // 뿌리
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; b.add(g.sphere, tint(PAL.trunk), [Math.cos(a) * .3, .06, Math.sin(a) * .3], [0, -a, 0], [.2, .09, .1]); }
  }
  if (season === 'winter') {
    // 상록수: 층층이 쌓인 잎 + 눈
    const tiers = lod ? 4 : 3;
    for (let t = 0; t < tiers; t++) {
      const y = .95 + t * (lod ? .42 : .55), rad = .95 - t * (lod ? .2 : .27); const n = lod ? 12 - t * 2 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * .4;
        b.add(g.leaf, tint(P.leaf[(i + t) % 3]), [Math.cos(a) * rad * .75, y, Math.sin(a) * rad * .75], [0, -a, -.35], [rad * .42, .14, rad * .3]);
      }
      b.add(g.cone, tint(P.leaf[2]), [0, y + .12, 0], [0, 0, 0], [rad * .78, .5, rad * .78]);
      for (let i = 0; i < (lod ? 5 : 3); i++) { const a = (i / (lod ? 5 : 3)) * Math.PI * 2 + t; snowCap(b, [Math.cos(a) * rad * .5, y + .2, Math.sin(a) * rad * .5], rad * .32, .3, lod); }
    }
    snowCap(b, [0, .95 + tiers * (lod ? .42 : .55) - .05, 0], .2, .6, lod);
    if (lod) {
      for (let i = 0; i < 2; i++) b.add(flake(), '#f6ecd2', [i ? .38 : -.3, 1.5 + i * .4, .62 - i * .2], [0, i ? .4 : -.3, 0], .085);
      berries(b, [.45, .1, .25], .06, P.berry, 4); berries(b, [-.4, .1, -.2], .06, P.berry, 3);
    }
  } else {
    // 둥근 잎 덩어리 캐노피
    const cx = 0, cy = 1.6, R = .95; const n = lod ? 46 : 16;
    b.add(g.sphere, tint(P.leaf[0]), [cx, cy, 0], [0, 0, 0], [R * .85, R * .62, R * .85]); // 속 채움
    for (let i = 0; i < n; i++) {
      const u = r() * Math.PI * 2, v = Math.acos(1 - r() * 1.35); // 위쪽 반구 위주
      const pos: V3 = [cx + Math.cos(u) * Math.sin(v) * R, cy + Math.cos(v) * R * .68 - .1, Math.sin(u) * Math.sin(v) * R];
      const col = tint(P.leaf[Math.floor(r() * P.leaf.length)]);
      if (season === 'autumn' && lod) b.add(maple(), col, pos, [-(v * .9), -u + Math.PI / 2, (r() - .5) * .6], .2 + r() * .06);
      else b.add(g.leaf, col, pos, [-(v * .8), -u + Math.PI / 2, 0], [.3, .1, .22]);
    }
    if (season === 'spring') for (let i = 0; i < (lod ? 10 : 4); i++) { const u = r() * 6.28, v = r() * 1.1; flower5(b, [Math.cos(u) * Math.sin(v) * R * 1.02, cy + Math.cos(v) * R * .7 - .02, Math.sin(u) * Math.sin(v) * R * 1.02], .15, P.flower, P.center, [-(v * .8), -u, 0], lod); }
    if (season === 'summer') {
      for (let i = 0; i < (lod ? 6 : 3); i++) { const u = r() * 6.28, v = .3 + r() * .9; hydrangea(b, [Math.cos(u) * Math.sin(v) * R, cy + Math.cos(v) * R * .68, Math.sin(u) * Math.sin(v) * R], .2, P.hydra, r, lod); }
      if (lod) for (let i = 0; i < 3; i++) { const u = r() * 6.28; flower5(b, [Math.cos(u) * R * .8, cy + .2, Math.sin(u) * R * .8], .13, P.cream, P.center, [0, 0, 0], lod); }
    }
    if (season === 'autumn' && lod) {
      for (let i = 0; i < 3; i++) { const u = r() * 6.28; flower5(b, [Math.cos(u) * R * .9, cy + .15, Math.sin(u) * R * .9], .14, P.cream, '#f2c94c', [-.6, -u, 0], lod); }
      pumpkin(b, [.45, .05, .35], .2, P.pumpkin); pumpkin(b, [.7, .05, .05], .12, '#f6e6c2');
      berries(b, [-.5, .12, .3], .06, P.berry, 5);
    }
  }
  // 받침 (잔디/눈)
  if (lod) {
    b.add(g.cyl, season === 'winter' ? PAL.snow : PAL.grass, [0, .02, 0], [0, 0, 0], [.85, .05, .85]);
    b.add(g.dodeca, PAL.stone, [-.55, .05, .35], [0, .4, 0], [.12, .07, .1]);
    if (season === 'spring' || season === 'summer') for (let i = 0; i < 3; i++) flower5(b, [Math.cos(i * 2.1) * .65, .07, Math.sin(i * 2.1) * .65], .07, season === 'spring' ? P.flower : P.cream, P.center, [0, 0, 0], lod);
  }
  return b.build();
}

// ======================= 화분 =======================
/** 계절 화분. 높이 약 1.0, tall=true 면 작은 나무가 심긴 큰 화분(약 1.9) */
export function buildPot(season: SeasonKey, tall = false): THREE.BufferGeometry {
  const b = new Builder(); const g = GEO[1]; const r = rng(season.length * 31 + (tall ? 7 : 0));
  const P = PAL[season] as any;
  // 가마솥형 화분 + 다리
  const pot = new THREE.LatheGeometry([[0, .06], [.2, .06], [.29, .14], [.33, .27], [.32, .4], [.29, .47], [.3, .5], [.27, .5], [.25, .47]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
  b.add(pot, PAL.potCream);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + .5; b.add(g.sphere, PAL.potShade, [Math.cos(a) * .17, .05, Math.sin(a) * .17], [0, 0, 0], [.07, .06, .07]); }
  b.add(g.cyl, PAL.soil, [0, .455, 0], [0, 0, 0], [.255, .02, .255]);
  // 테두리 띠 (여름·겨울 하늘색) / 겨울 아래 물결
  if (season === 'summer' || season === 'winter') b.add(new THREE.TorusGeometry(.295, .028, 6, 24), P.band, [0, .49, 0], [Math.PI / 2, 0, 0]);
  if (season === 'winter') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.add(g.sphere, P.band, [Math.cos(a) * .27, .12, Math.sin(a) * .27], [0, 0, 0], [.06, .045, .06]); }
  // 밧줄 + 리본
  b.add(new THREE.TorusGeometry(.322, .018, 6, 28), PAL.rope, [0, .41, 0], [Math.PI / 2, 0, 0]);
  for (const sd of [-1, 1]) {
    b.add(new THREE.TorusGeometry(.055, .016, 6, 12), PAL.rope, [sd * .06 + .12, .42, .3], [0, -.35 + sd * .1, sd * .6]);
    b.add(g.cyl, PAL.rope, [sd * .04 + .13, .35, .31], [0, 0, sd * .35], [.012, .12, .012]);
  }
  b.add(g.sphere, PAL.rope, [.12, .41, .315], [0, 0, 0], .025);
  // 앞면 무늬
  const motif = (a: number, y: number) => {
    const pos: V3 = [Math.sin(a) * .325, y, Math.cos(a) * .325];
    if (season === 'spring') flower5(b, pos, .07, P.flower, P.center, [Math.PI / 2, a, 0]);
    else if (season === 'summer') flower5(b, pos, .07, P.hydra[0], P.center, [Math.PI / 2, a, 0]);
    else if (season === 'autumn') b.add(maple(), P.leaf[2], pos, [Math.PI / 2, a, 0], .055);
    else b.add(flake(), '#8fb2d8', pos, [0, a, 0], .06);
  };
  motif(-.25, .27); motif(.35, .22);
  const top = .47;
  if (tall) {
    // 작은 나무 화분
    b.add(g.cyl, PAL.trunk, [0, top + .45, 0], [0, 0, 0], [.04, .9, .04]);
    const cy = top + 1.05;
    if (season === 'winter') {
      for (let t = 0; t < 3; t++) for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + t; const rad = .38 - t * .1; b.add(g.leaf, P.leaf[(i + t) % 3], [Math.cos(a) * rad, cy - .2 + t * .22, Math.sin(a) * rad], [0, -a, -.35], [.16, .06, .1]); }
      b.add(g.cone, P.leaf[2], [0, cy, 0], [0, 0, 0], [.3, .7, .3]);
      for (let i = 0; i < 4; i++) snowCap(b, [Math.cos(i * 1.6) * .18, cy + .05 + i * .06, Math.sin(i * 1.6) * .18], .1);
      snowCap(b, [0, cy + .35, 0], .08, .6);
      berries(b, [.15, cy - .15, .25], .035, P.berry, 5);
    } else {
      b.add(g.sphere, P.leaf[0], [0, cy, 0], [0, 0, 0], [.34, .26, .34]);
      for (let i = 0; i < 22; i++) {
        const u = r() * 6.28, v = Math.acos(1 - r() * 1.4); const pos: V3 = [Math.cos(u) * Math.sin(v) * .4, cy + Math.cos(v) * .3 - .04, Math.sin(u) * Math.sin(v) * .4];
        const col = P.leaf[Math.floor(r() * P.leaf.length)];
        if (season === 'autumn') b.add(maple(), col, pos, [-v, -u + 1.57, 0], .09); else b.add(g.leaf, col, pos, [-v * .8, -u + 1.57, 0], [.13, .045, .09]);
      }
      if (season === 'spring') for (let i = 0; i < 6; i++) { const u = r() * 6.28, v = r(); flower5(b, [Math.cos(u) * Math.sin(v) * .42, cy + Math.cos(v) * .3, Math.sin(u) * Math.sin(v) * .42], .07, P.flower, P.center, [-v, -u, 0]); }
      if (season === 'summer') for (let i = 0; i < 4; i++) { const u = r() * 6.28; hydrangea(b, [Math.cos(u) * .32, cy + .12, Math.sin(u) * .32], .1, P.hydra, r); }
      if (season === 'autumn') berries(b, [.2, cy - .15, .25], .035, P.berry, 5);
    }
    return b.build();
  }
  // 작은 화분 식물
  const leafRing = (n: number, len: number, col: string[], up = .9) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * .4; const tilt = up - r() * .3;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      b.add(g.leaf, col[i % col.length], [dir.x * len * .55, top + .08 + Math.sin(tilt) * len * .5, dir.z * len * .55], [0, -a, tilt - .2], [len * .55, .03, len * .2]);
    }
  };
  if (season === 'spring') {
    leafRing(8, .42, P.leaf, 1.1);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; flower5(b, [Math.cos(a) * .13, top + .26 + i * .03, Math.sin(a) * .13], .085, P.flower, P.center, [-.4, -a, 0]); }
    // 은방울꽃 줄기 + 종 모양 꽃
    for (const sd of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(sd * .05, top, 0), new THREE.Vector3(sd * .12, top + .55, -.05), new THREE.Vector3(sd * .3, top + .42, .05));
      b.add(new THREE.TubeGeometry(curve, 10, .012, 5), P.vine);
      for (let k = 0; k < 3; k++) { const pt = curve.getPoint(.55 + k * .18); b.add(GEO[1].sphere, P.bell, [pt.x, pt.y - .05, pt.z], [0, 0, 0], [.04, .045, .04]); b.add(g.cone, P.bell, [pt.x, pt.y - .085, pt.z], [Math.PI, 0, 0], [.045, .03, .045]); }
    }
  } else if (season === 'summer') {
    leafRing(9, .4, P.leaf, 1.0);
    hydrangea(b, [-.1, top + .28, .04], .14, P.hydra, r); hydrangea(b, [.13, top + .3, -.05], .13, [P.hydra[1], P.hydra[0]], r); hydrangea(b, [0, top + .34, -.16], .12, P.hydra, r);
    for (let i = 0; i < 2; i++) flower5(b, [-.2 + i * .35, top + .2, .14], .07, P.cream, P.center, [-.5, 0, 0]);
    // 늘어지는 덩굴
    const vine = new THREE.CatmullRomCurve3([new THREE.Vector3(-.26, top, .1), new THREE.Vector3(-.34, top - .1, .14), new THREE.Vector3(-.33, top - .3, .18)]);
    b.add(new THREE.TubeGeometry(vine, 8, .01, 4), P.vine);
    for (let k = 0; k < 3; k++) { const pt = vine.getPoint(k / 2.2); b.add(g.leaf, P.leaf[1], [pt.x - .03, pt.y, pt.z + .02], [0, .6, .4], [.05, .015, .035]); }
  } else if (season === 'autumn') {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28 + r() * .3; b.add(maple(), P.leaf[i % 5], [Math.cos(a) * .24, top + .16 + r() * .12, Math.sin(a) * .24], [-.9, -a + 1.57, 0], .085); }
    // 국화 (두 겹 꽃잎)
    const mum = (at: V3, s: number) => {
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28 + ring * .3; b.add(g.leaf, ring ? P.mum : P.mumDeep, [at[0] + Math.cos(a) * s * (.6 - ring * .25), at[1] + ring * s * .25, at[2] + Math.sin(a) * s * (.6 - ring * .25)], [0, -a, .5 + ring * .4], [s * .42, s * .12, s * .16]); }
      b.add(g.sphere, '#e8b13a', [at[0], at[1] + s * .35, at[2]], [0, 0, 0], s * .22);
    };
    mum([0, top + .3, .02], .17);
    for (let i = 0; i < 2; i++) flower5(b, [i ? .2 : -.2, top + .25, i ? -.08 : .1], .07, P.cream, '#f2c94c', [-.5, i, 0]);
    for (let i = 0; i < 2; i++) { b.add(g.cyl, '#7a5a34', [i ? -.12 : .18, top + .33, i ? -.15 : -.12], [0, 0, i ? .3 : -.3], [.008, .3, .008]); berries(b, [i ? -.17 : .23, top + .46, i ? -.15 : -.12], .035, P.berry, 5); }
  } else {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.28 + r() * .3; const tilt = .7 + r() * .5;
      for (let k = 0; k < 4; k++) b.add(g.leaf, P.leaf[(i + k) % 3], [Math.cos(a) * (.05 + k * .07), top + .08 + k * .07 * Math.sin(tilt) * 1.4, Math.sin(a) * (.05 + k * .07)], [0, -a, tilt - .3], [.07, .015, .025]);
    }
    for (let i = 0; i < 5; i++) { const a = i * 1.3; snowCap(b, [Math.cos(a) * .16, top + .24 + (i % 2) * .05, Math.sin(a) * .16], .09, .35); }
    snowCap(b, [0, top + .04, 0], .27, .25);
    berries(b, [.12, top + .2, .12], .04, P.berry, 6); berries(b, [-.15, top + .22, -.02], .035, P.berry, 4);
    // 솔방울
    b.add(g.sphere, P.cone, [-.02, top + .16, .16], [.4, 0, 0], [.07, .09, .07]);
    for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(.06 - k * .015, .016, 5, 10), '#7d5434', [-.02, top + .13 + k * .035, .17], [Math.PI / 2 + .4, 0, 0]);
  }
  return b.build();
}

// ======================= 조명 =======================
/** 걸이형 랜턴 머리 (glow = 발광 유리 부분). 높이 약 .5, 원점 = 고리 위 */
export function buildLanternHead(season: SeasonKey): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const b = new Builder(); const g = GEO[1]; const P = PAL[season] as any;
  b.add(new THREE.TorusGeometry(.04, .012, 6, 12), PAL.woodDark, [0, -.02, 0]);
  // 지붕: 육각 원뿔 + 계절 타일/잎
  b.add(new THREE.ConeGeometry(.22, .15, 6), season === 'summer' ? P.roof : PAL.woodDark, [0, -.13, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    b.add(g.leaf, P.roof, [Math.cos(a) * .17, -.17, Math.sin(a) * .17], [0, -a, -.35], [.1, .025, .075]);
  }
  if (season === 'spring') flower5(b, [0, -.04, .02], .05, P.flower, P.center);
  if (season === 'winter') { snowCap(b, [0, -.1, 0], .16, .4); }
  if (season === 'autumn') b.add(maple(), P.leaf[2], [.05, -.07, .1], [-.6, .3, 0], .04);
  // 몸체 프레임
  b.add(new THREE.CylinderGeometry(.155, .155, .025, 6), PAL.woodDark, [0, -.21, 0]);
  b.add(new THREE.CylinderGeometry(.13, .13, .04, 6), PAL.woodDark, [0, -.46, 0]);
  b.add(new THREE.CylinderGeometry(.06, .02, .05, 6), PAL.woodDark, [0, -.5, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.add(g.cyl, PAL.woodDark, [Math.cos(a) * .138, -.335, Math.sin(a) * .138], [0, 0, 0], [.014, .24, .014]); }
  const glow = new THREE.CylinderGeometry(.125, .118, .23, 6); glow.translate(0, -.335, 0);
  return { body: b.build(), glow };
}

/** 정원 가로등 (기둥 + 곡선 팔 + 랜턴 + 덩굴 + 돌 받침). 높이 약 2.3, 랜턴은 +x 쪽 */
export function buildLamp(season: SeasonKey, lod = 1): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry; lightPos: V3 } {
  const b = new Builder(); const g = GEO[lod]; const P = PAL[season] as any; const r = rng(season.length * 3);
  // 돌 받침 + 잔디/눈
  b.add(g.cyl, season === 'winter' ? PAL.snow : PAL.grass, [0, .02, 0], [0, 0, 0], [.55, .04, .55]);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.add(g.dodeca, i % 2 ? PAL.stone : PAL.stoneDark, [Math.cos(a) * .2, .09, Math.sin(a) * .2], [0, a, 0], [.15, .1, .13]); }
  // 기둥 + 받침 링
  b.add(g.cyl, PAL.wood, [0, 1.1, 0], [0, 0, 0], [.07, 2.0, .07]);
  b.add(g.cyl, PAL.woodDark, [0, .2, 0], [0, 0, 0], [.1, .08, .1]);
  b.add(g.sphere, PAL.wood, [0, 2.12, 0], [0, 0, 0], .085);
  // 곡선 팔 (반원 아치)
  b.add(new THREE.TorusGeometry(.24, .042, 8, 18, Math.PI), PAL.wood, [.24, 1.98, 0]);
  b.add(g.sphere, PAL.wood, [.5, 1.98, 0], [0, 0, 0], .05);
  // 덩굴: 기둥을 감는 나선
  const pts: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(Math.cos(t * 14) * .085, .3 + t * 1.75, Math.sin(t * 14) * .085)); }
  const vine = new THREE.CatmullRomCurve3(pts);
  b.add(new THREE.TubeGeometry(vine, lod ? 80 : 30, .016, 5), P.vine);
  for (let i = 0; i < (lod ? 9 : 4); i++) {
    const t = .08 + (i / 9) * .9; const pt = vine.getPoint(t); const out = new THREE.Vector3(pt.x, 0, pt.z).normalize();
    const at: V3 = [pt.x + out.x * .06, pt.y, pt.z + out.z * .06]; const yaw = -Math.atan2(out.z, out.x);
    if (season === 'autumn') b.add(maple(), P.leaf[i % 5], at, [-.3, yaw + 1.57, .6], .07);
    else b.add(g.leaf, (P.leaf ?? PAL.spring.leaf)[i % 3], at, [0, yaw, .5], [.08, .02, .05]);
    if (i % 3 === 1) {
      if (season === 'spring') flower5(b, [at[0] + out.x * .04, at[1], at[2] + out.z * .04], .06, P.flower, P.center, [Math.PI / 2, yaw + 1.57, 0], lod);
      if (season === 'summer') flower5(b, [at[0] + out.x * .04, at[1], at[2] + out.z * .04], .06, P.cream, P.center, [Math.PI / 2, yaw + 1.57, 0], lod);
      if (season === 'winter') berries(b, at, .03, P.berry, 3, lod);
    }
  }
  if (season === 'winter') { snowCap(b, [0, 2.18, 0], .1, .5, lod); snowCap(b, [.24, 2.23, 0], .12, .35, lod); snowCap(b, [.2, .17, .25], .18, .4, lod); snowCap(b, [-.25, .15, -.1], .2, .35, lod); }
  // 계절 장식 (받침 옆)
  if (lod) {
    if (season === 'autumn') { pumpkin(b, [.35, .05, .2], .18, P.pumpkin); pumpkin(b, [.55, .05, -.05], .1, '#f6e6c2'); berries(b, [-.35, .15, .25], .05, P.berry, 5); for (let i = 0; i < 4; i++) b.add(maple(), P.leaf[i], [-.3 + r() * .7, .07, -.3 + r() * .6], [0, r() * 6, 0], .07); }
    if (season === 'summer') hydrangea(b, [-.35, .22, .2], .17, P.hydra, r);
    if (season === 'spring') for (let i = 0; i < 3; i++) flower5(b, [-.35 + i * .3, .08, .38], .06, P.flower, P.center);
  }
  // 랜턴 (팔 끝에 매달림)
  const head = buildLanternHead(season);
  const hx = .48, hy = 1.92;
  head.body.translate(hx, hy, 0); head.glow.translate(hx, hy, 0);
  const body = mergeGeometries([b.build(), head.body])!; body.computeBoundingSphere();
  return { body, glow: head.glow, lightPos: [hx, hy - .33, 0] };
}

// ---------- 캐시 + 공용 재질 ----------
const cache = new Map<string, any>();
export function cached<T>(key: string, make: () => T): T { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); }
let _mat: THREE.MeshStandardMaterial | null = null, _glow: THREE.MeshStandardMaterial | null = null;
export const propMaterial = () => (_mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 }));
export const glowMaterial = () => (_glow ??= new THREE.MeshStandardMaterial({ color: '#ffe7b0', emissive: '#ffc066', emissiveIntensity: 1.6, roughness: .4 }));
export function toSeasonKey(id: string): SeasonKey { return (['spring', 'summer', 'autumn', 'winter'].includes(id) ? id : 'summer') as SeasonKey; }
