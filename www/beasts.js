// Новые монстры и «режиссёр ночи». Ползун, Гончая, Плакальщица, Гаситель: у каждого своя модель, повадки и слабость.
window.BEASTS_INIT = function (X) {
const THREE = window.THREE, scene = X.scene, camera = X.camera, P = X.P, GFX = X.GFX, EXTRA = X.EXTRA;
const rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), fw = new THREE.Vector3();
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9 }, o || {})), B = c => new THREE.MeshBasicMaterial({ color: c });
const add = (g, geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = false; g.add(o); return o; };
const cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n || 8), bxg = (w, h, d) => new THREE.BoxGeometry(w, h, d), sph = (r, a, b) => new THREE.SphereGeometry(r, a || 10, b || 8), cone = (r, h, n) => new THREE.ConeGeometry(r, h, n || 6);
const limb = (parent, x, y, z, l1, l2, r, m, claw) => { const sh = new THREE.Group(); sh.position.set(x, y, z); parent.add(sh); add(sh, cyl(r, r * 0.75, l1), m, 0, -l1 / 2, 0); const kn = new THREE.Group(); kn.position.y = -l1; sh.add(kn); add(kn, sph(r * 0.9, 6, 5), m, 0, 0, 0); add(kn, cyl(r * 0.75, r * 0.5, l2), m, 0, -l2 / 2, 0); if (claw) for (let i = -1; i <= 1; i++) add(kn, cone(0.012, 0.16, 4), M(0xd8cfae), i * 0.03, -l2 - 0.04, 0.02, 2.6, 0, 0); return { sh, kn }; };
// =================== МОДЕЛИ ===================
function mkCrawler() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.78; g.add(body); const sk = M(0x8c8474), dk = M(0x16110d), bn = M(0xd6cdb0), eye = B(0xff4a2a);
  const t = add(body, sph(0.3, 12, 10), sk, 0, 0, 0); t.scale.set(0.95, 0.8, 2.5); add(body, sph(0.27, 10, 8), sk, 0, -0.02, -0.62).scale.set(1, 0.9, 1.1);
  for (let i = 0; i < 10; i++) add(body, bxg(0.045, 0.07 + (i % 2) * 0.03, 0.05), bn, 0, 0.23 - Math.abs(i - 4.5) * 0.012, -0.5 + i * 0.12);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const r = add(body, new THREE.TorusGeometry(0.26, 0.014, 5, 10, Math.PI), bn, s * 0.02, 0, 0.05 + i * 0.12, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2); r.scale.set(1, 1, 1); r.rotation.z = s * 0.5; r.rotation.y = s * Math.PI / 2; }
  const L = []; for (const [x, z, a] of [[-0.24, 0.4, 0], [0.24, 0.4, 1], [-0.24, -0.4, 1], [0.24, -0.4, 0]]) { const l = limb(body, x, -0.05, z, 0.62, 0.74, 0.05, sk, true); l.sh.rotation.z = (x < 0 ? 1 : -1) * 0.9; l.kn.rotation.z = (x < 0 ? -1 : 1) * 1.0; l.ph = a; l.side = x < 0 ? -1 : 1; L.push(l); }
  const neck = add(body, cyl(0.07, 0.1, 0.4), sk, 0, 0.05, 0.85, 1.2, 0, 0), head = new THREE.Group(); head.position.set(0, 0.02, 1.08); body.add(head);
  add(head, sph(0.15, 10, 8), sk, 0, 0.02, 0).scale.set(0.9, 1.1, 1.6); const jaw = add(head, bxg(0.2, 0.05, 0.32), sk, 0, -0.1, 0.12);
  for (let i = 0; i < 7; i++) { for (const [y, d] of [[-0.06, 1], [-0.075, -1]]) add(head, cone(0.012, 0.07, 4), M(0xe6dcc0), -0.07 + i * 0.023, y, 0.02 + i * 0.03, d > 0 ? Math.PI : 0, 0, 0); }
  for (let i = 0; i < 5; i++) { const e = add(head, sph(0.017, 6, 5), eye, -0.07 + i * 0.035, 0.07 + (i % 2) * 0.035, 0.17); }
  for (const s of [-1, 1]) add(head, bxg(0.03, 0.05, 0.14), dk, s * 0.1, 0.0, 0.14);
  const tail = []; let py = 0; for (let i = 0; i < 6; i++) { const seg = add(body, cyl(0.06 - i * 0.008, 0.05 - i * 0.008, 0.3), sk, 0, -0.02 - i * 0.03, -0.9 - i * 0.28, Math.PI / 2, 0, 0); tail.push(seg); }
  g.userData = { kind: 'crawler', body, L, head, jaw, tail }; return g;
}
function mkHound() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.9; g.add(body); const sk = M(0x3a3a40), sc = M(0xa89c90), dk = M(0x120f0f), bn = M(0xe0d6bc), eye = B(0xff9a20);
  add(body, sph(0.34, 12, 10), sk, 0, 0, 0.15).scale.set(0.9, 0.95, 1.55); add(body, sph(0.28, 10, 8), sk, 0, -0.03, -0.45).scale.set(0.9, 0.9, 1.2);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const r = add(body, new THREE.TorusGeometry(0.24, 0.013, 5, 9, Math.PI), bn, 0, -0.04, 0.45 - i * 0.12); r.rotation.y = s * Math.PI / 2; r.rotation.z = s * 0.45; }
  for (let i = 0; i < 12; i++) add(body, cone(0.025, 0.14 + (i % 3) * 0.04, 4), dk, 0, 0.33 - Math.abs(i - 6) * 0.005, 0.7 - i * 0.12, 0.2, 0, 0);
  add(body, bxg(0.18, 0.04, 0.22), sc, 0.15, 0.14, 0.1); add(body, bxg(0.14, 0.04, 0.16), sc, -0.17, 0.1, -0.2);
  const L = []; for (const [x, z, fr] of [[-0.18, 0.5, 1], [0.18, 0.5, 1], [-0.17, -0.5, 0], [0.17, -0.5, 0]]) { const l = limb(body, x, -0.15, z, 0.5, 0.55, 0.06, sk, true); l.fr = fr; l.side = x < 0 ? 0 : Math.PI; L.push(l); }
  const neck = add(body, cyl(0.1, 0.16, 0.42), sk, 0, 0.12, 0.74, 0.9, 0, 0), head = new THREE.Group(); head.position.set(0, 0.2, 1.0); body.add(head);
  add(head, bxg(0.2, 0.2, 0.28), sk, 0, 0.02, 0); add(head, bxg(0.14, 0.1, 0.3), sk, 0, -0.02, 0.26); const jaw = new THREE.Group(); jaw.position.set(0, -0.07, 0.12); head.add(jaw); add(jaw, bxg(0.12, 0.05, 0.3), sk, 0, -0.01, 0.15);
  for (let i = 0; i < 8; i++) { add(head, cone(0.012, 0.07, 4), bn, -0.05 + (i % 2) * 0.1, -0.07, 0.15 + i * 0.03, Math.PI, 0, 0); add(jaw, cone(0.012, 0.06, 4), bn, -0.045 + (i % 2) * 0.09, 0.03, 0.04 + i * 0.03, 0, 0, 0); }
  for (const s of [-1, 1]) { add(head, sph(0.022, 6, 5), eye, s * 0.075, 0.07, 0.13); add(head, cone(0.045, 0.2, 4), dk, s * 0.09, 0.17, -0.07, -0.3, 0, s * 0.3); }
  const tail = []; for (let i = 0; i < 6; i++) tail.push(add(body, cyl(0.04 - i * 0.004, 0.035 - i * 0.004, 0.22), sk, 0, 0.05 + i * 0.05, -0.8 - i * 0.2, 1.2, 0, 0));
  g.userData = { kind: 'hound', body, L, head, jaw, tail }; return g;
}
function mkWeeper() {
  const g = new THREE.Group(), dress = M(0xb8b4aa, { roughness: 1, emissive: 0x2a3a4a, emissiveIntensity: 0.35 }), skin = M(0xcfd0d0, { emissive: 0x3a4a5a, emissiveIntensity: 0.45 }), hair = M(0x050404), dk = M(0x1a1c20);
  for (let i = 0; i < 4; i++) add(g, cyl(0.2 + i * 0.07, 0.3 + i * 0.1, 0.5 - i * 0.03, 12), dress, 0, 0.3 + i * 0.35 * 0.02 + 0.15 + i * 0.0, 0).position.y = 0.25 + (3 - i) * 0.16;
  add(g, cyl(0.14, 0.24, 0.7, 10), dress, 0, 1.25, 0); add(g, cyl(0.1, 0.16, 0.45, 8), dress, 0, 1.75, 0).scale.set(1, 1, 0.7);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, rr = 0.34 + (i % 3) * 0.06; add(g, bxg(0.07, 0.35 + (i % 4) * 0.12, 0.01), dress, Math.cos(a) * rr, 0.2, Math.sin(a) * rr, 0, -a, 0.1); }
  const head = new THREE.Group(); head.position.set(0, 2.05, 0.02); head.rotation.x = 0.35; g.add(head); add(head, sph(0.12, 10, 8), skin, 0, 0, 0).scale.set(1, 1.35, 1);
  const face = new THREE.Group(); face.visible = false; head.add(face); for (const s of [-1, 1]) { add(face, sph(0.035, 6, 5), dk, s * 0.05, 0.03, 0.1); add(face, sph(0.012, 6, 5), B(0xffffff), s * 0.05, 0.03, 0.135); } add(face, bxg(0.07, 0.14, 0.02), dk, 0, -0.09, 0.1);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; add(g, cyl(0.007, 0.004, 1.8 + (i % 5) * 0.12, 4), hair, Math.cos(a) * 0.11, 1.15, Math.sin(a) * 0.12 - 0.02, 0, 0, Math.cos(a) * 0.08); }
  const arms = []; for (const s of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(s * 0.2, 1.9, 0.04); g.add(sh); add(sh, cyl(0.03, 0.025, 0.4), skin, 0, -0.2, 0); const el = new THREE.Group(); el.position.y = -0.4; sh.add(el); add(el, cyl(0.025, 0.02, 0.4), skin, 0, -0.2, 0); const hand = new THREE.Group(); hand.position.y = -0.4; el.add(hand); add(hand, bxg(0.09, 0.1, 0.02), skin, 0, -0.04, 0); for (let f = 0; f < 5; f++) add(hand, bxg(0.012, 0.2 + (f % 3) * 0.04, 0.012), skin, -0.04 + f * 0.02, -0.18, 0); arms.push({ sh, el, s }); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x8aa8c8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(2.2, 3.4, 1); halo.position.y = 1.5; g.add(halo);
  g.userData = { kind: 'weeper', head, face, arms, halo }; return g;
}
function mkLeech() {
  const g = new THREE.Group(), blk = M(0x050507, { roughness: 1 }), cloth = new THREE.MeshStandardMaterial({ color: 0x08090c, transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 1 }), emb = B(0xff5a1a);
  const body = new THREE.Group(); body.position.y = 1.5; g.add(body);
  add(body, cyl(0.1, 0.16, 1.1, 8), blk, 0, 0.0, 0); add(body, sph(0.18, 8, 6), blk, 0, 0.55, 0).scale.set(1, 1.2, 0.8);
  const head = add(body, sph(0.16, 10, 8), blk, 0, 1.05, 0.03); head.scale.set(0.8, 1.9, 0.9); const mouth = add(body, bxg(0.1, 0.012, 0.01), emb, 0, 0.98, 0.15); const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(0.55, 0.55, 1); glow.position.set(0, 0.98, 0.2); body.add(glow);
  const arms = []; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const l = limb(body, s * 0.16, 0.5 - k * 0.3, 0, 0.8, 0.95, 0.03, blk, false); l.sh.rotation.z = s * (0.3 + k * 0.15); l.kn.rotation.z = -s * 0.2; l.s = s; l.k = k; arms.push(l); }
  const cl = []; for (let i = 0; i < 4; i++) { const p = add(body, bxg(0.7, 1.4, 0.01), cloth, (i - 1.5) * 0.18, -0.6, (i % 2 ? 0.1 : -0.1), 0, (i - 1.5) * 0.25, 0); cl.push(p); }
  const tend = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, t = new THREE.Group(); t.position.set(Math.cos(a) * 0.15, -0.5, Math.sin(a) * 0.15); body.add(t); add(t, cyl(0.012, 0.004, 1.2, 4), blk, 0, -0.6, 0); tend.push(t); }
  g.userData = { kind: 'leech', body, head, arms, cl, tend, glow, mouth }; return g;
}
// =================== ПОВАДКИ ===================
const list = []; let wounded = 0, trail = [], trT = 0, leaveCd = 0, lastNoiseT = 0, dirT = 20, dirCd = 60, blackoutOnce = false;
const home = () => Math.hypot(P.x, P.z), inCab = (x, z) => X.insideCab(x, z);
const pOf = (x, z) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1; return { dx, dz, d, ux: dx / d, uz: dz / d }; };
const viewDot = (x, z) => { camera.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z) || 1, q = pOf(x, z); return (fw.x * q.dx + fw.z * q.dz) / (l * q.d); };
const noiseAt = (b, v, f, q, type, dur) => { const q2 = pOf(b.g.position.x, b.g.position.z); X.noiseBurst(f, q || 2, type || 'bandpass', dur || 0.3, v * (1 - Math.min(1, q2.d / 70)), X.pan(q2.dx, q2.dz)); };
function lit() { const out = []; const pr = window.ITEMS && ITEMS.props ? ITEMS.props() : []; for (const p of pr) if ((p.kind === 'flare' || p.kind === 'lantern') && p.rest && p.light) out.push({ x: p.x, z: p.z, k: p.kind }); return out; }
function decoys() { const pr = window.ITEMS && ITEMS.props ? ITEMS.props() : []; return pr.filter(p => p.kind === 'decoy' && p.rest); }
function fireNear(x, z, r) { if (X.nearFire(x, z) && Math.hypot(x - P.x, z - P.z) < 40) return true; for (const l of lit()) if (l.k === 'flare' && Math.hypot(x - l.x, z - l.z) < r) return true; return false; }
function hurt(b) {
  if (X.dead()) return; if (X.hid()) { return; }
  const was = wounded > 0; wounded = 80; if (window.QEVT) QEVT('hurt');
  if (was) { X.kill(); return; }
  X.screamer(480, 0.8); X.bump(0.9); X.setStam(0); GFX.flicker = 1; X.noiseEvent(P.x, P.z, 30);
  b.state = 'leave'; b.t = rnd(14, 22); b.cd = 30;
}
function place(b, x, z, y) { b.g.position.set(x, y == null ? X.hgt(x, z) : y, z); }
function move(b, tx, tz, sp, dt, r) { const g = b.g.position, dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz) || 1, st = Math.min(Math.abs(sp) * dt, d); g.x += dx / d * st * Math.sign(sp || 1); g.z += dz / d * st * Math.sign(sp || 1); if (!b.noColl) X.collide(g, r || 0.5); b.fx += (dx / d - b.fx) * Math.min(1, dt * 7); b.fz += (dz / d - b.fz) * Math.min(1, dt * 7); }
function face(b) { const g = b.g; g.rotation.y = Math.atan2(b.fx, b.fz); }
function swing(L, ph, amp, mode) { for (const l of L) { const a = Math.sin(ph + (l.ph ? Math.PI : 0) + (l.fr === 0 ? Math.PI : 0) * 0 + (l.side || 0)) * amp; l.sh.rotation.x = a; l.kn.rotation.x = Math.max(0, -a) * 0.9 + 0.2; } }
const upd = {
  crawler(b, dt, g, d) {
    const u = g.userData, bl = b.bld; if (!bl) return b.dead = true; const cx = bl.x, cz = bl.z, cy = bl.g.position.y + 2.55, flo = bl.g.position.y + 0.08, inB = d < 60 && Math.hypot(P.x - cx, P.z - cz) < bl.r + 1.5;
    const lt = X.flash() && viewDot(g.position.x, g.position.z) > 0.88 && d < 14; b.ph += dt * 9; b.lit = lt ? b.lit + dt : Math.max(0, b.lit - dt * 0.5);
    swing(u.L, b.ph, b.state === 'hunt' || b.state === 'lunge' ? 0.7 : 0.25); u.head.rotation.y = Math.sin(b.ph * 0.7) * 0.25; u.jaw.rotation.x = 0.1 + Math.abs(Math.sin(b.ph * 0.4)) * 0.4; u.tail.forEach((s, i) => { s.position.x = Math.sin(b.ph * 0.5 - i * 0.6) * 0.05 * (i + 1); });
    b.tick = (b.tick || 0) - dt;
    if (b.state === 'nest') { place(b, cx + (b.ox || 0), cz + (b.oz || 0), cy); g.rotation.set(Math.PI, 0, 0); g.rotation.y = b.ph * 0.01; g.position.y = cy; if (b.tick <= 0) { b.tick = rnd(3, 7); if (d < 40) noiseAt(b, 0.25, 3200, 5, 'bandpass', 0.12); } const dd = Math.hypot(P.x - (cx + (b.ox || 0)), P.z - (cz + (b.oz || 0))); if (inB && dd < 3.6 && b.lit < 0.5) { b.state = 'drop'; b.t = 0.45; X.noiseBurst(1800, 3, 'bandpass', 0.4, 0.4, 0); X.bump(0.6); g.rotation.set(0, 0, 0); } return; }
    if (b.state === 'drop') { b.t -= dt; g.position.y = Math.max(flo, g.position.y - 9 * dt); g.rotation.x = 0; if (b.t <= 0) { b.state = 'hunt'; b.cd = 0; X.noiseBurst(180, 2, 'lowpass', 0.3, 0.6, X.pan(g.position.x - P.x, g.position.z - P.z)); } return; }
    if (b.state === 'retreat') { b.t -= dt; const tx = cx + (b.ox || 0), tz = cz + (b.oz || 0); move(b, tx, tz, 5, dt, 0.4); face(b); g.position.y += (cy - g.position.y) * Math.min(1, dt * 2); if (Math.hypot(g.position.x - tx, g.position.z - tz) < 0.6 && g.position.y > cy - 0.3) { b.state = 'nest'; b.lit = 0; } return; }
    if (b.state === 'leave') { b.t -= dt; b.state = b.t <= 0 ? 'retreat' : 'leave'; move(b, g.position.x - (P.x - g.position.x), g.position.z - (P.z - g.position.z), 5, dt, 0.4); face(b); return; }
    // охота внутри здания и рядом
    g.position.y += (flo - g.position.y) * Math.min(1, dt * 8); g.rotation.set(0, 0, 0); const q = pOf(g.position.x, g.position.z);
    if (b.lit > 1.1) { b.state = 'retreat'; b.t = 0; b.lit = 0; X.noiseBurst(2600, 2, 'highpass', 0.5, 0.5, X.pan(q.dx, q.dz)); X.setBatt(Math.max(0, X.batt() - 4)); return; }
    if (Math.hypot(P.x - cx, P.z - cz) > bl.r + 9 || X.hid()) { b.away = (b.away || 0) + dt; if (b.away > 6) { b.state = 'retreat'; b.away = 0; } } else b.away = 0;
    b.cd -= dt; let sp = 4.4; if (b.state === 'lunge') { sp = 10.5; b.t -= dt; if (b.t <= 0) b.state = 'hunt'; } else if (b.cd <= 0 && q.d < 5.5 && !lt && !inCab(P.x, P.z)) { b.state = 'lunge'; b.t = 0.7; b.cd = 3.2; X.noiseBurst(1400, 2, 'bandpass', 0.35, 0.5, X.pan(-q.dx, -q.dz)); } if (lt) sp = 1.2;
    move(b, P.x, P.z, sp, dt, 0.45); face(b); if (q.d < 1.1 && !lt) hurt(b);
    if (b.tick <= 0) { b.tick = 0.22; if (q.d < 30) noiseAt(b, 0.4, 2600 + Math.random() * 800, 4, 'bandpass', 0.06); }
  },
  hound(b, dt, g, d) {
    const u = g.userData, q = pOf(g.position.x, g.position.z), inH = inCab(P.x, P.z), moving = Math.hypot(P.x - (b.lpx || P.x), P.z - (b.lpz || P.z)) / Math.max(dt, 0.001) > 1.2; b.lpx = P.x; b.lpz = P.z; b.ph += dt * (b.sp || 0) * 1.6;
    swing(u.L, b.ph, 0.7); u.jaw.rotation.x = b.state === 'rush' ? 0.5 + Math.sin(b.ph * 3) * 0.2 : 0.1; u.head.rotation.z = Math.sin(b.ph * 0.5) * 0.05; u.tail.forEach((s, i) => { s.position.x = Math.sin(b.ph * 0.6 - i * 0.5) * 0.03 * (i + 1); }); u.body.position.y = 0.9 + Math.abs(Math.sin(b.ph)) * 0.05;
    b.tick = (b.tick || 0) - dt; b.cd = (b.cd || 0) - dt; b.hw = (b.hw || rnd(12, 24)) - dt;
    if (b.hw <= 0 && b.state !== 'leave') { b.hw = rnd(28, 55); howl(b); }
    const dc = decoys()[0], fire = fireNear(P.x, P.z, 13) || fireNear(g.position.x, g.position.z, 11);
    for (const n of X.noises()) if (n.t > b.nT) { const nd = Math.hypot(n.x - g.position.x, n.z - g.position.z); if (nd < n.r * 2.2 && b.state !== 'rush' && b.state !== 'leave' && b.state !== 'decoy' && !inCab(n.x, n.z)) { b.goal = { x: n.x, z: n.z }; b.state = 'investigate'; b.t = 10; } } b.nT = X.tt();
    let tx = P.x, tz = P.z; b.sp = 0;
    if (b.state === 'leave') { b.t -= dt; b.sp = 7; move(b, g.position.x - q.dx, g.position.z - q.dz, 7, dt); if (b.t <= 0 && q.d > 55) b.dead = true; face(b); return; }
    if (dc && b.state !== 'decoy' && Math.hypot(dc.x - g.position.x, dc.z - g.position.z) < 90) { b.state = 'decoy'; b.t = 9; b.goal = { x: dc.x, z: dc.z }; }
    if (b.state === 'decoy') { b.t -= dt; const gd = Math.hypot(g.position.x - b.goal.x, g.position.z - b.goal.z); b.sp = gd > 2.5 ? 9 : 0; if (gd > 2.5) move(b, b.goal.x, b.goal.z, 9, dt); face(b); if (b.sp === 0 && b.tick <= 0) { b.tick = 1.1; noiseAt(b, 0.5, 220, 2, 'lowpass', 0.4); } if (b.t <= 0 || !dc) { b.state = 'prowl'; } return; }
    if (fire && q.d < 28) { b.state = 'circle'; } else if (b.state === 'circle') b.state = 'prowl';
    if (b.state === 'circle') { const a = Math.atan2(g.position.x - P.x, g.position.z - P.z) + dt * 0.7; tx = P.x + Math.sin(a) * 12; tz = P.z + Math.cos(a) * 12; b.sp = 4.5; move(b, tx, tz, 4.5, dt); face(b); if (b.tick <= 0) { b.tick = 1.8; noiseAt(b, 0.5, 160, 3, 'lowpass', 0.5); } b.life -= dt * 1.5; return; }
    if (inH) { b.state = 'door'; const dx = 0, dz = 8.2; b.sp = Math.hypot(g.position.x - dx, g.position.z - dz) > 2 ? 8 : 0; if (b.sp) move(b, dx, dz, 8, dt); face(b); if (b.tick <= 0 && !b.sp) { b.tick = rnd(1.4, 2.6); X.noiseEvent(0, 5.8, 10); X.noiseBurst(300, 2, 'bandpass', 0.5, 0.45, 0); } b.t = (b.t || 0) + dt; if (b.t > 22) { b.state = 'leave'; b.t = 8; } return; } else if (b.state === 'door') { b.state = 'prowl'; b.t = 0; }
    if (X.hid()) { b.hs = (b.hs || 0) + (q.d < 2.5 ? dt : 0); if (b.hs > 3.2) { hurt(b); b.hs = 0; } b.state = q.d < 14 ? 'sniff' : 'prowl'; if (b.state === 'sniff') { b.sp = 1.5; move(b, P.x, P.z, 1.5, dt); face(b); return; } }
    const sees = q.d < 26 && X.los(g.position.x, g.position.z, P.x, P.z) && !X.hid();
    if (b.state === 'investigate') { b.t -= dt; b.sp = 6.2; move(b, b.goal.x, b.goal.z, 6.2, dt); if (Math.hypot(g.position.x - b.goal.x, g.position.z - b.goal.z) < 2.5 || b.t <= 0) { b.state = 'track'; b.t = 18; } if (sees && (moving || q.d < 14)) b.state = 'rush'; face(b); return; }
    if (sees && (moving || q.d < 12)) { if (b.state !== 'rush') { b.state = 'rush'; howl(b, true); X.bump(0.5); } }
    else if (b.state === 'rush' && (!sees || q.d > 36)) { b.state = 'track'; b.t = 18; }
    if (b.state === 'rush') { b.sp = 9.6; move(b, P.x, P.z, 9.6, dt, 0.55); face(b); if (q.d < 1.3) hurt(b); if (b.tick <= 0) { b.tick = 0.3; noiseAt(b, 0.5, 180, 1, 'lowpass', 0.12); } return; }
    if (b.state === 'track' || b.state === 'prowl') {
      // нюх: идёт по следу игрока
      let tp = null; for (let i = 0; i < trail.length; i++) { if (X.tt() - trail[i].t < 9 && Math.hypot(trail[i].x - g.position.x, trail[i].z - g.position.z) > 3) { tp = trail[i]; break; } }
      if (b.state === 'track' && tp) { b.t -= dt; b.sp = 5.6; move(b, tp.x, tp.z, 5.6, dt); } else { const a = Math.atan2(g.position.x - P.x, g.position.z - P.z) + dt * 0.18; const r = cl(q.d, 36, 60); tx = P.x + Math.sin(a) * r; tz = P.z + Math.cos(a) * r; b.sp = 3.6; move(b, tx, tz, 3.6, dt); if (b.state === 'track' && b.t <= 0) b.state = 'prowl'; if (b.state === 'prowl' && q.d < 40 && moving && !inH) { b.pt = (b.pt || 0) + dt; if (b.pt > 8) { b.state = 'track'; b.t = 20; b.pt = 0; } } }
      face(b); if (b.tick <= 0) { b.tick = rnd(1.8, 3.5); if (q.d < 50) noiseAt(b, 0.35, 120, 2, 'lowpass', 0.35); }
    }
  },
  weeper(b, dt, g, d) {
    const u = g.userData, q = pOf(g.position.x, g.position.z), seen = viewDot(g.position.x, g.position.z) > 0.5 && q.d < 120 && X.los(P.x, P.z, g.position.x, g.position.z) && !X.hid(); b.tick = (b.tick || 0) - dt; b.ph += dt;
    const pose = seen ? 1 : 0; u.arms.forEach(a => { a.sh.rotation.x += ((-2.3) - a.sh.rotation.x) * Math.min(1, dt * 6); a.sh.rotation.z += ((-a.s * 0.15) - a.sh.rotation.z) * Math.min(1, dt * 6); a.el.rotation.x += ((-1.8) - a.el.rotation.x) * Math.min(1, dt * 6); }); u.head.rotation.x = 0.35 + Math.sin(b.ph * 4) * 0.03 * pose; g.position.y += 0; u.halo.material.opacity = 0.18 + Math.sin(b.ph * 2) * 0.05;
    if (b.state === 'leave') { b.t -= dt; if (!seen) move(b, g.position.x - q.dx, g.position.z - q.dz, 8, dt); if (b.t <= 0 && q.d > 50) b.dead = true; return; }
    if (b.state === 'reveal') { b.t -= dt; u.face.visible = true; u.arms.forEach(a => { a.sh.rotation.x = -0.4; a.el.rotation.x = -0.2; a.sh.rotation.z = -a.s * 0.9; }); g.position.x += 0; if (b.t <= 0) { b.state = 'leave'; b.t = 8; } return; }
    // сидит, пока на неё смотрят; двигается, когда отвернулся
    const near = q.d < 20; if (b.tick <= 0) { b.tick = seen ? 3.2 : 1.9; if (q.d < 70) noiseAt(b, (seen ? 0.12 : 0.28) + (near ? 0.12 : 0), 420 + Math.random() * 160, 8, 'bandpass', 0.7); if (near && !seen) X.bump(0.3); }
    const insideH = inCab(P.x, P.z); b.gone = (b.gone || 0);
    if (!seen) { const sp = q.d > 40 ? 9 : 6.8; if (insideH) { const dd = Math.hypot(g.position.x, g.position.z); if (dd < 9.5) { b.gone += dt; } else move(b, P.x, P.z, sp, dt, 0.5); if (b.gone > 28) { b.state = 'leave'; b.t = 8; } } else move(b, P.x, P.z, sp, dt, 0.5); b.fx = -q.ux; b.fz = -q.uz; face(b); GFX.flicker = Math.max(GFX.flicker || 0, cl(1 - q.d / 24, 0, 0.7)); if (q.d < 2.1 && !insideH) { b.state = 'reveal'; b.t = 0.9; X.noiseBurst(3000, 1, 'highpass', 0.8, 0.8, 0); hurt(b); } }
    else { b.fx = -q.ux; b.fz = -q.uz; face(b); b.gone = 0; if (q.d < 7) { b.look = (b.look || 0) + dt; } }
  },
  leech(b, dt, g, d) {
    const u = g.userData, q = pOf(g.position.x, g.position.z); b.ph += dt; b.tick = (b.tick || 0) - dt; const fl = X.flash();
    u.body.position.y = 1.5 + Math.sin(b.ph * 1.3) * 0.12; u.arms.forEach((a, i) => { a.sh.rotation.x = Math.sin(b.ph * 1.7 + i) * 0.35; a.kn.rotation.x = Math.sin(b.ph * 2.1 + i * 1.7) * 0.4; }); u.cl.forEach((c, i) => { c.rotation.z = Math.sin(b.ph * 2 + i) * 0.15; c.rotation.x = Math.sin(b.ph * 1.5 + i * 2) * 0.12; }); u.tend.forEach((t, i) => { t.rotation.x = Math.sin(b.ph * 2.4 + i) * 0.35; t.rotation.z = Math.cos(b.ph * 1.9 + i * 1.3) * 0.35; }); u.glow.material.opacity = 0.4 + Math.sin(b.ph * 3) * 0.12; u.head.rotation.z = Math.sin(b.ph * 0.8) * 0.15;
    const flare = fireNear(g.position.x, g.position.z, 14) || (X.nearFire(g.position.x, g.position.z) && q.d < 60);
    if (flare && b.state !== 'leave') { b.state = 'leave'; b.t = 20; X.noiseBurst(2400, 2, 'highpass', 0.9, 0.5, X.pan(q.dx, q.dz)); }
    if (b.state === 'leave') { b.t -= dt; move(b, g.position.x + q.ux * 5, g.position.z + q.uz * 5, 5.5, dt, 0.5); face(b); b.noColl = false; if (b.t <= 0 && q.d > 55) b.dead = true; return; }
    // цель: самый яркий источник света
    let tx = null, tz = null, w = 0; const cand = [];
    if (fl) cand.push({ x: P.x, z: P.z, w: 3.2 }); for (const bl of X.built()) if (bl.on) cand.push({ x: bl.x, z: bl.z, w: 1.1 }); if (X.power() && X.night() > 0.5) cand.push({ x: 0, z: 0, w: 1.4 }); for (const l of lit()) if (l.k === 'lantern') cand.push({ x: l.x, z: l.z, w: 1.8 });
    for (const c of cand) { const dd = Math.hypot(c.x - g.position.x, c.z - g.position.z), s = c.w / (1 + dd / 40); if (dd < 140 && s > w) { w = s; tx = c.x; tz = c.z; } }
    const dark = !fl && !(X.power() && inCab(P.x, P.z)); const still = !Math.hypot(P.x - (b.lpx || P.x), P.z - (b.lpz || P.z)) / Math.max(dt, 0.001) > 1;
    b.lpx = P.x; b.lpz = P.z;
    if (tx === null) { b.idle = (b.idle || 0) + dt; if (b.idle > 14) { b.state = 'leave'; b.t = 6; } move(b, g.position.x + Math.sin(b.ph * 0.2) * 3, g.position.z + Math.cos(b.ph * 0.17) * 3, 1.4, dt, 0.5); face(b); return; } b.idle = 0;
    const sp = (fl && q.d < 40) ? 5.4 : 3.3; if (q.d > 4.5 || tx !== P.x) move(b, tx, tz, sp, dt, 0.5); b.fx = -q.ux; b.fz = -q.uz; face(b);
    if (q.d < 17) {
      GFX.flicker = Math.max(GFX.flicker || 0, 0.8); if (fl) { X.setBatt(Math.max(0, X.batt() - 9 * dt)); b.fd = (b.fd || 0) + dt; if (b.fd > 3) { X.setFlash(false); b.fd = 0; b.sup = 4; X.noiseBurst(90, 2, 'lowpass', 0.4, 0.5, 0); } }
      if (b.sup > 0) { b.sup -= dt; X.setFlash(false); } if (X.power() && Math.hypot(g.position.x, g.position.z) < 20 && !blackoutOnce) { X.startBlackout(); blackoutOnce = true; X.noiseEvent(P.x, P.z, 40); }
      X.bump(0.25 + 0.4 * (1 - q.d / 17));
    }
    if (q.d < 4.2 && !X.hid()) { b.feed = (b.feed || 0) + dt; X.setStam(Math.max(0, X.stam() - 25 * dt)); X.bump(0.7); if (b.tick <= 0) { b.tick = 0.9; X.beep(48, 0.3, 0.3); } if (b.feed > 3.5) { b.feed = 0; hurt(b); } } else b.feed = Math.max(0, (b.feed || 0) - dt);
    if (b.tick <= 0) { b.tick = rnd(2.5, 4.5); if (q.d < 60) noiseAt(b, 0.3, 70, 3, 'lowpass', 0.8); }
    if (X.hid() && q.d < 5) b.state = 'leave', b.t = 6;
  },
};
function howl(b, short) {
  const q = pOf(b.g.position.x, b.g.position.z), pan = X.pan(q.dx, q.dz), vol = 0.45 * (1 - Math.min(0.85, q.d / 140)), n = short ? 4 : 9;
  for (let i = 0; i < n; i++) setTimeout(() => { X.beep(short ? 380 - i * 20 : 300 + Math.sin(i * 0.7) * 90 - i * 9, 0.14, vol * 0.5); if (i % 2 === 0) X.noiseBurst(520 + i * 20, 4, 'bandpass', 0.2, vol * 0.6, pan); }, i * 120);
  if (!short) X.bump(0.25);
}
// =================== РЕЖИССЁР ===================

