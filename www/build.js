// Стройка своего здания на низине у вышки: этапы, материалы, мастерская.
window.BUILD_INIT = function (E) {
const THREE = window.THREE, save = E.save, scene = E.scene, GFX = E.GFX, EXTRA = E.EXTRA, P = E.P;
const B = save.build = save.build || { stage: 0, mat: {} }; B.mat = B.mat || {}; B.stage = B.stage || 0;
const MATS = ['plank', 'cement', 'nails', 'sheet', 'glass'];
const cx = -18, cz = -4, w = 7, d = 9, hw = w / 2, hd = d / 2; // локально: w по оси x, d по оси z; дверь на +z (мир: на +x, к дому)
const g0 = GFX.ground; let FY = -9; for (let x = cx - hd; x <= cx + hd; x += 1) for (let z = cz - hw; z <= cz + hw; z += 1) FY = Math.max(FY, g0(x, z)); FY += 0.1;
const W = (lx, lz) => ({ x: cx + lz, z: cz - lx });
// ---- материалы ----
const TXm = GFX.TX, M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o || {}));
const tmat = (k, c, tk, bs) => { if (!TXm || !TXm[k]) return M(c); const t = (tmat.c = tmat.c || {})[k] || (tmat.c[k] = (() => { const q = TXm[k].clone(); q.needsUpdate = true; q.repeat.set(1, 1); return q; })()); const m = new THREE.MeshStandardMaterial({ map: t, color: c, roughness: 0.9, bumpMap: t, bumpScale: bs || 0.8 }); m.tk = tk || 0.5; return m; };
const concM = tmat('concrete', 0xa8a8a0, 0.45), woodM = tmat('plank', 0x9a7a52, 0.6), frameM = tmat('plank', 0x6a4a2e, 0.7), roofM = tmat('metal', 0x6a7078, 0.5), trim = M(0x2a2622), metal = M(0x60666c), glassM = new THREE.MeshStandardMaterial({ color: 0xa9d0da, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, depthWrite: false });
const G = new THREE.Group(); G.position.set(cx, FY, cz); G.rotation.y = Math.PI / 2; scene.add(G);
const box = (bw, bh, bd, lx, ly, lz, m, parent) => { const ge = new THREE.BoxGeometry(bw, bh, bd); if (m.map && m.tk) { const uv = ge.attributes.uv, D = [[bd, bh], [bd, bh], [bw, bd], [bw, bd], [bw, bh], [bw, bh]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * D[f][0] * m.tk, uv.getY(j) * D[f][1] * m.tk); } } const o = new THREE.Mesh(ge, m); o.position.set(lx, ly, lz); o.castShadow = true; o.receiveShadow = true; (parent || G).add(o); return o; };
const col = (lx0, lz0, lx1, lz1) => { const a = W(lx0, lz0), b = W(lx1, lz1); GFX.boxes.push({ x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) }); };
const signTex = (txt, bg, fg, wpx, hpx) => { const c = document.createElement('canvas'); c.width = wpx || 256; c.height = hpx || 64; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.font = 'bold ' + Math.floor(c.height * 0.5) + 'px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width / 2, c.height / 2 + 2); const t = new THREE.CanvasTexture(c); return t; };
const light = new THREE.PointLight(0xffe0a0, 0, 16, 1.6); light.position.set(cx, FY + 2.3, cz); scene.add(light);
// ---- участок: колышки и лента ----
const mark = new THREE.Group(); scene.add(mark);
{ const red = M(0xc02820), by = (x, z) => g0(x, z);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + sx * (hd + 0.5), z = cz + sz * (hw + 0.5), y = by(x, z); const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), M(0x8a6a42)); s.position.set(x, y + 0.5, z); mark.add(s); const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.02), red); f.position.set(x + 0.17, y + 1.0, z); mark.add(f); }
  const my = FY - 0.3; for (const sz of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(d + 1, 0.02, 0.02), red); m.position.set(cx, my + 0.9, cz + sz * (hw + 0.5)); mark.add(m); } for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, w + 1), red); m.position.set(cx + sx * (hd + 0.5), my + 0.9, cz); mark.add(m); } }
