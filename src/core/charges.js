// The charge library. Every symbol is drawn in code in a 100 x 100 box centred
// on the origin, as a union of polygons, so it stays sharp at any size.
//   d       main silhouette
//   detail  inner marks, drawn in a shade of the main tincture
//   accent  parts drawn in a second tincture (claws, jewels, flames)
import { limb, move, wind } from './geom.js';
import { PI, circle, rect, P, S, sym, symPoly, both, star, turn, sector, mark, CHARGES, def } from './draw.js';
import { eagle, horseHead, boarHead, raven, martlet, swan, dolphin, fish, wyvern, owl } from './creatures.js';
import './beasts.js';
import './fantasy.js';
import './sundry.js';

// ---- Geometric ----
def('roundel', 'roundel', 'roundels', ['geometric'], [circle(0, 0, 48, 48, 72)]);
def('annulet', 'annulet', 'annulets', ['geometric'], [circle(0, 0, 48, 48, 72)], { holes: [circle(0, 0, 31, 31, 60)] });
def('lozenge', 'lozenge', 'lozenges', ['geometric'], [[[0, -48], [35, 0], [0, 48], [-35, 0]]]);
def('mascle', 'mascle', 'mascles', ['geometric'], [[[0, -48], [36, 0], [0, 48], [-36, 0]]], { holes: [[[0, -29], [21, 0], [0, 29], [-21, 0]]] });
def('fusil', 'fusil', 'fusils', ['geometric'], [[[0, -48], [21, 0], [0, 48], [-21, 0]]], { weight: 0.5 });
def('billet', 'billet', 'billets', ['geometric'], [rect(-26, -48, 52, 96)], { weight: 0.7 });
def('gear', 'cogwheel', 'cogwheels', ['craft', 'geometric'],
  [circle(0, 0, 36, 36, 60), ...turn(8, [[[-11, -32], [-7, -48], [7, -48], [11, -32]]])], { holes: [circle(0, 0, 16)] });
def('triquetra', 'triquetra', 'triquetras', ['arcane', 'faith'],
  turn(3, [move(sector(38, 47, -PI, 0, 48), 0, 25), [[-5.5, 24], [0, 32], [5.5, 24]].map(([x, y]) => [x + 42.5, y + 0.5])]));

// ---- Celestial ----
def('mullet', 'mullet', 'mullets', ['celestial', 'geometric'], [star(5, 50, 19.5)], { weight: 1.6 });
def('mullet-six', 'mullet of six points', 'mullets of six points', ['celestial'], [star(6, 50, 26)]);
def('mullet-eight', 'mullet of eight points', 'mullets of eight points', ['celestial'], [star(8, 50, 32)]);
def('mullet-pierced', 'mullet pierced', 'mullets pierced', ['celestial', 'craft'], [star(5, 50, 22)], { holes: [circle(0, 0, 9)] });
def('estoile', 'estoile', 'estoiles', ['celestial', 'arcane'],
  [circle(0, 0, 15), ...turn(6, [limb([[0, 0, 24], [5, -14, 16], [-3, -30, 9], [2, -50, 0]])])]);
def('crescent', 'crescent', 'crescents', ['celestial', 'arcane'],
  [[...sector(0, 48, -PI * 0.22, PI * 1.22, 48).slice(0, 49), ...Array.from({ length: 49 }, (_, i) => {
    const a = PI * 1.22 + ((-PI * 0.22 - PI * 1.22) * i) / 48;
    return [36.9 * 1.0 * Math.cos(a) * 1.013, -10 + 32 * Math.sin(a)];
  })]], { weight: 1.3 });
def('sun', 'sun in splendour', 'suns in splendour', ['celestial', 'arcane'],
  [circle(0, 0, 22, 22, 48), ...turn(8, [[[-7, -18], [0, -50], [7, -18]]]), ...turn(8, [limb([[0, -14, 9], [3.5, -26, 6], [-2, -35, 4], [1, -45, 0]])], PI / 8)],
  { detail: [circle(-8, -4, 2.6), circle(8, -4, 2.6), limb([[0, -4, 2], [2, 3, 2.4], [-1.5, 4.5, 1.6]]), limb([[-8, 9, 1], [0, 12, 2.6], [8, 9, 1]])] });
def('compass-star', 'compass star', 'compass stars', ['celestial', 'sea'], [star(4, 50, 8), star(4, 27, 9, 0, 0, PI / 4)]);
def('comet', 'comet', 'comets', ['celestial', 'arcane'],
  [star(6, 24, 12, -22, -22), limb([[-20, -20, 18], [6, -6, 12], [46, 10, 0]]), limb([[-20, -20, 18], [2, 4, 13], [40, 40, 0]]), limb([[-20, -20, 18], [-6, 6, 12], [10, 46, 0]])], { weight: 0.7 });
def('lightning', 'thunderbolt', 'thunderbolts', ['celestial', 'arcane', 'martial'], [P('M10 -50L-24 6L-3 6L-12 50L24 -10L3 -10L22 -50Z')], { weight: 0.7 });

// ---- Crosses ----
def('cross-patty', 'cross patty', 'crosses patty', ['faith', 'martial'], turn(4, [S([[-8, 4, 1], [-11, -20], [-27, -48, 1], [27, -48, 1], [11, -20], [8, 4, 1]])]), { weight: 1.2 });
def('cross-maltese', 'Maltese cross', 'Maltese crosses', ['faith', 'martial'], turn(4, [[[-3, 3], [-28, -48], [0, -33], [28, -48], [3, 3]]]));
def('cross-moline', 'cross moline', 'crosses moline', ['faith'],
  [rect(-8, -34, 16, 68), rect(-34, -8, 68, 16), ...turn(4, both([limb([[0, -30, 14], [9, -40, 11], [21, -44, 7], [27, -36, 0]])]))]);
