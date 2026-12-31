import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spot } from '../src/app/place.js';
import { toHsv, toHex, readHex } from '../src/app/hex.js';
import { generate, render, nearestTincture } from '../src/core/index.js';

test('a floating box always stays inside the window', () => {
  for (const [W, H] of [
    [375, 667],
    [1440, 900],
    [2000, 1100],
  ])
    for (const [w, h] of [
      [300, 180],
      [304, 560],
    ])
      for (const centre of [true, false])
        for (let i = 0; i <= 10; i++)
          for (let j = 0; j <= 10; j++) {
            const left = ((W - 24) * i) / 10;
            const top = ((H - 24) * j) / 10;
            const [x, y] = spot({ left, top, right: left + 24, bottom: top + 24 }, w, h, W, H, { centre });
            assert.ok(x >= 8 && y >= 8 && x + w <= W - 8 && y + h <= H - 8, `${[W, H, w, h, i, j, x, y]}`);
          }
});
test('colours survive the trip through the picker', () => {
  for (let i = 0; i < 4096; i += 7) {
    const hex = `#${(i * 4099).toString(16).padStart(6, '0').slice(-6)}`;
    assert.equal(toHex(toHsv(hex)), hex);
  }
});
test('the picker reads the ways people write a hex colour', () => {
  assert.equal(readHex('#ABCDEF'), '#abcdef');
  assert.equal(readHex(' abcdef '), '#abcdef');
  assert.equal(readHex('#abc'), '#aabbcc');
  for (const bad of ['', 'red', '#12', '#12345g']) assert.ok(!readHex(bad), bad);
});
test('a paint on a group covers every symbol in it, and one symbol can differ', () => {
  const d = generate('x', { blazon: 'Azure, three mullets Or' });
  const svg = render(d, {
    form: 'shield',
    style: 'flat',
    fills: { charges: '#12ab34', 'charges.1': '#cd5678' },
  });
  assert.ok(svg.includes('#12ab34') && svg.includes('#cd5678'));
  assert.notEqual(nearestTincture('#ff0000', undefined, ['gules']), 'gules');
  assert.equal(nearestTincture('#ff1020'), 'gules');
});
