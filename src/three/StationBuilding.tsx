import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { signTexture, plaster } from './textures';

/** 지도 위 미니어처 '포트폴리오 전시회' 기차역 건물 (가상 공간) */
export function StationBuilding({ christmas = false, winter = false, hovered = false }: { christmas?: boolean; winter?: boolean; hovered?: boolean }) {
  const sign = useMemo(() => signTexture({ w: 512, h: 200, bg: '#3f5a48', border: '#e8c58a', title: '포트폴리오 전시회', sub: 'PORTFOLIO EXHIBITION', titleSize: 64, subSize: 30 }), []);
  const wall = useMemo(() => { const t = plaster([1, 1]); return t; }, []);
  const clockTex = useMemo(() => clockFace(), []);
  const train = useRef<THREE.Group>(null!);
  const lights = useRef<THREE.Group>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime * .25;
    train.current.position.set(Math.cos(t) * 1.55, .08, Math.sin(t) * 1.15);
    train.current.rotation.y = -t;
    if (lights.current) lights.current.children.forEach((c, i) => ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 1 + Math.sin(s.clock.elapsedTime * 3 + i) * .6);
  });
  const green = '#5f7d63', cream = '#f3ebdd', wood = '#98745f', roof = winter ? '#e9eef0' : '#6f8f72';
  return (
    <group>
      {/* 섬 받침 */}
      <mesh position={[0, -.18, 0]} scale={[1, 1, .76]} receiveShadow castShadow><cylinderGeometry args={[2.05, 1.9, .5, 40]} /><meshStandardMaterial color="#efe2c8" roughness={.95} /></mesh>
      <mesh position={[0, .08, 0]} scale={[1, 1, .76]} receiveShadow><cylinderGeometry args={[2.0, 2.05, .06, 40]} /><meshStandardMaterial color={winter ? '#dfe7e0' : '#a7c08d'} roughness={1} /></mesh>
      {/* 순환 철로 */}
      <mesh position={[0, .12, 0]} rotation-x={-Math.PI / 2} scale={[1, .74, 1]}><ringGeometry args={[1.48, 1.62, 64]} /><meshStandardMaterial color="#8a6a52" /></mesh>
      <group ref={train}>
        <mesh castShadow position={[0, .1, 0]}><boxGeometry args={[.16, .16, .38]} /><meshStandardMaterial color="#9b3b34" /></mesh>
        <mesh position={[0, .2, -.08]}><cylinderGeometry args={[.035, .035, .08, 8]} /><meshStandardMaterial color="#3a3a3a" /></mesh>
        <mesh castShadow position={[0, .1, .42]}><boxGeometry args={[.15, .14, .34]} /><meshStandardMaterial color="#e6c27a" /></mesh>
      </group>
      {/* 플랫폼 */}
      <mesh position={[0, .16, .1]} receiveShadow castShadow><boxGeometry args={[2.0, .1, 1.3]} /><meshStandardMaterial color="#d8c8ab" /></mesh>
      {/* 건물 본체 */}
      <group position={[0, .21, 0]} scale={hovered ? 1.06 : 1}>
        <mesh position={[0, .45, 0]} castShadow receiveShadow><boxGeometry args={[1.5, .9, .9]} /><meshStandardMaterial map={wall} color={cream} /></mesh>
        {/* 목조 프레임 */}
        {[-.74, -.25, .25, .74].map((x) => <mesh key={x} position={[x, .45, .46]} castShadow><boxGeometry args={[.06, .92, .04]} /><meshStandardMaterial color={green} /></mesh>)}
        <mesh position={[0, .88, .46]}><boxGeometry args={[1.56, .06, .05]} /><meshStandardMaterial color={green} /></mesh>
        {/* 아치 입구 */}
        <mesh position={[0, .3, .455]}><boxGeometry args={[.36, .6, .02]} /><meshStandardMaterial color="#ffd89a" emissive="#ffb85c" emissiveIntensity={.5} /></mesh>
        <mesh position={[0, .6, .455]} rotation-x={Math.PI / 2}><cylinderGeometry args={[.18, .18, .02, 20, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#ffd89a" emissive="#ffb85c" emissiveIntensity={.5} /></mesh>
        {/* 창문 */}
        {[-.5, .5].map((x) => <mesh key={x} position={[x, .5, .455]}><boxGeometry args={[.28, .38, .02]} /><meshStandardMaterial color="#cfe3df" emissive="#ffe0a8" emissiveIntensity={.35} /></mesh>)}
        {/* 간판 */}
        <mesh position={[0, 1.02, .5]}><planeGeometry args={[1.0, .39]} /><meshStandardMaterial map={sign} /></mesh>
        {/* 지붕 */}
        {[-1, 1].map((sd) => <mesh key={'r' + sd} position={[0, 1.1, sd * .25]} rotation-x={sd * .62} castShadow><boxGeometry args={[1.8, .06, .66]} /><meshStandardMaterial color={roof} roughness={.8} /></mesh>)}
        <mesh position={[0, 1.08, 0]}><boxGeometry args={[1.5, .32, .5]} /><meshStandardMaterial color={cream} /></mesh>
        {/* 시계탑 */}
        <mesh position={[0, 1.55, .12]} castShadow><boxGeometry args={[.34, .55, .3]} /><meshStandardMaterial color={cream} /></mesh>
        <mesh position={[0, 1.6, .275]}><circleGeometry args={[.12, 24]} /><meshStandardMaterial map={clockTex} /></mesh>
        <mesh position={[0, 1.92, .12]} castShadow><coneGeometry args={[.28, .3, 4]} /><meshStandardMaterial color={roof} /></mesh>
        {/* 랜턴 */}
        {[-.88, .88].map((x) => (
          <group key={x} position={[x, 0, .6]}>
            <mesh position={[0, .35, 0]}><cylinderGeometry args={[.02, .02, .7, 6]} /><meshStandardMaterial color="#3d3a33" /></mesh>
            <mesh position={[0, .74, 0]}><boxGeometry args={[.1, .14, .1]} /><meshStandardMaterial color="#ffe1a0" emissive="#ffc35a" emissiveIntensity={1.4} /></mesh>
          </group>
        ))}
        {/* 나무 화분 */}
        {[-.55, .55].map((x) => (
          <group key={'p' + x} position={[x, 0, .72]}>
            <mesh position={[0, .07, 0]}><cylinderGeometry args={[.08, .06, .14, 10]} /><meshStandardMaterial color={wood} /></mesh>
            <mesh position={[0, .22, 0]}><sphereGeometry args={[.12, 10, 8]} /><meshStandardMaterial color="#7f9f6e" /></mesh>
          </group>
        ))}
        {christmas && (
          <>
            <group position={[1.15, 0, .3]}>
              <mesh position={[0, .35, 0]} castShadow><coneGeometry args={[.25, .6, 10]} /><meshStandardMaterial color="#4f7d5a" /></mesh>
              <mesh position={[0, .7, 0]}><octahedronGeometry args={[.06]} /><meshStandardMaterial color="#ffd36b" emissive="#ffc94a" emissiveIntensity={1.5} /></mesh>
              <mesh position={[.15, .06, .15]}><boxGeometry args={[.12, .12, .12]} /><meshStandardMaterial color="#c8453f" /></mesh>
            </group>
            <mesh position={[0, .7, .48]}><torusGeometry args={[.1, .03, 8, 20]} /><meshStandardMaterial color="#4f7d5a" /></mesh>
            <group ref={lights}>
              {Array.from({ length: 11 }).map((_, i) => (
                <mesh key={i} position={[-.75 + i * .15, .93 - Math.sin((i / 10) * Math.PI) * .05, .5]}>
                  <sphereGeometry args={[.025, 8, 6]} />
                  <meshStandardMaterial color={['#ffd36b', '#ff8c7a', '#9fe0a0'][i % 3]} emissive={['#ffd36b', '#ff6c5a', '#7fe08a'][i % 3]} emissiveIntensity={1.5} />
                </mesh>
              ))}
            </group>
          </>
        )}
      </group>
    </group>
  );
}
export function clockFace() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#f6eedc'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.strokeStyle = '#4a3a2c'; g.lineWidth = 5; g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = '#4a3a2c'; g.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 30); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(90, 70); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