def('cross-flory', 'cross flory', 'crosses flory', ['faith'],
  [rect(-6, -34, 12, 68), rect(-34, -6, 68, 12), ...turn(4, [S([[0, -50, 1], [8, -38], [5, -26], [-5, -26], [-8, -38]]), ...both([limb([[2, -25, 8], [12, -34, 8], [20, -28, 6], [17, -21, 0]])])])]);
def('cross-bottony', 'cross bottony', 'crosses bottony', ['faith'],
  [rect(-6.5, -36, 13, 72), rect(-36, -6.5, 72, 13), ...turn(4, [circle(0, -41, 9), circle(-10, -31, 8.5), circle(10, -31, 8.5)])]);
def('cross-crosslet', 'cross crosslet', 'crosses crosslet', ['faith'],
  [rect(-6, -48, 12, 96), rect(-48, -6, 96, 12), ...turn(4, [rect(-17, -36, 34, 12)])]);
def('cross-potent', 'cross potent', 'crosses potent', ['faith'], [rect(-7, -46, 14, 92), rect(-46, -7, 92, 14), ...turn(4, [rect(-22, -48, 44, 14)])]);
def('cross-lorraine', 'cross of Lorraine', 'crosses of Lorraine', ['faith'], [rect(-7, -48, 14, 96), rect(-24, -32, 48, 13), rect(-34, -5, 68, 13)], { weight: 0.7 });
def('cross-celtic', 'Celtic cross', 'Celtic crosses', ['faith', 'arcane'],
  [S([[-9, -48, 1], [9, -48, 1], [6, -18], [8, 10], [12, 50, 1], [-12, 50, 1], [-8, 10], [-6, -18]]), S([[-36, -26, 1], [0, -21], [36, -26, 1], [36, -8, 1], [0, -13], [-36, -8, 1]]),
    ...[0, 1, 2, 3].map((k) => move(sector(20, 27, k * PI / 2 - 0.05, (k + 1) * PI / 2 + 0.05), 0, -17))], { weight: 0.7 });

// ---- Flora ----
def('fleur-de-lis', 'fleur-de-lis', 'fleurs-de-lis', ['flora', 'faith'],
  [sym([[0, -50, 1], [13, -27], [8, -4], [4, 12], [0, 12]]), ...both([limb([[5, 13, 7], [10, -6, 9], [25, -22, 14], [41, -12, 14], [41, 6, 8], [31, 11, 0]], 10), limb([[4, 14, 6], [9, 25, 7], [20, 32, 7], [28, 25, 0]])]),
    sym([[0, 8], [5, 14], [7, 30], [0, 48, 1]]), rect(-19, 7, 38, 9)], { detail: [rect(-19, 10.5, 38, 2)], weight: 1.8 });
def('rose', 'rose', 'roses', ['flora'],
  [...turn(5, [circle(0, -29, 19.5)]), circle(0, 0, 26), ...turn(5, [[[-6, -34], [0, -47], [6, -34]]], PI / 5)],
  { detail: [...turn(5, [S([[0, -46, 1], [5, -33], [0, -24], [-5, -33]])], PI / 5), ...turn(5, [sector(19.5, 21, -PI / 2 - 0.55, -PI / 2 + 0.55)]) ], accent: [circle(0, 0, 13)], weight: 1.5 });
def('trefoil', 'trefoil', 'trefoils', ['flora'],
  [circle(0, -25, 18.5), circle(-20, 7, 18.5), circle(20, 7, 18.5), circle(0, 0, 13), limb([[0, 4, 5], [1, 26, 6], [9, 46, 9]])]);
def('quatrefoil', 'quatrefoil', 'quatrefoils', ['flora', 'geometric'], [...turn(4, [circle(0, -25, 22)], PI / 4), circle(0, 0, 18)], { holes: [circle(0, 0, 6)] });
def('cinquefoil', 'cinquefoil', 'cinquefoils', ['flora'], [...turn(5, [S([[0, -8], [17, -30], [9, -47], [0, -42], [-9, -47], [-17, -30]])]), circle(0, 0, 14)], { holes: [circle(0, 0, 6)] });
def('oak-leaf', 'oak leaf', 'oak leaves', ['flora'],
  [sym([[0, -48], [10, -42], [9, -33, 1], [21, -30], [20, -20], [11, -15, 1], [27, -8], [25, 3], [12, 6, 1], [22, 14], [17, 23], [6, 24, 1], [2.5, 32], [2.5, 48], [0, 48]])],
  { detail: [limb([[0, -38, 0], [0, 0, 1.8], [0, 34, 2.6]]), ...both([limb([[0, -14, 1.6], [13, -25, 0]]), limb([[0, 6, 1.8], [18, -4, 0]]), limb([[0, 22, 1.8], [14, 16, 0]])])] });
def('acorn', 'acorn', 'acorns', ['flora'], [sym([[0, -8], [23, -8, 1], [21, 14], [9, 38], [0, 48, 1]]), S([[-29, -8, 1], [-25, -26], [0, -35], [25, -26], [29, -8, 1], [0, -4]]), limb([[0, -30, 7], [2, -42, 6], [7, -49, 7]])],
  { detail: [S([[-29, -8, 1], [-25, -26], [0, -35], [25, -26], [29, -8, 1], [0, -4]])] });
