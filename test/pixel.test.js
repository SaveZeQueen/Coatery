// Pixel art: clean dots, the right outlines, and no shading outside wax.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { generate, render, dots, pixelate, pixelSvg, SAMPLES, FORMS } from '../src/core/index.js';
import { CLEAR, tintOf } from '../src/core/pixel.js';

const { Resvg } = createRequire(import.meta.url)('@resvg/resvg-js');
const make = (seed, options) => {
  const svg = render(generate(seed, options.rules), { style: 'pixel', ...options });
  const grid = dots(svg);
  const size = `width="${grid.cols * SAMPLES}" height="${grid.rows * SAMPLES}"`;
  const { pixels } = new Resvg(svg.replace('<svg ', `<svg ${size} `)).render();
  return { svg, grid, px: pixelate(pixels, grid) };
};

test('every form becomes dots at the scale asked for', () => {
  for (const form of FORMS) {
    const { svg, grid, px } = make(`form-${form}`, { form, tune: { pixel: 48 } });
    assert.equal(px.length, grid.cols * grid.rows);
    assert.ok(
      px.some((c) => c !== CLEAR),
      form,
    );
    const out = pixelSvg(svg, px, grid);
    assert.match(out, /^<svg /);
    assert.ok(!/NaN|undefined/.test(out));
  }
  const wide = (pixel) => make('scale', { form: 'shield', tune: { pixel } }).grid.cols;
  assert.ok(wide(128) > wide(32) * 3);
});

test('flat art uses only a handful of colours', () => {
  for (let i = 0; i < 12; i++) {
    const { px } = make(`flat${i}`, { form: 'shield', rules: { marshal: 'simple' } });
    assert.ok(new Set(px).size <= 24, `seed flat${i} has ${new Set(px).size} colours`);
  }
});

test('outlines are tinted, dark or absent', () => {
  const opt = (outline) => ({ form: 'shield', rules: { blazon: 'Gules, a roundel Or' }, tune: { outline } });
  const ink = 0x1b1626;
  assert.ok(!new Set(make('o', opt('tinted')).px).has(ink));
  assert.ok(new Set(make('o', opt('dark')).px).has(ink));
  assert.equal(make('o', opt('none')).grid.lines.length, 0);
  // A bad value from a link falls back to the usual outline.
  assert.equal(make('o', opt('<b>')).grid.outline, 'tinted');
});

test('a tint is darker, except on near-black where it is lighter', () => {
  const sum = (hex) => [1, 3, 5].reduce((s, i) => s + parseInt(hex.slice(i, i + 2), 16), 0);
  assert.ok(sum(tintOf('#e8b923')) < sum('#e8b923'));
  assert.ok(sum(tintOf('#101014')) > sum('#101014'));
});

test('only wax is shaded', () => {
  assert.equal(make('s', { form: 'seal' }).grid.wax.length, 5);
  assert.equal(make('s', { form: 'shield' }).grid.wax, undefined);
});
