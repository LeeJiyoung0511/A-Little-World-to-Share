import { useT } from '../data/texts';
import { useEffect, useMemo, useState } from 'react';
import { useData, useSeason } from '../data/context';
import { computeStats } from '../data/derive';
import { appStore, focusRegion, openModal, settingsStore, useStore } from '../data/store';
import { DistrictList, districtSummary } from './Modals';
import type { MapApi } from '../map/MapScene';
import { TopBar } from './App';
import { GRASS } from '../map/Grass';
import { toSeasonKey } from '../three/seasonProps';

export function MapOverlay({ filter, setFilter, api }: { filter: string; setFilter: (f: string) => void; api: React.MutableRefObject<MapApi | null> }) {
  const d = useData();
  const st = useMemo(() => computeStats(d), [d]);
  const { season, event } = useSeason();
  const tutorialSeen = useStore(settingsStore, (s) => s.tutorialSeen);
  const t = useT();
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > 760);
  const used = useMemo(() => new Set(d.contents.map((c) => c.category)), [d]);
  const focusOn = useStore(appStore, (s) => !!s.focus);
  return (
    <>
      <TopBar mode="map" />
      <FocusPanel />
      <aside className={'journal' + (panelOpen ? '' : ' closed') + (focusOn ? ' focus-hide' : '')} aria-label="나의 여행 지도">
        <button className="journal-toggle" onClick={() => setPanelOpen(!panelOpen)} aria-expanded={panelOpen}>{panelOpen ? '‹' : '📖'}</button>
        <div className="journal-in">
          <div className="eyebrow">{t('map.eyebrow')} · {season.label}{event ? ` · ${event.label}` : ''}</div>
          <h1>{d.site.tagline}</h1>
          <p className="muted small">{d.site.brandLine}</p>
          <div className="stats" aria-label="데이터 자동 집계">
            <div><b>{st.places}</b><span>{t('map.stat.places')}</span></div>
            <div><b>{st.videos}</b><span>{t('map.stat.videos')}</span></div>
            <div><b>{st.districts}</b><span>{t('map.stat.districts')}</span></div>
          </div>
          {st.pending > 0 && <p className="tiny muted">{t('map.pending', { n: st.pending })}</p>}
          <div className="filters" role="group" aria-label="카테고리 필터">
            <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('map.filter.all')}</button>
            {d.site.categories.filter((c) => used.has(c.id)).map((c) => (
              <button key={c.id} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}><i style={{ background: c.color }} />{c.label}</button>
            ))}
          </div>
          <ul className="legend">
            <li><span className="lg pin" /> {t('map.legend.recorded')}</li>
            <li><span className="lg pin pending" /> {t('map.legend.pending')}</li>
            <li><span className="lg land" style={{ background: GRASS[toSeasonKey(season.id)].land, borderColor: '#9a9a8a' }} /> {t('map.legend.land')}</li>
            <li><span className="lg land empty" style={{ background: GRASS[toSeasonKey(season.id)].landPale }} /> {t('map.legend.empty')}</li>
            <li><span className="lg hall">🚉</span> {t('map.legend.hall')}</li>
          </ul>
          <p className="map-credit">지도 경계: 통계청 SGIS 행정동 경계(공공누리 제1유형) · 가공 <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noreferrer">vuski/admdongkor</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noreferrer">CC BY 4.0</a>) · 시·군·구로 병합·단순화</p>
        </div>
      </aside>
      <div className="map-ctrl" role="group" aria-label="지도 조작">
        <button onClick={() => api.current?.zoom(.7)} aria-label="확대">＋</button>
        <button onClick={() => api.current?.zoom(1.4)} aria-label="축소">－</button>
        <button onClick={() => api.current?.home()} aria-label="전체 보기">⌂</button>
      </div>
      {!tutorialSeen && (
        <div className="tip" role="note">
          <span className="tip-tiger" aria-hidden>🐯</span>
          <div>
            <b>{t('map.tip.title')}</b>
            <p>{t('map.tip.body')}</p>
            <div className="btn-row">
              <a className="btn primary" href="#/station" onClick={() => settingsStore.set({ tutorialSeen: true })}>{t('map.tip.enter')}</a>
              <button className="btn" onClick={() => openModal({ type: 'all' })}>{t('map.tip.list')}</button>
              <button className="btn ghost" onClick={() => settingsStore.set({ tutorialSeen: true })}>닫기</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** 지역 강조: 떠오른 시·군·구 옆에 장소·영상 목록 */
function FocusPanel() {
  const d = useData();
  const focus = useStore(appStore, (s) => s.focus);
  const modalOpen = useStore(appStore, (s) => !!s.modal);
  useEffect(() => {
    if (!focus) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !appStore.get().modal) focusRegion(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [focus]);
  if (!focus) return null;
  const { places, total } = districtSummary(d, focus.placeIds);
  return (
    <aside className={'focus-panel' + (modalOpen ? ' behind' : '')} aria-label={`${focus.name} 장소 목록`}>
      <header>
        <div>
          <div className="eyebrow">{focus.region}</div>
          <h2>{focus.name}</h2>
          <p className="muted small">장소 {places.length}곳 · 영상 {total}편</p>
        </div>
        <button className="btn" onClick={() => focusRegion(null)} aria-label="지도로 돌아가기">✕</button>
      </header>
      <div className="focus-list"><DistrictList placeIds={focus.placeIds} /></div>
    </aside>
  );
}
