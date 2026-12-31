// Everything that dresses a coat: mantling, helms, ribbons, frames, backdrops,
// plant borders and flowing wax. Each builder returns pieces, painted in order:
//   { key, t, polys, veins, layer }   t names a role: col, met, third, steel...
import { bbox, chaikin, contour, limb, mirror, move, spline, wind } from './geom.js';
import { CHARGES } from './charges.js';
import { PI, both, circle, mark, P as path, rect, sym, symPoly } from './draw.js';

/** Move, scale and turn a list of polygons. */
const at = (polys, x, y, s = 1, r = 0) => polys.map((p) => move(p, x, y, s, r));
/** Sample a spine [[x, y, w]] and return position, normal and width at t. */
function rail(spine) {
  const p = spline(
    spine.map(([x, y]) => [x, y]),
    false,
    16,
  );
  const w = spline(
    spine.map((q, i) => [i, q[2]]),
    false,
    16,
  );
  const len = [0];
  for (let i = 1; i < p.length; i++)
    len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = len.at(-1);
  return (t) => {
    const d = Math.max(0, Math.min(1, t)) * L;
    let i = len.findIndex((q) => q >= d);
    i = Math.max(1, i);
    const k = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const a = p[i - 1];
    const b = p[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
      x: a[0] + (b[0] - a[0]) * k,
      y: a[1] + (b[1] - a[1]) * k,
      tx: (b[0] - a[0]) / l,
      ty: (b[1] - a[1]) / l,
      w: Math.max(0, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k),
    };
  };
}
/** An acanthus leaf grown along a spine: toothed lobes that lean to the tip. */
export function acanthus(spine, { lobes = 4, cut = 0.5, sides = [1, -1], from = 0 } = {}) {
  const R = rail(spine);
  const off = (t, k, f, fwd = 0) => {
    const q = R(t);
    const l = Math.hypot(1, 0);
    return [
      q.x - q.ty * k * q.w * f + (q.tx * fwd * q.w) / l,
      q.y + q.tx * k * q.w * f + (q.ty * fwd * q.w) / l,
    ];
  };
  const side = (k) => {
    const out = [];
    for (let i = 0; i < lobes; i++) {
      const a = from + ((1 - from) * i) / lobes;
      const d = (1 - from) / lobes;
      const on = sides.includes(k);
      const z = on ? 1 : 0.55;
      out.push([...off(a, k, i ? cut * 0.62 * z : 0.5 * z), i ? 1 : 0]);
      out.push(off(a + d * 0.22, k, 0.86 * z, on ? -0.06 : 0));
      out.push(off(a + d * 0.52, k, 1.02 * z));
      if (on && i < lobes - 1)
        out.push([...off(a + d * 0.8, k, 1.06, 0.46), 1], off(a + d * 0.88, k, 0.74, 0.04));
    }
    return out;
  };
  const tip = R(1);
  const L = side(1);
  const Rr = side(-1).reverse();
  const leaf = spline([...L, [tip.x, tip.y, 1], ...Rr.map(([x, y, c]) => [x, y, c])], true, 6);
  const veins = [
    limb(
      Array.from({ length: 9 }, (_, i) => {
        const q = R(from + ((1 - from) * (i + 0.4)) / 9.4);
        return [q.x, q.y, i === 0 || i === 8 ? 0 : 2.1];
      }),
    ),
  ];
  for (let i = 0; i < lobes - 1; i++)
    for (const k of sides) {
      const a = from + ((1 - from) * i) / lobes;
      const d = (1 - from) / lobes;
      const s = off(a + d * 0.12, k, 0.08);
      const m = off(a + d * 0.45, k, 0.5);
      const e = off(a + d * 0.72, k, 0.84, 0.18);
      veins.push(
        limb([
          [...s, 0],
          [...m, 1.5],
          [...e, 0],
        ]),
      );
    }
  return { polys: [leaf], veins };
}
/** One strip of cloth along a spine, with its folds. */
const strap = (spine) => ({
  polys: [limb(spine, 10)],
  veins: [
    limb(
      spine.map(([x, y, w], i) => [x + 1, y + w * 0.22, i === 0 || i === spine.length - 1 ? 0 : 1.6]),
      10,
    ),
  ],
});

