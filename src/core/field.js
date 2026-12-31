// Geometry of fields, ordinaries and edges for a region of any outline.
import { bbox, centroid, clip, edge, styled, fit, along, move } from './geom.js';

const PI = Math.PI;
/** An outline with the measurements that everything placed in it needs. */
export function region(poly) {
  const b = bbox(poly);
  const [, cy] = centroid(poly);
  const S = Math.min(b.w, b.h);
  // Pull tall outlines' optical centre up a little, as armorists do.
  return { poly, ...b, cx: b.x + b.w / 2, cy, S, slope: Math.max(0.4, Math.min(0.85, (0.68 * b.h) / b.w)) };
}
/** A box a little larger than the region. */
const box = (R, p = R.S * 0.3) => ({ x0: R.x - p, x1: R.x + R.w + p, y0: R.y - p, y1: R.y + R.h + p });
/** The bend runs from the dexter chief corner; long shapes keep a fair angle. */
function bendAxis(R, sinister) {
  const dy = Math.min(R.h * 0.95, R.w * 1.22);
  const l = Math.hypot(R.w, dy);
  const k = sinister ? -1 : 1;
  return { c: [R.cx, R.y + dy / 2], u: [(k * R.w) / l, dy / l], v: [dy / l, (-k * R.w) / l], len: l * 1.5 };
}
/** A point s along an axis and t across it. */
const on = (A, s, t) => [A.c[0] + A.u[0] * s + A.v[0] * t, A.c[1] + A.u[1] * s + A.v[1] * t];

