// The editor's tool panels. Each returns fresh DOM for the current state.
import {
  SHAPES,
  STYLES,
  PALETTES,
  ROLES,
  TINCTURES,
  SOLIDS,
  FURS,
  DIVISIONS,
  VARIATIONS,
  ORDINARIES,
  PERIPHERALS,
  CHARGES,
  THEMES,
  LINES,
  FONTS,
  LAYOUTS,
  PIXEL_OUTLINES,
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
  tincturesOf,
  clashes,
  mend,
  fontOf,
  pickLook,
  pickParts,
  pickShape,
  writeBlazon,
  readBlazon,
  nearestTincture,
} from '../core/index.js';
import { state, quality, saveQuality, GRAMMAR, DEFAULTS, newSeed } from './state.js';
import { FINISHES, COATS, QUALITY, PRESETS } from './models.js';
import { LIGHTS } from './viewer.js';
import {
  h,
  cap,
  icon,
  iconButton,
  select,
  slider,
  field,
  check,
  segment,
  plainly,
  colour,
  dye,
  dyes,
  symbolButton,
  pickSymbol,
  glyph,
  chargeName,
  fold,
  section,
  toast,
} from './ui.js';
import { choice } from './chooser.js';
import { example, finishBall, coatBall, lightBall } from './samples.js';
import { useFont, addFont, dropFont } from './fonts.js';
import { plate, sizeFor } from './press.js';
import { fonts } from './library.js';
import { labelOf } from './labels.js';
import { virtual } from './virtual.js';
import { tool, setTool, pour, pick } from './stage.js';

/** [id, name] pairs for a menu, from one of the core tables. */
const named = (o) => Object.entries(o).map(([k, v]) => [k, cap(v.name ?? k)]);
/** Where the outline of the current form is kept in the state. */
const shapeKey = () => `shape.${state.form === 'arms' ? 'shield' : state.form}`;
export const FORM_NAMES = {
  shield: 'Shield',
  arms: 'Full arms',
  banner: 'Banner',
  flag: 'Flag',
  badge: 'Badge',
  icon: 'Icon',
  seal: 'Wax seal',
  token: 'Board piece',
};
let app;
/** Receive the shared app object from main.js. */
export const connect = (a) => {
  app = a;
};
/** Change the state and save, which redraws the page. */
const set = (patch) => {
  Object.assign(state, patch);
  app.save();
};

// ---- Arms ----
const editing = { part: 0 };
/** Every tincture in a coat, by the key of the part it paints. */
const tints = (c) => ({
  ...Object.fromEntries([c.field.t].flat().map((t, i) => [`field.${i}`, t])),
  semy: c.field.ct,
  ordinary: c.ordinary?.t,
  on: c.ordinary?.on?.t,
  charges: c.charges?.t,
  ...Object.fromEntries(
    c.edges.flatMap((e, i) => [
      [`edge.${i}`, e.t],
      [`edge.${i}.on`, e.on?.t],
    ]),
  ),
});
/** How the keys of the coat being edited begin, when arms are combined. */
const prefix = (coat) => {
  if (coat.type === 'simple') return '';
  return editing.part === 2 && coat.over ? 'over.' : `p${Math.min(1, editing.part)}.`;
};
/** Set while an edit is only being tried out, for the pictures in a menu. */
let trial = null;
/**
 * The picture for each choice in a menu that edits the coat: the arms as they
 * would be if run(value) were called.
 */
const tried = (run) => (v) => {
  trial = {};
  try {
    run(v);
    if (!trial.coat) return null;
    const look = { ...app.look('shield'), fills: trial.fills, ground: '' };
    const { seed, name, motto } = app.design();
    return {
      key: JSON.stringify([trial, look, seed]),
      job: { design: { seed, name, motto, blazon: '', coat: trial.coat }, look },
    };
  } finally {
    trial = null;
  }
};
/** A menu that edits the coat, with a picture of what each choice would do. */
const part = (id, label, list, value, run, options) =>
  choice(id, label, list, value, run, { ...options, draw: tried(run) });
/** A second coat to combine with this one. It stays the same until it is used. */
let spare;
const partner = (used) => {
  const c = (spare ??= app.another());
  if (used) spare = null;
  return structuredClone(c);
};
/**
 * Change the coat itself. The result is stored as a blazon. `paint` may hold a
 * colour of the user's own for one part, as [key, colour].
 */
function edit(change, paint) {
  const coat = structuredClone(app.design().coat);
  let fills = { ...state.fills };
  const one =
    coat.type === 'simple'
      ? coat
      : editing.part === 2 && coat.over
        ? coat.over
        : coat.parts[Math.min(1, editing.part)];
  const before = tints(one);
  const type = coat.type;
  change(one, coat);
  // Areas have other names once arms are combined, so painted areas start afresh.
  if (coat.type !== type) {
    fills = {};
    if (!trial) state.nudge = {};
  }
  // A newly chosen colour replaces any paint poured over that area.
  const pre = prefix(coat);
  const after = coat.type === type ? tints(one) : before;
  for (const k of Object.keys({ ...before, ...after }))
    if (before[k] !== after[k])
      for (const q of Object.keys(fills)) if (q === pre + k || q.startsWith(`${pre}${k}.`)) delete fills[q];
  if (paint) {
    const [key, hex] = paint;
    for (const k of Object.keys(fills))
      if (k === key || new RegExp(`^${key.replaceAll('.', '\\.')}\\.\\d+$`).test(k)) delete fills[k];
    if (hex) fills[key] = hex;
  }
  if (trial) return Object.assign(trial, { coat, fills });
  state.fills = fills;
  // Editing keeps the name you see, even when the main symbol changes.
  state.name ||= app.design().name;
  state.motto ||= app.design().motto;
  set({ blazon: writeBlazon(coat) });
}
/**
 * The colour row for one part of the coat. `key` is the part's key in the
 * drawing. `apply(tincture, paint)` changes the coat and hands `paint` to edit().
 * A colour of the user's own is laid over the tincture that looks most like it,
 * leaving out the ones in `not`, so the blazon still makes sense.
 */
