import * as THREE from 'three';

/** 손그림 느낌의 절차적 캔버스 텍스처 (외부 이미지 에셋 없음 → 라이선스 문제 없음) */
const cache = new Map<string, THREE.Texture>();
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat?: [number, number]) {
  const k = key + (repeat ? repeat.join('x') : '');
  if (cache.has(k)) return cache.get(k)!;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; draw(g, rng(1234 + key.length * 77));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  cache.set(k, t); return t;
}
function speckle(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, a: number, light = '#ffffff', dark = '#000000') {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * r(); g.fillStyle = r() > 0.5 ? light : dark;
    const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
  }
  g.globalAlpha = 1;
}

export const woodFloor = (repeat: [number, number] = [4, 8]) => make('woodFloor', 512, 512, (g, r) => {
  const tones = ['#c9a07c', '#d4ad88', '#bf956f', '#cfa682', '#d8b48f'];
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 200;
    while (x < 512) {
      const len = 160 + r() * 200;
      g.fillStyle = tones[Math.floor(r() * tones.length)];
      g.fillRect(x, i * 64, len, 64);
      g.strokeStyle = 'rgba(90,60,40,.18)'; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) { g.beginPath(); const y = i * 64 + 6 + r() * 52; g.moveTo(x, y); g.bezierCurveTo(x + len * .3, y + r() * 6 - 3, x + len * .6, y + r() * 6 - 3, x + len, y); g.stroke(); }
      g.fillStyle = 'rgba(70,45,30,.45)'; g.fillRect(x, i * 64, 2, 64);
      x += len;
    }
    g.fillStyle = 'rgba(70,45,30,.4)'; g.fillRect(0, i * 64, 512, 2);
  }
  speckle(g, r, 512, 512, 2500, .12, '#ffe8c8', '#4a3020');
}, repeat);

export const plaster = (repeat: [number, number] = [3, 2]) => make('plaster', 256, 256, (g, r) => {
  g.fillStyle = '#f1e7d6'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const gr = g.createRadialGradient(r() * 256, r() * 256, 0, r() * 256, r() * 256, 30 + r() * 60);
    gr.addColorStop(0, r() > .5 ? 'rgba(255,250,238,.10)' : 'rgba(214,196,170,.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  speckle(g, r, 256, 256, 1200, .05, '#fffaf0', '#8a7560');
}, repeat);

export const paper = () => make('paper', 256, 256, (g, r) => {
  g.fillStyle = '#f6eedc'; g.fillRect(0, 0, 256, 256);
  speckle(g, r, 256, 256, 2400, .07, '#ffffff', '#8a7055');
});

export const sageFabric = (repeat: [number, number] = [2, 2]) => make('sageFabric', 128, 128, (g, r) => {
  g.fillStyle = '#7f9a78'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 128; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  speckle(g, r, 128, 128, 600, .1);
}, repeat);

/** 철로 모티프가 들어간 세이지 카펫 러너 */
export const runner = (len = 8) => make('runner', 256, 1024, (g, r) => {
  g.fillStyle = '#6f8a67'; g.fillRect(0, 0, 256, 1024);
  g.fillStyle = '#7d9874'; g.fillRect(14, 0, 228, 1024);
  g.strokeStyle = '#e7d3a1'; g.lineWidth = 5; g.strokeRect(26, -10, 204, 1044);
  g.lineWidth = 2; g.strokeRect(36, -10, 184, 1044);
  // 철로 침목 + 레일
  g.fillStyle = 'rgba(231,211,161,.55)';
  for (let y = 10; y < 1024; y += 48) g.fillRect(80, y, 96, 10);
  g.fillStyle = 'rgba(231,211,161,.8)'; g.fillRect(96, 0, 5, 1024); g.fillRect(155, 0, 5, 1024);
  speckle(g, r, 256, 1024, 3000, .08);
}, [1, len]);

export const brass = () => make('brass', 64, 64, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, '#f0d49a'); gr.addColorStop(.5, '#c99b55'); gr.addColorStop(1, '#e8c58a');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); speckle(g, r, 64, 64, 200, .1);
});

/** 호랑이 줄무늬 텍스처 (몸통용) */
export const tigerFur = () => make('tigerFur', 256, 128, (g, r) => {
  g.fillStyle = '#f0a65a'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#7a5038';
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 28 + r() * 6;
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 10, 25, x + 2, 48); g.quadraticCurveTo(x - 4, 25, x - 6, 0); g.fill();
  }
  speckle(g, r, 256, 128, 300, .06);
});

