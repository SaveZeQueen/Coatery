// Rampant beasts, grown from one skeleton with different heads, coats and feet.
import { limb, move } from './geom.js';
import { PI, circle, S, mark, tufts, def, CHARGES } from './draw.js';
import { drake, webbed, scales } from './creatures.js';

/** A furred neck: the solid shape and the tufts that stand off it. */
const ruff = (pts, o) => [limb(pts), ...tufts(pts, o)];
/** Three claws at the end of a limb pointing along angle a. */
const claws = (x, y, a, s = 1) => [-0.6, -0.05, 0.5].map((k) => move(S([[-2.2, -1, 1], [-0.6, 5], [1.4, 9, 1], [2.4, 4], [2.2, -1, 1]]), x, y, s, a - PI / 2 + k));
/** Three round toes. */
const paw = (x, y, a, s = 1) => [-0.6, 0, 0.6].map((k) => move(circle(0, 2.6, 2.9, 3.5, 14), x, y, s, a - PI / 2 + k));
/** A hoof. */
const hoof = (x, y, a) => [move([[-3.4, -2], [3.4, -2], [4.6, 6], [-4.6, 6]], x, y, 1, a - PI / 2)];
/** Three long curved toes. */
const talon = (x, y, a) => [-0.7, 0, 0.7].map((k) => move(limb([[0, -1, 4], [0, 5, 3.4], [1.5, 10, 0]]), x, y, 1, a - PI / 2 + k));

const WING = {
  parts: [
    limb([[6, -14, 12], [18, -30, 11], [24, -46, 9], [36, -54, 5]]),
    ...Array.from({ length: 7 }, (_, i) => move(S([[0, 0, 1], [4.5, 10], [4.6, 24], [0, 33 - i * 2.4, 1], [-3.4, 22], [-3.6, 8]]), 34 - i * 4.2, -52 + i * 6, 1, -0.75 + i * 0.13)),
  ],
  detail: [mark([12, -20], [21, -34], [30, -48]), ...Array.from({ length: 5 }, (_, i) => mark([33 - i * 4.6, -44 + i * 6.2, 0], [39 - i * 4.4, -35 + i * 6.4, 1.6], [43 - i * 4.2, -26 + i * 6, 0]))],
};

