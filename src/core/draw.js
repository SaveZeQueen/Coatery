// The drawing kit: small shape builders shared by charges and ornaments.
// Shapes are arrays of polygons that union under the nonzero fill rule.
import { flatten, toPath, wind, spline, limb, move, mirror, bbox } from './geom.js';

export const PI = Math.PI;
/** An ellipse as a polygon of n points. */
export const circle = (x, y, r, ry = r, n = 36) =>
  Array.from({ length: n }, (_, i) => [
    x + r * Math.cos((2 * PI * i) / n),
    y + ry * Math.sin((2 * PI * i) / n),
  ]);
/** A rectangle from its corner and size. */
export const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
/** A polygon from an SVG path. */
export const P = (d) => flatten(d)[0];
/** A smooth closed shape through the given points. A third value of 1 makes a sharp corner. */
export const S = (pts) => spline(pts, true);
/** Symmetric closed spline from its right half, listed top to bottom. */
export const sym = (half) =>
  spline(
    [
      ...half,
      ...half
        .filter((q) => q[0] > 0)
        .reverse()
        .map(([x, y, c]) => [-x, y, c]),
    ],
    true,
  );
/** Symmetric polygon from its right half, with straight edges. */
export const symPoly = (half) => [
  ...half,
  ...half
    .filter((q) => q[0] > 0)
    .reverse()
    .map(([x, y]) => [-x, y]),
];
/** Shapes together with their mirror images. */
export const both = (polys) => [...polys, ...polys.map(mirror)];
/** A star with n points, outer radius R and inner radius r. */
export const star = (n, R, r, cx = 0, cy = 0, rot = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = rot - PI / 2 + (i * PI) / n;
    const q = i % 2 ? r : R;
    return [cx + q * Math.cos(a), cy + q * Math.sin(a)];
  });
/** n copies of a shape turned round the centre. */
export const turn = (n, polys, rot = 0) =>
  Array.from({ length: n }, (_, i) => polys.map((p) => move(p, 0, 0, 1, rot + (2 * PI * i) / n))).flat();
/** A slice of a ring between two radii and two angles. */
export const sector = (r0, r1, a0, a1, n = 24) => [
  ...Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n).map((a) => [
    r1 * Math.cos(a),
    r1 * Math.sin(a),
  ]),
  ...Array.from({ length: n + 1 }, (_, i) => a1 + ((a0 - a1) * i) / n).map((a) => [
    r0 * Math.cos(a),
    r0 * Math.sin(a),
  ]),
];
/** Thin tapering line, for inner marks. */
export const mark = (...pts) =>
  limb(pts.map(([x, y, w], i) => [x, y, w ?? (i === 0 || i === pts.length - 1 ? 0 : 2)]));
/** Pointed tufts of fur or feathers standing off the edges of a limb. */
export function tufts(pts, { n = 5, len = 6, sides = [1, -1], from = 0.1, to = 0.95 } = {}) {
  const mid = spline(
    pts.map(([x, y]) => [x, y]),
    false,
    8,
  );
  const wid = spline(
    pts.map((q, i) => [i, q[2]]),
    false,
    8,
  );
  return sides.flatMap((s) =>
    Array.from({ length: n }, (_, k) => {
      const i = Math.round((from + ((to - from) * k) / Math.max(1, n - 1)) * (mid.length - 2));
      const [x, y] = mid[i];
      const [u, v] = mid[i + 1];
      const l = Math.hypot(u - x, v - y) || 1;
      const tx = (u - x) / l;
      const ty = (v - y) / l;
      const nx = -ty * s;
      const ny = tx * s;
      const w = wid[i][1] / 2;
      const b = len * 0.55;
      const e = [x + nx * w * 0.8, y + ny * w * 0.8];
      return S([
        [e[0] - tx * b, e[1] - ty * b, 1],
        [e[0] + nx * len * 0.55 + tx * len * 0.2, e[1] + ny * len * 0.55 + ty * len * 0.2],
        [e[0] + nx * len * 0.6 + tx * len * 1.15, e[1] + ny * len * 0.6 + ty * len * 1.15, 1],
        [e[0] + tx * b, e[1] + ty * b, 1],
      ]);
    }),
  );
}

/** Pack drawn parts into art: centred, scaled to 100 units, ready to paint. */
export function art(parts, { holes = [], detail = [], accent = [], keep = false } = {}) {
  const all = [...parts.map((p) => wind(p, 1)), ...holes.map((p) => wind(p, -1))];
  const b = bbox(all.flat());
  const s = keep ? 1 : Math.min(98 / b.w, 98 / b.h);
  const cx = keep ? 0 : b.x + b.w / 2;
  const cy = keep ? 0 : b.y + b.h / 2;
  const norm = (ps) => ps.map((p) => p.map(([x, y]) => [(x - cx) * s, (y - cy) * s]));
  const polys = norm(all);
  return {
    w: b.w * s,
    h: b.h * s,
    polys,
    d: toPath(polys),
    marks: norm(detail.map((p) => wind(p, 1))),
    gems: norm(accent.map((p) => wind(p, 1))),
    detail: detail.length ? toPath(norm(detail.map((p) => wind(p, 1)))) : '',
    accent: accent.length ? toPath(norm(accent.map((p) => wind(p, 1)))) : '',
  };
}

/** The edition of symbols a seed draws on: 2 if it starts with "2-", otherwise 1. */
export const editionOf = (seed) => (/^2-/.test(seed) ? 2 : 1);

export const CHARGES = {};
/**
 * Register a charge. Tags feed the theme picker; `many` is the blazon plural.
 * `since` is the edition whose new arms may first draw it at random, so that
 * adding a symbol never changes the arms an older seed grows.
 */
export function def(
  id,
  one,
  many,
  tags,
  parts,
  { weight = 1, beast = false, noun, since = 1, ...rest } = {},
) {
  CHARGES[id] = { id, one, many, tags, weight, beast, noun, since, ...art(parts, rest) };
}