// ---- Mantling: the right half, measured from the helm's neck ----
export const MANTLES = {
  acanthus: { name: 'Acanthus leaves', weight: 4 },
  ribbons: { name: 'Cut ribbons', weight: 1.6 },
  scrolls: { name: 'Engraved scrolls', weight: 2 },
  cloth: { name: 'Draped cloth', weight: 1 },
  feathers: { name: 'Feathers', weight: 0.8 },
};
/** The cloth that falls from the helm, for the right side. Each `kind` is one branch. */
export function mantling(kind, r, high) {
  const out = [];
  const j = (n) => r.range(-n, n);
  const jit = (s, n = 5) => s.map(([x, y, w], i) => (i ? [x + j(n), y + j(n), w] : [x, y, w]));
  const put = (t, g, key) => out.push({ key, t, layer: t === 'col' ? 'ordinary' : 'piece', ...g });
  const a = (n) => (n % 2 ? 'met' : 'col');
  const b = (n) => (n % 2 ? 'col' : 'met');
  if (kind === 'acanthus' || !MANTLES[kind]) {
    const runs = [
      [
        [
          [8, -34, 10],
          [44, -84, 15],
          [92, -106, 21],
          [128, -84, 18],
          [132, -58, 10],
          [118, -50, 0],
        ],
        [
          [70, -98, 8],
          [96, -128, 14],
          [128, -138, 12],
          [142, -122, 0],
        ],
      ],
      [
        [
          [16, -14, 16],
          [66, -52, 20],
          [128, -44, 26],
          [166, -8, 22],
          [168, 24, 12],
          [152, 32, 0],
        ],
        [
          [104, -50, 10],
          [142, -76, 16],
          [176, -72, 13],
          [186, -52, 0],
        ],
      ],
      ...(high
        ? []
        : [
            [
              [
                [24, 4, 16],
                [92, -8, 22],
                [146, 34, 27],
                [160, 88, 22],
                [142, 116, 11],
                [126, 112, 0],
              ],
              [
                [136, 22, 10],
                [176, 26, 17],
                [192, 58, 13],
                [184, 78, 0],
              ],
            ],
            [
              [
                [60, 10, 12],
                [122, 48, 18],
                [138, 112, 26],
                [152, 168, 23],
                [136, 200, 12],
                [118, 196, 0],
              ],
              [
                [138, 122, 10],
                [176, 132, 17],
                [188, 166, 13],
                [178, 186, 0],
              ],
            ],
            [
              [
                [112, 90, 10],
                [126, 160, 17],
                [134, 214, 23],
                [124, 262, 18],
                [100, 280, 10],
                [84, 272, 0],
              ],
              [
                [132, 214, 9],
                [160, 226, 15],
                [166, 256, 11],
                [156, 272, 0],
              ],
            ],
          ]),
    ];
    runs
      .map((q, i) => [q, i])
      .reverse()
      .forEach(([[main, side], i]) => {
        const m = jit(main);
        const s = side.map(([x, y, w], k) => (k ? [x + j(6), y + j(6), w] : [x, y, w]));
        put(b(i), acanthus(s, { lobes: 3 }), `mantle.${i}.b`);
        put(
          b(i),
          strap(m.slice(0, 4).map(([x, y, w], k) => [x - 3, y + 5, w * [0.9, 0.95, 0.7, 0][k]])),
          `mantle.${i}.s`,
        );
        put(a(i), acanthus(m, { lobes: high ? 4 : 5, from: 0.1 }), `mantle.${i}.a`);
      });
  } else if (kind === 'scrolls') {
    const curl = (x, y, R, dir, a0, turns = 1.15) =>
      Array.from({ length: 11 }, (_, i) => {
        const k = i / 10;
        const g = a0 + dir * k * turns * 2 * PI;
        const q = R * (1 - k) ** 0.8;
        return [x + q * Math.cos(g), y + q * Math.sin(g)];
      });
    const runs = [
      {
        from: [
          [10, -30],
          [60, -44],
          [92, -84],
        ],
        c: [98, -140, 34, -1, 1.2],
      },
      {
        from: [
          [14, -18],
          [80, -28],
          [140, -52],
        ],
        c: [166, -92, 28, -1, 1.35],
      },
      {
        from: [
          [18, -6],
          [90, 4],
          [142, 0],
        ],
        c: [170, -28, 26, -1, 1.5],
      },
      {
        from: [
          [22, 4],
          [70, 24],
          [112, 30],
        ],
        c: [136, 54, 24, 1, -1.5],
      },
      ...(high
        ? []
        : [
            {
              from: [
                [60, 16],
                [118, 60],
                [130, 110],
              ],
              c: [156, 138, 28, -1, 2.7],
            },
            {
              from: [
                [110, 60],
                [122, 150],
                [122, 196],
              ],
              c: [146, 222, 28, -1, 2.8],
            },
          ]),
    ];
    runs
      .map((q, i) => [q, i])
      .reverse()
      .forEach(([q, i]) => {
        const pts = [...q.from, ...curl(...q.c)];
        const n = pts.length;
        const w = pts.map(([x, y], k) => [
          x,
          y,
          k < 2 ? 12 : Math.max(0, 25 * (1 - (k - 2) / (n - 3)) ** 0.7),
        ]);
        put(b(i), strap(w.map(([x, y, z], k) => [x + 2, y + 5, k > n - 4 ? 0 : z * 0.9])), `mantle.${i}.b`);
        put(a(i), strap(w), `mantle.${i}.a`);
        const [tx, ty] = pts[3];
        const [ux, uy] = pts[5];
        const g = Math.atan2(uy - ty, ux - tx) + 0.7 * q.c[3] * -1;
        put(
          a(i),
          acanthus(
            [
              [tx, ty, 7],
              [tx + 16 * Math.cos(g), ty + 16 * Math.sin(g), 12],
              [tx + 34 * Math.cos(g + 0.3), ty + 34 * Math.sin(g + 0.3), 9],
              [tx + 44 * Math.cos(g + 0.7), ty + 44 * Math.sin(g + 0.7), 0],
            ],
            { lobes: 3 },
          ),
          `mantle.${i}.l`,
        );
      });
  } else if (kind === 'ribbons') {
    const runs = [
      [
        [8, -30, 12],
        [50, -62, 24],
        [100, -64, 26],
        [128, -104, 24],
        [116, -132, 10],
        [100, -128, 0],
      ],
      [
        [14, -12, 14],
        [80, -20, 30],
        [138, -30, 32],
        [170, -70, 26],
        [172, -96, 0],
      ],
      ...(high
        ? []
        : [
            [
              [20, 2, 16],
              [96, 6, 34],
              [144, 36, 34],
              [186, 34, 24],
              [200, 18, 0],
            ],
            [
              [70, 10, 14],
              [130, 70, 32],
              [138, 130, 36],
              [168, 168, 30],
              [160, 196, 0],
            ],
            [
              [118, 96, 12],
              [126, 168, 28],
              [120, 220, 32],
              [136, 262, 28],
              [118, 288, 0],
            ],
          ]),
    ];
    runs
      .map((q, i) => [q, i])
      .reverse()
      .forEach(([q, i]) => {
        const m = jit(q);
        put(b(i), strap(m.map(([x, y, w]) => [x + 3, y + 7, w * 0.92])), `mantle.${i}.b`);
        put(a(i), strap(m), `mantle.${i}.a`);
        // Split, pointed end like cut felt.
        const e = m.at(-2);
        const d = Math.atan2(m.at(-1)[1] - e[1], m.at(-1)[0] - e[0]);
        put(
          a(i),
          {
            polys: [-0.95, -0.1, 0.8].map((k) =>
              move(
                spline([
                  [-6, -8, 1],
                  [14, -9],
                  [36, 0, 1],
                  [14, 8],
                  [-6, 8, 1],
                ]),
                e[0],
                e[1],
                1,
                d + k,
              ),
            ),
            veins: [-0.95, -0.1, 0.8].map((k) => move(mark([0, 0], [12, 0], [27, 0]), e[0], e[1], 1, d + k)),
          },
          `mantle.${i}.e`,
        );
      });
  } else if (kind === 'feathers') {
    const n = high ? 8 : 15;
    for (let i = n - 1; i >= 0; i--) {
      const k = i / (n - 1);
      const g = -1.35 + k * (high ? 1.5 : 2.75);
      const R = 118 + 40 * Math.sin(k * PI) + j(8);
      const x = 26 + k * 30;
      const y = -16 + k * 34;
      const c = 0.3 + 0.25 * k;
      const e = (q, o) => [x + R * q * Math.cos(g + o * c), y + R * q * Math.sin(g + o * c)];
      put(
        a(i),
        {
          polys: [
            limb(
              [
                [...e(0.1, 0), 7],
                [...e(0.45, 0.2), 20],
                [...e(0.8, 0.55), 21],
                [...e(1.02, 1), 9],
                [...e(1.0, 1.35), 0],
              ],
              9,
            ),
          ],
          veins: [
            limb(
              [
                [...e(0.12, 0), 0],
                [...e(0.5, 0.22), 2.4],
                [...e(0.95, 0.95), 0],
              ],
              9,
            ),
          ],
        },
        `mantle.${i}.a`,
      );
    }
  } else {
    const fall = high ? 60 : 250;
    const hem = Array.from({ length: 6 }, (_, i) => [172 - i * 13, fall + (i % 2 ? -16 : 8) + j(5), 1]);
    put(
      'met',
      {
        polys: [
          spline([
            [4, -36],
            [70, -40],
            [128, -18],
            [150, 40 * (high ? 0.4 : 1)],
            [150, fall * 0.55],
            [172, fall, 1],
            ...hem.slice(1),
            [96, fall * 0.5],
            [80, 20],
            [10, 10],
          ]),
        ],
        veins: [],
      },
      'mantle.0.b',
    );
    put(
      'col',
      {
        polys: [
          spline([
            [4, -40],
            [74, -52],
            [142, -28],
            [170, 30 * (high ? 0.4 : 1)],
            [166, fall * 0.55],
            [190, fall - 10, 1],
            [170, fall - 22],
            [158, fall + 2, 1],
            [146, fall - 24],
            [128, fall * 0.55],
            [118, 34],
            [60, 6],
            [10, 4],
          ]),
        ],
        veins: [
          [
            [40, -38],
            [112, 4],
            [136, fall * 0.6],
          ],
          [
            [70, -44],
            [142, 10],
            [154, fall * 0.7],
          ],
          [
            [30, -22],
            [92, 4],
            [122, fall * 0.42],
          ],
        ].map((q) => limb(q.map(([x, y], i) => [x, y, i === 1 ? 3.4 : 0]))),
      },
      'mantle.0.a',
    );
  }
  return out;
}

