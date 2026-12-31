import test from 'node:test';
import assert from 'node:assert/strict';
import { cut, toRim } from '../src/app/mesh.js';

const grid = (W, H, f) => Float32Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)));
const ring = (n) => grid(n, n, (x, y) => { const d = Math.hypot(x - n / 2, y - n / 2); return Math.max(-0.5, Math.min(0.5, Math.min(n * 0.42 - d, d - n * 0.2))); });

test('a plate is closed, turns one way and has the right area', () => {
  const n = 120, m = cut(ring(n), n, n), edges = new Map();
  let area = 0;
  for (let i = 0; i < m.tris.length; i += 3) {
    const t = m.tris.slice(i, i + 3), [a, b, c] = t.map((k) => m.pts[k]), s = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    assert.ok(s > -0.02, 'no triangle is flipped');
    area += s;
    t.forEach((p, k) => { const e = `${p},${t[(k + 1) % 3]}`; assert.ok(!edges.has(e)); edges.set(e, 1); });
  }
  const want = Math.PI * (0.42 ** 2 - 0.2 ** 2) * n * n;
  assert.ok(Math.abs(area / want - 1) < 0.01, `${area} against ${want}`);
  assert.equal(m.loops.length, 2);
  const rim = new Set(m.loops.flatMap((l) => l.map((p, k) => `${p},${l[(k + 1) % l.length]}`))), open = [...edges.keys()].filter((e) => !edges.has(e.split(',').reverse().join(',')));
  assert.equal(open.length, rim.size, 'every open edge lies on the rim');
  assert.ok(open.every((e) => rim.has(e) || rim.has(e.split(',').reverse().join(','))));
});

test('the outline is smooth and distances are right', () => {
  const n = 120, m = cut(ring(n), n, n), d = toRim(m, 8);
  for (const l of m.loops) for (const i of l) { const r = Math.hypot(m.pts[i][0] - n / 2, m.pts[i][1] - n / 2); assert.ok(Math.min(Math.abs(r - n * 0.42), Math.abs(r - n * 0.2)) < 0.12); }
  m.pts.forEach((p, i) => { const r = Math.hypot(p[0] - n / 2, p[1] - n / 2), want = Math.max(0, Math.min(8, n * 0.42 - r, r - n * 0.2)); assert.ok(Math.abs(d[i] - want) < 0.25, `${d[i]} ${want}`); });
});

test('cells whose corners touch diagonally stay separate', () => {
  const m = cut(grid(4, 4, (x, y) => ((x === 1 && y === 1) || (x === 2 && y === 2) ? 0.5 : -0.5)), 4, 4, 0);
  assert.equal(m.loops.length, 2);
});
