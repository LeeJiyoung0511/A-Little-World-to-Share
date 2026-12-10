import * as THREE from 'three';

/** 위경도 → 디오라마 좌표. 등장방형 + 위도 보정(cos 36°). 지리 관계를 유지합니다. */
export const MAP_SCALE = 4.2;
const LNG0 = 127.7, LAT0 = 35.9, KX = Math.cos((36 * Math.PI) / 180);
export const LAND_H = 0.42; // 육지 윗면 높이
export const SEA_Y = 0.12;
export function project(lng: number, lat: number): [number, number] {
  return [(lng - LNG0) * MAP_SCALE * KX, -(lat - LAT0) * MAP_SCALE];
}

export interface Province { code: string; name: string; nameEn: string; polys: [number, number][][][]; centroid: [number, number]; area: number }
let cached: Promise<Province[]> | null = null;
export function loadProvinces(): Promise<Province[]> {
  if (cached) return cached;
  cached = fetch('./geo/korea-provinces.json').then((r) => r.json()).then((fc) => fc.features.map((f: any) => {
    const polys: [number, number][][][] = f.geometry.coordinates.map((poly: number[][][]) => poly.map((ring) => ring.map(([lng, lat]) => project(lng, lat))));
    // 가장 큰 폴리곤 기준 무게중심
    let best = polys[0], bestA = 0, total = 0;
    for (const p of polys) { const a = Math.abs(ringArea(p[0])); total += a; if (a > bestA) { bestA = a; best = p; } }
    return { code: f.properties.code, name: f.properties.name, nameEn: f.properties.nameEn, polys, centroid: ringCentroid(best[0]), area: total };
  }));
  return cached;
}
function ringArea(r: [number, number][]) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return a / 2; }
function ringCentroid(r: [number, number][]): [number, number] {
  let x = 0, y = 0, a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; x += (r[j][0] + r[i][0]) * f; y += (r[j][1] + r[i][1]) * f; a += f; }
  a *= 3; return a ? [x / a, y / a] : r[0];
}
export function pointInRing(x: number, z: number, r: [number, number][]) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function pointInProvince(x: number, z: number, p: Province) {
  return p.polys.some((poly) => pointInRing(x, z, poly[0]) && !poly.slice(1).some((h) => pointInRing(x, z, h)));
}
/** 지도 좌표(x,z) 폴리곤 → ExtrudeGeometry (위로 돌출) */
export function provinceGeometry(p: Province, depth: number) {
  const shapes = p.polys.map((poly) => {
    const s = new THREE.Shape(poly[0].map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const h of poly.slice(1)) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    return s;
  });
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
export function provinceOutline(p: Province, y: number) {
  const pts: number[] = [];
  for (const poly of p.polys) for (const ring of poly) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    pts.push(a[0], y, a[1], b[0], y, b[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g;
}
/** 시드 고정 난수 */
export function seeded(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

/** 장식용 주요 산지 (대략적 위치 — 지형 연출용) */
export const MOUNTAINS: [number, number, number][] = [
  [128.46, 38.12, 1.25], [128.54, 37.79, 1.05], [128.92, 37.43, .95], [128.6, 37.15, .85], [128.48, 36.95, 1.0],
  [128.1, 36.8, .8], [127.75, 35.86, .95], [127.73, 35.34, 1.25], [127.6, 35.6, .8], [128.7, 36.4, .8],
  [128.95, 35.9, .75], [129.05, 35.55, .7], [127.3, 36.35, .6], [126.98, 37.66, .6], [127.45, 37.9, .75],
  [128.0, 38.05, .85], [127.0, 35.0, .55], [126.53, 33.36, .8], [128.3, 37.6, .9], [127.9, 37.35, .6],
];
