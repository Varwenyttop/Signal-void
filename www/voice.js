// Голоса записей и звуки окружения
(function () {
let cur = null, ac = null;
window.VOICE = {
  play(name, vol) {
    if (cur) cur.pause();
    cur = new Audio('voice/' + name + '.mp3'); cur.volume = Math.max(0, Math.min(1, vol === undefined ? 1 : vol));
    cur.play().catch(() => {});
  }
};
addEventListener('pointerdown', () => { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); });
function tone(f0, f1, dur, vol, type, delay, pan) {
  const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  p.pan.value = pan || 0; o.connect(g).connect(p).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
const many = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const night = [
  p => { tone(390, 340, 0.45, 0.05, 'sine', 0, p); tone(370, 310, 0.8, 0.05, 'sine', 0.65, p); },          // сова
  p => many(14, i => tone(4300, 4200, 0.04, 0.012, 'sine', i * 0.07, p)),                                  // сверчки
  p => { tone(280, 520, 1.2, 0.03, 'triangle', 0, p); tone(520, 240, 2, 0.03, 'triangle', 1.2, p); },      // вой
  p => many(5, i => tone(90 + Math.random() * 60, 60, 0.12, 0.05, 'sawtooth', i * 0.14, p))                // скрип
];
const day = [
  p => many(4, i => tone(2600 + Math.random() * 900, 3600, 0.09, 0.025, 'sine', i * 0.13, p)),             // птица
  p => many(9, i => tone(900, 500, 0.03, 0.05, 'square', i * 0.055, p)),                                   // дятел
  p => { tone(1900, 2300, 0.3, 0.025, 'sine', 0, p); tone(2300, 1500, 0.4, 0.025, 'sine', 0.35, p); }
];
(function loop() {
  setTimeout(loop, 3000 + Math.random() * 9000);
  if (!ac || document.hidden || !window.__sv || !window.VOICE.dark) return;
  const s = VOICE.dark() ? night : day; s[(Math.random() * s.length) | 0](Math.random() * 1.6 - 0.8);
})();
})();
