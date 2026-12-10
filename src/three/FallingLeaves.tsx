import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { maple } from './seasonProps';

/**
 * 가을 단풍잎 흩날림 — 단풍잎 모양(5갈래) 3D 잎이 빙글빙글 돌며 바람에 실려 떨어집니다.
 * box 영역 안에서 순환. InstancedMesh 하나로 그려 가볍습니다.
 */
const COLORS = ['#e8862f', '#d65a3a', '#f2b13b', '#c9452f', '#e9a03a'];
export function FallingLeaves({ count = 160, box = [40, 14, 40], center = [0, 7, 0], size = .22, speed = 1 }: { count?: number; box?: [number, number, number]; center?: [number, number, number]; size?: number; speed?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const { geo, mat, leaves } = useMemo(() => {
    const g = maple().clone(); g.scale(size, size * .6, size);
    const m = new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide });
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
