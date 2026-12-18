// Атмосфера страха: Наблюдатель, глаза в темноте, шаги-эхо, шёпот, стуки. Без надписей: только звук и картинка.
window.HORROR_INIT = function (X) {
const THREE = window.THREE, scene = X.scene, camera = X.camera, P = X.P, GFX = X.GFX, EXTRA = X.EXTRA, fw = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const scream = (ms, v) => { if (window.SCARE) SCARE.screamer(ms, v); };
const okSpot = (x, z) => GFX.surface(x, z) !== 'water' && !X.BLD.built.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 3) && Math.hypot(x, z) > 12;
const dirOf = () => { camera.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z) || 1; return { x: fw.x / l, z: fw.z / l, a: Math.atan2(fw.x, fw.z) }; };
// ---- Наблюдатель: приближается, пока не смотришь ----
const bm = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1 }), em = new THREE.MeshBasicMaterial({ color: 0xe8ecff });
function mkWatcher() {
  const g = new THREE.Group(), part = (geo, m, x, y, z, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rz) o.rotation.z = rz; o.castShadow = false; g.add(o); return o; };
  part(new THREE.BoxGeometry(0.42, 0.78, 0.22), bm, 0, 1.18, 0); for (const s of [-1, 1]) { part(new THREE.BoxGeometry(0.14, 0.82, 0.14), bm, s * 0.1, 0.41, 0); part(new THREE.BoxGeometry(0.09, 1.15, 0.09), bm, s * 0.3, 1.0, 0, s * 0.06); }
  const hd = part(new THREE.SphereGeometry(0.15, 10, 8), bm, 0.03, 1.78, 0); hd.scale.set(1, 1.35, 1); hd.rotation.z = 0.28;
  for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.02, 6, 6), em, 0.03 + s * 0.055, 1.8, 0.13);
  return g;
}
let W = null, wcd = rnd(45, 90);
function spawnW() {
  const d = dirOf(); for (let i = 0; i < 10; i++) { const a = d.a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.8, 1.3), r = rnd(26, 36), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (!okSpot(x, z)) continue; const g = mkWatcher(); g.position.set(x, GFX.ground(x, z), z); g.rotation.y = Math.atan2(P.x - x, P.z - z); scene.add(g); W = { g, seen: 0, away: 0, noticed: false, life: 80, lvl: 0, gone: 0 }; return; }
  wcd = 20;
}
const killW = (cd) => { if (W) scene.remove(W.g); W = null; wcd = cd; };
function stingLow(v) { X.noiseBurst(70, 2, 'lowpass', 0.5, v, 0); X.beep(58, 0.5, v * 0.5); }
function updW(dt) {
  const d0 = dirOf(), g = W.g.position, dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz) || 1, dot = (d0.x * dx + d0.z * dz) / d;
  W.life -= dt; if (X.busy()) return killW(60); if (X.inside()) { W.gone += dt; if (W.gone > 3) return killW(rnd(60, 120)); } else W.gone = 0;
  if (d > 75 || W.life <= 0) return killW(rnd(80, 160));
  const inView = dot > 0.72 && d < 70; W.g.rotation.y = Math.atan2(P.x - g.x, P.z - g.z); W.g.children[0].rotation.z = Math.sin(performance.now() * 0.001) * 0.03;
  if (inView) {
    W.seen += dt * (X.flash() ? 1.8 : 1); W.away = 0;
    if (!W.noticed && W.seen > 0.25) { W.noticed = true; stingLow(0.5); X.bump(0.35); GFX.flicker = 0.6; }
    if (d < 9 && W.seen > 0.12) { scream(520, 0.8); X.bump(0.9); GFX.flicker = 1; return killW(rnd(150, 260)); }
    if (W.seen > 6) { stingLow(0.3); GFX.flicker = 1; return killW(rnd(90, 190)); }
  } else if (W.noticed) {
    W.away += dt; W.seen = Math.max(0, W.seen - dt);
    if (W.away > 0.7) { W.away = -rnd(0.4, 1.3); const nd = Math.max(2.4, d * 0.66 - 1.5), k = nd / d, side = (Math.random() - 0.5) * 3; g.x = P.x + dx * k + (-dz / d) * side; g.z = P.z + dz * k + (dx / d) * side; g.y = GFX.ground(g.x, g.z); W.lvl++; X.noiseBurst(130, 1.4, 'lowpass', 0.08, 0.2 + 0.05 * W.lvl, dx > 0 ? 0.5 : -0.5); X.bump(0.2 + 0.1 * W.lvl); if (nd < 3.2) { scream(560, 0.85); X.bump(1); GFX.flicker = 1; return killW(rnd(150, 260)); } }
  }
}
// ---- глаза в темноте ----
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,230,160,.8)'); g.addColorStop(1, 'rgba(255,60,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const eyes = []; let ecd = rnd(10, 25);
function spawnEyes() {
  if (eyes.length >= 2) return; const d = dirOf(); for (let i = 0; i < 8; i++) { const a = d.a + rnd(-1.0, 1.0), r = rnd(14, 30), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (!okSpot(x, z)) continue; const y = GFX.ground(x, z) + pick([0.35, 1.1, 1.9]), col = pick([0xfff0b0, 0xff5030, 0xd0f0ff]), gap = rnd(0.16, 0.3), sp = [];
    for (const s of [-1, 1]) { const m = new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }), o = new THREE.Sprite(m); o.scale.set(0.22, 0.22, 1); o.userData.s = s; scene.add(o); sp.push(o); }
    eyes.push({ sp, x, y, z, gap, life: rnd(3, 7), t: 0, a: Math.atan2(P.x - x, P.z - z) }); X.noiseBurst(2200, 1, 'bandpass', 0.25, 0.05, Math.sin(a - d.a)); return; }
}
function updEyes(dt) {
  const d0 = dirOf();
  for (let i = eyes.length - 1; i >= 0; i--) { const e = eyes[i]; e.t += dt; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1, dot = (d0.x * dx + d0.z * dz) / d;
    const blink = Math.sin(e.t * 3.1) > 0.92 ? 0 : 1, op = Math.min(1, e.t / 0.5) * blink * Math.min(1, (e.life - e.t) / 0.4);
    for (const o of e.sp) { const px = Math.cos(e.a) * e.gap * o.userData.s * 0.5, pz = -Math.sin(e.a) * e.gap * o.userData.s * 0.5; o.position.set(e.x + px, e.y, e.z + pz); o.material.opacity = Math.max(0, op); }
    const lit = X.flash() && dot > 0.95 && d < 40;
    if (lit || e.t > e.life || X.inside()) { if (lit) X.noiseBurst(2600, 1, 'bandpass', 0.2, 0.06, 0); for (const o of e.sp) { scene.remove(o); o.material.dispose(); } eyes.splice(i, 1); }
  }
}
// ---- шаги-эхо, шёпот, стуки ----
const echo = { cd: rnd(60, 120), on: 0, t: 0, q: [], stopped: 0 }; let lastX = P.x, lastZ = P.z, wsp = rnd(30, 70), kn = rnd(45, 110), nSince = 0;
function step(pan, v) { X.noiseBurst(150, 1.2, 'lowpass', 0.07, v, pan); }
function whisper() {
  const pan = Math.random() < 0.5 ? -0.9 : 0.9, F = [[520, 1400], [700, 1100], [480, 1700], [900, 1500]]; let tm = 0; const n = 5 + (Math.random() * 4 | 0);
  for (let i = 0; i < n; i++) { const f = pick(F); setTimeout(() => { X.noiseBurst(f[0], 7, 'bandpass', 0.11, 0.1, pan); X.noiseBurst(f[1], 9, 'bandpass', 0.09, 0.07, pan); }, tm); tm += 90 + Math.random() * 90; }
  X.bump(0.18);
}
function knock() { for (let i = 0; i < 3; i++) setTimeout(() => X.noiseBurst(95, 3, 'lowpass', 0.14, 0.9, 0), i * 520); setTimeout(() => { GFX.flicker = 1; X.bump(0.5); }, 1600); }
function tick(dt, moving) {
  const night = X.night(), out = !X.inside(), home = Math.hypot(P.x, P.z), sp = Math.hypot(P.x - lastX, P.z - lastZ) / Math.max(dt, 0.001); lastX = P.x; lastZ = P.z;
  if (X.busy()) return;
  wcd -= dt; if (!W && wcd <= 0 && night > 0.55 && out && home > 14) spawnW(); if (W) updW(dt);
  ecd -= dt; if (ecd <= 0) { ecd = rnd(14, 34); if (night > 0.5 && out && Math.random() < 0.75) spawnEyes(); } if (eyes.length) updEyes(dt);
  echo.cd -= dt; if (echo.cd <= 0 && night > 0.6 && out && home > 20 && moving) { echo.cd = rnd(70, 140); echo.on = rnd(10, 15); echo.t = 0; }
  if (echo.on > 0) { echo.on -= dt; if (moving) { echo.stopped = 0; echo.t -= dt; if (echo.t <= 0) { echo.t = sp > 3.6 ? 0.34 : 0.55; setTimeout(() => step(rnd(-0.4, 0.4), 0.32), 280); } } else { echo.stopped += dt; if (echo.stopped > 0.4 && echo.stopped < 0.5) { setTimeout(() => step(rnd(-0.3, 0.3), 0.34), 200); X.bump(0.4); echo.stopped = 9; } } }
  wsp -= dt; if (wsp <= 0) { wsp = X.term() ? rnd(18, 40) : rnd(35, 80); if ((night > 0.5 && out && home > 25) || X.term()) whisper(); }
  kn -= dt; if (kn <= 0) { kn = rnd(50, 120); if (X.inside() && night > 0.5 && Math.random() < 0.7) knock(); }
  if (out && night > 0.6 && home > 70) { nSince += dt; if (nSince > 1) { nSince = 0; X.bump(0.12); } }
}
const u0 = EXTRA.update; EXTRA.update = function (dt, p, moving, api) { if (u0) u0.apply(this, arguments); try { tick(dt, moving); } catch (e) {} };
window.HORROR = { watcher: () => !!W };
};
