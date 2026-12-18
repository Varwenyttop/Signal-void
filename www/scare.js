// Скример v2: предрисованные детальные лица (3 вида), руки, пасть с рядами зубов, глитч, многослойный звук.
(function () {
let ac = null, busy = false, lastV = -1; const heads = {};
const audio = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const PAL = [['#d8cfba', '#8a8068', '#14100c'], ['#b4bea2', '#66705a', '#0c100a'], ['#c4c8d0', '#6c7078', '#0c0e12']];
// ---- голова (рисуется один раз) ----
function buildHead(v) {
  if (heads[v]) return heads[v]; const W = 520, H = 780, cv = mk(W, H), c = cv.getContext('2d'), R = rng(v * 977 + 5), P = PAL[v];
  const hair = (n, a) => { for (let i = 0; i < n; i++) { const x0 = W * (0.12 + R() * 0.76), len = H * (0.55 + R() * 0.5); c.strokeStyle = `rgba(${8 + R() * 14 | 0},${5 + R() * 8 | 0},${5 + R() * 8 | 0},${a})`; c.lineWidth = 1.5 + R() * 4; c.beginPath(); c.moveTo(x0, -10); c.bezierCurveTo(x0 + (R() - 0.5) * 120, len * 0.3, x0 + (R() - 0.5) * 160, len * 0.6, x0 + (R() - 0.5) * 120, len); c.stroke(); } };
  hair(90, 0.95);
  c.fillStyle = '#0a0706'; c.beginPath(); c.moveTo(W * 0.3, H * 0.8); c.lineTo(W * 0.7, H * 0.8); c.lineTo(W * 0.92, H); c.lineTo(W * 0.08, H); c.fill();
  const hx = W / 2, hy = H * 0.46, rx = W * 0.36, ry = H * 0.43;
  c.save(); c.beginPath(); c.ellipse(hx, hy, rx, ry, 0, 0, 7); c.clip();
  const g = c.createRadialGradient(hx, hy - ry * 0.35, rx * 0.15, hx, hy, ry * 1.1); g.addColorStop(0, P[0]); g.addColorStop(0.55, P[1]); g.addColorStop(1, P[2]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 4200; i++) { const x = R() * W, y = R() * H, d = R() < 0.55; c.fillStyle = d ? `rgba(30,12,8,${R() * 0.28})` : `rgba(255,245,225,${R() * 0.12})`; const s = 0.6 + R() * 2.2; c.fillRect(x, y, s, s * (0.6 + R())); }
  for (let i = 0; i < 26; i++) { let x = rx * 0.0 + hx + (R() - 0.5) * rx * 1.6, y = hy - ry * 0.9 + R() * ry * 1.6; c.strokeStyle = R() < 0.5 ? 'rgba(90,12,14,.75)' : 'rgba(18,6,6,.8)'; c.lineWidth = 0.8 + R() * 2.4; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (R() - 0.5) * 38; y += 8 + R() * 22; c.lineTo(x, y); } c.stroke(); }
  for (let i = 0; i < 34; i++) { let x = hx + (R() - 0.5) * rx * 1.7, y = hy + (R() - 0.5) * ry * 1.7; c.strokeStyle = 'rgba(60,70,120,.28)'; c.lineWidth = 0.7 + R(); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); }
  for (const s of [-1, 1]) { const gg = c.createRadialGradient(hx + s * rx * 0.55, hy + ry * 0.12, 4, hx + s * rx * 0.55, hy + ry * 0.12, rx * 0.5); gg.addColorStop(0, 'rgba(0,0,0,.65)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gg; c.fillRect(0, 0, W, H); }
  for (let i = 0; i < 6; i++) { c.strokeStyle = `rgba(20,8,6,${0.25 + R() * 0.2})`; c.lineWidth = 1.5 + R() * 2; c.beginPath(); c.moveTo(hx - rx * 0.6, hy - ry * 0.62 + i * 12); c.quadraticCurveTo(hx, hy - ry * 0.7 + i * 12 - 14, hx + rx * 0.6, hy - ry * 0.62 + i * 12); c.stroke(); }
  for (const s of [-1, 1]) { const ex = hx + s * rx * 0.43, ey = hy - ry * 0.2, a = (R() - 0.5) * 0.4; c.beginPath(); for (let j = 0; j <= 28; j++) { const t = j / 28 * 6.283, q = 1 + (R() - 0.5) * 0.16; c.lineTo(ex + Math.cos(t) * rx * 0.25 * q, ey + Math.sin(t) * ry * 0.145 * q * 1.5 + Math.cos(t) * 8 * a); } c.closePath(); const eg = c.createRadialGradient(ex, ey, 2, ex, ey, rx * 0.28); eg.addColorStop(0, '#000'); eg.addColorStop(0.7, '#060101'); eg.addColorStop(1, 'rgba(10,0,0,.6)'); c.fillStyle = eg; c.fill(); }
  c.fillStyle = '#070202'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(hx + s * rx * 0.07, hy + ry * 0.06, 5, 16, s * 0.3, 0, 7); c.fill(); }
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 3; c.beginPath(); c.ellipse(hx, hy, rx, ry, 0, 0, 7); c.stroke();
  return heads[v] = { cv, W, H, hx, hy, rx, ry };
}
// ---- рука ----
function hand(c, x, y, ang, sc, t, seed) {
  const R = rng(seed); c.save(); c.translate(x, y); c.rotate(ang); c.scale(sc, sc); c.lineCap = 'round'; c.lineJoin = 'round';
  const arm = c.createLinearGradient(0, 0, 220, 0); arm.addColorStop(0, '#0a0706'); arm.addColorStop(1, '#6e665a'); c.strokeStyle = arm; c.lineWidth = 34; c.beginPath(); c.moveTo(-260, 0); c.lineTo(0, 0); c.stroke();
  c.fillStyle = '#7a7266'; c.beginPath(); c.ellipse(20, 0, 46, 34, 0, 0, 7); c.fill();
  for (let f = 0; f < 5; f++) { const base = -0.9 + f * 0.45, len = [70, 105, 118, 106, 80][f]; let px = 40, py = (f - 2) * 16, a = base * 0.55; c.strokeStyle = '#8a8272'; for (let s = 0; s < 4; s++) { const sl = len / 4, w = 13 - s * 2.2, na = a + Math.sin(t * 9 + f * 1.3 + s) * 0.12 + 0.15 * s; c.lineWidth = w; c.beginPath(); c.moveTo(px, py); px += Math.cos(na) * sl; py += Math.sin(na) * sl; c.lineTo(px, py); c.stroke(); c.fillStyle = '#4a443a'; c.beginPath(); c.arc(px, py, w * 0.55, 0, 7); c.fill(); a = na; }
    c.fillStyle = '#0c0808'; c.beginPath(); c.arc(px, py, 4.5, 0, 7); c.fill(); }
  c.restore();
}
// ---- кадр лица ----
function draw(c, W, H, k, open, t, v, tf) {
  const h = buildHead(v), R = rng(Math.floor(t * 24) + v * 31), jit = (1 - k) * 0 + (R() - 0.5) * (4 + 14 * (tf || 0));
  const sc = (H * (0.12 + k * 0.92)) / h.H * 1.5, ox = W / 2 + jit, oy = H * 0.54 + (R() - 0.5) * 6 * k;
  // багровое свечение и дым
  const bg = c.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.5, H * 0.9); bg.addColorStop(0, `rgba(${90 + 80 * k | 0},8,6,${0.35 + 0.3 * k})`); bg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  // руки тянутся к камере
  const hk = Math.min(1, k * 1.3); hand(c, -80 + hk * (W * 0.34), H * (0.62 + 0.05 * Math.sin(t * 7)), -0.25 + Math.sin(t * 5) * 0.06, 0.5 + hk * 1.4, t, 11); hand(c, W + 80 - hk * (W * 0.34), H * (0.58 + 0.05 * Math.cos(t * 6)), Math.PI + 0.25 - Math.cos(t * 5) * 0.06, 0.5 + hk * 1.4, t + 1, 12);
  c.save(); c.translate(ox, oy); c.scale(sc, sc); c.rotate(Math.sin(t * 3.3) * 0.04 * k + (v === 2 ? 0.08 : 0)); c.translate(-h.W / 2, -h.H * 0.5);
  const chinY = h.hy + h.ry * 0.46, off = open * h.ry * 0.5;
  // верх лица и нижняя челюсть отдельно
  c.save(); c.beginPath(); c.rect(0, 0, h.W, chinY); c.clip(); c.drawImage(h.cv, 0, 0); c.restore();
  const my = chinY - 4, mw = h.rx * 0.62, mh = 6 + off * 0.9;
  const cav = c.createRadialGradient(h.hx, my + off * 0.4, 4, h.hx, my + off * 0.4, mw); cav.addColorStop(0, '#5a0008'); cav.addColorStop(0.5, '#200004'); cav.addColorStop(1, '#000'); c.fillStyle = cav; c.beginPath(); c.ellipse(h.hx, my + off * 0.45, mw, mh * 0.9 + 6, 0, 0, 7); c.fill();
  // язык
  if (open > 0.25) { c.strokeStyle = '#6a1218'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(h.hx, my + off * 0.3); c.bezierCurveTo(h.hx + Math.sin(t * 8) * 20, my + off * 0.9, h.hx - 20, my + off * 1.5 + 40, h.hx + Math.sin(t * 6) * 24, my + off * 1.9 + 70); c.stroke(); c.strokeStyle = '#9a3a40'; c.lineWidth = 8; c.stroke(); }
  // нижняя челюсть
  c.save(); c.translate(0, off); c.beginPath(); c.rect(0, chinY, h.W, h.H - chinY); c.clip(); c.drawImage(h.cv, 0, 0); c.restore();
  // зубы: два ряда сверху и снизу
  const TR = rng(v * 71 + 3); for (let row = 0; row < 2; row++) for (let i = -9; i <= 9; i++) for (const d of [-1, 1]) { const x = h.hx + i * (mw / 9.6), q = Math.sqrt(Math.max(0, 1 - (i / 9.6) ** 2)), y = my + (d > 0 ? off : 0) + d * 0 + (row ? d * 8 : 0), len = (16 + TR() * 38) * (1 - row * 0.3) * (0.5 + q * 0.5), wd = 5 + TR() * 6;
    c.fillStyle = row ? '#a89c78' : '#d8ccA4'; c.beginPath(); c.moveTo(x - wd, y); c.lineTo(x + wd, y); c.lineTo(x + (TR() - 0.5) * 5, y - d * len); c.fill(); }
  // слюна
  c.strokeStyle = 'rgba(200,220,200,.45)'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const x = h.hx - mw * 0.7 + i * mw * 0.175; c.beginPath(); c.moveTo(x, my + 6); c.quadraticCurveTo(x + Math.sin(t * 4 + i) * 5, my + off * 0.5 + 10, x + (i % 2 ? 4 : -4), my + off - 4); c.stroke(); }
  // глаза
  const bl = 0.6 + 0.4 * Math.sin(t * 19);
  for (const s of [-1, 1]) { const ex = h.hx + s * h.rx * 0.43, ey = h.hy - h.ry * 0.2;
    if (v === 1) { for (const [dx, dy, r] of [[0, 0, 1], [s * 0.1, -0.3, 0.55], [-s * 0.1, 0.28, 0.45]]) { const gx = ex + dx * h.rx, gy = ey + dy * h.ry * 0.5; const g = c.createRadialGradient(gx, gy, 0, gx, gy, 46 * r); g.addColorStop(0, '#fff'); g.addColorStop(0.15, '#ffd0a0'); g.addColorStop(0.35, `rgba(255,${60 * bl | 0},20,.9)`); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(gx, gy, 46 * r, 0, 7); c.fill(); } }
    else if (v === 2) { c.fillStyle = '#000'; c.beginPath(); c.ellipse(ex, ey, h.rx * 0.2, h.ry * 0.1, 0, 0, 7); c.fill(); c.strokeStyle = '#05060a'; c.lineWidth = 7; for (let i = 0; i < 5; i++) { const x = ex - 30 + i * 15; c.beginPath(); c.moveTo(x, ey + 20); c.lineTo(x + Math.sin(t * 3 + i) * 3, ey + 90 + (i % 3) * 50 + ((t * 120 + i * 40) % 60)); c.stroke(); } c.fillStyle = 'rgba(230,240,255,.95)'; c.beginPath(); c.arc(ex, ey, 5 + bl * 2, 0, 7); c.fill(); }
    else { const g = c.createRadialGradient(ex, ey, 0, ex, ey, 40 + bl * 10); g.addColorStop(0, '#fff'); g.addColorStop(0.12, '#fff'); g.addColorStop(0.2, 'rgba(255,40,24,.95)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(ex, ey, 52, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.ellipse(ex, ey, 1.8, 11, 0, 0, 7); c.fill(); }
  }
  // кровь из глаз и рта
  c.strokeStyle = 'rgba(120,0,6,.85)'; c.lineWidth = 5; for (const s of [-1, 1]) { const ex = h.hx + s * h.rx * 0.43, ey = h.hy - h.ry * 0.08; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + s * 6, ey + 60 + k * 90 + Math.sin(t * 5 + s) * 8); c.stroke(); }
  c.restore();
  // волосы поверх лица
  const HR = rng(55); c.lineCap = 'round'; for (let i = 0; i < 30; i++) { const x0 = W * (0.3 + HR() * 0.4) + (HR() - 0.5) * W * 0.2 * k, sw = Math.sin(t * 2.2 + i) * 12; c.strokeStyle = `rgba(6,4,4,${0.55 + HR() * 0.4})`; c.lineWidth = (1 + HR() * 3.5) * (0.6 + k); c.beginPath(); c.moveTo(x0, -5); c.bezierCurveTo(x0 + sw, H * 0.3, x0 - sw * 2, H * 0.55, x0 + sw + (HR() - 0.5) * 80, H * (0.6 + HR() * 0.4)); c.stroke(); }
}
// ---- звук ----
function shriek(dur, vol) {
  const a = audio(), t = a.currentTime, out = a.createGain(), cmp = a.createDynamicsCompressor(); out.gain.value = Math.min(1.4, vol * 1.2); out.connect(cmp); cmp.connect(a.destination);
  const ws = a.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 5); } ws.curve = cv; ws.connect(out);
  const G = (v0, d, tt, dst) => { const g = a.createGain(); g.gain.setValueAtTime(v0, tt); g.gain.exponentialRampToValueAtTime(0.0008, tt + d); g.connect(dst || out); return g; };
  const noise = (d, f, q, type, v0, tt) => { const b = a.createBuffer(1, Math.max(1, a.sampleRate * d | 0), a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), fl = a.createBiquadFilter(); s.buffer = b; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(G(v0, d, tt)); s.start(tt); };
  const pre = dur > 0.6 ? 0.22 : 0; // вдох перед криком
  if (pre) { const b = a.createBuffer(1, a.sampleRate * pre | 0, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (i / x.length); const s = a.createBufferSource(), fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1800; fl.Q.value = 1.2; s.buffer = b; s.connect(fl); fl.connect(out); s.start(t); }
  const T = t + pre;
  const boom = a.createOscillator(); boom.frequency.setValueAtTime(70, T); boom.frequency.exponentialRampToValueAtTime(28, T + 0.6); boom.connect(G(1.2, 0.7, T)); boom.start(T); boom.stop(T + 0.8);
  noise(0.12, 900, 0.7, 'lowpass', 1.3, T); noise(dur, 2400, 0.8, 'highpass', 0.18, T);
  for (const [f0, f1, ty] of [[420, 1500, 'sawtooth'], [640, 1900, 'sawtooth'], [1300, 2700, 'square'], [2650, 3500, 'sawtooth']]) { const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), bp = a.createBiquadFilter(); o.type = ty; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(f1, T + dur * 0.25); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, T + dur); l.frequency.value = 38 + f0 % 23; lg.gain.value = f0 * 0.09; l.connect(lg); lg.connect(o.frequency); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, T); bp.frequency.linearRampToValueAtTime(2700, T + dur * 0.5); bp.Q.value = 1.5; o.connect(bp); const g = a.createGain(); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.5, T + 0.03); g.gain.exponentialRampToValueAtTime(0.001, T + dur); bp.connect(g); g.connect(ws); o.start(T); l.start(T); o.stop(T + dur + 0.05); l.stop(T + dur + 0.05); }
  for (const f of [233, 247, 262, 277]) { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = a.createGain(); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.16, T + 0.1); g.gain.exponentialRampToValueAtTime(0.001, T + dur); o.connect(g); g.connect(out); o.start(T); o.stop(T + dur + 0.05); }
  if (dur > 0.6) { const tin = a.createOscillator(); tin.frequency.value = 6200; const g = G(0.05, 2.6, T + dur); tin.connect(g); tin.start(T + dur); tin.stop(T + dur + 2.7); const hb = a.createOscillator(); hb.frequency.value = 52; const g2 = a.createGain(); g2.gain.setValueAtTime(0.0001, T + dur); for (let i = 0; i < 4; i++) { g2.gain.setValueAtTime(0.5, T + dur + 0.2 + i * 0.7); g2.gain.exponentialRampToValueAtTime(0.01, T + dur + 0.5 + i * 0.7); } hb.connect(g2); g2.connect(out); hb.start(T + dur); hb.stop(T + dur + 3.2); }
}
// ---- показ ----
function screamer(ms, vol) {
  if (busy) return; busy = true; let v = Math.random() * 3 | 0; if (v === lastV) v = (v + 1) % 3; lastV = v;
  const W = 800, H = Math.max(360, Math.round(W * (window.innerHeight || 400) / (window.innerWidth || 800)));
  const cv = mk(W, H); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:95;background:#000'; document.body.appendChild(cv);
  const c = cv.getContext('2d'), t0 = performance.now(), long = ms > 700; let ok = true;
  try { buildHead(v); } catch (e) {}
  try { shriek(ms / 1000, vol); } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(long ? [150, 50, 300, 50, 500, 40, 300] : [200, 50, Math.min(500, ms)]);
  const tease = long ? 0.16 : 0.06, stut = long ? 0.1 : 0.05;
  const end = () => { cv.remove(); busy = false; };
  const step = () => {
    try {
      const el = performance.now() - t0, k = el / ms; if (k >= 1) return end();
      const t = el / 1000; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      if (k < tease) { // тишина и два красных огонька
        const a = Math.min(1, k / tease * 2), gx = W / 2, gy = H * 0.45; for (const s of [-1, 1]) { const g = c.createRadialGradient(gx + s * 60, gy, 0, gx + s * 60, gy, 22 + k * 200); g.addColorStop(0, `rgba(255,60,30,${a})`); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      } else if (k < tease + stut) { // стробирующие обрывки лица
        const q = Math.floor((k - tease) / stut * 4); c.save(); if (q % 2) { c.beginPath(); c.rect(0, H * 0.25, W, H * 0.3); c.clip(); } else { c.beginPath(); c.rect(0, H * 0.5, W, H * 0.5); c.clip(); } draw(c, W, H, 0.5 + q * 0.12, q % 2 ? 0.1 : 0.9, t, v, 0.5); c.restore(); if (q % 2 === 0) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 0, W, H); }
      } else {
        const lk = Math.min(1, (k - tease - stut) / 0.16), lunge = 1 - Math.pow(1 - lk, 3), open = Math.min(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 14 + 1)) + (k > 0.5 ? 0.1 : 0));
        draw(c, W, H, lunge, open, t, v, lunge);
        // хроматическая аберрация, шум, строки
        c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.3; c.drawImage(cv, 6 * (1 - lunge) + 4, 0); c.globalAlpha = 0.2; c.drawImage(cv, -5, 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
        for (let i = 0; i < 4; i++) { const sl = Math.random() * H | 0; c.drawImage(cv, 0, sl, W, 8 + Math.random() * 14, (Math.random() - 0.5) * 90, sl, W, 12); }
        c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
        if (k > 0.6 && long) for (let i = 0; i < 6; i++) { const bx = Math.random() * W, by = Math.random() * H, br = 6 + Math.random() * 30 * (k - 0.5); c.fillStyle = 'rgba(110,0,8,.55)'; c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); }
      }
      if (Math.sin(t * 55) > 0.88) { c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 0, W, H); }
      const vg = c.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(70,0,0,${0.75 + 0.2 * Math.sin(t * 12)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      if (k > 0.9) { c.fillStyle = `rgba(0,0,0,${(k - 0.9) / 0.1})`; c.fillRect(0, 0, W, H); }
      requestAnimationFrame(step);
    } catch (e) { end(); }
  };
  step();
}
window.SCARE = { screamer, shriek, warm: () => { for (let v = 0; v < 3; v++) setTimeout(() => { try { buildHead(v); } catch (e) {} }, 1500 + v * 700); } };
})();
