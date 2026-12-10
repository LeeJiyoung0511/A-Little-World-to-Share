import * as THREE from 'three';

/** GLB 공용 로더 (Draco·meshopt·WebP 지원). URL 별로 한 번만 받아 캐시합니다. */
const cache = new Map<string, Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] } | null>>();
export function loadGLB(url: string) {
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      try {
        const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
          import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/loaders/DRACOLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'),
        ]);
        const loader = new GLTFLoader();
        loader.setDRACOLoader(new DRACOLoader()); // 디코더는 three 패키지에 포함 (필요할 때만 로드)
        loader.setMeshoptDecoder(MeshoptDecoder);
        const g = await loader.loadAsync(url);
        return { scene: g.scene, clips: g.animations };
      } catch (e) { console.warn('[glb] 불러오기 실패, 기본 모델 사용:', url, e); return null; }
    })());
  }
  return cache.get(url)!;
}

/**
 * 원본을 높이 height 로 맞추고 바닥을 y=0, 가운데를 원점에 둔 "정규화 원본"을 만들어 캐시.
 * 인스턴스는 clone() 으로 지오메트리·재질을 공유합니다.
 */
const normCache = new Map<string, Promise<THREE.Object3D | null>>();
export function loadNormalized(url: string, height: number, yaw = 0) {
  const key = `${url}|${height}|${yaw}`;
  if (!normCache.has(key)) {
    normCache.set(key, loadGLB(url).then((r) => {
      if (!r) return null;
      const inner = r.scene.clone(true);
      inner.traverse((c: any) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.material.side = THREE.FrontSide; } });
      inner.rotation.y = yaw;
      const holder = new THREE.Group(); holder.add(inner); holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder); const size = box.getSize(new THREE.Vector3());
      const k = height / (size.y || 1); inner.scale.multiplyScalar(k); holder.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(holder); const c = b2.getCenter(new THREE.Vector3());
      inner.position.set(-c.x, -b2.min.y, -c.z);
      return holder;
    }));
  }
  return normCache.get(key)!;
}

/**
 * GLB 안의 모든 메시를 하나의 지오메트리로 합쳐 정규화(높이 height, 바닥 y=0, 가운데 원점)해 반환.
 * 지도 숲처럼 InstancedMesh 로 수백 개 그릴 때 사용합니다. 정점 색(COLOR_0)이 있으면 유지.
 */
const geoCache = new Map<string, Promise<THREE.BufferGeometry | null>>();
export function loadMergedGeometry(url: string, height: number) {
  const key = `${url}|${height}`;
  if (!geoCache.has(key)) {
    geoCache.set(key, loadGLB(url).then(async (r) => {
      if (!r) return null;
      const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
      r.scene.updateMatrixWorld(true);
      const parts: THREE.BufferGeometry[] = [];
      r.scene.traverse((c: any) => {
        if (!c.isMesh) return;
        const g = (c.geometry as THREE.BufferGeometry).clone(); g.applyMatrix4(c.matrixWorld);
        for (const k of Object.keys(g.attributes)) if (!['position', 'color'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.color) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); }
        parts.push(g.index ? g : g);
      });
      if (!parts.length) return null;
      const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts)!;
      geo.computeBoundingBox(); const bb = geo.boundingBox!; const size = bb.getSize(new THREE.Vector3());
      const k = height / (size.y || 1); const c = bb.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -bb.min.y, -c.z); geo.scale(k, k, k);
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      return geo;
    }));
  }
  return geoCache.get(key)!;
}
