// Квота v2: три ежедневных контракта Центра, мягкие штрафы вместо обнуления, подстройка сложности.
window.QUOTA_INIT = function (X) {
const save = X.save, Q0 = () => save.quota || (save.quota = { day: 1, got: 0, fails: 0 });
const POOL = {
  earn: { n: 'Выручка', d: q => 'Заработать ◈' + q.t, unit: '◈' },
  tasks: { n: 'Работы в зданиях', d: q => 'Выполнить заданий в зданиях: ' + q.t, unit: '' },
  loot: { n: 'Сбор', d: q => 'Подобрать вещей: ' + q.t, unit: '' },
  craft: { n: 'Мастерская', d: q => 'Создать предметов: ' + q.t, unit: '' },
  signal: { n: 'Эфир', d: q => 'Расшифровать и продать сигналов: ' + q.t, unit: '' },
  parcel: { n: 'Доставка', d: q => 'Донести посылок до дома: ' + q.t, unit: '' },
  build: { n: 'Стройка', d: q => 'Построить этапов мастерской: ' + q.t, unit: '' },
  calm: { n: 'Ночная смена', d: q => 'Дожить до рассвета без ранений', unit: '' },
};
const baseNeed = d => 90 + 50 * (d - 1) + 12 * Math.max(0, d - 4);
const mul = () => Q0().mul || 1;
const need = () => Math.round(baseNeed(Q0().day) * mul() / 5) * 5;
const used = () => (window.BLD && BLD.used) || new Set();
const tasksDone = () => { let n = 0; for (const k of used()) if (String(k).endsWith('t')) n++; return n; };
function gen() {
  const Q = Q0(), d = Q.day, ct = [{ id: 'earn', t: need(), v: 0, done: false }];
  const rnd = a => a[Math.random() * a.length | 0];
  const opts = ['tasks', 'loot', 'craft', 'signal'].concat(d >= 2 ? ['parcel'] : [], d >= 3 ? ['calm'] : [], (window.BUILD && BUILD.stage() < 6 && d >= 2) ? ['build'] : []);
  const w = { tasks: 1 + Math.min(3, Math.floor(d / 3)), loot: 4 + Math.min(8, d), craft: 1 + Math.min(2, Math.floor(d / 4)), signal: 1 + Math.min(3, Math.floor(d / 3)), parcel: 1, build: 1 };
  const pickSet = []; while (pickSet.length < 2 && opts.length) { const k = rnd(opts); opts.splice(opts.indexOf(k), 1); pickSet.push(k); }
  for (const k of pickSet) ct.push({ id: k, t: k === 'calm' ? 1 : w[k], v: 0, done: false });
  Q.ct = ct; Q.died = 0; Q.base = { tasks: tasksDone() };
}
const prog = c => { const Q = Q0(); if (c.id === 'earn') return Math.min(c.t, Q.got); if (c.id === 'tasks') return Math.min(c.t, Math.max(0, tasksDone() - (Q.base ? Q.base.tasks : 0))); if (c.id === 'calm') return Q.died ? 0 : (Q.nightSeen ? 1 : 0); return Math.min(c.t, c.v); };
function check() { const Q = Q0(); for (const c of Q.ct || []) { if (c.done) continue; if (c.id === 'calm') continue; if (prog(c) >= c.t) { c.done = true; X.beep(700, 0.12, 0.1); X.toast('✔ Контракт выполнен: ' + POOL[c.id].n, 3500); X.persist(); } } }
window.QEVT = (k, n) => { const Q = Q0(); if (k === 'died') { Q.died = (Q.died || 0) + 1; X.persist(); return; } if (k === 'hurt') { Q.died = (Q.died || 0) + 1; return; } for (const c of Q.ct || []) if (c.id === k && !c.done) c.v += (n || 1); check(); };
let last = null, wasNight = null, rep = null, repT = 0;
function dawn() {
  const Q = Q0(), ct = Q.ct || [], main = ct.find(c => c.id === 'earn'), mainOk = Q.got >= (main ? main.t : need());
  for (const c of ct) if (c.id === 'calm') c.done = !Q.died; for (const c of ct) if (c.id !== 'calm') c.done = prog(c) >= c.t;
  const sec = ct.filter(c => c.id !== 'earn'), secDone = sec.filter(c => c.done).length, all = mainOk && secDone === sec.length, lines = [];
  let pass = mainOk && secDone >= 1, bonus = 0;
  for (const c of sec) if (c.done) { const b = 30 + 12 * Q.day; bonus += b; lines.push('✔ ' + POOL[c.id].n + ': +◈' + b); } else lines.push('✖ ' + POOL[c.id].n);
  lines.unshift((mainOk ? '✔ ' : '✖ ') + 'Выручка ◈' + Q.got + '/' + (main ? main.t : need()));
  if (pass) { bonus += 20 + Q.day * 10; if (all) { bonus += 40 + 12 * Q.day; lines.push('★ Все контракты: премия Центра'); if (window.ITEMS) { ITEMS.give(['batt', 'cell', 'medkit', 'ration'][Math.random() * 4 | 0]); } if (save.build) { save.build.mat = save.build.mat || {}; save.build.mat.plank = (save.build.mat.plank || 0) + 2; } } save.credits += bonus; Q.streak = (Q.streak || 0) + 1; Q.fails = 0; Q.day++; Q.mul = Math.min(1.5, (Q.mul || 1) + (Q.streak >= 2 ? 0.08 : 0.02)); lines.push('Премия: +◈' + bonus + ' · День ' + Q.day); }
  else if (Q.died && Q.got >= (main ? main.t : need()) * 0.5) { lines.push('Центр засчитал отсрочку: ты был ранен ночью.'); Q.streak = 0; }
  else { Q.streak = 0; Q.fails = (Q.fails || 0) + 1; Q.mul = Math.max(0.7, (Q.mul || 1) - 0.1);
    if (Q.fails >= 3) { Q.day = Math.max(1, Q.day - 2); save.credits = Math.floor(save.credits * 0.3); Q.fails = 0; Q.mul = 0.85; lines.push('Проверка Центра: день отброшен назад, счёт урезан до 30%.'); }
    else { const pc = Q.fails === 1 ? 0.25 : 0.5; save.credits = Math.floor(save.credits * (1 - pc)); lines.push('Провал (' + Q.fails + '/3): списано ' + pc * 100 + '% монет.'); } }
  Q.got = 0; used().clear(); gen(); X.persist(); showReport(lines, pass);
}
function showReport(lines, ok) {
  if (rep) rep.remove(); rep = document.createElement('div'); rep.style.cssText = 'position:fixed;top:48px;left:50%;transform:translateX(-50%);z-index:58;background:#020d07ea;border:1px solid ' + (ok ? '#4c4' : '#c44') + ';color:' + (ok ? '#8f8' : '#f99') + ';font:13px monospace;padding:8px 14px;max-width:80%;text-align:left;white-space:pre-line';
  rep.textContent = 'ОТЧЁТ ЦЕНТРА · ' + (ok ? 'КВОТА СДАНА' : 'КВОТА НЕ СДАНА') + '\n' + lines.join('\n'); rep.onclick = () => { rep.remove(); rep = null; }; document.body.appendChild(rep); repT = 12;
}
function tick(e, dt) {
  const Q = Q0(); if (!Q.ct) gen(); if (repT > 0 && (repT -= dt) <= 0 && rep) { rep.remove(); rep = null; }
  if (last !== null && save.credits > last) { Q.got += save.credits - last; if (window.__mp) window.__mp.inc(save.credits - last); check(); }
  if (e.night) Q.nightSeen = true;
  if (wasNight === false && e.night === true) { Q.nightSeen = true; X.toast('Темнеет. Контракты: ' + (Q.ct.filter(c => c.done).length) + '/' + Q.ct.length + ' · ◈' + Math.min(Q.got, need()) + ' из ' + need(), 4500); }
  if (wasNight === true && e.night === false) { dawn(); Q.nightSeen = false; }
  wasNight = e.night; last = save.credits;
}
function hudLine() { const Q = Q0(); if (!Q.ct) gen(); return 'День ' + Q.day + ' · Контракты ' + Q.ct.filter(c => c.done).length + '/' + Q.ct.length + ' · ◈' + Q.got + '/' + need(); }
// ---- панель контрактов ----
const ov = document.createElement('div'); ov.id = 'qOv'; ov.className = 'hide'; ov.style.cssText = 'position:fixed;inset:0;z-index:55;background:#020d07ee;color:#8f8;font:15px monospace;display:flex;flex-direction:column;padding:10px 14px;gap:6px;overflow-y:auto'; document.body.appendChild(ov);
const st = document.createElement('style'); st.textContent = '#qOv.hide{display:none}#qOv .row{padding:6px 8px;border:1px solid #2a5a2a;margin:3px 0}#qOv .bar{height:8px;background:#143;margin-top:4px}#qOv .bar i{display:block;height:100%;background:#4c5}#qOv .pbtn{margin:0;padding:6px 10px;font-size:13px}'; document.head.appendChild(st);
function render() {
  const Q = Q0(); if (!Q.ct) gen(); ov.innerHTML = '<div style="display:flex;align-items:center"><b style="flex:1;font-size:17px">📋 КОНТРАКТЫ ЦЕНТРА · ДЕНЬ ' + Q.day + '</b><button class="pbtn" id="qx">✕</button></div>' + Q.ct.map(c => { const p = prog(c), pc = Math.round(p / c.t * 100); return '<div class="row"><b>' + (c.done ? '✔ ' : c.id === 'earn' ? '★ ' : '○ ') + POOL[c.id].n + (c.id === 'earn' ? ' (главный)' : '') + '</b><br>' + POOL[c.id].d(c) + '<br>' + (c.id === 'calm' ? '' : p + ' / ' + c.t) + '<div class="bar"><i style="width:' + pc + '%"></i></div></div>'; }).join('') +
    '<div style="font-size:12px;opacity:.8;margin-top:6px">Квота сдана, если выполнена выручка и хотя бы один из двух остальных контрактов. Каждый дополнительный даёт премию, все три — особую награду. Провал: −25% монет, второй −50%, третий возвращает на два дня назад. Если тебя ранили ночью, а выручка набрана наполовину, Центр даёт отсрочку.<br>Провалов подряд: ' + (Q.fails || 0) + '/3 · серия: ' + (Q.streak || 0) + ' · норма ×' + (Q.mul || 1).toFixed(2) + '</div>';
  ov.querySelector('#qx').onclick = () => ov.classList.add('hide');
}
const btn = document.createElement('div'); btn.className = 'btn'; btn.id = 'bQuota'; btn.textContent = '📋'; btn.style.cssText = 'right:14px;top:214px;width:52px;height:52px;font-size:24px'; document.body.appendChild(btn);
btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (ov.classList.contains('hide')) { render(); ov.classList.remove('hide'); } else ov.classList.add('hide'); });
window.QUOTA = { tick, hudLine, need, base: d => Math.round(baseNeed(d) * mul() / 5) * 5, gen };
};