// ---- Helms, front view, neck at 0,0 ----
const slots = (y, xs, w = 3, h = 3) => xs.flatMap((x) => [circle(x, y, w / 2, h / 2, 10)]);
const collar = symPoly([
  [0, -6],
  [30, -12],
  [44, 8],
  [34, 22],
  [0, 40],
]);
export const HELMS = {
  visor: {
    name: 'Pointed visor',
    weight: 3,
    polys: [
      collar,
      sym([
        [0, -78],
        [22, -72],
        [33, -48],
        [31, -20],
        [20, 4],
        [0, 24, 1],
      ]),
    ],
    veins: [
      path('M-31 -48L0 -36L31 -48L30 -40L4 -28V-24H-4V-28L-30 -40Z'),
      ...both([
        limb([
          [2, -74, 0],
          [2.4, -52, 1.8],
          [2, -38, 0],
        ]),
        limb([
          [31, -34, 0],
          [18, -8, 2],
          [3, 18, 0],
        ]),
        limb([
          [33, 0, 0],
          [22, 14, 1.8],
          [2, 28, 0],
        ]),
        ...slots(-6, [9, 15], 3, 6),
        ...slots(3, [7, 12], 3, 6),
      ]),
    ],
  },
  great: {
    name: 'Great helm',
    weight: 2,
    polys: [
      collar,
      symPoly([
        [0, -78],
        [26, -74],
        [34, -44],
        [30, 12],
        [0, 22],
      ]),
    ],
    veins: [
      path('M-34 -46L-4 -40V-74H4V-40L34 -46L33 -36L4 -30V20H-4V-30L-33 -36Z'),
      ...both([
        ...[-18, -8, 2].flatMap((y) => slots(y, [11, 17, 23], 3, 3)),
        limb([
          [24, -70, 0],
          [28, -58, 1.8],
          [30, -50, 0],
        ]),
      ]),
    ],
  },
  barred: {
    name: 'Barred helm',
    weight: 2.4,
    polys: [
      collar,
      sym([
        [0, -80],
        [26, -72],
        [36, -44],
        [32, -10],
        [20, 10],
        [0, 16],
      ]),
    ],
    veins: [
      sym([
        [0, -52],
        [16, -48],
        [22, -30],
        [18, -6],
        [0, 4],
      ]),
      ...both([
        limb([
          [2, -78, 0],
          [3, -66, 2],
          [2, -55, 0],
        ]),
        limb([
          [33, -6, 0],
          [22, 14, 2],
          [2, 26, 0],
        ]),
      ]),
    ],
    bars: [
      ...[-14, -7, 0, 7, 14].map((x) =>
        limb([
          [x * 0.9, -53, 2.6],
          [x * 1.16, -28, 3],
          [x * 0.9, 3, 2.6],
        ]),
      ),
      limb([
        [-21, -26, 2.4],
        [0, -23, 2.6],
        [21, -26, 2.4],
      ]),
    ],
  },
  sallet: {
    name: 'Sallet',
    weight: 1.6,
    polys: [
      collar,
      sym([
        [0, -80, 1],
        [24, -70],
        [35, -44],
        [42, -22, 1],
        [28, -18],
        [24, 6],
        [0, 18],
      ]),
    ],
    veins: [
      path('M-36 -44C-14 -36 14 -36 36 -44L37 -37C14 -28 -14 -28 -37 -37Z'),
      ...both([
        limb([
          [38, -24, 0],
          [20, -16, 2.2],
          [2, -14, 0],
        ]),
        limb([
          [2, -78, 0],
          [3, -60, 2],
          [2, -44, 0],
        ]),
        ...slots(-24, [10, 18, 26], 3, 3),
        limb([
          [24, 0, 0],
          [14, 9, 1.8],
          [2, 12, 0],
        ]),
      ]),
    ],
  },
  barbute: {
    name: 'Barbute',
    weight: 1.4,
    polys: [
      collar,
      sym([
        [0, -82, 1],
        [26, -66],
        [34, -38],
        [32, 4],
        [16, 18],
        [0, 10],
      ]),
    ],
    veins: [
      path('M-24 -44C-16 -50 -8 -46 -5 -40V-34C-10 -30 -18 -30 -24 -34Z'),
      path('M24 -44C16 -50 8 -46 5 -40V-34C10 -30 18 -30 24 -34Z'),
      path('M-4 -24H4L6 10H-6Z'),
      ...both([
        ...slots(-6, [22]),
        ...slots(6, [18]),
        limb([
          [2, -78, 0],
          [3, -64, 2],
          [2, -52, 0],
        ]),
      ]),
    ],
  },
};
/** Six twists of the livery colours under the crest. */
export const torse = () =>
  Array.from({ length: 7 }, (_, i) => ({
    key: `torse.${i}`,
    t: i % 2 ? 'col' : 'met',
    layer: 'ordinary',
    polys: [
      move(
        spline([
          [-10, 6],
          [-5, -7],
          [8, -8],
          [11, -3],
          [6, 7],
          [-6, 9],
        ]),
        (i - 3) * 13.4,
        Math.abs(i - 3) ** 2 * 0.9,
        1,
        (i - 3) * 0.08,
      ),
    ],
    veins: [
      move(mark([-6, 5], [-1, -1], [6, -4]), (i - 3) * 13.4, Math.abs(i - 3) ** 2 * 0.9, 1, (i - 3) * 0.08),
    ],
  }));
export const CROWNS = {
  torse: { name: 'Twisted torse', weight: 5 },
  coronet: { name: 'Coronet', weight: 2 },
  royal: { name: 'Royal crown', weight: 1 },
  none: { name: 'None', weight: 0.3 },
};
/** A crown, coronet or torse, sitting on y = 0. */
export function crown(kind) {
  if (kind === 'none') return [];
  if (kind === 'torse') return torse();
  const band = path('M-44 -2C-20 6 20 6 44 -2L42 12C20 19 -20 19 -42 12Z');
  const tine = (x, k) =>
    at(
      [
        spline([
          [-5, 4, 1],
          [-3, -8],
          [-9, -14],
          [-3, -18],
          [0, -26],
          [3, -18],
          [9, -14],
          [3, -8],
          [5, 4, 1],
        ]),
      ],
      x,
      0,
      k,
    );
  const out = [
    {
      key: 'crown.a',
      t: 'or',
      layer: 'ordinary',
      polys: [
        band,
        ...[-38, -20, 0, 20, 38].flatMap((x, i) => tine(x, i % 2 ? 0.8 : 1.05)),
        ...[-29, -10, 10, 29].flatMap((x) => [rect(x - 1, -10, 2, 14), circle(x, -12, 3)]),
      ],
      veins: [path('M-42 9C-20 15 20 15 42 9V11C20 17 -20 17 -42 11Z')],
    },
    {
      key: 'crown.b',
      t: 'third',
      layer: 'accent',
      polys: [-28, 0, 28].map((x) => circle(x, 6 + (x ? -1.5 : 1), 3.6)),
      veins: [],
    },
  ];
  if (kind === 'royal')
    out.unshift(
      {
        key: 'crown.c',
        t: 'col',
        layer: 'piece',
        polys: [
          sym([
            [0, -40],
            [30, -38],
            [42, -18],
            [40, 2, 1],
            [0, 6],
          ]),
        ],
        veins: both([mark([16, -36], [26, -20], [26, 0])]),
      },
      {
        key: 'crown.d',
        t: 'or',
        layer: 'ordinary',
        polys: [
          limb([
            [0, -44, 6],
            [0, -20, 6],
            [0, 2, 6],
          ]),
          ...both([
            limb([
              [0, -42, 5],
              [30, -44, 6],
              [44, -20, 6],
              [40, 2, 5],
            ]),
          ]),
          circle(0, -48, 6),
          ...at([rect(-2, -14, 4, 14), rect(-6, -10, 12, 4)], 0, -52),
        ],
        veins: [],
      },
    );
  return out;
}
export const FLANKS = {
  none: { name: 'Nothing', weight: 6 },
  wings: { name: 'A pair of wings', weight: 1.4 },
  horns: { name: 'A pair of horns', weight: 1 },
  plumes: { name: 'Plumes', weight: 1 },
  flags: { name: 'Small flags', weight: 0.5 },
};
/** What stands at either side of the crest. */
export function flank(kind) {
  if (kind === 'wings')
    return [
      {
        key: 'flank.a',
        t: 'met',
        layer: 'piece',
        polys: both([
          limb([
            [20, 44, 12],
            [40, 20, 13],
            [58, -10, 10],
            [64, -40, 3],
          ]),
          ...Array.from({ length: 7 }, (_, i) =>
            move(
              spline([
                [0, 0, 1],
                [5, 10],
                [5, 26],
                [0, 38 - i * 2, 1],
                [-5, 22],
                [-4, 8],
              ]),
              62 - i * 5.4,
              -34 + i * 11,
              1,
              -0.55 + i * 0.05,
            ),
          ),
        ]),
        veins: both([
          mark([26, 38], [44, 14], [59, -24]),
          ...Array.from({ length: 7 }, (_, i) =>
            move(mark([0, 4], [0.6, 18], [0, 32 - i * 2]), 62 - i * 5.4, -34 + i * 11, 1, -0.55 + i * 0.05),
          ),
        ]),
      },
    ];
  if (kind === 'horns')
    return [1, -1].map((k) => ({
      key: `flank.${k > 0 ? 'a' : 'b'}`,
      t: k > 0 ? 'col' : 'met',
      layer: 'piece',
      polys: [
        limb(
          [
            [22, 46, 14],
            [52, 22, 17],
            [56, -12, 12],
            [44, -40, 7],
            [52, -56, 9],
          ],
          10,
        ),
      ].map((p) => (k > 0 ? p : mirror(p))),
      veins: [
        [30, 42, -0.7],
        [46, 28, -1],
        [54, 10, -1.4],
        [55, -10, -1.7],
      ]
        .map(([x, y, r]) => move(mark([-6, 0], [0, 2, 1.8], [6, 0]), x, y, 1, r + PI / 2))
        .map((p) => (k > 0 ? p : mirror(p))),
    }));
  if (kind === 'plumes')
    return [2, 1, 0].flatMap((i) =>
      [1, -1].map((k) => {
        const f = (p) => (k > 0 ? p : mirror(p));
        const x = 24 + i * 15;
        const y = -30 + i * 20;
        return {
          key: `flank.${i}${k > 0 ? 'a' : 'b'}`,
          t: (i + (k > 0 ? 1 : 0)) % 2 ? 'col' : 'met',
          layer: 'piece',
          polys: [
            limb(
              [
                [14 + i * 4, 44, 8],
                [x, 14 + i * 6, 19],
                [x + 8, y, 20],
                [x + 24, y - 6, 13],
                [x + 24, y + 9, 0],
              ],
              10,
            ),
          ].map(f),
          veins: [
            limb(
              [
                [15 + i * 4, 40, 0],
                [x, 14 + i * 6, 2.2],
                [x + 8, y, 2],
                [x + 20, y - 3, 0],
              ],
              10,
            ),
          ].map(f),
        };
      }),
    );
  if (kind === 'flags')
    return [
      {
        key: 'flank.p',
        t: 'wood',
        layer: 'piece',
        polys: both([
          limb([
            [16, 46, 4],
            [60, -52, 4],
          ]),
          at(
            [
              [
                [0, -12],
                [4, 0],
                [-4, 0],
              ],
            ],
            61,
            -54,
            1,
            0.4,
          )[0],
        ]),
        veins: [],
      },
      {
        key: 'flank.a',
        t: 'col',
        layer: 'ordinary',
        polys: both([
          [
            [36, 1],
            [59, -50],
            [104, -34],
            [78, -22],
            [88, 6],
          ].map(([x, y]) => [x, y]),
        ]),
        veins: both([mark([52, -6], [66, -20], [72, -34])]),
      },
    ];
  return [];
}

