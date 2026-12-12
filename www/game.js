(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
const defSave = () => ({ credits: 0, up: { gain: 0, stam: 0, batt: 0, cores: 0, buf: 0 }, decoded: 0, q: 3, qManual: false, v: 3, pipe: { n: 0, items: [] }, lore: [], quar: 0 });
let save = defSave();
try { const s = JSON.parse(localStorage.getItem('sv_save') || 'null'); if (s && s.up) save = Object.assign(defSave(), s); if (!save.v || save.v < 2) { save.v = 2; if (!save.qManual) save.q = 3; } save.up = Object.assign({ gain: 0, stam: 0, batt: 0, cores: 0, buf: 0 }, save.up); if (!save.pipe || !save.pipe.items) save.pipe = { n: 0, items: [] }; if (!save.lore) save.lore = []; } catch (e) {}
function persist() { try { localStorage.setItem('sv_save', JSON.stringify(save)); } catch (e) {} }

// ---------- renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1528, 0.017);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 600);
camera.rotation.order = 'YXZ';
scene.add(camera);
GFX.init(renderer, scene, camera);
const hgt = GFX.hgt;

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  GFX.resize();
}
window.addEventListener('resize', resize);

// ---------- flashlight ----------
const spot = new THREE.SpotLight(0xfff0cc, 2.2, 75, 0.46, 0.55, 1.1);
spot.position.set(0.18, -0.12, 0);
const spotT = new THREE.Object3D(); spotT.position.set(0.05, -0.02, -8);
camera.add(spot); camera.add(spotT); spot.target = spotT; spot.visible = false;
spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.001;
const beam = GFX.makeBeam();

// ---------- quality ----------
const QN = ['НИЗКАЯ', 'СРЕДНЯЯ', 'ВЫСОКАЯ', 'УЛЬТРА'];
let perfWarm = 3, perfT = 0, perfAcc = 0, perfN = 0, autoDrops = 0;
function setQ(q, auto) {
  GFX.setQuality(q); spot.castShadow = q >= 1; save.q = GFX.q;
  if (!auto) save.qManual = true;
  persist(); perfWarm = 3; perfT = 0; perfAcc = 0; perfN = 0;
  $('qBtn').textContent = 'Графика: ' + QN[GFX.q];
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
}
$('qBtn').onclick = () => setQ((GFX.q + 1) % 4, false);
setQ(clamp(save.q, 0, 3), true);

// ---------- state ----------
const P = new THREE.Vector3(0, 0.06, 5.5);
let yaw = 0, pitch = 0, bob = 0, lastStep = 0;
const mv = { x: 0, y: 0 };
let running = false, flashOn = false, termOpen = false, started = false, dead = false;
let gh = 21.0, stamina = 100, battery = 100, fov = 72;
const maxStam = () => 100 + save.up.stam * 40;
const maxBatt = () => 100 + save.up.batt * 50;
let carry = null;
const crates = [];
let ent = null, entTimer = 40, pendingEnt = false, fear = 0, hbT = 0;
let E = { a: 0, light: 0, night: true };

// ---------- audio ----------
let AC = null, fearGain = null, windLP = null, windGain = null, cricketGain = null, droneGain = null, noiseBuf = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s1 = AC.createBufferSource(); s1.buffer = noiseBuf; s1.loop = true;
    windLP = AC.createBiquadFilter(); windLP.type = 'lowpass'; windLP.frequency.value = 380;
    windGain = AC.createGain(); windGain.gain.value = 0.07; s1.connect(windLP); windLP.connect(windGain); windGain.connect(AC.destination); s1.start();
    const s2 = AC.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
    fearGain = AC.createGain(); fearGain.gain.value = 0; s2.connect(bp); bp.connect(fearGain); fearGain.connect(AC.destination); s2.start();
    // crickets
    const co = AC.createOscillator(); co.frequency.value = 4300; const cg = AC.createGain(); cg.gain.value = 0.5;
    const lfo = AC.createOscillator(); lfo.frequency.value = 9; const lg = AC.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(cg.gain);
    cricketGain = AC.createGain(); cricketGain.gain.value = 0; co.connect(cg); cg.connect(cricketGain); cricketGain.connect(AC.destination); co.start(); lfo.start();
    // drone
    const o1 = AC.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 48; const o2 = AC.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 50.5;
    const lp2 = AC.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 160; droneGain = AC.createGain(); droneGain.gain.value = 0;
    o1.connect(lp2); o2.connect(lp2); lp2.connect(droneGain); droneGain.connect(AC.destination); o1.start(); o2.start();
  } catch (e) { AC = null; }
}
function beep(f, dur, vol) {
  if (!AC) return;
  try {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.1, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) {}
}
function stepSound(surf) {
  if (!AC || !noiseBuf) return;
  try {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(), g = AC.createGain();
    const cfg = { grass: [650, 0.09], wood: [1200, 0.16], water: [2400, 0.12], path: [1800, 0.1] }[surf] || [700, 0.09];
    f.type = surf === 'water' ? 'bandpass' : 'lowpass'; f.frequency.value = cfg[0];
    g.gain.setValueAtTime(cfg[1] * (running ? 1.4 : 1), AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 0.13);
    s.connect(f); f.connect(g); g.connect(AC.destination); s.start(0, Math.random() * 1.5); s.stop(AC.currentTime + 0.14);
  } catch (e) {}
}


function panOf(sx, sz) { const rx = Math.cos(yaw), rz = -Math.sin(yaw), l = Math.hypot(sx, sz) || 1; return clamp((sx * rx + sz * rz) / l, -1, 1); }
function noiseBurst(freq, q, type, dur, vol, pan) {
  if (!AC || !noiseBuf) return;
  try {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), AC.currentTime + Math.min(0.05, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0005, AC.currentTime + dur);
    s.connect(f); f.connect(g); let out = g; if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); out = p; }
    out.connect(AC.destination); s.start(0, Math.random() * 1.5); s.stop(AC.currentTime + dur + 0.02);
  } catch (e) {}
}
function screech() {
  if (!AC) return;
  try { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1150, AC.currentTime); o.frequency.exponentialRampToValueAtTime(260, AC.currentTime + 1.0);
    g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.linearRampToValueAtTime(0.22, AC.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + 1.0); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + 1.05); } catch (e) {}
  noiseBurst(1900, 0.8, 'bandpass', 1.0, 0.5, 0);
}

// ---------- ui helpers ----------
let toastT = 0;
function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.classList.remove('hide'); toastT = (ms || 3000) / 1000; }

