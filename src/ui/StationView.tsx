import { useT } from '../data/texts';
import { useEffect, useRef, useState } from 'react';
import { useData } from '../data/context';
import { openModal, settingsStore, useStore } from '../data/store';
import { StationScene } from '../station/StationScene';
import { HALL, OBSTACLES, ZONES, stationStore, touchInput } from '../station/layout';
import { teleportTo } from './Modals';
import { TopBar, go } from './App';

export default function StationView({ zone }: { zone?: string }) {
  const d = useData();
  const cur = useStore(stationStore, (s) => s.zone);
  const prompt = useStore(stationStore, (s) => s.prompt);
  const locked = useStore(stationStore, (s) => s.locked);
  const [help, setHelp] = useState(!settingsStore.get().stationHelpSeen);
  const t = useT();
  const touch = useRef(matchMedia('(pointer: coarse)').matches).current;
  useEffect(() => { if (zone) teleportTo(zone); }, [zone]);
  useEffect(() => {
    if (!help) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setHelp(false); settingsStore.set({ stationHelpSeen: true }); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [help]);
  const exit = () => go('/');
  const station = d.exhibits.stations.find((s) => s.id === cur);
  const idx = d.exhibits.stations.findIndex((s) => s.id === cur);
  const next = d.exhibits.stations[idx + 1];
  return (
    <div className="screen station-screen">
      <StationScene onExit={exit} />
      <TopBar mode="station" />
      <div className="loc" aria-live="polite">
        <span className="loc-num" style={{ background: station?.color }}>{String(idx + 1).padStart(2, '0')}</span>
        <div><small>{t('station.loc')}</small><b>{station?.name}</b><span>{station?.subtitle}</span></div>
        {next ? <button className="btn small" onClick={() => teleportTo(next.id)}>{t('station.next', { name: next.name })}</button> : <button className="btn small primary" onClick={exit}>{t('nav.back')}</button>}
      </div>
      <nav className="zone-nav" aria-label="구역 바로가기">
        {d.exhibits.stations.map((s, i) => (
          <button key={s.id} aria-current={s.id === cur} onClick={() => teleportTo(s.id)} title={s.subtitle}>
            <i style={{ background: s.color }}>{i + 1}</i><span>{s.name}</span>
          </button>
        ))}
      </nav>
      <MiniMap />
      <div className="station-tools">
        <button className="btn small" onClick={() => setHelp(true)} aria-label="조작 안내">? 조작</button>
      </div>
      {prompt && (
        <div className="prompt" role="status">
          {touch ? <button className="btn primary" onClick={() => { touchInput.interact = 1; }}>👆 {prompt}</button> : <><kbd>E</kbd> {locked ? '또는 클릭' : ''} · {prompt}</>}
        </div>
      )}
      {!touch && locked && <div className="crosshair" aria-hidden />}
      {!touch && !locked && !help && !prompt && <div className="hint">{t('station.hint')}</div>}
      {touch && <Joystick />}
      {help && (
        <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && setHelp(false)}>
          <div className="modal help" role="dialog" aria-modal="true" aria-labelledby="help-t">
            <header className="modal-head"><div><div className="eyebrow">TICKET · 관람 안내</div><h2 id="help-t">{t('station.help.title')}</h2></div><button className="modal-close" onClick={() => { setHelp(false); settingsStore.set({ stationHelpSeen: true }); }} aria-label="닫기">✕</button></header>
            <div className="modal-body">
              <p>{t('station.help.body')}</p>
              <table className="keys"><tbody>
                <tr><td><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / 방향키</td><td>이동 (Shift 빠르게)</td></tr>
                <tr><td>화면 클릭 후 마우스</td><td>둘러보기 (위로 움직이면 위를 봄)</td></tr>
                <tr><td><kbd>E</kbd> / 클릭</td><td>전시물 자세히 보기</td></tr>
                <tr><td><kbd>ESC</kbd></td><td>팝업 닫기 / 마우스 잠금 해제</td></tr>
                <tr><td>모바일</td><td>왼쪽 조이스틱 이동 · 화면 드래그로 시선 · 버튼으로 보기</td></tr>
              </tbody></table>
              <div className="btn-row">
                <button className="btn primary" onClick={() => { setHelp(false); settingsStore.set({ stationHelpSeen: true }); }}>{t('station.help.start')}</button>
                <button className="btn" onClick={() => { setHelp(false); openModal({ type: 'all' }); }}>조작 없이 작품 목록 보기</button>
                <a className="btn ghost" href="#/portfolio">일반 포트폴리오</a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniMap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const d = useData();
  useEffect(() => {
    let raf = 0;
    const W = 76, H = 220, sx = W / (HALL.maxX - HALL.minX), sz = H / (HALL.maxZ - HALL.minZ);
    const draw = () => {
      const c = ref.current; if (!c) return; const g = c.getContext('2d')!;
      g.clearRect(0, 0, W, H);
      ZONES.forEach((z) => { const s = d.exhibits.stations.find((x) => x.id === z.id); g.fillStyle = (s?.color ?? '#ddd') + '88'; g.fillRect(0, (z.z1 - HALL.minZ) * sz, W, (z.z0 - z.z1) * sz); });
      g.fillStyle = '#7a6a58'; OBSTACLES.forEach(([a, b, cc, dd]) => g.fillRect((a - HALL.minX) * sx, (b - HALL.minZ) * sz, (cc - a) * sx, (dd - b) * sz));
      g.fillStyle = '#6f8a67'; g.fillRect(W / 2 - 5, 4, 10, H - 8);
      const p = stationStore.get().player;
      // 실시간 위치 (useFrame 에서 저장되지 않으므로 카메라 위치를 사용)
      const cam = (window as any).__stationCam as { x: number; z: number; yaw: number } | undefined;
      const pp = cam ?? p;
      g.save(); g.translate((pp.x - HALL.minX) * sx, (pp.z - HALL.minZ) * sz); g.rotate(-pp.yaw);
      g.fillStyle = '#c8453f'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.fill(); g.restore();
      raf = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [d]);
  return <canvas ref={ref} width={76} height={220} className="minimap" aria-label="관람 지도 (위쪽이 미래관)" />;
}

function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect(); const R = r.width / 2;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const l = Math.hypot(x, y); if (l > R) { x = x / l * R; y = y / l * R; }
    setKnob({ x, y }); touchInput.mx = x / R; touchInput.my = y / R;
  };
  const end = () => { setKnob({ x: 0, y: 0 }); touchInput.mx = 0; touchInput.my = 0; };
  return (
    <div className="joy" ref={base} onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => e.buttons && move(e)} onPointerUp={end} onPointerCancel={end} aria-label="이동 조이스틱">
      <div className="joy-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