def('garb', 'garb', 'garbs', ['flora', 'craft'],
  [-2, -1, 0, 1, 2].flatMap((k) => {
    const a = k * 0.3, stem = [limb([[k * 2, 6, 5], [k * 6, -10, 4], [Math.sin(a) * 42, 14 - Math.cos(a) * 42, 4]]), limb([[k * 2, 6, 6], [k * 9, 44, 7]])];
    const grain = [0, 1, 2, 3].flatMap((j) => both([S([[0, -j * 7, 1], [7, -j * 7 - 6], [4, -j * 7 - 14, 1], [0, -j * 7 - 7]])]));
    return [...stem, ...[...grain, S([[0, -26, 1], [3.5, -33], [0, -41, 1], [-3.5, -33]])].map((p) => move(p, Math.sin(a) * 38, 10 - Math.cos(a) * 32, 0.85, a * 1.15))];
  }), { detail: [S([[-10, 1, 1], [0, 4], [10, 1, 1], [10, 11, 1], [0, 14], [-10, 11, 1]])] });
def('pine', 'pine tree', 'pine trees', ['flora', 'nature'],
  [sym([[0, -50, 1], [15, -26, 1], [6, -28, 1], [24, -4, 1], [9, -7, 1], [33, 24, 1], [6, 20, 1], [6, 48, 1], [0, 48]].map((q) => q))]);
def('oak', 'oak tree', 'oak trees', ['flora', 'nature'],
  [...[[0, -32, 17], [-19, -24, 14], [19, -24, 14], [-30, -7, 14], [30, -7, 14], [-14, -6, 15], [14, -6, 15], [0, -14, 18]].map(([x, y, r]) => circle(x, y, r)),
    sym([[0, 0], [5, 4], [5, 24], [10, 38], [22, 48, 1], [8, 44], [0, 47]]), ...both([limb([[2, 20, 6], [12, 8, 5], [22, 0, 3]])])],
  { detail: [...[[-26, -28, 9], [2, -42, 8], [28, -26, 9], [-32, -2, 7], [31, -3, 7], [0, -18, 8], [-18, -10, 7], [19, -12, 7]].map(([x, y, r]) => mark([x - r * 0.7, y + r * 0.5, 0], [x - r * 0.2, y - r * 0.3, 2.2], [x + r * 0.7, y - r * 0.1, 0])), ...both([mark([3, 42, 0], [1.5, 28, 1.6], [3, 14, 0])]), ...[[-12, -26], [10, -32], [-29, -8], [27, -10], [-8, -8], [9, -12]].map(([x, y]) => move(S([[0, -4, 1], [3, 0], [0, 6, 1], [-3, 0]]), x, y))] });
def('thistle', 'thistle', 'thistles', ['flora'],
  [symPoly([[0, -50], [4, -38], [10, -50], [13, -37], [20, -46], [21, -33], [29, -37], [17, -14], [0, -10]]), sym([[0, -19], [14, -17], [20, -4], [16, 9], [7, 15], [0, 16]]), limb([[0, 12, 6], [0, 50, 5]]),
    ...both([S([[0, 46, 1], [8, 30], [14, 30, 1], [15, 18, 1], [21, 22], [25, 10, 1], [30, 15], [40, -2, 1], [39, 14], [46, 18, 1], [36, 25], [39, 32, 1], [27, 33], [27, 42, 1], [16, 39]])])],
  { detail: [...both([mark([5, -16, 0], [8, -28, 1.8], [11, -42, 0]), mark([10, -16, 0], [16, -26, 1.8], [21, -38, 0]), mark([4, 40, 0], [18, 28, 2], [34, 10, 0])]), mark([0, -17, 0], [0, -28, 1.8], [0, -42, 0]), mark([-17, -13, 1], [0, -10, 2.4], [17, -13, 1]), ...[[-6, -4], [6, -4], [-12, -3], [12, -3], [0, 1], [-7, 5], [7, 5], [0, 10]].map(([x, y]) => [[x, y - 3], [x + 2.4, y], [x, y + 3], [x - 2.4, y]])] });

// ---- Beasts ----
const feather = (x, y, a, len, w) => move(S([[0, 0, 1], [w * 0.5, len * 0.4], [w * 0.55, len * 0.8], [0, len, 1], [-w * 0.5, len * 0.75], [-w * 0.45, len * 0.35]]), x, y, 1, a);
def('eagle', 'eagle displayed', 'eagles displayed', ['beast', 'martial', 'air'], eagle[0], { ...eagle[1], weight: 1.7, beast: true });

def('stag-head', "stag's head caboshed", "stags' heads caboshed", ['beast', 'nature'], [
  sym([[0, -8], [8, -8], [12, 2], [9, 16], [7, 30], [8, 40], [4, 48], [0, 48]]),
  ...both([S([[9, -2, 1], [22, -10], [32, -7, 1], [24, 2], [11, 5]]),
    limb([[5, -6, 6], [12, -16, 6], [27, -22, 5.5], [34, -36, 4.5], [28, -50, 0]]), limb([[14, -17, 5], [10, -28, 4], [13, -37, 0]]), limb([[27, -22, 5], [23, -33, 4], [22, -43, 0]]), limb([[32, -28, 5], [42, -34, 4], [46, -44, 0]])]),
], { detail: [...both([S([[4, 5, 1], [9, 2, 1], [8, 7]]), limb([[2.5, 42, 0], [5, 40, 2.4], [5.5, 37, 0]])]), limb([[0, 10, 0], [0, 20, 2], [0, 32, 0]])], weight: 1.4, beast: true });