/** Assemble a rampant beast from its parts. Returns [polygons, options] for def(). */
function beast({ head, foot, fore = foot, tail, shag = 1, bulk = 1, wing, neck = 1 }) {
  const parts = [], detail = [], accent = [];
  const trunk = [[-13, -14], [-15.5, -2], [-9, 11], [1, 22], [12, 30], [21, 26], [18, 12], [11, -2], [8, -16], [0, -24]].map(([x, y]) => [x * (0.35 + 0.65 * bulk) + (1 - bulk) * 2, y]);
  parts.push(S(trunk));
  // Two forelegs reach out; two hind legs carry the weight.
  const legs = [
    [[-4, -14, 15 * bulk], [-17, -19, 11.5 * bulk], [-28, -17, 7.6], [-37, -26, 7.4]],
    [[-6, -3, 14 * bulk], [-18, 3, 11 * bulk], [-28, -2, 7.4], [-39, 2, 7.4]],
    [[12, 20, 23 * bulk], [-2, 22, 17 * bulk], [-11, 27, 10 * bulk], [-14, 36, 6.8], [-25, 38, 7]],
    [[15, 21, 24 * bulk], [19, 33, 16 * bulk], [14, 41, 8.4], [12, 49, 7], [3, 52, 7.4]],
  ];
  parts.push(...legs.map((l) => limb(l, 9)));
  const ends = [[-39, -28, -2.4], [-42, 2.5, 3.1], [-28, 38, 3.1], [0, 52.5, 3.1]];
  ends.forEach(([x, y, a], i) => {
    const F = i < 2 ? fore : foot;
    if (F === 'paw') { parts.push(...paw(x + 1.5, y, a)); accent.push(...claws(x - 3 * (i ? 1 : 0.7), y + (i ? 0 : -2), a, 0.82)); }
    if (F === 'hoof') accent.push(...hoof(x + 1, y, a));
    if (F === 'talon') accent.push(...talon(x + 2, y, a));
  });
  if (shag) {
    const n = Math.round(4 * shag);
    parts.push(...tufts(legs[0], { n, len: 6.5, sides: [-1], from: 0.12, to: 0.6 }), ...tufts(legs[1], { n, len: 6.5, sides: [-1], from: 0.15, to: 0.65 }), ...tufts(legs[2], { n: n + 1, len: 7, sides: [-1, 1], from: 0.25, to: 0.7 }), ...tufts(legs[3], { n, len: 6.5, sides: [-1, 1], from: 0.25, to: 0.62 }));
    detail.push(mark([-10, -8, 0], [-8, -1, 1.7], [-3, 6, 0]), mark([-4, 0, 0], [0, 7, 1.7], [6, 13, 0]), mark([4, -10, 0], [8, 0, 1.6], [12, 9, 0]), mark([18, 27, 0], [15, 34, 1.6], [16, 39, 0]), mark([-1, 17, 0], [-6, 22, 1.6], [-8, 28, 0]), mark([10, 25, 0], [5, 26, 1.6], [0, 25, 0]));
  }
  detail.push(mark([12, 12, 0], [5, 15, 2.2], [1, 21, 0]), mark([-7, -7, 0], [-14, -8.5, 1.8], [-21, -11, 0]), mark([-6, 4, 0], [-13, 8, 1.8], [-20, 5, 0]));
  if (wing) { const W = wing === true ? WING : wing; parts.push(...W.parts); detail.push(...W.detail); }
  const T = tail(); parts.push(...T.parts); detail.push(...(T.detail ?? []));
  if (neck) parts.push(limb([[0, -10, 24 * bulk], [-3, -24, 20 * neck], [-9, -35, 17 * neck]]));
  const H = head(); parts.push(...H.parts); detail.push(...(H.detail ?? [])); accent.push(...(H.accent ?? []));
  return [parts, { holes: H.holes, detail, accent }];
}

// ---- Tails ----
const plume = () => ({ parts: [limb([[17, 23, 7], [31, 25, 5.4], [35, 11, 5], [27, 0, 4.8], [28, -11, 4.8], [37, -17, 5], [39, -27, 5]], 9), S([[37, -23], [29, -28, 1], [33, -31], [29, -40, 1], [36, -37], [38, -50, 1], [43, -39], [51, -42, 1], [46, -31], [51, -25, 1], [44, -23]]), S([[29, 4], [22, 3, 1], [25, 9], [19, 12, 1], [30, 13]])], detail: [mark([39, -27], [38, -35], [39, -44]), mark([43, -28], [45, -34], [48, -39])] });
/** Tails, each a function so every beast gets its own copy. */
const stub = () => ({ parts: [S([[16, 18], [24, 13], [32, 17, 1], [28, 24], [31, 29, 1], [20, 28]])] });
const brush = () => ({ parts: [limb([[16, 22, 8], [28, 22, 9], [36, 10, 13], [35, -6, 13], [42, -22, 0]], 9), ...tufts([[28, 22, 9], [36, 10, 13], [35, -6, 13], [40, -18, 5]], { n: 5, len: 7 })], detail: [mark([32, 14], [36, 2], [38, -12])] });
const flowing = () => ({ parts: [limb([[16, 20, 7], [28, 12, 10], [38, 18, 12], [40, 34, 10], [48, 44, 0]], 9), limb([[20, 18, 6], [32, 18, 9], [36, 32, 8], [32, 46, 0]], 9)], detail: [mark([26, 14], [36, 22], [39, 36]), mark([30, 22], [34, 32], [32, 42])] });