/** Tincture 0 covers the region; returns [[polygons, tincture index], ...]. */
export function fieldPieces(f, R) {
  const { x0, x1, y0, y1 } = box(R);
  const { cx, cy, S } = R;
  const L = f.line ?? 'straight';
  const band = (a, b, c, d) => [...edge(a, b, L, S), ...edge(c, d, L, S).reverse()];
  if (f.type === 'division') {
    switch (f.kind) {
      case 'per-pale':
        return [[[[...edge([cx, y1], [cx, y0], L, S), [x1, y0], [x1, y1]]], 1]];
      case 'per-fess':
        return [[[[...edge([x0, cy], [x1, cy], L, S), [x1, y1], [x0, y1]]], 1]];
      case 'per-bend':
      case 'per-bend-sinister': {
        const sin = f.kind !== 'per-bend';
        const A = bendAxis(R, sin);
        const a = on(A, -A.len, 0);
        const b = on(A, A.len, 0);
        const e = sin ? edge(b, a, L, S) : edge(a, b, L, S);
        return [
          [
            [
              [
                ...e,
                ...(sin
                  ? [
                      [x1 + 2 * S, y0 - S],
                      [x1 + 2 * S, y1 + S],
                    ]
                  : [
                      [x1, y1 + 2 * S],
                      [x0 - 2 * S, y1 + 2 * S],
                    ]),
              ],
            ],
            1,
          ],
        ];
      }
      case 'per-chevron': {
        const y = cy - 0.12 * R.h;
        const d = (cx - x0) * R.slope * 1.15;
        return [
          [
            [
              [
                ...edge([x0, y + d], [cx, y], L, S),
                ...edge([cx, y], [x1, y + d], L, S),
                [x1, y1 + d],
                [x0, y1 + d],
              ],
            ],
            1,
          ],
        ];
      }
      case 'quarterly':
        return [
          [
            [
              [
                [cx, y0],
                [x1, y0],
                [x1, cy],
                [cx, cy],
              ],
              [
                [x0, cy],
                [cx, cy],
                [cx, y1],
                [x0, y1],
              ],
            ],
            1,
          ],
        ];
      case 'per-saltire': {
        const k = (R.h / R.w) * (x1 - x0);
        return [
          [
            [
              [
                [cx, cy],
                [x0, cy - k / 2],
                [x0, cy + k / 2],
              ],
              [
                [cx, cy],
                [x1, cy - k / 2],
                [x1, cy + k / 2],
              ],
            ],
            1,
          ],
        ];
      }
      case 'gyronny':
      case 'gurges': {
        const M = Math.hypot(R.w, R.h);
        const twist = f.kind === 'gurges' ? 1.9 : 0;
        const k = twist ? 5 : 4;
        const N = twist ? 26 : 1;
        const st = PI / k;
        const spoke = (a) =>
          Array.from({ length: N + 1 }, (_, i) => {
            const r = i / N;
            const t = a + twist * Math.pow(r, 0.8);
            return [cx + M * r * Math.cos(t), cy + M * r * Math.sin(t)];
          });
        return [
          [
            Array.from({ length: k }, (_, i) => {
              const a = -PI / 2 + i * 2 * st;
              const e = spoke(a + st);
              return [...spoke(a), ...e.reverse()];
            }),
            1,
          ],
        ];
      }
      case 'per-pall': {
        const d = (cx - x0) * R.slope * 1.25;
        return [
          [
            [
              [
                [cx, cy],
                [x0, cy - d],
                [x0, y1],
                [cx, y1],
              ],
            ],
            1,
          ],
          [
            [
              [
                [cx, cy],
                [x1, cy - d],
                [x1, y1],
                [cx, y1],
              ],
            ],
            2,
          ],
        ];
      }
      case 'tierced-pale':
        return [
          [
            [
              [
                [R.x + R.w / 3, y0],
                [R.x + (2 * R.w) / 3, y0],
                [R.x + (2 * R.w) / 3, y1],
                [R.x + R.w / 3, y1],
              ],
            ],
            1,
          ],
          [
            [
              [
                [R.x + (2 * R.w) / 3, y0],
                [x1, y0],
                [x1, y1],
                [R.x + (2 * R.w) / 3, y1],
              ],
            ],
            2,
          ],
        ];
      case 'tierced-fess': {
        const h = R.h * 0.31;
        return [
          [
            [
              [
                [x0, R.y + h],
                [x1, R.y + h],
                [x1, R.y + 2 * h],
                [x0, R.y + 2 * h],
              ],
            ],
            1,
          ],
          [
            [
              [
                [x0, R.y + 2 * h],
                [x1, R.y + 2 * h],
                [x1, y1],
                [x0, y1],
              ],
            ],
            2,
          ],
        ];
      }
    }
  }
  if (f.type === 'variation') {
    const out = [];
    const n = f.n || 6;
    switch (f.kind) {
      case 'barry': {
        const h = R.h / n;
        for (let i = 1; i < n; i += 2)
          out.push(
            band(
              [x0, R.y + i * h],
              [x1, R.y + i * h],
              [x0, i === n - 1 ? y1 : R.y + (i + 1) * h],
              [x1, i === n - 1 ? y1 : R.y + (i + 1) * h],
            ),
          );
        break;
      }
      case 'paly': {
        const w = R.w / n;
        for (let i = 1; i < n; i += 2)
          out.push(
            band([R.x + i * w, y0], [R.x + i * w, y1], [R.x + (i + 1) * w, y0], [R.x + (i + 1) * w, y1]),
          );
        break;
      }
      case 'bendy':
      case 'bendy-sinister': {
        const A = bendAxis(R, f.kind !== 'bendy');
        const w = (1.36 * S) / n;
        const m = Math.ceil((R.w + R.h) / w);
        A.c = [R.cx, R.y + R.h / 2];
        for (let i = -m; i <= m; i += 2)
          out.push(
            band(
              on(A, -A.len, i * w),
              on(A, A.len, i * w),
              on(A, -A.len, (i + 1) * w),
              on(A, A.len, (i + 1) * w),
            ),
          );
        break;
      }
      case 'chevronny': {
        const h = (R.h * 1.25) / n;
        const d = (cx - x0) * R.slope;
        const chev = (y) => [...edge([x0, y + d], [cx, y], L, S), ...edge([cx, y], [x1, y + d], L, S)];
        for (let y = R.y - d; y < y1; y += 2 * h) out.push([...chev(y), ...chev(y + h).reverse()]);
        break;
      }
      case 'chequy': {
        const c = R.w / (R.w > R.h ? 8 : 6);
        for (let j = 0; j * c < R.h; j++)
          for (let i = 0; i * c < R.w - 1; i++)
            if ((i + j) % 2)
              out.push(
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 1],
                ].map(([a, b]) => [R.x + (i + a) * c, R.y + (j + b) * c]),
              );
        break;
      }
      case 'lozengy':
      case 'fusily': {
        const w = S / (f.kind === 'fusily' ? 6 : 4.5);
        const h = w * (f.kind === 'fusily' ? 2.3 : 1.3);
        for (let j = -1; j * h < R.h + h; j++)
          for (let i = -8; i <= 8; i++) {
            const x = cx + i * w;
            const y = R.y + j * h;
            if (Math.abs(x - cx) < R.w / 2 + w)
              out.push([
                [x, y - h / 2],
                [x + w / 2, y],
                [x, y + h / 2],
                [x - w / 2, y],
              ]);
          }
        break;
      }
      case 'papellony': {
        const w = S / 4.5;
        const t = w * 0.14;
        for (let j = -1; j * w * 0.5 < R.h; j++)
          for (let i = -8; i <= 8; i++) {
            const x = cx + (i + (j % 2 ? 0.5 : 0)) * w;
            const y = R.y + j * w * 0.5;
            if (Math.abs(x - cx) < R.w / 2 + w)
              out.push([
                ...Array.from({ length: 13 }, (_, k) => [
                  x + (w / 2) * Math.cos((k * PI) / 12),
                  y + (w / 2) * Math.sin((k * PI) / 12),
                ]),
                ...Array.from({ length: 13 }, (_, k) => [
                  x - (w / 2 - t) * Math.cos((k * PI) / 12),
                  y + (w / 2 - t) * Math.sin((k * PI) / 12),
                ]),
              ]);
          }
        break;
      }
      case 'fretty': {
        const g = S * 0.3;
        const t = S * 0.028;
        const M = R.w + R.h;
        for (let i = -9; i <= 9; i++)
          for (const k of [1, -1]) {
            const c = R.cx + i * g;
            out.push(
              [
                [c - M, cy - M * k - t],
                [c - M, cy - M * k + t],
                [c + M, cy + M * k + t],
                [c + M, cy + M * k - t],
              ].map(([a, b], q) => [a + (q % 3 ? -1 : 1) * t * k, b]),
            );
          }
        break;
      }
      case 'masoned': {
        const h = S / 6;
        const w = h * 2;
        const t = S * 0.007;
        for (let j = 0; j * h < R.h; j++) {
          out.push(
            [
              [x0, -t],
              [x1, -t],
              [x1, t],
              [x0, t],
            ].map(([a, b]) => [a, R.y + j * h + b]),
          );
          for (let i = -6; i <= 6; i++) {
            const x = cx + (i + (j % 2 ? 0.5 : 0)) * w;
            out.push([
              [x - t, R.y + j * h],
              [x + t, R.y + j * h],
              [x + t, R.y + (j + 1) * h],
              [x - t, R.y + (j + 1) * h],
            ]);
          }
        }
        break;
      }
    }
    return [[out, 1]];
  }
  return [];
}

