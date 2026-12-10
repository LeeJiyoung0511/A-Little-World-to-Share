import { useSyncExternalStore } from 'react';

/** 아주 작은 전역 상태 저장소 (외부 라이브러리 없이) */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (patch: Partial<T> | ((s: T) => Partial<T>)) => {
      const p = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...p };
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  };
}
export function useStore<T extends object, S>(store: ReturnType<typeof createStore<T>>, sel: (s: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => sel(store.get()));
}

// ---------- 사용자 설정 (localStorage 저장) ----------
export interface Settings {
  seasonMode: 'auto' | 'spring' | 'summer' | 'autumn' | 'winter';
  eventMode: 'auto' | 'off' | string; // 'auto' = 날짜 기준, 'off', 또는 이벤트 id 미리보기
  sound: boolean; volume: number;
  bgmMode: 'season' | 'basic'; // 'season' = 계절 테마곡, 'basic' = 기본 BGM
  quality: 'high' | 'low';
  particles: boolean;
  reducedMotion: boolean;
  tutorialSeen: boolean;
  stationHelpSeen: boolean;
}
const SETTINGS_KEY = 'aligo-settings-v1';
const prefersReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const defaults: Settings = {
  seasonMode: 'auto', eventMode: 'auto', sound: true, volume: 0.5, bgmMode: 'season',
  quality: isMobile ? 'low' : 'high', particles: !prefersReduced, reducedMotion: prefersReduced, tutorialSeen: false, stationHelpSeen: false,
};
function loadSettings(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return defaults; }
}
// 음악은 자동재생 정책에 따라 매 방문 OFF 로 시작합니다(설정값 중 볼륨만 유지).
export const settingsStore = createStore<Settings>(loadSettings());
settingsStore.subscribe(() => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsStore.get())); } catch { /* ignore */ } });

// ---------- 앱 상태 ----------
export interface MapView { position: [number, number, number]; target: [number, number, number] }
export interface AppState {
  modal: null | { type: 'content'; contentId: string; context: 'map' | 'exhibit' } | { type: 'place'; placeId: string } | { type: 'district'; name: string; placeIds: string[] } | { type: 'panel'; panel: string } | { type: 'settings' } | { type: 'all' };
  videoPlaying: boolean;
  mapView: MapView | null;
  stationZone: string | null;
  toast: string | null;
  /** 지도에서 크게 띄워 보는 시·군·구 */
  focus: null | { code: string; name: string; region: string; placeIds: string[] };
}
export const appStore = createStore<AppState>({ modal: null, videoPlaying: false, mapView: null, stationZone: null, toast: null, focus: null });
export const focusRegion = (f: AppState['focus']) => appStore.set({ focus: f });
export const openModal = (m: AppState['modal']) => appStore.set({ modal: m });
export const closeModal = () => appStore.set({ modal: null, videoPlaying: false });
let toastTimer = 0;
export function toast(msg: string) {
  appStore.set({ toast: msg });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => appStore.set({ toast: null }), 2600);
}