// стенд с чертежом у входа
const SX = cx + hd + 1.6, SZ = cz + 2.4;
{ const g = new THREE.Group(), y = g0(SX, SZ); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), M(0x5a4028)); p.position.set(s * 0.55, 0.85, 0); g.add(p); } const bd = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.05), M(0x6a4a2e)); bd.position.set(0, 1.3, 0); g.add(bd); const pp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshBasicMaterial({ map: signTex('ЧЕРТЁЖ', '#cfe4f4', '#1a3a6a', 256, 160) })); pp.position.set(0, 1.3, 0.03); g.add(pp); g.position.set(SX, y, SZ); g.rotation.y = Math.PI / 2; scene.add(g); }
// ---- этапы ----
const ST = [null,
  { n: 'Фундамент', d: 'Бетонная плита на низине.', need: { cement: 4, plank: 2 } },
  { n: 'Каркас', d: 'Столбы и балки.', need: { plank: 8, nails: 4 } },
  { n: 'Стены', d: 'Обшивка досками, проёмы под окна и дверь.', need: { plank: 8, nails: 4 } },
  { n: 'Крыша', d: 'Кровельное железо и потолок.', need: { sheet: 6, plank: 2, nails: 2 } },
  { n: 'Окна и дверь', d: 'Остекление, дверь, вывеска, пандус.', need: { glass: 4, plank: 2, nails: 2 } },
  { n: 'Электрика', d: 'Свет внутри. Берётся из рюкзака: провод, лампочка, изолента.', need: { wire: 2, bulb: 1, tape: 1 } }];
