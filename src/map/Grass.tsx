import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAND_H, pointInProvince, seeded, type Province } from './geo';
import type { SeasonKey } from '../three/seasonProps';

/**
 * 지도 위 계절 잔디 — 수만 가닥을 InstancedMesh 로 그리고 셰이더로 바람에 흔들림.
 * 땅은 계절 흙빛, 잔디는 군데군데 무리 지어 자람 (고품질 약 160무리 / 저사양 80무리).
 * 봄: 꽃 핀 잔디 / 여름: 푸릇푸릇한 잔디 / 가을: 익은 벼 같은 어두운 노란 잔디 + 이삭 / 겨울: 눈 쌓인 잔디
 * 콘텐츠가 있는 지역은 선명하게, 아직 없는 지역은 흐리게 표시합니다.
 */
export const GRASS: Record<SeasonKey, { blade: string[]; pale: string; land: string; landPale: string; height: number; extra: 'flower' | 'none' | 'rice' | 'snow' }> = {
  spring: { blade: ['#8fc45a', '#a6d36a', '#7cb54c'], pale: '#cfdcb6', land: '#9fc86e', landPale: '#d3dfbd', height: .13, extra: 'flower' },
  summer: { blade: ['#4f9a3a', '#5fae43', '#3f8a33', '#6cba4c'], pale: '#c3d4ae', land: '#6fae4c', landPale: '#c9d8b6', height: .17, extra: 'none' },
  autumn: { blade: ['#d9b03a', '#c9a02e', '#e6c04a', '#b8902c'], pale: '#e0d6b4', land: '#e0bf55', landPale: '#ece0b4', height: .16, extra: 'rice' },
  winter: { blade: ['#8fa88c', '#a3b8a0', '#7f9a7e'], pale: '#e2e8e2', land: '#f6f7f5', landPale: '#b2b6b9', height: .09, extra: 'snow' },
};

/** 잔디 한 가닥: 가늘어지는 3단 띠 (아래 어둡고 끝으로 밝게 — 정점 색) */
function bladeGeometry(h: number, tipWhite = false) {
  const w = .016;
  const pos = [-w, 0, 0, w, 0, 0, -w * .7, h * .45, 0, w * .7, h * .45, 0, -w * .3, h * .8, 0, w * .3, h * .8, 0, 0, h, 0];
  const shade = [.55, .55, .8, .8, .95, .95, 1.08];
  const col: number[] = [];
  shade.forEach((s, i) => { if (tipWhite && i >= 2) col.push(i >= 4 ? 2.2 : 1.5, i >= 4 ? 2.2 : 1.5, i >= 4 ? 2.2 : 1.5); else col.push(s, s, s); });
  const idx = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // 한 덤불 = 가닥 3개를 살짝 다른 방향으로
  const parts = [0, 2.1, 4.2].map((a, i) => { const c = g.clone(); c.rotateZ((i - 1) * .18); c.rotateY(a); c.translate(Math.cos(a) * .012, 0, Math.sin(a) * .012); return c; });
  return mergeGeometries(parts)!;
}
function flowerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = new THREE.SphereGeometry(.018, 6, 4); p.scale(1, .45, .75); p.translate(Math.cos(a) * .018, 0, Math.sin(a) * .018); parts.push(p.toNonIndexed()); }
  const c = new THREE.SphereGeometry(.011, 6, 4); c.translate(0, .004, 0); parts.push(c.toNonIndexed());
  const stem = new THREE.CylinderGeometry(.003, .004, .1, 4); stem.translate(0, -.05, 0); parts.push(stem.toNonIndexed());
  const g = mergeGeometries(parts.map((p) => { for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k); return p; }))!;
  g.translate(0, .1, 0); return g;
}
function riceHeadGeometry() {
  const g = new THREE.SphereGeometry(.014, 6, 4); g.scale(1, 2.6, 1); g.rotateZ(.9); g.translate(.02, .15, 0); return g;
}
function snowGeometry() { const g = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .28, 1); return g; }