// ---- Ribbons ----
export const RIBBONS = {
  fold: { name: 'Folded ends', weight: 2 },
  curl: { name: 'Curled ends', weight: 2.4 },
  swallow: { name: 'Swallowtail', weight: 1.4 },
  plain: { name: 'Plain strip', weight: 0.5 },
};
/** A bowed ribbon centred on x, y. bow > 0 sags, bow < 0 arches. */
export function ribbon(kind, x, y, w, h, bow, key = 'ribbon') {
  const k = w / 2;
  const k0 = kind === 'plain' ? k : k * 0.82;
  const Y = (u) => y + bow * (1 - (u / k0) ** 2);
  const N = 18;
  const edge = (o) =>
    Array.from({ length: N + 1 }, (_, i) => {
      const u = -k0 + (2 * k0 * i) / N;
      return [x + u, Y(u) + o];
    });
  const face = [...edge(-h / 2), ...edge(h / 2).reverse()];
  const out = [];
  const f = (s) => (p) => p.map(([a, b]) => [x + s * a, b]);
  const dn = bow >= 0 ? 1 : -1;
  const y0 = Y(k0);
  const end = [];
  if (kind === 'fold' || kind === 'swallow') {
    const d = h * 0.4 * dn;
    const x0 = k0 - h * 0.62;
    end.push([
      'a',
      0,
      [
        [x0, y0 + d - h / 2],
        [k * 0.96, y0 + d - h * 0.56 - (dn > 0 ? h * 0.2 : -h * 0.2)],
        kind === 'swallow'
          ? [k * 0.96 - h * 0.45, y0 + d - (dn > 0 ? h * 0.12 : -h * 0.12)]
          : [k * 1.02, y0 + d - (dn > 0 ? h * 0.12 : -h * 0.12)],
        [k * 0.96, y0 + d + h * 0.44 - (dn > 0 ? h * 0.2 : -h * 0.2)],
        [x0, y0 + d + h / 2],
      ],
    ]);
    end.push([
      'b',
      1,
      [
        [k0, y0 + (h / 2) * dn],
        [x0, y0 + d + (h / 2) * dn],
        [x0, y0 + (h / 2) * dn - 1 * dn],
      ],
    ]);
  } else if (kind === 'curl') {
    // The strip turns back behind itself, then rolls up at the end.
    const d = h * 0.62 * dn;
    const xb = k0 - h * 0.95;
    end.push([
      'c',
      0,
      limb(
        [
          [xb, y0 + d + h * 0.1 * dn, h * 0.86],
          [xb + h * 0.7, y0 + d * 1.5, h * 0.9],
          [k * 1.0, y0 + d * 1.05, h * 0.8],
          [k * 1.08, y0 + d * 0.2, h * 0.5],
          [k * 1.02, y0 - d * 0.2, h * 0.2],
        ],
        9,
      ),
    ]);
    end.push([
      'a',
      1,
      spline([
        [k0, y0 - h / 2, 1],
        [k0 + h * 0.2, y0 - h * 0.1 * dn],
        [k0 + h * 0.12, y0 + h * 0.75 * dn],
        [xb + h * 0.1, y0 + d + h * 0.44 * dn, 1],
        [k0 - h * 0.3, y0 + h * 0.5 * dn],
        [k0, y0 + h * 0.5 * dn, 1],
      ]),
    ]);
  }
  for (const [n, dark, p] of end)
    for (const s of [1, -1])
      out.push({
        key: `${key}.${n}`,
        t: dark ? 'ribbonBack' : 'ribbon',
        layer: 'piece',
        polys: [f(s)(p)],
        veins: dark
          ? []
          : [
              f(s)(
                limb([
                  [p[0][0], y0 + h * 0.2 * dn, 0],
                  [k0 + h * 0.15, y0 + h * 0.55 * dn, 2],
                  [k * 0.96, y0 + h * 0.4 * dn, 0],
                ]),
              ),
            ],
      });
  out.push({
    key: `${key}.f`,
    t: 'ribbon',
    layer: 'ordinary',
    polys: [face],
    veins: [1, -1].map((s) =>
      f(s)(
        limb([
          [k0 - 4, y0 - h * 0.36, 0],
          [k0 - 5, y0, 2.2],
          [k0 - 4, y0 + h * 0.36, 0],
        ]),
      ),
    ),
  });
  return {
    pieces: out,
    track: (o) => `M${x - k0} ${y0 + o}Q${x} ${y0 + 2 * bow + o} ${x + k0} ${y0 + o}`,
    room: k0 * 1.66,
  };
}

