import { useEffect, useRef, useState } from 'react';
import { useData, useSeason } from '../data/context';
import { appStore, closeModal, openModal, settingsStore, useStore } from '../data/store';
import { categoryOf, computeStats, contentsByPlace, hasVideo, isRecorded, placeStatusLabel } from '../data/derive';
import { resolveVideo } from '../data/video';
import type { Content } from '../data/types';
import { stationStore, ZONES } from '../station/layout';

/** 접근성 있는 모달 셸: ESC 닫기, 포커스 이동/복원 */
function Shell({ title, eyebrow, children, wide, onClose = closeModal, labelId = 'modal-title' }: { title: string; eyebrow?: string; children: React.ReactNode; wide?: boolean; onClose?: () => void; labelId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('.modal-close')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('keydown', k, true); prev?.focus?.(); };
  }, []);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-labelledby={labelId} ref={ref}>
        <header className="modal-head">
          <div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2 id={labelId}>{title}</h2></div>
          <button className="modal-close" onClick={onClose} aria-label="닫기 (ESC)">✕</button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Modals() {
  const modal = useStore(appStore, (s) => s.modal);
  if (!modal) return null;
  if (modal.type === 'content') return <ContentDetail id={modal.contentId} context={modal.context} />;
  if (modal.type === 'place') return <PlaceCard id={modal.placeId} />;
  if (modal.type === 'district') return <DistrictCard name={modal.name} placeIds={modal.placeIds} />;
  if (modal.type === 'settings') return <Settings />;
  if (modal.type === 'all') return <AllWorks />;
  return <Panel name={modal.panel} />;
}

