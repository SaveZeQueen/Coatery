// The pieces that the picture menus lean on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate, render, CHARGES, THEMES, STYLES, MANTLES, HELMS, LAYOUTS } from '../src/core/index.js';

const samples = readFileSync(new URL('../src/app/samples.js', import.meta.url), 'utf8');
const viewBox = (svg) => /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number);

test('every theme has an example symbol that belongs to it', () => {
  const table = /const THEMED = (\{[\s\S]*?\});/.exec(samples)[1];
  const themed = Object.fromEntries([...table.matchAll(/(\w+): '([\w-]+)'/g)].map((m) => [m[1], m[2]]));
  for (const t of Array.isArray(THEMES) ? THEMES : Object.keys(THEMES))
    assert.ok(CHARGES[themed[t]]?.tags.includes(t), t);
});
test('the blazons of the examples can be read', () => {
  const list = [...samples.matchAll(/'([^'\n]+ [^'\n]+\.)'/g)].map((m) => m[1]);
  assert.ok(list.length >= 8);
  for (const blazon of list) assert.ok(generate('a', { blazon }).coat, blazon);
});
test('a close-up shows less than the whole, and an unknown one shows all of it', () => {
  const d = generate('focus');
  const all = viewBox(render(d, { form: 'arms' }));
  for (const focus of ['helm', 'crown', 'crest', 'shield', 'stand', 'ribbon']) {
    const near = viewBox(render(d, { form: 'arms', focus }));
    assert.ok(near[2] * near[3] < all[2] * all[3] * 0.6, focus);
  }
  assert.deepEqual(viewBox(render(d, { form: 'arms', focus: 'toString' })), all);
  assert.ok(LAYOUTS.flag);
});
test('every mantling draws in every style', () => {
  const d = generate('mantle', { blazon: 'Per pale sable and Or, an eagle displayed counterchanged.' });
  for (const mantle of Object.keys(MANTLES))
    for (const style of Object.keys(STYLES)) {
      const svg = render(d, { form: 'arms', style, parts: { mantle, helm: Object.keys(HELMS)[0] } });
      assert.ok(!/NaN|undefined/.test(svg), `${mantle} ${style}`);
    }
});
test('black parts of a counterchanged symbol keep light lines', () => {
  const draw = (blazon) => render(generate('a', { blazon }), { form: 'shield', style: 'engraved' });
  const halves = draw('Per pale argent and sable, an eagle displayed counterchanged.');
  const plain = draw('Argent, an eagle displayed gules.');
  assert.ok(!/NaN|undefined/.test(halves));
  // The details are drawn once for each colour of the field.
  const masks = (s) => s.match(/<(mask|clipPath)/g).length;
  assert.ok(masks(halves) > masks(plain));
});
