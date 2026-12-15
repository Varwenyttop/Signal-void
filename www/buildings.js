// здания на карте и ежедневная квота
(function () {
const LIST = [ // название, угол, дальность, ширина, глубина, цвет, задание, награда
  ['МЕТЕОСТАНЦИЯ', 0.4, 62, 7, 6, 0x7d8a8c, 'снять показания приборов', 45],
  ['СТОРОЖКА', 1.9, 75, 6, 6, 0x6b4a2e, 'вскрыть сейф лесника', 55],
  ['НАСОСНАЯ', 3.4, 85, 7, 7, 0x76513c, 'запустить насосы', 65],
  ['МЕДПУНКТ', 5.0, 96, 8, 6, 0xb8b4a4, 'восстановить картотеку', 75],
  ['СКЛАД', 1.1, 112, 10, 8, 0x55606a, 'провести опись груза', 90],
  ['ГАРАЖ', 2.7, 124, 9, 8, 0x6e6250, 'разобрать двигатель', 100],
  ['УЗЕЛ СВЯЗИ', 4.3, 140, 8, 8, 0x49584a, 'перенастроить антенну', 120],
  ['БУНКЕР-АРХИВ', 5.8, 165, 9, 9, 0x4a4a4c, 'открыть архивный замок', 160]];
const built = [], used = new Set();
const blocked0 = EXTRA.blocked;
EXTRA.blocked = (x, z) => built.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 3) || (blocked0 && blocked0(x, z));
GFX.beforeChunks = function (scene) {
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
  const trim = M(0x2a2622), wood = M(0x5a3d26), metal = M(0x60666c), red = M(0x80261c), paper = M(0xc8c2a8), glow = new THREE.MeshBasicMaterial({ color: 0xffd080 }), scr = new THREE.MeshBasicMaterial({ color: 0x3cff90 });
  LIST.forEach(([name, a, dist, w, d, color, task, pay], n) => {
    let x, z; for (let k = 0; k < 40; k++) { x = Math.sin(a + k * 0.13) * (dist + k); z = -Math.cos(a + k * 0.13) * (dist + k); const h = [[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5]].map(o => GFX.ground(x + o[0], z + o[1])); if (GFX.surface(x, z) !== 'water' && Math.min(...h) > -0.3 && Math.max(...h) - Math.min(...h) < 1.2) break; }
    const rot = Math.round(Math.atan2(-x, -z) / 1.5708) * 1.5708, y = GFX.ground(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot;
    const cs = Math.round(Math.cos(rot)), sn = Math.round(Math.sin(rot)), at = (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs });
    const box = (bw, bh, bd, lx, ly, lz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(lx, ly, lz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const wallM = M(color), wall = (bw, bd, lx, lz) => { box(bw, 3.8, bd, lx, 0.9, lz, wallM); const p = at(lx - bw / 2, lz - bd / 2), q = at(lx + bw / 2, lz + bd / 2); GFX.boxes.push({ x0: Math.min(p.x, q.x), z0: Math.min(p.z, q.z), x1: Math.max(p.x, q.x), z1: Math.max(p.z, q.z) }); };
    const hw = w / 2, hd = d / 2, side = hw - 0.8;
    wall(w, 0.25, 0, -hd); wall(0.25, d, -hw, 0); wall(0.25, d, hw, 0); wall(side, 0.25, -0.8 - side / 2, hd); wall(side, 0.25, 0.8 + side / 2, hd);
    box(w, 0.12, d, 0, 0.02, 0, wood); box(w + 0.7, 0.2, d + 0.7, 0, 2.95, 0, trim); box(w * 0.7, 0.35, d * 0.7, 0, 3.2, 0, wallM);
    for (const s of [-1, 1]) { box(0.16, 2.8, 0.4, s * 0.85, 1.4, hd, trim); for (const lz of [-d / 4, d / 4]) { box(0.3, 0.9, 1, s * hw, 1.6, lz, trim); box(0.32, 0.7, 0.8, s * hw, 1.6, lz, M(0x20343c)); box(0.34, 0.7, 0.05, s * hw, 1.6, lz, trim); } for (const lz of [-hd, hd]) box(0.3, 2.9, 0.3, s * hw, 1.45, lz, trim); }
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const c = cv.getContext('2d'); c.fillStyle = '#1b241c'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#e8dfb8'; c.font = 'bold 24px monospace'; c.textAlign = 'center'; c.fillText(name, 128, 32);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.52), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sign.position.set(0, 2.55, hd + 0.16); g.add(sign);
    box(0.08, 2.4, 0.08, hw - 0.5, 4.5, -hd + 0.5, metal); box(0.22, 0.22, 0.22, hw - 0.5, 5.8, -hd + 0.5, glow);
    // пульт задания, шкаф, рубильник и обстановка
    box(1.4, 0.9, 0.6, 0, 0.45, -hd + 0.55, metal); box(0.8, 0.5, 0.08, 0, 1.2, -hd + 0.45, trim); box(0.68, 0.38, 0.02, 0, 1.2, -hd + 0.5, scr);
    for (let i = 0; i < 6; i++) box(0.09, 0.05, 0.09, -0.45 + i * 0.18, 0.93, -hd + 0.7, i % 2 ? red : paper);
    box(0.6, 1.8, 0.8, -hw + 0.5, 0.9, -0.5, M(0x4a5a44)); box(0.04, 0.3, 0.05, -hw + 0.83, 1, -0.5, paper);
    const lever = box(0.08, 0.4, 0.08, hw - 0.25, 1.35, 0.6, red); box(0.1, 0.5, 0.35, hw - 0.17, 1.2, 0.6, metal);
    for (let i = 0; i < 3; i++) { box(0.5, 0.06, 1.6, hw - 0.45, 0.5 + i * 0.55, -hd + 1.2, wood); for (let j = 0; j < 3; j++) box(0.3, 0.22 + (i + j) % 3 * 0.07, 0.3, hw - 0.45, 0.66 + i * 0.55, -hd + 0.65 + j * 0.5, (i + j) % 2 ? paper : metal); }
    box(1.1, 0.08, 0.7, -hw + 1, 0.75, hd - 0.9, wood); box(0.1, 0.72, 0.6, -hw + 1, 0.38, hd - 0.9, trim); box(0.3, 0.01, 0.4, -hw + 0.9, 0.8, hd - 0.9, paper);
    const bulb = box(0.25, 0.1, 0.25, 0, 2.75, 0, trim);
    scene.add(g);
    built.push({ n, name, x, z, r: Math.max(hw, hd), task, pay, g, bulb, lever, glow, trim, on: false, pc: at(0, -hd + 1.3), locker: at(-hw + 1.3, -0.5), sw: at(hw - 0.9, 0.6) });
  });
  const lamp = new THREE.PointLight(0xffc878, 0, 11, 1.6); scene.add(lamp); GFX.bLamp = lamp;
};
window.BLD = { built, used };
})();
