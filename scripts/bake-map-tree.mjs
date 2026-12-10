// 텍스처 색 → 꼭짓점 색으로 굽고, UV/텍스처 제거 후 위치 기준 용접 + 강한 단순화 (지도용 저폴리)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import jpeg from 'jpeg-js';
const [, , inp, out, ratio, err] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(inp);
const toLin = (c) => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const mat = prim.getMaterial(); const tex = mat.getBaseColorTexture();
  const img = jpeg.decode(Buffer.from(tex.getImage()), { useTArray: true });
  const uv = prim.getAttribute('TEXCOORD_0'); const pos = prim.getAttribute('POSITION'); const n = pos.getCount();
  const col = new Float32Array(n * 4); const t = [0, 0];
  for (let i = 0; i < n; i++) {
    uv.getElement(i, t);
    const x = Math.min(img.width - 1, Math.max(0, Math.floor(((t[0] % 1) + 1) % 1 * img.width)));
    const y = Math.min(img.height - 1, Math.max(0, Math.floor(((t[1] % 1) + 1) % 1 * img.height)));
    const k = (y * img.width + x) * 4;
    col.set([toLin(img.data[k]), toLin(img.data[k + 1]), toLin(img.data[k + 2]), 1], i * 4);
  }
  // 위치가 같은 꼭짓점을 하나로 합침 (색은 평균) — UV 경계로 갈라진 메시를 이어 붙여야 단순화가 됨
  const map = new Map(); const P = [], C = [], cnt = [], remap = new Uint32Array(n); const v = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    pos.getElement(i, v); const key = v.map((a) => Math.round(a * 1e4)).join(',');
    let j = map.get(key);
    if (j === undefined) { j = P.length / 3; map.set(key, j); P.push(...v); C.push(0, 0, 0, 0); cnt.push(0); }
    for (let c = 0; c < 4; c++) C[j * 4 + c] += col[i * 4 + c]; cnt[j]++; remap[i] = j;
  }
  for (let j = 0; j < cnt.length; j++) for (let c = 0; c < 4; c++) C[j * 4 + c] /= cnt[j];
  const idx = prim.getIndices().getArray(); const ni = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) ni[i] = remap[idx[i]];
  const buf = pos.getBuffer();
  prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf));
  prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(new Float32Array(C)).setBuffer(buf));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(ni).setBuffer(buf));
  prim.setAttribute('TEXCOORD_0', null); prim.setAttribute('NORMAL', null);
  console.log('merged verts', n, '→', P.length / 3);
  mat.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(.9).setDoubleSided(false);
}
await MeshoptSimplifier.ready;
await doc.transform(dedup(), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +err, lockBorder: false }), prune(), draco());
await io.write(out, doc);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) console.log('tris', (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 'verts', p.getAttribute('POSITION').getCount());
