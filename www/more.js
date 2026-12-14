// Меню, радио, задачи обработки, инструменты анализа, предметы и эффекты
(function () {
const el = (tag, par, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; (par || document.body).appendChild(e); return e; };
const btn = (par, txt, fn) => { const b = el('button', par, 'pbtn small', txt); b.onclick = fn; return b; };
const opt = Object.assign({ vol: 80, grain: 1, vib: 1 }, save.opt); save.opt = opt;
const css = el('style'); css.textContent = '.ov{position:fixed;inset:0;z-index:55;background:rgba(0,8,3,.93);color:#cfe8d0;font:14px monospace;overflow:auto;padding:14px;text-align:center}.ov h2{margin:4px 0 10px;letter-spacing:4px}.ov .row{max-width:560px;margin:6px auto;text-align:left;border:1px solid #385;padding:6px}#pauseBtn{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:20;opacity:.7}#vig,#grain{position:fixed;inset:0;pointer-events:none;z-index:5}#vig{background:radial-gradient(ellipse,transparent 55%,rgba(0,0,0,.65))}#grain{inset:-60px;opacity:.07;background:repeating-radial-gradient(circle at 17% 32%,#fff 0,#000 1px,transparent 2px,transparent 4px);animation:gr .5s steps(4) infinite}@keyframes gr{25%{transform:translate(23px,-31px)}50%{transform:translate(-17px,19px)}75%{transform:translate(31px,11px)}}';

// ---- общая громкость ----
const masters = [], conn = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (to, ...a) {
  if (to && to === this.context.destination) { let m = this.context._m; if (!m) { m = this.context._m = this.context.createGain(); m.gain.value = opt.vol / 100; conn.call(m, to); masters.push(m); } return conn.call(this, m); }
  return conn.call(this, to, ...a);
};
const vp = VOICE.play; VOICE.play = (n, v) => vp(n, (v === undefined ? 1 : v) * opt.vol / 100);
if (navigator.vibrate) { const nv = navigator.vibrate.bind(navigator); navigator.vibrate = p => opt.vib ? nv(p) : false; }
let ac = null;
addEventListener('pointerdown', () => { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); }, true);
function note(f, dur, vol, type, delay) {
  if (!ac || vol <= 0) return; const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(dur, vol) {
  if (!ac || vol <= 0) return; const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 4 : 1);
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start();
}

// ---- радио: три волны ----
const ST = ['выключено', 'вальс', 'эфир', 'голоса']; let st = 0, step = 0, next = 0;
const radio = { label: () => 'радио: ' + ST[st] + ' → ' + ST[(st + 1) % 4], use: () => { st = (st + 1) % 4; step = 0; next = 0; hiss(0.4, 0.5); note(900, 0.15, 0.3); } };
const near0 = EXTRA.near; EXTRA.near = p => Math.hypot(p.x + 2.9, p.z - 5.7) < 1.4 ? radio : near0(p);
const waltz = [392, 494, 587, 659, 587, 494, 440, 523, 659, 587, 494, 392];
setInterval(() => {
  if (!st || !started || !GFX.power || document.hidden || performance.now() < next || $('menu')) return;
  const v = Math.max(0, 1 - Math.hypot(P.x + 2.9, P.z - 5.7) / 22); next = performance.now() + 450; if (!v) return;
  if (st === 1) { const f = waltz[step % 12]; note(f, 0.42, 0.35 * v); if (step % 3 === 0) note(f / 4, 1.1, 0.4 * v, 'sine'); hiss(0.45, 0.04 * v); }
  if (st === 2) { hiss(0.46, 0.25 * v); if (step % 3 === 0) note(500 + Math.random() * 900, 0.2, 0.2 * v, 'square'); }
  if (st === 3) { hiss(0.46, 0.08 * v); if (step % 14 === 0) VOICE.play('lore' + ((Math.random() * 12) | 0), v); }
  step++;
}, 100);

// ---- ещё виды сигналов ----
const tone = a => () => a.forEach((f, i) => note(f, 0.3, 0.25, 'sine', i * 0.18));
const add = (k, name, line, color, msg, fx) => { KINDS[k] = [name, [line, 'ИСТОЧНИК: ' + name], color, msg, fx]; BASE[k] = 22; };
const pay = n => () => { save.credits += n; tone([660, 880, 990])(); };
add('sat', 'СПУТНИК', 'ОРБИТА 409 • КАДР ПОВЕРХНОСТИ ПРИНЯТ', '#6cf', 'Спутник оплатил приём: +◈35.', pay(35));
add('whale', 'ПЕСНЬ', 'НИЗКИЙ ЗОВ ИЗ-ПОД ОЗЕРА', '#269', 'Стало спокойнее.', () => { fear = 0; tone([110, 147, 98])(); });
add('heart', 'ПУЛЬС', '72… 96… 140… 180 УДАРОВ В МИНУТУ', '#f36', 'Это чей-то пульс. Ваш?', () => [0, 1, 2, 3, 4, 5].forEach(i => note(55, 0.15, 0.6, 'sine', i * (0.6 - i * 0.07))));
add('grid', 'ЭНЕРГОСЕТЬ', 'СКАЧОК НАПРЯЖЕНИЯ НА ЛИНИИ', '#ff8', 'Фонарь снова заряжен.', () => { battery = maxBatt(); });
add('drop', 'ТРАНСПОНДЕР', 'КОНТЕЙНЕР БЕЗ ВЛАДЕЛЬЦА', '#8f6', 'Посылка отмечена стрелкой.', () => spawnCrate(2));
add('child', 'СЧИТАЛКА', 'РАЗ, ДВА… КТО НЕ СПРЯТАЛСЯ…', '#fbd', '', () => { tone([784, 659, 784, 659, 523])(); pendingEnt = true; });
add('clock', 'СИГНАЛЫ ВРЕМЕНИ', 'ТОЧНОЕ ВРЕМЯ НЕ СОВПАДАЕТ С ВАШИМ', '#ccc', 'Время прыгнуло вперёд.', () => { gh = (gh + 2) % 24; });
add('pulsar', 'ПУЛЬСАР', 'ПЕРИОД 1.337 СЕКУНДЫ', '#c9f', 'Наука платит: +◈50.', pay(50));

// ---- мини-задачи при очистке ----
function task(type, done) {
  const d = el('div', null, 'ov'); d.id = 'task'; let timer;
  const end = ok => { clearInterval(timer); d.remove(); tone(ok ? [600, 900] : [300, 150])(); done(ok); };
  const h = el('h2', d), box = el('div', d);
  if (type === 0) {
    h.textContent = 'Повтори последовательность'; const seq = [0, 1, 2, 3].map(() => (Math.random() * 4) | 0); let at = 0, ready = false;
    const pads = ['#c44', '#4a4', '#47c', '#ca4'].map((c, i) => { const b = btn(box, '●', () => { if (!ready) return; light(i); if (seq[at] !== i) end(false); else if (++at === 4) end(true); }); b.style.cssText += 'font-size:34px;width:70px;color:' + c; return b; });
    const light = i => { pads[i].style.background = '#fff'; note(300 + i * 140, 0.25, 0.3); setTimeout(() => { pads[i].style.background = ''; }, 250); };
    seq.forEach((v, i) => setTimeout(() => light(v), 600 + i * 550)); setTimeout(() => { ready = true; }, 2800);
  } else if (type === 1) {
    h.textContent = 'Жми, когда метка в зелёной зоне (3 раза)'; const bar = el('div', box); bar.style.cssText = 'position:relative;height:34px;border:1px solid #8f8;margin:10px auto;max-width:420px';
    const z = el('div', bar); z.style.cssText = 'position:absolute;left:40%;width:20%;height:100%;background:#264'; const m = el('div', bar); m.style.cssText = 'position:absolute;width:5px;height:100%;background:#ff6';
    let t = 0, pos = 0, hit = 0, miss = 0; timer = setInterval(() => { t += 0.05 + hit * 0.02; pos = 50 + Math.sin(t) * 49; m.style.left = pos + '%'; }, 30);
    btn(box, 'СИНХРОНИЗИРОВАТЬ', () => { if (pos > 40 && pos < 60) { note(800, 0.1, 0.3); if (++hit === 3) end(true); } else if (++miss === 3) end(false); });
  } else {
    h.textContent = 'Выключи все помехи (кнопка меняет и соседей)'; const s = [0, 0, 0, 0, 0]; const bs = s.map((_, i) => btn(box, '', () => { flip(i); if (!s.some(x => x)) end(true); }));
    const flip = i => { for (const j of [i - 1, i, i + 1]) if (bs[j]) { s[j] ^= 1; bs[j].textContent = s[j] ? '▓' : '░'; } };
    bs.forEach(b => { b.textContent = '░'; }); [0, 2, 3].forEach(flip);
  }
  btn(d, 'ПРОПУСТИТЬ', () => end(false));
}
const apply0 = $('fApply').onclick;
$('fApply').onclick = () => {
  const it = getItem(selRaw); if (!it || it.stage !== 'raw') return apply0();
  task(it.id % 3, ok => { apply0(); it.q = clamp(it.q + (ok ? 0.2 : 0), 0, 1); persist(); renderAll(); if (ok) toast('Задача решена: чистота +20%'); });
};

// ---- инструменты анализа ----
const tools = el('div'); $('entTxt').after(tools);
const out = el('canvas'); out.width = 420; out.height = 70; out.style.cssText = 'width:100%;height:70px;display:none'; tools.after(out);
const info = el('div'); out.after(info);
const cur = () => { const it = getItem(selDone); if (!it) toast('Выбери запись'); return it; };
const ABC = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const WORDS = ['НЕ ОТКРЫВАЙ ДВЕРЬ', 'АНТЕННА СЛУШАЕТ', 'ВЕРА ЕЩЕ ЗДЕСЬ', 'СЧИТАЙ ДО СЕМИ', 'СВЕТ СПАСАЕТ', 'ЛЕС МОЛЧИТ'];
btn(tools, 'СПЕКТР', () => { const it = cur(); if (!it) return; out.style.display = 'block'; const c = out.getContext('2d'); for (let x = 0; x < 420; x += 4) for (let y = 0; y < 70; y += 4) { const v = hsh(it.id * 7 + x * 0.13 + y * 3.1) * 0.4 + Math.max(0, Math.sin(y * 0.2 + Math.sin(x * 0.03 * it.tier + it.id) * 3)) * 0.6; c.fillStyle = 'hsl(' + (220 - v * 220) + ',90%,' + v * 55 + '%)'; c.fillRect(x, y, 4, 4); } });
btn(tools, 'СЛУШАТЬ', () => { const it = cur(); if (!it) return; hiss(1.6, 0.3 * (1.1 - it.q)); for (let i = 0; i < 10; i++) note(200 + hsh(it.id * 11 + i) * 900, 0.14, 0.2, it.kind === 'anom' ? 'sawtooth' : 'sine', i * 0.15); });
btn(tools, 'РЕВЕРС', () => { if (cur()) info.textContent = $('msgBox').textContent.split('\n')[0].split('').reverse().join(''); });
btn(tools, 'ШИФР', () => {
  const it = cur(); if (!it) return; const word = WORDS[it.id % WORDS.length], key = 1 + it.id % 31; let k = 0;
  const shift = (s, n) => s.replace(/[А-Я]/g, ch => ABC[(ABC.indexOf(ch) + n + 64) % 32]);
  info.textContent = ''; const t = el('div', info); const show = () => { t.textContent = shift(word, key - k); };
  btn(info, '◀', () => { k = (k + 31) % 32; show(); }); btn(info, '▶', () => { k = (k + 1) % 32; show(); });
  btn(info, 'ГОТОВО', () => { if (k !== key) return toast('Текст ещё не читается'); if (it.solved) return toast('Шифр уже сдан'); it.solved = 1; save.credits += 15 * it.tier; persist(); toast('Шифр разгадан: +◈' + 15 * it.tier); });
  show();
});

// ---- меню ----
let paused = false;
const up0 = update; update = dt => { if (!paused) up0(dt); };
function panel(title) { const d = el('div', null, 'ov'); el('h2', d, '', title); btn(d, 'НАЗАД', () => d.remove()); return d; }
const row = (d, txt) => el('div', d, 'row', txt);
function settings() {
  const d = panel('НАСТРОЙКИ'), r = row(d, 'Громкость '), s = el('input', r); s.type = 'range'; s.max = 100; s.value = opt.vol;
  s.oninput = () => { opt.vol = +s.value; masters.forEach(m => { m.gain.value = opt.vol / 100; }); persist(); };
  const tog = (k, name) => { const b = btn(row(d), '', () => { opt[k] ^= 1; show(); apply(); persist(); }); const show = () => { b.textContent = name + ': ' + (opt[k] ? 'да' : 'нет'); }; show(); };
  tog('grain', 'Плёночное зерно'); tog('vib', 'Вибрация');
  const q = btn(row(d), 'Графика: ' + QN[save.q || 0], () => { setQ(((save.q || 0) + 1) % QN.length); q.textContent = 'Графика: ' + QN[save.q || 0]; persist(); });
}
const catalog = () => { const d = panel('ВИДЫ СИГНАЛОВ'); Object.values(KINDS).forEach(k => { row(d, k[0] + ' — ' + k[1][0]).style.borderColor = k[2]; }); };
const journal = () => { const d = panel('ЖУРНАЛ'); STORY.slice(0, Math.min(5, save.chapter || 0)).forEach(t => row(d, t)); save.lore.forEach(i => row(d, LORE[i])); if (!save.chapter && !save.lore.length) row(d, 'Пока пусто. Разбирайте сигналы.'); };
const items2 = d => { btn(d, 'НАСТРОЙКИ', settings); btn(d, 'СИГНАЛЫ', catalog); btn(d, 'ЖУРНАЛ', journal); };
const start = $('start'), how = [...start.querySelectorAll('p')].slice(1); how.forEach(p => { p.style.display = 'none'; });
$('startBtn').textContent = 'ИГРАТЬ'; const m = el('div', start); items2(m);
btn(m, 'КАК ИГРАТЬ', () => how.forEach(p => { p.style.display = p.style.display ? '' : 'none'; }));
btn(m, 'НОВАЯ ИГРА', () => { if (confirm('Удалить прогресс?')) { save = defSave(); persist(); location.reload(); } });
const pb = btn(document.body, '☰', () => { if (!started || dead) return; paused = true; const d = el('div', null, 'ov'); d.id = 'menu'; el('h2', d, '', 'ПАУЗА'); btn(d, 'ПРОДОЛЖИТЬ', () => { d.remove(); paused = false; }); items2(d); }); pb.id = 'pauseBtn';

// ---- предметы вокруг станции (склеены по материалу, дальние скрываются) ----
const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true });
const wood = M(0x5a3d26), dk = M(0x1d1d20), rust = M(0x7a4a2c), stone = M(0x6a6e70), green = M(0x3f5230), cloth = M(0x8a8062), white = M(0xcfc8b4), red = M(0x8a241c);
const B = (a, b, c) => new THREE.BoxGeometry(a, b, c), C = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 10), S = r => new THREE.DodecahedronGeometry(r), T = (r, t) => new THREE.TorusGeometry(r, t, 6, 14), K = (r, h, n) => new THREE.ConeGeometry(r, h, n || 8);
// деталь: [геометрия, материал, x, y, z, rx, rz]
const KIT = [
  [0.45, [[C(0.3, 0.3, 0.85), rust, 0, 0.42, 0], [T(0.31, 0.025), dk, 0, 0.25, 0, 1.57], [T(0.31, 0.025), dk, 0, 0.62, 0, 1.57]]],
  [0.5, [[T(0.3, 0.13), dk, 0, 0.13, 0, 1.57], [T(0.3, 0.13), dk, 0.08, 0.38, 0, 1.57]]],
  [0.5, [[B(0.7, 0.55, 0.7), wood, 0, 0.28, 0], [B(0.74, 0.07, 0.74), dk, 0, 0.56, 0], [B(0.35, 0.3, 0.35), wood, 0.1, 0.74, 0.05]]],
  [0.3, [[C(0.3, 0.38, 0.45, 8), wood, 0, 0.22, 0], [C(0.29, 0.29, 0.02, 8), cloth, 0, 0.46, 0]]],
  [0, [[C(0.04, 0.05, 0.2), white, 0, 0.1, 0], [K(0.14, 0.1), red, 0, 0.23, 0], [C(0.025, 0.03, 0.12), white, 0.22, 0.06, 0.1], [K(0.08, 0.07), red, 0.22, 0.15, 0.1]]],
  [0.6, [[S(0.55), stone, 0, 0.25, 0], [S(0.3), stone, 0.55, 0.12, 0.2], [S(0.18), stone, -0.5, 0.08, -0.3]]],
  [0.15, [[C(0.05, 0.07, 1.5), wood, 0, 0.75, 0], [B(0.8, 0.28, 0.05), white, 0.15, 1.4, 0, 0, 0.06], [B(0.5, 0.04, 0.06), red, 0.15, 1.4, 0]]],
  [1.1, [[K(1.1, 1.2, 4), green, 0, 0.6, 0], [K(0.45, 0.7, 3), dk, 0, 0.35, 0.55]]],
  [0.8, [[C(0.7, 0.75, 0.7, 12), stone, 0, 0.35, 0], [C(0.5, 0.5, 0.72, 12), dk, 0, 0.36, 0], [B(0.09, 1.7, 0.09), wood, -0.65, 0.85, 0], [B(0.09, 1.7, 0.09), wood, 0.65, 0.85, 0], [K(0.95, 0.5, 4), rust, 0, 1.9, 0]]],
  [0.3, [[C(0.05, 0.06, 1.8), wood, 0, 0.9, 0], [B(1.2, 0.08, 0.08), wood, 0, 1.35, 0], [B(0.55, 0.6, 0.25), cloth, 0, 1.15, 0], [S(0.19), cloth, 0, 1.65, 0], [K(0.33, 0.25), dk, 0, 1.87, 0]]],
  [0.5, [[T(0.3, 0.035), dk, -0.45, 0.33, 0], [T(0.3, 0.035), dk, 0.45, 0.33, 0], [B(0.9, 0.04, 0.04), red, 0, 0.45, 0, 0, 0.2], [B(0.04, 0.55, 0.04), red, -0.15, 0.55, 0], [B(0.25, 0.05, 0.1), dk, -0.15, 0.84, 0]]],
  [0, [[C(0.03, 0.03, 0.5, 5), white, 0, 0.04, 0, 0, 1.57], [C(0.025, 0.025, 0.4, 5), white, 0.1, 0.05, 0.2, 1.3, 0.7], [S(0.11), white, -0.35, 0.09, 0.1]]],
  [0.2, [[C(0.05, 0.05, 1, 6), wood, 0, 0.5, 0], [B(0.45, 0.28, 0.25), green, 0, 1.1, 0], [B(0.03, 0.22, 0.03), red, 0.25, 1.22, 0]]]
];
const groups = [];
for (let s = 0; s < 8; s++) {
  const a = s / 8 * 6.283, g = new THREE.Group(), cx = Math.cos(a) * 24, cz = Math.sin(a) * 24; scene.add(g); groups.push({ g, cx, cz });
  const by = new Map();
  for (let i = 0; i < 16; i++) {
    const x = cx + (hsh(s * 40 + i) - 0.5) * 18, z = cz + (hsh(s * 40 + i + 500) - 0.5) * 18, [r, parts] = KIT[(s * 5 + i) % KIT.length];
    const y = GFX.ground(x, z); if (y < -0.5 || Math.hypot(x, z) < 14 || Math.hypot(x - 13, z - 9.5) < 4) continue;
    const base = new THREE.Matrix4().makeRotationY(hsh(i + s * 9) * 6.28).setPosition(x, y, z);
    for (const [geo, mat, px, py, pz, rx, rz] of parts) {
      const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, 0, rz || 0)).setPosition(px, py, pz);
      const c = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(base.clone().multiply(local)); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(c);
    }
    if (r) { GFX.statCirc.push({ x, z, r }); GFX.circles.push({ x, z, r }); }
  }
  by.forEach((list, mat) => { const a3 = new Float32Array(list.reduce((n, q) => n + q.attributes.position.count * 3, 0)); let o = 0; for (const q of list) { a3.set(q.attributes.position.array, o); o += q.attributes.position.array.length; } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a3, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; g.add(mesh); });
}

