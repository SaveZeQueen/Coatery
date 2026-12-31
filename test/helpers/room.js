import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, DIVISIONS, VARIATIONS, ORDINARIES, PERIPHERALS, LINES } from '../../src/core/index.js';
import { fit, depth } from '../../src/core/geom.js';
import { region, ordinary, peripheral, fieldPieces } from '../../src/core/field.js';

export const checkRoom = (form) =>
  test(`every ordinary, line and charge count finds room in every ${form}`, () => {
    for (const S of Object.values(SHAPES[form])) {
      const R = region(S.poly),
        at = `${form}/${S.id}`;
      const ok = (slots, n, what) => {
        // Flags cut away at the fly may leave that end empty.
        if (form === 'flag' && !['ensign', 'square'].includes(S.id) && / /.test(what))
          assert.ok(slots.length);
        else assert.equal(slots.length, n, `${at} ${what} x${n}`);
        for (const q of slots)
          assert.ok(q.s > 3 && depth(S.poly, q.x, q.y) > 0, `${at} ${what}: ${JSON.stringify(q)}`);
      };
      for (let n = 1; n <= 12; n++) ok(fit(S.poly, n), n, 'charges');
      for (const [kind, O] of Object.entries(ORDINARIES))
        for (const line of O.line ? Object.keys(LINES) : ['straight']) {
          const g = ordinary({ kind, line }, R);
          assert.ok(g.polys.flat(2).every(Number.isFinite), `${at} ${kind} ${line}`);
          if (line === 'straight') {
            for (const n of new Set(O.on)) ok(g.slots(n), n, `on ${kind}`);
            for (const n of new Set(O.free)) ok(g.around(n), n, `around ${kind}`);
          }
        }
      for (const [kind, E] of Object.entries(PERIPHERALS))
        for (const n of new Set(E.on.filter(Boolean)))
          assert.equal(peripheral({ kind, line: 'straight' }, R).slots(n).length, n, `${at} ${kind}`);
      for (const [type, set] of [
        ['division', DIVISIONS],
        ['variation', VARIATIONS],
      ])
        for (const kind of Object.keys(set))
          assert.ok(
            fieldPieces({ type, kind, line: 'wavy', n: 6, t: ['or', 'gules'] }, R).length,
            `${at} ${kind}`,
          );
    }
  });