// ---------------- 영상 플레이어 ----------------
export function VideoPlayer({ content }: { content: Content }) {
  const v = resolveVideo(content.video?.url, content.video?.embedUrl);
  const [started, setStarted] = useState(false);
  const vertical = (content.video?.orientation ?? 'vertical') === 'vertical';
  useEffect(() => () => appStore.set({ videoPlaying: false }), []);
  const ratio = vertical ? 'r916' : 'r169';
  if (v.kind === 'none') return (
    <div className={'video-box empty ' + ratio}><div><b>영상 준비 중</b><span>contents.json 의 video.url 에 영상 주소를 넣으면 여기에서 바로 재생됩니다.</span></div></div>
  );
  if (v.kind === 'link') {
    const naver = /clip\.naver\.com/.test(v.src);
    return (
      <a className={'video-box poster ' + ratio} href={v.src} target="_blank" rel="noopener noreferrer" aria-label={`${content.title} ${naver ? '네이버 클립' : '원본 게시물'}에서 보기 (새 창)`}>
        {content.thumbnail && <img className="poster-img" src={content.thumbnail} alt="" referrerPolicy="no-referrer" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <span className="play">▶</span>
        <span className="poster-title">{naver ? '네이버 클립에서 보기 ↗' : '원본 게시물에서 보기 ↗'}<small>{naver ? '네이버 클립은 외부 사이트 재생(임베드)을 지원하지 않아 새 창으로 열립니다' : '이 플랫폼은 사이트 내 재생을 지원하지 않습니다'}</small></span>
      </a>
    );
  }
  if (!started) return (
    <button className={'video-box poster ' + ratio} style={content.thumbnail ? { backgroundImage: `url(${content.thumbnail})` } : undefined} onClick={() => { setStarted(true); appStore.set({ videoPlaying: true }); }} aria-label={`${content.title} 영상 재생`}>
      <span className="play">▶</span><span className="poster-title">{content.title}</span>
    </button>
  );
  if (v.kind === 'file') return (
    <div className={'video-box ' + ratio}>
      <video src={v.src} controls autoPlay playsInline poster={content.thumbnail || undefined}
        onPlay={() => appStore.set({ videoPlaying: true })} onPause={() => appStore.set({ videoPlaying: false })} onEnded={() => appStore.set({ videoPlaying: false })} />
    </div>
  );
  return (
    <div className={'video-box ' + ratio + (v.kind === 'instagram' ? ' insta' : '')}>
      <iframe src={v.src} title={content.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" />
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <div className="field"><dt>{label}</dt><dd>{value}</dd></div>;
}

function ContentDetail({ id, context }: { id: string; context: 'map' | 'exhibit' }) {
  const d = useData();
  const c = d.contents.find((x) => x.id === id);
  if (!c) return <Shell title="찾을 수 없음"><p>콘텐츠가 없습니다.</p></Shell>;
  const cat = categoryOf(d, c.category);
  const places = d.places.filter((p) => c.placeIds.includes(p.id));
  const draft = c.status !== 'published';
  const planning = [c.purpose, c.target, c.role, c.process, c.outcomes, c.learned].some(Boolean);
  return (
    <Shell title={c.title} eyebrow={`${cat?.label ?? '작품'}${places.length ? ' · ' + places.map((p) => p.district || p.region).join(', ') : ''}`} wide>
      <div className="detail">
        <div className="detail-media"><VideoPlayer content={c} /></div>
        <div className="detail-text">
          {draft && <p className="badge pending">자료 준비 중 · 게시 정보 확인 전</p>}
          {c.award && (c.award.name || c.award.grade) && <p className="badge gold">🏆 {c.award.name} {c.award.grade} {c.award.year}{c.award.verified ? '' : ' (확인 중)'}</p>}
          {c.disclosure && <p className="badge gold">📢 {c.disclosure}</p>}
          {c.summary && <p className="lead">{c.summary}</p>}
          {context === 'exhibit' || planning ? (
            <dl className="fields">
              <Field label="제작 목적 · 기획 의도" value={c.purpose} />
              <Field label="타깃" value={c.target} />
              <Field label="담당 역할" value={c.role} />
              <Field label="기획 · 제작 과정" value={c.process} />
              <Field label="결과 · 근거" value={c.outcomes} />
              <Field label="배운 점" value={c.learned} />
            </dl>
          ) : null}
          {context === 'exhibit' && !planning && <p className="muted">기획 의도 · 역할 · 결과는 자료 확인 후 추가됩니다.</p>}
          <dl className="fields compact">
            <Field label="촬영일" value={c.filmedAt} />
            <Field label="게시일" value={c.publishedAt} />
            <Field label="기간" value={c.travelInfo?.period} />
            <Field label="주소" value={c.travelInfo?.address} />
            <Field label="운영 시간" value={c.travelInfo?.hours} />
            <Field label="요금" value={c.travelInfo?.price} />
            <Field label="여행 팁" value={c.travelInfo?.tip} />
          </dl>
          {c.caption && <details className="caption"><summary>영상 캡션 전문</summary><p>{c.caption}</p></details>}
          <div className="btn-row">
            {c.sourceUrl && <a className="btn" href={c.sourceUrl} target="_blank" rel="noopener noreferrer">원본 게시물 ↗</a>}
            {c.notionUrl && <a className="btn" href={c.notionUrl} target="_blank" rel="noopener noreferrer">노션 상세 ↗</a>}
            {(c.evidenceUrls ?? []).map((u, i) => <a key={u} className="btn" href={u} target="_blank" rel="noopener noreferrer">근거 자료 {i + 1} ↗</a>)}
            {places.map((p) => <button key={p.id} className="btn ghost" onClick={() => openModal({ type: 'place', placeId: p.id })}>📍 {p.name}</button>)}
          </div>
        </div>
      </div>
    </Shell>
  );
}

/** 여행 엽서 형태 장소 패널 */
function PlaceCard({ id }: { id: string }) {
  const d = useData();
  const p = d.places.find((x) => x.id === id);
  if (!p) return <Shell title="찾을 수 없음"><p>장소가 없습니다.</p></Shell>;
  const list = contentsByPlace(d).get(p.id) ?? [];
  return (
    <Shell title={p.name} eyebrow={`${p.region} ${p.district}`}>
      <div className="postcard">
        <div className="stamp" aria-hidden>{isRecorded(p) ? '📷' : '✉'}</div>
        <p className="badges">
          <span className={'badge ' + (isRecorded(p) ? 'ok' : 'pending')}>{placeStatusLabel[p.status]}</span>
          {!p.coordsVerified && <span className="badge pending">대략적 위치 · 좌표 확인 중</span>}
          {p.visitedAt && <span className="badge">방문 {p.visitedAt}</span>}
        </p>
        {p.address && <p className="muted small">📍 {p.address}</p>}
        {p.note && <p>{p.note}</p>}
        <h3 className="sub">이 장소의 영상 {list.length}편</h3>
        {list.length === 0 && <p className="muted">아직 연결된 영상이 없습니다.</p>}
        <ul className="work-list">
          {list.map((c) => {
            const cat = categoryOf(d, c.category);
            return (
              <li key={c.id}>
                <button onClick={() => openModal({ type: 'content', contentId: c.id, context: 'map' })}>
                  <Thumb c={c} color={cat?.color} />
                  <span><b>{c.title}</b><small>{cat?.label} · {c.status === 'published' ? '게시' : '자료 준비 중'}</small></span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="btn-row">
          <a className="btn" href={d.site.links.naverClip} target="_blank" rel="noopener noreferrer">네이버 클립 ↗</a>
          <a className="btn" href={d.site.links.instagram} target="_blank" rel="noopener noreferrer">인스타그램 ↗</a>
        </div>
      </div>
    </Shell>
  );
}

/** 큰 깃발(영상 5편 이상 시·군·구): 장소별 영상 목록 */
function DistrictCard({ name, placeIds }: { name: string; placeIds: string[] }) {
  const d = useData();
  const { places, total } = districtSummary(d, placeIds);
  return (
    <Shell title={name} eyebrow={`${places[0]?.region ?? ''} · 장소 ${places.length}곳 · 영상 ${total}편`}>
      <DistrictList placeIds={placeIds} />
    </Shell>
  );
}
/** 시·군·구 장소 (기록된 곳 먼저) + 게시 영상 수 */
export function districtSummary(d: ReturnType<typeof useData>, placeIds: string[]) {
  const byPlace = contentsByPlace(d);
  const places = placeIds.map((id) => d.places.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => Number(isRecorded(b)) - Number(isRecorded(a)));
  // 깃발과 같은 기준: 게시된 영상만 셈
  const total = new Set(places.flatMap((p) => (byPlace.get(p.id) ?? []).filter((c) => c.status === 'published' && hasVideo(c)).map((c) => c.id))).size;
  return { places, total, byPlace };
}
/** 시·군·구 장소별 영상 목록 (큰 깃발 창·지역 강조 패널 공용) */
export function DistrictList({ placeIds }: { placeIds: string[] }) {
  const d = useData();
  const { places, byPlace } = districtSummary(d, placeIds);
  return (
    <>
      {places.map((p) => {
        const list = byPlace.get(p.id) ?? [];
        return (
          <section key={p.id} className="district-sec">
            <h3 className="sub"><button className="linkish" onClick={() => openModal({ type: 'place', placeId: p.id })}>{isRecorded(p) ? '📷' : '✉'} {p.name}</button> <small className="muted">{list.length ? `영상 ${list.length}편` : placeStatusLabel[p.status]}</small></h3>
            {list.length > 0 && <ul className="work-list">
              {list.map((c) => { const cat = categoryOf(d, c.category); return (
                <li key={c.id}><button onClick={() => openModal({ type: 'content', contentId: c.id, context: 'map' })}>
                  <Thumb c={c} color={cat?.color} />
                  <span><b>{c.title}</b><small>{cat?.label} · {c.status === 'published' ? '게시' : '자료 준비 중'}</small></span>
                </button></li>); })}
            </ul>}
          </section>
        );
      })}
    </>
  );
}

function AllWorks() {
  const d = useData();
  return (
    <Shell title="전체 작품 목록" eyebrow="QUICK VIEW · 조작 없이 보기" wide>
      {d.exhibits.stations.map((s) => {
        const items = d.exhibits.items.filter((i) => i.stationId === s.id).sort((a, b) => a.displayOrder - b.displayOrder);
        if (!items.length) return null;
        return (
          <section key={s.id} className="all-sec">
            <h3><span className="dot" style={{ background: s.color }} />{s.name} <small>{s.subtitle}</small></h3>
            <ul className="work-list grid">
              {items.map((it) => { const c = d.contents.find((x) => x.id === it.contentId)!; const cat = categoryOf(d, c.category); return (
                <li key={it.id}><button onClick={() => openModal({ type: 'content', contentId: c.id, context: 'exhibit' })}>
                  <Thumb c={c} color={cat?.color} />
                  <span><b>{c.title}</b><small>{cat?.label}{it.featured ? ' · ★ 대표작' : ''}</small></span>
                </button></li>); })}
            </ul>
          </section>
        );
      })}
    </Shell>
  );
}

/** 전시관 패널 (출발역 / 공모전 / 로컬 / 인천 / 미래) */
function Panel({ name }: { name: string }) {
  const d = useData(); const p = d.profile; const L = d.site.links;
  const st = computeStats(d);
  if (name === 'profile') return <BookletModal />;
  if (name === 'contest') {
    const items = d.contents.filter((c) => c.category === 'contest');
    return (
      <Shell title="공모전관 — 도전과 성과" eyebrow="02 공모전관" wide>
        <p className="lead">충남 · 강화 · 신나장 공모전 출품작. 각 공모전의 정확한 명칭, 연도, 수상작 매칭, 수상 등급은 근거 자료 확인 후 표시됩니다.</p>
        <WorkButtons items={items} />
      </Shell>
    );
  }
  if (name === 'local') return (
    <Shell title="로컬관 — 사람과 지역을 잇는 여행" eyebrow="03 로컬관 · 정읍" wide>
      <ol className="story">{d.exhibits.localStory.map((s, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span>{s}</li>)}</ol>
      <WorkButtons items={d.exhibits.items.filter((i) => i.stationId === 'local').map((i) => d.contents.find((c) => c.id === i.contentId)!)} />
    </Shell>
  );
  if (name === 'incheon') {
    const places = d.places.filter((x) => x.regionCode === 'KR-28');
    const s = computeStats(d, places);
    return (
      <Shell title="인천관 — 일상 가까이에서 발견한 여행" eyebrow="04 인천관" wide>
        <p className="lead">현재 거주하는 인천에서 가까운 곳을 꾸준히 탐색해 온 기록입니다.</p>
        <p className="stats-inline"><b>{s.places}</b> 기록한 장소 · <b>{s.videos}</b> 게시 영상 · <b>{s.pending}</b> 확인 중</p>
        <ul className="work-list grid">{places.map((pl) => <li key={pl.id}><button onClick={() => openModal({ type: 'place', placeId: pl.id })}><span className="thumb" style={{ background: isRecorded(pl) ? '#e3a94f' : '#e6e1d3' }}>📍</span><span><b>{pl.name}</b><small>{pl.district} · {placeStatusLabel[pl.status]}</small></span></button></li>)}</ul>
      </Shell>
    );
  }
  return (
    <Shell title="미래관 — 아직 끝나지 않은 여행" eyebrow="05 미래관 · Next Stop" wide>
      <blockquote className="letter-q">{p.vision}{!p.visionConfirmed && <small> (문구 초안 · 작성자 최종 확인 전)</small>}</blockquote>
      <p className="stats-inline">지금까지 <b>{st.regions}</b>개 시·도, <b>{st.places}</b>곳을 기록했습니다. 나머지는 앞으로 채워갈 지도입니다.</p>
      <div className="btn-row">
        {L.email ? <a className="btn primary" href={`mailto:${L.email}`}>✉ 연락하기</a> : <span className="btn disabled">✉ 연락처 준비 중</span>}
        <a className="btn" href={L.naverClip} target="_blank" rel="noopener noreferrer">네이버 클립 ↗</a>
        <a className="btn" href={L.instagram} target="_blank" rel="noopener noreferrer">인스타그램 ↗</a>
        {L.notion ? <a className="btn" href={L.notion} target="_blank" rel="noopener noreferrer">노션 포트폴리오 ↗</a> : <span className="btn disabled">노션 준비 중</span>}
        <a className="btn" href="#/portfolio" onClick={() => closeModal()}>일반 포트폴리오</a>
        <a className="btn ghost" href="#/" onClick={() => closeModal()}>🗺 지도로 돌아가기</a>
      </div>
    </Shell>
  );
}
function WorkButtons({ items }: { items: Content[] }) {
  const d = useData();
  return (
    <ul className="work-list grid">
      {items.filter(Boolean).map((c) => { const cat = categoryOf(d, c.category); return (
        <li key={c.id}><button onClick={() => openModal({ type: 'content', contentId: c.id, context: 'exhibit' })}>
          <Thumb c={c} color={cat?.color} />
          <span><b>{c.title}</b><small>{c.status === 'published' ? '게시' : '자료 준비 중'}</small></span>
        </button></li>); })}
    </ul>
  );
}

/** 시즌 · 사운드 · 그래픽 설정 */
function Settings() {
  const d = useData();
  const s = useStore(settingsStore, (x) => x);
  const { season, event, autoSeasonId } = useSeason();
  const set = settingsStore.set;
  return (
    <Shell title="환경 설정" eyebrow="시즌 · 사운드 · 그래픽">
      <div className="settings">
        <fieldset>
          <legend>계절</legend>
          <div className="seg">
            <button aria-pressed={s.seasonMode === 'auto'} onClick={() => set({ seasonMode: 'auto' })}>자동 ({d.seasons.seasons.find((x) => x.id === autoSeasonId)?.label})</button>
            {d.seasons.seasons.map((x) => <button key={x.id} aria-pressed={s.seasonMode === x.id} onClick={() => set({ seasonMode: x.id })}>{x.label}</button>)}
          </div>
          <small>자동: 한국 시간 기준 날짜로 적용. 지형·콘텐츠는 그대로이고 계절 레이어만 바뀝니다.</small>
        </fieldset>
        <fieldset>
          <legend>이벤트 장식</legend>
          <div className="seg">
            <button aria-pressed={s.eventMode === 'auto'} onClick={() => set({ eventMode: 'auto' })}>자동 (날짜 기준)</button>
            <button aria-pressed={s.eventMode === 'off'} onClick={() => set({ eventMode: 'off' })}>끄기</button>
            {d.seasons.events.map((e) => <button key={e.id} aria-pressed={s.eventMode === e.id} onClick={() => {
              // 미리보기: 호환되지 않는 계절이면 호환 계절로 함께 전환
              const ok = e.compatibleSeasons.includes(season.id);
              set({ eventMode: e.id, ...(ok ? {} : { seasonMode: e.compatibleSeasons[0] }) });
            }}>{e.label} 미리보기</button>)}
          </div>
          <small>현재: {event ? `${event.label} 장식 표시 중` : '이벤트 없음'} · 이벤트는 호환되는 계절에서만 표시됩니다.</small>
        </fieldset>
        <fieldset>
          <legend>사운드</legend>
          <label className="row"><input type="checkbox" checked={s.sound} onChange={(e) => set({ sound: e.target.checked })} /> BGM 켜기 <small>(기본 ON · 영상 재생 중 자동 감소)</small></label>
          <div className="seg">
            <button aria-pressed={s.bgmMode === 'season'} onClick={() => set({ bgmMode: 'season' })}>계절 테마곡 ({season.label})</button>
            <button aria-pressed={s.bgmMode === 'basic'} onClick={() => set({ bgmMode: 'basic' })}>기본 BGM</button>
          </div>
          <label className="row">음량 <input type="range" min={0} max={1} step={.05} value={s.volume} onChange={(e) => set({ volume: Number(e.target.value) })} aria-label="음량" /></label>
        </fieldset>
        <fieldset>
          <legend>그래픽 · 접근성</legend>
          <div className="seg">
            <button aria-pressed={s.quality === 'high'} onClick={() => set({ quality: 'high' })}>고품질</button>
            <button aria-pressed={s.quality === 'low'} onClick={() => set({ quality: 'low' })}>저사양</button>
          </div>
          <label className="row"><input type="checkbox" checked={s.particles} onChange={(e) => set({ particles: e.target.checked })} /> 입자 효과 (눈·꽃잎·낙엽)</label>
          <label className="row"><input type="checkbox" checked={s.reducedMotion} onChange={(e) => set({ reducedMotion: e.target.checked })} /> 모션 감소</label>
        </fieldset>
        <p className="muted">설정은 이 브라우저에 저장됩니다.</p>
      </div>
    </Shell>
  );
}

/** 전시관 바로가기 공용 */
export function teleportTo(zoneId: string) {
  const z = ZONES.find((x) => x.id === zoneId); if (!z) return;
  stationStore.set((s) => ({ teleport: { x: z.entry[0], z: z.entry[1], yaw: z.yaw, n: (s.teleport?.n ?? 0) + 1 } }));
}

/** 썸네일 (외부 이미지는 referrer 없이 요청 — 핫링크 차단 회피, 실패 시 색 블록) */
export function Thumb({ c, color, className = 'thumb' }: { c: Content; color?: string; className?: string }) {
  const [ok, setOk] = useState(true);
  return (
    <span className={className} style={{ background: color }}>
      {c.thumbnail && ok ? <img src={c.thumbnail} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setOk(false)} /> : hasVideo(c) ? '▶' : '…'}
    </span>
  );
}

/** 안내데스크 책자: 펼쳐지는 애니메이션의 두 쪽 스프레드로 자기소개 & 경력 한눈에 보기 */
function BookletModal() {
  const d = useData(); const p = d.profile; const L = d.site.links;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('.modal-close')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeModal(); } };
    window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('keydown', k, true); prev?.focus?.(); };
  }, []);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
      <div className="book" role="dialog" aria-modal="true" aria-labelledby="book-title" ref={ref}>
        <button className="modal-close book-close" onClick={closeModal} aria-label="책자 닫기 (ESC)">✕</button>
        <section className="book-page left">
          <div className="eyebrow">01 출발역 · 안내데스크</div>
          <div className="book-id">
            <span className="book-avatar" aria-hidden>🐯</span>
            <div><h2 id="book-title">{p.name}</h2><p className="book-role">{p.role}</p></div>
          </div>
          <p className="book-intro">{p.intro}</p>
          <p className="book-quote">“{d.site.brandLine}”</p>
          <h3>역량</h3>
          <p className="chips">{p.skills.map((s) => <span key={s} className="chip">{s}</span>)}</p>
          <div className="btn-row">
            <a className="btn small" href={L.naverClip} target="_blank" rel="noopener noreferrer">네이버 클립 ↗</a>
            <a className="btn small" href={L.instagram} target="_blank" rel="noopener noreferrer">인스타그램 ↗</a>
            {L.notion && <a className="btn small" href={L.notion} target="_blank" rel="noopener noreferrer">노션 ↗</a>}
            {L.resumePdf && <a className="btn small" href={L.resumePdf} target="_blank" rel="noopener noreferrer">이력서 ↗</a>}
          </div>
        </section>
        <section className="book-page right">
          <h3>주요 이력</h3>
          <ul className="book-hl">
            {p.highlights.map((h) => <li key={h.title}><span aria-hidden>{h.icon}</span><div><b>{h.title}</b>{!h.verified && <span className="badge pending">확인 중</span>}<small>{h.text}</small></div></li>)}
          </ul>
          <h3>경력</h3>
          <ul className="timeline">{p.career.map((c, i) => <li key={i}><b>{c.period}</b> {c.title}{c.detail && <small>{c.detail}</small>}</li>)}</ul>
          {p.motivation && <><h3>지원 동기</h3><p>{p.motivation}</p></>}
        </section>
      </div>
    </div>
  );
}
