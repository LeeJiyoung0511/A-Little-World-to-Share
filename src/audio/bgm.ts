
/**
 * BGM — seasons.json 의 bgm / basicBgm 이 파일 경로(mp3 등)면 그 파일을 반복 재생합니다.
 * 파일 대신 piano·guitar·jazz·musicbox 를 쓰면 Web Audio 로 합성한 잔잔한 루프를 재생합니다(예비용).
 */
type Style = 'piano' | 'guitar' | 'jazz' | 'musicbox';
const PROG: Record<Style, number[][]> = {
  // MIDI 음높이 코드 진행
  piano: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]],
  guitar: [[55, 59, 62, 67], [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62]],
  jazz: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [57, 60, 64, 67]],
  musicbox: [[72, 76, 79, 84], [69, 72, 76, 81], [65, 69, 72, 77], [67, 71, 74, 79]],
};
const TEMPO: Record<Style, number> = { piano: .42, guitar: .3, jazz: .5, musicbox: .36 };
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class Bgm {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  style: Style | null = null;
  fileEl: HTMLAudioElement | null = null;
  timer = 0; step = 0; nextT = 0; volume = .5; ducked = false; on = false;

  private ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain(); this.master.gain.value = 0;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      this.master.connect(lp); lp.connect(this.ctx.destination);
    }
    return this.ctx;
  }
  private target() { return this.on ? this.volume * (this.ducked ? .08 : 1) * .32 : 0; }
  private applyGain() {
    if (this.fileEl) this.fileEl.volume = Math.min(1, this.target() / .32);
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.target(), this.ctx.currentTime, .35);
  }
  /** 사용자 조작(클릭) 이후에만 호출 — 자동재생 정책 준수 */
  async start(bgm: string) {
    this.on = true;
    if (/\.(mp3|ogg|m4a|wav|aac|webm)$/i.test(bgm)) { this.stopSynth(); return this.playFile(bgm); }
    this.stopFile();
    const ctx = this.ensure(); await ctx.resume();
    if (this.style !== bgm) { this.style = (PROG[bgm as Style] ? bgm : 'musicbox') as Style; this.step = 0; }
    if (!this.timer) { this.nextT = ctx.currentTime + .1; this.timer = window.setInterval(() => this.tick(), 100); }
    this.applyGain();
  }
  stop() { this.on = false; this.applyGain(); setTimeout(() => { if (!this.on) { this.stopSynth(); this.stopFile(); } }, 1200); }
  setVolume(v: number) { this.volume = v; this.applyGain(); }
  duck(d: boolean) { this.ducked = d; this.applyGain(); }
  private stopSynth() { clearInterval(this.timer); this.timer = 0; }
  private stopFile() { if (this.fileEl) { this.fileEl.pause(); this.fileEl = null; } this.current = ''; }
  private fadeOut(el: HTMLAudioElement) {
    const v0 = el.volume, t0 = performance.now();
    const f = () => { const k = Math.min(1, (performance.now() - t0) / 900); el.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(f); else el.pause(); };
    requestAnimationFrame(f);
  }
  private fadeIn(el: HTMLAudioElement) {
    const t0 = performance.now();
    const f = () => { if (el !== this.fileEl) return; const k = Math.min(1, (performance.now() - t0) / 900); el.volume = Math.min(1, this.target() / .32) * k; if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  private current = '';
  private async playFile(path: string) {
    if (!this.on) return;
    if (!this.fileEl || this.current !== path) {
      // 곡을 바꿀 때: 지금 재생 위치를 이어받아 새 곡도 같은 위치에서 시작하고, 이전 곡은 서서히 줄임
      const old = this.fileEl, pos = old && !old.paused ? old.currentTime : 0;
      if (old) this.fadeOut(old);
      this.current = path; const el = new Audio(path); el.loop = true; this.fileEl = el;
      if (pos > 0) {
        const seek = () => { if (el.duration > 0) el.currentTime = pos % el.duration; };
        if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true });
        el.volume = 0; this.fadeIn(el);
      }
    }
    this.applyGain();
    this.fileEl.play().catch(() => this.waitForGesture());
  }
  /** 브라우저 자동재생 차단 시: 방문자의 첫 클릭·터치·키 입력 때 재생 시작 */
  private waiting = false;
  private waitForGesture() {
    if (this.waiting) return; this.waiting = true;
    const go = () => {
      this.waiting = false; ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.removeEventListener(ev, go, true));
      if (this.on && this.fileEl) this.fileEl.play().catch(() => this.waitForGesture());
      if (this.on && this.ctx) this.ctx.resume().catch(() => {});
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, go, true));
  }
  /** 같은 경로의 파일이 바뀌었을 때 다시 불러오기 */
  reload() { const p = this.current; this.stopFile(); this.current = ''; if (this.on && p) this.playFile(p); }
  private tick() {
    const ctx = this.ctx!; const st = this.style!;
    while (this.nextT < ctx.currentTime + .3) {
      const beat = TEMPO[st]; const chord = PROG[st][Math.floor(this.step / 8) % 4]; const i = this.step % 8;
      const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
      let note = chord[pattern[i]] + (st === 'musicbox' && i % 4 === 3 ? 12 : 0);
      if (st === 'guitar' && i % 2) note += 12;
      this.voice(note, this.nextT, st, i === 0 ? 1 : .7);
      if (i === 0) this.voice(chord[0] - (st === 'musicbox' ? 24 : 12), this.nextT, st, .55, 2.6);
      if (st === 'jazz' && i === 4) chord.forEach((n) => this.voice(n, this.nextT, st, .25, 1.6));
      this.nextT += beat * (st === 'jazz' && i % 2 ? 1.25 : st === 'jazz' ? .75 : 1); this.step++;
    }
  }
  private voice(midi: number, t: number, st: Style, vel: number, len = 1.4) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = st === 'musicbox' ? 'sine' : st === 'guitar' ? 'triangle' : st === 'jazz' ? 'sine' : 'triangle';
    o.frequency.value = hz(midi);
    const atk = st === 'jazz' ? .03 : .005, dec = st === 'musicbox' ? 1.8 : st === 'guitar' ? .7 : len;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16 * vel, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + dec);
    o.connect(g); g.connect(this.master!);
    if (st === 'musicbox' || st === 'piano') { // 종소리 배음
      const o2 = ctx.createOscillator(); const g2 = ctx.createGain(); o2.frequency.value = hz(midi) * (st === 'musicbox' ? 4 : 2);
      g2.gain.setValueAtTime(.03 * vel, t); g2.gain.exponentialRampToValueAtTime(.0005, t + .4); o2.connect(g2); g2.connect(this.master!); o2.start(t); o2.stop(t + .5);
    }
    o.start(t); o.stop(t + dec + .05);
  }
}
export const bgm = new Bgm();
