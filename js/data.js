/* Template, bait and option data. Dimensions in inches and ounces. */
window.P = window.P || {};
(function (P) {
  P.BRAND = 'Tiderip Plug Works';

  // st = [fraction of length, diameter in inches] at planLen. dScale: how diameter grows with length.
  // swim: tuned constants for the physics-lite model (see phys.js).
  P.T = {
    darter: {
      name: 'Riptide Darter', short: 'Blunt slot-face darter',
      use: 'Inlets, rips and moving water. Floats, swims 2 to 3 ft down with a wide side-to-side dart.',
      planLen: 6.625, st: [[0, .66], [.07, .8], [.17, .93], [.3, 1.02], [.5, 1.05], [.7, 1.03], [.84, .9], [.93, .72], [1, .42]],
      hS: .97, wS: 1.06, noseCap: .35, tailCap: .25,
      len: [5.5, 6.625, 7.75], wt: 2.375, feat: 'slot',
      angle: { label: 'Mouth cut angle', unit: '°', min: 30, def: 45, max: 58, hint: 'Steeper cut digs harder and darts wider, but blows out sooner.' },
      lip: null, hangers: [.42], tail: true, hook: '3/0', tie: 'slot', price: 45, src: 'pub',
      swim: { kind: 'sub', cl: 1.5, St: .11, fK: .42, amp: 30, mu: 3.0, umin: .35, ub: 2.6, roll: .3, dive: 7, dmax: 3.2, lat: 3.4, wander: .75, pivot: .25 }
    },
    bottle: {
      name: 'Breaker Bottle', short: 'Scoop-face swimmer',
      use: 'White water and rough surf. Wide, rolling swim just under the surface.',
      planLen: 4.625, st: [[0, 1.0], [.07, 1.1], [.15, 1.0], [.26, .78], [.4, .96], [.55, 1.08], [.68, 1.08], [.83, .92], [.92, .7], [1, .4375]],
      dScale: .82, hS: 1, wS: .9, noseCap: .12, tailCap: .3,
      len: [5, 6, 7.25], wt: 2.375, feat: 'scoop',
      angle: { label: 'Face angle', unit: '°', min: 20, def: 32, max: 48, hint: 'More face angle means a wider roll and a shallower run.' },
      lip: null, hangers: [.43], tail: true, hook: '3/0', tie: 'face', price: 48, src: 'pub',
      swim: { kind: 'sub', cl: 1.0, fK: .95, amp: 18, mu: 1.0, umin: .45, ub: 3.4, roll: 1.1, dive: 6.5, dmax: 2.2, lat: 1.4, wander: .18, pivot: .3 }
    },
    metallip: {
      name: 'Metal-lip swimmer', short: 'Wide, slow surface swimmer',
      use: 'Calm to moderate water at night. Slow, wide wobble that wakes on the surface.',
      planLen: 6.5, st: [[0, .8], [.05, 1.05], [.15, 1.25], [.35, 1.38], [.57, 1.36], [.79, 1.1], [1, .66]],
      hS: 1, wS: 1, noseCap: .3, tailCap: .35,
      len: [4.5, 6, 7.25], wt: 2.6, feat: 'none',
      angle: { label: 'Lip bend', unit: '°', min: 55, def: 80, max: 89, hint: 'Near 90° wakes on top; bend it down toward the body to run subsurface.' },
      lip: { type: 'metal', w: 1.25, l: 1.05 }, hangers: [.25, .67], tail: true, hook: '3/0', tie: 'lip', price: 50, src: 'pub',
      swim: { kind: 'sub', cl: .58, rollK: 1.5, fK: .5, amp: 26, mu: 1.4, umin: .3, ub: 2.5, roll: .6, dive: 3, dmax: .6, lat: 2.0, wander: .25, pivot: .28 }
    },
    minnow: {
      name: 'Lipped minnow', short: 'Tight-wobble bill plug',
      use: 'Calm bays, flats and light current. Tight, fast wobble and a long cast.',
      planLen: 6, st: [[0, .62], [.08, .8], [.25, .92], [.5, .85], [.75, .62], [.9, .45], [1, .34]],
      hS: 1.22, wS: .78, noseCap: .45, tailCap: .3,
      len: [4.75, 6, 7.25], wt: 1.3, feat: 'none',
      angle: { label: 'Bill angle', unit: '°', min: 12, def: 25, max: 50, hint: 'Flatter bill dives deeper; steeper bill runs shallow and wider.' },
      lip: { type: 'bill', w: .62, l: .78 }, hangers: [.33, .62], tail: true, hook: '1/0', tie: 'bill', price: 38, src: 'est', joint: 'opt', jw: 1, jg: 1.6,
      swim: { kind: 'sub', cl: 2.7, fK: 2.0, amp: 10, mu: .6, umin: .45, ub: 4.6, roll: .9, dive: 4, dmax: 3.3, lat: .8, wander: .06, pivot: .32 }
    },
    pencil: {
      name: 'Pencil popper', short: 'Tail-weighted topwater',
      use: 'Topwater over calm to moderate water. Walks and throws spray on a sweeping rod.',
      planLen: 8.125, st: [[0, .6], [.2, .85], [.4, 1.1], [.6, 1.35], [.72, 1.44], [.86, 1.3], [1, .7]],
      hS: 1, wS: 1, noseCap: .5, tailCap: .3,
      len: [6, 7, 8.25], wt: 2.5, feat: 'none',
      angle: { label: 'Tail weighting', unit: '%', min: 40, def: 65, max: 85, hint: 'Share of ballast in the tail. More stands it up and widens the walk.' },
      lip: null, hangers: [.42], tail: true, hook: '3/0', tie: 'nose', price: 40, src: 'pub',
      swim: { kind: 'walk', walk: 48, roll: .25, pivot: .35 }
    },
    cupped: {
      name: 'Cupped popper', short: 'Chugging topwater',
      use: 'Topwater in chop. Chugs, spits and calls fish up from below.',
      planLen: 6, st: [[0, .96], [.1, .88], [.25, .94], [.45, 1.08], [.6, 1.16], [.74, 1.1], [.87, .86], [1, .44]],
      hS: 1, wS: 1, noseCap: 0, tailCap: .3,
      len: [5, 6, 7], wt: 2.0, feat: 'cup',
      angle: { label: 'Cup depth', unit: 'in', min: .1, def: .28, max: .45, step: .01, hint: 'Deeper cup throws more water and a louder pop.' },
      lip: null, hangers: [.45], tail: true, hook: '3/0', tie: 'cup', price: 40, src: 'est',
      swim: { kind: 'pop', roll: .2, pivot: .35 }
    },
    needle: {
      name: 'Nightshift Needle', short: 'Sinking sand-eel needle',
      use: 'Calm to moderate water with sand eels. Long cast, slow subtle swim.',
      planLen: 7.5, st: [[0, .36], [.12, .5], [.3, .66], [.45, .76], [.58, .8], [.72, .74], [.88, .54], [1, .32]],
      hS: 1, wS: 1, noseCap: .6, tailCap: .4,
      len: [5.25, 6.375, 7.5], wt: 1.5, feat: 'none',
      angle: { label: 'Nose taper', unit: '°', min: 1, def: 2.5, max: 4.5, step: .1, hint: 'A longer, sharper nose casts farther; a blunter nose swims a touch wider.' },
      lip: null, hangers: [.43], tail: true, hook: '2/0', tie: 'nose', price: 35, src: 'pub',
      swim: { kind: 'sub', cl: 0, fK: .75, amp: 6, mu: .8, umin: .25, ub: 6, roll: .25, dive: 0, lat: .6, wander: .22, pivot: .35 }
    },
    darter2: {
      base: 'darter',
      name: 'Slipstream Darter', short: 'Slim classic darter',
      use: 'The classic rip darter: full shoulders, long sloped forehead and a thin tail. Floats, digs 2 to 3 ft and darts side to side in current.',
      planLen: 6.25, st: [[0, 0.848], [.08, 1.04], [.2, 1.17], [.33, 1.23], [.45, 1.19], [.6, 1.02], [.76, 0.784], [.9, 0.551], [1, 0.403]],
      hS: 1.05, wS: .95, noseCap: .35, tailCap: .25,
      len: [5.5, 6.25, 7.25], wt: 2.375, feat: 'slot',
      angle: { label: 'Mouth cut angle', unit: '°', min: 25, def: 35, max: 50, hint: 'Steeper cut digs harder and darts wider, but blows out sooner.' },
      lip: null, hangers: [.4], tail: true, hook: '3/0', tie: 'slot', price: 45, src: 'pub',
      swim: { kind: 'sub', cl: .76, St: .11, fK: .42, amp: 30, mu: 3.0, umin: .35, ub: 2.6, roll: .3, dive: 7, dmax: 3.2, lat: 3.4, wander: .75, pivot: .25 }
    },
    bottle2: {
      base: 'bottle',
      name: 'Undertow Bottle', short: 'Small-neck bottle swimmer',
      use: 'The classic casting bottle: round head, tight neck and a full belly. Digs in and holds in white water and sweeping current.',
      planLen: 6, st: [[0, 1.1], [0.04, 1.28], [0.13, 1.28], [0.17, 1.08], [0.23, 0.792], [0.29, 0.836], [0.38, 1.08], [0.5, 1.28], [0.62, 1.25], [0.78, 0.968], [0.92, 0.638], [1, 0.462]],
      hS: 1, wS: 1, noseCap: .12, tailCap: .3,
      len: [5, 6, 7], wt: 2.375, feat: 'scoop',
      angle: { label: 'Face angle', unit: '°', min: 10, def: 18, max: 30, hint: 'More face angle means a wider roll and a shallower run.' },
      lip: null, hangers: [.45], tail: true, hook: '3/0', tie: 'face', price: 48, src: 'pub',
      swim: { kind: 'sub', cl: 1.17, fK: .95, amp: 18, mu: 1.0, umin: .45, ub: 3.4, roll: 1.1, dive: 4.6, dmax: 2.2, lat: 1.4, wander: .18, pivot: .3 }
    },
    needle2: {
      base: 'needle',
      name: 'Sandspear', short: 'Slim fast-sinking needle',
      use: 'Pencil-thin and heavy for its size. Casts into the wind, gets down fast and matches sand eels in deeper cuts.',
      planLen: 7, st: [[0, .4], [.22, .56], [.34, .64], [.9, .64], [1, .46]],
      hS: 1, wS: 1, noseCap: .6, tailCap: .4,
      len: [6, 7, 8], wt: 1.75, feat: 'none',
      angle: { label: 'Nose taper', unit: '°', min: 1, def: 2.5, max: 4.5, step: .1, hint: 'A longer, sharper nose casts farther; a blunter nose swims a touch wider.' },
      lip: null, hangers: [.43], tail: true, hook: '2/0', tie: 'nose', price: 35, src: 'pub',
      swim: { kind: 'sub', cl: 0, fK: .75, amp: 6, mu: .8, umin: .25, ub: 6, roll: .25, dive: 0, lat: .6, wander: .15, pivot: .35 }
    },
    needle3: {
      base: 'needle',
      name: 'Driftline', short: 'Fat floating wake needle',
      use: 'A thick floating needle for calm nights. Crawl it and it pushes a V-wake across the surface.',
      planLen: 7.25, st: [[0, .55], [.2, .86], [.34, 1.0], [.8, 1.0], [.93, .8], [1, .6]],
      hS: 1, wS: 1, noseCap: .6, tailCap: .4,
      len: [6, 7.25, 8.5], wt: 2.0, feat: 'none',
      angle: { label: 'Nose taper', unit: '°', min: 1, def: 2.5, max: 4.5, step: .1, hint: 'A longer, sharper nose casts farther; a blunter nose swims a touch wider.' },
      lip: null, hangers: [.43], tail: true, hook: '3/0', tie: 'nose', price: 38, src: 'pub',
      swim: { kind: 'sub', cl: 0, fK: .75, amp: 6, mu: .8, umin: .25, ub: 6, roll: .25, dive: 0, lat: .6, wander: .35, pivot: .35 }
    },
    slant: {
      base: 'bottle',
      name: 'Ditch Slider', short: 'Slant-face canal swimmer',
      use: 'An old canal design with a long angled face and no lip. Casts like a brick, digs deep in heavy current and rolls as it swims.',
      planLen: 7.5, st: [[0, 1.0], [.167, 1.0], [.333, 1.6875], [.433, 1.75], [.667, 1.3125], [.8, .875], [1, .75]],
      dish: .02, hS: 1, wS: 1, noseCap: .12, tailCap: .3,
      len: [6, 7.5, 8], wt: 3.5, feat: 'scoop',
      angle: { label: 'Face angle', unit: '°', min: 50, def: 60, max: 68, hint: 'A longer, flatter face digs deeper and rolls more; a steeper one runs shallower.' },
      lip: null, hangers: [.42], tail: true, hook: '4/0', tie: 'face', price: 52, src: 'pub',
      swim: { kind: 'sub', cl: 1.8, fK: .95, amp: 18, mu: 1.0, umin: .45, ub: 3.4, roll: 1.1, dive: 16, dmax: 4.5, lat: 1.4, wander: .18, pivot: .3 }
    },
    walker: {
      base: 'pencil',
      name: 'Sidewinder', short: 'Walk-the-dog surf walker',
      use: 'A tail-weighted walker. Short, quick jerks make it zig-zag and splash across calm to moderate water.',
      planLen: 6.75, st: [[0, .375], [.222, 1.0], [.333, 1.125], [.667, .9375], [1, .625]],
      hS: 1, wS: 1, noseCap: .5, tailCap: .3,
      len: [5, 6.75, 9], wt: 2.1, feat: 'none',
      angle: { label: 'Tail weighting', unit: '%', min: 40, def: 65, max: 85, hint: 'Share of ballast in the tail. More stands it up and widens the walk.' },
      lip: null, hangers: [.33], tail: true, hook: '2/0', tie: 'nose', price: 40, src: 'pub',
      swim: { kind: 'walk', walk: 58, roll: .25, pivot: .35 }
    },
    flared: {
      base: 'cupped',
      name: 'Spraymaker', short: 'Flared-face popper',
      use: 'A wide flared face on a thin neck. Catches a lot of water and throws spray; pop it hard in rough water, gently on calm days.',
      planLen: 5.5, st: [[0, 1.06], [.07, 1.05], [.15, .9], [.25, .64], [.33, .68], [.45, .92], [.58, 1.05], [.68, 1.05], [.8, .88], [.92, .6], [1, .36]],
      hS: 1, wS: 1, noseCap: 0, tailCap: .3,
      len: [4.5, 5.5, 6.5], wt: 1.75, feat: 'cup',
      angle: { label: 'Cup depth', unit: 'in', min: .08, def: .18, max: .3, step: .01, hint: 'Deeper cup throws more water and a louder pop.' },
      lip: null, hangers: [.45], tail: true, hook: '3/0', tie: 'cup', price: 40, src: 'est',
      swim: { kind: 'pop', roll: .2, pivot: .35 }
    },
    stubby: {
      base: 'needle',
      name: 'Short Shot', short: 'Stubby needle',
      use: 'A short needle for small sand eels and spearing. Long, low-drag cast; crawl it with twitches at night.',
      planLen: 5.25, st: [[0, .5], [.333, .75], [.357, .8125], [.905, .8125], [1, .5625]],
      hS: 1, wS: 1, noseCap: .6, tailCap: .4,
      len: [4.5, 5.25, 6], wt: 1.25, feat: 'none',
      angle: { label: 'Nose taper', unit: '°', min: 1, def: 2.5, max: 4.5, step: .1, hint: 'A longer, sharper nose casts farther; a blunter nose swims a touch wider.' },
      lip: null, hangers: [.43], tail: true, hook: '2/0', tie: 'nose', price: 32, src: 'pub',
      swim: { kind: 'sub', cl: 0, fK: .75, amp: 6, mu: .8, umin: .25, ub: 6, roll: .25, dive: 0, lat: .6, wander: .22, pivot: .35 }
    }
  };
  P.T.glide = {
    name: 'Wideturn Glide', short: 'Jointed slow-sink glide bait',
    use: 'Open water, flats and calm edges. Sinks slowly, swings in a wide S on a slow retrieve and glides off to one side on a twitch.',
    planLen: 7, st: [[0, .5], [.1, .95], [.3, 1.15], [.5, 1.1], [.7, .85], [.88, .55], [1, .42]],
    hS: 1.4, wS: .66, noseCap: .45, tailCap: .3,
    len: [6, 7, 8.5], wt: 2.68, feat: 'none',
    angle: { label: 'Joint position', unit: '%', min: 42, def: 50, max: 60, hint: 'Where the body is hinged, as a share of the length from the nose. Further forward swings wider; further back kicks tighter.' },
    lip: null, hangers: [.3, .68], tail: false, hook: '2/0', tie: 'nose', price: 68, src: 'est', joint: 'always', jw: .22, jg: 1.35,
    swim: { kind: 'walk', glide: true, walk: 40, roll: .5, pivot: .4 }
  };
  P.ORDER = ['darter', 'darter2', 'bottle', 'bottle2', 'metallip', 'minnow', 'pencil', 'cupped', 'needle', 'needle2', 'needle3', 'stubby', 'slant', 'walker', 'flared', 'glide'];
  P.base = k => P.T[k].base || k;

  // Body diameter scale at a given length.
  P.dScale = (T, L) => Math.pow(L / T.planLen, T.dScale || .9);
  P.defWt = (T, L, girth) => T.wt * Math.pow(L / T.len[1], 2.6) * Math.pow(girth || 1, 1.6);

  // Rigging, internal weight, molded detail and joint helpers. All tolerate designs saved before these existed.
  P.rig = function (cfg) {
    const h = cfg.hw, T = P.T[cfg.tpl];
    const tail = h.tailRig || (h.tail === false ? 'none' : 'hook');
    const single = h.rig === 'single';
    const dress = tail === 'none' ? 'none' : (tail === 'flag' && h.dress === 'none' ? 'bucktail' : h.dress);
    return { single, tail, tailHook: tail === 'hook', dress, n: T.hangers.length + (tail === 'hook' ? 1 : 0), word: single ? 'inline singles' : 'trebles' };
  };
  // Fine shape: the things a plug builder changes on the lathe and at the bench. 1 or 0 = the standard build.
  P.FINE0 = { dish: 1, nose: 1, shoulder: 0, tail: 1, slab: 1, tie: 0 };
  P.fine = cfg => Object.assign({}, P.FINE0, cfg.fine || {});
  P.fineKey = cfg => { const f = P.fine(cfg); return [f.dish, f.nose, f.shoulder, f.tail, f.slab, f.tie].join(','); };
  P.relief = cfg => cfg.relief || {};
  P.hasRelief = cfg => { const r = P.relief(cfg); return !!(r.gill || r.scale || r.fin); };
  P.RELIEF_ADD = 4;
  P.WSYS = { fixed: { name: 'Fixed ballast', add: 0 }, rattle: { name: 'Rattle chamber', add: 4 }, slide: { name: 'Sliding cast weight', add: 7 } };
  P.canSlide = k => ['darter', 'bottle', 'metallip', 'glide'].includes(P.base(k));
  P.wsys = cfg => { const k = cfg.wsys || 'fixed'; return k === 'slide' && !P.canSlide(cfg.tpl) ? 'fixed' : k; };
  P.jointed = cfg => { const j = P.T[cfg.tpl].joint; return j === 'always' || (j === 'opt' && !!cfg.joint); };
  P.jointAt = cfg => P.T[cfg.tpl].joint === 'always' ? cfg.angle / 100 : .56;
  P.JOINT_ADD = 14;

  P.HOOKS = { '1': 1.05, '1/0': 1.2, '2/0': 1.35, '3/0': 1.5, '4/0': 1.68, '5/0': 1.85 };

  // Paint presets. grp 'bait' = match-the-hatch schemes, 'classic' = traditional surf colors.
  const B = (name, grp, back, side, belly, pattern, pat, chrome, finish, o) => Object.assign({ name, grp, back, side, belly, pattern, pat, chrome, finish, blend: .45, gill: false, head: 'none' }, o || {});
  P.BAITS = {
    bunker: B('Bunker', 'bait', '#24434c', '#cfc6a4', '#f3f0e6', 'spots', '#121414', .7, 'gloss', { blend: .5, gill: true }),
    herring: B('Herring', 'bait', '#2b5a78', '#d7dde2', '#fbfbfa', 'none', '#20384a', .85, 'gloss', { gill: true }),
    mackerel: B('Mackerel', 'bait', '#2a6a53', '#c3d6d2', '#f5f6f2', 'tiger', '#0d1a16', .55, 'gloss', { blend: .4 }),
    sandeel: B('Sand eel', 'bait', '#6a6a3a', '#c9cfc9', '#f4f4ee', 'stripe', '#eef3f4', .6, 'gloss', { blend: .35 }),
    squid: B('Squid', 'bait', '#c9858f', '#efd7d4', '#fbf2ef', 'speckle', '#6e2645', 0, 'pearl', { blend: .6 }),
    mullet: B('Mullet', 'bait', '#3f4b57', '#b7bec3', '#eff1f1', 'lines', '#55616c', .6, 'gloss', { gill: true }),
    silverside: B('Silverside', 'bait', '#8fb09c', '#e0e8e4', '#f8f9f7', 'stripe', '#cfdade', .75, 'pearl', { blend: .4 }),
    snapper: B('Snapper blue', 'bait', '#2f6f7e', '#cfd9d6', '#f6f4e4', 'none', '#1c3d46', .7, 'gloss', { gill: true }),
    shad: B('Shad', 'bait', '#4a5a6a', '#d9dcd6', '#f7f6f0', 'dot', '#15181c', .8, 'gloss', { gill: true }),
    white: B('White', 'classic', '#f4f3ee', '#f7f6f2', '#fbfaf7', 'none', '#b9b9b9', 0, 'pearl'),
    bone: B('Bone', 'classic', '#e6dcc4', '#eee6d3', '#f6f0e2', 'none', '#b8a888', 0, 'gloss'),
    yellow: B('Yellow', 'classic', '#e9b90f', '#f2cf2a', '#f6dd5a', 'none', '#8a6a00', 0, 'gloss'),
    yellowwhite: B('Yellow over white', 'classic', '#ecc015', '#f6f3ea', '#fbfaf5', 'none', '#8a6a00', 0, 'gloss', { blend: .3 }),
    bluewhite: B('Blue over white', 'classic', '#2458a6', '#f3f3ef', '#fbfaf7', 'none', '#16345f', 0, 'gloss', { blend: .3 }),
    greenwhite: B('Green over white', 'classic', '#2f8a4a', '#f3f3ef', '#fbfaf7', 'none', '#1b4d2a', 0, 'gloss', { blend: .3 }),
    olivewhite: B('Olive over white', 'classic', '#5d6332', '#f1f0e8', '#faf9f3', 'none', '#33371b', 0, 'gloss', { blend: .3 }),
    pinkwhite: B('Pink over white', 'classic', '#e8709c', '#f6f1f0', '#fbf9f8', 'none', '#9c3a60', 0, 'pearl', { blend: .35 }),
    chartreuse: B('Chartreuse', 'classic', '#b9d51c', '#cfe32f', '#e0ee6a', 'none', '#6f8500', 0, 'gloss'),
    black: B('Black', 'classic', '#0e0e10', '#141416', '#1c1c1f', 'none', '#000000', 0, 'gloss'),
    blurple: B('Blurple', 'classic', '#0d0d12', '#4a2a86', '#5b36a0', 'none', '#000000', 0, 'gloss', { blend: .55 }),
    blackchart: B('Black, chartreuse, white', 'classic', '#101012', '#c6dc25', '#f8f7f1', 'none', '#000000', 0, 'gloss', { blend: .3 }),
    schoolbus: B('Yellow, black back', 'classic', '#131313', '#f0c81e', '#f4d84a', 'none', '#000000', 0, 'gloss', { blend: .15 }),
    parrot: B('Parrot', 'classic', '#2d9a48', '#f0d21e', '#f08a2a', 'none', '#145c2a', 0, 'gloss', { blend: .4 }),
    rainbow: B('Rainbow', 'classic', '#2f7a4c', '#dfe3e0', '#f8f8f4', 'stripe', '#e2638c', .7, 'gloss', { blend: .4 }),
    ghost: B('Ghost', 'classic', '#cfd6cc', '#eef0ea', '#f8f8f4', 'mesh', '#b7c2b6', .25, 'pearl', { blend: .7 }),
    amber: B('Amber', 'classic', '#6e3a12', '#c98a2a', '#e9c46a', 'none', '#3a1c06', 0, 'gloss', { blend: .6 }),
    scratch: B('Yellow scratch', 'classic', '#e9b90f', '#f2cf2a', '#f8f4e4', 'scratch', '#141414', 0, 'gloss', { blend: .3 }),
    confetti: B('Confetti', 'classic', '#f4f3ee', '#f7f6f2', '#fbfaf7', 'confetti', '#d0282e', 0, 'gloss'),
    redhead: B('Red head', 'classic', '#f2efe6', '#f5f2ea', '#faf8f2', 'none', '#b01818', 0, 'gloss', { head: 'red' }),
    bleeding: B('Red gill white', 'classic', '#f4f3ee', '#f7f6f2', '#fbfaf7', 'none', '#b01818', 0, 'pearl', { gill: true })
  };
  P.BAIT_ORDER = Object.keys(P.BAITS);
  P.PATTERNS = { none: 'None', dot: 'Shoulder dot', spots: 'Bunker spots', tiger: 'Mackerel bars', vermic: 'Wavy back', bars: 'Straight bars', stripe: 'Lateral stripe', lines: 'Pinstripes', mesh: 'Net scale', scratch: 'Scratch', speckle: 'Speckle', confetti: 'Confetti' };
  P.FINISHES = { gloss: 'Gloss epoxy', satin: 'Satin', matte: 'Matte', flake: 'Metal flake', pearl: 'Pearl' };
  P.HEADS = { none: 'Body color', red: 'Red', black: 'Black', dark: 'Back color' };

  P.defaultCfg = function (tpl, bait) {
    const T = P.T[tpl];
    const b = P.BAITS[bait || 'bunker'];
    const bs = P.base(tpl);
    return {
      tpl, len: T.len[1], girth: 1, wt: T.wt, angle: T.angle.def, lipS: 1, ballast: 0,
      paint: { bait: bait || 'bunker', back: b.back, side: b.side, belly: b.belly, pattern: b.pattern, pat: b.pat,
        chrome: b.chrome, finish: b.finish, blend: b.blend, gill: b.gill, head: b.head, scales: b.grp === 'bait', scaleSize: 1 },
      eye: { pos: bs === 'pencil' || bs === 'needle' ? .1 : .13, up: .3, size: 8, iris: '#e9c21a', style: '3d' },
      hw: { hook: T.hook, finish: 'tinned', dress: bs === 'darter' || bs === 'needle' ? 'bucktail' : 'none', dressColor: '#f1eee6', tail: T.tail !== false, tailRig: T.tail !== false ? 'hook' : 'none', rig: 'treble' },
      name: '', blank: false, fine: Object.assign({}, P.FINE0), wsys: 'fixed', joint: false, relief: { gill: false, scale: false, fin: false }
    };
  };
  P.applyBait = function (cfg, key) {
    const b = P.BAITS[key];
    Object.assign(cfg.paint, { bait: key, back: b.back, side: b.side, belly: b.belly, pattern: b.pattern, pat: b.pat, chrome: b.chrome, finish: b.finish, blend: b.blend, gill: b.gill, head: b.head, scales: b.grp === 'bait' });
  };

  // Paint is priced by how much bench time the scheme takes.
  P.TIERS = { solid: { name: 'Solid or two-tone paint', add: 0 }, pattern: { name: 'Pattern paint', add: 8 }, full: { name: 'Full bait-match paint', add: 18 } };
  const DETAILED = { spots: 1, tiger: 1, vermic: 1, mesh: 1 };
  P.paintTier = function (cfg) {
    const p = cfg.paint, pat = p.pattern !== 'none';
    const k = DETAILED[p.pattern] || (pat && p.scales) ? 'full' : (pat || p.scales) ? 'pattern' : 'solid';
    return Object.assign({ key: k }, P.TIERS[k]);
  };
  P.blankPrice = T => Math.max(20, Math.round(T.price * .5));
  // What a blank looks like: primed white, no eyes, no hooks.
  P.viewCfg = function (cfg) {
    if (!cfg.blank) return cfg;
    const c = JSON.parse(JSON.stringify(cfg));
    Object.assign(c.paint, { back: '#efeeea', side: '#f1f0ec', belly: '#f3f2ee', pattern: 'none', chrome: 0, finish: 'matte', gill: false, head: 'none', scales: false });
    c.eye.style = 'none'; c.hw.dress = 'none'; c.noHooks = true;
    return c;
  };
})(window.P);
