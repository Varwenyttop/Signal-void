// Места на карте, которые можно исследовать, и мелкие детали на земле
(function () {
const S = 56, used = new Set();
const H = (a, b, s) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function poi(i, j) {
  if (H(i, j, 1) > 0.6) return null;
  const x = i * S + (H(i, j, 2) - 0.5) * 30, z = j * S + (H(i, j, 3) - 0.5) * 30;
  if (Math.hypot(x, z) < 32 || GFX.surface(x, z) !== 'grass') return null;
  return { id: i + ',' + j, x, z, type: (H(i, j, 4) * 9) | 0, ry: H(i, j, 5) * 6.283 };
}
EXTRA.blocked = (x, z) => { const p = poi(Math.round(x / S), Math.round(z / S)); return !!p && Math.hypot(x - p.x, z - p.z) < 5; };

const notes = ['«Частота 104.6 повторяет моё имя. Я выключил приёмник, но она не умолкла».', '«Дрова у костра держи сухими. Свет — это всё, что у нас есть».', '«Антенна ловит то, чего ещё не передавали».', '«Если в окно смотрят — не подходи. Досчитай до десяти».', '«Колодец отвечает эхом. Иногда на секунду раньше».', '«Смена окончена. За мной так никто и не приехал».'];

const init = GFX.init;
GFX.init = function (renderer, scene) {
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c), C = (r, R, h, n) => new THREE.CylinderGeometry(r, R, h, n || 8);
  function bake(parts) {
    const pos = [], nor = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    for (const [geo, color, x, y, z, rx, ry, rz] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), one));
      c.set(color); const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { const k = 0.85 + H(i, color, 9) * 0.3; pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r * k, c.g * k, c.b * k); }
    }
    const g = new THREE.BufferGeometry(); [['position', pos], ['normal', nor], ['color', col]].forEach(([k, a]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3))); return g;
  }
  const wood = 0x5a3d26, metal = 0x50565c, rust = 0x7a4128, stone = 0x77756c, cloth = 0x4d5a36, dark = 0x1b1c1e;
  const wheels = [-1, 1].flatMap(a => [-1, 1].map(b => [C(0.36, 0.36, 0.26, 12), dark, a * 1.15, 0.36, b * 0.82, 1.5708]));
  const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r, i / n * 6.283));
  const T = [
    { r: 1.5, glow: [1.82, 0.75, 0.5], label: 'обыскать машину', parts: [[B(3.6, 0.6, 1.6), rust, 0, 0.7, 0], [B(1.8, 0.65, 1.5), rust, -0.3, 1.3, 0], [B(1.5, 0.4, 1.53), dark, -0.3, 1.36, 0], [B(0.1, 0.2, 1.7), metal, 1.85, 0.55, 0], [B(0.1, 0.2, 1.7), metal, -1.85, 0.55, 0], [B(1, 0.06, 1.5), rust, 1.45, 1.2, 0, 0, 0, 0.5], ...wheels],
      use: a => { const n = 15 + (Math.random() * 30 | 0); a.credits(n); a.toast('В багажнике нашлось: +◈' + n); a.noise(14); } },
    { r: 1.6, glow: [1.2, 0.25, 0.9], label: 'отдохнуть в палатке', parts: [[B(2.4, 0.06, 1.7), cloth, 0, 0.8, 0.55, 0.9], [B(2.4, 0.06, 1.7), cloth, 0, 0.8, -0.55, -0.9], [C(0.04, 0.04, 2.6, 5), wood, 0, 1.47, 0, 0, 0, 1.5708], [B(1.8, 0.12, 0.7), 0x6a3030, 0.3, 0.08, 0], [B(0.4, 0.35, 0.3), metal, 1.5, 0.18, 0.9], ...ring(8, 0.45, (x, z) => [new THREE.DodecahedronGeometry(0.14), stone, x + 2.3, 0.08, z]), [C(0.07, 0.07, 0.7), dark, 2.3, 0.1, 0, 0, 0.5, 1.5708]],
      use: a => { a.tea(); a.battery(); a.toast('Отдохнул. Силы и фонарь восстановлены.'); } },
    { r: 1.5, glow: [0, 2.35, 0], label: 'набрать воды из колодца', parts: [...ring(12, 0.85, (x, z, t) => [B(0.46, 0.8, 0.25), stone, x, 0.4, z, 0, 1.5708 - t]), [C(0.7, 0.7, 0.05, 14), 0x0a1520, 0, 0.3, 0], [B(0.12, 2.1, 0.12), wood, -0.9, 1.05, 0], [B(0.12, 2.1, 0.12), wood, 0.9, 1.05, 0], [C(0.07, 0.07, 1.8), wood, 0, 1.8, 0, 0, 0, 1.5708], [B(2.3, 0.08, 1), wood, 0, 2.25, 0.4, 0.6], [B(2.3, 0.08, 1), wood, 0, 2.25, -0.4, -0.6], [C(0.18, 0.14, 0.28), metal, 0.2, 1.2, 0]],
      use: a => { a.tea(); a.toast('Ледяная вода бодрит. Где-то внизу долго звенит ведро.'); a.noise(10); } },
    { r: 1.1, glow: [0.22, 1.35, 0.3], label: 'починить ретранслятор', parts: [[B(1.2, 0.2, 1.2), stone, 0, 0.1, 0], [B(0.7, 1.3, 0.5), metal, 0, 0.85, 0], [B(0.5, 0.35, 0.05), dark, 0, 1.15, 0.27], [C(0.03, 0.05, 3), metal, -0.2, 3, 0], [new THREE.TorusGeometry(0.4, 0.03, 5, 14), metal, -0.2, 3.6, 0], [C(0.5, 0.1, 0.18, 14), 0xb8b8b0, 0.25, 2.4, 0.1, 1.2], [C(0.025, 0.025, 1.5, 5), dark, 0.6, 0.05, 0.5, 0, 0.8, 1.5708]],
      use: a => { a.signal(); a.credits(10); a.toast('Ретранслятор ожил. В эфире новый сигнал, +◈10'); } },
    { r: 1.2, glow: [-0.45, 0.92, 0], label: 'прочитать записку', parts: [[B(2, 0.1, 0.55), wood, 0, 0.55, 0], [B(2, 0.45, 0.08), wood, 0, 1, -0.28, -0.15], [B(0.12, 0.55, 0.5), dark, -0.85, 0.27, 0], [B(0.12, 0.55, 0.5), dark, 0.85, 0.27, 0], [B(0.3, 0.01, 0.4), 0xd8d0b8, -0.45, 0.61, 0, 0, 0.4], [C(0.07, 0.07, 0.25), 0x3a6a4a, 0.55, 0.73, 0]],
      repeat: true,
      use: (a, p) => { const i = (H(p.x, p.z, 7) * notes.length) | 0; a.voice('note' + i); a.toast(notes[i], 7000); } },
    { r: 1.1, glow: [0, 2.05, 0.16], label: 'ударить в рельс (шум)', parts: [[B(0.14, 2.4, 0.14), wood, -0.8, 1.2, 0], [B(0.14, 2.4, 0.14), wood, 0.8, 1.2, 0], [B(1.9, 0.12, 0.16), wood, 0, 2.35, 0], [C(0.015, 0.015, 0.45, 4), dark, 0, 2.1, 0], [B(1.1, 0.16, 0.12), rust, 0, 1.82, 0], [B(0.08, 0.5, 0.08), metal, 0.65, 0.3, 0.2, 0, 0, 0.5]], repeat: true,
      use: a => { a.beep(620, 1.4, 0.3); a.noise(70); a.toast('Звон разносится далеко по лесу.'); } },
    { r: 0.9, glow: [0, 2.3, 0], label: 'снять трубку', repeat: true, parts: [[B(0.9, 2.2, 0.15), rust, 0, 1.1, -0.35], [B(0.15, 2.2, 0.8), rust, -0.45, 1.1, 0], [B(0.15, 2.2, 0.8), rust, 0.45, 1.1, 0], [B(1.1, 0.12, 0.95), metal, 0, 2.2, 0], [B(0.4, 0.5, 0.15), dark, 0, 1.3, -0.22], [C(0.05, 0.05, 0.35), dark, 0.16, 1.3, -0.1]],
      use: a => { a.beep(425, 0.8, 0.15); setTimeout(() => a.voice('lore' + (Math.random() * 12 | 0)), 1100); } },
    { r: 0.8, glow: [0, 0.75, 0], label: 'собрать грибы', parts: [[C(0.4, 0.5, 0.45), wood, 0, 0.22, 0], ...ring(9, 0.75, (x, z) => [C(0.03, 0.05, 0.2), 0xd8d0b8, x, 0.1, z]), ...ring(9, 0.75, (x, z) => [new THREE.ConeGeometry(0.11, 0.1, 8), 0x9a3020, x, 0.23, z])],
      use: a => { const n = 4 + (Math.random() * 9 | 0); a.tea(); a.credits(n); a.toast('Грибы собраны: силы вернулись, +◈' + n); } },
    { r: 1, glow: [0, 1.5, 0], label: 'включить брошенный магнитофон', repeat: true, parts: [[B(1.2, 0.08, 0.7), wood, 0, 0.75, 0], [B(0.1, 0.75, 0.6), wood, -0.5, 0.37, 0], [B(0.1, 0.75, 0.6), wood, 0.5, 0.37, 0], [B(0.7, 0.35, 0.3), metal, 0, 0.97, 0], [C(0.1, 0.1, 0.04, 12), dark, -0.18, 1, 0.16, 1.5708], [C(0.1, 0.1, 0.04, 12), dark, 0.18, 1, 0.16, 1.5708]],
      use: a => { a.beep(180, 0.15, 0.2); a.voice('note' + (Math.random() * 6 | 0)); } }
  ];
  init.apply(this, arguments);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), gm = new THREE.MeshBasicMaterial({ color: 0xffd27a }), gg = new THREE.SphereGeometry(0.06, 6, 5);
  T.forEach(t => { t.geo = bake(t.parts); });
  const live = new Map(); let cell = '', cs = [];
  const inst = (geo, color, cap) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1 }), cap); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); return m; };
  const peb = inst(new THREE.DodecahedronGeometry(0.11), stone, 700), stick = inst(C(0.02, 0.035, 0.9, 5), wood, 350), o = new THREE.Object3D();
  let dx = 1e9, dz = 1e9;
  function scatter(px, pz) {
    let np = 0, ns = 0; const bx = Math.floor(px / 4), bz = Math.floor(pz / 4);
    for (let i = bx - 9; i <= bx + 9; i++) for (let j = bz - 9; j <= bz + 9; j++) for (let k = 0; k < 3; k++) {
      const h = H(i, j, 20 + k); if (h > 0.62) continue; const x = (i + H(i, j, 30 + k)) * 4, z = (j + H(i, j, 40 + k)) * 4;
      if ((Math.abs(x) < 8 && z > -7 && z < 11) || GFX.surface(x, z) === 'water') continue;
      const isStick = k === 2, m = isStick ? stick : peb, n = isStick ? ns++ : np++; if (n >= m.instanceMatrix.count) continue;
      o.position.set(x, GFX.ground(x, z) + 0.03, z); o.rotation.set(isStick ? 1.5708 : h * 9, 0, h * 20); o.scale.setScalar(0.5 + h * 1.4); o.updateMatrix(); m.setMatrixAt(n, o.matrix);
    }
    peb.count = Math.min(np, 700); stick.count = Math.min(ns, 350); peb.instanceMatrix.needsUpdate = stick.instanceMatrix.needsUpdate = true;
  }
  const tick = GFX.tick;
  GFX.tick = function (dt, tt, gh, e, cp) {
    tick.apply(this, arguments);
    if (Math.hypot(cp.x - dx, cp.z - dz) > 6) { dx = cp.x; dz = cp.z; scatter(dx, dz); }
    const ci = Math.round(cp.x / S), cj = Math.round(cp.z / S); if (cell === ci + ',' + cj) return; cell = ci + ',' + cj;
    const want = new Map(); for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) { const p = poi(i, j); if (p) want.set(p.id, p); }
    for (const [id, p] of live) if (!want.has(id)) { scene.remove(p.mesh); live.delete(id); }
    for (const [id, p] of want) if (!live.has(id)) {
      const t = T[p.type]; p.mesh = new THREE.Mesh(t.geo, mat); p.mesh.castShadow = p.mesh.receiveShadow = true; p.mesh.position.set(p.x, GFX.ground(p.x, p.z), p.z); p.mesh.rotation.y = p.ry;
      const g = new THREE.Mesh(gg, gm); g.position.set(...t.glow); g.visible = t.repeat || !used.has(id); p.mesh.add(g); p.glow = g; live.set(id, p); scene.add(p.mesh);
    }
    for (const c of cs) { const i = GFX.statCirc.indexOf(c); if (i >= 0) GFX.statCirc.splice(i, 1); }
    cs = [...live.values()].map(p => ({ x: p.x, z: p.z, r: T[p.type].r * 0.65 })); GFX.statCirc.push(...cs); GFX.circles.push(...cs);
  };
  const near = EXTRA.near;
  EXTRA.near = pl => {
    const home = near(pl); if (home) return home;
    for (const p of live.values()) {
      const t = T[p.type]; if (Math.hypot(pl.x - p.x, pl.z - p.z) > t.r + 1.1 || (!t.repeat && used.has(p.id))) continue;
      return { label: () => t.label, use: a => { if (!t.repeat) { used.add(p.id); p.glow.visible = false; } t.use(a, p); } };
    }
  };
};
})();
