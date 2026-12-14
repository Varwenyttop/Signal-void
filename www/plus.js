// Сюжет, новые сигналы, ручная работа с сигналом, мелочи в доме
(function () {
const INTRO = [
  'Ноябрь. Радиостанция «Эхо-9» молчит уже девятнадцать дней.',
  'Прошлый оператор, Вера Соколова, не вышла на связь. Её машина до сих пор стоит у дома.',
  'Вас прислали на замену. Ловите сигналы, расшифровывайте их и отправляйте в центр.',
  'Антенна всё ещё повёрнута туда, куда она смотрела в последнюю ночь.',
  'Если услышите в эфире свой голос, не отвечайте.'
];
const STORY = [
  'Запись первая. Меня зовут Вера. Если ты это нашёл, значит меня заменили тобой.',
  'Центр просит передавать всё подряд. Но после передач лес подходит ближе.',
  'Я поняла. Это не чужие сигналы. Это наши, они возвращаются искажёнными.',
  'Оно собирает голоса. Мой у него уже есть. Не верь мне, если я позову тебя из темноты.',
  'Антенна даёт ему дорогу. Ты можешь ответить ему или выключить её. Решай сам.',
  'Ты выключил антенну. В эфире впервые тихо. Спасибо.',
  'Ты ответил. Теперь на станции «Эхо-9» всегда кто-нибудь есть на связи.'
];
const need = [2, 5, 9, 14, 20];
const css = document.createElement('style');
css.textContent = '#cin{position:fixed;inset:0;z-index:60;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center}#cin canvas{width:100%;max-height:68%;object-fit:contain}#cin p{color:#cfe8d0;font:16px/1.45 monospace;max-width:600px;padding:0 16px;text-align:center;min-height:70px}#cin button{margin:4px}#lockBar{height:8px;background:#021;border:1px solid #8f8;margin:4px 0}#lockBar i{display:block;height:100%;width:0;background:#ff6}#flash{position:fixed;inset:0;z-index:35;pointer-events:none;opacity:0;transition:opacity .8s}';
document.head.appendChild(css);
const el = (tag, id, par) => { const e = document.createElement(tag); if (id) e.id = id; (par || document.body).appendChild(e); return e; };
const flash = el('div', 'flash');
const tint = c => { flash.style.background = c; flash.style.opacity = 0.45; setTimeout(() => { flash.style.opacity = 0; }, 350); };

// ---- кадры и озвучка ----
function scene2d(c, k, t) {
  c.fillStyle = '#05090f'; c.fillRect(0, 0, 480, 240);
  for (let i = 0; i < 50; i++) { c.fillStyle = 'rgba(200,220,255,' + (0.3 + 0.3 * Math.sin(t + i)) + ')'; c.fillRect((i * 97) % 480, (i * 53) % 120, 2, 2); }
  c.fillStyle = '#02050a';
  for (let i = 0; i < 26; i++) { const x = i * 20 + Math.sin(i * 7) * 9, h = 50 + (i * 37) % 60; c.beginPath(); c.moveTo(x - 16, 200); c.lineTo(x, 200 - h); c.lineTo(x + 16, 200); c.fill(); }
  c.fillRect(0, 198, 480, 42);
  c.fillStyle = '#111a1c'; c.fillRect(70, 160, 90, 45); c.beginPath(); c.moveTo(62, 162); c.lineTo(115, 132); c.lineTo(168, 162); c.fill();
  c.fillStyle = k === 4 ? '#300' : 'rgba(255,190,90,' + (0.7 + 0.2 * Math.sin(t * 9)) + ')'; c.fillRect(92, 172, 18, 16);
  c.strokeStyle = '#4a5a60'; c.lineWidth = 2; c.beginPath(); c.moveTo(330, 200); c.lineTo(350, 60); c.lineTo(370, 200); for (let y = 80; y < 200; y += 22) { c.moveTo(336, y); c.lineTo(364, y + 14); } c.stroke();
  if (k !== 1) for (let i = 0; i < 4; i++) { const r = (t * 30 + i * 30) % 120; c.strokeStyle = 'rgba(120,255,160,' + (1 - r / 120) + ')'; c.beginPath(); c.arc(350, 60, r, 0, 7); c.stroke(); }
  if (k === 1) { c.fillStyle = '#263a30'; c.fillRect(190, 184, 70, 18); c.fillRect(205, 168, 34, 18); c.fillStyle = '#000'; for (const x of [204, 246]) { c.beginPath(); c.arc(x, 204, 9, 0, 7); c.fill(); } }
  if (k === 2) { c.strokeStyle = '#6f6'; c.beginPath(); for (let x = 0; x < 480; x += 4) c.lineTo(x, 30 + Math.sin(x * 0.07 + t * 5) * 14 * Math.sin(x * 0.01 + t)); c.stroke(); }
  if (k >= 3 && Math.sin(t * 1.7) > -0.6) { c.fillStyle = k === 4 ? '#f22' : '#a44'; c.fillRect(420, 150, 3, 3); c.fillRect(431, 150, 3, 3); }
}
function cine(lines, names, done, buttons) {
  if ($('cin')) return;
  const d = el('div', 'cin'), cv = el('canvas', '', d), p = el('p', '', d), row = el('div', '', d), c = cv.getContext('2d'); cv.width = 480; cv.height = 240;
  let i = -1, at = 0, raf, t0 = performance.now();
  const end = fn => { cancelAnimationFrame(raf); d.remove(); if (fn) fn(); };
  const next = () => { i++; if (i >= lines.length) { if (!buttons) end(done); return; } p.textContent = lines[i]; VOICE.play(names[i]); at = performance.now() + 2200 + lines[i].length * 75; };
  const btn = (txt, fn) => { const b = el('button', '', row); b.className = 'pbtn'; b.textContent = txt; b.onclick = fn; };
  if (buttons) buttons.forEach(([txt, fn]) => btn(txt, () => end(fn))); else { btn('ДАЛЬШЕ', next); btn('ПРОПУСТИТЬ', () => end(done)); }
  (function draw(n) { const t = (n - t0) / 1000 || 0; scene2d(c, names[0][0] === 'i' ? i : 3, t); if (n > at && i < lines.length) next(); raf = requestAnimationFrame(draw); })(performance.now());
}
const startGame = $('startBtn').onclick;
$('startBtn').onclick = () => { if (save.intro) return startGame(); cine(INTRO, INTRO.map((_, i) => 'intro' + i), () => { save.intro = 1; persist(); startGame(); }); };
const replay = el('button', '', $('start')); replay.textContent = 'ВСТУПЛЕНИЕ'; replay.onclick = () => cine(INTRO, INTRO.map((_, i) => 'intro' + i));
const tell = (n, done, buttons) => cine([STORY[n]], ['story' + n], done, buttons);
setInterval(() => {
  if (!started || dead || termOpen || $('cin') || ent) return;
  const n = save.chapter || 0;
  if (n < 5 && save.decoded >= need[n]) {
    save.chapter = n + 1; persist();
    if (n < 4) tell(n); else tell(4, null, [['ВЫКЛЮЧИТЬ АНТЕННУ', () => { save.ending = 1; persist(); tell(5); }], ['ОТВЕТИТЬ', () => { save.ending = 2; persist(); tell(6); }]]);
  }
}, 3000);

// ---- новые виды сигналов ----
const KINDS = {
  morse: ['МОРЗЕ', ['··· −−− ···  −· ·  ·−· ·− −·· ·· −−− ', 'АВАРИЙНЫЙ МАЯК • АККУМУЛЯТОР НА ПРИЁМЕ'], '#48f', 'Маяк зарядил аккумулятор.', () => { battery = maxBatt(); }],
  numbers: ['ЧИСЛОВАЯ СТАНЦИЯ', ['7… 7… 2… 9… 1… 4… 0…', 'ШИФРОБЛОКНОТ ЦЕНТРА'], '#fc3', 'Центр доплатил за шифр: +◈40.', () => { save.credits += 40; }],
  weather: ['МЕТЕОСВОДКА', ['ШТОРМОВОЙ ФРОНТ НАД КВАДРАТОМ 9', 'ОЖИДАЕТСЯ ЛИВЕНЬ'], '#9bd', 'Начинается ливень. Он глушит шаги.', () => { weather.target = 1; weather.next = 120; }],
  music: ['МУЗЫКА', ['СТАРАЯ ПЛАСТИНКА • ВАЛЬС', 'ПОМЕХИ ПОЧТИ НЕ МЕШАЮТ'], '#f8c', 'Мелодия успокоила. Силы вернулись.', () => { fear = 0; fearBoost = 0; stamina = maxStam(); [392, 494, 587, 494, 440].forEach((f, i) => setTimeout(() => beep(f, 0.5, 0.07), i * 380)); }],
  mayday: ['SOS', ['МЭЙДЭЙ… БОРТ 317… СБРАСЫВАЕМ ГРУЗ…', 'КООРДИНАТЫ ПРИНЯТЫ'], '#f55', 'Груз борта 317 где-то рядом.', () => { spawnCrate(1.6); }],
  mimic: ['ЧУЖОЙ ГОЛОС', ['ОПЕРАТОР… ОТКРОЙ ДВЕРЬ…', 'ГОЛОС СОВПАДАЕТ С ВАШИМ'], '#a0f', '', () => { VOICE.play('mon' + ((Math.random() * 4) | 0)); GFX.flick = 1; pendingEnt = true; }]
};
for (const k in KINDS) BASE[k] = 20;
const add0 = addSig;
addSig = function () { add0(); if (Math.random() < 0.55) { const keys = Object.keys(KINDS), s = sigs[sigs.length - 1]; s.kind = keys[(Math.random() * keys.length) | 0]; if (s.kind === 'mimic') s.ent = rnd(0.7, 0.95); } };
const lines0 = baseLines;
baseLines = it => KINDS[it.kind] ? [...KINDS[it.kind][1], 'КЛАСС: ' + KINDS[it.kind][0]] : lines0(it);
const resolve0 = resolve;
resolve = function (act) {
  const it = getItem(selDone), k = it && KINDS[it.kind], kind = it && it.kind;
  if (k) it.kind = 'data';
  resolve0(act);
  if (!it || items().includes(it)) { if (it) it.kind = kind; return; }
  tint(k ? k[2] : act === 'trans' ? '#4f8' : '#fff');
  if (k && act !== 'iso' && !it.bad) { k[4](); if (k[3]) toast(k[3], 4000); persist(); }
};

// ---- ручной захват: удерживай волну, пока она дрейфует ----
const cap = $('capture'), take = cap.onclick, bar = el('div', 'lockBar'), fill = el('i', '', bar); cap.before(bar);
let locking = false;
cap.onclick = () => {
  const l = bestLock(); if (!l.s || locking || items().length >= storCap()) return take();
  locking = true; let p = 0.25, last = performance.now(), jump = 1.2; toast('Веди ползунок за сигналом!');
  (function step(n) {
    const dt = Math.min(0.1, (n - last) / 1000); last = n;
    const on = sigs.includes(l.s) && strength(+$('tune').value, l.s) > 0.7;
    p += dt * (on ? 0.3 : -0.35); jump -= dt;
    if (jump < 0) { jump = rnd(0.7, 1.6); l.s.f = clamp(l.s.f + rnd(-35, 35), 50, 950); beep(300 + l.s.f, 0.05, 0.04); }
    fill.style.width = clamp(p, 0, 1) * 100 + '%';
    if (p >= 1 && on) { locking = false; take(); tint('#fd6'); }
    else if (p <= 0 || !termOpen) { locking = false; toast('Захват сорван'); }
    else requestAnimationFrame(step);
  })(last);
};
// палец по осциллограмме: частота и фаза; помехи требуют подавления
const fc = $('filtCv'); fc.style.touchAction = 'none';
const drag = e => { if (!e.buttons) return; const r = fc.getBoundingClientRect(); $('fA').value = clamp((e.clientX - r.left) / r.width * 100, 0, 100); $('fB').value = clamp((e.clientY - r.top) / r.height * 100, 0, 100); };
fc.onpointerdown = e => { fc.setPointerCapture(e.pointerId); drag(e); }; fc.onpointermove = drag;
const sup = el('button'); sup.className = 'pbtn small hide'; sup.textContent = 'ПОДАВИТЬ ПОМЕХУ'; fc.after(sup);
let spike = null;
sup.onclick = () => { clearTimeout(spike); spike = null; sup.classList.add('hide'); beep(1000, 0.1, 0.08); };
setInterval(() => {
  const it = getItem(selRaw);
  if (spike || !termOpen || view !== 'filt' || !it || it.tier < 2 || Math.random() > 0.3) return;
  sup.classList.remove('hide'); beep(180, 0.3, 0.1);
  spike = setTimeout(() => { it.tgt = { a: clamp(it.tgt.a + rnd(-18, 18), 10, 90), b: clamp(it.tgt.b + rnd(-18, 18), 10, 90), c: it.tgt.c }; spike = null; sup.classList.add('hide'); toast('Помеха сбила настройку'); }, 1800);
}, 2500);

// ---- мелочи на столе, кухне и у крыльца ----
const init = () => {
  const S = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), paper = S(0xd8d0b8), dk = S(0x1c1c20), mt = S(0x8a9096), gr = S(0x3d4a2a), rd = S(0x7a2a22), br = S(0x4a3020);
  const add = (g, m, x, y, z, ry, rx) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r, h) => new THREE.CylinderGeometry(r, r, h, 12), T = (r, t, a) => new THREE.TorusGeometry(r, t, 6, 16, a);
  for (let i = 0; i < 9; i++) add(B(0.21, 0.004, 0.29), paper, -1.55 + (i % 3) * 0.05, 0.94 + i * 0.004, -2.82, i * 0.37);
  add(B(0.42, 0.11, 0.26), br, -0.95, 0.99, -3.15); for (const s of [-0.1, 0.1]) { add(C(0.075, 0.02), mt, -0.95 + s, 1.055, -3.15); add(C(0.02, 0.03), dk, -0.95 + s, 1.065, -3.15); }
  add(T(0.11, 0.015, Math.PI), dk, 0.95, 0.96, -2.82, 0.4, -1.4); for (const s of [-0.1, 0.1]) add(C(0.05, 0.05), dk, 0.95 + s, 0.965, -2.82);
  add(C(0.07, 0.02), dk, 0.6, 0.945, -2.75); add(C(0.008, 0.22), mt, 0.6, 1.05, -2.75); add(C(0.035, 0.09), mt, 0.6, 1.18, -2.75, 0, 0.6);
  for (const [x, z] of [[-0.55, -2.72], [1.25, -2.9]]) { add(C(0.045, 0.1), rd, x, 0.99, z); add(T(0.03, 0.008), rd, x + 0.05, 0.99, z); }
  for (let i = 0; i < 4; i++) add(C(0.006, 0.17), i % 2 ? rd : dk, -1.2 + i * 0.03, 0.945, -2.68, i * 0.5, Math.PI / 2);
  for (let i = 0; i < 4; i++) add(C(0.11, 0.012), paper, 4.05, 0.935 + i * 0.014, 1.65);
  for (let i = 0; i < 5; i++) add(C(0.05, 0.13), i % 2 ? rd : mt, 4.5, 0.99, 1.55 + i * 0.12);
  add(C(0.14, 0.05), dk, 4.1, 0.955, 2.45); add(B(0.22, 0.025, 0.035), dk, 3.87, 0.97, 2.45);
  const Y = GFX.ground;
  for (const x of [-1.5, -1.25]) { const y = Y(x, 4.3); add(B(0.16, 0.3, 0.17), dk, x, y + 0.3, 4.3); add(B(0.17, 0.12, 0.3), dk, x, y + 0.14, 4.36); }
  for (const x of [1.7, 2.05]) { const y = Y(x, 4.5); add(B(0.28, 0.44, 0.16), gr, x, y + 0.24, 4.5, x); add(T(0.07, 0.014, Math.PI), gr, x, y + 0.46, 4.5); add(C(0.03, 0.05), dk, x + 0.08, y + 0.49, 4.5); }
  for (let i = 0; i < 3; i++) { const x = -3.5 - i * 0.2; add(C(0.05, 0.28), gr, x, Y(x, 5.5) + 0.14, 5.5); add(C(0.018, 0.1), gr, x, Y(x, 5.5) + 0.33, 5.5); }
};
init();
})();