// ---- Backdrops, frames and stands for a 200 x 240 shield centred on 0,0 ----
export const BACKDROPS = {
  none: { name: 'None', weight: 5 },
  rays: { name: 'Sun rays', weight: 1 },
  spears: { name: 'Crossed spears', weight: 1 },
  swords: { name: 'Crossed swords', weight: 1 },
  axes: { name: 'Crossed axes', weight: 0.6 },
  banners: { name: 'Crossed banners', weight: 0.7 },
  laurel: { name: 'Laurel wreath', weight: 1 },
  oak: { name: 'Oak wreath', weight: 0.7 },
  vines: { name: 'Climbing vines', weight: 0.8 },
  staves: { name: "Wizards' staves", weight: 0.4 },
};
/** A symbol from the library as an ornament. */
const charge = (id, x, y, s, r = 0, flip) => {
  const c = CHARGES[id];
  const f = (d) => d.map((p) => move(flip ? p.map(([a, b]) => [-a, b]) : p, x, y, s / 100, r));
  return { polys: f(c.polys), veins: f(c.marks ?? []), accents: f(c.gems ?? []) };
};
/** A simple pointed leaf. */
const leafShape = (l = 24, w = 7) =>
  spline([
    [0, 0, 1],
    [w, -l * 0.35],
    [w * 0.8, -l * 0.7],
    [0, -l, 1],
    [-w * 0.8, -l * 0.7],
    [-w, -l * 0.35],
  ]);
/** A plant garland round the shield. */
function wreath(kind, r) {
  const out = { polys: [], veins: [] };
  const extra = [];
  const stem = [];
  for (const k of [1, -1]) {
    const f = (p) => (k > 0 ? p : mirror(p));
    const pt = (g) => [152 * Math.sin(g), 12 - 160 * Math.cos(g)];
    stem.push(
      f(
        limb(
          Array.from({ length: 8 }, (_, i) => [...pt(PI + 0.12 - (i / 7) * 2.35), i === 7 ? 0 : 5 - i * 0.4]),
        ),
      ),
    );
    for (let i = 0; i < 13; i++) {
      const g = PI - 0.1 - i * 0.17;
      const [x, y] = pt(g);
      const dir = g - PI / 2;
      for (const s of [1, -1, 0]) {
        if (s === 0 && i !== 12) continue;
        const rot = dir - PI / 2 + s * 0.62 + r.range(-0.08, 0.08);
        const size = 1 - i * 0.022;
        if (kind === 'oak') {
          const c = charge(
            'oak-leaf',
            x + 15 * Math.cos(rot - PI / 2 + PI),
            y + 15 * Math.sin(rot - PI / 2 + PI),
            40 * size,
            rot + PI,
          );
          out.polys.push(...c.polys.map(f));
          out.veins.push(...c.veins.map(f));
          if (s === 1 && i % 3 === 1) extra.push(f(circle(x, y, 5)));
        } else {
          out.polys.push(f(move(leafShape(38, 9), x, y, size, rot + PI)));
          out.veins.push(f(move(mark([0, -3], [0, -17], [0, -33]), x, y, size, rot + PI)));
          if (s === 1 && i % 3 === 1) extra.push(f(circle(x, y, 4)));
        }
      }
    }
  }
  return [
    { key: 'back.s', t: 'wood', layer: 'piece', polys: stem, veins: [] },
    { key: 'back.l', t: 'leaf', layer: 'ordinary', ...out },
    { key: 'back.b', t: kind === 'oak' ? 'or' : 'third', layer: 'accent', polys: extra, veins: [] },
  ];
}
/** What shows behind the whole arms. */
export function backdrop(kind, r) {
  if (kind === 'rays')
    return [
      {
        key: 'back.r',
        t: 'or',
        layer: 'piece',
        veins: [],
        polys: Array.from({ length: 56 }, (_, i) => {
          const a = (i / 56) * 2 * PI;
          const L = i % 2 ? 196 : 222;
          return move(
            i % 2
              ? [
                  [-1.3, 120],
                  [1.3, 120],
                  [1.3, L],
                  [-1.3, L],
                ]
              : [
                  [-3.4, 120],
                  [3.4, 120],
                  [0, L],
                ],
            0,
            0,
            1,
            a,
          );
        }),
      },
    ];
  if (['spears', 'swords', 'axes', 'staves'].includes(kind)) {
    const id = { spears: 'spear', swords: 'sword', axes: 'greataxe', staves: 'staff' }[kind];
    return [1, -1].map((k) => {
      const c = charge(id, 0, 0, 400, 0.72 * k, k < 0);
      return { key: `back.${k > 0 ? 'a' : 'b'}`, t: 'steel', layer: 'piece', polys: c.polys, veins: c.veins };
    });
  }
  if (kind === 'banners')
    return [1, -1].flatMap((k) => {
      const f = (p) => (k > 0 ? p : mirror(p));
      return [
        {
          key: 'back.p',
          t: 'wood',
          layer: 'piece',
          polys: [
            f(
              limb([
                [-60, 170, 7],
                [168, -176, 7],
              ]),
            ),
            f(
              move(
                [
                  [0, -26],
                  [9, 0],
                  [-9, 0],
                ],
                170,
                -180,
                1,
                0.6,
              ),
            ),
          ],
          veins: [],
        },
        {
          key: `back.${k > 0 ? 'a' : 'b'}`,
          t: k > 0 ? 'col' : 'met',
          layer: 'ordinary',
          polys: [
            f(
              spline([
                [162, -166, 1],
                [196, -120],
                [204, -70],
                [216, -20, 1],
                [190, -40],
                [184, -2, 1],
                [160, -34],
                [140, -40],
                [98, -70, 1],
                [130, -118],
              ]),
            ),
          ],
          veins: [
            f(mark([158, -146], [178, -90, 3], [186, -30])),
            f(mark([136, -110], [156, -76, 3], [166, -40])),
          ],
        },
      ];
    });
  if (kind === 'laurel' || kind === 'oak') return wreath(kind, r);
  if (kind === 'vines')
    return [1, -1].flatMap((k) =>
      vine(
        [
          [36, 168],
          [120, 150],
          [150, 90],
          [136, 30],
          [160, -40],
          [142, -110],
          [108, -150],
        ].map(([x, y]) => [k * x, y]),
        'ivy',
        r,
        { n: 15, size: 30, key: `back.${k > 0 ? 'a' : 'b'}` },
      ),
    );
  return [];
}
export const FRAMES = {
  none: { name: 'None', weight: 5 },
  strap: { name: 'Strapwork', weight: 1.2 },
  scroll: { name: 'Scrolled cartouche', weight: 1.4 },
  studs: { name: 'Studded rim', weight: 0.8 },
};
/** A spiral, as in carved frames. */
const volute = (x, y, R, dir, a0, w = 9) =>
  limb(
    Array.from({ length: 13 }, (_, i) => {
      const k = i / 12;
      const g = a0 + dir * k * 2.3 * PI;
      const q = R * (1 - k * 0.82);
      return [x + q * Math.cos(g), y + q * Math.sin(g), w * (1 - k * 0.45)];
    }),
    6,
  );
