// 사용법: npm run validate-data  — public/data/*.json 문법·참조·좌표 검사
import { readFileSync } from 'node:fs';
const read = (f) => { try { return JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url))); } catch (e) { console.error(`✖ ${f}.json: ${e.message}`); process.exit(1); } };
const site = read('site'), places = read('places').places, contents = read('contents').contents, ex = read('exhibits'); read('profile'); read('seasons');
const errs = [], warns = [];
const dup = (arr, n) => { const s = new Set(); for (const x of arr) { if (s.has(x.id)) errs.push(`${n}: 중복 id ${x.id}`); s.add(x.id); } return s; };
const pIds = dup(places, 'places'), cIds = dup(contents, 'contents'); dup(ex.items, 'exhibits');
const cats = new Set(site.categories.map((c) => c.id)), st = new Set(ex.stations.map((s) => s.id));
for (const p of places) { if (!(p.lat > 32 && p.lat < 39.5 && p.lng > 124 && p.lng < 132)) errs.push(`place ${p.id}: 좌표 범위 오류`); if (!p.coordsVerified) warns.push(`place ${p.id}: 좌표 미확인`); }
for (const c of contents) {
  for (const id of c.placeIds) if (!pIds.has(id)) errs.push(`content ${c.id}: 없는 장소 ${id}`);
  if (!cats.has(c.category)) errs.push(`content ${c.id}: 없는 카테고리 ${c.category}`);
  if (c.status === 'published' && !c.video?.url && !c.video?.embedUrl) warns.push(`content ${c.id}: 게시 상태인데 영상 주소 없음`);
}
for (const i of ex.items) { if (!cIds.has(i.contentId)) errs.push(`exhibit ${i.id}: 없는 콘텐츠 ${i.contentId}`); if (!st.has(i.stationId)) errs.push(`exhibit ${i.id}: 없는 전시관 ${i.stationId}`); }
warns.forEach((w) => console.log('⚠', w)); errs.forEach((e) => console.error('✖', e));
console.log(errs.length ? `\n오류 ${errs.length}건` : `\n✔ 데이터 OK (장소 ${places.length}, 콘텐츠 ${contents.length}, 전시 ${ex.items.length})`);
process.exit(errs.length ? 1 : 0);