// =================== ДЕТАЛИ МОДЕЛЕЙ: свечение глаз, кости, лохмотья, слюна, дыхание ===================
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const GS = (col, size, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; };
const ragM = () => new THREE.MeshStandardMaterial({ color: 0x2a1614, roughness: 1, side: THREE.DoubleSide });
function embHound(g) {
  const u = g.userData, head = u.head, body = u.body, sk = M(0x3a3a40), bn = M(0xe0d6bc), dk = M(0x120f0f), wet = M(0x6a2a24, { roughness: 0.4 });
  u.eyeG = []; for (const s of [-1, 1]) { const e = GS(0xff8a20, 0.3, 0.9); e.position.set(s * 0.075, 0.07, 0.15); head.add(e); u.eyeG.push(e); }
  for (let k = 0; k < 6; k++) add(u.jaw, cyl(0.004, 0.002, 0.12 + (k % 3) * 0.07, 4), M(0xddddcc, { transparent: true, opacity: 0.5 }), -0.05 + k * 0.02, -0.1 - (k % 3) * 0.03, 0.08 + k * 0.035);
  for (const s of [-1, 1]) { add(body, cone(0.05, 0.24, 5), bn, s * 0.2, 0.3, 0.22, -0.5, 0, s * 0.35); add(body, cone(0.045, 0.2, 5), bn, s * 0.2, 0.26, -0.5, -0.9, 0, s * 0.3); add(body, sph(0.17, 8, 6), sk, s * 0.2, -0.04, 0.5).scale.set(0.8, 1.1, 1.2); add(body, sph(0.19, 8, 6), sk, s * 0.2, -0.02, -0.5).scale.set(0.85, 1.2, 1.3); add(body, sph(0.05, 6, 5), wet, s * 0.26, 0.04, 0.12).scale.set(1, 1.6, 1.6); }
  for (let i = 0; i < 16; i++) { const a = i / 15; add(body, cone(0.02 + (i % 3) * 0.008, 0.18 + (i % 4) * 0.05, 4), dk, (i % 2 ? 1 : -1) * 0.06, 0.34 + Math.sin(a * 3) * 0.1, 0.82 - a * 0.5, -0.5 - a * 0.4, 0, (i % 2 ? 1 : -1) * 0.5); }
  u.flaps = []; for (let i = 0; i < 7; i++) { const f = add(body, bxg(0.1, 0.24, 0.012), ragM(), (i % 2 ? 1 : -1) * 0.27, -0.12, 0.45 - i * 0.14); f.geometry.translate(0, -0.12, 0); f.rotation.z = (i % 2 ? 1 : -1) * 0.5; u.flaps.push(f); }
  for (const s of [-1, 1]) add(head, cone(0.012, 0.11, 4), bn, s * 0.06, -0.075, 0.33, Math.PI, 0, 0);
  u.fx = (dt, d, b) => { const t = performance.now() / 1000, near = d < 14 ? 1 : 0.55; u.eyeG.forEach((e, k) => { e.material.opacity = (0.55 + 0.35 * Math.sin(t * 7 + k * 2)) * near; }); body.scale.y = 1 + Math.sin(t * (b.state === 'hunt' || b.state === 'lunge' ? 11 : 2.2)) * 0.03; u.flaps.forEach((f, i) => { f.rotation.x = Math.sin(t * 5 + i) * 0.25; }); };
}
function embCrawler(g) {
  const u = g.userData, head = u.head, body = u.body, sk = M(0x8c8474), bn = M(0xd6cdb0), dk = M(0x16110d);
  for (const [x, z, a] of [[-0.2, 0.0, 1], [0.2, 0.0, 0], [-0.2, -0.2, 0], [0.2, -0.2, 1]]) { const l = limb(body, x, -0.02, z, 0.5, 0.6, 0.032, sk, true); l.sh.rotation.z = (x < 0 ? 1 : -1) * 1.15; l.kn.rotation.z = (x < 0 ? -1 : 1) * 0.9; l.ph = a; l.side = x < 0 ? -1 : 1; u.L.push(l); }
  for (const s of [-1, 1]) { add(head, cone(0.022, 0.3, 5), bn, s * 0.09, -0.02, 0.24, 1.2, 0, s * 0.5); add(head, cone(0.012, 0.18, 4), dk, s * 0.14, 0.02, 0.28, 1.3, 0, s * 0.9); }
  for (let i = 0; i < 9; i++) add(body, cone(0.03, 0.16 + (i % 3) * 0.05, 4), dk, (i % 2 ? 1 : -1) * 0.02, 0.27, -0.55 + i * 0.13, -0.3, 0, 0);
  u.eyeG = [GS(0xff2a1a, 0.55, 0.85)]; u.eyeG[0].position.set(0, 0.08, 0.2); head.add(u.eyeG[0]);
  for (let i = 0; i < 4; i++) add(body, sph(0.05 + i * 0.01, 6, 5), M(0x6a2a24, { roughness: 0.35 }), (i % 2 ? 1 : -1) * 0.2, 0.12, -0.35 + i * 0.22);
  u.fx = (dt, d, b) => { const t = performance.now() / 1000; u.eyeG[0].material.opacity = 0.5 + 0.4 * Math.sin(t * 9); head.rotation.z = Math.sin(t * 13) * 0.04 * (d < 12 ? 1 : 0.3); };
}
function embWeeper(g) {
  const u = g.userData, dk = M(0x1a1c20), dress = M(0xb8b4aa, { roughness: 1, emissive: 0x2a3a4a, emissiveIntensity: 0.35 });
  u.halo.material.map = glowTex;
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; add(g, cone(0.045, 0.3 + (i % 4) * 0.08, 4), dress, Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55, Math.PI, 0, 0); }
  for (let i = 0; i < 7; i++) add(u.head, bxg(0.004, 0.05 + (i % 3) * 0.04, 0.004), dk, -0.06 + i * 0.02, 0.1 + (i % 2) * 0.05, 0.1, 0, 0, (i - 3) * 0.2);
  for (const s of [-1, 1]) { const t = add(u.face, bxg(0.008, 0.22, 0.006), new THREE.MeshBasicMaterial({ color: 0x7ab8ff }), s * 0.05, -0.1, 0.11); t.geometry.translate(0, -0.05, 0); }
  u.eyeG = [GS(0x9ac8ff, 0.5, 0.5)]; u.eyeG[0].position.set(0, 0.0, 0.2); u.head.add(u.eyeG[0]);
  u.fx = (dt, d) => { const t = performance.now() / 1000; u.halo.material.opacity = 0.16 + 0.1 * Math.sin(t * 3.1) + (d < 18 ? 0.12 : 0); if (d < 20) u.head.rotation.z = Math.sin(t * 17) * 0.06; };
}
function embLeech(g) {
  const u = g.userData, blk = M(0x050507, { roughness: 1 });
  u.glow.material.map = glowTex; u.glow.scale.set(1.1, 1.1, 1);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.283, t = new THREE.Group(); t.position.set(Math.cos(a) * 0.12, -0.4, Math.sin(a) * 0.12); u.body.add(t); add(t, cyl(0.016, 0.004, 1.5, 4), blk, 0, -0.75, 0); u.tend.push(t); }
  for (const l of u.arms) for (let f = 0; f < 4; f++) add(l.kn, cyl(0.012, 0.004, 0.4, 4), blk, (f - 1.5) * 0.03, -0.95 - 0.2, 0.0, 0.2 * (f - 1.5), 0, (f - 1.5) * 0.12);
  for (let i = 0; i < 3; i++) add(u.body, bxg(0.03, 0.008, 0.008), B(0xff5a1a), 0, 1.12 + i * 0.07, 0.15);
  u.fx = (dt, d) => { const t = performance.now() / 1000; u.glow.material.opacity = 0.35 + 0.25 * Math.sin(t * 4); };
}
const EMB = { hound: embHound, crawler: embCrawler, weeper: embWeeper, leech: embLeech };
const KINDS = { crawler: () => { const g = mkCrawler(); EMB.crawler(g); return g; }, hound: () => { const g = mkHound(); EMB.hound(g); return g; }, weeper: () => { const g = mkWeeper(); EMB.weeper(g); return g; }, leech: () => { const g = mkLeech(); EMB.leech(g); return g; } };
function ringSpot(rmin, rmax, behind) { camera.getWorldDirection(fw); const base = Math.atan2(fw.x, fw.z); for (let i = 0; i < 24; i++) { const a = behind ? base + Math.PI + rnd(-1.0, 1.0) : rnd(0, 6.283), r = rnd(rmin, rmax), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (GFX.surface(x, z) === 'water' || X.hgt(x, z) < -0.5 || X.built().some(b => Math.hypot(x - b.x, z - b.z) < b.r + 3) || inCab(x, z)) continue; return [x, z]; } return null; }
function spawn(kind) {
  const mk = KINDS[kind]; if (!mk) return null; const g = mk(); g.scale.setScalar(kind === 'leech' ? 1 : 1);
  const b = { kind, g, state: 'prowl', t: 0, ph: 0, fx: 0, fz: 1, life: rnd(90, 150), nT: X.tt(), lit: 0, cd: 0, noColl: false };
  if (kind === 'crawler') { const cand = X.built().filter(bl => Math.hypot(P.x - bl.x, P.z - bl.z) < 60).sort((a, c) => Math.hypot(P.x - a.x, P.z - a.z) - Math.hypot(P.x - c.x, P.z - c.z)); const bl = cand[0]; if (!bl) return null; b.bld = bl; b.state = 'nest'; b.ox = rnd(-bl.w / 4, bl.w / 4); b.oz = rnd(-bl.d / 4, bl.d / 4); b.life = 200; g.position.set(bl.x + b.ox, bl.g.position.y + 2.55, bl.z + b.oz); g.rotation.x = Math.PI; }
  else { const s = ringSpot(kind === 'weeper' ? 42 : kind === 'hound' ? 52 : 48, kind === 'weeper' ? 56 : 68, kind !== 'hound'); if (!s) return null; place(b, s[0], s[1]); b.state = kind === 'hound' ? 'prowl' : kind === 'weeper' ? 'stalk' : 'drift'; if (kind === 'hound') { b.hw = rnd(2, 6); } }
  scene.add(g); list.push(b); return b;
}
function profile() {
  const inB = X.built().find(bl => Math.hypot(P.x - bl.x, P.z - bl.z) < bl.r + 3 && !inCab(P.x, P.z)), h = home(), out = !inCab(P.x, P.z) && !inB, fl = X.flash(), pw = X.power() && inCab(P.x, P.z);
  let noisy = 0; for (const n of X.noises()) if (X.tt() - n.t < 20) noisy += n.r; const w = { crawler: 0, hound: 0, weeper: 0, leech: 0 };
  if (X.built().some(bl => Math.hypot(P.x - bl.x, P.z - bl.z) < 45) && (inB || !inCab(P.x, P.z))) w.crawler = inB ? 3.2 : 1.2;
  if (out && h > 22) w.hound = 1.6 + Math.min(2.5, noisy / 120); if (inCab(P.x, P.z) && noisy > 80) w.hound = 1.8;
  if (out && h > 18 && X.night() > 0.6) w.weeper = 2.0 + (h > 70 ? 0.8 : 0);
  if (fl || pw || X.built().some(bl => bl.on && Math.hypot(P.x - bl.x, P.z - bl.z) < 60)) w.leech = 1.2 + (fl ? 1.6 : 0) + (pw ? 0.6 : 0);
  return w;
}
function director(dt) {
  const night = X.night(); if (night < 0.45 || X.dead()) { if (night < 0.3 || X.dead()) { for (const b of list) { scene.remove(b.g); } list.length = 0; blackoutOnce = false; } dirCd = Math.max(dirCd, 40); return; }
  dirCd -= dt; leaveCd -= dt; if (dirCd > 0 || list.length >= 1 || X.hid()) return; const m = X.main();
  if (m && ['chase', 'house', 'intrude', 'peek'].includes(m.state)) { dirCd = 12; return; }
  const w = profile(), keys = Object.keys(w).filter(k => w[k] > 0); if (!keys.length) { dirCd = 15; return; }
  let tot = 0; for (const k of keys) tot += w[k]; let r = Math.random() * tot, kind = keys[0]; for (const k of keys) { r -= w[k]; if (r <= 0) { kind = k; break; } }
  if (kind === (X.lastKind || '') && keys.length > 1 && Math.random() < 0.6) kind = keys.find(k => k !== kind) || kind;
  const b = spawn(kind); if (b) X.lastKind = kind; const day = X.day(); dirCd = Math.max(35, rnd(70, 125) - day * 4) * (X.greed() > 0.5 ? 0.8 : 1);
}
function step(dt, moving) {
  const night = X.night(); trT -= dt; if (trT <= 0) { trT = 0.5; trail.push({ x: P.x, z: P.z, t: X.tt() }); if (trail.length > 60) trail.shift(); }
  if (wounded > 0) wounded -= dt; if (X.dead()) { for (const b of list) scene.remove(b.g); list.length = 0; return; }
  director(dt);
  for (let i = list.length - 1; i >= 0; i--) { const b = list[i], g = b.g, d = Math.hypot(g.position.x - P.x, g.position.z - P.z); b.life -= dt; try { upd[b.kind](b, dt, g, d); } catch (e) { b.dead = true; }
    if (b.life <= 0 && b.state !== 'leave' && b.kind !== 'crawler') { b.state = 'leave'; b.t = 8; } if (b.kind === 'crawler' && b.life <= 0 && b.state === 'nest') b.dead = true;
    if (g.userData.fx) { try { g.userData.fx(dt, d, b); } catch (e) {} }
    { const dx = g.position.x - P.x, dz = g.position.z - P.z, dd = Math.hypot(dx, dz), mn = b.kind === 'weeper' ? 0.9 : 1.05; if (dd < mn && Math.abs(g.position.y - P.y) < 1.7 && b.state !== 'nest') { const k = mn / (dd || 0.001); if (dd < 0.001) g.position.x += mn; else { g.position.x = P.x + dx * k; g.position.z = P.z + dz * k; } } }
    g.visible = d < 150; if (b.dead || (night < 0.25 && b.kind !== 'crawler') || d > 190) { scene.remove(g); list.splice(i, 1); } }
}
const u0 = EXTRA.update; EXTRA.update = function (dt, p, moving, api) { if (u0) u0.apply(this, arguments); try { step(dt, moving); } catch (e) {} };
window.BEASTS = { models: KINDS, list: () => list, force: k => spawn(k), trail: () => trail, wounded: () => wounded, kinds: () => Object.keys(KINDS) };
};