/** Pieces that sit behind the shield's own outline `poly` (0,0 is its centre). */
export function frame(kind, poly) {
  if (kind === 'none') return [];
  const b = bbox(poly);
  const out = [];
  const X = b.w / 2;
  const T = b.y;
  const B = b.y + b.h;
  if (kind === 'studs') {
    // Rivets at even steps, pushed out to the middle of the rim.
    const p = wind(poly);
    const n = 26;
    const len = p.map((q, i) => {
      const e = p[(i + 1) % p.length];
      return Math.hypot(e[0] - q[0], e[1] - q[1]);
    });
    const L = len.reduce((x, y) => x + y, 0);
    const rivets = [];
    for (let k = 0; k < n; k++) {
      let d = (k / n) * L;
      let i = 0;
      while (d > len[i]) d -= len[i++];
      const q = p[i];
      const e = p[(i + 1) % p.length];
      const ux = (e[0] - q[0]) / len[i];
      const uy = (e[1] - q[1]) / len[i];
      rivets.push(circle(q[0] + ux * d + uy * 8.5, q[1] + uy * d - ux * 8.5, 3.6, 3.6, 16));
    }
    return [
      { key: 'frame.a', t: 'steel', layer: 'piece', ring: [poly, 17], polys: [], veins: [] },
      { key: 'frame.b', t: 'or', layer: 'ordinary', polys: rivets, veins: [] },
    ];
  }
  out.push({
    key: 'frame.a',
    t: kind === 'strap' ? 'met' : 'col',
    layer: 'piece',
    ring: [poly, 26],
    polys: [],
    veins: [],
  });
  if (kind === 'scroll')
    out.push({
      key: 'frame.b',
      t: 'met',
      layer: 'ordinary',
      polys: both([
        volute(X + 6, T + 4, 21, -1, 2.2),
        volute(X + 4, T + b.h * 0.56, 19, 1, -2),
        volute(26, B + 10, 15, 1, 3.4, 7),
        limb([
          [X + 14, T + 26, 9],
          [X + 5, T + b.h * 0.25, 6],
          [X + 12, T + b.h * 0.48, 9],
        ]),
      ]),
      veins: [],
    });
  else
    out.push({
      key: 'frame.b',
      t: 'col',
      layer: 'ordinary',
      polys: both([
        move(
          symPoly([
            [0, -20],
            [10, -14],
            [18, 0],
            [10, 14],
            [0, 20],
          ]),
          X + 4,
          T + b.h * 0.3,
        ),
        move(
          symPoly([
            [0, -16],
            [12, -8],
            [12, 8],
            [0, 16],
          ]),
          X,
          T + 2,
        ),
        move(
          symPoly([
            [0, -12],
            [9, 0],
            [0, 12],
          ]),
          X * 0.62,
          B - b.h * 0.13,
        ),
      ]).concat([
        move(
          symPoly([
            [0, -14],
            [22, -6],
            [14, 10],
            [0, 16],
          ]),
          0,
          T - 6,
        ),
      ]),
      veins: both([
        mark([X + 4, T + b.h * 0.3 - 12], [X + 4, T + b.h * 0.3, 3], [X + 4, T + b.h * 0.3 + 12]),
      ]),
    });
  return out;
}
export const STANDS = {
  none: { name: 'None', weight: 2 },
  mound: { name: 'Grassy mound', weight: 1.4 },
  rocks: { name: 'Rocks', weight: 0.8 },
  waves: { name: 'Waves', weight: 0.6 },
  leaves: { name: 'Acanthus stand', weight: 1.4 },
};
/** Ground for supporters: `w` wide, its top near y = 0. */
export function stand(kind, w, r) {
  const k = w / 2;
  if (kind === 'mound') {
    const turf = [
      ...Array.from({ length: 25 }, (_, i) => [
        -k + (w * i) / 24,
        8 * Math.cos((i / 24 - 0.5) * PI) * -1 + r.range(-2, 2),
      ]),
      [k + 10, 24],
      [k * 0.6, 40],
      [0, 46],
      [-k * 0.6, 40],
      [-k - 10, 24],
    ];
    return [
      {
        key: 'stand.a',
        t: 'vert',
        layer: 'piece',
        polys: [
          spline(turf),
          ...Array.from({ length: 34 }, () => {
            const x = r.range(-k, k);
            return move(
              [
                [-2.4, 0],
                [r.range(-4, 4), -r.range(9, 17)],
                [2.4, 0],
              ],
              x,
              4 - 6 * Math.cos((x / k) * 1.4),
            );
          }),
        ],
        veins: Array.from({ length: 22 }, () => {
          const x = r.range(-k * 0.9, k * 0.9);
          const y = r.range(10, 30);
          return move(mark([-4, -5], [0, 2, 1.8], [5, -6]), x, y);
        }),
      },
    ];
  }
  if (kind === 'rocks')
    return Array.from({ length: 9 }, (_, i) => {
      const x = -k + (w * (i + 0.5)) / 9;
      const h = r.range(20, 34);
      const q = w / 9;
      return {
        key: `stand.${i}`,
        t: 'steel',
        layer: 'piece',
        polys: [
          [
            [-q * 0.72, 34],
            [-q * 0.6, r.range(2, 12)],
            [-q * 0.1, 30 - h],
            [q * 0.4, r.range(-2, 6)],
            [q * 0.74, 34],
          ].map(([a, b]) => [x + a, b]),
        ],
        veins: [mark([x - q * 0.1, 32 - h], [x + r.range(-4, 4), 14], [x - 4, 30])],
      };
    });
  if (kind === 'waves')
    return [0, 1, 2].map((j) => ({
      key: `stand.${j}`,
      t: j % 2 ? 'argent' : 'azure',
      layer: 'piece',
      polys: [
        [
          ...Array.from({ length: 61 }, (_, i) => [
            -k + (w * i) / 60,
            j * 12 + 5 * Math.sin(i * 0.63 + j * 1.6),
          ]),
          [k, 44],
          [-k, 44],
        ],
      ],
      veins: [],
    }));
  if (kind === 'leaves')
    return [1, -1].flatMap((s) =>
      [1, 0].map((i) => {
        const f = (p) => (s > 0 ? p : mirror(p));
        const g = acanthus(
          i
            ? [
                [10, 24, 9],
                [k * 0.4, 34, 15],
                [k * 0.72, 22, 18],
                [k * 0.94, -2, 10],
                [k * 0.86, -14, 0],
              ]
            : [
                [16, 18, 10],
                [k * 0.36, 6, 19],
                [k * 0.74, 10, 24],
                [k * 1.05, 0, 13],
                [k * 1.08, -16, 0],
              ],
          { lobes: 5 },
        );
        return {
          key: `stand.${i}`,
          t: i ? 'col' : 'met',
          layer: 'piece',
          polys: g.polys.map(f),
          veins: g.veins.map(f),
        };
      }),
    );
  return [];
}

