(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- save ----------
let save = { credits: 0, up: { gain: 0, stam: 0, batt: 0 }, decoded: 0 };
try {
  const s = JSON.parse(localStorage.getItem('sv_save') || 'null');
  if (s && s.up) save = s;
} catch (e) {}
function persist() { try { localStorage.setItem('sv_save', JSON.stringify(save)); } catch (e) {} }

// ---------- three setup ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x04060c, 0.016);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
camera.rotation.order = 'YXZ';
scene.add(camera);
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const hemi = new THREE.HemisphereLight(0x334466, 0x0a0a10, 0.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0x8899ff, 0.4);
sun.position.set(50, 100, 30);
scene.add(sun);

// ---------- terrain ----------
function hgt(x, z) {
  const d = Math.hypot(x, z);
  const f = clamp((d - 18) / 30, 0, 1);
  return (Math.sin(x * 0.05) * Math.cos(z * 0.045) * 4 + Math.sin(x * 0.11 + z * 0.07) * 1.5 + Math.cos(z * 0.13 - x * 0.03) * 1.2) * f;
}
{
  const g = new THREE.PlaneGeometry(600, 600, 160, 160);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hgt(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x24351f }));
  scene.add(m);
}

// ---------- colliders ----------
const boxes = [];
function addBox(x0, z0, x1, z1) { boxes.push({ x0, z0, x1, z1 }); }
const treesC = [];

// ---------- cabin ----------
const wood = new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
const dark = new THREE.MeshLambertMaterial({ color: 0x2b2b30 });
function wall(x0, z0, x1, z1, h) {
  const w = x1 - x0, d = z1 - z0;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  scene.add(m);
  addBox(x0, z0, x1, z1);
}
wall(-5, -3.8, 5, -3.5, 3);   // back
wall(-5, 3.5, -1, 3.8, 3);    // front left
wall(1, 3.5, 5, 3.8, 3);      // front right
wall(-5.3, -3.8, -5, 3.8, 3); // left
wall(5, -3.8, 5.3, 3.8, 3);   // right
{
  const roof = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 8.4), dark);
  roof.position.set(0, 3.15, 0); scene.add(roof);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.1, 7.6), new THREE.MeshLambertMaterial({ color: 0x4a3720 }));
  floor.position.set(0, 0.05, 0); scene.add(floor);
  // desk + terminal
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.9), dark);
  desk.position.set(0, 0.45, -3); scene.add(desk);
  addBox(-1.5, -3.45, 1.5, -2.55);
  const scr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.08), new THREE.MeshBasicMaterial({ color: 0x33ff55 }));
  scr.position.set(0, 1.5, -3.2); scene.add(scr);
  // charger
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.6), new THREE.MeshBasicMaterial({ color: 0xffdd33 }));
  ch.position.set(-3.8, 0.5, -3); scene.add(ch);
  const lamp = new THREE.PointLight(0xffd9a0, 1.2, 14);
  lamp.position.set(0, 2.6, 0); scene.add(lamp);
  const lamp2 = new THREE.PointLight(0xffd9a0, 0.8, 10);
  lamp2.position.set(0, 2.6, 6); scene.add(lamp2);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0xffeeaa }));
  porch.position.set(0, 2.8, 4.2); scene.add(porch);
}
const TERM = { x: 0, z: -2.1 };

// ---------- dish + pylons ----------
const dishGroup = new THREE.Group();
dishGroup.position.set(16, 0, -12);
scene.add(dishGroup);
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 7, 8), new THREE.MeshLambertMaterial({ color: 0x888888 }));
  pole.position.y = 3.5; dishGroup.add(pole);
  const dg = new THREE.SphereGeometry(5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 3);
  const dish = new THREE.Mesh(dg, new THREE.MeshLambertMaterial({ color: 0xbbbbbb, side: THREE.DoubleSide }));
  const holder = new THREE.Group();
  holder.position.y = 7.2; holder.rotation.x = -0.9;
  dish.rotation.x = Math.PI; // concave side up
  holder.add(dish); dishGroup.add(holder);
  addBox(15, -13, 17, -11);
}
const blinkers = [];
function pylon(x, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 18, 6), new THREE.MeshLambertMaterial({ color: 0x555555 }));
  m.position.set(x, hgt(x, z) + 9, z); scene.add(m);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222, fog: false }));
  l.position.set(x, hgt(x, z) + 18.3, z); scene.add(l);
  blinkers.push(l); treesC.push({ x, z, r: 0.5 });
}
pylon(-24, -20); pylon(30, 14); pylon(-14, 34);

