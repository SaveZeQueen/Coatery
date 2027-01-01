// Later additions: more creatures, plants and works of hand. Everything here is
// `since: 2`, so it turns up in new arms without changing older ones.
import { limb, move } from './geom.js';
import { PI, circle, rect, P, S, sym, symPoly, both, turn, mark, def } from './draw.js';
import * as C from './creatures.js';

const add = (id, one, many, tags, parts, opts) => def(id, one, many, tags, parts, { since: 2, ...opts });
const beast = (id, one, many, tags, [parts, opts], noun, weight = 1) => add(id, one, many, ['beast', ...tags], parts, { ...opts, beast: true, noun, weight });

// ---- Creatures ----
beast('eagle-double', 'double-headed eagle displayed', 'double-headed eagles displayed', ['martial', 'air'], C.doubleEagle, 'Eagle', 1.2);
beast('falcon', 'falcon belled', 'falcons belled', ['air', 'nature'], C.falcon, 'Falcon', 1.1);
beast('rooster', 'cock', 'cocks', ['air', 'nature'], C.rooster, 'Cockerel');
beast('peacock', 'peacock in his pride', 'peacocks in their pride', ['air', 'nature'], C.peacock, 'Peacock');
beast('hare', 'hare sejant', 'hares sejant', ['nature'], C.hare, 'Hare');
beast('hedgehog', 'hedgehog', 'hedgehogs', ['nature'], C.hedgehog, 'Hedgehog');
beast('fox-head', "fox's mask", "foxes' masks", ['nature'], C.foxHead, 'Fox', 1.2);
beast('ram-head', "ram's head caboshed", "rams' heads caboshed", ['nature', 'craft'], C.ramHead, 'Ram', 1.1);
beast('tortoise', 'tortoise', 'tortoises', ['nature', 'sea'], C.tortoise, 'Tortoise', 0.8);
beast('crab', 'crab', 'crabs', ['sea'], C.crab, 'Crab', 0.8);
beast('scorpion', 'scorpion', 'scorpions', ['shadow', 'arcane'], C.scorpion, 'Scorpion', 0.8);
beast('seahorse', 'seahorse', 'seahorses', ['sea'], C.seahorse, 'Seahorse', 0.9);

// ---- Plants ----
const leaf = (x, y, a, s = 1) => move(S([[0, 0, 1], [9, -9], [26, -10], [36, 0, 1], [25, 7], [9, 7]]), x, y, s, a);
const vein = (x, y, a, s = 1) => move(mark([3, 0, 0], [17, -2, 2], [32, 0, 0]), x, y, s, a);
add('apple', 'apple slipped and leaved', 'apples slipped and leaved', ['flora', 'nature'],
  [sym([[0, -22], [12, -29], [29, -24], [36, -4], [30, 20], [15, 38], [0, 34]]), limb([[0, -20, 5], [1, -34, 4], [6, -48, 5]]), leaf(2, -33, -0.35)],
  { detail: [vein(2, -33, -0.35), mark([-27, -8, 0], [-26, 10, 3], [-14, 27, 0]), mark([-10, -22, 0], [0, -17, 2.4], [10, -22, 0])], noun: 'Apple' });
add('cherries', 'pair of cherries slipped and leaved', 'pairs of cherries slipped and leaved', ['flora', 'nature'],
  [circle(-20, 27, 18, 18, 48), circle(22, 23, 18, 18, 48), limb([[-20, 12, 3.4], [-12, -14, 3.2], [6, -44, 5]]), limb([[22, 8, 3.4], [18, -16, 3.2], [6, -44, 5]]), leaf(6, -42, 0.1, 1.05), leaf(4, -42, 2.7, 0.95)],
  { detail: [vein(6, -42, 0.1, 1.05), vein(4, -42, 2.7, 0.95), mark([-31, 22, 0], [-32, 30, 2.6], [-26, 38, 0]), mark([11, 18, 0], [10, 26, 2.6], [16, 34, 0])], noun: 'Cherry', weight: 0.8 });
add('pomegranate', 'pomegranate slipped and leaved', 'pomegranates slipped and leaved', ['flora', 'faith'],
  [sym([[0, -24], [20, -20], [31, 0], [24, 22], [0, 30]]), symPoly([[0, -36], [4, -44], [8, -38], [14, -46], [9, -22], [0, -18]]), limb([[0, 28, 5], [0, 50, 5]]), leaf(1, 44, -0.45, 0.95), leaf(-1, 44, PI + 0.45, 0.95)],
  { detail: [sym([[0, -14, 1], [9, -2], [7, 14], [0, 24, 1]]), vein(1, 44, -0.45, 0.95), vein(-1, 44, PI + 0.45, 0.95), ...both([mark([18, -14, 0], [24, 0, 2], [19, 15, 0])])],
    accent: [[0, -6], [-3.4, 1], [3.4, 1], [0, 7], [-3, 13], [3, 13], [0, 18]].map(([x, y]) => circle(x, y, 2.5, 2.8, 14)), noun: 'Pomegranate' });
