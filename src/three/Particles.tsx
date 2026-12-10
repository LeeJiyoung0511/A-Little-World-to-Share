import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** 계절 입자: 벚꽃잎 / 반딧불 / 낙엽 / 눈. 영역(box) 안에서 순환. */
type Kind = 'petal' | 'firefly' | 'leaf' | 'snow';
const spriteCache = new Map<Kind, THREE.Texture>();
function sprite(kind: Kind) {
  if (spriteCache.has(kind)) return spriteCache.get(kind)!;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  if (kind === 'snow' || kind === 'firefly') {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  } else {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 26, 14, .6, 0, Math.PI * 2); g.fill();
    if (kind === 'petal') { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(56, 14, 10, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); spriteCache.set(kind, t); return t;
}
const COLORS: Record<Kind, string[]> = {
  petal: ['#f6c3cf', '#f9d7df', '#eeb1c2'], firefly: ['#fff1a8', '#f4ffb0'], leaf: ['#d9894f', '#e3b35b', '#c46c3e'], snow: ['#ffffff', '#f4f7ff'],
};
export function Particles({ kind, count = 300, box = [40, 14, 40], center = [0, 6, 0], size = .22, speed = 1 }: { kind: Kind; count?: number; box?: [number, number, number]; center?: [number, number, number]; size?: number; speed?: number }) {
  const pts = useRef<THREE.Points>(null!);
  const { geo, vel } = useMemo(() => {
    const p = new Float32Array(count * 3), col = new Float32Array(count * 3), v = new Float32Array(count * 3);
    const cs = COLORS[kind].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - .5) * box[0]; p[i * 3 + 1] = (Math.random() - .5) * box[1]; p[i * 3 + 2] = (Math.random() - .5) * box[2];
      const c = cs[i % cs.length]; col.set([c.r, c.g, c.b], i * 3);
      const fall = kind === 'snow' ? .5 : kind === 'firefly' ? 0 : .7;
      v[i * 3] = (Math.random() - .3) * .4; v[i * 3 + 1] = -(fall * (.6 + Math.random() * .6)); v[i * 3 + 2] = (Math.random() - .5) * .3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { geo: g, vel: v };
  }, [kind, count, box[0], box[1], box[2]]);
  useFrame((s, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute; const arr = a.array as Float32Array; const t = s.clock.elapsedTime;
    const d = Math.min(dt, .05) * speed;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      const sway = Math.sin(t * (kind === 'firefly' ? 1.3 : .8) + i) * (kind === 'firefly' ? .5 : .35);
      arr[k] += (vel[k] + sway) * d; arr[k + 1] += (vel[k + 1] + (kind === 'firefly' ? Math.cos(t + i * 1.7) * .2 : 0)) * d; arr[k + 2] += vel[k + 2] * d;
      if (arr[k + 1] < -box[1] / 2) arr[k + 1] = box[1] / 2;
      if (arr[k] > box[0] / 2) arr[k] = -box[0] / 2; else if (arr[k] < -box[0] / 2) arr[k] = box[0] / 2;
      if (arr[k + 2] > box[2] / 2) arr[k + 2] = -box[2] / 2; else if (arr[k + 2] < -box[2] / 2) arr[k + 2] = box[2] / 2;
    }
    a.needsUpdate = true;
    if (kind === 'firefly') (pts.current.material as THREE.PointsMaterial).opacity = .6 + Math.sin(t * 2) * .25;
  });
  return (
    <points ref={pts} geometry={geo} position={center} frustumCulled={false}>
      <pointsMaterial map={sprite(kind)} vertexColors size={size} sizeAttenuation transparent opacity={kind === 'snow' ? .9 : .85} depthWrite={false} blending={kind === 'firefly' ? THREE.AdditiveBlending : THREE.NormalBlending} />
    </points>
  );
}