// ---------- trees ----------
{
  const N = 260;
  const tg = new THREE.CylinderGeometry(0.25, 0.35, 3, 6); tg.translate(0, 1.5, 0);
  const cg = new THREE.ConeGeometry(1.7, 6, 7); cg.translate(0, 5.5, 0);
  const trunks = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0x3a2a1a }), N);
  const cones = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: 0x14301a }), N);
  const o = new THREE.Object3D();
  let n = 0;
  while (n < N) {
    const a = rnd(0, 6.283), d = rnd(22, 250);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const s = rnd(0.8, 1.6);
    o.position.set(x, hgt(x, z) - 0.1, z); o.scale.setScalar(s); o.rotation.y = rnd(0, 6); o.updateMatrix();
    trunks.setMatrixAt(n, o.matrix); cones.setMatrixAt(n, o.matrix);
    treesC.push({ x, z, r: 0.5 * s });
    n++;
  }
  scene.add(trunks, cones);
}

// ---------- sky ----------
const stars = (() => {
  const N = 700, arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rnd(0, 6.283), e = rnd(0.05, 1.5), r = 450;
    arr[i * 3] = Math.cos(a) * Math.cos(e) * r; arr[i * 3 + 1] = Math.sin(e) * r; arr[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true }));
  p.frustumCulled = false; scene.add(p); return p;
})();
const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdde6ff, fog: false }));
scene.add(moon);

// ---------- flashlight ----------
const spot = new THREE.SpotLight(0xfff2cc, 1.8, 70, 0.45, 0.5, 1.2);
const spotT = new THREE.Object3D(); spotT.position.set(0, 0, -5);
camera.add(spot); camera.add(spotT); spot.target = spotT;
spot.visible = false;

// ---------- state ----------
const P = new THREE.Vector3(0, 0, 5);
let yaw = 0, pitch = 0, bob = 0;
const mv = { x: 0, y: 0 };
let running = false, flashOn = false, termOpen = false, started = false, dead = false;
let gh = 21.0;               // game hour
let light = 0;
let stamina = 100, battery = 100;
const maxStam = () => 100 + save.up.stam * 40;
const maxBatt = () => 100 + save.up.batt * 50;
let carry = null;
const crates = [];
let ent = null, entTimer = 40, pendingEnt = false, fear = 0;

// ---------- audio ----------
let AC = null, fearGain = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s1 = AC.createBufferSource(); s1.buffer = buf; s1.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g1 = AC.createGain(); g1.gain.value = 0.07;
    s1.connect(lp); lp.connect(g1); g1.connect(AC.destination); s1.start();
    const s2 = AC.createBufferSource(); s2.buffer = buf; s2.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
    fearGain = AC.createGain(); fearGain.gain.value = 0;
    s2.connect(bp); bp.connect(fearGain); fearGain.connect(AC.destination); s2.start();
  } catch (e) { AC = null; }
}
function beep(f, dur, vol) {
  if (!AC) return;
  try {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.1, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) {}
}

// ---------- ui helpers ----------
let toastT = 0;
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hide');
  toastT = (ms || 3000) / 1000;
}

// ---------- input ----------
const joy = { id: null, ox: 0, oy: 0 };
const look = { id: null, lx: 0, ly: 0 };
const touch = $('touch');
touch.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement && touch.requestPointerLock) touch.requestPointerLock(); return; }
  initAudio();
  if (e.clientX < window.innerWidth * 0.45 && joy.id === null) {
    joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
    const jb = $('joyBase'); jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px'; jb.classList.remove('hide');
    $('joyKnob').style.transform = 'translate(0,0)';
  } else if (look.id === null) {
    look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY;
  }
  try { touch.setPointerCapture(e.pointerId); } catch (er) {}
});
touch.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') return;
  if (e.pointerId === joy.id) {
    let dx = (e.clientX - joy.ox) / 50, dy = (e.clientY - joy.oy) / 50;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    mv.x = dx; mv.y = -dy;
    $('joyKnob').style.transform = 'translate(' + dx * 35 + 'px,' + dy * 35 + 'px)';
  } else if (e.pointerId === look.id) {
    yaw -= (e.clientX - look.lx) * 0.005;
    pitch = clamp(pitch - (e.clientY - look.ly) * 0.005, -1.4, 1.4);
    look.lx = e.clientX; look.ly = e.clientY;
  }
});
function endPtr(e) {
  if (e.pointerId === joy.id) { joy.id = null; mv.x = mv.y = 0; $('joyBase').classList.add('hide'); }
  if (e.pointerId === look.id) look.id = null;
}
touch.addEventListener('pointerup', endPtr);
touch.addEventListener('pointercancel', endPtr);
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== touch || termOpen) return;
  yaw -= e.movementX * 0.0025; pitch = clamp(pitch - e.movementY * 0.0025, -1.4, 1.4);
});
const keys = {};
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!started) return;
  if (e.code === 'KeyE') useAction();
  if (e.code === 'KeyF') toggleLight();
  if (e.code === 'Escape' && termOpen) closeTerm();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