add('lily', 'lily slipped and leaved', 'lilies slipped and leaved', ['flora', 'faith'],
  [sym([[0, 4], [8, -4], [13, -20], [10, -34], [0, -50, 1]]), ...both([S([[0, 4, 1], [12, -6], [18, -24], [34, -38], [44, -32, 1], [38, -24], [30, -6], [14, 6]])]), limb([[0, 2, 7], [0, 50, 4.4]]), ...both([S([[0, 48, 1], [6, 30], [20, 14], [34, 10, 1], [28, 26], [14, 40]])])],
  { detail: [mark([0, -42, 0], [0, -22, 2.2], [0, -4, 0]), ...both([mark([8, -3, 0], [22, -20, 2.2], [38, -32, 0]), mark([11, -30, 0], [12, -18, 1.8], [7, -5, 0]), mark([3, 42, 0], [14, 28, 2], [28, 16, 0])])], accent: [...both([circle(5, -14, 2.3, 3.4, 14)]), circle(0, -18, 2.3, 3.6, 14)], noun: 'Lily', weight: 1.1 });
add('pinecone', 'pine cone', 'pine cones', ['flora', 'nature'],
  [sym([[0, -32], [17, -29], [26, -10], [22, 14], [10, 36], [0, 46]]), limb([[0, -30, 6], [2, -42, 5], [9, -50, 5]]), ...both([1, 2, 3].map((k) => limb([[2, -34, 4], [14, -38 - k * 2, 3], [24 + k * 3, -52 + k * 9, 0]])))],
  { detail: [[0, -22, 3], [-9, -13, 4], [0, -4, 5], [-9, 5, 4], [0, 14, 3], [-6, 23, 2], [0, 32, 1]].flatMap(([, y, n]) => Array.from({ length: n }, (_, i) => mark([(i - (n - 1) / 2) * 10.4 - 5, y - 3, 0], [(i - (n - 1) / 2) * 10.4, y + 3.4, 2.4], [(i - (n - 1) / 2) * 10.4 + 5, y - 3, 0]))), noun: 'Pine', weight: 0.8 });

// ---- Classic charges ----
add('cross-fitchy', 'cross crosslet fitchy', 'crosses crosslet fitchy', ['faith', 'martial'],
  [symPoly([[0, -50], [7, -50], [7, 12], [0, 50]]), rect(-34, -19, 68, 12), rect(-16, -40, 32, 11), ...both([rect(20, -28, 11, 30)])], { noun: 'Cross' });
add('escarbuncle', 'escarbuncle', 'escarbuncles', ['geometric', 'martial'],
  [circle(0, 0, 12, 12, 40), ...turn(8, [rect(-2, -36, 4, 28), rect(-5.5, -28, 11, 3.6), sym([[0, -50, 1], [5, -40], [2.4, -33], [0, -33]]), ...both([limb([[1, -33, 3.6], [6, -39, 3.6], [10.5, -37, 0]])])])], { holes: [circle(0, 0, 5)], noun: 'Carbuncle' });
add('millrind', 'mill rind', 'mill rinds', ['craft', 'geometric'],
  [symPoly([[0, -20], [13, -16], [18, 0], [13, 16], [0, 20]]), ...both([limb([[5, -6, 13], [7, -26, 10], [18, -42, 8], [32, -44, 5], [38, -34, 0]]), limb([[5, 6, 13], [7, 26, 10], [18, 42, 8], [32, 44, 5], [38, 34, 0]])])], { holes: [[[0, -11], [8, 0], [0, 11], [-8, 0]]], noun: 'Mill', weight: 0.7 });
add('caltrop', 'caltrop', 'caltrops', ['martial'],
  [...turn(3, [S([[-9, 2], [-4, -20], [0, -50, 1], [4, -20], [9, 2]])]), ...turn(3, [[[-7, -33], [0, -50], [7, -33]]])], { detail: [S([[-6, 5, 1], [0, -16, 1], [6, 5, 1], [0, 9]]), ...turn(3, [mark([0, -42, 0], [0, -28, 1.8], [0, -18, 0])], 0)], noun: 'Caltrop', weight: 0.7 });
