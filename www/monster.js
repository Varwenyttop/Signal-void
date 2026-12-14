// Детали и анимации монстра поверх базовой модели
(function () {
const make = GFX.makeEntity, anim = GFX.entityAnim;
GFX.makeEntity = function () {
  const g = make.apply(this, arguments), u = g.userData, V = THREE.Vector3;
  const std = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = std(0x0b0908, 0.55), pale = std(0xa89c8c, 0.7), hole = new THREE.MeshBasicMaterial({ color: 0x000000 }), red = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  const add = (p, geo, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); p.add(o); return o; };
  const ball = new THREE.SphereGeometry(1, 12, 9), cone = new THREE.ConeGeometry(1, 1, 5);
  // бледная маска с пустыми глазницами и швом-улыбкой
  add(u.head, ball, pale, 0, 0.09, 0.27, 0.11, 0.16, 0.055);
  for (const s of [-1, 1]) { add(u.head, ball, hole, s * 0.045, 0.13, 0.318, 0.03, 0.042, 0.012); add(u.head, ball, red, s * 0.045, 0.125, 0.33, 0.007, 0.007, 0.004); }
  for (let i = -6; i <= 6; i++) add(u.head, cone, hole, i * 0.014, 0.02 + i * i * 0.0014, 0.322, 0.006, 0.035 + (i & 1) * 0.02, 0.006);
  // лишние глаза, открываются в ярости
  u.xeyes = [[-0.13, 0.2], [0.13, 0.17], [-0.1, 0.0], [0.11, -0.02], [0.02, 0.27]].map(([x, y]) => add(u.head, ball, red, x, y, 0.2, 0.013, 0.009, 0.009));
  // щупальца из спины
  u.tend = [];
  for (let t = 0; t < 6; t++) {
    let p = new THREE.Group(); p.position.set((t % 2 ? 1 : -1) * (0.07 + (t >> 1) * 0.05), 0.35 + (t >> 1) * 0.22, -0.14); u.tor.add(p); const chain = [];
    for (let i = 0; i < 7; i++) { const j = new THREE.Group(); j.position.z = i ? -0.14 : 0; p.add(j); const r = 0.032 * (1 - i / 8); const c = add(j, cone, skin, 0, 0, -0.08, r, 0.18, r); c.rotation.x = -Math.PI / 2; chain.push(j); p = j; }
    u.tend.push(chain);
  }
  // рёбра, позвонки, жилы и обломки антенн
  const bone = std(0x6e6256, 0.6);
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) { const r = add(u.tor, new THREE.TorusGeometry(0.17 - i * 0.008, 0.012, 5, 12, 2.1), bone, s * 0.015, 0.3 + i * 0.085, 0.01); r.rotation.set(Math.PI / 2, 0, s > 0 ? -0.45 : 1.5); }
    const v = add(u.tor, cone, bone, 0, 0.28 + i * 0.12, -0.19, 0.035, 0.13 + (i % 3) * 0.04, 0.035); v.rotation.x = -1.9;
    const d = add(u.head, cone, pale, (i - 2.5) * 0.022, -0.1 - (i % 3) * 0.02, 0.27, 0.003, 0.09 + (i % 3) * 0.05, 0.003); d.rotation.x = Math.PI;
  }
  for (let i = 0; i < 9; i++) { const w = add(u.head, new THREE.TorusGeometry(0.05 + (i % 3) * 0.025, 0.0028, 4, 10, 2.4), skin, Math.sin(i * 2.4) * 0.1, 0.1 + (i % 4) * 0.045, 0.2); w.rotation.set(i * 0.4, i * 0.9, i * 1.7); }
  for (const [x, y, a] of [[-0.19, 0.78, 0.7], [0.21, 0.7, -0.9], [0.12, 0.95, -0.35]]) { const r = add(u.tor, new THREE.CylinderGeometry(0.006, 0.01, 0.55, 5), std(0x3a3f44, 0.3), x, y, -0.12); r.rotation.z = a; add(r, ball, red, 0, 0.29, 0, 0.012, 0.012, 0.012); add(r, new THREE.BoxGeometry(0.16, 0.008, 0.008), skin, 0, 0.16, 0); }
  // чёрный дым вокруг тела
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
  u.smoke = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x050505, size: 0.13, transparent: true, opacity: 0.6, depthWrite: false })); u.smoke.frustumCulled = false; g.add(u.smoke);
  u.head.scale.setScalar(1.6);
  u.sp = { t: 0, z: 0, x: 0, rage: 0 };
  return g;
};
GFX.entityAnim = function (g, phase, tt, mood, seen, moving, crouch) {
  const u = g.userData, sp = u.sp, low = u.act === 'crawl';
  anim.call(this, g, phase, tt, mood, seen, moving, low ? 1.2 : crouch);
  if (!sp) return;
  sp.rage += ((mood === 2 ? 1 : 0) - sp.rage) * 0.08;
  // судороги головы: резкий рывок, затем медленный возврат
  if (tt > sp.t) { sp.t = tt + 0.4 + Math.random() * 2.6; sp.z = (Math.random() - 0.5) * (Math.random() < 0.15 ? 4.4 : 1.4); sp.x = (Math.random() - 0.5) * 0.6; }
  sp.z *= 0.975; sp.x *= 0.96;
  u.head.rotation.z = sp.z + (seen && !moving ? Math.sin(tt * 0.5) * 0.9 : 0); u.head.rotation.y = sp.x;
  u.jaw.rotation.x = Math.max(0, u.jaw.rotation.x) + sp.rage * (0.8 + Math.sin(tt * 37) * 0.12);
  u.tor.scale.set(1 + Math.sin(tt * 2.3) * 0.035, 1 + (seen && !moving ? 0.07 : 0), 1 + Math.sin(tt * 2.3) * 0.06);
  u.tor.position.x = Math.sin(tt * 51) * 0.012 * sp.rage;
  u.xeyes.forEach((e, i) => { e.visible = sp.rage > 0.25 && Math.sin(tt * 3 + i * 2.1) > -0.8; });
  u.tend.forEach((c, t) => c.forEach((j, i) => { j.rotation.y = Math.sin(tt * (2 + sp.rage * 4) - i * 0.8 + t * 1.7) * 0.28 + (i ? 0 : (t % 2 ? -0.7 : 0.7)); j.rotation.x = Math.cos(tt * 1.6 - i * 0.6 + t) * 0.22 + (i ? -0.04 : 0.5); }));
  const a = u.smoke.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) { const k = (tt * 0.35 + i * 0.0111 * 7) % 1, q = i * 2.4 + tt * 0.6, r = 0.2 + k * 0.45; a.setXYZ(i, Math.cos(q) * r, 0.1 + ((i * 0.618) % 1) * 2.6 + k * 0.5, Math.sin(q) * r); }
  a.needsUpdate = true;
};
})();