const NAMES = { plank: ['Доски', '🪵'], cement: ['Цемент', '🧱'], nails: ['Гвозди', '📌'], sheet: ['Кровельный лист', '🔲'], glass: ['Стекло', '🪟'], wire: ['Провод', '🔌'], bulb: ['Лампочка', '💡'], tape: ['Изолента', '🧷'] };
const has = k => MATS.includes(k) ? (B.mat[k] || 0) : (save.inv[k] || 0);
const take = (k, n) => { if (MATS.includes(k)) B.mat[k] = Math.max(0, (B.mat[k] || 0) - n); else { save.inv[k] = Math.max(0, (save.inv[k] || 0) - n); if (!save.inv[k]) delete save.inv[k]; } };
const wrun = (ax, c, half, holes, m) => {
  const mk = (len, y0, y1, p) => ax === 'x' ? box(len, y1 - y0, 0.22, p, (y0 + y1) / 2, c, m) : box(0.22, y1 - y0, len, c, (y0 + y1) / 2, p, m);
  let cur = -half; holes.sort((a, b) => a[0] - b[0]);
  for (const [p, ww, y0, y1] of holes) { const a = p - ww / 2; if (a - cur > 0.01) mk(a - cur, 0, 2.8, (a + cur) / 2); if (y0 > 0) mk(ww, 0, y0, p); if (y1 < 2.8) mk(ww, y1, 2.8, p); cur = p + ww / 2; }
  if (half - cur > 0.01) mk(half - cur, 0, 2.8, (half + cur) / 2);
};
const WINS = { front: [-2.5, 2.5], back: [-1.5, 1.5], side: [-2.5, 0, 2.5] };
function win(ax, c, p, out) {
  const ww = 1.1, y0 = 1.0, y1 = 2.1, ym = 1.55, b = (len, h, t, py, pp, cc, m) => ax === 'x' ? box(len, h, t, pp, py, cc, m) : box(t, h, len, cc, py, pp, m);
  b(ww + 0.2, 0.1, 0.32, y1 + 0.05, p, c, trim); b(ww + 0.36, 0.07, 0.48, y0 - 0.03, p, c + out * 0.1, frameM);
  for (const s of [-1, 1]) b(0.1, y1 - y0, 0.32, ym, p + s * (ww / 2 + 0.05), c, trim);
  b(ww, y1 - y0, 0.03, ym, p, c, glassM); b(0.04, y1 - y0, 0.05, ym, p, c, trim); b(ww, 0.04, 0.05, ym, p, c, trim);
}
function addStage(n) {
  if (n === 1) { box(w + 0.8, 1.7, d + 0.8, 0, -0.85, 0, concM); box(w + 0.9, 0.06, d + 0.9, 0, 0.0, 0, concM); mark.visible = false; }
  else if (n === 2) { for (const z of [-hd, hd]) for (let i = 0; i <= 4; i++) box(0.14, 2.8, 0.14, -hw + i * w / 4, 1.4, z, frameM); for (const x of [-hw, hw]) for (let i = 1; i < 4; i++) box(0.14, 2.8, 0.14, x, 1.4, -hd + i * d / 4, frameM); for (const z of [-hd, hd]) box(w, 0.14, 0.14, 0, 2.8, z, frameM); for (const x of [-hw, hw]) box(0.14, 0.14, d, x, 2.8, 0, frameM); }
  else if (n === 3) {
    wrun('x', hd, hw, [[0, 1.7, 0, 2.3], [WINS.front[0], 1.1, 1.0, 2.1], [WINS.front[1], 1.1, 1.0, 2.1]], woodM); wrun('x', -hd, hw, WINS.back.map(p => [p, 1.1, 1.0, 2.1]), woodM);
    wrun('z', hw, hd, WINS.side.map(p => [p, 1.1, 1.0, 2.1]), woodM); wrun('z', -hw, hd, WINS.side.map(p => [p, 1.1, 1.0, 2.1]), woodM);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.3, 2.9, 0.3, sx * hw, 1.45, sz * hd, frameM);
    col(-hw - 0.12, -hd - 0.12, hw + 0.12, -hd + 0.12); col(-hw - 0.12, -hd, -hw + 0.12, hd); col(hw - 0.12, -hd, hw + 0.12, hd); col(-hw, hd - 0.12, -0.85, hd + 0.12); col(0.85, hd - 0.12, hw, hd + 0.12);
  }
  else if (n === 4) {
    box(w - 0.1, 0.1, d - 0.1, 0, 2.9, 0, frameM);
    const a = 0.3, ex = 0.5, hh = w / 2, rise = hh * Math.tan(a), len = (hh + ex) / Math.cos(a), yr = 2.95 + rise; // конёк вдоль оси z
    for (const s of [-1, 1]) { const m = box(len, 0.14, d + 1.0, s * (hh + ex) / 2, yr - (hh + ex) * Math.tan(a) / 2, 0, roofM); m.rotation.z = -s * a; }
    box(0.34, 0.12, d + 1.05, 0, yr + 0.05, 0, trim);
    const sh = new THREE.Shape(); sh.moveTo(-hh, 2.8); sh.lineTo(hh, 2.8); sh.lineTo(0, yr - 0.06); sh.closePath(); const wd = woodM.clone(); wd.side = THREE.DoubleSide;
    for (const s of [-1, 1]) { const ge = new THREE.ShapeGeometry(sh), uv = ge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.6); const m = new THREE.Mesh(ge, wd); m.position.set(0, 0, s * (hd - 0.02)); G.add(m); }
  }
  else if (n === 5) {
    for (const p of WINS.front) win('x', hd, p, 1); for (const p of WINS.back) win('x', -hd, p, -1); for (const p of WINS.side) { win('z', hw, p, 1); win('z', -hw, p, -1); }
    for (const s of [-1, 1]) box(0.16, 2.3, 0.36, s * 0.88, 1.15, hd, trim); box(1.9, 0.16, 0.36, 0, 2.38, hd, trim); box(1.7, 0.05, 0.5, 0, 0.03, hd, concM);
    const dg = new THREE.Group(); dg.position.set(-0.8, 0, hd); dg.rotation.y = 1.25; const lf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.25, 0.06), woodM); lf.position.set(0.4, 1.12, 0); lf.castShadow = true; dg.add(lf); const hn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), metal); hn.rotation.x = 1.57; hn.position.set(0.7, 1.05, 0.06); dg.add(hn); G.add(dg);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.4), new THREE.MeshBasicMaterial({ map: signTex('МАСТЕРСКАЯ', '#2a2c2e', '#e8d890', 384, 80) })); sg.position.set(0, 2.62, hd + 0.2); G.add(sg);
    const Lr = 2.7, ex = cx + hd + 0.1 + Lr, drop = Math.max(0.05, FY - g0(ex, cz)), ang = Math.atan2(drop, Lr), ln = Math.hypot(Lr, drop); const rp = box(1.9, 0.18, ln, 0, -drop / 2 - 0.05, hd + 0.45 + Lr / 2, concM); rp.rotation.x = ang;
  }
  else if (n === 6) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); b.position.set(0, 2.72, 0); G.add(b); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); cord.position.set(0, 2.83, 0); G.add(cord); }
}
for (let i = 1; i <= B.stage; i++) addStage(i);
// ---- рельеф: пол внутри плиты ----
GFX.ground = function (x, z) {
  const g = g0(x, z); if (B.stage < 1) return g; const dx = x - cx, dz = z - cz, ex = hd + 0.45, ez = hw + 0.45;
  if (Math.abs(dx) <= ex && Math.abs(dz) <= ez) return FY;
  if (B.stage >= 5 && dx > ex && dx <= ex + 2.8 && Math.abs(dz) < 1.0) return FY + (g - FY) * ((dx - ex) / 2.8);
  const m = Math.max(Math.abs(dx) - ex, Math.abs(dz) - ez); if (m > 0 && m < 0.6) { const t = m / 0.6; return FY + (g - FY) * t; }
  return g;
};
const bl0 = EXTRA.blocked; EXTRA.blocked = (x, z) => (Math.abs(x - cx) < hd + 4 && Math.abs(z - cz) < hw + 4) || (bl0 && bl0(x, z));
// ---- интерфейс ----
const ov = document.createElement('div'); ov.id = 'bdOv'; ov.className = 'hide'; ov.style.cssText = 'position:fixed;inset:0;z-index:55;background:#020d07ee;color:#8f8;font:15px monospace;display:flex;flex-direction:column;padding:10px 14px;gap:6px;overflow:hidden'; document.body.appendChild(ov);
const st = document.createElement('style'); st.textContent = '#bdOv.hide{display:none}#bdOv .row{display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid #2a5a2a;margin:3px 0}#bdOv .row b{color:#cfc}#bdOv .row .d{opacity:.75;font-size:12px;flex:1}#bdOv h4{margin:8px 0 2px;color:#ffe9a0}#bdOv .pbtn{margin:0;padding:6px 10px;font-size:13px}#bdOv .ok{color:#8f8}#bdOv .no{color:#f88}'; document.head.appendChild(st);
let mode = 'site';
function render() {
  ov.innerHTML = ''; const top = document.createElement('div'); top.style.cssText = 'display:flex;align-items:center;gap:8px'; top.innerHTML = '<b style="flex:1;font-size:17px">' + (mode === 'shop' ? '🔨 МАСТЕРСКАЯ' : '🏗 СТРОЙКА У ВЫШКИ') + '</b>'; const x = document.createElement('button'); x.className = 'pbtn'; x.textContent = '✕'; x.onclick = closeUI; top.appendChild(x); ov.appendChild(top);
  const body = document.createElement('div'); body.style.cssText = 'overflow-y:auto;flex:1'; ov.appendChild(body);
  const sec = t => { const h = document.createElement('h4'); h.textContent = t; body.appendChild(h); };
  const row = (name, desc, btn) => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<b>' + name + '</b><span class="d">' + desc + '</span>'; if (btn) { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = btn[0]; b.disabled = !!btn[2]; b.style.opacity = btn[2] ? 0.4 : 1; b.onclick = btn[1]; r.appendChild(b); } body.appendChild(r); };
  sec('СКЛАД МАТЕРИАЛОВ'); const sk = document.createElement('div'); sk.textContent = MATS.map(k => NAMES[k][1] + ' ' + NAMES[k][0] + ': ' + (B.mat[k] || 0)).join('   '); body.appendChild(sk);
  if (mode === 'site') {
    sec('ЭТАПЫ'); for (let i = 1; i < ST.length; i++) { const s = ST[i], done = B.stage >= i, cur = B.stage + 1 === i, need = Object.entries(s.need), ok = need.every(([k, n]) => has(k) >= n);
      const txt = need.map(([k, n]) => '<span class="' + (has(k) >= n ? 'ok' : 'no') + '">' + NAMES[k][0] + ' ' + Math.min(has(k), n) + '/' + n + '</span>').join(' · ');
      row((done ? '✔ ' : cur ? '▶ ' : '○ ') + s.n, s.d + (done ? '' : '<br>' + txt), cur ? ['построить', () => buildStage(), !ok] : null); }
    const h = document.createElement('div'); h.style.cssText = 'font-size:12px;opacity:.8;margin-top:8px'; h.innerHTML = B.stage >= 6 ? 'Здание готово. Мебель ставится в нём через 🏠. Верстак даёт возможность делать материалы из хлама.' : 'Материалы лежат в зданиях и на дорогах. Их можно заказать в магазине, раздел СТРОЙКА, но это дорого. Стройка шумит и зовёт чужих.'; body.appendChild(h);
  } else {
    sec('ПЕРЕРАБОТКА ХЛАМА В МАТЕРИАЛЫ'); [{ out: { nails: 4 }, need: { scrap: 1 } }, { out: { sheet: 1 }, need: { scrap: 2 } }, { out: { plank: 2 }, need: { plastic: 2, tape: 1 } }, { out: { glass: 1 }, need: { bulb: 2 } }].forEach(r => {
      const nm = k => (NAMES[k] || (window.ITEMS ? [ITEMS.name(k), ''] : [k, '']))[0], ok = Object.entries(r.need).every(([k, n]) => has(k) >= n);
      row(Object.entries(r.out).map(([k, n]) => NAMES[k][1] + ' ' + NAMES[k][0] + ' ×' + n).join(', '), Object.entries(r.need).map(([k, n]) => '<span class="' + (has(k) >= n ? 'ok' : 'no') + '">' + nm(k) + ' ' + Math.min(has(k), n) + '/' + n + '</span>').join(' · '), ['сделать', () => { Object.entries(r.need).forEach(([k, n]) => take(k, n)); Object.entries(r.out).forEach(([k, n]) => B.mat[k] = (B.mat[k] || 0) + n); E.persist(); E.beep(480, 0.1, 0.1); E.noise(P.x, P.z, 14); render(); }, !ok]); });
  }
}
function openUI(m) { mode = m || 'site'; render(); ov.classList.remove('hide'); }
function closeUI() { ov.classList.add('hide'); }
function buildStage() {
  const n = B.stage + 1, s = ST[n]; if (!s || !Object.entries(s.need).every(([k, q]) => has(k) >= q)) return;
  Object.entries(s.need).forEach(([k, q]) => take(k, q)); B.stage = n; addStage(n); E.persist(); window.QEVT && QEVT('build'); if (window.MPX && MPX.on()) MPX.send({ t: 'bs', n });
  for (let i = 0; i < 4; i++) setTimeout(() => E.beep(160 + (i % 2) * 40, 0.08, 0.16), i * 180); E.noise(cx, cz, 45);
  E.toast('🏗 Готово: ' + s.n + (n === 6 ? '. Мастерская построена!' : '.'), 4000); render();
}
// ---- взаимодействие ----
const near0 = EXTRA.near;
EXTRA.near = p => { if (Math.hypot(p.x - SX, p.z - SZ) < 2.1 && !E.busy()) return { label: () => B.stage >= 6 ? 'чертёж: склад материалов' : 'стройка: чертёж и материалы', use: () => openUI('site') }; return near0 ? near0(p) : null; };
const bu0 = EXTRA.update;
EXTRA.update = function (dt, p, moving, api) {
  if (bu0) bu0.apply(this, arguments);
  if (B.stage >= 6) { const dd = Math.hypot(P.x - cx, P.z - cz); light.intensity = dd < 40 ? 1.7 * (0.95 + Math.sin(performance.now() * 0.004) * 0.03) : 0; } else light.intensity = 0;
};
const GOODS = [
  { k: 'plank', n: 'Доски ×3', q: 3, price: 60, d: 'Строганые доски.' }, { k: 'cement', n: 'Цемент ×2', q: 2, price: 90, d: 'Мешки цемента.' },
  { k: 'nails', n: 'Гвозди ×5', q: 5, price: 50, d: 'Коробка гвоздей.' }, { k: 'sheet', n: 'Кровельный лист ×2', q: 2, price: 120, d: 'Оцинкованный металл.' }, { k: 'glass', n: 'Стекло ×2', q: 2, price: 110, d: 'Оконное стекло.' }];
