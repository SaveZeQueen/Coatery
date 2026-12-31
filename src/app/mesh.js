// Solid plates cut from an alpha mask. The front, wall and back all share one
// smoothed outline, so edges stay clean at any polygon count.

/**
 * Triangulate the inside of a mask with marching squares.
 *   v     alpha minus 0.5 at each node of a W x H grid; the border must be < 0
 *   smooth  rounds of outline smoothing
 * Returns points in grid units, triangles, and closed rim loops (point indices,
 * solid on the same side throughout).
 */
export function cut(v, W, H, smooth = 3) {
  const pts = [], tris = [], node = new Int32Array(W * H).fill(-1), across = new Int32Array(W * H).fill(-1), down = new Int32Array(W * H).fill(-1), next = new Map();
  const corner = (x, y) => { const i = y * W + x; if (node[i] < 0) node[i] = pts.push([x, y]) - 1; return node[i]; };
  // Rim points keep clear of the nodes, which avoids sliver triangles.
  const t = (a, b) => Math.min(0.94, Math.max(0.06, a / (a - b)));
  const top = (x, y) => { const i = y * W + x; if (across[i] < 0) across[i] = pts.push([x + t(v[i], v[i + 1]), y]) - 1; return across[i]; };
  const left = (x, y) => { const i = y * W + x; if (down[i] < 0) down[i] = pts.push([x, y + t(v[i], v[i + W])]) - 1; return down[i]; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, s = [v[i] > 0, v[i + 1] > 0, v[i + W + 1] > 0, v[i + W] > 0], n = s[0] + s[1] + s[2] + s[3];
    if (!n) continue;
    const C = [() => corner(x, y), () => corner(x + 1, y), () => corner(x + 1, y + 1), () => corner(x, y + 1)];
    if (n === 4) { const [a, b, c, d] = C.map((q) => q()); (x + y) % 2 ? tris.push(a, b, c, a, c, d) : tris.push(a, b, d, b, c, d); continue; }
    const E = [() => top(x, y), () => left(x + 1, y), () => top(x, y + 1), () => left(x, y)];
    // Walk the cell; each run of solid corners becomes its own polygon.
    for (let k = 0; k < 4; k++) {
      if (!s[k] || s[(k + 3) % 4]) continue;
      const first = E[(k + 3) % 4](), poly = [first];
      let j = k;
      while (s[j % 4]) poly.push(C[j++ % 4]());
      const last = E[(j + 3) % 4]();
      poly.push(last);
      for (let q = 1; q < poly.length - 1; q++) tris.push(poly[0], poly[q], poly[q + 1]);
      next.set(last, first);
    }
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    let k = next.keys().next().value;
    while (next.has(k)) { loop.push(k); const n = next.get(k); next.delete(k); k = n; }
    loops.push(loop);
  }
  // Taubin smoothing: takes out the grid's stair steps without shrinking.
  for (let r = 0; r < smooth * 2; r++) {
    const f = r % 2 ? -0.53 : 0.5;
    for (const loop of loops) {
      const old = loop.map((i) => pts[i]), n = old.length;
      loop.forEach((i, k) => { const a = old[(k + n - 1) % n], b = old[(k + 1) % n], p = old[k]; pts[i] = [p[0] + f * ((a[0] + b[0]) / 2 - p[0]), p[1] + f * ((a[1] + b[1]) / 2 - p[1])]; });
    }
  }
  return { pts, tris, loops: loops.filter((l) => l.length > 2) };
}

/** Distance from every point to the nearest rim segment, capped at `max`. */
export function toRim({ pts, loops }, max) {
  const out = new Float32Array(pts.length).fill(max), bins = new Map(), size = Math.max(1, max / 2), key = (x, y) => x * 65536 + y;
  for (const loop of loops) loop.forEach((i, k) => {
    out[i] = 0;
    const a = pts[i], b = pts[loop[(k + 1) % loop.length]], id = key(Math.floor((a[0] + b[0]) / 2 / size) + 8, Math.floor((a[1] + b[1]) / 2 / size) + 8);
    if (!bins.has(id)) bins.set(id, []);
    bins.get(id).push([a, b]);
  });
  pts.forEach((p, i) => {
    if (!out[i]) return;
    const cx = Math.floor(p[0] / size) + 8, cy = Math.floor(p[1] / size) + 8;
    let best = max;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) for (const [a, b] of bins.get(key(x, y)) ?? []) {
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
    }
    out[i] = best;
  });
  return out;
}