function bindBtn(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); el.classList.add('on'); down(); });
  const u = e => { el.classList.remove('on'); if (up) up(); };
  el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
}
bindBtn('bUse', () => useAction());
bindBtn('bLight', () => toggleLight());
bindBtn('bRun', () => { running = true; }, () => { running = false; });

function toggleLight() {
  if (termOpen || dead) return;
  if (!flashOn && battery <= 1) { toast('Фонарь разряжен. Зарядка — у домика.'); return; }
  flashOn = !flashOn; spot.visible = flashOn; beep(flashOn ? 900 : 500, 0.05, 0.05);
}

// ---------- terminal ----------
const sigs = [];   // active (uncaptured)
const dec = [];    // decoding
let sigTimer = 4;
function addSig() {
  sigs.push({ f: rnd(60, 940), v: rnd(0.6, 2.2) * (Math.random() < 0.5 ? -1 : 1), life: rnd(90, 150), amp: rnd(0.45, 0.9), prog: 0, dt: 16 });
  beep(1200, 0.12, 0.08); setTimeout(() => beep(1500, 0.12, 0.08), 160);
  toast('📡 Новый сигнал в эфире!');
}
const sigWidth = () => 16 + save.up.gain * 6;
const strength = (t, s) => Math.exp(-Math.pow((t - s.f) / sigWidth(), 2));
function bestLock() {
  const t = +$('tune').value; let best = null, bs = 0;
  for (const s of sigs) { const k = strength(t, s); if (k > bs) { bs = k; best = s; } }
  return { s: bs > 0.85 ? best : null, k: bs };
}
function openTerm() {
  termOpen = true; mv.x = mv.y = 0; $('term').classList.remove('hide'); renderShop(); $('hint').classList.add('hide');
  if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
}
function closeTerm() { termOpen = false; $('term').classList.add('hide'); }
$('closeT').onclick = closeTerm;
$('tabScan').onclick = () => { $('scanView').classList.remove('hide'); $('shopView').classList.add('hide'); $('tabScan').classList.add('act'); $('tabShop').classList.remove('act'); };
$('tabShop').onclick = () => { $('scanView').classList.add('hide'); $('shopView').classList.remove('hide'); $('tabShop').classList.add('act'); $('tabScan').classList.remove('act'); renderShop(); };
$('capture').onclick = () => {
  const l = bestLock();
  if (!l.s) { toast('Нет захвата — подстрой частоту'); beep(200, 0.2, 0.1); return; }
  sigs.splice(sigs.indexOf(l.s), 1); l.s.prog = 0; dec.push(l.s); beep(880, 0.2, 0.1);
};
$('resetBtn').onclick = () => {
  if (confirm('Удалить прогресс?')) { save = { credits: 0, up: { gain: 0, stam: 0, batt: 0 }, decoded: 0 }; persist(); renderShop(); }
};
const UPS = [
  { k: 'gain', n: 'Усилитель антенны', d: 'Шире захват сигнала' },
  { k: 'stam', n: 'Выносливость', d: '+40 к запасу бега' },
  { k: 'batt', n: 'Аккумулятор фонаря', d: '+50 к заряду' }
];
const UPMAX = 4;
const upCost = l => Math.round(60 * Math.pow(l + 1, 1.5));
function renderShop() {
  $('crT').textContent = '◈ ' + save.credits;
  const box = $('shopList'); box.innerHTML = '';
  for (const u of UPS) {
    const lv = save.up[u.k] || 0, row = document.createElement('div'); row.className = 'shopRow';
    const info = document.createElement('div'); info.textContent = u.n + ' [' + lv + '/' + UPMAX + '] — ' + u.d;
    const b = document.createElement('button'); b.className = 'pbtn';
    if (lv >= UPMAX) { b.textContent = 'МАКС'; b.disabled = true; }
    else {
      const c = upCost(lv); b.textContent = '◈ ' + c;
      b.onclick = () => { if (save.credits >= c) { save.credits -= c; save.up[u.k] = lv + 1; persist(); beep(700, 0.15, 0.1); renderShop(); } else toast('Не хватает кредитов'); };
    }
    row.appendChild(info); row.appendChild(b); box.appendChild(row);
  }
}
function finishSig(s) {
  save.decoded++;
  const r = Math.random();
  if (r < 0.5) {
    const c = Math.floor(rnd(20, 45)); save.credits += c;
    toast('✔ Сигнал расшифрован: данные +◈' + c, 4000);
  } else if (r < 0.85) {
    save.credits += 10; spawnCrate();
    toast('✔ Расшифровано: координаты посылки! Следуй за стрелкой.', 5000);
  } else {
    save.credits += 15; pendingEnt = true;
    toast('✔ Расшифровано… в сигнале что-то не так. Будь осторожен.', 5000);
  }
  persist(); beep(660, 0.3, 0.12);
}
function drawSpec() {
  const cv = $('spec'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.fillStyle = '#010'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#1a4'; c.lineWidth = 1; c.beginPath();
  for (let x = 0; x <= W; x += 3) {
    const fx = x / W * 1000; let p = 0;
    for (const s of sigs) p = Math.max(p, Math.exp(-Math.pow((fx - s.f) / sigWidth(), 2)) * s.amp);
    const y = H - 8 - (Math.random() * 0.14 + p) * (H - 16);
    if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  const tx = (+$('tune').value) / 1000 * W;
  c.strokeStyle = '#fd4'; c.beginPath(); c.moveTo(tx, 0); c.lineTo(tx, H); c.stroke();
  const l = bestLock();
  $('lockTxt').textContent = l.s ? '● ЗАХВАТ — нажми «Захватить»' : 'Уровень: ' + Math.round(l.k * 100) + '%   (сигналов в эфире: ' + sigs.length + ')';
  $('lockTxt').style.color = l.s ? '#ff6' : '#8f8';
}
let qT = 0;
function renderQueue() {
  const q = $('queue'); q.innerHTML = '';
  if (!dec.length) { q.textContent = '— пусто —'; return; }
  dec.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'q';
    d.innerHTML = 'Сигнал #' + (i + 1) + ' — ' + Math.floor(s.prog * 100) + '%<div class="bar"><div style="width:' + (s.prog * 100) + '%"></div></div>';
    q.appendChild(d);
  });
}

