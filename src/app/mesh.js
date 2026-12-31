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

// ---- Shells ----
// Every shell is { pos, uv, idx, nor }, ready to hand to the GPU. Triangles run
// anticlockwise seen from outside; get that wrong and the side vanishes.

const shell = (pos, uv, idx) => ({ pos: Float32Array.from(pos), uv: uv && Float32Array.from(uv), idx: Uint32Array.from(idx), nor: normals(pos, idx) });
/** Smooth normals, weighted by triangle area. */
function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
/** The face (or the back) of a plate. `at` holds x, y and `z` the heights. */
export function surface({ at, uv, tris }, z, back) {
  const pos = new Float32Array(at.length * 3), tex = new Float32Array(at.length * 2), idx = new Uint32Array(tris.length);
  at.forEach(([x, y], i) => { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z[i]; tex[i * 2] = uv[i][0]; tex[i * 2 + 1] = uv[i][1]; });
  for (let i = 0; i < tris.length; i += 3) { idx[i] = tris[i]; idx[i + 1] = tris[i + (back ? 1 : 2)]; idx[i + 2] = tris[i + (back ? 2 : 1)]; }
  return shell(pos, tex, idx);
}
/** The sides, joining face and back along every outline. */
export function wall({ at, uv, loops }, z, zb) {
  const pos = [], tex = [], idx = [];
  for (const loop of loops) {
    const base = pos.length / 3, n = loop.length;
    for (const i of loop) { pos.push(at[i][0], at[i][1], z[i], at[i][0], at[i][1], zb[i]); tex.push(...uv[i], ...uv[i]); }
    for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  return shell(pos, tex, idx);
}
/** A round moulding of radius `r` swept along points [x, y, z]. */
export function moulding(P, r) {
  const n = P.length, K = 10, pos = [], idx = [], unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  P.forEach((p, i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], d0 = unit(p[0] - a[0], p[1] - a[1]), d1 = unit(b[0] - p[0], b[1] - p[1]), t = unit(d0[0] + d1[0], d0[1] + d1[1]);
    const miter = Math.min(1.7, 1 / Math.max(0.5, t[0] * d1[0] + t[1] * d1[1]));
    for (let k = 0; k < K; k++) { const q = (k / K) * Math.PI * 2; pos.push(p[0] - t[1] * Math.cos(q) * r * miter, p[1] + t[0] * Math.cos(q) * r * miter, p[2] + Math.sin(q) * r); }
  });
  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const j = (i + 1) % n, l = (k + 1) % K, a = i * K + k, b = i * K + l, c = j * K + k, d = j * K + l; idx.push(a, b, c, b, d, c); }
  return shell(pos, null, idx);
}