add('buckle', 'buckle', 'buckles', ['craft', 'martial'],
  [sym([[0, -44], [24, -42], [38, -24], [40, 4], [30, 30], [0, 44]]), limb([[0, -38, 9], [0, 10, 6], [0, 48, 2]]), circle(0, -36, 9, 6)], { holes: [S([[3.5, -28], [18, -28], [26, -16], [27, 3], [19, 20], [2, 29]]), S([[-3.5, -28], [-18, -28], [-26, -16], [-27, 3], [-19, 20], [-2, 29]])], detail: [...both([circle(32, -22, 2.4), circle(34, 2, 2.4), circle(26, 22, 2.4)])], noun: 'Buckle', weight: 0.7 });
const CORD = [[-24, 46, 9], [-10, 26, 9], [14, 6, 9], [38, -8, 9], [44, -26, 9], [30, -40, 9], [12, -32, 9], [0, -12, 9], [-12, -32, 9], [-30, -40, 9], [-44, -26, 9], [-38, -8, 9], [-14, 6, 9], [10, 26, 9], [24, 46, 9]];
add('knot', 'heraldic knot', 'heraldic knots', ['craft', 'sea'],
  [limb(CORD, 9), ...both([circle(25, 46, 6)])], { detail: [mark([-20, 2, 0], [-6, 11, 2], [1, 13, 0]), mark([-10, 23, 0], [-3, 15, 2], [9, 8, 0]), mark([-4, 22, 0], [4, 26, 2], [12, 35, 0]), mark([24, -3, 0], [37, -14, 1.8], [40, -25, 0]), mark([-24, -3, 0], [-37, -14, 1.8], [-40, -25, 0]), mark([-7, -25, 0], [0, -13, 1.8], [7, -25, 0])], noun: 'Knot' });
add('crossed-keys', 'pair of keys in saltire', 'pairs of keys in saltire', ['faith', 'craft'],
  both([rect(-3, -30, 6, 62), rect(-5.5, -28, 11, 4), rect(-5.5, 24, 11, 4), P('M3 -50H18V-32H12V-40H9V-32H3Z'), rect(-3, -50, 7, 22), ...turn(3, [circle(0, 9.5, 8.6)]).map((p) => move(p, 0, 42))].map((p) => move(p, 0, 0, 1, 0.7))),
  { holes: both(turn(3, [circle(0, 9.5, 3.9)]).map((p) => move(p, 0, 42)).map((p) => move(p, 0, 0, 1, 0.7))), noun: 'Keys', weight: 1.1 });

// ---- Works of hand ----
add('bugle-horn', 'bugle horn stringed', 'bugle horns stringed', ['craft', 'nature', 'martial'],
  [limb([[-46, 4, 24], [-36, 22, 20], [-14, 36, 16], [12, 34, 12], [32, 18, 8], [44, -2, 6]], 10), circle(45, -4, 5), limb([[-30, 20, 3], [-22, -12, 3], [0, -32, 3]]), limb([[32, 14, 3], [20, -14, 3], [0, -32, 3]]), ...both([S([[0, -32, 1], [8, -48], [18, -42], [14, -32]])]), circle(0, -32, 4.5), limb([[-1, -30, 3.4], [-8, -14, 3]]), limb([[1, -30, 3.4], [8, -14, 3]])],
  { detail: [limb([[-56, 7, 0], [-46, 5, 3], [-35, -1, 0]]), limb([[-44, 25, 3], [-29, 15, 3]]), limb([[-3, 44, 2.6], [-2, 28, 2.6]]), limb([[30, 27, 2.4], [24, 18, 2.4]])], noun: 'Horn' });
add('scales', 'balance', 'balances', ['craft', 'faith'],
  [rect(-3, -38, 6, 78), circle(0, -43, 6), limb([[-40, -26, 4], [-20, -32, 6], [0, -32, 7], [20, -32, 6], [40, -26, 4]]), sym([[0, 34], [8, 38], [22, 44, 1], [22, 50, 1], [0, 50]]),
    ...both([circle(40, -26, 4), limb([[40, -24, 1.9], [26, 10, 1.9]]), limb([[40, -24, 1.9], [54, 10, 1.9]]), S([[22, 9, 1], [58, 9, 1], [51, 20], [40, 23], [29, 20]])])],
  { detail: [...both([rect(25, 11.5, 30, 2)]), rect(-3, -18, 6, 2.2), rect(-3, 24, 6, 2.2)], noun: 'Scales' });
add('anvil', 'anvil', 'anvils', ['craft'],
  [S([[-52, -26, 1], [-28, -30], [-24, -30, 1], [36, -30, 1], [36, -14, 1], [20, -8], [13, 2], [14, 12], [28, 20, 1], [32, 32, 1], [-32, 32, 1], [-28, 20, 1], [-14, 12], [-13, 2], [-20, -8], [-36, -12]])],
  { detail: [limb([[-24, -28, 2], [-24, -12, 2]]), mark([-22, -13, 0], [6, -11, 2.2], [34, -16, 0]), rect(26, -28, 4, 4), mark([-26, 23, 0], [0, 21, 2.2], [26, 23, 0])], noun: 'Anvil' });
