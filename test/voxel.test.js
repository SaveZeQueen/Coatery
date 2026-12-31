// Voxel models must be closed and face outward, like the smooth ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { voxels } from '../src/app/voxel.js';
import { CLEAR } from '../src/core/pixel.js';

test('a voxel model has the right volume and every face points outward', () => {
  const cols = 9;
  const rows = 7;
  const px = new Int32Array(cols * rows).fill(CLEAR);
  const slab = 2;
  let volume = 0;
  for (let i = 0; i < px.length; i++) {
    if (i % 5 === 0) continue;
    px[i] = i % 2 ? 0xff0000 : 0x00ff00;
    volume += slab;
  }
  const m = voxels({ px, cols, rows, slab, size: 1 });
  const at = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
  let sum = 0;
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [at(m.idx[i]), at(m.idx[i + 1]), at(m.idx[i + 2])];
    const u = b.map((v, k) => v - a[k]);
    const w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    // The winding must agree with the stored normal.
    const facing = n.reduce((s, v, k) => s + v * m.nor[m.idx[i] * 3 + k], 0);
    assert.ok(facing > 0);
    sum += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
  }
  // Only a closed surface facing outward encloses exactly this much.
  assert.ok(Math.abs(sum - volume) < 1e-6, `${sum} is not ${volume}`);
});
