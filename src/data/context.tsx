import { createContext, useContext, useMemo } from 'react';
import type { SiteData } from './types';
import { resolveSeason, type ResolvedSeason } from './season';
import { settingsStore, useStore } from './store';

const Ctx = createContext<SiteData | null>(null);
export const DataProvider = Ctx.Provider;
export function useData(): SiteData { const d = useContext(Ctx); if (!d) throw new Error('no data'); return d; }
export function useSeason(): ResolvedSeason {
  const d = useData();
  const seasonMode = useStore(settingsStore, (s) => s.seasonMode);
  const eventMode = useStore(settingsStore, (s) => s.eventMode);
  return useMemo(() => resolveSeason(d.seasons, settingsStore.get()), [d, seasonMode, eventMode]);
}
