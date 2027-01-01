import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARGES, FAMOUS, readBlazon, generate, render } from '../src/core/index.js';

test('every historic blazon reads, writes back the same, and draws', () => {
  for (const [id, f] of Object.entries(FAMOUS)) {
    const coat = readBlazon(f.blazon);
    const d = generate(id, { blazon: f.blazon, name: f.name, motto: f.name });
    assert.deepEqual(readBlazon(d.blazon), coat, `${id}: ${d.blazon}`);
    const svg = render(d, { form: 'shield' });
    assert.ok(svg.startsWith('<svg') && !/NaN|undefined/.test(svg), id);
    for (const k of ['name', 'who', 'note']) assert.ok(f[k] && !f[k].includes('\u2014'), `${id} ${k}`);
  }
});
