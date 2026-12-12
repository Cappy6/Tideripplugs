/* Parametric plug body geometry. Original coords: x from nose (0) to tail (L) in inches,
   y up, z to the plug's right. Render/local coords: nose at +x, centered on length. */
(function (P) {
  const G = P.geo = {};
  const RC = 0.055; // through-wire channel radius (in): ~2.8 mm bore for .041-.051 wire
  G.RC = RC;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  G.clamp = clamp;

  function interp(pts, t) {
    let i = 0;
    while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    const h = p2[0] - p1[0] || 1e-6, u = clamp((t - p1[0]) / h, 0, 1);
    let m1 = (p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1) * h, m2 = (p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1) * h;
    // limit tangents to avoid overshoot
    const d = p2[1] - p1[1];
    if (Math.sign(m1) !== Math.sign(d) && Math.abs(d) > 1e-6) m1 *= .3;
    if (Math.sign(m2) !== Math.sign(d) && Math.abs(d) > 1e-6) m2 *= .3;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
  }

  // Body dimensions and outer profile.
  G.dims = function (cfg) {
    const T = P.T[cfg.tpl], L = cfg.len;
    const ds = P.dScale(T, L) * cfg.girth;
    let st = T.st.map(([t, d]) => [t, d * ds / 2]);
    if (P.base(cfg.tpl) === 'needle') { // nose taper changes nose radius
      const a = cfg.angle * Math.PI / 180;
      st[0] = [0, Math.max(.12, st[1][1] - Math.tan(a) * st[1][0] * L)];
    }
    // fine shape: shoulders slide forward or back, head and tail get fuller or finer
    const fn = P.fine(cfg), s3 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const rBody = x => {
      const t = clamp(x / L, 0, 1), tw = clamp(t + fn.shoulder * .1 * Math.sin(Math.PI * t), 0, 1);
      return Math.max(RC + .03, interp(st, tw) * (1 + (fn.nose - 1) * (1 - s3(.08, .34, t))) * (1 + (fn.tail - 1) * s3(.58, .95, t)));
    };
    let R = 0;
    for (let i = 0; i <= 60; i++) R = Math.max(R, rBody(i / 60 * L));
    const pts = [];
    const r0 = rBody(0), rT = rBody(L);
    let capN = Math.max(.04, T.noseCap * r0), capT = Math.max(.04, T.tailCap * rT);
    if (T.feat === 'cup') {
      const depth = cfg.angle, rin = r0 * .86;
      for (let k = 0; k <= 10; k++) { const r = RC + (rin - RC) * k / 10; pts.push({ x: depth * (1 - (r / rin) ** 2), r }); }
      pts.push({ x: .0, r: r0 * .93 }); pts.push({ x: .03, r: r0 * .985 }); pts.push({ x: .08, r: rBody(.08) });
      capN = .08;
    } else {
      const K = 12;
      for (let k = 0; k <= K; k++) { const f = k / K * Math.PI / 2; pts.push({ x: capN * (1 - Math.cos(f)), r: Math.max(RC, rBody(capN) * Math.sin(f)) }); }
    }
    const N = 90;
    for (let i = 1; i < N; i++) { const x = capN + (L - capN - capT) * i / N; pts.push({ x, r: rBody(x) }); }
    const K = 10;
    for (let k = K; k >= 0; k--) { const f = k / K * Math.PI / 2; pts.push({ x: L - capT * (1 - Math.cos(f)), r: Math.max(RC, rBody(L - capT) * Math.sin(f)) }); }
    for (let i = pts.length - 1; i > 0; i--) if (Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].r - pts[i - 1].r) < 2e-3) pts.splice(i === pts.length - 1 ? i - 1 : i, 1);
    const rAt = x => {
      if (x <= pts[0].x) return pts[0].r;
      for (let i = 1; i < pts.length; i++) if (pts[i].x >= x && pts[i - 1].x <= x) {
        const a = pts[i - 1], b = pts[i]; return a.r + (b.r - a.r) * ((x - a.x) / ((b.x - a.x) || 1));
      }
      return rBody(x);
    };
    return { T, L, R, D: 2 * R, r0, hS: T.hS, wS: T.wS * fn.slab, pts, rAt, rBody, capN, capT };
  };

  // Feature deformation of an outer surface point (original coords). Returns [x,y,z].
  G.deform = function (cfg, dm, x, y, z) {
    const T = dm.T;
    if (T.feat === 'slot') {
      const a = cfg.angle * Math.PI / 180, r0 = dm.r0;
      const yN = .02, ta = Math.tan(a);
      const yp = yN + x * ta;
      const rTop = dm.rAt(x) * dm.hS;
      if (y > yp) {
        const xEnd = (dm.R * dm.hS - yN) / ta;
        const fade = clamp(1 - x / (xEnd * 1.15), 0, 1);
        const g = .5 * r0 * P.fine(cfg).dish * Math.max(0, 1 - (z / (.5 * r0)) ** 2) * Math.sqrt(fade);
        y = Math.max(yp - g, Math.min(y, yp));
        if (rTop < yp) y = Math.min(y, rTop);
        // keep a wall around the through-wire where it exits the face
        if (Math.abs(z) < RC + .035 && y < RC + .035 && y >= 0) y = RC + .035;
      }
    } else if (T.feat === 'scoop') {
      // sloped, dished face: top of the head is cut back, the chin runs forward as the lip
      const b = cfg.angle * Math.PI / 180, r0 = dm.rAt(.07 * dm.L) * dm.hS, rz = dm.rAt(.07 * dm.L) * dm.wS;
      const yB = -.9 * r0, tb = Math.tan(b);
      const xp = Math.max(0, (y - yB) * tb);
      if (x < xp + .001) {
        const yc = .05 * r0, q = 1 - ((y - yc) / (.95 * r0)) ** 2 - (z / (.95 * rz)) ** 2;
        x = xp + (T.dish == null ? .11 : T.dish) * P.fine(cfg).dish * Math.max(0, q) ** 1.5 / Math.cos(b);
      }
    }
    return [x, y, z];
  };

  function ringPoint(cfg, dm, p, th, inner) {
    const c = Math.cos(th), s = Math.sin(th);
    if (inner) return [p.x, p.r * c, p.r * s];
    let y = p.r * c * dm.hS, z = p.r * s * dm.wS;
    return G.deform(cfg, dm, p.x, y, z);
  }

  // Render geometry: outer skin only (channel hole left open at nose and tail).
  G.body = function (cfg, segs) {
    segs = segs || 72;
    const dm = G.dims(cfg), pts = dm.pts, n = pts.length;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= segs; j++) {
        const th = j / segs * Math.PI * 2;
        const [x, y, z] = ringPoint(cfg, dm, pts[i], th);
        pos.push(dm.L / 2 - x, y, -z);
        uv.push(pts[i].x / dm.L, 1 - j / segs);
      }
    }
    const w = segs + 1;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // weld seam normals
    const nr = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      const a = i * w, b = i * w + segs;
      const nx = nr.getX(a) + nr.getX(b), ny = nr.getY(a) + nr.getY(b), nz = nr.getZ(a) + nr.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      nr.setXYZ(a, nx / l, ny / l, nz / l); nr.setXYZ(b, nx / l, ny / l, nz / l);
    }
    // orientation check: normals should point outward (away from axis) on the mid ring
    const mid = Math.floor(n / 2) * w + Math.floor(segs / 4);
    const py = g.attributes.position.getY(mid), pz = g.attributes.position.getZ(mid);
    if (nr.getY(mid) * py + nr.getZ(mid) * pz < 0) {
      for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      g.setIndex(idx); g.computeVertexNormals();
    }
    g.userData.dims = dm;
    return g;
  };

  // Molded detail: depth change of the outer skin in inches (negative = groove) at station x and angle th (0 = back).
  const sms = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  G.gillU = (cfg, dm) => Math.min(.32, cfg.eye.pos + Math.max(.05, .55 * dm.R / dm.L * 2));
  G.reliefDepth = function (cfg, dm, x, th) {
    const R = cfg.relief; if (!R) return 0;
    const L = dm.L, u = x / L, e = Math.cos(th), mm = 1 / 25.4, gu = G.gillU(cfg, dm);
    const r = dm.rAt(x), arc = Math.acos(clamp(e, -1, 1)) * r;
    let d = 0;
    if (R.gill && Math.abs(e) < .62) {
      const xg = (gu - .018 * Math.cos(e / .62 * Math.PI / 2)) * L, t = Math.abs(x - xg) / .024;
      if (t < 1) d -= .45 * mm * (1 - t * t) * (1 - sms(.5, .62, Math.abs(e)));
    }
    if (R.scale && u > gu + .03 && u < .9 && e > -.45) {
      const s = .15, rowH = s * .55, row = Math.floor(arc / rowH);
      const fx = (((x / s + (row % 2) * .5) % 1) + 1) % 1, fy = (arc / rowH) % 1;
      const gx = 1 - sms(0, .3, Math.min(fx, 1 - fx) * 2), gy = 1 - sms(0, .35, Math.min(fy, 1 - fy) * 2);
      d -= .3 * mm * Math.max(gx, gy * .6) * sms(gu + .03, gu + .07, u) * (1 - sms(.84, .9, u)) * sms(-.45, -.25, e);
    }
    if (R.fin) {
      const ox = (gu + .025) * L, oa = Math.acos(-.3) * dm.rAt(ox), dx = x - ox, da = arc - oa;
      const rr = Math.hypot(dx, da), an = Math.atan2(da, dx);
      if (dx > 0 && rr > .04 && rr < .15 * L && Math.abs(an) < .5) {
        const f = Math.abs(((an / .2) % 1 + 1.5) % 1 - .5) * 2;
        d -= .35 * mm * (1 - sms(0, .45, f)) * (1 - sms(.11 * L, .15 * L, rr));
      }
    }
    return d;
  };

  // Closed printable solid as triangle soup (original coords, inches).
  // opt: {segs, half: bool, chamber: {x0,x1,r}}
  G.solid = function (cfg, opt) {
    opt = opt || {};
    const segs = opt.segs || 96, dm = G.dims(cfg);
    let prof = dm.pts.map(p => ({ x: p.x, r: p.r, inner: false }));
    const rel = opt.relief && P.hasRelief(cfg);
    if (rel) { // molded detail needs stations about every 0.6 mm
      const dense = [];
      prof.forEach((p, i) => {
        dense.push(p); const q = prof[i + 1]; if (!q) return;
        const n = Math.floor((q.x - p.x) / .024);
        for (let k = 1; k <= n; k++) dense.push({ x: p.x + (q.x - p.x) * k / (n + 1), r: p.r + (q.r - p.r) * k / (n + 1), inner: false });
      });
      prof = dense;
    }
    if (opt.range) { // one section of a jointed body, closed with flat faces at the cuts
      const [xa, xb] = opt.range, mid = prof.filter(p => (xa <= 0 || p.x > xa + 1e-4) && (xb >= dm.L || p.x < xb - 1e-4));
      prof = [];
      if (xa > 0) prof.push({ x: xa, r: RC, inner: false, cut: true }, { x: xa, r: dm.rAt(xa), inner: false, cut: true });
      prof.push(...mid);
      if (xb < dm.L) prof.push({ x: xb, r: dm.rAt(xb), inner: false, cut: true }, { x: xb, r: RC, inner: false, cut: true });
    }
    let ch = opt.chamber;
    if (ch && opt.range && (ch.x0 < opt.range[0] + .05 || ch.x1 > opt.range[1] - .05)) ch = null;
    const innerPts = [];
    if (ch) {
      innerPts.push({ x: ch.x1, r: RC, inner: true }, { x: ch.x1 - .02, r: ch.r, inner: true }, { x: ch.x0 + .02, r: ch.r, inner: true }, { x: ch.x0, r: RC, inner: true });
    }
    const loop = prof.concat(innerPts); // closed: last inner -> first outer along channel
    const m = loop.length;
    const half = !!opt.half;
    const thMax = half ? Math.PI : Math.PI * 2, sN = half ? segs / 2 : segs;
    const ring = [];
    for (let i = 0; i < m; i++) {
      const row = [];
      for (let j = 0; j <= sN; j++) {
        const th = j / sN * thMax; let p = loop[i];
        if (rel && !p.inner && !p.cut && p.r > RC + .1) p = { x: p.x, r: p.r + G.reliefDepth(cfg, dm, p.x, th) };
        row.push(!half && j === sN ? row[0] : ringPoint(cfg, dm, p, th, loop[i].inner).map(v => Math.abs(v) < 1e-9 ? 0 : v));
      }
      ring.push(row);
    }
    const tris = [];
    const jl = half ? sN : sN; // number of quads around
    for (let i = 0; i < m; i++) {
      const i2 = (i + 1) % m;
      for (let j = 0; j < jl; j++) {
        const a = ring[i][j], b = ring[i][j + 1], c = ring[i2][j], d = ring[i2][j + 1];
        tris.push([a, c, b], [b, c, d]);
      }
    }
    if (half) {
      // cut faces on z=0 plane: theta=0 (top, y>0) and theta=pi (bottom)
      for (const jj of [0, sN]) {
        const poly = ring.map(r => r[jj]);
        const contour = poly.map(p => new THREE.Vector2(p[0], p[1]));
        if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse(), poly.reverse();
        const faces = THREE.ShapeUtils.triangulateShape(contour, []);
        for (const f of faces) tris.push([poly[f[0]], poly[f[1]], poly[f[2]]]);
      }
    }
    // Orient: consistent outward winding. Lathe part: check signed volume; cut faces: normal must point -z.
    let vol = 0;
    const lathe = tris.length - (half ? 0 : 0);
    for (const t of tris) vol += signed(t);
    if (half) {
      // fix cut faces individually, then lathe by volume sign
      const nl = (m) * jl * 2;
      let vl = 0;
      for (let k = 0; k < nl; k++) vl += signed(tris[k]);
      if (vl < 0) for (let k = 0; k < nl; k++) flip(tris[k]);
      for (let k = nl; k < tris.length; k++) {
        const t = tris[k];
        const nz = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]);
        if (nz > 0) flip(t);
      }
    } else if (vol < 0) tris.forEach(flip);
    vol = 0; for (const t of tris) vol += signed(t);
    return { tris, vol, dm };
  };
  function signed(t) {
    const [a, b, c] = t;
    return (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  function flip(t) { const s = t[1]; t[1] = t[2]; t[2] = s; }

  const volCache = new Map();
  G.volume = function (cfg) {
    const key = [cfg.tpl, cfg.len, cfg.girth, cfg.angle, P.fineKey(cfg)].join('|');
    if (volCache.has(key)) return volCache.get(key);
    const s = G.solid(cfg, { segs: 40 });
    // add back the channel (it is filled by wire+epoxy) for displacement
    const v = s.vol + Math.PI * RC * RC * s.dm.L;
    let area = 0;
    for (const t of s.tris) {
      const ux = t[1][0] - t[0][0], uy = t[1][1] - t[0][1], uz = t[1][2] - t[0][2];
      const vx = t[2][0] - t[0][0], vy = t[2][1] - t[0][1], vz = t[2][2] - t[0][2];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    const out = { vol: v, area };
    if (volCache.size > 200) volCache.clear();
    volCache.set(key, out);
    return out;
  };

  // Binary STL from triangle soups. parts: [{tris, tx, ty, mirrorY}] in inches -> mm.
  G.stl = function (parts) {
    let n = 0; parts.forEach(p => n += p.tris.length);
    const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    const head = 'Custom plug body - through-wire channel - units mm';
    for (let i = 0; i < 80; i++) dv.setUint8(i, i < head.length ? head.charCodeAt(i) : 32);
    dv.setUint32(80, n, true);
    let o = 84;
    const S = 25.4;
    for (const p of parts) for (const t of p.tris) {
      let v = t.map(q => [q[0] * S + (p.tx || 0), (p.mirrorY ? -q[1] : q[1]) * S + (p.ty || 0), q[2] * S]);
      if (p.mirrorY) v = [v[0], v[2], v[1]];
      const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2];
      const wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
      for (const q of v) { dv.setFloat32(o, q[0], true); dv.setFloat32(o + 4, q[1], true); dv.setFloat32(o + 8, q[2], true); o += 12; }
      dv.setUint16(o, 0, true); o += 2;
    }
    return buf;
  };

  // Surface point for eyes: original x, fraction of radius up; returns local position and normal.
  G.sidePoint = function (cfg, dm, x, up, side) {
    const r = dm.rAt(x), h = dm.hS, w = dm.wS;
    const y = clamp(up, -.85, .85) * r * h;
    const z = w * r * Math.sqrt(Math.max(0, 1 - (y / (r * h)) ** 2));
    const dr = (dm.rAt(x + .02) - dm.rAt(x - .02)) / .04;
    const n = new THREE.Vector3(dr * r, y / (h * h), z / (w * w)).normalize(); // orig coords, approx
    const [xx, yy] = G.deform(cfg, dm, x, y, z);
    return { p: new THREE.Vector3(dm.L / 2 - xx, yy, -z * side), n: new THREE.Vector3(n.x, n.y, -n.z * side).normalize() };
  };
})(window.P);
