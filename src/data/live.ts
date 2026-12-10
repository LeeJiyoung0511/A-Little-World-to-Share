import { createStore, useStore } from './store';
import type { SiteData } from './types';

/** 불러온 사이트 데이터 저장소 */
export const liveStore = createStore<{ data: SiteData | null; warnings: string[] }>({ data: null, warnings: [] });
export const useLive = <T,>(sel: (s: ReturnType<typeof liveStore.get>) => T) => useStore(liveStore, sel);

export function initLive(data: SiteData, warnings: string[]) {
  liveStore.set({ data, warnings });
}
