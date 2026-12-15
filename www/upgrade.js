if (window.BLD) BLD.install();
// новые сигналы, захват, прослушивание, вступление
(function () {
const NEW = {
  numbers: { as: 'coords', n: 'ЧИСЛОВАЯ СТАНЦИЯ', t: ['7 · 7 · 3 · 1 · 9 · 0 · 4', 'ГОЛОС СЧИТАЕТ ДО СЕМИ'], s: [600, 600, 800, 600, 900], fx: () => { save.credits += 30; persist(); return 'Шифр продан центру: +◈30'; } },
  sos: { as: 'coords', n: 'СИГНАЛ БЕДСТВИЯ', t: ['··· ——— ···', 'МЫ У ВЫШКИ. БАТАРЕИ НА ИСХОДЕ'], s: [900, 900, 900, 450, 450], fx: () => { spawnCrate(1.5); return 'На карте появился луч посылки.'; } },
  pulse: { as: 'data', n: 'РЕЗОНАНСНЫЙ ИМПУЛЬС', t: ['ПИК · ПИК · ПИК', 'СЕТЬ ОТВЕЧАЕТ НАПРЯЖЕНИЕМ'], s: [200, 400, 800, 1600], fx: () => { battery = maxBatt(); stamina = maxStam(); return 'Фонарь и силы восстановлены.'; } },
  storm: { as: 'data', n: 'ГРОЗОВОЙ ФРОНТ', t: ['ДАВЛЕНИЕ ПАДАЕТ', 'ОСАДКИ НАД СЕКТОРОМ'], s: [120, 90, 150, 70], fx: () => { weather.target = 1; weather.next = 120; GFX.lightning(); return 'Небо стремительно затягивает.'; } },
  mimic: { as: 'anom', n: 'ЧУЖОЙ ГОЛОС', t: ['ЭТО Я. ЭТО Я. ОТКРОЙ.', 'ТЕМБР СОВПАДАЕТ С ВАШИМ'], s: [330, 311, 180, 330], fx: () => { setTimeout(() => VOICE.play('mon' + (Math.random() * 4 | 0)), 2500); return ''; } }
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
// захват: три раза поймать бегунок в зелёной зоне
const cap = $('capture'), take = cap.onclick;
cap.onclick = () => {
  if (!bestLock().s || items().length >= storCap()) return take();
  const o = el('div', 'position:fixed;inset:0;z-index:60;background:#010d06ee;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#8f8;font:16px monospace', document.body);
  const info = el('div', '', o), bar = el('div', 'position:relative;width:70%;height:26px;border:1px solid #4f8', o), zone = el('div', 'position:absolute;top:0;bottom:0;background:#4f86', bar), dot = el('div', 'position:absolute;top:0;bottom:0;width:4px;background:#ff6', bar);
  const b = el('button', 'padding:16px 40px;font:18px monospace', o, 'СИНХРОНИЗАЦИЯ'); b.className = 'pbtn';
  let hit = 0, miss = 0, z = 40, x = 0, run = true; const t0 = performance.now();
  const move = () => { z = 5 + Math.random() * 70; zone.style.left = z + '%'; zone.style.width = (22 - hit * 4) + '%'; info.textContent = 'Захват: ' + hit + '/3 · промахи: ' + miss + '/3'; };
  const tick = now => { if (!run) return; x = 50 + 50 * Math.sin((now - t0) / (420 - hit * 70)); dot.style.left = x + '%'; requestAnimationFrame(tick); };
  b.onclick = () => {
    if (x >= z && x <= z + 22 - hit * 4) { hit++; tones([500 + hit * 250], 0); } else { miss++; tones([120], 1); }
    if (hit === 3 || miss === 3) { run = false; o.remove(); if (hit === 3) { const n = items().length; take(); if (!miss && items().length > n) { items()[n].noise *= 0.4; persist(); toast('Чистый захват: помех меньше'); } } else toast('Сигнал сорвался'); } else move();
  };
  move(); requestAnimationFrame(tick);
};
// вступление
const INTRO = [
  'Ноябрь. Радиостанция на краю леса перестала выходить на связь.',
  'Прежний оператор оставил дневник. Последняя запись обрывается на сорок первой ночи.',
  'Тебя прислали на замену. Лови сигналы, расшифровывай и передавай в центр.',
  'Генератор у сарая. Свет держи включённым. Двери закрывай.',
  'И если услышишь в эфире свой голос... не отвечай.'
];
const start = $('startBtn').onclick;
$('startBtn').onclick = () => {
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
