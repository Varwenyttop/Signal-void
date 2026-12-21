// Звук и «режиссёр внезапностей»: процедурная музыка, голоса монстров, ветер, гул станций, стингеры,
// а также события-сюрпризы: шаги за спиной, лицо в окне, неподвижный силуэт вдали.
window.SFX_INIT = function (X) {
const RAD = ['Центр вызывает Эхо-семь. Ответьте.', 'Эхо-семь, мы теряем вас. Повторите приём.', 'Оператор, не выходите из дома после темноты.', 'Говорит Ковалёв. Не слушайте сигнал до конца.', 'Квота ждёт. Центр напоминает: контракты не сдаются сами.', 'Проверьте тарелки. Одна из станций молчит.', 'Эхо-семь, в эфире посторонний голос. Не отвечайте ему.', 'Мы слышим дыхание на вашей частоте.', 'Оператор, вы одни на станции?', 'Повторяю: не открывайте дверь, если стучат по сигналу.', 'Сигнал идёт не из бункера. Он идёт к вам.', 'Эхо-семь, конец связи. Береги себя.'];
  const THREE = X.THREE, scene = X.scene, camera = X.camera, P = X.P, GFX = X.GFX, EXTRA = X.EXTRA;
  const rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[(Math.random() * a.length) | 0];
  let ac = null, master, musicBus, sfxBus, rev, noiseBuf, windG, windF, droneG, tensG, padBus;
  const fw = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // ---------------- движок ----------------
  function boot() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master = ac.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.55; rev.connect(rg); rg.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master); const ms = ac.createGain(); ms.gain.value = 0.8; musicBus.connect(ms); ms.connect(rev);
    sfxBus = ac.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master); const ss = ac.createGain(); ss.gain.value = 0.35; sfxBus.connect(ss); ss.connect(rev);
    startBeds();
  }
  addEventListener('pointerdown', boot); addEventListener('keydown', boot); addEventListener('touchstart', boot, { passive: true });
  const ready = () => ac && ac.state === 'running';
  function noiseSrc(loop) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; if (loop) s.playbackRate.value = rnd(0.8, 1.2); return s; }
  const panner = p => { const n = ac.createStereoPanner(); n.pan.value = cl(p || 0, -1, 1); return n; };
  // направление и громкость по расстоянию
  function spat(x, z) { camera.getWorldDirection(fw); rt.crossVectors(fw, up).normalize(); const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1; return { pan: cl((rt.x * dx + rt.z * dz) / d, -1, 1), d, k: Math.pow(cl(1 - d / 70, 0, 1), 1.6) }; }
  function env(g, t, a, hold, r, v) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.setValueAtTime(Math.max(0.0002, v), t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); }
  // ---------------- синтез ----------------
  function bell(f, v, pan) {
    const t = ac.currentTime, g = ac.createGain(), p = panner(pan); g.connect(p); p.connect(musicBus);
    for (const [m, a, dec] of [[1, 1, 5], [2.76, 0.35, 2.4], [5.4, 0.12, 1.2], [0.5, 0.4, 6]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.setValueAtTime(v * a, t); og.gain.exponentialRampToValueAtTime(0.0001, t + dec); o.connect(og); og.connect(g); o.start(t); o.stop(t + dec + 0.1); }
    g.gain.value = 1;
  }
  function padChord(freqs, v, dur) {
    const t = ac.currentTime, g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6; g.connect(lp); lp.connect(musicBus);
    env(g, t, dur * 0.45, 0, dur * 0.55, v);
    for (const f of freqs) for (const dt of [-6, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(g); o.start(t); o.stop(t + dur + 0.2); }
  }
  function growl(v, pan, dur, f0) {
    const t = ac.currentTime, d = dur || 1.1, g = ac.createGain(), lp = ac.createBiquadFilter(), p = panner(pan); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 3; g.connect(lp); lp.connect(p); p.connect(sfxBus); env(g, t, 0.12, d * 0.4, d * 0.5, v);
    const o = ac.createOscillator(); o.type = 'sawtooth'; const f = f0 || rnd(48, 70); o.frequency.setValueAtTime(f * 1.3, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + d); const am = ac.createOscillator(), ag = ac.createGain(); am.frequency.value = rnd(18, 34); ag.gain.value = 0.5; am.connect(ag); const mg = ac.createGain(); mg.gain.value = 0.55; ag.connect(mg.gain); o.connect(mg); mg.connect(g);
    const n = noiseSrc(true), nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.setValueAtTime(260, t); nf.frequency.linearRampToValueAtTime(140, t + d); nf.Q.value = 1.4; const ng = ac.createGain(); ng.gain.value = 0.5; n.connect(nf); nf.connect(ng); ng.connect(g);
    o.start(t); am.start(t); n.start(t); o.stop(t + d + 0.1); am.stop(t + d + 0.1); n.stop(t + d + 0.1);
  }
  function screech(v, pan) {
    const t = ac.currentTime, d = rnd(0.5, 0.8), g = ac.createGain(), bp = ac.createBiquadFilter(), p = panner(pan); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2; g.connect(bp); bp.connect(p); p.connect(sfxBus); env(g, t, 0.03, d * 0.4, d * 0.55, v);
    const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(700, 1000), t); o.frequency.exponentialRampToValueAtTime(rnd(2600, 3800), t + d * 0.5); o.frequency.exponentialRampToValueAtTime(900, t + d); m.frequency.value = rnd(40, 90); mg.gain.value = 500; m.connect(mg); mg.connect(o.frequency); o.connect(g); o.start(t); m.start(t); o.stop(t + d + 0.1); m.stop(t + d + 0.1);
  }
  function howl(v, pan) {
    const t = ac.currentTime, d = rnd(2.2, 3.2), g = ac.createGain(), p = panner(pan); g.connect(p); p.connect(sfxBus); env(g, t, 0.5, d * 0.5, d * 0.5, v);
    const o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'triangle'; const f = rnd(260, 340); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + d * 0.45); o.frequency.exponentialRampToValueAtTime(f * 1.3, t + d); vib.frequency.value = 5.5; vg.gain.value = 14; vib.connect(vg); vg.connect(o.frequency);
    const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 2; o.connect(f1); f1.connect(g); o.start(t); vib.start(t); o.stop(t + d + 0.1); vib.stop(t + d + 0.1);
  }
  function cry(v, pan) { // плач: «голос» с вибрато и формантами
    const t = ac.currentTime, d = rnd(2.2, 3.4), g = ac.createGain(), p = panner(pan); g.connect(p); p.connect(sfxBus); env(g, t, 0.35, d * 0.55, d * 0.4, v);
    const o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; const f = rnd(330, 420); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.78, t + d); vib.frequency.value = 5; vg.gain.value = 11; vib.connect(vg); vg.connect(o.frequency);
    for (const [ff, q, a] of [[720, 6, 1], [1180, 8, 0.6], [2600, 10, 0.25]]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = ac.createGain(); bg.gain.value = a; o.connect(b); b.connect(bg); bg.connect(g); }
    const n = noiseSrc(true), nb = ac.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 1900; nb.Q.value = 0.8; const ng = ac.createGain(); ng.gain.value = 0.35; n.connect(nb); nb.connect(ng); ng.connect(g);
    const tr = ac.createOscillator(), tg = ac.createGain(); tr.frequency.value = 7.5; tg.gain.value = 0.3; tr.connect(tg); tg.connect(g.gain);
    o.start(t); vib.start(t); n.start(t); tr.start(t); [o, vib, n, tr].forEach(x => x.stop(t + d + 0.1));
  }
  function whisper(v, pan, n) { // шёпот: слоги-фильтры шума
    const t0 = ac.currentTime, cnt = n || 6, p = panner(pan); p.connect(sfxBus);
    for (let i = 0; i < cnt; i++) { const t = t0 + i * rnd(0.16, 0.26), d = rnd(0.09, 0.2), s = noiseSrc(true), g = ac.createGain(), b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(); b1.type = b2.type = 'bandpass'; b1.frequency.value = rnd(700, 1400); b2.frequency.value = rnd(2200, 3800); b1.Q.value = b2.Q.value = 5; s.connect(b1); s.connect(b2); b1.connect(g); b2.connect(g); g.connect(p); env(g, t, 0.02, d * 0.5, d * 0.5, v * rnd(0.6, 1)); s.start(t); s.stop(t + d + 0.1); }
  }
  function breathe(v, pan) {
    const t = ac.currentTime, d = rnd(1.4, 2.2), s = noiseSrc(true), b = ac.createBiquadFilter(), g = ac.createGain(), p = panner(pan); b.type = 'bandpass'; b.frequency.value = rnd(600, 1000); b.Q.value = 1.1; s.connect(b); b.connect(g); g.connect(p); p.connect(sfxBus); env(g, t, d * 0.4, 0.05, d * 0.55, v); s.start(t); s.stop(t + d + 0.1);
  }
  function clicks(v, pan, n) {
    const t0 = ac.currentTime, p = panner(pan); p.connect(sfxBus);
    for (let i = 0; i < (n || 8); i++) { const t = t0 + i * rnd(0.05, 0.13), s = noiseSrc(false), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = 'highpass'; h.frequency.value = rnd(2500, 4200); s.connect(h); h.connect(g); g.connect(p); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03); s.start(t); s.stop(t + 0.05); }
  }
  function thump(v, pan, f) { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), p = panner(pan); o.frequency.setValueAtTime(f || 90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.25); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g); g.connect(p); p.connect(sfxBus); o.start(t); o.stop(t + 0.45);
    const s = noiseSrc(false), lp = ac.createBiquadFilter(), ng = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; s.connect(lp); lp.connect(ng); ng.connect(p); ng.gain.setValueAtTime(v * 0.7, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.start(t); s.stop(t + 0.15); }
  function stinger(v) { // внезапный удар: провал музыки, шум, диссонанс, низкий бум
    const t = ac.currentTime, vv = v || 0.8; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(0.0001, t); musicBus.gain.linearRampToValueAtTime(0.55, t + 6);
    const s = noiseSrc(false), g = ac.createGain(); s.connect(g); g.connect(sfxBus); g.gain.setValueAtTime(vv * 0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); s.start(t); s.stop(t + 1);
    for (const f of [233, 247, 349, 370]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 2.4); og.gain.setValueAtTime(vv * 0.16, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 2.4); o.connect(og); og.connect(sfxBus); o.start(t); o.stop(t + 2.5); }
    thump(vv * 1.1, 0, 70);
  }
  const duck = (sec) => { if (!ac) return; const t = ac.currentTime; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t); musicBus.gain.linearRampToValueAtTime(0.0001, t + 0.3); musicBus.gain.linearRampToValueAtTime(0.55, t + (sec || 3)); };
  // ---------------- постоянные слои: ветер, дрон, напряжение ----------------
  function startBeds() {
    const w = noiseSrc(true), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7; windF = bp; windG = ac.createGain(); windG.gain.value = 0.0; w.connect(bp); bp.connect(windG); windG.connect(sfxBus); w.start();
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 250; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    droneG = ac.createGain(); droneG.gain.value = 0; const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 160; droneG.connect(dl); dl.connect(musicBus);
    for (const [f, dt] of [[36.7, -4], [36.7, 5], [55, 0], [73.4, 3]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(droneG); o.start(); }
    const dlf = ac.createOscillator(), dlg = ac.createGain(); dlf.frequency.value = 0.07; dlg.gain.value = 50; dlf.connect(dlg); dlg.connect(dl.frequency); dlf.start();
    tensG = ac.createGain(); tensG.gain.value = 0; tensG.connect(musicBus); const tr = ac.createOscillator(), trg = ac.createGain(); tr.frequency.value = 6.5; trg.gain.value = 0.5; tr.connect(trg); trg.connect(tensG.gain); tr.start();
    for (const f of [466, 493, 698, 740, 932]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f; og.gain.value = 0.045; o.connect(og); og.connect(tensG); o.start(); }
  }
  // ---------------- музыка ----------------
  const SCALE = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440, 523.3, 587.3];
  const CHORDS = [[73.4, 110, 146.8, 174.6], [58.3, 87.3, 116.5, 174.6], [65.4, 98, 130.8, 196], [55, 82.4, 110, 164.8]];
  let mood = { night: 0, fear: 0, near: 99, inCab: false, term: false, top: false }, bellT = 4, padT = 8, arpT = 0, hbT = 0, ci = 0;
  function musicTick(dt) {
    if (!ready()) return;
    const calm = cl(1 - mood.fear * 1.3 - (mood.near < 30 ? 0.4 : 0), 0, 1), nt = mood.night;
    const t = ac.currentTime;
    droneG.gain.setTargetAtTime((0.035 + nt * 0.05 + mood.fear * 0.06) * (X.started() ? 1 : 0.5), t, 0.6);
    tensG.gain.setTargetAtTime(cl(mood.fear * 0.9 + (mood.near < 22 ? 0.35 : 0), 0, 1) * 0.5, t, 0.5);
    const base = 0.018 + nt * 0.03 + (mood.top ? 0.05 : 0) + (mood.inCab ? -0.008 : 0.01); windG.gain.setTargetAtTime(Math.max(0.004, base), t, 0.8);
    windF.frequency.setTargetAtTime(380 + nt * 120 + (mood.top ? 500 : 0), t, 0.8);
    bellT -= dt; if (bellT <= 0 && calm > 0.3) { bellT = (mood.term ? rnd(2, 5) : rnd(7, 16)) / (0.5 + calm * 0.5) * (1 + nt * 0.6); const f = pick(SCALE) * (nt > 0.5 ? 0.5 : 1); bell(f, 0.05 * calm, rnd(-0.7, 0.7)); if (Math.random() < 0.3) setTimeout(() => ready() && bell(f * 1.5, 0.03 * calm, rnd(-0.7, 0.7)), rnd(500, 1400)); }
    padT -= dt; if (padT <= 0) { padT = rnd(14, 24); ci = (ci + 1 + ((Math.random() * 2) | 0)) % CHORDS.length; padChord(CHORDS[ci], (0.012 + nt * 0.01) * (0.4 + calm * 0.6), padT + 4); }
    if (mood.term) { arpT -= dt; if (arpT <= 0) { arpT = rnd(0.2, 0.45); const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'square'; o.frequency.value = pick(SCALE) * 2; lp.type = 'lowpass'; lp.frequency.value = 1400; o.connect(lp); lp.connect(g); g.connect(musicBus); g.gain.setValueAtTime(0.012, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.22); o.start(); o.stop(ac.currentTime + 0.25); } }
    if (mood.fear > 0.45 || mood.near < 14) { hbT -= dt; const rate = 0.95 - cl(mood.fear, 0, 1) * 0.45; if (hbT <= 0) { hbT = rate; thump(0.18 + mood.fear * 0.18, 0, 62); setTimeout(() => ready() && thump(0.12 + mood.fear * 0.12, 0, 52), 170); } }
  }
  // ---------------- голоса монстров ----------------
  function beastVoice(b, d, dt) {
    const g = b.g.position, sp = spat(g.x, g.z); if (sp.k <= 0.01) return; b._vo = (b._vo === undefined ? rnd(0.5, 3) : b._vo) - dt; if (b._vo > 0) return;
    const v = sp.k, hunt = b.state === 'hunt' || b.state === 'lunge' || b.state === 'rush';
    switch (b.kind) {
      case 'hound': b._vo = hunt ? rnd(1.2, 2.4) : rnd(3.5, 7); if (hunt && Math.random() < 0.35) howl(0.22 * v, sp.pan); else if (d < 16 && Math.random() < 0.6) { breathe(0.2 * v, sp.pan); setTimeout(() => ready() && growl(0.3 * v, sp.pan, 0.9), 700); } else growl(0.32 * v, sp.pan, rnd(0.8, 1.4)); break;
      case 'crawler': b._vo = hunt ? rnd(0.9, 1.8) : rnd(2.5, 5); if (b.state === 'lunge') screech(0.3 * v, sp.pan); else clicks(0.22 * v, sp.pan, (rnd(6, 14)) | 0); break;
      case 'weeper': b._vo = rnd(5, 9); if (Math.random() < 0.5) cry(0.2 * v, sp.pan); else whisper(0.2 * v, sp.pan, 7); break;
      case 'leech': b._vo = rnd(4, 8); breathe(0.22 * v, sp.pan); growl(0.22 * v, sp.pan, 2.2, 38); if (Math.random() < 0.5) clicks(0.12 * v, sp.pan, 12); break;
    }
  }
  // ---------------- окружение: гул станций, скрипы, радио ----------------
  let stT = 0, creakT = rnd(12, 25), radioT = rnd(40, 90), stHum = null;
  function stations(dt) {
    if (!window.DISHNET) return; stT -= dt; if (stT > 0) return; stT = 1.3 + Math.random() * 0.4;
    let best = null, bd = 1e9; for (const s of DISHNET.stations()) { const dd = Math.hypot(s.x - P.x, s.z - P.z); if (dd < bd) { bd = dd; best = s; } }
    if (!best || bd > 38) return; const sp = spat(best.x, best.z), v = cl(1 - bd / 38, 0, 1);
    if (best.ok) { const o = ac.createOscillator(), g = ac.createGain(), p = panner(sp.pan); o.type = 'sine'; o.frequency.value = 62; o.connect(g); g.connect(p); p.connect(sfxBus); env(g, ac.currentTime, 0.4, 0.6, 0.5, 0.05 * v); o.start(); o.stop(ac.currentTime + 1.6); if (Math.random() < 0.25) { const b = ac.createOscillator(), bg = ac.createGain(); b.frequency.value = 1320; b.connect(bg); bg.connect(p); bg.gain.setValueAtTime(0.02 * v, ac.currentTime); bg.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.12); b.start(); b.stop(ac.currentTime + 0.15); } }
    else { clicks(0.2 * v, sp.pan, (rnd(3, 9)) | 0); const s = noiseSrc(false), bp = ac.createBiquadFilter(), g = ac.createGain(), p = panner(sp.pan); bp.type = 'bandpass'; bp.frequency.value = 3000; s.connect(bp); bp.connect(g); g.connect(p); p.connect(sfxBus); g.gain.setValueAtTime(0.1 * v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.35); s.start(); s.stop(ac.currentTime + 0.4); }
  }
  function ambience(dt) {
    creakT -= dt; if (creakT <= 0) { creakT = rnd(14, 32); if (mood.inCab || mood.night > 0.5) { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(), p = panner(rnd(-0.8, 0.8)); o.type = 'sawtooth'; const f = rnd(70, 120); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(0.6, 1.5), t + 0.7); bp.type = 'bandpass'; bp.frequency.value = rnd(300, 700); bp.Q.value = 6; o.connect(bp); bp.connect(g); g.connect(p); p.connect(sfxBus); env(g, t, 0.1, 0.3, 0.4, 0.07); o.start(t); o.stop(t + 0.9); } }
    radioT -= dt; if (radioT <= 0) { radioT = rnd(60, 140); if (mood.inCab && mood.night > 0.4 && !mood.term) { const t = ac.currentTime, s = noiseSrc(false), bp = ac.createBiquadFilter(), g = ac.createGain(), p = panner(rnd(-0.5, 0.5)); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(2800, t + 1.2); s.connect(bp); bp.connect(g); g.connect(p); p.connect(sfxBus); env(g, t, 0.05, 0.9, 0.35, 0.05); s.start(t); s.stop(t + 1.5); if (window.VOICE && Math.random() < 0.7) { const k = (Math.random() * RAD.length) | 0; setTimeout(() => { VOICE.play('rad' + k, 0.5); if (X.toast) X.toast('📻 ' + RAD[k], 4500); }, 900); } } }
  }
  // ---------------- события-сюрпризы ----------------
  const MAT = {
    blk: new THREE.MeshBasicMaterial({ color: 0x040405 }), pale: new THREE.MeshBasicMaterial({ color: 0xaaa79c }), eye: new THREE.MeshBasicMaterial({ color: 0xff2a14 }), hole: new THREE.MeshBasicMaterial({ color: 0x000000 })
  };
  function figure(tall) {
    const g = new THREE.Group(), s = tall || 1; const add = (geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; };
    add(new THREE.CylinderGeometry(0.12, 0.17, 1.15, 8), MAT.blk, 0, 1.2, 0); add(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 6), MAT.blk, -0.09, 0.4, 0); add(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 6), MAT.blk, 0.09, 0.4, 0);
    add(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 6), MAT.blk, 0, 1.9, 0);
    const head = add(new THREE.SphereGeometry(0.13, 10, 8), MAT.pale, 0, 2.1, 0.01); head.scale.set(0.85, 1.4, 0.95);
    for (const x of [-1, 1]) { add(new THREE.SphereGeometry(0.03, 6, 5), MAT.hole, x * 0.05, 2.13, 0.1); add(new THREE.SphereGeometry(0.008, 5, 4), MAT.eye, x * 0.05, 2.13, 0.125); }
    add(new THREE.BoxGeometry(0.09, 0.14, 0.02), MAT.hole, 0, 2.0, 0.1);
    for (const x of [-1, 1]) { const arm = add(new THREE.CylinderGeometry(0.03, 0.02, 1.5, 5), MAT.blk, x * 0.22, 1.0, 0.05, 0, 0, x * 0.08); for (let f = 0; f < 4; f++) add(new THREE.CylinderGeometry(0.006, 0.003, 0.35, 4), MAT.blk, x * 0.27 + (f - 1.5) * 0.015, 0.2, 0.05, 0, 0, x * 0.05); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x8aa0c0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(1.8, 3.2, 1); halo.position.y = 1.2; g.add(halo);
    g.scale.setScalar(s); return g;
  }
  let J = { t: rnd(100, 170), ev: null, cd: 0 };
  function lookDot(x, z) { camera.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z) || 1, dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1; return (fw.x * dx + fw.z * dz) / (l * d); }
  function endEvent() { if (J.ev && J.ev.obj) scene.remove(J.ev.obj); J.ev = null; J.t = rnd(90, 190) / (1 + Math.min(0.6, (X.day() - 1) * 0.08)); }
  function startEvent() {
    if (X.busy() || X.dead() || X.hid() || X.term()) { J.t = 15; return; }
    const outside = !X.inCab(P.x, P.z);
    if (!outside) { // лицо и руки в окне
      const ws = (GFX.windows || []).filter(w => w.entry && !w.broken); if (!ws.length) { J.t = 30; return; }
      ws.sort((a, b) => Math.hypot(a.g.position.x - P.x, a.g.position.z - P.z) - Math.hypot(b.g.position.x - P.x, b.g.position.z - P.z)); const w = ws[0];
      const ox = w.out.x, oz = w.out.z, ix = w.inn.x, iz = w.inn.z, dl = Math.hypot(ox - ix, oz - iz) || 1, ux = (ox - ix) / dl, uz = (oz - iz) / dl;
      const o = new THREE.Group(); o.position.set(w.g.position.x + ux * 0.28, w.g.position.y, w.g.position.z + uz * 0.28); o.rotation.y = Math.atan2(-ux, -uz);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), MAT.pale); face.scale.set(0.9, 1.45, 0.6); o.add(face);
      for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), MAT.hole); e.position.set(x * 0.065, 0.08, 0.09); o.add(e); const r = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 4), MAT.eye); r.position.set(x * 0.065, 0.08, 0.125); o.add(r); }
      const mo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.02), MAT.hole); mo.position.set(0, -0.13, 0.1); o.add(mo);
      for (const x of [-1, 1]) for (let f = 0; f < 5; f++) { const fi = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.28, 5), MAT.pale); fi.position.set(x * (0.32 + f * 0.035), -0.1 + (f % 2) * 0.05, 0.04); fi.rotation.z = x * (0.2 + f * 0.12); o.add(fi); }
      o.visible = false; scene.add(o);
      J.ev = { kind: 'window', t: 0, obj: o, w, ph: 0, ux, uz, sp: spat(w.g.position.x, w.g.position.z) }; return;
    }
    const k = Math.random();
    camera.getWorldDirection(fw); const base = Math.atan2(fw.x, fw.z);
    if (k < 0.5) { // шаги за спиной, затем силуэт
      const a = base + Math.PI + rnd(-0.5, 0.5), r = 11; const x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (GFX.surface(x, z) === 'water') { J.t = 20; return; }
      const f = figure(1); f.position.set(x, X.hgt(x, z), z); f.visible = false; scene.add(f);
      J.ev = { kind: 'behind', t: 0, obj: f, x, z, ph: 0, a }; return;
    }
    const a = base + rnd(-0.35, 0.35), r = rnd(22, 34), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (GFX.surface(x, z) === 'water' || X.hgt(x, z) < -0.5) { J.t = 20; return; }
    const f = figure(1.12); f.position.set(x, X.hgt(x, z), z); f.rotation.y = Math.atan2(P.x - x, P.z - z); f.visible = false; scene.add(f); J.ev = { kind: 'watcher', t: 0, obj: f, x, z, ph: 0, seen: 0, yaw0: base };
  }
  function runEvent(dt) {
    const e = J.ev; e.t += dt;
    if (X.dead() || X.busy()) return endEvent();
    if (e.kind === 'window') {
      if (e.ph === 0) { if (e.t < 0.1) { thump(0.35, e.sp.pan, 120); } if (e.t > 0.3 && e.t < 0.35) thump(0.35, e.sp.pan, 110); if (e.t > 1.2) { e.ph = 1; e.t = 0; e.obj.visible = true; thump(1.0, e.sp.pan, 80); stinger(0.9); X.bump(0.9); GFX.flicker = 1; } }
      else if (e.ph === 1) { e.obj.position.x += (Math.random() - 0.5) * 0.01; if (e.t > 0.35 && e.t < 0.4) thump(0.8, e.sp.pan, 100); if (e.t > 0.9 && e.t < 0.95) thump(0.8, e.sp.pan, 95); if (e.t > 1.6) { e.obj.visible = false; e.ph = 2; e.t = 0; clicks(0.3, e.sp.pan, 10); } }
      else if (e.t > 1.5) endEvent();
    } else if (e.kind === 'behind') {
      camera.getWorldDirection(fw); const base = Math.atan2(fw.x, fw.z);
      if (e.ph === 0) { const sp = spat(e.x, e.z); const iv = Math.max(0.16, 0.5 - (e.step || 0) * 0.05); if (!e.step || e.t > iv) { e.step = (e.step || 0) + 1; thump(0.12 + e.step * 0.03, sp.pan * 0.8, 150); e.t = 0; } if (e.step > 7) { e.ph = 1; e.t = 0; e.obj.visible = true; whisper(0.28, sp.pan, 5); } }
      else if (e.ph === 1) { const dt2 = lookDot(e.x, e.z); if (dt2 > 0.55 && e.t > 0.25) { e.ph = 2; e.t = 0; stinger(1); X.bump(1); } else if (e.t > 7) endEvent(); }
      else if (e.t > 0.5) endEvent();
    } else if (e.kind === 'watcher') {
      const dd = Math.hypot(e.x - P.x, e.z - P.z), vis = lookDot(e.x, e.z) > 0.8;
      if (e.ph === 0) { e.obj.visible = true; e.ph = 1; e.t = 0; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(900, ac.currentTime); o.frequency.exponentialRampToValueAtTime(2600, ac.currentTime + 4); o.connect(g); g.connect(sfxBus); env(g, ac.currentTime, 2, 1.5, 0.6, 0.03); o.start(); o.stop(ac.currentTime + 4.3); }
      if (vis) e.seen += dt; else if (e.seen > 0.5) { e.obj.visible = false; clicks(0.25, 0, 6); return endEvent(); }
      if ((e.seen > 3.2 && Math.random() < dt * 0.6) || dd < 14) { e.obj.visible = false; X.bump(0.6); whisper(0.3, 0, 4); duck(3); return endEvent(); }
      if (e.t > 14) endEvent();
    }
  }
  // ---------------- главный цикл ----------------
  let mt = 0, sinceStinger = 30; const seenBeast = new WeakSet();
  const up0 = EXTRA.update;
  EXTRA.update = function (dt, p, moving, api) {
    if (up0) up0.apply(this, arguments);
    if (!ready() || !X.started()) return;
    try {
      mt -= dt; sinceStinger += dt;
      if (mt <= 0) { mt = 0.4; const list = window.BEASTS ? BEASTS.list() : []; let near = 99; for (const b of list) near = Math.min(near, Math.hypot(b.g.position.x - P.x, b.g.position.z - P.z)); const m = X.main && X.main(); if (m && m.g) near = Math.min(near, Math.hypot(m.g.position.x - P.x, m.g.position.z - P.z));
        mood = { night: cl(Number(X.night()) || 0, 0, 1), fear: cl(X.fear() || 0, 0, 1), near, inCab: X.inCab(P.x, P.z), term: X.term(), top: !!(window.TOWER && TOWER.top()) }; }
      musicTick(dt); stations(dt); ambience(dt);
      if (window.BEASTS) for (const b of BEASTS.list()) { const d = Math.hypot(b.g.position.x - P.x, b.g.position.z - P.z); beastVoice(b, d, dt); if (!seenBeast.has(b) && d < 15 && mood.night > 0.3 && sinceStinger > 25) { seenBeast.add(b); sinceStinger = 0; stinger(0.75); } }
      const m = X.main && X.main(); if (m && m.g) { m._vo = (m._vo === undefined ? rnd(3, 8) : m._vo) - dt; const d = Math.hypot(m.g.position.x - P.x, m.g.position.z - P.z); if (m._vo <= 0 && d < 45) { m._vo = rnd(6, 14); const sp = spat(m.g.position.x, m.g.position.z); if (Math.random() < 0.5) whisper(0.3 * Math.max(0.2, sp.k * 1.3), sp.pan, 6); else growl(0.35 * Math.max(0.2, sp.k * 1.3), sp.pan, rnd(1.2, 2)); } }
      if (X.night() > 0.5 && !X.dead()) { if (J.ev) runEvent(dt); else { J.t -= dt; if (J.t <= 0) startEvent(); } } else if (J.ev) endEvent();
    } catch (e) { console.error('sfx', e); }
  };
  window.SFX = { knockAt: (x, z) => { if (!ready()) return; const sp = spat(x, z); for (let i = 0; i < 3; i++) setTimeout(() => ready() && thump(0.55, sp.pan, 110), i * 550 + rnd(0, 60)); }, breath: (x, z) => { if (!ready()) return; const sp = spat(x, z); breathe(0.3 * Math.max(0.3, 1 - sp.d / 12), sp.pan); }, stinger: v => ready() && stinger(v), growl: (v, p) => ready() && growl(v || 0.4, p || 0), scream: (v, p) => ready() && screech(v || 0.5, p || 0), whisper: (v, p, n) => ready() && whisper(v || 0.3, p || 0, n), thump: (v, p, f) => ready() && thump(v || 0.5, p || 0, f), event: () => { if (!J.ev) startEvent(); }, state: () => ({ ready: ready(), ev: J.ev && J.ev.kind, t: J.t }) };
};
