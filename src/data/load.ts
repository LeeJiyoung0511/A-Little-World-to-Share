import type { SiteData } from './types';
import { validate } from './validate';

export const DATA_FILES = ['site', 'profile', 'places', 'contents', 'exhibits', 'seasons', 'layout', 'texts'] as const;
export type DataFile = (typeof DATA_FILES)[number];
/** 예전 편집 기능이 브라우저에 남긴 초안 (더 이상 쓰지 않으므로 지움) */
const OLD_DRAFT_KEY = 'aligo-data-draft-v1';

export async function loadRawFiles(): Promise<Record<DataFile, any>> {
  const out = {} as Record<DataFile, any>;
  await Promise.all(DATA_FILES.map(async (f) => {
    const r = await fetch(`./data/${f}.json`, { cache: 'no-cache' });
    if (!r.ok) {
      if (f === 'layout' || f === 'texts') { out[f] = {}; return; } // 선택 파일
      throw new Error(`data/${f}.json 을 불러오지 못했습니다 (${r.status})`);
    }
    out[f] = await r.json();
  }));
  return out;
}

export function assemble(raw: Record<DataFile, any>): SiteData {
  return {
    site: raw.site,
    profile: raw.profile,
    places: raw.places.places ?? [],
    contents: raw.contents.contents ?? [],
    exhibits: { stations: raw.exhibits.stations ?? [], items: raw.exhibits.items ?? [], localStory: raw.exhibits.localStory ?? [] },
    seasons: raw.seasons,
    layout: { station: raw.layout?.station ?? [] },
    texts: raw.texts?.texts ?? {},
  };
}

export async function loadSiteData(): Promise<{ data: SiteData; warnings: string[] }> {
  try { localStorage.removeItem(OLD_DRAFT_KEY); } catch { /* 저장소 사용 불가 */ }
  const raw = await loadRawFiles();
  const { data, warnings } = validate(assemble(raw));
  return { data, warnings };
}
