(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
const defSave = () => ({ credits: 0, up: { gain: 0, stam: 0, batt: 0, cores: 0, buf: 0, autof: 0, analyzer: 0, shoes: 0, light2: 0, motion: 0, lock: 0, door: 0, boards: 0, bunker: 0, alarm: 0 }, decoded: 0, q: 3, qManual: false, v: 4, pipe: { n: 0, items: [] }, lore: [], quar: 0, mon: { heat: {}, nights: 0 } });
let save = defSave();
try { const s = JSON.parse(localStorage.getItem('sv_save') || 'null'); if (s && s.up) save = Object.assign(defSave(), s); if (!save.v || save.v < 2) { save.v = 2; if (!save.qManual) save.q = 3; } save.up = Object.assign(defSave().up, save.up); if (!save.mon || !save.mon.heat) save.mon = { heat: {}, nights: 0 }; save.v = 4; if (!save.pipe || !save.pipe.items) save.pipe = { n: 0, items: [] }; if (!save.lore) save.lore = []; } catch (e) {}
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
let rainGain = null, AC = null, fearGain = null, windLP = null, windGain = null, cricketGain = null, droneGain = null, noiseBuf = null;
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
    const s3 = AC.createBufferSource(); s3.buffer = noiseBuf; s3.loop = true; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; rainGain = AC.createGain(); rainGain.gain.value = 0; s3.connect(hp); hp.connect(rainGain); rainGain.connect(AC.destination); s3.start();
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
bindBtn('bBreath', () => { breathHeld = true; }, () => { breathHeld = false; });
bindBtn('bUse', () => useAction()); bindBtn('bLight', () => toggleLight()); bindBtn('bRun', () => { running = true; }, () => { running = false; });
function toggleLight() {
  if (termOpen || dead || hid) return;
  if (!flashOn && battery <= 1) { toast('Фонарь разряжен. Зарядка — у домика.'); return; }
  flashOn = !flashOn; spot.visible = flashOn; beam.visible = flashOn; beep(flashOn ? 900 : 500, 0.05, 0.05); noiseEvent(P.x, P.z, 5);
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
function openTerm() { if (!power) { toast('Нет питания. Генератор у сарая.'); return; } termOpen = true; mv.x = mv.y = 0; $('term').classList.remove('hide'); $('hint').classList.add('hide'); showView(view); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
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
  it.stage = 'autofil'; it.prog = 0; it.dt = 10 - 2 * upl('autof'); selRaw = null; persist(); beep(600, 0.1, 0.08); renderAll();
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
    const e = clamp(it.ent + (hsh(it.id * 3) - 0.5) * (1 - it.q) * 0.5 * (upl('analyzer') >= 1 ? 0 : 1), 0, 1);
    $('entTxt').innerHTML = 'Энтропия: <b style="color:' + (e > 0.72 ? '#f66' : '#8f8') + '">' + e.toFixed(2) + '</b> &nbsp; Чистота: ' + Math.round(it.q * 100) + '%' + (upl('analyzer') >= 2 && !it.bad ? ' &nbsp; Тип: <b>' + ({ data: 'телеметрия', coords: 'координаты', voice: 'голос', anom: 'АНОМАЛИЯ' })[it.kind] + '</b>' : '');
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
  loreI = (loreI + 1) % save.lore.length; $('loreTxt').textContent = '«' + LORE[save.lore[loreI]] + '»'; VOICE.play('lore' + save.lore[loreI]);
};
$('capture').onclick = () => {
  const l = bestLock(); if (!l.s) { toast('Нет захвата — подстрой частоту'); beep(200, 0.2, 0.1); return; }
  if (items().length >= storCap()) { toast('Хранилище полно — обработай записи или купи расширение'); beep(200, 0.2, 0.1); return; }
  const s = l.s; sigs.splice(sigs.indexOf(s), 1);
  items().push({ id: ++save.pipe.n, kind: s.kind, mod: s.mod, tier: s.tier, noise: s.noise, tgt: s.tgt, ent: s.ent, lore: s.lore, q: 0, stage: 'raw', prog: 0, dt: 0, dec: null, bad: false });
  persist(); beep(880, 0.2, 0.1); noiseEvent(0, -2, 6); renderAll();
};
$('resetBtn').onclick = () => { if (confirm('Удалить прогресс?')) { const q = save.q; save = defSave(); save.q = q; persist(); selRaw = selFil = selDone = null; renderAll(); } };
const TREE = [
  { br: 'СВЯЗЬ', nodes: [
    { k: 'gain', n: 'Усилитель антенны', d: 'Шире захват, легче фильтр', max: 4, base: 60 },
    { k: 'cores', n: 'Ядра декодера', d: '+1 параллельное декодирование', max: 4, base: 90, req: [['gain', 1]] },
    { k: 'buf', n: 'Хранилище', d: '+2 слота записей', max: 4, base: 60 },
    { k: 'autof', n: 'Автофильтр+', d: 'Быстрее и чище авто-очистка', max: 3, base: 80, req: [['gain', 2]] },
    { k: 'analyzer', n: 'Анализатор', d: 'Точная энтропия; тип сигнала', max: 2, base: 130, req: [['cores', 1]] }] },
  { br: 'СНАРЯЖЕНИЕ', nodes: [
    { k: 'stam', n: 'Выносливость', d: '+40 к запасу бега', max: 4, base: 50 },
    { k: 'batt', n: 'Аккумулятор фонаря', d: '+50 к заряду', max: 4, base: 50 },
    { k: 'shoes', n: 'Тихие подошвы', d: 'Тебя слышно на 20% ближе', max: 3, base: 100, req: [['stam', 1]] },
    { k: 'light2', n: 'Мощный фонарь', d: 'Дольше терпит свет до ярости', max: 3, base: 90, req: [['batt', 1]] },
    { k: 'motion', n: 'Датчик движения', d: 'Радар и писк, когда рядом что-то есть', max: 3, base: 140, req: [['batt', 2]] }] },
  { br: 'УБЕЖИЩЕ', nodes: [
    { k: 'lock', n: 'Засов на дверь', d: 'Дверь можно запереть', max: 1, base: 80 },
    { k: 'door', n: 'Крепкая дверь', d: 'Дверь дольше ломают', max: 3, base: 100, req: [['lock', 1]] },
    { k: 'boards', n: 'Заколоченные окна', d: 'В окна не залезть', max: 1, base: 120, req: [['lock', 1]] },
    { k: 'bunker', n: 'Подпольный бункер', d: 'Лаз под полом — лучшее укрытие', max: 1, base: 400, req: [['door', 1], ['boards', 1]] },
    { k: 'alarm', n: 'Сигнализация', d: 'Сирена, когда подбираются к дому', max: 3, base: 110, req: [['lock', 1]] }] }
];
const nodeName = k => { for (const b of TREE) for (const n of b.nodes) if (n.k === k) return n.n; return k; };
const upCost = (n, lv) => Math.round(n.base * Math.pow(lv + 1, 1.45));
function renderShop() {
  $('crT').textContent = '◈ ' + save.credits; const box = $('shopList'); box.innerHTML = ''; box.className = 'tree';
  for (const br of TREE) {
    const col = document.createElement('div'); const h = document.createElement('div'); h.className = 'h'; h.textContent = br.br; col.appendChild(h);
    for (const n of br.nodes) {
      const lv = upl(n.k), need = (n.req || []).filter(r => upl(r[0]) < r[1]).map(r => nodeName(r[0]) + ' ур.' + r[1]);
      const d = document.createElement('div'); d.className = 'tcard' + (need.length ? ' lock' : '');
      d.innerHTML = '<b>' + n.n + '</b> ' + '●'.repeat(lv) + '○'.repeat(n.max - lv) + '<br><span>' + n.d + '</span><br>';
      const b = document.createElement('button'); b.className = 'pbtn small';
      if (lv >= n.max) { b.textContent = 'МАКС'; b.disabled = true; }
      else if (need.length) { b.textContent = 'Нужно: ' + need.join(', '); b.disabled = true; }
      else { const c = upCost(n, lv); b.textContent = '◈ ' + c; b.onclick = () => { if (save.credits >= c) { save.credits -= c; save.up[n.k] = lv + 1; applyUpgrades(); persist(); beep(700, 0.15, 0.1); renderAll(); } else toast('Не хватает кредитов'); }; }
      d.appendChild(b); col.appendChild(d);
    }
    box.appendChild(col);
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
    if (it.stage === 'autofil') { active = true; it.prog += dt / it.dt; if (it.prog >= 1) { it.q = Math.min(0.85, rnd(0.45, 0.6) + 0.1 * upl('autof')); it.stage = 'fil'; it.prog = 0; changed = true; toast('🎚 Автофильтр завершил запись #' + it.id); } }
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

// ---------- world state: door, hiding, power, weather ----------
const SAFE_R = 9, FIRE = { x: 6.5, z: 9.5 }, SHED = { x: -9, z: -2.4 }, DOOR_IN = { x: 0, z: 2.4 }, DOOR_OUT = { x: 0, z: 5.5 };
const upl = k => save.up[k] || 0;
const insideCab = (x, z) => Math.abs(x) < 4.7 && Math.abs(z) < 3.6;
const nearFire = (x, z) => Math.hypot(x - FIRE.x, z - FIRE.z) < 5;
let fearBoost = 0, alarmCd = 0, power = true, blackoutT = 0, hid = null, alarmFlash = 0;
const door = { state: 'open', ang: 1, hp: 0, shake: 0 };
const weather = { rain: 0, target: 0, next: 140, flashT: 15, applied: -1 };
const noises = [];
function noiseEvent(x, z, r) { noises.push({ x, z, r: r * (1 - 0.3 * weather.rain), t: tt }); if (noises.length > 16) noises.shift(); }
const doorMaxHP = () => 6 + 5 * upl('door');
function setDoorState(s) { door.state = s; GFX.doorCol.off = (s === 'open' || s === 'broken'); GFX.door.bar.visible = (s === 'locked'); GFX.door.brace.visible = (s === 'locked' && upl('door') >= 2); if (s === 'locked') door.hp = doorMaxHP(); }
function toggleDoor() {
  const s = door.state;
  if (s === 'open') { setDoorState('closed'); noiseEvent(0, 3.7, 9); noiseBurst(220, 1, 'lowpass', 0.25, 0.35, 0); }
  else if (s === 'closed') { if (upl('lock')) { setDoorState('locked'); noiseEvent(0, 3.7, 10); beep(180, 0.1, 0.12); } else { setDoorState('open'); noiseEvent(0, 3.7, 8); } }
  else if (s === 'locked') { setDoorState('open'); noiseEvent(0, 3.7, 8); beep(260, 0.08, 0.08); }
  else { if (save.credits >= 20) { save.credits -= 20; persist(); setDoorState('closed'); toast('Дверь починена: -◈20'); } else toast('Нужно ◈20 на ремонт двери'); }
}
function startBlackout() { power = false; GFX.power = false; blackoutT = 140; closeTerm(); }
function restorePower() { power = true; GFX.power = true; blackoutT = 0; noiseEvent(SHED.x, SHED.z, 30); noiseBurst(120, 1, 'lowpass', 1.5, 0.5, 0); beep(500, 0.2, 0.1); }
function applyUpgrades() { GFX.boardWindows(upl('boards') > 0); if (GFX.hatch) GFX.hatch.visible = upl('bunker') > 0; }

// ---------- hiding ----------
const spotsAvail = () => GFX.hideSpots.filter(s => !s.need || upl(s.need));
function nearSpot() { let b = null, bd = 1.5; for (const s of spotsAvail()) { const d = Math.hypot(P.x - s.enter.x, P.z - s.enter.z); if (d < bd) { bd = d; b = s; } } return (b && !hid) ? b : null; }
function enterHide(s) {
  if (flashOn) toggleLight();
  hid = { spot: s, breath: 100, gasp: 0, held: false }; closeTerm(); yaw = s.yaw; pitch = s.pitch; save.mon.heat[s.id] = (save.mon.heat[s.id] || 0) + 1; persist();
  if (ent) { const dd = Math.hypot(ent.g.position.x - s.cam.x, ent.g.position.z - s.cam.z); if (dd < 40 && losClear(s.enter.x, s.enter.z, ent.g.position.x, ent.g.position.z) && ent.seenNow) { ent.knowSpot = s.id; } }
  const o = $('hideOv'); o.className = 'sp_' + s.id; $('breathWrap').classList.remove('hide'); $('bBreath').classList.remove('hide'); $('bLight').classList.add('hide'); $('bRun').classList.add('hide');
  beep(240, 0.1, 0.05);
}
function exitHide(silent) {
  if (!hid) return; const s = hid.spot; if (!silent) { P.set(s.exit.x, GFX.ground(s.exit.x, s.exit.z), s.exit.z); }
  hid = null; $('hideOv').className = 'hide'; $('breathWrap').classList.add('hide'); $('bBreath').classList.add('hide'); $('bLight').classList.remove('hide'); $('bRun').classList.remove('hide');
}
let breathHeld = false;
function updateHide(dt) {
  if (!hid) return;
  if (hid.gasp > 0) { hid.gasp -= dt; breathHeld = false; }
  if (breathHeld && hid.breath > 0 && hid.gasp <= 0) { hid.held = true; hid.breath = Math.max(0, hid.breath - 15 * dt); if (hid.breath <= 0) { hid.held = false; hid.gasp = 3; noiseBurst(500, 2, 'bandpass', 0.5, 0.35, 0); noiseEvent(hid.spot.cam.x, hid.spot.cam.z, 12); } }
  else { hid.held = false; hid.breath = Math.min(100, hid.breath + 14 * dt); }
  $('breathBar').style.width = hid.breath + '%'; $('breathBar').style.background = hid.gasp > 0 ? '#f66' : (hid.held ? '#6cf' : '#8f8');
  yaw = clamp(yaw, hid.spot.yaw - 0.5, hid.spot.yaw + 0.5); pitch = clamp(pitch, hid.spot.pitch - 0.35, hid.spot.pitch + 0.35);
}

// ---------- line of sight ----------
function segBox(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (const [p, q, lo, hi] of [[dx, ax, b.x0, b.x1], [dz, az, b.z0, b.z1]]) {
    if (Math.abs(p) < 1e-9) { if (q < lo || q > hi) return false; } else { let a = (lo - q) / p, c = (hi - q) / p; if (a > c) { const t = a; a = c; c = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return false; }
  }
  return true;
}
function losClear(ax, az, bx, bz) {
  for (const b of GFX.boxes) { if (b.off) continue; if (segBox(ax, az, bx, bz, b)) return false; }
  const minx = Math.min(ax, bx) - 3, maxx = Math.max(ax, bx) + 3, minz = Math.min(az, bz) - 3, maxz = Math.max(az, bz) + 3, sx = bx - ax, sz = bz - az, sl = sx * sx + sz * sz || 1e-6;
  for (const t of GFX.circles) {
    if (t.r < 0.3 || t.x < minx || t.x > maxx || t.z < minz || t.z > maxz) continue;
    const u = clamp(((t.x - ax) * sx + (t.z - az) * sz) / sl, 0, 1), px = ax + sx * u - t.x, pz = az + sz * u - t.z; if (px * px + pz * pz < t.r * t.r * 0.8) return false;
  }
  return true;
}

// ---------- entity ----------
const SCN_NAMES = { stalker: 'stalker', mimic: 'mimic', peek: 'peek', intruder: 'intruder', blackout: 'blackout', ambush: 'ambush' };
function chooseScenario() {
  const pin = insideCab(P.x, P.z), r = Math.random();
  if (pin) return r < 0.45 ? 'intruder' : r < 0.8 ? 'peek' : 'blackout';
  const cr = crates[0];
  if (cr && Math.hypot(cr.x, cr.z) > 40 && Math.hypot(P.x - cr.x, P.z - cr.z) > 25 && r < 0.4) return 'ambush';
  return r < 0.5 ? 'stalker' : r < 0.78 ? 'mimic' : r < 0.9 ? 'intruder' : 'blackout';
}
// ---------- пугающее поведение ----------
function sting(v) { screech(); fearBoost = v || 0.6; ent.blink = 0.35; ent.scares++; ent.hunt = ent.scares >= ent.huntAt; }
function vanish(t) { ent.gone = true; ent.act = null; ent.state = 'haunt'; ent.t = t || (Math.random() < 0.28 ? rnd(0.5, 1.6) : rnd(4, 15)); ent.chaseT = 0; ent.g.position.set(P.x + 60, 0, P.z); }
function haunt(dt, d, dot, pIn) {
  const g = ent.g, f = Math.max(0.01, Math.hypot(fwd.x, fwd.z)), fx = fwd.x / f, fz = fwd.z / f;
  const put = (x, z) => { g.position.set(x, hgt(x, z), z); ent.gone = false; };
  ent.t -= dt; ent.at += dt;
  if (!ent.act) {
    if (ent.t > 0 || hid && Math.random() < 0.98) return;
    if (ent.hunt) { put(P.x - fx * 16, P.z - fz * 16); ent.state = 'chase'; ent.lostT = 0; ent.mem.seen = { x: P.x, z: P.z, t: ent.age }; screech(); return; }
    const list = (pIn || hid ? ['knock', 'window', 'steps', 'roof', 'rattle', 'mimic', 'breath', 'lights'] : ['behind', 'cross', 'follow', 'steps', 'rush', 'side', 'crawl', 'mimic', 'breath']).filter(a => !ent.hist.includes(a));
    ent.act = list[(Math.random() * list.length) | 0]; ent.hist.push(ent.act); if (ent.hist.length > 3) ent.hist.shift(); ent.at = 0; ent.n = 0; ent.look = 0; ent.gone = true; ent.side = Math.random() < 0.5 ? -1 : 1; ent.react = Math.random(); ent.g.userData.act = ent.act; if (ent.act === 'lights') GFX.flicker(2.5);
    if (ent.act === 'rush' || ent.act === 'crawl' || ent.act === 'side') { const n = ent.act === 'side' ? 8 : 15, k = ent.act === 'side' ? 0.9 : rnd(-0.6, 0.6), x = P.x + (fx * Math.cos(k) - fz * Math.sin(k) * ent.side) * n, z = P.z + (fz * Math.cos(k) + fx * Math.sin(k) * ent.side) * n; if (insideCab(x, z) || !losClear(P.x, P.z, x, z)) return vanish(1); put(x, z); }
    if (ent.act === 'behind') { const x = P.x - fx * 3.2, z = P.z - fz * 3.2; if (insideCab(x, z) || !losClear(P.x, P.z, x, z)) return vanish(2); put(x, z); }
    else if (ent.act === 'follow') { const x = P.x - fx * 18, z = P.z - fz * 18; if (insideCab(x, z)) return vanish(2); put(x, z); }
    else if (ent.act === 'cross') { ent.dir = Math.random() < 0.5 ? 1 : -1; put(P.x + fx * 13 + fz * 8 * ent.dir, P.z + fz * 13 - fx * 8 * ent.dir); ent.vx = -fz * ent.dir * 11; ent.vz = fx * ent.dir * 11; }
    else if (ent.act === 'window') { const w = GFX.windows.filter(w => w.entry); if (!w.length) return vanish(2); const o = w[(Math.random() * w.length) | 0].out; put(o.x, o.z); }
    return;
  }
  const looking = !ent.gone && dot > 0.7 && !hid;
  switch (ent.act) {
    case 'roof': if (ent.at > ent.n * rnd(0.3, 0.5)) { ent.n++; noiseBurst(75, 1, 'lowpass', 0.22, 1, Math.sin(ent.n * 0.7) * ent.side); if (ent.n > 6) { ent.scares++; fearBoost = 0.35; vanish(); } } break;
    case 'rattle': if (ent.at > ent.n * 0.13) { ent.n++; door.shake = 0.5; noiseBurst(900, 6, 'bandpass', 0.08, 0.5, panOf(-P.x, 3.7 - P.z)); if (ent.n === 12) { ent.t = 0; } if (ent.n > 12 && ent.at > 4) { noiseBurst(90, 1, 'lowpass', 0.5, 1, 0); door.shake = 1; sting(0.5); vanish(); } } break;
    case 'mimic': if (!ent.n && ent.react < 0.6) { VOICE.play('mon' + (Math.random() * 4 | 0), 0.55); ent.scares++; vanish(); break; } if (ent.at > ent.n * 0.5) { beep([420, 392, 330, 311, 262, 247][ent.n] || 200, 0.4, 0.07); if (++ent.n > 5) { ent.scares++; vanish(); } } break;
    case 'breath': if (ent.at > 1.5 + ent.n * 1.1) { ent.n++; noiseBurst(650, 2, 'bandpass', 0.9, 0.1 + ent.n * 0.1, ent.side * 0.9); if (ent.n > 2) { sting(0.45); vanish(); } } break;
    case 'lights': if (ent.at > 2.6) { noiseBurst(2200, 8, 'bandpass', 0.6, 0.35, 0); ent.scares++; fearBoost = 0.4; vanish(); } break;
    case 'rush': case 'crawl': { const v = ent.act === 'rush' ? (ent.at < 1.2 ? 0 : 11) : (ent.at % 1.6 < 0.5 ? 7 : 0), k = Math.min(1, v * dt / d); g.position.x += (P.x - g.position.x) * k; g.position.z += (P.z - g.position.z) * k; g.position.y = hgt(g.position.x, g.position.z); if (d < 2.6) { sting(0.9); vanish(); } else if (ent.at > 9) vanish(); break; }
    case 'knock': if (ent.at > 0.55 * (ent.n + 1) + (ent.n > 2 ? 1.6 : 0)) { ent.n++; door.shake = 0.6; noiseBurst(110, 1, 'lowpass', 0.14, 0.9, panOf(-P.x, 3.7 - P.z)); if (ent.n >= 6) { fearBoost = 0.35; ent.scares++; vanish(); } } break;
    case 'steps': if (ent.at > ent.n * (0.6 - ent.n * 0.04)) { ent.n++; noiseBurst(170, 1, 'lowpass', 0.12, 0.12 + ent.n * 0.09, panOf(-fx, -fz)); if (ent.n > 7) { noiseBurst(1300, 5, 'bandpass', 1.2, 0.3, 0); fearBoost = 0.4; ent.scares++; vanish(); } } break;
    case 'cross': g.position.x += ent.vx * dt; g.position.z += ent.vz * dt; g.position.y = hgt(g.position.x, g.position.z); if (ent.at > 1.5) { ent.scares++; fearBoost = 0.3; vanish(); } break;
    case 'follow': if (!looking) { const k = Math.min(1, 4.5 * dt / d); g.position.x += (P.x - g.position.x) * k; g.position.z += (P.z - g.position.z) * k; g.position.y = hgt(g.position.x, g.position.z); }
      if (d < 3 && looking) { sting(0.8); vanish(); } else if (d < 1.8 || ent.at > 18) vanish(); break;
    default: // behind, window: стоит и смотрит, пока не заметят
      if (ent.look) { if (ent.react > 0.72 && ent.at - ent.look > 0.7) { ent.act = 'rush'; ent.at = 1.2; } else if (ent.at - ent.look > (ent.react < 0.35 ? 0.15 : 1.4)) vanish(); }
      else if (looking && d < 12) { ent.look = ent.at; sting(ent.act === 'behind' ? 0.9 : 0.7); }
      else if (ent.act === 'side' && ent.at > 6) vanish();
      else { if (ent.at > ent.n * 2.2) { ent.n++; noiseBurst(500, 3, 'bandpass', 0.9, 0.16, panOf(g.position.x - P.x, g.position.z - P.z)); } if (ent.at > 9) vanish(); }
  }
}
function spawnEntity(force) {
  const scn = force || chooseScenario(); let x, z, state = 'lurk', extra = {};
  const ring = () => { for (let t = 0; t < 20; t++) { const a = rnd(0, 6.283), r = rnd(52, 66), px = P.x + Math.cos(a) * r, pz = P.z + Math.sin(a) * r; if (hgt(px, pz) > -0.4 && !insideCab(px, pz)) return [px, pz]; } return [P.x + 55, P.z]; };
  if (scn === 'stalker') { [x, z] = ring(); }
  else if (scn === 'mimic') { [x, z] = ring(); state = 'mimic'; }
  else if (scn === 'peek') { const ws = GFX.windows.filter(w => w.entry); const w = ws[(Math.random() * ws.length) | 0]; x = w.out.x; z = w.out.z; state = 'peek'; extra = { win: w, t: rnd(9, 14) }; }
  else if (scn === 'intruder') { x = rnd(-3, 3); z = 17; state = 'intrude'; }
  else if (scn === 'blackout') { x = rnd(-10, 10); z = rnd(36, 46); state = 'search'; startBlackout(); }
  else { const cr = crates[0]; if (!cr) return spawnEntity('stalker'); x = cr.x + rnd(-6, 6); z = cr.z + rnd(-6, 6); state = 'ambush'; }
  const g = GFX.makeEntity(); g.position.set(x, hgt(x, z), z); g.scale.setScalar(0.88); scene.add(g);
  save.mon.nights++; persist();
  ent = Object.assign({ g, scn, state, t: rnd(8, 14), age: 0, life: scn === 'blackout' ? 140 : 110, phase: 0, expo: 0, unseenT: 0, stillT: 0, blink: 0, stepT: 0, whT: rnd(3, 7), fx: 0, fz: 1, mem: { seen: null, heard: null },
    entry: null, atDoor: false, atWin: false, leaving: false, brk: 0, brkHits: 0, houseQ: null, houseT: 0, checkT: 0, knowSpot: null, adapt: 0, cr: 0, dir: Math.random() < 0.5 ? -1 : 1, chaseT: 0, lostT: 0,
    nT: tt, seenNow: false, suspicion: 0, vault: null, wasIn: false, goal: null, peekLook: 0, then: 'lurk', nf: 1 + Math.min(0.4, save.mon.nights * 0.03), ignoreWalls: false, openT: 0 }, extra);
  if (scn === 'blackout') ent.mem.seen = { x: 0, z: 2, t: 0 };
  ent.scares = 0; ent.huntAt = Math.max(3, 6 - Math.floor(save.mon.nights / 4)) + (Math.random() * 4 | 0); ent.hist = []; ent.hunt = false; ent.at = 0; ent.gone = false; ent.act = null; ent.life += 60;
  if (ent.state === 'lurk') { ent.state = 'haunt'; vanish(rnd(3, 7)); }
}
function removeEntity() { if (ent) { scene.remove(ent.g); ent = null; } fear = 0; fearBoost = 0; GFX.flicker = 0; $('radar').classList.add('hide'); }
function die() {
  if (dead) return; if (ent && !ent.hunt) { if (hid) exitHide(true); sting(1); vanish(10); return; } dead = true; if (hid) { const s = hid.spot; P.set(s.cam.x, 0.06, s.cam.z); exitHide(true); } screech(); fearBoost = 1; closeTerm();
  setTimeout(() => $('dead').classList.remove('hide'), 900);
  setTimeout(() => {
    removeEntity(); P.set(0, 0.06, 5.5); yaw = 0; pitch = 0; carry = null; flashOn = false; spot.visible = false; beam.visible = false; save.credits = Math.floor(save.credits * 0.75); persist(); $('dead').classList.add('hide'); dead = false;
    if (!power) restorePower();
  }, 3200);
}
function chooseEntry(gx, gz) {
  const cost = (px, pz, extra) => Math.hypot(gx - px, gz - pz) / 4 + extra;
  let best = { type: 'door', c: cost(DOOR_OUT.x, DOOR_OUT.z, door.state === 'open' || door.state === 'broken' ? 0 : door.state === 'closed' ? 1.5 : doorMaxHP() * 1.0) + (save.mon.heat.door || 0) * 0.5 };
  for (const w of GFX.windows) { if (!w.entry || w.boarded) continue; const c = cost(w.out.x, w.out.z, w.broken ? 0 : 3.5); if (c < best.c) best = { type: 'window', win: w, c }; }
  return best;
}
const circMtx = { x: 0, z: 0 };
function route(tx, tz, gx, gz, mIn) {
  const tIn = insideCab(tx, tz); if (tIn === mIn) return { x: tx, z: tz };
  if (!mIn) {
    const e = ent.entry || (ent.entry = chooseEntry(gx, gz));
    if (e.type === 'door') { if (!ent.atDoor && Math.hypot(gx - DOOR_OUT.x, gz - DOOR_OUT.z) > 1.3) return { x: DOOR_OUT.x, z: DOOR_OUT.z }; ent.atDoor = true; return { x: DOOR_IN.x, z: DOOR_IN.z, act: 'door' }; }
    const w = e.win; if (!ent.atWin && Math.hypot(gx - w.out.x, gz - w.out.z) > 1.0) return { x: w.out.x, z: w.out.z }; ent.atWin = true; return { x: w.inn.x, z: w.inn.z, act: 'window', win: w };
  }
  if (!ent.leaving && Math.hypot(gx - DOOR_IN.x, gz - DOOR_IN.z) > 1.3) return { x: DOOR_IN.x, z: DOOR_IN.z };
  ent.leaving = true; return { x: DOOR_OUT.x, z: DOOR_OUT.z, act: 'door' };
}
function updateEntity(dt, moving, sprinting) {
  const g = ent.g, gx = g.position.x, gz = g.position.z, dx = P.x - gx, dz = P.z - gz, d = Math.max(0.01, Math.hypot(dx, dz)), ux = dx / d, uz = dz / d;
  const pIn = insideCab(P.x, P.z), mIn = insideCab(gx, gz); if (mIn !== ent.wasIn) { ent.atDoor = ent.atWin = ent.leaving = false; ent.entry = null; ent.wasIn = mIn; }
  ent.age += dt; ent.life -= dt; const aggr = 1 - clamp(ent.life / 110, 0, 1);
  camera.getWorldDirection(fwd); const hl = Math.max(0.01, Math.hypot(fwd.x, fwd.z)), dot = (fwd.x * -ux + fwd.z * -uz) / hl;
  const losAny = losClear(P.x, P.z, gx, gz);
  const seen = !hid && dot > 0.5 && d < 110 && losAny, lit = !hid && flashOn && dot > 0.9 && d < 34 && losAny;
  const cosA = ent.fx * ux + ent.fz * uz, visR = flashOn ? 55 : (nearFire(P.x, P.z) ? 32 : (pIn && power ? 26 : 13));
  const sees = !hid && !dead && d < visR && cosA > 0.4 && (ent.ignoreWalls || losAny);
  const nr = playerNoiseR(moving, sprinting), hears = !dead && d < nr * (losAny ? 1 : 0.55);
  ent.seenNow = sees;
  if (sees) ent.mem.seen = { x: P.x, z: P.z, t: ent.age }; else if (hears) ent.mem.heard = { x: P.x + rnd(-2.5, 2.5), z: P.z + rnd(-2.5, 2.5), t: ent.age };
  const known = () => { if (sees) return { x: P.x, z: P.z }; const h = ent.mem.heard, s = ent.mem.seen; let b = null; if (h && ent.age - h.t < 8) b = h; if (s && ent.age - s.t < 25 && (!b || s.t > h.t)) b = s; return b; };
  for (const n of noises) if (n.t > ent.nT) { if (Math.hypot(n.x - gx, n.z - gz) < n.r) { ent.mem.heard = { x: n.x, z: n.z, t: ent.age }; if (['lurk', 'stalk', 'search', 'mimic'].includes(ent.state) && !dead) { ent.state = 'investigate'; ent.goal = { x: n.x, z: n.z }; ent.t = 12; } } }
  ent.nT = tt;
  let sp = 0, tx = null, tz = null, mood = 1, face = null;
  const toState = (s, t) => { if (s === 'lurk') { s = 'haunt'; t = rnd(4, 9); ent.act = null; } ent.state = s; if (t !== undefined) ent.t = t; };
  if (dead) { mood = 2; sp = d > 1.15 ? 7 : 0; tx = P.x; tz = P.z; face = { x: P.x, z: P.z }; }
  else {
    ent.stillT = (!flashOn && !moving && !hid && d > 7) ? ent.stillT + dt : 0;
    if (nearFire(P.x, P.z) && d < 22 && !['flee', 'peek'].includes(ent.state)) toState('flee', 4);
    switch (ent.state) {
      case 'haunt': haunt(dt, d, dot, pIn); mood = ent.act === 'follow' || ent.act === 'rush' || ent.act === 'crawl' || ent.look ? 2 : 0; sp = ent.act === 'cross' || (ent.act === 'follow' && !seen) || ent.act === 'rush' || ent.act === 'crawl' ? 6 : 0; face = ent.act === 'cross' ? { x: g.position.x + ent.vx, z: g.position.z + ent.vz } : { x: P.x, z: P.z }; break;
      case 'lurk': mood = 0; ent.t -= dt; if (!seen) { g.position.x += -uz * ent.dir * 0.9 * dt; g.position.z += ux * ent.dir * 0.9 * dt; } if (lit) toState('flee', 2); else if (ent.t <= 0 || d < 26) { toState('stalk'); ent.unseenT = 0; } break;
      case 'stalk': {
        const k = known() || (ent.age < 25 ? { x: P.x, z: P.z } : null);
        if (sees && d < 9) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; screech(); fearBoost = 0.5; break; }
        if (sees && sprinting && d < 26) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; break; }
        if (!k) { toState('search', 14); ent.mem.seen = ent.mem.seen || { x: gx, z: gz, t: ent.age }; break; }
        if (ent.stillT > 2.5 && !sees) { toState('search', 14); ent.mem.seen = { x: P.x + rnd(-10, 10), z: P.z + rnd(-10, 10), t: ent.age }; ent.goal = null; break; }
        if (lit) { ent.expo += dt; sp = -4.4; mood = 3; ent.unseenT = 0; const thr = 3.2 + 1.2 * upl('light2') - ent.adapt * 0.5; if (ent.expo > Math.max(1.3, thr)) { ent.adapt++; toState('chase'); ent.chaseT = 0; ent.lostT = 0; ent.expo = 0; screech(); fearBoost = 0.8; } tx = gx - ux * 10; tz = gz - uz * 10; }
        else {
          ent.expo = Math.max(0, ent.expo - dt * 0.4); sp = (seen ? 0.35 : (3.8 + aggr * 1.6) * (sprinting ? 1.2 : 1)) * ent.nf; tx = k.x; tz = k.z;
          if (!seen && !mIn && !pIn) { ent.unseenT += dt; if (ent.unseenT > 5.5 && d > 20) { const j = Math.min(12, d - 16); g.position.x += ux * j; g.position.z += uz * j; ent.blink = 0.4; ent.unseenT = 0; fearBoost = 0.6; noiseBurst(300, 2, 'bandpass', 0.25, 0.25, panOf(-ux, -uz)); beep(180, 0.12, 0.08); } } else if (seen) ent.unseenT = 0;
        }
        break;
      }
      case 'mimic': {
        mood = 1; if (sees && d < 9) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; screech(); break; }
        if (lit) { sp = -4; mood = 3; ent.expo += dt; if (ent.expo > 3) { toState('flee', 3); ent.expo = 0; } tx = gx - ux * 10; tz = gz - uz * 10; break; }
        sp = (moving || sprinting) ? 3.6 * ent.nf : 0; if (seen && sp) sp *= 0.3; tx = P.x; tz = P.z; ent.whT -= dt * 1.5;
        if (ent.stillT > 4) { toState('search', 12); ent.mem.seen = { x: P.x + rnd(-8, 8), z: P.z + rnd(-8, 8), t: ent.age }; ent.goal = null; } break;
      }
      case 'investigate': { const gl = ent.goal; if (sees) { toState('stalk'); break; } if (lit) { toState('flee', 2); break; } sp = 3.4 * ent.nf; tx = gl.x; tz = gl.z; ent.t -= dt; if (Math.hypot(gx - gl.x, gz - gl.z) < 2.5 || ent.t <= 0) { ent.mem.seen = { x: gl.x, z: gl.z, t: ent.age }; toState('search', 11); } break; }
      case 'search': {
        mood = 1; ent.t -= dt; if (sees) { toState('stalk'); ent.unseenT = 0; break; } const kn = known(); if (kn && hears) { toState('stalk'); break; }
        if (lit) { sp = -4.4; mood = 3; ent.expo += dt; tx = gx - ux * 10; tz = gz - uz * 10; break; }
        const ls = ent.mem.seen || ent.mem.heard; if (!ls) { toState('lurk', rnd(6, 10)); break; }
        if (!ent.goal || Math.hypot(gx - ent.goal.x, gz - ent.goal.z) < 1.5 || ent.wpT <= 0) { ent.goal = { x: ls.x + rnd(-8, 8), z: ls.z + rnd(-8, 8) }; if (insideCab(ls.x, ls.z) && Math.random() < 0.7) ent.goal = { x: ls.x, z: ls.z }; ent.wpT = 4; } ent.wpT = (ent.wpT || 0) - dt;
        sp = 1.7 * ent.nf; tx = ent.goal.x; tz = ent.goal.z; if (mIn && insideCab(ls.x, ls.z)) { toState('house'); ent.houseQ = null; ent.houseT = 0; }
        if (ent.t <= 0) { if (mIn) toState('leave'); else toState('lurk', rnd(8, 14)); }
        break;
      }
      case 'chase': {
        mood = 2; sp = 6.6 * ent.nf; ent.chaseT += dt; const ls = sees ? { x: P.x, z: P.z } : ent.mem.seen; if (sees) ent.lostT = 0; else ent.lostT += dt;
        if (!ls || ent.lostT > 3.5 || ent.chaseT > 14) { toState('search', 14); break; } tx = ls.x; tz = ls.z; if (mIn) { ent.houseQ = null; } break;
      }
      case 'flee': mood = 3; sp = -5; tx = gx - ux * 10; tz = gz - uz * 10; ent.t -= dt; if (ent.t <= 0 || d > 52) toState(ent.then || 'lurk', rnd(6, 12)); if (ent.state === 'lurk') ent.then = 'lurk'; break;
      case 'peek': {
        mood = 0; ent.ignoreWalls = true; sp = 0; tx = P.x; tz = P.z; ent.t -= dt; ent.suspicion = 0;
        if (dot > 0.8 && d < 10) ent.peekLook += dt; else ent.peekLook = Math.max(0, ent.peekLook - dt * 0.5);
        if (ent.peekLook > 2.2 || (lit && ent.peekLook > 0.4)) { ent.ignoreWalls = false; ent.then = 'intrude'; toState('flee', 3); }
        else if (ent.t <= 0) { ent.ignoreWalls = false; toState('intrude'); }
        break;
      }
      case 'intrude': {
        mood = 1; sp = 3.4 * ent.nf; tx = 0; tz = 0.5; if (sees && d < 9) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; screech(); break; }
        if (mIn) { toState('house'); ent.houseQ = null; ent.houseT = 0; }
        break;
      }
      case 'ambush': {
        mood = 0; sp = 0; ent.g.userData.eyes.forEach(e => { e.visible = false; }); const cr = ent.crate || crates[0];
        if (d < 16 || (carry && d < 32)) { ent.g.userData.eyes.forEach(e => { e.visible = true; }); toState(d < 12 ? 'chase' : 'stalk'); ent.chaseT = 0; ent.lostT = 0; if (ent.state === 'chase') screech(); }
        break;
      }
      case 'house': {
        mood = 1; ent.houseT += dt; ent.mem.seen = ent.mem.seen || { x: P.x, z: P.z, t: ent.age };
        if (sees) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; screech(); break; }
        if (lit) { sp = -4.4; mood = 3; ent.expo += dt; tx = gx - ux * 6; tz = gz - uz * 6; break; }
        if (!ent.houseQ) {
          const sc = spotsAvail().map(s => ({ s, v: (save.mon.heat[s.id] || 0) * 2 + (ent.knowSpot === s.id ? 100 : 0) + Math.random() * 1.5 })).sort((a, b) => b.v - a.v);
          ent.houseQ = sc.map(o => ({ s: o.s })); ent.houseQ.splice(1, 0, { x: rnd(-2, 2), z: rnd(-1, 2) }); ent.checkT = 0;
        }
        const task = ent.houseQ[0]; if (!task || ent.houseT > 55) { toState('leave'); break; }
        if (task.s) {
          tx = task.s.check.x; tz = task.s.check.z; sp = 2.6 * ent.nf; const nd = Math.hypot(gx - tx, gz - tz);
          if (nd < 0.8) {
            sp = 0; mood = 0; ent.checkT += dt; const hh = hid && hid.spot.id === task.s.id;
            if (hh) { const pf = (ent.knowSpot === task.s.id || hid.gasp > 0) ? 9 : (hid.held ? 0.03 : 0.45), mul = task.s.id === 'bunker' ? 0.15 : 1; if (Math.random() < pf * mul * dt) { die(); break; } }
            if (ent.checkT > 3) { ent.houseQ.shift(); ent.checkT = 0; if (ent.knowSpot === task.s.id) ent.knowSpot = null; }
          }
        } else { tx = task.x; tz = task.z; sp = 2.4 * ent.nf; if (Math.hypot(gx - tx, gz - tz) < 0.9) ent.houseQ.shift(); }
        if (hid && !hid.held && d < 5) { ent.suspicion += dt * 0.5; if (ent.suspicion > 1.6) { ent.knowSpot = hid.spot.id; ent.houseQ = null; ent.suspicion = 0; ent.houseQ = [{ s: hid.spot }]; } } else ent.suspicion = Math.max(0, ent.suspicion - dt * 0.3);
        break;
      }
      case 'leave': { mood = 1; sp = 3; tx = DOOR_OUT.x; tz = DOOR_OUT.z + 3; if (!mIn && Math.hypot(gx - DOOR_OUT.x, gz - DOOR_OUT.z) < 3) { ent.mem.seen = null; ent.mem.heard = null; toState('lurk', rnd(8, 14)); } break; }
    }
  }
  // ---- movement executor ----
  let blocked = false;
  if (ent.vault) {
    const v = ent.vault; v.t += dt / 0.8; const k = Math.min(1, v.t); g.position.x = v.x0 + (v.x1 - v.x0) * k; g.position.z = v.z0 + (v.z1 - v.z0) * k; if (k >= 1) ent.vault = null; sp = 0; mood = 1;
  } else if (tx !== null && sp !== 0) {
    let wp = (sp > 0) ? route(tx, tz, gx, gz, mIn) : { x: tx, z: tz };
    if (wp.act === 'door' && !['open', 'broken'].includes(door.state) && Math.abs(gx) < 1.8 && (gz < 6.2 && gz > 1.6)) {
      blocked = true; sp = 0; mood = 0; ent.openT += dt;
      if (door.state === 'closed') { if (ent.openT > 0.9) { setDoorState('open'); ent.openT = 0; noiseEvent(0, 3.7, 8); noiseBurst(220, 1, 'lowpass', 0.25, 0.35, panOf(-ux, -uz)); } }
      else { ent.brk += dt; if (ent.brk >= 1.0) { ent.brk = 0; door.hp--; door.shake = 1; noiseEvent(0, 3.7, 22); noiseBurst(120, 1, 'lowpass', 0.3, 0.7, 0); if (upl('alarm') && alarmCd <= 0) triggerAlarm(); if (door.hp <= 0) { setDoorState('broken'); door.ang = 1.2; noiseBurst(300, 1, 'bandpass', 0.8, 0.6, 0); noiseEvent(0, 3.7, 28); save.mon.heat.door = (save.mon.heat.door || 0) + 1; } } }
    } else if (wp.act === 'window' && !wp.win.broken) {
      blocked = true; sp = 0; mood = 0; ent.brk += dt; if (ent.brk >= 1.0) { ent.brk = 0; ent.brkHits++; noiseEvent(wp.win.out.x, wp.win.out.z, 18); noiseBurst(1400, 1, 'bandpass', 0.2, 0.5, 0); if (upl('alarm') && alarmCd <= 0) triggerAlarm(); if (ent.brkHits >= 3) { GFX.breakWindow(wp.win); noiseBurst(3000, 1, 'highpass', 0.6, 0.6, 0); ent.brkHits = 0; } }
    } else if (wp.act === 'window' && wp.win.broken && Math.hypot(gx - wp.win.out.x, gz - wp.win.out.z) < 1.4) {
      ent.vault = { t: 0, x0: gx, z0: gz, x1: wp.win.inn.x, z1: wp.win.inn.z }; sp = 0;
    }
    if (!blocked && !ent.vault) {
      let mx = wp.x - gx, mz = wp.z - gz; const ml = Math.max(0.01, Math.hypot(mx, mz)); mx /= ml; mz /= ml;
      const stp = Math.min(Math.abs(sp) * dt, ml); const dirv = sp > 0 ? 1 : -1;
      if (sp > 0) { g.position.x += mx * stp; g.position.z += mz * stp; ent.fx += (mx - ent.fx) * Math.min(1, dt * 8); ent.fz += (mz - ent.fz) * Math.min(1, dt * 8); }
      else { g.position.x += ux * sp * dt; g.position.z += uz * sp * dt; ent.fx = ux; ent.fz = uz; }
      if (!face) face = (sees || hears || seen) ? { x: P.x, z: P.z } : { x: gx + ent.fx * 5, z: gz + ent.fz * 5 };
    }
  }
  if (!ent.vault) collideAt(g.position, 0.55, false);
  if (!face) face = (ent.state === 'peek' || sees || ent.state === 'lurk' || ent.state === 'mimic' || ent.state === 'ambush') ? { x: P.x, z: P.z } : { x: gx + ent.fx * 5, z: gz + ent.fz * 5 };
  if (ent.state === 'lurk' || ent.state === 'mimic' || ent.state === 'peek') { const l = Math.hypot(P.x - g.position.x, P.z - g.position.z) || 1; ent.fx = (P.x - g.position.x) / l; ent.fz = (P.z - g.position.z) / l; }
  g.position.y = hgt(g.position.x, g.position.z); if (mIn || insideCab(g.position.x, g.position.z)) g.position.y = 0.06;
  g.lookAt(face.x, g.position.y, face.z);
  ent.cr += ((insideCab(g.position.x, g.position.z) ? 1 : 0) - ent.cr) * Math.min(1, dt * 3); g.scale.setScalar(0.88 - 0.16 * ent.cr);
  if (ent.state !== 'ambush') ent.g.userData.eyes.forEach(e => { e.visible = true; });
  const mv2 = Math.abs(sp) > 0.3 && !ent.gone; if (mv2) ent.phase += dt * Math.abs(sp) * 1.7;
  GFX.entityAnim(g, ent.phase, tt, mood, seen, mv2, ent.cr);
  if (ent.blink > 0) { ent.blink -= dt; g.visible = (Math.floor(ent.blink * 30) % 2) === 0; } else g.visible = true;
  if (ent.state !== 'haunt') ent.gone = false; else if (ent.gone) g.visible = false;
  // sounds
  const pan = panOf(-ux, -uz);
  if (mv2 && d < 55) { ent.stepT -= dt; if (ent.stepT <= 0) { ent.stepT = clamp(1.3 / Math.abs(sp), 0.22, 0.9); noiseBurst(mIn ? 600 : 150, 1, 'lowpass', 0.2, 0.5 * (1 - d / 55), pan); } }
  ent.whT -= dt; if (ent.whT <= 0 && d < 45) { ent.whT = ent.state === 'mimic' ? rnd(2, 4) : rnd(4, 9); noiseBurst(rnd(900, 1700), 5, 'bandpass', rnd(0.6, 1.2), 0.22 * (1 - d / 45), pan); }
  const chase = ent.state === 'chase';
  fear = clamp(1 - d / 45, 0, 1) * (seen ? 1 : 0.8) + (chase ? 0.35 : 0); GFX.flicker = d < 28 ? clamp(1 - d / 28, 0, 1) : 0;
  if (upl('alarm') && alarmCd <= 0 && Math.hypot(g.position.x, g.position.z) < 12 + 8 * upl('alarm') && !dead) triggerAlarm();
  if (!dead) {
    if (ent.life <= 0) removeEntity();
    else if (E.light > 0.35) { removeEntity(); save.credits += 30; persist(); toast('☀ Рассвет. Ты пережил ночь: +◈30', 4000); }
    else if (d < 1.3 && !hid && ent.state !== 'haunt' && (mIn === pIn || d < 0.9)) die();
  }
}
function triggerAlarm() { alarmCd = 25; alarmFlash = 1; let k = 0; const iv = setInterval(() => { beep(k % 2 ? 900 : 1400, 0.18, 0.18); if (++k > 5) clearInterval(iv); }, 220); }
function playerNoiseR(moving, sprinting) {
  let r; if (hid) { r = hid.held ? 0.8 : 2.4; if (hid.gasp > 0) r = 12; } else if (sprinting) r = 26; else if (moving) r = 11; else r = 2.5;
  return r * (1 - 0.2 * upl('shoes')) * (1 - 0.3 * weather.rain);
}