function tone(id, label, key, list, t, apply, { not = [], term } = {}) {
  const whole = prefix(app.design().coat) + key;
  const pal = app.palette();
  return dye(id, label, {
    list,
    t,
    pal,
    term,
    own: state.fills[whole],
    pick: (v) => apply(v, [whole, null]),
    live: (hex) => {
      state.fills[whole] = hex;
      app.live();
    },
    done: (hex) => apply(nearestTincture(hex, pal, not), [whole, hex]),
  });
}
/** The first tincture in a list that is not a fur. */
const contrast = (list) => list.find((t) => !TINCTURES[t].fur) ?? 'or';
/** A tincture for something new on the field: not in it already, and by the rule. */
function standout(bgs) {
  const metal = (t) => TINCTURES[t]?.cls === 'metal';
  const all = ['gules', 'azure', 'sable', 'vert'];
  const list = bgs.every(metal) ? all : bgs.some(metal) ? [...all, 'argent', 'or'] : ['or', 'argent'];
  return list.find((t) => !bgs.includes(t)) ?? list[0];
}
/** Controls for one group of symbols: which, how many, colour and arrangement. */
function groupBox(id, title, key, g, bgs, apply, { counts = 12, cc = false, arrange = false } = {}) {
  const other = standout(bgs);
  if (!g)
    return h(
      'button.add',
      {
        type: 'button',
        id: `add-${id}`,
        onclick: async () => {
          const c = await pickSymbol({ title });
          if (c) apply({ n: 1, charge: c, t: other });
        },
      },
      icon('plus'),
      title,
    );
  return h(
    'div.group',
    {},
    symbolButton(id, 'Symbol', g.charge, async () => {
      const c = await pickSymbol({ value: g.charge });
      if (c) apply({ ...g, charge: c });
    }),
    part(
      `${id}-n`,
      'How many',
      Array.from({ length: counts }, (_, i) => [String(i + 1), String(i + 1)]),
      String(g.n),
      (v) => {
        const o = { ...g, n: +v };
        if (+v < 2) delete o.arrange;
        apply(o);
      },
      { any: null },
    ),
    arrange && g.n > 1
      ? part(
          `${id}-a`,
          'Set',
          [
            ['in fess', 'In a row'],
            ['in pale', 'In a column'],
            ['in bend', 'On a diagonal'],
          ],
          g.arrange,
          (v) => {
            const o = { ...g };
            if (v) o.arrange = v;
            else delete o.arrange;
            apply(o);
          },
          { any: 'Best fit' },
        )
      : null,
    tone(
      id,
      'Colour',
      key,
      cc ? [...SOLIDS, 'counterchanged'] : SOLIDS,
      g.t,
      (t, paint) => apply({ ...g, t }, paint),
      { not: bgs },
    ),
    h('button.link', { type: 'button', onclick: () => apply(null) }, 'Remove these symbols'),
  );
}
/** How closely new arms keep to the rule of tincture: [value, name, what it does]. */
export const STRICTNESS = [
  ['0', 'Off', 'Any colour may lie on any other.'],
  ['1', 'Usual', 'Metal on colour, colour on metal. A field that is part of each counts as neutral.'],
  ['2', 'Strict', 'As usual, and nothing may lie even partly on its own kind.'],
];
/** The rule of tincture: how closely to keep to it, and how these arms do. */
function lawfulness(coat) {
  const found = clashes(coat, true);
  const broken = clashes(coat).length > 0;
  const name = ({ part, t, on }) => {
    const what = {
      field: 'the scattered symbols',
      ordinary: 'the band',
      charges: 'the main symbol',
      edge: 'the edge',
      on: 'the symbol on the band or edge',
    }[part];
    return `${what} is ${plainly(t)} and lies ${broken ? '' : 'partly '}on ${plainly(on)}`.replace(
      'symbols is',
      'symbols are',
    );
  };
  const worst = (broken ? clashes(coat) : found)[0];
  return section(
    ['Heraldry rules', 'rule'],
    segment(
      'Heraldry rules',
      STRICTNESS.map(([v, n]) => [v, n]),
      state.strict,
      (v) => set({ strict: v }),
      '.even',
    ),
    h('p.hint', {}, STRICTNESS.find(([v]) => v === state.strict)?.[2]),
    h(
      `p.verdict${worst ? (broken ? '.bad' : '.part') : ''}`,
      { role: 'status' },
      icon(worst ? 'info' : 'check'),
      h(
        'span',
        {},
        !worst
          ? 'These arms keep the rule throughout.'
          : `${broken ? 'These arms break the rule' : 'Fine by usual practice, but not strictly'}: ${name(worst)}.`,
      ),
    ),
    worst &&
      h(
        'button.wide',
        {
          type: 'button',
          id: 'fix-rule',
          onclick: () =>
            edit((_, c) => {
              for (const one of c.type === 'simple' ? [c] : [...c.parts, c.over].filter(Boolean))
                Object.assign(one, mend(one));
            }),
        },
        icon('bucket'),
        'Fix the colours',
      ),
  );
}
/** The Arms panel. */
function arms() {
  const design = app.design();
  const coat = design.coat;
  const multi = coat.type !== 'simple';
  const one = !multi
    ? coat
    : editing.part === 2 && coat.over
      ? coat.over
      : coat.parts[Math.min(1, editing.part)];
  const F = one.field;
  const bgs = F.type === 'plain' || F.type === 'semy' ? [F.t] : F.t;
  const cc = (F.type === 'division' || F.type === 'variation') && F.t.length === 2;
  const lineOf = (id, value, on) =>
    part(
      id,
      'Line',
      Object.keys(LINES).map((l) => [l, cap(l)]),
      value,
      on,
      { any: null, term: 'line' },
    );
  const kind = F.type === 'plain' ? 'plain' : F.type === 'semy' ? 'semy' : F.kind;
  const two = () => {
    const a = contrast(bgs);
    const b =
      bgs.find((t) => t !== a && !TINCTURES[t].fur) ?? (TINCTURES[a].cls === 'metal' ? 'gules' : 'or');
    return [a, b];
  };
  const text = h('textarea', {
    id: 'f-blazon',
    value: design.blazon,
    rows: 3,
    spellcheck: false,
    'aria-describedby': 'blazon-error',
  });
  const error = h('p.error', { id: 'blazon-error', role: 'alert' });
  text.oninput = () => {
    try {
      readBlazon(text.value);
      error.textContent = '';
      text.removeAttribute('aria-invalid');
    } catch (e) {
      error.textContent = e.message;
      text.setAttribute('aria-invalid', 'true');
    }
  };
  text.onchange = () => {
    try {
      readBlazon(text.value);
      set({ blazon: text.value.trim() });
    } catch {
      toast('Those arms could not be read, so the drawing has not changed.');
    }
  };
  return [
    multi &&
      h(
        'div.block',
        {},
        segment(
          'Which arms to edit',
          [['0', 'First'], ['1', 'Second'], ...(coat.over ? [['2', 'Centre']] : [])],
          String(Math.min(editing.part, coat.over ? 2 : 1)),
          (v) => {
            editing.part = +v;
            app.panel();
          },
        ),
      ),
    lawfulness(coat),
    section(
      ['Field', 'field'],
      part(
        'kind',
        'Pattern',
        [
          ['plain', 'Plain'],
          ['semy', 'Strewn with symbols'],
          ['Divided', named(DIVISIONS)],
          ['Patterned', named(VARIATIONS)],
        ],
        kind,
        (v) =>
          edit((c) => {
            const [a, b] = two();
            const D = DIVISIONS[v];
            const V = VARIATIONS[v];
            c.field =
              v === 'plain'
                ? { type: 'plain', t: bgs[0] }
                : v === 'semy'
                  ? { type: 'semy', t: a, charge: 'fleur-de-lis', ct: b }
                  : D
                    ? {
                        type: 'division',
                        kind: v,
                        line: D.line ? (F.line ?? 'straight') : 'straight',
                        t: D.three
                          ? [a, b, F.t?.[2] ?? ['azure', 'sable', 'gules'].find((t) => t !== a && t !== b)]
                          : [a, b],
                      }
                    : {
                        type: 'variation',
                        kind: v,
                        n: V.count ? V.count[0] : 0,
                        line: V.line ? (F.line ?? 'straight') : 'straight',
                        t: [a, b],
                      };
            // Counterchanging needs a field of two colours.
            if (!(c.field.t.length === 2 && Array.isArray(c.field.t)))
              for (const x of [c.ordinary, c.charges, ...c.edges])
                if (x?.t === 'counterchanged') x.t = TINCTURES[a].cls === 'metal' ? 'gules' : 'or';
          }),
        { any: null },
      ),
      F.type === 'variation' && F.n
        ? part(
            'pieces',
            'Pieces',
            [4, 6, 8, 10, 12].map((n) => [String(n), String(n)]),
            String(F.n),
            (v) =>
              edit((c) => {
                c.field.n = +v;
              }),
            { any: null },
          )
        : null,
      (DIVISIONS[F.kind]?.line || VARIATIONS[F.kind]?.line) &&
        lineOf('fline', F.line, (v) =>
          edit((c) => {
            c.field.line = v;
          }),
        ),
      F.type === 'plain'
        ? tone(
            'field0',
            'Colour',
            'field.0',
            [...SOLIDS, ...FURS],
            F.t,
            (t, paint) =>
              edit((c) => {
                c.field.t = t;
              }, paint),
            { term: 'tincture' },
          )
        : F.type === 'semy'
          ? [
              tone(
                'field0',
                'Colour',
                'field.0',
                SOLIDS,
                F.t,
                (t, paint) =>
                  edit((c) => {
                    c.field.t = t;
                  }, paint),
                { not: [F.ct], term: 'tincture' },
              ),
              symbolButton('semy', 'Symbol', F.charge, async () => {
                const s = await pickSymbol({ value: F.charge });
                if (s)
                  edit((c) => {
                    c.field.charge = s;
                  });
              }),
              tone(
                'semyt',
                'Symbols in',
                'semy',
                SOLIDS,
                F.ct,
                (t, paint) =>
                  edit((c) => {
                    c.field.ct = t;
                  }, paint),
                { not: [F.t] },
              ),
            ]
          : F.t.map((t0, i) =>
              tone(
                `field${i}`,
                `Colour ${i + 1}`,
                `field.${i}`,
                SOLIDS,
                t0,
                (t, paint) =>
                  edit((c) => {
                    c.field.t[i] = t;
                  }, paint),
                { not: F.t.filter((_, j) => j !== i), term: i ? undefined : 'tincture' },
              ),
            ),
    ),
    section(
      ['Band', 'band'],
      part(
        'ord',
        'Shape',
        named(ORDINARIES),
        one.ordinary?.kind,
        (v) =>
          edit((c) => {
            c.ordinary = v
              ? {
                  on: null,
                  t: standout(bgs),
                  ...c.ordinary,
                  kind: v,
                  line: ORDINARIES[v].line ? (c.ordinary?.line ?? 'straight') : 'straight',
                }
              : null;
            if (v && !ORDINARIES[v].on.length) c.ordinary.on = null;
            if (v && c.charges) delete c.charges.arrange;
          }),
        { any: 'None' },
      ),
      one.ordinary && [
        ORDINARIES[one.ordinary.kind].line &&
          lineOf('oline', one.ordinary.line, (v) =>
            edit((c) => {
              c.ordinary.line = v;
            }),
          ),
        tone(
          'ord',
          'Colour',
          'ordinary',
          cc ? [...SOLIDS, 'counterchanged'] : SOLIDS,
          one.ordinary.t,
          (t, paint) =>
            edit((c) => {
              c.ordinary.t = t;
            }, paint),
          { not: bgs },
        ),
        ORDINARIES[one.ordinary.kind].on.length > 0 &&
          groupBox(
            'on',
            'Add symbols on the band',
            'on',
            one.ordinary.on,
            [one.ordinary.t],
            (g, paint) =>
              edit((c) => {
                c.ordinary.on = g;
              }, paint),
            { counts: 5 },
          ),
      ],
    ),
    section(
      [one.ordinary ? 'Symbols beside the band' : 'Symbols', 'symbol'],
      groupBox(
        'charges',
        'Add symbols',
        'charges',
        one.charges,
        bgs,
        (g, paint) =>
          edit((c) => {
            c.charges = g;
          }, paint),
        { cc, arrange: !one.ordinary },
      ),
    ),
    section(
      ['Edges', 'edge'],
      one.edges.map((e, i) =>
        h(
          'div.group',
          {},
          part(
            `edge${i}`,
            'Shape',
            named(PERIPHERALS),
            e.kind,
            (v) =>
              edit((c) => {
                if (!v) c.edges.splice(i, 1);
                else
                  c.edges[i] = {
                    ...e,
                    kind: v,
                    line: PERIPHERALS[v].line ? e.line : 'straight',
                    on: PERIPHERALS[v].on.some((n) => n) ? e.on : null,
                  };
              }),
            { any: 'Remove' },
          ),
          PERIPHERALS[e.kind].line &&
            lineOf(`eline${i}`, e.line, (v) =>
              edit((c) => {
                c.edges[i].line = v;
              }),
            ),
          tone(
            `edge${i}`,
            'Colour',
            `edge.${i}`,
            SOLIDS,
            e.t,
            (t, paint) =>
              edit((c) => {
                c.edges[i].t = t;
              }, paint),
            { not: bgs },
          ),
          PERIPHERALS[e.kind].on.some((n) => n) &&
            groupBox(
              `eon${i}`,
              'Add symbols on the edge',
              `edge.${i}.on`,
              e.on,
              [e.t],
              (g, paint) =>
                edit((c) => {
                  c.edges[i].on = g;
                }, paint),
              { counts: e.kind === 'bordure' ? 12 : 5 },
            ),
        ),
      ),
      one.edges.length < 3 &&
        h(
          'button.add',
          {
            type: 'button',
            id: 'add-edge',
            onclick: () =>
              edit((c) => {
                const used = c.edges.map((e) => e.kind);
                c.edges.push({
                  kind: ['chief', 'bordure', 'canton', 'base'].find((k) => !used.includes(k)),
                  line: 'straight',
                  t: TINCTURES[bgs[0]].cls === 'metal' ? 'azure' : 'argent',
                  on: null,
                });
              }),
          },
          icon('plus'),
          'Add an edge',
        ),
    ),
    section(
      ['Combine arms', 'combine'],
      part(
        'marsh',
        'Layout',
        [
          ['simple', 'One coat'],
          ['impaled', 'Two, side by side'],
          ['quarterly', 'Quartered'],
        ],
        coat.type,
        (v) =>
          edit((_, c) => {
            const first = multi ? c.parts[0] : structuredClone(c);
            const second = multi ? c.parts[1] : partner(!trial);
            for (const k of Object.keys(c)) delete c[k];
            Object.assign(c, v === 'simple' ? first : { type: v, parts: [first, second] });
            editing.part = 0;
          }),
        { any: null },
      ),
      coat.type === 'quarterly' &&
        h(
          'button.add',
          {
            type: 'button',
            onclick: () =>
              edit((_, c) => {
                if (c.over) delete c.over;
                else c.over = partner(true);
              }),
          },
          icon(coat.over ? 'minus' : 'plus'),
          coat.over ? 'Remove the centre shield' : 'Add a centre shield',
        ),
    ),
    section(
      ['Blazon', 'blazon'],
      h('label.hint', { htmlFor: 'f-blazon' }, 'The formal description. Edit it and the arms follow.'),
      text,
      error,
      h(
        'button.wide',
        { type: 'button', id: 'see-real', onclick: () => app.real() },
        icon('arms'),
        'See real historic arms',
      ),
    ),
    fold('rules', 'Rules for new arms', ...rules()),
  ];
}
/**
 * Controls for the choices in GRAMMAR, as groups: [name, icon, controls]. The
 * Arms panel uses them for its rules, and Explore for its filters. `pre` keeps
 * the two sets of ids apart. `own` holds the user's own shades of the tinctures.
 */
