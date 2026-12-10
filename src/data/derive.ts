import type { Content, Place, SiteData } from './types';

export const isPublished = (c: Content) => c.status === 'published';
export const hasVideo = (c: Content) => !!(c.video?.url || c.video?.embedUrl);

/** 장소 → 연결된 콘텐츠 (contents.placeIds 에서 자동 계산, 중복 관리 없음) */
export function contentsByPlace(d: SiteData): Map<string, Content[]> {
  const m = new Map<string, Content[]>();
  for (const c of d.contents) for (const pid of c.placeIds) { if (!m.has(pid)) m.set(pid, []); m.get(pid)!.push(c); }
  return m;
}

/** 지도에 '기록된' 장소: 게시 또는 촬영 상태 */
export const isRecorded = (p: Place) => p.status === 'published' || p.status === 'filmed';

export interface Stats { places: number; videos: number; districts: number; regions: number; pending: number }
/** 통계는 데이터에서만 계산합니다(임의 숫자 없음). */
export function computeStats(d: SiteData, places = d.places): Stats {
  const recorded = places.filter(isRecorded);
  const ids = new Set(recorded.map((p) => p.id));
  const videos = d.contents.filter((c) => isPublished(c) && hasVideo(c) && (c.placeIds.length === 0 || c.placeIds.some((id) => places.some((p) => p.id === id)))).length;
  return {
    places: ids.size,
    videos,
    districts: new Set(recorded.map((p) => `${p.region}/${p.district}`)).size,
    regions: new Set(recorded.map((p) => p.regionCode)).size,
    pending: places.filter((p) => !isRecorded(p)).length,
  };
}

export const categoryOf = (d: SiteData, id: string) => d.site.categories.find((c) => c.id === id);
export const placeStatusLabel: Record<string, string> = {
  published: '게시 완료', filmed: '촬영 완료', visited: '방문 기록', candidate: '등록 확인 중',
};