// ---------- crates ----------
function spawnCrate() {
  if (crates.length >= 3) return;
  const a = rnd(0, 6.283), d = rnd(45, 120), x = Math.sin(a) * d, z = -Math.cos(a) * d, y = hgt(x, z);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ color: 0xc9a227, emissive: 0x553300 }));
  m.position.set(x, y + 0.4, z);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 60, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x44ffee, transparent: true, opacity: 0.35, fog: false, depthWrite: false }));
  beam.position.set(x, y + 30, z);
  scene.add(m, beam);
  crates.push({ m, beam, x, z, val: Math.floor(rnd(40, 90)) });
}

// ---------- entity ----------
function makeEntity() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x0b0b0b });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 0.4), mat); body.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat); head.position.y = 2.4;
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), mat); a1.position.set(-0.45, 1.0, 0);
  const a2 = a1.clone(); a2.position.x = 0.45;
  const em = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), em); e1.position.set(-0.1, 2.43, 0.24);
  const e2 = e1.clone(); e2.position.x = 0.1;
  g.add(body, head, a1, a2, e1, e2);
  return g;
}
const SAFE_R = 9;
function inSafe() { return Math.hypot(P.x, P.z) < SAFE_R; }
function spawnEntity() {
  const a = rnd(0, 6.283), x = P.x + Math.cos(a) * 55, z = P.z + Math.sin(a) * 55;
  const g = makeEntity(); g.position.set(x, hgt(x, z), z); scene.add(g);
  ent = { g, life: 90 };
  toast('Вдалеке вспыхнули два белых глаза…', 3500);
}
function removeEntity() { if (ent) { scene.remove(ent.g); ent = null; } fear = 0; }
function die() {
  if (dead) return;
  dead = true; removeEntity(); closeTerm();
  $('dead').classList.remove('hide');
  setTimeout(() => {
    P.set(0, 0, 5); yaw = 0; pitch = 0; carry = null; flashOn = false; spot.visible = false;
    save.credits = Math.floor(save.credits * 0.75); persist();
    $('dead').classList.add('hide'); dead = false;
  }, 2600);
}