def('wolf-head', "wolf's head erased", "wolves' heads erased", ['beast', 'nature', 'martial'], [
  S([[-48, -8], [-44, -14], [-28, -18], [-18, -28], [-12, -34], [-9, -50, 1], [2, -36], [12, -44, 1], [14, -28], [26, -14], [32, 6], [34, 24], [42, 44, 1], [28, 36, 1], [22, 50, 1], [12, 36, 1], [2, 48, 1], [-2, 32, 1], [-14, 38, 1], [-11, 22], [-13, 14, 1], [-26, 14], [-37, 13], [-38, 8, 1], [-24, 3, 1], [-40, 1], [-47, -2]]),
], { detail: [S([[-20, -16, 1], [-12, -19], [-10, -15, 1], [-15, -13]]), S([[-49, -8], [-45, -13], [-41, -9], [-45, -5]]), S([[-7, -44, 1], [-2, -34], [-7, -31]]), limb([[-4, -10, 0], [4, 2, 2.6], [0, 16, 0]]), limb([[10, -16, 0], [18, 2, 2.6], [15, 22, 0]])],
  accent: [[[-36, 2], [-34, 7], [-31, 2.5]], [[-30, 13], [-28, 8], [-25, 13.5]], limb([[-22, 8, 4], [-32, 9, 3], [-42, 14, 0]])], weight: 1.4, beast: true });

def('boar-head', "boar's head couped", "boars' heads couped", ['beast', 'nature', 'martial'], boarHead[0], { ...boarHead[1], beast: true });

const CLAWS = both([S([[6, -28, 1], [7, -38], [15, -47, 1], [15, -38], [14, -27, 1]]), S([[29, -15, 1], [33, -25], [43, -32, 1], [41, -22], [37, -12, 1]])]);
def('bear-paw', "bear's paw print", "bears' paw prints", ['beast', 'nature'],
  [sym([[0, 1], [16, 4], [30, 19], [28, 34], [14, 37], [0, 34]]), ...both([circle(10.5, -16, 9, 12.5), circle(31, -4, 8.5, 11.5)]), ...CLAWS],
  { accent: CLAWS, weight: 0.6 });

def('horse-head', "horse's head couped", "horses' heads couped", ['beast', 'martial'], horseHead[0], { ...horseHead[1], beast: true });

def('bull-head', "bull's head caboshed", "bulls' heads caboshed", ['beast', 'craft'], [
  sym([[0, -24], [14, -22], [18, -8], [14, 14], [12, 32], [15, 40], [8, 48], [0, 49]]),
  ...both([limb([[8, -18, 13], [26, -20, 12], [38, -30, 8], [40, -48, 0]]), S([[15, -10, 1], [30, -9], [38, 0, 1], [28, 4], [15, 0]])]),
], { detail: [...both([S([[6, -3, 1], [13, -7, 1], [12, 0]]), circle(6, 38, 2.6)]), limb([[-6, -14, 0], [0, -10, 2.4], [6, -14, 0]])], accent: [move(sector(6.5, 9.5, 0.1, PI - 0.1), 0, 42)], beast: true });

def('raven', 'raven', 'ravens', ['beast', 'air', 'arcane'], raven[0], { ...raven[1], weight: 1.1, beast: true });
def('martlet', 'martlet', 'martlets', ['beast', 'air'], martlet[0], { ...martlet[1], weight: 1.3, beast: true });
def('swan', 'swan', 'swans', ['beast', 'air', 'sea'], swan[0], { ...swan[1], beast: true });
def('dolphin', 'dolphin', 'dolphins', ['beast', 'sea'], dolphin[0], { ...dolphin[1], beast: true });
def('fish', 'fish naiant', 'fishes naiant', ['beast', 'sea'], fish[0], { ...fish[1], beast: true });
def('serpent', 'serpent nowed', 'serpents nowed', ['beast', 'arcane'], [
  limb([[-30, -34, 9], [-16, -36, 9], [-6, -24, 10], [8, -6, 11], [24, 12, 11], [20, 32, 11], [0, 38, 11], [-20, 30, 11], [-22, 10, 11], [-6, -6, 10], [12, -20, 8], [26, -36, 5], [40, -44, 0]], 12),
  S([[-46, -30, 1], [-40, -38], [-28, -42], [-20, -36], [-24, -29], [-36, -27]]),
], { detail: [circle(-32, -36, 1.8), limb([[-2, -26, 0], [13, -8, 1.8], [28, 12, 1.8], [22, 36, 0]]), limb([[-16, 32, 0], [-26, 18, 1.8], [-18, 2, 0]])], accent: [limb([[-44, -30, 2], [-51, -28, 2]]), limb([[-51, -28, 1.8], [-57, -31, 0]]), limb([[-51, -28, 1.8], [-56, -23, 0]])], beast: true });
def('wyvern', 'wyvern', 'wyverns', ['beast', 'arcane', 'martial'], wyvern[0], { ...wyvern[1], weight: 1.2, beast: true });
def('bee', 'bee', 'bees', ['beast', 'craft', 'nature'], [
  circle(0, -26, 9, 8), circle(0, -10, 11, 10), sym([[0, 0], [14, 6], [15, 22], [8, 38], [0, 48, 1]]),
  ...both([S([[6, -14, 1], [22, -32], [42, -34], [48, -24], [36, -12], [20, -7]]), S([[8, -8, 1], [24, -6], [36, 2], [32, 12], [18, 6]]), limb([[4, -32, 2.6], [8, -42, 2], [15, -45, 3.5]]), limb([[10, 4, 3], [21, 14, 3], [22, 26, 2]]), limb([[12, 16, 3], [20, 26, 2.6], [18, 38, 2]])]),
], { detail: [limb([[-14.5, 11, 4], [0, 14, 5], [14.5, 11, 4]]), limb([[-14.5, 22, 4], [0, 25, 5], [14.5, 22, 4]]), limb([[-10, 33, 3], [0, 36, 4], [10, 33, 3]]), ...both([S([[4, -31], [8, -27], [5, -22]])]), ...both([limb([[14, -16, 0], [28, -24, 1.6], [40, -26, 0]])])], beast: true });
def('spider', 'spider', 'spiders', ['beast', 'arcane'], [
  sym([[0, -4], [14, 4], [17, 20], [8, 36], [0, 39]]), circle(0, -10, 10, 11),
  ...both([limb([[6, -14, 4], [22, -32, 4], [20, -48, 0]]), limb([[8, -12, 4], [32, -22, 4], [40, -40, 0]]), limb([[8, -8, 4], [34, 2, 4], [46, 20, 0]]), limb([[6, -4, 4], [28, 16, 4], [32, 46, 0]]), limb([[3, -18, 4], [5, -26, 0]])]),
], { detail: [sym([[0, 8, 1], [6, 13], [1, 19], [6, 27], [0, 31, 1]])], weight: 0.6, beast: true });
def('owl', 'owl', 'owls', ['beast', 'arcane', 'air'], owl[0], { ...owl[1], beast: true });

