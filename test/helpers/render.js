import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, render, STYLES, PALETTES, SHAPES } from '../../src/core/index.js';

export const clean = (svg) => {
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|\[object/);
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  for (const [, ref] of svg.matchAll(/(?:url\(#|href="#)([^)"]+)/g))
    assert.ok(ids.includes(ref), `#${ref} is defined`);
};

export const checkForm = (form) =>
  test(`${form} renders cleanly in every style, shape and palette`, () => {
    let i = 0;
    {
      for (const style of Object.keys(STYLES))
        for (let k = 0; k < 12; k++) clean(render(generate(`r${i++}`), { form, style }));
      for (const shape of Object.keys(SHAPES[form]))
        for (const pass of [undefined, 'relief', 'metal'])
          for (let k = 0; k < 3; k++) clean(render(generate(`s${i++}`), { form, shape, pass, face: !!pass }));
      for (const palette of Object.keys(PALETTES)) clean(render(generate(`p${i++}`), { form, palette }));
    }
  });
