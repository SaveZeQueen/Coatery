import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generate,
  render,
  pickParts,
  coloursOf,
  FORMS,
  STYLES,
  FONTS,
  MANTLES,
  HELMS,
  CROWNS,
  FLANKS,
  RIBBONS,
  BACKDROPS,
  FRAMES,
  STANDS,
  WAX,
  BORDERS,
  LAYOUTS,
  SHAPES,
  CHARGES,
} from '../src/core/index.js';
import { clean } from './helpers/render.js';

const TABLES = {
  mantle: MANTLES,
  helm: HELMS,
  crown: CROWNS,
  flank: FLANKS,
  ribbon: RIBBONS,
  backdrop: BACKDROPS,
  frame: FRAMES,
  stand: STANDS,
  border: BORDERS,
};

test('every dressing can be chosen, is kept and renders cleanly', () => {
  for (const [part, table] of Object.entries(TABLES))
    for (const id of Object.keys(table)) {
      const d = generate(`${part}${id}`);
      assert.equal(pickParts(d, { [part]: id })[part], id);
      for (const pass of [undefined, 'relief', 'metal'])
        clean(render(d, { form: 'arms', parts: { [part]: id }, pass, face: !!pass }));
    }
  for (const c of Object.values(CHARGES).filter((c) => c.stands))
    clean(render(generate('s'), { form: 'arms', parts: { supporters: c.id } }));
});

test('every layout and wax renders', () => {
  for (const [form, set] of Object.entries(LAYOUTS))
    for (const layout of Object.keys(set))
      for (let i = 0; i < 6; i++) clean(render(generate(`${layout}${i}`), { form, parts: { layout } }));
  for (const wax of Object.keys(WAX))
    for (const flow of [0, 1, 2])
      for (const shape of Object.keys(SHAPES.seal))
        clean(render(generate(wax), { form: 'seal', shape, parts: { wax, flow } }));
});

test('colours, fills, layers and nudges change the drawing', () => {
  const d = generate('x', { blazon: 'Azure, a bend Or between two mullets argent.' }),
    opt = { style: 'flat', palette: 'classic', idPrefix: 'q', pick: true },
    base = render(d, opt);
  assert.match(render(d, { ...opt, colors: { azure: '#123456' } }), /#123456/);
  assert.equal(coloursOf(d, { palette: 'classic', colors: { azure: '#123456' } }).azure, '#123456');
  for (const key of ['field.0', 'ordinary', 'charges.0', 'charges.1']) {
    assert.match(base, new RegExp(`data-k="${key}"`));
    const one = render(d, { ...opt, fills: { [key]: '#abc123' } });
    assert.match(one, new RegExp(`#abc123"[^>]*data-k="${key}"`), key);
    assert.equal(one.split('#abc123').length, 2, `${key} alone is recoloured`);
  }
  const layered = render(d, {
    ...opt,
    layers: [
      { id: 'a', kind: 'charge', charge: 'lion', t: 'gules', x: 0, y: 0.1, s: 0.3 },
      { id: 'b', kind: 'text', text: '<1778>', t: 'or', x: 0, y: 0, s: 0.4, r: 12 },
    ],
  });
  clean(layered);
  assert.match(layered, /data-k="layer.a.0"/);
  assert.match(layered, /&#60;1778&#62;/);
  assert.notEqual(render(d, { ...opt, nudge: { charges: { x: 0.1, y: 0, s: 1.2, r: 20 } } }), base);
});

test('fills and fonts work in every style and form', () => {
  const d = generate('fill-me', { blazon: 'Per pale gules and argent, three lions rampant counterchanged.' });
  for (const style of Object.keys(STYLES))
    for (const form of FORMS)
      for (const pass of [undefined, 'metal'])
        clean(
          render(d, {
            style,
            form,
            pass,
            pick: true,
            tune: { line: 1.5, shade: 0.5, texture: 0 },
            fills: { 'field.0': '#88aa22', 'charges.0': '#ffffff', 'charges.1.a': '#222222', wax: '#113355' },
          }),
        );
  for (const font of [...Object.keys(FONTS), 'My "Font"']) clean(render(d, { form: 'arms', font }));
});

test('values from a shared link cannot inject markup', () => {
  const bad = '"><img src=x onerror=alert(1)>',
    d = generate('safe', { blazon: 'Azure, a lion rampant Or.' });
  const svg = render(d, {
    form: 'arms',
    pick: true,
    colors: { azure: bad },
    fills: { 'field.0': bad },
    ground: bad,
    font: bad,
    tune: { line: bad },
    parts: { helm: bad, border: bad, flow: bad },
    nudge: { charges: { x: bad } },
    style: bad,
    palette: bad,
    shape: bad,
    layers: [
      { id: bad, kind: 'text', text: bad, t: bad, font: bad, x: bad },
      { id: 'c', kind: 'charge', charge: 'lion', t: bad, s: bad },
    ],
  });
  clean(svg);
  assert.ok(!/<img/.test(svg));
});
