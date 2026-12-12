/* Site controller: routing, builder UI, swim tank UI, advisor, order. */
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tiderip.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tiderip.' + k, JSON.stringify(v)); } catch (e) { } }
  };
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); };
  const fmtOz = v => v.toFixed(2).replace(/0$/, '') + ' oz';
  const fmtIn = v => v.toFixed(2).replace(/0$/, '') + ' in';

  // ---------- state ----------
  let cfg = store.get('cfg', null);
  if (!cfg || !P.T[cfg.tpl] || !cfg.paint || !cfg.eye || !cfg.hw) cfg = P.defaultCfg('darter', 'bunker');
  const undo = [];
  let qty = 1;
  function pushUndo() { undo.push(JSON.stringify(cfg)); if (undo.length > 60) undo.shift(); $('#bUndo').disabled = false; }

  // ---------- 3D ----------
  let gl = true;
  try { P.R.init(); } catch (e) { gl = false; }
  let rebuildQ = false, poolRebuild = false, paintT = 0;
  function changed(kind) {
    store.set('cfg', cfg);
    if (!gl) return;
    if (!rebuildQ) { rebuildQ = true; requestAnimationFrame(() => {
      rebuildQ = false; P.model.lazy = true; P.R.studio.setModel(cfg); const stale = P.model.stale; if (route === 'swim') P.R.pool.setModel(cfg, true); else poolRebuild = true; P.model.lazy = false;
      clearTimeout(paintT); if (stale) paintT = setTimeout(() => { P.R.studio.setModel(cfg); if (route === 'swim') P.R.pool.setModel(cfg, true); }, 260);
    }); }
    refreshStats();
    schedulePredict();
    if (kind === 'tpl') { renderShape(); renderHW(); renderFine(); }
    updTier();
  }
  function updTier() {
    $('#navOrder').innerHTML = 'Order<span class="np"> · $' + price().each + '</span>';
    const n = $('#tierNote'); if (!n) return;
    const t = P.paintTier(cfg);
    n.textContent = t.name + (t.add ? ', adds $' + t.add : ', included in the base price');
  }

  // ---------- routing ----------
  let route = 'home';
  let tuneFor = '';
  function go() {
    const h = (location.hash || '#home').slice(1);
    route = ['home', 'build', 'swim', 'advisor', 'order', 'maker'].includes(h) ? h : 'home';
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + route));
    $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + route));
    if (!gl) { $$('.stage').forEach(s => s.innerHTML = '<div class="load">3D needs WebGL, which this browser has turned off.</div>'); }
    if (gl) {
      if (route === 'home') { P.R.studio.idle = true; P.R.attach($('#stage-home'), 'studio'); }
      else if (route === 'build') { P.R.studio.idle = false; P.R.attach($('#stage-build'), 'studio'); }
      else if (route === 'swim') {
        if (poolRebuild || !P.R.pool.model) { P.R.pool.setModel(cfg); poolRebuild = false; P.R.pool.resetCam(); }
        P.R.attach($('#stage-swim'), 'pool');
        if (tuneFor !== cfg.tpl) { tuneFor = cfg.tpl; defaultStyle(); renderTune(); }
      } else P.R.active = null;
    }
    if (route === 'order') renderOrder();
    if (route === 'maker') renderMaker();
    if (route === 'advisor') runAdvisor();
    if (route === 'build') drawPred();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', go);

  // ---------- UI helpers ----------
  function slider(o) {
    const d = document.createElement('div'); d.className = 'sl';
    const id = 's_' + o.id;
    d.innerHTML = `<div class="t"><label for="${id}">${esc(o.label)}</label><span id="${id}_v"></span></div><input type="range" id="${id}" min="${o.min}" max="${o.max}" step="${o.step || .01}" value="${o.value}">${o.hint ? `<div class="h">${esc(o.hint)}</div>` : ''}`;
    const inp = d.querySelector('input'), out = d.querySelector('span');
    const show = () => out.textContent = o.fmt(+inp.value);
    show();
    let first = true;
    inp.addEventListener('pointerdown', () => { if (o.undo !== false) pushUndo(); first = false; });
    inp.addEventListener('keydown', () => { if (first && o.undo !== false) { pushUndo(); first = false; } });
    inp.addEventListener('input', () => { show(); o.on(+inp.value); });
    inp.addEventListener('change', () => { first = true; });
    d.set = v => { inp.value = v; show(); };
    return d;
  }
  function seg(el, items, cur, on) {
    el.innerHTML = items.map(([k, l]) => `<button type="button" data-k="${k}" class="${k === cur ? 'on' : ''}">${esc(l)}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; [...el.children].forEach(c => c.classList.toggle('on', c === b)); on(b.dataset.k); };
  }

  // ---------- template chips ----------
  function renderTplChips() {
    for (const el of [$('#tplChips'), $('#homeChips')]) {
      el.innerHTML = P.ORDER.map(k => `<button class="chip ${k === cfg.tpl ? 'on' : ''}" data-k="${k}">${P.T[k].name}</button>`).join('');
      el.onclick = e => { const b = e.target.closest('button'); if (!b) return; setTemplate(b.dataset.k); };
    }
  }
  function setTemplate(k, keepPaint) {
    pushUndo();
    const paint = cfg.paint, eye = cfg.eye;
    const n = P.defaultCfg(k, cfg.paint.bait);
    if (keepPaint !== false) { n.paint = paint; n.eye.iris = eye.iris; n.eye.style = eye.style; n.eye.size = eye.size; }
    n.hw.finish = cfg.hw.finish; n.hw.dressColor = cfg.hw.dressColor; n.hw.rig = cfg.hw.rig || 'treble';
    if (P.base(k) !== 'glide' && P.base(cfg.tpl) !== 'glide') { n.hw.dress = cfg.hw.dress; n.hw.tailRig = P.rig(cfg).tail; n.hw.tail = n.hw.tailRig === 'hook'; }
    n.relief = Object.assign({ gill: false, scale: false, fin: false }, cfg.relief || {});
    n.wsys = cfg.wsys === 'slide' && !P.canSlide(k) ? 'fixed' : (cfg.wsys || 'fixed');
    cfg = n;
    renderTplChips();
    changed('tpl');
    if (route === 'swim') { P.R.pool.setModel(cfg); P.R.pool.resetCam(); defaultStyle(); renderTune(); tuneFor = cfg.tpl; }
  }

  // ---------- shape pane ----------
  const sh = {};
  function renderShape() {
    const T = P.T[cfg.tpl], el = $('#pane-shape');
    el.innerHTML = `<p class="small" style="margin:0">${esc(T.use)}</p>`;
    const reW = () => { const def = P.defWt(T, cfg.len, cfg.girth); sh.wt && sh.wt.querySelector('input').setAttribute('min', (def * .7).toFixed(2)); sh.wt && sh.wt.querySelector('input').setAttribute('max', (def * 1.4).toFixed(2)); };
    sh.len = slider({ id: 'len', label: 'Length', min: T.len[0], max: T.len[2], step: .125, value: cfg.len, fmt: fmtIn, hint: `Range ${T.len[0]} to ${T.len[2]} in. Weight follows the size unless you change it.`, on: v => { const r = cfg.wt / P.defWt(T, cfg.len, cfg.girth); cfg.len = v; cfg.wt = +(P.defWt(T, v, cfg.girth) * r).toFixed(3); reW(); sh.wt.set(cfg.wt); changed(); } });
    sh.girth = slider({ id: 'girth', label: 'Girth', min: .85, max: 1.15, step: .01, value: cfg.girth, fmt: v => Math.round(v * 100) + '%', hint: 'Fatter pushes more water and floats higher; slimmer casts better.', on: v => { const r = cfg.wt / P.defWt(T, cfg.len, cfg.girth); cfg.girth = v; cfg.wt = +(P.defWt(T, cfg.len, v) * r).toFixed(3); reW(); sh.wt.set(cfg.wt); changed(); } });
    const def = P.defWt(T, cfg.len, cfg.girth);
    sh.wt = slider({ id: 'wt', label: 'Finished weight', min: +(def * .7).toFixed(2), max: +(def * 1.4).toFixed(2), step: .01, value: cfg.wt, fmt: v => fmtOz(v) + ' · ' + Math.round(v * 28.35) + ' g', hint: 'Heavier casts farther, sits lower and handles faster water before it blows out.', on: v => { cfg.wt = v; changed(); } });
    const A = T.angle;
    sh.angle = slider({ id: 'angle', label: A.label, min: A.min, max: A.max, step: A.step || 1, value: cfg.angle, fmt: v => (A.unit === 'in' ? v.toFixed(2) + ' in' : (A.step && A.step < 1 ? v.toFixed(1) : Math.round(v)) + A.unit), hint: A.hint, on: v => { cfg.angle = v; changed(); } });
    el.append(sh.len, sh.girth, sh.wt, sh.angle);
    if (T.lip) el.append(slider({ id: 'lip', label: T.lip.type === 'metal' ? 'Lip size' : 'Bill size', min: .8, max: 1.25, step: .01, value: cfg.lipS, fmt: v => Math.round(v * 100) + '%', hint: 'Bigger lip: wider, stronger action and more pull.', on: v => { cfg.lipS = v; changed(); } }));
    if (T.swim.kind === 'sub') el.append(slider({ id: 'bal', label: 'Ballast position', min: -1, max: 1, step: .05, value: cfg.ballast, fmt: v => v < -.15 ? 'Forward' : v > .15 ? 'Rear' : 'Centre', hint: 'Forward digs in and steadies; rear widens the swing and helps casting.', on: v => { cfg.ballast = v; changed(); } }));
    const box = document.createElement('div'); box.className = 'opts';
    const ws = P.wsys(cfg), rl = P.relief(cfg);
    box.innerHTML = `<div><span class="lab">Inside the body</span><div class="seg" id="wsSeg"></div><p class="small" id="wsNote" style="margin:6px 0 0"></p></div>` +
      (T.joint === 'opt' ? `<label class="tog"><input type="checkbox" id="tJoint"> Jointed body, +$${P.JOINT_ADD}</label><p class="small" style="margin:-6px 0 0">Hinged behind the middle for a looser, snakier swim. Casts a little shorter.</p>` : '') +
      `<div><span class="lab">Molded into the body, +$${P.RELIEF_ADD} for any</span><label class="tog"><input type="checkbox" data-r="gill"> Gill plates</label><label class="tog"><input type="checkbox" data-r="scale"> Scale texture</label><label class="tog"><input type="checkbox" data-r="fin"> Fin rays</label></div>`;
    el.append(box);
    const wsItems = [['fixed', 'Fixed weight'], ['rattle', 'Rattle +$' + P.WSYS.rattle.add]].concat(P.canSlide(cfg.tpl) ? [['slide', 'Sliding weight +$' + P.WSYS.slide.add]] : []);
    const wsNote = () => { $('#wsNote').textContent = { fixed: 'Ballast is locked in place. Silent, and every copy swims the same.', rattle: 'The same weight as loose steel balls in a chamber, so the plug knocks as it swims.', slide: 'The weight runs to the tail on the cast for distance, then rolls forward and parks for the retrieve.' }[P.wsys(cfg)]; };
    seg($('#wsSeg'), wsItems, ws, k => { pushUndo(); cfg.wsys = k; wsNote(); changed(); }); wsNote();
    if ($('#tJoint')) { $('#tJoint').checked = !!cfg.joint; $('#tJoint').onchange = e => { pushUndo(); cfg.joint = e.target.checked; changed(); if (route === 'swim') P.R.pool.setModel(cfg, true); }; }
    box.querySelectorAll('input[data-r]').forEach(i => { i.checked = !!rl[i.dataset.r]; i.onchange = () => { pushUndo(); cfg.relief = Object.assign({ gill: false, scale: false, fin: false }, cfg.relief || {}); cfg.relief[i.dataset.r] = i.checked; changed(); }; });
  }
  // ---------- fine shape pane: what a builder changes on the lathe ----------
  function renderFine() {
    const T = P.T[cfg.tpl], el = $('#pane-fine'); if (!el) return;
    const f = cfg.fine = P.fine(cfg), pc = v => Math.round(v * 100) + '%';
    el.innerHTML = '<p class="small" style="margin:0">The changes a plug builder makes on the lathe and at the bench. The numbers under the plug update with every change.</p>';
    const add = (key, o) => el.append(slider(Object.assign({ id: 'f_' + key, value: f[key], on: v => { cfg.fine[key] = v; changed(); } }, o)));
    if (T.feat === 'scoop') add('dish', { label: 'Face concave', min: .4, max: 1.8, step: .05, fmt: v => v < .8 ? 'Shallow' : v > 1.25 ? 'Deep' : 'Standard', hint: 'How deeply the face is dished. Deeper grabs more water: more dig and a harder thump. Shallower slips through and is easier to reel.' });
    if (T.feat === 'slot') add('dish', { label: 'Mouth hollow', min: .5, max: 1.5, step: .05, fmt: v => v < .85 ? 'Shallow' : v > 1.2 ? 'Deep' : 'Standard', hint: 'How deeply the mouth is hollowed under the head slope. Deeper bites harder and digs more.' });
    if (T.tie === 'slot') add('tie', { label: 'Line tie position', min: -1, max: 1, step: .05, fmt: v => v < -.2 ? 'Forward' : v > .2 ? 'Back' : 'Standard', hint: 'Further back on the slope gives more action. Too far back and it starts to roll in fast water.' });
    add('nose', { label: 'Head size', min: .85, max: 1.2, step: .01, fmt: pc, hint: 'A bigger head pushes more water and floats the nose. A finer head casts and tracks better.' });
    add('shoulder', { label: 'Shoulder position', min: -1, max: 1, step: .05, fmt: v => v < -.2 ? 'Back' : v > .2 ? 'Forward' : 'Standard', hint: 'Where the fattest part of the body sits. It shifts the balance, how the plug floats and how freely it swings.' });
    add('tail', { label: 'Tail thickness', min: .75, max: 1.4, step: .01, fmt: pc, hint: 'A thin tail swings freely and sinks at the back. A thick tail floats the back end and calms the swing.' });
    add('slab', { label: 'Body section', min: .85, max: 1.12, step: .01, fmt: v => v < .96 ? 'Slab-sided' : v > 1.04 ? 'Wide' : 'Round', hint: 'Slab sides flash more and cut through current. A wider body floats higher and rolls more.' });
    const b = document.createElement('button'); b.className = 'pill'; b.type = 'button'; b.textContent = 'Back to the standard shape'; b.style.alignSelf = 'flex-start';
    b.onclick = () => { pushUndo(); cfg.fine = Object.assign({}, P.FINE0); renderFine(); changed(); };
    el.append(b);
  }
  // Plain-words description of the current build, and how it differs from the standard one.
  const baseM = {};
  function metrics(c) {
    const d = P.phys.derive(c), ca = P.phys.cast(c), cb = P.phys.cast(c, P.phys.BOAT), o = { d, cast: ca.yd, lo: ca.lo, hi: ca.hi, blo: cb.lo, bhi: cb.hi };
    if (d.kind === 'sub') { let dep = 0, tail = 0, hz = 0; { const m = P.phys.measure(c, 1.5); dep = m.depth; tail = m.tail; hz = m.hz; } o.depth = dep; o.tail = tail; o.hz = hz; }
    return o;
  }
  function describe(c, m) {
    const T = P.T[c.tpl], d = m.d, out = [];
    const fl = d.buoy === 'Sinks' ? `sinks about ${d.vTerm.toFixed(1)} ft a second` : d.buoy === 'Floats' ? 'floats at rest' : 'hangs level in the water at rest';
    out.push(`A ${fmtIn(c.len)}, ${fmtOz(c.wt)} ${T.short.toLowerCase()} that ${fl}.`);
    if (d.kind === 'sub') {
      const w = m.tail < .25 ? 'barely wags, which is how a needle should swim' : `${m.tail < .6 ? 'has a tight' : m.tail < 1.1 ? 'has a medium' : 'has a wide'} wobble, about ${m.tail.toFixed(1)} in each side, ${m.hz < 1.3 ? 'slow and lazy' : m.hz < 2.6 ? 'at a steady beat' : 'fast and nervous'}`;
      out.push(`On a slow retrieve it ${m.depth < .2 ? 'wakes on the surface' : 'runs about ' + m.depth.toFixed(1) + ' ft down'} and ${w}.`);
    } else out.push(d.glide ? 'On a slow retrieve it swings in a wide S a foot or two down, and it glides off to one side each time you twitch it.' : d.kind === 'walk' ? 'It stays on top and walks side to side when you work the rod.' : 'It stays on top and throws water when you pop it.');
    const ex = [], rg = P.rig(c), rl = P.relief(c), ws = P.wsys(c);
    if (P.jointed(c)) ex.push('a hinged, two-piece body');
    if (ws === 'rattle') ex.push('a rattle'); if (ws === 'slide') ex.push('a sliding cast weight');
    const rn = [rl.gill && 'gill plates', rl.scale && 'scales', rl.fin && 'fin rays'].filter(Boolean);
    if (rn.length) ex.push(rn.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' molded into the body');
    if (!c.blank && rg.single) ex.push('inline single hooks');
    if (ex.length) out.push('It has ' + ex.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.');
    out.push(`Expect a cast of about ${m.lo} to ${m.hi} yards on a 10 ft surf rod, or ${m.blo} to ${m.bhi} on a 7 ft boat rod, with no wind.`);
    return out;
  }
  function deltas(c, m) {
    const key = c.tpl + (c.blank ? 'b' : '');
    if (!baseM[key]) { const b0 = P.defaultCfg(c.tpl); b0.blank = c.blank; baseM[key] = metrics(b0); }
    const b = baseM[key], out = [];
    const dc = Math.round(m.cast - b.cast);
    if (Math.abs(dc) >= 3) out.push(`casts about ${Math.abs(dc)} yd ${dc > 0 ? 'farther' : 'shorter'}`);
    if (m.d.buoy !== b.d.buoy) out.push(`now ${m.d.buoy.toLowerCase()}`);
    else if (m.d.buoy === 'Sinks' && Math.abs(m.d.vTerm - b.d.vTerm) > .12) out.push(`sinks ${m.d.vTerm > b.d.vTerm ? 'faster' : 'slower'}`);
    else if (m.d.buoy === 'Floats' && Math.abs(m.d.net - b.d.net) > .12) out.push(`floats ${m.d.net > b.d.net ? 'higher' : 'lower'}`);
    if (m.d.kind === 'sub') {
      const dd = m.depth - b.depth;
      if (Math.abs(dd) >= .25) out.push(`runs ${Math.abs(dd).toFixed(1)} ft ${dd > 0 ? 'deeper' : 'shallower'}`);
      if (b.tail > .2 && Math.abs(m.tail / b.tail - 1) > .18) out.push(`${m.tail > b.tail ? 'wider' : 'tighter'} wobble`);
      if (b.hz > .3 && Math.abs(m.hz / b.hz - 1) > .14) out.push(`${m.hz > b.hz ? 'faster' : 'slower'} beat`);
    }
    const c0 = P.defaultCfg(c.tpl), ws = P.wsys(c);
    if (P.jointed(c) !== P.jointed(c0)) out.push('jointed body');
    if (ws !== 'fixed') out.push(ws === 'rattle' ? 'rattle' : 'sliding weight');
    if (P.hasRelief(c)) out.push('molded detail');
    if (!c.blank && P.rig(c).single) out.push('inline singles');
    return out;
  }
  let sumT = 0, lastSum = null;
  function refreshSummary() {
    clearTimeout(sumT);
    sumT = setTimeout(() => {
      const m = metrics(cfg), lines = describe(cfg, m), dl = deltas(cfg, m);
      lastSum = { lines, dl };
      const b0 = baseM[cfg.tpl + (cfg.blank ? 'b' : '')], fl = x => x.d.buoy === 'Sinks' ? 'Sinks ' + x.d.vTerm.toFixed(1) + ' ft/s' : x.d.buoy;
      const rows = [['At rest', fl(m), fl(b0)]];
      if (m.d.kind === 'sub') rows.push(['Runs at', m.depth < .15 ? 'Surface' : m.depth.toFixed(1) + ' ft', b0.depth < .15 ? 'Surface' : b0.depth.toFixed(1) + ' ft'], ['Tail swing', m.tail.toFixed(1) + ' in', b0.tail.toFixed(1) + ' in'], ['Beat', m.hz.toFixed(1) + ' a second', b0.hz.toFixed(1) + ' a second']);
      rows.push(['Surf rod cast', m.lo + ' to ' + m.hi + ' yd', b0.lo + ' to ' + b0.hi + ' yd'], ['Boat rod cast', m.blo + ' to ' + m.bhi + ' yd', b0.blo + ' to ' + b0.bhi + ' yd']);
      const cmp = dl.length ? `<table class="cmp"><tr><th></th><th>Your build</th><th>Standard ${esc(P.T[cfg.tpl].name)}</th></tr>${rows.map(r => `<tr class="${r[1] !== r[2] ? 'ch' : ''}"><td>${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table>` : '';
      const h = `<b>What you are building</b><p>${lines.map(esc).join(' ')}</p><p class="dl">${dl.length ? 'Your changes against the standard build: ' + esc(dl.join(', ')) + '.' : 'This is the standard build. Change anything and a side-by-side comparison shows up here.'}</p>${cmp}`;
      const el = $('#bSum'); if (el) el.innerHTML = h;
    }, 140);
  }
  let statT = 0;
  function refreshStats() {
    refreshSummary();
    const d = P.phys.derive(cfg);
    const st = d.buoy === 'Sinks' ? `Sinks ${d.vTerm.toFixed(1)} ft/s` : d.buoy === 'Floats' ? 'Floats' : 'Suspends';
    const ca = P.phys.cast(cfg);
    const base = [['Length', fmtIn(cfg.len)], ['Weight', fmtOz(cfg.wt)], ['In salt water', st], ['Surf rod cast', ca.lo + '–' + ca.hi + ' yd']];
    const draw = extra => { const h = base.concat(extra).map(([a, b]) => `<div class="stat">${a}<b>${esc(b)}</b></div>`).join(''); $('#bStats').innerHTML = h; $('#homeStats').innerHTML = h; };
    if ($('#bStats').children.length < 5) draw([]);
    clearTimeout(statT);
    statT = setTimeout(() => {
      if (d.kind !== 'sub') return draw([['Action', d.glide ? 'Glides in an S' : d.kind === 'walk' ? 'Walks on top' : 'Pops on top']]);
      const m = P.phys.measure(cfg, 1.5);
      draw([['Runs at', m.depth < .15 ? 'Surface' : m.depth.toFixed(1) + ' ft'], ['Tail swing', m.tail.toFixed(1) + ' in']]);
    }, 60);
  }

  // ---------- paint pane ----------
  function renderPaint() {
    const el = $('#pane-paint'), p = cfg.paint;
    const kindRow = `<div><span class="lab">Order it as</span><div class="seg" id="kindSeg"></div></div>`;
    const setKind = k => { pushUndo(); cfg.blank = k === 'blank'; renderPaint(); renderEyes(); renderHW(); changed(); };
    if (cfg.blank) {
      el.innerHTML = kindRow + `<p class="small" style="margin:0">An unpainted blank is sealed, through-wired and primed white, ready for your own paint. It ships without eyes, hooks or clear coat. $${P.blankPrice(P.T[cfg.tpl])} for this shape.</p>`;
      seg($('#kindSeg'), [['finished', 'Finished plug'], ['blank', 'Unpainted blank']], 'blank', setKind);
      return;
    }
    el.innerHTML = kindRow + `<div><span class="lab">Match the bait</span><div class="swatches" id="baitSw"></div></div>
      <div><span class="lab">Classic colors</span><div class="swatches" id="classicSw"></div></div>
      <div class="colors"><label>Back<input type="color" id="cBack"></label><label>Sides<input type="color" id="cSide"></label><label>Belly<input type="color" id="cBelly"></label><label>Pattern<input type="color" id="cPat"></label></div>
      <div><span class="lab">Pattern</span><div class="seg" id="patSeg"></div></div>
      <div><span class="lab">Finish</span><div class="seg" id="finSeg"></div></div>
      <div id="pSl" style="display:grid;gap:12px"></div>
      <div class="row"><label class="tog"><input type="checkbox" id="tScales"> Scale relief</label><label class="tog"><input type="checkbox" id="tGill"> Red gill slash</label></div>
      <div><span class="lab">Head</span><div class="seg" id="headSeg"></div></div>
      <p class="small" style="margin:0"><b>Paint level:</b> <span id="tierNote"></span></p>`;
    seg($('#kindSeg'), [['finished', 'Finished plug'], ['blank', 'Unpainted blank']], 'finished', setKind);
    updTier();
    for (const [id, grp] of [['#baitSw', 'bait'], ['#classicSw', 'classic']]) {
      const sw = $(id);
      sw.innerHTML = P.BAIT_ORDER.filter(k => P.BAITS[k].grp === grp).map(k => { const b = P.BAITS[k]; return `<button class="sw ${p.bait === k ? 'on' : ''}" data-k="${k}"><i style="background:linear-gradient(${b.back} 0 34%,${b.side} 34% 68%,${b.belly} 68%)"></i>${b.name}</button>`; }).join('');
      sw.onclick = e => { const b = e.target.closest('button'); if (!b) return; pushUndo(); P.applyBait(cfg, b.dataset.k); renderPaint(); changed(); };
    }
    const cs = [['#cBack', 'back'], ['#cSide', 'side'], ['#cBelly', 'belly'], ['#cPat', 'pat']];
    for (const [s, k] of cs) { const i = $(s); i.value = p[k]; i.oninput = () => { p[k] = i.value; p.bait = 'custom'; $$('.swatches .sw').forEach(x => x.classList.remove('on')); changed(); }; i.onfocus = () => pushUndo(); }
    seg($('#patSeg'), Object.entries(P.PATTERNS), p.pattern, k => { pushUndo(); p.pattern = k; changed(); });
    seg($('#finSeg'), Object.entries(P.FINISHES), p.finish, k => { pushUndo(); p.finish = k; changed(); });
    seg($('#headSeg'), Object.entries(P.HEADS), p.head, k => { pushUndo(); p.head = k; changed(); });
    $('#pSl').append(
      slider({ id: 'chrome', label: 'Silver flash on the sides', min: 0, max: 1, step: .05, value: p.chrome, fmt: v => Math.round(v * 100) + '%', on: v => { p.chrome = v; changed(); } }),
      slider({ id: 'blend', label: 'Color blend', min: 0, max: 1, step: .05, value: p.blend, fmt: v => v < .3 ? 'Crisp' : v > .7 ? 'Airbrushed' : 'Soft', on: v => { p.blend = v; changed(); } }),
      slider({ id: 'scale', label: 'Scale size', min: .6, max: 1.8, step: .05, value: p.scaleSize, fmt: v => (v * 2.5).toFixed(1) + ' mm', on: v => { p.scaleSize = v; changed(); } })
    );
    $('#tScales').checked = p.scales; $('#tScales').onchange = e => { pushUndo(); p.scales = e.target.checked; changed(); };
    $('#tGill').checked = p.gill; $('#tGill').onchange = e => { pushUndo(); p.gill = e.target.checked; changed(); };
  }

  // ---------- eyes pane ----------
  function renderEyes() {
    const el = $('#pane-eyes'), e = cfg.eye;
    if (cfg.blank) { el.innerHTML = '<p class="small" style="margin:0">Blanks ship without eyes. Choose a finished plug on the Paint tab to add them.</p>'; return; }
    el.innerHTML = `<div><span class="lab">Eye style</span><div class="seg" id="eyeSeg"></div></div>
      <div class="colors" style="grid-template-columns:repeat(5,minmax(0,1fr))" id="irisSw"></div><div id="eSl" style="display:grid;gap:12px"></div>`;
    seg($('#eyeSeg'), [['3d', '3D domed'], ['painted', 'Painted'], ['none', 'None']], e.style, k => { pushUndo(); e.style = k; changed(); });
    const irises = ['#e9c21a', '#d8d8d0', '#c8281e', '#ef7d16', '#2c8a3c'];
    $('#irisSw').innerHTML = irises.map(c => `<button class="sw ${e.iris === c ? 'on' : ''}" data-c="${c}" aria-label="Iris ${c}"><i style="background:radial-gradient(circle,#000 0 30%,${c} 32%)"></i></button>`).join('') ;
    $('#irisSw').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; pushUndo(); e.iris = b.dataset.c; renderEyes(); changed(); };
    $('#eSl').append(
      slider({ id: 'esz', label: 'Eye size', min: 5, max: 14, step: .5, value: e.size, fmt: v => v + ' mm', on: v => { e.size = v; changed(); } }),
      slider({ id: 'epos', label: 'Position along the head', min: .05, max: .22, step: .005, value: e.pos, fmt: v => (v * cfg.len).toFixed(2) + ' in from nose', on: v => { e.pos = v; changed(); } }),
      slider({ id: 'eup', label: 'Height on the head', min: -.2, max: .6, step: .02, value: e.up, fmt: v => v > .3 ? 'High' : v < .05 ? 'Low' : 'Middle', hint: 'Baitfish eyes sit high and forward.', on: v => { e.up = v; changed(); } })
    );
  }

  // ---------- hardware pane ----------
  function renderHW() {
    const el = $('#pane-hw'), h = cfg.hw;
    if (cfg.blank) { el.innerHTML = '<p class="small" style="margin:0">Blanks are through-wired with the belly and tail loops in place, and ship without hooks or split rings.</p>'; return; }
    const rg = P.rig(cfg);
    el.innerHTML = `<div><span class="lab">Hooks</span><div class="seg" id="rigSeg"></div></div>
      <div><span class="lab">Hook size (4X strong)</span><div class="seg" id="hookSeg"></div></div>
      <div><span class="lab">Hook finish</span><div class="seg" id="hfSeg"></div></div>
      <div><span class="lab">At the tail</span><div class="seg" id="tailSeg"></div></div>
      <div><span class="lab">Tail dressing</span><div class="seg" id="drSeg"></div></div>
      <label>Dressing color<input type="color" id="cDress" style="margin-top:6px"></label>
      <p class="small" style="margin:0">Every plug is through-wired nose to tail in .051 stainless with #3 swivel hook hangers and heavy split rings.</p>`;
    seg($('#hookSeg'), Object.keys(P.HOOKS).map(k => [k, k]), h.hook, k => { pushUndo(); h.hook = k; changed(); });
    seg($('#hfSeg'), [['tinned', 'Tinned'], ['black', 'Black nickel']], h.finish, k => { pushUndo(); h.finish = k; changed(); });
    seg($('#rigSeg'), [['treble', 'Trebles'], ['single', 'Inline singles']], rg.single ? 'single' : 'treble', k => { pushUndo(); h.rig = k; changed(); });
    seg($('#tailSeg'), [['hook', 'Hook'], ['flag', 'Flag, no hook'], ['none', 'Nothing']], rg.tail, k => { pushUndo(); h.tailRig = k; h.tail = k === 'hook'; if (k === 'flag' && h.dress === 'none') h.dress = 'bucktail'; renderHW(); changed(); });
    seg($('#drSeg'), (rg.tail === 'flag' ? [] : [['none', 'None']]).concat([['bucktail', 'Bucktail'], ['feather', 'Feather']]), rg.dress === 'none' ? 'none' : rg.dress, k => { pushUndo(); h.dress = k; changed(); });
    if (rg.tail === 'none') $('#drSeg').parentNode.style.display = 'none';
    $('#cDress').value = h.dressColor; $('#cDress').oninput = e => { h.dressColor = e.target.value; changed(); };
  }

  // tabs
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + b.dataset.t)); };
  $('#viewBtns').innerHTML = [['quarter', 'Three-quarter'], ['side', 'Side'], ['top', 'Top'], ['front', 'Head-on'], ['belly', 'Belly']].map(([k, l]) => `<button class="pill" data-k="${k}">${l}</button>`).join('') + '<button class="pill" id="spinBtn">Spin</button>';
  $('#viewBtns').onclick = e => { const b = e.target.closest('button'); if (!b || !gl) return; if (b.id === 'spinBtn') { P.R.studio.idle = !P.R.studio.idle; b.classList.toggle('on', P.R.studio.idle); } else P.R.studio.view(b.dataset.k); };
  $('#bReset').onclick = () => { pushUndo(); const T = P.T[cfg.tpl]; Object.assign(cfg, { len: T.len[1], girth: 1, wt: T.wt, angle: T.angle.def, lipS: 1, ballast: 0, fine: Object.assign({}, P.FINE0) }); renderShape(); renderFine(); changed(); };
  $('#bUndo').onclick = () => { if (!undo.length) return; cfg = JSON.parse(undo.pop()); $('#bUndo').disabled = !undo.length; renderAll(); changed('tpl'); };

  // ---------- predicted action chart ----------
  let predT = 0, pred = null;
  let predGen = 0;
  // the speed sweep runs in short slices between frames so sliders never stall
  function schedulePredict() {
    clearTimeout(predT); const my = ++predGen;
    predT = setTimeout(() => {
      const out = []; let u = .25;
      const step = () => {
        if (my !== predGen) return;
        const t0 = performance.now();
        while (u <= 4.01 && performance.now() - t0 < 10) { out.push(Object.assign({ u }, P.phys.measure(cfg, u))); u += .25; }
        if (u <= 4.01) setTimeout(step, 0); else { pred = out; drawPred(); }
      };
      step();
    }, 320);
  }
  function drawPred() {
    if (!pred || route !== 'build') return;
    const cv = $('#predChart'), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
    const dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
    const d = P.phys.derive(cfg), kind = d.kind;
    const pl = 46, pr = 50, pt = 14, pb = 34, w = W - pl - pr, h = H - pt - pb;
    const maxD = 4, maxS = Math.max(2, Math.ceil(Math.max(...pred.map(p => p.tail)) + .5));
    const X = u => pl + (u / 4) * w, Yd = v => pt + (v / maxD) * h, Ys = v => pt + h - (v / maxS) * h;
    g.font = '12px Inter, sans-serif'; g.fillStyle = '#626a72'; g.strokeStyle = 'rgba(0,0,0,.09)';
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(pl, Yd(i)); g.lineTo(pl + w, Yd(i)); g.stroke(); g.textAlign = 'right'; g.fillText(i + ' ft', pl - 6, Yd(i) + 4); }
    g.textAlign = 'center';
    for (let u = 0; u <= 4; u++) g.fillText(u + ' ft/s', X(u), H - 12);
    // blowout zone
    const bo = pred.find(p => p.bo > .5);
    if (bo && kind === 'sub') { g.fillStyle = 'rgba(179,38,30,.08)'; g.fillRect(X(bo.u), pt, pl + w - X(bo.u), h); g.fillStyle = '#b3261e'; g.textAlign = 'left'; g.fillText('Blows out', X(bo.u) + 6, pt + 14); }
    // surface label
    g.fillStyle = '#0b6fa4'; g.textAlign = 'left'; g.fillText('Surface', pl + 6, pt + 12);
    const line = (f, c, wdt, dash) => { g.strokeStyle = c; g.lineWidth = wdt; g.setLineDash(dash || []); g.beginPath(); pred.forEach((p, i) => { const x = X(p.u), y = f(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); };
    if (kind === 'sub') {
      line(p => Yd(Math.min(maxD, Math.max(0, p.depth))), '#0b6fa4', 3);
      line(p => Ys(p.tail), '#c77700', 3);
      g.textAlign = 'right'; g.fillStyle = '#c77700';
      for (let i = 0; i <= maxS; i++) g.fillText(i + ' in', W - 6, Ys(i) + 4);
      const last = pred[pred.length - 1];
      const dm = pred.reduce((m, p) => p.depth > m.depth ? p : m, pred[0]); g.textAlign = 'center'; g.fillStyle = '#0b6fa4'; g.fillText('Running depth', X(dm.u), Math.min(pt + h - 4, Yd(Math.min(maxD, dm.depth)) + 18));
      g.fillStyle = '#c77700'; const mid = pred[6]; g.textAlign = 'left'; g.fillText('Tail swing', X(mid.u) + 4, Ys(mid.tail) - 8);
      $('#predTitle').textContent = 'Predicted depth and swing by retrieve speed';
    } else {
      g.fillStyle = '#3d444b'; g.textAlign = 'center'; g.font = '15px Inter, sans-serif';
      g.fillText(d.glide ? 'Glide bait: a wide S on a slow retrieve, a long side glide on each twitch.' : kind === 'walk' ? 'Topwater: action comes from the rod, not the reel.' : 'Topwater: pops on each rod snap, chugs on a steady pull.', pl + w / 2, pt + h / 2 - 8);
      g.fillText('Open the swim tank to see it work.', pl + w / 2, pt + h / 2 + 16);
      $('#predTitle').textContent = 'Predicted action';
    }
    // key values
    const ref = pred.find(p => Math.abs(p.u - 1.5) < .01) || pred[5];
    const good = pred.filter(p => p.bo < .3 && p.yaw > 3);
    const range = good.length ? `${good[0].u.toFixed(1)}–${good[good.length - 1].u.toFixed(1)} ft/s` : '—';
    const items = kind === 'sub' ? [
      [ref.depth < .15 ? 'Wakes' : ref.depth.toFixed(1) + ' ft', 'Depth at 1.5 ft/s'], [ref.hz.toFixed(1) + ' Hz', 'Wobble rate at 1.5 ft/s'],
      [ref.tail.toFixed(1) + ' in', 'Tail swing each side'], [Math.round(ref.roll) + '°', 'Roll (flash)'],
      [range, 'Swims well between'], [d.buoy === 'Sinks' ? d.vTerm.toFixed(1) + ' ft/s' : d.buoy, d.buoy === 'Sinks' ? 'Sink rate' : 'At rest']
    ] : [
      [d.buoy, 'At rest'], d.glide ? [d.buoy === 'Sinks' ? d.vTerm.toFixed(1) + ' ft/s' : '0', 'Sink rate'] : [Math.round(-d.restPitch * 57) + '°', 'Tail-down at rest'],
      [kind === 'walk' ? Math.round(d.walk) + '°' : (d.cup * 25.4).toFixed(0) + ' mm', d.glide ? 'Glide swing' : kind === 'walk' ? 'Walk swing' : 'Cup depth'], [fmtOz(cfg.wt), 'Casting weight']
    ];
    $('#predKV').innerHTML = items.map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('');
    $('#predNote').textContent = kind === 'sub' ? 'Model prediction for a steady retrieve in still water with about 60 ft of line out. Add current to the retrieve speed.' : '';
  }
  new ResizeObserver(drawPred).observe($('#predChart'));

  // ---------- swim tank ----------
  const sw = {};
  function defaultStyle() {
    const k = P.T[cfg.tpl].swim.kind;
    const s = P.T[cfg.tpl].swim.glide ? 'steady' : k === 'walk' ? 'walk' : k === 'pop' ? 'pop' : 'steady';
    if (gl) P.R.pool.ctrl.style = s;
    renderStyleSeg();
  }
  function renderStyleSeg() {
    const k = P.T[cfg.tpl].swim.kind;
    const gd = P.T[cfg.tpl].swim.glide;
    const items = k === 'sub' ? [['steady', 'Steady'], ['stopgo', 'Stop and go'], ['twitch', 'Twitch'], ['drift', 'Swing in current']] : gd ? [['steady', 'Slow and steady'], ['walk', 'Twitch and glide'], ['stopgo', 'Stop and go']] : [[k === 'walk' ? 'walk' : 'pop', k === 'walk' ? 'Walk the dog' : 'Pop'], ['steady', 'Steady'], ['stopgo', 'Stop and go']];
    const cur = gl ? P.R.pool.ctrl.style : 'steady';
    seg($('#styleSeg'), items, items.some(i => i[0] === cur) ? cur : items[0][0], s => { P.R.pool.ctrl.style = s; if (s === 'drift' && P.R.pool.ctrl.current < .5) { P.R.pool.ctrl.current = 1.6; sw.cur.set(1.6); } });
  }
  function renderSwimControls() {
    const C = gl ? P.R.pool.ctrl : { reel: 1.5, current: 0, cadence: .8 };
    sw.reel = slider({ id: 'reel', label: 'Retrieve speed', min: 0, max: 4, step: .05, value: C.reel, undo: false, fmt: v => v.toFixed(2) + ' ft/s · ' + (v / 2.6).toFixed(1) + ' cranks/s', on: v => C.reel = v });
    sw.cur = slider({ id: 'cur', label: 'Current against the plug', min: 0, max: 3, step: .05, value: C.current, undo: false, fmt: v => v.toFixed(2) + ' ft/s · ' + (v * .592).toFixed(1) + ' kn', on: v => C.current = v });
    sw.cad = slider({ id: 'cad', label: 'Rod sweep or twitch every', min: .35, max: 2, step: .05, value: C.cadence, undo: false, fmt: v => v.toFixed(2) + ' s', on: v => C.cadence = v });
    $('#swimSliders').append(sw.reel, sw.cur, sw.cad);
    seg($('#speedSeg'), [['1', 'Real time'], ['.5', '½ speed'], ['.25', '¼ speed']], '1', v => P.R.pool.speed = +v);
    seg($('#camBtns'), [['quarter', 'Three-quarter'], ['side', 'Side'], ['head', 'Head-on'], ['below', 'Below'], ['chase', 'Chase'], ['free', 'Free orbit']], 'quarter', v => { P.R.pool.cam = v; P.R.pool.resetCam(); });
    $('#camBtns').classList.add('seg');
    $('#pauseBtn').onclick = () => { P.R.pool.paused = !P.R.pool.paused; $('#pauseBtn').textContent = P.R.pool.paused ? 'Play' : 'Pause'; };
    $('#forceTog').onchange = e => P.R.pool.forces = e.target.checked;
  }
  function renderTune() {
    const T = P.T[cfg.tpl], el = $('#tuneSliders'); el.innerHTML = '';
    const A = T.angle;
    el.append(
      slider({ id: 't_angle', label: A.label, min: A.min, max: A.max, step: A.step || 1, value: cfg.angle, fmt: v => (A.unit === 'in' ? v.toFixed(2) + ' in' : (A.step && A.step < 1 ? v.toFixed(1) : Math.round(v)) + A.unit), on: v => { cfg.angle = v; sh.angle && sh.angle.set(v); changed(); } }),
      slider({ id: 't_wt', label: 'Finished weight', min: +(P.defWt(T, cfg.len, cfg.girth) * .7).toFixed(2), max: +(P.defWt(T, cfg.len, cfg.girth) * 1.4).toFixed(2), step: .01, value: cfg.wt, fmt: fmtOz, on: v => { cfg.wt = v; sh.wt && sh.wt.set(v); changed(); } }),
      slider({ id: 't_len', label: 'Length', min: T.len[0], max: T.len[2], step: .125, value: cfg.len, fmt: fmtIn, on: v => { const r = cfg.wt / P.defWt(T, cfg.len, cfg.girth); cfg.len = v; cfg.wt = +(P.defWt(T, v, cfg.girth) * r).toFixed(3); sh.len && sh.len.set(v); changed(); } })
    );
    if (T.lip) el.append(slider({ id: 't_lip', label: 'Lip size', min: .8, max: 1.25, step: .01, value: cfg.lipS, fmt: v => Math.round(v * 100) + '%', on: v => { cfg.lipS = v; changed(); } }));
    el.insertAdjacentHTML('beforeend', `<div class="chips" id="swimTpl"></div>`);
    $('#swimTpl').innerHTML = P.ORDER.map(k => `<button class="chip ${k === cfg.tpl ? 'on' : ''}" data-k="${k}">${P.T[k].name}</button>`).join('');
    $('#swimTpl').onclick = e => { const b = e.target.closest('button'); if (!b) return; setTemplate(b.dataset.k); };
  }
  // HUD + trace
  let hudT = 0;
  if (gl) P.R.pool.after = function (dt) {
    hudT += dt; if (hudT < .12) return; hudT = 0;
    const s = P.R.pool.sim; if (!s) return;
    const h = s.hist, n = h.length;
    let yMax = 0, cross = 0, t0 = s.t - 3;
    for (let i = 1; i < n; i++) if (h[i][0] > t0) { yMax = Math.max(yMax, Math.abs(h[i][1])); if ((h[i][1] < 0) !== (h[i - 1][1] < 0)) cross++; }
    const depthIn = Math.max(0, -s.z * 12 - s.d.R * .3);
    $('#hud').innerHTML = [['Water speed', s.U.toFixed(1) + ' ft/s'], ['Depth', depthIn < 2 ? 'Surface' : (depthIn / 12).toFixed(1) + ' ft'], ['Swing', Math.round(yMax * 57.3) + '°'],
      ['Beat', (cross / 2 / 3).toFixed(1) + ' Hz'], ['Roll', Math.round(Math.abs(s.roll) * 57.3) + '°'], ['Plug', P.T[cfg.tpl].name]].map(([a, b]) => `<div class="stat">${a}<b>${b}</b></div>`).join('');
    const st = $('#sStatus'); st.textContent = s.status; st.classList.toggle('warn', /Blowing|slow to/.test(s.status));
    drawTrace(s);
  };
  function drawTrace(s) {
    const cv = $('#trace'), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
    const dpr = window.devicePixelRatio || 1; if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const h = s.hist; if (h.length < 2) return;
    const t1 = s.t, X = t => (1 - (t1 - t) / 8) * W;
    g.strokeStyle = 'rgba(0,0,0,.09)'; g.beginPath(); g.moveTo(0, H * .3); g.lineTo(W, H * .3); g.moveTo(0, H * .62); g.lineTo(W, H * .62); g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = '#c77700'; g.beginPath(); h.forEach((p, i) => { const y = H * .3 - p[1] * 57.3 / 60 * H * .26; i ? g.lineTo(X(p[0]), y) : g.moveTo(X(p[0]), y); }); g.stroke();
    g.strokeStyle = '#0b6fa4'; g.beginPath(); h.forEach((p, i) => { const y = H * .62 + Math.min(4, Math.max(0, -p[2])) / 4 * H * .36; i ? g.lineTo(X(p[0]), y) : g.moveTo(X(p[0]), y); }); g.stroke();
    g.fillStyle = '#626a72'; g.font = '12px Inter, sans-serif'; g.fillText('Yaw ±60°', 6, 14); g.fillText('Depth 0–4 ft', 6, H * .62 - 6);
  }

  // ---------- advisor ----------
  const adv = store.get('adv', { spot: 'inlet', current: 'moderate', surf: 'small', light: 'night', bait: 'any', depth: 'mid', clarity: 'clear', from: 'shore' });
  if (!adv.from) adv.from = 'shore';
  const Q = [
    ['from', 'Fishing from', [['shore', 'Shore or surf'], ['boat', 'Boat'], ['kayak', 'Kayak']]],
    ['spot', 'Where', [['beach', 'Open beach'], ['rocks', 'Rocks or structure'], ['inlet', 'Inlet, jetty or rip'], ['bay', 'Calm bay or flats'], ['deep', 'Deep channel or bridge'], ['open', 'Open water, fish on bait']]],
    ['current', 'Current', [['slack', 'Slack'], ['moderate', 'Moderate'], ['hard', 'Hard']]],
    ['surf', 'Sea', [['flat', 'Flat'], ['small', 'Light chop, 1–3 ft'], ['big', 'Rough, 3–6 ft'], ['huge', 'Big, 6 ft+']]],
    ['light', 'Light', [['night', 'Night'], ['low', 'Dawn or dusk'], ['day', 'Daytime']]],
    ['depth', 'Fish are', [['top', 'Busting on top'], ['mid', 'Mid-water'], ['deep', 'Deep']]],
    ['bait', 'Bait around', [['any', 'Not sure'], ['bunker', 'Bunker'], ['herring', 'Herring'], ['mackerel', 'Mackerel'], ['sandeel', 'Sand eels'], ['squid', 'Squid'], ['mullet', 'Mullet'], ['silverside', 'Silversides']]],
    ['clarity', 'Water', [['clear', 'Clear'], ['stained', 'Stained'], ['dirty', 'Dirty']]]
  ];
  function renderAdvForm() {
    const f = $('#advForm');
    Q.forEach(([k, label, opts]) => {
      const d = document.createElement('div'); d.className = 'q'; d.innerHTML = `<b>${label}</b><div class="seg"></div>`; f.append(d);
      seg(d.querySelector('.seg'), opts, adv[k], v => { adv[k] = v; store.set('adv', adv); runAdvisor(); });
    });
  }
  const RULES = {
    darter: { spot: { inlet: 3, rocks: 1, deep: 1 }, current: { moderate: 2, hard: 3, slack: -1 }, surf: { huge: -1 }, light: { night: 1.5, low: .5 }, depth: { mid: 2, deep: .5 }, bait: { squid: 1.5, herring: 1, sandeel: .5 }, clarity: {} },
    bottle: { spot: { rocks: 2.5, beach: 1 }, current: { hard: -.5 }, surf: { big: 3, huge: 2.5, flat: -1 }, light: { night: 1, low: 1 }, depth: { mid: 1.5, top: .5 }, bait: { bunker: 1, herring: 1, mullet: .5 }, clarity: { stained: .5, dirty: .5 } },
    metallip: { spot: { bay: 1.5, rocks: 1, beach: .5 }, current: { slack: 2, moderate: 1, hard: -2 }, surf: { flat: 1.5, small: 1, big: -1, huge: -2 }, light: { night: 3, low: .5, day: -1 }, depth: { top: 2, mid: .5 }, bait: { bunker: 2, herring: 1.5, mackerel: 1.5, mullet: 1 }, clarity: {} },
    minnow: { spot: { bay: 3, beach: 1 }, current: { slack: 1, moderate: 1, hard: -1 }, surf: { flat: 1, small: 1, big: -1, huge: -2 }, light: { day: 1, low: 1.5 }, depth: { mid: 1.5 }, bait: { silverside: 2, herring: 1, sandeel: .5 }, clarity: { clear: .5 } },
    pencil: { spot: { beach: 1, rocks: 1, bay: .5 }, current: { hard: -.5 }, surf: { flat: 1, small: 2, big: 1 }, light: { low: 2.5, day: 1.5, night: -1.5 }, depth: { top: 3.5, deep: -2 }, bait: { bunker: 2, mackerel: 1.5, mullet: 2 }, clarity: {} },
    cupped: { spot: { bay: 1, beach: .5 }, current: { hard: -1 }, surf: { small: 2, flat: .5, huge: -1 }, light: { day: 2, low: 1.5, night: -2 }, depth: { top: 3, deep: -2 }, bait: { mullet: 2, bunker: 1 }, clarity: { stained: 1, dirty: 1.5 } },
    needle2: { spot: { beach: 1.5, deep: 3, inlet: 1 }, current: { moderate: 1, hard: 1.5 }, surf: { big: 1, huge: .5 }, light: { night: 2, low: 1 }, depth: { deep: 3.5, mid: .5, top: -2 }, bait: { sandeel: 4, silverside: 1 }, clarity: { clear: .5 } },
    needle3: { spot: { bay: 2, beach: 1.5 }, current: { slack: 1.5, hard: -1 }, surf: { flat: 2, small: 1.5, huge: -2 }, light: { night: 2.5, low: 1 }, depth: { top: 2.5, deep: -2 }, bait: { sandeel: 3, silverside: 1.5 }, clarity: { clear: .5 } },
    glide: { spot: { bay: 2, open: 2.5, rocks: .5 }, current: { slack: 2, moderate: .5, hard: -2 }, surf: { flat: 2, small: 1, big: -1.5, huge: -2.5 }, light: { day: 1.5, low: 1.5 }, depth: { mid: 2.5, top: .5 }, bait: { bunker: 2, mullet: 2, herring: 1.5, mackerel: 1 }, clarity: { clear: 1.5, dirty: -1 } },
    needle: { spot: { beach: 2, deep: 2.5, rocks: .5 }, current: { moderate: 1, hard: .5 }, surf: { small: .5, huge: -1 }, light: { night: 2, low: 1 }, depth: { deep: 3, mid: 1, top: -1 }, bait: { sandeel: 4, silverside: 1.5 }, clarity: { clear: .5 } }
  };
  const FROM = { boat: { pencil: 1, cupped: 1, minnow: 1, metallip: .5, glide: 1.5 }, kayak: { minnow: 1.5, needle: 1, pencil: .5, bottle: -.5, glide: 1 }, shore: { glide: -.5 } };
  const WHY = {
    spot: { inlet: 'built for moving water around inlets and rips', rocks: 'handles boulder fields and white water', bay: 'quiet enough for calm bays and flats', beach: 'casts well along open beaches', deep: 'gets down where deep fish hold' },
    current: { hard: 'holds in hard current', slack: 'still swims with no current to help', moderate: 'comes alive in moderate current' },
    light: { night: 'a proven night plug', low: 'a dawn and dusk producer', day: 'draws daytime strikes' },
    depth: { top: 'works right on top where fish are busting', mid: 'runs at mid depth', deep: 'gets down to deep fish' },
    surf: { big: 'stays in the water column in big surf', small: 'fits light surf', flat: 'shows well on flat water', huge: 'stays put in heavy surf' }
  };
  const CUR = { slack: 0, moderate: 1, hard: 2.2 };
  let advRecs = [];
  function recommend(a) {
    const scores = P.ORDER.map(k => {
      const r = RULES[k] || RULES[P.base(k)]; let s = RULES[k] ? 2 : 1.7, why = [];
      const bk = P.base(k), fr = (FROM[a.from] || {})[bk] || 0; s += fr;
      if (fr >= 1) why.push(a.from === 'boat' ? 'easy to work from a boat' : 'light enough to throw all day from a kayak');
      if (a.spot === 'open') { const o = { pencil: 3, cupped: 2.5, minnow: 1.5, needle: 1, metallip: -1 }[bk] || 0; s += o; if (o >= 2) why.push('shows up when fish are pushing bait on top'); }
      for (const q of ['spot', 'current', 'surf', 'light', 'depth', 'bait', 'clarity']) {
        const v = (r[q] || {})[a[q]] || 0; s += v;
        if (v >= 1.5 && WHY[q] && WHY[q][a[q]]) why.push(WHY[q][a[q]]);
        if (q === 'bait' && v >= 1.5) why.push('matches ' + P.BAITS[a.bait].name.toLowerCase() + ' in size and profile');
      }
      return { k, s, why };
    }).sort((x, y) => y.s - x.s);
    return scores.slice(0, 3).map(sc => {
      const c = P.defaultCfg(sc.k, a.bait !== 'any' ? a.bait : a.clarity === 'dirty' ? 'yellow' : a.light === 'night' ? 'black' : a.light === 'day' ? 'bone' : 'herring');
      const T = P.T[sc.k], notes = [];
      if (a.bait === 'bunker' || a.bait === 'mackerel') { c.len = Math.min(T.len[2], c.len + .75); notes.push('upsized for big bait'); }
      if (a.bait === 'silverside' || a.bait === 'sandeel') { c.len = Math.max(T.len[0], c.len - .5); c.girth = .92; notes.push('slimmed for small bait'); }
      c.wt = P.defWt(T, c.len, c.girth) * (T.wt / P.defWt(T, T.len[1], 1));
      if (a.surf === 'big' || a.surf === 'huge') { c.wt *= 1.15; c.hw.hook = bump(c.hw.hook); notes.push('heavier for rough water and wind'); }
      if (a.current === 'hard' && T.swim.kind === 'sub') {
        c.wt *= 1.1;
        if (P.base(sc.k) === 'darter') c.angle = Math.max(T.angle.min, c.angle - 7);
        if (P.base(sc.k) === 'bottle') c.angle = Math.max(T.angle.min, c.angle - 6);
        if (P.base(sc.k) === 'minnow') c.angle = Math.max(T.angle.min, c.angle - 4);
        notes.push('angle eased so it will not blow out in current');
      }
      if (a.depth === 'deep') {
        if (P.base(sc.k) === 'minnow') c.angle = Math.max(T.angle.min, c.angle - 8);
        if (P.base(sc.k) === 'needle') c.wt *= 1.2;
        if (P.base(sc.k) === 'darter') c.angle = Math.min(T.angle.max, c.angle + 5);
        if (P.base(sc.k) === 'metallip') c.angle = 62;
        notes.push('tuned to run deeper');
      }
      if (a.depth === 'top' && P.base(sc.k) === 'metallip') c.angle = 86;
      c.wt = +c.wt.toFixed(2);
      // suggest a retrieve speed from the model
      const cur = CUR[a.current];
      let reel = 1.2;
      if (T.swim.kind === 'sub') {
        const sw = P.phys.sweep(c).filter(p => p.bo < .25 && p.yaw > 3);
        const best = sw.length ? sw[Math.floor(sw.length * .35)].u : 1.2;
        reel = Math.max(0, best - cur);
      }
      const retrieve = T.swim.glide ? 'Count it down, then reel slowly so it swings side to side. Twitch and pause to make it glide.' : T.swim.kind === 'walk' ? 'Sweep the rod every second or so and take up slack; let it walk.' : T.swim.kind === 'pop' ? 'Sharp pop, pause, pop. Slow down in calm water.' :
        reel < .25 ? 'Barely turn the handle. Let the current swing it across.' : `About ${reel.toFixed(1)} ft/s (${(reel / 2.6).toFixed(1)} cranks a second)${cur ? ' with the current doing the rest' : ''}.`;
      return { ...sc, cfg: c, notes, reel, cur, retrieve };
    });
  }
  function bump(h) { const ks = Object.keys(P.HOOKS); return ks[Math.min(ks.length - 1, ks.indexOf(h) + 1)]; }
  const thumbs = {};
  let advImgT = 0;
  function advThumbs() {
    if (!gl) return;
    clearTimeout(advImgT);
    advImgT = setTimeout(() => {
      const S = P.R.studio;
      advRecs.forEach((r, i) => { S.setModel(r.cfg); const im = document.querySelector(`#advOut img[data-i="${i}"]`); if (im) im.src = S.snapshot(600, 420); });
      S.setModel(cfg);
    }, 120);
  }
  function runAdvisor() {
    advRecs = recommend(adv);
    const max = Math.max(...advRecs.map(r => r.s), 1);
    $('#advOut').innerHTML = advRecs.map((r, i) => `<div class="rec ${i ? '' : 'top'}"><img alt="" src="${thumbs[r.k] || ''}" data-i="${i}"><div class="b">
      <span class="tag">${i ? 'Also good' : 'Best match'}</span><h3 style="margin:0">${P.T[r.k].name}, ${fmtIn(r.cfg.len)}, ${fmtOz(r.cfg.wt)}</h3>
      <div class="mbar"><i style="width:${Math.round(r.s / max * 100)}%"></i></div>
      <ul>${(r.why.length ? r.why : ['a solid all-round choice here']).slice(0, 3).map(w => `<li>${esc(w[0].toUpperCase() + w.slice(1))}</li>`).join('')}${r.notes.length ? `<li>Pre-set: ${esc(r.notes.join(', '))}</li>` : ''}<li>Paint: ${esc(P.BAITS[r.cfg.paint.bait].name)}. Retrieve: ${esc(r.retrieve)}</li></ul>
      <div class="row" style="margin-top:6px"><button class="btn pri" data-i="${i}" data-a="build">Build this</button><button class="btn" data-i="${i}" data-a="swim">Watch it swim</button></div></div></div>`).join('');
    advThumbs();
  }
  $('#advOut').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const r = advRecs[+b.dataset.i]; pushUndo(); cfg = JSON.parse(JSON.stringify(r.cfg)); renderAll(); changed('tpl');
    if (gl) { P.R.pool.ctrl.current = r.cur; P.R.pool.ctrl.reel = T_kind(r.k) === 'sub' ? r.reel : 1; sw.reel.set(P.R.pool.ctrl.reel); sw.cur.set(r.cur); poolRebuild = true; defaultStyle(); }
    location.hash = b.dataset.a;
  };
  const T_kind = k => P.T[k].swim.kind;

  // ---------- order ----------
  function price() {
    const T = P.T[cfg.tpl], p = cfg.paint, tier = P.paintTier(cfg);
    const items = cfg.blank ? [[T.name + ' blank, sealed, wired and primed', P.blankPrice(T)]] : [[T.name + ', wired, rigged and clear coated', T.price]];
    const ws = P.wsys(cfg), rg = P.rig(cfg);
    if (T.joint === 'opt' && cfg.joint) items.push(['Jointed body', P.JOINT_ADD]);
    if (P.WSYS[ws].add) items.push([P.WSYS[ws].name, P.WSYS[ws].add]);
    if (P.hasRelief(cfg)) items.push(['Molded detail', P.RELIEF_ADD]);
    if (cfg.blank) { const each = items.reduce((s, i) => s + i[1], 0), sub = each * qty, disc = qty >= 3 ? Math.round(sub * .1) : 0; return { items, each, sub, disc, total: sub - disc }; }
    if (tier.add) items.push([tier.name, tier.add]);
    if (p.finish === 'pearl' || p.finish === 'flake') items.push([P.FINISHES[p.finish] + ' finish', 5]);
    if (cfg.eye.style === '3d') items.push(['3D domed eyes', 2]);
    if (rg.dress === 'bucktail') items.push(['Bucktail tail', 6]);
    if (rg.dress === 'feather') items.push(['Feather tail', 4]);
    if (cfg.hw.finish === 'black') items.push(['Black nickel hooks', 3]);
    const each = items.reduce((s, i) => s + i[1], 0);
    const sub = each * qty, disc = qty >= 3 ? Math.round(sub * .1) : 0;
    return { items, each, sub, disc, total: sub - disc };
  }
  function specRows() {
    const d = P.phys.derive(cfg), T = d.T;
    return [['Shape', T.name], ['Length', fmtIn(cfg.len)], ['Body diameter', fmtIn(d.dm.D)], ['Finished weight', fmtOz(cfg.wt) + ' (' + Math.round(cfg.wt * 28.35) + ' g)'],
      [T.angle.label, T.angle.unit === 'in' ? cfg.angle.toFixed(2) + ' in' : (+cfg.angle).toFixed(T.angle.step < 1 ? 1 : 0) + T.angle.unit],
      ['In salt water', d.buoy === 'Sinks' ? 'Sinks about ' + d.vTerm.toFixed(1) + ' ft/s' : d.buoy],
      ...(P.jointed(cfg) ? [['Body', 'Jointed, two sections on a stainless hinge']] : []),
      ['Inside', P.WSYS[P.wsys(cfg)].name], ...(P.hasRelief(cfg) ? [['Molded detail', (r => [r.gill && 'gill plates', r.scale && 'scales', r.fin && 'fin rays'].filter(Boolean).join(', '))(P.relief(cfg))]] : []),
      ['Projected cast', (c => c.lo + ' to ' + c.hi + ' yd surf rod, ')(P.phys.cast(cfg)) + (c => c.lo + ' to ' + c.hi + ' yd boat rod')(P.phys.cast(cfg, P.phys.BOAT))],
      ...(cfg.blank ? [['Finish', 'Unpainted blank, primed white, no eyes or hooks']] : [['Paint', (P.BAITS[cfg.paint.bait] ? P.BAITS[cfg.paint.bait].name : 'Custom') + ', ' + P.PATTERNS[cfg.paint.pattern].toLowerCase() + ', ' + P.FINISHES[cfg.paint.finish].toLowerCase()],
      ['Eyes', cfg.eye.style === 'none' ? 'None' : cfg.eye.size + ' mm ' + (cfg.eye.style === '3d' ? '3D' : 'painted')],
      ['Hooks', (rg => rg.n + ' × ' + cfg.hw.hook + ' 4X ' + rg.word + ', ' + (cfg.hw.finish === 'black' ? 'black nickel' : 'tinned') + (rg.dress !== 'none' ? ', ' + rg.dress + (rg.tail === 'flag' ? ' tail flag with no hook' : ' tail') : ''))(P.rig(cfg))]])];
  }
  function renderOrder() {
    if (gl) { try { $('#snap').src = P.R.studio.snapshot(1280, 720); } catch (e) { } }
    $('#pName').value = cfg.name || '';
    $('#specT').innerHTML = specRows().map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('') +
      (cfg.blank ? '' : `<tr><td>Colors</td><td><span class="dots">${['back', 'side', 'belly', 'pat'].map(k => `<i style="background:${esc(cfg.paint[k])}"></i>`).join('')}</span></td></tr>`);
    const m = metrics(cfg), T = P.T[cfg.tpl], rg = P.rig(cfg), nh = rg.n;
    const inc = cfg.blank ? ['ASA body, sealed and primed white', 'Through-wired in .051 stainless with belly and tail loops', 'Ballast set for ' + fmtOz(cfg.wt), 'No paint, eyes, hooks or clear coat']
      : ['ASA body, through-wired in .051 stainless', 'Ballast set so it finishes at ' + fmtOz(cfg.wt), P.paintTier(cfg).name + ' under two coats of epoxy', (cfg.eye.style === 'none' ? 'No eyes' : cfg.eye.size + ' mm ' + (cfg.eye.style === '3d' ? '3D' : 'painted') + ' eyes'), nh + ' × ' + cfg.hw.hook + ' 4X ' + rg.word + ' on split rings' + (rg.dress !== 'none' ? ', ' + rg.dress + (rg.tail === 'flag' ? ' tail flag' : ' tail') : '')];
    if (P.jointed(cfg)) inc.splice(1, 0, 'Two body sections joined by a stainless hinge');
    if (P.wsys(cfg) !== 'fixed') inc.splice(2, 0, P.wsys(cfg) === 'rattle' ? 'Loose steel ball rattle in a sealed chamber' : 'Sliding steel weight for longer casts');
    if (P.hasRelief(cfg)) inc.splice(1, 0, 'Molded-in detail: ' + (r => [r.gill && 'gill plates', r.scale && 'scales', r.fin && 'fin rays'].filter(Boolean).join(', '))(P.relief(cfg)));
    $('#getT').innerHTML = `<p style="margin:0">${describe(cfg, m).map(esc).join(' ')}</p><ul>${inc.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    renderPrice(); renderBox();
  }
  function renderPrice() {
    const p = price();
    $('#priceT').innerHTML = p.items.map(([a, b]) => `<tr><td>${esc(a)}</td><td>$${b}</td></tr>`).join('') +
      (qty > 1 ? `<tr><td>× ${qty}</td><td>$${p.sub}</td></tr>` : '') + (p.disc ? `<tr><td>Three or more</td><td>−$${p.disc}</td></tr>` : '') +
      `<tr class="tot"><td>Total</td><td>$${p.total}</td></tr>`;
    $('#qv').textContent = qty;
    $('#navOrder').innerHTML = 'Order<span class="np"> · $' + p.each + '</span>';
  }
  $('#qm').onclick = () => { qty = Math.max(1, qty - 1); renderPrice(); };
  $('#qp').onclick = () => { qty = Math.min(50, qty + 1); renderPrice(); };
  $('#pName').oninput = e => { cfg.name = e.target.value; store.set('cfg', cfg); };
  function renderBuild() {
    const b = P.phys.buildSheet(cfg);
    const rows = [['Body volume', b.volCc.toFixed(1) + ' cm³'], ['Target finished mass', Math.round(b.target) + ' g'],
      [b.light ? 'Shell, 1.2 mm ASA walls' : 'Shell, 1.6 mm ASA walls', Math.round(b.shell) + ' g'], [b.light ? 'Core at 8% gyroid infill' : 'Core at 15% gyroid infill', Math.round(b.core) + ' g'], ['Wire, hangers, rings, hooks' + (P.T[cfg.tpl].lip ? ', lip' : ''), Math.round(b.hw) + ' g'], ['Paint and epoxy', Math.round(b.epoxy) + ' g'],
      ['Ballast to add', b.ballast > 0 ? Math.round(b.ballast) + (b.wsys === 'fixed' ? ' g lead shot in epoxy' : b.wsys === 'rattle' ? ' g of loose steel balls, chamber left dry and capped' : ' g steel ball or slug, free to slide in the track') : 'None: this build is too light to carry ballast' + (b.wsys !== 'fixed' ? ', so the ' + (b.wsys === 'rattle' ? 'rattle' : 'sliding weight') + ' cannot be fitted. Ask the buyer to add weight' : '')],
      ...(b.joint ? [['Joint', 'Cut at ' + (b.joint * b.d.dm.L * 25.4).toFixed(0) + ' mm from nose; wire each section with a loop at the cut and link the loops']] : []),
      ['Ballast chamber', b.chamber ? `${(b.chamber.r * 2 * 25.4).toFixed(1)} mm bore, ${((b.chamber.x0) * 25.4).toFixed(0)}–${((b.chamber.x1) * 25.4).toFixed(0)} mm from nose` : '—'],
      ['Belly hanger holes', b.hangers.map(x => (x * 25.4).toFixed(0) + ' mm').join(', ') + ' from nose'], ['Through-wire', '.051 stainless, cut ' + b.wire.toFixed(1) + ' in']];
    $('#buildT').innerHTML = rows.map(([a, v]) => `<tr><td>${esc(a)}</td><td>${esc(v)}</td></tr>`).join('');
  }
  let dl = null, dlTried = false;
  async function getDl() {
    if (dlTried) return dl; dlTried = true;
    try { if (window.claude && window.claude.use) dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]); } catch (e) { dl = null; }
    return dl;
  }
  async function saveStl(half) {
    const b = P.phys.buildSheet(cfg);
    const name = (cfg.name || P.T[cfg.tpl].name).replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '') || 'plug';
    let buf;
    const rel = P.hasRelief(cfg), segs = rel ? 192 : 128, L = cfg.len;
    const ranges = b.joint ? [[0, b.joint * L - .04], [b.joint * L + .04, L]] : [null];
    const parts = [];
    for (const range of ranges) {
      const s = P.geo.solid(cfg, { segs, half, chamber: b.chamber, relief: rel, range });
      const gap = (s.dm.R * s.dm.hS * 2 * 25.4) + 12;
      parts.push({ tris: s.tris });
      if (half) parts.push({ tris: s.tris, mirrorY: true, ty: gap });
    }
    buf = P.geo.stl(parts);
    const fn = `${name}-${cfg.len}in-${half ? 'halves' : 'body'}.stl`;
    return saveFile(fn, new Blob([buf], { type: 'model/stl' }), $('#stlMsg'));
  }
  async function saveFile(fn, blob, msg) {
    const d = await getDl();
    if (d) {
      try { await d.save({ filename: fn, data: blob }); msg.textContent = 'Saved ' + fn; return; }
      catch (e) { if (e && e.code === 'declined') { msg.textContent = 'Download cancelled.'; return; } }
    }
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.append(a); a.click(); a.remove();
      msg.textContent = 'If nothing downloaded, this view blocks downloads; open the page in a browser tab.';
    } catch (e) { msg.textContent = 'Downloads are not available in this view.'; }
  }
  // ---------- shop bench (maker page, not linked from the store) ----------
  const fileName = () => (cfg.name || P.T[cfg.tpl].name).replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '') || 'plug';
  let decal = null;
  function renderMaker() {
    const T = P.T[cfg.tpl], tier = P.paintTier(cfg);
    $('#mSpec').innerHTML = specRows().map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
    renderBuild();
    decal = null;
    const prev = $('#decPrev'), btn = $('#decDl');
    if (cfg.blank) { prev.style.display = 'none'; btn.disabled = true; $('#decNote').textContent = 'This order is an unpainted blank, so there is no decal.'; }
    else {
      btn.disabled = false;
      $('#decNote').textContent = (tier.key === 'solid' ? 'This is a plain scheme that is quicker to spray, but the sheet is here if you want it. ' : '') + 'One decal per side, true size, with a spare set when it fits. Silver flash and pearl do not print: spray those on the body first, then lay the decal over them.';
      try {
        decal = P.paint.decalSheet(cfg, `${cfg.name || T.name}, ${fmtIn(cfg.len)}`);
        const pv = document.createElement('canvas'); pv.width = 850; pv.height = 1100; pv.getContext('2d').drawImage(decal, 0, 0, 850, 1100);
        prev.src = pv.toDataURL('image/jpeg', .85); prev.style.display = 'block';
      } catch (e) { prev.style.display = 'none'; $('#decMsg').textContent = 'Could not draw the decal sheet in this browser.'; }
    }
    const b = P.phys.buildSheet(cfg);
    const steps = ['Print the clamshell halves in white ASA, flat side down.' + (b.joint ? ' The file holds both body sections.' : ''), 'Lay the .051 wire in the groove with the belly swivels, ' + (b.joint ? 'one wire per section with a loop at the cut and the two loops linked, ' : '') + (b.ballast > 0 ? (b.wsys === 'fixed' ? 'fill the ballast chamber with ' + Math.round(b.ballast) + ' g of shot in epoxy, ' : b.wsys === 'rattle' ? 'drop ' + Math.round(b.ballast) + ' g of loose steel balls in the chamber and keep glue out of it, ' : 'drop the ' + Math.round(b.ballast) + ' g steel weight in its track and keep glue out of it, ') : '') + 'and glue the halves.', 'Sand the seam, seal, and prime white.' + (P.hasRelief(cfg) ? ' Go light on primer so the molded detail stays crisp.' : '')];
    if (!cfg.blank) steps.push(tier.key === 'solid' ? 'Spray the back and belly colors.' : 'Spray any solid base color, silver or pearl, then apply the left and right decals and let them dry overnight.', 'Set the eyes on the printed rings, then two coats of epoxy on the turner.', 'Fit split rings, hooks and any tail dressing. Float test before it ships.');
    else steps.push('Float test, then bag it with a note that the buyer needs to seal over their own paint.');
    $('#mSteps').innerHTML = steps.map(x => `<li>${esc(x)}</li>`).join('');
  }
  $('#decDl').onclick = () => { if (!decal) return; decal.toBlob(bl => saveFile(`${fileName()}-${cfg.len}in-decals.png`, bl, $('#decMsg')), 'image/png'); };
  $('#mLoad').onclick = () => {
    const m = $('#mMsg');
    try {
      let code = $('#mCode').value.trim(); const at = code.lastIndexOf('Design code:'); if (at >= 0) code = code.slice(at + 12).trim();
      const c = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s+/g, '')))));
      if (!c || !P.T[c.tpl] || !c.paint || !c.eye || !c.hw) throw 0;
      const d = P.defaultCfg(c.tpl, P.BAITS[c.paint.bait] ? c.paint.bait : 'bunker');
      pushUndo();
      cfg = Object.assign(d, c, { paint: Object.assign(d.paint, c.paint), eye: Object.assign(d.eye, c.eye), hw: Object.assign(d.hw, c.hw) });
      renderAll(); changed('tpl'); renderMaker(); m.textContent = 'Loaded.';
    } catch (e) { m.textContent = 'That code could not be read. Paste the whole line after "Design code:".'; }
  };
  $('#stlWhole').onclick = () => saveStl(false);
  $('#stlHalves').onclick = () => saveStl(true);
  function summaryText(f) {
    const p = price();
    return [`Plug order request${cfg.name ? ': ' + cfg.name : ''}`, ...specRows().map(([a, b]) => `${a}: ${b}`),
      `Colors: back ${cfg.paint.back}, sides ${cfg.paint.side}, belly ${cfg.paint.belly}, pattern ${cfg.paint.pat}`,
      `Eye position ${(cfg.eye.pos * cfg.len).toFixed(2)} in from nose, iris ${cfg.eye.iris}`,
      `Quantity: ${qty}`, `Total: $${p.total}`, f ? `From: ${f.n} <${f.e}>` : '', f && f.notes ? `Notes: ${f.notes}` : '',
      `Design code: ${btoa(unescape(encodeURIComponent(JSON.stringify(cfg))))}`].filter(Boolean).join('\n');
  }
  $('#oForm').onsubmit = e => {
    e.preventDefault();
    const f = { n: $('#oN').value.trim(), e: $('#oE').value.trim(), notes: $('#oNotes').value.trim() };
    const txt = summaryText(f);
    $('#oOut').innerHTML = `<p class="small" style="margin:0 0 6px">Your request is ready. Copy it and send it by email or text; online checkout is not connected yet.</p><pre id="oTxt"></pre><button class="btn" type="button" id="oCopy">Copy request</button>`;
    $('#oTxt').textContent = txt;
    $('#oCopy').onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('Copied'); } catch (er) { toast('Select the text and copy it'); } };
  };
  function renderBox() {
    const box = store.get('box', []);
    $('#box').innerHTML = box.length ? box.map((b, i) => `<div class="card"><img alt="" src="${esc(b.img || '')}"><div class="b"><b>${esc(b.cfg.name || P.T[b.cfg.tpl].name)}</b><span class="spec">${fmtIn(b.cfg.len)} · ${fmtOz(b.cfg.wt)}</span><div class="row"><button class="btn" data-i="${i}" data-a="load">Load</button><button class="btn" data-i="${i}" data-a="del" aria-label="Remove">Remove</button></div></div></div>`).join('') : '<p class="small" style="margin:0">Nothing saved yet.</p>';
  }
  $('#saveBox').onclick = () => {
    const box = store.get('box', []);
    let img = ''; try { img = gl ? P.R.studio.snapshot(480, 270) : ''; } catch (e) { }
    box.unshift({ cfg: JSON.parse(JSON.stringify(cfg)), img }); store.set('box', box.slice(0, 12)); renderBox(); toast('Saved to your tackle box');
  };
  $('#box').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const box = store.get('box', []), i = +b.dataset.i;
    if (b.dataset.a === 'del') { box.splice(i, 1); store.set('box', box); renderBox(); return; }
    pushUndo(); cfg = JSON.parse(JSON.stringify(box[i].cfg)); renderAll(); changed('tpl'); renderOrder(); toast('Loaded');
  };

  // ---------- gallery + thumbnails ----------
  function renderGallery() {
    $('#gallery').innerHTML = P.ORDER.map(k => { const T = P.T[k]; return `<button class="prod" data-k="${k}"><img alt="${T.name}" data-k="${k}"><b>${T.name}</b><span>${esc(T.short)} · ${T.len[0]}–${T.len[2]} in</span><i>From $${T.price}</i></button>`; }).join('')
      + `<a class="prod alt" href="#advisor"><div><b>Not sure which one?</b><span>Tell us the water, the light and the bait. We will pick the shape, size and color.</span><i>Find a plug for tonight</i></div></a>`;
    $('#gallery').onclick = e => { const b = e.target.closest('button'); if (!b) return; setTemplate(b.dataset.k); location.hash = 'build'; };
    $('#footShapes').innerHTML = P.ORDER.map(k => `<a href="#build" data-k="${k}">${P.T[k].name}</a>`).join('');
    $('#footShapes').onclick = e => { const b = e.target.closest('a'); if (b) setTemplate(b.dataset.k); };
  }
  function makeThumbs() {
    if (!gl) return;
    const keep = JSON.stringify(cfg);
    const S = P.R.studio;
    const baits = { darter: 'yellowwhite', bottle: 'bunker', metallip: 'blurple', minnow: 'silverside', pencil: 'mackerel', cupped: 'parrot', needle: 'sandeel', darter2: 'yellow', bottle2: 'bluewhite', needle2: 'black', needle3: 'bone', stubby: 'olivewhite', slant: 'herring', walker: 'bone', flared: 'redhead', glide: 'bunker' };
    let i = 0;
    const next = () => {
      if (i >= P.ORDER.length) { try { $('#swimBanner').src = P.R.pool.snapshot(1400, 620, P.defaultCfg('darter', 'bunker')); } catch (e) { } P.R.pool.setModel(cfg); defaultStyle(); P.R.pool.resetCam(); S.setModel(JSON.parse(keep)); return; }
      const k = P.ORDER[i++];
      const c = P.defaultCfg(k, baits[k]);
      S.setModel(c);
      thumbs[k] = S.snapshot(720, 540);
      $$(`img[data-k="${k}"]`).forEach(im => im.src = thumbs[k]);
      setTimeout(next, 30);
    };
    next();
  }

  function renderAll() { renderTplChips(); renderShape(); renderFine(); renderPaint(); renderEyes(); renderHW(); renderTune(); renderStyleSeg(); }

  // ---------- boot ----------
  renderGallery(); renderAll(); renderAdvForm(); renderSwimControls(); refreshStats();
  if (gl) {
    makeThumbs();
    P.R.studio.setModel(cfg);
    P.R.pool.setModel(cfg); defaultStyle(); P.R.pool.resetCam();
    const lm = $('#loadMsg'); lm && lm.remove();
  }
  schedulePredict();
  go();
  P.app = { get cfg() { return cfg; } };
}
