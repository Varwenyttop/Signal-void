// Радиовышка: лестница с ограждением, площадки, смотровая палуба наверху, обзорный пульт связи.
// Лезть: подойти к основанию с восточной стороны → «залезть». Вперёд — вверх, назад — вниз.
window.TOWER_INIT = function (E) {
  const THREE = E.THREE, scene = E.scene, GFX = E.GFX, EXTRA = E.EXTRA, P = E.P;
  const tx = -32, tz = -12, H = 34, w0 = 4.6, w1 = 1.0, HP = 30, DECK_R = 2.35;
  const hgt = GFX.hgt, y0 = hgt(tx, tz);
  const wAt = h => w0 + (w1 - w0) * h / H, fx = h => tx + wAt(h) / 2;
  const footX = fx(0) + 0.62, footY = hgt(footX, tz), hMin = Math.max(0, footY - y0 - 0.02);
  // ---- геометрия (одним мешем на материал) ----
  const L = [], tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function put(g, p, r, color) {
    tmpE.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0); tmpQ.setFromEuler(tmpE); tmpP.set(p[0], p[1], p[2]); tmpM.compose(tmpP, tmpQ, one);
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(tmpM); g.userData.col = new THREE.Color(color); L.push(g);
  }
  function mergeG(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3); let o = 0;
    for (const g of list) {
      const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      const cc = g.userData.col || { r: 1, g: 1, b: 1 }, k = 0.92 + Math.random() * 0.1; for (let i = 0; i < c; i++) { col[(o + i) * 3] = cc.r * k; col[(o + i) * 3 + 1] = cc.g * k; col[(o + i) * 3 + 2] = cc.b * k; } o += c;
    }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setAttribute('color', new THREE.BufferAttribute(col, 3)); return r;
  }
  function strut(a, b, t, color) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q); put(new THREE.BoxGeometry(t, l, t), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], color); }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s || 8);
  const STEEL = 0x8a9096, DARK = 0x2a2d31, YEL = 0xc9a227, CONC = 0x8d8f8a;
  // лестница
  const hb = hMin - 0.15, ht = HP + 1.3, xb = fx(hb) + 0.14, xt = fx(ht) + 0.14, len = Math.hypot(xb - xt, ht - hb), ang = Math.atan2(xb - xt, ht - hb);
  for (const sz of [-0.27, 0.27]) put(box(0.05, len, 0.045), [(xb + xt) / 2, y0 + (hb + ht) / 2, tz + sz], [0, 0, ang], STEEL);
  for (let h = hb + 0.3; h < ht; h += 0.32) put(box(0.04, 0.04, 0.56), [fx(h) + 0.14, y0 + h, tz], 0, 0x9aa0a6);
  for (let h = hb + 0.6; h < ht - 0.4; h += 2.6) for (const sz of [-0.27, 0.27]) put(box(0.16, 0.04, 0.04), [fx(h) + 0.07, y0 + h, tz + sz], 0, DARK);
  // ограждение лестницы (дуги-обручи + стойки)
  for (let h = hMin + 2.4; h < HP - 0.5; h += 1.25) { const g = new THREE.TorusGeometry(0.62, 0.014, 4, 14, Math.PI); g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 2); put(g, [fx(h) + 0.14, y0 + h, tz], 0, STEEL); }
  { const a0 = hMin + 2.4, a1 = HP - 0.4, l2 = a1 - a0; for (const a of [-1.05, 0, 1.05]) { const xs = (hh) => fx(hh) + 0.14 + 0.62 * Math.cos(a); put(box(0.03, l2, 0.02), [(xs(a0) + xs(a1)) / 2, y0 + (a0 + a1) / 2, tz + 0.62 * Math.sin(a)], [0, 0, Math.atan2(xs(a0) - xs(a1), l2)], STEEL); } }
  // основание лестницы
  put(box(1.5, 0.22, 1.3), [footX - 0.1, footY + 0.0, tz], 0, CONC); put(box(0.5, 0.03, 0.9), [footX + 0.55, footY + 0.12, tz], 0, YEL);
  put(box(0.06, 1.6, 0.06), [footX + 1.0, footY + 0.8, tz + 0.7], 0, DARK); put(box(0.5, 0.35, 0.03), [footX + 1.0, footY + 1.5, tz + 0.7], 0, YEL);
  // смотровая палуба
  const dy = y0 + HP;
  put(cyl(DECK_R, DECK_R, 0.1, 36), [tx, dy, tz], 0, 0x4a4f55); put(cyl(DECK_R + 0.04, DECK_R + 0.04, 0.05, 36), [tx, dy - 0.07, tz], 0, DARK);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.4, lw = wAt(HP - 3) / 2; strut([tx + Math.cos(a) * lw, dy - 3, tz + Math.sin(a) * lw], [tx + Math.cos(a) * (DECK_R - 0.25), dy - 0.12, tz + Math.sin(a) * (DECK_R - 0.25)], 0.07, STEEL); }
  for (let i = 0; i < 18; i++) { const a = 0.5 + i / 18 * (6.283 - 1.0); put(box(0.05, 1.1, 0.05), [tx + Math.cos(a) * (DECK_R - 0.1), dy + 0.6, tz + Math.sin(a) * (DECK_R - 0.1)], 0, YEL); }
  for (const [rh, rr] of [[1.12, 0.025], [0.6, 0.02], [0.08, 0.04]]) { const g = new THREE.TorusGeometry(DECK_R - 0.1, rr, 5, 48, Math.PI * 2 - 1.0); g.rotateZ(0.5); g.rotateX(Math.PI / 2); put(g, [tx, dy + rh, tz], 0, YEL); }
  // люк: рамка и поручни лестницы над палубой
  put(box(0.8, 0.04, 0.9), [fx(HP) + 0.85, dy + 0.07, tz], 0, DARK);
  // служебные площадки (декор) на северной грани
  for (const h of [11, 21]) { const zz = tz - wAt(h) / 2 - 0.5; put(box(2.4, 0.08, 1.0), [tx, y0 + h, zz], 0, 0x4a4f55); put(box(2.4, 0.04, 0.04), [tx, y0 + h + 1.0, zz - 0.48], 0, YEL); for (const sx of [-1.1, 0, 1.1]) put(box(0.04, 1.0, 0.04), [tx + sx, y0 + h + 0.5, zz - 0.48], 0, YEL); }
  // кабельный жгут по юго-западной стойке и шкаф в основании
  { const q = h => [tx - wAt(h) / 2 - 0.05, y0 + h, tz + wAt(h) / 2 + 0.05]; strut(q(0.2), q(H - 1), 0.07, 0x15171a); }
  // антенные панели и прожекторы
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.3; put(box(0.22, 1.6, 0.06), [tx + Math.cos(a) * 0.62, y0 + H - 1.0, tz + Math.sin(a) * 0.62], [0, -a + Math.PI / 2, 0], 0xd8dcdf); }
  for (const a of [1.2, 3.6]) put(box(0.35, 0.2, 0.28), [tx + Math.cos(a) * (DECK_R - 0.25), dy + 1.45, tz + Math.sin(a) * (DECK_R - 0.25)], [0, -a, 0], DARK);
  // обзорный пульт с картой
  put(box(1.0, 1.0, 0.6), [tx - 1.6, dy + 0.55, tz + 0.5], [0, 0.6, 0], 0x3c4248); put(box(0.9, 0.04, 0.55), [tx - 1.6, dy + 1.07, tz + 0.5], [0.0, 0.6, 0.0], DARK);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.55 });
  const mesh = new THREE.Mesh(mergeG(L), mat); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  // подсветка (по ночам)
  const sp = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lights = [];
  const spr = (x, y, z, s, col, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sp, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.position.set(x, y, z); m.scale.set(s, s, 1); scene.add(m); lights.push({ m, o }); return m; };
  for (const a of [1.2, 3.6]) spr(tx + Math.cos(a) * (DECK_R - 0.45), dy + 1.45, tz + Math.sin(a) * (DECK_R - 0.45), 3.2, 0xfff0c8, 0.85);
  spr(footX + 1.0, footY + 1.5, tz + 0.7, 1.6, 0xffc060, 0.7); spr(tx - 1.6, dy + 1.1, tz + 0.5, 1.2, 0x66ffaa, 0.9);
  for (const h of [11, 21]) spr(tx, y0 + h + 0.6, tz - wAt(h) / 2 - 0.5, 1.4, 0xffb060, 0.5);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  for (const a of [1.2, 3.6]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), lampMat); l.position.set(tx + Math.cos(a) * (DECK_R - 0.42), dy + 1.45, tz + Math.sin(a) * (DECK_R - 0.42)); l.lookAt(tx + Math.cos(a) * 9, dy + 1.0, tz + Math.sin(a) * 9); scene.add(l); }
  // ---- состояние лазания ----
  const S = { st: 0, h: 0, px: 0, pz: 0, y: 0, nt: 0, wt: 0 };
  const deckP = { x: tx + 1.65, z: tz }, consP = { x: tx - 1.6, z: tz + 0.5 };
  const ground0 = GFX.ground;
  GFX.ground = function (x, z) {
    if (S.st === 1 && Math.hypot(x - P.x, z - P.z) < 0.6) return S.y;
    if (S.st === 2 && Math.hypot(x - tx, z - tz) < DECK_R + 0.4) return dy + 0.05;
    return ground0(x, z);
  };
  const reset = () => { S.st = 0; };
  const near0 = EXTRA.near;
  EXTRA.near = p => {
    if (E.busy()) return near0 ? near0(p) : null;
    if (S.st === 0 && Math.hypot(p.x - footX, p.z - tz) < 1.8) return { label: () => 'залезть на вышку (вперёд — вверх, назад — вниз)', use: () => { S.st = 1; S.h = hMin; S.nt = 0; P.x = fx(S.h) + 0.62; P.z = tz; E.toast('🪜 Лезешь по лестнице: вперёд — вверх, назад — вниз', 3200); } };
    if (S.st === 2 && Math.hypot(P.x - deckP.x, P.z - deckP.z) < 1.15) return { label: () => 'спуститься по лестнице', use: () => { S.st = 1; S.h = HP - 0.05; S.nt = 0; } };
    if (S.st === 2 && Math.hypot(P.x - consP.x, P.z - consP.z) < 1.4) return { label: () => 'обзорный пульт: связь с тарелками', use: () => { E.toast(window.DISHNET ? DISHNET.report() : 'Пульт не отвечает', 6500); E.beep(520, 0.08, 0.08); } };
    return near0 ? near0(p) : null;
  };
  const up0 = EXTRA.update;
  EXTRA.update = function (dt, p, moving, api) {
    if (up0) up0.apply(this, arguments);
    // ночная подсветка
    const n = Math.min(1, Math.max(0, Number(E.night()) || 0));
    for (const l of lights) l.m.material.opacity = n * l.o;
    if (S.st === 0) return;
    const inp = EXTRA.input || { x: 0, y: 0, yaw: 0, sp: 3.2 };
    if (E.busy() || Math.hypot(P.x - S.px, P.z - S.pz) > 3.5 && S.px) { reset(); S.px = 0; return; }
    if (S.st === 1) {
      const iy = inp.y; S.h += (Math.abs(iy) > 0.2 ? Math.sign(iy) * Math.min(1, Math.abs(iy) + 0.25) * 3.0 : 0) * dt;
      if (Math.abs(iy) > 0.2) { S.nt -= dt; if (S.nt <= 0) { S.nt = 1.2; E.noise(P.x, P.z, 18); E.beep(260 + Math.random() * 60, 0.03, 0.04); } }
      if (S.h <= hMin) { S.st = 0; P.x = footX + 0.5; P.z = tz; P.y = footY; S.px = 0; return; }
      if (S.h >= HP) { S.st = 2; S.px = deckP.x; S.pz = deckP.z; E.toast('Ты на смотровой палубе. Пульт — у западного края.', 3500); }
      else { P.x = S.px = fx(S.h) + 0.62; P.z = S.pz = tz; P.y = S.y = y0 + S.h; return; }
    }
    if (S.st === 2) {
      const sy = Math.sin(inp.yaw), cy = Math.cos(inp.yaw), sp2 = (inp.sp || 3.2) * 0.75;
      S.px += (-sy * inp.y + cy * inp.x) * sp2 * dt; S.pz += (-cy * inp.y - sy * inp.x) * sp2 * dt;
      const dx = S.px - tx, dz = S.pz - tz, r = Math.hypot(dx, dz) || 0.001, rc = Math.min(2.05, Math.max(1.2, r)); S.px = tx + dx / r * rc; S.pz = tz + dz / r * rc;
      P.x = S.px; P.z = S.pz; P.y = dy + 0.05;
      S.wt -= dt; if (S.wt <= 0 && Number(E.night()) > 0.6) { S.wt = 9; E.noise(tx, tz, 45); }
    }
  };
  window.TOWER = { state: () => S.st, top: () => S.st === 2 };
};
