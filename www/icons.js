// Единый набор иконок (линейные SVG в стиле терминала). Все эмодзи в интерфейсе заменяются автоматически.
(function () {
const S = (b, extra) => b; const ICONS = {
  batt: '<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21 11v3M6.5 11v3M9.5 11v3M12.5 11v3"/>',
  cell: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M21.5 10.5v3M11 9l-2.5 3.5h3L9 16"/>',
  can: '<path d="M6 7h12v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 7c0-1.2 2.7-2 6-2s6 .8 6 2M6 11.5h12M6 15.5h12"/>',
  water: '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2 2.2"/>',
  cloth: '<path d="M4 7l8-3 8 3v10l-8 3-8-3z"/><path d="M4 7l8 3 8-3M12 10v10"/>',
  wire: '<path d="M4 18c0-6 4-6 6-6s4-6 6-6 4 3 4 6"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="12" r="1.6"/><path d="M8 14c0-2 2-2 3-2"/>',
  board: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><rect x="8" y="9" width="5" height="5"/><path d="M15 9h3M15 12h3M2 9h2M2 14h2M10 3v2M14 19v2"/>',
  scrap: '<path d="M12 3l7 4v6l-7 4-7-4V7z"/><circle cx="12" cy="10" r="2.3"/><path d="M12 17v4M9 21h6"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  tape: '<circle cx="11" cy="12" r="8"/><circle cx="11" cy="12" r="3"/><path d="M19 12h3l-1 3"/>',
  plastic: '<path d="M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/><path d="M8 13h8M10 6h4"/>',
  tincan: '<ellipse cx="12" cy="6" rx="6" ry="2.5"/><path d="M6 6v12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V6M6 12c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>',
  medkit: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M12 10.5v6M9 13.5h6"/>',
  ration: '<rect x="3" y="9" width="18" height="10" rx="2"/><path d="M3 13h18M8 5l2 4M14 5l-1 4"/>',
  decoy: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  flare: '<path d="M8 21l6-11"/><path d="M12.5 9l3-5"/><path d="M16 6l3 1.2M14 3l1-2M18.5 10.5l2.5 1M10 5l-1.5-2"/>',
  lantern: '<path d="M9 4h6M12 2v2"/><path d="M8 8c0-2.2 1.8-4 4-4s4 1.8 4 4v9H8z"/><path d="M7 17h10l-1 3.5H8zM12 9v5"/>',
  alarm: '<path d="M6 17h12l-1.5-2v-5a4.5 4.5 0 0 0-9 0v5z"/><path d="M10 20a2 2 0 0 0 4 0M12 3v2"/>',
  backpack: '<path d="M8 7a4 4 0 0 1 8 0"/><rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 14h6M9 11h6"/>',
  plank: '<rect x="3" y="5" width="18" height="4.5" rx=".8"/><rect x="3" y="12" width="18" height="4.5" rx=".8"/><path d="M6 7.2h2M6 14.2h2M15 7.2h3M15 14.2h3M3 19.5h18"/>',
  cement: '<path d="M6 8l1.5-4h9L18 8v12H6z"/><path d="M9 12h6M9 15h4"/>',
  glass: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 17l8-9M8 12l4-5"/>',
  nails: '<path d="M12 3v13M8 3h8M12 16l-1.4 5h2.8z"/><path d="M5 9v9M3 9h4M5 18l-1 3h2z"/>',
  sheet: '<path d="M3 8l9-4 9 4v8l-9 4-9-4z"/><path d="M7.5 6.5v8M12 5v13M16.5 6.5v8"/>',
  fork: '<path d="M7 3v7a2 2 0 0 0 2 2v9M5 3v6M9 3v6M17 3c-2 2-2.5 5-2.5 8H17v10"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2 14a2 2 0 0 1 4 0v1h12v-1a2 2 0 0 1 4 0v4H2zM6 18v2M18 18v2"/>',
  build: '<path d="M3 21h18M7 21V5M7 5h13M7 5L3 9M17 5v5"/><rect x="15" y="10" width="4" height="3"/>',
  hammer: '<path d="M5 20l9-9"/><path d="M11 5l3-2 7 7-2 3-4-3z"/>',
  parcel: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  quota: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/>',
  players: '<circle cx="9" cy="9" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="8" r="2.2"/><path d="M16.5 13.5c3 .2 4.5 2.2 4.5 5"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  antenna: '<path d="M12 13v8M8 21h8"/><circle cx="12" cy="10" r="1.8"/><path d="M8 6a6 6 0 0 0 0 8M16 6a6 6 0 0 1 0 8M5 3a10 10 0 0 0 0 14M19 3a10 10 0 0 1 0 14"/>',
  disk: '<path d="M4 4h13l3 3v13H4z"/><rect x="7" y="4" width="9" height="6"/><rect x="7" y="14" width="10" height="6"/>',
  slider: '<path d="M5 4v16M12 4v16M19 4v16"/><rect x="3" y="14" width="4" height="3" rx=".8"/><rect x="10" y="7" width="4" height="3" rx=".8"/><rect x="17" y="11" width="4" height="3" rx=".8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M5 5l2.5 2.5M16.5 16.5L19 19M19 5l-2.5 2.5M7.5 16.5L5 19"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12"/>',
  wrench: '<path d="M14.5 4a4.5 4.5 0 0 0-4 6.5l-7 7a2 2 0 0 0 3 3l7-7a4.5 4.5 0 0 0 6.5-4l-3 3-3-1-1-3 3-3a4.5 4.5 0 0 0-2.5-.5z"/>',
  drone: '<rect x="9" y="10" width="6" height="4" rx="1"/><path d="M4 7h6M14 7h6M7 7V5M17 7V5M5 5h4M15 5h4M7 7l2 3M17 7l-2 3M12 14v3"/>',
  cart: '<path d="M3 4h3l2.5 11h9.5l2-8H7"/><circle cx="10" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  coffee: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2M8 3c0 1.5 1.5 1.5 1.5 3M12 3c0 1.5 1.5 1.5 1.5 3"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  check: '<path d="M4 12l5 5 11-11"/>', x: '<path d="M5 5l14 14M19 5L5 19"/>', plus: '<path d="M12 4v16M4 12h16"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 8l12 10M8 16L20 6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 5-4 5-4-5z"/>',
  sqR: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#e5413a" stroke="none"/>', sqB: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#3a7ae5" stroke="none"/>', sqY: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#e5c93a" stroke="none"/>',
};
const MAP = { '🔋': 'batt', '🥫': 'can', '💧': 'water', '🧵': 'cloth', '🔌': 'wire', '📟': 'board', '🔩': 'scrap', '💡': 'bulb', '🧷': 'tape', '🧴': 'plastic', '🥤': 'tincan', '💊': 'medkit', '🍱': 'ration', '📢': 'decoy', '🧨': 'flare', '🏮': 'lantern', '🪤': 'alarm', '🎒': 'backpack', '🪵': 'plank', '🧱': 'cement', '🪟': 'glass', '📌': 'nails', '🔲': 'sheet', '🍴': 'fork', '🏠': 'home', '🛋': 'sofa', '🏗': 'build', '🔨': 'hammer', '📦': 'parcel', '📋': 'quota', '👥': 'players', '💬': 'chat', '📡': 'antenna', '💾': 'disk', '🎚': 'slider', '⚙': 'gear', '🔎': 'search', '🔊': 'sound', '🔧': 'wrench', '🚁': 'drone', '🛒': 'cart', '☀': 'sun', '★': 'star', '☕': 'coffee', '⚠': 'warn', '✔': 'check', '✓': 'check', '✕': 'x', '✖': 'x', '✚': 'plus', '✂': 'scissors', '◈': 'coin', '🟥': 'sqR', '🟦': 'sqB', '🟨': 'sqY' };
const svg = (n, px) => '<svg class="ic" viewBox="0 0 24 24" width="' + (px || 18) + '" height="' + (px || 18) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || ICONS.parcel) + '</svg>';
const ICON = (n, px) => svg(n, px); ICON.names = () => Object.keys(ICONS); ICON.map = MAP; window.ICON = ICON;
const st = document.createElement('style'); st.textContent = '.ic{display:inline-block;width:1.15em;height:1.15em;vertical-align:-0.2em;flex:none;overflow:visible}'; document.head.appendChild(st);
const keys = Object.keys(MAP).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), RE = new RegExp('(' + keys.join('|') + ')\uFE0F?', 'g'), TEST = new RegExp(keys.join('|'));
const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, OPTION: 1, TITLE: 1, SVG: 1, svg: 1 };
function fix(node) {
  if (node.nodeType === 3) { const t = node.nodeValue; if (!t || !TEST.test(t)) return; const p = node.parentNode; if (!p || SKIP[p.nodeName]) return; const frag = document.createDocumentFragment(); let last = 0, m; RE.lastIndex = 0;
    while ((m = RE.exec(t))) { if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index))); const s = document.createElement('span'); s.className = 'icw'; s.style.cssText = 'display:inline-block;line-height:1'; s.innerHTML = svg(MAP[m[1]], 0).replace('width="0" height="0"', ''); frag.appendChild(s); last = m.index + m[0].length; }
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last))); p.replaceChild(frag, node); return; }
  if (node.nodeType !== 1 || SKIP[node.nodeName]) return; const w = document.createTreeWalker(node, 4, null), arr = []; let n; while ((n = w.nextNode())) arr.push(n); arr.forEach(fix);
}
let busy = false; const obs = new MutationObserver(ms => { if (busy) return; busy = true; try { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } } finally { busy = false; } });
const start = () => { fix(document.body); obs.observe(document.body, { childList: true, subtree: true, characterData: true }); };
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
