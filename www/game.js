(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
const defSave = () => ({ credits: 0, orders: [], parcels: [], ordN: 0, up: { dspeed: 0, gain: 0, stam: 0, batt: 0, cores: 0, buf: 0, autof: 0, analyzer: 0, shoes: 0, light2: 0, motion: 0, lock: 0, door: 0, boards: 0, bunker: 0, alarm: 0 }, decoded: 0, q: 3, qManual: false, v: 4, pipe: { n: 0, items: [] }, lore: [], quar: 0, mon: { heat: {}, nights: 0 } });
let save = defSave();
try { const s = JSON.parse(localStorage.getItem('sv_save') || 'null'); if (s && s.up) save = Object.assign(defSave(), s); if (!save.v || save.v < 2) { save.v = 2; if (!save.qManual) save.q = 3; } save.up = Object.assign(defSave().up, save.up); if (!save.mon || !save.mon.heat) save.mon = { heat: {}, nights: 0 }; save.v = 4; if (!save.pipe || !save.pipe.items) save.pipe = { n: 0, items: [] }; if (!save.lore) save.lore = []; } catch (e) {}
function persist() { try { localStorage.setItem('sv_save', JSON.stringify(save)); } catch (e) {} }

// ---------- renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1528, 0.017);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 600);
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
let ent = null, entTimer = 8, nightLive = false, pendingEnt = false, fear = 0, hbT = 0;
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
  cr = Math.round(cr); save.credits += cr; save.decoded++; window.QEVT && QEVT('signal'); items().splice(items().indexOf(it), 1); selDone = null;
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
    { k: 'dspeed', n: 'Дрон-хаб', d: 'Заказы магазина приходят быстрее', max: 3, base: 70, req: [['gain', 1]] },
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
let shopTab = 'up';
function renderShop() {
  $('crT').textContent = '◈ ' + save.credits; const box = $('shopList'); box.innerHTML = ''; box.className = '';
  const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
  [['up', 'УЛУЧШЕНИЯ'], ['goods', 'ТОВАРЫ'], ['furn', 'ДОМ'], ['mat', 'СТРОЙКА']].forEach(([k, t]) => { const b = document.createElement('button'); b.className = 'pbtn small'; b.textContent = t; if (shopTab === k) b.style.background = '#143'; b.onclick = () => { shopTab = k; renderShop(); }; bar.appendChild(b); });
  box.appendChild(bar);
  const ob = document.createElement('div'); ob.id = 'ordBox'; ob.className = 'shopRow'; ob.style.cssText += ';display:block;font-size:12px'; ob.innerHTML = ordHtml(); box.appendChild(ob);
  const grid = document.createElement('div'); grid.className = 'tree'; box.appendChild(grid);
  if (shopTab === 'mat' && window.BUILD) {
    const col = document.createElement('div'); const h = document.createElement('div'); h.className = 'h'; h.textContent = 'СТРОЙМАТЕРИАЛЫ · ДОРОГО · ПОПАДАЮТ НА СКЛАД СТРОЙКИ'; col.appendChild(h);
    for (const g of BUILD.goods()) {
      const d = document.createElement('div'); d.className = 'tcard'; d.innerHTML = '<b>' + g.n + '</b><br><span>' + g.d + '</span><br>';
      const b = document.createElement('button'); b.className = 'pbtn small'; b.textContent = '◈ ' + g.price + ' · заказать'; b.onclick = () => placeOrder('mat', g.k, g.price); d.appendChild(b); col.appendChild(d);
    }
    grid.appendChild(col); grid.style.gridTemplateColumns = '1fr';
  } else if (shopTab === 'furn' && window.HOME) {
    const col = document.createElement('div'); const h = document.createElement('div'); h.className = 'h'; h.textContent = 'МЕБЕЛЬ И УСТРОЙСТВА ДЛЯ ДОМА · ДОСТАВКА ДРОНОМ'; col.appendChild(h);
    for (const g of HOME.list()) {
      const d = document.createElement('div'); d.className = 'tcard'; d.innerHTML = '<b>' + g.n + '</b><br><span>' + g.d + '</span><br>';
      const b = document.createElement('button'); b.className = 'pbtn small'; b.textContent = '◈ ' + g.price + ' · заказать'; b.onclick = () => placeOrder('furn', g.k, g.price); d.appendChild(b); col.appendChild(d);
    }
    grid.appendChild(col); grid.style.gridTemplateColumns = '1fr';
  } else if (shopTab === 'goods') {
    const col = document.createElement('div'); const h = document.createElement('div'); h.className = 'h'; h.textContent = 'ИНТЕРНЕТ-МАГАЗИН · ДОСТАВКА ДРОНОМ'; col.appendChild(h);
    for (const g of GOODS) {
      const d = document.createElement('div'); d.className = 'tcard'; d.innerHTML = '<b>' + g.n + '</b><br><span>' + g.d + '</span><br>';
      const b = document.createElement('button'); b.className = 'pbtn small'; b.textContent = '◈ ' + g.price + ' · заказать'; b.onclick = () => placeOrder('goods', g.k, g.price); d.appendChild(b); col.appendChild(d);
    }
    grid.appendChild(col); grid.style.gridTemplateColumns = '1fr';
  } else for (const br of TREE) {
    const col = document.createElement('div'); const h = document.createElement('div'); h.className = 'h'; h.textContent = br.br; col.appendChild(h);
    for (const n of br.nodes) {
      const lv = upl(n.k), pd = pend(n.k), need = (n.req || []).filter(r => upl(r[0]) < r[1]).map(r => nodeName(r[0]) + ' ур.' + r[1]);
      const d = document.createElement('div'); d.className = 'tcard' + (need.length ? ' lock' : '');
      d.innerHTML = '<b>' + n.n + '</b> ' + '●'.repeat(lv) + (pd ? '◐' : '') + '○'.repeat(Math.max(0, n.max - lv - (pd ? 1 : 0))) + '<br><span>' + n.d + '</span><br>';
      const b = document.createElement('button'); b.className = 'pbtn small';
      if (lv >= n.max) { b.textContent = 'МАКС'; b.disabled = true; }
      else if (pd) { b.textContent = '📦 Заказано — жди дрона'; b.disabled = true; }
      else if (need.length) { b.textContent = 'Нужно: ' + need.join(', '); b.disabled = true; }
      else { const c = upCost(n, lv); b.textContent = '◈ ' + c + ' · заказать'; b.onclick = () => placeOrder('up', n.k, c); }
      d.appendChild(b); col.appendChild(d);
    }
    grid.appendChild(col);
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
    case 'mimic': if (!ent.n && ent.react < 0.6) { VOICE.play('mon' + (Math.random() * 8 | 0), 0.55); ent.scares++; vanish(); break; } if (ent.at > ent.n * 0.5) { beep([420, 392, 330, 311, 262, 247][ent.n] || 200, 0.4, 0.07); if (++ent.n > 5) { ent.scares++; vanish(); } } break;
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
function ringPos(rmin, rmax) { for (let t = 0; t < 20; t++) { const a = rnd(0, 6.283), r = rnd(rmin, rmax), px = P.x + Math.cos(a) * r, pz = P.z + Math.sin(a) * r; if (hgt(px, pz) > -0.4 && !insideCab(px, pz)) return [px, pz]; } return [P.x + rmax, P.z]; }
function toRoamer() {
  if (!ent) return; ent.scn = 'roam'; ent.act = null; ent.gone = false; ent.vault = null; ent.goal = null; ent.entry = null; ent.atDoor = ent.atWin = ent.leaving = false; ent.houseQ = null; ent.ignoreWalls = false; ent.hunt = false; ent.scares = 0; ent.hauntLeft = undefined; ent.prevAct = null; ent.life = rnd(100, 160); ent.then = 'roam'; ent.t = rnd(25, 45);
  ent.state = insideCab(ent.g.position.x, ent.g.position.z) ? 'leave' : 'roam';
}
function hauntExit() {
  if (ent.prevAct && !ent.act && !ent.hunt) { ent.hauntLeft = (ent.hauntLeft === undefined ? 3 : ent.hauntLeft) - 1; if (ent.hauntLeft <= 0) { const [x, z] = ringPos(45, 65); ent.g.position.set(x, hgt(x, z), z); ent.gone = false; ent.hauntLeft = undefined; ent.prevAct = null; ent.goal = null; ent.state = 'roam'; ent.t = rnd(30, 55); return true; } }
  ent.prevAct = ent.act; return false;
}
function spawnEntity(force) {
  const scn = force || chooseScenario(); let x, z, state = 'lurk', extra = {};
  const ring = () => ringPos(52, 66);
  if (scn === 'roam') { [x, z] = ring(); state = 'roam'; }
  else if (scn === 'stalker') { [x, z] = ring(); }
  else if (scn === 'mimic') { [x, z] = ring(); state = 'mimic'; }
  else if (scn === 'peek') { const ws = GFX.windows.filter(w => w.entry); const w = ws[(Math.random() * ws.length) | 0]; x = w.out.x; z = w.out.z; state = 'peek'; extra = { win: w, t: rnd(9, 14) }; }
  else if (scn === 'intruder') { x = rnd(-3, 3); z = 17; state = 'intrude'; }
  else if (scn === 'blackout') { x = rnd(-10, 10); z = rnd(36, 46); state = 'search'; startBlackout(); }
  else { const cr = crates[0]; if (!cr) return spawnEntity('stalker'); x = cr.x + rnd(-6, 6); z = cr.z + rnd(-6, 6); state = 'ambush'; }
  const g = GFX.makeEntity(); g.position.set(x, hgt(x, z), z); g.scale.setScalar(0.88); scene.add(g);
  if (scn !== 'roam') { save.mon.nights++; persist(); }
  ent = Object.assign({ g, scn, state, t: rnd(8, 14), age: 0, life: scn === 'blackout' ? 140 : 110, phase: 0, expo: 0, unseenT: 0, stillT: 0, blink: 0, stepT: 0, whT: rnd(3, 7), fx: 0, fz: 1, mem: { seen: null, heard: null },
    entry: null, atDoor: false, atWin: false, leaving: false, brk: 0, brkHits: 0, houseQ: null, houseT: 0, checkT: 0, knowSpot: null, adapt: 0, cr: 0, dir: Math.random() < 0.5 ? -1 : 1, chaseT: 0, lostT: 0,
    nT: tt, seenNow: false, suspicion: 0, vault: null, wasIn: false, goal: null, peekLook: 0, then: 'lurk', nf: 1 + Math.min(0.4, save.mon.nights * 0.03), ignoreWalls: false, openT: 0 }, extra);
  if (scn === 'blackout') ent.mem.seen = { x: 0, z: 2, t: 0 };
  if (scn === 'roam') ent.t = rnd(30, 55); ent.scares = 0; ent.huntAt = Math.max(3, 6 - Math.floor(save.mon.nights / 4)) + (Math.random() * 4 | 0); ent.hist = []; ent.hunt = false; ent.at = 0; ent.gone = false; ent.act = null; ent.life += 60;
  if (ent.state === 'lurk') { ent.state = 'haunt'; ent.hauntLeft = 3; vanish(rnd(3, 7)); }
}
function removeEntity() { if (ent) { scene.remove(ent.g); ent = null; } fear = 0; fearBoost = 0; GFX.flicker = 0; $('radar').classList.add('hide'); }
function die() {
  if (dead) return; if (ent && !ent.hunt) { if (hid) exitHide(true); sting(1); vanish(10); return; } dead = true; if (hid) { const s = hid.spot; P.set(s.cam.x, 0.06, s.cam.z); exitHide(true); } screech(); fearBoost = 1; closeTerm();
  setTimeout(() => $('dead').classList.remove('hide'), 900);
  setTimeout(() => {
    removeEntity(); entTimer = 10; P.set(0, 0.06, 5.5); yaw = 0; pitch = 0; carry = null; flashOn = false; spot.visible = false; beam.visible = false; save.credits = Math.floor(save.credits * 0.75); persist(); $('dead').classList.add('hide'); dead = false;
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
  for (const n of noises) if (n.t >= ent.nT) { if (Math.hypot(n.x - gx, n.z - gz) < n.r) { ent.mem.heard = { x: n.x, z: n.z, t: ent.age }; if (['lurk', 'roam', 'stalk', 'search', 'mimic'].includes(ent.state) && !dead) { ent.state = 'investigate'; ent.goal = { x: n.x, z: n.z }; ent.t = 12; } } }
  ent.nT = tt;
  let sp = 0, tx = null, tz = null, mood = 1, face = null;
  const toState = (s, t) => { if (s === 'lurk') { if (E.light > 0.35 || Math.random() < 0.7) { s = 'roam'; t = rnd(30, 55); ent.goal = null; } else { s = 'haunt'; t = rnd(4, 9); ent.act = null; ent.hauntLeft = 2 + (Math.random() * 3 | 0); } } ent.state = s; if (t !== undefined) ent.t = t; };
  if (dead) { mood = 2; sp = d > 1.15 ? 7 : 0; tx = P.x; tz = P.z; face = { x: P.x, z: P.z }; }
  else {
    ent.stillT = (!flashOn && !moving && !hid && d > 7) ? ent.stillT + dt : 0;
    if (nearFire(P.x, P.z) && d < 22 && !['flee', 'peek'].includes(ent.state)) toState('flee', 4);
    if (E.light > 0.35 && ['stalk', 'search', 'chase', 'mimic', 'intrude', 'ambush', 'lurk'].includes(ent.state)) { ent.then = 'roam'; toState('flee', 3); } else if (E.light > 0.35 && ent.state === 'house') toState('leave');
    switch (ent.state) {
      case 'haunt': haunt(dt, d, dot, pIn); if (hauntExit()) break; mood = ent.act === 'follow' || ent.act === 'rush' || ent.act === 'crawl' || ent.look ? 2 : 0; sp = ent.act === 'cross' || (ent.act === 'follow' && !seen) || ent.act === 'rush' || ent.act === 'crawl' ? 6 : 0; face = ent.act === 'cross' ? { x: g.position.x + ent.vx, z: g.position.z + ent.vz } : { x: P.x, z: P.z }; break;
      case 'roam': {
        const day = E.light > 0.35; mood = 1; ent.t -= dt; ent.wpT = (ent.wpT || 0) - dt;
        if (lit) { ent.then = 'roam'; toState('flee', 3); break; }
        if (day) { if (d < 34 && (sees || seen)) { ent.then = 'roam'; toState('flee', 4); break; } }
        else {
          if ((sees && d < 26) || (hears && d < 30)) { toState('stalk'); ent.unseenT = 0; break; }
          if (ent.t <= 0) { if (!seen && d > 26 && !hid) { ent.hauntLeft = 2 + (Math.random() * 3 | 0); ent.act = null; ent.prevAct = null; vanish(rnd(2, 4)); break; } ent.t = 3; }
        }
        if (d > 105) { const [rx, rz] = ringPos(60, 80); g.position.set(rx, hgt(rx, rz), rz); ent.goal = null; }
        const gl = ent.goal;
        if (!gl || Math.hypot(gx - gl.x, gz - gl.z) < 2.2 || ent.wpT <= 0) { const [rx, rz] = day ? ringPos(50, 85) : ringPos(18, 70); ent.goal = { x: rx, z: rz }; ent.wpT = rnd(10, 18); }
        sp = (day ? 1.8 : 2.4 + aggr * 0.8) * ent.nf; tx = ent.goal.x; tz = ent.goal.z; break;
      }
      case 'lurk': mood = 0; ent.t -= dt; if (!seen) { g.position.x += -uz * ent.dir * 0.9 * dt; g.position.z += ux * ent.dir * 0.9 * dt; } if (lit) toState('flee', 2); else if (ent.t <= 0 || d < 26) { toState('stalk'); ent.unseenT = 0; } break;
      case 'stalk': {
        const k = known() || (ent.age < 25 ? { x: P.x, z: P.z } : null);
        if (sees && d < 9) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; screech(); fearBoost = 0.5; break; }
        if (sees && sprinting && d < 26) { toState('chase'); ent.chaseT = 0; ent.lostT = 0; break; }
        if (!k) { toState('search', 14); ent.mem.seen = ent.mem.seen || { x: gx, z: gz, t: ent.age }; break; }
        if (ent.stillT > 2.5 && !sees) { toState('search', 14); ent.mem.seen = { x: P.x + rnd(-10, 10), z: P.z + rnd(-10, 10), t: ent.age }; ent.goal = null; break; }
        if (lit) { ent.expo += dt; sp = -4.4; mood = 3; ent.unseenT = 0; const thr = 3.2 + 1.2 * upl('light2') - ent.adapt * 0.5; if (ent.expo > Math.max(1.3, thr)) { ent.adapt++; toState('chase'); ent.chaseT = 0; ent.lostT = 0; ent.expo = 0; screech(); fearBoost = 0.8; } tx = gx - ux * 10; tz = gz - uz * 10; }
        else {
          ent.expo = Math.max(0, ent.expo - dt * 0.4); sp = (seen ? 0.35 : (3.8 + aggr * 1.6) * (sprinting ? 1.2 : 1)) * ent.nf; { const fp = window.MIND ? MIND.flank(k, gx, gz, d, seen) : k; tx = fp.x; tz = fp.z; }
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
    if (ent.life <= 0) { if (ent.scn === 'roam') ent.life = rnd(100, 160); else toRoamer(); }
    else if (E.light > 0.35 && nightLive) { nightLive = false; if (ent.scn !== 'roam') toRoamer(); save.credits += 30; persist(); toast('☀ Рассвет. Ты пережил ночь: +◈30', 4000); }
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
  if (carryP && atSpot(carryP)) return 'ДЕЙСТВИЕ: установить — ' + carryP.name;
  if (nearTerm()) return power ? 'ДЕЙСТВИЕ: открыть терминал' : 'Нет питания — генератор у сарая';
  if (!power && nearShed()) return 'ДЕЙСТВИЕ: запустить генератор';
  if (nearDoor()) { const s = door.state; return s === 'open' ? 'ДЕЙСТВИЕ: закрыть дверь' : s === 'closed' ? (upl('lock') ? 'ДЕЙСТВИЕ: запереть дверь' : 'ДЕЙСТВИЕ: открыть дверь') : s === 'locked' ? 'ДЕЙСТВИЕ: отпереть дверь' : 'ДЕЙСТВИЕ: починить дверь (◈20)'; }
  const sp = nearSpot(); if (sp) return 'ДЕЙСТВИЕ: спрятаться (' + sp.name + ')';
  const it = EXTRA.near(P); if (it) return 'ДЕЙСТВИЕ: ' + it.label();
  const pHint = parcelHint(); if (pHint) return pHint;
  if (!carry && nearCrate()) return 'ДЕЙСТВИЕ: взять посылку'; return null;
}
function useAction() {
  if (!started || dead || termOpen) return;
  if (hid) { exitHide(); return; }
  if (carryP && atSpot(carryP)) { installCarried(); return; }
  if (nearTerm()) { if (power) openTerm(); else toast('Нет питания. Генератор у сарая.'); return; }
  if (!power && nearShed()) { restorePower(); return; }
  if (nearDoor()) { toggleDoor(); return; }
  const sp = nearSpot(); if (sp) { enterHide(sp); return; }
  const it = EXTRA.near(P); if (it) { it.use({ toast, tea: () => { stamina = maxStam(); fear = 0; fearBoost = 0; }, beep, voice: n => VOICE.play(n), credits: n => { save.credits += n; persist(); }, battery: () => { battery = maxBatt(); }, signal: () => { if (sigs.length < 4) addSig(); }, noise: r => noiseEvent(P.x, P.z, r) }); beep(420, 0.08, 0.08); return; }
  if (parcelAct()) return;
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
  EXTRA.input = { x: ix, y: iy, yaw, sp, moving };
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
  camera.position.set(P.x, P.y + 1.7 - (EXTRA.eyeDrop || 0) + Math.sin(bob) * (sprinting ? 0.06 : 0.04) * (moving ? 1 : 0) + Math.sin(tt * 1.1) * 0.004, P.z);
  camera.rotation.set(pitch + (Math.random() - 0.5) * shake + Math.cos(bob * 0.5) * 0.004 * (moving ? 1 : 0), yaw + (Math.random() - 0.5) * shake, Math.sin(bob * 0.5) * 0.006 * (moving ? 1 : 0));

  // flashlight
  if (flashOn) {
    battery -= dt * (100 / 120) * 1.0; if (battery <= 0) { battery = 0; flashOn = false; spot.visible = false; beam.visible = false; toast('Фонарь сел!'); }
    spot.intensity = (battery < 15 || (ent && GFX.flicker > 0.4 && Math.random() < 0.15)) ? 0.6 + Math.random() * 1.2 : 2.2;
  } else if (Math.hypot(P.x, P.z) < 8) battery = Math.min(maxBatt(), battery + 12 * dt);
  battery = Math.min(battery, maxBatt());

  // signals
  const dnB = !!(window.DISHNET && DISHNET.blocked()); sigTimer -= dnB ? 0 : dt; if (sigTimer <= 0 && sigs.length < 4) { addSig(); sigTimer = rnd(18, 40); }
  for (let i = sigs.length - 1; i >= 0; i--) { const s = sigs[i]; s.f += s.v * dt; if (s.f < 40 || s.f > 960) s.v = -s.v; s.life -= dnB ? 0 : dt; if (s.life <= 0) sigs.splice(i, 1); }
  if (!dnB) updatePipeline(dt);
  if (window.DISHNET) DISHNET.term(termOpen, view);
  GFX.scrData.sigs = sigs.map(s => ({ f: s.f / 1000, amp: s.amp })); GFX.scrData.dec = stg('deco').length; GFX.scrData.pipe = [stg('raw').length, stg('fil').length + stg('autofil').length, stg('deco').length, stg('done').length]; GFX.scrData.tune = (+$('tune').value) / 1000;
  if (termOpen) { if (view === 'scan') drawSpec(); else if (view === 'filt') drawFilt(); else if (view === 'deco') drawSpectro(); qT -= dt; if (qT <= 0) { qT = 0.25; updateBars(); renderPipe(); } }

  // crates
  for (const c of crates) { c.g.children[0].rotation.y += dt * 0.6; c.g.position.y = hgt(c.x, c.z); }

  // delivery
  if (carry && Math.hypot(P.x, P.z) < SAFE_R) { save.credits += carry.val; persist(); toast('📦 Посылка доставлена: +◈' + carry.val, 3500); window.QEVT && QEVT('parcel'); beep(900, 0.2, 0.12); carry = null; }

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
  if (night > 0.6) nightLive = true;
  if (!dead) {
    if (!ent) { entTimer -= dt; if (entTimer <= 0 && !nearFire(P.x, P.z)) { spawnEntity('roam'); entTimer = rnd(50, 90); pendingEnt = false; } }
    else if (ent.scn === 'roam' && ent.state === 'roam') {
      if (night > 0.5) { entTimer -= dt; if ((entTimer <= 0 || pendingEnt) && !nearFire(P.x, P.z) && Math.hypot(ent.g.position.x - P.x, ent.g.position.z - P.z) > 34) { scene.remove(ent.g); ent = null; spawnEntity(); entTimer = rnd(60, 110) - Math.min(25, save.mon.nights * 2); pendingEnt = false; } }
      else if (pendingEnt) { pendingEnt = false; ent.goal = { x: P.x + rnd(-18, 18), z: P.z + rnd(-18, 18) }; ent.state = 'investigate'; ent.t = 14; }
    }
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
window.__sv = { getEnt: () => ent, noiseEvent, P, setView: (x, z, y, p) => { P.set(x, GFX.ground(x, z), z); yaw = y || 0; pitch = p || 0; }, start: () => $('startBtn').onclick(), setHour: h => { gh = h; }, GFX, scene, camera, spawnCrate, spawnEntity: (s) => { if (!ent) spawnEntity(s); }, sim: (n, d) => { for (let i = 0; i < n; i++) update(d); }, door, hidSpot: (id) => { const s = GFX.hideSpots.find(x => x.id === id); enterHide(s); }, exitHide, setUp: (k, v) => { save.up[k] = v; applyUpgrades(); }, state: () => ent ? { s: ent.state, scn: ent.scn, x: ent.g.position.x, z: ent.g.position.z, age: ent.age } : null, power: () => power, dead: () => dead, setDoor: setDoorState, hid: () => !!hid, toggleDoor, breath: v => { breathHeld = v; }, reset: () => { removeEntity(); if (hid) exitHide(true); dead = false; $('dead').classList.add('hide'); if (!power) restorePower(); setDoorState('open'); noises.length = 0; GFX.fixWindows(); applyUpgrades(); P.set(0, 0.06, 5.5); flashOn = false; carry = null; crates.length = 0; }, weather, onlyOnce: 1, ent: () => ent, tm: { showView, openTerm, addTest: () => { for (let k = 0; k < 6; k++) { addSig(); } const kinds = ['data', 'coords', 'voice', 'anom']; const stages = ['raw', 'raw', 'fil', 'fil', 'deco', 'done', 'done']; stages.forEach((st, i) => { items().push({ id: ++save.pipe.n, kind: kinds[i % 4], mod: MODS[i % 3], tier: 1 + (i % 3), noise: 0.5, tgt: { a: 40, b: 60, c: 30 }, ent: kinds[i % 4] === 'anom' ? 0.88 : 0.3, lore: i, q: 0.7, stage: st, prog: 0.4, dt: 20, dec: 'FM', bad: false }); }); renderAll(); }, save: () => save } };
/* === модули: сигналы, интро, повадки монстра, здания и квота === */
// новые сигналы, захват, прослушивание, вступление
(function () {
const NEW = {
  numbers: { as: 'coords', n: 'ЧИСЛОВАЯ СТАНЦИЯ', t: ['7 · 7 · 3 · 1 · 9 · 0 · 4', 'ГОЛОС СЧИТАЕТ ДО СЕМИ'], s: [600, 600, 800, 600, 900], fx: () => { save.credits += 30; persist(); return 'Шифр продан центру: +◈30'; } },
  sos: { as: 'coords', n: 'СИГНАЛ БЕДСТВИЯ', t: ['··· ——— ···', 'МЫ У ВЫШКИ. БАТАРЕИ НА ИСХОДЕ'], s: [900, 900, 900, 450, 450], fx: () => { spawnCrate(1.5); return 'На карте появился луч посылки.'; } },
  pulse: { as: 'data', n: 'РЕЗОНАНСНЫЙ ИМПУЛЬС', t: ['ПИК · ПИК · ПИК', 'СЕТЬ ОТВЕЧАЕТ НАПРЯЖЕНИЕМ'], s: [200, 400, 800, 1600], fx: () => { battery = maxBatt(); stamina = maxStam(); return 'Фонарь и силы восстановлены.'; } },
  storm: { as: 'data', n: 'ГРОЗОВОЙ ФРОНТ', t: ['ДАВЛЕНИЕ ПАДАЕТ', 'ОСАДКИ НАД СЕКТОРОМ'], s: [120, 90, 150, 70], fx: () => { weather.target = 1; weather.next = 120; GFX.lightning(); return 'Небо стремительно затягивает.'; } },
  mimic: { as: 'anom', n: 'ЧУЖОЙ ГОЛОС', t: ['ЭТО Я. ЭТО Я. ОТКРОЙ.', 'ТЕМБР СОВПАДАЕТ С ВАШИМ'], s: [330, 311, 180, 330], fx: () => { setTimeout(() => VOICE.play('mon' + (Math.random() * 8 | 0)), 2500); return ''; } }
};
for (const k in NEW) BASE[k] = 22;
const add0 = addSig; addSig = function () { add0.apply(this, arguments); if (Math.random() < 0.5) { const k = Object.keys(NEW); sigs[sigs.length - 1].kind = k[Math.random() * k.length | 0]; } };
const lines0 = baseLines; baseLines = it => NEW[it.kind] ? [...NEW[it.kind].t, 'ТИП: ' + NEW[it.kind].n] : lines0(it);
const res0 = resolve; resolve = function (act) {
  const it = getItem(selDone), d = it && NEW[it.kind]; if (!d) return res0(act);
  const bad = it.dec !== it.mod, k0 = it.kind; it.kind = d.as; res0(act); it.kind = k0;
  if (act !== 'del' && !bad) { const m = d.fx(); if (m) toast(m, 4000); }
};
let ac;
function tones(list, dirt) {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  list.forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + i * 0.22; o.type = dirt > 0.4 ? 'sawtooth' : 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * dirt * 0.2); v.gain.setValueAtTime(0.09, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + 0.21); });
}
const el = (tag, css, par, txt) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
const listen = el('button', '', $('v_anal').firstElementChild, '🔊 ПРОСЛУШАТЬ'); listen.className = 'pbtn small';
listen.onclick = () => { const it = getItem(selDone); if (!it) return toast('Выбери запись'); tones(NEW[it.kind] ? NEW[it.kind].s : it.kind === 'anom' ? [90, 95, 70, 66] : [700, 900, 700, 1100], 1 - it.q); };
// вступление
const INTRO = window.INTRO = [
  'Ноябрь. Радиостанция на краю леса перестала выходить на связь.',
  'Прежний оператор оставил дневник. Последняя запись обрывается на сорок первой ночи.',
  'Тебя прислали на замену. Лови сигналы, расшифровывай и передавай в центр.',
  'Генератор у сарая. Свет держи включённым. Двери закрывай.',
  'И если услышишь в эфире свой голос... не отвечай.'
];
const start = $('startBtn').onclick;
const oldIntro = () => {
  const o = el('div', 'position:fixed;inset:0;z-index:90;background:#000', document.body), cv = el('canvas', 'width:100%;height:100%', o), c = cv.getContext('2d');
  const cap2 = el('div', 'position:absolute;left:8%;right:8%;bottom:12%;text-align:center;color:#cfe;font:17px monospace', o), skip = el('button', 'position:absolute;top:12px;right:12px', o, 'ПРОПУСТИТЬ'); skip.className = 'pbtn small';
  cv.width = 640; cv.height = 360; let i = -1, t = 0, timer, au, done = false;
  const end = () => { if (done) return; done = true; clearTimeout(timer); if (au) au.pause(); o.remove(); start(); };
  const next = () => {
    if (done) return; if (++i >= INTRO.length) return end();
    const txt = INTRO[i]; let n = 0; const type = () => { if (done || INTRO[i] !== txt) return; cap2.textContent = txt.slice(0, ++n); if (n < txt.length) setTimeout(type, 45); }; type();
    if (au) au.pause(); au = new Audio('voice/intro' + i + '.mp3'); au.play().catch(() => {});
    let moved = false; const go = () => { if (!moved) { moved = true; clearTimeout(timer); next(); } };
    au.onended = () => setTimeout(go, 700); timer = setTimeout(go, 9000);
  };
  const draw = () => {
    if (done) return; t++; c.fillStyle = i > 3 ? '#0a0204' : '#03080c'; c.fillRect(0, 0, 640, 360);
    for (let k = 0; k < 40; k++) { const x = (k * 97 + t * (k % 3) * 0.15) % 660 - 10, h = 60 + k * 37 % 90; c.fillStyle = k % 3 ? '#07130f' : '#020705'; c.beginPath(); c.moveTo(x, 300 - h); c.lineTo(x + 24, 300); c.lineTo(x - 24, 300); c.fill(); }
    c.strokeStyle = '#567'; c.beginPath(); c.moveTo(440, 300); c.lineTo(470, 70); c.lineTo(500, 300); for (let y = 100; y < 300; y += 30) { c.moveTo(440 + (300 - y) * 0.13, y); c.lineTo(500 - (300 - y) * 0.13, y); } c.stroke();
    for (let k = 0; k < 3; k++) { const r = (t + k * 40) % 120; c.strokeStyle = 'rgba(100,255,160,' + (1 - r / 120) + ')'; c.beginPath(); c.arc(470, 70, r, 0, 7); c.stroke(); }
    c.fillStyle = i === 3 && t % 50 < 8 ? '#000' : '#fc7'; c.fillRect(200, 272, 14, 14); c.fillStyle = '#111'; c.fillRect(170, 262, 24, 38); c.fillRect(220, 262, 30, 38);
    if (i === 4 && t % 140 > 20) { c.fillStyle = '#f32'; c.fillRect(80, 214, 5, 3); c.fillRect(98, 214, 5, 3); }
    for (let k = 0; k < 90; k++) { c.fillStyle = 'rgba(200,220,255,.12)'; c.fillRect(Math.random() * 640, Math.random() * 360, 1, 4); }
    requestAnimationFrame(draw);
  };
  skip.onclick = end; next(); draw();
};
})();

// умные повадки, ложные испуги и скример
(function () {
const fw2 = new THREE.Vector3();
let ac, scrOn = false, miniCd = 0, fakeCd = 20, cutCd = 0, seenAgo = 99, wasSee = false, termT = 0, lastYaw = 0, turn = 0, px = 0, pz = 0, vx = 0, vz = 0;
const audio = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
function shriek(dur, vol) {
  if (window.SCARE) return SCARE.shriek(dur, vol);
  const a = audio(), t = a.currentTime, out = a.createDynamicsCompressor(); out.connect(a.destination);
  const env = n => { const g = a.createGain(); g.gain.setValueAtTime(n, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(out); return g; };
  for (const f of [620, 657, 1240, 87]) { const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dur); l.frequency.value = 31 + f % 17; lg.gain.value = f * 0.12; l.connect(lg).connect(o.frequency); o.connect(env(vol * 0.3)); o.start(t); l.start(t); o.stop(t + dur); l.stop(t + dur); }
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = a.createBufferSource(); n.buffer = buf; n.connect(env(vol * 0.5)); n.start(t);
}
function face(c, W, H, k, open, t) {
  const R = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const s = H * (0.28 + k * 0.5), cx = W / 2 + (Math.random() - 0.5) * s * 0.1, cy = H * 0.5 + (Math.random() - 0.5) * s * 0.1 - k * s * 0.05, X = x => cx + x * s, Y = y => cy + y * s;
  const oval = (x, y, rx, ry, fill, r) => { c.fillStyle = fill; c.beginPath(); c.ellipse(X(x), Y(y), rx * s, ry * s, r || 0, 0, 7); c.fill(); };
  const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = Math.max(0.6, w * s); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); };
  for (let i = 0; i < 9; i++) line([[-0.5 + i * 0.125, 0.9], [-0.35 + i * 0.09 + Math.sin(t * 6 + i) * 0.02, 1.5]], '#2a0d0d', 0.05);
  for (let i = 0; i < 22; i++) { const x0 = -0.6 + R(i) * 1.2; line([[x0, -0.95], [x0 + Math.sin(t * 4 + i) * 0.12, -1.25], [x0 * 1.5 + Math.sin(t * 3 + i * 2) * 0.2, -1.6]], '#050303', 0.018); }
  const g = c.createRadialGradient(X(0), Y(-0.3), s * 0.1, X(0), Y(0), s * 1.25); g.addColorStop(0, '#e2d6c0'); g.addColorStop(0.55, '#8a7a68'); g.addColorStop(1, '#120a08'); oval(0, 0, 0.74, 1.18, g);
  for (let i = 0; i < 90; i++) { const a = R(i) * 6.28, r = Math.sqrt(R(i + 99)) * 0.9; c.fillStyle = 'rgba(40,20,15,.35)'; c.fillRect(X(Math.cos(a) * r * 0.7), Y(Math.sin(a) * r * 1.1), s * 0.008, s * 0.008); }
  for (let i = 0; i < 12; i++) { let x = -0.6 + R(i) * 1.2, y = -1 + R(i + 7) * 0.5; const p = [[x, y]]; for (let j = 0; j < 7; j++) { x += (R(i * 9 + j) - 0.5) * 0.2; y += 0.12 + R(i + j) * 0.05; p.push([x, y]); } line(p, i % 3 ? 'rgba(120,10,10,.7)' : '#1a0505', 0.007 + (i % 3) * 0.003); }
  const bl = 0.5 + 0.5 * Math.sin(t * 22);
  for (const e of [-1, 1]) { oval(e * 0.31, -0.34, 0.24, 0.31, '#000', e * 0.3); const gg = c.createRadialGradient(X(e * 0.29), Y(-0.32), 0, X(e * 0.29), Y(-0.32), s * (0.12 + bl * 0.04)); gg.addColorStop(0, '#fff'); gg.addColorStop(0.2, '#ff3a18'); gg.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = gg; c.fillRect(X(e * 0.29) - s * 0.2, Y(-0.32) - s * 0.2, s * 0.4, s * 0.4); oval(e * 0.29, -0.32, 0.012, 0.07, '#000'); }
  for (let i = 0; i < 5; i++) { oval(-0.55 + i * 0.275, -0.75 + (i % 2) * 0.08, 0.035, 0.025, '#ff2a10'); oval(-0.55 + i * 0.275, -0.75 + (i % 2) * 0.08, 0.008, 0.02, '#000'); }
  oval(-0.05, -0.02, 0.025, 0.09, '#100', 0.3); oval(0.06, -0.02, 0.025, 0.09, '#100', -0.3);
  const m = 0.14 + open * 0.5, my = 0.52 + open * 0.08; oval(0, my, 0.4, m, '#060000');
  const gt = c.createRadialGradient(X(0), Y(my), 0, X(0), Y(my), s * 0.4); gt.addColorStop(0, '#5a0008'); gt.addColorStop(1, '#000'); c.fillStyle = gt; c.beginPath(); c.ellipse(X(0), Y(my), 0.3 * s, m * 0.7 * s, 0, 0, 7); c.fill();
  for (let row = 0; row < 3; row++) for (let i = -8 + row; i <= 8 - row; i++) for (const d of [-1, 1]) { const q = Math.sqrt(Math.max(0, 1 - (i / 9) ** 2)), x = X(i * 0.045), y = Y(my + d * m * q), len = s * (0.06 + R(i + row * 30 + d * 5) * 0.12) * (1 - row * 0.2) * -d; c.fillStyle = row % 2 ? '#b8aa80' : '#d6c9a0'; c.beginPath(); c.moveTo(x - s * 0.018, y); c.lineTo(x + s * 0.018, y); c.lineTo(x + (R(i) - 0.5) * s * 0.01, y + len); c.fill(); }
  for (let i = 0; i < 6; i++) line([[-0.3 + i * 0.12, my + m], [-0.3 + i * 0.12 + Math.sin(t * 5 + i) * 0.02, my + m + 0.2 + (i % 3) * 0.12 + open * 0.1]], 'rgba(170,200,170,.5)', 0.01);
  for (let i = 0; i < 7; i++) line([[-0.45, my - 0.05 + i * 0.025], [-0.35, my - 0.02 + i * 0.025]], '#150505', 0.01);
}
function screamer(ms, vol) {
  if (window.SCARE) return SCARE.screamer(ms, vol);
  if (scrOn) return; scrOn = true;
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:95;background:#000'; cv.width = 640; cv.height = 360; document.body.appendChild(cv);
  const c = cv.getContext('2d'), t0 = performance.now(); shriek(ms / 1000, vol); if (navigator.vibrate) navigator.vibrate([200, 50, Math.min(700, ms)]);
  const step = () => {
    const el = performance.now() - t0, k = el / ms; if (k >= 1) { cv.remove(); scrOn = false; return; }
    const t = el / 1000; c.fillStyle = '#000'; c.fillRect(0, 0, 640, 360);
    if (k < 0.1) { const gg = c.createRadialGradient(320, 150, 0, 320, 150, 60 + k * 600); gg.addColorStop(0, `rgba(255,40,20,${Math.min(1, k * 14)})`); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gg; c.fillRect(0, 0, 640, 360); }
    else {
      const lunge = 1 - Math.pow(1 - Math.min(1, (k - 0.1) / 0.18), 3); face(c, 640, 360, lunge, 0.55 + 0.45 * Math.abs(Math.sin(t * 17)), t);
      c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.28; c.drawImage(cv, 5 * (1 - lunge) + 3, 0); c.globalAlpha = 0.18; c.drawImage(cv, -4, 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; c.fillRect(Math.random() * 640, Math.random() * 360, 2, 2); }
      for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(200,0,0,.5)'; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); c.moveTo(Math.random() * 640, 0); c.lineTo(Math.random() * 640, 360); c.stroke(); }
      const sl = Math.random() * 360 | 0; c.drawImage(cv, 0, sl, 640, 12, (Math.random() - 0.5) * 60, sl, 640, 12);
    }
    if (Math.sin(t * 60) > 0.85) { c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(0, 0, 640, 360); }
    const v = c.createRadialGradient(320, 180, 80, 320, 180, 380); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(80,0,0,${0.7 + 0.2 * Math.sin(t * 12)})`); c.fillStyle = v; c.fillRect(0, 0, 640, 360);
    if (k > 0.88) { c.fillStyle = `rgba(0,0,0,${(k - 0.88) / 0.12})`; c.fillRect(0, 0, 640, 360); }
    requestAnimationFrame(step);
  };
  step();
}
const mini = () => { if (miniCd <= 0) { miniCd = 45; screamer(450, 0.6); fearBoost = 0.8; } };
const die0 = die; die = function () { if (dead) return; die0(); if (dead) { window.QEVT && QEVT('died'); screamer(1800, 1); } else mini(); };
const up0 = updateEntity;
updateEntity = function (dt, moving, sprinting) {
  miniCd -= dt; fakeCd -= dt; cutCd -= dt;
  const k = Math.min(1, dt * 4); vx += ((P.x - px) / dt - vx) * k; vz += ((P.z - pz) / dt - vz) * k; px = P.x; pz = P.z;
  up0(dt, moving, sprinting);
  if (!ent || dead) { turn = 0; lastYaw = yaw; return; }
  const g = ent.g.position, d = Math.hypot(P.x - g.x, P.z - g.z), sp = Math.hypot(vx, vz), inside = insideCab(P.x, P.z);
  camera.getWorldDirection(fw2); const fwd = fw2; const dot = (fwd.x * (g.x - P.x) + fwd.z * (g.z - P.z)) / (d * Math.max(0.01, Math.hypot(fwd.x, fwd.z)));
  // упреждение: потеряв из виду, бежит туда, куда ты направлялся
  if (wasSee && !ent.seenNow && !hid && ent.mem.seen && sp < 12) { ent.mem.seen.x += vx * 1.6; ent.mem.seen.z += vz * 1.6; }
  seenAgo = ent.seenNow ? 0 : seenAgo + dt; wasSee = ent.seenNow;
  // долгая работа за терминалом выдаёт тебя
  termT = termOpen ? termT + dt : 0; if (termT > 20) { termT = 0; noiseEvent(P.x, P.z, 40); }
  if ((ent.state === 'stalk' || ent.state === 'search') && !inside && dot < 0.2) {
    const home = Math.hypot(P.x, P.z), toHome = -(vx * P.x + vz * P.z) / Math.max(1, home);
    if (cutCd <= 0 && home > 25 && toHome > 2) { const x = P.x * 0.4, z = P.z * 0.4; if (!insideCab(x, z) && (fwd.x * (x - P.x) + fwd.z * (z - P.z)) < 0) { g.x = x; g.z = z; cutCd = 30; } } // отрезает путь домой
    else if (d > 6 && d < 30) { g.x += (P.x - fwd.x * 8 - g.x) * dt * 0.12; g.z += (P.z - fwd.z * 8 - g.z) * dt * 0.12; } // заходит со спины
  }
  // резко обернулся, а оно рядом
  let dy = Math.abs(yaw - lastYaw) % 6.283; lastYaw = yaw; turn = turn * Math.max(0, 1 - dt * 2) + Math.min(dy, 6.283 - dy);
  if (!ent.gone && !hid && d < 5 && dot > 0.85 && turn > 1.8) mini();
  if (ent.state === 'peek' && d < 6 && dot > 0.9) mini();
  // ложные испуги
  if (fakeCd <= 0 && d < 40) {
    fakeCd = 18 + Math.random() * 25; const r = Math.random();
    if (inside && r < 0.4) { let n = 0; const iv = setInterval(() => { noiseBurst(110, 2, 'lowpass', 0.18, 0.8, 0); door.shake = 0.6; if (++n > 2) clearInterval(iv); }, 380); }
    else if (termOpen && r < 0.7) screamer(130, 0.25);
    else if (r < 0.8) { let n = 0; const iv = setInterval(() => { noiseBurst(500, 3, 'bandpass', 0.7, 0.3, Math.random() < 0.5 ? -0.9 : 0.9); if (++n > 3) clearInterval(iv); }, 800); }
    else { GFX.flicker = 1; fearBoost = 0.6; shriek(0.9, 0.12); }
  }
};
})();

(function () {
const built = BLD.built, used = BLD.used;
// мини-игра: повторить код по памяти
function puzzle(len, done) {
  const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:60;background:#020d07ee;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#8f8;font:18px monospace'; document.body.appendChild(o);
  const info = document.createElement('div'), row = document.createElement('div'); o.append(info, row);
  const code = Array.from({ length: len }, () => Math.random() * 4 | 0), S = ['▲', '◆', '●', '■']; let i = 0, ready = false;
  info.textContent = 'Запомни: ' + code.map(k => S[k]).join(' '); setTimeout(() => { info.textContent = 'Повтори код'; ready = true; }, 900 + len * 450);
  const end = ok => { o.remove(); if (ok !== null) done(ok); };
  S.forEach((s, k) => { const b = document.createElement('button'); b.className = 'pbtn'; b.style.cssText = 'font-size:26px;padding:14px 20px;margin:4px'; b.textContent = s; row.appendChild(b); b.onclick = () => { if (!ready) return; beep(300 + k * 150, 0.12, 0.1); if (code[i] !== k) return end(false); info.textContent = 'Введено: ' + (++i) + '/' + len; if (i === len) end(true); }; });
  const x = document.createElement('button'); x.className = 'pbtn small'; x.textContent = 'ОТОЙТИ'; x.onclick = () => end(null); o.appendChild(x);
}
const q = () => save.quota || (save.quota = { day: 1, got: 0, fails: 0 });
const need = () => window.QUOTA ? QUOTA.need() : 100 + 60 * (q().day - 1) + 10 * Math.max(0, q().day - 4);
function sw(b) { b.on = !b.on; b.bulb.material = b.on ? b.glow : b.trim; b.lever.rotation.z = b.on ? 0.9 : 0; beep(b.on ? 500 : 250, 0.1, 0.1); noiseEvent(b.x, b.z, 25); }
function installNear(near0) { EXTRA.near = p => {
  const h = near0 && near0(p); if (h) return h;
  for (const b of built) {
    if (Math.hypot(p.x - b.x, p.z - b.z) > b.r + 2) continue;
    const is = pt => Math.hypot(p.x - pt.x, p.z - pt.z) < 1.2, key = s => b.n + s;
    if (is(b.pc) && !used.has(key('t'))) return { label: () => b.task, use: () => {
      if (!b.on) return toast('Нет тока. Поверни рубильник.');
      (window.MINI && window.MINI[b.mini] ? d => window.MINI[b.mini](beep, d) : d => puzzle(3 + (b.n >> 1), d))(ok => { if (!ok) { beep(150, 0.5, 0.3); noiseEvent(b.x, b.z, 60); return toast('Ошибка. Сирена разносится по лесу.'); }
        used.add(key('t')); save.credits += b.pay; persist(); let extra = '';
        if (b.name === 'УЗЕЛ СВЯЗИ') { addSig(); sigs[sigs.length - 1].tier = 3; extra = ' Пойман мощный сигнал.'; }
        if (b.name === 'МЕДПУНКТ' || b.name === 'СТОРОЖКА') { stamina = maxStam(); fearBoost = 0; extra = ' Силы восстановлены.'; }
        if (b.name === 'СКЛАД') { spawnCrate(2); extra = ' В описи найдена посылка.'; }
        toast('Задание выполнено: +◈' + b.pay + extra, 3500); }); } };
    if (is(b.locker) && !used.has(key('l'))) return { label: () => 'обыскать шкаф', use: () => { used.add(key('l')); const v = 10 + (Math.random() * (15 + b.n * 6) | 0); save.credits += v; battery = Math.min(maxBatt(), battery + 25); if (window.ITEMS) ITEMS.rand(2); persist(); noiseBurst(400, 1, 'lowpass', 0.4, 0.5, 0); noiseEvent(b.x, b.z, 16); toast('Найдено: ◈' + v + ', батарейки и мелочь в рюкзак'); } };
    if (is(b.sw)) return { label: () => b.on ? 'выключить свет' : 'включить рубильник', use: () => sw(b) };
  }
  return null;
}; }
let hud, last = null, wasNight = null, t = 0;
function installTick(tick) { GFX.tick = function (dt, tt, gh, e) {
  tick.apply(this, arguments);
  if (!started) return;
  if (!hud) { hud = document.createElement('div'); hud.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:5;pointer-events:none;color:#fd8;font:11px monospace;text-align:center;text-shadow:0 0 3px #000;white-space:pre;max-width:40%'; document.body.appendChild(hud); }
  const Q = q();
  if (window.QUOTA) QUOTA.tick(e, dt); else {
  if (last !== null && save.credits > last) { const was = Q.got; Q.got += save.credits - last; if (window.__mp) window.__mp.inc(save.credits - last); if (was < need() && Q.got >= need()) toast('✔ Квота дня выполнена', 3500); }
  if (wasNight === false && e.night === true) toast('Темнеет. Квота: ◈' + Math.min(Q.got, need()) + ' из ' + need(), 4000);
  if (wasNight === true && e.night === false) {
    if (Q.got >= need()) { const bonus = 20 + Q.day * 10; save.credits += bonus; Q.day++; Q.fails = 0; toast('Квота сдана. Премия +◈' + bonus + '. День ' + Q.day, 5000); }
    else if (++Q.fails >= 3) { save.credits = 0; Q.day = 1; Q.fails = 0; toast('Три провала. Центр обнулил счёт. Квота с начала.', 6000); }
    else { save.credits = Math.floor(save.credits / 2); toast('Квота провалена (' + Q.fails + '/3). Списана половина монет.', 6000); }
    Q.got = 0; used.clear(); persist();
  }
  wasNight = e.night; last = save.credits;
  }
  const near = built.find(b => b.on && Math.hypot(P.x - b.x, P.z - b.z) < b.r + 6);
  if (GFX.bLamp) { GFX.bLamp.intensity = near ? 1.4 : 0; if (near) GFX.bLamp.position.set(near.x, near.bulb.position.y + near.g.position.y - 0.2, near.z); }
  if ((t -= dt) > 0) return; t = 0.25;
  let best = null, bd = 1e9; for (const b of built) { const dd = Math.hypot(b.x - P.x, b.z - P.z); if (!used.has(b.n + 't') && dd < bd) { bd = dd; best = b; } }
  let line = window.QUOTA ? QUOTA.hudLine() : 'День ' + Q.day + ' · Квота ◈' + Q.got + '/' + need();
  if (best) { const rel = Math.atan2(P.x - best.x, P.z - best.z) - yaw; line += '\n' + '↑↖←↙↓↘→↗'[((Math.round(rel / 0.7854) % 8) + 8) % 8] + ' ' + best.name + ' ' + Math.round(bd) + ' м · ◈' + best.pay; }
  hud.textContent = line;
}; }
installNear(EXTRA.near); installTick(GFX.tick);
})();

// кампания: титульный экран, главы, финалы, ambient-звуки, реплики монстра
(function () {
const STORY = [
  'Ты оператор станции Эхо-семь. Прежний оператор, Ковалёв, пропал месяц назад. Центр ждёт сигналов и ответа, где он.',
  'На столе лежит его дневник. Страницы разбросаны по зданиям в лесу. Собери их: там записан путь к источнику сигнала.',
  'В эфире звучит голос Ковалёва. Он говорит, что сигнал идёт из бункера-архива под лесом.',
  'Голос просит не искать его. Но в дневнике сказано: код от бункера записан на страницах. Нужно найти минимум четыре.',
  'Ты читаешь последние страницы. Ковалёв нашёл передатчик в бункере и слушал его всю ночь.',
  'Сигнал не отпустил его. Ковалёв остался в лесу, и то, что бродит вокруг станции, говорит его голосом.',
  'Центр приказывает: добраться до бункера, включить рубильник и передать сигнал дальше или уничтожить архив.',
  'Собери четыре страницы, открой бункер. Решение за тобой.',
  'Бункер открыт. В центре зала гудит передатчик. Передать сигнал значит заглушить лес. Стереть архив значит освободить того, кто остался.',
  'Ты передаёшь сигнал. Эфир кричит и затихает. Лес замолкает, но Ковалёв остаётся внутри передатчика навсегда.',
  'Центр получил запись. Тебя награждают и отзывают со станции. Но по ночам в эфире слышен тихий голос.',
  'Ты стираешь архив. Голос просит остановиться, потом благодарит. Передатчик гаснет, и лес наконец отпускает Ковалёва.',
  'На рассвете у кромки леса стоит человек. Он просто кивает тебе и уходит в туман.',
  'Станция закрыта. Дневник Ковалёва закончен. Никто больше не станет оператором.',
  'Ты не нажимаешь ни одну кнопку. Ты надеваешь наушники Ковалёва и слушаешь сигнал до конца, как он просил не делать.',
  'Голос больше не кричит. Он рассказывает всё: откуда идёт сигнал, кого он звал и почему лес не отпускал оператора.',
  'Ты остаёшься на станции Эхо-семь. В эфире теперь два голоса, и они говорят спокойно. Лес слушает вас обоих.'
];
const DIARY = [
  'Запись первая. Приборы показывают странное: давление падает каждый раз, когда в эфире появляется новый сигнал.',
  'Запись вторая. Лесник ушёл ещё до меня. В сейфе нашёл схему: под лесом бункер, вход через архив.',
  'Запись третья. Насосы гудят на частоте сигнала. Я начал слышать его даже без радио.',
  'Запись четвёртая. Не сплю шестые сутки. Голос в наушниках повторяет мои мысли раньше меня.',
  'Запись пятая. Код от бункера собран из этих записей. Не доверяй никому, кто назовёт тебя по имени.',
  'Запись шестая. Я пытался уехать. Двигатель не заводится. Что-то держит меня здесь.',
  'Запись седьмая. Я спустился в бункер. Передатчик не принимает, он говорит. И он говорит моим голосом.',
  'Запись восьмая. Если читаешь это, значит я не вернулся. Передай сигнал дальше или сотри архив. Только не слушай его слишком долго.'
];
const camp = () => save.camp || (save.camp = { ch: 0, end: null, pro: false });
const el = (tag, css, par, txt) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
const rnd2 = (a, b) => a + Math.random() * (b - a);
let cineOn = false, ac;
const A = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
// ---------- сцены (слои включаются параметрами) ----------
function scene(c, t, o) {
  const W = 640, H = 360, d = o.dawn || 0; c.save(); c.translate(W / 2, H / 2); const z = 1 + t * 0.012; c.scale(z, z); c.translate(-W / 2, -H / 2);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgb(${3 + d * 100 | 0},${8 + d * 70 | 0},${14 + d * 50 | 0})`); g.addColorStop(1, `rgb(${10 + d * 220 | 0},${14 + d * 130 | 0},${18 + d * 70 | 0})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (d < 0.6) for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + 0.4 * Math.abs(Math.sin(t * 2 + k))})`; c.fillRect(k * 83 % 640, k * 37 % 200, 1.4, 1.4); }
  if (o.moon) { c.fillStyle = '#dfe8f0'; c.beginPath(); c.arc(120, 70, 26, 0, 7); c.fill(); }
  if (o.trees !== false) for (let k = 0; k < 42; k++) { const x = (k * 97 + t * (k % 3) * 2) % 680 - 20, h = 60 + k * 37 % 90; c.fillStyle = k % 3 ? '#07130f' : '#020705'; c.beginPath(); c.moveTo(x, 300 - h); c.lineTo(x + 24, 300); c.lineTo(x - 24, 300); c.fill(); }
  c.fillStyle = '#030907'; c.fillRect(0, 298, W, 62);
  if (o.tower) { c.strokeStyle = '#6a7a88'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(440, 300); c.lineTo(470, 60); c.lineTo(500, 300); for (let y = 90; y < 300; y += 30) { c.moveTo(440 + (300 - y) * 0.13, y); c.lineTo(500 - (300 - y) * 0.13, y); } c.stroke();
    for (let k = 0; k < 4; k++) { const r = ((t * 40 * (o.pulse || 1)) + k * 36) % 140; c.strokeStyle = `rgba(100,255,160,${1 - r / 140})`; c.beginPath(); c.arc(470, 60, r, 0, 7); c.stroke(); } }
  if (o.cabin) { c.fillStyle = '#0b0d0e'; c.fillRect(150, 235, 130, 65); c.beginPath(); c.moveTo(140, 235); c.lineTo(215, 195); c.lineTo(290, 235); c.fill(); const on = o.lit !== false && !(o.flicker && Math.sin(t * 47) > 0.2); c.fillStyle = on ? '#fc7' : '#111'; c.fillRect(180, 255, 22, 18); c.fillRect(230, 255, 22, 18); if (on) { c.fillStyle = 'rgba(255,200,100,.1)'; c.beginPath(); c.arc(215, 264, 70, 0, 7); c.fill(); } }
  if (o.book) { c.fillStyle = '#1a1209'; c.fillRect(0, 250, W, 110); c.fillStyle = '#d8cfa8'; c.fillRect(230, 255, 80, 54); c.fillRect(314, 255, 80, 54); c.strokeStyle = '#5a4a30'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(240, 266 + k * 8); c.lineTo(300, 266 + k * 8); c.moveTo(324, 266 + k * 8); c.lineTo(384, 266 + k * 8); c.stroke(); } c.fillStyle = 'rgba(255,190,90,.12)'; c.beginPath(); c.arc(312, 270, 150 + Math.sin(t * 3) * 6, 0, 7); c.fill(); }
  if (o.bunker) { c.fillStyle = '#1c1d20'; c.fillRect(200, 120, 240, 240); c.fillStyle = '#0a0a0c'; c.fillRect(270, 170, 100, 190); for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(80,255,150,${0.3 + 0.4 * Math.abs(Math.sin(t * 2 + k))})`; c.fillRect(280, 180 + k * 30, 80, 4); } }
  if (o.fig) { c.fillStyle = '#000'; c.fillRect(528, 216, 14, 84); c.beginPath(); c.arc(535, 208, 10, 0, 7); c.fill(); }
  if (o.eyes && t % 6 > 0.8) { c.fillStyle = '#f32'; c.fillRect(84, 214, 5, 3); c.fillRect(102, 214, 5, 3); }
  if (o.wave) for (let k = 0; k < 6; k++) { c.strokeStyle = `rgba(120,255,180,${0.5 - k * 0.07})`; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, 180 + Math.sin(x * 0.03 + t * 8 - k) * (30 + k * 6)); c.stroke(); }
  for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(160,190,200,.05)'; c.fillRect(((t * 15 * (k + 1)) % 900) - 260, 220 + k * 24, 260, 18); }
  if (o.rain) for (let k = 0; k < 70; k++) { c.fillStyle = 'rgba(190,210,255,.25)'; c.fillRect((k * 53 + t * 90) % 640, (k * 91 + t * 420) % 360, 1, 9); }
  if (o.glitch) for (let k = 0; k < 7; k++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,255,150,.15)' : 'rgba(255,0,60,.12)'; c.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6); }
  c.restore(); const v = c.createRadialGradient(320, 180, 120, 320, 180, 420); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
}
// ---------- кино-плеер ----------
function cine(list, done) {
  cineOn = true; const o = el('div', 'position:fixed;inset:0;z-index:92;background:#000', document.body), cv = el('canvas', 'width:100%;height:100%', o), c = cv.getContext('2d'), cap = el('div', 'position:absolute;left:7%;right:7%;bottom:9%;text-align:center;color:#d8f0e0;font:17px monospace;text-shadow:0 0 6px #000', o), sk = el('button', 'position:absolute;top:12px;right:12px', o, 'ПРОПУСТИТЬ'), ch = el('div', 'position:absolute;left:0;right:0;bottom:2%;text-align:center', o); sk.className = 'pbtn small';
  cv.width = 640; cv.height = 360; let i = -1, t = 0, au, tm, end = false, cur = {};
  const fin = r => { if (end) return; end = true; clearTimeout(tm); if (au) au.pause(); o.remove(); cineOn = false; if (done) done(r); };
  const next = () => {
    if (end) return; if (++i >= list.length) return fin(); cur = list[i]; t = 0; ch.innerHTML = ''; const txt = cur.t; let n = 0, mine = i; cap.textContent = '';
    const type = () => { if (end || mine !== i) return; cap.textContent = txt.slice(0, ++n); if (n < txt.length) setTimeout(type, 38); }; type();
    let moved = false; const go = () => { if (moved || end) return; if (cur.choice) { moved = true; cur.choice.forEach(([lab, val]) => { const b = el('button', 'margin:0 8px', ch, lab); b.className = 'pbtn'; b.onclick = () => fin(val); }); return; } moved = true; next(); };
    if (au) au.pause(); au = new Audio('voice/' + cur.v + '.mp3'); au.play().catch(() => {}); au.onended = () => setTimeout(go, 800); tm = setTimeout(go, cur.choice ? 12000 : 9000);
  };
  const draw = () => { if (end) return; t += 1 / 60; scene(c, t, cur.o || {}); if (t < 0.7) { c.fillStyle = `rgba(0,0,0,${1 - t / 0.7})`; c.fillRect(0, 0, 640, 360); } requestAnimationFrame(draw); };
  sk.onclick = () => fin(list.find(s => s.choice) ? list.find(s => s.choice).choice[0][1] : undefined); next(); draw();
}
const seq = (idx, opts, pre) => idx.map((s, k) => ({ v: pre ? pre + s : 'st' + s, t: pre ? STORY[s] : STORY[s], o: opts[k] }));
const PRO = [0, 1, 2, 3, 4].map(k => ({ v: 'intro' + k, t: window.INTRO[k], o: [{ tower: 1, moon: 1 }, { cabin: 1, rain: 1 }, { book: 1 }, { cabin: 1, flicker: 1 }, { cabin: 1, eyes: 1, rain: 1 }][k] }));
const CH = [null, seq([0, 1], [{ book: 1, rain: 1 }, { bunker: 1, trees: false }]), seq([2, 3], [{ tower: 1, glitch: 1, pulse: 2 }, { eyes: 1, glitch: 1, cabin: 1 }]), seq([4, 5], [{ book: 1, flicker: 1 }, { fig: 1, moon: 1, rain: 1 }]), seq([6, 7], [{ tower: 1, wave: 1, pulse: 2 }, { bunker: 1, glitch: 1 }])];
const OBJ = ['Сдай квоту дня, лови сигналы и ищи здания в лесу.', 'Ищи страницы дневника в зданиях: нужно минимум 4.', 'Ищи страницы дневника. Держи свет включённым ночью.', 'Доищи страницы дневника и сдай квоту. Скоро откроется бункер.', 'Найди 4 страницы, включи рубильник в БУНКЕРЕ-АРХИВЕ и передай сигнал.'];
const ENDA = seq([9, 10], [{ tower: 1, wave: 1, pulse: 3, rain: 1 }, { dawn: 0.9, cabin: 1, lit: false }]), ENDC = seq([15, 16, 17], [{ bunker: 1, wave: 1, pulse: 2 }, { tower: 1, wave: 1, glitch: 1 }, { dawn: 0.9, cabin: 1 }]), ENDB = seq([11, 12, 13], [{ bunker: 1, glitch: 1 }, { dawn: 0.85, fig: 1 }, { dawn: 1, book: 1 }]);
function credits(e) {
  const o = el('div', 'position:fixed;inset:0;z-index:93;background:#000;color:#cfe;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:20px monospace', o2()), b = o.firstChild; o.textContent = ''; el('div', 'font-size:44px;letter-spacing:8px', o, 'КОНЕЦ'); el('div', '', o, e === 'A' ? 'Концовка: «Тишина в эфире»' : e === 'C' ? 'Концовка: «Двое на связи»' : 'Концовка: «Закрытый дневник»'); el('div', 'font-size:14px;opacity:.7', o, 'Спасибо, что дослушали до конца.');
  const bt = el('button', '', o, 'ПРОДОЛЖИТЬ ИГРУ'); bt.className = 'pbtn'; bt.onclick = () => o.remove();
}
const o2 = () => document.body;
const remotePg = new Set(), everything = () => (camp().pages || []).length >= 8 && (camp().acted || []).length >= BLD.built.length;
function playEnding(r) { if (camp().end || cineOn) return; cine(r === 'A' ? ENDA : r === 'C' ? ENDC : ENDB, () => { camp().end = r; persist(); credits(r); shriek2(); }); }
function finale() {
  if (cineOn) return; const ch = [['ПЕРЕДАТЬ СИГНАЛ', 'A'], ['СТЕРЕТЬ АРХИВ', 'B']]; if (everything()) ch.push(['ОСТАТЬСЯ НА СВЯЗИ', 'C']);
  cine([{ v: 'st8', t: STORY[8], o: { bunker: 1, glitch: 1, pulse: 3 }, choice: ch }], r => { r = r || 'A'; if (window.__mp) window.__mp.end(r); playEnding(r); });
}
function chapter(n) { camp().ch = n; persist(); cine(CH[n], null); }
// ---------- звуки ----------
function tone(f0, f1, dur, vol, type, vib) { const a = A(), t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.04; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); } g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur); }
function hiss(lo, hi, dur, vol) { const a = A(), n = a.sampleRate * dur, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(lo, t); f.frequency.exponentialRampToValueAtTime(hi, t + dur); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(a.destination); s.start(t); }
const thump = v => { tone(60, 40, 0.18, 0.5 * v); setTimeout(() => tone(52, 36, 0.22, 0.38 * v), 170); };
function shriek2() { tone(90, 50, 2.5, 0.12, 'sine', 3); }
const SFX = [() => hiss(200, 900, 3.2, 0.12), () => tone(80, 55, 1.6, 0.08, 'sawtooth', 7), () => tone(380, 210, 3, 0.05, 'sine', 5), () => { [880, 1180, 660].forEach((f, i) => setTimeout(() => tone(f, f, 0.12, 0.05, 'square'), i * 160)); }, () => { tone(140, 90, 0.4, 0.12, 'square'); hiss(1500, 300, 0.4, 0.1); }, () => hiss(3000, 6000, 1.6, 0.05), () => { for (let i = 0; i < 3; i++) setTimeout(() => tone(150, 70, 0.1, 0.15, 'triangle'), i * 420); }];
// ---------- интеграция ----------
let sc = 40, hud, amb = 25, mc = 12, hb = 0;
const tk = GFX.tick; GFX.tick = function (dt, tt, gh, e) {
  tk.apply(this, arguments); if (!started || cineOn) return; sc -= dt;
  if (!hud) hud = el('div', 'position:fixed;top:4px;left:12px;z-index:5;pointer-events:none;color:#9fd;font:11px monospace;max-width:29%;text-shadow:0 0 3px #000', document.body);
  const C = camp(), day = (save.quota && save.quota.day) || 1;
  const pg = (C.pages || []).length, bun = BLD.built.find(x => x.name === 'БУНКЕР-АРХИВ'); C.acted = C.acted || [];
  for (const b of BLD.built) if (b.on && !C.acted.includes(b.n)) { C.acted.push(b.n); persist(); }
  const S = pg + C.acted.length, goal = Math.max(day - 1, S >= 13 ? 4 : S >= 9 ? 3 : S >= 5 ? 2 : S >= 2 ? 1 : 0, pg >= 4 && bun && bun.on ? 4 : 0);
  if (goal > C.ch && C.ch < 4) chapter(Math.min(4, C.ch + 1));
  C.f = C.f || {}; if (!C.end) {
    if (pg >= 4 && !C.f.code) { C.f.code = 1; toast('Центр: кода из дневника достаточно. Бункер-архив ждёт.', 5000); }
    if (everything() && C.ch >= 4 && !C.f.all) { C.f.all = 1; toast('Центр: все объекты запущены, все страницы собраны. Остался последний сигнал.', 6000); }
  }
  let goalTxt = OBJ[C.ch];
  if (C.ch >= 4 && bun) goalTxt = pg < 4 ? 'Найди ещё страницы дневника для кода бункера: ' + pg + '/4.' : !bun.on ? 'Включи рубильник в БУНКЕРЕ-АРХИВЕ.' : 'Всё готово. Иди в БУНКЕР-АРХИВ и передай последний сигнал.';
  else if (C.ch >= 1) goalTxt += ' Зданий запущено: ' + C.acted.length + '/' + BLD.built.length + '.';
  let arrow = ''; if (C.ch >= 4 && bun && pg >= 4) { const rel = Math.atan2(P.x - bun.x, P.z - bun.z) - yaw; arrow = '\n' + '↑↖←↙↓↘→↗'[((Math.round(rel / 0.7854) % 8) + 8) % 8] + ' БУНКЕР-АРХИВ ' + Math.round(Math.hypot(P.x - bun.x, P.z - bun.z)) + ' м'; }
  hud.textContent = C.end ? '' : 'ЦЕЛЬ: ' + goalTxt + (C.ch >= 1 ? '\nСтраницы дневника: ' + pg + '/8' : '') + arrow;
  if ((amb -= dt) <= 0) { amb = rnd2(18, 45); sc -= amb < 0 ? 0 : 0; if (e.night) { if (Math.random() < 0.3 && sc <= 0) { scream(rnd2(0.4, 1)); sc = 100; } else SFX[Math.random() * SFX.length | 0](); } }
};
function readPage(n) {
  const C = camp(); C.pages = C.pages || []; remotePg.delete(n); if (!C.pages.includes(n)) { C.pages.push(n); if (window.__mp) window.__mp.page(n); } persist();
  const o = el('div', 'position:fixed;inset:0;z-index:70;background:#000c;display:flex;align-items:center;justify-content:center', document.body), p = el('div', 'max-width:80%;padding:22px 26px;background:#cbbf9a;color:#2a1c10;font:17px Georgia,serif;transform:rotate(-1.2deg);box-shadow:0 0 30px #000;line-height:1.5', o); el('div', 'font:12px monospace;opacity:.6;margin-bottom:8px', p, 'ДНЕВНИК КОВАЛЁВА · страница ' + (n + 1) + ' · найдено ' + C.pages.length + '/8');
  const tx = el('div', '', p); let i = 0; const ty = () => { if (!o.isConnected) return; tx.textContent = DIARY[n].slice(0, ++i); if (i < DIARY[n].length) setTimeout(ty, 28); }; ty();
  const au = new Audio('voice/dp' + n + '.mp3'); au.play().catch(() => {}); const bt = el('button', 'display:block;margin:14px auto 0', p, 'ЗАКРЫТЬ'); bt.className = 'pbtn small'; bt.onclick = () => { au.pause(); o.remove(); };
}
function scream(v) {
  const a = A(), t = a.currentTime, out = a.createGain(), pn = a.createStereoPanner ? a.createStereoPanner() : null; out.gain.value = 0.25 * v; if (pn) { pn.pan.value = Math.random() * 2 - 1; out.connect(pn).connect(a.destination); } else out.connect(a.destination);
  const dur = 2.6, ws = a.createWaveShaper(); ws.curve = new Float32Array(256).map((_, i) => Math.tanh((i / 128 - 1) * 4)); ws.connect(out);
  const fl = [800, 1600, 2900].map((fq, i) => { const b = a.createBiquadFilter(), gn = a.createGain(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = 6; gn.gain.value = [1, 0.6, 0.3][i]; b.connect(gn).connect(ws); return b; });
  for (const m of [1, 1.5, 0.5]) { const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), gn = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(380 * m, t); o.frequency.linearRampToValueAtTime(980 * m, t + 0.5); o.frequency.linearRampToValueAtTime(700 * m, t + 1.4); o.frequency.linearRampToValueAtTime(1150 * m, t + 1.9); o.frequency.exponentialRampToValueAtTime(200 * m, t + dur); l.frequency.value = 9; lg.gain.value = 40 * m; l.connect(lg).connect(o.frequency); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.5, t + 0.12); gn.gain.setValueAtTime(0.5, t + 1.9); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(gn); fl.forEach(b => gn.connect(b)); o.start(t); l.start(t); o.stop(t + dur); l.stop(t + dur); }
  setTimeout(() => hiss(300, 1200, 1.2, 0.18 * v), 1700); for (let i = 0; i < 5; i++) setTimeout(() => hiss(150, 600, 0.15, 0.22 * v), 1900 + i * 170);
}
const n0 = EXTRA.near; EXTRA.near = p => {
  for (const b of BLD.built) if (Math.hypot(p.x - b.diary.x, p.z - b.diary.z) < 1.2 && (!(camp().pages || []).includes(b.n) || remotePg.has(b.n))) return { label: () => 'прочитать страницу дневника', use: () => readPage(b.n) };
  if (camp().ch >= 4 && !camp().end) { const b = BLD.built.find(x => x.name === 'БУНКЕР-АРХИВ'); if (b && b.on && Math.hypot(p.x - b.pc.x, p.z - b.pc.z) < 1.4) return { label: () => 'ПЕРЕДАТЬ ПОСЛЕДНИЙ СИГНАЛ', use: () => (camp().pages || []).length >= 4 ? finale() : toast('Нет кода доступа: найди страницы дневника (' + (camp().pages || []).length + '/4)', 4000) }; }
  return n0 ? n0(p) : null;
};
const u1 = updateEntity; updateEntity = function (dt, m, s) {
  u1(dt, m, s); mc -= dt; hb -= dt; if (!ent || dead || ent.gone || cineOn) return;
  const d = Math.hypot(P.x - ent.g.position.x, P.z - ent.g.position.z);
  if (d < 26 && hb <= 0) { thump(1 - d / 26); hb = 1.0 - 0.6 * (1 - d / 26); }
  if (mc <= 0 && d < 38 && !hid) { mc = ent.state === 'chase' ? rnd2(7, 12) : rnd2(16, 36); VOICE.play('mon' + (Math.random() * 32 | 0), Math.min(1, 1.1 - d / 45)); }
};
// ---------- титульный экран ----------
const title = el('div', 'position:fixed;inset:0;z-index:89;background:#000', document.body), tc = el('canvas', 'width:100%;height:100%', title), g2 = tc.getContext('2d'), bx = el('div', 'position:absolute;left:0;right:0;bottom:8%;text-align:center', title); tc.width = 640; tc.height = 360;
let tt0 = 0, tOn = true; const tdraw = () => { if (!tOn) return; tt0 += 1 / 60; scene(g2, tt0 % 40, { tower: 1, moon: 1, rain: 1, pulse: 1.5, cabin: 1, glitch: Math.sin(tt0 * 1.7) > 0.96 }); g2.font = 'bold 54px monospace'; g2.textAlign = 'center'; const j = Math.sin(tt0 * 31) > 0.97 ? 4 : 0; g2.fillStyle = 'rgba(255,40,60,.5)'; g2.fillText('SIGNAL VOID', 320 + j + 2, 112); g2.fillStyle = '#c8ffe0'; g2.fillText('SIGNAL VOID', 320 - j, 110); g2.font = '14px monospace'; g2.fillStyle = '#6a9'; g2.fillText('ПОСЛЕДНИЙ ОПЕРАТОР РАДИОСТАНЦИИ', 320, 140); requestAnimationFrame(tdraw); }; tdraw();
window.__story = { camp, playEnding, remotePg, toast0: null }; window.__story.addPage = (n, who) => { const C = camp(); C.pages = C.pages || []; if (!C.pages.includes(n)) { C.pages.push(n); remotePg.add(n); persist(); toast('Игрок ' + who + ' нашёл страницу дневника (' + C.pages.length + '/8). Её можно прочитать самому.', 5000); } };
const startGame = $('startBtn').onclick, go = fresh => {
  if (fresh && (camp().pro || camp().ch > 0)) $('resetBtn').onclick(); const begin = () => { tOn = false; title.remove(); startGame(); };
  if (!camp().pro) { tOn = false; title.remove(); cine(PRO, () => { camp().pro = true; persist(); startGame(); }); } else begin();
};
const b1 = el('button', 'margin:0 8px', bx, 'НОВАЯ ИГРА'); b1.className = 'pbtn'; b1.onclick = () => go(true);
const b3 = el('button', 'margin:0 8px', bx, 'СОВМЕСТНАЯ ИГРА'); b3.className = 'pbtn'; b3.onclick = () => window.__mp && window.__mp.lobby(() => go(false));
if (camp().pro) { const b2 = el('button', 'margin:0 8px', bx, 'ПРОДОЛЖИТЬ'); b2.className = 'pbtn'; b2.onclick = () => go(false); }
if (camp().end) el('div', 'color:#6a9;font:12px monospace;margin-top:8px', bx, 'Пройдено: концовка ' + camp().end);
})();

// ---------- интернет-магазин и дрон-доставка ----------
const PAD = { x: -2.5, z: 8.2 }, DRONE_NOISE = [22, 16];
const GOODS = [
  { k: 'cell', n: 'Батарея для фонаря', d: 'Полный заряд фонаря', price: 25, use: () => { battery = maxBatt(); toast('🔋 Фонарь заряжен'); } },
  { k: 'tea', n: 'Термос с чаем', d: 'Силы восстановлены, страх отпускает', price: 20, use: () => { stamina = maxStam(); fear = 0; fearBoost = 0; toast('☕ Силы восстановлены'); } },
  { k: 'boost', n: 'Антенный бустер', d: '+2 сигнала в эфир', price: 30, use: () => { for (let i = 0; i < 2; i++) if (sigs.length < 4) addSig(); toast('📡 Новые сигналы в эфире'); } },
  { k: 'fix', n: 'Ремкомплект двери', d: 'Чинит дверь и восстанавливает прочность', price: 30, use: () => { if (door.state === 'broken') setDoorState('closed'); door.hp = doorMaxHP(); toast('🔧 Дверь починена'); } }
];
const nodeOf = k => { for (const b of TREE) for (const n of b.nodes) if (n.k === k) return n; return null; };
const itemOf = p => p.kind === 'up' ? nodeOf(p.k) : p.kind === 'furn' ? (window.HOME && HOME.item(p.k)) : p.kind === 'mat' ? (window.BUILD && BUILD.item(p.k)) : GOODS.find(g => g.k === p.k);
const pend = k => save.orders.some(o => o.kind === 'up' && o.k === k) || save.parcels.some(o => o.kind === 'up' && o.k === k);
const mmss = s => { const r = Math.max(0, Math.ceil(s)); return Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); };
function ordHtml() {
  const o = save.orders, p = save.parcels; if (!o.length && !p.length) return 'Заказов нет. Дрон доставит покупку на площадку у дома.';
  return o.map(x => '📦 ' + itemOf(x).n + ' — ' + (x.fly ? 'дрон над двором' : 'прибытие ≈ ' + mmss(x.eta + 12))).concat(p.length ? ['✔ Ждут у дома: ' + p.length] : []).join('<br>');
}
function placeOrder(kind, k, price) {
  if (save.orders.length + save.parcels.length >= 6) { toast('Слишком много заказов. Забери посылки у дома.'); return; }
  if (kind === 'up') { const n = nodeOf(k); if (!n || pend(k) || upl(k) >= n.max) return; }
  if (save.credits < price) { toast('Не хватает монет'); return; }
  save.credits -= price; save.orders.push({ id: ++save.ordN, kind, k, eta: Math.max(12, (kind === 'up' ? 75 : 45) - 15 * upl('dspeed')) });
  persist(); beep(700, 0.15, 0.1); renderAll(); toast('🛒 Заказ принят. Дрон доставит покупку к дому.', 3500);
}
for (const o of save.orders) o.fly = false;

// модели
const dM = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.6, emissive: e || 0 });
function makeParcel(kind) {
  const g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: kind === 'up' ? 0x3a5a7a : 0x9b7b4a, roughness: 0.85 }));
  box.position.y = 0.2; box.castShadow = true; g.add(box);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: 0x222222 })); tape.position.y = 0.41; g.add(tape);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x44ffaa })); led.position.set(0.18, 0.45, 0.18); g.add(led); g.userData.led = led;
  return g;
}
const drone = { g: new THREE.Group(), ph: null, t: 0, ord: null, dir: { x: 1, z: 0 }, snd: 0 };
{
  const g = drone.g, rot = [];
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.7), dM(0x2a2e33)); body.castShadow = true; g.add(body);
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.09), dM(0x15181b)); arm.rotation.y = a; g.add(arm); }
  for (const [x, z] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.012, 16), new THREE.MeshBasicMaterial({ color: 0x889999, transparent: true, opacity: 0.35, depthWrite: false })); r.position.set(x, 0.1, z); g.add(r); rot.push(r); }
  const lr = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 })); lr.position.set(0, 0, 0.38); g.add(lr);
  const lg = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x22ff66 })); lg.position.set(0, 0, -0.38); g.add(lg);
  const hang = new THREE.Group(), cab = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), dM(0x111111)); cab.position.y = -0.7; hang.add(cab);
  const pk = makeParcel('up'); pk.position.y = -1.8; hang.add(pk); g.add(hang);
  Object.assign(drone, { rot, lr, lg, hang, pk }); g.visible = false; scene.add(g);
}
const pad = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 28), new THREE.MeshBasicMaterial({ color: 0x2288ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
pad.rotation.x = -Math.PI / 2; pad.position.set(PAD.x, GFX.ground(PAD.x, PAD.z) + 0.04, PAD.z); scene.add(pad);

// посылки: физические предметы
const pmesh = []; let pSig = '', carryP = null; const _dv = new THREE.Vector3();
const POFF = [[0, 0], [0.75, 0.2], [-0.75, 0.2], [0.3, -0.75], [-0.3, -0.75], [1.25, -0.5]];
const SPOTS = {
  term: { n: 'терминал', at: () => nearTerm() },
  bench: { n: 'верстак у сарая', at: () => nearShed() },
  door: { n: 'дверь дома', at: () => nearDoor() },
  hatch: { n: 'люк в полу', at: () => Math.hypot(P.x + 3.0, P.z + 0.8) < 1.7 },
  win: { n: 'окно дома', at: () => GFX.windows.some(w => Math.hypot(P.x - w.inn.x, P.z - w.inn.z) < 2.2) }
};
const SPOT_OF = { gain: 'term', cores: 'term', buf: 'term', autof: 'term', analyzer: 'term', dspeed: 'term', stam: 'bench', batt: 'bench', shoes: 'bench', light2: 'bench', motion: 'bench', lock: 'door', door: 'door', alarm: 'door', boards: 'win', bunker: 'hatch' };
const spotOf = m => SPOTS[SPOT_OF[m.p.k]] || SPOTS.term;
const atSpot = m => m.p.kind === 'up' && spotOf(m).at();
function addPMesh(p, fallY) {
  const g = makeParcel(p.kind), gy = GFX.ground(p.x, p.z), it = itemOf(p);
  g.position.set(p.x, fallY === undefined ? gy : fallY, p.z); g.rotation.y = p.ry || 0; scene.add(g);
  const m = { id: p.id, p, g, x: p.x, y: g.position.y, z: p.z, vx: 0, vy: 0, vz: 0, name: it ? it.n : 'посылка', held: false, rest: fallY === undefined };
  pmesh.push(m); return m;
}
function syncParcels() {
  const sg = save.parcels.map(p => p.id).join(','); if (sg === pSig) return; pSig = sg;
  for (let i = pmesh.length - 1; i >= 0; i--) if (!save.parcels.some(p => p.id === pmesh[i].id)) { scene.remove(pmesh[i].g); if (carryP === pmesh[i]) carryP = null; pmesh.splice(i, 1); }
  save.parcels.forEach((p, i) => { if (!pmesh.some(m => m.id === p.id)) { if (p.x === undefined) { const o = POFF[i % 6]; p.x = PAD.x + o[0]; p.z = PAD.z + o[1]; } addPMesh(p); } });
}
function nearParcel() { if (carryP) return null; let b = null, bd = 2.4; for (const m of pmesh) { if (m.held || !m.rest) continue; const d = Math.hypot(P.x - m.x, P.z - m.z); if (d < bd) { bd = d; b = m; } } return b; }
function parcelHint() {
  if (hid || dead) return null; if (carryP) return 'ДЕЙСТВИЕ: поставить посылку (нести: ' + spotOf(carryP).n + ')';
  const m = nearParcel(); if (!m) return null; return m.p.kind === 'up' ? 'ДЕЙСТВИЕ: поднять — ' + m.name + ' (нести: ' + spotOf(m).n + ')' : 'ДЕЙСТВИЕ: открыть посылку (' + m.name + ')';
}
function parcelAct() {
  if (hid || dead) return false; if (carryP) { dropCarried(); return true; }
  const m = nearParcel(); if (!m) return false;
  if (m.p.kind === 'up') { if (carry) { toast('Руки заняты'); return true; } m.held = true; m.rest = false; carryP = m; beep(500, 0.1, 0.1); noiseEvent(P.x, P.z, 4); toast('📦 ' + m.name + '. Неси к месту установки: ' + spotOf(m).n + '.', 4500); }
  else { const i = save.parcels.indexOf(m.p); if (i >= 0) save.parcels.splice(i, 1); scene.remove(m.g); pmesh.splice(pmesh.indexOf(m), 1); pSig = save.parcels.map(x => x.id).join(','); itemOf(m.p).use(); persist(); beep(700, 0.15, 0.1); noiseEvent(P.x, P.z, 6); }
  return true;
}
function dropCarried() {
  const m = carryP; if (!m) return; camera.getWorldDirection(_dv); const l = Math.hypot(_dv.x, _dv.z) || 1, hx = _dv.x / l, hz = _dv.z / l;
  m.held = false; carryP = null; m.x = P.x + hx * 0.8; m.z = P.z + hz * 0.8; m.y = P.y + 1.0; m.vx = hx * 2.5; m.vz = hz * 2.5; m.vy = 0.5; m.rest = false; beep(420, 0.08, 0.08);
}
function installCarried() {
  const m = carryP, p = m.p, it = itemOf(p), i = save.parcels.indexOf(p); if (i >= 0) save.parcels.splice(i, 1);
  scene.remove(m.g); pmesh.splice(pmesh.indexOf(m), 1); carryP = null; pSig = save.parcels.map(x => x.id).join(',');
  save.up[p.k] = upl(p.k) + 1; applyUpgrades(); persist(); beep(700, 0.15, 0.1); noiseBurst(1800, 4, 'bandpass', 0.25, 0.4, 0); noiseEvent(P.x, P.z, 10);
  toast('🔧 Установлено: ' + it.n + ' ур. ' + upl(p.k) + '. ' + it.d, 4500);
}
const GRAV = 14;
function stepBodies(dt) {
  if (carryP && (hid || dead)) dropCarried();
  if (carryP) { camera.getWorldDirection(_dv); const l = Math.hypot(_dv.x, _dv.z) || 1, m = carryP; m.x = camera.position.x + _dv.x / l * 0.85; m.z = camera.position.z + _dv.z / l * 0.85; m.y = camera.position.y - 0.62; m.g.position.set(m.x, m.y, m.z); m.g.rotation.set(0.15, Math.atan2(_dv.x, _dv.z), 0); }
  for (const m of pmesh) {
    if (m.held) continue;
    const pdx = m.x - P.x, pdz = m.z - P.z, pd = Math.hypot(pdx, pdz);
    if (pd < 0.85 && Math.abs(P.y + 0.8 - m.y) < 1.4) { const k = (0.85 - pd) * 9 + 1.5; m.vx = pdx / (pd || 1) * k; m.vz = pdz / (pd || 1) * k; m.rest = false; }
    if (!m.rest) {
      m.vy -= GRAV * dt; m.x += m.vx * dt; m.z += m.vz * dt; m.y += m.vy * dt;
      const q = { x: m.x, z: m.z }; collideAt(q, 0.3, true); if (q.x !== m.x || q.z !== m.z) { m.x = q.x; m.z = q.z; m.vx *= 0.3; m.vz *= 0.3; }
      const gy = GFX.ground(m.x, m.z);
      if (m.y <= gy) {
        const v = -m.vy; m.y = gy;
        if (v > 3) { noiseBurst(110 + 20 * v, 1, 'lowpass', 0.25, Math.min(0.8, 0.12 * v), panOf(m.x - P.x, m.z - P.z)); noiseEvent(m.x, m.z, clamp(v * 1.5, 4, DRONE_NOISE[1])); }
        m.vy = v > 3 ? v * 0.28 : 0; const f = Math.exp(-7 * dt); m.vx *= f; m.vz *= f;
        if (Math.hypot(m.vx, m.vz) < 0.06 && m.vy === 0) { m.vx = m.vz = 0; m.rest = true; m.p.x = m.x; m.p.z = m.z; m.p.ry = m.g.rotation.y; m.g.rotation.x = m.g.rotation.z = 0; persist(); }
      }
      m.g.rotation.y += Math.hypot(m.vx, m.vz) * dt * 0.7; m.g.rotation.x = m.rest ? 0 : clamp(m.vy * 0.04, -0.3, 0.3);
    }
    m.g.position.set(m.x, m.y, m.z); m.g.userData.led.visible = Math.sin(tt * 5 + m.id) > -0.2;
  }
}

// полёт дрона
function dispatch(o) {
  const a = rnd(0, 6.283), gy = GFX.ground(PAD.x, PAD.z); o.fly = true; drone.ord = o; drone.dir = { x: Math.cos(a), z: Math.sin(a) }; drone.ph = 'in'; drone.t = 0;
  drone.g.position.set(PAD.x + drone.dir.x * 140, gy + 45, PAD.z + drone.dir.z * 140); drone.g.visible = true; drone.hang.visible = true;
  drone.hang.remove(drone.pk); drone.pk = makeParcel(o.kind); drone.pk.position.y = -1.8; drone.hang.add(drone.pk);
}
function droneStep(dt) {
  if (!started) return;
  let tick = false;
  for (const o of save.orders) if (!o.fly && o.eta > 0) { o.eta -= dt; tick = true; }
  if (tick) { drone.sv = (drone.sv || 0) - dt; if (drone.sv <= 0) { drone.sv = 5; persist(); } }
  if (!drone.ph) { const o = save.orders.find(x => !x.fly && x.eta <= 0); if (o) dispatch(o); }
  syncParcels(); stepBodies(dt);
  pad.material.opacity = 0.35 + 0.3 * Math.sin(tt * 2.2);
  const g = drone.g; if (!drone.ph) return;
  drone.t += dt; const gy = GFX.ground(PAD.x, PAD.z);
  for (const r of drone.rot) r.rotation.y += dt * 60;
  drone.lr.visible = Math.sin(tt * 6) > 0; drone.lg.visible = Math.sin(tt * 6 + 3) > 0;
  const ph = drone.ph;
  if (ph === 'in') {
    const dx = PAD.x - g.position.x, dz = PAD.z - g.position.z, dy = gy + 7 - g.position.y, d = Math.hypot(dx, dy, dz), k = Math.min(1, 16 * dt / d);
    g.position.x += dx * k; g.position.y += dy * k; g.position.z += dz * k; g.rotation.y = Math.atan2(dx, dz); g.rotation.x = 0.12;
    if (d < 0.8) { drone.ph = 'lower'; drone.t = 0; noiseEvent(PAD.x, PAD.z, DRONE_NOISE[0]); }
  } else if (ph === 'lower') {
    g.rotation.x *= 0.9; g.position.y = Math.max(gy + 3.1, g.position.y - 2.4 * dt); if (g.position.y <= gy + 3.1) { drone.ph = 'drop'; drone.t = 0; }
  } else if (ph === 'drop') {
    if (drone.t > 0.8) {
      const o = drone.ord, i = save.parcels.length, off = POFF[i % 6], p = { id: o.id, kind: o.kind, k: o.k, x: PAD.x + off[0], z: PAD.z + off[1] };
      save.orders.splice(save.orders.indexOf(o), 1); save.parcels.push(p); drone.hang.visible = false;
      const m = addPMesh(p, g.position.y - 1.8); m.vx = rnd(-0.6, 0.6); m.vz = rnd(-0.6, 0.6); pSig = save.parcels.map(x => x.id).join(',');
      persist(); beep(880, 0.12, 0.1); setTimeout(() => beep(1100, 0.12, 0.1), 160); toast('🚁 Дрон доставил: ' + itemOf(p).n + '. Посылка лежит у дома.', 4500);
      drone.ph = 'out'; drone.t = 0;
    }
  } else if (ph === 'out') {
    g.position.x += drone.dir.x * 14 * dt; g.position.z += drone.dir.z * 14 * dt; g.position.y += 6 * dt; g.rotation.y = Math.atan2(drone.dir.x, drone.dir.z); g.rotation.x = 0.15;
    if (drone.t > 9) { g.visible = false; drone.ph = null; }
  }
  const sw = (ph === 'in' || ph === 'out') ? 0.22 : 0.07; drone.hang.rotation.x = -g.rotation.x + Math.sin(tt * 2.1) * sw * 0.5; drone.hang.rotation.z = Math.sin(tt * 1.7) * sw;
  drone.snd -= dt; if (drone.snd <= 0 && g.visible) {
    drone.snd = 0.1; const dd = Math.hypot(g.position.x - P.x, g.position.y - P.y, g.position.z - P.z), v = clamp(0.45 * (1 - dd / 110), 0, 0.45) * (insideCab(P.x, P.z) ? 0.5 : 1);
    if (v > 0.01) { noiseBurst(240 + 30 * Math.sin(tt * 40), 3, 'bandpass', 0.12, v, panOf(g.position.x - P.x, g.position.z - P.z)); beep(120, 0.1, v * 0.35); }
  }
}
let ordT = 0;
const _update = update;
update = function (dt) { _update(dt); droneStep(dt); ordT -= dt; if (ordT <= 0) { ordT = 0.5; if (termOpen && view === 'shop') { const ob = $('ordBox'); if (ob) ob.innerHTML = ordHtml(); } } };
Object.assign(window.__sv, { order: placeOrder, drone, pmesh, orders: () => save.orders, parcels: () => save.parcels, parcelAct, nearParcel, installCarried, atSpot, carried: () => carryP, PAD });

// ---------- совместная игра (WebRTC через PeerJS, код из 6 цифр) ----------
const MP = { on: false, role: null, peer: null, conns: new Map(), me: 1, code: '', rem: new Map(), stash: null, sendT: 0, syncT: 0, pollT: 0, hudT: 0, lastOn: null, lastUsed: new Set(), noiseT: 0 };
const PHR = ['Сюда!', 'Помоги!', 'Иду к тебе', 'Тихо…', 'Нашёл страницу', 'Всё чисто'], JACK = [0x3a6ea5, 0xa5503a, 0x4aa56a, 0xa59a3a];
const mk = (tag, css, par, txt) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; if (par) par.appendChild(e); return e; };
const _persist = persist;
persist = function () {
  if (MP.on && MP.stash) { const c = save.camp, q = save.quota; save.camp = MP.stash.camp; save.quota = MP.stash.quota; try { _persist(); } finally { save.camp = c; save.quota = q; } } else _persist();
};
function makeAvatar(id) {
  const g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), u = g.userData;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.7, 0.26), m(JACK[(id - 1) % 4])); body.position.y = 1.1; g.add(body);
  u.legs = [-1, 1].map(s => { const l = new THREE.Group(), lm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.75, 0.2), m(0x222831)); lm.position.y = -0.37; l.add(lm); l.position.set(s * 0.12, 0.75, 0); g.add(l); return l; });
  u.head = new THREE.Group(); u.head.position.y = 1.62; g.add(u.head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 9), m(0xc9a384)); u.head.add(hd);
  const vz = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05), m(0x111111)); vz.position.set(0, 0.02, 0.14); u.head.add(vz);
  u.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff3c0 })); u.lamp.position.set(0.14, -0.02, 0.15); u.head.add(u.lamp);
  u.beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  u.beam.rotation.x = -Math.PI / 2; u.beam.position.set(0.14, -0.02, 4.6); u.head.add(u.beam);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const cx = cv.getContext('2d'); cx.font = 'bold 34px monospace'; cx.textAlign = 'center'; cx.fillStyle = '#000a'; cx.fillRect(0, 8, 256, 48); cx.fillStyle = '#9fd'; cx.fillText('Игрок ' + id, 128, 44);
  u.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false })); u.label.scale.set(1.4, 0.35, 1); u.label.position.y = 2.15; u.label.renderOrder = 10; g.add(u.label);
  scene.add(g); return g;
}
function addRemote(id) { if (id === MP.me || MP.rem.has(id)) return; MP.rem.set(id, { id, g: makeAvatar(id), x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, yaw: 0, tyaw: 0, pitch: 0, fl: 0, hid: 0, dead: 0, spd: 0, ph: 0, seen: false, st: 0 }); }
function delRemote(id) { const r = MP.rem.get(id); if (r) { scene.remove(r.g); MP.rem.delete(id); } }
function relay(m, except) { MP.conns.forEach(c => { if (c !== except && c.open) c.send(m); }); }
function netSend(m) { if (!MP.on) return; if (MP.role === 'host') relay(m); else { const c = MP.conns.get(1); if (c && c.open) c.send(m); } }
function setBld(n, on) { const b = BLD.built.find(x => x.n === n); if (!b || b.on === on) return; b.on = on; b.bulb.material = on ? b.glow : b.trim; b.lever.rotation.z = on ? 0.9 : 0; if (MP.lastOn) MP.lastOn[BLD.built.indexOf(b)] = on; }
const needQ = d => window.QUOTA ? QUOTA.base(d) : 100 + 60 * (d - 1) + 10 * Math.max(0, d - 4);
function onMsg(m, from) {
  const who = m.id || m.from;
  switch (m.t) {
    case 'p': { const r = MP.rem.get(m.id); if (!r) break; const now = performance.now(), dt = Math.max(0.05, (now - r.st) / 1000); if (r.seen) r.spd = Math.hypot(m.x - r.tx, m.z - r.tz) / dt; r.st = now; r.tx = m.x; r.ty = m.y; r.tz = m.z; r.tyaw = m.r; r.pitch = m.a; r.fl = m.f; r.hid = m.h; r.dead = m.d; if (!r.seen) { r.seen = true; r.x = m.x; r.y = m.y; r.z = m.z; r.yaw = m.r; } break; }
    case 'c': toast('Игрок ' + m.id + ': ' + (PHR[m.s] || '…'), 3000); beep(660, 0.08, 0.05); break;
    case 'pg': if (window.__story) window.__story.addPage(m.n, m.id); break;
    case 'bon': setBld(m.n, m.on); break;
    case 'use': for (const k of m.ks) { BLD.used.add(k); MP.lastUsed.add(k); } break;
    case 'inc': { const Q = save.quota || (save.quota = { day: 1, got: 0, fails: 0 }), was = Q.got; Q.got += m.v; if (was < needQ(Q.day) && Q.got >= needQ(Q.day)) toast('✔ Квота дня выполнена', 3500); break; }
    case 'dead': { const r = MP.rem.get(m.id); const dx = r ? r.x - P.x : 0, dz = r ? r.z - P.z : 1; noiseBurst(700, 3, 'bandpass', 1.4, 0.25, panOf(dx, dz)); fearBoost = Math.max(fearBoost, 0.25); toast('Где-то далеко кричит Игрок ' + m.id + '.', 3500); break; }
    case 'end': if (window.__story) window.__story.playEnding(m.r); break;
    case 'time': gh = m.g; break;
    case 'q': { const Q = save.quota || (save.quota = { day: 1, got: 0, fails: 0 }); Q.day = m.day; Q.got = m.got; Q.fails = m.fails; break; }
    case 'join': addRemote(m.id); toast('Игрок ' + m.id + ' в игре', 3000); break;
    case 'leave': delRemote(m.id); toast('Игрок ' + m.id + ' вышел', 3000); break;
    default: if (window.MPX && MPX.h[m.t]) MPX.h[m.t](m, who);
  }
  if (MP.role === 'host' && (['p', 'c', 'pg', 'bon', 'use', 'inc', 'dead', 'end'].includes(m.t) || (window.MPX && MPX.h[m.t] && !MPX.hostOnly[m.t]))) relay(m, from);
}
function leave(msg) {
  const was = MP.on; try { MP.conns.forEach(c => c.close()); if (MP.peer) MP.peer.destroy(); } catch (e) {}
  MP.conns.clear(); MP.peer = null; for (const id of [...MP.rem.keys()]) delRemote(id);
  if (MP.stash) { const end = save.camp && save.camp.end; save.camp = MP.stash.camp; save.quota = MP.stash.quota; if (end && save.camp) save.camp.end = end; MP.stash = null; }
  if (window.MPX) for (const f of MPX.leaveH) { try { f(); } catch (e) {} } MP.on = false; MP.role = null; MP.lastOn = null; if (MP.hudEl) MP.hudEl.style.display = 'none'; if (MP.chatB) MP.chatB.style.display = 'none'; if (was && msg) toast(msg, 5000);
}
function mpUi() {
  if (!MP.hudEl) {
    MP.hudEl = mk('div', 'position:fixed;top:4px;right:8px;z-index:6;color:#9fd;font:11px monospace;text-shadow:0 0 3px #000;pointer-events:none', document.body);
    MP.chatB = mk('button', 'position:fixed;top:30px;right:8px;z-index:6;font-size:18px;padding:2px 8px', document.body, '💬'); MP.chatB.className = 'pbtn small';
    MP.chatM = mk('div', 'position:fixed;top:64px;right:8px;z-index:7;display:none;flex-direction:column;gap:4px', document.body);
    PHR.forEach((p, i) => { const b = mk('button', '', MP.chatM, p); b.className = 'pbtn small'; b.onclick = () => { netSend({ t: 'c', id: MP.me, s: i }); toast('Ты: ' + p, 2000); MP.chatM.style.display = 'none'; }; });
    MP.chatB.onclick = () => { MP.chatM.style.display = MP.chatM.style.display === 'none' ? 'flex' : 'none'; };
  }
  MP.hudEl.style.display = 'block'; MP.chatB.style.display = 'block'; MP.chatM.style.display = 'none';
}
function snapshot() { const xx = {}; if (window.MPX) for (const k in MPX.snap) { try { xx[k] = MPX.snap[k](); } catch (e) {} } return { x: xx, camp: save.camp || { ch: 0, end: null, pro: true, pages: [] }, quota: save.quota || { day: 1, got: 0, fails: 0 }, on: BLD.built.map(b => !!b.on), used: [...BLD.used], gh }; }
function applyWelcome(w) {
  MP.stash = { camp: save.camp, quota: save.quota }; save.camp = Object.assign({ ch: 0, end: null, pages: [], acted: [] }, JSON.parse(JSON.stringify(w.camp)), { pro: true }); save.quota = Object.assign({ day: 1, got: 0, fails: 0 }, w.quota);
  if (w.x && window.MPX) for (const k in MPX.apply) { try { MPX.apply[k](w.x[k]); } catch (e) {} } BLD.built.forEach((b, i) => setBld(b.n, !!w.on[i])); BLD.used.clear(); w.used.forEach(k => BLD.used.add(k)); gh = w.gh; MP.lastUsed = new Set(BLD.used); MP.lastOn = BLD.built.map(b => !!b.on);
}
function wire(c, hostSide) {
  c.on('data', m => { if (hostSide) { if (m.t === 'hi') return; m.id = c.pid; } onMsg(m, c); });
  c.on('close', () => { if (hostSide) { MP.conns.delete(c.pid); delRemote(c.pid); relay({ t: 'leave', id: c.pid }); toast('Игрок ' + c.pid + ' вышел', 3000); } else if (MP.on) leave('Связь с хостом потеряна. Дальше ты играешь один.'); });
}
const MP_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }];
const MP_SERVERS = window.MP_SERVERS || [{ host: '0.peerjs.com', port: 443, secure: true, path: '/', key: 'peerjs' }, {}];
const peerOpts = i => Object.assign({ debug: 0, config: { iceServers: MP_ICE } }, MP_SERVERS[i] || {}, window.MP_PEER_OPTS || {});
const NETMSG = e => 'Не удалось связаться с сервером комнат' + (e && e.type ? ' (' + e.type + ')' : '') + '. Попробуй ещё раз или смени сеть (Wi-Fi / мобильный интернет).';
function hostStart(ui, tries, si) {
  tries = tries || 0; si = si || 0;
  const code = String(100000 + Math.floor(Math.random() * 900000)); let done = false, failed = false, to = null;
  const peer = new Peer('svoid-' + code, peerOpts(si));
  const fail = e => { if (done || failed) return; failed = true; clearTimeout(to); try { peer.destroy(); } catch (_) {} if (e && e.type === 'unavailable-id' && tries < 5) return hostStart(ui, tries + 1, si); if (si + 1 < MP_SERVERS.length) return hostStart(ui, 0, si + 1); ui.fail(NETMSG(e)); };
  to = setTimeout(() => fail({ type: 'timeout' }), 12000);
  peer.on('open', () => { if (failed) return; done = true; clearTimeout(to); MP.peer = peer; MP.role = 'host'; MP.me = 1; MP.code = code; MP.on = true; MP.lastOn = BLD.built.map(b => !!b.on); MP.lastUsed = new Set(BLD.used); mpUi(); ui.hosted(code); });
  peer.on('error', e => { if (!done) fail(e); else toast('Сетевая ошибка: ' + e.type, 3000); });
  peer.on('disconnected', () => { if (done && !peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch (_) {} }, 1000); });
  peer.on('connection', c => {
    let id = 2; const used = new Set([...MP.conns.keys(), 1]); while (used.has(id) && id <= 4) id++;
    c.on('open', () => {
      if (id > 4) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
      c.pid = id; MP.conns.set(id, c); wire(c, true); addRemote(id);
      c.send({ t: 'welcome', id, ids: [1, ...[...MP.conns.keys()].filter(k => k !== id)], state: snapshot() });
      relay({ t: 'join', id }, c); toast('Игрок ' + id + ' присоединился', 3500);
    });
  });
}
function joinStart(code, ui) {
  if (!/^\d{6}$/.test(code)) return ui.fail('Введи 6 цифр.');
  let finished = false, si = 0, peer = null, to = null, noPeer = false, lastErr = null;
  const kill = () => { clearTimeout(to); try { peer && peer.destroy(); } catch (e) {} peer = null; };
  const bad = txt => { if (finished) return; finished = true; kill(); ui.fail(txt); };
  const next = () => { if (finished) return; kill(); if (++si < MP_SERVERS.length) attempt(); else bad(noPeer ? 'Игры с таким кодом нет.' : lastErr ? NETMSG(lastErr) : 'Не удалось подключиться. Проверь код.'); };
  function attempt() {
    to = setTimeout(next, 12000);
    const p = peer = new Peer(undefined, peerOpts(si));
    p.on('error', e => { if (finished || p !== peer) return; if (e.type === 'peer-unavailable') noPeer = true; else lastErr = e; next(); });
    p.on('open', () => {
      if (finished || p !== peer) return; clearTimeout(to);
      to = setTimeout(() => bad('Не удалось соединиться с хостом. Возможно, сеть блокирует прямую связь: попробуй другую сеть.'), 20000);
      const c = p.connect('svoid-' + code, { reliable: true });
      c.on('open', () => c.send({ t: 'hi' }));
      c.on('error', () => bad('Ошибка соединения с хостом.'));
      c.on('data', m => {
        if (m.t === 'full') return bad('В игре уже 4 игрока.');
        if (m.t === 'welcome') {
          if (finished) return; finished = true; clearTimeout(to); MP.peer = p; MP.role = 'client'; MP.me = m.id; MP.code = code; MP.on = true; MP.conns.set(1, c); c.pid = 1;
          applyWelcome(m.state); m.ids.forEach(addRemote); mpUi(); c.removeAllListeners('data'); wire(c, false); ui.joined(); return;
        }
      });
      c.on('close', () => bad('Хост закрыл игру.'));
    });
    p.on('disconnected', () => { if (finished && MP.on && MP.peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (_) {} }, 1000); });
  }
  attempt();
}
function lobby(startFn) {
  if (MP.on) { toast('Уже в совместной игре. Код: ' + MP.code, 3000); }
  const ov = mk('div', 'position:fixed;inset:0;z-index:95;background:#000d;color:#cfe;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font:16px monospace;text-align:center', document.body);
  mk('div', 'font-size:24px;letter-spacing:4px', ov, 'СОВМЕСТНАЯ ИГРА · до 4 игроков');
  const info = mk('div', 'min-height:44px;max-width:80%', ov, 'Нужен интернет. Мир у всех одинаковый, день и ночь общие, страницы дневника и квота общие.'), row = mk('div', '', ov), mkb = (t, f) => { const b = mk('button', 'margin:0 6px', row, t); b.className = 'pbtn'; b.onclick = f; return b; };
  const close = () => ov.remove(), ui = {
    fail: t => { info.textContent = t; row.innerHTML = ''; menu(); }, hosted: code => { info.innerHTML = ''; mk('div', 'font-size:40px;letter-spacing:10px;color:#fd8', info, code); mk('div', '', info, 'Назови этот код друзьям. Они смогут войти и во время игры.'); row.innerHTML = ''; mkb('ИГРАТЬ', () => { close(); startFn(); }); },
    joined: () => { close(); startFn(); }
  };
  function menu() {
    mkb('СОЗДАТЬ ИГРУ', () => { row.innerHTML = ''; info.textContent = 'Создаю комнату…'; hostStart(ui); });
    mkb('ВОЙТИ ПО КОДУ', () => { row.innerHTML = ''; info.innerHTML = ''; const inp = mk('input', 'font:28px monospace;width:9em;text-align:center;letter-spacing:6px', info); inp.type = 'tel'; inp.maxLength = 6; inp.placeholder = '000000'; row.innerHTML = ''; mkb('ПОДКЛЮЧИТЬСЯ', () => { row.innerHTML = ''; const code = inp.value.trim(); info.textContent = 'Подключаюсь…'; joinStart(code, ui); }); mkb('НАЗАД', () => { info.textContent = ''; row.innerHTML = ''; menu(); }); });
    mkb('НАЗАД', () => { if (MP.on && !started) leave(); close(); });
  }
  if (MP.on && MP.role === 'host') ui.hosted(MP.code); else menu();
}
const _die = die;
die = function () { const was = dead; _die.apply(this, arguments); if (!was && dead) netSend({ t: 'dead', id: MP.me }); };
function mpStep(dt) {
  if (!MP.on) return;
  if ((MP.sendT -= dt) <= 0 && started) { MP.sendT = 0.12; netSend({ t: 'p', id: MP.me, x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), r: +yaw.toFixed(2), a: +pitch.toFixed(2), f: flashOn ? 1 : 0, h: hid ? 1 : 0, d: dead ? 1 : 0 }); }
  const k = Math.min(1, dt * 10); MP.noiseT -= dt;
  for (const r of MP.rem.values()) {
    r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k; let dy = r.tyaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * k;
    const g = r.g, u = g.userData, dist = Math.hypot(r.x - P.x, r.z - P.z); g.position.set(r.x, r.y, r.z); g.rotation.y = r.yaw + Math.PI; u.head.rotation.x = -r.pitch;
    g.visible = r.seen && !r.hid && !r.dead; u.beam.visible = u.lamp.visible = !!r.fl; u.label.visible = dist < 70;
    const sp = Math.min(r.spd, 8); r.ph += sp * dt * 2.2; u.legs[0].rotation.x = Math.sin(r.ph) * 0.6 * Math.min(1, sp / 3); u.legs[1].rotation.x = -u.legs[0].rotation.x;
    if (g.visible && sp > 1.2 && dist < 22 && (r.stepT = (r.stepT || 0) - dt) <= 0) { r.stepT = sp > 4.5 ? 0.3 : 0.5; noiseBurst(170, 1, 'lowpass', 0.1, 0.07 * (1 - dist / 22), panOf(r.x - P.x, r.z - P.z)); }
    if (sp > 3.5 && r.seen && MP.noiseT <= 0) { MP.noiseT = 1.5; noiseEvent(r.x, r.z, 11); }
  }
  if ((MP.pollT -= dt) <= 0) {
    MP.pollT = 0.4; if (MP.lastOn) BLD.built.forEach((b, i) => { if (!!b.on !== MP.lastOn[i]) { MP.lastOn[i] = !!b.on; netSend({ t: 'bon', n: b.n, on: !!b.on }); } });
    const fresh = []; for (const kk of BLD.used) if (!MP.lastUsed.has(kk)) fresh.push(kk); if (BLD.used.size < MP.lastUsed.size) MP.lastUsed = new Set(BLD.used); else if (fresh.length) { fresh.forEach(kk => MP.lastUsed.add(kk)); netSend({ t: 'use', ks: fresh }); }
  }
  if (MP.role === 'host' && (MP.syncT -= dt) <= 0) { MP.syncT = 5; const Q = save.quota || { day: 1, got: 0, fails: 0 }; relay({ t: 'time', g: gh }); relay({ t: 'q', day: Q.day, got: Q.got, fails: Q.fails }); }
  if ((MP.hudT -= dt) <= 0 && MP.hudEl) { MP.hudT = 1; MP.hudEl.textContent = '👥 ' + (MP.rem.size + 1) + '/4 · код ' + MP.code + (MP.role === 'client' ? ' · гость' : ''); }
}
const _u2 = update; update = function (dt) { _u2(dt); mpStep(dt); };
window.MPX = { h: {}, hostOnly: { fv: 1 }, snap: {}, apply: {}, leaveH: [], send: m => netSend(m), on: () => MP.on, role: () => MP.role, me: () => MP.me };
window.__mp = { lobby, on: () => MP.on, role: () => MP.role, code: () => MP.code, rem: MP.rem, MP, leave, inc: v => { if (MP.on && v > 0) netSend({ t: 'inc', v }); }, page: n => netSend({ t: 'pg', n, id: MP.me }), end: r => netSend({ t: 'end', r, id: MP.me }), hostStart, joinStart };

if (window.ITEMS_INIT) ITEMS_INIT({ THREE, scene, GFX, EXTRA, BLD, P, save, persist, toast, beep, SHED, SAFE_R, ground: (x, z) => GFX.ground(x, z), surface: (x, z) => GFX.surface(x, z), noise: (x, z, r) => noiseEvent(x, z, r), day: () => (save.quota && save.quota.day) || 1, yaw: () => yaw, ent: () => ent, calm: () => { fear = 0; fearBoost = 0; }, batt: () => battery, setBatt: v => { battery = v; }, maxBatt, stam: () => stamina, setStam: v => { stamina = v; }, maxStam });
if (window.BUILD_INIT) BUILD_INIT({ THREE, scene, GFX, EXTRA, P, save, persist, toast, beep, noise: (x, z, r) => noiseEvent(x, z, r), busy: () => !!(hid || dead) });
if (window.HOME_INIT) HOME_INIT({ THREE, scene, GFX, EXTRA, P, save, persist, toast, beep, camera, noise: (x, z, r) => noiseEvent(x, z, r), noiseBurst, ground: (x, z) => GFX.ground(x, z), day: () => (save.quota && save.quota.day) || 1, calm: () => { fear = 0; fearBoost = 0; }, stam: () => stamina, setStam: v => { stamina = v; }, maxStam, setYaw: v => { yaw = v; }, busy: () => !!(hid || dead) });
if (window.HORROR_INIT) HORROR_INIT({ scene, camera, P, GFX, EXTRA, BLD, noiseBurst, beep, night: () => (E && E.night) || 0, inside: () => insideCab(P.x, P.z), busy: () => !!(hid || dead || !started), flash: () => flashOn, term: () => termOpen, bump: v => { fearBoost = Math.max(fearBoost, v); } });
if (window.SCARE) SCARE.warm();
if (window.QUOTA_INIT) QUOTA_INIT({ save, persist, toast, beep });
const _uE = updateEntity; updateEntity = function (dt, m, s) {
  if (ent && !dead) {
    const Qg = save.quota || { got: 0 }, nd0 = Math.max(1, window.QUOTA ? QUOTA.need() : 100), gr = Math.min(1, Math.max(0, (Qg.got - nd0) / nd0)), dayN = (save.quota && save.quota.day) || 1;
    ent.nf = (1 + Math.min(0.4, save.mon.nights * 0.03)) * (1 + 0.15 * gr) * (1 + Math.min(0.25, 0.03 * (dayN - 1)));
    if (window.MIND) { try { MIND.tick(dt, m, s); } catch (e) { console.error(e); } }
  }
  return _uE.apply(this, arguments);
};
if (window.MIND_INIT) MIND_INIT({ THREE, scene, camera, P, GFX, hgt, ent: () => ent, SHED, power: () => power, cutPower: () => startBlackout(), insideCab, hid: () => hid, night: () => (typeof E.night === 'number' ? E.night : (E.night ? 1 : 0)), dead: () => dead, fear: v => { fearBoost = Math.max(fearBoost, v); } });
if (false && window.BEASTS_INIT) BEASTS_INIT({ scene, camera, P, GFX, EXTRA, pan: (dx, dz) => panOf(dx, dz), noiseBurst, beep, noiseEvent: (x, z, r) => noiseEvent(x, z, r), noises: () => noises, tt: () => tt, night: () => (typeof E.night === 'number' ? E.night : (E.night ? 1 : 0)), insideCab, hgt, collide: (p, r) => collideAt(p, r, false), los: (a, b, c, d2) => losClear(a, b, c, d2), flash: () => flashOn, setFlash: v => { flashOn = v; if (!v) { spot.visible = false; beam.visible = false; } }, batt: () => battery, setBatt: v => { battery = v; }, stam: () => stamina, setStam: v => { stamina = v; }, power: () => power, startBlackout, nearFire, built: () => BLD.built, hid: () => !!hid, dead: () => dead, kill: () => { if (ent) { const h = ent.hunt; ent.hunt = true; die(); if (ent) ent.hunt = h; } else die(); }, screamer: (ms, v) => (window.SCARE ? SCARE.screamer(ms, v) : screamer(ms, v)), bump: v => { fearBoost = Math.max(fearBoost, v); }, main: () => ent, day: () => (save.quota && save.quota.day) || 1, greed: () => { const Qg = save.quota || { got: 0 }; return Math.min(1, Math.max(0, (Qg.got - need()) / Math.max(1, need()))); } });
if (window.SFX_INIT) SFX_INIT({ THREE, scene, camera, P, GFX, EXTRA, hgt, toast, night: () => (typeof E.night === 'number' ? E.night : (E.night ? 1 : 0)), fear: () => fear, inCab: insideCab, term: () => termOpen, hid: () => !!hid, dead: () => dead, started: () => started, main: () => ent, day: () => (save.quota && save.quota.day) || 1, bump: v => { fearBoost = Math.max(fearBoost, v); }, busy: () => !!(hid || dead || !started) });
if (window.TOWER_INIT) TOWER_INIT({ THREE, scene, GFX, EXTRA, P, toast, beep, noise: (x, z, r) => noiseEvent(x, z, r), busy: () => !!(hid || dead || !started), night: () => (E && E.night) || 0 });
if (window.DISHNET_INIT) DISHNET_INIT({ THREE, scene, GFX, EXTRA, P, getSave: () => save, persist, toast, beep, noise: (x, z, r) => noiseEvent(x, z, r), busy: () => !!(hid || dead || !started), started: () => started, night: () => (E && E.night) || 0 });
applyUpgrades(); setDoorState('open');
resize();
requestAnimationFrame(loop);
})();