export function grammarFields(values, own, set, pal, pre) {
  const lock = (k) => (v) => set({ [k]: v });
  return [
    [
      'Overall',
      'layers',
      [
        choice(
          `${pre}complexity`,
          'Richness',
          [
            ['1', 'Very plain'],
            ['2', 'Plain'],
            ['3', 'Moderate'],
            ['4', 'Rich'],
            ['5', 'Ornate'],
          ],
          values.complexity,
          lock('complexity'),
          { draw: example('complexity', own), term: 'richness' },
        ),
        choice(
          `${pre}marshal`,
          'Layout',
          [
            ['simple', 'One coat'],
            ['impaled', 'Side by side'],
            ['quarterly', 'Quartered'],
          ],
          values.marshal,
          lock('marshal'),
          { draw: example('marshal', own), term: 'combine' },
        ),
      ],
    ],
    [
      'Symbols',
      'star',
      [
        choice(
          `${pre}theme`,
          'Theme',
          THEMES.map((t) => [
            t,
            { class: 'Adventuring classes', people: 'Fantasy peoples', flora: 'Plants', air: 'Winged' }[t] ??
              cap(t),
          ]),
          values.theme,
          lock('theme'),
          { draw: example('theme', own), term: 'theme' },
        ),
        choice(
          `${pre}count`,
          'How many',
          Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)]),
          values.count,
          lock('count'),
          { draw: example('count', own), term: 'count' },
        ),
        symbolButton(
          `${pre}charge`,
          'Symbol',
          values.charge || 'Any',
          async () => {
            const c = await pickSymbol({ value: values.charge, auto: 'Any symbol' });
            if (c !== null) set({ charge: c });
          },
          'symbol',
        ),
      ],
    ],
    [
      'Shield',
      'arms',
      [
        choice(
          `${pre}field`,
          'Field',
          [
            ['Divided', named(DIVISIONS)],
            ['Patterned', [...named(VARIATIONS), ['semy', 'Strewn with symbols']]],
            ['Plain', [...SOLIDS, ...FURS].map((t) => [t, cap(TINCTURES[t].name)])],
          ],
          values.field,
          lock('field'),
          { draw: example('field', own), term: 'field' },
        ),
        choice(
          `${pre}ordinary`,
          'Band',
          [['none', 'None'], ...named(ORDINARIES)],
          values.ordinary,
          lock('ordinary'),
          { draw: example('ordinary', own), term: 'band' },
        ),
        choice(
          `${pre}line`,
          'Line',
          Object.keys(LINES).map((l) => [l, cap(l)]),
          values.line,
          lock('line'),
          { draw: example('line', own), term: 'line' },
        ),
        choice(`${pre}edge`, 'Edge', [['none', 'None'], ...named(PERIPHERALS)], values.edge, lock('edge'), {
          draw: example('edge', own),
          term: 'edge',
        }),
      ],
    ],
    [
      'Colours',
      'colours',
      [
        dyes(`${pre}t`, 'Keep to', {
          list: values.tinctures ? values.tinctures.split(',') : [],
          own,
          pal,
          term: 'tincture',
          change: (list, colours) => set({ tinctures: list.join(',') }, colours),
        }),
      ],
    ],
  ];
}
/** The rules that new arms keep to. */
function rules() {
  return [
    h('p.hint', {}, 'New arms keep to these choices. Explore has its own filters.'),
    ...grammarFields(
      state,
      state.colors,
      (patch, colors) => set(colors ? { ...patch, colors } : patch),
      app.palette(),
      'rule-',
    ).flatMap(([, , fields]) => fields),
    field('seed', 'Seed', state.seed, (v) => set({ seed: v || newSeed(), blazon: '', name: '', motto: '' }), {
      max: 80,
      hint: 'The same seed and rules always grow the same arms.',
    }),
    GRAMMAR.some((k) => state[k]) &&
      h(
        'button.link',
        { type: 'button', onclick: () => set(Object.fromEntries(GRAMMAR.map((k) => [k, DEFAULTS[k]]))) },
        'Clear these rules',
      ),
  ];
}