// ---- Works of hand ----
/** A hint of masonry: the corner of one stone. */
const brick = (x, y, w = 9, h = 5) => [rect(x, y, w, 1.5), rect(x + w - 1.5, y, 1.5, h)];
def('tower', 'tower', 'towers', ['martial', 'craft'],
  [symPoly([[0, -34], [6, -34], [6, -48], [18, -48], [18, -34], [24, -34], [24, -48], [36, -48], [36, -24], [27, -18], [30, 48], [0, 48]])],
  { detail: [P('M-10 48V24C-10 12 10 12 10 24V48Z'), P('M-16 -2V-10C-16 -14 -9 -14 -9 -10V-2Z'), P('M9 -2V-10C9 -14 16 -14 16 -10V-2Z'), rect(-27.4, -17, 54.8, 2), ...[[-22, 4], [14, 6], [-25, 20], [16, 24], [-24, 38], [17, 40], [-4, -8]].flatMap(([x, y]) => brick(x, y))], weight: 1.4 });
def('castle', 'castle', 'castles', ['martial', 'craft'],
  [...both([symPoly([[0, -32], [4, -32], [4, -40], [12, -40], [12, 42], [0, 42]]).map(([x, y]) => [x + 36, y])]), symPoly([[0, -14], [5, -14], [5, -22], [15, -22], [15, -14], [30, -14], [30, 42], [0, 42]]), symPoly([[0, -42], [3, -42], [3, -50], [13, -50], [13, -10], [0, -10]])],
  { detail: [P('M-11 42V20C-11 6 11 6 11 20V42Z'), ...[-36, 36].map((x) => rect(x - 2, -20, 4, 13)), rect(-2, -34, 4, 12), ...[-36, 36].map((x) => rect(x - 12, -28, 24, 1.8)), rect(-13, -40, 26, 1.8), ...[[-45, 2], [-38, 18], [-46, 32], [31, 4], [38, 20], [30, 33], [-22, 0], [14, -4], [-22, 26], [14, 22]].flatMap(([x, y]) => brick(x, y, 8, 4.5))] });
def('portcullis', 'portcullis', 'portcullises', ['martial'],
  [...[-34, -11.5, 11.5, 34].map((x) => [[x - 5, -48], [x + 5, -48], [x + 5, 34], [x, 50], [x - 5, 34]]), ...[-40, -18, 4, 24].map((y) => rect(-42, y, 84, 9))],
  { detail: [-34, -11.5, 11.5, 34].flatMap((x) => [-35.5, -13.5, 8.5, 28.5].map((y) => circle(x, y, 2, 2, 12))) });
def('key', 'key', 'keys', ['craft', 'faith'],
  [...turn(3, [circle(0, -11, 10)]).map((p) => move(p, 0, -31)), rect(-4, -24, 8, 72), rect(-7, -18, 14, 5), P('M2 24H20V48H13V42H9V48H2Z')], { holes: turn(3, [circle(0, -11, 4.6)]).map((p) => move(p, 0, -31)) });
def('sword', 'sword', 'swords', ['martial'],
  [[[0, -50], [5.5, -40], [5.5, 18], [-5.5, 18], [-5.5, -40]], S([[-22, 14, 1], [-10, 17], [0, 16], [10, 17], [22, 14, 1], [22, 21, 1], [0, 24], [-22, 21, 1]]), rect(-3.4, 20, 6.8, 22), circle(0, 44, 6)],
  { detail: [rect(-0.8, -36, 1.6, 50), ...[26, 31, 36].map((y) => rect(-3.4, y, 6.8, 1.6))], weight: 1.4 });
