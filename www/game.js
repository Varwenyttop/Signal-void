(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
const defSave = () => ({ credits: 0, up: { gain: 0, stam: 0, batt: 0 }, decoded: 0, q: 3, qManual: false, v: 2 });
let save = defSave();
try { const s = JSON.parse(localStorage.getItem('sv_save') || 'null'); if (s && s.up) save = Object.assign(defSave(), s); if (!save.v || save.v < 2) { save.v = 2; if (!save.qManual) save.q = 3; } } catch (e) {}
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

// ---------- terminal ----------
const sigs = [], dec = []; let sigTimer = 4;
function addSig() {
  sigs.push({ f: rnd(60, 940), v: rnd(0.6, 2.2) * (Math.random() < 0.5 ? -1 : 1), life: rnd(90, 150), amp: rnd(0.45, 0.9), prog: 0, dt: 16 });
  beep(1200, 0.12, 0.08); setTimeout(() => beep(1500, 0.12, 0.08), 160); toast('📡 Новый сигнал в эфире!');
}
const sigWidth = () => 16 + save.up.gain * 6;
const strength = (t, s) => Math.exp(-Math.pow((t - s.f) / sigWidth(), 2));
function bestLock() { const t = +$('tune').value; let best = null, bs = 0; for (const s of sigs) { const k = strength(t, s); if (k > bs) { bs = k; best = s; } } return { s: bs > 0.85 ? best : null, k: bs }; }
function openTerm() { termOpen = true; mv.x = mv.y = 0; $('term').classList.remove('hide'); renderShop(); $('hint').classList.add('hide'); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
function closeTerm() { termOpen = false; $('term').classList.add('hide'); }
$('closeT').onclick = closeTerm;
$('tabScan').onclick = () => { $('scanView').classList.remove('hide'); $('shopView').classList.add('hide'); $('tabScan').classList.add('act'); $('tabShop').classList.remove('act'); };
$('tabShop').onclick = () => { $('scanView').classList.add('hide'); $('shopView').classList.remove('hide'); $('tabShop').classList.add('act'); $('tabScan').classList.remove('act'); renderShop(); };
$('capture').onclick = () => {
  const l = bestLock(); if (!l.s) { toast('Нет захвата — подстрой частоту'); beep(200, 0.2, 0.1); return; }
  sigs.splice(sigs.indexOf(l.s), 1); l.s.prog = 0; dec.push(l.s); beep(880, 0.2, 0.1);
};
$('resetBtn').onclick = () => { if (confirm('Удалить прогресс?')) { const q = save.q; save = defSave(); save.q = q; persist(); renderShop(); } };
const UPS = [{ k: 'gain', n: 'Усилитель антенны', d: 'Шире захват сигнала' }, { k: 'stam', n: 'Выносливость', d: '+40 к запасу бега' }, { k: 'batt', n: 'Аккумулятор фонаря', d: '+50 к заряду' }];
const UPMAX = 4, upCost = l => Math.round(60 * Math.pow(l + 1, 1.5));
function renderShop() {
  $('crT').textContent = '◈ ' + save.credits; const box = $('shopList'); box.innerHTML = '';
  for (const u of UPS) {
    const lv = save.up[u.k] || 0, row = document.createElement('div'); row.className = 'shopRow';
    const info = document.createElement('div'); info.textContent = u.n + ' [' + lv + '/' + UPMAX + '] — ' + u.d;
    const b = document.createElement('button'); b.className = 'pbtn';
    if (lv >= UPMAX) { b.textContent = 'МАКС'; b.disabled = true; }
    else { const c = upCost(lv); b.textContent = '◈ ' + c; b.onclick = () => { if (save.credits >= c) { save.credits -= c; save.up[u.k] = lv + 1; persist(); beep(700, 0.15, 0.1); renderShop(); } else toast('Не хватает кредитов'); }; }
    row.appendChild(info); row.appendChild(b); box.appendChild(row);
  }
  $('qBtn').textContent = 'Графика: ' + QN[GFX.q];
}
function finishSig() {
  save.decoded++; const r = Math.random();
  if (r < 0.5) { const c = Math.floor(rnd(20, 45)); save.credits += c; toast('✔ Сигнал расшифрован: данные +◈' + c, 4000); }
  else if (r < 0.85) { save.credits += 10; spawnCrate(); toast('✔ Расшифровано: координаты посылки! Следуй за стрелкой.', 5000); }
  else { save.credits += 15; pendingEnt = true; toast('✔ Сигнал расшифрован: данные +◈15', 4000); }
  persist(); beep(660, 0.3, 0.12);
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
  $('lockTxt').textContent = l.s ? '● ЗАХВАТ — нажми «Захватить»' : 'Уровень: ' + Math.round(l.k * 100) + '%   (сигналов в эфире: ' + sigs.length + ')';
  $('lockTxt').style.color = l.s ? '#ff6' : '#8f8';
}
let qT = 0;
function renderQueue() {
  const q = $('queue'); q.innerHTML = ''; if (!dec.length) { q.textContent = '— пусто —'; return; }
  dec.forEach((s, i) => { const d = document.createElement('div'); d.className = 'q'; d.innerHTML = 'Сигнал #' + (i + 1) + ' — ' + Math.floor(s.prog * 100) + '%<div class="bar"><div style="width:' + (s.prog * 100) + '%"></div></div>'; q.appendChild(d); });
}

// ---------- crates ----------
function spawnCrate() {
  if (crates.length >= 3) return;
  for (let t = 0; t < 30; t++) {
    const a = rnd(0, 6.283), d = rnd(45, 120), x = Math.sin(a) * d, z = -Math.cos(a) * d, y = hgt(x, z);
    if (y < -0.4) continue;
    const g = GFX.makeCrate(); g.position.set(x, y, z); g.rotation.y = rnd(0, 6); scene.add(g);
    crates.push({ g, x, z, val: Math.floor(rnd(40, 90)) }); return;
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
  for (let i = dec.length - 1; i >= 0; i--) { const s = dec[i]; s.prog += dt / s.dt; if (s.prog >= 1) { dec.splice(i, 1); finishSig(); } }
  GFX.scrData.sigs = sigs.map(s => ({ f: s.f / 1000, amp: s.amp })); GFX.scrData.dec = dec.length; GFX.scrData.tune = (+$('tune').value) / 1000;
  if (termOpen) { drawSpec(); qT -= dt; if (qT <= 0) { renderQueue(); qT = 0.25; $('crT').textContent = '◈ ' + save.credits; } }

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
    $('cr').textContent = '◈ ' + save.credits;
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
window.__sv = { P, setView: (x, z, y, p) => { P.set(x, GFX.ground(x, z), z); yaw = y || 0; pitch = p || 0; }, start: () => $('startBtn').onclick(), setHour: h => { gh = h; }, GFX, scene, camera, spawnCrate, spawnEntity: () => { if (!ent) spawnEntity(); }, ent: () => ent };
resize();
requestAnimationFrame(loop);
})();