const item = key => { const g = GOODS.find(x => x.k === key); return g ? { n: g.n, d: g.d, use: () => { B.mat[g.k] = (B.mat[g.k] || 0) + g.q; E.persist(); E.toast('📦 На складе стройки: ' + g.n + '. Склад — у чертежа возле участка.', 4500); } } : null; };
const zone = () => B.stage >= 5 ? { x0: cx - hd + 0.4, x1: cx + hd - 0.4, z0: cz - hw + 0.4, z1: cz + hw - 0.4, door: { x0: cx + hd - 2.6, x1: cx + hd + 0.2, z0: cz - 1.4, z1: cz + 1.4 } } : null;
const inside = (p, m) => { const z = zone(); m = m || 0; return !!z && p.x > z.x0 - m && p.x < z.x1 + m && p.z > z.z0 - m && p.z < z.z1 + m; };
if (window.MPX) {
  const applyTo = n => { if (n > B.stage) { for (let i = B.stage + 1; i <= n; i++) addStage(i); B.stage = n; E.persist(); E.toast('🏗 Мастерская: достроен этап «' + ST[n].n + '»', 4000); E.beep(300, 0.1, 0.1); } };
  MPX.h.bs = m => applyTo(m.n); MPX.snap.build = () => B.stage; MPX.apply.build = n => { applyTo(n || 0); if (B.stage > (n || 0)) MPX.send({ t: 'bs', n: B.stage }); };
}
window.BUILD = { goods: () => GOODS, item, zone, inside, workshop: () => openUI('shop'), open: openUI, mat: B.mat, stage: () => B.stage, isMat: k => MATS.includes(k) };
};