/**
 * Geometry of an ordinary: the polygons to paint, `slots(n)` for charges upon
 * it and `around(n)` for charges on the field it leaves free.
 */
export function ordinary(o, R, margin = 0) {
  const { x0, x1, y0, y1 } = box(R);
  const { cx, S, poly } = R;
  const L = o.line;
  const T = S * 0.27;
  const cy = R.cy - (R.h > R.w ? R.h * 0.01 : 0);
  const sty = (v, plain) => styled(v, L, S, plain);
  const half = (...cuts) => cuts.reduce((p, [a, b]) => clip(p, a, b), poly);
  /** Fill several free regions with counts; all charges share the smallest size. */
  const fill = (parts) => {
    const all = parts.filter(([, n]) => n > 0).map(([p, n]) => fit(p, n, null, margin + S * 0.015));
    // The point of a pennon can be too thin for a charge: leave it empty there.
    const most = Math.max(...all.flat().map((q) => q.s));
    const kept = all.flat().filter((q) => q.s > most * 0.3);
    const s = Math.min(...kept.map((q) => q.s));
    return kept.map((q) => ({ ...q, s }));
  };
  const line = (a, b, t) => (n) => along(poly, a, b, n, t * 0.76, margin);
  const O = { polys: [], slots: () => [], around: () => [] };
  const hbar = (y, t, plainBottom) =>
    sty(
      [
        [x0, y - t / 2],
        [x1, y - t / 2],
        [x1, y + t / 2],
        [x0, y + t / 2],
      ],
      plainBottom ? [1, 2, 3] : [1, 3],
    );
  const oneSided = L === 'embattled';

  switch (o.kind) {
    case 'fess':
    case 'bars': {
      const two = o.kind === 'bars';
      const t = two ? S * 0.13 : T;
      const off = two ? S * 0.17 : 0;
      const H = off + t / 2 + S * 0.03;
      O.polys = (two ? [cy - off, cy + off] : [cy]).map((y) => hbar(y, t, oneSided));
      O.slots = line([x0, cy], [x1, cy], t);
      const up = half([
        [x1, cy - H],
        [x0, cy - H],
      ]);
      const dn = half([
        [x0, cy + H],
        [x1, cy + H],
      ]);
      O.around = (n) =>
        fill([
          [up, Math.ceil(n / 2)],
          [dn, Math.floor(n / 2)],
        ]);
      break;
    }
    case 'pale':
    case 'pallets': {
      const two = o.kind === 'pallets';
      const t = two ? S * 0.13 : T * 1.05;
      const off = two ? S * 0.17 : 0;
      const H = off + t / 2 + S * 0.03;
      O.polys = (two ? [cx - off, cx + off] : [cx]).map((x) =>
        sty(
          [
            [x - t / 2, y0],
            [x + t / 2, y0],
            [x + t / 2, y1],
            [x - t / 2, y1],
          ],
          [0, 2],
        ),
      );
      O.slots = line([cx, y0], [cx, y1], t);
      const lf = half([
        [cx - H, y0],
        [cx - H, y1],
      ]);
      const rt = half([
        [cx + H, y1],
        [cx + H, y0],
      ]);
      O.around = (n) =>
        fill([
          [lf, Math.ceil(n / 2)],
          [rt, Math.floor(n / 2)],
        ]);
      break;
    }
    case 'bend':
    case 'bend-sinister':
    case 'bendlets': {
      const two = o.kind === 'bendlets';
      const A = bendAxis(R, o.kind === 'bend-sinister');
      const t = two ? S * 0.12 : T;
      const off = two ? S * 0.14 : 0;
      const H = off + t / 2 + S * 0.03;
      const strip = (c) => {
        const v = [
          on(A, -A.len, c + t / 2),
          on(A, A.len, c + t / 2),
          on(A, A.len, c - t / 2),
          on(A, -A.len, c - t / 2),
        ];
        return sty(v, !oneSided ? [1, 3] : o.kind === 'bend-sinister' ? [0, 1, 3] : [1, 2, 3]);
      };
      O.polys = two ? [strip(off), strip(-off)] : [strip(0)];
      O.slots = line(on(A, -A.len, 0), on(A, A.len, 0), t);
      const sides = [
        [on(A, A.len, H), on(A, -A.len, H)],
        [on(A, -A.len, -H), on(A, A.len, -H)],
      ].map((c) => half(c));
      O.around = (n) =>
        fill([
          [sides[0], Math.ceil(n / 2)],
          [sides[1], Math.floor(n / 2)],
        ]);
      break;
    }
    case 'chevron':
    case 'chevronels': {
      const two = o.kind === 'chevronels';
      const k = R.slope;
      const d = (cx - x0) * k;
      const tv = (two ? S * 0.12 : T * 0.92) * Math.hypot(1, k);
      const ay = cy - R.h * (two ? 0.2 : 0.17);
      const chev = (y) =>
        sty(
          [
            [x0, y + d],
            [cx, y],
            [x1, y + d],
            [x1, y + d + tv],
            [cx, y + tv],
            [x0, y + d + tv],
          ],
          oneSided ? [2, 3, 4, 5] : [2, 5],
        );
      const gap = tv * 1.75;
      O.polys = two ? [chev(ay), chev(ay + gap)] : [chev(ay)];
      const bot = ay + (two ? gap : 0) + tv;
      const g = S * 0.03;
      const mid = ay + tv / 2;
      O.slots = (n) => {
        const top = { x: cx, y: ay + tv * 0.62, s: T * 0.72 };
        const leg = Math.floor(n / 2);
        const side = (sx) => {
          const a = along(poly, [cx, mid], [cx + sx * (cx - x0), mid + d], leg + 1, T * 0.72, margin);
          return a.slice(1);
        };
        const all = n === 1 ? [top] : [top, ...side(-1), ...side(1)];
        const s = Math.min(...all.map((q) => q.s));
        return all.map((q) => ({ ...q, s }));
      };
      const L1 = half(
        [
          [cx, ay - g],
          [x0, ay + d - g],
        ],
        [
          [cx, y0],
          [cx, y1],
        ],
      );
      const R1 = half(
        [
          [x1, ay + d - g],
          [cx, ay - g],
        ],
        [
          [cx, y1],
          [cx, y0],
        ],
      );
      const B = half(
        [
          [x0, bot + d + g],
          [cx, bot + g],
        ],
        [
          [cx, bot + g],
          [x1, bot + d + g],
        ],
      );
      O.around = (n) =>
        n >= 3
          ? fill([
              [L1, 1],
              [R1, 1],
              [B, n - 2],
            ])
          : fill([
              [L1, 1],
              [R1, 1],
            ]);
      break;
    }
    case 'cross': {
      const t = T * 0.94;
      const h = t / 2;
      const H = h + S * 0.02;
      O.polys = [
        sty(
          [
            [cx - h, y0],
            [cx + h, y0],
            [cx + h, cy - h],
            [x1, cy - h],
            [x1, cy + h],
            [cx + h, cy + h],
            [cx + h, y1],
            [cx - h, y1],
            [cx - h, cy + h],
            [x0, cy + h],
            [x0, cy - h],
            [cx - h, cy - h],
          ],
          [0, 3, 6, 9],
        ),
      ];
      O.slots = (n) => {
        const c = { x: cx, y: cy, s: t * 0.8 };
        if (n === 1) return [{ ...c, s: t * 1.5 }];
        const arm = (e) => {
          const a = along(poly, [cx, cy], e, 1, t * 0.8, margin)[0];
          return a && { ...a, x: cx + (a.x - cx) * 1.28, y: cy + (a.y - cy) * 1.28 };
        };
        return [
          c,
          ...[
            [cx, y0],
            [x1, cy],
            [cx, y1],
            [x0, cy],
          ]
            .map(arm)
            .filter(Boolean),
        ];
      };
      O.around = () =>
        fill([
          [
            half(
              [
                [cx - H, y0],
                [cx - H, y1],
              ],
              [
                [x1, cy - H],
                [x0, cy - H],
              ],
            ),
            1,
          ],
          [
            half(
              [
                [cx + H, y1],
                [cx + H, y0],
              ],
              [
                [x1, cy - H],
                [x0, cy - H],
              ],
            ),
            1,
          ],
          [
            half(
              [
                [cx - H, y0],
                [cx - H, y1],
              ],
              [
                [x0, cy + H],
                [x1, cy + H],
              ],
            ),
            1,
          ],
          [
            half(
              [
                [cx + H, y1],
                [cx + H, y0],
              ],
              [
                [x0, cy + H],
                [x1, cy + H],
              ],
            ),
            1,
          ],
        ]);
      break;
    }
    case 'saltire':
    case 'pall': {
      const a = Math.atan2(Math.min(R.h, R.w * 1.12), R.w);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const t = T * 0.44;
      const M = R.w + R.h;
      const py = o.kind === 'pall' ? cy - R.h * 0.04 : cy;
      const arm = (sx, sy, side) => [
        cx + sx * c * M + side * s * t,
        py + sy * s * M + side * sx * sy * -c * t,
      ];
      const top = [cx, py - t / c];
      const rt = [cx + t / s, py];
      const bt = [cx, py + t / c];
      const lf = [cx - t / s, py];
      if (o.kind === 'saltire')
        O.polys = [
          sty(
            [
              top,
              arm(1, -1, -1),
              arm(1, -1, 1),
              rt,
              arm(1, 1, 1),
              arm(1, 1, -1),
              bt,
              arm(-1, 1, 1),
              arm(-1, 1, -1),
              lf,
              arm(-1, -1, -1),
              arm(-1, -1, 1),
            ],
            [1, 4, 7, 10],
          ),
        ];
      else {
        const q = [cx + t, py + (t * (1 - s)) / c + t * 0.2];
        O.polys = [
          sty(
            [
              top,
              arm(1, -1, -1),
              arm(1, -1, 1),
              q,
              [cx + t, y1],
              [cx - t, y1],
              [2 * cx - q[0], q[1]],
              arm(-1, -1, -1),
              arm(-1, -1, 1),
            ],
            [1, 4, 7],
          ),
        ];
      }
      const ends =
        o.kind === 'pall'
          ? [
              [cx - c * M, py - s * M],
              [cx + c * M, py - s * M],
              [cx, y1],
            ]
          : [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([i, k]) => [cx + i * c * M, py + k * s * M]);
      O.slots = (n) => {
        const w = t * 1.62;
        const mid = { x: cx, y: py, s: w };
        if (n === 1) return [{ ...mid, s: w * 1.35 }];
        const arms = ends
          .map((e) => along(poly, [cx, py], e, 1, w, margin)[0])
          .filter(Boolean)
          .map((p) => ({ ...p, x: cx + (p.x - cx) * 1.2, y: py + (p.y - py) * 1.2 }));
        return o.kind === 'pall' ? arms : [mid, ...arms];
      };
      const up = half([arm(1, -1, -1), top], [top, arm(-1, -1, 1)]);
      O.around = (n) =>
        o.kind === 'pall'
          ? fill([
              [up, 1],
              [
                half(
                  [
                    [cx - t - 2, y0],
                    [cx - t - 2, y1],
                  ],
                  [arm(-1, -1, -1), lf],
                ),
                1,
              ],
              [
                half(
                  [
                    [cx + t + 2, y1],
                    [cx + t + 2, y0],
                  ],
                  [rt, arm(1, -1, 1)],
                ),
                1,
              ],
            ])
          : fill(
              [
                [up, 1],
                [half([rt, arm(1, -1, 1)], [arm(1, 1, 1), rt]), 1],
                [half([bt, arm(1, 1, -1)], [arm(-1, 1, 1), bt]), 1],
                [half([arm(-1, -1, -1), lf], [lf, arm(-1, 1, -1)]), 1],
              ].slice(0, n),
            );
      break;
    }
    case 'pile': {
      const w = R.w * 0.3;
      const tip = [cx, R.y + R.h * 0.86];
      const v = [[cx - w, R.y], [cx + w, R.y], tip];
      O.polys = [sty([[cx - w * 1.1, R.y - R.h * 0.086], [cx + w * 1.1, R.y - R.h * 0.086], tip], [0])];
      O.slots = () => fit(clip(clip(poly, v[2], v[0]), v[1], v[2]), 1, null, margin + 1);
      O.around = (n) =>
        fill(
          [
            [half([v[0], v[2]]), 1],
            [half([v[2], v[1]]), 1],
          ].slice(0, n),
        );
      break;
    }
    case 'flaunches': {
      const r = R.h * 0.62;
      const d = r + R.w * 0.27;
      const arcs = [-1, 1].map((k) =>
        Array.from({ length: 40 }, (_, i) => [
          cx + k * d + r * Math.cos((i * PI) / 20),
          cy + r * Math.sin((i * PI) / 20),
        ]),
      );
      O.polys = arcs;
      const q = R.w * 0.23;
      const mid = [
        [
          [x0, cy - R.h * 0.24],
          [x1, cy - R.h * 0.24],
        ],
        [
          [x1, cy + R.h * 0.24],
          [x0, cy + R.h * 0.24],
        ],
      ];
      const e = q + R.w * 0.05;
      O.slots = () =>
        fill([
          [
            half(
              [
                [cx - e, y0],
                [cx - e, y1],
              ],
              ...mid,
            ),
            1,
          ],
          [
            half(
              [
                [cx + e, y1],
                [cx + e, y0],
              ],
              ...mid,
            ),
            1,
          ],
        ]);
      O.around = (n) =>
        fill([
          [
            half(
              [
                [cx + q, y0],
                [cx + q, y1],
              ],
              [
                [cx - q, y1],
                [cx - q, y0],
              ],
            ),
            n,
          ],
        ]);
      break;
    }
    case 'gyron':
      O.polys = [
        [
          [cx, cy],
          [R.x - S * 0.02, cy],
          [R.x - S * 0.02, cy - (cx - R.x) * 1.02],
        ],
      ];
      break;
    case 'fret': {
      const t = S * 0.075;
      const m = S * 0.27;
      const a = PI / 4;
      const M = R.w + R.h;
      const bar = (r) =>
        move(
          [
            [-M, -t / 2],
            [M, -t / 2],
            [M, t / 2],
            [-M, t / 2],
          ],
          cx,
          cy,
          1,
          r,
        );
      const loop = [
        [
          [0, -m],
          [m, 0],
          [m - t * 1.414, 0],
          [0, -m + t * 1.414],
        ],
        [
          [m, 0],
          [0, m],
          [0, m - t * 1.414],
          [m - t * 1.414, 0],
        ],
        [
          [0, m],
          [-m, 0],
          [-m + t * 1.414, 0],
          [0, m - t * 1.414],
        ],
        [
          [-m, 0],
          [0, -m],
          [0, -m + t * 1.414],
          [-m + t * 1.414, 0],
        ],
      ];
      O.polys = [bar(a), bar(-a), ...loop.map((p) => move(p, cx, cy))];
      break;
    }
  }
  return O;
}

