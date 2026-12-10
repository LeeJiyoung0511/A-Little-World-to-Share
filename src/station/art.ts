import * as THREE from 'three';
import { roundRect, wrapText } from '../three/textures';
import type { Place, Station } from '../data/types';

const SERIF = '"Gowun Batang", "Noto Serif KR", serif';
const SANS = '"Pretendard", "Noto Sans KR", system-ui, sans-serif';
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

/** 행선지 안내판 (Departures) */
export function departuresBoard(stations: Station[]) {
  const [c, g] = canvas(1024, 560);
  g.fillStyle = '#2f3b33'; roundRect(g, 0, 0, 1024, 560, 30); g.fill();
  g.strokeStyle = '#c9a463'; g.lineWidth = 8; roundRect(g, 14, 14, 996, 532, 22); g.stroke();
  g.fillStyle = '#f2dfb0'; g.font = `700 50px ${SERIF}`; g.textBaseline = 'middle';
  g.fillText('🚂  행선지 안내  Departures', 50, 70);
  g.fillStyle = 'rgba(242,223,176,.25)'; g.fillRect(40, 112, 944, 3);
  stations.forEach((s, i) => {
    const y = 160 + i * 80;
    g.fillStyle = s.color; roundRect(g, 46, y - 26, 64, 52, 10); g.fill();
    g.fillStyle = '#2f3b33'; g.font = `800 32px ${SANS}`; g.textAlign = 'center'; g.fillText(String(i + 1).padStart(2, '0'), 78, y + 2);
    g.textAlign = 'left'; g.fillStyle = '#f7ead0'; g.font = `700 40px ${SERIF}`; g.fillText(s.name, 134, y);
    g.fillStyle = 'rgba(247,234,208,.6)'; g.font = `500 26px ${SANS}`; g.fillText(s.nameEn, 330, y + 2);
    g.fillStyle = '#e8c58a'; g.font = `600 28px ${SANS}`; g.textAlign = 'right'; g.fillText(i === 0 ? '현재 위치 ●' : '→', 970, y); g.textAlign = 'left';
  });
  return tex(c);
}

