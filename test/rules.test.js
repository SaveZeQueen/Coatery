// The rule of tincture at its three settings, and seeds from before the newer symbols.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CHARGES, pickParts, clashes, mend, generate, readBlazon, writeBlazon } from '../src/core/index.js';

const read = (t) => readBlazon(t);

test('a symbol on a field of metal and colour is only a partial clash', () => {
  const coat = read('Per bend sinister argent and sable, an eagle displayed Or.');
  assert.equal(clashes(coat).length, 0);
  assert.deepEqual(clashes(coat, true), [{ part: 'charges', t: 'or', on: 'argent' }]);
  assert.equal(mend(coat).charges.t, 'counterchanged');
  assert.equal(clashes(read('Argent, an eagle displayed Or.')).length, 1);
  assert.equal(clashes(read('Azure, an eagle displayed Or.'), true).length, 0);
});

test('strict arms never clash, and still read back from their blazon', () => {
  let partly = 0;
  for (let i = 0; i < 1200; i++) {
    const seed = `2-r${i}`;
    const usual = generate(seed).coat;
    assert.equal(clashes(usual).length, 0, seed);
    if (clashes(usual, true).length) partly++;
    const d = generate(seed, { strict: 'full' });
    assert.equal(clashes(d.coat, true).length, 0, d.blazon);
    assert.deepEqual(readBlazon(d.blazon), d.coat, d.blazon);
  }
  assert.ok(partly > 100);
});

test('mending arms made without the rule leaves nothing broken', () => {
  for (let i = 0; i < 1200; i++) {
    const fixed = mend(generate(`2-m${i}`, { strict: false }).coat);
    assert.equal(clashes(fixed, true).length, 0, writeBlazon(fixed));
  }
});

test('newer symbols only appear for seeds of the second edition', () => {
  const grown = (pre, opt) =>
    Array.from({ length: 900 }, (_, i) =>
      JSON.stringify(generate(`${pre}${i}`, { theme: 'beast', ...opt }).coat),
    );
  const fresh = Object.values(CHARGES)
    .filter((c) => c.since > 1)
    .map((c) => `"charge":"${c.id}"`);
  const has = (list) => fresh.filter((id) => list.some((s) => s.includes(id))).length;
  assert.equal(has(grown('s')), 0);
  for (let i = 0; i < 900; i++) {
    const { supporters } = pickParts(generate(`s${i}`));
    assert.ok(supporters === 'none' || CHARGES[supporters].since === 1, supporters);
  }
  assert.ok(has(grown('2-')) > 8);
  assert.ok(has(grown('s', { edition: 2 })) > 8);
});

test('seeds from before keep their names and arms', () => {
  let s = '';
  for (let i = 0; i < 3000; i++) s += generate(`g${i}`).blazon + generate(`g${i}`).name;
  assert.equal(createHash('md5').update(s).digest('hex'), '5be95904e2d83e110e8d987d76fe2c2d');
});

test('every symbol has its own words, which read back', () => {
  for (const c of Object.values(CHARGES)) {
    for (const n of [1, 3]) {
      const coat = generate('w', {
        charge: c.id,
        field: 'azure',
        ordinary: 'none',
        edge: 'none',
        count: n,
      }).coat;
      assert.deepEqual(read(writeBlazon(coat)), coat, c.id);
    }
  }
});
