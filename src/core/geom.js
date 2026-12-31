// 2D geometry on plain point arrays: [[x, y], ...]. y points down.
const r2 = (n) => Math.round(n * 100) / 100;

/** Flatten an SVG path (M L H V C Q Z, absolute or relative) to polygons. */
export function flatten(d, steps = 14) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const out = [];
  let cur = null;
  let x = 0;
  let y = 0;
  let i = 0;
  let cmd = '';
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    const pt = () => [ox + num(), oy + num()];
    switch (cmd.toUpperCase()) {
      case 'M':
        [x, y] = pt();
        out.push((cur = [[x, y]]));
        cmd = rel ? 'l' : 'L';
        break;
      case 'L':
        [x, y] = pt();
        cur.push([x, y]);
        break;
      case 'H':
        x = ox + num();
        cur.push([x, y]);
        break;
      case 'V':
        y = oy + num();
        cur.push([x, y]);
        break;
      case 'C': {
        const a = pt();
        const b = pt();
        const e = pt();
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          const u = 1 - t;
          cur.push(
            [0, 1].map(
              (j) => u * u * u * [x, y][j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * e[j],
            ),
          );
        }
        [x, y] = e;
        break;
      }
      case 'Q': {
        const a = pt();
        const e = pt();
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          const u = 1 - t;
          cur.push([0, 1].map((j) => u * u * [x, y][j] + 2 * u * t * a[j] + t * t * e[j]));
        }
        [x, y] = e;
        break;
      }
      case 'Z':
        [x, y] = cur[0];
        break;
      default:
        throw new Error(`Unsupported path command ${cmd}`);
    }
  }
  return out;
}

/** Polygons as SVG path data. */
export const toPath = (polys) =>
  polys.map((p) => 'M' + p.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L') + 'Z').join('');

/** Signed area. The sign tells which way the polygon runs. */
export const area = (p) =>
  p.reduce((a, [x, y], i) => {
    const [u, v] = p[(i + 1) % p.length];
    return a + x * v - u * y;
  }, 0) / 2;
/** Give a polygon a known winding, so overlapping parts union under nonzero fill. */
export const wind = (p, sign = 1) => (Math.sign(area(p)) === sign ? p : [...p].reverse());

/** The centre of mass. */
export function centroid(p) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length];
    const k = x * v - u * y;
    a += k;
    cx += (x + u) * k;
    cy += (y + v) * k;
  });
  return Math.abs(a) < 1e-6 ? p[0] : [cx / (3 * a), cy / (3 * a)];
}
/** The smallest upright box round a polygon. */
export function bbox(p) {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Signed distance to a polygon edge: positive inside. */
export function depth(poly, x, y) {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax;
    const dy = by - ay;
    const l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
    const e = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
    if (e < best) best = e;
  }
  return inside ? Math.sqrt(best) : -Math.sqrt(best);
}

