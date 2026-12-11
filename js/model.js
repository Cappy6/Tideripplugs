/* Builds the full plug model (body, paint, eyes, lip, wire, rings, trebles, dressing) in inches, nose at +x. */
(function (P) {
  const M = P.model = {};
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const mats = {};
  function hookMat(fin) {
    if (!mats['h' + fin]) mats['h' + fin] = new THREE.MeshPhysicalMaterial(fin === 'black'
      ? { color: 0x2a2c31, metalness: 1, roughness: .32, clearcoat: .4 }
      : { color: 0xaeb3b9, metalness: 1, roughness: .3 });
    return mats['h' + fin];
  }
  function wireMat() { return mats.w || (mats.w = new THREE.MeshPhysicalMaterial({ color: 0xd6d9dd, metalness: 1, roughness: .18 })); }
  function steelMat() { return mats.s || (mats.s = new THREE.MeshPhysicalMaterial({ color: 0xdfe2e6, metalness: 1, roughness: .16, clearcoat: .2 })); }
  function billMat() {
    return mats.b || (mats.b = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .06, transmission: .92, thickness: .08, ior: 1.58, transparent: true, opacity: 1, side: THREE.DoubleSide }));
  }

  const trebleCache = {};
  function trebleGeo(s) {
    const k = s.toFixed(2);
    if (trebleCache[k]) return trebleCache[k];
    const parts = [];
    const shank = new THREE.CylinderGeometry(.026 * s, .026 * s, .58 * s, 10);
    shank.translate(0, -.36 * s, 0); parts.push(shank);
    const eye = new THREE.TorusGeometry(.055 * s, .02 * s, 8, 20); eye.translate(0, -.03 * s, 0); parts.push(eye);
    const pts = [[0, -.64], [.05, -.75], [.19, -.8], [.31, -.72], [.36, -.55], [.34, -.4]].map(([r, y]) => V3(r * s, y * s, 0));
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2;
      const t = new THREE.TubeGeometry(curve, 28, .024 * s, 8, false); t.rotateY(a); parts.push(t);
      const pt = new THREE.ConeGeometry(.024 * s, .1 * s, 8); pt.rotateZ(.35); pt.translate(.33 * s, -.35 * s, 0); pt.rotateY(a); parts.push(pt);
      const barb = new THREE.ConeGeometry(.014 * s, .06 * s, 6); barb.rotateZ(-2.6); barb.translate(.315 * s, -.43 * s, 0); barb.rotateY(a); parts.push(barb);
    }
    const g = merge(parts);
    trebleCache[k] = g; return g;
  }
  function merge(geos) {
    let n = 0; geos.forEach(g => { if (g.index) g = g.toNonIndexed(); n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (let g of geos) {
      if (g.index) g = g.toNonIndexed();
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count;
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return m;
  }

  function dressing(cfg, s, kind) {
    const col = new THREE.Color(cfg.hw.dressColor);
    const pos = [], cols = [], idx = [];
    const rnd = (() => { let q = 12345; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
    const n = kind === 'feather' ? 10 : 150, len = (kind === 'feather' ? 1.9 : 1.55) * s + .5;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, spread = (kind === 'feather' ? .18 : .32) * (.5 + rnd() * .7) * s;
      const L = len * (.75 + rnd() * .3), w0 = kind === 'feather' ? .12 * s : .016;
      const c = col.clone().multiplyScalar(.8 + rnd() * .3);
      const seg = 6, base = pos.length / 3;
      const tw = rnd() * Math.PI;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg;
        const rr = .03 + spread * Math.pow(t, .8), y = -.05 * s - L * t;
        const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
        const w = w0 * (kind === 'feather' ? Math.sin(Math.PI * Math.min(1, t * 1.1 + .05)) : (1 - t * .8));
        const dx = Math.cos(a + tw) * w, dz = Math.sin(a + tw) * w;
        pos.push(cx - dx, y, cz - dz, cx + dx, y, cz + dz);
        cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (k < seg) { const v = base + k * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .75, transparent: kind === 'feather', opacity: kind === 'feather' ? .9 : 1 });
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true;
    return mesh;
  }

  function wireLoop(r) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, .016, 8, 24), wireMat()); m.castShadow = true; return m;
  }
  function splitRing(r) {
    const g = new THREE.TorusGeometry(r, .017, 8, 28); g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, steelMat()); m.castShadow = true; return m;
  }

  function lipPlate(w, l, t, rootW) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -rootW / 2); sh.lineTo(l * .7, -w / 2);
    sh.bezierCurveTo(l * 1.06, -w / 2, l * 1.06, w / 2, l * .7, w / 2);
    sh.lineTo(0, rootW / 2); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: t * .25, bevelSize: t * .25, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -t / 2); g.rotateX(Math.PI / 2); // plate in X-Z, thickness along Y
    return g;
  }

  let paintCache = { key: '', tex: null };
  M.build = function (cfg) {
    cfg = P.viewCfg(cfg);
    const T = P.T[cfg.tpl];
    const grp = new THREE.Group();
    const geo = P.geo.body(cfg, 80), dm = geo.userData.dims;
    const L = dm.L;
    // paint
    const pkey = JSON.stringify([cfg.paint, cfg.eye.pos, cfg.len, cfg.girth, cfg.tpl]);
    let tex = paintCache.key === pkey ? paintCache.tex : null;
    if (!tex) {
      const c = P.paint.build(cfg, dm);
      const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; };
      if (paintCache.tex) Object.values(paintCache.tex).forEach(t => t && t.dispose());
      tex = { map: mk(c.map, true), orm: mk(c.orm), bump: c.bump ? mk(c.bump) : null };
      paintCache = { key: pkey, tex };
    }
    const f = cfg.paint.finish;
    const body = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
      map: tex.map, roughnessMap: tex.orm, metalnessMap: tex.orm, roughness: 1, metalness: 1,
      bumpMap: tex.bump, bumpScale: tex.bump ? .012 : 0,
      clearcoat: f === 'matte' ? 0 : f === 'satin' ? .35 : 1, clearcoatRoughness: f === 'satin' ? .35 : .035,
      iridescence: f === 'pearl' ? .9 : 0, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 700],
      envMapIntensity: 1.1
    }));
    body.castShadow = true; body.receiveShadow = true; body.name = 'body';
    grp.add(body);

    // eyes
    if (cfg.eye.style !== 'none') {
      const er = cfg.eye.size / 25.4 / 2;
      const et = new THREE.CanvasTexture(P.paint.eye(cfg.eye.iris, cfg.eye.style)); et.encoding = THREE.sRGBEncoding;
      const em = new THREE.MeshPhysicalMaterial({ map: et, roughness: .3, clearcoat: 1, clearcoatRoughness: .02 });
      const eg = new THREE.SphereGeometry(er, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      eg.rotateX(Math.PI / 2); // dome faces +z
      // planar uv for iris
      const pa = eg.attributes.position, uv = eg.attributes.uv;
      for (let i = 0; i < pa.count; i++) uv.setXY(i, .5 + pa.getX(i) / er / 2, .5 + pa.getY(i) / er / 2);
      eg.scale(1, 1, cfg.eye.style === '3d' ? .42 : .12);
      for (const side of [1, -1]) {
        const sp = P.geo.sidePoint(cfg, dm, cfg.eye.pos * L, cfg.eye.up, side);
        const m = new THREE.Mesh(eg, em);
        m.position.copy(sp.p).addScaledVector(sp.n, -er * .12);
        m.quaternion.setFromUnitVectors(V3(0, 0, 1), sp.n);
        m.castShadow = true;
        grp.add(m);
      }
    }

    // lip / bill and line tie
    let tieParent = grp, tiePos = V3(L / 2 + .07, 0, 0);
    if (T.lip) {
      const a = cfg.angle * Math.PI / 180, lw = T.lip.w * cfg.lipS * P.dScale(T, L) / P.dScale(T, T.len[1]), ll = T.lip.l * cfg.lipS * Math.pow(L / T.len[1], .7);
      const lg = new THREE.Group();
      if (T.lip.type === 'metal') {
        const x0 = dm.capN * .8;
        lg.position.set(L / 2 - x0, -dm.r0 * .05, 0);
        const root = new THREE.Mesh(lipPlate(lw * .66, .55, .04, lw * .6), steelMat());
        root.position.x = -.45; lg.add(root);
        const bent = new THREE.Group(); bent.position.x = .1; bent.rotation.z = -a; lg.add(bent);
        const pl = new THREE.Mesh(lipPlate(lw, ll, .04, lw * .66), steelMat()); bent.add(pl);
        root.castShadow = pl.castShadow = true;
        tieParent = bent; tiePos = V3(ll * .22, .1, 0);
      } else {
        lg.position.set(L / 2 - .08, -dm.r0 * dm.hS * .38, 0);
        lg.rotation.z = -a;
        const pl = new THREE.Mesh(lipPlate(lw, ll, .07, lw * .8), billMat()); pl.position.x = -.12; lg.add(pl);
        pl.castShadow = true;
        tieParent = lg; tiePos = V3(.14, .1, 0);
      }
      grp.add(lg);
    } else if (T.tie === 'slot') {
      const ta = Math.tan(cfg.angle * Math.PI / 180), x = .3 * (dm.R * dm.hS * 1.12) / ta;
      const [xx, y] = P.geo.deform(cfg, dm, x, dm.rAt(x) * dm.hS, 0);
      tiePos = V3(L / 2 - xx + .02, y + .06, 0);
    } else if (T.tie === 'face') {
      const [x] = P.geo.deform(cfg, dm, 0, dm.r0 * .1, 0);
      tiePos = V3(L / 2 - x + .06, dm.r0 * .1, 0);
    } else if (T.tie === 'cup') {
      tiePos = V3(L / 2 - cfg.angle + .1, 0, 0);
    }
    const tie = wireLoop(.075); tie.position.copy(tiePos); tieParent.add(tie);
    grp.userData.tie = tie;

    // hangers, split rings, trebles
    const s = P.HOOKS[cfg.hw.hook] * Math.pow(L / T.len[1], .25);
    const tg = trebleGeo(s), hm = hookMat(cfg.hw.finish);
    const hooks = [];
    const ringR = .11;
    const mount = (p, tail) => {
      const loop = wireLoop(.07); loop.position.copy(p); grp.add(loop);
      const ring = splitRing(ringR);
      const piv = new THREE.Group(); piv.position.copy(p).add(V3(tail ? -.06 : 0, tail ? 0 : -.06, 0)); grp.add(piv);
      piv.userData.tail = tail; hooks.push(piv);
      if (cfg.noHooks) return { piv };
      ring.position.set(0, -ringR, 0); piv.add(ring);
      const tr = new THREE.Mesh(tg, hm); tr.position.y = -2 * ringR + .02; tr.rotation.y = tail ? Math.PI / 6 : 0; tr.castShadow = true; piv.add(tr);
      return { piv, tr };
    };
    for (const t of T.hangers) {
      const x = t * L;
      mount(V3(L / 2 - x, -dm.rAt(x) * dm.hS - .035, 0), false);
    }
    if (cfg.hw.tail) {
      const m = mount(V3(-L / 2 - .07, 0, 0), true);
      if (cfg.hw.dress !== 'none') { const d = dressing(cfg, s, cfg.hw.dress); d.position.y = -2 * ringR + .02; m.piv.add(d); }
    }
    // at rest in the studio, hooks hang down; tail hook trails back
    hooks.forEach(h => { if (h.userData.tail) h.rotation.z = -Math.PI / 2 + .25; });
    grp.userData = Object.assign(grp.userData, { dm, hooks, body });
    return grp;
  };
  M.dispose = function (grp) {
    grp.traverse(o => {
      if (o.isMesh) {
        if (o.geometry && !Object.values(trebleCache).includes(o.geometry)) o.geometry.dispose();
        if (o.material && !Object.values(mats).includes(o.material)) {
          if (o.material.map && o.name !== 'body') o.material.map.dispose();
          o.material.dispose();
        }
      }
    });
  };
})(window.P);