// ---- Style ----
/** A small picture, drawn when it is first scrolled into view and then kept. */
function thumb(key, look) {
  const img = h('img', { alt: '', width: 72, height: 72 });
  plate(img, key, { design: app.design(), look }, sizeFor(72), (r) => {
    img.src = r.src;
  });
  return img;
}
/** Pixel art: a switch, then its own settings. It builds on any arms and any form. */
function pixels(on) {
  const scale = state.tune.pixel ?? 64;
  const tune = (key, value, usual) => {
    if (value === usual) delete state.tune[key];
    else state.tune[key] = value;
  };
  const lines = Object.entries(PIXEL_OUTLINES);
  return fold(
    'pixels',
    'Pixel art',
    check('pixel', 'Draw as pixel art', on, (v) => set({ style: v ? 'pixel' : '' })),
    on && [
      slider(
        'dots',
        'Pixel scale',
        {
          min: 16,
          max: 160,
          step: 1,
          value: scale,
          base: 64,
          hint: 'Pixels across a shield. Larger pieces use more pixels of the same size.',
        },
        (v) => {
          tune('pixel', v, 64);
          app.live();
        },
        () => app.save(),
      ),
      segment(
        'Common scales',
        [24, 32, 48, 64, 96, 128].map((n) => [String(n), String(n)]),
        String(scale),
        (v) => {
          tune('pixel', +v, 64);
          app.save();
        },
      ),
      h(
        'div.row',
        {},
        h('span', {}, 'Outline'),
        segment('Outline', lines, state.tune.outline ?? 'tinted', (v) => {
          tune('outline', v, 'tinted');
          app.save();
        }),
      ),
      h('p.hint', {}, 'Tinted outlines are a darker shade of the colour they surround.'),
    ],
  );
}
/** The Style panel. */
function style() {
  const d = app.design();
  const look = app.look('icon');
  const base = JSON.stringify([d.blazon, d.seed, state.palette, state.colors]);
  const auto = pickLook(d, look).style;
  const tile = (id, name) =>
    h(
      'button',
      {
        type: 'button',
        id: `st-${id}`,
        'aria-pressed': String(state.style === id),
        onclick: () => set({ style: id }),
      },
      thumb(`${id}${base}`, {
        ...look,
        shape: 'ward',
        style: id || auto,
        ground: 'auto',
        layers: [],
        fills: {},
        nudge: {},
        tune: {},
      }),
      h('span', {}, name),
    );
  const groups = [...new Set(Object.values(STYLES).map((s) => s.group))].filter(Boolean);
  const wax = state.form === 'seal';
  const live = (k) => (v) => {
    state.tune[k] = v;
    app.live();
  };
  const done = (k) => (v) => {
    if (v === 1) delete state.tune[k];
    app.save();
  };
  const rows = ['Painted and metal', ...groups.filter((g) => g !== 'Painted and metal')].flatMap((g, i) => [
    { head: g },
    ...(i === 0 ? [['', `Auto: ${STYLES[auto].name}`]] : []),
    ...Object.entries(STYLES)
      .filter(([, s]) => s.group === g)
      .map(([id, s]) => [id, s.name]),
  ]);
  const tiles = h('div.tiles');
  virtual(tiles, {
    scroller: document.getElementById('panel'),
    count: rows.length,
    min: 96,
    gap: 6,
    row: 124,
    headRow: 34,
    lead: 70,
    head: (i) => rows[i]?.head,
    draw: (i) => (rows[i].head ? h('h3', {}, rows[i].head) : tile(...rows[i])),
  });
  return [
    wax && h('p.hint', {}, 'Wax seals are always pressed in wax. The style applies to every other form.'),
    h('section.block', {}, tiles),
    pixels(look.style === 'pixel'),
    look.style !== 'pixel' &&
      section(
        'Strength',
        slider(
          'line',
          'Line weight',
          { min: 0, max: 3, step: 0.05, value: state.tune.line ?? 1, base: 1 },
          live('line'),
          done('line'),
        ),
        slider(
          'shade',
          'Shading',
          { min: 0, max: 2, step: 0.05, value: state.tune.shade ?? 1, base: 1 },
          live('shade'),
          done('shade'),
        ),
        slider(
          'texture',
          'Texture and wobble',
          { min: 0, max: 3, step: 0.05, value: state.tune.texture ?? 1, base: 1 },
          live('texture'),
          done('texture'),
        ),
      ),
    section(
      'Outline',
      h(
        'div.shapes',
        { role: 'group', 'aria-label': 'Outline' },
        [['', { name: 'Auto', auto: true }], ...Object.entries(SHAPES[state.form])].map(([id, s]) => {
          const S = s.auto ? pickShape(state.form, d) : s;
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', `-4 -4 ${S.w + 8} ${S.h + 8}`);
          svg.setAttribute('aria-hidden', 'true');
          const p = svg.appendChild(document.createElementNS(svg.namespaceURI, 'path'));
          p.setAttribute('d', S.d);
          return h(
            'button',
            {
              type: 'button',
              id: `sh-${id}`,
              title: s.name,
              'aria-label': s.name,
              'aria-pressed': String((state[shapeKey()] ?? '') === id),
              onclick: () => set({ [shapeKey()]: id }),
            },
            svg,
            s.auto && h('span', {}, 'Auto'),
          );
        }),
      ),
    ),
    LAYOUTS[state.form] &&
      section(
        'Layout',
        choice(
          'layout',
          FORM_NAMES[state.form],
          named(Object.fromEntries(Object.entries(LAYOUTS[state.form]).map(([k, v]) => [k, { name: v }]))),
          state.layouts[state.form],
          (v) => {
            if (v) state.layouts[state.form] = v;
            else delete state.layouts[state.form];
            app.save();
          },
          {
            any: 'Auto',
            draw: (v) => {
              const look = { ...app.look(), ground: '' };
              look.parts = { ...look.parts, layout: v || undefined };
              return {
                key: JSON.stringify([d.blazon, d.name, d.motto, d.seed, look]),
                job: { design: d, look },
              };
            },
          },
        ),
      ),
    section(
      'Backing',
      segment(
        'Backing',
        [
          ['', 'None'],
          ['auto', 'To suit'],
          ['own', 'Colour'],
        ],
        state.ground === '' || state.ground === 'auto' ? state.ground : 'own',
        (v) => set({ ground: v === 'own' ? app.ground() : v }),
      ),
      state.ground[0] === '#' &&
        h(
          'div.row',
          {},
          h('label', { htmlFor: 'f-ground' }, 'Backing colour'),
          colour(
            'ground',
            'Backing colour',
            state.ground,
            (v) => {
              state.ground = v;
              app.live();
            },
            () => app.save(),
          ),
        ),
    ),
  ];
}

