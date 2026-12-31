import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, windowOf } from '../src/app/virtual.js';

test('rows hold every item once, and headings stand alone', () => {
  const heads = new Set([0, 5, 6, 20]),
    L = layout(50, 640, { min: 150, gap: 10, row: (w) => w + 20, head: (i) => heads.has(i), headRow: 30 });
  assert.equal(L.cols, 4);
  assert.equal(L.cell, 152.5);
  assert.deepEqual(
    L.rows.flatMap((r) => Array.from({ length: r.to - r.from }, (_, k) => r.from + k)),
    Array.from({ length: 50 }, (_, i) => i),
  );
  for (const r of L.rows) assert.ok(r.top ? r.to - r.from === 1 && heads.has(r.from) : r.to - r.from <= 4);
  const last = L.rows.at(-1);
  assert.equal(L.height, last.y + last.h);
});

test('only rows in view are kept', () => {
  const { rows } = layout(100000, 1000, { min: 190, gap: 10, row: 200 });
  const [a, b] = windowOf(rows, 1000000, 1000900);
  assert.ok(b - a <= 30 && a > 0);
  assert.ok(
    rows.filter((r) => r.y <= 1000900 && r.y + r.h >= 1000000).every((r) => r.from >= a && r.to <= b),
  );
  assert.deepEqual(windowOf([], 0, 100), [0, 0]);
  assert.deepEqual(windowOf(rows, -500, -10), [0, 0]);
});