// ---- Heads, facing left ----
const mane = (pts, n) => Array.from({ length: n }, (_, i) => {
  const [x, y, a, l] = pts[i];
  return move(S([[-4.6, -2, 1], [-3.6, l * 0.5], [1.5, l, 1], [4.2, l * 0.45], [4.6, -2, 1]]), x, y, 1, a);
});
const LION = () => ({
  parts: [
    S([[-35, -36], [-32, -41], [-25, -43], [-20, -49], [-10, -50], [-3, -42], [-2, -30], [-10, -22], [-19, -21], [-28, -20], [-32, -23], [-29, -26, 1], [-25, -27], [-27, -31, 1], [-34, -32]]),
    ...mane([[-10, -49, 2.7, 9], [-3, -47, -2.5, 11], [3, -41, -2.0, 12], [6, -33, -1.65, 13], [7, -24, -1.3, 13], [6, -16, -1.0, 13], [2, -9, -0.6, 14], [-4, -8, -0.1, 14], [-10, -11, 0.4, 13], [-15, -17, 0.9, 10], [3, -22, -0.8, 14], [-3, -15, -0.3, 14]], 12),
    S([[-14, -50], [2, -46], [10, -32], [9, -16], [0, -6], [-10, -8], [-14, -22], [-6, -34]]), circle(-9, -46, 4.2),
  ],
  detail: [circle(-21, -40, 1.7), mark([-25, -43, 0], [-21, -43.5, 1.8], [-17, -41, 0]), circle(-9, -45.5, 2), S([[-35.5, -36], [-33, -39.5], [-30, -38, 1], [-32, -35]]), mark([-6, -40, 0], [0, -32, 2], [-1, -22, 0]), mark([1, -40, 0], [5, -30, 2], [3, -18, 0]), mark([-12, -26, 0], [-9, -18, 2], [-10, -12, 0]), mark([-5, -26, 0], [-3, -17, 2], [-5, -11, 0]), mark([-14, -36, 0], [-12, -31, 1.5], [-15, -26, 0])],
  accent: [S([[-26, -27.5, 1], [-34, -28], [-40, -25], [-43, -29, 1], [-39, -22], [-32, -24]])],
});
const BEAR = () => ({
  parts: [
    S([[-39, -40], [-36, -45], [-27, -46], [-20, -53], [-9, -54], [0, -46], [2, -32], [-6, -23], [-16, -23], [-27, -24], [-33, -28], [-30, -31, 1], [-26, -31], [-28, -35, 1], [-37, -35]]), circle(-6, -53, 5), circle(-15, -54, 3.6),
    ...ruff([[-4, -52, 14], [4, -36, 18], [4, -18, 20], [0, -8, 20]], { n: 6, len: 8 }),
  ],
  detail: [circle(-22, -46, 1.6), mark([-26, -49, 0], [-22, -49, 1.6], [-18, -47, 0]), S([[-40, -41], [-37, -45], [-33, -43, 1], [-36, -39]]), circle(-6, -52.5, 2.3), mark([-10, -40, 0], [-6, -34, 1.8], [-8, -27, 0]), mark([-1, -38, 0], [2, -28, 1.8], [-1, -20, 0]), mark([-10, -20, 0], [-7, -14, 1.8], [-9, -8, 0])],
  accent: [S([[-26, -31.5, 1], [-33, -32], [-40, -30, 1], [-33, -28]])],
});
const WOLF = () => ({
  parts: [
    S([[-44, -36], [-40, -41], [-28, -44], [-20, -50], [-17, -62, 1], [-10, -52], [-2, -44], [2, -30], [-8, -22], [-18, -22], [-32, -24], [-37, -28, 1], [-26, -30], [-28, -33, 1], [-41, -32]]), S([[-9, -52, 1], [-3, -62, 1], [1, -46, 1]]),
    ...ruff([[-6, -48, 14], [5, -34, 18], [4, -18, 20], [0, -8, 18]], { n: 6, len: 9 }), ...tufts([[-12, -26, 8], [-10, -14, 14], [-6, -4, 16]], { n: 3, len: 9, sides: [1] }),
  ],
  detail: [S([[-26, -43, 1], [-20, -45], [-18, -42, 1], [-22, -41]]), S([[-45, -36], [-41, -40], [-38, -37, 1], [-42, -34]]), S([[-16, -57, 1], [-11, -50], [-15, -49]]), mark([-10, -40, 0], [-5, -32, 1.8], [-8, -24, 0]), mark([-2, -38, 0], [1, -28, 1.8], [-2, -18, 0])],
  accent: [S([[-26, -30.5, 1], [-35, -30.5], [-43, -26, 1], [-34, -27]])],
});
/** A horse, with a horn for a unicorn or antlers for a stag. */
const horse = (horn, antlers) => () => ({
  parts: [
    S([[-44, -30], [-42, -35], [-30, -43], [-22, -50], [-16, -58, 1], [-12, -50], [-2, -42], [6, -26], [8, -10], [-6, -8], [-10, -22], [-16, -28], [-26, -28], [-36, -24], [-42, -25]]),
    ...(antlers ? [] : [[-9, -50, -2.2], [-3, -44, -1.9], [3, -36, -1.6], [7, -27, -1.4], [9, -17, -1.2]].map(([x, y, a]) => move(S([[-5, -3, 1], [-5, 8], [2, 17, 1], [5, 7], [5, -3, 1]]), x, y, 1, a))),
    ...(antlers ? [[1, 0], [0.9, 9]].flatMap(([k, dx]) => [limb([[-18 + dx, -50, 4], [-14 + dx, -62, 4.4], [-2 + dx * 1.6, -72, 4], [2 + dx * 1.8, -88 * k, 0]]), limb([[-15 + dx, -60, 4], [-24 + dx, -68, 3.4], [-26 + dx, -80, 0]]), limb([[-7 + dx * 1.3, -69, 4], [-12 + dx, -80, 3], [-10 + dx, -90, 0]])]) : []),
  ],
  detail: [circle(-25, -40, 1.8), circle(-41, -30, 1.2), mark([-40, -26, 0], [-35, -28, 1.2], [-31, -28, 0]), mark([-14, -40, 0], [-9, -32, 2], [-11, -25, 0]), mark([-6, -36, 0], [0, -24, 2], [0, -12, 0])],
  accent: horn ? [S([[-27, -45, 1], [-46, -74, 1], [-21, -49, 1]])] : [],
});
const EAGLE = () => ({
  parts: [
    S([[-43, -30, 1], [-42, -38], [-34, -44], [-24, -50], [-12, -50], [-3, -42], [0, -28], [-10, -22], [-22, -26], [-32, -31], [-37, -32]]), S([[-14, -48, 1], [-7, -60, 1], [-5, -45, 1]]), S([[-7, -47, 1], [2, -57, 1], [0, -40, 1]]),
    ...ruff([[-6, -46, 14], [2, -32, 18], [0, -14, 22]], { n: 5, len: 9 }), ...tufts([[-14, -28, 8], [-13, -16, 14], [-11, -2, 14]], { n: 4, len: 8, sides: [1] }),
  ],
  detail: [circle(-26, -42, 1.9), mark([-31, -46, 0], [-25, -46, 1.7], [-20, -43, 0]), ...[[-14, -34], [-7, -36], [-11, -26], [-3, -27], [-8, -17], [0, -18]].map(([x, y]) => mark([x - 3.5, y, 0], [x, y + 4, 2], [x + 3.5, y, 0]))],
  accent: [S([[-34, -43, 1], [-42, -39], [-45, -28, 1], [-39, -31], [-30, -33, 1], [-29, -39]])],
});