// ---- Plants and borders ----
const PLANTS = {
  ivy: { leaf: 'ivy-leaf', tendril: 0.5 },
  oak: { leaf: 'oak-leaf', fruit: 'acorn' },
  grape: { leaf: 'maple-leaf', fruit: 'grapes', tendril: 0.8 },
  holly: { leaf: 'holly', solo: true },
  rose: { bloom: 'rose', thorns: true },
  thistle: { bloom: 'thistle' },
  fern: { bloom: null, tendril: 1 },
  lotus: { bloom: 'lotus', tendril: 0.6 },
};
/** A plant that climbs along a line of points. */
export function vine(pts, plant, r, { n = 16, size = 26, key = 'border', wave = 0, closed = false } = {}) {
  const V = PLANTS[plant] ?? PLANTS.ivy;
  const line = spline(closed ? [...pts, pts[0]] : pts, false, 14);
  const len = [0];
  for (let i = 1; i < line.length; i++)
    len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = len.at(-1);
  const pos = (t) => {
    const d = (((t % 1) + 1) % 1 || (t ? 0.99999 : 0)) * L;
    const i = Math.max(
      1,
      len.findIndex((q) => q >= d),
    );
    const k = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const a = line[i - 1];
    const b = line[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const o = wave * Math.sin(t * n * PI);
    return {
      x: a[0] + (b[0] - a[0]) * k + nx * o,
      y: a[1] + (b[1] - a[1]) * k + ny * o,
      g: Math.atan2(ny, nx),
    };
  };
  const M = n * 8;
  const stem = Array.from({ length: closed ? M : M + 1 }, (_, i) => {
    const q = pos(i / M);
    return [q.x, q.y, closed ? size * 0.13 : size * 0.15 * (1 - (0.7 * i) / M)];
  });
  const stalk = closed
    ? ring(
        stem.map(([x, y]) => [x, y]),
        size * 0.13,
      )
    : [limb(stem, 1)];
  const leaves = { polys: [], veins: [] };
  const fruit = { polys: [], veins: [] };
  const hearts = [];
  const curls = [];
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1;
    const q = pos((i + 0.5) / n);
    const out = q.g + (s > 0 ? 0 : PI);
    const z = size * r.range(0.86, 1.12);
    const dx = Math.cos(out);
    const dy = Math.sin(out);
    const bloom = V.bloom && i % 4 === 1;
    const fr = V.fruit && i % 4 === 2;
    curls.push(
      limb([
        [q.x, q.y, size * 0.1],
        [q.x + dx * z * 0.35, q.y + dy * z * 0.35, size * 0.07],
      ]),
    );
    if (bloom || fr) {
      const c = charge(
        V.bloom ?? V.fruit,
        q.x + dx * z * 0.72,
        q.y + dy * z * 0.72,
        z * (bloom ? 1.05 : 0.95),
        fr ? out - PI / 2 : V.bloom === 'rose' ? out : out + PI / 2,
      );
      fruit.polys.push(...c.polys);
      fruit.veins.push(...c.veins);
      hearts.push(...c.accents);
    } else if (V.leaf) {
      const c = charge(
        V.leaf,
        q.x + dx * z * 0.72,
        q.y + dy * z * 0.72,
        z,
        out + PI / 2 + r.range(-0.3, 0.3),
      );
      leaves.polys.push(...c.polys);
      leaves.veins.push(...c.veins);
      hearts.push(...c.accents);
    } else
      for (const k of [-0.75, 0.1, 0.85]) {
        leaves.polys.push(
          move(leafShape(z * 0.95, z * 0.2), q.x + dx * z * 0.12, q.y + dy * z * 0.12, 1, out + PI / 2 + k),
        );
        leaves.veins.push(
          move(
            mark([0, -2], [0, -z * 0.45, 1.6], [0, -z * 0.8]),
            q.x + dx * z * 0.12,
            q.y + dy * z * 0.12,
            1,
            out + PI / 2 + k,
          ),
        );
      }
    if (V.tendril && r.chance(V.tendril)) {
      const w = pos((i + 0.95) / n);
      const o = w.g + (s > 0 ? PI : 0);
      const R = size * 0.24;
      const cx = w.x + Math.cos(o) * size * 0.46;
      const cy = w.y + Math.sin(o) * size * 0.46;
      curls.push(
        limb(
          [
            [w.x, w.y, 2.4],
            ...Array.from({ length: 9 }, (_, m) => [
              cx + R * (1 - m / 11) * Math.cos(o + PI + s * m * 0.85),
              cy + R * (1 - m / 11) * Math.sin(o + PI + s * m * 0.85),
              2 - m * 0.1,
            ]),
          ],
          5,
        ),
      );
    }
    if (V.thorns) {
      const w = pos((i + 0.1) / n);
      const o = w.g + (s > 0 ? 0 : PI);
      curls.push(
        move(
          [
            [-3, 0],
            [0, -size * 0.24],
            [3, 0],
          ],
          w.x,
          w.y,
          1,
          o + PI / 2,
        ),
      );
    }
  }
  return [
    { key: `${key}.s`, t: 'stem', layer: 'piece', polys: stalk.concat(curls), veins: [], raw: closed },
    { key: `${key}.l`, t: 'leaf', layer: 'ordinary', ...leaves },
    { key: `${key}.f`, t: 'bloom', layer: 'charge', ...fruit },
    { key: `${key}.h`, t: 'or', layer: 'accent', polys: hearts, veins: [] },
  ].filter((p) => p.polys.length);
}
/** Closed centre line -> ring of width w (outer loop plus a reversed inner one). */
function ring(p, w) {
  const side = (k) =>
    p.map(([x, y], i) => {
      const a = p[(i + p.length - 1) % p.length];
      const b = p[(i + 1) % p.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x + (k * w * (b[1] - a[1])) / l / 2, y - (k * w * (b[0] - a[0])) / l / 2];
    });
  const [a, b] = [side(1), side(-1)];
  const big = bbox(a).w > bbox(b).w;
  return [wind(big ? a : b, 1), wind(big ? b : a, -1)];
}
export const BORDERS = {
  none: { name: 'None' },
  ivy: { name: 'Ivy vine' },
  grape: { name: 'Grape vine' },
  oak: { name: 'Oak and acorn' },
  rose: { name: 'Briar rose' },
  thistle: { name: 'Thistle' },
  fern: { name: 'Fern' },
  lotus: { name: 'Lotus' },
  holly: { name: 'Holly' },
  illuminated: { name: 'Illuminated bar' },
  knot: { name: 'Knotwork' },
  corners: { name: 'Leafy corners' },
  beads: { name: 'Studs and lozenges' },
  rope: { name: 'Rope' },
};
/** A border round a w x h box. Returns pieces and the margin they need. */
export function border(kind, w, h, r, round = false) {
  const u = Math.min(w, h);
  const m = u * 0.13;
  const N = Math.max(12, Math.round((2 * (w + h)) / (u * 0.125) / 2) * 2);
  const loop = (o, rad = u * 0.08) => {
    if (round)
      return Array.from({ length: 48 }, (_, i) => {
        const a = -PI / 2 + (i / 48) * 2 * PI;
        return [w / 2 + (w / 2 + o) * Math.cos(a), h / 2 + (h / 2 + o) * Math.sin(a)];
      });
    const x0 = -o;
    const y0 = -o;
    const x1 = w + o;
    const y1 = h + o;
    const c = Math.min(rad, u * 0.2);
    const corner = (cx, cy, a) =>
      [0, 1, 2, 3].map((i) => [cx + c * Math.cos(a + (i * PI) / 6), cy + c * Math.sin(a + (i * PI) / 6)]);
    const run = (a, b, k) =>
      Array.from({ length: k }, (_, i) => [
        a[0] + ((b[0] - a[0]) * (i + 1)) / (k + 1),
        a[1] + ((b[1] - a[1]) * (i + 1)) / (k + 1),
      ]);
    return [
      ...corner(x1 - c, y0 + c, -PI / 2),
      ...run([x1, y0 + c], [x1, y1 - c], 6),
      ...corner(x1 - c, y1 - c, 0),
      ...run([x1 - c, y1], [x0 + c, y1], 6),
      ...corner(x0 + c, y1 - c, PI / 2),
      ...run([x0, y1 - c], [x0, y0 + c], 6),
      ...corner(x0 + c, y0 + c, PI),
      ...run([x0 + c, y0], [x1 - c, y0], 6),
    ];
  };
  if (PLANTS[kind])
    return {
      m: m * 1.85,
      pieces: vine(loop(m * 0.85), kind, r, { n: N, size: u * 0.108, wave: u * 0.014, closed: true }),
    };
  const dense = (p) => spline(p, true, 4);
  const out = [];
  if (kind === 'knot') {
    const base = loop(m * 0.6);
    const V = (ph) => {
      const n = N * 2;
      const M = n * 6;
      const line = dense(base);
      const L = line.length;
      return Array.from({ length: M }, (_, i) => {
        const t = (i / M) * L;
        const a = line[t | 0];
        const b = line[((t | 0) + 1) % L];
        const k = t % 1;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const o = u * 0.03 * Math.sin((i / M) * n * PI + ph);
        return [
          a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / l) * o,
          a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / l) * o,
        ];
      });
    };
    out.push(
      { key: 'border.a', t: 'col', layer: 'piece', raw: true, polys: ring(V(0), u * 0.026), veins: [] },
      { key: 'border.b', t: 'met', layer: 'ordinary', raw: true, polys: ring(V(PI), u * 0.026), veins: [] },
    );
    for (const o of [m * 0.05, m * 1.15])
      out.push({
        key: 'border.r',
        t: 'met',
        layer: 'edge',
        raw: true,
        polys: ring(dense(loop(o)), u * 0.012),
        veins: [],
      });
  } else if (kind === 'beads' || kind === 'rope') {
    const line = dense(loop(m * 0.6));
    const n = kind === 'rope' ? N * 3 : N * 2;
    const len = line.map((p, i) => {
      const q = line[(i + 1) % line.length];
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    });
    const L = len.reduce((a, b) => a + b, 0);
    const spot = (d) => {
      let i = 0;
      while (d > len[i]) d -= len[i++];
      const p = line[i];
      const q = line[(i + 1) % line.length];
      return [
        p[0] + ((q[0] - p[0]) * d) / len[i],
        p[1] + ((q[1] - p[1]) * d) / len[i],
        Math.atan2(q[1] - p[1], q[0] - p[0]),
      ];
    };
    out.push({
      key: 'border.a',
      t: 'col',
      layer: 'piece',
      raw: true,
      polys: ring(line, kind === 'rope' ? u * 0.03 : u * 0.075),
      veins: [],
    });
    const A = [];
    const B = [];
    for (let i = 0; i < n; i++) {
      const [x, y, g] = spot(((i + 0.5) / n) * L);
      if (kind === 'rope')
        A.push(
          move(
            spline(
              [
                [-0.6, 0.35],
                [-0.2, -0.5],
                [0.6, -0.42],
                [0.2, 0.46],
              ].map(([a, b]) => [a * (L / n) * 1.25, b * u * 0.062]),
            ),
            x,
            y,
            1,
            g,
          ),
        );
      else if (i % 2) A.push(circle(x, y, u * 0.014));
      else
        B.push(
          move(
            [
              [0, -u * 0.026],
              [u * 0.04, 0],
              [0, u * 0.026],
              [-u * 0.04, 0],
            ],
            x,
            y,
            1,
            g,
          ),
        );
    }
    out.push({ key: 'border.b', t: 'met', layer: 'ordinary', polys: A, veins: [] });
    if (B.length) out.push({ key: 'border.c', t: 'met', layer: 'ordinary', polys: B, veins: [] });
  } else if (kind === 'corners' || kind === 'illuminated') {
    if (kind === 'illuminated') {
      for (const [o, t, q, key] of [
        [m * 0.55, 'or', 0.085, 'a'],
        [m * 0.55, 'col', 0.062, 'b'],
      ])
        out.push({
          key: `border.${key}`,
          t,
          layer: 'edge',
          raw: true,
          polys: ring(dense(loop(o, 2)), u * q),
          veins: [],
        });
      out.push(
        ...vine(loop(m * 0.55, u * 0.03), 'fern', r, {
          n: N * 2,
          size: u * 0.034,
          wave: u * 0.012,
          closed: true,
          key: 'border.v',
        }),
      );
    } else
      out.push({
        key: 'border.a',
        t: 'met',
        layer: 'edge',
        raw: true,
        polys: ring(dense(loop(m * 0.35, 2)), u * 0.014),
        veins: [],
      });
    if (!round)
      for (const [sx, sy] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const f = (p) => p.map(([x, y]) => [sx > 0 ? x : w - x, sy > 0 ? y : h - y]);
        const z = u * 0.01;
        for (const [i, sp] of [
          [
            [-4, 26, 3],
            [-8, 10, 5],
            [2, -4, 6],
            [18, -10, 4],
            [26, -4, 0],
          ],
          [
            [-6, -8, 4],
            [12, -12, 6],
            [30, -8, 5],
            [42, -12, 3],
            [44, -18, 0],
          ],
          [
            [-8, -6, 4],
            [-12, 12, 6],
            [-8, 30, 5],
            [-12, 42, 3],
            [-18, 44, 0],
          ],
        ].entries()) {
          const g = acanthus(
            sp.map(([x, y, q]) => [x * z, y * z, q * z]),
            { lobes: 4 },
          );
          out.push({
            key: `border.k${i}`,
            t: i ? 'col' : 'met',
            layer: 'ordinary',
            polys: g.polys.map(f),
            veins: g.veins.map(f),
          });
        }
      }
  }
  return { m: m * (kind === 'illuminated' ? 1.7 : kind === 'corners' ? 1.5 : 1.35), pieces: out };
}

