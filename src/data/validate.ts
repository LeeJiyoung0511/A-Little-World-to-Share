import type { SiteData } from './types';

/** 중복 id 제거, 잘못된 참조/좌표 걸러내기. 문제는 warnings 로 돌려주고 화면/콘솔에 표시합니다. */
export function validate(d: SiteData): { data: SiteData; warnings: string[] } {
  const w: string[] = [];
  const uniq = <T extends { id: string }>(arr: T[], label: string) => {
    const seen = new Set<string>();
    return arr.filter((x) => {
      if (!x || typeof x.id !== 'string' || !x.id) { w.push(`${label}: id 없는 항목 제외`); return false; }
      if (seen.has(x.id)) { w.push(`${label}: 중복 id "${x.id}" 제외`); return false; }
      seen.add(x.id); return true;
    });
  };
  const places = uniq(d.places, 'places').filter((p) => {
    const ok = Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.lat > 32 && p.lat < 39.5 && p.lng > 124 && p.lng < 132;
    if (!ok) w.push(`places: "${p.id}" 좌표가 국내 범위를 벗어나 지도에서 제외`);
    return ok;
  });
  const placeIds = new Set(places.map((p) => p.id));
  const contents = uniq(d.contents, 'contents').map((c) => {
    const bad = (c.placeIds || []).filter((id) => !placeIds.has(id));
    if (bad.length) w.push(`contents: "${c.id}" 의 알 수 없는 장소 ${bad.join(', ')} 무시`);
    return { ...c, placeIds: (c.placeIds || []).filter((id) => placeIds.has(id)) };
  }).filter((c) => c.visibility !== 'private');
  const contentIds = new Set(contents.map((c) => c.id));
  const stationIds = new Set(d.exhibits.stations.map((s) => s.id));
  const items = uniq(d.exhibits.items, 'exhibits').filter((i) => {
    if (!contentIds.has(i.contentId)) { w.push(`exhibits: "${i.id}" 가 없는 콘텐츠 "${i.contentId}" 참조`); return false; }
    if (!stationIds.has(i.stationId)) { w.push(`exhibits: "${i.id}" 의 전시관 "${i.stationId}" 없음`); return false; }
    return true;
  });
  return { data: { ...d, places, contents, exhibits: { ...d.exhibits, items } }, warnings: w };
}
