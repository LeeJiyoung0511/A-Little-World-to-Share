import type { Season, SeasonConfig, SeasonEvent, SeasonId } from './types';
import type { Settings } from './store';

/** 지정 시간대(기본 Asia/Seoul)의 월/일 */
export function nowInZone(tz: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')!.value);
  const day = Number(parts.find((p) => p.type === 'day')!.value);
  return { month, day };
}
const md = (s: string) => { const [m, d] = s.split('-').map(Number); return m * 100 + d; };
export function eventActiveOn(e: SeasonEvent, month: number, day: number) {
  const v = month * 100 + day, a = md(e.start), b = md(e.end);
  return a <= b ? v >= a && v <= b : v >= a || v <= b; // 연말-연초 걸치는 기간 지원
}

export interface ResolvedSeason { season: Season; event: SeasonEvent | null; autoSeasonId: SeasonId }
export function resolveSeason(cfg: SeasonConfig, s: Settings, date = new Date()): ResolvedSeason {
  const { month, day } = nowInZone(cfg.timezone || 'Asia/Seoul', date);
  const auto = cfg.seasons.find((x) => x.months.includes(month)) ?? cfg.seasons[0];
  const season = s.seasonMode === 'auto' ? auto : cfg.seasons.find((x) => x.id === s.seasonMode) ?? auto;
  let event: SeasonEvent | null = null;
  if (s.eventMode === 'auto') {
    // 날짜상 진행 중인 이벤트라도 현재 표시 계절과 호환될 때만 적용 (예: 수동 '여름'에서는 크리스마스 미적용)
    event = cfg.events.find((e) => e.enabled && eventActiveOn(e, month, day) && e.compatibleSeasons.includes(season.id)) ?? null;
  } else if (s.eventMode !== 'off') {
    const e = cfg.events.find((x) => x.id === s.eventMode);
    event = e && e.compatibleSeasons.includes(season.id) ? e : null; // 미리보기도 호환 계절에서만
  }
  return { season, event, autoSeasonId: auto.id };
}