/** Keep the part of a polygon to the right of a -> b (screen coordinates). */
export function clip(poly, a, b) {
  const side = ([x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const out = [];
  poly.forEach((q, i) => {
    const p = poly[(i + poly.length - 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
    if (sq >= 0) out.push(q);
  });
  return out;
}

/** One coordinate of a Catmull-Rom curve at t, between b and c. */
const cr = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

/** Catmull-Rom through points. A third element of 1 marks a sharp corner. */
export function spline(pts, closed = true, steps = 7) {
  const n = pts.length;
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const b = pts[i];
    const c = pts[(i + 1) % n];
    const a = b[2] || (!closed && i === 0) ? b : pts[(i + n - 1) % n];
    const d = c[2] || (!closed && i === segs - 1) ? c : pts[(i + 2) % n];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}

/** A tapering stroke along a spline: pts are [x, y, width]. */
export function limb(pts, steps = 7) {
  const mid = spline(
    pts.map(([x, y]) => [x, y]),
    false,
    steps,
  );
  const wid = spline(
    pts.map((q, i) => [i, q[2]]),
    false,
    steps,
  ).map((q) => Math.max(0, q[1]) / 2);
  const L = [];
  const R = [];
  mid.forEach(([x, y], i) => {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(mid.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    L.push([x + nx * wid[i], y + ny * wid[i]]);
    R.unshift([x - nx * wid[i], y - ny * wid[i]]);
  });
  const cap = (from, c, w) => {
    if (w < 0.4) return [];
    const a = Math.atan2(from[1] - c[1], from[0] - c[0]);
    return [1, 2, 3, 4, 5].map((k) => [
      c[0] + w * Math.cos(a - (k * Math.PI) / 6),
      c[1] + w * Math.sin(a - (k * Math.PI) / 6),
    ]);
  };
  const e = mid.length - 1;
  return [...L, ...cap(L[e], mid[e], wid[e]), ...R, ...cap(R[e], mid[0], wid[0])];
}

/** Scale, turn, then shift a polygon. */
export const move = (p, dx = 0, dy = 0, s = 1, rot = 0, sy = s) => {
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  return p.map(([x, y]) => [dx + x * s * c - y * sy * n, dy + x * s * n + y * sy * c]);
};
/** Flip a polygon left to right. */
export const mirror = (p) => p.map(([x, y]) => [-x, y]);

// ---- Lines of partition ----
// One period of each line as [t along, height -1..1]. Height points outward.
const arc = (f) => Array.from({ length: 13 }, (_, i) => [i / 12, f(i / 12)]);
/** Half an ellipse, for scalloped lines. */
const bow = (t) => 2 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) - 1;
export const LINES = {
  straight: null,
  engrailed: { p: 0.15, a: 0.026, m: arc((t) => -bow(t)) },
  invected: { p: 0.15, a: 0.026, m: arc(bow) },
  wavy: { p: 0.3, a: 0.04, m: arc((t) => Math.sin(2 * Math.PI * t)) },
  nebuly: {
    p: 0.26,
    a: 0.05,
    m: Array.from({ length: 25 }, (_, i) => i / 24).map((t) => [
      t - 0.13 * Math.sin(4 * Math.PI * t),
      Math.sin(2 * Math.PI * t),
    ]),
  },
  indented: {
    p: 0.1,
    a: 0.028,
    m: [
      [0, -1],
      [0.5, 1],
      [1, -1],
    ],
  },
  dancetty: {
    p: 0.34,
    a: 0.07,
    m: [
      [0, 0],
      [0.25, 1],
      [0.75, -1],
      [1, 0],
    ],
  },
  embattled: {
    p: 0.16,
    a: 0.032,
    m: [
      [0, -1],
      [0.25, -1],
      [0.25, 1],
      [0.75, 1],
      [0.75, -1],
      [1, -1],
    ],
  },
  raguly: {
    p: 0.2,
    a: 0.034,
    m: [
      [0, -1],
      [0.2, -1],
      [0.38, 1],
      [0.78, 1],
      [0.6, -1],
      [1, -1],
    ],
  },
  dovetailed: {
    p: 0.18,
    a: 0.034,
    m: [
      [0, -1],
      [0.32, -1],
      [0.18, 1],
      [0.82, 1],
      [0.68, -1],
      [1, -1],
    ],
  },
  potenty: {
    p: 0.22,
    a: 0.045,
    m: [
      [0, -1],
      [0.36, -1],
      [0.36, 0],
      [0.16, 0],
      [0.16, 1],
      [0.84, 1],
      [0.84, 0],
      [0.64, 0],
      [0.64, -1],
      [1, -1],
    ],
  },
  urdy: {
    p: 0.17,
    a: 0.045,
    m: [
      [0, -1],
      [0.25, -0.35],
      [0.25, 0.35],
      [0.5, 1],
      [0.75, 0.35],
      [0.75, -0.35],
      [1, -1],
    ],
  },
};

/** Points of a styled edge from p to q. Clockwise travel puts "up" outside. */
export function edge(p, q, line, S) {
  const L = LINES[line];
  if (!L) return [p, q];
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const len = Math.hypot(dx, dy);
  const n = Math.max(1, Math.round(len / (L.p * S)));
  const nx = dy / len;
  const ny = -dx / len;
  const A = L.a * S;
  const out = [];
  for (let k = 0; k < n; k++)
    L.m.forEach(([t, h], i) => {
      if (k && !i) return;
      const u = (k + t) / n;
      out.push([p[0] + dx * u + nx * h * A, p[1] + dy * u + ny * h * A]);
    });
  return out;
}
/** Style every edge of a clockwise polygon except the listed plain ones. */
export const styled = (verts, line, S, plain = []) =>
  verts.flatMap((v, i) => edge(v, verts[(i + 1) % verts.length], plain.includes(i) ? 'straight' : line, S));

// ---- Fitting charges into any outline ----
const rows = (...counts) =>
  counts.flatMap((n, r) =>
    Array.from({ length: n }, (_, i) => [n > 1 ? i - (n - 1) / 2 : 0, r - (counts.length - 1) / 2]),
  );
/** n points in a row, centred on zero. */
const line = (n, dx, dy) =>
  Array.from({ length: n }, (_, i) => [dx * (i - (n - 1) / 2), dy * (i - (n - 1) / 2)]);
const TEMPLATES = {
  1: [rows(1)],
  2: [rows(2), rows(1, 1)],
  3: [rows(2, 1), rows(3), rows(1, 1, 1), rows(1, 2)],
  4: [rows(2, 2), rows(4)],
  5: [rows(2, 1, 2), rows(5), rows(3, 2)],
  6: [rows(3, 2, 1), rows(3, 3), rows(2, 2, 2)],
  7: [rows(3, 3, 1), rows(2, 3, 2)],
  8: [rows(3, 3, 2), rows(4, 4)],
  9: [rows(3, 3, 3), rows(4, 3, 2)],
  10: [rows(4, 3, 2, 1), rows(5, 5)],
  11: [rows(4, 4, 3)],
  12: [rows(4, 4, 4), rows(6, 6)],
};
export const ARRANGEMENTS = {
  'in fess': (n) => line(n, 1, 0),
  'in pale': (n) => line(n, 0, 1),
  'in bend': (n) => line(n, 1, 1),
};
const cache = new Map();
/** Largest equal slots for n charges inside poly. Returns [{x, y, s}]. */
export function fit(poly, n, arrange, margin = 0) {
  if (poly.length < 3) return [];
  const b = bbox(poly);
  const key = `${n}|${arrange}|${margin}|${toPath([poly])}`;
  if (cache.has(key)) return cache.get(key);
  const [cx, cy] = centroid(poly);
  const templates = arrange ? [ARRANGEMENTS[arrange](n)] : TEMPLATES[n];
  let best = { score: 0, raw: 0, slots: [] };
  templates.forEach((tpl, ti) => {
    const bias = ti ? 0.8 : 1;
    const one = n === 1;
    // u, v spread the pattern; ox, oy shift it off the centroid.
    const attempt = (u, v, ox, oy, floor) => {
      const pts = tpl.map(([x, y]) => [cx + ox * b.w + x * u * b.w, cy + oy * b.h + y * v * b.h]);
      let s = Infinity;
      for (let i = 0; i < pts.length && s > floor; i++) {
        for (let j = 0; j < i; j++)
          s = Math.min(s, Math.max(Math.abs(pts[i][0] - pts[j][0]), Math.abs(pts[i][1] - pts[j][1])) / 1.06);
        if (s > floor) s = Math.min(s, (depth(poly, ...pts[i]) - margin) / 0.56);
      }
      return { s, pts, value: s - (Math.abs(ox) + Math.abs(oy) * 0.4) * 0.08 * b.w };
    };
    let top = { value: 0, u: 0, v: 0, ox: 0, oy: 0 };
    const scan = (us, vs, xs, ys) => {
      for (const u of us)
        for (const v of vs) {
          if (arrange === 'in bend' && Math.abs(u - v) > 0.06) continue;
          for (const oy of ys)
            for (const ox of xs) {
              const a = attempt(u, v, ox, oy, top.value);
              if (a.value > top.value) top = { ...a, u, v, ox, oy };
            }
        }
    };
    const near = (c, d) => [c - d, c, c + d];
    const wide = [0.05, 0.12, 0.19, 0.26, 0.33, 0.4, 0.47, 0.54];
    scan(one ? [0] : wide, one ? [0] : wide, [0, -0.05, 0.05], [0, -0.05, 0.05, -0.1, 0.1]);
    for (let d = 0.035; d > 0.006; d /= 2)
      scan(
        one ? [0] : near(top.u, d),
        one ? [0] : near(top.v, d),
        near(top.ox, d * 0.7),
        near(top.oy, d * 0.7),
      );
    if (top.value * bias > best.score) best = { score: top.value * bias, raw: top.s, slots: top.pts };
  });
  const out = best.slots.map(([x, y]) => ({ x, y, s: best.raw * 0.96 }));
  if (cache.size > 800) cache.clear();
  cache.set(key, out);
  return out;
}
/** n slots spread along the part of a segment that lies inside poly. */
export function along(poly, a, b, n, size, margin = 0) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const room = Array.from({ length: 121 }, (_, i) => depth(poly, ...at(i / 120)) - margin);
  let best = { s: 0 };
  // Smaller charges can sit nearer the edge, so search for the best trade-off.
  for (let k = 1; k >= 0.35; k -= 0.05) {
    const lo = room.findIndex((d) => d > size * k * 0.6) / 120;
    const hi = room.findLastIndex((d) => d > size * k * 0.6) / 120;
    if (lo < 0) continue;
    const s = n > 1 ? Math.min(size * k, (len * (hi - lo)) / (n - 1) / 1.1) : size * k;
    if (s > best.s) best = { s, lo, hi };
  }
  const { s, lo, hi } = best;
  if (!s) return [];
  const step = n > 1 ? Math.min((hi - lo) / (n - 1), (s * 1.9) / len) : 0;
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = at((lo + hi) / 2 + (i - (n - 1) / 2) * step);
    return { x, y, s };
  });
}

// ---- Contours and shading strokes ----
/** Closed outlines where f(x, y) crosses zero (inside is positive). */
export function contour(f, x0, y0, x1, y1, step = 2) {
  const nx = Math.ceil((x1 - x0) / step);
  const ny = Math.ceil((y1 - y0) / step);
  const W = nx + 1;
  const v = new Float64Array(W * (ny + 1));
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) v[j * W + i] = f(x0 + i * step, y0 + j * step) || 1e-9;
  return march(v, W, ny + 1).map((l) => l.map(([x, y]) => [x0 + x * step, y0 + y * step]));
}
const CASES = {
  1: [[3, 0]],
  2: [[0, 1]],
  3: [[3, 1]],
  4: [[1, 2]],
  5: [
    [3, 0],
    [1, 2],
  ],
  6: [[0, 2]],
  7: [[3, 2]],
  8: [[2, 3]],
  9: [[2, 0]],
  10: [
    [0, 1],
    [2, 3],
  ],
  11: [[2, 1]],
  12: [[1, 3]],
  13: [[1, 0]],
  14: [[0, 3]],
};
/** Marching squares over a W x H grid of signed values. Loops in grid units. */
export function march(v, W, H) {
  const next = new Map();
  const pt = new Map();
  // Edge ids: 2 * node for the edge to the right, 2 * node + 1 for the edge down.
  const cross = (id) => {
    if (pt.has(id)) return;
    const n = id >> 1;
    const m = id & 1 ? n + W : n + 1;
    const t = v[n] / (v[n] - v[m]);
    const x = n % W;
    const y = (n / W) | 0;
    pt.set(id, id & 1 ? [x, y + t] : [x + t, y]);
  };
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W - 1; x++) {
      const n = y * W + x;
      const id =
        (v[n] > 0 ? 1 : 0) | (v[n + 1] > 0 ? 2 : 0) | (v[n + W + 1] > 0 ? 4 : 0) | (v[n + W] > 0 ? 8 : 0);
      if (!id || id === 15) continue;
      const e = [2 * n, 2 * (n + 1) + 1, 2 * (n + W), 2 * n + 1];
      for (const [p, q] of CASES[id]) {
        cross(e[p]);
        cross(e[q]);
        next.set(e[p], e[q]);
      }
    }
  const loops = [];
  while (next.size) {
    const loop = [];
    let [k, to] = next.entries().next().value;
    while (to !== undefined) {
      next.delete(k);
      loop.push(pt.get(k));
      k = to;
      to = next.get(k);
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}
/** Round off a closed polygon by corner cutting. */
export const chaikin = (p, n = 1) =>
  n
    ? chaikin(
        p.flatMap(([x, y], i) => {
          const [u, v] = p[(i + 1) % p.length];
          return [
            [x * 0.75 + u * 0.25, y * 0.75 + v * 0.25],
            [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75],
          ];
        }),
        n - 1,
      )
    : p;

/** Is a point inside a polygon? */
const inside = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i][1] > y !== p[j][1] > y &&
      x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
    )
      c = !c;
  return c;
};
/**
 * Engraver's strokes: tapering lines that run in from the shaded side of a
 * shape. Outward normals follow the winding, so holes shade correctly too.
 */