// ---- Colours ----
function colours() {
  const d = app.design();
  const pal = app.palette();
  const auto = pickLook(d, { ...app.look(), palette: '' }).palette;
  const own = state.colors;
  const strip = (p) =>
    h(
      'span.strip',
      { 'aria-hidden': 'true' },
      ['or', 'argent', 'gules', 'azure', 'vert', 'sable', 'purpure'].map((t) =>
        h('i', { style: `background:${p[t]}` }),
      ),
    );
  const one = (k, name, now) =>
    h(
      'div.row.colour',
      {},
      h('label', { htmlFor: `f-col-${k}` }, name),
      h(
        'div.with',
        {},
        colour(
          `col-${k}`,
          name,
          now,
          (v) => {
            state.colors[k] = v;
            app.live();
          },
          () => app.save(),
        ),
        h('code', {}, now),
        own[k] &&
          iconButton('reset', `Reset ${name}`, () => {
            delete state.colors[k];
            app.save();
          }),
      ),
    );
  const used = tincturesOf(d.coat);
  const rest = SOLIDS.filter((t) => !used.includes(t));
  const keys = app.keys();
  const painted = Object.keys(state.fills);
  const key = keys.includes(tool.picked) ? tool.picked : '';
  return [
    section(
      ['Colours in these arms', 'tincture'],
      h('p.hint', {}, 'Changing one recolours it everywhere, on every form.'),
      used.map((t) => one(t, cap(TINCTURES[t].name), pal[t])),
      state.form === 'seal' && one('wax', 'Wax', own.wax ?? app.wax()),
    ),
    fold(
      'palettes',
      'Ready-made palettes',
      h(
        'div.pals',
        { role: 'group', 'aria-label': 'Palette' },
        h(
          'button',
          {
            type: 'button',
            id: 'pal-',
            'aria-pressed': String(!state.palette),
            onclick: () => set({ palette: '' }),
          },
          strip(PALETTES[auto]),
          h('span', {}, 'Auto'),
        ),
        Object.entries(PALETTES).map(([id, p]) =>
          h(
            'button',
            {
              type: 'button',
              id: `pal-${id}`,
              'aria-pressed': String(state.palette === id),
              onclick: () => set({ palette: id }),
            },
            strip(p),
            h('span', {}, p.name),
          ),
        ),
      ),
    ),
    fold(
      'roles',
      'Helm, ribbons, plants and lettering',
      ...Object.entries(ROLES).map(([k, r]) => one(k, r.name, pal[k] || '#1b1b20')),
    ),
    fold(
      'others',
      'Other colours in the palette',
      ...rest.map((t) => one(t, cap(TINCTURES[t].name), pal[t])),
    ),
    section(
      'Paint single areas',
      h('p.hint', {}, 'Use the fill tool on the drawing, or choose an area from the list.'),
      h(
        'button.wide',
        { type: 'button', id: 'use-fill', onclick: () => setTool('fill') },
        icon('bucket'),
        'Use the fill tool',
      ),
      select(
        'area',
        'Area',
        keys.map((k) => [k, `${labelOf(k)}${state.fills[k] ? ' (painted)' : ''}`]),
        key,
        (k) => {
          pick(k || null);
          app.panel();
        },
        { any: 'Choose an area' },
      ),
      key &&
        h(
          'div.row',
          {},
          h('label', { htmlFor: 'f-areac' }, 'Its colour'),
          h(
            'div.with',
            {},
            colour(
              'areac',
              'Its colour',
              state.fills[key] ?? app.colourAt(key),
              (v) => {
                pour(key, v);
                app.live();
              },
              () => app.save(),
            ),
            state.fills[key] &&
              iconButton('reset', 'Original colour', () => {
                pour(key);
                app.save();
              }),
          ),
        ),
      painted.length > 0 &&
        h(
          'button.link',
          { type: 'button', onclick: () => set({ fills: {} }) },
          `Clear ${painted.length} painted area${painted.length > 1 ? 's' : ''}`,
        ),
    ),
    Object.keys(own).length > 0 &&
      h('button.link', { type: 'button', onclick: () => set({ colors: {} }) }, 'Reset all palette colours'),
  ];
}