// ---- эффекты: листья, падающие звёзды, виньетка, зерно ----
el('div').id = 'vig'; const grain = el('div'); grain.id = 'grain';
const apply = () => { grain.style.display = opt.grain ? '' : 'none'; }; apply();
const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240), 3));
const leaves = new THREE.Points(lg, new THREE.PointsMaterial({ color: 0x9a7a30, size: 0.07 })); leaves.frustumCulled = false; scene.add(leaves);
const star = new THREE.Mesh(B(7, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xdde8ff, fog: false, transparent: true })); scene.add(star); let sT = 6;
const tick0 = GFX.tick;
GFX.tick = function (dt, tt, gh2, e, cp) {
  tick0.apply(this, arguments);
  for (const q of groups) q.g.visible = Math.hypot(cp.x - q.cx, cp.z - q.cz) < 55;
  const a = lg.attributes.position;
  for (let i = 0; i < 80; i++) { const k = (tt * 0.12 + hsh(i)) % 1; a.setXYZ(i, cp.x + (hsh(i + 1) - 0.5) * 18 + Math.sin(tt + i) * 0.5 + k * 2, cp.y + 2.5 - k * 4, cp.z + (hsh(i + 2) - 0.5) * 18); } a.needsUpdate = true;
  sT -= dt; if (sT < -1.2) { sT = 8 + Math.random() * 20; star.position.set(cp.x + rnd(-90, 90), rnd(60, 100), cp.z - 140); star.rotation.z = -0.4; }
  star.visible = sT < 0 && e.light < 0.25; if (star.visible) { star.position.x += dt * 70; star.position.y -= dt * 28; star.material.opacity = 1 + sT / 1.2; }
};
const render0 = GFX.render; GFX.render = function (cam) { if (paused) return; render0.call(this, cam); };
})();