// ---------- use ----------
const nearTerm = () => Math.hypot(P.x - 0, P.z + 2.1) < 2.3;
const nearShed = () => Math.hypot(P.x - SHED.x, P.z - SHED.z) < 2.2;
const nearDoor = () => Math.hypot(P.x, P.z - 3.75) < 1.9;
function nearCrate() { let best = null, bd = 2.6; for (const c of crates) { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < bd) { bd = d; best = c; } } return best; }
function contextHint() {
  if (termOpen || dead) return null; if (hid) return 'ДЕЙСТВИЕ: выйти из укрытия';
  if (nearTerm()) return power ? 'ДЕЙСТВИЕ: открыть терминал' : 'Нет питания — генератор у сарая';
  if (!power && nearShed()) return 'ДЕЙСТВИЕ: запустить генератор';
  if (nearDoor()) { const s = door.state; return s === 'open' ? 'ДЕЙСТВИЕ: закрыть дверь' : s === 'closed' ? (upl('lock') ? 'ДЕЙСТВИЕ: запереть дверь' : 'ДЕЙСТВИЕ: открыть дверь') : s === 'locked' ? 'ДЕЙСТВИЕ: отпереть дверь' : 'ДЕЙСТВИЕ: починить дверь (◈20)'; }
  const sp = nearSpot(); if (sp) return 'ДЕЙСТВИЕ: спрятаться (' + sp.name + ')';
  const it = EXTRA.near(P); if (it) return 'ДЕЙСТВИЕ: ' + it.label();
  if (!carry && nearCrate()) return 'ДЕЙСТВИЕ: взять посылку'; return null;
}
function useAction() {
  if (!started || dead || termOpen) return;
  if (hid) { exitHide(); return; }
  if (nearTerm()) { if (power) openTerm(); else toast('Нет питания. Генератор у сарая.'); return; }
  if (!power && nearShed()) { restorePower(); return; }
  if (nearDoor()) { toggleDoor(); return; }
  const sp = nearSpot(); if (sp) { enterHide(sp); return; }
  const it = EXTRA.near(P); if (it) { it.use({ toast, tea: () => { stamina = maxStam(); fear = 0; fearBoost = 0; }, beep, voice: n => VOICE.play(n), credits: n => { save.credits += n; persist(); }, battery: () => { battery = maxBatt(); }, signal: () => { if (sigs.length < 4) addSig(); }, noise: r => noiseEvent(P.x, P.z, r) }); beep(420, 0.08, 0.08); return; }
  const c = !carry && nearCrate();
  if (c) { scene.remove(c.g); crates.splice(crates.indexOf(c), 1); carry = { val: c.val }; beep(500, 0.1, 0.1); toast('Посылка у тебя. Неси к домику!'); }
}

