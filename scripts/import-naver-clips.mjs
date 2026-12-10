/**
 * scripts/naver-clips.raw.json (fetch-naver-clips.cjs 결과)을 public/data 에 병합합니다.
 * - 영상마다 콘텐츠 1개, 장소 스티커마다 장소 1개 (네이버 플레이스 좌표 사용)
 * - 이미 있는 항목(naverMediaId 로 식별)은 직접 쓴 기획 의도·역할 등은 그대로 두고 영상/썸네일/날짜/장소만 갱신
 * 자동 생성 항목(id: clip-...)의 제목은 장소명으로 매번 갱신됩니다. 직접 바꾼 제목을 유지하려면 "titleLocked": true 를 넣으세요.
 * 사용: node scripts/import-naver-clips.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../public/data/', import.meta.url);
const rd = (f) => JSON.parse(readFileSync(new URL(f, dir)));
const wr = (f, o) => writeFileSync(new URL(f, dir), JSON.stringify(o, null, 2) + '\n');
const raw = JSON.parse(readFileSync(new URL('./naver-clips.raw.json', import.meta.url)));
const placesF = rd('places.json'), contentsF = rd('contents.json'), exF = rd('exhibits.json');

// 기존 기획서 항목 ↔ 클립 영상 연결 (해시태그·캡션으로 확인)
const LINK = {
  FD645E01DDB9100F4C2DE7A3BEA866E58893: 'sannae-festival',   // #산내왕실배추
  C4AD537328FD34C2C5B48E9AB0E3D0277F93: 'halmoney-jeongeup', // #할MONEY프로젝트
  C70A03981FD01F8E3ACE6B9438F8028AAF5E: 'contest-chungnam',  // #충남관광숏폼공모전
  AC77908103AE3A9866D50298BD90FA246E42: 'contest-ganghwa',   // #강화군관광숏폼공모전
  '1524D073E79AD4220E27880AE4DB2F78ED65': 'contest-sinnajang', // #신나장숏폼공모전
};
// 클립의 실제 장소로 대체되어 더 이상 쓰지 않는 임시 장소
const REPLACED = ['jeongeup-sannae', 'jeongeup-halmoney', 'ganghwa', 'sinsimodo'];
const DROP_CONTENT = ['sinsimodo']; // '신도' 클립(신도평화대교)이 실제 기록으로 대체

const REGION = { 서울특별시: 'KR-11', 부산광역시: 'KR-26', 대구광역시: 'KR-27', 인천광역시: 'KR-28', 광주광역시: 'KR-29', 대전광역시: 'KR-30', 울산광역시: 'KR-31', 세종특별자치시: 'KR-50', 경기도: 'KR-41', 강원특별자치도: 'KR-42', 충청북도: 'KR-43', 충청남도: 'KR-44', 전북특별자치도: 'KR-45', 전라남도: 'KR-46', 경상북도: 'KR-47', 경상남도: 'KR-48', 제주특별자치도: 'KR-49' };
function category(cats = [], desc = '') {
  const c = cats.join(' ');
  if (/행사|축제/.test(c) || /마켓/.test(desc.slice(0, 80))) return 'festival';
  if (/카페|음식|한식|일식|양식|분식|술집|김밥|디저트|맘스터치|칼국수|고기/.test(c)) return 'food';
  if (/스포츠|오락|체험|요트|루지/.test(c)) return 'experience';
  return 'attraction';
}
const clean = (l) => l.replace(/^\s*\((?:[^)]*저장[^)]*|공유[^)]*|제작지원|빨리 보세요!*)\)\s*/u, '').replace(/^\s*\[[^\]]*\]\s*/, '').trim();
function textParts(desc) {
  const lines = desc.split('\n').map((l) => l.trim()).filter((l) => l && !/^[*#📍📅⠀]/u.test(l) && !/^—+$/.test(l));
  const title = clean(lines[0] || '').replace(/…?✨|\.\.+✨?|🔥|✨/gu, '').trim();
  return { title: title.slice(0, 44), summary: lines.slice(0, 3).map(clean).join(' ').slice(0, 160) };
}

const places = placesF.places.filter((p) => !REPLACED.includes(p.id));
let contents = contentsF.contents.filter((c) => !DROP_CONTENT.includes(c.id));
let added = 0, updated = 0;
for (const clip of raw) {
  const placeIds = [];
  for (const sp of clip.places) {
    if (!(sp.lat && sp.lng)) continue;
    const id = 'np-' + sp.naverPlaceId;
    let p = places.find((x) => x.id === id);
    const tok = (sp.address || '').split(/\s+/);
    if (!p) {
      p = { id, naverPlaceId: sp.naverPlaceId, name: sp.name, countryCode: 'KR', region: tok[0], regionCode: REGION[tok[0]] || '', district: tok[1] || '', lat: sp.lat, lng: sp.lng, coordsVerified: true, status: 'published', visitedAt: '', address: sp.address };
      places.push(p);
    } else Object.assign(p, { name: p.name || sp.name, lat: sp.lat, lng: sp.lng, address: sp.address, status: 'published', coordsVerified: true });
    placeIds.push(id);
  }
  const url = `https://clip.naver.com/contents/${clip.mediaId}`;
  const t = textParts(clip.description);
  const dl = clip.description.match(/[^\n]*(협찬|제작지원|광고)[^\n]*/)?.[0] || '';
  const disclosure = !dl ? '' : /^\s*\(제작지원\)/.test(dl) ? '제작지원을 받아 제작한 영상입니다.' : dl.replace(/^[*\s]+/, '').trim();
  const fresh = {
    naverMediaId: clip.mediaId, video: { url, orientation: (clip.height ?? 16) >= (clip.width ?? 9) ? 'vertical' : 'horizontal' },
    thumbnail: clip.thumbnail || '', sourceUrl: url, publishedAt: (clip.publishedAt || '').slice(0, 10), status: 'published', placeIds, caption: clip.description, disclosure,
  };
  let c = contents.find((x) => x.naverMediaId === clip.mediaId) || contents.find((x) => x.id === LINK[clip.mediaId]);
  if (c) {
    Object.assign(c, fresh);
    if (c.id.startsWith('clip-') && !c.titleLocked) { c.title = clip.places[0]?.name || t.title || c.title; c.hook = t.title; c.category = category(clip.places[0]?.categories, clip.description); }
    if (!c.summary || /확인 후|등록 예정/.test(c.summary)) c.summary = t.summary;
    if (c.travelInfo && !c.travelInfo.address && clip.places[0]) c.travelInfo.address = clip.places[0].address;
    updated++;
  } else {
    contents.push({
      id: 'clip-' + clip.mediaId.slice(0, 10).toLowerCase(), title: clip.places[0]?.name || t.title || '네이버 클립 영상', hook: t.title, ...fresh,
      category: category(clip.places[0]?.categories, clip.description), filmedAt: '', visibility: 'public', summary: t.summary,
      purpose: '', target: '', role: '', process: '', outcomes: '', learned: '',
      travelInfo: { address: clip.places[0]?.address || '' }, evidenceUrls: [], notionUrl: '',
    });
    added++;
  }
}
// 공모전 출품작: 해시태그로 확인된 공모전명(수상 여부·등급은 미확인 유지)
const CONTEST = { 'contest-chungnam': '충남관광숏폼공모전', 'contest-ganghwa': '강화군관광숏폼공모전', 'contest-sinnajang': '신나장숏폼공모전' };
for (const [id, name] of Object.entries(CONTEST)) { const c = contents.find((x) => x.id === id); if (c) { c.award = { ...(c.award || {}), name: c.award?.name || name, verified: false }; c.category = 'contest'; } }
// 최신 게시 순 정렬 (기획서 항목 포함)
contents.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

// 사용하지 않게 된 전시 항목 정리 + 전시관 기본 배치
const ids = new Set(contents.map((c) => c.id));
exF.items = exF.items.filter((i) => ids.has(i.contentId) && !['ex-wolmi-train', 'ex-dongincheon'].includes(i.id));
const ensure = (stationId, mediaPrefix, order, featured = false) => {
  const c = contents.find((x) => x.naverMediaId?.startsWith(mediaPrefix)); if (!c) return;
  if (exF.items.some((i) => i.contentId === c.id)) return;
  exF.items.push({ id: 'ex-' + c.id, stationId, contentId: c.id, displayOrder: order, featured, curatorNote: '' });
};
// 로컬관: 정읍 2주살이 동안의 기록
['C772536878', 'E3AEDE84E4', 'E072F63433', '1C7BFEF166', '346A00E122'].forEach((m, i) => ensure('local', m, 3 + i));
// 인천관: 대표 후보 (exhibits.json 에서 자유롭게 바꾸세요)
['B4552DDA11', 'BA9538BB58', '6E4D714CF6', '66E04BB6FA', 'DE2A2D0540', 'F5E2941698'].forEach((m, i) => ensure('incheon', m, 1 + i));

wr('places.json', { ...placesF, places });
wr('contents.json', { ...contentsF, contents });
wr('exhibits.json', exF);
console.log(`콘텐츠 추가 ${added} · 갱신 ${updated} · 장소 ${places.length}곳 · 전시 ${exF.items.length}점`);
