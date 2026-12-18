// 8 разных мини-игр для заданий в зданиях. MINI[kind](beep, done): done(true|false), отмена — done не вызывается.
(function () {
const rnd = n => Math.random() * n | 0, shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function ui(title, hint) {
  const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:60;background:#020d07f2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#8f8;font:17px monospace;text-align:center;padding:8px;touch-action:manipulation';
  const t = document.createElement('div'); t.style.cssText = 'font-size:20px;color:#bfffcf'; t.textContent = title;
  const h = document.createElement('div'); h.style.cssText = 'font-size:14px;color:#6c6;max-width:560px'; h.textContent = hint || '';
  const info = document.createElement('div'); info.style.cssText = 'min-height:22px;color:#ffe9a0';
  const body = document.createElement('div'); body.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;max-width:620px';
  const x = document.createElement('button'); x.className = 'pbtn small'; x.textContent = 'ОТОЙТИ';
  o.append(t, h, info, body, x); document.body.appendChild(o);
  const timers = []; let dead = false;
  const api = { o, info, body, hint: h, after: (f, ms) => { const id = setTimeout(() => { if (!dead) f(); }, ms); timers.push(id); return id; },
    btn: (txt, fn, css) => { const b = document.createElement('button'); b.className = 'pbtn'; b.style.cssText = 'font-size:20px;padding:10px 14px;margin:2px;' + (css || ''); b.textContent = txt; b.onclick = () => { if (!dead) fn(b); }; body.appendChild(b); return b; },
    clear: () => { body.innerHTML = ''; },
    end: ok => { if (dead) return; dead = true; timers.forEach(clearTimeout); o.remove(); api.done(ok); }, done: () => {} };
  x.onclick = () => { if (dead) return; dead = true; timers.forEach(clearTimeout); api.raf && cancelAnimationFrame(api.raf); o.remove(); };
  return api;
}
const fin = (u, done) => { u.done = ok => { u.raf && cancelAnimationFrame(u.raf); done(ok); }; };
const MINI = {};

// 1. МЕТЕОСТАНЦИЯ: запомнить показания приборов и ответить на вопросы
MINI.readings = (beep, done) => {
  const u = ui('МЕТЕОСТАНЦИЯ', 'Запомни показания приборов — потом ответишь на вопросы.'); fin(u, done);
  const names = ['ДАВЛЕНИЕ', 'ТЕМПЕРАТУРА', 'ВЛАЖНОСТЬ', 'ВЕТЕР', 'ОСАДКИ'], units = ['гПа', '°C', '%', 'м/с', 'мм'];
  const vals = [900 + rnd(160), -15 + rnd(30), 20 + rnd(75), 1 + rnd(25), rnd(40)];
  const idx = shuffle([0, 1, 2, 3, 4]).slice(0, 4);
  u.info.innerHTML = idx.map(i => names[i] + ': <b>' + vals[i] + ' ' + units[i] + '</b>').join('<br>');
  u.body.textContent = 'Осталось: 6 с'; let left = 6;
  const iv = setInterval(() => { if (!u.o.isConnected) return clearInterval(iv); u.body.textContent = 'Осталось: ' + (--left) + ' с'; if (left <= 0) { clearInterval(iv); ask(0); } }, 1000);
  let score = 0; const qs = shuffle(idx.slice()).slice(0, 3);
  function ask(k) {
    if (k >= qs.length) return u.end(true);
    const i = qs[k]; u.info.textContent = 'Вопрос ' + (k + 1) + '/' + qs.length + ': чему равно ' + names[i] + '?'; u.clear();
    const opts = new Set([vals[i]]); while (opts.size < 4) { const d = (rnd(9) + 1) * (i === 0 ? 7 : i === 2 ? 3 : 1) * (rnd(2) ? 1 : -1); opts.add(vals[i] + d); }
    shuffle([...opts]).forEach(v => u.btn(v + ' ' + units[i], () => { beep(v === vals[i] ? 600 : 150, 0.1, 0.1); if (v !== vals[i]) return u.end(false); ask(k + 1); }));
  }
};

// 2. СТОРОЖКА: сейф — подобрать 3 цифры по подсказкам ▲ ▼ ✓
MINI.safe = (beep, done) => {
  const u = ui('СЕЙФ ЛЕСНИКА', 'Подбери код из трёх цифр. После попытки: ▲ — цифра больше, ▼ — меньше, ✓ — верно.'); fin(u, done);
  const code = [rnd(10), rnd(10), rnd(10)], cur = [0, 0, 0]; let tries = 8; const log = document.createElement('div'); log.style.cssText = 'color:#6c6;min-height:60px';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;align-items:center'; const dig = [];
  for (let i = 0; i < 3; i++) { const c = document.createElement('div'); c.style.cssText = 'display:flex;flex-direction:column;align-items:center'; const up = document.createElement('button'), dn = document.createElement('button'), v = document.createElement('div'); up.className = dn.className = 'pbtn'; up.textContent = '▲'; dn.textContent = '▼'; v.style.cssText = 'font-size:38px;color:#fff;padding:4px 14px;border:2px solid #4c4;margin:4px'; v.textContent = '0'; up.onclick = () => { cur[i] = (cur[i] + 1) % 10; v.textContent = cur[i]; beep(400 + cur[i] * 30, 0.04, 0.06); }; dn.onclick = () => { cur[i] = (cur[i] + 9) % 10; v.textContent = cur[i]; beep(400 + cur[i] * 30, 0.04, 0.06); }; c.append(up, v, dn); row.appendChild(c); dig.push(v); }
  u.body.append(row, log); u.info.textContent = 'Попыток: ' + tries;
  u.btn('ОТКРЫТЬ', () => { const fb = cur.map((d, i) => d === code[i] ? '✓' : d < code[i] ? '▲' : '▼'); log.textContent = cur.join(' ') + '   ' + fb.join(' ') + '\n' + log.textContent; log.style.whiteSpace = 'pre'; if (fb.every(f => f === '✓')) { beep(700, 0.2, 0.12); return u.end(true); } beep(200, 0.1, 0.1); u.info.textContent = 'Попыток: ' + (--tries); if (tries <= 0) u.end(false); }, 'margin-top:10px');
};

// 3. НАСОСНАЯ: выровнять давление — нажимать, когда стрелка в зелёной зоне
MINI.valves = (beep, done) => {
  const u = ui('НАСОСНАЯ', 'Нажимай «ЗАКРЫТЬ КЛАПАН», когда стрелка в зелёной зоне. Нужно 4 попадания, 2 промаха — и сирена.'); fin(u, done);
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 90; cv.style.cssText = 'border:2px solid #4c4;background:#06140c;max-width:92vw'; u.body.appendChild(cv); const c = cv.getContext('2d');
  let hits = 0, miss = 0, pos = 0, dir = 1, sp = 0.9, zone = [0.4, 0.6], last = performance.now();
  const newZone = () => { const wd = Math.max(0.1, 0.22 - hits * 0.03), s = 0.1 + Math.random() * (0.8 - wd); zone = [s, s + wd]; sp = 0.9 + hits * 0.35; };
  newZone();
  const loop = t => { const dt = Math.min(0.05, (t - last) / 1000); last = t; pos += dir * sp * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
    c.clearRect(0, 0, 320, 90); c.fillStyle = '#143'; c.fillRect(10, 30, 300, 30); c.fillStyle = '#3c5'; c.fillRect(10 + zone[0] * 300, 30, (zone[1] - zone[0]) * 300, 30); c.fillStyle = '#fff'; c.fillRect(8 + pos * 300, 18, 5, 54);
    u.raf = requestAnimationFrame(loop); };
  u.raf = requestAnimationFrame(loop); u.info.textContent = 'Попаданий 0/4 · промахов 0/2';
  u.btn('ЗАКРЫТЬ КЛАПАН', () => { if (pos >= zone[0] && pos <= zone[1]) { hits++; beep(650, 0.1, 0.1); if (hits >= 4) return u.end(true); newZone(); } else { miss++; beep(150, 0.2, 0.15); if (miss >= 2) return u.end(false); } u.info.textContent = 'Попаданий ' + hits + '/4 · промахов ' + miss + '/2'; }, 'margin-top:10px;padding:14px 22px');
};

// 4. МЕДПУНКТ: найти пары карточек
MINI.cards = (beep, done) => {
  const u = ui('КАРТОТЕКА', 'Найди пары карточек пациентов. Ошибок можно сделать не больше 6.'); fin(u, done);
  const S = ['A+', 'B−', '0+', 'AB', '№17', '№42'], deck = shuffle([...S.slice(0, 6), ...S.slice(0, 6)].slice(0, 12)); let open = [], found = 0, err = 0, lock = false; u.info.textContent = 'Ошибок: 0/6';
  u.body.style.cssText += ';display:grid;grid-template-columns:repeat(4,76px);gap:8px';
  const bs = deck.map((s, i) => u.btn('?', b => { if (lock || b.dataset.o || open.includes(i)) return; b.textContent = s; b.style.background = '#1c3'; open.push(i); beep(400 + i * 20, 0.05, 0.06); if (open.length === 2) { const [a, c] = open; if (deck[a] === deck[c]) { bs[a].dataset.o = bs[c].dataset.o = 1; found++; open = []; if (found === 6) u.end(true); } else { err++; u.info.textContent = 'Ошибок: ' + err + '/6'; lock = true; u.after(() => { for (const k of [a, c]) { bs[k].textContent = '?'; bs[k].style.background = ''; } open = []; lock = false; if (err >= 6) u.end(false); }, 700); } } }, 'width:76px;height:64px;font-size:20px'));
};

// 5. СКЛАД: опись — сосчитать нужные ящики
MINI.count = (beep, done) => {
  const u = ui('ОПИСЬ ГРУЗА', 'Ящики мелькают на экране 3 секунды. Потом ответь, сколько их было.'); fin(u, done);
  const T = [['🟥', 'красных'], ['🟦', 'синих'], ['🟨', 'жёлтых']]; let round = 0;
  function go() {
    if (round >= 3) return u.end(true); u.clear(); const n = [2 + rnd(6), 2 + rnd(6), 2 + rnd(6)], tgt = rnd(3), all = shuffle(n.flatMap((k, i) => Array(k).fill(T[i][0])));
    const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(6,40px);gap:6px;font-size:28px'; all.forEach(e => { const d = document.createElement('div'); d.textContent = e; grid.appendChild(d); }); u.body.appendChild(grid); u.info.textContent = 'Запоминай… (' + (round + 1) + '/3)';
    u.after(() => { u.clear(); u.info.textContent = 'Сколько было ' + T[tgt][1] + ' ящиков? ' + T[tgt][0]; const opts = new Set([n[tgt]]); while (opts.size < 4) opts.add(Math.max(0, n[tgt] + rnd(5) - 2)); shuffle([...opts]).forEach(v => u.btn(String(v), () => { beep(v === n[tgt] ? 600 : 150, 0.1, 0.1); if (v !== n[tgt]) return u.end(false); round++; go(); })); }, 3000);
  } go();
};

// 6. ГАРАЖ: перерезать правильный провод по правилам
MINI.wires = (beep, done) => {
  const u = ui('ЗАЖИГАНИЕ', 'Перережь один провод по правилам со стенда. Ошибка — искра и сирена.'); fin(u, done);
  const C = [['красный', '#e33'], ['синий', '#38f'], ['жёлтый', '#ee3'], ['белый', '#eee'], ['чёрный', '#777']], n = 5 + rnd(2), w = Array.from({ length: n }, () => rnd(5)); let ans;
  const cnt = k => w.filter(x => x === k).length, firstOf = k => w.indexOf(k), lastOf = k => w.lastIndexOf(k); let rule;
  if (cnt(0) > 1) { ans = lastOf(0); rule = 'красных больше одного → режь последний красный'; } else if (cnt(1) >= 1 && cnt(2) === 0) { ans = firstOf(1); rule = 'есть синий и нет жёлтого → режь первый синий'; } else if (cnt(4) >= 2) { ans = lastOf(4); rule = 'чёрных два и больше → режь последний чёрный'; } else { ans = 2; rule = 'иначе → режь третий провод сверху'; }
  const rules = document.createElement('div'); rules.style.cssText = 'text-align:left;font-size:14px;color:#cfc;border:1px solid #4c4;padding:6px 10px;max-width:560px'; rules.innerHTML = 'ПРАВИЛА (сверху вниз, первое подходящее):<br>1. Красных больше одного → последний красный.<br>2. Есть синий и нет жёлтого → первый синий.<br>3. Чёрных два и больше → последний чёрный.<br>4. Иначе → третий провод сверху.';
  u.body.style.flexDirection = 'column'; u.body.append(rules);
  w.forEach((k, i) => u.btn('✂  ' + (i + 1) + '. провод  ━━━━━━━━', () => { if (i === ans) { beep(700, 0.2, 0.12); u.end(true); } else { beep(120, 0.5, 0.3); u.end(false); } }, 'color:' + C[k][1] + ';border-color:' + C[k][1] + ';width:300px;font-size:18px'));
};

// 7. УЗЕЛ СВЯЗИ: настроить антенну двумя ползунками
MINI.tune = (beep, done) => {
  const u = ui('АНТЕННА', 'Ищи максимум сигнала двумя ползунками. Удержи сигнал выше 92% две секунды. Время: 40 с.'); fin(u, done);
  const ta = Math.random(), tb = Math.random(); let a = 0.5, b = 0.5, hold = 0, left = 40;
  const mk = (lbl, fn) => { const r = document.createElement('div'); r.style.cssText = 'width:300px;max-width:88vw;text-align:left'; r.textContent = lbl; const s = document.createElement('input'); s.type = 'range'; s.min = 0; s.max = 1000; s.value = 500; s.style.width = '100%'; s.oninput = () => fn(s.value / 1000); r.appendChild(s); return r; };
  const bar = document.createElement('div'), fill = document.createElement('div'); bar.style.cssText = 'width:300px;max-width:88vw;height:22px;border:2px solid #4c4'; fill.style.cssText = 'height:100%;background:#3c5;width:0'; bar.appendChild(fill);
  u.body.style.flexDirection = 'column'; u.body.append(mk('АЗИМУТ', v => a = v), mk('НАКЛОН', v => b = v), bar);
  const iv = setInterval(() => { if (!u.o.isConnected) return clearInterval(iv); left -= 0.1; const s = Math.exp(-(((a - ta) ** 2 + (b - tb) ** 2) * 30)); fill.style.width = (s * 100) + '%'; fill.style.background = s > 0.92 ? '#af4' : '#3c5'; u.info.textContent = 'Сигнал: ' + Math.round(s * 100) + '% · ' + Math.max(0, Math.ceil(left)) + ' с'; if (Math.round(left * 10) % 4 === 0) beep(300 + s * 700, 0.03, 0.04); hold = s > 0.92 ? hold + 0.1 : 0; if (hold >= 2) { clearInterval(iv); u.end(true); } else if (left <= 0) { clearInterval(iv); u.end(false); } }, 100);
};

// 8. БУНКЕР: замок — подобрать комбинацию из 4 символов (быки и коровы)
MINI.lock = (beep, done) => {
  const u = ui('АРХИВНЫЙ ЗАМОК', 'Подбери комбинацию из 4 разных символов. ● — символ на своём месте, ○ — символ есть, но не там. 7 попыток.'); fin(u, done);
  const S = ['▲', '◆', '●', '■', '★', '✚'], code = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4), cur = []; let tries = 7;
  const show = document.createElement('div'), log = document.createElement('div'); show.style.cssText = 'font-size:34px;color:#fff;min-height:44px;letter-spacing:8px'; log.style.cssText = 'white-space:pre;color:#6c6;min-height:80px'; u.body.style.flexDirection = 'column'; u.body.append(show, log); const pad = document.createElement('div'); pad.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:center'; u.body.appendChild(pad);
  const draw = () => { show.textContent = cur.map(k => S[k]).join(' ') || '— — — —'; };
  S.forEach((s, k) => { const b = document.createElement('button'); b.className = 'pbtn'; b.style.cssText = 'font-size:26px;padding:10px 14px'; b.textContent = s; b.onclick = () => { if (cur.length < 4 && !cur.includes(k)) { cur.push(k); beep(300 + k * 90, 0.05, 0.06); draw(); } }; pad.appendChild(b); });
  const ctl = document.createElement('div'); pad.parentNode.appendChild(ctl); const mkb = (t, f) => { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = t; b.style.cssText = 'font-size:18px;padding:10px 16px;margin:4px'; b.onclick = f; ctl.appendChild(b); };
  mkb('СТЕРЕТЬ', () => { cur.pop(); draw(); });
  mkb('ПРОВЕРИТЬ', () => { if (cur.length < 4) return; const bulls = cur.filter((k, i) => k === code[i]).length, cows = cur.filter((k, i) => k !== code[i] && code.includes(k)).length; log.textContent = cur.map(k => S[k]).join(' ') + '  ' + '●'.repeat(bulls) + '○'.repeat(cows) + '\n' + log.textContent; if (bulls === 4) { beep(700, 0.2, 0.12); return u.end(true); } beep(200, 0.1, 0.1); cur.length = 0; draw(); u.info.textContent = 'Попыток: ' + (--tries); if (tries <= 0) u.end(false); });
  draw(); u.info.textContent = 'Попыток: ' + tries;
};
window.MINI = MINI;
})();