/** Define a beast from its parts. */
const B = (id, one, many, tags, spec, opts) => { const [parts, o] = beast(spec); def(id, one, many, tags, parts, { ...o, beast: true, ...opts }); CHARGES[id].stands = true; };
B('lion', 'lion rampant', 'lions rampant', ['beast', 'martial'], { head: LION, foot: 'paw', tail: plume, neck: 0 }, { weight: 2.4 });
B('bear', 'bear rampant', 'bears rampant', ['beast', 'nature'], { head: BEAR, foot: 'paw', tail: stub, bulk: 1.16, shag: 1.6 }, { weight: 1.1 });
B('wolf', 'wolf rampant', 'wolves rampant', ['beast', 'nature'], { head: WOLF, foot: 'paw', tail: brush, bulk: 0.94, shag: 1.3 }, { weight: 1.1 });
B('griffin', 'griffin segreant', 'griffins segreant', ['beast', 'fantasy', 'arcane'], { head: EAGLE, foot: 'paw', fore: 'talon', tail: plume, wing: true }, { weight: 1.3 });
B('unicorn', 'unicorn rampant', 'unicorns rampant', ['beast', 'fantasy', 'faith'], { head: horse(true), foot: 'hoof', tail: flowing, shag: 0, bulk: 0.9 }, { weight: 1 });
B('pegasus', 'pegasus rampant', 'pegasi rampant', ['beast', 'fantasy', 'air'], { head: horse(false), foot: 'hoof', tail: flowing, shag: 0, bulk: 0.9, wing: true }, { weight: 0.7 });
B('stag', 'stag springing', 'stags springing', ['beast', 'nature'], { head: horse(false, true), foot: 'hoof', tail: stub, shag: 0, bulk: 0.88 }, { weight: 0.9 });

