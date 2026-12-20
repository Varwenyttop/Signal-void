// Предметы, рюкзак и крафт в духе Voices of the Void. ITEMS_INIT(env) вызывается из game.js внутри замыкания.
window.ITEMS_INIT = function (E) {
const THREE = window.THREE, save = E.save, scene = E.scene, P = E.P;
save.inv = save.inv || {}; save.invCap = save.invCap || 14;
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, emissive: c, emissiveIntensity: 0.07 }, o || {}));
const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; return o; };
const cyl = (r, h, x, y, z, m, n) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n || 10), m); o.position.set(x, y, z); o.castShadow = true; return o; };
const tor = (r, t, x, y, z, m) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 14), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
const G = (...a) => { const g = new THREE.Group(); a.forEach(o => g.add(o)); return g; };
// тип: название, значок, описание, модель, [действие]
const IT = {
  batt: { n: 'Батарейка', e: '🔋', d: 'Подзаряжает фонарь на 35%.', mk: () => G(cyl(0.04, 0.14, 0, 0.07, 0, M(0x222222)), cyl(0.041, 0.05, 0, 0.1, 0, M(0xe6c020))), act: 'вставить' },
  can: { n: 'Консерва', e: '🥫', d: 'Сытная еда: минуту не устаёшь.', mk: () => G(cyl(0.07, 0.11, 0, 0.055, 0, M(0x9a9a9a)), cyl(0.0715, 0.05, 0, 0.055, 0, M(0xc04a2a))), act: 'съесть' },
  water: { n: 'Бутылка воды', e: '💧', d: 'Глоток воды: 30 секунд без усталости.', mk: () => G(cyl(0.05, 0.2, 0, 0.1, 0, M(0x6aa8e0, { transparent: true, opacity: 0.7 })), cyl(0.03, 0.04, 0, 0.22, 0, M(0x2a5aa0))), act: 'выпить' },
  cloth: { n: 'Ткань', e: '🧵', d: 'Материал для аптечек и рюкзака.', mk: () => G(bx(0.3, 0.035, 0.22, 0, 0.02, 0, M(0x6a7a8a)), bx(0.22, 0.035, 0.16, 0.02, 0.05, 0.02, M(0x7a8a98))) },
  wire: { n: 'Провод', e: '🔌', d: 'Моток медного провода.', mk: () => G(tor(0.09, 0.022, 0, 0.03, 0, M(0xd07a2a)), tor(0.09, 0.022, 0, 0.065, 0, M(0xd07a2a))) },
  board: { n: 'Плата', e: '📟', d: 'Микросхемы для электроники.', mk: () => G(bx(0.18, 0.02, 0.13, 0, 0.012, 0, M(0x2a7a3a)), bx(0.05, 0.02, 0.05, -0.03, 0.03, 0, M(0x161616)), bx(0.03, 0.015, 0.03, 0.04, 0.025, 0.03, M(0xb0a040))) },
  scrap: { n: 'Металлолом', e: '🔩', d: 'Ржавые детали.', mk: () => G(bx(0.14, 0.05, 0.08, 0, 0.025, 0, M(0x7a6a5a)), bx(0.08, 0.04, 0.1, 0.05, 0.06, 0.03, M(0x5a626a))) },
  bulb: { n: 'Лампочка', e: '💡', d: 'Целая лампочка.', mk: () => G(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0xfff0c0, { emissiveIntensity: 0.35 })), cyl(0.03, 0.05, 0, -0.07, 0, M(0x888888))), y: 0.1 },
  tape: { n: 'Изолента', e: '🧷', d: 'Синяя изолента.', mk: () => G(tor(0.05, 0.025, 0, 0.03, 0, M(0x2a5aa0))) },
  plastic: { n: 'Пластик', e: '🧴', d: 'Куски пластика.', mk: () => G(bx(0.18, 0.06, 0.12, 0, 0.03, 0, M(0xc8d0d4)), bx(0.1, 0.05, 0.08, 0.03, 0.08, 0.02, M(0xa8b4b8))) },
  tincan: { n: 'Пустая банка', e: '🥤', d: 'Годится для самоделок.', mk: () => G(cyl(0.06, 0.1, 0, 0.05, 0, M(0xb0b0b0))) },
  plank: { n: 'Доски', e: '🪵', d: 'Стройматериал: идёт на склад стройки.', mat: 1, mk: () => G(bx(0.6, 0.04, 0.1, 0, 0.02, -0.06, M(0xb08a58)), bx(0.6, 0.04, 0.1, 0, 0.02, 0.06, M(0xa07a4a)), bx(0.6, 0.04, 0.1, 0.02, 0.06, 0, M(0xb89462))) },
  cement: { n: 'Цемент', e: '🧱', d: 'Мешок цемента, идёт на склад стройки.', mat: 1, mk: () => G(bx(0.4, 0.12, 0.26, 0, 0.06, 0, M(0x9a9a92)), bx(0.2, 0.04, 0.001 + 0.14, 0, 0.1, 0.0, M(0x2a5aa0))) },
  glass: { n: 'Стекло', e: '🪟', d: 'Оконное стекло для стройки.', mat: 1, mk: () => G(bx(0.34, 0.012, 0.26, 0, 0.01, 0, M(0xb8e0ec, { transparent: true, opacity: 0.55 })), bx(0.36, 0.01, 0.01, 0, 0.012, 0.13, M(0xaaaaaa))) },
  nails: { n: 'Гвозди', e: '📌', d: 'Коробка гвоздей для стройки.', mat: 1, mk: () => G(bx(0.14, 0.06, 0.1, 0, 0.03, 0, M(0x8a6a3a)), cyl(0.01, 0.1, 0.0, 0.1, 0.0, M(0x999999))) },
  sheet: { n: 'Кровельный лист', e: '🔲', d: 'Лист оцинковки для стройки.', mat: 1, mk: () => G(bx(0.6, 0.015, 0.4, 0, 0.01, 0, M(0x8a9298, { metalness: 0.5 })), bx(0.6, 0.02, 0.02, 0, 0.02, 0.0, M(0x6a7278)), bx(0.6, 0.02, 0.02, 0, 0.02, 0.12, M(0x6a7278))) },
  cell: { n: 'Аккумулятор', e: '🔋', d: 'Полностью заряжает фонарь.', mk: () => G(bx(0.12, 0.07, 0.2, 0, 0.035, 0, M(0x2c3a30)), bx(0.12, 0.02, 0.06, 0, 0.075, 0, M(0x3cff90))), act: 'зарядить' },
  medkit: { n: 'Аптечка', e: '💊', d: 'Успокаивает, 90 секунд без усталости.', mk: () => G(bx(0.28, 0.12, 0.2, 0, 0.06, 0, M(0xe8e8e0)), bx(0.14, 0.125, 0.04, 0, 0.06, 0, M(0xc02820)), bx(0.04, 0.125, 0.14, 0, 0.06, 0, M(0xc02820))), act: 'применить' },
  ration: { n: 'Рацион', e: '🍱', d: 'Две минуты без усталости, +20% фонарю.', mk: () => G(bx(0.2, 0.08, 0.14, 0, 0.04, 0, M(0x6a7a3a)), bx(0.21, 0.02, 0.06, 0, 0.09, 0, M(0xc8b050))), act: 'съесть' },
  decoy: { n: 'Шумелка', e: '📢', d: 'Брось подальше: 25 секунд пищит и зовёт на шум.', mk: () => G(cyl(0.07, 0.1, 0, 0.05, 0, M(0x7a7a7a)), new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })), cyl(0.008, 0.14, 0.04, 0.16, 0, M(0x333333))), act: 'бросить', thr: 1 },
  flare: { n: 'Сигнальная шашка', e: '🧨', d: 'Бросок: яркий красный свет на 90 секунд.', mk: () => G(cyl(0.03, 0.22, 0, 0.03, 0, M(0xc02820)), cyl(0.032, 0.03, 0, 0.14, 0, M(0x2a2a2a))), act: 'бросить', thr: 1, rot: 1 },
  lantern: { n: 'Лампа-маяк', e: '🏮', d: 'Поставь на землю: тёплый свет 5 минут.', mk: () => G(cyl(0.09, 0.04, 0, 0.02, 0, M(0x333333)), cyl(0.07, 0.16, 0, 0.12, 0, M(0xffe0a0, { transparent: true, opacity: 0.8, emissiveIntensity: 0.4 })), cyl(0.09, 0.03, 0, 0.22, 0, M(0x333333))), act: 'поставить' },
  alarm: { n: 'Растяжка-сигнализация', e: '🪤', d: 'Поставь: звенит, если рядом кто-то ходит.', mk: () => G(cyl(0.02, 0.2, -0.3, 0.1, 0, M(0x6a4a2a)), cyl(0.02, 0.2, 0.3, 0.1, 0, M(0x6a4a2a)), cyl(0.04, 0.05, 0, 0.1, 0, M(0xb0b0b0)), bx(0.6, 0.008, 0.008, 0, 0.1, 0, M(0xd0d0d0))), act: 'поставить' },
  backpack: { n: 'Большой рюкзак', e: '🎒', d: 'Вместимость рюкзака +6 навсегда.', mk: () => G(bx(0.3, 0.38, 0.16, 0, 0.19, 0, M(0x4a5a3a)), bx(0.22, 0.14, 0.06, 0, 0.12, 0.1, M(0x3a4a2e))), act: 'надеть' },
};
const RAW = ['batt', 'can', 'water', 'cloth', 'wire', 'board', 'scrap', 'bulb', 'tape', 'plastic', 'tincan'];
const REC = [
  { out: 'cell', need: { batt: 2, wire: 1 } }, { out: 'medkit', need: { cloth: 1, water: 1, plastic: 1 } }, { out: 'ration', need: { can: 1, water: 1 } },
  { out: 'decoy', need: { tincan: 1, board: 1, batt: 1 } }, { out: 'flare', need: { cloth: 1, scrap: 1, tape: 1 } }, { out: 'lantern', need: { bulb: 1, batt: 1, wire: 1, plastic: 1 } },
  { out: 'alarm', need: { wire: 1, tincan: 2 } }, { out: 'backpack', need: { cloth: 3, tape: 1, plastic: 2 } },
];
const TH = { 'МЕТЕОСТАНЦИЯ': ['batt', 'wire', 'board', 'bulb', 'tape'], 'СТОРОЖКА': ['can', 'water', 'cloth', 'tape', 'batt'], 'НАСОСНАЯ': ['scrap', 'wire', 'tape', 'plastic', 'tincan'], 'МЕДПУНКТ': ['cloth', 'water', 'plastic', 'cloth', 'medkit'], 'СКЛАД': ['can', 'water', 'tincan', 'batt', 'plastic'], 'ГАРАЖ': ['scrap', 'batt', 'wire', 'tape', 'tincan'], 'УЗЕЛ СВЯЗИ': ['board', 'wire', 'bulb', 'batt', 'plastic'], 'БУНКЕР-АРХИВ': ['can', 'batt', 'board', 'scrap', 'ration'] };
const count = () => Object.values(save.inv).reduce((a, b) => a + b, 0), has = k => save.inv[k] || 0;
const add = (k, n) => { save.inv[k] = has(k) + (n || 1); }, take = (k, n) => { save.inv[k] = Math.max(0, has(k) - (n || 1)); if (!save.inv[k]) delete save.inv[k]; };
// ---- свет: небольшой пул источников ----
const lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.7); l.visible = true; scene.add(l); l.userData.free = true; return l; });
const grabLight = (col, int) => { const l = lights.find(x => x.userData.free); if (!l) return null; l.userData.free = false; l.color.set(col); l.userData.int = int; return l; };
// ---- предметы в мире ----
const props = []; let lootDay = 0;
const make = (type, x, y, z, o) => { const m = IT[type].mk(); m.position.set(x, y, z); m.rotation.y = Math.random() * 6.28; m.traverse(c => { c.castShadow = false; }); scene.add(m); const p = Object.assign({ type, m, x, y, z, vx: 0, vy: 0, vz: 0, rest: true, kind: 'loot', t: 0, light: null }, o || {}); props.push(p); return p; };
const kill = p => { scene.remove(p.m); if (p.light) { p.light.userData.free = true; p.light.intensity = 0; } const i = props.indexOf(p); if (i >= 0) props.splice(i, 1); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function spawnDay() {
  const day = E.day(); lootDay = day; for (const p of props.slice()) if (p.kind === 'loot') kill(p);
  if (!save.loot || save.loot.day !== day) save.loot = { day, taken: [] };
  const R = rng(day * 7919 + 13), taken = new Set(save.loot.taken), put = (id, t, x, y, z) => { if (!taken.has(id)) make(t, x, y, z, { id }); };
  const home = ['batt', 'cloth', 'wire', 'can', 'water', 'tape', 'batt']; home.forEach((t, i) => { const a = R() * 6.28, r = 3 + R() * 5, x = E.SHED.x + Math.cos(a) * r, z = E.SHED.z + Math.sin(a) * r; put(day + ':h' + i, t, x, E.ground(x, z) + 0.03, z); });
  for (const b of E.BLD.built) { b.g.updateMatrixWorld(true); const th = TH[b.name] || RAW, hw = (b.w || 6) / 2, hd = (b.d || 6) / 2, n = 4 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const t = th[R() * th.length | 0], lx = (R() * 2 - 1) * (hw - 0.9), lz = -hd + 0.9 + R() * (d2(hd) - 1.8), v = b.g.localToWorld(new THREE.Vector3(lx, 0.1, lz)); put(day + ':b' + b.n + ':' + i, t, v.x, v.y, v.z); } }
  const MW = ['plank', 'plank', 'plank', 'nails', 'nails', 'cement', 'sheet', 'glass'];
  for (const b of E.BLD.built) { if (R() < 0.6) { b.g.updateMatrixWorld(true); const hw = (b.w || 6) / 2, hd = (b.d || 6) / 2, t = MW[R() * MW.length | 0], v = b.g.localToWorld(new THREE.Vector3((R() * 2 - 1) * (hw - 1), 0.1, -hd + 1 + R() * (hd * 2 - 3))); put(day + ':m' + b.n, t, v.x, v.y, v.z); } }
  for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = 20 + R() * 150, x = Math.sin(a) * r, z = -Math.cos(a) * r, t = MW[R() * MW.length | 0]; if (E.surface(x, z) === 'water' || E.BLD.built.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 4) || Math.hypot(x + 18, z + 4) < 9) continue; const gy = E.ground(x, z); if (gy < -0.3) continue; put(day + ':mw' + i, t, x, gy + 0.03, z); }
  for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = 30 + R() * 170, x = Math.sin(a) * r, z = -Math.cos(a) * r, t = RAW[R() * RAW.length | 0]; if (E.surface(x, z) === 'water' || E.BLD.built.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 4)) continue; const gy = E.ground(x, z); if (gy < -0.3) continue; put(day + ':w' + i, t, x, gy + 0.03, z); }
}
const d2 = hd => hd * 2 - 0.8;
// ---- рюкзак и действия ----
const buff = { st: 0, txt: null };
function give(k, n) { if (count() + (n || 1) > save.invCap) return false; add(k, n); E.persist(); return true; }
function useItem(k) {
  if (!has(k)) return; const it = IT[k];
  if (k === 'batt') { E.setBatt(Math.min(E.maxBatt(), E.batt() + 35)); E.toast('Фонарь подзаряжен.'); }
  else if (k === 'cell') { E.setBatt(E.maxBatt()); E.toast('Аккумулятор вставлен: фонарь полон.'); }
  else if (k === 'can') { buff.st = Math.max(buff.st, 60); E.toast('Сытно. Минуту не устаёшь.'); }
  else if (k === 'water') { buff.st = Math.max(buff.st, 30); E.toast('Глоток воды.'); }
  else if (k === 'ration') { buff.st = Math.max(buff.st, 120); E.setBatt(Math.min(E.maxBatt(), E.batt() + E.maxBatt() * 0.2)); E.toast('Рацион съеден.'); }
  else if (k === 'medkit') { buff.st = Math.max(buff.st, 90); E.calm(); E.toast('Дыхание ровнее. Руки не дрожат.'); }
  else if (k === 'backpack') { save.invCap += 6; E.toast('Рюкзак побольше: ' + save.invCap + ' мест.'); }
  else if (k === 'decoy' || k === 'flare') { const yaw = E.yaw(), dx = -Math.sin(yaw), dz = -Math.cos(yaw), p = make(k, P.x + dx * 0.6, P.y + 1.4, P.z + dz * 0.6, { kind: k, rest: false, vx: dx * 9, vz: dz * 9, vy: 3.2, t: k === 'decoy' ? 25 : 90, nb: 0 }); E.beep(260, 0.06, 0.08); }
  else if (k === 'lantern' || k === 'alarm') { const yaw = E.yaw(), x = P.x - Math.sin(yaw) * 1.0, z = P.z - Math.cos(yaw) * 1.0, p = make(k, x, E.ground(x, z) + 0.03, z, { kind: k, t: k === 'lantern' ? 300 : 900, cd: 0 }); if (k === 'lantern') p.light = grabLight(0xffd890, 2.2); E.beep(420, 0.08, 0.08); E.toast(k === 'lantern' ? 'Лампа горит.' : 'Растяжка натянута.'); }
  else return;
  take(k); E.persist(); render();
}
function dropItem(k) { if (!has(k)) return; const yaw = E.yaw(), x = P.x - Math.sin(yaw) * 0.9, z = P.z - Math.cos(yaw) * 0.9; make(k, x, P.y + 0.6, z, { kind: 'drop', rest: false, vy: 0.5 }); take(k); E.persist(); E.beep(220, 0.05, 0.06); if (k === 'tincan' || k === 'can' || k === 'scrap') E.noise(x, z, 14); render(); }
const atHome = () => Math.hypot(P.x, P.z) < E.SAFE_R || !!(window.BUILD && BUILD.inside(P, 1));
function craft(r) {
  if (!atHome()) return E.toast('Крафтить можно у дома, у верстака.');
  if (!Object.entries(r.need).every(([k, n]) => has(k) >= n)) return;
  const free = save.invCap - count() + Object.values(r.need).reduce((a, b) => a + b, 0); if (free < 1) return E.toast('Нет места в рюкзаке.');
  for (const [k, n] of Object.entries(r.need)) take(k, n); add(r.out, 1); E.persist(); E.beep(520, 0.08, 0.1); setTimeout(() => E.beep(760, 0.1, 0.1), 120); E.toast('Готово: ' + IT[r.out].n); window.QEVT && QEVT('craft'); render();
}
// ---- интерфейс ----
const ov = document.createElement('div'); ov.className = 'hide'; ov.style.cssText = 'position:fixed;inset:0;z-index:55;background:#020d07ee;color:#8f8;font:15px monospace;display:flex;flex-direction:column;padding:10px 14px;gap:8px;overflow:hidden'; document.body.appendChild(ov);
const st = document.createElement('style'); st.textContent = '#itOv.hide{display:none}#itOv .row{display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid #2a5a2a;margin:3px 0}#itOv .row b{color:#cfc}#itOv .row span.d{opacity:.7;font-size:12px;flex:1}#itOv .ok{color:#8f8}#itOv .no{color:#f88}#itOv .pbtn{margin:0;padding:6px 10px;font-size:13px}'; document.head.appendChild(st); ov.id = 'itOv';
let tab = 'bag';
function render() {
  ov.innerHTML = ''; const top = document.createElement('div'); top.style.cssText = 'display:flex;gap:6px;align-items:center'; ov.appendChild(top);
  const tb = (id, t) => { const b = document.createElement('button'); b.className = 'pbtn' + (tab === id ? ' act' : ''); if (tab === id) b.style.cssText = 'background:#8f8;color:#000'; b.textContent = t; b.onclick = () => { tab = id; render(); }; top.appendChild(b); };
  tb('bag', 'РЮКЗАК'); tb('craft', 'КРАФТ'); const sp = document.createElement('span'); sp.style.flex = '1'; sp.textContent = count() + '/' + save.invCap + ' мест'; top.appendChild(sp);
  const x = document.createElement('button'); x.className = 'pbtn'; x.textContent = '✕'; x.onclick = closeUI; top.appendChild(x);
  const list = document.createElement('div'); list.style.cssText = 'overflow-y:auto;flex:1'; ov.appendChild(list);
  if (tab === 'bag') {
    const ks = Object.keys(save.inv); if (!ks.length) list.textContent = 'Рюкзак пуст. Предметы лежат в зданиях, на дорогах и у сарая. Подойди и нажми ДЕЙСТВИЕ.';
    ks.forEach(k => { const it = IT[k], r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span style="font-size:24px">' + it.e + '</span><b>' + it.n + ' ×' + has(k) + '</b><span class="d">' + it.d + '</span>'; if (it.act) { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = it.act; b.onclick = () => useItem(k); r.appendChild(b); } const d = document.createElement('button'); d.className = 'pbtn'; d.textContent = 'бросить'; d.onclick = () => dropItem(k); r.appendChild(d); list.appendChild(r); });
  } else {
    const h = document.createElement('div'); h.style.cssText = 'font-size:12px;opacity:.8;margin-bottom:4px'; h.textContent = atHome() ? 'Ты у дома: верстак доступен.' : 'Крафт — только у дома, у верстака. Подойди ближе к базе.'; list.appendChild(h);
    REC.forEach(r => { const it = IT[r.out], can = Object.entries(r.need).every(([k, n]) => has(k) >= n), row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<span style="font-size:24px">' + it.e + '</span><b>' + it.n + '</b><span class="d">' + Object.entries(r.need).map(([k, n]) => '<span class="' + (has(k) >= n ? 'ok' : 'no') + '">' + IT[k].n + ' ' + Math.min(has(k), n) + '/' + n + '</span>').join(' · ') + '<br>' + it.d + '</span>'; const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = 'создать'; b.disabled = !can || !atHome(); b.style.opacity = b.disabled ? 0.4 : 1; b.onclick = () => craft(r); row.appendChild(b); list.appendChild(row); });
  }
}
function openUI(t) { if (t) tab = t; render(); ov.classList.remove('hide'); }
function closeUI() { ov.classList.add('hide'); }
const bag = document.createElement('div'); bag.className = 'btn'; bag.id = 'bBag'; bag.textContent = '🎒'; bag.style.cssText = 'right:14px;top:96px;width:52px;height:52px;font-size:24px'; document.body.appendChild(bag);
bag.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ov.classList.contains('hide') ? openUI() : closeUI(); });
const buffEl = document.createElement('div'); buffEl.style.cssText = 'font-size:11px;opacity:.9;color:#ffe9a0'; (document.getElementById('topL') || document.body).appendChild(buffEl);
// ---- взаимодействие ----
const near0 = E.EXTRA.near;
E.EXTRA.near = p => {
  let best = null, bd = 1.7; for (const q of props) { if (!q.rest || (q.kind !== 'loot' && q.kind !== 'drop')) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && Math.abs(q.m.position.y - P.y) < 1.6) { bd = d; best = q; } }
  if (best) return { label: () => 'взять — ' + IT[best.type].n, use: () => { if (IT[best.type].mat) { const bb = save.build = save.build || { stage: 0, mat: {} }; bb.mat = bb.mat || {}; bb.mat[best.type] = (bb.mat[best.type] || 0) + 1; if (best.id && save.loot) save.loot.taken.push(best.id); kill(best); E.persist(); E.beep(480, 0.05, 0.08); window.QEVT && QEVT('loot'); return E.toast(IT[best.type].e + ' ' + IT[best.type].n + ' → склад стройки'); } if (count() >= save.invCap) return E.toast('Рюкзак полон.'); add(best.type); if (best.id && save.loot) save.loot.taken.push(best.id); kill(best); E.persist(); E.beep(560, 0.05, 0.08); window.QEVT && QEVT('loot'); E.toast(IT[best.type].e + ' ' + IT[best.type].n); } };
  return near0 ? near0(p) : null;
};
// ---- покадровая логика ----
let vt = 0; const u0 = E.EXTRA.update;
E.EXTRA.update = function (dt, p, moving, api) {
  if (u0) u0.apply(this, arguments);
  if (E.day() !== lootDay) spawnDay();
  vt -= dt; const chk = vt <= 0; if (chk) vt = 0.5;
  for (const q of props.slice()) {
    if (chk) q.m.visible = Math.hypot(q.x - P.x, q.z - P.z) < 80;
    if (!q.rest) { q.vy -= 14 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; const gy = Math.max(E.ground(q.x, q.z), q.m.userData.floor || -9) + 0.03 + (IT[q.type].y || 0) * 0; if (q.y <= gy) { q.y = gy; if (Math.abs(q.vy) > 3 && q.nb < 2) { q.vy = -q.vy * 0.35; q.vx *= 0.6; q.vz *= 0.6; q.nb++; E.noise(q.x, q.z, q.kind === 'decoy' ? 22 : 12); } else { q.rest = true; q.vx = q.vz = q.vy = 0; if (q.kind === 'decoy') q.cd = 0; if (q.kind === 'flare' && !q.light) q.light = grabLight(0xff3a20, 2.6); } } q.m.position.set(q.x, q.y, q.z); q.m.rotation.x += dt * 6 * (q.rest ? 0 : 1); if (q.rest) q.m.rotation.x = q.type === 'flare' ? Math.PI / 2 : 0; continue; }
    if (q.kind === 'decoy') { q.t -= dt; q.cd -= dt; if (q.cd <= 0) { q.cd = 1.6; E.noise(q.x, q.z, 60); const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < 40) E.beep(1100, 0.08, 0.1 * (1 - d / 40)); } if (q.t <= 0) kill(q); }
    else if (q.kind === 'flare' || q.kind === 'lantern') { q.t -= dt; if (q.light) { q.light.position.set(q.x, q.y + 0.6, q.z); const f = q.kind === 'flare' ? 1 + Math.sin(performance.now() * 0.03) * 0.15 : 1; q.light.intensity = q.light.userData.int * f * Math.min(1, q.t / 4); } if (q.t <= 0) kill(q); }
    else if (q.kind === 'alarm') { q.t -= dt; q.cd -= dt; const en = E.ent(); if (en && q.cd <= 0 && Math.hypot(en.g.position.x - q.x, en.g.position.z - q.z) < 4.5) { q.cd = 9; for (let i = 0; i < 4; i++) setTimeout(() => E.beep(1500 + (i % 2) * 400, 0.09, 0.16), i * 140); E.noise(q.x, q.z, 30); } if (q.t <= 0) kill(q); }
  }
  if (buff.st > 0) { buff.st -= dt; E.setStam(E.maxStam()); buffEl.textContent = '🍴 без усталости: ' + Math.ceil(buff.st) + ' с'; } else if (buffEl.textContent) buffEl.textContent = '';
};
window.ITEMS = { props: () => props, buff: s => { buff.st = Math.max(buff.st, s); }, name: k => IT[k] ? IT[k].e + ' ' + IT[k].n : k, give, rand: n => { for (let i = 0; i < (n || 1); i++) give(RAW[Math.random() * RAW.length | 0]); }, open: openUI, has, count };
spawnDay();
};
