import { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../data/store';
import { mascotTalk } from './Tiger';

const labelLayer = { get current() { return document.getElementById('map-labels') as HTMLElement; } };

/**
 * 호랑이 말풍선. 3D 모델이 있으면 '말하는 애니메이션' 구간에만 보이고, 루프마다 다음 문장으로 바뀝니다.
 * order: 'random'(랜덤) | 'sequence'(순서대로 반복). maxDist 밖이거나 카메라가 등지면 숨김.
 */
export function SpeechBubble({ lines, position, order = 'random', distanceFactor = 5.5, maxDist = 12, className = '' }:
  { lines: string[]; position: [number, number, number]; order?: 'random' | 'sequence'; distanceFactor?: number | null; maxDist?: number; className?: string }) {
  const [idx, setIdx] = useState(() => (order === 'sequence' ? 0 : Math.floor(Math.random() * lines.length)));
  const [show, setShow] = useState(true);
  const modelActive = useStore(mascotTalk, (s) => s.active);
  const talking = useStore(mascotTalk, (s) => s.talking);
  const loop = useStore(mascotTalk, (s) => s.loop);
  const { camera } = useThree();
  const v = useMemo(() => new THREE.Vector3(...position), [position[0], position[1], position[2]]);
  const next = () => setIdx((i) => {
    if (lines.length < 2) return 0;
    if (order === 'sequence') return (i + 1) % lines.length;
    let n = i; while (n === i) n = Math.floor(Math.random() * lines.length); return n;
  });
  // 말이 끝나 말풍선이 사라질 때 다음 문장을 미리 골라 둠
  useEffect(() => { if (modelActive && !talking && loop > 0) next(); }, [talking]);
  useEffect(() => {
    if (modelActive || lines.length < 2) return;
    const t = setInterval(next, 5200);
    return () => clearInterval(t);
  }, [lines, modelActive]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const d = camera.position.distanceTo(v);
    camera.getWorldDirection(tmp);
    const facing = tmp.dot(v.clone().sub(camera.position).normalize()) > .2;
    const s = d < maxDist && facing;
    if (s !== show) setShow(s);
  });
  if (!show || !lines.length || (modelActive && !talking)) return null;
  return (
    <Html position={position} center distanceFactor={distanceFactor ?? undefined} portal={labelLayer as any} zIndexRange={[8, 0]}>
      <div className={'bubble ' + className} key={idx} role="status" aria-live="polite">{lines[idx % lines.length]}</div>
    </Html>
  );
}