// ---- Dressing ----
/** The parts that are shown close up in their menus. */
const NEAR = {
  helm: 'helm',
  crown: 'crown',
  flank: 'crest',
  frame: 'shield',
  stand: 'stand',
  ribbon: 'ribbon',
};
/** The parts that are shown without the mantling behind them. */
const CLEAR = new Set(['helm', 'crown', 'flank']);
function dressing() {
  const d = app.design();
  const P = state.parts;
  const got = pickParts(d, P);
  const form = state.form;
  const all = form === 'arms';
  const put = (k) => (v) => {
    if (v === '' || v == null) delete P[k];
    else P[k] = v;
    app.save();
  };
  /** The picture of a part: these arms with that part changed, close up where it is small. */
  const wearing =
    (k, on = form) =>
    (v) => {
      const parts = { ...P, [k]: v };
      if (!v) delete parts[k];
      // Without the mantling behind them, small parts are easier to tell apart.
      if (CLEAR.has(k)) parts.mantle = 'none';
      const look = {
        ...app.look(on),
        parts: { ...parts, layout: state.layouts[on] },
        ground: '',
        focus: NEAR[k],
      };
      return { key: JSON.stringify([d.blazon, d.name, d.motto, d.seed, look]), job: { design: d, look } };
    };
  const worn = (k, name, table, term) =>
    choice(`p-${k}`, name, named(table), P[k], put(k), {
      term,
      draw: wearing(k),
      wide: k === 'ribbon' || k === 'stand',
      any: `Auto: ${(table[got[k]]?.name ?? 'none').toLowerCase()}`,
    });
  const symbol = (k, name, title, term, filter) =>
    symbolButton(
      `p-${k}`,
      name,
      (P[k] || got[k]) === 'none' ? 'None' : P[k] || got[k],
      async () => {
        const c = await pickSymbol({ title, filter, none: 'None', auto: 'Auto', value: P[k] || got[k] });
        if (c !== null) put(k)(c);
      },
      term,
    );
  const frames = choice('p-frame', 'Frame', named(FRAMES), P.frame, put('frame'), {
    draw: wearing('frame'),
    any: all ? `Auto: ${FRAMES[got.frame].name.toLowerCase()}` : 'None',
  });
  const plants = section(
    ['Border and vines', 'border'],
    h('p.hint', {}, 'Vines, knotwork and frames that run round the whole piece.'),
    choice(
      'p-border',
      'Border',
      named(BORDERS).slice(1),
      P.border === 'none' ? '' : P.border,
      put('border'),
      { any: 'None', draw: wearing('border') },
    ),
  );
  const out = [];
  if (all)
    out.push(
      section(
        'Above the shield',
        worn('helm', 'Helm', HELMS_, 'helm'),
        worn('crown', 'On the helm', CROWNS, 'crown'),
        symbol('crest', 'Crest', 'Choose a crest', 'crest'),
        worn('flank', 'Crest sides', FLANKS),
        worn('mantle', 'Mantling', MANTLES_, 'mantling'),
        h(
          'div.row.stack',
          {},
          h('span', {}, 'Name ribbon above'),
          segment(
            'Name ribbon above',
            [
              ['', 'Auto'],
              ['on', 'Show'],
              ['off', 'Hide'],
            ],
            P.top ?? '',
            put('top'),
          ),
        ),
      ),
      section(
        'Beside and below',
        symbol('supporters', 'Supporters', 'Choose supporters', 'supporters', (c) => c.stands),
        worn('stand', 'Ground', STANDS, 'ground'),
        worn('ribbon', 'Ribbon', RIBBONS, 'motto'),
      ),
      section('Behind and around', worn('backdrop', 'Backdrop', BACKDROPS), frames),
      plants,
    );
  else if (form === 'seal')
    out.push(
      section(
        'Wax',
        worn('wax', 'Shape', WAX),
        slider(
          'flow',
          'How much it drips',
          { min: 0, max: 2, step: 0.05, value: +(P.flow ?? 1), base: 1 },
          (v) => {
            P.flow = v;
            app.live();
          },
          (v) => {
            if (v === 1) delete P.flow;
            app.save();
          },
        ),
        h(
          'button.wide',
          { type: 'button', onclick: () => put('pour')(Math.floor(Math.random() * 1e6)) },
          icon('dice'),
          'Pour it again',
        ),
        h(
          'div.row',
          {},
          h('label', { htmlFor: 'f-col-wax' }, 'Wax colour'),
          colour(
            'col-wax',
            'Wax colour',
            state.colors.wax ?? app.wax(),
            (v) => {
              state.colors.wax = v;
              app.live();
            },
            () => app.save(),
          ),
        ),
      ),
    );
  else if (['shield', 'badge', 'icon', 'token'].includes(form))
    out.push(
      form === 'shield' && section('Frame', frames),
      form === 'badge' &&
        section(
          'Badge',
          choice(
            'p-crown',
            'Crown on top',
            named(CROWNS).filter(([k]) => !['none', 'torse'].includes(k)),
            P.crown,
            put('crown'),
            { any: 'None', draw: wearing('crown') },
          ),
          worn('ribbon', 'Ribbon', RIBBONS),
        ),
      plants,
    );
  if (!all)
    out.push(
      section(
        'Helm, crest and supporters',
        h('p.hint', {}, 'These appear on the full arms.'),
        h(
          'button.wide',
          {
            type: 'button',
            onclick: () => {
              state.form = 'arms';
              app.show();
            },
          },
          'Show the full arms',
        ),
      ),
    );
  else
    out.push(
      h(
        'div.block.btns',
        {},
        h(
          'button.wide',
          {
            type: 'button',
            onclick: () => {
              const r = (t) => {
                const k = Object.keys(t);
                return k[Math.floor(Math.random() * k.length)];
              };
              Object.assign(P, {
                helm: r(HELMS),
                mantle: r(MANTLES),
                flank: Math.random() < 0.5 ? 'none' : r(FLANKS),
                crown: r(CROWNS),
                ribbon: r(RIBBONS),
                backdrop: Math.random() < 0.5 ? 'none' : r(BACKDROPS),
                frame: Math.random() < 0.5 ? 'none' : r(FRAMES),
                stand: r(STANDS),
                top: Math.random() < 0.4 ? 'on' : 'off',
              });
              const s = Object.values(CHARGES).filter((c) => c.stands);
              P.supporters = Math.random() < 0.45 ? 'none' : s[Math.floor(Math.random() * s.length)].id;
              app.save();
            },
          },
          icon('dice'),
          'Shuffle the dressing',
        ),
        Object.keys(P).length > 0 &&
          h(
            'button.link',
            { type: 'button', onclick: () => set({ parts: {} }) },
            'Let the seed decide everything',
          ),
      ),
    );
  return out;
}
const HELMS_ = { ...HELMS, none: { name: 'None' } };
const MANTLES_ = { ...MANTLES, none: { name: 'None' } };

