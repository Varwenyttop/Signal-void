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
  // чёрный дым вокруг тела
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
  u.smoke = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x050505, size: 0.13, transparent: true, opacity: 0.6, depthWrite: false })); u.smoke.frustumCulled = false; g.add(u.smoke);
  // рёбра, позвонки, рога и свисающие провода
  for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { const o = add(u.tor, new THREE.TorusGeometry(0.15 - i * 0.012, 0.011, 5, 12, 2.2), pale, k * 0.015, 0.75 - i * 0.09, 0.02); o.rotation.set(Math.PI / 2, 0, k > 0 ? -0.5 : Math.PI + 0.5 - 2.2); }
  for (let i = 0; i < 11; i++) { const o = add(u.tor, cone, pale, 0, 0.05 + i * 0.09, -0.15, 0.022, 0.11, 0.022); o.rotation.x = -1.9; }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const o = add(u.head, cone, skin, k * (0.08 + i * 0.055), 0.3 + i * 0.07, -0.02, 0.022 - i * 0.003, 0.17, 0.022 - i * 0.003); o.rotation.z = -k * (i % 2 ? 1.4 : 0.5); }
  for (let i = 0; i < 14; i++) { const o = add(u.head, cone, skin, Math.sin(i * 2.4) * 0.14, -0.08, Math.cos(i * 2.4) * 0.09, 0.004, 0.25 + (i % 4) * 0.08, 0.004); o.rotation.x = Math.PI; }
  for (let i = 0; i < 9; i++) add(u.head, ball, hole, Math.sin(i * 5) * 0.08, 0.2 + (i % 3) * 0.025, 0.3, 0.003, 0.02, 0.003);
  // длинные паучьи руки, лохмотья, клыки, красный свет глаз
  u.sarm = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.17, 0.62, -0.02); u.tor.add(a); add(a, cone, skin, 0, -0.2, 0, 0.03, 0.4, 0.03); const f = new THREE.Group(); f.position.y = -0.4; a.add(f); add(f, cone, skin, 0, -0.2, 0, 0.022, 0.4, 0.022); for (let c = 0; c < 4; c++) { const o = add(f, cone, pale, (c - 1.5) * 0.02, -0.46, 0, 0.007, 0.12, 0.007); o.rotation.z = (c - 1.5) * 0.25; } u.sarm.push([a, f]); }
  u.rags = []; for (let i = 0; i < 7; i++) { const r = add(u.tor, new THREE.BoxGeometry(1, 1, 1), std(0x1a1512, 0.95), (i - 3) * 0.045, 0.22, 0.13, 0.03, 0.34 + (i % 3) * 0.1, 0.004); r.geometry.translate(0, -0.5, 0); u.rags.push(r); }
  for (let i = -5; i <= 5; i++) { const o = add(u.head, cone, pale, i * 0.016, 0.035, 0.33, 0.005, 0.045 + (i & 1) * 0.02, 0.005); o.rotation.x = Math.PI; }
  u.hl = new THREE.PointLight(0xff2010, 0.4, 6); u.hl.position.set(0, 0.12, 0.4); u.head.add(u.hl);
  // дополнительные детали: пасть, вены, свечение, шипы, сочащаяся слизь
  const gtex = GFX._gtex || (GFX._gtex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })());
  const gs = (col, sz, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.set(sz, sz, 1); return sp; };
  const mouthIn = new THREE.MeshBasicMaterial({ color: 0x3a0606 }), vein = new THREE.MeshBasicMaterial({ color: 0x7a1208 });
  add(u.head, ball, mouthIn, 0, 0.0, 0.3, 0.1, 0.05, 0.04);
  for (let i = -4; i <= 4; i++) add(u.head, cone, pale, i * 0.02, -0.03, 0.335, 0.004, 0.035, 0.004).rotation.x = 0;
  u.glowE = [gs(0xff2a14, 0.5, 0.8), gs(0xff2a14, 0.5, 0.8)]; u.glowE.forEach((e, k) => { e.position.set((k ? 1 : -1) * 0.045, 0.125, 0.34); u.head.add(e); });
  for (let i = 0; i < 12; i++) { const a = i * 0.7, o = add(u.tor, new THREE.BoxGeometry(1, 1, 1), vein, Math.sin(a * 2) * 0.05, 0.1 + i * 0.065, 0.12, 0.004, 0.05 + (i % 3) * 0.03, 0.004); o.rotation.z = Math.sin(a) * 0.5; }
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) add(u.tor, cone, pale, k * (0.14 + i * 0.002), 0.2 + i * 0.12, -0.05, 0.016, 0.09, 0.016).rotation.z = -k * 1.2;
  u.drips = []; for (let i = 0; i < 6; i++) { const d = add(u.head, new THREE.CylinderGeometry(0.003, 0.002, 0.1, 4), new THREE.MeshBasicMaterial({ color: 0x120404 }), (i - 2.5) * 0.03, -0.1, 0.32); d.userData.ph = Math.random() * 6; u.drips.push(d); }
  u.extraFx = (dt) => { const t = performance.now() / 1000; u.glowE.forEach((e, k) => { e.material.opacity = 0.55 + 0.35 * Math.sin(t * 8 + k * 1.7) + (u.sp && u.sp.rage ? 0.3 : 0); e.scale.setScalar(0.4 + (u.sp && u.sp.rage ? 0.4 : 0.1)); }); u.drips.forEach(d => { const k = (t * 0.7 + d.userData.ph) % 1; d.position.y = -0.1 - k * 0.15; d.scale.y = 0.4 + k * 1.6; }); };
  u.head.scale.setScalar(1.6);
  u.sp = { t: 0, z: 0, x: 0, rage: 0 };
  return g;
};
GFX.entityAnim = function (g, phase, tt, mood, seen, moving, crouch) {
  const u = g.userData, sp = u.sp, low = u.act === 'crawl';
  anim.call(this, g, phase, tt, mood, seen, moving, low ? 1.2 : crouch);
  if (u.extraFx) u.extraFx();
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
  u.sarm.forEach((a, i) => { a[0].rotation.x = Math.sin(tt * 1.7 + i * 2) * 0.4 - 0.5 + sp.rage * 0.9 * Math.sin(tt * 25 + i); a[0].rotation.z = (i ? -1 : 1) * (0.3 + sp.rage * 0.5); a[1].rotation.x = Math.cos(tt * 2.1 + i) * 0.5 + 0.6; });
  u.rags.forEach((r, i) => { r.rotation.z = Math.sin(tt * 2 + i) * 0.2; r.rotation.x = 0.15 + Math.sin(tt * 1.3 + i * 2) * 0.1; });
  u.hl.intensity = 0.4 + sp.rage * 1.4 + Math.sin(tt * 30) * 0.12 * sp.rage;
  const a = u.smoke.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) { const k = (tt * 0.35 + i * 0.0111 * 7) % 1, q = i * 2.4 + tt * 0.6, r = 0.2 + k * 0.45; a.setXYZ(i, Math.cos(q) * r, 0.1 + ((i * 0.618) % 1) * 2.6 + k * 0.5, Math.sin(q) * r); }
  a.needsUpdate = true;
};
})();