/** 텍스트가 들어간 간판/패널 텍스처 생성 */
export interface SignOpts {
  w?: number; h?: number; bg?: string; fg?: string; border?: string; title: string; sub?: string; lines?: string[];
  titleSize?: number; subSize?: number; lineSize?: number; align?: 'center' | 'left'; serif?: boolean; badge?: string; radius?: number; image?: HTMLImageElement | null;
}
export function signTexture(o: SignOpts): THREE.CanvasTexture {
  const w = o.w ?? 1024, h = o.h ?? 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const rad = o.radius ?? 28;
  g.fillStyle = o.bg ?? '#3f5a48';
  roundRect(g, 0, 0, w, h, rad); g.fill();
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(6, w / 120); roundRect(g, w * .025, w * .025, w - w * .05, h - w * .05, rad * .7); g.stroke(); }
  const fg = o.fg ?? '#f5e7c4';
  const serif = o.serif !== false ? '"Gowun Batang", "Noto Serif KR", serif' : '"Pretendard", "Noto Sans KR", system-ui, sans-serif';
  const sans = '"Pretendard", "Noto Sans KR", system-ui, sans-serif';
  const left = o.align === 'left';
  const x = left ? w * .08 : w / 2;
  g.textAlign = left ? 'left' : 'center'; g.fillStyle = fg; g.textBaseline = 'middle';
  let y = h * (o.lines?.length ? .2 : o.sub ? .42 : .5);
  // 제목+부제만 있는 간판은 글 덩어리 전체를 세로 가운데 정렬 (부제가 아래 테두리에 붙지 않게)
  if (o.sub && !o.lines?.length && !o.image && !o.badge) {
    const ts = o.titleSize ?? Math.round(h * .17), ss = o.subSize ?? Math.round(h * .08);
    g.font = `700 ${ts}px ${serif}`; const tl = (wrapText(g, o.title, 0, 0, w * .86, 0, 2) as string[]).length;
    g.font = `500 ${ss}px ${sans}`; const sl = (wrapText(g, o.sub, 0, 0, w * .86, 0, 3) as string[]).length;
    const total = tl * ts * 1.2 + ts * .3 + ss + (sl - 1) * ss * 1.35; // 제목 윗선 ~ 부제 아랫선
    y = (h - total) / 2 + ts * .5;
  }
  if (o.image) {
    const ih = h * .5, iw = Math.min(w * .84, ih * (o.image.width / o.image.height));
    g.save(); roundRect(g, (w - iw) / 2, h * .07, iw, ih, 16); g.clip(); g.drawImage(o.image, (w - iw) / 2, h * .07, iw, ih); g.restore();
    y = h * .66;
  }
  if (o.badge) {
    g.font = `700 ${Math.round((o.subSize ?? h * .08) * .8)}px ${sans}`;
    const bw = g.measureText(o.badge).width + 36, bh = (o.subSize ?? h * .08) * 1.25;
    g.fillStyle = 'rgba(255,255,255,.16)'; roundRect(g, left ? x : x - bw / 2, y - h * .14 - bh / 2, bw, bh, bh / 2); g.fill();
    g.fillStyle = fg; g.fillText(o.badge, left ? x + 18 : x, y - h * .14);
  }
  g.font = `700 ${o.titleSize ?? Math.round(h * .17)}px ${serif}`;
  const titleLines = wrapText(g, o.title, x, y, w * .86, (o.titleSize ?? h * .17) * 1.2, 2, true);
  y += titleLines * (o.titleSize ?? h * .17) * 1.2 - (o.titleSize ?? h * .17) * .2;
  if (o.sub) {
    g.globalAlpha = .82; g.font = `500 ${o.subSize ?? Math.round(h * .08)}px ${sans}`;
    y += (o.subSize ?? h * .08) * .5;
    const n = wrapText(g, o.sub, x, y, w * .86, (o.subSize ?? h * .08) * 1.35, 3, true);
    y += n * (o.subSize ?? h * .08) * 1.35; g.globalAlpha = 1;
  }
  if (o.lines) {
    g.font = `500 ${o.lineSize ?? Math.round(h * .055)}px ${sans}`;
    y += (o.lineSize ?? h * .055) * .6;
    for (const l of o.lines) {
      const n = wrapText(g, l, x, y, w * .84, (o.lineSize ?? h * .055) * 1.4, 3, true);
      y += n * (o.lineSize ?? h * .055) * 1.4 + (o.lineSize ?? h * .055) * .35;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/** 한글 줄바꿈(글자 단위). draw=true 일 때만 실제로 그리며 줄 수 반환 */
export function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number, draw = false): any {
  const words = text.split(/(\s+)/); const lines: string[] = []; let cur = '';
  for (const wd of words) {
    if (g.measureText(cur + wd).width <= maxW) { cur += wd; continue; }
    if (cur.trim()) lines.push(cur.trim());
    cur = wd.trimStart();
    while (g.measureText(cur).width > maxW) { let i = cur.length; while (i > 1 && g.measureText(cur.slice(0, i)).width > maxW) i--; lines.push(cur.slice(0, i)); cur = cur.slice(i); }
  }
  if (cur.trim()) lines.push(cur.trim());
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/.{1}$/, '…');
  if (draw) out.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return draw ? out.length : out;
}