const lift = (ps, dx, dy, s, r = 0) => ps.map((p) => move(p, dx, dy, s, r));
/** A dragon: a horned head on a long neck, skin wings and a barbed tail. */
const DRAKE = () => ({
  parts: [limb([[2, -6, 24], [1, -22, 18], [-6, -37, 14], [-12, -44, 12]]), ...lift(drake.parts, -2, -13, 0.84)],
  detail: [...lift(drake.detail, -2, -13, 0.84), ...[[-9, -32], [-8, -24], [-9, -16], [-9, -8]].map(([x, y]) => mark([x - 1, y, 0], [x + 4, y + 2, 2.1], [x + 8, y, 0])), ...scales([[4, -28, 3], [5, -18, 3], [9, -10, 3], [7, 0, 3.2], [13, 8, 3.2]], 1.7, 0.3)],
  accent: lift(drake.accent, -2, -13, 0.84),
});
const barbed = () => ({ parts: [limb([[16, 24, 11], [30, 30, 8.5], [40, 22, 7], [38, 9, 6], [44, 0, 5], [50, 2, 4]], 9), S([[47, 7, 1], [49, -2], [45, -9, 1], [55, -6], [64, 1, 1], [55, 8]])], detail: [mark([26, 26, 0], [34, 23, 2], [34, 12, 0])] });
B('dragon', 'dragon rampant', 'dragons rampant', ['beast', 'fantasy', 'arcane', 'martial'], { head: DRAKE, foot: 'talon', tail: barbed, shag: 0, neck: 0, wing: { parts: lift(webbed.parts, 6, -6, 0.92, 0.12), detail: lift(webbed.detail, 6, -6, 0.92, 0.12) } }, { weight: 1.8, since: 2 });

