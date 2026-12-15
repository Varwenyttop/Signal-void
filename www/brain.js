// умные повадки, ложные испуги и скример
(function () {
let ac, scrOn = false, miniCd = 0, fakeCd = 20, cutCd = 0, seenAgo = 99, wasHid = false, wasSee = false, termT = 0, lastYaw = 0, turn = 0, px = 0, pz = 0, vx = 0, vz = 0;
const audio = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
function shriek(dur, vol) {
  const a = audio(), t = a.currentTime, out = a.createDynamicsCompressor(); out.connect(a.destination);
  const env = n => { const g = a.createGain(); g.gain.setValueAtTime(n, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(out); return g; };
  for (const f of [620, 657, 1240, 87]) { const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dur); l.frequency.value = 31 + f % 17; lg.gain.value = f * 0.12; l.connect(lg).connect(o.frequency); o.connect(env(vol * 0.3)); o.start(t); l.start(t); o.stop(t + dur); l.stop(t + dur); }
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = a.createBufferSource(); n.buffer = buf; n.connect(env(vol * 0.5)); n.start(t);
}
function face(c, W, H, k, open) {
  const s = H * (0.34 + k * 0.3), cx = W / 2 + (Math.random() - 0.5) * s * 0.08, cy = H / 2 + (Math.random() - 0.5) * s * 0.08;
  const oval = (x, y, rx, ry, col, r) => { c.fillStyle = col; c.beginPath(); c.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, r || 0, 0, 7); c.fill(); };
  const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(cx + p[0] * s, cy + p[1] * s) : c.moveTo(cx + p[0] * s, cy + p[1] * s)); c.stroke(); };
  const g = c.createRadialGradient(cx, cy - s * 0.3, s * 0.1, cx, cy, s * 1.2); g.addColorStop(0, '#d8ccb8'); g.addColorStop(0.6, '#7a6c5e'); g.addColorStop(1, '#0a0605');
  oval(0, 0, 0.72, 1.15, g);
  for (let i = 0; i < 14; i++) { let x = Math.sin(i * 7) * 0.55, y = -1 + (i % 5) * 0.12; const p = [[x, y]]; for (let j = 0; j < 5; j++) p.push([x += Math.sin(i * 3 + j * 5) * 0.07, y += 0.13]); line(p, '#2a0c0c', 0.006); }
  for (const e of [-1, 1]) { oval(e * 0.3, -0.34, 0.23, 0.3, '#000', e * 0.35); oval(e * 0.28, -0.32, 0.035, 0.035, '#ff2a10'); oval(e * 0.28, -0.32, 0.012, 0.012, '#fff'); line([[e * 0.3, -0.06], [e * 0.34, 0.3], [e * 0.3, 0.6]], '#100', 0.025); }
  oval(-0.04, -0.02, 0.025, 0.08, '#100', 0.3); oval(0.05, -0.02, 0.025, 0.08, '#100', -0.3);
  const m = 0.12 + open * 0.4; oval(0, 0.5, 0.36, m, '#050000');
  c.fillStyle = '#cbbd92';
  for (let i = -6; i <= 6; i++) for (const d of [-1, 1]) { const x = cx + i * 0.052 * s, y = cy + (0.5 + d * m * Math.sqrt(1 - (i / 7) ** 2)) * s, len = s * (0.09 + (i & 1) * 0.07) * -d; c.beginPath(); c.moveTo(x - s * 0.022, y); c.lineTo(x + s * 0.022, y); c.lineTo(x, y + len); c.fill(); }
}
function screamer(ms, vol) {
  if (scrOn) return; scrOn = true;
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:95;background:#000'; cv.width = 640; cv.height = 360; document.body.appendChild(cv);
  const c = cv.getContext('2d'), t0 = performance.now(); shriek(ms / 1000, vol); if (navigator.vibrate) navigator.vibrate([200, 50, Math.min(600, ms)]);
  const step = () => {
    const k = (performance.now() - t0) / ms; if (k >= 1) { cv.remove(); scrOn = false; return; }
    c.fillStyle = Math.random() < 0.1 ? '#300' : '#000'; c.fillRect(0, 0, 640, 360); face(c, 640, 360, Math.min(1, k * 4), 0.6 + Math.random() * 0.4);
    for (let i = 0; i < 12; i++) { const y = Math.random() * 360; c.drawImage(cv, 0, y, 640, 6, (Math.random() - 0.5) * 40, y, 640, 6); }
    requestAnimationFrame(step);
  };
  step();
}
const mini = () => { if (miniCd <= 0) { miniCd = 45; screamer(450, 0.6); fearBoost = 0.8; } };
const die0 = die; die = function () { if (dead) return; die0(); if (dead) screamer(1800, 1); else mini(); };
const up0 = updateEntity;
updateEntity = function (dt, moving, sprinting) {
  miniCd -= dt; fakeCd -= dt; cutCd -= dt;
  const k = Math.min(1, dt * 4); vx += ((P.x - px) / dt - vx) * k; vz += ((P.z - pz) / dt - vz) * k; px = P.x; pz = P.z;
  up0(dt, moving, sprinting);
  if (!ent || dead) { turn = 0; lastYaw = yaw; return; }
  const g = ent.g.position, d = Math.hypot(P.x - g.x, P.z - g.z), sp = Math.hypot(vx, vz), inside = insideCab(P.x, P.z);
  camera.getWorldDirection(fwd); const dot = (fwd.x * (g.x - P.x) + fwd.z * (g.z - P.z)) / (d * Math.max(0.01, Math.hypot(fwd.x, fwd.z)));
  // упреждение: потеряв из виду, бежит туда, куда ты направлялся
  if (wasSee && !ent.seenNow && !hid && ent.mem.seen && sp < 12) { ent.mem.seen.x += vx * 1.6; ent.mem.seen.z += vz * 1.6; }
  seenAgo = ent.seenNow ? 0 : seenAgo + dt; wasSee = ent.seenNow;
  // заметил, куда ты спрятался
  if (hid && !wasHid && seenAgo < 1.5 && d < 25 && Math.random() < 0.6) ent.knowSpot = hid.spot.id;
  wasHid = !!hid;
  // долгая работа за терминалом выдаёт тебя
  termT = termOpen ? termT + dt : 0; if (termT > 20) { termT = 0; noiseEvent(P.x, P.z, 40); }
  if ((ent.state === 'stalk' || ent.state === 'search') && !inside && dot < 0.2) {
    const home = Math.hypot(P.x, P.z), toHome = -(vx * P.x + vz * P.z) / Math.max(1, home);
    if (cutCd <= 0 && home > 25 && toHome > 2) { const x = P.x * 0.4, z = P.z * 0.4; if (!insideCab(x, z) && (fwd.x * (x - P.x) + fwd.z * (z - P.z)) < 0) { g.x = x; g.z = z; cutCd = 30; } } // отрезает путь домой
    else if (d > 6 && d < 30) { g.x += (P.x - fwd.x * 8 - g.x) * dt * 0.12; g.z += (P.z - fwd.z * 8 - g.z) * dt * 0.12; } // заходит со спины
  }
  // резко обернулся, а оно рядом
  let dy = Math.abs(yaw - lastYaw) % 6.283; lastYaw = yaw; turn = turn * Math.max(0, 1 - dt * 2) + Math.min(dy, 6.283 - dy);
  if (!ent.gone && !hid && d < 5 && dot > 0.85 && turn > 1.8) mini();
  if (ent.state === 'peek' && d < 6 && dot > 0.9) mini();
  // ложные испуги
  if (fakeCd <= 0 && d < 40) {
    fakeCd = 18 + Math.random() * 25; const r = Math.random();
    if (inside && r < 0.4) { let n = 0; const iv = setInterval(() => { noiseBurst(110, 2, 'lowpass', 0.18, 0.8, 0); door.shake = 0.6; if (++n > 2) clearInterval(iv); }, 380); }
    else if (termOpen && r < 0.7) screamer(130, 0.25);
    else if (r < 0.8) { let n = 0; const iv = setInterval(() => { noiseBurst(500, 3, 'bandpass', 0.7, 0.3, Math.random() < 0.5 ? -0.9 : 0.9); if (++n > 3) clearInterval(iv); }, 800); }
    else { GFX.flicker = 1; fearBoost = 0.6; shriek(0.9, 0.12); }
  }
};
})();