// ---- Text ----
export const uploaded = [];
/** Tiles for choosing a font, each set in itself. */
function fontTiles(value, onpick, label) {
  const all = [
    ...Object.entries(FONTS).map(([id, F]) => [id, F.name]),
    ...uploaded.map((f) => [f.family, f.family]),
  ];
  return h(
    'div.fonts',
    { role: 'group', 'aria-label': label },
    all.map(([id, name]) => {
      const F = fontOf(id);
      const b = h(
        'button',
        {
          type: 'button',
          id: `ft-${id.replace(/\W/g, '_')}`,
          'aria-pressed': String((value || 'grenze') === id),
          onclick: () => onpick(id),
        },
        h(
          'b',
          { style: `font-family:"${F.family.replace(/["\\]/g, '')}",serif;font-weight:${F.weight}` },
          name,
        ),
      );
      useFont(F.family);
      return b;
    }),
  );
}
/** The Text panel. */
function text() {
  const d = app.design();
  const up = h('input', {
    id: 'f-font',
    accept: '.ttf,.otf,.woff,.woff2',
    onchange: async () => {
      const file = up.files[0];
      if (!file) return;
      const family =
        file.name
          .replace(/\.\w+$/, '')
          .replace(/[^\p{L}\p{N} _-]/gu, ' ')
          .trim()
          .slice(0, 60) || 'My font';
      try {
        await addFont(family, file);
        await fonts
          .put({ family, blob: file })
          .catch(() => toast('The font works now, but this browser would not store it.'));
        if (!uploaded.some((f) => f.family === family)) uploaded.push({ family });
        set({ font: family });
      } catch (e) {
        toast(e.message);
      }
      up.value = '';
    },
  });
  up.setAttribute('type', 'file');
  return [
    section(
      'Words',
      field('name', 'Name', d.name, (v) => set({ name: v })),
      field('motto', 'Motto', d.motto, (v) => set({ motto: v })),
      (state.name || state.motto) &&
        h(
          'button.link',
          { type: 'button', onclick: () => set({ name: '', motto: '' }) },
          'Let the seed name it',
        ),
      h(
        'p.hint',
        {},
        'The motto sits on the full arms and the seal. Badges, seals and standing pieces carry the name.',
      ),
    ),
    section(
      'Lettering',
      fontTiles(state.font, (id) => set({ font: id === 'grenze' ? '' : id }), 'Lettering'),
      h('label.wide.file', { htmlFor: 'f-font' }, icon('plus'), 'Add your own font', up),
      h('p.hint', {}, 'TTF, OTF, WOFF or WOFF2. It stays in this browser.'),
      uploaded.map((f) =>
        h(
          'div.row',
          {},
          h('span', {}, f.family),
          iconButton('bin', `Remove ${f.family}`, async () => {
            await fonts.drop(f.family);
            dropFont(f.family);
            uploaded.splice(uploaded.indexOf(f), 1);
            if (state.font === f.family) state.font = '';
            app.save();
            app.panel();
          }),
        ),
      ),
    ),
    section(
      'Words on the shield',
      h(
        'button.wide',
        {
          type: 'button',
          onclick: () => addLayer({ kind: 'text', text: 'Anno 1326', t: 'or', y: 0.3, s: 0.3 }),
        },
        icon('plus'),
        'Add free text',
      ),
    ),
  ];
}

// ---- Layers ----
/** A few letters set in a font. */
function lettered(id, text) {
  const F = fontOf(id);
  useFont(F.family);
  return h(
    'i.letters',
    { style: `font-family: "${F.family.replace(/["\\]/g, '')}", serif; font-weight: ${F.weight}` },
    text.trim().slice(0, 3),
  );
}
export const layerKey = () => (/^layer\.([^.]+)/.exec(tool.picked ?? '') ?? [])[1];
/** Add an extra symbol or line of text, and select it. */
export function addLayer(l) {
  const id = newSeed().slice(2, 7);
  state.layers.push({ id, x: 0, y: 0, s: 0.4, r: 0, ...l });
  tool.picked = `layer.${id}.0`;
  if (tool.mode !== 'select') tool.mode = 'select';
  if (state.view === '3d') state.view = '2d';
  app.tab('layers');
  app.save();
  app.show();
}
/** Remove an extra layer. */
export function dropLayer(id) {
  state.layers = state.layers.filter((l) => l.id !== id);
  pick(null);
  app.save();
  toast('Layer deleted', 'Undo', () => app.undo());
}
/** The Layers panel. */
function layers() {
  const pal = app.palette();
  const list = state.layers;
  const cur = list.find((l) => l.id === layerKey());
  const stack = (draw) => {
    const box = h('div.layers');
    virtual(box, {
      scroller: document.getElementById('panel'),
      count: list.length,
      gap: 2,
      row: 46,
      lead: 70,
      draw: (k) => {
        const i = list.length - 1 - k;
        return draw(list[i], i);
      },
    });
    return box;
  };
  const swap = (i, j) => {
    [list[i], list[j]] = [list[j], list[i]];
    app.save();
  };
  const live = (o, k) => (v) => {
    o[k] = v;
    app.live();
  };
  const done = () => app.save();
  const move = (o, id, size) => [
    slider(`${id}x`, 'Across', { min: -1, max: 1, step: 0.005, value: o.x, base: 0 }, live(o, 'x'), done),
    slider(`${id}y`, 'Down', { min: -1, max: 1, step: 0.005, value: o.y, base: 0 }, live(o, 'y'), done),
    slider(`${id}s`, 'Size', size, live(o, 's'), done),
    slider(
      `${id}r`,
      'Turn',
      { min: -180, max: 180, step: 1, value: o.r, base: 0, unit: '°' },
      live(o, 'r'),
      done,
    ),
  ];
  const groups = [
    ...new Set(
      app
        .keys()
        .map((k) => (/^((?:p\d\.|over\.)?(?:charges|on|edge\.\d\.on))\.\d+$/.exec(k) ?? [])[1])
        .filter(Boolean),
    ),
  ];
  return [
    section(
      'Added layers',
      h(
        'div.btns',
        {},
        h(
          'button.wide',
          {
            type: 'button',
            id: 'add-symbol',
            onclick: async () => {
              const c = await pickSymbol({ title: 'Add a symbol' });
              if (c) addLayer({ kind: 'charge', charge: c, t: 'or' });
            },
          },
          icon('plus'),
          'Symbol',
        ),
        h(
          'button.wide',
          {
            type: 'button',
            id: 'add-text',
            onclick: () => addLayer({ kind: 'text', text: 'Anno 1326', t: 'or', y: 0.3, s: 0.3 }),
          },
          icon('plus'),
          'Text',
        ),
      ),
      list.length === 0
        ? h('p.hint', {}, 'Add symbols or words anywhere on the shield. They follow it onto every form.')
        : stack((l, i) =>
            h(
              'div.layer',
              { 'aria-current': cur === l ? 'true' : null },
              h(
                'button.name',
                {
                  type: 'button',
                  id: `ly-${l.id}`,
                  onclick: () => {
                    pick(`layer.${l.id}.0`);
                    app.panel();
                  },
                },
                l.kind === 'text' ? icon('text') : glyph(l.charge),
                h('span', {}, l.kind === 'text' ? l.text : chargeName(l.charge)),
              ),
              iconButton('up', 'Bring forward', () => swap(i, i + 1), {
                disabled: i === list.length - 1,
                id: `lu-${l.id}`,
              }),
              iconButton('down', 'Send back', () => swap(i, i - 1), { disabled: i === 0, id: `ld-${l.id}` }),
              iconButton(
                l.hidden ? 'hidden' : 'eye',
                l.hidden ? 'Show' : 'Hide',
                () => {
                  l.hidden = !l.hidden;
                  app.save();
                },
                { id: `lh-${l.id}` },
              ),
              iconButton('bin', 'Delete', () => dropLayer(l.id)),
            ),
          ),
    ),
    cur &&
      section(
        cur.kind === 'text' ? 'This text' : 'This symbol',
        cur.kind === 'text'
          ? [
              field(
                'ltext',
                'Words',
                cur.text,
                (v) => {
                  cur.text = v || cur.text;
                  app.save();
                },
                { max: 120 },
              ),
              choice(
                'lfont',
                'Font',
                [
                  ...Object.entries(FONTS).map(([id, F]) => [id, F.name]),
                  ...uploaded.map((f) => [f.family, f.family]),
                ],
                cur.font,
                (v) => {
                  cur.font = v;
                  app.save();
                },
                { any: 'Same as the rest', draw: (v) => lettered(v || state.font, cur.text) },
              ),
            ]
          : symbolButton('lsym', 'Symbol', cur.charge, async () => {
              const c = await pickSymbol({ value: cur.charge });
              if (c) {
                cur.charge = c;
                app.save();
              }
            }),
        dye('lt', 'Colour', {
          list: SOLIDS,
          t: cur.t[0] === '#' ? 'or' : cur.t,
          own: state.fills[`layer.${cur.id}.0`] ?? (cur.t[0] === '#' ? cur.t : undefined),
          pal,
          pick: (t) => {
            cur.t = t;
            delete state.fills[`layer.${cur.id}.0`];
            app.save();
          },
          live: (v) => {
            cur.t = v;
            delete state.fills[`layer.${cur.id}.0`];
            app.live();
          },
          done,
        }),
        move(cur, 'l', { min: 0.04, max: 2, step: 0.01, value: cur.s, base: 0.4 }),
        h(
          'div.btns',
          {},
          cur.kind !== 'text' &&
            h(
              'button.wide',
              {
                type: 'button',
                onclick: () => {
                  cur.flip = !cur.flip;
                  app.save();
                },
              },
              icon('flip'),
              'Flip',
            ),
          h(
            'button.wide',
            {
              type: 'button',
              onclick: () =>
                addLayer({
                  ...cur,
                  id: undefined,
                  ...Object.fromEntries(Object.entries(cur).filter(([k]) => k !== 'id')),
                  x: cur.x + 0.08,
                  y: cur.y + 0.08,
                }),
            },
            icon('copy'),
            'Duplicate',
          ),
        ),
      ),
    groups.length > 0 &&
      section(
        'Move the arms’ own symbols',
        groups.map((g) => {
          const N = state.nudge[g] ?? { x: 0, y: 0, s: 1, r: 0 };
          const own = (k) => (v) => {
            (state.nudge[g] ??= N)[k] = v;
            app.live();
          };
          const id = g.replace(/\W/g, '');
          return fold(
            `n-${id}`,
            labelOf(`${g}.0`).replace(/ 1(?=,|$)/, ''),
            slider(`${id}x`, 'Across', { min: -1, max: 1, step: 0.005, value: N.x, base: 0 }, own('x'), done),
            slider(`${id}y`, 'Down', { min: -1, max: 1, step: 0.005, value: N.y, base: 0 }, own('y'), done),
            slider(`${id}s`, 'Size', { min: 0.2, max: 3, step: 0.01, value: N.s, base: 1 }, own('s'), done),
            slider(
              `${id}r`,
              'Turn',
              { min: -180, max: 180, step: 1, value: N.r, base: 0, unit: '°' },
              own('r'),
              done,
            ),
            state.nudge[g] &&
              h(
                'button.link',
                {
                  type: 'button',
                  onclick: () => {
                    delete state.nudge[g];
                    app.save();
                  },
                },
                'Put back',
              ),
          );
        }),
      ),
  ];
}

