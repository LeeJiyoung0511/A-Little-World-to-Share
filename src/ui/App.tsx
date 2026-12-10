import { useT } from '../data/texts';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DataProvider, useData, useSeason } from '../data/context';
import { appStore, closeModal, openModal, settingsStore, useStore } from '../data/store';
import { loadSiteData } from '../data/load';
import { initLive, useLive } from '../data/live';
import { MapScene, type MapApi } from '../map/MapScene';
import { Modals } from './Modals';
import { MapOverlay } from './MapOverlay';
import { Portfolio } from './Portfolio';
import { bgm } from '../audio/bgm';

const StationView = lazy(() => import('./StationView'));

function useRoute() {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => { const f = () => setHash(location.hash || '#/'); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return hash.replace(/^#/, '') || '/';
}
export const go = (path: string) => { location.hash = path; };

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function App() {
  const [err, setErr] = useState<string | null>(null);
  const data = useLive((s) => s.data);
    const warnings = useLive((s) => s.warnings);
  useEffect(() => {
    Promise.all([loadSiteData(), document.fonts?.ready.catch(() => {})])
      .then(([r]) => { initLive(r.data, r.warnings); if (r.warnings.length) console.warn('[data]', r.warnings); })
      .catch((e) => setErr(String(e?.message ?? e)));
  }, []);
  if (err) return <div className="boot error"><h1>데이터를 불러오지 못했습니다</h1><p>{err}</p><p>public/data/*.json 파일 형식을 확인하세요.</p></div>;
  if (!data) return <div className="boot"><div className="boot-ticket"><b>알리고 싶은 세상</b><span>지도를 펼치는 중…</span></div></div>;
  return (
    <DataProvider value={data}>
      <Root warnings={warnings} />
    </DataProvider>
  );
}

function Root({ warnings }: { warnings: string[] }) {
  const route = useRoute();
  const gl = useRef(webglOK()).current;
  useAudio();
  useEffect(() => { closeModal(); window.scrollTo(0, 0); }, [route]);
  const toast = useStore(appStore, (s) => s.toast);
  let view: React.ReactNode;
  if (route.startsWith('/portfolio')) view = <Portfolio noWebGL={!gl} />;
  else if (!gl) view = <Portfolio noWebGL />;
  else if (route.startsWith('/station')) view = <Suspense fallback={<StationLoading />}><StationView zone={route.split('/')[2]} /></Suspense>;
  else view = <MapView />;
  return (
    <>
      {view}
      <Modals />
      {warnings.length > 0 && <details className="warn-flag"><summary>데이터 경고 {warnings.length}</summary><ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul></details>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

export function StationLoading() {
  return <div className="boot"><div className="boot-ticket"><b>🎫 승차권 발권 중</b><span>포트폴리오 전시관으로 이동합니다…</span></div></div>;
}

function MapView() {
  const [filter, setFilter] = useState('all');
  const api = useRef<MapApi | null>(null);
  return (
    <div className="screen map-screen">
      <MapScene filter={filter} apiRef={api} onEnterStation={() => go('/station')} />
      <MapOverlay filter={filter} setFilter={setFilter} api={api} />
    </div>
  );
}

/** BGM: 기본 ON(첫 클릭부터 재생, 상단 버튼으로 끄기), 계절 테마곡 또는 기본곡, 영상 재생 중 감소 */
function useAudio() {
  const sound = useStore(settingsStore, (s) => s.sound);
  const volume = useStore(settingsStore, (s) => s.volume);
  const playing = useStore(appStore, (s) => s.videoPlaying);
  const contentOpen = useStore(appStore, (s) => s.modal?.type === 'content');
  const bgmMode = useStore(settingsStore, (s) => s.bgmMode);
  const d = useData();
  const { season } = useSeason();
  // 기본 BGM 을 고르면 계절과 상관없이 기본곡, 아니면 계절 테마곡
  const track = bgmMode === 'basic' && d.seasons.basicBgm ? d.seasons.basicBgm : season.bgm;
  useEffect(() => { if (sound) bgm.start(track); else bgm.stop(); }, [sound, track]);
  useEffect(() => { bgm.setVolume(volume); }, [volume]);
  useEffect(() => { bgm.duck(playing && contentOpen); }, [playing, contentOpen]);
}

export function TopBar({ mode }: { mode: 'map' | 'station' | 'page' }) {
  const d = useData();
  const sound = useStore(settingsStore, (s) => s.sound);
  const t = useT();
  return (
    <header className={'topbar ' + mode}>
      <a className="brand" href="#/" aria-label="알리고 싶은 세상 홈 (여행 지도)">
        <span className="logo" aria-hidden>🐯</span>
        <span><b>{d.site.siteName}</b><small>{d.site.siteNameEn} · {d.site.handle}</small></span>
      </a>
      <nav className="top-actions" aria-label="주요 메뉴">
        {mode === 'station' && <a className="pill primary" href="#/">{t('nav.back')}</a>}
        {/* 노션 주소(site.json links.notion)가 있으면 노션으로, 아직 없으면 사이트 안 포트폴리오 페이지로 */}
        {d.site.links.notion
          ? <a className="pill" href={d.site.links.notion} target="_blank" rel="noopener noreferrer">{t('nav.portfolio')}</a>
          : <a className="pill" href="#/portfolio">{t('nav.portfolio')}</a>}
        <button className="pill icon" onClick={() => openModal({ type: 'all' })} aria-label="전체 작품 목록">▦<span className="hide-s">{t('nav.works')}</span></button>
        <button className="pill icon" onClick={() => settingsStore.set({ sound: !sound })} aria-pressed={sound} aria-label={sound ? '음악 끄기' : '음악 켜기'}>{sound ? '♪' : '🔇'}</button>
        <button className="pill icon" onClick={() => openModal({ type: 'settings' })} aria-label="환경 설정">⚙</button>
      </nav>
    </header>
  );
}
