(function () {
'use strict';
const GFX = window.GFX = {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 20260;
function rr() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
const rs = (a, b) => a + rr() * (b - a);
const LK = { x: 75, z: -70 };
const pathX = z => Math.sin(z * 0.035) * 7;
GFX.LK = LK; GFX.pathX = pathX;
GFX.uTime = { value: 0 };
GFX.boxes = []; GFX.circles = []; GFX.scal = [];

function hgt(x, z) {
  const d = Math.hypot(x, z), f = clamp((d - 18) / 30, 0, 1);
  let h = (Math.sin(x * 0.05) * Math.cos(z * 0.045) * 4 + Math.sin(x * 0.11 + z * 0.07) * 1.5 +
    Math.cos(z * 0.13 - x * 0.03) * 1.2 + Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.019) * 5) * f;
  const dl = Math.hypot(x - LK.x, z - LK.z);
  h -= 7 * Math.exp(-(dl * dl) / 900) * f;
  return Math.max(h, -1.6);
}
GFX.hgt = hgt;
GFX.ground = function (x, z) {
  if (Math.abs(x) < 5 && Math.abs(z) < 3.8) return 0.06;
  if (Math.abs(x) < 3.6 && z >= 3.8 && z < 6.3) return 0.06;
  return hgt(x, z);
};
GFX.WATER_Y = -0.8;

// ---------- noise ----------
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function tn(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u, v, oct, P, s) {
  let a = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) { const p = P << o; a += amp * tn(u * p, v * p, p, p, s + o); tot += amp; amp *= 0.5; }
  return a / tot;
}

GFX.init = function (renderer, scene, camera) {
  const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ---------- canvas texture helpers ----------
  function canv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function T(c, rx, ry) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1); t.anisotropy = ANISO; return t;
  }
  function fillNoise(w, h, fn) {
    const c = canv(w, h), x = c.getContext('2d'), id = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const col = fn(i / w, j / h), k = (j * w + i) * 4;
      id.data[k] = clamp(col[0], 0, 255); id.data[k + 1] = clamp(col[1], 0, 255); id.data[k + 2] = clamp(col[2], 0, 255);
      id.data[k + 3] = col[3] === undefined ? 255 : col[3];
    }
    x.putImageData(id, 0, 0); return c;
  }
  const TX = {};
  TX.ground = T(fillNoise(512, 512, (u, v) => {
    const n = fbm(u, v, 6, 4, 1), m = tn(u * 128, v * 128, 128, 128, 9), g = 115 + n * 100 + m * 13; return [g, g, g];
  }), 110, 110);
  TX.leaf = T(fillNoise(128, 128, (u, v) => {
    const n = fbm(u, v, 4, 4, 21), m = tn(u * 32, v * 32, 32, 32, 3), g = 150 + n * 80 + m * 25; return [g, g, g];
  }), 2, 2);
  TX.log = T(fillNoise(512, 512, (u, v) => {
    const row = v * 4, f = row - Math.floor(row), cyl = Math.sin(f * Math.PI), shade = 0.3 + 0.7 * Math.pow(cyl, 0.6);
    const grain = tn(u * 6, v * 96, 6, 96, 3) * 0.6 + tn(u * 24, v * 24, 24, 24, 4) * 0.4;
    const seam = (f < 0.05 || f > 0.95) ? 0.45 : 1, k = shade * (0.7 + 0.5 * grain) * seam;
    return [128 * k + 18, 82 * k + 10, 46 * k + 5];
  }));
  TX.plank = T(fillNoise(256, 256, (u, v) => {
    const r = v * 6, id = Math.floor(r), f = r - id, seam = (f < 0.05) ? 0.5 : 1;
    const seg = Math.floor(u * 2 + hash(id, 1, 5) * 2), base = 0.7 + 0.3 * hash(id, seg, 6);
    const grain = tn(u * 3, v * 120, 3, 120, 6) * 0.5 + tn(u * 12, v * 12, 12, 12, 7) * 0.5;
    const k = base * (0.65 + 0.6 * grain) * seam; return [150 * k, 106 * k, 62 * k];
  }));
  TX.shingle = T(fillNoise(512, 512, (u, v) => {
    const r = v * 8, ri = Math.floor(r), rf = r - ri, c = u * 8 + (ri % 2) * 0.5, ci = Math.floor(c), cf = c - ci;
    const edge = (rf < 0.08 || cf < 0.04 || cf > 0.98) ? 0.4 : 1, sh = 0.55 + 0.45 * hash(ci % 8, ri, 7);
    const k = sh * (0.6 + 0.5 * rf) * edge + 0.05 * tn(u * 40, v * 40, 40, 40, 2); return [82 * k, 72 * k, 66 * k];
  }));
  TX.metal = T(fillNoise(256, 256, (u, v) => {
    const ridge = 0.72 + 0.28 * Math.sin(u * Math.PI * 2 * 10), rust = fbm(u, v, 4, 4, 11);
    const rt = clamp((rust - 0.52) * 3.5, 0, 1);
    const r = 150 * ridge * (1 - rt) + 150 * rt * ridge * 0.9, g = 158 * ridge * (1 - rt) + 75 * rt * ridge, b = 160 * ridge * (1 - rt) + 35 * rt * ridge;
    return [r, g, b];
  }));
  TX.stone = T(fillNoise(256, 256, (u, v) => {
    const r = v * 6, ri = Math.floor(r), rf = r - ri, c = u * 4 + (ri % 2) * 0.5, ci = Math.floor(c), cf = c - ci;
    if (rf < 0.08 || cf < 0.05) return [40, 38, 36];
    const t = 0.5 + 0.4 * hash(ci % 4, ri, 8) + 0.2 * fbm(u, v, 4, 4, 5) - 0.1; return [150 * t, 145 * t, 138 * t];
  }));
  TX.rock = T(fillNoise(256, 256, (u, v) => {
    const n = fbm(u, v, 5, 4, 31), k = 70 + n * 150 + tn(u * 48, v * 48, 48, 48, 4) * 30; return [k, k * 1.02, k * 1.05];
  }), 2, 2);
  TX.bark = T(fillNoise(128, 256, (u, v) => {
    const k = 0.35 + 0.65 * tn(u * 10, v * 3, 10, 3, 5) * (0.6 + 0.6 * tn(u * 30, v * 8, 30, 8, 6)); return [100 * k, 76 * k, 54 * k];
  }));
  TX.concrete = T(fillNoise(128, 128, (u, v) => {
    const k = 120 + fbm(u, v, 4, 4, 41) * 70 + tn(u * 64, v * 64, 64, 64, 2) * 30; return [k, k, k * 0.97];
  }), 3, 3);
  TX.crate = T(fillNoise(128, 128, (u, v) => {
    const r = v * 4, id = Math.floor(r), f = r - id, seam = f < 0.06 ? 0.45 : 1, base = 0.7 + 0.3 * hash(id, 2, 5);
    const band = (u < 0.1 || u > 0.9) ? 0.45 : 1, grain = tn(u * 4, v * 60, 4, 60, 3);
    const k = base * (0.7 + 0.5 * grain) * seam * band; return [170 * k, 128 * k, 70 * k];
  }));
  TX.rust = T(fillNoise(128, 128, (u, v) => {
    const n = fbm(u, v, 5, 4, 51), k = 0.4 + n * 0.9; return [120 * k, 60 * k, 38 * k];
  }), 2, 2);
  TX.rug = T(fillNoise(128, 128, (u, v) => {
    const d = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)), ring = Math.sin(d * 40) * 0.5 + 0.5, n = tn(u * 40, v * 40, 40, 40, 3);
    const a = d > 0.42 ? 0.5 : 1; return [(120 + ring * 60) * a * (0.85 + 0.3 * n), (40 + ring * 20) * a, (36 + ring * 10) * a];
  }));
  TX.solar = T(fillNoise(128, 128, (u, v) => {
    const gl = (Math.abs((u * 6) % 1 - 0.5) > 0.47 || Math.abs((v * 10) % 1 - 0.5) > 0.47) ? 1 : 0;
    const k = 0.7 + 0.3 * tn(u * 8, v * 8, 8, 8, 2); return gl ? [170, 175, 185] : [20 * k, 40 * k, 95 * k];
  }));
  {
    const c = canv(128, 128), x = c.getContext('2d');
    for (let i = 0; i < 18; i++) {
      const bx = 8 + rr() * 112, h = 50 + rr() * 74, lean = (rr() - 0.5) * 44;
      const g = x.createLinearGradient(0, 128, 0, 128 - h); g.addColorStop(0, '#1f3d15'); g.addColorStop(1, '#9ccc62');
      x.fillStyle = g; x.beginPath(); x.moveTo(bx - 3.5, 128);
      x.quadraticCurveTo(bx + lean * 0.3, 128 - h * 0.6, bx + lean, 128 - h);
      x.quadraticCurveTo(bx + lean * 0.3 + 3.5, 128 - h * 0.6, bx + 3.5, 128); x.fill();
    }
    TX.grass = new THREE.CanvasTexture(c); TX.grass.anisotropy = 4;
  }
  {
    const c = canv(64, 128), x = c.getContext('2d');
    x.strokeStyle = '#bfe0a0'; x.lineWidth = 3; x.beginPath(); x.moveTo(32, 128); x.quadraticCurveTo(28, 80, 32, 40); x.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32 + Math.cos(a) * 9, 34 + Math.sin(a) * 9, 7, 5, a, 0, 6.283); x.fill(); }
    x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(32, 34, 5, 0, 6.283); x.fill();
    TX.flower = new THREE.CanvasTexture(c);
  }
  function radial(size, stops) {
    const c = canv(size, size), x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c);
  }
  TX.glow = radial(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
  TX.soft = radial(128, [[0, 'rgba(255,255,255,0.55)'], [0.5, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);
  TX.beam = (() => { const c = canv(4, 128), x = c.getContext('2d'), g = x.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
  TX.water = T(fillNoise(256, 256, (u, v) => { const k = 100 + fbm(u, v, 5, 4, 61) * 155; return [k, k, k]; }), 14, 14);
  function poster(type) {
    const c = canv(256, 192), x = c.getContext('2d');
    if (type === 0) {
      x.fillStyle = '#071030'; x.fillRect(0, 0, 256, 192);
      const pts = []; for (let i = 0; i < 26; i++) { pts.push([rr() * 240 + 8, rr() * 150 + 20]); }
      x.strokeStyle = 'rgba(120,170,255,.5)'; x.lineWidth = 1; x.beginPath();
      pts.forEach((p, i) => { if (i % 5 === 0) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]); }); x.stroke();
      x.fillStyle = '#fff'; pts.forEach(p => { x.beginPath(); x.arc(p[0], p[1], 1.5 + rr() * 1.5, 0, 6.283); x.fill(); });
      x.fillStyle = '#9bc'; x.font = 'bold 14px monospace'; x.fillText('STAR CHART N-47', 12, 180);
    } else if (type === 1) {
      x.fillStyle = '#e8e0c8'; x.fillRect(0, 0, 256, 192); x.strokeStyle = '#222'; x.lineWidth = 2; x.beginPath();
      for (let i = 0; i < 256; i += 2) { const y = 96 + Math.sin(i * 0.2) * 12 * Math.exp(-Math.pow((i - 130) / 40, 2)) * 3 + (rr() - 0.5) * 8; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke();
      x.fillStyle = '#a00'; x.font = 'bold 18px monospace'; x.fillText('ПОВТОРИ ЭТО?', 40, 30); x.fillStyle = '#222'; x.font = '12px monospace'; x.fillText('SIGNAL 6EQUJ5', 70, 175);
    } else {
      x.fillStyle = '#0c1a12'; x.fillRect(0, 0, 256, 192); x.strokeStyle = 'rgba(80,255,120,.35)'; x.lineWidth = 1;
      for (let i = 0; i < 256; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 192); x.stroke(); }
      for (let j = 0; j < 192; j += 24) { x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
      x.fillStyle = '#4f8'; x.fillRect(120, 80, 6, 6); x.beginPath(); x.arc(123, 83, 36, 0, 6.283); x.strokeStyle = '#4f8'; x.stroke();
      x.font = '12px monospace'; x.fillText('SECTOR MAP', 8, 180);
    }
    return new THREE.CanvasTexture(c);
  }
  TX.posters = [poster(0), poster(1), poster(2)];
  TX.kb = (() => { const c = canv(128, 48), x = c.getContext('2d'); x.fillStyle = '#18181c'; x.fillRect(0, 0, 128, 48);
    x.fillStyle = '#3a3a44'; for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) x.fillRect(4 + i * 8.6, 4 + j * 10.5, 7, 8.5); return new THREE.CanvasTexture(c); })();
  TX.sign = (() => { const c = canv(256, 96), x = c.getContext('2d'); x.fillStyle = '#6a4a2a'; x.fillRect(0, 0, 256, 96);
    x.fillStyle = '#e8d8a8'; x.font = 'bold 22px monospace'; x.fillText('АНТЕННОЕ ПОЛЕ', 20, 40); x.fillText('◄ ДОМ   ТВАРЬ ►', 12, 76); return new THREE.CanvasTexture(c); })();

  // ---------- geometry helpers ----------
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  function jit(g, amt) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453, k2 = Math.sin(x * 39.346 + y * 11.135 + z * 83.155) * 24634.6345, k3 = Math.sin(x * 73.156 + y * 52.235 + z * 9.151) * 31415.9265;
      p.setXYZ(i, x + ((k - Math.floor(k)) - 0.5) * amt, y + ((k2 - Math.floor(k2)) - 0.5) * amt, z + ((k3 - Math.floor(k3)) - 0.5) * amt);
    }
    const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals(); return ng;
  }
  function part(g, o) {
    o = o || {};
    if (o.j) g = jit(g, o.j);
    _e.set((o.r || [0, 0, 0])[0], (o.r || [0, 0, 0])[1], (o.r || [0, 0, 0])[2]); _q.setFromEuler(_e);
    const p = o.p || [0, 0, 0], s = o.s || [1, 1, 1];
    _m.compose(_v.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2])); g.applyMatrix4(_m);
    const col = new THREE.Color(o.c === undefined ? 0xffffff : o.c), n = g.attributes.position.count, ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); return g;
  }
  function merge(list) {
    const gs = list.map(g => g.index ? g.toNonIndexed() : g);
    let N = 0; gs.forEach(g => N += g.attributes.position.count);
    const P = new Float32Array(N * 3), Nr = new Float32Array(N * 3), U = new Float32Array(N * 2), C = new Float32Array(N * 3).fill(1);
    let o = 0;
    for (const g of gs) {
      const a = g.attributes, c = a.position.count;
      P.set(a.position.array, o * 3); if (a.normal) Nr.set(a.normal.array, o * 3); if (a.uv) U.set(a.uv.array, o * 2); if (a.color) C.set(a.color.array, o * 3); o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(Nr, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(U, 2)); out.setAttribute('color', new THREE.BufferAttribute(C, 3)); return out;
  }
  function strutGeo(a, b, r, c) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, 5, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m);
    const n = g.attributes.position.count, ca = new Float32Array(n * 3), col = new THREE.Color(c === undefined ? 0xffffff : c);
    for (let i = 0; i < n; i++) { ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); return g;
  }
  function boxUV(g, w, h, d, t) {
    const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] * t, uv.getY(i) * dims[f][1] * t);
    }
    return g;
  }
  function sway(mat, amp) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = GFX.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