// ---------- input ----------
const joy = { id: null, ox: 0, oy: 0 }, look = { id: null, lx: 0, ly: 0 };
const touch = $('touch');
touch.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && touch.requestPointerLock) touch.requestPointerLock(); return; }
  initAudio();
  if (e.clientX < window.innerWidth * 0.45 && joy.id === null) {
    joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
    const jb = $('joyBase'); jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px'; jb.classList.remove('hide'); $('joyKnob').style.transform = 'translate(0,0)';
  } else if (look.id === null) { look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; }
  try { touch.setPointerCapture(e.pointerId); } catch (er) {}
});
touch.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') return;
  if (e.pointerId === joy.id) {
    let dx = (e.clientX - joy.ox) / 50, dy = (e.clientY - joy.oy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    mv.x = dx; mv.y = -dy; $('joyKnob').style.transform = 'translate(' + dx * 35 + 'px,' + dy * 35 + 'px)';
  } else if (e.pointerId === look.id) {
    yaw -= (e.clientX - look.lx) * 0.005; pitch = clamp(pitch - (e.clientY - look.ly) * 0.005, -1.4, 1.4); look.lx = e.clientX; look.ly = e.clientY;
  }
});
function endPtr(e) {
  if (e.pointerId === joy.id) { joy.id = null; mv.x = mv.y = 0; $('joyBase').classList.add('hide'); }
  if (e.pointerId === look.id) look.id = null;
}
touch.addEventListener('pointerup', endPtr); touch.addEventListener('pointercancel', endPtr);
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== touch || termOpen) return;
  yaw -= e.movementX * 0.0025; pitch = clamp(pitch - e.movementY * 0.0025, -1.4, 1.4);
});
const keys = {};
document.addEventListener('keydown', e => {
  keys[e.code] = true; if (!started) return;
  if (e.code === 'KeyE') useAction(); if (e.code === 'KeyF') toggleLight(); if (e.code === 'Escape' && termOpen) closeTerm();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
function bindBtn(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); el.classList.add('on'); down(); });
  const u = () => { el.classList.remove('on'); if (up) up(); };
  el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
bindBtn('bUse', () => useAction()); bindBtn('bLight', () => toggleLight()); bindBtn('bRun', () => { running = true; }, () => { running = false; });
function toggleLight() {
  if (termOpen || dead) return;
  if (!flashOn && battery <= 1) { toast('Фонарь разряжен. Зарядка — у домика.'); return; }
  flashOn = !flashOn; spot.visible = flashOn; beam.visible = flashOn; beep(flashOn ? 900 : 500, 0.05, 0.05);
}

// ---------- signal pipeline ----------
const MODS = ['AM', 'FM', 'PSK'];
const LORE = [
  '…станция «Эхо-9» вышла на связь… повторяю… нас больше не слышно…',
  'Оно учится нашим голосам. Не отвечайте на третий сигнал.',
  'Лес замолкает за минуту до того, как оно приходит.',
  'Свет держит его на расстоянии. Но не слишком долго.',
  'Я записал сигнал задом наперёд. Там моё имя.',
  'Посылки сбрасывают не люди. Не люди, слышите?',
  'Если стоять тихо в темноте — оно теряет тебя. Но ненадолго.',
  'Огня костра оно боится. Единственное, что оно уважает.',
  'Дневник оператора: 41-я ночь. Антенна поворачивается сама.',
  'Не смотри ему в глаза. Нет — смотри. Когда не видишь — оно ближе.',
  'На частоте 91.4 кто-то считает до семи и замолкает.',
  'Конец связи. Если вы это слышите — вы следующий оператор.'
];
const sigs = []; let sigTimer = 4;
const items = () => save.pipe.items;
const stg = s => items().filter(i => i.stage === s);
const getItem = id => items().find(i => i.id === id);
const nCores = () => 1 + save.up.cores, storCap = () => 5 + 2 * save.up.buf;
const hsh = n => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
function addSig() {
  const r = Math.random(), kind = r < 0.4 ? 'data' : r < 0.65 ? 'coords' : r < 0.85 ? 'voice' : 'anom';
  const tr = Math.random(), tier = tr < 0.6 ? 1 : tr < 0.9 ? 2 : 3;
  sigs.push({ f: rnd(60, 940), v: rnd(0.6, 2.2) * (Math.random() < 0.5 ? -1 : 1), life: rnd(90, 150), amp: 0.4 + 0.15 * tier, kind, tier, mod: MODS[(Math.random() * 3) | 0], noise: rnd(0.3, 0.8),
    tgt: { a: rnd(15, 85), b: rnd(15, 85), c: rnd(15, 85) }, ent: kind === 'anom' ? rnd(0.78, 0.95) : rnd(0.12, 0.6), lore: (Math.random() * LORE.length) | 0 });
  beep(1200, 0.12, 0.08); setTimeout(() => beep(1500, 0.12, 0.08), 160); toast('📡 Новый сигнал в эфире!');
}
const sigWidth = () => 16 + save.up.gain * 6;
const strength = (t, s) => Math.exp(-Math.pow((t - s.f) / sigWidth(), 2));
function bestLock() { const t = +$('tune').value; let best = null, bs = 0; for (const s of sigs) { const k = strength(t, s); if (k > bs) { bs = k; best = s; } } return { s: bs > 0.85 ? best : null, k: bs }; }