// ---------- use action ----------
function nearTerm() { return Math.hypot(P.x - TERM.x, P.z - TERM.z) < 2.2; }
function nearCrate() {
  let best = null, bd = 2.6;
  for (const c of crates) { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < bd) { bd = d; best = c; } }
  return best;
}
function useAction() {
  if (!started || dead || termOpen) return;
  if (nearTerm()) { openTerm(); return; }
  const c = !carry && nearCrate();
  if (c) {
    scene.remove(c.m, c.beam); crates.splice(crates.indexOf(c), 1);
    carry = { val: c.val }; beep(500, 0.1, 0.1); toast('Посылка у тебя. Неси к домику!');
  }
}

// ---------- movement ----------
const R = 0.4;
function collide() {
  for (const b of boxes) {
    const cx = clamp(P.x, b.x0, b.x1), cz = clamp(P.z, b.z0, b.z1);
    const dx = P.x - cx, dz = P.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < R * R) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2); P.x = cx + dx / d * R; P.z = cz + dz / d * R; }
      else P.x = b.x0 - R;
    }
  }
  for (const t of treesC) {
    const dx = P.x - t.x, dz = P.z - t.z, rr = R + t.r, d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); P.x = t.x + dx / d * rr; P.z = t.z + dz / d * rr; }
  }
}

// ---------- main update ----------
const skyC = new THREE.Color(), nightC = new THREE.Color(0x04060c), dayC = new THREE.Color(0x7fa6c8);
const sunDay = new THREE.Color(0xfff0d0), sunNight = new THREE.Color(0x6677cc);
const fwd = new THREE.Vector3();
let hudT = 0, tt = 0;