def('axe', 'battle axe', 'battle axes', ['martial', 'craft'],
  [limb([[0, -46, 7], [0, 48, 7]]), S([[2, -36, 1], [14, -34], [27, -46, 1], [35, -22], [27, 4, 1], [14, -10], [2, -10, 1]]), S([[-2, -30, 1], [-20, -24, 1], [-2, -16, 1]])],
  { detail: [limb([[26, -40, 0], [31, -22, 2], [26, -2, 0]]), rect(-3.6, -38, 7.2, 2.4), rect(-3.6, -10, 7.2, 2.4), rect(-3.4, 38, 6.8, 2)] });
def('hammer', 'war hammer', 'war hammers', ['martial', 'craft'],
  [rect(-4, -34, 8, 80), P('M-30 -44H-6V-46H18L36 -30L18 -22H-6V-20H-30Z'), circle(0, 45, 5.5)], { detail: [rect(-24, -44, 2.4, 24), rect(-6, -46, 2, 26), rect(4, -46, 2, 26), rect(-4, 30, 8, 2)] });
def('trident', 'trident', 'tridents', ['sea', 'martial'],
  [rect(-3.2, -30, 6.4, 80), P('M0 -50L8 -34L3 -34V-10H-3V-34L-8 -34Z'), ...both([limb([[0, -6, 7], [15, -9, 7], [19, -26, 5], [19, -34, 5]]), [[19, -48], [26, -30], [12, -30]]])]);
def('spear', 'spear head', 'spear heads', ['martial'], [sym([[0, -50, 1], [17, -12], [15, 6], [6, 14, 1], [8, 24], [6, 48, 1], [0, 48]])], { detail: [limb([[0, -40, 0], [0, -8, 3], [0, 12, 1]]), rect(-7.5, 24, 15, 3)], weight: 0.7 });
def('pheon', 'pheon', 'pheons', ['martial'],
  [(() => {
    // The inner edge of each barb is cut into small scallops.
    const edge = Array.from({ length: 31 }, (_, i) => { const k = i / 30; return [8 + k * 26 - Math.abs(Math.sin(k * PI * 5)) * 3, -4 - k * 42 - Math.abs(Math.sin(k * PI * 5)) * 1.5]; });
    return symPoly([[0, -50], [8, -50], ...edge, [38, -50], [34, -26], [24, 4], [12, 30], [0, 50]]);
  })()], { detail: [rect(-8, -45, 16, 2.4), mark([0, -30, 0], [0, 4, 2.6], [0, 36, 0]), ...both([mark([30, -36, 0], [22, -4, 2], [9, 24, 0])])] });
def('bow', 'bow and arrow', 'bows and arrows', ['martial', 'nature'],
  [limb([[8, -48, 3], [-2, -42, 5], [-22, -24, 7], [-30, 0, 8], [-22, 24, 7], [-2, 42, 5], [8, 48, 3]]), rect(3, -46, 2, 92), rect(-40, -1.8, 78, 3.6), [[-50, 0], [-36, -8], [-36, 8]], [[30, 0], [38, -8], [48, -8], [41, 0], [48, 8], [38, 8]]]);
def('helm', 'great helm', 'great helms', ['martial'],
  [sym([[0, -48], [20, -42], [27, -22, 1], [28, 18], [20, 40, 1], [0, 50, 1]])], { detail: [...both([S([[4, -14, 1], [25, -17, 1], [25, -11, 1], [4, -7, 1]])]), rect(-1.8, -40, 3.6, 84), ...both([[10, 8], [18, 8], [10, 17], [18, 17], [10, 26], [18, 26]].map(([x, y]) => circle(x, y, 2, 2, 12)))] });
def('anchor', 'anchor', 'anchors', ['sea'],
  [circle(0, -39, 10), rect(-4.5, -32, 9, 72), rect(-22, -24, 44, 8), ...both([limb([[0, 42, 10], [18, 38, 9], [32, 22, 7], [36, 12, 4]]), [[42, 24], [37, 2], [22, 16]]]), circle(-22, -20, 5), circle(22, -20, 5)], { holes: [circle(0, -41, 5)], weight: 1.2 });
def('ship', 'lymphad', 'lymphads', ['sea', 'craft'],
  [S([[-48, 10, 1], [-34, 16], [0, 19], [32, 14], [44, 0, 1], [40, 24], [26, 38, 1], [-26, 38, 1], [-42, 24]]), rect(-2.5, -46, 5, 66), S([[-28, -34, 1], [0, -36], [28, -34, 1], [23, -14], [28, 6, 1], [0, 1], [-28, 6, 1], [-23, -14]]), [[2, -50], [24, -45], [2, -40]]],
  { detail: [limb([[-38, 22, 1], [0, 26, 2.2], [36, 18, 1]]), ...[-22, -8, 6, 20].map((x) => circle(x, 32, 2.6, 2.6, 14)), limb([[-12, -33, 1], [-9, -14, 2], [-12, 1, 1]]), limb([[12, -33, 1], [9, -14, 2], [12, 1, 1]])] });
