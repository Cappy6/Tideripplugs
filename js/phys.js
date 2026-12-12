/* Swim model.
   Vertical: buoyancy from the real body volume, weight, lip/face dive force, line lift and drag.
   Side to side: the plug is a rigid body towed from its line tie. Its mass, centre of gravity and yaw inertia come
   from the shell, ballast, hooks and lip; the water it has to move with it (added mass) comes from slender-body
   theory on the actual profile. Moments acting on it: line pull at the tie (restoring), drag of the lip and of the
   hooks and dressing, the slender-body (Munk) moment and tail shedding term, and crossflow drag on every section.
   The wobble is excited by vortex shedding off the lip or face, modelled with a wake oscillator (Facchinetti,
   de Langre and Biolley 2004) at the Strouhal frequency St*U/width and coupled to the body's yaw acceleration.
   Roll comes from that side force acting below the roll axis against the righting moment of the hooks.
   One shedding strength per shape (swim.cl) and the low-speed and blowout limits are calibrated, not derived. */
(function (P) {
  const F = P.phys = {};
  F.KS = .15; F.AC = 4; F.JW = 2; F.JZ = .3; F.JG = 1;
  const RHO = 1025, G = 9.81, FT = .3048, IN = .0254, OZ = .02835;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Cast distance: point-mass flight with gravity, air drag on the plug, and drag from the line it tows.
     Launch speed falls with plug weight for a fixed caster (rod tip speed limit plus arm/rod inertia).
     Flight drag coefficients are per shape (a tail-heavy pencil flies end-on, a metal lip tumbles). */
  const FLY = { darter: .62, bottle: .8, metallip: .95, minnow: .7, pencil: .42, cupped: .66, needle: .46, glide: .78 };
  F.CASTER = { Vt: 56, M: .075, angle: 40, h: 2.4, line: .00028, Cf: .011, T0: .22 };
  F.BOAT = { Vt: 44, M: .05, angle: 36, h: 1.9 };
  F.cast = function (cfg, o) {
    const C = Object.assign({}, F.CASTER, o || {});
    const T = P.T[cfg.tpl], dm = P.geo.dims(cfg), bal = cfg.ballast || 0, lip = cfg.lipS || 1;
    const m = cfg.wt * OZ;
    const Af = Math.PI * dm.R * dm.R * dm.hS * dm.wS * IN * IN;
    // a sliding weight runs to the tail on the cast, so the plug flies tail first and steadier; a jointed body flutters
    const ws = P.wsys(cfg), rg = P.rig(cfg);
    let cd = FLY[P.base(cfg.tpl)] * (1 - .1 * (ws === 'slide' ? 1 : bal)) * (ws === 'slide' ? .93 : 1) * (T.joint === 'opt' && P.jointed(cfg) ? 1.08 : 1);
    if (P.base(cfg.tpl) === 'pencil') cd *= 1.25 - .5 * cfg.angle / 100;      // more tail weight, cleaner flight
    let CdA = cd * Af;
    if (T.lip) CdA += .9 * T.lip.w * T.lip.l * lip * lip * IN * IN * (T.lip.type === 'metal' ? 1 : .6);
    if (!cfg.blank && rg.dress !== 'none') CdA += (rg.dress === 'bucktail' ? .1 : .06) * Af;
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
    // a sliding weight rolls forward and parks there on the retrieve
    const bal = (cfg.ballast || 0) - (P.wsys(cfg) === 'slide' ? .5 : 0); // -1 nose .. +1 tail
    const rg = P.rig(cfg), fn = P.fine(cfg);
    const k0 = S.kind;
    const d = { T, S, dm, vol: vg.vol, area: vg.area, disp, net, W, L, R: dm.R, kind: S.kind };
    // geometric areas (m^2)
    d.m = W * OZ; d.V = vg.vol * 1.6387e-5;
    d.Af = Math.PI * dm.R * dm.R * dm.hS * dm.wS * IN * IN;
    d.Ap = L * 2 * dm.R * IN * IN * .8;
    let lipArea = 0;
    if (T.lip) lipArea = T.lip.w * T.lip.l * lip * lip * Math.pow(Lr, 1.4);
    else if (T.feat === 'slot' || T.feat === 'scoop') lipArea = 2 * dm.r0 * dm.r0 * 1.2 * Math.sqrt(fn.dish); // a deeper hollow grabs more water
    d.Al = lipArea * IN * IN;
    // dive: Kd = effective dive coefficient x area (in^2), Dmax = depth where the dive force is used up (line angle)
    let Kd = (S.dive || 0) * (T.feat === 'slot' || T.feat === 'scoop' ? Math.pow(fn.dish, .4) : 1), Dm = S.dmax || 0;
    const ar = cfg.angle * Math.PI / 180, a0 = T.angle.def * Math.PI / 180;
    if (P.base(cfg.tpl) === 'darter') { Kd *= Math.pow(aF, .7) * (1 + .15 * -bal); Dm *= Math.pow(aF, .6); }
    else if (P.base(cfg.tpl) === 'bottle') { Kd *= Math.pow(1 / aF, .6); Dm *= Math.pow(aF, -.8); }
    else if (P.base(cfg.tpl) === 'metallip') { Dm *= Math.pow((1.02 - Math.sin(ar)) / (1.02 - Math.sin(a0)), .7); Kd *= Math.pow(lip, 2); }
    else if (P.base(cfg.tpl) === 'minnow') { const r = Math.cos(ar) / Math.cos(a0); Dm *= Math.pow(r, 3) * Math.pow(lip, .8); Kd *= Math.pow(lip, 2) * r; }
    d.Kd = Kd * IN * IN * Math.pow(Lr, 1.2); d.Dmax = Dm * Math.pow(Lr, .5);
    d.CdLip = T.lip ? 1.0 * Math.pow(Math.sin(cfg.angle * Math.PI / 180), 2) + .1 : .5;
    // ---- rigid body for the side-to-side action (SI, x measured forward from the centre of gravity) ----
    {
      const pts = dm.pts, Lm = L * IN, hk = (P.HOOKS[cfg.hw.hook] || 1.3);
      const blank = !!cfg.blank;
      const mHook = blank ? 0 : (hk * 2.2 + .6) * 1e-3 * (rg.single ? .45 : 1), mLip = T.lip ? T.lip.w * T.lip.l * lip * lip * 2.2e-3 : 0;
      const hookX = T.hangers.map(t => t * Lm).concat(rg.tailHook ? [Lm + .01] : []);
      const mHw = .0035 + hookX.length * mHook + mLip;
      const ballPos = (P.base(cfg.tpl) === 'pencil' ? .72 : P.base(cfg.tpl) === 'needle' ? .78 : .5 + .14 * bal) * Lm;
      // shell and core follow the section area; whatever weight is left is the ballast slug
      const seg = [];
      let vSum = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const x0 = pts[i].x * IN, x1 = pts[i + 1].x * IN, r = (pts[i].r + pts[i + 1].r) / 2 * IN, dx = x1 - x0;
        if (dx <= 0) continue;
        seg.push({ x: (x0 + x1) / 2, r, dx }); vSum += r * r * dx;
      }
      const areaM2 = vg.area * IN * IN, volM3 = d.V;
      const mShell = Math.min(d.m * .8, areaM2 * .0016 * 1070 + (volM3 - areaM2 * .0016) * 1070 * .15 + areaM2 * .3);
      const mBall = Math.max(0, d.m - mHw - mShell), mBody = d.m - mHw - mBall;
      let mx = mBall * ballPos + mLip * 0, Iz0 = 0;
      for (const sg of seg) mx += mBody * sg.r * sg.r * sg.dx / vSum * sg.x;
      for (const hx of hookX) mx += mHook * hx;
      const xcg = mx / d.m;                              // from the nose
      for (const sg of seg) Iz0 += mBody * sg.r * sg.r * sg.dx / vSum * (sg.x - xcg) ** 2;
      Iz0 += mBall * (ballPos - xcg) ** 2 + mLip * xcg * xcg;
      for (const hx of hookX) Iz0 += mHook * (hx - xcg) ** 2;
      // strips: x forward from CG, w = side-on width, ma = added mass per metre for sideways motion
      // about 28 strips along the body is plenty for the crossflow sums
      const strips = [], grp = Math.max(1, Math.round(seg.length / 28));
      for (let i = 0; i < seg.length; i += grp) {
        let dx = 0, xs = 0, ws = 0, ms = 0;
        for (const sg of seg.slice(i, i + grp)) { dx += sg.dx; xs += sg.x * sg.dx; ws += 2 * sg.r * dm.hS * sg.dx; ms += RHO * Math.PI * (sg.r * dm.hS) ** 2 * sg.dx; }
        strips.push({ x: xcg - xs / dx, w: ws / dx, ma: ms / dx, dx });
      }
      // jointed body: the rear section swings on its hinge, so it resists the front section's yaw only about half as much
      if (P.jointed(cfg)) {
        const ja = P.jointAt(cfg), xj = xcg - ja * Lm;
        for (const st of strips) if (st.x < xj) { st.w *= .5; st.ma *= .5; }
        d.joint = { xj, lr: (1 - ja) * Lm, at: ja, jw: T.jw || 1, jg: T.jg || 1 };
      }
      let mA = 0, IA = 0;
      for (const st of strips) { mA += st.ma * st.dx; IA += st.ma * st.dx * st.x * st.x; }
      const rN = pts[0].r * IN * dm.hS, rT = pts[pts.length - 1].r * IN * dm.hS;
      // hooks and tail dressing: drag areas (m^2) and where they sit
      const hA = 1.1e-4 * hk * hk, dA = rg.dress === 'bucktail' ? 2.2 : rg.dress === 'feather' ? 1.2 : 0;
      const hooks = blank ? [] : hookX.map(hx => ({ x: xcg - hx, cda: hA * (rg.single ? .5 : 1) }));
      if (!blank && dA) hooks.push({ x: xcg - Lm - .01, cda: hA * dA });
      // lip or face: width that sets the shedding frequency, and how far below the roll axis its force acts
      let wS = 2 * dm.r0 * IN * dm.wS, zl = .35 * dm.r0 * IN * dm.hS;
      if (T.lip) { wS = T.lip.w * lip * Math.pow(Lr, .7) * IN; zl = (dm.r0 * dm.hS + .5 * T.lip.l * lip * Math.sin(ar)) * IN; }
      if (!T.lip && !T.feat) { wS = 2 * dm.R * IN * dm.wS; zl = 0; }
      const tieK = T.tie === 'slot' ? fn.tie : 0; zl *= 1 + .8 * Math.max(0, tieK);
      // righting arm: hooks and rings hang below the centreline
      const zg = (hookX.length * mHook * (dm.R * dm.hS * IN + .03) + mLip * zl) / d.m + .0006;
      const Ix = .5 * d.m * (dm.R * IN) ** 2 * (dm.hS * dm.hS + dm.wS * dm.wS) / 2 + hookX.length * mHook * (dm.R * IN + .03) ** 2 + RHO * d.V * (dm.R * IN) ** 2 * .08;
      d.rb = { xcg, a: xcg, Iz: Iz0 + IA, My: d.m + mA, Iz0, IA, mA, strips, hooks, rN, rT, xN: xcg, xT: xcg - Lm, maN: RHO * Math.PI * rN * rN, maT: RHO * Math.PI * rT * rT,
        wS, zl, zg, Ix, mBall, cl: (S.cl || 0) * (1 + .3 * tieK) * (T.lip ? Math.sin(ar) / Math.sin(a0) : (T.feat === 'slot' || T.feat === 'scoop') ? Math.pow(P.base(cfg.tpl) === 'bottle' ? 1 / aF : aF, .8) : 1), St: S.St || .16, line: 18 };
      d.pivot = xcg / Lm;
    }
    // action constants
    const angEff = P.base(cfg.tpl) === 'needle' ? Math.pow(T.angle.def / cfg.angle, .4) : P.base(cfg.tpl) === 'metallip' ? Math.pow(aF, 1.4) : aF;
    d.fK = S.fK ? S.fK * Math.pow(angEff, -.35) * Math.pow(Lr, -.7) * Math.pow(Wr, -.2) * Math.pow(Dr, -.25) * Math.pow(lip, -.3) : 0;
    d.amp = S.amp ? S.amp * Math.pow(angEff, .85) * Math.pow(Lr, -.12) * Math.pow(lip, .5) * Math.pow(Wr, -.12) * (1 + .12 * bal) : 0;
    d.ub = S.ub ? S.ub * Math.pow(angEff, -.9) * Math.pow(Wr, .55) * Math.pow(lip, -.4) * (1 - .12 * bal) : 9;
    d.umin = S.umin ? S.umin * Math.pow(angEff, -.25) * Math.pow(Wr, .2) : 0;
    d.roll = S.roll * Math.pow(Wr, -.7) * Math.pow(Dr, .3) * Math.pow(lip, .3); d.rollK = S.rollK || 1;
    d.mu = S.mu || 1; d.lat = S.lat || 1; d.wander = S.wander || 0; if (k0 !== 'sub') d.pivot = S.pivot || .3;
    // topwater
    const tw = P.base(cfg.tpl) === 'pencil' ? cfg.angle / 100 : .5;
    d.walk = S.walk ? S.walk * Math.pow(Lr, .3) * (.6 + tw * .7) * Math.pow(Wr, .15) * (1 + .1 * bal) : 0;
    d.glide = !!S.glide; if (d.glide) d.walk *= 1 - (cfg.angle - 50) / 100 * 1.5;
    d.cup = P.base(cfg.tpl) === 'cupped' ? cfg.angle : 0;
    // rest attitude (pitch, + = nose down). Tail weighting stands plugs tail-down.
    const tailBias = P.base(cfg.tpl) === 'pencil' ? (tw - .3) * 1.6 : bal * .35;
    d.restPitch = net > 0 ? -cl(tailBias * (1 - cl(net / W, 0, .6)) + (P.base(cfg.tpl) === 'pencil' ? .25 : 0), -.2, 1.2) : -bal * .12;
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
      this.t = 0; this.x = .4; this.v = 0; this.yaw = 0; this.yawV = 0; this.yawA = 0; this.lat = 0; this.latV = 0; this.q = .1; this.qV = 0; this.jr = 0; this.phi = 0; this.phiV = 0; this.sx = 0; this.pitchV = 0;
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
      // each rod snap lunges the plug ahead of the steady pace, then it settles back
      this.sx += (pulse * (k === 'pop' ? .9 : .7) - this.sx / .7) * h;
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
      // a sinking glide bait is held up by the line, more the deeper it runs below the rod tip
      let Fl = Tn * Math.sin(alpha) + q * d.Ap * (k === 'sub' ? .05 : .03) ; if (d.glide) Fl *= depth;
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
        // --- wake oscillator: vortex shedding off the lip or face ---
        const B = d.rb, qd = .5 * RHO * Um * Um;
        const om = 2 * Math.PI * B.St * Math.max(Um, .02) / B.wS;
        const xl = B.a;
        const qA = -.3 * om * (this.q * this.q - 1) * this.qV - om * om * this.q + F.AC * xl * this.yawA / B.wS;
        this.qV += qA * h; this.q += this.qV * h;
        if (!isFinite(this.q) || Math.abs(this.q) > 6) { this.q = cl(this.q || .1, -4, 4); this.qV = 0; }
        this.noise += (-this.noise / .5) * h + Math.sqrt(2 * h / .5) * gauss();
        // --- forces and moments on the body (yaw about the centre of gravity, + = nose to the left) ---
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), r = this.yawV, vy = this.latV;
        const Ua = Um * cy + vy * sy;
        let Fn = 0, Mz = 0, sMa = 0;
        for (const st of B.strips) {
          const vn = vy * cy - Um * sy + r * st.x;
          const f = -.5 * RHO * 1.1 * st.w * st.dx * Math.abs(vn) * vn;   // crossflow drag
          Fn += f; Mz += f * st.x; sMa += st.ma * vn * st.dx;
        }
        const vnN = vy * cy - Um * sy + r * B.xN, vnT = vy * cy - Um * sy + r * B.xT;
        // slender-body terms: Munk moment, and momentum shed at the tail (acts like a small fin)
        const kS = F.KS;
        Mz += kS * Ua * (B.xN * B.maN * vnN - B.xT * B.maT * vnT - sMa);
        Fn += kS * Ua * (B.maN * vnN - B.maT * vnT);
        // drag of lip/face, body and hooks; the line carries the total at the tie
        const Dlip = qd * d.CdLip * d.Al, Dbody = qd * .35 * d.Af;
        let Dh = 0, Mh = 0;
        for (const hk of B.hooks) { const dd = qd * hk.cda; Dh += dd; Mh += dd * hk.x * sy; }
        const Tl = Dlip + Dbody + Dh;
        const yt = this.lat * FT + B.a * sy;
        // lip pressure acts along the body axis (normal to the lip), so it has no yaw arm; the line does
        Mz += -Tl * B.a * (sy + cy * yt / B.line) + Mh;
        // shedding force at the lip, and slow turbulence that makes a loose plug wander
        const gate = act * (1 + this.bo);
        const Fs = qd * d.Al * B.cl * this.q / 2 * gate * cy * cy;
        Mz += Fs * xl + d.wander * qd * d.Af * B.a * .15 * this.noise * (1 + 1.5 * this.bo);
        const Fy = (Fn + Fs) * cy - Tl * yt / B.line - .5 * RHO * 1.0 * d.Ap * .15 * Math.abs(vy) * vy;
        this.yawA = Mz / B.Iz;
        this.yawV += this.yawA * h; this.yaw += this.yawV * h;
        if (!isFinite(this.yaw) || Math.abs(this.yaw) > 1.45) { this.yaw = cl(this.yaw || 0, -1.45, 1.45); this.yawV *= -.3; }
        this.latV += Fy / B.My * h; this.lat += this.latV * h / FT;
        if (!isFinite(this.lat) || Math.abs(this.lat) > 4) { this.lat = cl(this.lat || 0, -4, 4); this.latV = 0; }
        // roll: side force acts below the axis, hooks right the plug, water damps it
        this.spin += this.bo * this.bo * U * 7 * h;
        const Mr = -(Fs + .35 * Fn) * B.zl * d.rollK - d.m * G * B.zg * Math.sin(this.roll) - (2 * .28 * Math.sqrt(d.m * G * B.zg * B.Ix) + qd * d.Ap * .0004) * this.rollV;
        this.rollV += Mr / B.Ix * h; this.roll += this.rollV * h;
        if (!isFinite(this.roll) || Math.abs(this.roll) > 1.3) { this.roll = cl(this.roll || 0, -1.3, 1.3); this.rollV = 0; }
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
          this.walkT *= Math.exp(-h / (d.glide ? 1.3 : .9));
          yawT = this.side * d.walk * Math.PI / 180 * this.walkT;
          if (c.style !== 'walk') yawT = d.glide ? Math.sin(this.t * (1.3 + .9 * U)) * d.walk / 40 * .3 * sm(.2, .9, U) : Math.sin(this.t * (2 + U)) * .08 * sm(.3, 1, U);
        } else {
          this.walkT *= Math.exp(-h / .5);
          yawT = this.side * .2 * this.walkT;
          if (c.style !== 'pop' && U > .6 && Math.random() < h * 2.5) { this.events.push({ type: 'chug', s: U * .5 }); this.pitchV += .9; this.w -= .07; this.rollV += (Math.random() - .5) * 2; this.walkT = .5; this.side = -this.side; }
        }
        const wy = d.glide ? 5 : 9, zt = d.glide ? .5 : .38;
        this.yawV += (wy * wy * (yawT - this.yaw) - 2 * zt * wy * this.yawV) * h; this.yaw += this.yawV * h;
        this.lat += (U * Math.sin(this.yaw) * (d.glide ? 2 : .5) - this.lat * (d.glide ? .6 : .9)) * h;
        const rollT = -this.yawV * .04 * d.roll;
        this.rollV += (100 * (rollT - this.roll) - 10 * this.rollV) * h; this.roll += this.rollV * h;
        // pitch is sprung by buoyancy: a snap buries the face, then the plug rocks back to its tail-down rest
        const pT = d.restPitch * (1 - sm(0, 1.6, reel + (c.current || 0)));
        const wp = d.glide ? 4 : 6.5, zp = d.glide ? .6 : .22;
        this.pitchV += (wp * wp * (pT - this.pitch) - 2 * zp * wp * this.pitchV) * h; this.pitch += this.pitchV * h;
        this.pitch = cl(this.pitch, -1.4, .7);
        this.status = U < .05 ? 'Resting tail-down' : k === 'walk' ? (c.style === 'walk' ? 'Walking the dog' : 'Skating') : (c.style === 'pop' ? 'Popping' : 'Chugging');
        if (d.glide) this.status = U < .05 ? (d.net < 0 ? 'Sinking slowly' : 'Resting') : c.style === 'walk' ? 'Gliding side to side' : 'Swimming a wide S';
        else if (d.net < 0 && !atSurf) this.status = 'Sinking';
      }
      // jointed body: the rear section trails behind its hinge like a trailer, up to the joint's stop
      if (d.joint) {
        const J = d.joint, vl = (k === 'sub' ? this.latV : 0) + J.xj * Math.cos(this.yaw) * this.yawV;
        // flow straightens it, the hinge drags it sideways, and its own inertia makes it whip (F.JW, F.JZ calibrated)
        const Ue = Math.max(Um, .12), wn = F.JW * J.jw * Ue / (J.lr * .5);
        this.phiV += (wn * wn * (vl * Math.cos(this.phi) / Ue - Math.sin(this.phi) + F.JG * J.jg * Math.sin(this.yaw)) - 2 * F.JZ * wn * this.phiV) * h;
        this.phi += this.phiV * h;
        const jr = cl(this.phi - this.yaw, -.6, .6);
        if (jr !== this.phi - this.yaw) { this.phi = this.yaw + jr; this.phiV = this.yawV; }
        this.jr = jr;
      }
    }
    onPulse() {
      const d = this.d;
      if (d.kind === 'walk') { this.side *= -1; this.walkT = 1; this.pitchV += d.glide ? .5 : 1.3; if (!d.glide) { this.w -= .1; this.rollV += this.side * 3; } this.events.push(d.glide ? { type: 'bubbles', n: 3 } : { type: 'splash', s: .7 + d.walk / 80 }); }
      else if (d.kind === 'pop') { this.side = Math.random() < .5 ? -1 : 1; this.walkT = 1; this.pitchV += 2.4 + d.cup * 4; this.w -= .2 + d.cup * .4; this.rollV += this.side * 2.5; this.events.push({ type: 'pop', s: .5 + d.cup * 3 }); }
      else { this.yawV += (Math.random() < .5 ? -1 : 1) * 2.5; this.events.push({ type: 'bubbles', n: 4 }); }
    }
  }
  F.Sim = Sim;
  let spare = null;
  function gauss() { if (spare !== null) { const s = spare; spare = null; return s; } let u, v, s; do { u = Math.random() * 2 - 1; v = Math.random() * 2 - 1; s = u * u + v * v; } while (s >= 1 || !s); const m = Math.sqrt(-2 * Math.log(s) / s); spare = v * m; return u * m; }

  // Measure the steady action at a given speed by running the model offline.
  const memo = new Map();
  F.measure = function (cfg, reel, style) {
    const key = JSON.stringify([cfg.tpl, cfg.len, cfg.girth, cfg.wt, cfg.angle, cfg.lipS, cfg.ballast, cfg.fine, cfg.hw, cfg.wsys, cfg.joint, cfg.blank, reel, style, F.KS, F.AC, F.JW, F.JG]);
    if (memo.has(key)) return memo.get(key);
    const out = measure0(cfg, reel, style);
    if (memo.size > 400) memo.clear();
    memo.set(key, out); return out;
  };
  function measure0(cfg, reel, style) {
    const s = new Sim(cfg);
    const kind = s.d.kind;
    style = style || (kind === 'walk' ? 'walk' : kind === 'pop' ? 'pop' : 'steady');
    const c = { reel, current: 0, style, cadence: .8 };
    const dt = 1 / 500;
    const sink = s.d.net < 0, win = sink ? 6 : 4;
    if (sink) s.z = -1; else for (let i = 0; i < 3 * 500; i++) s.sub(dt, c);
    let zs = 0, n = 0, yMax = 0, rMax = 0, cross = 0, prev = s.yaw, bo = 0, tMax = 0;
    for (let i = 0; i < win * 500; i++) {
      s.sub(dt, c);
      zs += s.z; n++; yMax = Math.max(yMax, Math.abs(s.yaw)); rMax = Math.max(rMax, Math.abs(s.roll)); bo = Math.max(bo, s.bo);
      if ((prev < 0) !== (s.yaw < 0)) cross++; prev = s.yaw;
      if (s.d.joint) tMax = Math.max(tMax, Math.abs(s.d.joint.xj * Math.sin(s.yaw) - s.d.joint.lr * Math.sin(s.phi)) / IN);
    }
    return { depth: -zs / n, yaw: yMax * 180 / Math.PI, roll: rMax * 180 / Math.PI, hz: cross / 2 / win, bo, tail: s.d.joint ? tMax : Math.sin(yMax) * cfg.len * (1 - s.d.pivot) };
  }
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
    const rg = P.rig(cfg), ws = P.wsys(cfg), jt = P.jointed(cfg) ? P.jointAt(cfg) : 0;
    const hw = 3.5 + rg.n * (P.HOOKS[cfg.hw.hook] * 2.2 + .6) * (rg.single ? .45 : 1) + (T.lip ? T.lip.w * T.lip.l * 2.2 : 0) + (rg.dress !== 'none' ? 1.2 : 0) + (jt ? 2 : 0);
    const shell = areaCm2 * .16 * 1.07; // 1.6 mm ASA walls
    const epoxy = areaCm2 * .025 * 1.15 + 1.5; // topcoat and paint
    const coreVol = Math.max(0, volCc - areaCm2 * .16);
    let infill = .15;
    let ballast = target - hw - shell - epoxy - coreVol * 1.07 * infill;
    // light plugs: thinner walls and less infill leave room for ballast
    let light = false;
    if (ballast < 3) { light = true; infill = .08; ballast = target - hw - shell * .75 - epoxy - coreVol * 1.07 * infill; }
    let ballastPos = P.base(cfg.tpl) === 'pencil' ? .72 : P.base(cfg.tpl) === 'needle' ? .78 : .5 + .14 * (cfg.ballast || 0);
    if (ws === 'slide') ballastPos = .6;
    if (jt) ballastPos = Math.min(ballastPos, jt - .16);
    const xc = ballastPos * dm.L;
    const rb = Math.min(.42 * dm.rAt(xc) * Math.min(dm.hS, dm.wS), .24);
    const vb = Math.max(0, ballast) / 7.0; // lead shot + epoxy ~7 g/cc
    let lc = vb / 16.387 / (Math.PI * rb * rb);
    lc = Math.max(.25, Math.min(lc, .45 * dm.L));
    if (ws === 'slide') lc = Math.max(lc, .3 * dm.L); // track for the weight to travel
    const x0 = Math.max(.15 * dm.L, xc - lc / 2), x1 = Math.min((jt ? jt - .05 : .92) * dm.L, xc + lc / 2);
    return {
      d, wsys: ws, joint: jt, light, volCc, areaCm2, target, hw, shell: light ? shell * .75 : shell, epoxy, infill, ballast, core: coreVol * 1.07 * infill, rb, chamber: ballast > 1 || ws !== 'fixed' ? { x0, x1, r: rb } : null,
      hangers: T.hangers.map(t => t * dm.L), wire: dm.L + 2.5
    };
  };
})(window.P);
