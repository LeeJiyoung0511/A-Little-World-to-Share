import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * 가을 낙엽 흩날림 — 끝이 뾰족한 둥근 잎(살짝 휘고 가운데 잎맥이 있는)이 빙글빙글 돌며 바람에 실려 떨어집니다.
 * box 영역 안에서 순환. InstancedMesh 하나로 그려 가볍습니다.
 */
const COLORS = ['#e8862f', '#d65a3a', '#f2b13b', '#c9452f', '#e9a03a', '#b8642e', '#f0c04a', '#dd7a34'];

/** 물든 잎 한 장: 길이 2(끝 뾰족·아래 둥근 타원) + 짧은 잎자루, 옆으로 살짝 오목하게 휨, 가운데 잎맥은 약간 어둡게 */
let _leaf: THREE.BufferGeometry | null = null;
function leafGeometry() {
  if (_leaf) return _leaf;
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(.62, -.78, .7, .25, 0, 1);   // 오른쪽 가장자리 → 뾰족한 끝
  s.bezierCurveTo(-.7, .25, -.62, -.78, 0, -1); // 왼쪽 가장자리 → 아래
  const g = new THREE.ShapeGeometry(s, 10);
  // 잎자루
  const stem = new THREE.PlaneGeometry(.07, .32); stem.translate(0, -1.12, 0);
  const merged = new THREE.BufferGeometry();
  // 가운데 잎맥 (잎 위로 아주 살짝 띄운 얇은 띠)
  const rib = new THREE.PlaneGeometry(.045, 1.75, 1, 8); rib.translate(0, -.08, 0);
  const parts: [THREE.BufferGeometry, number, number][] = [[g.toNonIndexed(), 1, 0], [stem.toNonIndexed(), .72, 0], [rib.toNonIndexed(), .72, .012]];
  const pos: number[] = []; const col: number[] = [];
  for (const [p, shade, lift] of parts) {
    const a = p.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i);
      pos.push(x, y, x * x * .35 + Math.sin((y + 1) * 1.4) * .06 - lift); // 옆으로 오목 + 길이 방향으로 살짝 물결
      const c = shade * (.92 + (y + 1) * .04);                              // 끝으로 갈수록 살짝 밝게
      col.push(c, c, c);
    }
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  merged.computeVertexNormals(); merged.rotateX(-Math.PI / 2);
  _leaf = merged; return merged;
}
export function FallingLeaves({ count = 160, box = [40, 14, 40], center = [0, 7, 0], size = .22, speed = 1 }: { count?: number; box?: [number, number, number]; center?: [number, number, number]; size?: number; speed?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const { geo, mat, leaves } = useMemo(() => {
    const g = leafGeometry().clone(); g.scale(size * .9, size * .9, size * .9);
    const m = new THREE.MeshStandardMaterial({ roughness: .75, side: THREE.DoubleSide, vertexColors: true });
    const ls = Array.from({ length: count }, () => ({
      p: new THREE.Vector3((Math.random() - .5) * box[0], (Math.random() - .5) * box[1], (Math.random() - .5) * box[2]),
      fall: .45 + Math.random() * .45, drift: .25 + Math.random() * .35, phase: Math.random() * 6.28,
      spin: new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5) * 2, (Math.random() - .5) * 3), s: .7 + Math.random() * .6,
    }));
    return { geo: g, mat: m, leaves: ls };
  }, [count, size, box[0], box[1], box[2]]);
  const d = useMemo(() => new THREE.Object3D(), []);
  const colorsSet = useRef(false);
  useFrame((st, dt) => {
    const im = mesh.current; if (!im) return;
    if (!colorsSet.current) { const c = new THREE.Color(); leaves.forEach((_, i) => im.setColorAt(i, c.set(COLORS[i % COLORS.length]))); im.instanceColor!.needsUpdate = true; colorsSet.current = true; }
    const t = st.clock.elapsedTime, k = Math.min(dt, .05) * speed;
    leaves.forEach((l, i) => {
      // 낙하 + 좌우로 흔들리는 바람 + 나선형 흔들림
      l.p.y -= l.fall * k;
      l.p.x += (Math.sin(t * .9 + l.phase) * l.drift + .25) * k;
      l.p.z += Math.cos(t * .7 + l.phase * 1.3) * l.drift * .6 * k;
      if (l.p.y < -box[1] / 2) { l.p.y = box[1] / 2; l.p.x = (Math.random() - .5) * box[0]; l.p.z = (Math.random() - .5) * box[2]; }
      if (l.p.x > box[0] / 2) l.p.x = -box[0] / 2;
      d.position.copy(l.p);
      d.rotation.set(t * l.spin.x + l.phase, t * l.spin.y, t * l.spin.z + Math.sin(t * 2 + l.phase) * .6);
      d.scale.setScalar(l.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, count]} position={center} frustumCulled={false} castShadow={false} />;
}