/** Edge pieces. `rest` is the outline left for the rest of the coat. */
export function peripheral(e, R) {
  const { x0, x1, y0, y1 } = box(R);
  const { S, cx, poly } = R;
  const out = { polys: [], slots: () => [], rest: poly, margin: 0 };
  switch (e.kind) {
    case 'chief': {
      const y = R.y + Math.min(R.h * 0.27, S * 0.32);
      const p = clip(poly, [x1, y], [x0, y]);
      out.polys = [[[x0, y0], [x1, y0], ...edge([x1, y], [x0, y], e.line, S)]];
      out.rest = clip(poly, [x0, y], [x1, y]);
      out.slots = (n) => {
        const s = along(p, [x0, (R.y + y) / 2], [x1, (R.y + y) / 2], n, (y - R.y) * 0.72);
        return s.length ? s : fit(p, n, 'in fess');
      };
      break;
    }
    case 'base': {
      const y = R.y + R.h * 0.74;
      const p = clip(poly, [x0, y], [x1, y]);
      out.polys = [[...edge([x0, y], [x1, y], e.line, S), [x1, y1], [x0, y1]]];
      out.rest = clip(poly, [x1, y], [x0, y]);
      out.slots = (n) => fit(p, n, null, 1);
      break;
    }
    case 'canton': {
      const w = R.w * 0.38;
      const h = Math.min(R.h * 0.36, w * 1.05);
      const a = [R.x + w, R.y + h];
      const p = clip(clip(poly, [a[0], y0], [a[0], y1]), [x1, a[1]], [x0, a[1]]);
      out.polys = [[[x0, y0], [a[0], y0], a, [x0, a[1]]]];
      out.slots = (n) => fit(p, n, null, 1);
      break;
    }
    case 'bordure': {
      const b = S * 0.105;
      out.ring = [[0, b]];
      out.margin = b;
      out.slots = (n) => {
        // Walk the outline and step inwards to the middle of the border.
        const seg = poly.map((p, i) => {
          const q = poly[(i + 1) % poly.length];
          return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])];
        });
        const len = seg.reduce((a, q) => a + q[2], 0);
        const cw =
          poly.reduce((a, [x, y], i) => {
            const [u, v] = poly[(i + 1) % poly.length];
            return a + x * v - u * y;
          }, 0) > 0
            ? 1
            : -1;
        let start = 0;
        let acc = 0;
        let best = Infinity;
        for (const [p, q, l] of seg) {
          if (p[0] <= cx && q[0] >= cx && Math.min(p[1], q[1]) < best) {
            best = p[1];
            start = acc + (l * (cx - p[0])) / (q[0] - p[0] || 1);
          }
          acc += l;
        }
        return Array.from({ length: n }, (_, i) => {
          let d = (start + (i * len) / n) % len;
          for (const [p, q, l] of seg) {
            if (d <= l && l) {
              const nx = (-cw * (q[1] - p[1])) / l;
              const ny = (cw * (q[0] - p[0])) / l;
              return {
                x: p[0] + ((q[0] - p[0]) * d) / l + nx * b * 0.5,
                y: p[1] + ((q[1] - p[1]) * d) / l + ny * b * 0.5,
                s: b * 0.72,
              };
            }
            d -= l;
          }
          return null;
        }).filter(Boolean);
      };
      break;
    }
    case 'orle':
      out.ring = [[S * 0.07, S * 0.125]];
      out.margin = S * 0.14;
      break;
    case 'tressure':
      out.ring = [
        [S * 0.055, S * 0.078],
        [S * 0.1, S * 0.123],
      ];
      out.margin = S * 0.14;
      break;
  }
  return out;
}

/** Staggered positions for a semy field. */
export function scatter(R) {
  const step = R.S * 0.285;
  const out = [];
  const rowsN = Math.ceil(R.h / (step * 0.95)) + 1;
  for (let j = 0; j < rowsN; j++)
    for (let i = -6; i <= 6; i++) {
      const x = R.cx + (i + (j % 2 ? 0.5 : 0)) * step;
      const y = R.y + step * 0.45 + j * step * 0.95;
      if (x > R.x - step / 2 && x < R.x + R.w + step / 2) out.push({ x, y, s: step * 0.52 });
    }
  return out;
}
