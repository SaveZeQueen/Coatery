import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generate,
  render,
  readBlazon,
  writeBlazon,
  PALETTES,
  CHARGES,
  THEMES,
  METALS,
  COLOURS,
  DIVISIONS,
  VARIATIONS,
  ORDINARIES,
  PERIPHERALS,
  TINCTURES,
  BlazonError,
} from '../src/core/index.js';
import { lawful, fieldTinctures } from '../src/core/grammar.js';
import { lightness } from '../src/core/tinctures.js';

const N = 3000,
  seeds = Array.from({ length: N }, (_, i) => `test-${i}`);
const simples = (c) => (c.type === 'simple' ? [c] : [...c.parts, c.over].filter(Boolean).flatMap(simples));

test('the same seed gives the same design and drawing', () => {
  const a = generate('Aldermere'),
    b = generate('Aldermere');
  assert.deepEqual(a, b);
  assert.equal(render(a, { idPrefix: 'x' }), render(b, { idPrefix: 'x' }));
  assert.notEqual(a.blazon, generate('Aldermere2').blazon);
});

test('every generated blazon reads back to the same tree', () => {
  for (const s of seeds) {
    const d = generate(s);
    assert.deepEqual(readBlazon(d.blazon), d.coat, d.blazon);
  }
});

test('generated coats are varied', () => {
  assert.ok(new Set(seeds.map((s) => generate(s).blazon)).size > N * 0.97);
});

test('the rule of tincture holds unless it is switched off', () => {
  const check = (t, bg, d) => t && assert.ok(lawful(t, bg), `${t} on ${bg}: ${d.blazon}`);
  for (const s of seeds) {
    const d = generate(s);
    for (const c of simples(d.coat)) {
      const bg = fieldTinctures(c.field);
      check(c.ordinary?.t, bg, d);
      check(c.charges?.t, bg, d);
      for (const x of [c.ordinary, ...c.edges]) if (x?.on) check(x.on.t, [x.t], d);
      for (const e of c.edges) check(e.t, bg, d);
    }
  }
});

test('metals stay lighter than colours in every palette', () => {
  for (const [id, p] of Object.entries(PALETTES)) {
    const light = Math.min(...METALS.map((t) => lightness(p[t]))),
      dark = Math.max(...COLOURS.map((t) => lightness(p[t])));
    assert.ok(light - dark > 12, `${id}: ${light.toFixed(0)} vs ${dark.toFixed(0)}`);
  }
});

test('locked choices are kept', () => {
  for (let i = 0; i < 40; i++) {
    for (const charge of Object.keys(CHARGES))
      assert.equal(generate(`l${i}`, { charge }).coat.type, 'simple');
    for (const field of [...Object.keys(DIVISIONS), ...Object.keys(VARIATIONS)])
      assert.equal(generate(`l${i}`, { field }).coat.field.kind, field);
    for (const field of Object.keys(TINCTURES))
      assert.equal(generate(`l${i}`, { field }).coat.field.t, field);
    for (const ordinary of Object.keys(ORDINARIES))
      assert.equal(generate(`l${i}`, { ordinary }).coat.ordinary.kind, ordinary);
    for (const edge of Object.keys(PERIPHERALS))
      assert.equal(generate(`l${i}`, { edge, ordinary: 'fess' }).coat.edges[0].kind, edge);
    for (const marshal of ['quarterly', 'impaled'])
      assert.equal(generate(`l${i}`, { marshal }).coat.type, marshal);
    for (const theme of THEMES)
      for (const c of simples(generate(`l${i}`, { theme }).coat))
        if (c.charges) assert.ok(CHARGES[c.charges.charge].tags.includes(theme));
  }
});

test('hand-written blazons are understood', () => {
  const same = (a, b) => assert.deepEqual(readBlazon(a), readBlazon(b));
  same('azure a bend or', 'Azure, a bend Or.');
  same('Blue, a bend gold', 'Azure, a bend Or.');
  same(
    'Gules, on a chevron argent three mullets sable',
    'Gules, a chevron argent charged with three mullets sable.',
  );
  same('Argent, 3 lions gules', 'Argent, three lions rampant gules');
  assert.equal(readBlazon('Or, a cross patty gules').charges.charge, 'cross-patty');
  assert.equal(readBlazon('Or, a cross gules').ordinary.kind, 'cross');
  assert.equal(readBlazon('Tenne, a sun Or').field.t, 'tenne');
  assert.equal(
    writeBlazon(readBlazon('azure, a fess wavy argent between three fish or')),
    'Azure, a fess wavy argent between three fishes naiant Or.',
  );
});

test('mistakes in a blazon are explained', () => {
  for (const [text, msg] of [
    ['', /Write a blazon/],
    ['Azure, a bend', /tincture.*the end/],
    ['Azure, a zeppelin Or', /zeppelin/],
    ['Mauve', /field/],
    ['Azure, a bend Or, a fess Or', /Only one ordinary/],
  ])
    assert.throws(
      () => readBlazon(text),
      (e) => e instanceof BlazonError && msg.test(e.message),
      text,
    );
});