def('escallop', 'escallop', 'escallops', ['sea', 'faith'],
  [[...Array.from({ length: 57 }, (_, i) => {
    const t = i / 56, a = PI * 1.12 - t * PI * 1.24, bump = 45 + 3 * Math.abs(Math.sin(t * PI * 9));
    return [bump * Math.cos(a), 4 - bump * Math.sin(a)];
  }), [12, 38], [22, 48], [-22, 48], [-12, 38]]],
  { detail: Array.from({ length: 8 }, (_, i) => { const a = PI * (0.12 + i * 0.1086); return limb([[4 * Math.cos(a), 36, 0.8], [22 * Math.cos(a), 12 - 14 * Math.sin(a), 2], [42 * Math.cos(a), 4 - 40 * Math.sin(a), 0.6]]); }) });
def('crown', 'crown', 'crowns', ['martial', 'faith'],
  [symPoly([[0, -34], [16, 8], [40, -26], [34, 26], [0, 26]]), rect(-36, 24, 72, 14), circle(0, -38, 7), circle(-42, -28, 6.5), circle(42, -28, 6.5)], { detail: [rect(-36, 24, 72, 2), rect(-36, 36, 72, 2)], accent: [circle(0, 31, 4), circle(-20, 31, 3.4), circle(20, 31, 3.4)], weight: 1.4 });
def('chalice', 'chalice', 'chalices', ['faith', 'craft'],
  [sym([[0, -46], [28, -46, 1], [27, -20], [14, -2], [5, 4], [4, 14], [0, 14]]), circle(0, 13, 8, 6), sym([[0, 14], [4, 16], [5, 30], [24, 40, 1], [24, 47, 1], [0, 47]])], { detail: [rect(-28, -39, 56, 2.2), rect(-24, 40, 48, 2)] });
def('bell', 'bell', 'bells', ['faith', 'craft'],
  [sym([[0, -40], [13, -37], [19, -20], [22, 6], [34, 26, 1], [34, 33, 1], [0, 33]]), circle(0, 38, 9), circle(0, -43, 6)], { detail: [limb([[-24, 12, 2], [0, 14, 2], [24, 12, 2]]), limb([[-19, -16, 2], [0, -14, 2], [19, -16, 2]])] });
def('book', 'open book', 'open books', ['faith', 'arcane'],
  both([S([[0, -28, 1], [18, -36], [46, -32, 1], [46, 30, 1], [18, 27], [0, 36, 1]])]), { detail: [rect(-1.2, -28, 2.4, 62), ...both([-18, -8, 2, 12].map((y) => limb([[8, y, 2], [22, y - 4, 2], [38, y - 3, 2]])))] });
def('torch', 'torch enflamed', 'torches enflamed', ['faith', 'arcane'],
  [S([[-9, -4, 1], [9, -4, 1], [4, 24], [2, 50, 1], [-2, 50, 1], [-4, 24]]), rect(-13, -10, 26, 7), S([[0, -10], [-13, -16], [-12, -30], [-3, -36], [-2, -50, 1], [10, -38], [8, -30], [14, -34, 1], [14, -17]])],
  { accent: [S([[0, -11], [-6, -17], [-2, -27], [1, -34, 1], [6, -24], [6, -15]])], detail: [limb([[-7, 6, 1.6], [6, 12, 1.6]]), limb([[-5, 18, 1.6], [4, 23, 1.6]])], weight: 0.9 });
def('flame', 'flame', 'flames', ['arcane'], [S([[0, 48], [-24, 38], [-31, 14], [-24, -12, 1], [-16, 0], [-9, -20], [3, -50, 1], [10, -26], [17, -10], [24, -22, 1], [32, 10], [24, 38]])],
  { detail: [S([[0, 42], [-13, 32], [-12, 14], [-2, -6, 1], [5, 10], [11, 4, 1], [14, 28]])] });
def('horseshoe', 'horseshoe', 'horseshoes', ['craft', 'martial'],
  [[...sector(28, 47, PI * 0.72, PI * 2.28, 40)].map(([x, y]) => [x * 0.92, y])], { detail: [0.86, 1.12, 1.36, 1.64, 1.88, 2.14].map((a) => circle(37.5 * 0.92 * Math.cos(a * PI), 37.5 * Math.sin(a * PI), 3, 3, 14)) });
def('wheel', 'wheel', 'wheels', ['craft', 'faith'],
  [sector(36, 48, 0, 2 * PI, 72), circle(0, 0, 11), ...turn(8, [rect(-2.8, -40, 5.6, 34)])], { detail: [circle(0, 0, 4), ...turn(8, [circle(0, -42, 2, 2, 12)])] });
def('harp', 'harp', 'harps', ['craft', 'faith'],
  [limb([[-25, 47, 12], [0, 34, 15], [20, 12, 12], [30, -14, 8], [33, -26, 6]], 9), limb([[-27, 48, 9], [-33, 20, 7], [-33, -8, 7], [-29, -34, 9]], 9), limb([[-41, -33, 0], [-43, -42, 5], [-35, -50, 8], [-22, -46, 10], [-6, -32, 9], [12, -27, 8], [28, -32, 8], [38, -42, 7], [35, -51, 4], [29, -47, 0]], 9), rect(-32, 46, 20, 5),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const x = -22 + i * 7; return limb([[x, -40 + i * 3, 1.7], [x, 38 - i * 2 - i * i * 0.9, 1.7]]); })],
  { detail: [mark([-20, 42, 0], [4, 28, 2.4], [25, -4, 0]), mark([-33, 30, 0], [-35, 6, 2], [-32, -20, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => circle(-20 + i * 9, -43 + [0, 7, 13, 15, 13, 10][i], 1.5, 1.5, 10))], weight: 0.8 });
