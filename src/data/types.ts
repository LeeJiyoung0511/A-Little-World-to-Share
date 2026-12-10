export type PlaceStatus = 'published' | 'filmed' | 'visited' | 'candidate';
export type ContentStatus = 'published' | 'draft';

export interface Category { id: string; label: string; color: string }
export interface SiteConfig {
  brand: string; handle: string; siteName: string; siteNameEn: string; tagline: string; brandLine: string;
  links: { naverClip: string; instagram: string; notion: string; email: string; resumePdf: string };
  showDraftPins: boolean;
  categories: Category[];
  exhibitionBuilding: { lng: number; lat: number };
  mascotModels?: Partial<Record<'spring' | 'summer' | 'autumn' | 'winter', string>> & { talk?: [number, number] };
  seasonModels?: Partial<Record<'spring' | 'summer' | 'autumn' | 'winter', { pot?: string; potLow?: string; potTall?: string; lamp?: string; lampYaw?: number; lampGlow?: ModelGlow; wallLamp?: string; wallLampGlow?: ModelGlow; tree?: string; mapTree?: string; mapTreeLow?: string }>>;
}
export interface Place {
  id: string; name: string; countryCode: string; region: string; regionCode: string; district: string;
  lat: number; lng: number; coordsVerified: boolean; status: PlaceStatus; visitedAt?: string; note?: string; address?: string; naverPlaceId?: string;
}
export interface VideoRef { url: string; embedUrl?: string; orientation?: 'vertical' | 'horizontal' }
export interface Content {
  id: string; title: string; placeIds: string[]; category: string; thumbnail?: string; video?: VideoRef;
  sourceUrl?: string; filmedAt?: string; publishedAt?: string; status: ContentStatus; visibility?: 'public' | 'private';
  summary?: string; purpose?: string; target?: string; role?: string; process?: string; outcomes?: string; learned?: string;
  award?: { name?: string; grade?: string; year?: string; verified?: boolean };
  travelInfo?: { address?: string; period?: string; hours?: string; price?: string; tip?: string };
  evidenceUrls?: string[]; notionUrl?: string;
  naverMediaId?: string; hook?: string; caption?: string; disclosure?: string; titleLocked?: boolean;
}
export interface Station { id: string; name: string; nameEn: string; subtitle: string; color: string }
export interface ExhibitItem { id: string; stationId: string; contentId: string; displayOrder: number; featured?: boolean; curatorNote?: string }
export interface Exhibits { stations: Station[]; items: ExhibitItem[]; localStory: string[] }
export interface Profile {
  name: string; role: string; intro: string;
  highlights: { icon: string; title: string; text: string; verified: boolean }[];
  career: { period: string; title: string; detail?: string }[];
  motivation?: string; skills: string[]; vision: string; visionConfirmed?: boolean; tigerLines?: string[]; mapTigerLines?: string[];
}
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export interface SeasonInterior { leaves: string[]; flower: string; flowerKind: 'blossom' | 'hydrangea' | 'berry' | 'none'; lamp: string; lampIntensity: number; sunIntensity: number; hemi: [string, string]; exposure: number }
export interface Season { interior?: SeasonInterior; id: SeasonId; label: string; months: number[]; particle: 'petal' | 'firefly' | 'leaf' | 'snow'; foliage: string[]; land: string; sky: string; sun: string; bgm: string }
export interface SeasonEvent { id: string; label: string; compatibleSeasons: SeasonId[]; start: string; end: string; enabled: boolean }
export interface SeasonConfig { timezone: string; basicBgm?: string; seasons: Season[]; events: SeasonEvent[] }

/** 전시관 장식 오브젝트 (public/data/layout.json) */
export interface DecorItem { id: string; type: string; x: number; y: number; z: number; ry: number; s: number }
export interface SiteData {
  site: SiteConfig; profile: Profile; places: Place[]; contents: Content[]; exhibits: Exhibits; seasons: SeasonConfig;
  layout: { station: DecorItem[] };
  texts: Record<string, string>;
}

/** GLB 조명의 전구 위치(원본 모델 좌표)와 반지름. 이 구 안의 밝은 색 부분이 빛나고 주변에 빛 번짐이 생깁니다. */
export type ModelGlow = { c: [number, number, number]; r: number; halo?: number; color?: string; strength?: number };