// ---- Wax ----
export const WAX = {
  round: { name: 'Neat', weight: 2 },
  dripping: { name: 'Dripping', weight: 3 },
  poured: { name: 'Poured pool', weight: 1.6 },
  overflow: { name: 'Overflowing', weight: 1.4 },
  splattered: { name: 'Splattered', weight: 1 },
};
/** Molten outline round a rx x ry die at 0,0. `flow` 0..2 sets how far it runs. */
export function wax(kind, rx, ry, r, flow = 1) {
  const parts = [];
  const drop = (x, y, a, b) => parts.push([x, y, a, b]);
  const rim = Math.max(rx, ry);
  const ph = Array.from({ length: 4 }, () => r.range(0, 6.28));
  const rough = { round: 0.5, dripping: 0.8, poured: 1.6, overflow: 1.25, splattered: 1.5 }[kind] ?? 1;
  const drips = [];
  const run = (x, len, w) => {
    // A thread of wax: wide shoulder, thin neck, heavy bead.
    const y0 = ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) * 0.9;
    const bend = r.range(-5, 5);
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      drip(
        x + bend * Math.sin(t * 2.6),
        y0 + t * len,
        w * (1.25 - 0.95 * Math.min(1, t * 1.7) + (0.42 * Math.max(0, t - 0.62)) / 0.38),
      );
    }
    drips.push([x + bend * 0.5, y0 + len, w]);
  };
  const drip = (x, y, a) => drop(x, y, a, a);
  const n =
    { round: 0, dripping: r.int(3, 6), poured: r.int(1, 2), overflow: r.int(5, 8), splattered: r.int(1, 3) }[
      kind
    ] ?? 0;
  for (let i = 0; i < n && flow > 0; i++) {
    const k = n === 1 ? r.range(-0.4, 0.4) : -0.84 + (1.68 * (i + r.range(0.2, 0.8))) / n;
    run(k * rx, rim * r.range(0.22, kind === 'overflow' ? 0.62 : 0.85) * flow, rim * r.range(0.07, 0.13));
  }
  if (kind === 'poured')
    for (let i = 0; i < 3; i++) {
      const a = r.range(0, 6.28);
      drop(
        rx * 0.62 * Math.cos(a),
        ry * 0.62 * Math.sin(a),
        rx * r.range(0.5, 0.66),
        ry * r.range(0.42, 0.62),
      );
    }
  if (kind === 'splattered')
    for (let i = 0; i < 12; i++) {
      const a = r.range(0, 6.28);
      const d = r.range(1.2, 1.2 + 0.5 * flow);
      const z = rim * r.range(0.025, 0.085);
      drop(rx * d * Math.cos(a), ry * d * Math.sin(a), z, z);
    }
  const dist = (x, y) => {
    const a = Math.atan2(y, x);
    const wob =
      rim *
      0.02 *
      rough *
      (2.2 * Math.sin(2 * a + ph[0]) +
        1.7 * Math.sin(3 * a + ph[1]) +
        1.1 * Math.sin(5 * a + ph[2]) +
        0.6 * Math.sin(9 * a + ph[3]));
    const q = Math.hypot(x / (rx * 1.17), y / (ry * 1.17));
    let d = (1 - q) * Math.min(rx, ry) * 1.17 + wob;
    // Smooth union, so threads leave the pool in soft fillets.
    for (const [cx, cy, sx, sy] of parts) {
      const e = (1 - Math.hypot((x - cx) / sx, (y - cy) / sy)) * Math.min(sx, sy);
      const k = rim * 0.06;
      const h = Math.max(0, k - Math.abs(d - e)) / k;
      d = Math.max(d, e) + (h * h * k) / 4;
    }
    return d;
  };
  const far = rim * (1.55 + 1.05 * flow);
  const loops = contour(dist, -rx * 1.9, -ry * 1.75, rx * 1.9, far, rim * 0.022).map((l) =>
    wind(chaikin(l, 1)),
  );
  return { polys: loops, drips, dist };
}