// ---- Walking lions ----
/** A lion's face seen from the front, inside a ring of mane, centred on 0,0. */
const FACE = {
  parts: [
    circle(0, 0, 17),
    ...Array.from({ length: 15 }, (_, i) => move(S([[-5, 0, 1], [-4.4, 5], [1.5, 13 + (i % 2) * 2.5, 1], [4.8, 4.5], [5, 0, 1]]), 14 * Math.cos((2 * PI * i) / 15), 14 * Math.sin((2 * PI * i) / 15), 1, (2 * PI * i) / 15 - PI / 2)),
  ],
  detail: [
    // Ears, brows, eyes, nose and mouth, then the edge of the mane.
    circle(-9.5, -11.5, 2.7), circle(9.5, -11.5, 2.7),
    mark([-10, -5.5, 0], [-6, -7.5, 2], [-2.4, -5, 0]), mark([10, -5.5, 0], [6, -7.5, 2], [2.4, -5, 0]),
    circle(-5.6, -2.8, 2), circle(5.6, -2.8, 2),
    S([[-4, 2.4, 1], [4, 2.4, 1], [0, 6.8, 1]]),
    mark([-7, 9.5, 0], [-3.4, 10.4, 1.7], [0, 6.4, 0.8]), mark([7, 9.5, 0], [3.4, 10.4, 1.7], [0, 6.4, 0.8]),
    mark([-12.5, -4, 0], [-13, 4, 1.8], [-9, 11, 0]), mark([12.5, -4, 0], [13, 4, 1.8], [9, 11, 0]),
  ],
  accent: [S([[-2.6, 10.4, 1], [2.6, 10.4, 1], [2.3, 15], [0, 17], [-2.3, 15]])],
};
/** A lion walking to the left with one forepaw raised, and its tail over its back. */
function walking(head) {
  const legs = [
    [[-17, 4, 17], [-32, 13, 11.5], [-43, 10, 7.8], [-50, 3, 7.4]],
    [[-13, 6, 17], [-15, 16, 11], [-11, 25, 7.8], [-13, 32, 7.2], [-20, 33, 7.4]],
    [[25, 4, 21], [17, 14, 14], [21, 22, 8.6], [15, 31, 7.2], [7, 33, 7.4]],
    [[29, 3, 23], [36, 12, 16], [42, 21, 8.8], [38, 31, 7.2], [30, 33, 7.4]],
  ];
  const parts = [
    S([[-28, -4], [-24, -15], [-8, -15], [10, -11], [27, -14], [38, -7], [39, 6], [29, 13], [11, 7], [-5, 12], [-20, 15], [-28, 8]]),
    ...legs.map((l) => limb(l, 9)),
    limb([[34, -4, 7], [46, -4, 5.6], [51, -13, 5], [43, -21, 4.8], [31, -19, 4.8], [21, -23, 4.8]], 9),
    move(S([[-3, 2], [-8, -4, 1], [-4, -7], [-7, -15, 1], [-1, -13], [3, -23, 1], [6, -12], [13, -14, 1], [8, -4], [11, 2, 1], [3, 3]]), 21, -23, 0.74, -1.05),
    ...tufts(legs[1], { n: 3, len: 6, sides: [1], from: 0.15, to: 0.5 }),
    ...tufts(legs[2], { n: 3, len: 6, sides: [-1], from: 0.3, to: 0.62 }),
    ...tufts(legs[3], { n: 3, len: 6.5, sides: [-1], from: 0.25, to: 0.6 }),
  ];
  const accent = [];
  for (const [x, y, a] of [[-52.5, 0.5, -2.35], [-23, 33.5, 3.1], [4, 33.5, 3.1], [27, 33.5, 3.1]]) {
    parts.push(...paw(x + 1.5, y, a));
    accent.push(...claws(x - 2, y + (a < 0 ? -2 : 0), a, 0.76));
  }
  const detail = [
    mark([-8, -9, 0], [-4, 0, 1.8], [-8, 9, 0]), mark([2, -8, 0], [5, -2, 1.6], [3, 5, 0]), mark([10, -7, 0], [13, -1, 1.6], [11, 5, 0]),
    mark([20, -8, 0], [17, 2, 2.2], [23, 11, 0]), mark([33, 6, 0], [36, 13, 1.7], [40, 18, 0]), mark([-14, 11, 0], [-15, 16, 1.7], [-12, 22, 0]), mark([-24, 9, 0], [-31, 12, 1.7], [-38, 9, 0]),
  ];
  for (const k of ['parts', 'detail', 'accent']) ({ parts, detail, accent })[k].push(...head[k]);
  return [parts, { detail, accent }];
}
/** Move and scale all the parts of a head. */
const put = (H, x, y, s) => Object.fromEntries(['parts', 'detail', 'accent'].map((k) => [k, H[k].map((p) => move(p, x, y, s))]));
// A weight of 0 keeps these out of random coats, so arms that people have
// already shared by seed stay as they are. They can be chosen and blazoned.
for (const [id, tail, head] of [
  ['lion-passant', 'passant', put(LION(), -22, 6, 0.68)],
  ['lion-passant-guardant', 'passant guardant', put(FACE, -31, -13, 0.86)],
]) {
  const [parts, o] = walking(head);
  def(id, `lion ${tail}`, `lions ${tail}`, ['beast', 'martial'], parts, { ...o, weight: 1, since: 2 });
}
