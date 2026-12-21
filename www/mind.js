// «Разум» монстра: хитрость поверх основного ИИ из game.js.
// Обходит с тыла, портит генератор и тарелки, стучит в дверь и зовёт голосом, дышит за спиной.
window.MIND_INIT = function (X) {
  const P = X.P, camera = X.camera, fw = new X.THREE.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const M = { sabT: rnd(70, 130), lureT: rnd(40, 80), dishT: 90, breathT: 3, sab: null, inT: 0 };
  const back = () => { camera.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z) || 1; return { x: -fw.x / l, z: -fw.z / l }; };
  // цель в режиме преследования: заходит за спину игрока, пока тот на него не смотрит
  function flank(k, gx, gz, d, seen) {
    if (!k || d < 11 || seen) return k;
    const b = back(), off = Math.min(9, d * 0.45);
    return { x: k.x + b.x * off, z: k.z + b.z * off };
  }
  // обход дома по углам (ИИ идёт по прямой и упирается в стены)
  function route(ax, az, bx, bz) {
    const X0 = -9, X1 = 9, Z0 = -8, Z1 = 10, hit = (x0, z0, x1, z1) => { for (let t = 0; t <= 1; t += 0.05) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (x > -7 && x < 7.5 && z > -5.5 && z < 8.5) return true; } return false; };
    if (!hit(ax, az, bx, bz)) return [{ x: bx, z: bz }];
    let best = null, bl = 1e9;
    for (const zz of [Z0, Z1]) { const c1 = { x: ax < 0 ? X0 : X1, z: zz }, c2 = { x: bx < 0 ? X0 : X1, z: zz }, l = Math.hypot(ax - c1.x, az - c1.z) + Math.hypot(c1.x - c2.x, c1.z - c2.z) + Math.hypot(c2.x - bx, c2.z - bz); if (l < bl) { bl = l; best = [c1, c2, { x: bx, z: bz }]; } }
    return best;
  }
  function tick(dt) {
    const ent = X.ent(); if (!ent || !ent.g || X.dead()) return;
    const gx = ent.g.position.x, gz = ent.g.position.z, d = Math.hypot(P.x - gx, P.z - gz), pIn = X.insideCab(P.x, P.z), night = (Number(X.night()) || 0) > 0.5;
    M.inT = pIn ? M.inT + dt : 0;
    if (!night) { M.sab = null; return; }
    const st = ent.state, hid = X.hid();
    // 1) диверсия: идёт к генератору и вырубает свет, чтобы выманить игрока наружу
    M.sabT -= dt;
    if (M.sab) {
      M.sab.t += dt;
      if (['chase', 'flee', 'house'].includes(st) || ent.seenNow || M.sab.t > 70 || !X.power()) M.sab = null;
      else {
        if (!M.sab.wp) M.sab.wp = route(gx, gz, X.SHED.x, X.SHED.z); const wp = M.sab.wp; while (wp.length > 1 && Math.hypot(gx - wp[0].x, gz - wp[0].z) < 3) wp.shift();
        ent.state = 'investigate'; ent.goal = { x: wp[0].x, z: wp[0].z }; ent.t = 20;
        if (Math.hypot(gx - X.SHED.x, gz - X.SHED.z) < 3.2) { X.cutPower(); if (window.SFX) { SFX.thump(0.8, 0, 60); SFX.stinger(0.6); } ent.mem.seen = { x: X.SHED.x, z: X.SHED.z, t: ent.age }; ent.state = 'search'; ent.t = 45; ent.goal = null; ent.wpT = 0; X.fear(0.6); M.sab = null; }
      }
    } else if (M.sabT <= 0 && X.power() && pIn && M.inT > 25 && !hid && ['roam', 'lurk', 'search'].includes(st)) { M.sab = { t: 0 }; M.sabT = rnd(150, 260); }
    // 2) приманка: стук в дверь и голос из-за неё
    M.lureT -= dt;
    if (M.lureT <= 0 && pIn && !hid && d < 30 && ['stalk', 'search', 'lurk', 'roam', 'investigate'].includes(st)) {
      M.lureT = rnd(55, 120);
      if (window.SFX) SFX.knockAt(0, 3.9);
      if (Math.random() < 0.5 && window.VOICE) setTimeout(() => VOICE.play('mon' + ((Math.random() * 32) | 0), 0.9), 2600);
    }
    // 3) портит тарелки на своём пути
    M.dishT -= dt;
    if (M.dishT <= 0 && window.DISHNET) {
      const sts = DISHNET.stations();
      for (let i = 0; i < sts.length; i++) if (sts[i].ok && Math.hypot(sts[i].x - gx, sts[i].z - gz) < 14) { if (DISHNET.breakStation(i)) { M.dishT = 200; if (window.SFX) SFX.thump(0.3, 0, 90); } break; }
    }
    // 4) дыхание за спиной, когда подкрадывается незамеченным
    if (['stalk', 'search'].includes(st) && d < 10 && !ent.seenNow && !hid) { M.breathT -= dt; if (M.breathT <= 0) { M.breathT = rnd(2.5, 4.5); if (window.SFX) SFX.breath(gx, gz); } }
    // 5) давление: страх растёт, когда он рядом
    if (d < 35) X.fear(Math.min(0.75, 0.55 * (1 - d / 35)));
  }
  window.MIND = { tick, flank, route, state: () => ({ sab: !!M.sab, sabT: M.sabT, lureT: M.lureT }), force: k => { if (k === 'sab') { M.sab = { t: 0 }; } if (k === 'lure') M.lureT = 0; } };
};
