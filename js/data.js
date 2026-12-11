/* Template, bait and option data. Dimensions in inches and ounces. */
window.P = window.P || {};
(function (P) {
  P.BRAND = 'Tiderip Plug Works';

  // st = [fraction of length, diameter in inches] at planLen. dScale: how diameter grows with length.
  // swim: tuned constants for the physics-lite model (see phys.js).
  P.T = {
    darter: {
      name: 'Darter', short: 'Slot-face swimmer',
      use: 'Inlets, rips and moving water. Floats, swims 2 to 3 ft down with a wide side-to-side dart.',
      planLen: 6.625, st: [[0, 1.0], [.18, 1.08], [.5, 1.125], [.7, 1.0], [.85, .7], [1, .375]],
      hS: 1.04, wS: .97, noseCap: .35, tailCap: .25,
      len: [5.5, 6.625, 7.75], wt: 2.375, feat: 'slot',
      angle: { label: 'Mouth cut angle', unit: '°', min: 30, def: 45, max: 58, hint: 'Steeper cut digs harder and darts wider, but blows out sooner.' },
      lip: null, hangers: [.42], tail: true, hook: '3/0', tie: 'slot', price: 45, src: 'pub',
      swim: { kind: 'sub', fK: .42, amp: 30, mu: 3.0, umin: .35, ub: 2.6, roll: .3, dive: 7, dmax: 3.2, lat: 3.4, wander: .75, pivot: .25 }
    },
    bottle: {
      name: 'Bottle swimmer', short: 'Scoop-face swimmer',
      use: 'White water and rough surf. Wide, rolling swim just under the surface.',
      planLen: 4.625, st: [[0, 1.125], [.12, .95], [.27, .625], [.43, .875], [.65, 1.0], [.86, .75], [1, .4375]],
      dScale: .82, hS: 1, wS: 1, noseCap: .12, tailCap: .3,
      len: [5, 6, 7.25], wt: 2.375, feat: 'scoop',
      angle: { label: 'Face angle', unit: '°', min: 25, def: 40, max: 60, hint: 'More face angle means a wider roll and a shallower run.' },
      lip: null, hangers: [.43], tail: true, hook: '3/0', tie: 'face', price: 48, src: 'pub',
      swim: { kind: 'sub', fK: .95, amp: 18, mu: 1.0, umin: .45, ub: 3.4, roll: 1.1, dive: 3, dmax: 2.2, lat: 1.4, wander: .18, pivot: .3 }
    },
    metallip: {
      name: 'Metal-lip swimmer', short: 'Wide, slow surface swimmer',
      use: 'Calm to moderate water at night. Slow, wide wobble that wakes on the surface.',
      planLen: 6.5, st: [[0, .5], [.04, .8125], [.23, 1.25], [.46, 1.25], [.75, 1.0], [1, .625]],
      hS: 1, wS: 1, noseCap: .3, tailCap: .35,
      len: [4.5, 6, 7.25], wt: 2.25, feat: 'none',
      angle: { label: 'Lip bend', unit: '°', min: 55, def: 80, max: 89, hint: 'Near 90° wakes on top; bend it down toward the body to run subsurface.' },
      lip: { type: 'metal', w: 1.25, l: 1.05 }, hangers: [.25, .67], tail: true, hook: '3/0', tie: 'lip', price: 50, src: 'pub',
      swim: { kind: 'sub', fK: .5, amp: 26, mu: 1.4, umin: .3, ub: 2.5, roll: .6, dive: 3, dmax: .6, lat: 2.0, wander: .25, pivot: .28 }
    },
    minnow: {
      name: 'Lipped minnow', short: 'Tight-wobble bill plug',
      use: 'Calm bays, flats and light current. Tight, fast wobble and a long cast.',
      planLen: 6, st: [[0, .62], [.08, .8], [.25, .92], [.5, .85], [.75, .62], [.9, .45], [1, .34]],
      hS: 1.22, wS: .78, noseCap: .45, tailCap: .3,
      len: [4.75, 6, 7.25], wt: 1.125, feat: 'none',
      angle: { label: 'Bill angle', unit: '°', min: 12, def: 25, max: 50, hint: 'Flatter bill dives deeper; steeper bill runs shallow and wider.' },
      lip: { type: 'bill', w: .62, l: .78 }, hangers: [.33, .62], tail: true, hook: '1/0', tie: 'bill', price: 38, src: 'est',
      swim: { kind: 'sub', fK: 2.0, amp: 10, mu: .6, umin: .45, ub: 4.6, roll: .9, dive: 4, dmax: 3.3, lat: .8, wander: .06, pivot: .32 }
    },
    pencil: {
      name: 'Pencil popper', short: 'Tail-weighted topwater',
      use: 'Topwater over calm to moderate water. Walks and throws spray on a sweeping rod.',
      planLen: 8.125, st: [[0, .625], [.32, .8125], [.46, 1.0625], [.68, 1.4375], [.85, 1.15], [1, .4375]],
      hS: 1, wS: 1, noseCap: .5, tailCap: .3,
      len: [6, 7, 8.25], wt: 2.5, feat: 'none',
      angle: { label: 'Tail weighting', unit: '%', min: 40, def: 65, max: 85, hint: 'Share of ballast in the tail. More stands it up and widens the walk.' },
      lip: null, hangers: [.42], tail: true, hook: '3/0', tie: 'nose', price: 40, src: 'pub',
      swim: { kind: 'walk', walk: 48, roll: .25, pivot: .35 }
    },
    cupped: {
      name: 'Cupped popper', short: 'Chugging topwater',
      use: 'Topwater in chop. Chugs, spits and calls fish up from below.',
      planLen: 5.5, st: [[0, 1.3], [.12, 1.36], [.45, 1.3], [.78, .95], [1, .5]],
      hS: 1, wS: 1, noseCap: 0, tailCap: .3,
      len: [4.5, 5.5, 6.75], wt: 2.0, feat: 'cup',
      angle: { label: 'Cup depth', unit: 'in', min: .1, def: .28, max: .45, step: .01, hint: 'Deeper cup throws more water and a louder pop.' },
      lip: null, hangers: [.45], tail: true, hook: '3/0', tie: 'cup', price: 40, src: 'est',
      swim: { kind: 'pop', roll: .2, pivot: .35 }
    },
    needle: {
      name: 'Needlefish', short: 'Sinking sand-eel profile',
      use: 'Calm to moderate water with sand eels. Long cast, slow subtle swim.',
      planLen: 7.5, st: [[0, .5], [.26, .6875], [.36, .8125], [.917, .8125], [1, .5625]],
      hS: 1, wS: 1, noseCap: .6, tailCap: .4,
      len: [5.25, 6.375, 7.5], wt: 1.5, feat: 'none',
      angle: { label: 'Nose taper', unit: '°', min: 1, def: 2.5, max: 4.5, step: .1, hint: 'A longer, sharper nose casts farther; a blunter nose swims a touch wider.' },
      lip: null, hangers: [.43], tail: true, hook: '2/0', tie: 'nose', price: 35, src: 'pub',
      swim: { kind: 'sub', fK: .75, amp: 6, mu: .8, umin: .25, ub: 6, roll: .25, dive: 0, lat: .6, wander: .22, pivot: .35 }
    }
  };
  P.ORDER = ['darter', 'bottle', 'metallip', 'minnow', 'pencil', 'cupped', 'needle'];

  // Body diameter scale at a given length.
  P.dScale = (T, L) => Math.pow(L / T.planLen, T.dScale || .9);
  P.defWt = (T, L, girth) => T.wt * Math.pow(L / T.len[1], 2.6) * Math.pow(girth || 1, 1.6);

  P.HOOKS = { '1': 1.05, '1/0': 1.2, '2/0': 1.35, '3/0': 1.5, '4/0': 1.68, '5/0': 1.85 };

  // Bait-matching paint presets.
  P.BAITS = {
    bunker: { name: 'Bunker', back: '#24434c', side: '#cfc6a4', belly: '#f3f0e6', pattern: 'spots', pat: '#121414', chrome: .7, finish: 'gloss', blend: .5, gill: true, head: 'none' },
    herring: { name: 'Herring', back: '#2b5a78', side: '#d7dde2', belly: '#fbfbfa', pattern: 'none', pat: '#20384a', chrome: .85, finish: 'gloss', blend: .45, gill: true, head: 'none' },
    mackerel: { name: 'Mackerel', back: '#2a6a53', side: '#c3d6d2', belly: '#f5f6f2', pattern: 'tiger', pat: '#0d1a16', chrome: .55, finish: 'gloss', blend: .4, gill: false, head: 'none' },
    sandeel: { name: 'Sand eel', back: '#6a6a3a', side: '#c9cfc9', belly: '#f4f4ee', pattern: 'stripe', pat: '#eef3f4', chrome: .6, finish: 'gloss', blend: .35, gill: false, head: 'none' },
    squid: { name: 'Squid', back: '#c9858f', side: '#efd7d4', belly: '#fbf2ef', pattern: 'speckle', pat: '#6e2645', chrome: 0, finish: 'pearl', blend: .6, gill: false, head: 'none' },
    mullet: { name: 'Mullet', back: '#3f4b57', side: '#b7bec3', belly: '#eff1f1', pattern: 'lines', pat: '#55616c', chrome: .6, finish: 'gloss', blend: .45, gill: true, head: 'none' },
    silverside: { name: 'Silverside', back: '#8fb09c', side: '#e0e8e4', belly: '#f8f9f7', pattern: 'stripe', pat: '#cfdade', chrome: .75, finish: 'pearl', blend: .4, gill: false, head: 'none' },
    black: { name: 'Black (night)', back: '#0e0e10', side: '#141416', belly: '#1c1c1f', pattern: 'none', pat: '#000000', chrome: 0, finish: 'gloss', blend: .5, gill: false, head: 'none' },
    bone: { name: 'Bone', back: '#e6dcc4', side: '#eee6d3', belly: '#f6f0e2', pattern: 'none', pat: '#b8a888', chrome: 0, finish: 'gloss', blend: .5, gill: false, head: 'none' },
    yellow: { name: 'Yellow', back: '#cf9f12', side: '#efcf32', belly: '#f8ea9c', pattern: 'none', pat: '#8a6a00', chrome: 0, finish: 'gloss', blend: .5, gill: false, head: 'red' },
    redhead: { name: 'Red head', back: '#f2efe6', side: '#f5f2ea', belly: '#faf8f2', pattern: 'none', pat: '#b01818', chrome: 0, finish: 'gloss', blend: .5, gill: false, head: 'red' }
  };
  P.BAIT_ORDER = Object.keys(P.BAITS);
  P.PATTERNS = { none: 'None', spots: 'Shoulder spots', tiger: 'Tiger bars', bars: 'Straight bars', stripe: 'Lateral stripe', lines: 'Pinstripes', speckle: 'Speckle' };
  P.FINISHES = { gloss: 'Gloss epoxy', satin: 'Satin', matte: 'Matte', flake: 'Metal flake', pearl: 'Pearl' };
  P.HEADS = { none: 'Body color', red: 'Red', black: 'Black', dark: 'Back color' };

  P.defaultCfg = function (tpl, bait) {
    const T = P.T[tpl];
    const b = P.BAITS[bait || 'bunker'];
    return {
      tpl, len: T.len[1], girth: 1, wt: T.wt, angle: T.angle.def, lipS: 1, ballast: 0,
      paint: { bait: bait || 'bunker', back: b.back, side: b.side, belly: b.belly, pattern: b.pattern, pat: b.pat,
        chrome: b.chrome, finish: b.finish, blend: b.blend, gill: b.gill, head: b.head, scales: true, scaleSize: 1 },
      eye: { pos: tpl === 'pencil' || tpl === 'needle' ? .1 : .13, up: .3, size: 8, iris: '#e9c21a', style: '3d' },
      hw: { hook: T.hook, finish: 'tinned', dress: tpl === 'darter' || tpl === 'needle' ? 'bucktail' : 'none', dressColor: '#f1eee6', tail: true },
      name: ''
    };
  };
  P.applyBait = function (cfg, key) {
    const b = P.BAITS[key];
    Object.assign(cfg.paint, { bait: key, back: b.back, side: b.side, belly: b.belly, pattern: b.pattern, pat: b.pat, chrome: b.chrome, finish: b.finish, blend: b.blend, gill: b.gill, head: b.head });
  };
})(window.P);