export function strokes(
  polys,
  { gap = 2.2, len = 12, w = 0.9, lean = 0.6, seed = 1, reach = 0.25, light = [-0.55, -0.83] } = {},
) {
  let s = seed * 7919 + 17;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [];
  const box = polys.map(bbox);
  polys.forEach((p, pi) => {
    const hole = area(p) < 0;
    let walk = gap * rnd();
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[(i + 1) % p.length];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-6) continue;
      const nx = (by - ay) / l;
      const ny = -(bx - ax) / l;
      const shade = (reach - (nx * light[0] + ny * light[1])) / (1 + reach);
      for (; walk < l; walk += gap * (0.75 + 0.5 * rnd())) {
        if (shade < 0.12) continue;
        const x = ax + ((bx - ax) * walk) / l;
        const y = ay + ((by - ay) * walk) / l;
        if (
          polys.some((q, j) => {
            const b = box[j];
            return (
              j !== pi &&
              area(q) > 0 &&
              x > b.x &&
              x < b.x + b.w &&
              y > b.y &&
              y < b.y + b.h &&
              inside(q, x - nx * 0.05, y - ny * 0.05) &&
              inside(q, x + nx * 0.4, y + ny * 0.4)
            );
          })
        )
          continue;
        const c = Math.cos(lean);
        const n = Math.sin(lean);
        const dx = -(nx * c - ny * n);
        const dy = -(nx * n + ny * c);
        let r = len * shade * (0.45 + 0.75 * rnd());
        if (!hole) for (let k = 0; k < 4 && !inside(p, x + dx * r * 1.3, y + dy * r * 1.3); k++) r *= 0.6;
        const t = w * (0.6 + 0.5 * shade) * 0.5;
        const bend = r * 0.12;
        out.push([
          [x + ny * t - dx * 0.5, y - nx * t - dy * 0.5],
          [x + dx * r * 0.5 - dy * bend + ny * t * 0.7, y + dy * r * 0.5 + dx * bend - nx * t * 0.7],
          [x + dx * r, y + dy * r],
          [x + dx * r * 0.5 - dy * bend - ny * t * 0.7, y + dy * r * 0.5 + dx * bend + nx * t * 0.7],
          [x - ny * t - dx * 0.5, y + nx * t - dy * 0.5],
        ]);
      }
      walk -= l;
    }
  });
  return out;
}