/** 바람 흔들림 셰이더 (인스턴스 위치마다 위상 다르게, 높이에 비례) */
function windMaterial(base: THREE.MeshStandardMaterial, time: { value: number }, amp: number) {
  base.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sway = sin(uTime * 1.6 + ip.x * 1.3 + ip.z * .9) * .5 + sin(uTime * 2.7 + ip.z * 2.1) * .25;
        transformed.x += sway * ${amp.toFixed(3)} * position.y * 6.0;
        transformed.z += sway * ${(amp * .6).toFixed(3)} * position.y * 6.0;`);
  };
  return base;
}

export function SeasonGrass({ provinces, active, season, dense, reduced }: { provinces: Province[]; active: Set<string>; season: SeasonKey; dense: boolean; reduced: boolean }) {
  const cfg = GRASS[season];
  const time = useMemo(() => ({ value: 0 }), []);
  useFrame((s) => { if (!reduced) time.value = s.clock.elapsedTime; });
  const meshes = useMemo(() => {
    const r = seeded(7 + season.length);
    // 시·도별 경계 상자로 빠르게 샘플링
    const boxes = provinces.map((p) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const poly of p.polys) for (const [x, z] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      return { p, x0, z0, x1, z1, w: (x1 - x0) * (z1 - z0) };
    });
    const totalW = boxes.reduce((s, b) => s + b.w, 0);
    // 군데군데 잔디 무리: 무리 중심을 먼저 고르고, 그 주변에 포기를 모아 심음
    const PATCHES = dense ? 160 : 80, PER = dense ? 11 : 9;
    const pts: { x: number; z: number; on: boolean }[] = [];
    let made = 0, tries = 0;
    while (made < PATCHES && tries < PATCHES * 30) {
      tries++;
      let t = r() * totalW, b = boxes[0];
      for (const bb of boxes) { if ((t -= bb.w) <= 0) { b = bb; break; } }
      const cx = b.x0 + r() * (b.x1 - b.x0), cz = b.z0 + r() * (b.z1 - b.z0);
      if (!pointInProvince(cx, cz, b.p)) continue;
      made++;
      const rad = .18 + r() * .38, n = Math.round(PER * (.6 + r() * .8));
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, d0 = Math.sqrt(r()) * rad;
        const x = cx + Math.cos(a) * d0, z = cz + Math.sin(a) * d0;
        if (pointInProvince(x, z, b.p)) pts.push({ x, z, on: active.has(b.p.code) });
      }
    }
    const y = LAND_H + .035;
    const out: THREE.InstancedMesh[] = [];
    const d = new THREE.Object3D();
    const pale = new THREE.Color(cfg.pale);
    // 잔디
    const blade = new THREE.InstancedMesh(bladeGeometry(cfg.height, season === 'winter'), windMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }), time, season === 'winter' ? .004 : .012), pts.length);
    const colors = cfg.blade.map((c) => new THREE.Color(c));
    pts.forEach((p, i) => {
      d.position.set(p.x, y, p.z); d.rotation.set(0, r() * 6.28, 0); d.scale.setScalar(.75 + r() * .6); d.updateMatrix(); blade.setMatrixAt(i, d.matrix);
      const c = colors[Math.floor(r() * colors.length)].clone(); if (!p.on) c.lerp(pale, .6); blade.setColorAt(i, c);
    });
    blade.instanceColor!.needsUpdate = true; blade.receiveShadow = true;
    out.push(blade);
    // 계절 장식 (꽃 / 벼 이삭 / 눈 더미)
    const pick = (k: number) => pts.filter((_, i) => i % k === 0);
    if (cfg.extra === 'flower') {
      const fp = pick(3);
      const fl = new THREE.InstancedMesh(flowerGeometry(), windMaterial(new THREE.MeshStandardMaterial({ roughness: .8 }), time, .01), fp.length);
      const fc = ['#f4b6c4', '#ffffff', '#f7d56a', '#f2a0b4', '#e9c6ef'].map((c) => new THREE.Color(c));
      fp.forEach((p, i) => { d.position.set(p.x + .02, y, p.z); d.rotation.set(0, r() * 6.28, 0); d.scale.setScalar(.8 + r() * .7); d.updateMatrix(); fl.setMatrixAt(i, d.matrix); const c = fc[Math.floor(r() * fc.length)].clone(); if (!p.on) c.lerp(pale, .5); fl.setColorAt(i, c); });
      fl.instanceColor!.needsUpdate = true; out.push(fl);
    }
    if (cfg.extra === 'rice') {
      const rp = pick(1);
      const rh = new THREE.InstancedMesh(riceHeadGeometry(), windMaterial(new THREE.MeshStandardMaterial({ roughness: .85 }), time, .012), rp.length);
      const rc = ['#f0c84a', '#e2b53a', '#f6d466'].map((c) => new THREE.Color(c));
      rp.forEach((p, i) => { d.position.set(p.x, y, p.z); d.rotation.set(0, r() * 6.28, 0); d.scale.setScalar(.8 + r() * .5); d.updateMatrix(); rh.setMatrixAt(i, d.matrix); const c = rc[Math.floor(r() * rc.length)].clone(); if (!p.on) c.lerp(pale, .6); rh.setColorAt(i, c); });
      rh.instanceColor!.needsUpdate = true; out.push(rh);
    }
    if (cfg.extra === 'snow') {
      const sp = pick(6);
      const sn = new THREE.InstancedMesh(snowGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), sp.length);
      sp.forEach((p, i) => { d.position.set(p.x, y - .01, p.z); d.rotation.set(0, r() * 6.28, 0); const s = .06 + r() * .1; d.scale.set(s * (1 + r() * .6), s, s); d.updateMatrix(); sn.setMatrixAt(i, d.matrix); });
      sn.receiveShadow = true; out.push(sn);
      // 잔디 포기 위에 얹힌 눈
      const cp = pick(2);
      const cap = new THREE.InstancedMesh(snowGeometry(), windMaterial(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), time, .004), cp.length);
      cp.forEach((p, i) => { d.position.set(p.x, y + cfg.height * .62, p.z); d.rotation.set(0, r() * 6.28, 0); const s = .03 + r() * .02; d.scale.set(s, s * 1.4, s); d.updateMatrix(); cap.setMatrixAt(i, d.matrix); });
      out.push(cap);
    }
    return out;
  }, [provinces, active, season, dense]);
  return <group>{meshes.map((m, i) => <primitive key={i} object={m} />)}</group>;
}