let view = 'scan', selRaw = null, selFil = null, selDone = null, outcome = '', loreI = 0;
function showView(v) {
  view = v; document.querySelectorAll('#term .view, #v_shop').forEach(e => e.classList.add('hide')); $('v_' + v).classList.remove('hide');
  document.querySelectorAll('#term .tb').forEach(b => b.classList.toggle('act', b.dataset.v === v)); renderAll();
}
document.querySelectorAll('#term .tb').forEach(b => { b.onclick = () => showView(b.dataset.v); });
function openTerm() { termOpen = true; mv.x = mv.y = 0; $('term').classList.remove('hide'); $('hint').classList.add('hide'); showView(view); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
function closeTerm() { termOpen = false; $('term').classList.add('hide'); }
$('closeT').onclick = closeTerm;

const stars = n => '★'.repeat(n);
function renderPipe() {
  const raw = stg('raw').length, fl = stg('autofil').length + stg('fil').length, dc = stg('deco').length, dn = stg('done').length;
  $('pipe').innerHTML = '📡 эфир <b>' + sigs.length + '</b> ▸ 💾 запись <b>' + raw + '</b> ▸ 🎚 фильтр <b>' + fl + '</b> ▸ ⚙ декод <b>' + dc + '/' + nCores() + '</b> ▸ 🔎 анализ <b>' + dn + '</b> &nbsp;[' + items().length + '/' + storCap() + ']';
  $('crT').textContent = '◈ ' + save.credits;
}
function itmDiv(it, extra, sel, onclick) {
  const d = document.createElement('div'); d.className = 'itm' + (sel ? ' sel' : '');
  d.innerHTML = '<b>#' + it.id + '</b> ' + stars(it.tier) + ' ' + (extra || ''); if (onclick) d.onclick = onclick; return d;
}
function pbar(id) { return '<div class="bar"><div class="pb" data-id="' + id + '" style="width:0%"></div></div>'; }
function renderRaw() {
  const box = $('rawList'); box.innerHTML = ''; $('stor').textContent = '[' + items().length + '/' + storCap() + ']';
  const list = stg('raw'); if (!list.length) box.textContent = '— нет записей. Поймай сигнал —';
  list.forEach(it => box.appendChild(itmDiv(it, '— сырая запись → в фильтр', false, () => { selRaw = it.id; showView('filt'); })));
}
const fv = () => ({ a: +$('fA').value, b: +$('fB').value, c: +$('fC').value });
function clarity(it) { const v = fv(), t = it.tgt; const d2 = Math.pow((v.a - t.a) / 50, 2) + Math.pow((v.b - t.b) / 50, 2) + Math.pow((v.c - t.c) / 50, 2); return Math.exp(-d2 * 4 / (1 + 0.2 * save.up.gain)); }
function renderFilt() {
  const box = $('filtList'); box.innerHTML = '';
  const raws = stg('raw'), au = stg('autofil'), fl = stg('fil');
  if (!raws.length && !au.length) box.textContent = '— нет записей для очистки —';
  raws.forEach(it => box.appendChild(itmDiv(it, '— сырая', selRaw === it.id, () => { selRaw = it.id; renderFilt(); })));
  au.forEach(it => { const d = itmDiv(it, '— автофильтр…' + pbar(it.id), false); box.appendChild(d); });
  if (fl.length) { const h = document.createElement('div'); h.className = 'h'; h.textContent = 'ОЧИЩЕНЫ (→ декодер): ' + fl.length; box.appendChild(h); }
  if (selRaw && !(getItem(selRaw) && getItem(selRaw).stage === 'raw')) selRaw = null;
}
function drawFilt() {
  const cv = $('filtCv'), c = cv.getContext('2d'), W = cv.width, H = cv.height; c.fillStyle = '#010'; c.fillRect(0, 0, W, H);
  const it = getItem(selRaw);
  if (!it || it.stage !== 'raw') { c.fillStyle = '#4f8'; c.font = '14px monospace'; c.fillText('Выбери запись из списка →', 20, H / 2); $('clarTxt').textContent = ''; $('clarBar').style.width = '0%'; return; }
  const v = fv(), t = it.tgt, cl = clarity(it);
  if (it.tier === 1) { c.strokeStyle = 'rgba(255,255,255,.28)'; c.beginPath(); for (let x = 0; x <= W; x += 3) { const y = H / 2 + Math.sin(x * 0.06) * H * 0.3; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  const fr = 0.06 * (1 + (v.a - t.a) / 120), ph = (v.b - t.b) / 100 * Math.PI * 2, am = 1 - Math.abs(v.c - t.c) / 100 * 0.85, nz = it.noise * (1 - cl) * 0.55;
  c.strokeStyle = cl > 0.85 ? '#ff6' : '#4f8'; c.lineWidth = 1.5; c.beginPath();
  for (let x = 0; x <= W; x += 3) { const y = H / 2 + Math.sin(x * fr + ph) * H * 0.3 * am + (Math.random() - 0.5) * H * nz; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.lineWidth = 1;
  $('clarTxt').textContent = 'Чистота сигнала: ' + Math.round(cl * 100) + '%' + (it.tier === 1 ? '  (белая линия — эталон)' : '  (эталона нет — ориентируйся по чистоте)');
  $('clarBar').style.width = Math.round(cl * 100) + '%';
}
$('fApply').onclick = () => {
  const it = getItem(selRaw); if (!it || it.stage !== 'raw') { toast('Выбери запись'); return; }
  it.q = Math.max(0.15, clarity(it)); it.stage = 'fil'; selFil = it.id; selRaw = null; persist(); beep(760, 0.15, 0.1); toast('🎚 Фильтр применён: чистота ' + Math.round(it.q * 100) + '%'); renderAll();
};
$('fAuto').onclick = () => {
  const it = getItem(selRaw); if (!it || it.stage !== 'raw') { toast('Выбери запись'); return; }
  it.stage = 'autofil'; it.prog = 0; it.dt = 10; selRaw = null; persist(); beep(600, 0.1, 0.08); renderAll();
};
function renderDeco() {
  const box = $('decList'); box.innerHTML = ''; const fl = stg('fil');
  if (!fl.length) box.textContent = '— нет очищенных записей —';
  fl.forEach(it => box.appendChild(itmDiv(it, '— чистота ' + Math.round(it.q * 100) + '%', selFil === it.id, () => { selFil = it.id; renderDeco(); })));
  if (selFil && !(getItem(selFil) && getItem(selFil).stage === 'fil')) selFil = null;
  const cb = $('coreList'); cb.innerHTML = ''; const run = stg('deco');
  for (let i = 0; i < nCores(); i++) {
    const it = run[i], d = document.createElement('div'); d.className = 'coreRow';
    d.innerHTML = it ? '⚙ #' + it.id + ' ' + stars(it.tier) + ' — декодер ' + it.dec + pbar(it.id) : '⚙ ядро ' + (i + 1) + ': свободно'; cb.appendChild(d);
  }
  $('decInfo').textContent = selFil ? 'Выбрана #' + selFil + '. Определи модуляцию по спектрограмме и запусти нужный декодер.' : 'Выбери запись справа.';
}
function drawSpectro() {
  const cv = $('spg'), c = cv.getContext('2d'), W = cv.width, H = cv.height, it = getItem(selFil); c.fillStyle = '#010a10'; c.fillRect(0, 0, W, H);
  if (!it || it.stage !== 'fil') { c.fillStyle = '#4cf'; c.font = '14px monospace'; c.fillText('Выбери запись →', 20, H / 2); return; }
  const t = performance.now() / 1000, nz = 1 - it.q;
  c.fillStyle = 'rgba(80,200,255,.9)';
  if (it.mod === 'AM') {
    for (let x = 0; x < W; x += 3) { const m = 0.6 + 0.4 * Math.sin(x * 0.05 + t * 2); c.fillRect(x, H / 2 - 1, 3, 3); c.fillRect(x, H / 2 - 14, 3, 2 * m + 1); c.fillRect(x, H / 2 + 12, 3, 2 * m + 1); c.globalAlpha = 0.4; c.fillRect(x, H / 2 - 26, 3, 2); c.fillRect(x, H / 2 + 24, 3, 2); c.globalAlpha = 1; }
  } else if (it.mod === 'FM') {
    c.strokeStyle = 'rgba(80,200,255,.95)'; c.lineWidth = 3; c.beginPath();
    for (let x = 0; x <= W; x += 3) { const y = H / 2 + Math.sin(x * 0.04 + t * 2) * H * 0.3 + Math.sin(x * 0.11 + t) * H * 0.08; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.lineWidth = 1;
  } else {
    for (let b = 0; b < W / 30; b++) { const lv = hsh(it.id * 31 + b + Math.floor(t * 1.5)) < 0.5 ? H * 0.3 : H * 0.7; c.fillRect(b * 30, lv - 2, 26, 4); }
  }
  for (let i = 0; i < 260 * nz; i++) { c.fillStyle = 'rgba(160,220,255,' + (Math.random() * 0.6) + ')'; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
}
document.querySelectorAll('#term .dec').forEach(b => { b.onclick = () => {
  const it = getItem(selFil); if (!it || it.stage !== 'fil') { toast('Выбери очищенную запись'); return; }
  if (stg('deco').length >= nCores()) { toast('Все ядра заняты'); return; }
  it.stage = 'deco'; it.dec = b.dataset.m; it.bad = (it.dec !== it.mod); it.prog = 0; it.dt = (10 + 4 * it.tier) * (1.35 - 0.5 * it.q); selFil = null; persist(); beep(700, 0.1, 0.08); renderAll();
}; });

// ---- analysis ----
function baseLines(it) {
  const n = it.id;
  if (it.kind === 'data') return ['ТЕЛЕМЕТРИЯ ЗОНДА-' + (100 + n * 7) + ': ТЕМП ' + (180 + (n * 13) % 90) + 'К, ДАВЛ ' + (3 + n % 5) + '.' + (n * 3 % 10), 'ПАКЕТ СТАБИЛЕН • КС ВЕРНА', 'СТРУКТУРА: РЕГУЛЯРНАЯ'];
  if (it.kind === 'coords') return ['КООРДИНАТЫ СБРОСА ПОДТВЕРЖДЕНЫ', 'ШИР ' + (10 + (n * 17) % 80) + '.' + (n * 7 % 100) + ' ДОЛ ' + (20 + (n * 29) % 70) + '.' + (n * 11 % 100), 'ГРУЗ: КОНТЕЙНЕР №' + (300 + n), 'СТРУКТУРА: РЕГУЛЯРНАЯ'];
  if (it.kind === 'voice') return [LORE[it.lore], 'ГОЛОСОВАЯ ЗАПИСЬ • ЧЕЛОВЕК', 'СТРУКТУРА: ЕСТЕСТВЕННАЯ'];
  return ['Я СЛЫШУ ТЕБЯ. Я СЛЫШУ ТЕБЯ. Я СЛЫШУ ТЕБЯ.', '∞ ∞ ∞ ПОВТОР ∞ ∞ ∞', 'СТРУКТУРА: РЕКУРСИВНАЯ'];
}
function garble(text, p, seed) { let o = ''; for (let i = 0; i < text.length; i++) { const ch = text[i]; o += (ch !== ' ' && hsh(seed * 977 + i) < p) ? '▒' : ch; } return o; }
function renderAnal() {
  const box = $('doneList'); box.innerHTML = ''; const dn = stg('done');
  if (!dn.length) box.textContent = '— пока пусто —';
  dn.forEach(it => box.appendChild(itmDiv(it, '— ' + (it.bad ? '⚠ ошибка декодирования' : 'расшифровано'), selDone === it.id, () => { selDone = it.id; outcome = ''; renderAnal(); })));
  if (selDone && !(getItem(selDone) && getItem(selDone).stage === 'done')) selDone = null;
  const it = getItem(selDone), mb = $('msgBox');
  if (!it) { mb.textContent = outcome || 'Выбери расшифрованную запись справа.'; $('entTxt').textContent = ''; }
  else {
    const p = it.bad ? 0.75 : (1 - it.q) * 0.7;
    mb.textContent = baseLines(it).map((l, i) => garble(l, p, it.id * 10 + i)).join('\n') + (it.bad ? '\n[декодер не подошёл — сигнал искажён]' : '');
    const e = clamp(it.ent + (hsh(it.id * 3) - 0.5) * (1 - it.q) * 0.5, 0, 1);
    $('entTxt').innerHTML = 'Энтропия: <b style="color:' + (e > 0.72 ? '#f66' : '#8f8') + '">' + e.toFixed(2) + '</b> &nbsp; Чистота: ' + Math.round(it.q * 100) + '%';
  }
  $('loreBtn').textContent = 'ИСТОРИЯ (' + save.lore.length + '/' + LORE.length + ')';
}
const BASE = { data: 25, coords: 12, voice: 18, anom: 10 };
function resolve(act) {
  const it = getItem(selDone); if (!it || it.stage !== 'done') { toast('Выбери запись'); return; }
  const qf = 0.5 + 0.5 * it.q, T = it.tier, b = BASE[it.kind] * T * qf; let cr = 0, msg = '';
  if (act === 'arch') {
    cr = b; msg = 'Запись заархивирована.';
    if (it.kind === 'voice' && !it.bad) { const fresh = LORE.map((l, i) => i).filter(i => !save.lore.includes(i)); const li = save.lore.includes(it.lore) ? (fresh.length ? fresh[(Math.random() * fresh.length) | 0] : it.lore) : it.lore; if (!save.lore.includes(li)) { save.lore.push(li); msg += '\nНовый фрагмент истории: «' + LORE[li] + '»'; } }
    if (it.kind === 'anom' && Math.random() < 0.5) { pendingEnt = true; msg += '\nАрхив отозвался эхом…'; }
  } else if (act === 'trans') {
    cr = b * 1.8; msg = 'Передано в центр.';
    if (it.kind === 'anom') { pendingEnt = true; msg += '\nПередача что-то разбудила.'; }
  } else if (act === 'tri') {
    if (it.kind === 'coords') { spawnCrate(T * qf * 1.3); cr = 5; msg = 'Источник найден. Следуй за стрелкой.'; }
    else if (it.kind === 'data') { cr = b * 0.6; if (Math.random() < 0.4) { spawnCrate(T * qf); msg = 'В данных нашлась посылка. Следуй за стрелкой.'; } else msg = 'Источник — пустой зонд.'; }
    else if (it.kind === 'voice') { cr = b * 0.5; if (Math.random() < 0.25) { spawnCrate(T * qf); msg = 'Голос привёл к посылке.'; } else msg = 'Источник не найден.'; }
    else { spawnCrate(2.2 * T); pendingEnt = true; cr = 5; msg = 'Источник найден… слишком легко. Посылка ценная.'; }
  } else {
    if (it.kind === 'anom') { cr = 25 * T * qf; entTimer += 70; pendingEnt = false; save.quar = (save.quar || 0) + 1; msg = 'Аномалия изолирована. Тут стало тише.'; }
    else { cr = 6 * T; msg = 'Сигнал уничтожен.'; }
  }
  cr = Math.round(cr); save.credits += cr; save.decoded++; items().splice(items().indexOf(it), 1); selDone = null;
  outcome = msg + '\n+◈' + cr; persist(); beep(660, 0.25, 0.1); renderAll();
}
document.querySelectorAll('#term .act1').forEach(b => { b.onclick = () => resolve(b.dataset.a); });
$('loreBtn').onclick = () => {
  if (!save.lore.length) { $('loreTxt').textContent = 'Фрагментов пока нет. Архивируй голосовые записи.'; return; }
  loreI = (loreI + 1) % save.lore.length; $('loreTxt').textContent = '«' + LORE[save.lore[loreI]] + '»';
};
$('capture').onclick = () => {
  const l = bestLock(); if (!l.s) { toast('Нет захвата — подстрой частоту'); beep(200, 0.2, 0.1); return; }
  if (items().length >= storCap()) { toast('Хранилище полно — обработай записи или купи расширение'); beep(200, 0.2, 0.1); return; }
  const s = l.s; sigs.splice(sigs.indexOf(s), 1);
  items().push({ id: ++save.pipe.n, kind: s.kind, mod: s.mod, tier: s.tier, noise: s.noise, tgt: s.tgt, ent: s.ent, lore: s.lore, q: 0, stage: 'raw', prog: 0, dt: 0, dec: null, bad: false });
  persist(); beep(880, 0.2, 0.1); renderAll();
};
$('resetBtn').onclick = () => { if (confirm('Удалить прогресс?')) { const q = save.q; save = defSave(); save.q = q; persist(); selRaw = selFil = selDone = null; renderAll(); } };
const UPS = [
  { k: 'gain', n: 'Усилитель антенны', d: 'Шире захват и легче фильтр' },
  { k: 'cores', n: 'Ядра декодера', d: '+1 параллельное декодирование' },
  { k: 'buf', n: 'Хранилище', d: '+2 слота записей' },
  { k: 'stam', n: 'Выносливость', d: '+40 к запасу бега' },
  { k: 'batt', n: 'Аккумулятор фонаря', d: '+50 к заряду' }
];
const UPMAX = 4, upCost = l => Math.round(60 * Math.pow(l + 1, 1.5));
function renderShop() {
  $('crT').textContent = '◈ ' + save.credits; const box = $('shopList'); box.innerHTML = '';
  for (const u of UPS) {
    const lv = save.up[u.k] || 0, row = document.createElement('div'); row.className = 'shopRow';
    const info = document.createElement('div'); info.textContent = u.n + ' [' + lv + '/' + UPMAX + '] — ' + u.d;
    const b = document.createElement('button'); b.className = 'pbtn';
    if (lv >= UPMAX) { b.textContent = 'МАКС'; b.disabled = true; }
    else { const c = upCost(lv); b.textContent = '◈ ' + c; b.onclick = () => { if (save.credits >= c) { save.credits -= c; save.up[u.k] = lv + 1; persist(); beep(700, 0.15, 0.1); renderAll(); } else toast('Не хватает кредитов'); }; }
    row.appendChild(info); row.appendChild(b); box.appendChild(row);
  }
  $('qBtn').textContent = 'Графика: ' + QN[GFX.q];
}
function renderAll() {
  renderPipe();
  if (view === 'scan') renderRaw(); else if (view === 'filt') renderFilt(); else if (view === 'deco') renderDeco(); else if (view === 'anal') renderAnal(); else if (view === 'shop') renderShop();
}
function updateBars() {
  document.querySelectorAll('#term .pb').forEach(e => { const it = getItem(+e.dataset.id); if (it) e.style.width = Math.min(100, it.prog * 100) + '%'; });
}
function drawSpec() {
  const cv = $('spec'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.fillStyle = '#010'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1a4'; c.lineWidth = 1; c.beginPath();
  for (let x = 0; x <= W; x += 3) {
    const fx = x / W * 1000; let p = 0;
    for (const s of sigs) p = Math.max(p, Math.exp(-Math.pow((fx - s.f) / sigWidth(), 2)) * s.amp);
    const y = H - 8 - (Math.random() * 0.14 + p) * (H - 16); if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke(); const tx = (+$('tune').value) / 1000 * W; c.strokeStyle = '#fd4'; c.beginPath(); c.moveTo(tx, 0); c.lineTo(tx, H); c.stroke();
  const l = bestLock();
  $('lockTxt').textContent = l.s ? '● ЗАХВАТ — уровень ' + stars(l.s.tier) + ' — нажми «Захватить»' : 'Уровень: ' + Math.round(l.k * 100) + '%   (сигналов в эфире: ' + sigs.length + ')';
  $('lockTxt').style.color = l.s ? '#ff6' : '#8f8';
}
let qT = 0, pipeSaveT = 0;
function updatePipeline(dt) {
  let changed = false, active = false;
  for (const it of items()) {
    if (it.stage === 'autofil') { active = true; it.prog += dt / it.dt; if (it.prog >= 1) { it.q = rnd(0.45, 0.6); it.stage = 'fil'; it.prog = 0; changed = true; toast('🎚 Автофильтр завершил запись #' + it.id); } }
    else if (it.stage === 'deco') {
      active = true; it.prog += dt / it.dt;
      if (it.prog >= 1) { it.stage = 'done'; if (it.bad) it.q *= 0.35; it.prog = 1; changed = true; toast(it.bad ? '⚠ Запись #' + it.id + ': ошибка декодирования, результат искажён' : '⚙ Запись #' + it.id + ' расшифрована → АНАЛИЗ'); beep(660, 0.25, 0.1); }
    }
  }
  if (changed) { persist(); if (termOpen) renderAll(); }
  else if (active) { pipeSaveT -= dt; if (pipeSaveT <= 0) { pipeSaveT = 3; persist(); } }
}

// ---------- crates ----------
function spawnCrate(mult) {
  mult = mult || 1; if (crates.length >= 3) return;
  for (let t = 0; t < 30; t++) {
    const a = rnd(0, 6.283), d = rnd(45, 120), x = Math.sin(a) * d, z = -Math.cos(a) * d, y = hgt(x, z);
    if (y < -0.4) continue;
    const g = GFX.makeCrate(); g.position.set(x, y, z); g.rotation.y = rnd(0, 6); scene.add(g);
    crates.push({ g, x, z, val: Math.floor(rnd(40, 90) * mult) }); return;
  }
}

// ---------- entity ----------
const SAFE_R = 9, FIRE = { x: 6.5, z: 9.5 };
const inSafe = () => Math.hypot(P.x, P.z) < SAFE_R || Math.hypot(P.x - FIRE.x, P.z - FIRE.z) < 5;
let fearBoost = 0;
function spawnEntity() {
  for (let t = 0; t < 20; t++) {
    const a = rnd(0, 6.283), r = rnd(52, 66), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (hgt(x, z) < -0.4) continue;
    const g = GFX.makeEntity(); g.position.set(x, hgt(x, z), z); g.scale.setScalar(0.88); scene.add(g);
    ent = { g, life: 110, age: 0, state: 'lurk', t: rnd(8, 14), expo: 0, phase: 0, unseenT: 0, stillT: 0, blink: 0, stepT: 0, whT: rnd(3, 7), wp: null, wpT: 0, last: { x: P.x, z: P.z }, dir: Math.random() < 0.5 ? -1 : 1 };
    return;
  }
}
function removeEntity() { if (ent) { scene.remove(ent.g); ent = null; } fear = 0; fearBoost = 0; GFX.flicker = 0; }
function die() {
  if (dead) return; dead = true; screech(); fearBoost = 1; closeTerm();
  setTimeout(() => $('dead').classList.remove('hide'), 900);
  setTimeout(() => {
    removeEntity(); P.set(0, 0.06, 5.5); yaw = 0; pitch = 0; carry = null; flashOn = false; spot.visible = false; beam.visible = false;
    save.credits = Math.floor(save.credits * 0.75); persist(); $('dead').classList.add('hide'); dead = false;
  }, 3200);
}
function updateEntity(dt, moving, sprinting) {
  const g = ent.g, dx = P.x - g.position.x, dz = P.z - g.position.z, d = Math.max(0.01, Math.hypot(dx, dz)), ux = dx / d, uz = dz / d;
  camera.getWorldDirection(fwd); const hl = Math.max(0.01, Math.hypot(fwd.x, fwd.z));
  const dot = (fwd.x * -ux + fwd.z * -uz) / hl, seen = dot > 0.5 && d < 110, lit = flashOn && dot > 0.9 && d < 34;
  ent.age += dt; ent.life -= dt; const aggr = 1 - clamp(ent.life / 110, 0, 1);
  let sp = 0, mood = 1, tx = P.x, tz = P.z, moveDir = null;
  if (dead) { mood = 2; sp = d > 1.15 ? 7 : 0; }
  else {
    if (!flashOn && !moving && d > 7) ent.stillT += dt; else ent.stillT = 0;
    switch (ent.state) {
      case 'lurk': {
        mood = 0; ent.t -= dt; sp = 0;
        if (!seen) { g.position.x += -uz * ent.dir * 0.9 * dt; g.position.z += ux * ent.dir * 0.9 * dt; }
        if (lit) { ent.state = 'flee'; ent.t = 2; } else if (ent.t <= 0 || d < 26) { ent.state = 'stalk'; ent.unseenT = 0; }
        break;
      }
      case 'stalk': {
        if (ent.stillT > 2.5) { ent.state = 'search'; ent.t = 14; ent.last = { x: P.x, z: P.z }; ent.wp = null; ent.wpT = 0; break; }
        if (lit) {
          ent.expo += dt; sp = -4.4; mood = 3; ent.unseenT = 0;
          if (ent.expo > 3.2) { ent.state = 'rage'; ent.t = 4.5; ent.expo = 0; screech(); fearBoost = 0.8; }
        } else {
          ent.expo = Math.max(0, ent.expo - dt * 0.4);
          sp = seen ? 0.35 : (3.8 + aggr * 1.6) * (sprinting ? 1.2 : 1);
          if (!seen) {
            ent.unseenT += dt;
            if (ent.unseenT > 5.5 && d > 20) {
              const j = Math.min(12, d - 16); g.position.x += ux * j; g.position.z += uz * j; ent.blink = 0.4; ent.unseenT = 0; fearBoost = 0.6;
              noiseBurst(300, 2, 'bandpass', 0.25, 0.25, panOf(-ux, -uz)); beep(180, 0.12, 0.08);
            }
          } else ent.unseenT = 0;
        }
        break;
      }
      case 'search': {
        mood = 1; ent.t -= dt;
        if (moving || flashOn || d < 4.5) { ent.state = 'stalk'; ent.unseenT = 0; ent.stillT = 0; break; }
        ent.wpT -= dt; if (!ent.wp || ent.wpT <= 0) { ent.wp = { x: ent.last.x + rnd(-9, 9), z: ent.last.z + rnd(-9, 9) }; ent.wpT = 3.5; }
        const wx = ent.wp.x - g.position.x, wz = ent.wp.z - g.position.z, wd = Math.max(0.01, Math.hypot(wx, wz));
        sp = wd > 1 ? 1.6 : 0; moveDir = { x: wx / wd, z: wz / wd }; tx = ent.wp.x; tz = ent.wp.z;
        if (ent.t <= 0) { ent.state = 'lurk'; ent.t = rnd(8, 14); }
        break;
      }
      case 'rage': { mood = 2; sp = 6.8; ent.t -= dt; if (ent.t <= 0) { ent.state = 'flee'; ent.t = 4; } break; }
      case 'flee': { mood = 3; sp = -5; ent.t -= dt; if (ent.t <= 0 || d > 52) { ent.state = 'lurk'; ent.t = rnd(6, 12); } break; }
    }
  }
  const mdx = moveDir ? moveDir.x : ux, mdz = moveDir ? moveDir.z : uz;
  g.position.x += mdx * sp * dt; g.position.z += mdz * sp * dt; g.position.y = hgt(g.position.x, g.position.z);
  g.lookAt(tx, g.position.y, tz);
  const mv2 = Math.abs(sp) > 0.3; if (mv2) ent.phase += dt * Math.abs(sp) * 1.7;
  GFX.entityAnim(g, ent.phase, tt, mood, seen, mv2);
  if (ent.blink > 0) { ent.blink -= dt; g.visible = (Math.floor(ent.blink * 30) % 2) === 0; } else g.visible = true;
  // sounds
  const pan = panOf(-ux, -uz);
  if (mv2 && d < 55) { ent.stepT -= dt; if (ent.stepT <= 0) { ent.stepT = clamp(1.3 / Math.abs(sp), 0.22, 0.9); noiseBurst(150, 1, 'lowpass', 0.2, 0.5 * (1 - d / 55), pan); } }
  ent.whT -= dt; if (ent.whT <= 0 && d < 45) { ent.whT = rnd(4, 9); noiseBurst(rnd(900, 1700), 5, 'bandpass', rnd(0.6, 1.2), 0.22 * (1 - d / 45), pan); }
  fear = clamp(1 - d / 45, 0, 1) * (seen ? 1 : 0.8) + (ent.state === 'rage' ? 0.35 : 0);
  GFX.flicker = d < 28 ? clamp(1 - d / 28, 0, 1) : 0;
  if (!dead) {
    if (ent.life <= 0) removeEntity();
    else if (E.light > 0.35) { removeEntity(); save.credits += 30; persist(); toast('☀ Рассвет. Ты пережил ночь: +◈30', 4000); }
    else if (inSafe()) removeEntity();
    else if (d < 1.3) die();
  }
}

// ---------- use ----------
const nearTerm = () => Math.hypot(P.x - 0, P.z + 2.1) < 2.3;
function nearCrate() { let best = null, bd = 2.6; for (const c of crates) { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < bd) { bd = d; best = c; } } return best; }
function useAction() {
  if (!started || dead || termOpen) return;
  if (nearTerm()) { openTerm(); return; }
  const c = !carry && nearCrate();
  if (c) { scene.remove(c.g); crates.splice(crates.indexOf(c), 1); carry = { val: c.val }; beep(500, 0.1, 0.1); toast('Посылка у тебя. Неси к домику!'); }
}

// ---------- collisions ----------
const R = 0.4;
function collide() {
  for (const b of GFX.boxes) {
    const cx = clamp(P.x, b.x0, b.x1), cz = clamp(P.z, b.z0, b.z1), dx = P.x - cx, dz = P.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < R * R) { if (d2 > 1e-6) { const d = Math.sqrt(d2); P.x = cx + dx / d * R; P.z = cz + dz / d * R; } else P.x = b.x0 - R; }
  }
  for (const t of GFX.circles) {
    if (t.m && t.i >= t.m.count) continue;
    const dx = P.x - t.x, dz = P.z - t.z, rr = R + t.r;
    if (Math.abs(dx) < rr && Math.abs(dz) < rr) { const d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); P.x = t.x + dx / d * rr; P.z = t.z + dz / d * rr; } }
  }
}

// ---------- update ----------
const fwd = new THREE.Vector3();
let hudT = 0, tt = 0;
function update(dt) {
  tt += dt; gh = (gh + dt / 90) % 24;
  E = GFX.updateEnv(gh, camera.position); const night = E.night;

  // movement
  let ix = mv.x, iy = mv.y;
  if (keys['KeyW']) iy += 1; if (keys['KeyS']) iy -= 1; if (keys['KeyD']) ix += 1; if (keys['KeyA']) ix -= 1;
  const run = running || keys['ShiftLeft'];
  if (termOpen || dead || !started) { ix = 0; iy = 0; }
  const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
  const moving = il > 0.1, surf = GFX.surface(P.x, P.z);
  let sp = 3.2; let sprinting = false;
  if (run && moving && stamina > 5) { sp = 5.6; sprinting = true; stamina = Math.max(0, stamina - 25 * dt); } else stamina = Math.min(maxStam(), stamina + 15 * dt);
  if (surf === 'water') sp *= 0.55;
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  P.x += (-sy * iy + cy * ix) * sp * dt; P.z += (-cy * iy - sy * ix) * sp * dt;
  collide();
  const gy = GFX.ground(P.x, P.z); P.y += (gy - P.y) * Math.min(1, dt * 14);
  if (moving) { bob += dt * (sprinting ? 11 : 7); const k = Math.floor(bob / Math.PI); if (k !== lastStep) { lastStep = k; stepSound(surf); } }
  fov += ((sprinting ? 78 : 72) - fov) * Math.min(1, dt * 6);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (dead && ent) {
    const mx = ent.g.position.x - P.x, mz = ent.g.position.z - P.z, dist = Math.hypot(mx, mz) || 1;
    let dyw = Math.atan2(-mx, -mz) - yaw; dyw = Math.atan2(Math.sin(dyw), Math.cos(dyw)); yaw += dyw * Math.min(1, dt * 9);
    const tp = Math.atan2(ent.g.position.y + 3.0 - (P.y + 1.7), dist); pitch += (clamp(tp, -1.2, 1.2) - pitch) * Math.min(1, dt * 9);
  }
  const shake = fear * 0.006;
  camera.position.set(P.x, P.y + 1.7 + Math.sin(bob) * (sprinting ? 0.06 : 0.04) * (moving ? 1 : 0) + Math.sin(tt * 1.1) * 0.004, P.z);
  camera.rotation.set(pitch + (Math.random() - 0.5) * shake + Math.cos(bob * 0.5) * 0.004 * (moving ? 1 : 0), yaw + (Math.random() - 0.5) * shake, Math.sin(bob * 0.5) * 0.006 * (moving ? 1 : 0));

  // flashlight
  if (flashOn) {
    battery -= dt * (100 / 120) * 1.0; if (battery <= 0) { battery = 0; flashOn = false; spot.visible = false; beam.visible = false; toast('Фонарь сел!'); }
    spot.intensity = (battery < 15 || (ent && GFX.flicker > 0.4 && Math.random() < 0.15)) ? 0.6 + Math.random() * 1.2 : 2.2;
  } else if (Math.hypot(P.x, P.z) < 8) battery = Math.min(maxBatt(), battery + 12 * dt);
  battery = Math.min(battery, maxBatt());

  // signals
  sigTimer -= dt; if (sigTimer <= 0 && sigs.length < 4) { addSig(); sigTimer = rnd(18, 40); }
  for (let i = sigs.length - 1; i >= 0; i--) { const s = sigs[i]; s.f += s.v * dt; if (s.f < 40 || s.f > 960) s.v = -s.v; s.life -= dt; if (s.life <= 0) sigs.splice(i, 1); }
  updatePipeline(dt);
  GFX.scrData.sigs = sigs.map(s => ({ f: s.f / 1000, amp: s.amp })); GFX.scrData.dec = stg('deco').length; GFX.scrData.pipe = [stg('raw').length, stg('fil').length + stg('autofil').length, stg('deco').length, stg('done').length]; GFX.scrData.tune = (+$('tune').value) / 1000;
  if (termOpen) { if (view === 'scan') drawSpec(); else if (view === 'filt') drawFilt(); else if (view === 'deco') drawSpectro(); qT -= dt; if (qT <= 0) { qT = 0.25; updateBars(); renderPipe(); } }

  // crates
  for (const c of crates) { c.g.children[0].rotation.y += dt * 0.6; c.g.position.y = hgt(c.x, c.z); }

  // delivery
  if (carry && Math.hypot(P.x, P.z) < SAFE_R) { save.credits += carry.val; persist(); toast('📦 Посылка доставлена: +◈' + carry.val, 3500); beep(900, 0.2, 0.12); carry = null; }

  // entity
  if (!ent && !dead && night) {
    entTimer -= dt;
    if ((entTimer <= 0 || pendingEnt) && !inSafe()) { spawnEntity(); entTimer = rnd(60, 110); pendingEnt = false; }
  }
  if (ent) updateEntity(dt, moving, sprinting); else { fear = Math.max(0, fear - dt); GFX.flicker = 0; }
  fearBoost = Math.max(0, fearBoost - dt * 0.8); fear = clamp(fear + fearBoost, 0, 1);
  GFX.setFear(fear * 0.9);
  if (fearGain) { fearGain.gain.value = fear * 0.3; droneGain.gain.value = fear * 0.12; }
  hbT -= dt; if (fear > 0.25 && hbT <= 0) { beep(55, 0.14, 0.35 * fear); setTimeout(() => beep(50, 0.12, 0.25 * fear), 180); hbT = 1.1 - 0.7 * fear; }
  if (windLP) { windLP.frequency.value = 300 + 180 * Math.sin(tt * 0.3) + 80 * Math.sin(tt * 0.9); cricketGain.gain.value = night ? (Math.hypot(P.x, P.z) < 5 ? 0.004 : 0.012) : 0; }

  GFX.tick(dt, tt, gh, E, camera.position);

  // hud
  toastT -= dt; if (toastT <= 0) $('toast').classList.add('hide');
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.1; const hh = Math.floor(gh), mm = Math.floor((gh - hh) * 60);
    $('tm').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + (night ? ' · НОЧЬ' : ' · ДЕНЬ');
    $('cr').textContent = '◈ ' + save.credits; $('pipeTxt').textContent = '📡' + sigs.length + ' 💾' + stg('raw').length + ' 🎚' + (stg('fil').length + stg('autofil').length) + ' ⚙' + stg('deco').length + ' 🔎' + stg('done').length;
    $('batFill').style.width = (battery / maxBatt() * 100) + '%'; $('stFill').style.width = (stamina / maxStam() * 100) + '%';
    $('carryTxt').textContent = carry ? '📦 Несёшь посылку (◈' + carry.val + ')' : '';
    let tx = null, tz = null, nd = 1e9;
    if (carry) { tx = 0; tz = 0; nd = Math.hypot(P.x, P.z); } else for (const c of crates) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < nd) { nd = d; tx = c.x; tz = c.z; } }
    if (tx !== null) { const hd = Math.atan2(tx - P.x, -(tz - P.z)); $('arrow').style.transform = 'rotate(' + ((hd + yaw) * 180 / Math.PI) + 'deg)'; $('dist').textContent = Math.round(nd) + ' м' + (carry ? ' (дом)' : ''); $('compass').style.visibility = 'visible'; }
    else $('compass').style.visibility = 'hidden';
    const h = $('hint');
    if (termOpen || dead) h.classList.add('hide');
    else if (nearTerm()) { h.textContent = 'ДЕЙСТВИЕ: открыть терминал'; h.classList.remove('hide'); }
    else if (!carry && nearCrate()) { h.textContent = 'ДЕЙСТВИЕ: взять посылку'; h.classList.remove('hide'); }
    else h.classList.add('hide');
  }
}

// ---------- start / loop ----------
$('startBtn').onclick = () => {
  $('start').classList.add('hide'); started = true; initAudio();
  try { const el = document.documentElement; if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) {}
  toast('Зайди в домик и подойди к терминалу', 5000);
};
let last = performance.now();
function loop(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  try { update(dt); } catch (e) { console.error(e); }
  try { GFX.render(camera); } catch (e) { console.error(e); }
  if (started && !save.qManual && autoDrops < 3) {
    perfWarm -= raw; if (perfWarm <= 0) { perfT += raw; perfAcc += raw; perfN++; if (perfT > 4) { if (perfAcc / perfN > 0.045 && GFX.q > 0) { autoDrops++; setQ(GFX.q - 1, true); toast('Графика снижена до «' + QN[GFX.q] + '» для плавности (можно изменить в терминале → Улучшения)', 5000); } perfT = 0; perfAcc = 0; perfN = 0; } }
  }
  requestAnimationFrame(loop);
}
window.__sv = { P, setView: (x, z, y, p) => { P.set(x, GFX.ground(x, z), z); yaw = y || 0; pitch = p || 0; }, start: () => $('startBtn').onclick(), setHour: h => { gh = h; }, GFX, scene, camera, spawnCrate, spawnEntity: () => { if (!ent) spawnEntity(); }, ent: () => ent, tm: { showView, openTerm, addTest: () => { for (let k = 0; k < 6; k++) { addSig(); } const kinds = ['data', 'coords', 'voice', 'anom']; const stages = ['raw', 'raw', 'fil', 'fil', 'deco', 'done', 'done']; stages.forEach((st, i) => { items().push({ id: ++save.pipe.n, kind: kinds[i % 4], mod: MODS[i % 3], tier: 1 + (i % 3), noise: 0.5, tgt: { a: 40, b: 60, c: 30 }, ent: kinds[i % 4] === 'anom' ? 0.88 : 0.3, lore: i, q: 0.7, stage: st, prog: 0.4, dt: 20, dec: 'FM', bad: false }); }); renderAll(); }, save: () => save } };
resize();
requestAnimationFrame(loop);
})();
