// Интерактивные предметы и мелкие детали
(function () {
const X = window.EXTRA = { zoom: false };
const init = GFX.init;
GFX.init = function (renderer, scene, camera) {
  init.apply(this, arguments);
  const M = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.9 : r, metalness: m || 0 });
  const wood = M(0x5a3d26), cut = M(0xb08a5a), metal = M(0x3a3f44, 0.45, 0.7), red = M(0x7a2a22, 0.6), glass = new THREE.MeshBasicMaterial({ color: 0xffc766 });
  const add = (g, m, x, y, z, rx, rz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx || 0, 0, rz || 0); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c), C = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s || 10);
  const Y = (x, z) => GFX.ground(x, z);
  const solid = (x, z, r) => { GFX.statCirc.push({ x, z, r }); GFX.circles.push({ x, z, r }); };

  // детали двора
  const prop = (g, m, x, h, z, rx, rz) => add(g, m, x, Y(x, z) + h, z, rx, rz);
  for (let i = 0; i < 15; i++) { const row = i < 6 ? 0 : i < 11 ? 1 : i < 14 ? 2 : 3, n = i - [0, 6, 11, 14][row], x = -5.6 + n * 0.25 + row * 0.12; prop(C(0.12, 0.12, 0.9, 9), wood, x, 0.13 + row * 0.21, 4, Math.PI / 2); prop(C(0.085, 0.085, 0.02, 9), cut, x, 0.13 + row * 0.21, 4.46, Math.PI / 2); }
  for (const [x, z] of [[4.4, 3.6], [4.95, 3.9]]) { prop(C(0.32, 0.32, 0.9, 16), red, x, 0.45, z); for (const h of [0.1, 0.45, 0.8]) prop(C(0.34, 0.34, 0.04, 16), metal, x, h, z); }
  prop(C(0.14, 0.18, 0.5), wood, -5.2, 0.25, 6); prop(B(0.05, 0.6, 0.05), cut, -5.1, 0.72, 6, 0, -0.5); prop(B(0.24, 0.12, 0.04), metal, -5.24, 0.54, 6);
  for (const x of [3.6, 3.95]) { prop(B(0.28, 0.42, 0.16), M(0x3d4a2c, 0.6, 0.4), x, 0.21, 6.3); prop(B(0.14, 0.05, 0.05), metal, x, 0.46, 6.3); }
  for (const dx of [-0.07, 0.07]) prop(C(0.02, 0.02, 0.03), cut, -2.9 + dx * 2.4, 0.6, 5.58, Math.PI / 2);
  for (let i = 0; i < 5; i++) prop(B(0.3, 0.008, 0.01), metal, -2.9, 0.62 + i * 0.03, 5.595);

  // радио на ящике
  let y = Y(-2.9, 5.7);
  add(B(0.6, 0.55, 0.45), wood, -2.9, y + 0.28, 5.7); add(B(0.46, 0.26, 0.2), red, -2.9, y + 0.68, 5.7);
  add(C(0.07, 0.07, 0.03), metal, -3.0, y + 0.68, 5.59, Math.PI / 2); add(C(0.008, 0.008, 0.5, 4), metal, -2.72, y + 1.0, 5.72, 0, -0.35); solid(-2.9, 5.7, 0.35);
  // фонарь на столбике
  y = Y(2.9, 4.4);
  add(C(0.04, 0.06, 1.3), wood, 2.9, y + 0.65, 4.4); const bulb = add(C(0.09, 0.09, 0.2), glass, 2.9, y + 1.4, 4.4); add(C(0.02, 0.14, 0.1), metal, 2.9, y + 1.56, 4.4);
  const lan = new THREE.PointLight(0xffb45a, 0.9, 9, 1.8); lan.position.set(2.9, y + 1.4, 4.4); scene.add(lan);
  // подзорная труба
  y = Y(2.9, 5.9);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; add(C(0.02, 0.02, 1.15, 5), wood, 2.9 + Math.cos(a) * 0.18, y + 0.55, 5.9 + Math.sin(a) * 0.18, Math.sin(a) * -0.32, Math.cos(a) * 0.32); }
  add(C(0.09, 0.06, 0.75), metal, 2.9, y + 1.2, 5.9, 1.35); solid(2.9, 5.9, 0.3);
  // поленница, колода с топором
  y = Y(8.8, 8.2);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { add(C(0.13, 0.13, 0.9, 8), [wood, cut, cut], 8.8, y + 0.13 + r * 0.22, 7.7 + i * 0.27 + r * 0.13, 0, Math.PI / 2); }
  solid(8.8, 8.2, 0.75);
  add(C(0.26, 0.3, 0.4), [wood, cut, cut], 8.6, Y(8.6, 9.7) + 0.2, 9.7); add(C(0.025, 0.025, 0.6, 6), cut, 8.72, y + 0.62, 9.7, 0, -0.7); add(B(0.2, 0.13, 0.05), metal, 8.53, y + 0.46, 9.7, 0, -0.7); solid(8.6, 9.7, 0.32);
  // чайник у костра
  y = Y(5.4, 9.2);
  add(C(0.13, 0.17, 0.2), metal, 5.4, y + 0.22, 9.2); add(C(0.02, 0.035, 0.22, 6), metal, 5.56, y + 0.29, 9.2, 0, -0.9); add(new THREE.TorusGeometry(0.11, 0.012, 5, 12, Math.PI), metal, 5.4, y + 0.32, 9.2);

  // искры, мотыльки, пар
  const pts = (n, color, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); p.frustumCulled = false; scene.add(p); return p; };
  const embers = pts(36, 0xff8a2a, 0.06), moths = pts(8, 0xcfc4a0, 0.05), steam = pts(10, 0x777777, 0.07);
  const fill = (p, fn) => { const a = p.geometry.attributes.position; for (let i = 0; i < a.count; i++) fn(a.array, i * 3, i); a.needsUpdate = true; };

  let lanOn = true, radio = false, note = 0, noteT = 0, wood1 = 0, stoke = 0, teaT = 0, t = 0;
  const tune = [330, 392, 440, 392, 330, 294, 262, 294];
  const tick = GFX.tick;
  GFX.tick = function (dt, tt, gh, e, cp) {
    tick.apply(this, arguments);
    t = tt; teaT -= dt; stoke = Math.max(0, stoke - dt);
    const lit = lanOn && GFX.power; lan.intensity = lit ? (1 - e.light) * 0.9 : 0; bulb.visible = lit;
    if (stoke > 0) GFX.fire.light.intensity += 0.9;
    const near = Math.hypot(cp.x - 6, cp.z - 8) < 45;
    embers.visible = steam.visible = near; moths.visible = near && lit && e.light < 0.3;
    if (near) {
      fill(embers, (a, j, i) => { const k = (tt * (0.25 + (i % 5) * 0.07) + i * 0.137) % 1, h = stoke > 0 ? 3.4 : 2; a[j] = 6.5 + Math.sin(i * 9 + k * 5) * 0.45 * k; a[j + 1] = GFX.fire.y + 0.5 + k * h; a[j + 2] = 9.5 + Math.cos(i * 7 + k * 4) * 0.45 * k; });
      fill(moths, (a, j, i) => { const s = tt * (2 + i * 0.3) + i; a[j] = 2.9 + Math.cos(s) * (0.2 + i * 0.03); a[j + 1] = lan.position.y + Math.sin(s * 1.7) * 0.2; a[j + 2] = 4.4 + Math.sin(s) * (0.2 + i * 0.03); });
      fill(steam, (a, j, i) => { const k = (tt * 0.4 + i * 0.1) % 1; a[j] = 5.64 + Math.sin(k * 6 + i) * 0.05; a[j + 1] = y + 0.4 + k * 0.6; a[j + 2] = 9.2; });
    }
  };

  const items = [
    { x: -2.9, z: 5.7, label: () => radio ? 'выключить радио' : 'включить радио', use: () => { radio = !radio; } },
    { x: 2.9, z: 4.4, label: () => lanOn ? 'погасить фонарь' : 'зажечь фонарь', use: () => { lanOn = !lanOn; } },
    { x: 2.9, z: 5.9, label: () => X.zoom ? 'отойти от трубы' : 'посмотреть в трубу', use: () => { X.zoom = !X.zoom; } },
    { x: 8.8, z: 8.2, r: 1.6, label: () => wood1 ? 'дрова уже в руках' : 'взять дрова', use: api => { wood1 = 1; api.toast('Дрова взяты. Подбрось их в костёр.'); } },
    { x: 6.5, z: 9.5, r: 1.9, label: () => wood1 ? 'подбросить дрова' : 'выпить горячего чаю', use: api => {
      if (wood1) { wood1 = 0; stoke = 90; api.toast('Костёр разгорелся'); }
      else if (teaT > 0) api.toast('Чайник ещё не закипел');
      else { teaT = 60; api.tea(); api.toast('Тепло. Силы вернулись.'); } } }
  ];
  X.near = p => items.find(i => Math.hypot(p.x - i.x, p.z - i.z) < (i.r || 1.2));
  X.update = (dt, p, moving, api) => {
    if (moving) X.zoom = false;
    noteT -= dt; const d = Math.hypot(p.x + 2.9, p.z - 5.7);
    if (radio && GFX.power && noteT <= 0 && d < 14) { api.beep(tune[note++ % tune.length], 0.35, 0.05 * (1 - d / 14)); noteT = 0.42; }
  };
};
})();
