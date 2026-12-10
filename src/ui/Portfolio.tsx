import { useMemo } from 'react';
import { useData } from '../data/context';
import { categoryOf, computeStats, contentsByPlace, hasVideo, isRecorded, placeStatusLabel } from '../data/derive';
import { openModal } from '../data/store';
import { TopBar } from './App';
import { Thumb } from './Modals';

/** 일반 포트폴리오 (HTML) — 3D 없이 핵심을 빠르게. #/portfolio 로 직접 진입 가능. WebGL 미지원 시 대체 화면. */
export function Portfolio({ noWebGL = false }: { noWebGL?: boolean }) {
  const d = useData(); const p = d.profile; const L = d.site.links;
  const st = useMemo(() => computeStats(d), [d]);
  const byPlace = useMemo(() => contentsByPlace(d), [d]);
  const regions = useMemo(() => {
    const m = new Map<string, typeof d.places>();
    for (const pl of d.places) { if (!m.has(pl.region)) m.set(pl.region, []); m.get(pl.region)!.push(pl); }
    return [...m.entries()];
  }, [d]);
  const featured = d.exhibits.items.filter((i) => i.featured).sort((a, b) => a.displayOrder - b.displayOrder);
  return (
    <div className="page">
      <TopBar mode="page" />
      <main className="page-in">
        {noWebGL && <div className="notice">이 브라우저에서는 3D 지도·전시관을 표시할 수 없어 일반 포트폴리오로 안내합니다. 모든 작품과 여행 기록은 아래에서 볼 수 있습니다.</div>}
        <section className="hero">
          <div className="eyebrow">{d.site.siteNameEn} · {d.site.handle}</div>
          <h1>{p.name}<small>{p.role}</small></h1>
          <p className="lead">{p.intro}</p>
          <p className="muted">{d.site.brandLine}</p>
          <div className="btn-row">
            {!noWebGL && <a className="btn primary" href="#/station">🚉 3D 전시관 관람</a>}
            {!noWebGL && <a className="btn" href="#/">🗺 여행 지도</a>}
            <a className="btn" href={L.naverClip} target="_blank" rel="noopener noreferrer">네이버 클립 ↗</a>
            <a className="btn" href={L.instagram} target="_blank" rel="noopener noreferrer">인스타그램 ↗</a>
            {L.notion && <a className="btn" href={L.notion} target="_blank" rel="noopener noreferrer">노션 ↗</a>}
            {L.resumePdf && <a className="btn" href={L.resumePdf} target="_blank" rel="noopener noreferrer">이력서 PDF ↗</a>}
          </div>
        </section>

        <section><h2>핵심 이력</h2>
          <ul className="hl">{p.highlights.map((h) => <li key={h.title}><span className="ico">{h.icon}</span><div><b>{h.title}</b>{!h.verified && <span className="badge pending">확인 중</span>}<p>{h.text}</p></div></li>)}</ul>
          <ul className="timeline">{p.career.map((c, i) => <li key={i}><b>{c.period}</b> {c.title}{c.detail && <small>{c.detail}</small>}</li>)}</ul>
          <p className="chips">{p.skills.map((s) => <span className="chip" key={s}>{s}</span>)}</p>
        </section>

        <section><h2>대표작</h2>
          {featured.length === 0 && <p className="muted">exhibits.json 에서 featured=true 로 대표작을 지정하세요.</p>}
          <ul className="cards">
            {featured.map((it) => { const c = d.contents.find((x) => x.id === it.contentId)!; const cat = categoryOf(d, c.category); const s = d.exhibits.stations.find((x) => x.id === it.stationId); return (
              <li key={it.id}><button className="card" onClick={() => openModal({ type: 'content', contentId: c.id, context: 'exhibit' })}>
                <Thumb c={c} color={cat?.color} className={'card-thumb ' + ((c.video?.orientation ?? 'vertical') === 'vertical' ? 'v' : 'h')} />
                <span className="card-body"><small>{s?.name} · {cat?.label}</small><b>{c.title}</b><span>{c.summary}</span></span>
              </button></li>); })}
          </ul>
        </section>

        <section><h2>로컬 경험 — 정읍</h2>
          <ol className="story">{d.exhibits.localStory.map((s, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span>{s}</li>)}</ol>
        </section>

        <section><h2>여행 기록 <small>기록한 장소 {st.places} · 게시 영상 {st.videos} · 시·군·구 {st.districts}</small></h2>
          {regions.map(([r, ps]) => (
            <div key={r} className="region-block"><h3>{r}</h3>
              <ul className="work-list grid">
                {ps.map((pl) => (
                  <li key={pl.id}><button onClick={() => openModal({ type: 'place', placeId: pl.id })}>
                    <span className="thumb" style={{ background: isRecorded(pl) ? '#e3a94f' : '#e6e1d3' }}>📍</span>
                    <span><b>{pl.name}</b><small>{pl.district} · {placeStatusLabel[pl.status]} · 영상 {(byPlace.get(pl.id) ?? []).length}</small></span>
                  </button></li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section><h2>비전</h2>
          <blockquote className="letter-q">{p.vision}{!p.visionConfirmed && <small> (문구 초안)</small>}</blockquote>
        </section>

        <section><h2>연락처</h2>
          <div className="btn-row">
            {L.email ? <a className="btn primary" href={`mailto:${L.email}`}>✉ {L.email}</a> : <span className="btn disabled">✉ 연락처 준비 중</span>}
            <a className="btn" href={L.naverClip} target="_blank" rel="noopener noreferrer">네이버 클립 ↗</a>
            <a className="btn" href={L.instagram} target="_blank" rel="noopener noreferrer">인스타그램 ↗</a>
          </div>
        </section>
        <footer className="foot">지도 데이터: 통계청 SGIS 행정동 경계(공공누리 제1유형)를 vuski/admdongkor가 가공한 자료(CC BY 4.0)를 시·군·구로 병합·단순화, 전시관 지도는 Natural Earth(퍼블릭 도메인) · 3D 모델·텍스처: 사이트 자체 제작 · BGM: 알리고싶음 제작(Suno)</footer>
      </main>
    </div>
  );
}