// ---- 3D ----
function solid() {
  const cloth = state.form === 'flag' || state.form === 'banner';
  const seal = state.form === 'seal';
  const q = (k) => {
    const Q = QUALITY[k];
    return slider(
      `q-${k}`,
      Q.name,
      { ...Q, value: quality[k] ?? Q.value, base: Q.value },
      (v) => {
        quality[k] = v;
        app.solidLater();
      },
      () => {
        saveQuality();
        app.solid();
      },
    );
  };
  const setQ = (patch) => {
    Object.assign(quality, patch);
    saveQuality();
    app.solid();
    app.panel();
  };
  const now =
    Object.entries(PRESETS).find(([, p]) =>
      ['mesh', 'texture', 'pixels', 'shadow', 'cloth'].every(
        (k) => (quality[k] ?? PRESETS.normal[k]) === p[k],
      ),
    )?.[0] ?? '';
  return [
    state.view !== '3d' &&
      h(
        'div.block',
        {},
        h(
          'button.wide',
          {
            type: 'button',
            onclick: () => {
              state.view = '3d';
              app.show();
            },
          },
          icon('cube'),
          'Show in 3D',
        ),
      ),
    section(
      'Material',
      cloth || seal
        ? h(
            'p.hint',
            {},
            cloth
              ? 'Flags and banners are woven cloth. Material applies to the solid forms.'
              : 'Seals are always wax. Material applies to the other solid forms.',
          )
        : null,
      choice('finish', 'Made of', named(FINISHES).slice(1), state.finish, (v) => set({ finish: v }), {
        any: 'Gilt metal and paint',
        draw: finishBall,
        disabled: cloth || seal,
      }),
      choice('coat', 'Paint', Object.entries(COATS).slice(1), state.coat, (v) => set({ coat: v }), {
        any: COATS.metals,
        draw: coatBall,
        disabled: cloth || seal,
        hint: 'Bare metals and painted colours can sit side by side.',
      }),
      choice('light', 'Light', named(LIGHTS).slice(1), state.light, (v) => set({ light: v }), {
        any: 'Studio',
        draw: lightBall,
      }),
    ),
    !cloth &&
      section('Edges and relief', q('relief'), q('smooth'), q('bevel'), q('rim'), q('thick'), q('bump')),
    section(
      'Quality',
      segment(
        'Quality',
        Object.entries(PRESETS).map(([k, p]) => [k, p.name]),
        now,
        (k) => {
          const { name, ...p } = PRESETS[k];
          void name;
          setQ(p);
        },
      ),
      h('p.hint', { id: 'tris', role: 'status' }, app.triangles()),
      fold(
        'adv',
        'Advanced',
        cloth ? q('cloth') : q('mesh'),
        select(
          'q-tex',
          'Texture size',
          [1024, 2048, 4096].map((n) => [String(n), `${n} pixels`]),
          String(quality.texture ?? 2048),
          (v) => setQ({ texture: +v }),
          { any: null },
        ),
        select(
          'q-px',
          'Screen sharpness',
          [
            ['1', 'Standard'],
            ['2', 'Sharp'],
            ['3', 'Very sharp (3x)'],
            ['4', 'Finest (4x)'],
          ],
          String(quality.pixels ?? 2),
          (v) => setQ({ pixels: +v }),
          { any: null },
        ),
        select(
          'q-sh',
          'Shadows',
          [
            ['0', 'Off'],
            ['1024', 'Soft'],
            ['2048', 'Fine'],
            ['4096', 'Finest'],
          ],
          String(quality.shadow ?? 2048),
          (v) => setQ({ shadow: +v }),
          { any: null },
        ),
        h('p.hint', {}, 'These settings are kept in this browser and apply to every coat.'),
      ),
      Object.keys(quality).length > 0 &&
        h(
          'button.link',
          {
            type: 'button',
            onclick: () => {
              for (const k of Object.keys(quality)) delete quality[k];
              setQ({});
            },
          },
          'Reset 3D settings',
        ),
    ),
  ];
}

export const TABS = {
  arms: ['Arms', 'arms', arms],
  style: ['Style', 'style', style],
  colours: ['Colours', 'colours', colours],
  dressing: ['Dressing', 'dressing', dressing],
  text: ['Text', 'text', text],
  layers: ['Layers', 'layers', layers],
  solid: ['3D', 'cube', solid],
};