/** 구역 아치 간판 */
export function zoneSign(s: Station, idx: number) {
  const [c, g] = canvas(1024, 260);
  g.fillStyle = '#3f5a48'; roundRect(g, 0, 0, 1024, 260, 40); g.fill();
  g.strokeStyle = '#e8c58a'; g.lineWidth = 7; roundRect(g, 16, 16, 992, 228, 30); g.stroke();
  g.fillStyle = s.color; g.beginPath(); g.arc(120, 130, 58, 0, 7); g.fill();
  g.fillStyle = '#2f3b33'; g.font = `800 52px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(idx + 1).padStart(2, '0'), 120, 134);
  g.textAlign = 'left'; g.fillStyle = '#f7ead0'; g.font = `700 76px ${SERIF}`; g.fillText(s.name, 210, 104);
  g.font = `500 32px ${SANS}`; g.fillStyle = 'rgba(247,234,208,.75)'; g.fillText(`${s.nameEn} · ${s.subtitle}`.slice(0, 40), 212, 184);
  return tex(c);
}

/** 지역 상세 지도 (인천관 벽면 / 미래관 전국 지도) */
export interface MapFeature { code: string; name: string; polys: number[][][][] }
export function regionMap(opts: {
  features: MapFeature[]; bbox: [number, number, number, number]; w: number; h: number; focus?: string; filled?: Set<string>;
  pins?: { place: Place; recorded: boolean }[]; title: string; sub?: string; labels?: boolean;
}) {
  const { features, bbox: [lng0, lat0, lng1, lat1], w, h } = opts;
  const [c, g] = canvas(w, h);
  // 종이 배경
  g.fillStyle = '#f4ead6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(120,90,60,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  const pad = 40, top = 120;
  const kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180);
  const sx = (w - pad * 2) / ((lng1 - lng0) * kx), sy = (h - pad - top) / (lat1 - lat0);
  const s = Math.min(sx, sy);
  const ox = pad + ((w - pad * 2) - (lng1 - lng0) * kx * s) / 2, oy = top + ((h - pad - top) - (lat1 - lat0) * s) / 2;
  const P = (lng: number, lat: number): [number, number] => [ox + (lng - lng0) * kx * s, oy + (lat1 - lat) * s];
  // 바다
  g.fillStyle = '#bcd6d4'; roundRect(g, pad - 10, top - 10, w - pad * 2 + 20, h - top - pad + 20, 24); g.fill();
  g.save(); roundRect(g, pad - 10, top - 10, w - pad * 2 + 20, h - top - pad + 20, 24); g.clip();
  // 물결
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  for (let y = top; y < h; y += 34) { g.beginPath(); for (let x = 0; x < w; x += 10) g.lineTo(x, y + Math.sin(x / 30 + y) * 4); g.stroke(); }
  for (const f of features) {
    const isFocus = opts.focus ? f.code === opts.focus : true;
    const filled = opts.filled ? opts.filled.has(f.code) : isFocus;
    g.beginPath();
    for (const poly of f.polys) for (const ring of poly) { ring.forEach(([lng, lat], i) => { const [x, y] = P(lng, lat); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); }
    g.fillStyle = filled ? (opts.focus && isFocus ? '#a9c48e' : '#a9c48e') : '#e6e6d3';
    g.shadowColor = 'rgba(90,70,50,.25)'; g.shadowOffsetY = 4; g.shadowBlur = 6; g.fill('evenodd'); g.shadowColor = 'transparent';
    g.strokeStyle = filled ? '#6f8c5f' : '#bdbba4'; g.lineWidth = 2; g.setLineDash(filled ? [] : [8, 6]); g.stroke(); g.setLineDash([]);
  }
  if (opts.labels) {
    g.font = `600 22px ${SANS}`; g.textAlign = 'center'; g.fillStyle = 'rgba(70,60,45,.7)';
    for (const f of features) {
      const ring = f.polys.reduce((a, b) => (b[0].length > a[0].length ? b : a))[0];
      let x = 0, y = 0; ring.forEach(([lng, lat]) => { const p = P(lng, lat); x += p[0]; y += p[1]; });
      g.fillText(f.name.replace(/(특별자치도|특별자치시|광역시|특별시|도)$/, ''), x / ring.length, y / ring.length);
    }
  }
  g.restore();
  // 제목
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#4a3a2c'; g.font = `700 54px ${SERIF}`; g.fillText(opts.title, pad, 52);
  if (opts.sub) { g.font = `500 26px ${SANS}`; g.fillStyle = '#7a6a58'; g.fillText(opts.sub, pad, 98); }
  // 나침반
  g.save(); g.translate(w - 80, 64); g.fillStyle = '#c99b55'; g.beginPath(); g.moveTo(0, -36); g.lineTo(12, 0); g.lineTo(0, 36); g.lineTo(-12, 0); g.fill();
  g.fillStyle = '#4a3a2c'; g.font = `700 22px ${SANS}`; g.textAlign = 'center'; g.fillText('N', 0, -48); g.restore();
  const pinUV = (opts.pins ?? []).map(({ place }) => { const [x, y] = P(place.lng, place.lat); return { id: place.id, u: x / w, v: y / h }; });
  return { texture: tex(c), pinUV };
}

/** 창 밖 풍경 (미래관 큰 창) */
export function landscape(season: string) {
  const [c, g] = canvas(1024, 1024);
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, season === 'winter' ? '#c9d6e3' : '#f3c9a0'); sky.addColorStop(.6, season === 'winter' ? '#f1e6dc' : '#fbe3bd'); sky.addColorStop(1, '#fff1d6');
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 1024);
  const sun = g.createRadialGradient(512, 560, 10, 512, 560, 260); sun.addColorStop(0, 'rgba(255,246,214,1)'); sun.addColorStop(.25, 'rgba(255,230,170,.7)'); sun.addColorStop(1, 'rgba(255,230,170,0)');
  g.fillStyle = sun; g.fillRect(0, 0, 1024, 1024);
  const fol = { spring: ['#b7c99d', '#94b083', '#f2c4cf'], summer: ['#9dbb88', '#7ea36e', '#6a915f'], autumn: ['#d9a36a', '#c4874f', '#a9774a'], winter: ['#e6ecef', '#cfd9dd', '#b8c6cc'] }[season] ?? ['#9dbb88', '#7ea36e', '#6a915f'];
  const ridge = (y: number, amp: number, col: string, seed: number) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 1024);
    for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y - Math.abs(Math.sin(x / 140 + seed)) * amp - Math.sin(x / 47 + seed * 2) * amp * .2);
    g.lineTo(1024, 1024); g.fill();
  };
  ridge(600, 120, 'rgba(170,160,190,.55)', 1); ridge(660, 90, fol[0], 2);
  g.fillStyle = '#a9cfd6'; g.fillRect(0, 720, 1024, 90);
  g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * 1024, 725 + Math.random() * 80, 30 + Math.random() * 40, 2);
  ridge(820, 60, fol[1], 3); ridge(900, 40, fol[2], 4);
  return tex(c);
}

/** 편지지 텍스처 */
export function letter(text: string, confirmed: boolean, title = '다음 여행에게') {
  const [c, g] = canvas(900, 1200);
  g.fillStyle = '#fbf4e4'; g.fillRect(0, 0, 900, 1200);
  g.strokeStyle = 'rgba(168,181,160,.6)'; g.lineWidth = 2; for (let y = 230; y < 1140; y += 62) { g.beginPath(); g.moveTo(70, y + 22); g.lineTo(830, y + 22); g.stroke(); }
  g.fillStyle = '#5a4636'; g.font = `700 56px ${SERIF}`; g.textBaseline = 'middle'; g.fillText(title, 70, 120);
  if (!confirmed) { g.font = `600 24px ${SANS}`; g.fillStyle = '#a2835b'; g.fillText('문구 초안 · 작성자 최종 확인 전', 70, 176); }
  g.fillStyle = '#4a3a2c'; g.font = `500 34px ${SERIF}`;
  wrapText(g, text, 70, 240, 760, 62, 14, true);
  g.fillStyle = '#c8453f'; g.globalAlpha = .8; g.beginPath(); g.arc(780, 1090, 46, 0, 7); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.font = `700 26px ${SANS}`; g.textAlign = 'center'; g.fillText('알리고', 780, 1092);
  return tex(c);
}