#else
float ph = 0.0;
#endif
float hh = max(transformed.y, 0.0);
float gust = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 2.0) * 0.4;
transformed.x += gust * ${amp.toFixed(4)} * hh;
transformed.z += gust * ${(amp * 0.6).toFixed(4)} * hh;`);
    };
    mat.customProgramCacheKey = () => 'sway' + amp;
  }
  GFX.sway = sway;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o));
  function shadowify(m, cast, recv) { m.castShadow = cast !== false; m.receiveShadow = recv !== false; return m; }
  function glow(x, y, z, size, color, op, parent) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, color, transparent: true, opacity: op === undefined ? 0.8 : op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.position.set(x, y, z); s.scale.set(size, size, 1); (parent || scene).add(s); return s;
  }
  GFX.glow = glow;

  // ---------- sky dome ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 40, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, -1, 0) },
      uTime: GFX.uTime, uLight: { value: 0 }, uCloud: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
varying vec3 vD; uniform vec3 uTop, uHor, uSun, uMoon, uCloud; uniform float uTime, uLight;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float a = 0.0, w = 0.5; for(int i = 0; i < 5; i++){ a += w * vn(p); p = p * 2.03 + 7.1; w *= 0.5; } return a; }
void main(){
  vec3 d = normalize(vD); float h = d.y;
  vec3 col = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
  if (h < 0.0) col = mix(uHor, uHor * 0.6, clamp(-h * 4.0, 0.0, 1.0));
  float sd = max(dot(d, uSun), 0.0);
  col += vec3(1.0, 0.75, 0.4) * (pow(sd, 24.0) * 0.5 + pow(sd, 400.0) * 3.0) * smoothstep(-0.08, 0.1, uSun.y);
  float md = max(dot(d, uMoon), 0.0);
  float disc = smoothstep(0.9993, 0.9996, md);
  vec2 mp = (d - uMoon).xy * 60.0;
  float crater = 0.78 + 0.22 * fb(mp * 3.0 + 3.0);
  col += vec3(0.75, 0.82, 1.0) * (disc * crater * 1.6 + pow(md, 60.0) * 0.18 + pow(md, 600.0) * 0.4) * smoothstep(-0.1, 0.05, uMoon.y);
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.25) * 0.9 + vec2(uTime * 0.008, uTime * 0.004);
    float c = fb(uv * 1.5);
    float cd = smoothstep(0.5, 0.78, c) * smoothstep(0.0, 0.22, h);
    float lit = 0.4 + 0.6 * smoothstep(0.3, 0.8, fb(uv * 1.5 + 4.0));
    vec3 cc = uCloud * lit + vec3(0.9, 0.6, 0.4) * pow(sd, 6.0) * 0.4 * uLight;
    col = mix(col, cc, cd * 0.85);
  }
  gl_FragColor = vec4(col, 1.0);
}`
  }));
  sky.frustumCulled = false; sky.renderOrder = -3; scene.add(sky);

  const stars = (() => {
    const N = 1800, pos = new Float32Array(N * 3), colr = new Float32Array(N * 3), sz = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = rr() * 6.283, e = Math.asin(rr() * 0.98 + 0.02), r = 480;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
      const t = rr(); colr[i * 3] = 0.8 + 0.2 * t; colr[i * 3 + 1] = 0.85 + 0.1 * rr(); colr[i * 3 + 2] = 1.0 - 0.3 * t; sz[i] = 1 + rr() * rr() * 3.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, fog: false, vertexColors: true,
      uniforms: { uOp: { value: 1 }, uTime: GFX.uTime },
      vertexShader: 'attribute float size; varying vec3 vC; varying float vT; uniform float uTime; void main(){ vC = color; vT = sin(uTime * (1.0 + size) + position.x) * 0.5 + 0.5; gl_PointSize = size * 1.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vC; varying float vT; uniform float uOp; void main(){ float dd = length(gl_PointCoord - 0.5) * 2.0; if (dd > 1.0) discard; gl_FragColor = vec4(vC, uOp * (0.65 + 0.35 * vT) * (1.0 - dd * 0.6)); }'
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -2; scene.add(p); return p;
  })();

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0x334466, 0x0a0a10, 0.5); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1);
  key.castShadow = true; Object.assign(key.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 300 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.05; scene.add(key, key.target);
  GFX.key = key; GFX.hemi = hemi;

  // ---------- lake ----------
  const waterMat = std({ color: 0x0c2433, metalness: 0.85, roughness: 0.12, transparent: true, opacity: 0.86, bumpMap: TX.water, bumpScale: 0.8 });
  {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), waterMat); w.rotation.x = -Math.PI / 2;
    w.position.set(LK.x, GFX.WATER_Y, LK.z); w.receiveShadow = true; scene.add(w);
  }

  // =====================================================================
  //  CHUNKED WORLD (streaming): terrain + vegetation exist only near the player
  // =====================================================================
  const avoid = [];
  function free(x, z, extra) {
    if (window.EXTRA && EXTRA.blocked && GFX.surface && EXTRA.blocked(x, z)) return false;
    if (hgt(x, z) < -0.35) return false;
    if (z > 0 && Math.abs(x - pathX(z)) < 3.2 + (extra || 0)) return false;
    for (const a of avoid) if (Math.hypot(x - a[0], z - a[1]) < a[2] + (extra || 0)) return false;
    return true;
  }
  GFX.avoid = avoid;
  avoid.push([0, 0, 13], [16, -12, 9], [-32, -12, 4], [-12, 4, 5], [13, 9, 5], [6.5, 9.5, 4], [-9, -4, 4]);
  for (let i = 0; i < 4; i++) avoid.push([-24 - i * 20, -34 - i * 18, 3]);
  const forestAt = (x, z) => sm(Math.hypot(x, z), 22, 100) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(x * 0.017 + 1.1) * Math.cos(z * 0.015 + 0.4)));

  // textures for undergrowth
  {
    const c = canv(128, 128), x = c.getContext('2d');
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4, len = 80 + rr() * 30; x.strokeStyle = '#3a7a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(64, 126);
      const ex = 64 + Math.sin(a) * len, ey = 126 - Math.cos(a) * len; x.quadraticCurveTo(64 + Math.sin(a) * len * 0.3, 126 - len * 0.7, ex, ey); x.stroke();
      for (let k = 1; k < 10; k++) { const t = k / 10, px = 64 + (ex - 64) * t * 0.9, py = 126 + (ey - 126) * t; x.fillStyle = k % 2 ? '#4f9a35' : '#3f8a2c'; x.beginPath(); x.ellipse(px - 4, py, 7 * (1 - t * 0.6), 2.2, a - 0.6, 0, 6.283); x.fill(); x.beginPath(); x.ellipse(px + 4, py, 7 * (1 - t * 0.6), 2.2, a + 0.6, 0, 6.283); x.fill(); }
    }
    TX.fern = new THREE.CanvasTexture(c); TX.fern.anisotropy = 4;
    const c2 = canv(128, 128), x2 = c2.getContext('2d');
    for (let i = 0; i < 46; i++) { x2.fillStyle = ['#d0a050', '#b8602a', '#e0c060', '#8a5a2a'][i % 4]; x2.beginPath(); x2.ellipse(rr() * 128, rr() * 128, 5 + rr() * 5, 2.5 + rr() * 2, rr() * 6.28, 0, 6.283); x2.fill(); }
    TX.leafp = new THREE.CanvasTexture(c2);
  }

  const treeMat = std({ vertexColors: true, map: TX.leaf, roughness: 0.95 }); sway(treeMat, 0.012);
  const trunkMat = std({ vertexColors: true, map: TX.bark, roughness: 1 });
  const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l).getHex();
  function root(L, n, r0, len, col) { for (let k = 0; k < n; k++) { const a = k * 6.283 / n + rr() * 0.5; L.push(part(new THREE.CylinderGeometry(r0 * 0.3, r0, len, 5), { p: [Math.cos(a) * r0 * 1.1, len * 0.2, Math.sin(a) * r0 * 1.1], r: [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15], c: col })); } }
  function pineGeo() {
    const L = [part(new THREE.CylinderGeometry(0.14, 0.42, 9.5, 9, 4), { p: [0, 4.75, 0], j: 0.04, c: 0x4a3623 })];
    root(L, 6, 0.4, 1.3, 0x4a3623);
    for (let i = 0; i < 11; i++) {
      const t = i / 10, y = 1.3 + i * 0.82, r = 3.0 - t * 2.55, c = hsl(0.36 + rr() * 0.03, 0.45, 0.09 + rr() * 0.05);
      L.push(part(new THREE.ConeGeometry(Math.max(0.4, r), 1.9, 16, 2), { p: [0, y + 0.95, 0], r: [0, rr() * 6, 0], j: 0.26, c }));
      L.push(part(new THREE.ConeGeometry(Math.max(0.45, r) * 1.22, 0.9, 14, 1), { p: [0, y + 0.35, 0], r: [0.05, rr() * 6, 0.05], j: 0.32, c: hsl(0.35 + rr() * 0.03, 0.42, 0.07 + rr() * 0.04) }));
      if (i < 8) for (let k = 0; k < 2; k++) { const a = rr() * 6.283, d = Math.max(0.6, r) * 0.85; L.push(part(new THREE.CylinderGeometry(0.015, 0.05, d * 0.9, 4), { p: [Math.cos(a) * d * 0.5, y + 0.5, Math.sin(a) * d * 0.5], r: [Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35], c: 0x3d2c1c })); }
    }
    L.push(part(new THREE.ConeGeometry(0.12, 1.2, 5), { p: [0, 10.1, 0], c: hsl(0.36, 0.4, 0.1) }));
    return merge(L);
  }
  function pineLoGeo() {
    const L = [part(new THREE.CylinderGeometry(0.2, 0.4, 8, 5, 1), { p: [0, 4, 0], c: 0x4a3623 })];
    for (let i = 0; i < 3; i++) L.push(part(new THREE.ConeGeometry(2.6 - i * 0.75, 3.8, 8, 1), { p: [0, 2.8 + i * 2.2, 0], c: hsl(0.37, 0.45, 0.1 + i * 0.015) }));
    return merge(L);
  }
  function oakGeo(detail) {
    const bk = 0x4d3a28, L = [part(new THREE.CylinderGeometry(0.3, 0.55, 4.2, 10, 3), { p: [0, 2.1, 0], j: 0.07, c: bk })];
    root(L, 7, 0.5, 1.7, bk);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.5, lx = Math.cos(a), lz = Math.sin(a);
      L.push(part(new THREE.CylinderGeometry(0.08, 0.2, 2.6, 6), { p: [lx * 0.9, 4.5, lz * 0.9], r: [lz * 0.75, 0, -lx * 0.75], j: 0.03, c: bk }));
      L.push(part(new THREE.CylinderGeometry(0.04, 0.09, 1.5, 5), { p: [lx * 1.9, 5.6, lz * 1.9], r: [lz * 0.35 + 0.3, 0, -lx * 0.35 + 0.3], c: bk })); }
    const cs = [[0, 6.2, 0, 2.4], [1.7, 5.4, 0.5, 1.8], [-1.7, 5.6, -0.4, 1.9], [0.4, 5.3, -1.7, 1.7], [-0.3, 5.5, 1.8, 1.7], [1.0, 7.4, 0.3, 1.6], [-1.2, 7.0, 0.6, 1.4], [1.9, 6.6, -0.9, 1.3], [-0.5, 7.9, -0.5, 1.1], [2.5, 5.9, 0.6, 1.3], [-2.4, 6.1, 0.2, 1.4], [0.9, 6.3, 2.2, 1.3], [-1.0, 6.0, -2.3, 1.4], [0.2, 4.7, 0.2, 1.7],
      [2.9, 5.2, -0.6, 0.9], [-2.8, 5.0, 0.9, 0.9], [1.4, 4.6, 2.0, 0.8], [-1.6, 4.7, -1.9, 0.9], [0.1, 8.5, 0.4, 0.8], [1.7, 7.6, -1.2, 0.8], [-1.9, 7.4, -0.3, 0.8]];
    for (const c of cs) L.push(part(new THREE.IcosahedronGeometry(c[3], detail), { p: [c[0], c[1], c[2]], j: 0.38, c: hsl(0.27 + rr() * 0.06, 0.5, 0.12 + rr() * 0.08) }));
    return merge(L);
  }
  function oakLoGeo() {
    const L = [part(new THREE.CylinderGeometry(0.3, 0.5, 4.2, 5, 1), { p: [0, 2.1, 0], c: 0x4d3a28 })];
    L.push(part(new THREE.IcosahedronGeometry(2.8, 0), { p: [0, 6.0, 0], j: 0.3, c: hsl(0.29, 0.5, 0.17) })); L.push(part(new THREE.IcosahedronGeometry(2.0, 0), { p: [1.4, 5.0, 0.8], j: 0.3, c: hsl(0.27, 0.5, 0.15) }));
    return merge(L);
  }
  function birchGeo() {
    const L = [part(new THREE.CylinderGeometry(0.1, 0.19, 6.8, 8, 4), { p: [0, 3.4, 0], j: 0.02, c: 0xe4e0d4 })];
    for (let i = 0; i < 14; i++) L.push(part(new THREE.CylinderGeometry(0.105 + 0.002 * (14 - i), 0.11 + 0.002 * (14 - i), 0.05 + rr() * 0.07, 8), { p: [0, 0.5 + i * 0.45, 0], r: [rr() * 0.1, rr() * 6, rr() * 0.1], c: 0x2a2825 }));
    for (let i = 0; i < 7; i++) { const a = i * 0.9; L.push(part(new THREE.CylinderGeometry(0.025, 0.07, 1.8, 5), { p: [Math.cos(a) * 0.55, 4.6 + i * 0.28, Math.sin(a) * 0.55], r: [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85], c: 0xd8d4c8 })); }
    const cs = [[0, 6.9, 0, 1.3], [0.9, 6.0, 0.4, 1.0], [-0.9, 6.2, -0.3, 1.0], [0.2, 7.7, 0.2, 0.8], [0.2, 5.6, -1.0, 0.8], [1.3, 5.3, -0.4, 0.7], [-1.2, 5.5, 0.7, 0.75], [-0.3, 5.0, 1.0, 0.6], [0.7, 7.3, -0.8, 0.7], [-0.6, 7.2, 0.8, 0.7]];
    for (const c of cs) L.push(part(new THREE.IcosahedronGeometry(c[3], 2), { p: [c[0], c[1], c[2]], j: 0.28, c: hsl(0.18 + rr() * 0.06, 0.55, 0.26 + rr() * 0.1) }));
    return merge(L);
  }
  function deadGeo() {
    const bk = 0x57504a, L = [part(new THREE.CylinderGeometry(0.1, 0.4, 6.8, 8, 4), { p: [0, 3.4, 0], j: 0.06, c: bk })];
    root(L, 5, 0.38, 1.2, bk);
    for (let i = 0; i < 12; i++) { const y = 1.8 + i * 0.42, a = rr() * 6.283, len = 1.1 + rr() * 1.7, bx = Math.cos(a) * len * 0.35, bz = Math.sin(a) * len * 0.35;
      L.push(part(new THREE.CylinderGeometry(0.025, 0.09, len, 5), { p: [bx, y + len * 0.3, bz], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], j: 0.02, c: 0x5a534d }));
      for (let k = 0; k < 2; k++) { const b2 = a + (k ? 0.8 : -0.8); L.push(part(new THREE.CylinderGeometry(0.01, 0.035, len * 0.5, 4), { p: [bx * 2 + Math.cos(b2) * 0.3, y + len * 0.7, bz * 2 + Math.sin(b2) * 0.3], r: [Math.sin(b2) * 1.1, 0, -Math.cos(b2) * 1.1], c: 0x5a534d })); } }
    return merge(L);
  }
  const bushGeo = (() => { const L = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; L.push(part(new THREE.IcosahedronGeometry(rs(0.28, 0.5), 1), { p: [Math.cos(a) * (0.3 + (i % 2) * 0.3), 0.4 + rs(0, 0.25), Math.sin(a) * (0.3 + (i % 2) * 0.3)], j: 0.2, c: hsl(0.25 + rr() * 0.1, 0.5, 0.1 + rr() * 0.07) })); } return merge(L); })();
  const rockA = merge([part(new THREE.IcosahedronGeometry(1, 3), { j: 0.34, s: [1, 0.8, 1.1] }), part(new THREE.IcosahedronGeometry(0.45, 2), { p: [0.95, -0.25, 0.3], j: 0.2 }), part(new THREE.IcosahedronGeometry(0.3, 2), { p: [-0.8, -0.35, -0.6], j: 0.18 })]), rockB = merge([part(new THREE.DodecahedronGeometry(1, 3), { j: 0.3, s: [1.1, 0.7, 0.95] }), part(new THREE.DodecahedronGeometry(0.4, 2), { p: [-0.9, -0.3, 0.4], j: 0.18 })]);
  const stumpG = (() => { const L = [part(new THREE.CylinderGeometry(0.4, 0.5, 0.6, 12, 2), { p: [0, 0.3, 0], j: 0.07, c: 0x4a3623 }), part(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 12), { p: [0, 0.61, 0], c: 0x9a7a52 })]; root(L, 5, 0.42, 0.7, 0x4a3623); return merge(L); })();
  const logG = (() => { const L = [part(new THREE.CylinderGeometry(0.28, 0.32, 4, 10, 3), { p: [0, 0.3, 0], r: [0, 0, Math.PI / 2], j: 0.05, c: 0x4a3623 }), part(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 10), { p: [2.0, 0.3, 0], r: [0, 0, Math.PI / 2], c: 0x9a7a52 })]; for (let k = 0; k < 3; k++) L.push(part(new THREE.CylinderGeometry(0.03, 0.07, 0.6, 5), { p: [-1.2 + k * 1.1, 0.62, (k % 2 ? 0.1 : -0.1)], r: [(k % 2 ? 0.8 : -0.8), 0, 0.3], c: 0x4a3623 })); return merge(L); })();
  const mushG = merge([part(new THREE.CylinderGeometry(0.03, 0.04, 0.2, 6), { p: [0, 0.1, 0], c: 0xcfe9e0 }), part(new THREE.SphereGeometry(0.12, 8, 5, 0, 6.283, 0, 1.6), { p: [0, 0.2, 0], s: [1, 0.7, 1], c: 0x4de8c8 })]);
  const reedG = merge([part(new THREE.CylinderGeometry(0.02, 0.03, 2.2, 4), { p: [0, 1.1, 0], c: 0x6b7d3a }), part(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 6), { p: [0, 2.1, 0], c: 0x4a2f1c })]);
  const crossG = (() => { const L = []; for (let i = 0; i < 3; i++) L.push(part(new THREE.PlaneGeometry(1, 1), { p: [0, 0.5, 0], r: [0, i * Math.PI / 3, 0] })); return merge(L); })();
  const leafG = (() => { const g = new THREE.PlaneGeometry(1.5, 1.5); g.rotateX(-Math.PI / 2); g.translate(0, 0.04, 0); return g; })();
  const grassMat = new THREE.MeshLambertMaterial({ map: TX.grass, alphaTest: 0.45, side: THREE.DoubleSide }); sway(grassMat, 0.16);
  const flowerMat = new THREE.MeshLambertMaterial({ map: TX.flower, alphaTest: 0.5, side: THREE.DoubleSide }); sway(flowerMat, 0.1);
  const fernMat = new THREE.MeshLambertMaterial({ map: TX.fern, alphaTest: 0.4, side: THREE.DoubleSide }); sway(fernMat, 0.08);
  const leafMat = new THREE.MeshLambertMaterial({ map: TX.leafp, alphaTest: 0.35, side: THREE.DoubleSide });
  const rockMat = std({ map: TX.rock, roughness: 0.95 });
  const bushMat = std({ vertexColors: true, map: TX.leaf, roughness: 1 }); sway(bushMat, 0.03);
  const barkMat = std({ map: TX.bark, roughness: 1 }), mushMat = std({ vertexColors: true, emissive: 0x1fb89a, emissiveIntensity: 1.4, roughness: 0.6 });
  const reedMat = std({ vertexColors: true, roughness: 1 }); sway(reedMat, 0.06);

  const W = new THREE.Group(); scene.add(W); GFX.worldGroup = W;
  const IM = {};
  function mkIM(key, geo, mat, cap, cast) {
    const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); W.add(m); IM[key] = { m, n: 0, cap };
  }
  mkIM('pineHi', pineGeo(), treeMat, 800, true); mkIM('pineLo', pineLoGeo(), treeMat, 1500, true);
  mkIM('oakHi', oakGeo(1), treeMat, 300, true); mkIM('oakLo', oakLoGeo(), treeMat, 600, true);
  mkIM('birch', birchGeo(), treeMat, 600, true); mkIM('dead', deadGeo(), trunkMat, 250, true);
  mkIM('bush', bushGeo, bushMat, 1200, true); mkIM('rockA', rockA, rockMat, 500, true); mkIM('rockB', rockB, rockMat, 400, true); mkIM('rockBig', rockA, rockMat, 120, true);
  mkIM('grass', crossG, grassMat, 24000, false); mkIM('fern', crossG, fernMat, 3500, false); mkIM('flower', crossG, flowerMat, 2000, false); mkIM('leaves', leafG, leafMat, 3500, false);
  mkIM('stump', stumpG, barkMat, 100, true); mkIM('log', logG, barkMat, 100, true); mkIM('mush', mushG, mushMat, 300, false); mkIM('reed', reedG, reedMat, 500, false);
  const mushPts = new THREE.BufferGeometry(); mushPts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 3), 3));
  const mushGlow = new THREE.Points(mushPts, new THREE.PointsMaterial({ map: TX.glow, color: 0x33ffcc, size: 1.4, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  mushGlow.frustumCulled = false; W.add(mushGlow); GFX.mushGlow = mushGlow;

  const CH = 56, TSEG = 36, chunks = new Map();
  let CR = 3, qp = { grass: 1, dGrass: 120, dHi: 90, dBush: 130, dSmall: 80 }, cdirty = true, lastRX = 1e9, lastRZ = 1e9;
  GFX.viewDist = () => (CR + 0.5) * CH;
  function mkRng(cx, cz) {
    let s = (Math.imul(cx * 73856093 ^ cz * 19349663, 2654435761) ^ 0x9e3779b9) >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), ce = new THREE.Euler(), cp3 = new THREE.Vector3(), cs3 = new THREE.Vector3(), ccol = new THREE.Color();
  function genChunk(cx, cz) {
    const rng = mkRng(cx, cz), R = (a, b) => a + rng() * (b - a), x0 = cx * CH, z0 = cz * CH;
    const D = {}, circ = [];
    const put = (type, x, z, sx, sy, ry, col, yoff, tilt) => {
      const o = D[type] || (D[type] = { m: [], c: [] }), y = hgt(x, z) + (yoff || 0);
      ce.set(tilt ? tilt[0] : 0, ry, tilt ? tilt[1] : 0); cq.setFromEuler(ce); cm.compose(cp3.set(x, y, z), cq, cs3.set(sx, sy, sx));
      for (let k = 0; k < 16; k++) o.m.push(cm.elements[k]); ccol.set(col === undefined ? 0xffffff : col); o.c.push(ccol.r, ccol.g, ccol.b);
    };
    const tn3 = (a, b) => { const v = a + rng() * b; return new THREE.Color(v, v, v).getHex(); };
    const pos = () => [x0 + rng() * CH, z0 + rng() * CH];
    let x, z, p, s;
    for (let i = 0; i < 80; i++) { [x, z] = pos(); if (rng() > forestAt(x, z) * 0.6 || !free(x, z)) continue; s = R(0.8, 1.7); put('pine', x, z, s, s, R(0, 6.28), tn3(0.8, 0.35), -0.15); circ.push({ x, z, r: 0.5 * s }); }
    for (let i = 0; i < 34; i++) { [x, z] = pos(); if (rng() > forestAt(x, z) * 0.5 || !free(x, z)) continue; s = R(0.8, 1.4); put('oak', x, z, s, s, R(0, 6.28), tn3(0.75, 0.4), -0.15); circ.push({ x, z, r: 0.55 * s }); }
    for (let i = 0; i < 24; i++) { [x, z] = pos(); if (rng() > forestAt(x, z) * 0.4 || !free(x, z)) continue; s = R(0.8, 1.3); put('birch', x, z, s, s, R(0, 6.28), tn3(0.85, 0.2), -0.1); circ.push({ x, z, r: 0.3 * s }); }
    for (let i = 0; i < 10; i++) { [x, z] = pos(); if (rng() > forestAt(x, z) * 0.3 || !free(x, z)) continue; s = R(0.8, 1.5); put('dead', x, z, s, s, R(0, 6.28), tn3(0.7, 0.3), -0.1); circ.push({ x, z, r: 0.35 * s }); }
    for (let i = 0; i < 80; i++) { [x, z] = pos(); if (rng() > 0.2 + forestAt(x, z) * 0.55 || !free(x, z, 0.5)) continue; s = R(0.7, 1.7); const q = put('bush', x, z, s, s, R(0, 6.28), tn3(0.65, 0.5), -0.05); }
    for (let i = 0; i < 16; i++) { [x, z] = pos(); if (rng() > 0.5 || !free(x, z, -1)) continue; s = R(0.35, 1.2); put('rockA', x, z, s * R(0.9, 1.6), s * R(0.5, 1), R(0, 6.28), tn3(0.55, 0.45), -0.15); }
    for (let i = 0; i < 12; i++) { [x, z] = pos(); if (rng() > 0.5 || !free(x, z, -1)) continue; s = R(0.4, 1.0); put('rockB', x, z, s * R(0.9, 1.6), s * R(0.5, 1), R(0, 6.28), tn3(0.55, 0.45), -0.15); }
    for (let i = 0; i < 3; i++) { [x, z] = pos(); if (rng() > 0.35 || !free(x, z, -1)) continue; s = R(1.6, 3.2); put('rockBig', x, z, s * R(0.9, 1.5), s * R(0.55, 1), R(0, 6.28), tn3(0.55, 0.45), -0.2); circ.push({ x, z, r: s }); }
    for (let i = 0; i < 760; i++) { [x, z] = pos(); if (rng() > 0.95 - forestAt(x, z) * 0.45 || Math.abs(x) < 6.5 && Math.abs(z) < 5 || !free(x, z, -1.5)) continue; const w = R(0.7, 1.5); ccol.setRGB(0.55 + rng() * 0.5, 0.65 + rng() * 0.4, 0.4 + rng() * 0.3); put('grass', x, z, w, R(0.6, 1.3) / w * w, R(0, 6.28), ccol.getHex(), -0.02); }
    for (let i = 0; i < 100; i++) { [x, z] = pos(); if (forestAt(x, z) < 0.25 || rng() > 0.7 || !free(x, z, -1)) continue; s = R(0.8, 1.6); ccol.setRGB(0.6 + rng() * 0.4, 0.8 + rng() * 0.2, 0.5 + rng() * 0.3); put('fern', x, z, s, s, R(0, 6.28), ccol.getHex(), -0.02); }
    for (let i = 0; i < 60; i++) { [x, z] = pos(); if (forestAt(x, z) < 0.15 || rng() > 0.8 || !free(x, z, -1)) continue; ccol.setRGB(0.8 + rng() * 0.3, 0.7 + rng() * 0.3, 0.5 + rng() * 0.3); put('leaves', x, z, R(0.8, 1.6), 1, R(0, 6.28), ccol.getHex(), 0); }
    const fcols = [0xffffff, 0xffe066, 0xff9ad0, 0xb89cff, 0xff7a5c];
    for (let i = 0; i < 70; i++) { [x, z] = pos(); if (rng() > (1 - forestAt(x, z)) * 0.6 || !free(x, z, -1)) continue; s = R(0.35, 0.6); put('flower', x, z, s, s, R(0, 6.28), fcols[Math.floor(rng() * 5)], -0.02); }
    for (let i = 0; i < 3; i++) { [x, z] = pos(); if (rng() > 0.4 || !free(x, z)) continue; s = R(0.7, 1.3); put('stump', x, z, s, s, R(0, 6.28), tn3(0.7, 0.3), 0); circ.push({ x, z, r: 0.4 * s }); }
    for (let i = 0; i < 4; i++) { [x, z] = pos(); if (rng() > 0.35 || !free(x, z)) continue; s = R(0.7, 1.4); put('log', x, z, s, s, R(0, 6.28), tn3(0.7, 0.3), 0); }
    for (let i = 0; i < 7; i++) { [x, z] = pos(); if (rng() > forestAt(x, z) * 0.5 || !free(x, z)) continue; s = R(0.8, 2.2); put('mush', x, z, s, s, 0, 0xffffff, 0); }
    if (Math.hypot(x0 + CH / 2 - LK.x, z0 + CH / 2 - LK.z) < 110) for (let i = 0; i < 90; i++) { [x, z] = pos(); const h = hgt(x, z); if (h > -0.35 || h < -1.1) continue; put('reed', x, z, R(0.6, 1.2), R(0.6, 1.2), R(0, 6.28), tn3(0.7, 0.4), 0); }
    const out = { circ };
    for (const k in D) out[k] = { m: Float32Array.from(D[k].m), c: Float32Array.from(D[k].c), n: D[k].c.length / 3 };
    return out;
  }
  const colorTmp = new THREE.Color(), colorTmp2 = new THREE.Color();
  function buildTerrain(cx, cz) {
    const x0 = cx * CH, z0 = cz * CH, g = new THREE.PlaneGeometry(CH, CH, TSEG, TSEG); g.rotateX(-Math.PI / 2); g.translate(x0 + CH / 2, 0, z0 + CH / 2);
    const p = g.attributes.position, nrm = g.attributes.normal, col = new Float32Array(p.count * 3), c = colorTmp, c2 = colorTmp2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = hgt(x, z); p.setY(i, y);
      const dhx = (hgt(x + 1, z) - hgt(x - 1, z)) / 2, dhz = (hgt(x, z + 1) - hgt(x, z - 1)) / 2, il = 1 / Math.sqrt(dhx * dhx + 1 + dhz * dhz);
      nrm.setXYZ(i, -dhx * il, il, -dhz * il); const slope = 1 - il;
      const n1 = Math.sin(x * 0.21) * Math.cos(z * 0.19) * 0.5 + 0.5, n2 = Math.sin(x * 0.07 + z * 0.05) * 0.5 + 0.5, n3 = Math.sin(x * 0.9 + z * 1.3) * 0.5 + 0.5, fo = forestAt(x, z);
      c.setRGB(0.12 + 0.07 * n1 + 0.03 * n3 - fo * 0.03, 0.19 + 0.1 * n2 + 0.03 * n3 - fo * 0.05, 0.07 + 0.03 * n1);
      c.lerp(c2.setRGB(0.27, 0.2, 0.12), sm(slope, 0.1, 0.34) * 0.9); c.lerp(c2.setRGB(0.3, 0.3, 0.32), sm(slope, 0.32, 0.6)); c.lerp(c2.setRGB(0.2, 0.16, 0.1), sm(-0.2 - y, 0, 0.5));
      c.lerp(c2.setRGB(0.2, 0.13, 0.08), fo * 0.25 * (0.5 + 0.5 * n3));
      if (z > 3) { const dp = Math.abs(x - pathX(z)); c.lerp(c2.setRGB(0.3, 0.23, 0.15), (1 - sm(dp, 1.2, 3.0)) * 0.95); }
      c.lerp(c2.setRGB(0.24, 0.19, 0.12), (1 - sm(Math.hypot(x, z), 7, 17)) * 0.55); c.lerp(c2.setRGB(0.22, 0.2, 0.18), (1 - sm(Math.hypot(x - 16, z + 12), 7, 10)) * 0.9);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, terrainMat); m.receiveShadow = true; m.frustumCulled = true; return m;
  }
  TX.ground.repeat.set(9, 9);
  const terrainMat = std({ vertexColors: true, map: TX.ground, bumpMap: TX.ground, bumpScale: 0.4, roughness: 1 });
  function makeChunk(cx, cz) { const t = buildTerrain(cx, cz); W.add(t); chunks.set(cx + ',' + cz, { cx, cz, d: genChunk(cx, cz), t }); }
  function unloadChunk(c) { W.remove(c.t); c.t.geometry.dispose(); }
  function copyInst(rec, src, i, cs, ci) {
    if (rec.n >= rec.cap) return; const da = rec.m.instanceMatrix.array, o = rec.n * 16, s = i * 16;
    for (let k = 0; k < 16; k++) da[o + k] = src[s + k]; const dc = rec.m.instanceColor.array, oc = rec.n * 3, sc = i * 3; dc[oc] = cs[sc]; dc[oc + 1] = cs[sc + 1]; dc[oc + 2] = cs[sc + 2]; rec.n++;
  }
  function rebuildInst(px, pz, pcx, pcz) {
    for (const k in IM) IM[k].n = 0;
    GFX.circles.length = 0; for (const c of GFX.statCirc) GFX.circles.push(c);
    let mp = 0; const mpa = mushPts.attributes.position.array;
    for (const ch of chunks.values()) {
      if (Math.abs(ch.cx - pcx) > CR || Math.abs(ch.cz - pcz) > CR) continue;
      for (const c of ch.d.circ) GFX.circles.push(c);
      for (const key in ch.d) {
        if (key === 'circ') continue; const o = ch.d[key], m = o.m, cl = o.c;
        for (let i = 0; i < o.n; i++) {
          const dx = m[i * 16 + 12] - px, dz = m[i * 16 + 14] - pz, d = Math.sqrt(dx * dx + dz * dz); let rk;
          switch (key) {
            case 'pine': rk = d < qp.dHi ? 'pineHi' : 'pineLo'; break;
            case 'oak': rk = d < qp.dHi ? 'oakHi' : 'oakLo'; break;
            case 'grass': if (d > qp.dGrass || ((i * 0.6180339) % 1) > qp.grass) continue; rk = 'grass'; break;
            case 'bush': case 'mush': case 'reed': if (d > qp.dBush) continue; rk = key; break;
            case 'fern': if (d > qp.dSmall * 1.2) continue; rk = key; break;
            case 'flower': case 'leaves': if (d > qp.dSmall) continue; rk = key; break;
            default: rk = key;
          }
          copyInst(IM[rk], m, i, cl, i);
          if (key === 'mush' && mp < 290) { mpa[mp * 3] = m[i * 16 + 12]; mpa[mp * 3 + 1] = m[i * 16 + 13] + 0.25; mpa[mp * 3 + 2] = m[i * 16 + 14]; mp++; }
        }
      }
    }
    for (const k in IM) { const r = IM[k]; r.m.count = r.n; r.m.instanceMatrix.updateRange.count = Math.max(1, r.n) * 16; r.m.instanceColor.updateRange.count = Math.max(1, r.n) * 3; r.m.instanceMatrix.needsUpdate = true; r.m.instanceColor.needsUpdate = true; }
    mushPts.setDrawRange(0, mp); mushPts.attributes.position.needsUpdate = true;
  }
  GFX.stream = function (px, pz, budget) {
    const pcx = Math.floor(px / CH), pcz = Math.floor(pz / CH), need = [];
    for (let dz = -CR; dz <= CR; dz++) for (let dx = -CR; dx <= CR; dx++) { const cx = pcx + dx, cz = pcz + dz; if (!chunks.has(cx + ',' + cz)) need.push([dx * dx + dz * dz, cx, cz]); }
    if (need.length) { need.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let made = 0; for (const n of need) { if (made > 0 && performance.now() - t0 > budget) break; makeChunk(n[1], n[2]); made++; cdirty = true; } }
    for (const [k, c] of chunks) if (Math.abs(c.cx - pcx) > CR + 1 || Math.abs(c.cz - pcz) > CR + 1) { unloadChunk(c); chunks.delete(k); cdirty = true; }
    if (cdirty || Math.hypot(px - lastRX, pz - lastRZ) > 10) { rebuildInst(px, pz, pcx, pcz); cdirty = false; lastRX = px; lastRZ = pz; }
  };
  GFX.chunkStart = function (px, pz) { GFX.statCirc = GFX.circles.slice(); GFX.stream(px, pz, 1e9); };
  GFX.chunkParams = function (R, p) { CR = R; qp = p; cdirty = true; };
  GFX.chunkCount = () => chunks.size;
  // =====================================================================
  //  MATERIALS
  // =====================================================================
  const logMat = std({ map: TX.log, bumpMap: TX.log, bumpScale: 0.5, roughness: 0.95 });
  const plankMat = std({ map: TX.plank, roughness: 0.85 });
  const shingleMat = std({ map: TX.shingle, bumpMap: TX.shingle, bumpScale: 1.5, roughness: 0.9 });
  const metalMat = std({ map: TX.metal, roughness: 0.6, metalness: 0.5 });
  const stoneMat = std({ map: TX.stone, bumpMap: TX.stone, bumpScale: 2, roughness: 1 });
  const darkMat = std({ color: 0x24252b, roughness: 0.65, metalness: 0.35 });
  const steel = std({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.85 });
  const concMat = std({ map: TX.concrete, roughness: 1 });
  const latticeMat = std({ vertexColors: true, roughness: 0.55, metalness: 0.7 });
  const vcMat = std({ vertexColors: true, roughness: 0.8, metalness: 0.15 });
  function colBox(x0, z0, x1, z1) { GFX.boxes.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) }); }
  function colCirc(x, z, r) { GFX.circles.push({ x, z, r }); }
  function bx(w, h, d, mat, x, y, z, o) {
    o = o || {}; const g = new THREE.BoxGeometry(w, h, d); if (o.uv) boxUV(g, w, h, d, o.uv);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
    m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m;
  }
  function cyl(rt, rb, h, seg, mat, x, y, z, o) {
    o = o || {}; const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z);
    if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]); m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m;
  }
  function emissiveMat(c, i) { return new THREE.MeshBasicMaterial({ color: c }); }

  // =====================================================================
  //  CABIN
  // =====================================================================
  const winGlows = [], lampGlows = [], blinkers = [], leds = [];
  GFX.power = true; GFX.rain = 0; GFX.flashV = 0; GFX.windows = [];
  // ---------- log-cabin shell (individual round logs, interlocking corners) ----------
  const shellStart = scene.children.length;
  const trimMat = std({ color: 0x3b2a1a, roughness: 0.8 }), trimLt = std({ color: 0x6a5238, roughness: 0.85 });
  const chinkMat = std({ color: 0x2a211a, roughness: 1 }), ironMat = std({ color: 0x1c1d21, roughness: 0.55, metalness: 0.8 });
  const gutterMat = std({ color: 0x4a4f55, roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide });
  const logList = [];
  const LOGH = 0.3, LOGR = 0.15;
  function logCyl(axis, c, a, b, y) {
    const len = b - a, g = new THREE.CylinderGeometry(LOGR * (0.97 + rr() * 0.06), LOGR * (0.97 + rr() * 0.06), len, 6, 1);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.2, uv.getY(i) * len * 0.55 + rr() * 0);
    g.rotateY(rr() * 6.28);
    const mid = (a + b) / 2, yy = y + (rr() - 0.5) * 0.012;
    if (axis === 'x') logList.push(part(g, { p: [mid, yy, c], r: [0, 0, Math.PI / 2] }));
    else logList.push(part(g, { p: [c, yy, mid], r: [Math.PI / 2, 0, 0] }));
  }
  function logBox(x0, y0, z0, x1, y1, z1) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0; if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    bx(w, h, d, chinkMat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { cast: true });
  }
  function wallRun(axis, c, th, s0, s1, holes, H) {
    // dark chinking core
    const seg = (a, b, y0, y1) => { if (b - a <= 0.001 || y1 - y0 <= 0.001) return; if (axis === 'x') logBox(a, y0, c - 0.11, b, y1, c + 0.11); else logBox(c - 0.11, y0, a, c + 0.11, y1, b); };
    let cur = s0; holes.sort((p, q) => p.a - q.a);
    for (const h of holes) { seg(cur, h.a, 0, H); seg(h.a, h.b, 0, h.y0); seg(h.a, h.b, h.y1, H); cur = h.b; }
    seg(cur, s1, 0, H);
    // round logs, course by course; every other course sticks out at the ends (notched corners)
    const n = Math.round(H / LOGH);
    for (let i = 0; i < n; i++) {
      const y = LOGR + i * LOGH, ext = ((i % 2) === (axis === 'x' ? 1 : 0)) ? 0.2 : 0.02; let cu = s0 - ext;
      const hs = holes.filter(h => y + LOGR > h.y0 + 0.001 && y - LOGR < h.y1 - 0.001);
      for (const h of hs) { if (h.a - cu > 0.02) logCyl(axis, c, cu, h.a, y); cu = h.b; }
      if (s1 + ext - cu > 0.02) logCyl(axis, c, cu, s1 + ext, y);
    }
  }
  function windowAt(axis, c, a, b, y0, y1, out, entry) {
    const g = new THREE.Group(), w = b - a, h = y1 - y0;
    if (axis === 'x') { g.position.set((a + b) / 2, (y0 + y1) / 2, c); } else { g.position.set(c, (y0 + y1) / 2, (a + b) / 2); g.rotation.y = Math.PI / 2; }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x9fc0e0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.9 }));
    g.add(glass);
    const PL = [], hx = m => (m === trimLt ? 0x6a5238 : 0x3b2a1a);
    const add = (gw, gh, gd, mat, x, y, z, rz) => { PL.push(part(new THREE.BoxGeometry(gw, gh, gd), { p: [x, y, z], r: [0, 0, rz || 0], c: typeof mat === 'number' ? mat : hx(mat) })); };
    const T1 = 0.07, o = out;
    add(w + T1, T1, 0.1, trimMat, 0, h / 2, 0); add(w + T1, T1, 0.1, trimMat, 0, -h / 2, 0); add(T1, h, 0.1, trimMat, -w / 2, 0, 0); add(T1, h, 0.1, trimMat, w / 2, 0, 0);
    add(T1 * 0.6, h, 0.06, trimMat, 0, 0, 0); add(w, T1 * 0.6, 0.06, trimMat, 0, 0, 0);
    if (w > 1.4) { add(T1 * 0.5, h, 0.05, trimMat, -w / 6, 0, 0); add(T1 * 0.5, h, 0.05, trimMat, w / 6, 0, 0); }
    for (const s of [o, -o]) {
      const z = s * 0.17, cw = 0.12;
      add(w + cw * 2 + 0.04, cw, 0.05, trimLt, 0, h / 2 + cw / 2, z); add(w + 0.04, cw, 0.05, trimLt, 0, -h / 2 - cw / 2, z);
      add(cw, h + cw * 2, 0.05, trimLt, -w / 2 - cw / 2, 0, z); add(cw, h + cw * 2, 0.05, trimLt, w / 2 + cw / 2, 0, z);
    }
    add(w + 0.5, 0.07, 0.2, trimMat, 0, h / 2 + 0.2, o * 0.22);
    add(w + 0.36, 0.06, 0.34, trimMat, 0, -h / 2 - 0.1, o * 0.28);
    for (const s of [-1, 1]) add(0.05, 0.22, 0.05, trimMat, s * (w / 2 + 0.05), -h / 2 - 0.22, o * 0.3, s * 0.4);
    const sw = Math.min(0.55, w * 0.34);
    for (const s of [-1, 1]) {
      const sx = s * (w / 2 + 0.2 + sw / 2), sz = o * 0.2;
      add(sw, h + 0.1, 0.04, 0x2f4a3a, sx, 0, sz);
      for (let k = -2; k <= 2; k++) add(sw * 0.82, 0.03, 0.03, trimMat, sx, k * h * 0.19, sz + o * 0.03);
    }
    if (h > 1.0) {
      const fy = -h / 2 - 0.27, fz = o * 0.42, fc = [0xd24a5a, 0xe8c04a, 0xe08ad0, 0xf0f0e8];
      add(w * 0.95, 0.18, 0.2, trimLt, 0, fy, fz); add(w * 0.9, 0.03, 0.15, 0x2a1e14, 0, fy + 0.09, fz);
      for (let k = 0; k < 9; k++) { const px = (k / 8 - 0.5) * w * 0.82, pz = fz + (rr() - 0.5) * 0.08; add(0.1, 0.1, 0.1, fc[k % 4], px, fy + 0.16 + rr() * 0.05, pz, rr() * 3); add(0.015, 0.1, 0.015, 0x3a6a2a, px, fy + 0.11, pz); }
    }
    { const fm = new THREE.Mesh(merge(PL), vcMat); fm.castShadow = true; fm.receiveShadow = true; g.add(fm); }
    const cm = std({ color: 0x8a3a3a, roughness: 1, side: THREE.DoubleSide });
    [-1, 1].forEach(s => { const cu = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.32, h * 0.95), cm); cu.position.set(s * w * 0.34, 0.02, -out * 0.1); g.add(cu); });
    const sp = glow(0, 0, out * 0.45, Math.max(w, h) * 2.2, 0xffbb66, 0.28, g); winGlows.push(sp);
    const curt = g.children.filter(m => m.material === cm);
    const bds = []; for (const yy of [-0.3, 0, 0.3]) { const bd = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.15, 0.05), std({ map: TX.plank, roughness: 0.9 })); bd.position.set(0, yy, -out * 0.16); bd.rotation.z = (yy ? 0.06 : -0.04); bd.visible = false; g.add(bd); bds.push(bd); }
    const mid = (a + b) / 2, ox = axis === 'x' ? mid : c + out * 1.3, oz = axis === 'x' ? c + out * 1.3 : mid, ix = axis === 'x' ? mid : c - out * 1.0, iz = axis === 'x' ? c - out * 1.0 : mid;
    GFX.windows.push({ g, glass, curt, bds, entry: entry !== false, out: { x: ox, z: oz }, inn: { x: ix, z: iz }, boarded: false, broken: false });
    scene.add(g);
  }
  // walls (hole heights snap to log courses of 0.3 m)
  wallRun('x', 3.65, 0.3, -5, 5, [{ a: -1, b: 1, y0: 0, y1: 2.4 }, { a: -3.8, b: -2.2, y0: 0.9, y1: 2.1 }, { a: 2.2, b: 3.8, y0: 0.9, y1: 2.1 }], 3);
  wallRun('x', -3.65, 0.3, -5, 5, [{ a: -0.6, b: 0.6, y0: 1.8, y1: 2.7 }], 3);
  wallRun('z', -4.85, 0.3, -3.8, 3.8, [{ a: 0.3, b: 1.2, y0: 0.9, y1: 2.1 }], 3);
  wallRun('z', 4.85, 0.3, -3.8, 3.8, [{ a: -1.2, b: 0.2, y0: 0.9, y1: 2.1 }], 3);
  { const lm = new THREE.Mesh(merge(logList), logMat); lm.castShadow = lm.receiveShadow = true; scene.add(lm); logList.length = 0; }
  colBox(-5, 3.5, -1, 3.8); colBox(1, 3.5, 5, 3.8); colBox(-5, -3.8, 5, -3.5); colBox(-5, -3.8, -4.7, 3.8); colBox(4.7, -3.8, 5, 3.8);
  windowAt('x', 3.65, -3.8, -2.2, 0.9, 2.1, 1, false); windowAt('x', 3.65, 2.2, 3.8, 0.9, 2.1, 1);
  windowAt('x', -3.65, -0.6, 0.6, 1.8, 2.7, -1, false);
  windowAt('z', -4.85, 0.3, 1.2, 0.9, 2.1, -1); windowAt('z', 4.85, -1.2, 0.2, 0.9, 2.1, 1);
  GFX.breakWindow = w => { w.broken = true; w.glass.visible = false; w.curt.forEach(c => { c.visible = false; }); };
  GFX.boardWindows = on => { for (const w of GFX.windows) { w.boarded = !!on; w.bds.forEach(d => { d.visible = !!on; }); } };
  GFX.fixWindows = () => { for (const w of GFX.windows) { w.broken = false; w.glass.visible = true; w.curt.forEach(c => { c.visible = true; }); } };
  // stone foundation: individual blocks, two courses, slight jitter
  {
    const SL = [], stone = (x, z, w, d, y, hh) => { const g = new THREE.BoxGeometry(w, hh, d); boxUV(g, w, hh, d, 0.6); const k = 0.5 + rr() * 0.5; SL.push(part(g, { p: [x, y, z], r: [0, (rr() - 0.5) * 0.06, 0], c: new THREE.Color(k, k, k * 1.03).getHex() })); };
    const runX = (z, x0, x1, dz) => { for (let row = 0; row < 2; row++) { let x = x0 + (row ? 0.35 : 0); while (x < x1 - 0.1) { const w = Math.min(0.5 + rr() * 0.55, x1 - x); stone(x + w / 2, z + (rr() - 0.5) * 0.03, w * 0.97, dz, 0.09 + row * 0.18, 0.19 + rr() * 0.03); x += w; } } };
    const runZ = (x, z0, z1, dx) => { for (let row = 0; row < 2; row++) { let z = z0 + (row ? 0.35 : 0); while (z < z1 - 0.1) { const d = Math.min(0.5 + rr() * 0.55, z1 - z); stone(x + (rr() - 0.5) * 0.03, z + d / 2, dx, d * 0.97, 0.09 + row * 0.18, 0.19 + rr() * 0.03); z += d; } } };
    runX(-3.9, -5.15, 5.15, 0.3); runZ(-5.1, -3.9, 3.9, 0.3); runZ(5.1, -3.9, 3.9, 0.3); runX(3.9, -5.15, -0.95, 0.3); runX(3.9, 0.95, 5.15, 0.3);
    const sm = new THREE.Mesh(merge(SL), new THREE.MeshStandardMaterial({ map: TX.stone, bumpMap: TX.stone, bumpScale: 2, roughness: 1, vertexColors: true })); sm.castShadow = sm.receiveShadow = true; scene.add(sm);
  }
  // floor, ceiling, beams (exposed beams with end-grain bolts)
  bx(10, 0.06, 7.6, plankMat, 0, 0.03, 0, { uv: 0.45, cast: false });
  bx(10, 0.12, 7.6, plankMat, 0, 3.06, 0, { uv: 0.45, cast: false });
  for (let i = -3; i <= 3; i++) bx(0.22, 0.24, 7.6, std({ color: 0x4a3320, roughness: 0.9 }), i * 1.45, 2.94, 0, { cast: false });
  bx(9.6, 0.18, 0.2, trimMat, 0, 2.78, 0, { cast: false });
  // door: framed double leaf with raised panels, strap hinges and a transom
  {
    const fm = trimMat;
    bx(0.16, 2.46, 0.36, fm, -1.05, 1.23, 3.65); bx(0.16, 2.46, 0.36, fm, 1.05, 1.23, 3.65); bx(2.26, 0.16, 0.36, fm, 0, 2.43, 3.65);
    bx(2.5, 0.08, 0.14, trimLt, 0, 2.6, 3.8); bx(0.12, 2.5, 0.05, trimLt, -1.17, 1.25, 3.84); bx(0.12, 2.5, 0.05, trimLt, 1.17, 1.25, 3.84);
    bx(2.1, 0.05, 0.44, stoneMat, 0, 0.02, 3.75, { uv: 0.6, cast: false });
    const lm = std({ map: TX.plank, roughness: 0.8 }), leaves = [];
    for (const sg of [1, -1]) {
      const pv = new THREE.Group(); pv.position.set(-sg * 1.0, 0, 3.65);
      const lf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.28, 0.07), lm); lf.position.set(sg * 0.5, 1.14, 0); lf.castShadow = true; pv.add(lf);
      for (const zz of [-1, 1]) { for (const py of [0.55, 1.65]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(0.62, py < 1 ? 0.7 : 0.9, 0.025), trimLt); pn.position.set(sg * 0.5, py < 1 ? 0.55 : 1.55, zz * 0.045); pv.add(pn); } }
      for (const zz of [-1, 1]) { const kp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 0.03), trimMat); kp.position.set(sg * 0.5, 0.09, zz * 0.05); pv.add(kp); }
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), steel); kn.position.set(sg * 0.88, 1.1, 0.09); pv.add(kn);
      const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), ironMat); kb.rotation.x = Math.PI / 2; kb.position.set(sg * 0.88, 1.1, 0.06); pv.add(kb);
      for (let k = 0; k < 3; k++) { const hg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.09), ironMat); hg.position.set(sg * 0.27, 0.35 + k * 0.8, 0); pv.add(hg); const hb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), ironMat); hb.position.set(sg * 0.5, 0.35 + k * 0.8, 0.05); pv.add(hb); }
      scene.add(pv); leaves.push({ pv, sg });
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.13, 0.08), std({ color: 0x3a2a1a, roughness: 0.8 })); bar.position.set(0, 1.1, 3.5); bar.visible = false; scene.add(bar);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.07), std({ color: 0x555a60, metalness: 0.7, roughness: 0.4 })); brace.position.set(0, 1.1, 3.48); brace.visible = false; scene.add(brace);
    GFX.door = { open: 1, bar, brace, set(o) { this.open = o; for (const l of leaves) l.pv.rotation.y = l.sg * 1.45 * o; } };
    GFX.door.set(1);
    GFX.doorCol = { x0: -1, z0: 3.5, x1: 1, z1: 3.8, off: true }; GFX.boxes.push(GFX.doorCol);
  }
  // roof: shingle slopes with overhang, fascia, rafter tails, ridge cap, gutters
  {
    const rise = 4.3 * Math.tan(0.5236), L = 5.15, TH = 0.5236, cs = Math.cos(TH), sn = Math.sin(TH);
    for (const s of [-1, 1]) {
      const g = boxUV(new THREE.BoxGeometry(11.6, 0.17, L), 11.6, 0.17, L, 0.8), m = new THREE.Mesh(g, shingleMat);
      m.position.set(0, 3.0 + rise / 2 + 0.02, s * 2.15); m.rotation.x = s * TH; m.castShadow = m.receiveShadow = true; scene.add(m);
      const cy = 3.0 + rise / 2 + 0.02;
      // fascia + drip edge at the eave
      const ez = s * (2.15 + (L / 2) * cs), ey = cy - (L / 2) * sn;
      bx(11.7, 0.22, 0.06, trimMat, 0, ey - 0.08, ez + s * 0.04, { r: [s * TH, 0, 0] });
      for (let k = 0; k < 20; k++) bx(0.1, 0.1, 0.55, trimMat, -5.5 + k * 0.58, ey - 0.15, ez - s * 0.28, { r: [s * TH, 0, 0], cast: false });
      // gutters (rear eave and porch eave get one; front eave is covered by the porch roof)
    }
    // ridge: capped with half-round tiles
    bx(11.7, 0.16, 0.34, std({ color: 0x2e2a28, roughness: 0.8 }), 0, 3.0 + rise + 0.07, 0);
    for (let k = 0; k < 22; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 8, 1, false, 0, Math.PI), std({ color: 0x3a3330, roughness: 0.75 })); t.rotation.set(0, 0, Math.PI / 2); t.rotation.order = 'ZYX'; t.rotation.z = Math.PI / 2; t.rotation.x = 0; t.position.set(-5.5 + k * 0.52, 3.0 + rise + 0.2, 0); t.scale.set(1, 1, 1); t.castShadow = true; scene.add(t); }
    // rear gutter + downpipes
    { const ey = 3.0 + rise / 2 + 0.02 - (L / 2) * sn, ez = -(2.15 + (L / 2) * cs);
      const gt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.7, 10, 1, true, Math.PI, Math.PI), gutterMat); gt.rotation.z = Math.PI / 2; gt.position.set(0, ey - 0.12, ez - 0.1); gt.castShadow = true; scene.add(gt);
      for (const sx of [-5.5, 5.5]) { cyl(0.04, 0.04, ey - 0.2, 8, gutterMat, sx, (ey - 0.2) / 2 + 0.1, ez - 0.12); bx(0.16, 0.05, 0.3, stoneMat, sx, 0.04, ez - 0.2, { cast: false }); } }
    // gables: vertical board-and-batten, barge boards, round attic window
    const sh = new THREE.Shape(); sh.moveTo(-3.8, 0); sh.lineTo(3.8, 0); sh.lineTo(3.8, 0.3); sh.lineTo(0, 2.38); sh.lineTo(-3.8, 0.3); sh.lineTo(-3.8, 0);
    for (const sx of [-5.0, 4.7]) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); g.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(g, plankMat); m.position.set(sx, 3.0, 0); m.castShadow = m.receiveShadow = true; scene.add(m);
      const fx = sx < 0 ? -5.03 : 5.03;
      for (const s of [-1, 1]) { const len = Math.hypot(3.9, 2.12); bx(0.07, 0.2, len, trimLt, fx, 3.0 + 0.3 + 1.06 + 0.05, s * 1.95, { r: [s * Math.atan2(2.08, 3.8), 0, 0] }); }
      for (let k = -7; k <= 7; k++) { const hy = 2.1 * (1 - Math.abs(k) / 8.0); if (hy > 0.3) bx(0.03, hy, 0.05, trimMat, fx, 3.0 + 0.2 + hy / 2, k * 0.47, { cast: false }); }
      const rw = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 20), trimLt); rw.rotation.y = Math.PI / 2; rw.position.set(fx, 4.0, 0); scene.add(rw);
      const gw = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), sx < 0 ? new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0x553311 }) : new THREE.MeshStandardMaterial({ color: 0x9fb4c8, roughness: 0.1, metalness: 0.8 })); gw.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2; gw.position.set(fx + (sx < 0 ? 0.01 : -0.01), 4.0, 0); scene.add(gw);
      bx(0.04, 0.62, 0.05, trimMat, fx, 4.0, 0, { cast: false }); bx(0.04, 0.05, 0.62, trimMat, fx, 4.0, 0, { cast: false });
    }
    // stone chimney: flared base against the east gable, shoulders, courses, cap with flue pot
    {
      const CL = [], blk = (x, y, z, w, hh, d) => { const g = new THREE.BoxGeometry(w, hh, d); boxUV(g, w, hh, d, 0.6); const k = 0.5 + rr() * 0.45; CL.push(part(g, { p: [x, y, z], r: [0, (rr() - 0.5) * 0.04, 0], c: new THREE.Color(k, k, k * 1.04).getHex() })); };
      const course = (y, hw, hd, hh) => { for (let k = 0; k < 4; k++) { let t = -hw; while (t < hw - 0.05) { const w = Math.min(0.28 + rr() * 0.32, hw - t); const tw = w * 0.97; blk(5.95 + t + w / 2, y, -1.6 - hd + 0.05, tw, hh, 0.2); blk(5.95 + t + w / 2, y, -1.6 + hd - 0.05, tw, hh, 0.2); t += w; } break; } let t = -hd; while (t < hd - 0.05) { const d = Math.min(0.28 + rr() * 0.32, hd - t); blk(5.95 - hw + 0.05, y, -1.6 + t + d / 2, 0.2, hh, d * 0.97); blk(5.95 + hw - 0.05, y, -1.6 + t + d / 2, 0.2, hh, d * 0.97); t += d; } };
      for (let y = 0.15, i = 0; y < 3.4; y += 0.3, i++) course(y, 0.78 - Math.max(0, (y - 1.6)) * 0.05, 0.98 - Math.max(0, (y - 1.6)) * 0.07, 0.29);
      for (let y = 3.4; y < 6.2; y += 0.3) course(y, 0.5, 0.65, 0.29);
      blk(5.95, 1.7, -1.6, 1.3, 3.4, 1.8); blk(5.95, 4.8, -1.6, 0.9, 2.8, 1.2);
      blk(5.95, 6.3, -1.6, 1.3, 0.14, 1.6); blk(5.95, 6.42, -1.6, 1.1, 0.1, 1.4);
      blk(5.45, 1.4, -1.6, 0.9, 0.2, 2.0); blk(5.2, 0.4, -1.6, 0.5, 0.8, 1.9);
      const cm = new THREE.Mesh(merge(CL), new THREE.MeshStandardMaterial({ map: TX.stone, bumpMap: TX.stone, bumpScale: 2, roughness: 1, vertexColors: true })); cm.castShadow = false; cm.receiveShadow = true; scene.add(cm);
      cyl(0.2, 0.22, 0.4, 10, concMat, 5.95, 6.65, -1.6); cyl(0.28, 0.28, 0.06, 10, darkMat, 5.95, 6.88, -1.6);
      for (const [dx, dz] of [[-0.35, -0.5], [0.35, -0.5], [-0.35, 0.5], [0.35, 0.5]]) cyl(0.02, 0.02, 0.3, 4, darkMat, 5.95 + dx, 6.72, -1.6 + dz);
      colBox(5.0, -2.5, 6.5, -0.7);
    }
    // roof antenna + sat dish
    cyl(0.04, 0.05, 3.2, 6, steel, -4.4, 6.0, -1.6); bx(1.5, 0.03, 0.03, steel, -4.4, 7.3, -1.6); bx(1.1, 0.03, 0.03, steel, -4.4, 6.9, -1.6); bx(0.8, 0.03, 0.03, steel, -4.4, 6.5, -1.6);
    const dp = []; for (let i = 0; i <= 8; i++) { const r = i / 8 * 0.7; dp.push(new THREE.Vector2(r, r * r * 0.9)); }
    const sd = new THREE.Mesh(new THREE.LatheGeometry(dp, 20), std({ color: 0xe0e4e8, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
    sd.position.set(-2.2, 5.0, 2.6); sd.rotation.set(-0.9, 0.4, 0); sd.castShadow = true; scene.add(sd);
    cyl(0.03, 0.03, 0.6, 5, steel, -2.2, 4.75, 2.6, { r: [-0.9, 0.4, 0] });
    const lnb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), darkMat); lnb.position.set(-2.2 + 0.16, 5.28, 2.6 - 0.34); lnb.rotation.set(-0.9, 0.4, 0); scene.add(lnb);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, fog: false })); bl.position.set(-4.4, 7.65, -1.6); scene.add(bl); blinkers.push(bl);
    glow(-4.4, 7.65, -1.6, 2.2, 0xff3030, 0.7).userData.blink = true; blinkers.push(scene.children[scene.children.length - 1]);
    // solar panel on the rear slope + vent stack
    { const sp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 1.5), std({ color: 0x1a2a4a, roughness: 0.25, metalness: 0.7 })); sp.position.set(1.6, 3.0 + rise / 2 + 0.2 + 0.06, -2.0); sp.rotation.x = -TH; scene.add(sp); sp.castShadow = true;
      for (let k = 1; k < 4; k++) bx(0.02, 0.012, 1.5, steel, 1.6 - 1.3 + k * 0.65, 3.0 + rise / 2 + 0.3, -2.0, { r: [-TH, 0, 0], cast: false });
      cyl(0.09, 0.09, 0.7, 8, darkMat, -1.2, 5.0, -1.35); cyl(0.14, 0.14, 0.05, 8, darkMat, -1.2, 5.38, -1.35); }
  }
  // porch: stone footings, chamfered posts with knee braces, spindle rails, stringer steps, swing, lanterns
  {
    bx(7.2, 0.12, 2.7, plankMat, 0, 0.0, 5.15, { uv: 0.45, cast: false });
    for (let k = 0; k < 14; k++) bx(7.2, 0.012, 0.015, chinkMat, 0, 0.065, 3.9 + k * 0.19, { cast: false });
    for (const p of [[-3.4, 3.95], [3.4, 3.95], [-3.4, 6.3], [3.4, 6.3]]) {
      bx(0.34, 0.2, 0.34, stoneMat, p[0], 0.05, p[1], { uv: 0.6 }); bx(0.2, 2.62, 0.2, logMat, p[0], 1.41, p[1], { uv: 0.7 }); bx(0.3, 0.1, 0.3, trimMat, p[0], 2.7, p[1]);
      cyl(0.06, 0.09, 0.2, 8, trimMat, p[0], 0.28, p[1]);
    }
    bx(7.2, 0.18, 0.2, logMat, 0, 2.72, 6.3); bx(0.2, 0.18, 2.5, logMat, -3.4, 2.72, 5.15); bx(0.2, 0.18, 2.5, logMat, 3.4, 2.72, 5.15);
    for (const sx of [-1, 1]) bx(0.08, 0.64, 0.08, trimMat, sx * 3.1, 2.4, 6.3, { r: [0, 0, sx * 0.85] });
    // porch roof with fascia and gutter
    bx(7.4, 0.07, 2.9, shingleMat, 0, 2.95, 5.15, { r: [0.1, 0, 0], uv: 0.8 }); bx(7.5, 0.16, 0.06, trimMat, 0, 2.87, 6.62, { r: [0.1, 0, 0] });
    { const gt = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 7.5, 10, 1, true, Math.PI, Math.PI), gutterMat); gt.rotation.z = Math.PI / 2; gt.position.set(0, 2.74, 6.7); scene.add(gt); }
    for (const sx of [-3.6, 3.6]) cyl(0.035, 0.035, 2.7, 8, gutterMat, sx, 1.37, 6.7);
    // rails: top/bottom + turned spindles
    bx(2.6, 0.08, 0.12, logMat, -2.15, 1.05, 6.3); bx(2.6, 0.08, 0.12, logMat, 2.15, 1.05, 6.3); bx(0.12, 0.08, 2.4, logMat, -3.4, 1.05, 5.1); bx(0.12, 0.08, 2.4, logMat, 3.4, 1.05, 5.1);
    bx(2.6, 0.06, 0.1, trimMat, -2.15, 0.2, 6.3); bx(2.6, 0.06, 0.1, trimMat, 2.15, 0.2, 6.3); bx(0.1, 0.06, 2.4, trimMat, -3.4, 0.2, 5.1); bx(0.1, 0.06, 2.4, trimMat, 3.4, 0.2, 5.1);
    const bal = [];
    for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) { const x = sx * (0.95 + i * 0.32); bal.push(part(new THREE.CylinderGeometry(0.022, 0.03, 0.8, 6), { p: [x, 0.62, 6.3], c: 0x4a3320 })); bal.push(part(new THREE.SphereGeometry(0.04, 6, 5), { p: [x, 0.62, 6.3], s: [1, 1.5, 1], c: 0x5a4028 })); }
    for (let i = 0; i < 7; i++) for (const sx of [-3.4, 3.4]) { const z = 4.0 + i * 0.35; bal.push(part(new THREE.CylinderGeometry(0.022, 0.03, 0.8, 6), { p: [sx, 0.62, z], c: 0x4a3320 })); bal.push(part(new THREE.SphereGeometry(0.04, 6, 5), { p: [sx, 0.62, z], s: [1, 1.5, 1], c: 0x5a4028 })); }
    scene.add(new THREE.Mesh(merge(bal), vcMat));
    // bench, swing on chains, lanterns beside the door, boots + mat, woodpile on the west wall
    bx(1.6, 0.08, 0.45, logMat, 2.4, 0.5, 4.55); bx(1.6, 0.4, 0.06, logMat, 2.4, 0.8, 4.36, { r: [-0.15, 0, 0] }); bx(0.08, 0.5, 0.4, logMat, 1.7, 0.27, 4.55); bx(0.08, 0.5, 0.4, logMat, 3.1, 0.27, 4.55);
    bx(0.4, 0.08, 0.3, std({ color: 0x6a2a2a, roughness: 1 }), 2.1, 0.58, 4.6, { cast: false });
    bx(1.3, 0.07, 0.5, trimLt, -2.55, 0.5, 4.6); bx(1.3, 0.4, 0.05, trimLt, -2.55, 0.75, 4.37); for (const sx of [-3.15, -1.95]) cyl(0.008, 0.008, 2.35, 4, ironMat, sx, 1.67, 4.6);
    cyl(0.01, 0.01, 0.5, 4, darkMat, 0, 2.5, 4.4); const lan = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd48a })); lan.position.set(0, 2.15, 4.4); scene.add(lan);
    bx(0.26, 0.04, 0.26, ironMat, 0, 2.31, 4.4); bx(0.26, 0.04, 0.26, ironMat, 0, 1.99, 4.4); for (const dx of [-0.11, 0.11]) for (const dz of [-0.11, 0.11]) cyl(0.008, 0.008, 0.32, 4, ironMat, dx, 2.15, 4.4 + dz);
    lampGlows.push(glow(0, 2.15, 4.4, 6, 0xffb35a, 0.7));
    for (const sx of [-1.45, 1.45]) { bx(0.16, 0.3, 0.12, ironMat, sx, 1.85, 3.85); const wl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd48a })); wl.position.set(sx, 1.85, 3.93); scene.add(wl); lampGlows.push(glow(sx, 1.85, 3.98, 2.6, 0xffb35a, 0.5)); }
    // steps with side stringers and a handrail
    bx(2.2, 0.1, 0.5, plankMat, 0, -0.01, 6.65, { uv: 0.4 }); bx(2.2, 0.1, 0.45, plankMat, 0, -0.06, 7.05, { uv: 0.4 });
    bx(2.2, 0.16, 0.06, trimMat, 0, -0.04, 6.44, { cast: false }); bx(0.08, 0.34, 1.0, trimMat, -1.12, -0.06, 6.85); bx(0.08, 0.34, 1.0, trimMat, 1.12, -0.06, 6.85);
    bx(0.07, 0.07, 1.1, logMat, -1.12, 0.78, 6.85, { r: [0.15, 0, 0] }); for (const z of [6.5, 7.15]) bx(0.06, 0.85, 0.06, logMat, -1.12, 0.4, z);
    // mat
    bx(1.4, 0.03, 0.8, std({ color: 0x5a3a2a, roughness: 1 }), 0, 0.09, 4.1, { cast: false });
    bx(1.2, 0.015, 0.6, std({ color: 0x8a6a3a, roughness: 1 }), 0, 0.11, 4.1, { cast: false });
    // firewood stack against the porch end + chopping block with axe
    { const wl = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 8 - r; k++) wl.push(part(new THREE.CylinderGeometry(0.09 + rr() * 0.02, 0.09 + rr() * 0.02, 0.9, 7), { p: [-4.0, 0.14 + r * 0.17, 4.4 + k * 0.2 + r * 0.1], r: [0, 0, Math.PI / 2], c: new THREE.Color(0.35 + rr() * 0.2, 0.25 + rr() * 0.1, 0.15).getHex() }));
      const wm = new THREE.Mesh(merge(wl), std({ vertexColors: true, map: TX.bark, roughness: 1 })); wm.castShadow = true; scene.add(wm); colBox(-4.5, 4.3, -3.5, 5.9);
      cyl(0.22, 0.25, 0.4, 10, std({ map: TX.bark, roughness: 1 }), 3.9, 0.2, 7.3); bx(0.04, 0.5, 0.04, trimMat, 3.9, 0.55, 7.3, { r: [0, 0, 0.5], cast: false }); bx(0.16, 0.1, 0.03, steel, 3.9 + 0.12, 0.76, 7.3, { r: [0, 0, 0.5], cast: false }); }
  }
  // merge static cabin parts that share a material into single meshes (fewer draw calls)
  {
    const groups = new Map(), kill = [], MERGEABLE = { BoxGeometry: 1, CylinderGeometry: 1, SphereGeometry: 1, TorusGeometry: 1, CircleGeometry: 1, ConeGeometry: 1 };
    for (let i = shellStart; i < scene.children.length; i++) {
      const o = scene.children[i]; if (!o.isMesh || !o.visible || !MERGEABLE[o.geometry.type]) continue;
      const m = o.material; if (!m || !m.isMeshStandardMaterial || m.transparent || m.vertexColors || m.userData.keep) continue;
      const key = [m.color.getHex(), m.map ? m.map.uuid : 0, m.bumpMap ? m.bumpMap.uuid : 0, m.roughness, m.metalness, m.side, m.emissive.getHex(), o.castShadow ? 1 : 0].join('|');
      o.updateMatrix(); const g = o.geometry.clone(); g.applyMatrix4(o.matrix);
      let e = groups.get(key); if (!e) { e = { mat: m, cast: o.castShadow, list: [] }; groups.set(key, e); } e.list.push(g); kill.push(o);
    }
    for (const o of kill) { scene.remove(o); o.geometry.dispose(); }
    for (const e of groups.values()) { const mm = new THREE.Mesh(merge(e.list), e.mat); mm.castShadow = e.cast; mm.receiveShadow = true; scene.add(mm); e.list.forEach(g => g.dispose()); }
  }
  // interior lights (real)
  const lamp = new THREE.PointLight(0xffd29a, 1.3, 15, 1.6); lamp.position.set(0, 2.55, 0.4); scene.add(lamp);
  GFX.lamp = lamp;
  {
    cyl(0.01, 0.01, 0.4, 4, darkMat, 0, 2.82, 0.4); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 14, 1, true), std({ color: 0x2f4f3a, side: THREE.DoubleSide, roughness: 0.7 })); sh.position.set(0, 2.6, 0.4); scene.add(sh);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); bulb.position.set(0, 2.52, 0.4); scene.add(bulb); glow(0, 2.5, 0.4, 1.6, 0xffd090, 0.6);
  }
  // rug
  { const r = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), std({ map: TX.rug, roughness: 1 })); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.075, 0.8); r.receiveShadow = true; scene.add(r); }

  // ---------- desk + monitors ----------
  const SCR = [0, 1, 2].map(() => { const c = canv(256, 160); const t = new THREE.CanvasTexture(c); return { c, x: c.getContext('2d'), t }; });
  {
    const top = std({ color: 0x5a4028, map: TX.plank, roughness: 0.6 });
    bx(4.4, 0.07, 0.95, top, 0, 0.9, -3.0, { uv: 0.4 }); bx(0.07, 0.86, 0.9, darkMat, -2.15, 0.45, -3.0); bx(0.07, 0.86, 0.9, darkMat, 2.15, 0.45, -3.0);
    bx(4.2, 0.6, 0.04, darkMat, 0, 0.5, -3.4); bx(0.9, 0.7, 0.85, std({ color: 0x3a3a40, roughness: 0.6, metalness: 0.4 }), 1.65, 0.45, -3.0);
    for (let i = 0; i < 3; i++) bx(0.7, 0.02, 0.02, steel, 1.65, 0.28 + i * 0.22, -2.56);
    colBox(-2.2, -3.5, 2.2, -2.5);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); g.position.set((i - 1) * 1.2, 1.28, -3.1); g.rotation.y = (1 - i) * 0.25;
      const bz = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.68, 0.06), darkMat); bz.castShadow = true; g.add(bz);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.58), new THREE.MeshBasicMaterial({ map: SCR[i].t })); sc.position.z = 0.035; g.add(sc);
      const nk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.06), darkMat); nk.position.set(0, -0.5, -0.04); g.add(nk);
      const bs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.24), darkMat); bs.position.set(0, -0.66, 0.0); g.add(bs); scene.add(g);
    }
    glow(0, 1.3, -2.7, 4.5, 0x44ff88, 0.14);
    bx(0.6, 0.025, 0.2, std({ map: TX.kb, roughness: 0.5 }), 0, 0.947, -2.7); bx(0.07, 0.03, 0.11, darkMat, 0.5, 0.95, -2.7);
    cyl(0.045, 0.04, 0.1, 12, std({ color: 0xf2f2ee, roughness: 0.3 }), -0.8, 0.98, -2.75);
    const hp = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 14, Math.PI), darkMat); hp.position.set(1.0, 1.0, -3.15); hp.rotation.z = Math.PI; scene.add(hp);
    for (let i = 0; i < 4; i++) bx(0.21, 0.004 + i * 0.003, 0.3, std({ color: 0xf5f3e8, roughness: 1 }), -1.55 + i * 0.01, 0.94 + i * 0.004, -2.8 + i * 0.02, { r: [0, i * 0.3, 0] });
    // desk lamp
    cyl(0.1, 0.12, 0.03, 12, darkMat, -1.9, 0.95, -3.0); cyl(0.012, 0.012, 0.5, 5, steel, -1.9, 1.2, -3.0, { r: [0, 0, 0.3] });
    const lh = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 12, 1, true), std({ color: 0xcccc88, side: THREE.DoubleSide, emissive: 0x665522 })); lh.position.set(-1.78, 1.42, -3.0); lh.rotation.z = 2.6; scene.add(lh);
    glow(-1.76, 1.36, -3.0, 1.0, 0xffd080, 0.6);
    // chair
    const cg = new THREE.Group(); cg.position.set(0.1, 0, -2.05); cg.rotation.y = 0.15;
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.04), darkMat); sp.position.set(Math.cos(a) * 0.17, 0.08, Math.sin(a) * 0.17); sp.rotation.y = -a; cg.add(sp); const wh = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), darkMat); wh.position.set(Math.cos(a) * 0.33, 0.04, Math.sin(a) * 0.33); cg.add(wh); }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), steel); st.position.y = 0.28; cg.add(st);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.5), std({ color: 0x2a3a4a, roughness: 0.9 })); seat.position.y = 0.52; seat.castShadow = true; cg.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.08), std({ color: 0x2a3a4a, roughness: 0.9 })); back.position.set(0, 0.88, 0.25); back.rotation.x = 0.1; back.castShadow = true; cg.add(back);
    [-1, 1].forEach(s => { const ar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.3), darkMat); ar.position.set(s * 0.27, 0.72, 0.05); cg.add(ar); }); scene.add(cg);
  }
  // ---------- server rack + radio table ----------
  {
    bx(0.75, 1.95, 0.8, std({ color: 0x1b1c20, roughness: 0.5, metalness: 0.5 }), 4.28, 0.975, -3.0); colBox(3.9, -3.4, 4.7, -2.6);
    const ledCols = [0x33ff66, 0xffaa22, 0xff3322, 0x33ccff];
    for (let j = 0; j < 9; j++) {
      bx(0.04, 0.12, 0.7, std({ color: 0x2c2d33, metalness: 0.6, roughness: 0.4 }), 3.89, 0.3 + j * 0.2, -3.0);
      for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.04), new THREE.MeshBasicMaterial({ color: ledCols[(i + j) % 4] })); l.position.set(3.87, 0.3 + j * 0.2, -3.28 + i * 0.1); scene.add(l); leds.push(l); }
    }
    glow(3.7, 1.0, -3.0, 2.6, 0x33ff88, 0.18);
    bx(0.9, 0.06, 1.7, std({ color: 0x5a4028, map: TX.plank }), 4.25, 0.8, -0.7, { uv: 0.4 }); [[-0.75, 0.4], [0.75, 0.4], [-0.75, -1.4], [0.75, -1.4]].forEach(() => { });
    bx(0.06, 0.78, 0.06, darkMat, 3.85, 0.4, 0.1); bx(0.06, 0.78, 0.06, darkMat, 4.65, 0.4, 0.1); bx(0.06, 0.78, 0.06, darkMat, 3.85, 0.4, -1.5); bx(0.06, 0.78, 0.06, darkMat, 4.65, 0.4, -1.5);
    colBox(3.85, -1.55, 4.7, 0.15);
    bx(0.5, 0.34, 0.9, std({ color: 0x3a3d3a, roughness: 0.5, metalness: 0.5 }), 4.3, 1.0, -0.7);
    bx(0.02, 0.1, 0.5, new THREE.MeshBasicMaterial({ color: 0xffb84a }), 4.04, 1.08, -0.7);
    for (let i = 0; i < 4; i++) cyl(0.035, 0.035, 0.04, 10, darkMat, 4.03, 0.93, -0.95 + i * 0.17, { r: [0, 0, Math.PI / 2] });
    cyl(0.2, 0.2, 0.05, 14, darkMat, 4.04, 1.05, -1.0, { r: [0, 0, Math.PI / 2] });
    glow(3.95, 1.08, -0.7, 1.2, 0xffb84a, 0.5);
    cyl(0.01, 0.01, 1.6, 4, steel, 4.5, 1.9, -0.1);
  }
  // ---------- shelves ----------
  {
    const wm = std({ color: 0x5a4028, map: TX.plank, roughness: 0.85 });
    for (const z of [-2.6, 0.2]) bx(0.4, 2.2, 0.05, wm, -4.5, 1.1, z);
    for (let i = 0; i < 4; i++) bx(0.4, 0.04, 2.85, wm, -4.5, 0.3 + i * 0.6, -1.2, { uv: 0.4 });
    const items = [];
    for (let lv = 0; lv < 4; lv++) {
      let z = -2.52; const y0 = 0.32 + lv * 0.6;
      while (z < 0.12) {
        const t = rr();
        if (t < 0.55) { const h = rs(0.2, 0.32), w = rs(0.03, 0.07); items.push(part(new THREE.BoxGeometry(0.26, h, w), { p: [-4.5, y0 + h / 2, z + w / 2], c: new THREE.Color().setHSL(rr(), 0.45, 0.3 + rr() * 0.15).getHex() })); z += w + 0.005; }
        else if (t < 0.75) { const s = rs(0.18, 0.3); items.push(part(new THREE.BoxGeometry(0.3, s, s * 1.3), { p: [-4.5, y0 + s / 2, z + s * 0.65], c: 0x9b7a50 })); z += s * 1.3 + 0.03; }
        else if (t < 0.88) { items.push(part(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), { p: [-4.5, y0 + 0.1, z + 0.07], c: 0x8fb0a8 })); z += 0.16; }
        else { items.push(part(new THREE.BoxGeometry(0.2, 0.12, 0.25), { p: [-4.5, y0 + 0.06, z + 0.13], c: 0x3a5a3a })); z += 0.3; }
      }
    }
    scene.add(new THREE.Mesh(merge(items), vcMat)); colBox(-4.75, -2.65, -4.25, 0.25);
    // bed
    const bedZ = 2.4;
    bx(1.7, 0.3, 2.15, wm, -3.85, 0.22, bedZ); bx(1.8, 0.8, 0.08, wm, -3.85, 0.6, bedZ - 1.12);
    bx(1.6, 0.22, 2.0, std({ color: 0xdad3c2, roughness: 1 }), -3.85, 0.48, bedZ); bx(1.62, 0.09, 1.3, std({ color: 0x3a5a7a, roughness: 1 }), -3.85, 0.62, bedZ + 0.3);
    bx(0.8, 0.14, 0.4, std({ color: 0xeeeeee, roughness: 1 }), -3.85, 0.67, bedZ - 0.78); colBox(-4.7, 1.3, -3.0, 3.5);
    // wardrobe (hiding spot) + hatch (bunker)
    {
      const wm2 = std({ color: 0x4a3322, map: TX.plank, roughness: 0.8 }), dm = std({ color: 0x5a4028, map: TX.plank, roughness: 0.7 }), blk = new THREE.MeshBasicMaterial({ color: 0x050505 });
      bx(1.1, 2.1, 0.6, wm2, 3.05, 1.05, -3.15, { uv: 0.5 }); colBox(2.5, -3.45, 3.6, -2.85);
      bx(0.5, 1.9, 0.04, dm, 2.8, 1.05, -2.83, { uv: 0.5 }); bx(0.5, 1.9, 0.04, dm, 3.3, 1.05, -2.83, { uv: 0.5 });
      bx(0.03, 0.3, 0.04, steel, 3.0, 1.05, -2.79); bx(0.03, 0.3, 0.04, steel, 3.1, 1.05, -2.79);
      for (const sx of [2.8, 3.3]) for (let k = 0; k < 3; k++) bx(0.3, 0.025, 0.01, blk, sx, 1.7 + k * 0.07, -2.805, { cast: false });
      bx(1.2, 0.06, 0.7, wm2, 3.05, 2.13, -3.15);
      const hg = new THREE.Group(); hg.position.set(-3.0, 0.065, -0.8);
      const hm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.95), std({ map: TX.plank, roughness: 0.8 })); hm.receiveShadow = true; hg.add(hm);
      for (const [x, z, w, d] of [[0, -0.5, 1.1, 0.08], [0, 0.5, 1.1, 0.08], [-0.5, 0, 0.08, 1.0], [0.5, 0, 0.08, 1.0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), darkMat); f.position.set(x, 0.005, z); hg.add(f); }
      const rg = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14), steel); rg.rotation.x = Math.PI / 2; rg.position.set(0, 0.04, 0.3); hg.add(rg);
      hg.visible = false; scene.add(hg); GFX.hatch = hg;
      GFX.hideSpots = [
        { id: 'wardrobe', name: 'шкаф', cam: { x: 3.05, y: 1.45, z: -3.15 }, yaw: Math.PI, pitch: 0, enter: { x: 3.05, z: -2.25 }, exit: { x: 3.05, z: -2.2 }, check: { x: 3.05, z: -2.15 } },
        { id: 'bed', name: 'кровать', cam: { x: -3.85, y: 0.36, z: 2.4 }, yaw: -Math.PI / 2, pitch: 0.04, enter: { x: -2.6, z: 2.4 }, exit: { x: -2.6, z: 2.4 }, check: { x: -2.55, z: 2.4 } },
        { id: 'bunker', name: 'бункер', cam: { x: -3.0, y: -0.7, z: -0.8 }, yaw: 0, pitch: 1.15, enter: { x: -3.0, z: 0.1 }, exit: { x: -3.0, z: 0.15 }, check: { x: -2.9, z: 0.15 }, need: 'bunker' }
      ];
    }
    // kitchen
    bx(1.1, 0.88, 1.8, std({ color: 0x6a5a48, map: TX.plank, roughness: 0.8 }), 4.2, 0.44, 2.45, { uv: 0.5 }); bx(1.18, 0.05, 1.88, std({ color: 0x8a8d90, roughness: 0.3, metalness: 0.7 }), 4.2, 0.9, 2.45);
    bx(0.5, 0.04, 0.6, darkMat, 4.2, 0.92, 2.9); bx(0.6, 1.2, 0.65, std({ color: 0xd8d8d0, roughness: 0.3, metalness: 0.3 }), 4.3, 0.6, 1.15);
    cyl(0.1, 0.13, 0.17, 12, steel, 4.2, 1.0, 2.0); cyl(0.02, 0.02, 0.1, 6, steel, 4.2, 1.08, 2.0, { r: [0, 0, 0.8] });
    colBox(3.65, 0.8, 4.7, 3.4);
    // door stuff
    cyl(0.02, 0.02, 1.8, 6, darkMat, -1.5, 0.9, 3.2); for (let i = 0; i < 3; i++) bx(0.2, 0.02, 0.02, darkMat, -1.5 + (i - 1) * 0.08, 1.75, 3.2);
    bx(0.4, 0.8, 0.12, std({ color: 0x3a4a30, roughness: 1 }), -1.5, 1.35, 3.22); bx(0.2, 0.1, 0.2, std({ color: 0x20252a, roughness: 1 }), -1.45, 1.8, 3.2);
    bx(0.22, 0.12, 0.4, std({ color: 0x2a1f16, roughness: 1 }), -1.2, 0.08, 3.1, { r: [0, 0.3, 0] }); bx(0.22, 0.12, 0.4, std({ color: 0x2a1f16, roughness: 1 }), -1.0, 0.08, 3.0, { r: [0, -0.2, 0] });
    cyl(0.1, 0.07, 0.35, 10, std({ color: 0xc02020, roughness: 0.4, metalness: 0.4 }), 1.4, 0.2, 3.2);
    cyl(0.18, 0.15, 0.5, 12, std({ color: 0x3a3d40, roughness: 0.5, metalness: 0.6 }), 1.85, 0.25, 3.2);
    for (let i = 0; i < 3; i++) bx(0.5, 0.45, 0.45, std({ map: TX.crate, roughness: 0.9 }), 2.5 + i * 0.05, 0.23 + i * 0.45, 3.1 - i * 0.02, { r: [0, i * 0.2, 0] });
    colBox(2.2, 2.85, 2.8, 3.45);
    // wall decor
    const decor = (tex, w, h, x, y, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: tex, roughness: 0.8 })); p.position.set(x, y, z); p.rotation.y = ry; scene.add(p); };
    decor(TX.posters[0], 1.0, 0.75, -2.9, 1.9, -3.47, 0); decor(TX.posters[2], 0.9, 0.7, -1.6, 1.6, 3.47, Math.PI);
    const cb = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), std({ color: 0x9b7a4a, roughness: 1 })); cb.position.set(-4.68, 1.5, 2.5); cb.rotation.y = Math.PI / 2; scene.add(cb);
    for (let i = 0; i < 7; i++) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ color: [0xfff2a8, 0xaee8ff, 0xffc0d0][i % 3], roughness: 1 })); n.position.set(-4.665, 1.25 + (i % 3) * 0.22, 2.15 + Math.floor(i / 3) * 0.3 + rr() * 0.05); n.rotation.y = Math.PI / 2; n.rotation.x = (rr() - 0.5) * 0.3; scene.add(n); }
    // clock
    const cc = canv(128, 128); GFX._clock = { c: cc, x: cc.getContext('2d'), t: new THREE.CanvasTexture(cc), last: -1 };
    const ck = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshBasicMaterial({ map: GFX._clock.t })); ck.position.set(0, 2.7, 3.47); ck.rotation.y = Math.PI; scene.add(ck);
    // charger
    bx(1.0, 0.65, 0.08, std({ color: 0x1a1c20, roughness: 0.4, metalness: 0.6 }), -3.3, 1.4, -3.47);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd23a })); l.position.set(-3.6 + i * 0.2, 1.4, -3.42); scene.add(l); leds.push(l); }
    bx(0.5, 0.25, 0.4, std({ color: 0x2a2c30, roughness: 0.5, metalness: 0.6 }), -3.3, 0.14, -3.2); glow(-3.3, 1.4, -3.3, 1.8, 0xffd23a, 0.3);
    // cables
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(2.2, 0.95, -3.1), new THREE.Vector3(2.6, 0.5, -3.2), new THREE.Vector3(3.2, 0.1, -3.1), new THREE.Vector3(3.9, 0.3, -3.0)]);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.014, 5), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.6 })));
    const c2 = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.2, 0.95, -3.2), new THREE.Vector3(-2.7, 0.4, -3.3), new THREE.Vector3(-3.1, 0.12, -3.2)]);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(c2, 12, 0.014, 5), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.6 })));
  }

  // =====================================================================
  //  OUTDOORS
  // =====================================================================
  function lattice(x, z, H, w0, w1, secs, r, col, withTop) {
    const L = [], y0 = hgt(x, z);
    const pt = (t, sx, sz) => { const w = (w0 + (w1 - w0) * t) / 2; return new THREE.Vector3(x + sx * w, y0 + H * t, z + sz * w); };
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const c of cs) L.push(strutGeo(pt(0, c[0], c[1]).add(new THREE.Vector3(0, -0.8, 0)), pt(1, c[0], c[1]), r * 1.5, col));
    for (let s = 0; s < secs; s++) {
      const t0 = s / secs, t1 = (s + 1) / secs;
      for (let k = 0; k < 4; k++) {
        const a = cs[k], b = cs[(k + 1) % 4];
        L.push(strutGeo(pt(t1, a[0], a[1]), pt(t1, b[0], b[1]), r * 0.7, col));
        L.push(strutGeo(pt(t0, a[0], a[1]), pt(t1, b[0], b[1]), r * 0.55, col));
        L.push(strutGeo(pt(t0, b[0], b[1]), pt(t1, a[0], a[1]), r * 0.55, col));
      }
    }
    const m = new THREE.Mesh(merge(L), latticeMat); m.castShadow = true; scene.add(m); return { top: new THREE.Vector3(x, y0 + H, z) };
  }
  // radio tower
  {
    const tx = -32, tz = -12, H = 34, tp = lattice(tx, tz, H, 4.6, 1.0, 17, 0.07, 0xb8bcc0);
    const y0 = hgt(tx, tz);
    bx(1.8, 0.12, 1.8, steel, tx, y0 + H, tz); bx(2.8, 0.05, 2.8, darkMat, tx, y0 + H - 0.8, tz);
    cyl(0.03, 0.03, 4, 5, steel, tx, y0 + H + 2, tz);
    for (const [ang, hh] of [[0, 28], [1.6, 24], [3.1, 21], [4.7, 26]]) { bx(1.6, 0.04, 0.05, steel, tx + Math.cos(ang) * 0.8, y0 + hh, tz + Math.sin(ang) * 0.8, { r: [0, -ang, 0] }); }
    for (const hh of [H + 4.2, H * 0.5]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, fog: false })); b.position.set(tx, y0 + hh, tz); scene.add(b); blinkers.push(b); const g = glow(tx, y0 + hh, tz, 5, 0xff3030, 0.7); g.userData.blink = true; blinkers.push(g); }
    const gw = [];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.7, e = new THREE.Vector3(tx + Math.cos(a) * 20, hgt(tx + Math.cos(a) * 20, tz + Math.sin(a) * 20), tz + Math.sin(a) * 20); gw.push(strutGeo(new THREE.Vector3(tx, y0 + H * 0.7, tz), e, 0.025, 0x555555)); }
    scene.add(new THREE.Mesh(merge(gw), latticeMat)); colCirc(tx, tz, 2.6);
    bx(2.2, 1.6, 2.0, metalMat, tx + 5, y0 + 0.8, tz + 2, { uv: 0.4 }); colBox(tx + 3.9, tz + 1, tx + 6.1, tz + 3);
  }
  // main dish
  const dishGroup = new THREE.Group(); dishGroup.position.set(16, 0, -12); scene.add(dishGroup);
  {
    cyl(4.6, 4.8, 0.2, 28, concMat, 16, 0.08, -12, { cast: false });
    bx(3.0, 0.4, 3.0, concMat, 16, 0.3, -12); colBox(14.4, -13.6, 17.6, -10.4);
    const tp = lattice(16, -12, 6.6, 3.0, 1.8, 6, 0.09, 0xcfd2d6);
    cyl(1.3, 1.5, 0.6, 18, steel, 0, 6.9, 0, { parent: dishGroup });
    const tilt = new THREE.Group(); tilt.position.y = 8.2; tilt.rotation.x = -0.85; dishGroup.add(tilt);
    for (const s of [-1, 1]) { const a = bx(0.25, 2.4, 0.4, steel, s * 1.5, 7.9, 0, { parent: dishGroup }); }
    cyl(0.18, 0.18, 3.6, 10, steel, 0, 8.2, 0, { parent: dishGroup, r: [0, 0, Math.PI / 2] });
    const prof = []; const F = 3.6, R = 5.0; for (let i = 0; i <= 24; i++) { const r = i / 24 * R; prof.push(new THREE.Vector2(r, r * r / (4 * F))); }
    const dishM = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), std({ color: 0xe6e9ec, roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide })); dishM.castShadow = true; dishM.receiveShadow = true; tilt.add(dishM);
    const ribs = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; ribs.push(strutGeo(new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(Math.cos(a) * R * 0.97, R * R / (4 * F) - 0.15, Math.sin(a) * R * 0.97), 0.04, 0x9a9ea2)); }
    for (let j = 1; j <= 3; j++) { const rr2 = R * j / 4; for (let i = 0; i < 24; i++) { const a0 = i / 24 * 6.283, a1 = (i + 1) / 24 * 6.283, y = rr2 * rr2 / (4 * F) - 0.15; ribs.push(strutGeo(new THREE.Vector3(Math.cos(a0) * rr2, y, Math.sin(a0) * rr2), new THREE.Vector3(Math.cos(a1) * rr2, y, Math.sin(a1) * rr2), 0.025, 0x9a9ea2)); } }
    tilt.add(new THREE.Mesh(merge(ribs), latticeMat));
    const fp = [], tipY = F;
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5; fp.push(strutGeo(new THREE.Vector3(Math.cos(a) * R * 0.97, R * R / (4 * F), Math.sin(a) * R * 0.97), new THREE.Vector3(0, tipY, 0), 0.05, 0xbfc3c7)); }
    tilt.add(new THREE.Mesh(merge(fp), latticeMat)); cyl(0.22, 0.3, 0.5, 12, steel, 0, tipY + 0.15, 0, { parent: tilt });
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0x44ff66 })); b2.position.set(0, tipY + 0.5, 0); tilt.add(b2);
  }
  // fence ring around dish
  {
    const L = [];
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * 6.283; if (a > 2.1 && a < 3.0) continue;
      const x = 16 + Math.cos(a) * 8.5, z = -12 + Math.sin(a) * 8.5, y = hgt(x, z), a2 = (i + 1) / 44 * 6.283;
      L.push(part(new THREE.CylinderGeometry(0.06, 0.07, 1.4, 6), { p: [x, y + 0.65, z], c: 0x5a4630 }));
      if (!(a2 > 2.1 && a2 < 3.0)) { const x2 = 16 + Math.cos(a2) * 8.5, z2 = -12 + Math.sin(a2) * 8.5, y2 = hgt(x2, z2);
        for (const hh of [0.5, 1.05]) L.push(strutGeo(new THREE.Vector3(x, y + hh, z), new THREE.Vector3(x2, y2 + hh, z2), 0.025, 0x8a8f94)); }
    }
    const fm = new THREE.Mesh(merge(L), vcMat); fm.castShadow = true; scene.add(fm);
  }
  // pylons + wires
  {
    const tops = [];
    for (let i = 0; i < 4; i++) {
      const x = -24 - i * 20, z = -34 - i * 18, H = 15; lattice(x, z, H, 2.4, 0.8, 5, 0.06, 0x9a9ea4);
      const y0 = hgt(x, z); bx(5.2, 0.14, 0.14, steel, x, y0 + H - 1.2, z); bx(4.0, 0.12, 0.12, steel, x, y0 + H - 3.2, z); colCirc(x, z, 1.4);
      const wp = []; for (const s of [-1, 0, 1]) wp.push(new THREE.Vector3(x + s * 2.2, y0 + H - 1.0 - (s === 0 ? -0.5 : 0), z));
      for (const s of [-1, 1]) { cyl(0.07, 0.07, 0.35, 6, std({ color: 0x8ab8a8, roughness: 0.3, metalness: 0.2 }), x + s * 2.2, y0 + H - 1.3, z); }
      tops.push(wp);
    }
    const wires = [];
    const wire = (a, b, sagK) => { const len = a.distanceTo(b), pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, p = a.clone().lerp(b, t); p.y -= len * sagK * 4 * t * (1 - t); pts.push(p); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 4); };
    const wm = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5, metalness: 0.5 });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) scene.add(new THREE.Mesh(wire(tops[i][k], tops[i + 1][k], 0.03), wm));
    scene.add(new THREE.Mesh(wire(tops[0][1], new THREE.Vector3(-5.3, 3.3, -4.0), 0.04), wm));
  }
  // generator shed + barrels + firewood
  {
    bx(2.8, 2.2, 1.9, metalMat, -9, 1.1, -4, { uv: 0.4 }); bx(3.1, 0.12, 2.2, metalMat, -9, 2.3, -4, { r: [0, 0, 0.08], uv: 0.4 });
    colBox(-10.5, -5.0, -7.5, -3.0);
    bx(0.8, 1.7, 0.05, darkMat, -9, 0.95, -3.03); bx(1.2, 0.3, 0.04, std({ color: 0xd8a020, roughness: 0.6 }), -9, 1.95, -3.0);
    cyl(0.1, 0.1, 1.2, 8, darkMat, -10.2, 2.7, -4.3); const vent = bx(0.5, 0.5, 0.05, darkMat, -7.62, 1.2, -4, { r: [0, Math.PI / 2, 0] });
    lampGlows.push(glow(-9, 2.1, -2.9, 4, 0xffcc88, 0.6)); cyl(0.04, 0.04, 0.2, 6, darkMat, -9, 2.1, -2.95, { r: [Math.PI / 2, 0, 0] });
    const bar = merge([part(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), { p: [0, 0.45, 0], c: 0xffffff }), part(new THREE.TorusGeometry(0.3, 0.025, 6, 14), { p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0], c: 0x777777 }), part(new THREE.TorusGeometry(0.3, 0.025, 6, 14), { p: [0, 0.7, 0], r: [Math.PI / 2, 0, 0], c: 0x777777 })]);
    const bm = std({ map: TX.rust, vertexColors: true, roughness: 0.55, metalness: 0.6 });
    [[-7.3, -2.2, 0xaa3322], [-6.6, -2.5, 0x2a4a8a], [-7.0, -1.5, 0xaa3322], [-8.2, -2.3, 0x4a7a3a], [-6.1, -1.7, 0x2a4a8a]].forEach(b => { const m = new THREE.Mesh(bar, bm); m.position.set(b[0], 0, b[1]); m.rotation.y = rr() * 6; m.castShadow = true; m.scale.setScalar(1); m.material = std({ map: TX.rust, color: b[2], roughness: 0.55, metalness: 0.6 }); scene.add(m); colCirc(b[0], b[1], 0.35); });
    const lg = new THREE.CylinderGeometry(0.12, 0.13, 1.3, 7), lm = std({ map: TX.bark, roughness: 1 });
    const stackPos = []; for (let l = 0; l < 4; l++) for (let i = 0; i < 6 - l; i++) stackPos.push([6.1 + (i - (5 - l) / 2) * 0.27, 0.14 + l * 0.23, -4.3]);
    stackPos.forEach(p => { const m = new THREE.Mesh(lg, lm); m.rotation.x = Math.PI / 2; m.position.set(p[0] - 0.4, p[1], p[2] + 0.2); m.castShadow = true; scene.add(m); });
    colBox(5.0, -4.2, 6.6, -3.5);
    // chopping block + axe
    cyl(0.3, 0.33, 0.45, 12, lm, -7.2, 0.22, 4.5); bx(0.04, 0.5, 0.04, std({ color: 0x6b4a2b }), -7.2, 0.7, 4.5, { r: [0.1, 0, 0.5] }); bx(0.2, 0.16, 0.03, steel, -7.0, 0.88, 4.5, { r: [0, 0, 0.5] }); colCirc(-7.2, 4.5, 0.4);
    // cable from shed
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(-7.6, 1.9, -3.6), new THREE.Vector3(-6.4, 2.4, -3.8), new THREE.Vector3(-5.3, 2.6, -3.9)]);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 10, 0.03, 4), new THREE.MeshStandardMaterial({ color: 0x0b0b0b })));
  }
  // solar panels
  {
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(9 + i * 2.5, 0, -8.5); const p = new THREE.Mesh(boxUV(new THREE.BoxGeometry(2.3, 0.06, 1.4), 2.3, 0.06, 1.4, 0.7), std({ map: TX.solar, roughness: 0.2, metalness: 0.6 })); p.position.y = 0.95; p.rotation.x = -0.6; p.castShadow = true; g.add(p);
      for (const s of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 5), steel); l.position.set(s, 0.45, -0.1); g.add(l); } scene.add(g); }
    colBox(8.0, -9.4, 15.6, -7.6);
  }
  // truck
  {
    const g = new THREE.Group(); g.position.set(13, 0, 9.5); g.rotation.y = -0.7;
    const paint = std({ map: TX.rust, color: 0x8fa878, roughness: 0.55, metalness: 0.35 }), blk = std({ color: 0x141414, roughness: 0.85 }), chr = std({ color: 0x8d9296, metalness: 0.85, roughness: 0.35 }), gl = std({ color: 0x25404a, roughness: 0.05, metalness: 0.9 });
    const put = (geo, m, x, y, z, rx, ry, rz) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx || 0, ry || 0, rz || 0); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    const box = (a, b, c, x, y, z, m, rz) => put(new THREE.BoxGeometry(a, b, c), m || paint, x, y, z, 0, 0, rz);
    const cyl = (r, h, x, y, z, m, rx, rz, n) => put(new THREE.CylinderGeometry(r, r, h, n || 14), m, x, y, z, rx, 0, rz);
    const prof = (pts, d, m) => { const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); return put(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), m, 0, 0, -d / 2); };
    prof([[-2.25, 0.75], [-2.25, 1.22], [-1.3, 1.38], [-1.05, 2.12], [0.15, 2.12], [0.22, 0.75]], 1.72, paint);
    box(4.4, 0.18, 1.3, 0, 0.62, 0, blk);
    for (const s of [-1, 1]) {
      box(0.5, 0.48, 0.02, -0.82, 1.72, s * 0.93, gl); box(0.42, 0.48, 0.02, -0.22, 1.72, s * 0.93, gl);
      box(0.02, 0.9, 0.02, -0.52, 1.3, s * 0.93, blk); box(0.16, 0.04, 0.04, -0.66, 1.34, s * 0.95, chr);
      box(0.06, 0.04, 0.24, -1.25, 1.5, s * 1.02, blk); box(0.08, 0.24, 0.16, -1.27, 1.6, s * 1.15, chr);
      box(2.05, 0.52, 0.07, 1.3, 1.08, s * 0.88); box(2.1, 0.07, 0.12, 1.3, 1.37, s * 0.88, blk); box(1.3, 0.07, 0.3, -0.05, 0.58, s * 0.95, blk);
      for (const i of [0.6, 1.3, 2.0]) box(0.06, 0.46, 0.04, i, 1.08, s * 0.93, blk);
      cyl(0.15, 0.1, -2.3, 1.02, s * 0.62, chr, 0, Math.PI / 2); cyl(0.11, 0.12, -2.31, 1.02, s * 0.62, new THREE.MeshBasicMaterial({ color: 0xe8e2b0 }), 0, Math.PI / 2);
      box(0.06, 0.2, 0.14, 2.36, 1.05, s * 0.72, std({ color: 0x8a1d14, emissive: 0x300500 }));
      for (const x of [-1.5, 1.45]) {
        put(new THREE.TorusGeometry(0.31, 0.15, 10, 20), blk, x, 0.46, s * 0.98);
        cyl(0.25, 0.2, x, 0.46, s * 0.98, chr, Math.PI / 2); cyl(0.09, 0.28, x, 0.46, s * 0.98, blk, Math.PI / 2);
        for (let k = 0; k < 16; k++) { const t = k * 0.3927; box(0.07, 0.04, 0.3, x + Math.cos(t) * 0.46, 0.46 + Math.sin(t) * 0.46, s * 0.98, blk, t + Math.PI / 2); }
        for (let k = 0; k < 5; k++) cyl(0.022, 0.03, x + Math.cos(k * 1.2566) * 0.16, 0.46 + Math.sin(k * 1.2566) * 0.16, s * 1.09, blk, Math.PI / 2, 0, 6);
        put(new THREE.TorusGeometry(0.55, 0.07, 6, 16, Math.PI), paint, x, 0.48, s * 0.93);
      }
    }
    box(0.02, 0.55, 1.6, -1.22, 1.76, 0, gl, -0.33); box(0.02, 0.45, 1.4, 0.29, 1.72, 0, gl);
    for (let i = 0; i < 6; i++) box(0.05, 0.04, 0.8, -2.31, 0.86 + i * 0.065, 0, blk);
    box(2.1, 0.07, 1.7, 1.3, 0.82, 0, blk); box(0.08, 0.52, 1.76, 2.34, 1.08, 0);
    box(0.22, 0.2, 2.0, -2.38, 0.68, 0, chr); box(0.22, 0.2, 2.0, 2.45, 0.68, 0, chr);
    for (const z of [-0.6, 0.6]) box(0.07, 0.55, 0.07, -2.5, 0.95, z, blk); box(0.07, 0.07, 1.3, -2.5, 1.22, 0, blk);
    for (const z of [-0.65, 0.65]) box(1.1, 0.05, 0.05, -0.45, 2.3, z, blk);
    for (let i = 0; i < 4; i++) { box(0.05, 0.05, 1.35, -0.9 + i * 0.3, 2.3, 0, blk); cyl(0.07, 0.08, -1.07, 2.38, -0.5 + i * 0.33, chr, 0, Math.PI / 2); }
    cyl(0.012, 1.3, 0.1, 2.85, 0.7, chr, 0, -0.15); cyl(0.06, 1.2, -1.15, 1.75, 0.98, blk, 0, -0.33);
    put(new THREE.TorusGeometry(0.3, 0.14, 8, 18), blk, 0.9, 1.0, -0.35, Math.PI / 2);
    box(0.6, 0.45, 0.5, 1.8, 1.08, 0.4, std({ map: TX.bark, roughness: 1 })); box(0.18, 0.5, 0.35, 1.9, 1.1, -0.45, std({ color: 0x7a2418, roughness: 0.6 }));
    cyl(0.14, 0.04, -2.51, 0.68, 0.5, blk, 0, Math.PI / 2); box(0.02, 0.16, 0.5, 2.57, 0.68, -0.4, std({ color: 0xd8d8cc }));
    scene.add(g);
    for (const o of [-1.7, 0, 1.7]) colCirc(13 + Math.cos(0.7) * o * 1.0 * -1 + 0, 9.5 + Math.sin(0.7) * o * -1 * -1 * 0 + Math.sin(0.7) * o, 1.3);
  }
  // campfire
  const fire = { sprites: [], smoke: [], light: null };
  {
    const fx = 6.5, fz = 9.5, fy = hgt(fx, fz);
    const rg = new THREE.IcosahedronGeometry(0.28, 1), rm = std({ map: TX.rock, roughness: 1 });
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, m = new THREE.Mesh(rg, rm); m.position.set(fx + Math.cos(a) * 0.75, fy + 0.1, fz + Math.sin(a) * 0.75); m.scale.set(1, 0.7, 1); m.rotation.y = a; m.castShadow = true; scene.add(m); }
    const lm = std({ map: TX.bark, roughness: 1, emissive: 0x331100 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 7), lm); m.position.set(fx + Math.cos(a) * 0.22, fy + 0.4, fz + Math.sin(a) * 0.22); m.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); scene.add(m); }
    for (const a of [0.5, 2.3, 4.2]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.8, 9), lm); m.position.set(fx + Math.cos(a) * 2.3, fy + 0.22, fz + Math.sin(a) * 2.3); m.rotation.set(Math.PI / 2, 0, -a + Math.PI / 2); m.castShadow = true; scene.add(m); }
    colCirc(fx, fz, 0.9);
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, color: i % 2 ? 0xff9a30 : 0xffd060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, fog: false })); s.position.set(fx, fy + 0.6, fz); s.userData = { ph: rr() * 6.28, sp: 3 + rr() * 3 }; scene.add(s); fire.sprites.push(s); }
    for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.soft, color: 0x555555, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { t: i / 9, x: fx, z: fz, y: fy }; scene.add(s); fire.smoke.push(s); }
    glow(fx, fy + 0.5, fz, 5.5, 0xff8a30, 0.45);
    fire.light = new THREE.PointLight(0xff8a3a, 1.8, 20, 1.6); fire.light.position.set(fx, fy + 1.0, fz); scene.add(fire.light); fire.y = fy;
    GFX.fire = fire;
  }
  // chimney smoke
  const chim = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.soft, color: 0x8a8a90, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { t: i / 10 }; scene.add(s); chim.push(s); }
  // lamp posts, sign, yagi antennas
  {
    for (let i = 0; i < 4; i++) {
      const z = 14 + i * 14, x = pathX(z) + 2.7, y = hgt(x, z);
      cyl(0.07, 0.09, 3.2, 7, logMat, x, y + 1.6, z); bx(0.8, 0.06, 0.06, logMat, x - 0.35, y + 3.2, z);
      const lh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); lh.position.set(x - 0.7, y + 3.05, z); scene.add(lh);
      bx(0.34, 0.06, 0.34, darkMat, x - 0.7, y + 3.25, z); lampGlows.push(glow(x - 0.7, y + 3.05, z, 6, 0xffbb66, 0.65)); colCirc(x, z, 0.15);
    }
    const sz = 17, sx = pathX(sz) - 2.0, sy = hgt(sx, sz);
    cyl(0.06, 0.07, 1.8, 6, logMat, sx, sy + 0.9, sz); const sb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.05), std({ map: TX.sign, roughness: 0.9 })); sb.position.set(sx, sy + 1.5, sz + 0.05); sb.rotation.y = -0.2; sb.castShadow = true; scene.add(sb);
    const yagi = (x, z, ry) => { const y = hgt(x, z), g = [];
      g.push(part(new THREE.CylinderGeometry(0.05, 0.06, 5, 6), { p: [0, 2.5, 0], c: 0x8a8f94 })); g.push(part(new THREE.BoxGeometry(0.05, 0.05, 2.2), { p: [0, 5.1, 0], c: 0xaaaeb2 }));
      for (let i = 0; i < 7; i++) g.push(part(new THREE.CylinderGeometry(0.012, 0.012, 1.4 - i * 0.12, 4), { p: [0, 5.1, -1.0 + i * 0.32], r: [0, 0, Math.PI / 2], c: 0xc0c4c8 }));
      const m = new THREE.Mesh(merge(g), latticeMat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); colCirc(x, z, 0.3); };
    yagi(24, -2, 0.5); yagi(27, 7, 1.2); yagi(22, 15, 2.2); yagi(30, -8, 0.1);
    // stepping stones
    for (let i = 0; i < 8; i++) { const z = 7.5 + i * 1.1, x = pathX(z) * (i / 14) + (rr() - 0.5) * 0.5; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 8), rm0()); m.position.set(x, hgt(x, z) + 0.02, z); m.rotation.y = rr() * 6; m.receiveShadow = true; scene.add(m); }
    function rm0() { return std({ map: TX.stone, roughness: 1 }); }
  }
  // pier
  {
    let dx = -LK.x, dz = -LK.z; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
    let px = LK.x, pz = LK.z; for (let d = 0; d < 80; d += 1) { px = LK.x + dx * d; pz = LK.z + dz * d; if (hgt(px, pz) > -0.55) break; }
    const ang = Math.atan2(-dx, -dz);
    const g = new THREE.Group(); g.position.set(px, 0, pz); g.rotation.y = ang;
    const pm = std({ map: TX.plank, roughness: 0.9 });
    for (let i = 0; i < 18; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.34), pm); p.position.set(0, -0.35, -0.3 - i * 0.38); p.castShadow = p.receiveShadow = true; g.add(p); }
    for (let i = 0; i < 4; i++) for (const s of [-0.75, 0.75]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.6, 7), logMat); p.position.set(s, -0.85, -0.5 - i * 2.0); g.add(p); }
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); lp.position.set(0.75, 0.55, -7.0); g.add(lp);
    cyl(0.04, 0.04, 0.9, 5, logMat, 0.75, -0.0, -7.0, { parent: g }); scene.add(g);
    const gw = glow(0, 0, 0, 5, 0xffbb66, 0.6); g.updateMatrixWorld(true); gw.position.copy(lp.getWorldPosition(new THREE.Vector3())); lampGlows.push(gw);
    GFX.pier = { x: px, z: pz };
  }

  // =====================================================================
  //  FX: fireflies, mist, glow modulation
  // =====================================================================
  const FF = (() => {
    const N = 180, base = new Float32Array(N * 3), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = rr() * 6.283, d = 8 + rr() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; base[i * 3] = x; base[i * 3 + 1] = 0.6 + rr() * 2; base[i * 3 + 2] = z; ph[i] = rr(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: GFX.uTime, uNight: { value: 0 } },
      vertexShader: `attribute float ph; uniform float uTime; uniform float uNight; varying float vA;
void main(){ vec3 p = position + vec3(sin(uTime*.4+ph*6.28)*1.6, sin(uTime*.7+ph*3.0)*.6, cos(uTime*.35+ph*5.0)*1.6);
 vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
 float bl = pow(max(0.0, sin(uTime*(1.2+ph)+ph*30.0)), 3.0); vA = bl * uNight; gl_PointSize = (90.0 * (0.4 + bl)) / max(1.0, -mv.z); }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA; gl_FragColor = vec4(0.85, 1.0, 0.35, a); }' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p;
  })();
  const mist = []; for (let i = 0; i < 42; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.soft, color: 0x8899aa, transparent: true, depthWrite: false, opacity: 0.1, fog: true })); const a = rr() * 6.283, d = 18 + rr() * 150; s.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); s.userData = { sp: 0.15 + rr() * 0.3, sc: 40 + rr() * 50 }; s.scale.set(s.userData.sc, 14, 1); scene.add(s); mist.push(s); }

  // =====================================================================
  //  MODELS: entity, crate, beam
  // =====================================================================
  // ---------- ENTITY (detailed model) ----------
  const skinTex = T(fillNoise(128, 128, (u, v) => {
    const n = fbm(u, v, 4, 4, 71), w = fbm(u + 0.3, v, 3, 4, 72), vein = Math.pow(1 - Math.abs(Math.sin((u * 5 + w * 4) * Math.PI)), 6);
    const k = 50 + n * 95 + vein * 75; return [k, k * 1.02, k * 1.1];
  }), 2, 2);
  const EM = {
    skin: std({ map: skinTex, bumpMap: skinTex, bumpScale: 0.9, color: 0xb4bacc, roughness: 0.5, metalness: 0.12, emissive: 0x06070d }),
    bone: std({ map: TX.concrete, color: 0xa39a86, roughness: 0.7 }),
    cloth: std({ color: 0x0d0d11, roughness: 1, side: THREE.DoubleSide }),
    tooth: std({ color: 0xd9d2b6, roughness: 0.35 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xeaf8ff, fog: false }),
    core: new THREE.MeshBasicMaterial({ color: 0x77e4ff }),
    dark: new THREE.MeshBasicMaterial({ color: 0x000000 })
  };
  function emesh(list, mat, parent) { const m = new THREE.Mesh(merge(list), mat); m.castShadow = true; if (parent) parent.add(m); return m; }
  function segDown(len, r0, r1, joint) {
    const L = [part(new THREE.CylinderGeometry(r0, r1, len, 10, 3), { p: [0, -len / 2, 0] })];
    if (joint) L.push(part(new THREE.SphereGeometry(r0 * 1.18, 10, 8), {}));
    return L;
  }
  function segUp(len, r0, r1) { return [part(new THREE.CylinderGeometry(r1, r0, len, 10, 3), { p: [0, len / 2, 0] }), part(new THREE.SphereGeometry(r0 * 1.1, 10, 8), {})]; }
  function finger(parent, x, z, rz, lens, r) {
    const chain = [], g1 = new THREE.Group(); g1.position.set(x, 0, z); g1.rotation.z = rz; parent.add(g1); chain.push(g1); let cur = g1;
    for (let i = 0; i < 3; i++) {
      emesh(segDown(lens[i], r * (1 - i * 0.18), r * (1 - (i + 1) * 0.18), true), EM.skin, cur);
      const nx = new THREE.Group(); nx.position.y = -lens[i]; cur.add(nx); chain.push(nx); cur = nx;
    }
    emesh([part(new THREE.ConeGeometry(r * 0.6, 0.12, 6), { p: [0, -0.06, 0], r: [Math.PI, 0, 0] })], EM.bone, cur);
    return chain;
  }
  function makeArm(side) {
    const sh = new THREE.Group(); sh.position.set(side * 0.4, 0.92, 0);
    emesh(segDown(0.95, 0.07, 0.052, true), EM.skin, sh);
    const el = new THREE.Group(); el.position.y = -0.95; sh.add(el);
    emesh(segDown(1.1, 0.052, 0.036, true).concat([part(new THREE.ConeGeometry(0.03, 0.18, 6), { p: [0, 0.02, -0.09], r: [-1.3, 0, 0] })]), EM.skin, el);
    const wr = new THREE.Group(); wr.position.y = -1.1; el.add(wr);
    emesh([part(new THREE.BoxGeometry(0.11, 0.13, 0.05), { p: [0, -0.06, 0] })], EM.skin, wr);
    const fingers = [-0.04, -0.013, 0.013, 0.04].map((x, i) => finger(wr, x, 0, (i - 1.5) * 0.06, [0.2 - Math.abs(i - 1.5) * 0.02, 0.17, 0.13], 0.014));
    fingers.push(finger(wr, side * 0.065, 0.015, side * -0.5, [0.14, 0.12, 0.1], 0.015));
    return { sh, el, wr, fingers };
  }
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(side * 0.17, 0, 0);
    emesh(segDown(0.9, 0.11, 0.075, true), EM.skin, hip);
    const kn = new THREE.Group(); kn.position.y = -0.9; hip.add(kn);
    emesh(segDown(0.95, 0.075, 0.05, true).concat([part(new THREE.ConeGeometry(0.035, 0.2, 6), { p: [0, 0.0, -0.1], r: [-1.4, 0, 0] })]), EM.skin, kn);
    const an = new THREE.Group(); an.position.y = -0.95; kn.add(an);
    emesh(segDown(0.62, 0.05, 0.04, true), EM.skin, an);
    const ft = []; for (let i = -1; i <= 1; i++) {
      ft.push(part(new THREE.CylinderGeometry(0.02, 0.028, 0.3, 6), { p: [i * 0.05, -0.64, 0.14], r: [Math.PI / 2, 0, 0] }));
      ft.push(part(new THREE.ConeGeometry(0.02, 0.1, 5), { p: [i * 0.05, -0.64, 0.33], r: [Math.PI / 2, 0, 0] }));
    }
    ft.push(part(new THREE.SphereGeometry(0.05, 8, 6), { p: [0, -0.62, 0] })); emesh(ft, EM.bone, an);
    return { hip, kn, an };
  }
  function antler(side) {
    const pts = [[0, 0, 0], [0.1, 0.22, -0.06], [0.24, 0.42, -0.16], [0.32, 0.64, -0.2], [0.3, 0.86, -0.14]], L = [];
    const P = pts.map(p => new THREE.Vector3(side * p[0], p[1], p[2]));
    for (let i = 0; i < 4; i++) L.push(strutGeo(P[i], P[i + 1], 0.024 - i * 0.004, 0xffffff));
    [[1, 0.16, 0.16, 0.2], [2, -0.1, 0.2, 0.15], [3, 0.14, 0.22, -0.05], [2, 0.18, 0.1, 0.1]].forEach(t => {
      const a = P[t[0]]; L.push(strutGeo(a, new THREE.Vector3(a.x + side * t[1], a.y + t[2], a.z + t[3] * 0.3), 0.012, 0xffffff));
    });
    return L;
  }
  GFX.makeEntity = function () {
    const g = new THREE.Group(), ud = {}; g.userData = ud;
    const pel = new THREE.Group(); pel.position.y = 2.1; g.add(pel); ud.pel = pel;
    emesh([part(new THREE.SphereGeometry(0.2, 12, 10), { s: [1, 0.7, 0.8] })], EM.skin, pel);
    ud.legL = makeLeg(-1); ud.legR = makeLeg(1); pel.add(ud.legL.hip, ud.legR.hip);
    // torso
    const tor = new THREE.Group(); tor.position.y = 0.05; pel.add(tor); ud.tor = tor;
    const bone = [], spine = [];
    for (let i = 0; i < 10; i++) { bone.push(part(new THREE.SphereGeometry(0.035, 8, 6), { p: [0, i * 0.1, -0.13 + Math.sin(i * 0.3) * 0.03] })); }
    for (let i = 0; i < 9; i++) bone.push(part(new THREE.ConeGeometry(0.026, 0.15, 5), { p: [0, 0.08 + i * 0.1, -0.2], r: [-1.0, 0, 0] }));
    for (let i = 0; i < 9; i++) {
      const y = 0.2 + i * 0.075, r = 0.13 + 0.1 * Math.sin((i / 8) * Math.PI * 0.9 + 0.2);
      const rg = new THREE.TorusGeometry(r, 0.014, 6, 18, Math.PI * 1.6); rg.rotateX(Math.PI / 2); rg.rotateY(-0.7 * Math.PI);
      bone.push(part(rg, { p: [0, y, 0], s: [1, 1, 0.8] }));
    }
    bone.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 6), { p: [0, 0.95, 0], r: [0, 0, Math.PI / 2] }));
    emesh(bone, EM.bone, tor);
    emesh([part(new THREE.SphereGeometry(1, 12, 10), { p: [0, 0.5, -0.1], s: [0.23, 0.52, 0.13] }), part(new THREE.SphereGeometry(1, 10, 8), { p: [0, 0.1, 0.03], s: [0.14, 0.2, 0.11] }),
      part(new THREE.SphereGeometry(0.09, 10, 8), { p: [-0.4, 0.92, 0] }), part(new THREE.SphereGeometry(0.09, 10, 8), { p: [0.4, 0.92, 0] })], EM.skin, tor);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), EM.core); core.position.set(0, 0.55, 0.0); tor.add(core);
    ud.core = core; ud.coreGlow = glow(0, 0.55, 0.02, 0.85, 0x66ddff, 0.4, tor);
    ud.armL = makeArm(-1); ud.armR = makeArm(1); tor.add(ud.armL.sh, ud.armR.sh);
    // neck + head
    const n1 = new THREE.Group(); n1.position.set(0, 0.98, 0.02); n1.rotation.x = 0.5; tor.add(n1); emesh(segUp(0.3, 0.065, 0.05), EM.skin, n1);
    const n2 = new THREE.Group(); n2.position.y = 0.3; n2.rotation.x = 0.3; n1.add(n2); emesh(segUp(0.3, 0.05, 0.045), EM.skin, n2);
    const n3 = new THREE.Group(); n3.position.y = 0.3; n3.rotation.x = -0.2; n2.add(n3); emesh(segUp(0.22, 0.045, 0.045), EM.skin, n3);
    ud.n1 = n1; ud.n2 = n2; const head = new THREE.Group(); head.position.y = 0.24; n3.add(head); ud.head = head;
    emesh([part(new THREE.SphereGeometry(1, 16, 12), { p: [0, 0.1, 0.05], s: [0.15, 0.19, 0.26] }), part(new THREE.ConeGeometry(0.09, 0.32, 10), { p: [0, 0.0, 0.34], r: [Math.PI / 2, 0, 0] })], EM.skin, head);
    const hb = [part(new THREE.BoxGeometry(0.22, 0.03, 0.13), { p: [0, 0.17, 0.2], r: [0.3, 0, 0] })];
    for (const sd of [-1, 1]) { antler(sd).forEach(a => hb.push(part(a, { p: [sd * 0.09, 0.24, -0.03] }))); }
    for (let i = 0; i < 11; i++) { const t = i / 10, z = 0.14 + t * 0.26, x = (i % 2 ? 1 : -1) * (0.045 + (1 - Math.abs(t - 0.4)) * 0.02); hb.push(part(new THREE.ConeGeometry(0.011, 0.055, 5), { p: [x, -0.05, z], r: [Math.PI, 0, 0] })); }
    emesh(hb, EM.bone, head);
    const sockets = []; for (const s of [-1, 1]) sockets.push(part(new THREE.SphereGeometry(0.048, 10, 8), { p: [s * 0.085, 0.1, 0.19], s: [1, 1.2, 0.8] })); emesh(sockets, EM.dark, head);
    ud.eyes = [];
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), EM.eye); e.position.set(s * 0.085, 0.1, 0.215); head.add(e); ud.eyes.push(glow(s * 0.085, 0.1, 0.25, 1.0, 0xbfeaff, 0.95, head)); }
    const jaw = new THREE.Group(); jaw.position.set(0, -0.03, 0.12); head.add(jaw); ud.jaw = jaw;
    const jl = [part(new THREE.BoxGeometry(0.11, 0.04, 0.3), { p: [0, -0.02, 0.14] }), part(new THREE.ConeGeometry(0.03, 0.1, 5), { p: [0, -0.06, 0.3], r: [2.6, 0, 0] })];
    for (let i = 0; i < 9; i++) { const t = i / 8, x = (i % 2 ? 1 : -1) * 0.04; jl.push(part(new THREE.ConeGeometry(0.011, 0.055, 5), { p: [x, 0.025, 0.05 + t * 0.24] })); }
    emesh(jl, EM.tooth, jaw);
    // cloth
    ud.cloth = [];
    const strip = (parent, x, y, z, ry, w, len) => {
      const pv = new THREE.Group(); pv.position.set(x, y, z); pv.rotation.y = ry; parent.add(pv);
      const gm = new THREE.PlaneGeometry(w, len, 1, 5); gm.translate(0, -len / 2, 0); const p = gm.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < -len * 0.9) p.setX(i, p.getX(i) + (Math.sin(i * 12.9) * 0.5) * w * 0.5);
      const m = new THREE.Mesh(gm, EM.cloth); m.castShadow = true; pv.add(m); ud.cloth.push({ g: pv, ph: Math.random() * 6.28, base: ry });
    };
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; strip(pel, Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.22, Math.PI / 2 - a, 0.16 + Math.random() * 0.1, 0.9 + Math.random() * 0.9); }
    for (let i = 0; i < 8; i++) { const a = Math.PI + (i - 3.5) * 0.35; strip(tor, Math.cos(a) * 0.3 * 0.2 + (i - 3.5) * 0.09, 0.95, -0.12, Math.PI, 0.14, 0.6 + Math.random() * 0.8); }
    return g;
  };
  GFX.entityAnim = function (ent, phase, tt, mood, seen, moving, crouch) {
    crouch = crouch || 0;
    const u = ent.userData, run = moving ? (mood === 2 ? 1.5 : 1) : 0, s = Math.sin(phase), c = Math.cos(phase), s2 = -s, c2 = -c;
    u.legL.hip.rotation.x = -0.5 + s * 0.6 * run; u.legL.kn.rotation.x = 1.1 + crouch * 0.5 + Math.max(0, -c) * 0.8 * run; u.legL.an.rotation.x = -0.9 - s * 0.3 * run;
    u.legR.hip.rotation.x = -0.5 + s2 * 0.6 * run; u.legR.kn.rotation.x = 1.1 + crouch * 0.5 + Math.max(0, -c2) * 0.8 * run; u.legR.an.rotation.x = -0.9 - s2 * 0.3 * run;
    u.pel.position.y = 2.05 - crouch * 0.6 + Math.cos(phase * 2) * 0.05 * run + Math.sin(tt * 1.2) * 0.01;
    u.tor.rotation.x = 0.35 + 0.15 * run + crouch * 0.55 + (mood === 2 ? 0.2 : 0) + Math.sin(tt * 1.3) * 0.02; u.tor.rotation.y = s * 0.15 * run; u.tor.rotation.z = s * 0.04 * run;
    const arms = [[u.armL, -1, s], [u.armR, 1, s2]];
    for (const [a, sd, ss] of arms) {
      if (mood === 2) { a.sh.rotation.x = -2.3 + Math.sin(tt * 18 + sd) * 0.1; a.sh.rotation.z = sd * 0.55; a.el.rotation.x = -0.3; }
      else { a.sh.rotation.x = -0.15 - ss * 0.5 * run + Math.sin(tt * 1.1 + sd) * 0.04; a.sh.rotation.z = sd * (0.12 + 0.05 * Math.sin(tt * 0.9)); a.el.rotation.x = -0.45 - Math.max(0, ss) * 0.3 * run; }
      a.fingers.forEach((f, i) => { const curl = mood === 2 ? 0.1 : 0.35 + 0.25 * Math.sin(tt * 2.4 + i + sd) + (seen ? 0.25 : 0); f[0].rotation.x = -curl * 0.8; f[1].rotation.x = -curl * 1.1; f[2].rotation.x = -curl * 1.2; });
    }
    u.n1.rotation.x = 0.5 + Math.sin(tt * 1.6) * 0.04 + (mood === 2 ? -0.3 : 0); u.head.rotation.z = (seen ? 0.28 : 0.06) + Math.sin(tt * 1.7) * 0.05; u.head.rotation.x = Math.sin(tt * 0.7) * 0.06 + (mood === 2 ? -0.4 : 0);
    u.jaw.rotation.x = mood === 2 ? 0.95 + Math.sin(tt * 30) * 0.05 : 0.12 + Math.sin(tt * 1.7) * 0.05 + (seen ? 0.1 : 0);
    u.cloth.forEach((c3, i) => { c3.g.children[0].rotation.x = Math.sin(tt * 2 + c3.ph) * 0.14 - 0.08 - run * 0.28; c3.g.children[0].rotation.z = Math.sin(tt * 1.4 + c3.ph * 2) * 0.1; });
    const pulse = 0.5 + 0.3 * Math.sin(tt * 3); u.coreGlow.material.opacity = mood === 2 ? 0.8 : pulse * 0.7; u.coreGlow.scale.setScalar(mood === 2 ? 1.5 : 0.85);
    u.eyes.forEach(e => { e.material.opacity = (mood === 2 ? 1 : 0.8) + (Math.random() < 0.02 ? -0.5 : 0); e.scale.setScalar(mood === 2 ? 0.9 : 0.55); });
  };
  GFX.makeCrate = function () {
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), std({ map: TX.crate, roughness: 0.85 })); m.position.y = 0.35; m.castShadow = true; g.add(m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), steel); b.position.set(sx * 0.43, 0.35, sz * 0.43); g.add(b); }
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.12), steel); b.position.set(0, 0.7, s * 0.25); g.add(b); }
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x44ffaa })); led.position.set(0.2, 0.5, 0.46); g.add(led); glow(0, 0.6, 0, 2.6, 0x44ffcc, 0.6, g);
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 90, 14, 1, true), new THREE.MeshBasicMaterial({ map: TX.beam, color: 0x55ffe8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    bm.position.y = 45; g.add(bm); g.userData.beam = bm; return g;
  };
  GFX.makeBeam = function () {
    const geo = new THREE.CylinderGeometry(0.05, 3.4, 16, 28, 1, true); geo.translate(0, -8, 0); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false }));
    m.visible = false; m.frustumCulled = false; return m;
  };

  // =====================================================================
  //  POST PROCESSING
  // =====================================================================
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passScene = new THREE.Scene();
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const brightMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tSrc: { value: null }, uPx: { value: new THREE.Vector2(1, 1) } }, vertexShader: VS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx;
vec3 f(vec2 o){ vec3 c = texture2D(tSrc, vUv + o * uPx).rgb; float br = max(max(c.r, c.g), c.b); float k = clamp(br - 0.5, 0.0, 0.5); k = max(k * k * 2.0, br - 0.55); return min(c * (k / max(br, 1e-4)), vec3(6.0)); }
void main(){ gl_FragColor = vec4((f(vec2(-1.5, -1.5)) + f(vec2(1.5, -1.5)) + f(vec2(-1.5, 1.5)) + f(vec2(1.5, 1.5))) * 0.25, 1.0); }` });
  const blurMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } }, vertexShader: VS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += (texture2D(tSrc, vUv + uDir).rgb + texture2D(tSrc, vUv - uDir).rgb) * 0.1945946;
  c += (texture2D(tSrc, vUv + uDir * 2.0).rgb + texture2D(tSrc, vUv - uDir * 2.0).rgb) * 0.1216216;
  c += (texture2D(tSrc, vUv + uDir * 3.0).rgb + texture2D(tSrc, vUv - uDir * 3.0).rgb) * 0.054054;
  c += (texture2D(tSrc, vUv + uDir * 4.0).rgb + texture2D(tSrc, vUv - uDir * 4.0).rgb) * 0.016216;
  gl_FragColor = vec4(c, 1.0); }` });
  const rayMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tSrc: { value: null }, uSun: { value: new THREE.Vector3(0.5, 0.5, 0) } }, vertexShader: VS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform vec3 uSun;
void main(){ vec2 d = (uSun.xy - vUv) * (0.9 / 16.0); vec2 p = vUv; float w = 1.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 16; i++) { p += d; acc += texture2D(tSrc, p).rgb * w; w *= 0.94; }
  gl_FragColor = vec4(acc * (1.0 / 16.0), 1.0); }` });
  const passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat); passQuad.frustumCulled = false; passScene.add(passQuad);
  const postMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tDiffuse: { value: null }, tB1: { value: null }, tB2: { value: null }, tRay: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: GFX.uTime, uFear: { value: 0 }, uBloom: { value: 1 }, uExp: { value: 1.1 },
      uSun: { value: new THREE.Vector3(0.5, 0.5, 0) }, uRayCol: { value: new THREE.Color(1, 0.9, 0.7) }, uSharp: { value: 0 }, uWarm: { value: 0 }, uAA: { value: 0 } },
    vertexShader: VS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tB1, tB2, tRay; uniform vec2 uRes; uniform float uTime, uFear, uBloom, uExp, uSharp, uWarm, uAA; uniform vec3 uSun, uRayCol;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUv, c = uv - 0.5; float r2 = dot(c, c);
  uv.x += uFear * 0.004 * sin(uv.y * 70.0 + uTime * 22.0);
  float ca = (0.0012 + uFear * 0.007) * (0.3 + r2 * 5.0);
  vec3 col = vec3(texture2D(tDiffuse, uv + c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c * ca).b);
  vec2 px = 1.0 / uRes;
  if (uAA > 0.5) {
    vec3 cN = texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb, cS = texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb, cE = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb, cW = texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
    vec3 lw = vec3(0.299, 0.587, 0.114); float lC = dot(col, lw), lN = dot(cN, lw), lS = dot(cS, lw), lE = dot(cE, lw), lW = dot(cW, lw);
    float lMin = min(lC, min(min(lN, lS), min(lE, lW))), lMax = max(lC, max(max(lN, lS), max(lE, lW)));
    if (lMax - lMin > max(0.05, lMax * 0.14)) col = mix(col, (cN + cS + cE + cW) * 0.25, 0.5);
  }
  if (uSharp > 0.01) {
    vec3 bl = (texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb) * 0.25;
    col += clamp(col - bl, -0.15, 0.15) * uSharp;
  }
  if (uBloom > 0.01) {
    vec3 b = texture2D(tB1, uv).rgb * 0.65 + texture2D(tB2, uv).rgb * 0.9;
    col += b * 0.55 * uBloom;
    if (uSun.z > 0.01) {
      col += texture2D(tRay, uv).rgb * uSun.z * uRayCol * 1.6 * uBloom;
    }
  }
  col *= uExp; float l0 = dot(col, vec3(0.3, 0.59, 0.11));
  col = aces(col); col = pow(col, vec3(1.0 / 1.75));
  float l = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
  col *= mix(vec3(0.90, 0.99, 1.10), vec3(1.07, 1.0, 0.92 - uWarm * 0.05), smoothstep(0.15, 0.75, l));
  col = mix(vec3(l), col, 1.1);
  col = mix(col, col * vec3(0.92, 1.0, 1.08), 0.25);
  col *= 1.0 - smoothstep(0.18, 0.75, r2 * 1.7) * (0.55 + uFear * 0.35);
  float g = fract(sin(dot(uv * uRes + uTime * 60.0, vec2(12.9898, 78.233))) * 43758.5453); col += (g - 0.5) * (0.035 + uFear * 0.05) * (1.0 - l * 0.5);
  col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.3, 0.5, 0.5), uFear * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat); quad.frustumCulled = false; postScene.add(quad);
  let rt = null, bA = null, bB = null, bC = null, bD = null;
  const QS = [
    { pr: 1, px: 0.4e6, aa: 1, sh: 0, sm: 512, bloom: 0, msaa: 0, sharp: 0, R: 2, p: { grass: 0.35, dGrass: 55, dHi: 40, dBush: 60, dSmall: 35 } },
    { pr: 1.25, px: 0.7e6, aa: 1, sh: 1, sm: 1024, bloom: 0.8, msaa: 0, sharp: 0, R: 2, p: { grass: 0.6, dGrass: 75, dHi: 55, dBush: 80, dSmall: 50 } },
    { pr: 2, px: 1.1e6, aa: 0, sh: 1, sm: 2048, bloom: 1, msaa: 2, sharp: 0.4, R: 3, p: { grass: 0.85, dGrass: 95, dHi: 70, dBush: 100, dSmall: 65 } },
    { pr: 2.5, px: 1.6e6, aa: 0, sh: 1, sm: 4096, bloom: 1.2, msaa: 4, sharp: 0.5, R: 3, p: { grass: 1, dGrass: 120, dHi: 90, dBush: 130, dSmall: 80 } }
  ];
  GFX.q = 3;
  let dyn = 1, ema = 16, lastT = 0, dynT = 0, shTick = 0;
  const SHE = [1, 3, 2, 2];
  GFX.dynScale = () => dyn;
  const hdr = false;
  function mkB(w, h) { return new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType }); }
  function makeRT() {
    if (rt) rt.dispose(); [bA, bB, bC, bD].forEach(t => t && t.dispose());
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(dyn).floor();
    rt = new THREE.WebGLRenderTarget(Math.max(2, s.x), Math.max(2, s.y), { samples: QS[GFX.q].msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
    bA = mkB(s.x / 4, s.y / 4); bB = mkB(s.x / 4, s.y / 4); bC = mkB(s.x / 8, s.y / 8); bD = mkB(s.x / 8, s.y / 8);
    postMat.uniforms.uRes.value.set(s.x, s.y); postMat.uniforms.tDiffuse.value = rt.texture;
    postMat.uniforms.tB1.value = bA.texture; postMat.uniforms.tB2.value = bD.texture; postMat.uniforms.tRay.value = bB.texture;
  }
  GFX.resize = function () { makeRT(); };
  GFX.setQuality = function (q) {
    q = clamp(q | 0, 0, 3); GFX.q = q; const s = QS[q];
    dyn = 1; dynT = 0; shTick = 0; postMat.uniforms.uAA.value = s.aa;
    renderer.setPixelRatio(Math.max(0.6, Math.min(window.devicePixelRatio || 1, s.pr, Math.sqrt(s.px / Math.max(1, window.innerWidth * window.innerHeight))))); renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = !!s.sh; key.castShadow = !!s.sh;
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } key.shadow.mapSize.set(s.sm, s.sm);
    GFX.chunkParams(s.R, s.p); postMat.uniforms.uBloom.value = s.bloom; postMat.uniforms.uSharp.value = s.sharp;
    scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
    makeRT(); renderer.shadowMap.needsUpdate = true;
  };
  function pass(mat, target, tex, w, h, dx, dy) {
    passQuad.material = mat; const u = mat.uniforms; u.tSrc.value = tex;
    if (u.uPx) u.uPx.value.set(1 / w, 1 / h); if (u.uDir) u.uDir.value.set(dx / w, dy / h);
    renderer.setRenderTarget(target); renderer.render(passScene, postCam);
  }
  const sunV = new THREE.Vector3(), sunSS = new THREE.Vector3(), moonSS = new THREE.Vector3();
  function lightScreen(cam) {
    const a = env.a, day = a > 0.02, dir = day ? sunDir : moonDir;
    sunV.copy(cam.position).addScaledVector(dir, 800).project(cam);
    const inFront = sunV.z < 1 ? 1 : 0, edge = Math.max(Math.abs(sunV.x), Math.abs(sunV.y));
    const vis = inFront * (1 - clamp((edge - 1) / 0.6, 0, 1));
    const k = day ? sm(a, 0.0, 0.3) * 0.9 : 0.45 * sm(-a, 0.0, 0.3);
    const u = postMat.uniforms; u.uSun.value.set(sunV.x * 0.5 + 0.5, sunV.y * 0.5 + 0.5, vis * k * (1 - 0.7 * (GFX.rain || 0)));
    if (day) u.uRayCol.value.set(1.0, 0.82 + 0.15 * clamp(a * 2, 0, 1), 0.6 + 0.3 * clamp(a * 2, 0, 1)); else u.uRayCol.value.set(0.55, 0.68, 1.0);
    u.uWarm.value = env.warm || 0;
  }
  GFX.render = function (cam) {
    const now = performance.now();
    if (lastT) { const d = Math.min(100, now - lastT); ema += (d - ema) * 0.06; dynT += d; }
    lastT = now;
    if (dynT > 1800 && GFX.q > 0) { dynT = 0; if (ema > 25 && dyn > 0.61) { dyn = Math.max(0.6, +(dyn - 0.1).toFixed(2)); makeRT(); } else if (ema < 18 && dyn < 0.99) { dyn = Math.min(1, +(dyn + 0.1).toFixed(2)); makeRT(); } }
    renderer.shadowMap.autoUpdate = false; if (++shTick >= SHE[GFX.q]) { shTick = 0; renderer.shadowMap.needsUpdate = true; }
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    const bl = QS[GFX.q].bloom;
    if (bl > 0) {
      const W = rt.width, H = rt.height, w4 = bA.width, h4 = bA.height, w8 = bC.width, h8 = bC.height;
      pass(brightMat, bA, rt.texture, W, H, 0, 0);
      pass(blurMat, bB, bA.texture, w4, h4, 1.2, 0); pass(blurMat, bA, bB.texture, w4, h4, 0, 1.2);
      pass(blurMat, bC, bA.texture, w4, h4, 1.6, 0); pass(blurMat, bD, bC.texture, w8, h8, 0, 1.6);
      lightScreen(cam);
      if (postMat.uniforms.uSun.value.z > 0.01) { rayMat.uniforms.uSun.value.copy(postMat.uniforms.uSun.value); pass(rayMat, bB, bA.texture, w4, h4, 0, 0); }
    } else postMat.uniforms.uSun.value.z = 0;
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  };

  // ---------- rain ----------
  const RAIN = (() => {
    const N = 3200, pos = new Float32Array(N * 6), off = new Float32Array(N * 6), end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const ox = rr(), oy = rr(), oz = rr(); for (let k = 0; k < 2; k++) { const j = i * 2 + k; off[j * 3] = ox; off[j * 3 + 1] = oy; off[j * 3 + 2] = oz; end[j] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aOff', new THREE.BufferAttribute(off, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: GFX.uTime, uRain: { value: 0 }, uCam: { value: new THREE.Vector3() } },
      vertexShader: 'attribute vec3 aOff; attribute float aEnd; uniform float uTime; uniform vec3 uCam; varying float vA; void main(){ vec3 b = aOff * 60.0 - 30.0; float y = mod(b.y - uTime * 22.0 + 30.0, 60.0) - 30.0; vec3 p = uCam + vec3(b.x + y * 0.12, y + 4.0, b.z); p.y += aEnd * 0.9; p.x += aEnd * 0.12; vA = 1.0 - smoothstep(16.0, 30.0, length(vec3(b.x, y, b.z))); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'varying float vA; uniform float uRain; void main(){ gl_FragColor = vec4(0.72, 0.82, 1.0, 0.4 * uRain * vA); }' });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 5; l.visible = false; scene.add(l); return l;
  })();
  GFX.setRain = v => { GFX.rain = v; RAIN.material.uniforms.uRain.value = v; RAIN.visible = v > 0.02; terrainMat.roughness = 1 - 0.4 * v; };
  GFX.lightning = () => { GFX.flashV = 1; };

  // =====================================================================
  //  ENVIRONMENT + TICK
  // =====================================================================
  const cTopN = new THREE.Color(0x040916), cTopD = new THREE.Color(0x3a78c8), cHorN = new THREE.Color(0x0c1528), cHorD = new THREE.Color(0xa3c8e8), cOrange = new THREE.Color(0xff8a4c);
  const cCloudN = new THREE.Color(0x1d2842), cCloudD = new THREE.Color(0xf2f2f4), tmp = new THREE.Color();
  const hSkyN = new THREE.Color(0x1a2a50), hSkyD = new THREE.Color(0xa8c4e8), hGrN = new THREE.Color(0x06070b), hGrD = new THREE.Color(0x3d4a2e);
  const sunC1 = new THREE.Color(0xff9a5a), sunC2 = new THREE.Color(0xfff2dd), moonC = new THREE.Color(0x8fa8ff);
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), horC = new THREE.Color(), env = { a: 0, light: 0, night: true };
  GFX.updateEnv = function (gh, cp) {
    const a = Math.cos((gh - 13) / 12 * Math.PI), light = clamp((a + 0.25) / 0.75, 0, 1), warm = clamp(1 - Math.abs(a) / 0.35, 0, 1);
    horC.copy(cHorN).lerp(cHorD, light).lerp(cOrange, 0.55 * warm);
    const su = sky.material.uniforms;
    su.uTop.value.copy(cTopN).lerp(cTopD, light); su.uHor.value.copy(horC); su.uLight.value = light;
    su.uCloud.value.copy(cCloudN).lerp(cCloudD, light).lerp(cOrange, 0.3 * warm);
    sunDir.set(0.55, a * 0.95, -0.55).normalize(); moonDir.set(-0.5, -a * 0.75 + 0.05, -0.7).normalize();
    su.uSun.value.copy(sunDir); su.uMoon.value.copy(moonDir);
    scene.fog.color.copy(horC).multiplyScalar(0.85); scene.fog.density = Math.max(0.017 - 0.011 * light, 1.9 / GFX.viewDist()) + 0.006 * GFX.rain;
    hemi.color.copy(hSkyN).lerp(hSkyD, light); hemi.groundColor.copy(hGrN).lerp(hGrD, light); hemi.intensity = 0.5 + 0.55 * light;
    hemi.intensity *= (1 - 0.25 * GFX.rain); hemi.intensity += GFX.flashV * 2.2;
    let dir;
    if (a > 0.02) { dir = sunDir; key.color.copy(sunC1).lerp(sunC2, clamp(a * 2.2, 0, 1)); key.intensity = 0.12 + 1.4 * sm(a, 0, 0.5); }
    else { dir = moonDir; key.color.copy(moonC); key.intensity = 0.1 + 0.8 * sm(-a, 0, 0.35); }
    key.intensity = key.intensity * (1 - 0.35 * GFX.rain) + GFX.flashV * 1.4; GFX.flashV = Math.max(0, GFX.flashV - 0.05);
    key.target.position.set(Math.round(cp.x / 4) * 4, 0, Math.round(cp.z / 4) * 4);
    key.position.copy(key.target.position).addScaledVector(dir, 110);
    sky.position.copy(cp); stars.position.copy(cp); stars.material.uniforms.uOp.value = clamp(1.15 - light * 1.6, 0, 1); stars.visible = light < 0.75;
    env.a = a; env.light = light; env.night = light < 0.2; env.warm = warm; return env;
  };
  GFX.scrData = { sigs: [], dec: 0, tune: 0.5 }; GFX.flicker = 0;
  GFX.surface = function (x, z) {
    if (Math.abs(x) < 5 && Math.abs(z) < 3.8) return 'wood'; if (Math.abs(x) < 3.6 && z >= 3.8 && z < 6.4) return 'wood';
    if (hgt(x, z) < GFX.WATER_Y + 0.15) return 'water'; if (z > 3 && Math.abs(x - pathX(z)) < 1.8) return 'path'; return 'grass';
  };
  let scrT = 0, ledT = 0, hexLines = []; for (let i = 0; i < 12; i++) hexLines.push('');
  function drawScreens(t) {
    const S = GFX.scrData, W = 256, H = 160;
    // 0: spectrum
    let x = SCR[0].x; x.fillStyle = '#021208'; x.fillRect(0, 0, W, H); x.strokeStyle = '#1a6'; x.lineWidth = 1; x.beginPath();
    for (let i = 0; i <= W; i += 2) { let p = 0; for (const s of S.sigs) p = Math.max(p, Math.exp(-Math.pow((i / W - s.f) / 0.02, 2)) * s.amp); const y = H - 20 - (Math.random() * 0.12 + p) * (H - 50); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke();
    x.strokeStyle = '#fd4'; x.beginPath(); x.moveTo(S.tune * W, 10); x.lineTo(S.tune * W, H - 14); x.stroke();
    x.fillStyle = '#4f8'; x.font = 'bold 12px monospace'; x.fillText('SPECTRUM  ' + (88 + S.tune * 40).toFixed(2) + ' MHz', 8, 14); x.fillText('SIG: ' + S.sigs.length + '  DEC: ' + S.dec, 8, H - 5);
    SCR[0].t.needsUpdate = true;
    // 1: log text
    x = SCR[1].x; x.fillStyle = '#020a14'; x.fillRect(0, 0, W, H); x.fillStyle = '#5cf'; x.font = '10px monospace';
    hexLines.shift(); hexLines.push(Array.from({ length: 6 }, () => Math.floor(Math.random() * 65535).toString(16).padStart(4, '0')).join(' ')); hexLines.forEach((l, i) => x.fillText(l, 6, 14 + i * 12)); if (S.pipe) { x.fillStyle = '#fd4'; x.fillText('RAW ' + S.pipe[0] + '  FIL ' + S.pipe[1] + '  DEC ' + S.pipe[2] + '  ANL ' + S.pipe[3], 6, H - 6); }
    SCR[1].t.needsUpdate = true;
    // 2: radar
    x = SCR[2].x; x.fillStyle = '#021008'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(80,255,120,.4)'; for (let r = 20; r <= 70; r += 25) { x.beginPath(); x.arc(W / 2, H / 2, r, 0, 6.283); x.stroke(); }
    const sw = t * 1.5; x.strokeStyle = '#6f6'; x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2 + Math.cos(sw) * 72, H / 2 + Math.sin(sw) * 72); x.stroke();
    x.fillStyle = '#6f6'; for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, r = 30 + i * 14; x.fillRect(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, 3, 3); }
    SCR[2].t.needsUpdate = true;
  }
  function drawClock(gh) {
    const c = GFX._clock, mn = Math.floor(gh * 60); if (mn === c.last) return; c.last = mn; const x = c.x;
    x.fillStyle = '#e8e2d0'; x.beginPath(); x.arc(64, 64, 62, 0, 6.283); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 4; x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.beginPath(); x.moveTo(64 + Math.sin(a) * 52, 64 - Math.cos(a) * 52); x.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58); x.stroke(); }
    const h = (gh % 12) / 12 * 6.283, m = (gh % 1) * 6.283; x.lineWidth = 5; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(h) * 32, 64 - Math.cos(h) * 32); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(m) * 48, 64 - Math.cos(m) * 48); x.stroke(); c.t.needsUpdate = true;
  }
  const _cs = new THREE.Vector3();
  GFX.tick = function (dt, tt, gh, e, cp) {
    RAIN.material.uniforms.uCam.value.copy(cp); GFX.uTime.value = tt; const night = e.night ? 1 : 0, nl = 1 - e.light;
    scrT -= dt; if (scrT <= 0 && Math.hypot(cp.x, cp.z) < 18) { scrT = 0.12; drawScreens(tt); } drawClock(gh);
    ledT -= dt; if (ledT <= 0) { ledT = 0.25; for (const l of leds) l.visible = rr() > 0.25; }
    dishGroup.rotation.y += dt * 0.12;
    const bl = Math.sin(tt * 3) > 0.2; for (const b of blinkers) b.visible = bl;
    const pw = GFX.power ? 1 : 0, wo = clamp(nl * 1.4, 0, 1) * 0.3 * pw; for (const w of winGlows) w.material.opacity = wo; for (const g of lampGlows) g.material.opacity = clamp(nl * 1.6, 0, 1) * 0.65 * pw;
    lamp.intensity = GFX.power ? Math.max(0, 1.15 + Math.sin(tt * 30) * 0.015 + (Math.random() < 0.01 ? -0.4 : 0) - (Math.random() < GFX.flicker * 0.5 ? 1.0 : 0)) : 0;
    // fire
    for (const s of fire.sprites) { const u = s.userData, k = (Math.sin(tt * u.sp + u.ph) * 0.5 + 0.5); s.position.set(6.5 + Math.sin(tt * 2 + u.ph) * 0.12, fire.y + 0.45 + k * 0.55, 9.5 + Math.cos(tt * 2.3 + u.ph) * 0.12); const sc = 0.7 + k * 0.7; s.scale.set(sc, sc * 1.6, 1); }
    fire.light.intensity = 1.6 + Math.sin(tt * 17) * 0.25 + Math.sin(tt * 7.3) * 0.2 + (Math.random() - 0.5) * 0.2;
    for (const s of fire.smoke) { const u = s.userData; u.t += dt * 0.18; if (u.t > 1) u.t -= 1; s.position.set(u.x + Math.sin(u.t * 5 + u.x) * 0.4 + u.t * 1.2, u.y + 1 + u.t * 6, u.z + u.t * 0.6); const sc = 0.8 + u.t * 3.2; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(u.t * Math.PI) * 0.22; }
    for (const s of chim) { const u = s.userData; u.t += dt * 0.12; if (u.t > 1) u.t -= 1; s.position.set(5.95 + u.t * 3.2 + Math.sin(u.t * 6) * 0.2, 6.5 + u.t * 6, -1.6 + Math.cos(u.t * 5) * 0.3); const sc = 0.7 + u.t * 3.5; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(u.t * Math.PI) * 0.3; }
    FF.position.set(cp.x, Math.max(0, cp.y - 1.7), cp.z); FF.material.uniforms.uNight.value = clamp(nl * 1.5 - 0.15, 0, 1); GFX.mushGlow.material.opacity = 0.2 + 0.4 * clamp(nl * 1.5, 0, 1);
    for (const m of mist) { const u = m.userData; m.position.x += u.sp * dt; if (m.position.x - cp.x > 170) m.position.x -= 340; m.position.y = Math.max(0, hgt(m.position.x, m.position.z)) + 1.5; }
    waterMat.bumpMap.offset.set((tt * 0.01) % 1, (tt * 0.007) % 1);
    const mc = horC; for (const m of mist) { m.material.color.copy(mc).multiplyScalar(1.1); m.material.opacity = 0.07 + 0.08 * nl; }
  };
  GFX.setFear = function (f) { postMat.uniforms.uFear.value = f; };
  GFX.setExposure = function (e) { postMat.uniforms.uExp.value = e; };
  GFX.setQuality(3);
  GFX.TX = TX; GFX.std = std;
  if (GFX.beforeChunks) GFX.beforeChunks(scene);
  GFX.chunkStart(0, 5);
};
})();
