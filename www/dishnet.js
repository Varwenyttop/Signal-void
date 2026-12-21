// Сеть тарелок: станции с антеннами разбросаны по карте, время от времени ломаются.
// Если неисправны 2 и больше — сканер, фильтр и декодер недоступны, пока не починишь тарелку.
window.DISHNET_INIT = function (E) {
  const THREE = E.THREE, scene = E.scene, GFX = E.GFX, EXTRA = E.EXTRA, P = E.P, hgt = GFX.hgt, N = 5;
  // ---------- состояние ----------
  const VO = ['Станция номер один не отвечает.', 'Станция номер два не отвечает.', 'Станция номер три не отвечает.', 'Станция номер четыре не отвечает.', 'Станция номер пять не отвечает.', 'Станция номер один на связи.', 'Станция номер два на связи.', 'Станция номер три на связи.', 'Станция номер четыре на связи.', 'Станция номер пять на связи.', 'Связь потеряна. Приём сигнала невозможен.', 'Связь восстановлена. Сигнал разблокирован.'];
  const say = k => { try { if (window.VOICE) VOICE.play('dn' + k, 0.8); } catch (e) {} };
  const D = () => { const s = E.getSave(); const d = s.dishes = s.dishes || {}; if (!Array.isArray(d.ok) || d.ok.length !== N) d.ok = Array(N).fill(true); if (typeof d.next !== 'number') d.next = 140 + Math.random() * 80; d.fixed = d.fixed || 0; return d; };
  const brokenN = () => D().ok.filter(v => !v).length;
  const blocked = () => brokenN() >= 2;
  // ---------- геокит ----------
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  function Kit() {
    const L = [];
    const put = (g, p, r, color) => { tmpE.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0); tmpQ.setFromEuler(tmpE); tmpP.set(p[0], p[1], p[2]); tmpM.compose(tmpP, tmpQ, one); g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(tmpM); g.userData.col = new THREE.Color(color); L.push(g); };
    const box = (w, h, d, p, color, r) => put(new THREE.BoxGeometry(w, h, d), p, r, color);
    const strut = (a, b, t, color) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); if (l < 1e-4) return; const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), e = new THREE.Euler().setFromQuaternion(q); put(new THREE.BoxGeometry(t, l, t), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], color); };
    const build = () => {
      let n = 0; for (const g of L) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3); let o = 0;
      for (const g of L) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); const cc = g.userData.col, k = 0.93 + Math.random() * 0.09; for (let i = 0; i < c; i++) { col[(o + i) * 3] = cc.r * k; col[(o + i) * 3 + 1] = cc.g * k; col[(o + i) * 3 + 2] = cc.b * k; } o += c; }
      const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setAttribute('color', new THREE.BufferAttribute(col, 3)); return r;
    };
    return { box, strut, put, build };
  }
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.3 });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const mkSpr = (col, s, parent) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.set(s, s, 1); (parent || scene).add(m); return m; };
  const signTex = t => { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#d8d24a'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#222'; g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 26); return new THREE.CanvasTexture(c); };
  // ---------- выбор мест ----------
  const base = [[0.35, 105], [1.55, 150], [2.75, 205], [3.95, 140], [5.2, 180]], spots = [];
  const okSpot = (x, z) => { const y = hgt(x, z); if (y < 0.5) return false; for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, -4]]) if (Math.abs(hgt(x + dx, z + dz) - y) > 1.0) return false; if (EXTRA.blocked && EXTRA.blocked(x, z)) return false; if (Math.hypot(x + 32, z + 12) < 45 || Math.hypot(x - 16, z + 12) < 40) return false; for (const s of spots) if (Math.hypot(x - s.x, z - s.z) < 70) return false; return true; };
  for (let i = 0; i < N; i++) {
    let found = null;
    for (let k = 0; k < 120 && !found; k++) { const a = base[i][0] + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.04, r = base[i][1] + (k % 7) * 6, x = Math.sin(a) * r, z = -Math.cos(a) * r; if (okSpot(x, z)) found = { x, z }; }
    if (!found) { const a = base[i][0], r = base[i][1]; found = { x: Math.sin(a) * r, z: -Math.cos(a) * r }; }
    spots.push(found);
  }
  // ---------- постройка станции ----------
  const stations = [];
  function build(i, sp) {
    const x = sp.x, z = sp.z, gy = hgt(x, z), rot = Math.round(Math.atan2(-x, -z) / 1.5708) * 1.5708, cs = Math.cos(rot), sn = Math.sin(rot);
    const W = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const G = new THREE.Group(); G.position.set(x, gy, z); G.rotation.y = rot; scene.add(G);
    const K = Kit(), C1 = 0x93968f, C2 = 0x6f716d, DK = 0x2a2d31;
    K.box(4.8, 1.7, 3.9, [0, -0.7, 0], C2); K.box(4.8, 0.5, 1.0, [0, -0.1, 2.45], C2); K.box(4.2, 2.6, 3.2, [0, 1.45, 0], C1);
    K.box(4.6, 0.2, 3.6, [0, 2.85, 0], 0x5d6166);
    for (const sz of [-1.75, 1.75]) K.box(4.6, 0.25, 0.1, [0, 3.07, sz], 0x6d7176); for (const sx of [-2.25, 2.25]) K.box(0.1, 0.25, 3.6, [sx, 3.07, 0], 0x6d7176);
    for (const rx of [-1.9, -0.2, 1.5, 2.0]) K.box(0.08, 2.6, 0.06, [rx, 1.45, 1.63], 0x7d807a);
    K.box(1.15, 2.1, 0.06, [-1.0, 1.2, 1.62], DK); K.box(1.0, 2.0, 0.08, [-1.0, 1.15, 1.65], 0x3a4a3e); K.box(0.06, 0.2, 0.06, [-0.65, 1.1, 1.72], 0xb0b4b8);
    K.box(0.95, 0.6, 0.05, [0.9, 1.85, 1.62], DK); K.box(0.82, 0.48, 0.04, [0.9, 1.85, 1.65], 0x141b21); for (let b = -1; b <= 1; b++) K.box(0.03, 0.5, 0.05, [0.9 + b * 0.26, 1.85, 1.69], 0x5a5f64);
    K.box(0.22, 0.12, 0.16, [-1.0, 2.62, 1.72], DK);
    // шкаф управления
    K.box(1.0, 0.12, 0.6, [1.55, 0.21, 2.25], C1); K.box(0.9, 1.4, 0.5, [1.55, 0.97, 2.25], 0x4b5258); K.box(0.94, 0.06, 0.54, [1.55, 1.7, 2.25], 0x3a4045);
    K.box(0.06, 0.06, 0.55, [1.55, 2.2, 1.95], 0x15171a); K.strut([1.55, 1.7, 2.0], [1.55, 2.55, 1.66], 0.06, 0x15171a);
    // генератор, аккумуляторы, солнечные панели
    K.box(0.9, 0.7, 0.6, [-1.6, 0.5, -2.25], 0x4a5a3a); K.box(0.5, 0.5, 0.5, [-0.6, 0.4, -2.25], 0x3a3f44);
    K.box(2.2, 0.05, 1.2, [0.9, 1.0, -2.6], 0x1a2a4a, [-0.6, 0, 0]); K.box(0.06, 0.9, 0.06, [-0.1, 0.55, -2.35], 0x6a6f74); K.box(0.06, 0.9, 0.06, [1.9, 0.55, -2.35], 0x6a6f74);
    // мачта
    const mx = 3.7, mz = -0.5, hw = y => 0.78 + (0.28 - 0.78) * (y - 0.15) / 7.85;
    K.box(2.2, 0.4, 2.2, [mx, -0.05, mz], C2);
    const cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const c of cn) K.strut([mx + c[0] * hw(0.15), 0.15, mz + c[1] * hw(0.15)], [mx + c[0] * hw(8), 8, mz + c[1] * hw(8)], 0.09, 0xa9adb1);
    for (let k = 0; k < 8; k++) { const ya = 0.15 + k * 0.98, yb = ya + 0.98, ha = hw(ya), hb = hw(yb);
      for (let q = 0; q < 4; q++) { const a = cn[q], b = cn[(q + 1) % 4]; K.strut([mx + a[0] * ha, ya, mz + a[1] * ha], [mx + b[0] * hb, yb, mz + b[1] * hb], 0.04, 0xa9adb1); K.strut([mx + b[0] * ha, ya, mz + b[1] * ha], [mx + a[0] * hb, yb, mz + a[1] * hb], 0.04, 0xa9adb1); K.strut([mx + a[0] * hb, yb, mz + a[1] * hb], [mx + b[0] * hb, yb, mz + b[1] * hb], 0.05, 0x9a9ea2); } }
    K.box(1.5, 0.08, 1.5, [mx, 8.02, mz], 0x4a4f55); K.put(new THREE.CylinderGeometry(0.28, 0.34, 0.55, 12), [mx, 8.3, mz], 0, 0x6a6f74);
    // забор
    const fp = [], wy = (lx, lz) => { const w = W(lx, lz); return hgt(w.x, w.z) - gy; };
    const pst = (lx, lz) => { fp.push([lx, lz]); }; for (let t = -3.4; t <= 5.6; t += 1.5) { pst(t, -3.7); if (t < -1.3 || t > 3.0) pst(t, 3.7); } for (let t = -2.2; t <= 2.2; t += 1.5) { pst(-3.4, t); pst(5.6, t); }
    for (const p of fp) { const y = wy(p[0], p[1]); K.box(0.08, 1.5, 0.08, [p[0], y + 0.7, p[1]], 0x5a4a38); }
    for (const [a, b] of [[[-3.4, -3.7], [5.6, -3.7]], [[-3.4, -3.7], [-3.4, 3.7]], [[5.6, -3.7], [5.6, 3.7]], [[-3.4, 3.7], [-1.3, 3.7]], [[3.0, 3.7], [5.6, 3.7]]]) for (const h of [0.5, 1.1]) { const ya = wy(a[0], a[1]) + h, yb = wy(b[0], b[1]) + h; K.strut([a[0], ya, a[1]], [b[0], yb, b[1]], 0.025, 0x777a7e); }
    const mesh = new THREE.Mesh(K.build(), vcMat); mesh.castShadow = true; mesh.receiveShadow = true; G.add(mesh);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: signTex('СТ-' + (i + 1)) })); sg.position.set(-1.0, 2.35, 1.69); G.add(sg);
    // тарелка (поворотная)
    const yawG = new THREE.Group(); yawG.position.set(mx, 8.6, mz); G.add(yawG);
    const tilt = new THREE.Group(); tilt.position.y = 0.2; tilt.rotation.x = -0.9; yawG.add(tilt);
    const R = 2.1, F = 1.5, prof = []; for (let k = 0; k <= 16; k++) { const r = k / 16 * R; prof.push(new THREE.Vector2(r, r * r / (4 * F))); }
    const dm = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), new THREE.MeshStandardMaterial({ color: 0xe4e7ea, roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide })); dm.castShadow = true; tilt.add(dm);
    const K2 = Kit(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; K2.strut([0, -0.1, 0], [Math.cos(a) * R * 0.97, R * R / (4 * F) - 0.1, Math.sin(a) * R * 0.97], 0.04, 0x9a9ea2); } for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + 0.5; K2.strut([Math.cos(a) * R * 0.97, R * R / (4 * F), Math.sin(a) * R * 0.97], [0, F, 0], 0.05, 0xbfc3c7); }
    K2.put(new THREE.CylinderGeometry(0.16, 0.22, 0.4, 10), [0, F + 0.12, 0], 0, 0x7a7f84); K2.put(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12), [0, -0.12, 0], 0, 0x7a7f84);
    const ribs = new THREE.Mesh(K2.build(), vcMat); tilt.add(ribs);
    // индикаторы
    const lampM = new THREE.MeshBasicMaterial({ color: 0x33ff66 }), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), lampM); lamp.position.set(1.55, 1.82, 2.25); G.add(lamp);
    const scrM = new THREE.MeshBasicMaterial({ color: 0x14602a }), scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), scrM); scr.position.set(1.55, 1.2, 2.51); G.add(scr);
    const sparks = [mkSpr(0xffa040, 1.4, G), mkSpr(0xffe0a0, 1.0, G), mkSpr(0xffa040, 1.2, G)]; sparks[0].position.set(1.55, 1.9, 2.4); sparks[1].position.set(mx + 0.2, 8.5, mz); sparks[2].position.set(1.2, 1.5, 2.5);
    const doorLamp = mkSpr(0xffd890, 2.4, G); doorLamp.position.set(-1.0, 2.5, 1.9);
    const wp = W(mx, mz), beacon = mkSpr(0xff2020, 5, null); beacon.position.set(wp.x, gy + 9.1, wp.z);
    // столкновения
    const cs4 = [[-2.4, -1.95], [2.4, -1.95], [2.4, 1.95], [-2.4, 1.95]].map(c => W(c[0], c[1])), xs = cs4.map(c => c.x), zs = cs4.map(c => c.z);
    GFX.boxes.push({ x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) });
    const mc = { x: wp.x, z: wp.z, r: 1.1 }; if (GFX.statCirc) GFX.statCirc.push(mc); GFX.circles.push(mc);
    if (GFX.avoid) GFX.avoid.push([x, z, 14]);
    const cab = W(1.55, 2.95);
    return { i, x, z, gy, G, yawG, tilt, lampM, scrM, sparks, doorLamp, beacon, cab, vis: null, shown: null, droop: 0 };
  }
  for (let i = 0; i < N; i++) stations.push(build(i, spots[i]));
  const bl0 = EXTRA.blocked; EXTRA.blocked = (x, z) => stations.some(s => Math.hypot(x - s.x, z - s.z) < 10) || (bl0 && bl0(x, z));
  // ---------- ремонт: наведение тарелки ----------
  let ui = null;
  function repairUI(i, done) {
    if (ui) return;
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:60;background:#020d07f2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#8f8;font:17px monospace;text-align:center;padding:10px;touch-action:manipulation';
    o.innerHTML = '<div style="font-size:20px;color:#bfffcf">НАВЕДЕНИЕ ТАРЕЛКИ №' + (i + 1) + '</div><div style="max-width:420px;opacity:.85;font-size:14px">Крути азимут и наклон так, чтобы уровень сигнала держался выше 90% две секунды. Цель плывёт — подстраивай.</div><div style="width:min(360px,88vw);height:20px;border:1px solid #8f8;position:relative"><div id="dnBar" style="height:100%;width:0;background:#8f8"></div><div style="position:absolute;left:90%;top:-4px;bottom:-4px;border-left:2px solid #fd4"></div></div><div id="dnTxt" style="font-size:14px;min-height:20px"></div>'
      + '<label>АЗИМУТ<br><input id="dnA" type="range" min="0" max="100" value="50" style="width:min(360px,88vw)"></label><label>НАКЛОН<br><input id="dnB" type="range" min="0" max="100" value="50" style="width:min(360px,88vw)"></label><button id="dnX" class="pbtn" style="font-size:16px;padding:8px 16px">ОТМЕНА</button>';
    document.body.appendChild(o); ui = o;
    const A = o.querySelector('#dnA'), B = o.querySelector('#dnB'), bar = o.querySelector('#dnBar'), txt = o.querySelector('#dnTxt');
    let ta = 20 + Math.random() * 60, tb = 20 + Math.random() * 60, t = 0, hold = 0, va = (Math.random() - 0.5) * 6, vb = (Math.random() - 0.5) * 6;
    const close = () => { clearInterval(iv); o.remove(); ui = null; };
    const iv = setInterval(() => {
      t += 0.05; ta += va * 0.05 + Math.sin(t * 0.9) * 0.18; tb += vb * 0.05 + Math.cos(t * 0.7) * 0.18; if (ta < 8 || ta > 92) va = -va; if (tb < 8 || tb > 92) vb = -vb; ta = Math.min(95, Math.max(5, ta)); tb = Math.min(95, Math.max(5, tb));
      const k = Math.max(0, 1 - Math.hypot(+A.value - ta, +B.value - tb) / 42); bar.style.width = (k * 100) + '%'; bar.style.background = k > 0.9 ? '#fd4' : '#8f8';
      if (k > 0.9) { hold += 0.05; txt.textContent = 'Захват сигнала… ' + Math.min(100, Math.round(hold / 2 * 100)) + '%'; } else { hold = Math.max(0, hold - 0.1); txt.textContent = k > 0.5 ? 'Сигнал есть, но слабый' : 'Сигнала нет'; }
      if (hold >= 2) { close(); done(true); }
    }, 50);
    o.querySelector('#dnX').onclick = close;
  }
  function fix(i) {
    repairUI(i, ok => { if (!ok) return; const d = D(); d.ok[i] = true; d.fixed++; E.persist(); E.beep(760, 0.15, 0.1); E.noise(stations[i].x, stations[i].z, 25); say(5 + i); if (!blocked()) setTimeout(() => say(11), 2200); E.toast('📡 Тарелка №' + (i + 1) + ' снова работает. Связь: ' + (N - brokenN()) + '/' + N + (blocked() ? '' : ' — сигнал разблокирован'), 4500); });
  }
  // ---------- взаимодействие ----------
  const near0 = EXTRA.near;
  EXTRA.near = p => {
    if (!E.busy()) for (const s of stations) if (Math.hypot(p.x - s.cab.x, p.z - s.cab.z) < 1.9) {
      const okk = D().ok[s.i];
      return { label: () => okk ? 'станция №' + (s.i + 1) + ': тарелка исправна' : 'починить тарелку №' + (s.i + 1), use: () => { if (D().ok[s.i]) E.toast(DISHNET.report(), 5500); else fix(s.i); } };
    }
    return near0 ? near0(p) : null;
  };
  // ---------- HUD ----------
  const hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:12px;top:178px;z-index:4;pointer-events:none;font:12px monospace;text-align:left;text-shadow:0 0 4px #000;line-height:1.35'; document.body.appendChild(hud);
  let hudT = 0, hudSig = '';
  function nearestBroken() { const d = D(); let b = null, bd = 1e9; for (const s of stations) if (!d.ok[s.i]) { const dd = Math.hypot(s.x - P.x, s.z - P.z); if (dd < bd) { bd = dd; b = s; } } return b ? { s: b, d: bd } : null; }
  // ---------- терминал ----------
  const ov = document.createElement('div'); ov.style.cssText = 'position:absolute;left:0;right:0;bottom:0;top:60px;background:rgba(10,0,0,.97);color:#f88;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;font:15px monospace;padding:14px;z-index:30'; let ovOn = false, ovSig = '';
  const mountOv = () => { const t = document.getElementById('term'); if (t && !ov.parentNode) t.appendChild(ov); return t; };
  // ---------- главный цикл ----------
  let wasBlocked = false;
  const up0 = EXTRA.update;
  EXTRA.update = function (dt, p, moving, api) {
    if (up0) up0.apply(this, arguments);
    const d = D(), tt = performance.now() / 1000, night = Math.min(1, Math.max(0, Number(E.night()) || 0));
    if (E.started()) {
      d.next -= dt;
      if (d.next <= 0) {
        const bn = brokenN(), good = d.ok.map((v, k) => v ? k : -1).filter(k => k >= 0);
        if (bn < 3 && good.length) { const k = good[Math.random() * good.length | 0]; d.ok[k] = false; E.persist(); d.next = 150 + Math.random() * 190; say(k); E.toast('⚠ Тарелка №' + (k + 1) + ' вышла из строя. Связь: ' + (N - brokenN()) + '/' + N, 4500); E.beep(180, 0.3, 0.1); } else d.next = 60;
      }
    }
    const bk = blocked(); if (bk && !wasBlocked && E.started()) { setTimeout(() => say(10), 2500); E.toast('📡 Нет связи: сканер, фильтр и декодер недоступны. Найди и почини неисправные тарелки.', 6500); } wasBlocked = bk;
    for (const s of stations) {
      const dd = Math.hypot(s.x - P.x, s.z - P.z), ok = d.ok[s.i];
      s.G.visible = dd < 300;
      if (s.shown !== ok) { s.shown = ok; s.lampM.color.set(ok ? 0x33ff66 : 0xff2a1a); s.scrM.color.set(ok ? 0x14602a : 0x601414); }
      if (ok) { s.droop += (0 - s.droop) * Math.min(1, dt * 1.5); s.yawG.rotation.y += dt * 0.12; s.beacon.material.color.set(0x33ff66); s.beacon.scale.set(1.6, 1.6, 1); s.beacon.material.opacity = 0.35 + 0.25 * night; s.sparks.forEach(m => { m.material.opacity = 0; }); }
      else { s.droop += (1 - s.droop) * Math.min(1, dt * 0.8); const bl = (Math.sin(tt * 4 + s.i) > 0.2) ? 1 : 0.15; s.beacon.material.color.set(0xff2020); s.beacon.scale.set(5, 5, 1); s.beacon.material.opacity = 0.9 * bl; s.lampM.color.set(bl > 0.5 ? 0xff2a1a : 0x3a0808); s.sparks.forEach((m, k) => { m.material.opacity = (Math.random() < 0.08 + 0.05 * k) ? 0.9 : Math.max(0, m.material.opacity - dt * 6); }); }
      s.tilt.rotation.x = -0.9 + s.droop * 2.3; s.tilt.rotation.z = s.droop * 0.35;
      s.doorLamp.material.opacity = night * 0.8; s.beacon.visible = true;
    }
    // HUD
    hudT -= dt; const nb = nearestBroken(), key = brokenN() + '|' + (nb ? Math.round(nb.d / 5) : 0);
    if (hudT <= 0 || key !== hudSig) { hudT = 0.3; hudSig = key; const n = N - brokenN(), col = n === N ? '#8f8' : (blocked() ? '#f66' : '#fd4'); hud.innerHTML = '<span style="color:' + col + '">📡 ' + n + '/' + N + (blocked() ? ' · НЕТ СВЯЗИ' : '') + '</span>' + (nb ? '<br><span id="dnArr" style="display:inline-block;color:#f66;font-size:20px">▲</span> <span style="color:#f99">№' + (nb.s.i + 1) + ' · ' + Math.round(nb.d) + ' м</span>' : ''); }
    if (nb) { const arr = document.getElementById('dnArr'); if (arr) { const inp = EXTRA.input || { yaw: 0 }, th = Math.atan2(-(nb.s.x - P.x), -(nb.s.z - P.z)); arr.style.transform = 'rotate(' + (-(th - inp.yaw)) + 'rad)'; } }
  };
  window.DISHNET = {
    breakStation(i) { const d = D(); if (!d.ok[i]) return false; d.ok[i] = false; E.persist(); say(i); E.toast('⚠ Тарелка №' + (i + 1) + ' вышла из строя. Связь: ' + (N - brokenN()) + '/' + N, 4500); return true; },
    blocked, count: () => N - brokenN(), stations: () => stations.map(s => ({ x: s.x, z: s.z, ok: D().ok[s.i] })),
    report() { const d = D(), br = []; stations.forEach(s => { if (!d.ok[s.i]) br.push('№' + (s.i + 1) + ' — ' + Math.round(Math.hypot(s.x - P.x, s.z - P.z)) + ' м'); }); return '📡 Тарелки: ' + (N - br.length) + '/' + N + ' в строю' + (br.length ? ' · неисправны: ' + br.join(', ') : ' · всё исправно') + (blocked() ? ' · СИГНАЛ ЗАБЛОКИРОВАН' : ''); },
    term(open, view) {
      const want = open && blocked() && (view === 'scan' || view === 'filt' || view === 'deco');
      if (!want) { if (ovOn) { ov.style.display = 'none'; ovOn = false; } return; }
      const t = mountOv(); if (!t) return; const top = t.querySelector('.top'); ov.style.top = ((top ? top.offsetHeight : 44) + 14) + 'px';
      const d = D(), rows = stations.filter(s => !d.ok[s.i]).map(s => '<div style="border:1px solid #a44;padding:5px 12px;margin:2px">Тарелка №' + (s.i + 1) + ' — не отвечает · ' + Math.round(Math.hypot(s.x - P.x, s.z - P.z)) + ' м от тебя, ' + Math.round(Math.hypot(s.x, s.z)) + ' м от дома</div>').join(''), sig = rows;
      if (!ovOn || sig !== ovSig) { ovSig = sig; ov.innerHTML = '<div style="font-size:22px;color:#f66">📡 НЕТ СВЯЗИ С ТАРЕЛКАМИ</div><div style="max-width:440px;opacity:.9">Неисправно ' + brokenN() + ' из ' + N + ' — приём сигнала невозможен. Сигналы и обработка встали, пока не починишь тарелку.</div>' + rows + '<div style="max-width:440px;opacity:.75;font-size:13px">Красная стрелка справа на экране ведёт к ближайшей неисправной тарелке. С вышки сломанные тарелки мигают красным. Починить — у шкафа на станции.</div>'; }
      ov.style.display = 'flex'; ovOn = true;
    }
  };
};
