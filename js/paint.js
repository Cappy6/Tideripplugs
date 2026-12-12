/* Procedural paint: color, roughness/metalness and scale-relief maps drawn in UV space.
   Canvas x = along body (nose left), y = around body (back at top and bottom, belly in middle). */
(function (P) {
  const W = 1024, H = 512, Hh = 256;
  const C = P.paint = {};
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = c => `rgb(${c.map(v => Math.round(v)).join(',')})`;
  const Y = e => Math.acos(Math.max(-1, Math.min(1, e))) / Math.PI * Hh;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

  function compose(half) {
    const c = canvas(W, H), x = c.getContext('2d');
    x.drawImage(half, 0, 0);
    x.save(); x.translate(0, H); x.scale(1, -1); x.drawImage(half, 0, 0); x.restore();
    return c;
  }

  C.build = function (cfg, dm) {
    const p = cfg.paint, L = dm.L, R = dm.R;
    const pxL = W / L, pxA = Hh / (Math.PI * R * (dm.hS + dm.wS) / 2); // px per inch along / around
    const gillU = Math.min(.32, cfg.eye.pos + Math.max(.05, .55 * dm.R / L * 2));
    const half = canvas(W, Hh), g = half.getContext('2d');
    const back = hex(p.back), side = hex(p.side), belly = hex(p.belly), pat = hex(p.pat);
    const bw = .05 + p.blend * .3;
    const colAt = e => {
      let c = mix(side, back, sm(.42 - bw, .42 + bw, e));
      return mix(belly, c, sm(-.45 - bw * .8, -.45 + bw * .8, e));
    };
    for (let y = 0; y < Hh; y++) {
      const e = Math.cos(y / Hh * Math.PI);
      g.fillStyle = rgb(colAt(e)); g.fillRect(0, y, W, 1);
    }
    // subtle darker back toward the head and lighter tail, like a real fish
    let gr = g.createLinearGradient(0, 0, 0, Y(.2));
    gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, Y(.2));
    const r = rng(L * 1000 + R * 77);
    const pc = (a) => `rgba(${pat.join(',')},${a})`;
    g.lineCap = 'round';

    // Pattern
    const pt = p.pattern;
    if (pt === 'spots') {
      const sx = (gillU + .07) * W, sy = Y(.38), rr = .17;
      ell(g, sx, sy, rr * pxL, rr * pxA, pc(.95));
      let u = gillU + .16;
      for (let i = 0; i < 9 && u < .8; i++) {
        const s = .07 * (1 - i * .07);
        ell(g, u * W, Y(.42 + (r() - .5) * .14), s * pxL, s * pxA, pc(.75 - i * .06));
        if (i % 2 === 0) ell(g, (u + .03) * W, Y(.2 + (r() - .5) * .1), s * .8 * pxL, s * .8 * pxA, pc(.55 - i * .05));
        u += .055 + r() * .03;
      }
    } else if (pt === 'tiger') {
      const n = Math.round(L * 2.1);
      g.strokeStyle = pc(.9);
      for (let i = 0; i < n; i++) {
        const u0 = gillU + .04 + (.94 - gillU - .04) * i / n;
        g.lineWidth = (.085 + r() * .05) * pxL;
        g.beginPath();
        const x0 = u0 * W, ph = r() * 6, amp = (.07 + r() * .05) * pxL, lean = (r() - .3) * .12 * pxL;
        for (let k = 0; k <= 20; k++) {
          const f = k / 20, e = 1 - f * 1.02, yy = Y(e);
          const xx = x0 + Math.sin(f * 7 + ph) * amp + f * lean;
          k ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();
      }
      // fine dark spotting below the bars
      for (let i = 0; i < 120; i++) ell(g, (gillU + r() * (.95 - gillU)) * W, Y(.05 - r() * .25), .02 * pxL, .02 * pxA, pc(.35));
    } else if (pt === 'bars') {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const u0 = gillU + .08 + (.85 - gillU) * i / n;
        gr = g.createLinearGradient(0, 0, 0, Y(-.1));
        gr.addColorStop(0, pc(.85)); gr.addColorStop(.8, pc(.6)); gr.addColorStop(1, pc(0));
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(u0 * W, 0, .16 * pxL, Y(-.1), 0, 0, Math.PI); g.fill();
      }
    } else if (pt === 'stripe') {
      const yc = Y(.08), th = .07 * pxA;
      gr = g.createLinearGradient(0, yc - th * 2, 0, yc + th * 2);
      gr.addColorStop(0, pc(0)); gr.addColorStop(.3, pc(.95)); gr.addColorStop(.7, pc(.95)); gr.addColorStop(1, pc(0));
      g.fillStyle = gr; g.fillRect(gillU * W, yc - th * 2, (.96 - gillU) * W, th * 4);
      g.fillStyle = 'rgba(20,30,30,.35)'; g.fillRect(gillU * W, yc - th * 2.4, (.96 - gillU) * W, Math.max(1, .012 * pxA));
    } else if (pt === 'lines') {
      for (const e of [.36, .22, .08]) { g.fillStyle = pc(.7); g.fillRect(gillU * W, Y(e), (.97 - gillU) * W, Math.max(2, .025 * pxA)); }
    } else if (pt === 'speckle') {
      for (let i = 0; i < 900; i++) {
        const u = r(), e = 1 - Math.pow(r(), .8) * 1.5;
        const s = (.015 + r() * r() * .07);
        ell(g, u * W, Y(e), s * pxL, s * pxA, pc(.35 + r() * .55));
      }
    }
    else if (pt === 'dot') {
      ell(g, (gillU + .06) * W, Y(.34), .16 * pxL, .16 * pxA, pc(.95));
    } else if (pt === 'vermic') {
      g.strokeStyle = pc(.85); g.lineWidth = .045 * pxL;
      for (let i = 0; i < 46; i++) {
        let x = (gillU + r() * (.93 - gillU)) * W, e = .95 - r() * .62, dir = r() * 6.28;
        g.beginPath(); g.moveTo(x, Y(e));
        for (let k = 0; k < 7; k++) { dir += (r() - .5) * 2.4; x += Math.cos(dir) * .11 * pxL; e = Math.min(.98, Math.max(.28, e + Math.sin(dir) * .09)); g.lineTo(x, Y(e)); }
        g.stroke();
      }
    } else if (pt === 'mesh') {
      // paint sprayed through netting: diamond grid on the upper sides
      const st = .13 * pxL, y0 = Y(.9), y1 = Y(-.2);
      g.save(); g.beginPath(); g.rect(gillU * W, y0, (.96 - gillU) * W, y1 - y0); g.clip();
      g.strokeStyle = pc(.55); g.lineWidth = Math.max(1.2, .02 * pxL);
      for (let x = gillU * W - Hh; x < W + Hh; x += st) {
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (y1 - y0) * .9, y1); g.stroke();
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x - (y1 - y0) * .9, y1); g.stroke();
      }
      g.restore();
    } else if (pt === 'scratch') {
      g.strokeStyle = pc(.9);
      for (let i = 0; i < 150; i++) {
        const x = (gillU - .04 + r() * (1 - gillU)) * W, e = .95 - Math.pow(r(), 1.3) * 1.25, len = (.08 + r() * .14) * pxL, a = (r() - .5) * 1.5 + (r() < .5 ? 0 : 1.57);
        g.lineWidth = (.012 + r() * .018) * pxL;
        g.beginPath(); g.moveTo(x, Y(e)); g.lineTo(x + Math.cos(a) * len, Y(e) + Math.sin(a) * len * pxA / pxL); g.stroke();
      }
    } else if (pt === 'confetti') {
      const cols = [pat, [28, 92, 190], [240, 196, 25], [40, 150, 80], [20, 20, 22]];
      for (let i = 0; i < 260; i++) {
        const c = cols[i % cols.length], s = .028 + r() * .035;
        ell(g, r() * W, Y(1 - r() * 1.75), s * pxL, s * pxA, `rgba(${c.join(',')},.95)`);
      }
    }
    // lateral line on bait colors
    if (p.chrome > .2 && pt !== 'stripe') { g.fillStyle = 'rgba(30,40,40,.18)'; g.fillRect(gillU * W, Y(.24), (.95 - gillU) * W, Math.max(1, .015 * pxA)); }

    // Head color
    if (p.head !== 'none') {
      const hc = p.head === 'red' ? [178, 22, 30] : p.head === 'black' ? [14, 14, 16] : back;
      g.fillStyle = rgb(hc);
      g.beginPath(); g.moveTo(0, 0);
      g.lineTo(gillU * W, 0);
      for (let k = 0; k <= 16; k++) { const e = 1 - k / 8; g.lineTo((gillU - .02 * Math.cos(k / 16 * Math.PI) ** 2) * W, Y(e)); }
      g.lineTo(0, Hh); g.closePath(); g.fill();
    }
    // Gill
    if (p.gill) {
      g.strokeStyle = 'rgba(176,20,40,.9)'; g.lineWidth = .05 * pxL;
      g.beginPath();
      for (let k = 0; k <= 16; k++) { const e = .55 - k / 16 * 1.1; const xx = (gillU - .018 * Math.cos((k / 16 - .5) * Math.PI)) * W; k ? g.lineTo(xx, Y(e)) : g.moveTo(xx, Y(e)); }
      g.stroke();
      gr = g.createLinearGradient((gillU - .07) * W, 0, (gillU - .012) * W, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.09)');
      g.fillStyle = gr; g.beginPath(); g.ellipse((gillU - .012) * W, Y(0), .058 * W, (Y(-.55) - Y(.55)) / 2, 0, Math.PI / 2, Math.PI * 1.5); g.fill();
    }

    // Scale relief (also faintly in the paint)
    const bump = canvas(W, Hh), b = bump.getContext('2d');
    b.fillStyle = '#808080'; b.fillRect(0, 0, W, Hh);
    if (p.scales) {
      const s = .1 * p.scaleSize; // scale height in inches
      const sx = s * pxL * .9, sy = s * pxA;
      let row = 0;
      for (let y = -sy; y < Hh + sy; y += sy * .55, row++) {
        for (let x = gillU * W + (row % 2) * sx * .5; x < W * .97; x += sx) {
          gr = b.createRadialGradient(x - sx * .25, y, 0, x - sx * .25, y, sx * .75);
          gr.addColorStop(0, '#a8a8a8'); gr.addColorStop(.75, '#8a8a8a'); gr.addColorStop(1, '#4a4a4a');
          b.fillStyle = gr; b.beginPath(); b.ellipse(x, y, sx * .62, sy * .62, 0, -Math.PI / 2, Math.PI / 2); b.fill();
        }
      }
      g.globalAlpha = .1; g.globalCompositeOperation = 'multiply'; g.drawImage(bump, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    // Molded detail (gill plate, scales, fin rays): sampled from the same function that cuts the print file
    const hasRel = P.hasRelief(cfg);
    if (hasRel) {
      const rw = Math.ceil(W / 2), rh = Math.ceil(Hh / 2), rc = canvas(rw, rh), rg2 = rc.getContext('2d'), im = rg2.createImageData(rw, rh);
      for (let yy = 0; yy < rh; yy++) {
        const th = (yy + .5) / rh * Math.PI;
        for (let xx = 0; xx < rw; xx++) {
          const dep = P.geo.reliefDepth(cfg, dm, (xx + .5) / rw * L, th);
          const v = Math.max(0, Math.min(255, 255 + dep * 25.4 / .45 * 200)), o4 = (yy * rw + xx) * 4;
          im.data[o4] = im.data[o4 + 1] = im.data[o4 + 2] = v; im.data[o4 + 3] = 255;
        }
      }
      rg2.putImageData(im, 0, 0);
      b.globalCompositeOperation = 'multiply'; b.drawImage(rc, 0, 0, W, Hh); b.globalCompositeOperation = 'source-over';
      g.globalAlpha = .22; g.globalCompositeOperation = 'multiply'; g.drawImage(rc, 0, 0, W, Hh);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    // Roughness (G) / metalness (B) map
    const orm = canvas(W, Hh), o = orm.getContext('2d');
    const rough0 = { gloss: .38, satin: .5, matte: .82, flake: .3, pearl: .3 }[p.finish] || .4;
    for (let y = 0; y < Hh; y++) {
      const e = Math.cos(y / Hh * Math.PI);
      const sideW = sm(-.75, -.35, e) * (1 - sm(.35, .62, e));
      const met = Math.min(1, p.chrome * sideW + (p.finish === 'flake' ? .35 : 0));
      const ro = rough0 * (1 - .45 * p.chrome * sideW);
      o.fillStyle = `rgb(0,${Math.round(ro * 255)},${Math.round(met * 255)})`; o.fillRect(0, y, W, 1);
    }
    if (p.finish === 'flake') {
      for (let i = 0; i < 9000; i++) { o.fillStyle = `rgb(0,${40 + r() * 60 | 0},${200 + r() * 55 | 0})`; o.fillRect(r() * W, r() * Hh, 2, 2); }
    }
    return { map: compose(half), orm: compose(orm), bump: p.scales || hasRel ? compose(bump) : null };
  };

  /* Printable waterslide decal sheet: the paint unwrapped into one flat decal per side, true size at 300 dpi on US Letter. */
  C.decalSheet = function (cfg, title) {
    const DPI = 300, PW = 2550, PH = 3300, M = 150;
    const dm = P.geo.dims(cfg), L = dm.L, map = C.build(cfg, dm).map;
    const n = Math.round(L * DPI), k = Math.PI * (dm.hS + dm.wS) / 2 * DPI;
    let hMax = 0; const hs = new Float32Array(n);
    for (let i = 0; i < n; i++) { hs[i] = Math.max(2, dm.rAt((i + .5) / DPI) * k); if (hs[i] > hMax) hMax = hs[i]; }
    const dh = Math.ceil(hMax) + 8, one = canvas(n, dh), o = one.getContext('2d'), cy = dh / 2;
    o.imageSmoothingQuality = 'high';
    const sw = Math.max(1, W / n);
    for (let i = 0; i < n; i++) o.drawImage(map, Math.min(W - sw, i / n * W), 0, sw, Hh, i, cy - hs[i] / 2, 1, hs[i]);
    // cut line
    o.strokeStyle = 'rgba(90,90,90,.55)'; o.lineWidth = 1.5; o.beginPath();
    for (let i = 0; i < n; i += 4) o.lineTo(i, cy - hs[i] / 2);
    for (let i = n - 1; i >= 0; i -= 4) o.lineTo(i, cy + hs[i] / 2);
    o.closePath(); o.stroke();
    // eye position ring
    if (cfg.eye.style !== 'none') {
      const ex = cfg.eye.pos * L * DPI, eh = hs[Math.min(n - 1, Math.round(ex))];
      const ey = cy - eh / 2 + Math.acos(Math.max(-.85, Math.min(.85, cfg.eye.up))) / Math.PI * eh, er = cfg.eye.size / 25.4 / 2 * DPI;
      o.strokeStyle = 'rgba(60,60,60,.8)'; o.lineWidth = 2; o.beginPath(); o.arc(ex, ey, er, 0, 7); o.stroke();
      o.beginPath(); o.moveTo(ex - 8, ey); o.lineTo(ex + 8, ey); o.moveTo(ex, ey - 8); o.lineTo(ex, ey + 8); o.stroke();
    }
    const pg = canvas(PW, PH), g = pg.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#111'; g.textBaseline = 'top';
    g.font = '600 54px Helvetica, Arial, sans-serif'; g.fillText(title || 'Decal sheet', M, M);
    g.font = '34px Helvetica, Arial, sans-serif'; g.fillStyle = '#333';
    g.fillText('Print at 100% scale (turn off fit to page) on clear waterslide decal paper. Body must be primed white.', M, M + 80);
    g.fillText('Check: the bar below must measure exactly 2 inches. Cut just inside the grey line.', M, M + 126);
    g.fillStyle = '#111'; g.fillRect(M, M + 190, 600, 10); g.fillRect(M, M + 176, 3, 38); g.fillRect(M + 597, M + 176, 3, 38); g.fillRect(M + 299, M + 182, 2, 26);
    g.font = '30px Helvetica, Arial, sans-serif'; g.fillText('2 in', M + 620, M + 180);
    let y = M + 270; const rowH = dh + 80, sets = (PH - M - y) >= rowH * 4 ? 2 : 1;
    const x0 = M + Math.max(0, (PW - 2 * M - n) / 2);
    for (let s = 0; s < sets; s++) {
      for (const side of [0, 1]) {
        g.fillStyle = '#444'; g.font = '30px Helvetica, Arial, sans-serif';
        g.fillText((side ? 'Right side, nose points right' : 'Left side, nose points left') + (sets > 1 && s ? ' (spare)' : '') + '. Back edge is at the top.', M, y);
        if (side) { g.save(); g.translate(x0 + n, y + 44); g.scale(-1, 1); g.drawImage(one, 0, 0); g.restore(); }
        else g.drawImage(one, x0, y + 44);
        y += rowH;
      }
    }
    return pg;
  };

  function ell(g, x, y, rx, ry, fill) {
    g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2); g.fill();
  }

  C.eye = function (iris, style) {
    const c = canvas(256, 256), g = c.getContext('2d');
    const ir = hex(iris);
    g.fillStyle = rgb(mix(ir, [0, 0, 0], .35)); g.fillRect(0, 0, 256, 256);
    const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    gr.addColorStop(0, rgb(mix(ir, [255, 255, 255], .25))); gr.addColorStop(.7, rgb(ir)); gr.addColorStop(.97, rgb(mix(ir, [0, 0, 0], .5))); gr.addColorStop(1, '#111');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
    // iris fibers
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2;
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 55, 128 + Math.sin(a) * 55); g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke(); }
    g.fillStyle = '#060606'; g.beginPath(); g.ellipse(128, 128, 52, 56, 0, 0, Math.PI * 2); g.fill();
    if (style !== '3d') { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(104, 100, 14, 0, Math.PI * 2); g.fill(); }
    return c;
  };

  C.tiles = function () { // pool floor tile texture (2 ft square, 4x4 tiles)
    const c = canvas(512, 512), g = c.getContext('2d'), r = rng(7);
    g.fillStyle = '#8fb9c4'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 0.92 + r() * .12;
      g.fillStyle = `rgb(${Math.round(198 * v)},${Math.round(226 * v)},${Math.round(232 * v)})`;
      g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
      const gr = g.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128);
      gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.06)');
      g.fillStyle = gr; g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
    }
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,40,50' : '255,255,255'},${r() * .05})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
    return c;
  };
  C.dot = function (soft) {
    const c = canvas(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(soft ? .4 : .6, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  };
})(window.P);
