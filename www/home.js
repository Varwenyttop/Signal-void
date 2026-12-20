// Обустройство дома: мебель и устройства из магазина, расстановка, сидение, робот-пылесос, хранилище.
window.HOME_INIT = function (E) {
const THREE = window.THREE, save = E.save, scene = E.scene, P = E.P, EXTRA = E.EXTRA, GFX = E.GFX;
const H = save.home = save.home || { placed: [], stash: {}, chest: {}, n: 0 }; H.placed = H.placed || []; H.stash = H.stash || {}; H.chest = H.chest || {};
const IN = { x0: -4.4, x1: 4.4, z0: -3.2, z1: 3.2, door: { x0: -1.3, x1: 1.3, z0: 1.9, z1: 3.6 } }, CHEST_CAP = 60, BIN = 5;
const zones = () => { const z = [IN]; const bz = window.BUILD && BUILD.zone(); if (bz) z.push(bz); return z; };
const zoneAt = (x, z, m) => zones().find(q => x > q.x0 - (m || 0) && x < q.x1 + (m || 0) && z > q.z0 - (m || 0) && z < q.z1 + (m || 0));
const cache = {}, mat = (c, o) => { const key = c + JSON.stringify(o || {}); return cache[key] || (cache[key] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}))); };
const bx = (g, w, h, d, x, y, z, c, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
const cy = (g, rt, rb, h, x, y, z, c, o, n) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, n || 14), typeof c === 'object' ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
const glowM = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i == null ? 0.0 : i, roughness: 0.5 });
const WOOD = 0x6a4a2e, WOOD2 = 0x8a6a42;
// ---- каталог ----
const C = {
  sofa: { n: 'Диван', price: 55, w: 2.0, d: 0.9, sit: 1, d_: 'Можно сесть и отдохнуть: силы возвращаются, страх спадает.', mk(g) { bx(g, 2.0, 0.35, 0.9, 0, 0.175, 0, 0x5a4a6a); for (const s of [-1, 1]) bx(g, 0.88, 0.14, 0.72, s * 0.45, 0.42, 0.06, 0x6a5a7a); bx(g, 2.0, 0.6, 0.2, 0, 0.65, -0.35, 0x4e3f5e); for (const s of [-1, 1]) bx(g, 0.2, 0.42, 0.9, s * 0.9, 0.5, 0, 0x4e3f5e); for (const s of [-1, 1]) bx(g, 0.05, 0.1, 0.05, s * 0.9, 0.0, 0.4, 0x222222); } },
  armchair: { n: 'Кресло', price: 35, w: 0.95, d: 0.95, sit: 1, d_: 'Мягкое кресло. Можно посидеть.', mk(g) { bx(g, 0.95, 0.3, 0.95, 0, 0.15, 0, 0x3a5a4a); bx(g, 0.7, 0.14, 0.7, 0, 0.37, 0.05, 0x4a6a5a); bx(g, 0.95, 0.6, 0.2, 0, 0.6, -0.37, 0x2e4a3c); for (const s of [-1, 1]) bx(g, 0.16, 0.4, 0.8, s * 0.4, 0.5, 0.05, 0x2e4a3c); } },
  lamp: { n: 'Торшер', price: 25, w: 0.45, d: 0.45, d_: 'Тёплый свет в углу. Включается и выключается.', light: [0xffd890, 2.2], mk(g, f) { cy(g, 0.17, 0.2, 0.05, 0, 0.025, 0, 0x222222); cy(g, 0.02, 0.02, 1.5, 0, 0.77, 0, 0x2a2a2a, 0, 6); const sh = cy(g, 0.12, 0.2, 0.3, 0, 1.6, 0, glowM(0xffe0a8, 0), 0, 12); f.shade = sh; } },
  vacuum: { n: 'Робот-пылесос', price: 60, w: 0.4, d: 0.4, move: 1, noColl: 1, d_: 'Ездит по дому и собирает мусор. Но гудит, и звук слышно далеко.', mk(g, f) { cy(g, 0.17, 0.17, 0.08, 0, 0.05, 0, 0x2c2f33, { metalness: 0.4 }, 18); cy(g, 0.13, 0.13, 0.015, 0, 0.095, 0, 0x4a4e54, 0, 18); const led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0x44ff88 })); led.position.set(0, 0.11, 0.08); g.add(led); f.led = led; bx(g, 0.2, 0.04, 0.03, 0, 0.04, 0.17, 0x111111); } },
  radio: { n: 'Радио на тумбе', price: 30, w: 0.65, d: 0.4, noise: 1, d_: 'Тихая мелодия успокаивает, но шум привлекает чужих.', mk(g) { bx(g, 0.65, 0.55, 0.4, 0, 0.275, 0, WOOD); bx(g, 0.5, 0.26, 0.26, 0, 0.68, 0, 0x2a2e30); cy(g, 0.08, 0.08, 0.02, -0.12, 0.68, 0.14, 0x777777, 0, 14).rotation.x = Math.PI / 2; bx(g, 0.12, 0.05, 0.02, 0.14, 0.7, 0.14, 0xd0b040); cy(g, 0.008, 0.008, 0.4, 0.2, 0.95, 0, 0x999999, 0, 4).rotation.z = -0.4; } },
  tv: { n: 'Телевизор', price: 70, w: 1.15, d: 0.5, noise: 1, d_: 'Мерцает и шипит. Уютно, но шумно.', light: [0x7aa8ff, 1.2], mk(g, f) { bx(g, 1.15, 0.5, 0.45, 0, 0.25, 0, WOOD); bx(g, 1.0, 0.6, 0.08, 0, 0.82, 0, 0x18191a); f.screen = bx(g, 0.9, 0.5, 0.02, 0, 0.82, 0.045, glowM(0x223344, 0)); cy(g, 0.03, 0.03, 0.16, 0, 0.55, 0, 0x222222, 0, 6); } },
  fridge: { n: 'Холодильник', price: 65, w: 0.85, d: 0.8, d_: 'Каждый день в нём появляется еда.', mk(g) { bx(g, 0.85, 1.8, 0.78, 0, 0.9, 0, 0xdadcd8, { metalness: 0.2 }); bx(g, 0.85, 0.02, 0.02, 0, 1.25, 0.4, 0x555555); bx(g, 0.04, 0.4, 0.04, 0.32, 1.5, 0.42, 0x888888); bx(g, 0.04, 0.6, 0.04, 0.32, 0.8, 0.42, 0x888888); } },
  coffee: { n: 'Кофемашина', price: 40, w: 0.65, d: 0.5, noise: 1, d_: 'Бодрящий кофе: 90 секунд без усталости. Гудит при работе.', mk(g, f) { bx(g, 0.65, 0.85, 0.5, 0, 0.425, 0, WOOD2); bx(g, 0.3, 0.38, 0.3, 0, 1.04, 0, 0x2a2c2e); bx(g, 0.34, 0.06, 0.34, 0, 1.26, 0, 0x1a1c1e); cy(g, 0.045, 0.04, 0.08, 0.0, 0.9, 0.1, 0xeeeeee, 0, 10); f.led = bx(g, 0.04, 0.04, 0.02, 0.1, 1.15, 0.16, glowM(0xff3020, 0.8)); } },
  chest: { n: 'Ящик-хранилище', price: 45, w: 0.95, d: 0.55, chest: 1, d_: 'Вместительный ящик для вещей из рюкзака (60 мест).', mk(g) { bx(g, 0.95, 0.5, 0.55, 0, 0.25, 0, 0x5a3e24); bx(g, 0.97, 0.07, 0.57, 0, 0.53, 0, 0x6a4a2e); for (const s of [-1, 1]) bx(g, 0.07, 0.52, 0.58, s * 0.3, 0.26, 0, 0x2a2a2a, { metalness: 0.6 }); bx(g, 0.09, 0.1, 0.03, 0, 0.42, 0.29, 0xb0a040, { metalness: 0.7 }); } },
  rug: { n: 'Ковёр', price: 20, w: 2.4, d: 1.6, flat: 1, d_: 'Мягкий ковёр под ногами. Просто красиво.', mk(g) { bx(g, 2.4, 0.02, 1.6, 0, 0.012, 0, 0x6a2e2e); bx(g, 2.1, 0.022, 1.3, 0, 0.013, 0, 0x8a4a3a); bx(g, 1.7, 0.024, 0.9, 0, 0.014, 0, 0x6a2e2e); bx(g, 1.2, 0.026, 0.4, 0, 0.015, 0, 0xc8a050); } },
  plant: { n: 'Растение в горшке', price: 15, w: 0.5, d: 0.5, d_: 'Живой зелёный уголок.', mk(g) { cy(g, 0.2, 0.15, 0.32, 0, 0.16, 0, 0x9a5a3a); cy(g, 0.18, 0.18, 0.02, 0, 0.32, 0, 0x3a2a1a); for (let i = 0; i < 7; i++) { const a = i * 0.9, l = bx(g, 0.1, 0.5 + (i % 3) * 0.12, 0.03, Math.sin(a) * 0.1, 0.6 + (i % 3) * 0.06, Math.cos(a) * 0.1, i % 2 ? 0x3a8a3a : 0x2a7a32); l.rotation.set(Math.cos(a) * 0.4, a, Math.sin(a) * 0.4); } } },
  aquarium: { n: 'Аквариум', price: 80, w: 1.15, d: 0.45, d_: 'Мягкое голубое свечение и рыбки.', mk(g, f) { bx(g, 1.15, 0.6, 0.45, 0, 0.3, 0, 0x2a2a2e); bx(g, 1.05, 0.5, 0.38, 0, 0.88, 0, mat(0x9ad8e8, { transparent: true, opacity: 0.3 })); bx(g, 1.0, 0.44, 0.34, 0, 0.87, 0, glowM(0x30c0d8, 0.5)); bx(g, 1.0, 0.05, 0.34, 0, 0.66, 0, 0xd8c890); bx(g, 1.15, 0.04, 0.45, 0, 1.15, 0, 0x2a2a2e); f.fish = [0, 1, 2].map(i => bx(g, 0.07, 0.04, 0.02, 0, 0.9 + i * 0.07, 0, [0xff8a30, 0xffe040, 0xff5080][i], { emissive: 0x884420 })); } },
  heater: { n: 'Обогреватель', price: 35, w: 0.45, d: 0.3, light: [0xff9a50, 1.5], d_: 'Греет: рядом силы восстанавливаются быстрее.', mk(g, f) { bx(g, 0.45, 0.6, 0.28, 0, 0.3, 0, 0x2a2c30); f.bars = [0, 1, 2, 3].map(i => bx(g, 0.34, 0.03, 0.02, 0, 0.18 + i * 0.1, 0.15, glowM(0xff6a20, 0))); bx(g, 0.1, 0.04, 0.1, 0, 0.62, 0, 0x555555); } },
  workbench: { n: 'Верстак мастерской', price: 90, w: 1.7, d: 0.8, d_: 'Перерабатывай хлам в стройматериалы: гвозди, листы, доски, стекло.', mk(g) { bx(g, 1.7, 0.1, 0.8, 0, 0.9, 0, 0x8a6a42); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.1, 0.9, 0.1, sx * 0.75, 0.45, sz * 0.32, 0x5a3e24); bx(g, 1.6, 0.06, 0.7, 0, 0.3, 0, 0x6a4a2e); bx(g, 0.3, 0.14, 0.2, -0.5, 1.02, 0.1, 0x555a60, { metalness: 0.6 }); bx(g, 0.08, 0.1, 0.2, -0.5, 1.12, 0.1, 0x888888, { metalness: 0.7 }); cy(g, 0.012, 0.012, 0.3, 0.3, 0.99, 0.0, 0xc04030, 0, 6).rotation.z = 1.5708; bx(g, 0.22, 0.1, 0.12, 0.6, 0.99, 0.15, 0x3a5a8a); bx(g, 1.4, 0.5, 0.04, 0, 1.4, -0.38, 0x6a5a40); for (let i = 0; i < 5; i++) bx(g, 0.04, 0.3, 0.03, -0.55 + i * 0.28, 1.4, -0.35, 0x999999, { metalness: 0.6 }); } },
  garden: { n: 'Грядка с зеленью', price: 50, w: 1.4, d: 0.7, d_: 'Раз в день даёт свежий рацион.', mk(g) { bx(g, 1.4, 0.3, 0.7, 0, 0.15, 0, 0x6a4a2e); bx(g, 1.3, 0.04, 0.6, 0, 0.3, 0, 0x3a2a1a); for (let i = 0; i < 6; i++) { const l = bx(g, 0.1, 0.3 + (i % 3) * 0.08, 0.04, -0.5 + i * 0.2, 0.48, (i % 2 ? 0.12 : -0.12), i % 2 ? 0x3a9a3a : 0x2a8a32); l.rotation.z = (i - 2.5) * 0.08; } } },
  bookcase: { n: 'Книжный шкаф', price: 40, w: 1.25, d: 0.42, d_: 'Полки с книгами.', mk(g) { bx(g, 1.25, 1.85, 0.42, 0, 0.925, -0.0, 0x4a3420); for (let r = 0; r < 4; r++) { bx(g, 1.15, 0.03, 0.38, 0, 0.3 + r * 0.45, 0.02, 0x6a4a2e); for (let i = 0; i < 9; i++) bx(g, 0.07, 0.3, 0.26, -0.5 + i * 0.125, 0.47 + r * 0.45, 0.04, [0x8a3a3a, 0x3a5a8a, 0x6a8a3a, 0xc8a850, 0x5a3a6a][(i + r) % 5]); } } },
};
let PL = H.placed; const mpOn = () => !!(window.MPX && MPX.on()), isClient = () => mpOn() && MPX.role() === 'client', nid = () => mpOn() ? MPX.me() + ':' + (++H.n) : ++H.n, send = m => { if (mpOn()) MPX.send(m); }, sync = f => send({ t: 'fs', id: f.id, on: !!f.on, bin: f.bin || 0 });
const KEYS = Object.keys(C);
const item = k => C[k] ? { n: C[k].n, d: C[k].d_, use: () => { H.stash[k] = (H.stash[k] || 0) + 1; E.persist(); E.toast('🛋 ' + C[k].n + ' на складе дома. Открой 🏠, чтобы поставить.', 4500); } } : null;
const list = () => KEYS.map(k => ({ k, n: C[k].n, d: C[k].d_, price: C[k].price }));
// ---- свет ----
const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); scene.add(l); return l; });
// ---- расстановка ----
const meshes = new Map(); let sitting = null, placing = null, trash = [], trashT = 30, panel = null;
const dims = (k, r) => (r & 1) ? [C[k].d, C[k].w] : [C[k].w, C[k].d];
const fy = (x, z) => E.ground(x, z);
function build(f) {
  const c = C[f.k], g = new THREE.Group(), o = {}; c.mk(g, o); g.position.set(f.x, fy(f.x, f.z), f.z); g.rotation.y = f.r * Math.PI / 2; scene.add(g);
  const [w, d] = dims(f.k, f.r); let box = null; if (!c.flat && !c.noColl) { box = { x0: f.x - w / 2, z0: f.z - d / 2, x1: f.x + w / 2, z1: f.z + d / 2, fid: f.id }; GFX.boxes.push(box); }
  meshes.set(f.id, { f, g, o, box }); applyState(f);
}
function unbuild(f) { const m = meshes.get(f.id); if (!m) return; scene.remove(m.g); if (m.box) { const i = GFX.boxes.indexOf(m.box); if (i >= 0) GFX.boxes.splice(i, 1); } meshes.delete(f.id); if (sitting && sitting.f === f) stand(); }
function applyState(f) {
  const m = meshes.get(f.id); if (!m) return; const o = m.o, on = !!f.on;
  if (o.shade) o.shade.material.emissiveIntensity = on ? 1.3 : 0; if (o.screen) o.screen.material.emissiveIntensity = on ? 0.9 : 0; if (o.bars) o.bars.forEach(b => b.material.emissiveIntensity = on ? 1.4 : 0);
  if (o.led && f.k === 'vacuum') o.led.material.color.set(on ? 0x44ff88 : 0xff4a30);
}
const overlap = (a0, a1, b0, b1) => a0 < b1 - 0.02 && a1 > b0 + 0.02;
function validAt(k, x, z, r) {
  const [w, d] = dims(k, r), x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const Z = zones().find(q => x0 >= q.x0 && x1 <= q.x1 && z0 >= q.z0 && z1 <= q.z1); if (!Z) return false;
  if (overlap(x0, x1, Z.door.x0, Z.door.x1) && overlap(z0, z1, Z.door.z0, Z.door.z1)) return false;
  if (!C[k].flat) for (const b of GFX.boxes) { if (b.off) continue; if (overlap(x0, x1, b.x0, b.x1) && overlap(z0, z1, b.z0, b.z1)) return false; if (b.fid) continue; }
  if (!C[k].flat && Math.abs(P.x - x) < w / 2 + 0.3 && Math.abs(P.z - z) < d / 2 + 0.3) return false;
  return true;
}
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x44ff88, transparent: true, opacity: 0.45, depthWrite: false });
function startPlace(k) {
  if (!(H.stash[k] > 0)) return; if (!zoneAt(P.x, P.z, 0.4)) return E.toast('Заходи в дом или в свою мастерскую: мебель ставится внутри.');
  closeUI(); const g = new THREE.Group(), o = {}; C[k].mk(g, o); g.traverse(m => { if (m.isMesh) { m.material = ghostMat; m.castShadow = false; } }); scene.add(g);
  placing = { k, r: 0, x: 0, z: 0, ok: false, g }; showPanel();
}
function showPanel() {
  if (panel) panel.remove(); panel = document.createElement('div'); panel.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:56;display:flex;gap:8px;align-items:center;background:#020d07cc;padding:6px 10px;border:1px solid #4c4;color:#8f8;font:14px monospace';
  const t = document.createElement('span'); t.textContent = C[placing.k].n + ': ведёшь взглядом'; panel.appendChild(t);
  const mkb = (txt, fn) => { const b = document.createElement('button'); b.className = 'pbtn small'; b.textContent = txt; b.style.cssText = 'margin:0;padding:8px 12px;font-size:14px'; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); }); panel.appendChild(b); };
  mkb('↻ ПОВЕРНУТЬ', () => { placing.r = (placing.r + 1) % 4; placing.g.rotation.y = placing.r * Math.PI / 2; });
  mkb('✔ ПОСТАВИТЬ', () => { if (!placing.ok) return E.toast('Тут не поставить.'); const k = placing.k; H.stash[k]--; if (!H.stash[k]) delete H.stash[k]; const f = { id: nid(), k, x: placing.x, z: placing.z, r: placing.r, on: false, bin: 0 }; PL.push(f); build(f); send({ t: 'fp', f }); E.persist(); E.beep(480, 0.1, 0.1); endPlace(); });
  mkb('✕', () => { endPlace(); });
  document.body.appendChild(panel);
}
function endPlace() { if (placing) scene.remove(placing.g); placing = null; if (panel) { panel.remove(); panel = null; } }
function pickUp(f) { send({ t: 'fk', id: f.id }); unbuild(f); PL.splice(PL.indexOf(f), 1); H.stash[f.k] = (H.stash[f.k] || 0) + 1; E.persist(); }
// ---- сидение ----
function sit(f) { sitting = { f }; E.calm(); E.beep(300, 0.1, 0.06); E.toast('Ты сидишь. Двинься, чтобы встать.', 2500); EXTRA.eyeDrop = 0.55; E.setYaw(f.r * Math.PI / 2 + Math.PI); }
function stand() { if (!sitting) return; const f = sitting.f, a = f.r * Math.PI / 2, dm = dims(f.k, f.r), off = ((f.r & 1) ? dm[0] : dm[1]) / 2 + 0.7; P.x = f.x + Math.sin(a) * off; P.z = f.z + Math.cos(a) * off; EXTRA.eyeDrop = 0; sitting = null; }
// ---- мусор и пылесос ----
const trashMats = [0x7a6a50, 0x9a9a8a, 0xb0a070, 0x6a7a8a];
function addTrash(id, x, z) {
  const g = new THREE.Group(); for (let i = 0; i < 3; i++) bx(g, 0.05 + Math.random() * 0.07, 0.03 + Math.random() * 0.03, 0.05 + Math.random() * 0.07, (Math.random() - 0.5) * 0.14, 0.02, (Math.random() - 0.5) * 0.14, trashMats[Math.random() * 4 | 0]).rotation.y = Math.random() * 3;
  g.position.set(x, fy(x, z) + 0.01, z); scene.add(g); trash.push({ g, x, z, id });
}
function spawnTrash() {
  const ZS = zones(); for (let t = 0; t < 12; t++) { const Z = ZS[Math.random() * ZS.length | 0], x = Z.x0 + 0.5 + Math.random() * (Z.x1 - Z.x0 - 1), z = Z.z0 + 0.5 + Math.random() * (Z.z1 - Z.z0 - 1); if (Z.door && x > Z.door.x0 && x < Z.door.x1 && z > Z.door.z0 && z < Z.door.z1) continue; if (GFX.boxes.some(b => !b.off && x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25)) continue;
    const id = nid(); addTrash(id, x, z); send({ t: 'ft', id, x: +x.toFixed(2), z: +z.toFixed(2) }); return; }
}
function giveJunk(n) { const T = ['plastic', 'tincan', 'scrap', 'cloth', 'tape']; let got = 0; for (let i = 0; i < n; i++) { if (window.ITEMS && ITEMS.give(T[Math.random() * T.length | 0])) got++; } return got; }
function vacStep(f, m, dt) {
  const v = m.v = m.v || { h: Math.random() * 6.28, t: 0, snd: 0, wt: 0 }, sp = 0.45;
  const Z = zoneAt(f.x, f.z, 0.1) || IN; let tx = null, tz = null, bd = 1e9; for (const t of trash) { if (zoneAt(t.x, t.z, 0.1) !== Z) continue; const d = Math.hypot(t.x - f.x, t.z - f.z); if (d < bd) { bd = d; tx = t.x; tz = t.z; } }
  if (tx != null) { const want = Math.atan2(tx - f.x, tz - f.z); let dh = want - v.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); v.h += Math.max(-4 * dt, Math.min(4 * dt, dh)); } else if ((v.wt -= dt) <= 0) { v.h += (Math.random() - 0.5) * 3; v.wt = 2 + Math.random() * 3; }
  const nx = f.x + Math.sin(v.h) * sp * dt, nz = f.z + Math.cos(v.h) * sp * dt, r = 0.2;
  const blocked = nx < Z.x0 + r || nx > Z.x1 - r || nz < Z.z0 + r || nz > Z.z1 - r || GFX.boxes.some(b => !b.off && nx > b.x0 - r && nx < b.x1 + r && nz > b.z0 - r && nz < b.z1 + r);
  if (blocked) { v.h += 1.2 + Math.random() * 1.8; v.wt = 3; } else { f.x = nx; f.z = nz; }
  m.g.position.set(f.x, fy(f.x, f.z), f.z); m.g.rotation.y = v.h;
  for (let i = trash.length - 1; i >= 0; i--) { const t = trash[i]; if (Math.hypot(t.x - f.x, t.z - f.z) < 0.28) { scene.remove(t.g); trash.splice(i, 1); f.bin++; send({ t: 'ftx', id: t.id }); sync(f); E.beep(240, 0.06, 0.05); if (f.bin >= BIN) { f.on = false; applyState(f); sync(f); E.persist(); E.beep(700, 0.12, 0.08); } } }
  if ((v.snd -= dt) <= 0) { v.snd = 2.2; E.noise(f.x, f.z, 17); }
  const dp = Math.hypot(P.x - f.x, P.z - f.z); if (dp < 18 && (v.h8 = (v.h8 || 0) + dt) > 0.28) { v.h8 = 0; E.beep(70 + Math.random() * 15, 0.3, 0.05 * (1 - dp / 18)); }
}
// ---- взаимодействие ----
const hold = {};
function actionOf(f) {
  const k = f.k, c = C[k];
  if (c.sit) return sitting && sitting.f === f ? { l: 'встать', u: stand } : { l: 'сесть — ' + c.n, u: () => sit(f) };
  if (k === 'vacuum') return f.bin > 0 && !f.on ? { l: 'опорожнить пылесос (мусор: ' + f.bin + ')', u: () => { const n = giveJunk(f.bin); f.bin = 0; sync(f); E.persist(); E.beep(420, 0.1, 0.08); E.toast(n ? 'Из пылесоса: ' + n + ' предм. в рюкзак' : 'Рюкзак полон.'); } } : { l: f.on ? 'выключить пылесос' : 'включить пылесос', u: () => { f.on = !f.on; applyState(f); sync(f); E.persist(); E.beep(f.on ? 520 : 300, 0.1, 0.08); } };
  if (k === 'lamp' || k === 'heater' || k === 'tv' || k === 'radio') return { l: (f.on ? 'выключить — ' : 'включить — ') + c.n, u: () => { f.on = !f.on; applyState(f); sync(f); E.persist(); E.beep(f.on ? 600 : 350, 0.08, 0.08); } };
  if (k === 'fridge') return { l: 'открыть холодильник', u: () => { const d = E.day(); if (f.fd === d) return E.toast('Пока пусто. Завтра снова будет еда.'); if (!window.ITEMS || ITEMS.count() + 2 > E.save.invCap) return E.toast('Рюкзак полон.'); f.fd = d; ITEMS.give('can'); ITEMS.give('water'); if (Math.random() < 0.3) ITEMS.give('ration'); E.persist(); E.beep(420, 0.1, 0.08); E.toast('🥫💧 Еда из холодильника'); } };
  if (k === 'coffee') return { l: 'сварить кофе', u: () => { const t = performance.now(); if (f.cd && t < f.cd) return E.toast('Кофемашина греется.'); f.cd = t + 45000; if (window.ITEMS && ITEMS.buff) ITEMS.buff(90); E.noise(f.x, f.z, 15); E.beep(180, 0.5, 0.08); E.toast('☕ Бодрость: 90 секунд без усталости'); } };
  if (k === 'workbench') return { l: 'работать за верстаком', u: () => window.BUILD && BUILD.workshop() };
  if (k === 'garden') return { l: 'собрать урожай', u: () => { const d = E.day(); if (f.gd === d) return E.toast('Пока ничего не выросло. Завтра.'); if (!window.ITEMS || ITEMS.count() + 1 > E.save.invCap) return E.toast('Рюкзак полон.'); f.gd = d; ITEMS.give('ration'); E.persist(); E.beep(420, 0.1, 0.08); E.toast('🍱 Урожай с грядки'); } };
  if (k === 'chest') return { l: 'открыть ящик', u: () => openUI() };
  return null;
}
const near0 = EXTRA.near;
EXTRA.near = p => {
  if (!placing && !E.busy()) {
    let best = null, bd = 1.8; for (const [, m] of meshes) { const f = m.f; if (C[f.k].flat) continue; const [w, d] = dims(f.k, f.r), dx = Math.max(Math.abs(p.x - f.x) - w / 2, 0), dz = Math.max(Math.abs(p.z - f.z) - d / 2, 0), dist = Math.hypot(dx, dz); if (dist < bd && actionOf(f)) { bd = dist; best = f; } }
    let tb = null, td = 1.2; for (const t of trash) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < td) { td = d; tb = t; } }
    if (tb && (!best || td < bd)) return { label: () => 'подобрать мусор', use: () => { scene.remove(tb.g); trash.splice(trash.indexOf(tb), 1); send({ t: 'ftx', id: tb.id }); const n = giveJunk(1); E.beep(300, 0.05, 0.06); E.toast(n ? 'Мусор собран (в рюкзак: полезная мелочь)' : 'Рюкзак полон.'); } };
    if (best) { const f = best, a = actionOf(f); return { label: () => actionOf(f).l, use: () => actionOf(f).u() }; }
  }
  return near0 ? near0(p) : null;
};
// ---- интерфейс ----
const ov = document.createElement('div'); ov.id = 'hmOv'; ov.className = 'hide'; ov.style.cssText = 'position:fixed;inset:0;z-index:55;background:#020d07ee;color:#8f8;font:15px monospace;display:flex;flex-direction:column;padding:10px 14px;gap:6px;overflow:hidden'; document.body.appendChild(ov);
const st = document.createElement('style'); st.textContent = '#hmOv.hide{display:none}#hmOv .row{display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid #2a5a2a;margin:3px 0}#hmOv .row b{color:#cfc}#hmOv .row .d{opacity:.7;font-size:12px;flex:1}#hmOv h4{margin:8px 0 2px;color:#ffe9a0}#hmOv .pbtn{margin:0;padding:6px 10px;font-size:13px}'; document.head.appendChild(st);
function render() {
  ov.innerHTML = ''; const top = document.createElement('div'); top.style.cssText = 'display:flex;align-items:center;gap:8px'; top.innerHTML = '<b style="flex:1;font-size:17px">🏠 ДОМ</b>'; const x = document.createElement('button'); x.className = 'pbtn'; x.textContent = '✕'; x.onclick = closeUI; top.appendChild(x); ov.appendChild(top);
  const body = document.createElement('div'); body.style.cssText = 'overflow-y:auto;flex:1'; ov.appendChild(body);
  const sec = t => { const h = document.createElement('h4'); h.textContent = t; body.appendChild(h); };
  const row = (e, name, desc, btns) => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<b>' + name + '</b><span class="d">' + (desc || '') + '</span>'; btns.forEach(([t, fn]) => { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = t; b.onclick = fn; r.appendChild(b); }); body.appendChild(r); };
  sec('СКЛАД МЕБЕЛИ (заказывай в магазине, раздел ДОМ)'); const sk = Object.keys(H.stash); if (!sk.length) { const d = document.createElement('div'); d.style.opacity = 0.7; d.textContent = 'Пусто.'; body.appendChild(d); }
  sk.forEach(k => row(0, C[k].n + ' ×' + H.stash[k], C[k].d_, [['поставить', () => startPlace(k)]]));
  sec('СТОИТ В ДОМЕ'); if (!PL.length) { const d = document.createElement('div'); d.style.opacity = 0.7; d.textContent = 'Пока ничего.'; body.appendChild(d); }
  PL.forEach(f => { const locked = f.k === 'chest' && Object.keys(H.chest).length; row(0, C[f.k].n, f.k === 'vacuum' ? 'мусор в баке: ' + f.bin + '/' + BIN : '', locked ? [] : [['убрать', () => { pickUp(f); render(); }]]); });
  const hasChest = PL.some(f => f.k === 'chest');
  if (hasChest) {
    const inv = E.save.inv, ct = H.chest, total = Object.values(ct).reduce((a, b) => a + b, 0); sec('ЯЩИК: ' + total + '/' + CHEST_CAP + ' · в нём'); const ck = Object.keys(ct); if (!ck.length) { const d = document.createElement('div'); d.style.opacity = 0.7; d.textContent = 'Пусто.'; body.appendChild(d); }
    ck.forEach(k => row(0, (window.ITEMS && ITEMS.name ? ITEMS.name(k) : k) + ' ×' + ct[k], '', [['взять', () => { if (ITEMS.count() >= E.save.invCap) return E.toast('Рюкзак полон.'); ct[k]--; if (!ct[k]) delete ct[k]; inv[k] = (inv[k] || 0) + 1; E.persist(); render(); }]]));
    sec('РЮКЗАК → ящик'); const ik = Object.keys(inv); if (!ik.length) { const d = document.createElement('div'); d.style.opacity = 0.7; d.textContent = 'Рюкзак пуст.'; body.appendChild(d); }
    ik.forEach(k => row(0, (ITEMS.name ? ITEMS.name(k) : k) + ' ×' + inv[k], '', [['в ящик', () => { if (total >= CHEST_CAP) return E.toast('Ящик полон.'); inv[k]--; if (!inv[k]) delete inv[k]; ct[k] = (ct[k] || 0) + 1; E.persist(); render(); }]]));
  }
}
function openUI() { render(); ov.classList.remove('hide'); }
function closeUI() { ov.classList.add('hide'); }
const btn = document.createElement('div'); btn.className = 'btn'; btn.id = 'bHome'; btn.textContent = '🏠'; btn.style.cssText = 'right:14px;top:154px;width:52px;height:52px;font-size:24px'; document.body.appendChild(btn);
btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ov.classList.contains('hide') ? openUI() : closeUI(); });
// ---- покадровая логика ----
let lt = 0, radioT = 0, tvT = 0, noiseT = 0, htT = 0; const u0 = EXTRA.update;
EXTRA.update = function (dt, p, moving, api) {
  if (u0) u0.apply(this, arguments);
  const now = performance.now() / 1000;
  if (placing) {
    const dir = new THREE.Vector3(); E.camera.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1, dd = Math.max(1.3, Math.max(C[placing.k].w, C[placing.k].d) / 2 + 0.9);
    placing.x = Math.round((P.x + dir.x / l * dd) * 4) / 4; placing.z = Math.round((P.z + dir.z / l * dd) * 4) / 4; placing.ok = validAt(placing.k, placing.x, placing.z, placing.r);
    placing.g.position.set(placing.x, fy(placing.x, placing.z), placing.z); ghostMat.color.set(placing.ok ? 0x44ff88 : 0xff4444);
  }
  if (sitting) { const f = sitting.f; if (moving || E.busy()) stand(); else { P.x = f.x; P.z = f.z; E.setStam(Math.min(E.maxStam(), E.stam() + 28 * dt)); if ((htT += dt) > 1) { htT = 0; E.calm(); } } }
  if ((trashT -= dt) <= 0) { trashT = 40 + Math.random() * 40; if (!isClient() && trash.length < 10 && PL.length) spawnTrash(); }
  let emit = [];
  for (const [, m] of meshes) {
    const f = m.f, k = f.k;
    if (k === 'vacuum' && f.on && !isClient()) { vacStep(f, m, dt); if (mpOn() && (m.fvT = (m.fvT || 0) - dt) <= 0) { m.fvT = 0.25; send({ t: 'fv', id: f.id, x: +f.x.toFixed(2), z: +f.z.toFixed(2), h: m.v ? +m.v.h.toFixed(2) : 0 }); } }
    if (k === 'vacuum' && f.on && isClient() && m.tgt) { const kk = Math.min(1, dt * 6); f.x += (m.tgt.x - f.x) * kk; f.z += (m.tgt.z - f.z) * kk; m.g.position.set(f.x, fy(f.x, f.z), f.z); m.g.rotation.y = m.tgt.h; const dp = Math.hypot(P.x - f.x, P.z - f.z); if (dp < 18 && (m.hum = (m.hum || 0) + dt) > 0.28) { m.hum = 0; E.beep(70 + Math.random() * 15, 0.3, 0.05 * (1 - dp / 18)); } }
    if (k === 'aquarium' && m.o.fish) m.o.fish.forEach((b, i) => { b.position.x = Math.sin(now * (0.5 + i * 0.25) + i * 2) * 0.4; b.position.z = Math.cos(now * 0.4 + i) * 0.1; b.rotation.y = Math.cos(now * (0.5 + i * 0.25) + i * 2) > 0 ? 0 : Math.PI; });
    if (f.on) {
      const dp = Math.hypot(P.x - f.x, P.z - f.z);
      if (k === 'lamp' || k === 'tv' || k === 'heater') emit.push({ f, d: dp, y: k === 'lamp' ? 1.5 : 1.0 });
      if (k === 'tv' && m.o.screen) { m.o.screen.material.emissive.setHSL(0.58 + Math.random() * 0.05, 0.6, 0.25 + Math.random() * 0.25); if (dp < 14 && now - tvT > 0.4) { tvT = now; E.noiseBurst(2600, 0.6, 'highpass', 0.35, 0.025 * (1 - dp / 14), 0); } if (now - noiseT > 4) { noiseT = now; E.noise(f.x, f.z, 11); } }
      if (k === 'radio') { const tune = [392, 440, 523, 440, 392, 330, 392, 294]; if (now - radioT > 0.5) { radioT = now; f.nt = ((f.nt || 0) + 1) % tune.length; if (dp < 16) E.beep(tune[f.nt], 0.4, 0.05 * (1 - dp / 16)); } if (now - noiseT > 4) { noiseT = now; E.noise(f.x, f.z, 13); } }
      if (k === 'heater' && dp < 3.5) E.setStam(Math.min(E.maxStam(), E.stam() + 9 * dt));
    }
  }
  emit.sort((a, b) => a.d - b.d); lights.forEach((L, i) => { const e = emit[i]; if (!e) { L.intensity = 0; return; } const c = C[e.f.k].light; L.color.set(c[0]); L.position.set(e.f.x, fy(e.f.x, e.f.z) + e.y, e.f.z); L.intensity = c[1] * (e.f.k === 'tv' ? 0.7 + Math.random() * 0.5 : 1); });
};
PL.forEach(build);
function clearAll() { for (const m of [...meshes.values()]) unbuild(m.f); for (const t of trash) scene.remove(t.g); trash.length = 0; }
if (window.MPX) {
  const byId = id => PL.find(x => x.id === id);
  MPX.h.fp = m => { if (byId(m.f.id)) return; PL.push(m.f); build(m.f); };
  MPX.h.fk = m => { const f = byId(m.id); if (!f) return; unbuild(f); PL.splice(PL.indexOf(f), 1); };
  MPX.h.fs = m => { const f = byId(m.id); if (!f) return; f.on = m.on; f.bin = m.bin; applyState(f); };
  MPX.h.fv = m => { const mm = meshes.get(m.id); if (mm) mm.tgt = { x: m.x, z: m.z, h: m.h }; };
  MPX.h.ft = m => { if (!trash.some(t => t.id === m.id)) addTrash(m.id, m.x, m.z); };
  MPX.h.ftx = m => { const i = trash.findIndex(t => t.id === m.id); if (i >= 0) { scene.remove(trash[i].g); trash.splice(i, 1); } };
  MPX.snap.home = () => ({ placed: PL, trash: trash.map(t => ({ id: t.id, x: t.x, z: t.z })) });
  MPX.apply.home = s => { clearAll(); PL = []; ((s && s.placed) || []).forEach(f => { PL.push(f); build(f); }); ((s && s.trash) || []).forEach(t => addTrash(t.id, t.x, t.z)); };
  MPX.leaveH.push(() => { clearAll(); PL = H.placed; PL.forEach(build); });
}
window.HOME = { item, list, open: openUI, catalog: k => C[k] };
};