function update(dt) {
  tt += dt;
  // time of day
  gh = (gh + dt / 90) % 24;
  const a = Math.cos((gh - 13) / 12 * Math.PI);
  light = clamp((a + 0.25) / 0.75, 0, 1);
  skyC.copy(nightC).lerp(dayC, light);
  scene.background = skyC; scene.fog.color.copy(skyC); scene.fog.density = 0.016 - 0.01 * light;
  hemi.intensity = 0.35 + 0.65 * light;
  sun.intensity = 0.35 + 0.65 * light; sun.color.copy(sunNight).lerp(sunDay, light);
  stars.material.opacity = 1 - light; stars.visible = light < 0.95;
  moon.visible = light < 0.5; moon.position.set(camera.position.x + 160, camera.position.y + 230, camera.position.z - 300);
  stars.position.copy(camera.position);
  const night = light < 0.2;

  // movement
  let ix = mv.x, iy = mv.y;
  if (keys['KeyW']) iy += 1; if (keys['KeyS']) iy -= 1; if (keys['KeyD']) ix += 1; if (keys['KeyA']) ix -= 1;
  const run = running || keys['ShiftLeft'];
  if (termOpen || dead || !started) { ix = 0; iy = 0; }
  const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
  const moving = il > 0.1;
  let sp = 3.2;
  if (run && moving && stamina > 5) { sp = 5.6; stamina = Math.max(0, stamina - 25 * dt); }
  else stamina = Math.min(maxStam(), stamina + 15 * dt);
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  P.x += (-sy * iy + cy * ix) * sp * dt;
  P.z += (-cy * iy - sy * ix) * sp * dt;
  collide();
  P.y = hgt(P.x, P.z);
  if (moving) bob += dt * (sp > 4 ? 11 : 7);
  camera.position.set(P.x, P.y + 1.7 + Math.sin(bob) * 0.04 * (moving ? 1 : 0), P.z);
  camera.rotation.set(pitch, yaw, 0);

  // flashlight battery
  if (flashOn) { battery -= (100 / 120) * dt * (100 / maxBatt()) * (maxBatt() / 100); if (battery <= 0) { battery = 0; flashOn = false; spot.visible = false; toast('Фонарь сел!'); } }
  else if (Math.hypot(P.x, P.z) < 8) battery = Math.min(maxBatt(), battery + 12 * dt);
  battery = Math.min(battery, maxBatt());

  // signals
  sigTimer -= dt;
  if (sigTimer <= 0 && sigs.length < 4) { addSig(); sigTimer = rnd(18, 40); }
  for (let i = sigs.length - 1; i >= 0; i--) {
    const s = sigs[i]; s.f += s.v * dt; if (s.f < 40 || s.f > 960) s.v = -s.v;
    s.life -= dt; if (s.life <= 0) sigs.splice(i, 1);
  }
  for (let i = dec.length - 1; i >= 0; i--) {
    const s = dec[i]; s.prog += dt / s.dt;
    if (s.prog >= 1) { dec.splice(i, 1); finishSig(s); }
  }
  if (termOpen) {
    drawSpec(); qT -= dt; if (qT <= 0) { renderQueue(); qT = 0.25; $('crT').textContent = '◈ ' + save.credits; }
  }

  // blinkers, dish
  dishGroup.rotation.y += dt * 0.15;
  const bl = Math.sin(tt * 3) > 0.3; for (const b of blinkers) b.visible = bl;

  // crates
  for (const c of crates) { c.m.rotation.y += dt; c.m.position.y = hgt(c.x, c.z) + 0.5 + Math.sin(tt * 2) * 0.1; }

  // delivery
  if (carry && Math.hypot(P.x, P.z) < SAFE_R) {
    save.credits += carry.val; persist(); toast('📦 Посылка доставлена: +◈' + carry.val, 3500); beep(900, 0.2, 0.12); carry = null;
  }

  // entity
  if (!ent && !dead && (night || false)) {
    entTimer -= dt;
    if ((entTimer <= 0 || pendingEnt) && !inSafe()) { spawnEntity(); entTimer = rnd(60, 110); pendingEnt = false; }
    else if (pendingEnt && inSafe()) { /* wait until outside */ }
  }
  if (ent) {
    const dx = P.x - ent.g.position.x, dz = P.z - ent.g.position.z, d = Math.max(0.01, Math.hypot(dx, dz));
    camera.getWorldDirection(fwd);
    const hl = Math.max(0.01, Math.hypot(fwd.x, fwd.z));
    const dot = (fwd.x * (-dx / d) + fwd.z * (-dz / d)) / hl;
    const seen = dot > 0.55;
    const lit = flashOn && dot > 0.92 && d < 30;
    const esp = lit ? -3.5 : (seen ? 0.5 : 4.4);
    ent.g.position.x += dx / d * esp * dt; ent.g.position.z += dz / d * esp * dt;
    ent.g.position.y = hgt(ent.g.position.x, ent.g.position.z);
    ent.g.lookAt(P.x, ent.g.position.y, P.z);
    ent.life -= dt;
    fear = clamp(1 - d / 45, 0, 1);
    if (ent.life <= 0 || light > 0.35 || inSafe()) { removeEntity(); }
    else if (d < 1.3) die();
  } else fear = Math.max(0, fear - dt);
  if (fearGain) fearGain.gain.value = fear * 0.35;

  // hud
  toastT -= dt; if (toastT <= 0) $('toast').classList.add('hide');
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.1;
    const hh = Math.floor(gh), mm = Math.floor((gh - hh) * 60);
    $('tm').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + (night ? ' · НОЧЬ' : ' · ДЕНЬ');
    $('cr').textContent = '◈ ' + save.credits;
    $('batFill').style.width = (battery / maxBatt() * 100) + '%';
    $('stFill').style.width = (stamina / maxStam() * 100) + '%';
    $('carryTxt').textContent = carry ? '📦 Несёшь посылку (◈' + carry.val + ')' : '';
    // compass
    let tx = null, tz = null, nd = 1e9;
    if (carry) { tx = 0; tz = 0; nd = Math.hypot(P.x, P.z); }
    else for (const c of crates) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < nd) { nd = d; tx = c.x; tz = c.z; } }
    if (tx !== null) {
      const hd = Math.atan2(tx - P.x, -(tz - P.z));
      $('arrow').style.transform = 'rotate(' + ((hd + yaw) * 180 / Math.PI) + 'deg)';
      $('dist').textContent = Math.round(nd) + ' м' + (carry ? ' (дом)' : '');
      $('compass').style.visibility = 'visible';
    } else $('compass').style.visibility = 'hidden';
    // hint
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
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); } catch (e) { console.error(e); }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
renderer.render(scene, camera);
requestAnimationFrame(loop);
})();