add('beehive', 'beehive', 'beehives', ['craft', 'nature'],
  [...[[-38, 12], [-28, 20], [-17, 27], [-6, 32], [5, 35], [16, 36], [27, 35]].map(([y, w]) => limb([[-w, y, 11], [0, y - 2, 12.5], [w, y, 11]])), rect(-42, 33, 84, 9), circle(0, -45, 5)],
  { detail: [...[[-33, 14], [-23, 22], [-11.5, 28], [-0.5, 32], [10.5, 35], [21.5, 35]].map(([y, w]) => mark([-w, y, 0], [0, y - 2, 2], [w, y, 0])), P('M-8 33V24C-8 14 8 14 8 24V33Z')], noun: 'Hive' });
const WICK = sym([[0, -54, 1], [6, -40], [8, -30], [0, -22]]);
add('candle', 'candle enflamed', 'candles enflamed', ['faith', 'arcane'],
  [WICK, rect(-7.5, -18, 15, 46), S([[7.5, -18, 1], [7.5, 2], [11, 4], [11, -12], [7, -20, 1]]), rect(-1, -24, 2, 8), sym([[0, 26], [12, 26, 1], [27, 30, 1], [24, 40], [0, 46]]), limb([[22, 34, 5], [34, 26, 5], [37, 36, 5], [25, 41, 4]])],
  { accent: [WICK], detail: [mark([-4, -14, 0], [-4, 4, 2.2], [-4, 22, 0]), mark([-22, 33, 0], [0, 35, 2.2], [20, 33, 0])], noun: 'Candle', weight: 0.8 });
add('lighthouse', 'lighthouse', 'lighthouses', ['sea', 'craft'],
  [symPoly([[0, -22], [13, -22], [18, 36], [0, 36]]), rect(-18, -26, 36, 6), rect(-10, -40, 20, 15), P('M-13 -39L0 -52L13 -39Z'), S([[-34, 50, 1], [-30, 38], [-14, 33], [6, 35], [24, 33], [36, 42], [40, 50, 1]]), ...both([[[13, -35], [46, -46], [46, -38]], [[13, -32], [48, -29], [46, -21]]])],
  { detail: [[[-14, -12], [14, -12], [14.9, -2], [-14.9, -2]], [[-16, 10], [16, 10], [17, 21], [-17, 21]], rect(-10, -28, 20, 1.6), P('M-4 36V30C-4 25 4 25 4 30V36Z')], accent: [circle(0, -33.5, 5)], noun: 'Beacon' });
add('windmill', 'windmill', 'windmills', ['craft', 'nature'],
  [symPoly([[0, -18], [13, -16], [20, 48], [0, 48]]), sym([[0, -32], [13, -24], [15, -14, 1], [0, -13]]), ...turn(4, [rect(-1.5, -46, 3, 46), P('M1 -46H13V-13H1Z')], 0.5).map((p) => move(p, 0, -14, 1)), circle(0, -14, 5)],
  { detail: [...turn(4, [rect(6, -44, 1.5, 29), ...[-38, -30, -22].map((y) => rect(2.5, y, 9, 1.5))], 0.5).map((p) => move(p, 0, -14, 1)), circle(0, -14, 2.2), P('M-6 48V36C-6 28 6 28 6 36V48Z'), rect(-3, 12, 6, 8)], noun: 'Mill' });
add('bridge', 'bridge of two arches', 'bridges of two arches', ['craft', 'sea'],
  [P('M-50 -2H-42V-10H-34V-2H-28V-10H-20V-2H-14V-10H-6V-2H6V-10H14V-2H20V-10H28V-2H34V-10H42V-2H50V36H38V30C38 12 10 12 10 30V36H-10V30C-10 12 -38 12 -38 30V36H-50Z'), limb([[-50, 46, 4], [-25, 42, 5], [0, 46, 5], [25, 42, 5], [50, 46, 4]])],
  { detail: [rect(-50, 3, 100, 2), ...both([[16, 26, 0.9], [20, 14, 0.5], [24, 12, 0], [30, 14, -0.5], [34, 22, -0.9]].map(([x, y, a]) => move(rect(-0.8, -7, 1.6, 7), x, y, 1, -a))), ...[[-48, 12], [-5, 12], [41, 12], [-48, 24], [-5, 24], [41, 24]].map(([x, y]) => rect(x, y, 8, 1.6))], noun: 'Bridge' });