def('hourglass', 'hourglass', 'hourglasses', ['arcane', 'craft'],
  [rect(-28, -48, 56, 9), rect(-28, 39, 56, 9), sym([[0, -40], [20, -40, 1], [18, -18], [3.5, 0], [18, 18], [20, 40, 1], [0, 40]]), rect(-26, -42, 4, 84), rect(22, -42, 4, 84)], { detail: [sym([[0, -18], [13, -20, 1], [2, -2], [0, 0]]), sym([[0, 18, 1], [13, 34], [16, 39, 1], [0, 39]])] });
def('hand', 'hand appaumy', 'hands appaumy', ['faith', 'arcane'],
  [S([[-17, 0], [18, -2], [20, 20], [12, 34], [12, 48, 1], [-11, 48, 1], [-12, 36], [-19, 20]]), limb([[-14, 6, 9], [-18, -14, 9], [-20, -28, 7]]), limb([[-5, 4, 10], [-6, -20, 10], [-7, -42, 8]]), limb([[5, 4, 10], [6, -22, 10], [6, -45, 8]]), limb([[14, 4, 10], [16, -16, 9.5], [18, -36, 7.5]]), limb([[14, 26, 14], [27, 12, 10], [35, -4, 8]])],
  { detail: [limb([[-15, 10, 0], [0, 7, 1.8], [14, 10, 0]]), limb([[14, 16, 0], [2, 20, 1.8], [-1, 36, 0]])], weight: 0.7 });
def('heart', 'heart', 'hearts', ['faith'], [sym([[0, -26, 1], [12, -42], [32, -42], [45, -24], [38, 2], [18, 26], [0, 46, 1]])], { weight: 0.9 });
def('skull', 'skull', 'skulls', ['arcane', 'martial'],
  [sym([[0, -46], [24, -40], [36, -18], [32, 6], [22, 16], [18, 22], [17, 42], [8, 46], [0, 45]])],
  { detail: [...both([S([[6, -2], [12, -12], [24, -10], [25, 2], [16, 9], [8, 6]])]), sym([[0, 6, 1], [5, 18], [0, 17, 1]]), ...[-9, -3, 3, 9].map((x) => rect(x - 0.9, 29, 1.8, 15))] });
def('eye', 'eye radiant', 'eyes radiant', ['arcane', 'faith'],
  [S([[-46, 6, 1], [-22, -12], [0, -17], [22, -12], [46, 6, 1], [22, 22], [0, 27], [-22, 22]]), ...[-3, -2, -1, 0, 1, 2, 3].map((k) => move([[-3.6, -23], [0, -44 + Math.abs(k) * 3], [3.6, -23]], 0, 6, 1, k * 0.36)), ...[-1, 0, 1].map((k) => move([[-3, 25], [0, 38], [3, 25]], 0, 6, 1, k * 0.42))],
  { detail: [S([[-34, 6, 1], [-16, -6], [0, -9], [16, -6], [34, 6, 1], [16, 16], [0, 19], [-16, 16]])], accent: [circle(0, 5, 11)], weight: 0.8 });
def('mountain', 'mountain', 'mountains', ['nature'],
  [[[-50, 34], [-26, -4], [-18, 6], [6, -38], [22, -8], [28, -16], [50, 34]]], { detail: [[[6, -38], [16, -19], [10, -22], [6, -12], [0, -20], [-5, -18]], [[-26, -4], [-21, 2], [-25, 5], [-31, 4]]] });
def('feather', 'feather', 'feathers', ['air', 'arcane'],
  [S([[36, -44, 1], [20, -51], [2, -42], [-10, -24], [-13, -12, 1], [-8, -12], [-14, 2], [-14, 14, 1], [-9, 12], [-12, 26, 1], [-2, 24], [8, 14], [11, 4, 1], [6, 6], [14, -4], [18, -15, 1], [12, -12], [20, -26], [27, -37]]), limb([[-4, 14, 3.4], [-10, 32, 3.6], [-22, 54, 1.4]])],
  { detail: [limb([[30, -45, 0], [12, -30, 2], [0, -4, 2.4], [-8, 24, 3]]), ...[[12, -31, 2, -36], [6, -20, -7, -22], [1, -8, -9, -5], [-3, 6, -11, 10], [14, -32, 24, -37], [8, -22, 18, -25], [3, -8, 14, -8], [0, 5, 7, 8]].map(([a, b, x, y]) => mark([a, b, 1.5], [(a + x) / 2, (b + y) / 2 + 1, 1.3], [x, y, 0]))] });
def('fountain', 'fountain', 'fountains', ['sea', 'nature'], [circle(0, 0, 48, 48, 72)],
  { detail: [-26, 0, 26].map((y) => { const w = Math.sqrt(47 * 47 - (Math.abs(y) + 6) ** 2); return limb([[-w, y + 3, 9], [-w / 2, y - 4, 9], [0, y + 3, 9], [w / 2, y - 4, 9], [w, y + 3, 9]].map(([a, b, c], i) => [a, b, i % 4 ? c : 6])); }), weight: 0.6 });

for (const id of ['wyvern', 'eagle', 'owl', 'raven', 'swan', 'eagle-double', 'falcon', 'rooster', 'hare', 'seahorse']) CHARGES[id].stands = true;
export { CHARGES };
export const CHARGE_IDS = Object.keys(CHARGES);
export const THEMES = [...new Set(CHARGE_IDS.flatMap((c) => CHARGES[c].tags))].sort();