// ---------- collisions ----------
const R = 0.4;
function collideAt(p, r, trees) {
  for (const b of GFX.boxes) {
    if (b.off) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) { if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else p.x = b.x0 - r; }
  }
  if (trees) for (const t of GFX.circles) {
    const dx = p.x - t.x, dz = p.z - t.z, rr = r + t.r;
    if (Math.abs(dx) < rr && Math.abs(dz) < rr) { const d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); p.x = t.x + dx / d * rr; p.z = t.z + dz / d * rr; } }
  }
}
function collide() { collideAt(P, R, true); }

// ---------- update ----------
const fwd = new THREE.Vector3();
let hudT = 0, tt = 0, sensT = 0;
function update(dt) {
  VOICE.dark = () => gh < 6 || gh > 20; tt += dt; gh = (gh + dt / (gh >= 7 && gh < 19 ? 28 : 50)) % 24;
  E = GFX.updateEnv(gh, camera.position); const night = E.night;
  GFX.stream(P.x, P.z, 5);

  // movement
  let ix = mv.x, iy = mv.y;
  if (keys['KeyW']) iy += 1; if (keys['KeyS']) iy -= 1; if (keys['KeyD']) ix += 1; if (keys['KeyA']) ix -= 1;
  const run = running || keys['ShiftLeft'];
  if (termOpen || dead || !started || hid) { ix = 0; iy = 0; }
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
  EXTRA.update(dt, P, moving, { beep });
  fov += ((EXTRA.zoom ? 22 : sprinting ? 78 : 72) - fov) * Math.min(1, dt * 6);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (dead && ent) {
    const mx = ent.g.position.x - P.x, mz = ent.g.position.z - P.z, dist = Math.hypot(mx, mz) || 1;
    let dyw = Math.atan2(-mx, -mz) - yaw; dyw = Math.atan2(Math.sin(dyw), Math.cos(dyw)); yaw += dyw * Math.min(1, dt * 9);
    const tp = Math.atan2(ent.g.position.y + 3.0 - (P.y + 1.7), dist); pitch += (clamp(tp, -1.2, 1.2) - pitch) * Math.min(1, dt * 9);
  }
  const shake = fear * 0.006;
  if (hid) camera.position.set(hid.spot.cam.x, hid.spot.cam.y + Math.sin(tt * 1.3) * 0.004, hid.spot.cam.z); else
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

  // door / power / hide / weather / alarm
  updateHide(dt);
  const dTarget = (door.state === 'open' || door.state === 'broken') ? 1 : 0; door.ang += (dTarget - door.ang) * Math.min(1, dt * 5); door.shake = Math.max(0, door.shake - dt * 2.5);
  GFX.door.set(clamp(door.ang + (door.shake > 0 ? Math.sin(tt * 70) * 0.04 * door.shake : 0), 0, 1.3));
  if (!power) { blackoutT -= dt; if (blackoutT <= 0) restorePower(); }
  alarmCd -= dt; alarmFlash = Math.max(0, alarmFlash - dt * 0.9); $('alarmFlash').style.opacity = alarmFlash * (0.45 + 0.35 * Math.sin(tt * 14));
  weather.next -= dt; if (weather.next <= 0) { weather.target = Math.random() < 0.5 ? 0 : rnd(0.35, 1); weather.next = rnd(150, 320); }
  weather.rain += (weather.target - weather.rain) * Math.min(1, dt * 0.12);
  if (Math.abs(weather.rain - weather.applied) > 0.01) { GFX.setRain(weather.rain); weather.applied = weather.rain; if (rainGain) rainGain.gain.value = weather.rain * 0.16 * (insideCab(P.x, P.z) ? 0.45 : 1); }
  if (weather.rain > 0.6) { weather.flashT -= dt; if (weather.flashT <= 0) { GFX.lightning(); weather.flashT = rnd(8, 25); setTimeout(() => noiseBurst(90, 1, 'lowpass', 2.5, 0.7, 0), rnd(700, 2500)); } }
  // entity
  if (!ent && !dead && night) {
    entTimer -= dt;
    if ((entTimer <= 0 || pendingEnt) && !nearFire(P.x, P.z)) { spawnEntity(); entTimer = rnd(60, 110) - Math.min(25, save.mon.nights * 2); pendingEnt = false; }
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
    const h = $('hint'), ht = contextHint(); if (ht) { h.textContent = ht; h.classList.remove('hide'); } else h.classList.add('hide');
    const rd = $('radar'), ml = upl('motion');
    if (ml && ent && !dead) {
      const range = 25 + 15 * ml, ex = ent.g.position.x - P.x, ez = ent.g.position.z - P.z, ed = Math.hypot(ex, ez);
      if (ed < range) { const a = Math.atan2(ex, -ez) + yaw, r = Math.min(1, ed / range) * 30; rd.classList.remove('hide'); $('radarDot').style.left = (35 + Math.sin(a) * r - 3) + 'px'; $('radarDot').style.top = (35 - Math.cos(a) * r - 3) + 'px'; if (hudT < 1) { } sensT -= 0.1; if (sensT <= 0) { sensT = clamp(ed / range * 1.6, 0.25, 1.6); beep(1900, 0.04, 0.05); } } else rd.classList.add('hide');
    } else rd.classList.add('hide');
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
window.__sv = { P, setView: (x, z, y, p) => { P.set(x, GFX.ground(x, z), z); yaw = y || 0; pitch = p || 0; }, start: () => $('startBtn').onclick(), setHour: h => { gh = h; }, GFX, scene, camera, spawnCrate, spawnEntity: (s) => { if (!ent) spawnEntity(s); }, sim: (n, d) => { for (let i = 0; i < n; i++) update(d); }, door, hidSpot: (id) => { const s = GFX.hideSpots.find(x => x.id === id); enterHide(s); }, exitHide, setUp: (k, v) => { save.up[k] = v; applyUpgrades(); }, state: () => ent ? { s: ent.state, scn: ent.scn, x: ent.g.position.x, z: ent.g.position.z, age: ent.age } : null, power: () => power, dead: () => dead, setDoor: setDoorState, hid: () => !!hid, toggleDoor, breath: v => { breathHeld = v; }, reset: () => { removeEntity(); if (hid) exitHide(true); dead = false; $('dead').classList.add('hide'); if (!power) restorePower(); setDoorState('open'); noises.length = 0; GFX.fixWindows(); applyUpgrades(); P.set(0, 0.06, 5.5); flashOn = false; carry = null; crates.length = 0; }, weather, onlyOnce: 1, ent: () => ent, tm: { showView, openTerm, addTest: () => { for (let k = 0; k < 6; k++) { addSig(); } const kinds = ['data', 'coords', 'voice', 'anom']; const stages = ['raw', 'raw', 'fil', 'fil', 'deco', 'done', 'done']; stages.forEach((st, i) => { items().push({ id: ++save.pipe.n, kind: kinds[i % 4], mod: MODS[i % 3], tier: 1 + (i % 3), noise: 0.5, tgt: { a: 40, b: 60, c: 30 }, ent: kinds[i % 4] === 'anom' ? 0.88 : 0.3, lore: i, q: 0.7, stage: st, prog: 0.4, dt: 20, dec: 'FM', bad: false }); }); renderAll(); }, save: () => save } };
applyUpgrades(); setDoorState('open');
resize();
requestAnimationFrame(loop);
})();
