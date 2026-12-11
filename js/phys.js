/* Physics-lite swim model. Real forces (buoyancy from the actual body volume, drag, lip/face dive force,
   line pull) set depth and attitude; the side-to-side action is a self-excited (Van der Pol) oscillator whose
   frequency follows a Strouhal-style law (f ~ St * U / width) and whose amplitude, roll and blowout speed are
   tuned per template from builder rules of thumb. It is a plausible predictive model, not CFD. */
(function (P) {
  const F = P.phys = {};
  const RHO = 1025, G = 9.81, FT = .3048, IN = .0254, OZ = .02835;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Cast distance: point-mass flight with gravity, air drag on the plug, and drag from the line it tows.
     Launch speed falls with plug weight for a fixed caster (rod tip speed limit plus arm/rod inertia).
     Flight drag coefficients are per shape (a tail-heavy pencil flies end-on, a metal lip tumbles). */
  const FLY = { darter: .62, bottle: .8, metallip: .95, minnow: .7, pencil: .42, cupped: .66, needle: .46 };
  F.CASTER = { Vt: 56, M: .075, angle: 40, h: 2.4, line: .00028, Cf: .011, T0: .22 };
  F.cast = function (cfg, o) {
    const C = Object.assign({}, F.CASTER, o || {});
    const T = P.T[cfg.tpl], dm = P.geo.dims(cfg), bal = cfg.ballast || 0, lip = cfg.lipS || 1;
    const m = cfg.wt * OZ;
    const Af = Math.PI * dm.R * dm.R * dm.hS * dm.wS * IN * IN;
    let cd = FLY[cfg.tpl] * (1 - .1 * bal);
    if (cfg.tpl === 'pencil') cd *= 1.25 - .5 * cfg.angle / 100;      // more tail weight, cleaner flight
    let CdA = cd * Af;
    if (T.lip) CdA += .9 * T.lip.w * T.lip.l * lip * lip * IN * IN * (T.lip.type === 'metal' ? 1 : .6);
    if (!cfg.blank && cfg.hw.dress !== 'none' && cfg.hw.tail) CdA += (cfg.hw.dress === 'bucktail' ? .1 : .06) * Af;
    const v0 = C.Vt / Math.sqrt(1 + m / C.M), a = C.angle * Math.PI / 180, rho = 1.2, g = 9.81, dt = .004;
    let x = 0, y = C.h, vx = v0 * Math.cos(a), vy = v0 * Math.sin(a), s = 0, t = 0;
    while (y > 0 && t < 12) {
      const v = Math.hypot(vx, vy);
      const Fd = .5 * rho * v * v * (CdA + C.Cf * Math.PI * C.line * s) + C.T0;
      vx -= Fd / m * vx / v * dt; vy -= (g + Fd / m * vy / v) * dt;
      x += vx * dt; y += vy * dt; s += v * dt; t += dt;
    }
    const yd = x * 1.0936;
    return { yd, lo: Math.round(yd * .9 / 5) * 5, hi: Math.round(yd * 1.1 / 5) * 5, v0, mph: v0 * 2.237, time: t };
  };

  F.derive = function (cfg) {
    const T = P.T[cfg.tpl], S = T.swim, dm = P.geo.dims(cfg), vg = P.geo.volume(cfg);
    const L = cfg.len, W = cfg.wt;
    const disp = vg.vol * 16.387 * 1.025 / 28.35; // oz of seawater displaced
    const net = disp - W;
    const aF = T.feat === 'cup' ? cfg.angle / T.angle.def : cfg.angle / T.angle.def;
    const Lr = L / T.len[1], Wr = W / P.defWt(T, L, cfg.girth), Dr = cfg.girth, lip = cfg.lipS || 1;
    const bal = cfg.ballast || 0; // -1 nose .. +1 tail
    const d = { T, S, dm, vol: vg.vol, area: vg.area, disp, net, W, L, R: dm.R, kind: S.kind };
    // geometric areas (m^2)
    d.m = W * OZ; d.V = vg.vol * 1.6387e-5;
    d.Af = Math.PI * dm.R * dm.R * dm.hS * dm.wS * IN * IN;
    d.Ap = L * 2 * dm.R * IN * IN * .8;
    let lipArea = 0;
    if (T.lip) lipArea = T.lip.w * T.lip.l * lip * lip * Math.pow(Lr, 1.4);
    else if (T.feat === 'slot' || T.feat === 'scoop') lipArea = 2 * dm.r0 * dm.r0 * 1.2;
    d.Al = lipArea * IN * IN;
    // dive: Kd = effective dive coefficient x area (in^2), Dmax = depth where the dive force is used up (line angle)
    let Kd = S.dive || 0, Dm = S.dmax || 0;
    const ar = cfg.angle * Math.PI / 180, a0 = T.angle.def * Math.PI / 180;
    if (cfg.tpl === 'darter') { Kd *= Math.pow(aF, .7) * (1 + .15 * -bal); Dm *= Math.pow(aF, .6); }
    else if (cfg.tpl === 'bottle') { Kd *= Math.pow(1 / aF, .6); Dm *= Math.pow(aF, -.8); }
    else if (cfg.tpl === 'metallip') { Dm *= Math.pow((1.02 - Math.sin(ar)) / (1.02 - Math.sin(a0)), .7); Kd *= Math.pow(lip, 2); }
    else if (cfg.tpl === 'minnow') { const r = Math.cos(ar) / Math.cos(a0); Dm *= Math.pow(r, 3) * Math.pow(lip, .8); Kd *= Math.pow(lip, 2) * r; }
    d.Kd = Kd * IN * IN * Math.pow(Lr, 1.2); d.Dmax = Dm * Math.pow(Lr, .5);
    d.CdLip = T.lip ? 1.0 * Math.pow(Math.sin(cfg.angle * Math.PI / 180), 2) + .1 : .5;
    // action constants
    const angEff = cfg.tpl === 'needle' ? Math.pow(T.angle.def / cfg.angle, .4) : cfg.tpl === 'metallip' ? Math.pow(aF, 1.4) : aF;
    d.fK = S.fK ? S.fK * Math.pow(angEff, -.35) * Math.pow(Lr, -.7) * Math.pow(Wr, -.2) * Math.pow(Dr, -.25) * Math.pow(lip, -.3) : 0;
    d.amp = S.amp ? S.amp * Math.pow(angEff, .85) * Math.pow(Lr, -.12) * Math.pow(lip, .5) * Math.pow(Wr, -.12) * (1 + .12 * bal) : 0;
    d.ub = S.ub ? S.ub * Math.pow(angEff, -.9) * Math.pow(Wr, .55) * Math.pow(lip, -.4) * (1 - .12 * bal) : 9;
    d.umin = S.umin ? S.umin * Math.pow(angEff, -.25) * Math.pow(Wr, .2) : 0;
    d.roll = S.roll * Math.pow(Wr, -.7) * Math.pow(Dr, .3) * Math.pow(lip, .3);
    d.mu = S.mu || 1; d.lat = S.lat || 1; d.wander = S.wander || 0; d.pivot = S.pivot || .3;
    // topwater
    const tw = cfg.tpl === 'pencil' ? cfg.angle / 100 : .5;
    d.walk = S.walk ? S.walk * Math.pow(Lr, .3) * (.6 + tw * .7) * Math.pow(Wr, .15) * (1 + .1 * bal) : 0;
    d.cup = cfg.tpl === 'cupped' ? cfg.angle : 0;
    // rest attitude (pitch, + = nose down). Tail weighting stands plugs tail-down.
    const tailBias = cfg.tpl === 'pencil' ? (tw - .3) * 1.6 : bal * .35;
    d.restPitch = net > 0 ? -cl(tailBias * (1 - cl(net / W, 0, .6)) + (cfg.tpl === 'pencil' ? .25 : 0), -.2, 1.2) : -bal * .12;
    // sink / rise rate (ft/s) from net buoyancy vs broadside drag
    const Fn = Math.abs(net) * OZ * G;
    d.vTerm = Math.sqrt(2 * Fn / (RHO * 1.0 * d.Ap)) / FT;
    d.buoy = net > .05 ? 'Floats' : net < -.05 ? 'Sinks' : 'Suspends';
    return d;
  };

  class Sim {
    constructor(cfg) { this.set(cfg); this.reset(); }
    set(cfg) { this.cfg = cfg; this.d = F.derive(cfg); }
    reset() {
      const d = this.d;
      this.t = 0; this.x = .4; this.v = 0; this.yaw = 0; this.yawV = 0; this.lat = 0;
      this.z = d.net > 0 ? -d.R / 12 * .2 : -1.5; this.w = 0;
      this.roll = 0; this.rollV = 0; this.pitch = d.restPitch; this.spin = 0;
      this.noise = 0; this.pulse = 9; this.side = 1; this.walkT = 0; this.cyc = 0; this.ground = 0; this.water = 0;
      this.U = 0; this.events = []; this.status = ''; this.bo = 0; this.act = 0; this.lastPulse = -9;
      this.hist = [];
    }
    // c: {reel, current, style, cadence}
    step(dt, c) {
      const n = Math.max(1, Math.ceil(dt / .002)), h = dt / n;
      for (let i = 0; i < n; i++) this.sub(h, c);
      this.hist.push([this.t, this.yaw, this.z, this.roll]);
      while (this.hist.length && this.hist[0][0] < this.t - 8) this.hist.shift();
    }
    sub(h, c) {
      const d = this.d, k = d.kind;
      this.t += h;
      // retrieve speed (ft/s over ground) from style
      let reel = c.reel, style = c.style;
      const cad = c.cadence || .8;
      this.cyc += h;
      let pulse = 0;
      if (style === 'stopgo') { const ph = this.cyc % 3.4; reel *= ph < 2.3 ? sm(0, .3, ph) : 1 - sm(2.3, 2.55, ph); }
      if (style === 'drift') reel = 0;
      if (style === 'twitch' || style === 'walk' || style === 'pop') {
        if (this.cyc - this.lastPulse >= cad) { this.lastPulse = this.cyc; this.onPulse(); }
        const tp = this.cyc - this.lastPulse;
        pulse = (style === 'pop' ? 2.6 : style === 'walk' ? 2.2 : 2.4) * Math.exp(-tp / .13) * sm(0, .03, tp);
        reel *= style === 'twitch' ? .75 : .35;
      }
      const ground = reel + pulse;
      const U = Math.max(0, ground + (c.current || 0));
      this.U = U; this.ground += ground * h; this.water += U * h;
      const Um = U * FT;
      // ---- vertical (SI) ----
      const Rft = d.R / 12;
      const zc = this.z; // ft, center, negative below surface
      const sub = cl((Rft - zc) / (2 * Rft), 0, 1);
      const Fb = RHO * d.V * G * sub, Fw = d.m * G;
      const q = .5 * RHO * Um * Um;
      const Tn = q * (.35 * d.Af + d.CdLip * d.Al);
      const depth = Math.max(0, -zc);
      const alpha = .12;
      const bo = d.kind === 'sub' ? sm(d.ub, d.ub * 1.3, U) : 0;
      this.bo += (bo - this.bo) * Math.min(1, h * 3);
      const Fd = k === 'sub' ? q * d.Kd * (1 - .85 * this.bo) : 0;
      const Fdz = Fd * (1 - depth / Math.max(.2, d.Dmax));
      const Fl = Tn * Math.sin(alpha) + q * d.Ap * (k === 'sub' ? .05 : .03);
      const w = this.w;
      const Fv = -.5 * RHO * 1.1 * d.Ap * Math.abs(w) * w;
      const madd = d.m + RHO * d.V * (.3 + .7 * sub);
      let az = (Fb - Fw - Fdz + Fl + Fv) / madd;
      this.w += az * h;
      this.z += this.w * h / FT;
      if (this.z > Rft * 1.2) { this.z = Rft * 1.2; this.w = Math.min(0, this.w); }
      if (this.z < -6.6) { this.z = -6.6; this.w = Math.max(0, this.w); }
      const atSurf = this.z > -Rft * 1.3;

      // ---- yaw / action ----
      if (k === 'sub') {
        const act = sm(d.umin * .6, d.umin * 1.7, U);
        this.act = act;
        const f = cl(d.fK * U * (1 + .25 * this.bo), .06, 9);
        const mu = d.mu;
        const Tn2 = 2 * Math.PI + 1.61 * mu * mu / (mu + 1.5);
        const om = 2 * Math.PI * f * Tn2 / (2 * Math.PI);
        const muE = mu * act * (1 + this.bo) - (1 - act) * 2.2;
        // filtered noise (Ornstein-Uhlenbeck), wander drives irregular darting
        this.noise += (-this.noise / .5) * h + Math.sqrt(2 * h / .5) * gauss();
        const nz = (d.wander + this.bo * 1.5) * this.noise;
        const ax = muE * om * (1 - this.x * this.x) * this.v - om * om * this.x + om * om * nz * .6;
        this.v += ax * h; this.x += this.v * h;
        if (!isFinite(this.x) || Math.abs(this.x) > 3.5) { this.x = cl(this.x || .3, -2.5, 2.5); this.v = 0; }
        const A = d.amp * Math.PI / 180 * (1 + .1 * cl(U - 1.2, -1, 2)) * (1 + .6 * this.bo);
        const yawT = A * this.x / 2;
        this.yaw += (yawT - this.yaw) * Math.min(1, h * 40);
        // lateral travel
        this.lat += (U * Math.sin(this.yaw) * d.lat * .35 - this.lat * (.9 + .3 * U)) * h;
        // roll: leads yaw (body rolls into the swing), plus blowout spin
        const vN = this.v / Math.max(om, .5);
        let rollT = cl(d.roll * A * 1.3 * vN / 2, -1.2, 1.2);
        this.spin += this.bo * this.bo * U * 7 * h;
        const wr = Math.max(14, om * 1.7);
        this.rollV += (wr * wr * (rollT - this.roll) - 2 * .55 * wr * this.rollV) * h; this.roll += this.rollV * h;
        // pitch
        const swimP = cl(.04 + .3 * Fdz / (Fd + Fw * .5 + 1e-4) + .14 * (d.Dmax > .3 ? 1 : 0) * sm(0, 1.5, U) * (1 - depth / Math.max(.3, d.Dmax)), -.1, .5);
        const pT = d.restPitch * (1 - sm(0, 1, U)) + swimP * sm(0, 1, U) - this.bo * .15 + (atSurf && U > .5 ? -.05 : 0);
        this.pitch += (pT - this.pitch) * Math.min(1, h * 4);
        // events: surface wake / bubbles
        if (atSurf && U > .4 && Math.random() < h * (6 + U * 8)) this.events.push({ type: 'wake', s: U });
        if (this.bo > .4 && Math.random() < h * 12) this.events.push({ type: 'bubbles', n: 3 });
        this.status = U < .05 ? (d.net > 0 ? 'Resting on the surface' : 'Sinking') :
          this.bo > .5 ? 'Blowing out: slow down or reduce angle' :
            act < .3 ? 'Too slow to swim: speed up' :
              atSurf ? 'Waking on the surface' : 'Swimming';
      } else {
        // topwater: walk-the-dog or pop
        this.act = 1;
        let yawT;
        if (k === 'walk') {
          this.walkT *= Math.exp(-h / .9);
          yawT = this.side * d.walk * Math.PI / 180 * this.walkT;
          if (c.style !== 'walk') yawT = Math.sin(this.t * (2 + U)) * .08 * sm(.3, 1, U);
        } else {
          this.walkT *= Math.exp(-h / .5);
          yawT = this.side * .2 * this.walkT;
          if (c.style !== 'pop' && U > .6 && Math.random() < h * 2.5) this.events.push({ type: 'chug', s: U * .5 });
        }
        const wy = 9, zt = .38;
        this.yawV += (wy * wy * (yawT - this.yaw) - 2 * zt * wy * this.yawV) * h; this.yaw += this.yawV * h;
        this.lat += (U * Math.sin(this.yaw) * .5 - this.lat * .9) * h;
        const rollT = -this.yawV * .04 * d.roll;
        this.rollV += (100 * (rollT - this.roll) - 10 * this.rollV) * h; this.roll += this.rollV * h;
        const pT = d.restPitch * (1 - sm(0, 1.6, U)) + (k === 'pop' ? .35 * Math.exp(-(this.cyc - this.lastPulse) / .25) * (c.style === 'pop' ? 1 : 0) : 0);
        this.pitch += (pT - this.pitch) * Math.min(1, h * 6);
        this.status = U < .05 ? 'Resting tail-down' : k === 'walk' ? (c.style === 'walk' ? 'Walking the dog' : 'Skating') : (c.style === 'pop' ? 'Popping' : 'Chugging');
        if (d.net < 0 && !atSurf) this.status = 'Sinking';
      }
    }
    onPulse() {
      const d = this.d;
      if (d.kind === 'walk') { this.side *= -1; this.walkT = 1; this.events.push({ type: 'splash', s: .7 + d.walk / 80 }); }
      else if (d.kind === 'pop') { this.side = Math.random() < .5 ? -1 : 1; this.walkT = 1; this.events.push({ type: 'pop', s: .5 + d.cup * 3 }); }
      else { this.v += (Math.random() < .5 ? -1 : 1) * 6; this.events.push({ type: 'bubbles', n: 4 }); }
    }
  }
  F.Sim = Sim;
  let spare = null;
  function gauss() { if (spare !== null) { const s = spare; spare = null; return s; } let u, v, s; do { u = Math.random() * 2 - 1; v = Math.random() * 2 - 1; s = u * u + v * v; } while (s >= 1 || !s); const m = Math.sqrt(-2 * Math.log(s) / s); spare = v * m; return u * m; }

  // Measure the steady action at a given speed by running the model offline.
  F.measure = function (cfg, reel, style) {
    const s = new Sim(cfg);
    const kind = s.d.kind;
    style = style || (kind === 'walk' ? 'walk' : kind === 'pop' ? 'pop' : 'steady');
    const c = { reel, current: 0, style, cadence: .8 };
    const dt = 1 / 500;
    if (s.d.net < 0) s.z = -1; else for (let i = 0; i < 4 * 500; i++) s.sub(dt, c);
    let zs = 0, n = 0, yMax = 0, rMax = 0, cross = 0, prev = s.yaw, bo = 0;
    for (let i = 0; i < 6 * 500; i++) {
      s.sub(dt, c);
      zs += s.z; n++; yMax = Math.max(yMax, Math.abs(s.yaw)); rMax = Math.max(rMax, Math.abs(s.roll)); bo = Math.max(bo, s.bo);
      if ((prev < 0) !== (s.yaw < 0)) cross++; prev = s.yaw;
    }
    return { depth: -zs / n, yaw: yMax * 180 / Math.PI, roll: rMax * 180 / Math.PI, hz: cross / 2 / 6, bo, tail: Math.sin(yMax) * cfg.len * (1 - s.d.pivot) };
  };
  F.sweep = function (cfg) {
    const out = [];
    for (let u = .25; u <= 4.01; u += .25) out.push(Object.assign({ u }, F.measure(cfg, u)));
    return out;
  };

  // Build sheet: printing, ballast, hanger positions.
  F.buildSheet = function (cfg) {
    const d = F.derive(cfg), T = d.T, dm = d.dm;
    const volCc = d.vol * 16.387, areaCm2 = d.area * 6.4516;
    const target = cfg.wt * 28.35; // g
    const hw = 3.5 + (T.hangers.length + (cfg.hw.tail ? 1 : 0)) * (P.HOOKS[cfg.hw.hook] * 2.2 + .6) + (T.lip ? T.lip.w * T.lip.l * 2.2 : 0) + (cfg.hw.dress !== 'none' ? 1.2 : 0);
    const shell = areaCm2 * .16 * 1.07; // 1.6 mm ASA walls
    const epoxy = areaCm2 * .025 * 1.15 + 1.5; // topcoat and paint
    const coreVol = Math.max(0, volCc - areaCm2 * .16);
    let infill = .15;
    let ballast = target - hw - shell - epoxy - coreVol * 1.07 * infill;
    const ballastPos = cfg.tpl === 'pencil' ? .72 : cfg.tpl === 'needle' ? .78 : .5 + .14 * (cfg.ballast || 0);
    const xc = ballastPos * dm.L;
    const rb = Math.min(.42 * dm.rAt(xc) * Math.min(dm.hS, dm.wS), .24);
    const vb = Math.max(0, ballast) / 7.0; // lead shot + epoxy ~7 g/cc
    let lc = vb / 16.387 / (Math.PI * rb * rb);
    lc = Math.max(.25, Math.min(lc, .45 * dm.L));
    const x0 = Math.max(.15 * dm.L, xc - lc / 2), x1 = Math.min(.92 * dm.L, xc + lc / 2);
    return {
      d, volCc, areaCm2, target, hw, shell, epoxy, infill, ballast, core: coreVol * 1.07 * infill, rb, chamber: ballast > 1 ? { x0, x1, r: rb } : null,
      hangers: T.hangers.map(t => t * dm.L), wire: dm.L + 2.5
    };
  };
})(window.P);
