// The Explore and Library pages.
import { generate, render, PALETTES, FAMOUS } from '../core/index.js';
import { state, newSeed, sane, snapshot, GRAMMAR } from './state.js';
import { coats, backup, restore } from './library.js';
import { $, h, iconButton, icon, toast, ask, segment } from './ui.js';
import { addFont } from './fonts.js';
import { finish, download } from './raster.js';
import { plate, ahead, sizeFor } from './press.js';
import { virtual } from './virtual.js';
import { enter } from './motion.js';
import { FORM_NAMES, STRICTNESS, uploaded, grammarFields } from './panels.js';
import { choice } from './chooser.js';
import { inForm } from './samples.js';
import { info, realDesign, REAL_LOOK } from './glossary.js';

let app;
/** Receive the shared app object from main.js. */
export const connect = (a) => {
  app = a;
};

/** Open a coat in the editor; its picture glides into place there. */
function openFrom(img, s, id) {
  img.style.viewTransitionName = 'coat';
  app.open(s, id).then(() => {
    img.style.viewTransitionName = '';
  });
}

// ---- Explore ----
// Coats arrive in batches, up to a limit, and each batch is drawn before it is
// reached. Coat number i always comes from the same seed.
const BATCH = 48;
const LIMIT = 480;
const REAL = Object.keys(FAMOUS);
const TRUE = ['crafted', 'enamel', 'flat', 'painted', 'glass', 'embroidered', 'marker', 'sticker', 'pixel'];
const roll = {
  seed: newSeed(),
  mix: true,
  /** Showing the historic arms instead of new ones. */
  real: false,
  /** The user's own shades for the colours in the filter. */
  own: {},
  /** The filters, in the same form as the rules for new arms. */
  filter: null,
  /** How closely these coats keep to the rule of tincture. */
  strict: null,
  open: false,
  key: '',
  top: 0,
  /** Seeds saved with the heart, and the coats that have already faded in. */
  kept: new Set(),
  shown: new Set(),
};
let wall;
/** A set of filters with nothing chosen. */
const blank = () => Object.fromEntries(GRAMMAR.map((k) => [k, '']));
/** How many filters are on. */
const chosen = () => Object.values(roll.filter).filter(Boolean).length;

/** Show the Explore page. Starts a new grid only if something changed. */
export function explore() {
  // The first visit starts from whatever rules are set for new arms.
  roll.filter ??= Object.fromEntries(GRAMMAR.map((k) => [k, state[k]]));
  roll.strict ??= state.strict;
  tools();
  const key = JSON.stringify(
    roll.real
      ? ['real', roll.mix, app.look()]
      : [roll.seed, roll.mix, roll.filter, roll.own, roll.strict, app.look()],
  );
  wall ??= virtual($('explore-grid'), {
    scroller: $('explore'),
    count: 0,
    // Two to a row on a phone.
    min: innerWidth < 500 ? 140 : 176,
    gap: 12,
    // Historic arms have a line or two more, for who bore them.
    row: (w) => w + (!roll.real ? 66 : w < 170 ? 104 : 84),
    over: 600,
    lead: 130,
    draw: card,
  });
  if (key === roll.key) {
    $('explore').scrollTop = roll.top;
    return;
  }
  roll.key = key;
  roll.shown.clear();
  $('explore').scrollTop = 0;
  wall.reset(roll.real ? REAL.length : BATCH);
  batch(0);
}
/** Start a new set of coats. */
export function fresh() {
  roll.seed = newSeed();
  roll.real = false;
  explore();
}
/** Choose between new coats and the historic ones, before Explore is shown. */
export const source = (real) => {
  roll.real = real;
};
/** Draw the coats from number `from` to the end, and say how it is going. */
function batch(from) {
  const list = Array.from({ length: wall.count - from }, (_, i) => order(from + i));
  ahead(list, (left) => footer(left, list.length));
}
/** The line under the grid: progress while drawing, then what comes next. */
function footer(left, size) {
  const full = roll.real || wall.count >= LIMIT;
  const rest = roll.real
    ? `${REAL.length} historic arms. Crests and supporters around them are Coatery’s own.`
    : full
      ? `That is all ${LIMIT} coats in this set. Start a new set for more.`
      : `${wall.count} coats so far, up to ${LIMIT} in a set`;
  $('explore-status').replaceChildren(
    ...(left ? [h('i.spin', { 'aria-hidden': 'true' }), `Drawing ${size - left} of ${size}`] : [rest]),
  );
  $('explore-more').hidden = full;
  $('explore-fresh').hidden = !full || roll.real;
}
/** Bring in the next batch. */
export function more() {
  const from = wall.count;
  wall.grow(Math.min(LIMIT, from + BATCH));
  batch(from);
}
/** The names of the filters, for the chips that show which are on. */
const FILTERS = {
  complexity: 'Richness',
  marshal: 'Layout',
  theme: 'Theme',
  count: 'How many',
  charge: 'Symbol',
  field: 'Field',
  ordinary: 'Band',
  line: 'Line',
  edge: 'Edge',
};
/** The row of controls above the grid. */
function tools() {
  const focus = document.activeElement?.id;
  const form = choice(
    'explore-form',
    'Show as',
    Object.entries(FORM_NAMES),
    state.form,
    (v) => {
      state.form = v;
      app.show();
    },
    { any: null, draw: inForm },
  );
  const rule = segment(
    'Heraldry rules',
    STRICTNESS.map(([v, n]) => [v, n]),
    roll.strict,
    (v) => {
      roll.strict = v;
      explore();
    },
  );
  $('explore-say').textContent = roll.real
    ? 'Real arms, drawn by Coatery from their historic descriptions. Open one to see how it is made.'
    : 'New coats from random seeds. Filter for what you want, open one to edit it, or save it with the heart.';
  $('explore-tools').replaceChildren(
    ...[
      segment(
        'Arms to show',
        [
          ['new', 'New arms', 'dice'],
          ['real', 'Historic arms', 'arms'],
        ],
        roll.real ? 'real' : 'new',
        (v) => {
          source(v === 'real');
          explore();
        },
      ),
      h(
        'div.with',
        {},
        segment(
          'Styles',
          [
            ['mix', 'Mixed styles'],
            ['one', 'Current style'],
          ],
          roll.mix ? 'mix' : 'one',
          (v) => {
            roll.mix = v === 'mix';
            explore();
          },
        ),
        info('styles'),
      ),
      form,
      !roll.real && h('div.with.labelled', {}, h('span', {}, 'Heraldry rules'), rule, info('rule')),
      ...(roll.real
        ? []
        : [
            h(
              'button.primary',
              { type: 'button', id: 'explore-new', onclick: fresh },
              icon('dice'),
              'New set',
            ),
          ]),
      ...(roll.real ? [] : [filters()]),
    ].filter(Boolean),
  );
  // Redrawing the controls must not lose the keyboard's place.
  if (focus) $(focus)?.focus({ preventScroll: true });
}
/** The filter panel: groups of controls, and a chip for each filter that is on. */
function filters() {
  const filter = (patch, own) => {
    Object.assign(roll.filter, patch);
    if (own) roll.own = own;
    explore();
  };
  const [overall, symbols, shield, colours] = grammarFields(
    roll.filter,
    roll.own,
    filter,
    PALETTES.classic,
    'filter-',
  );
  // The two short groups share a row, and so do the two tall ones.
  const groups = [overall, colours, symbols, shield];
  const n = chosen();
  const box = h(
    'details.filters',
    {
      open: roll.open,
      ontoggle: () => {
        roll.open = box.open;
      },
    },
    h(
      'summary',
      { id: 'explore-filters' },
      icon('filter'),
      'Filters',
      n > 0 && h('b.count', { 'aria-label': `${n} on` }, String(n)),
      icon('down'),
    ),
    h(
      'div.fgroups',
      {},
      groups.map(([name, ic, fields]) =>
        h('fieldset.fgroup', {}, h('legend', {}, icon(ic), name), h('div.fields', {}, fields)),
      ),
    ),
  );
  for (const [i, tone] of ['azure', 'or', 'gules', 'vert'].entries())
    box.querySelectorAll('.fgroup')[i].style.setProperty('--tone', `var(--${tone})`);
  /** What a filter is set to, in the words on its own button. */
  const said = (k) => {
    const e = box.querySelector(`#f-filter-${k}`);
    return e ? e.querySelector('.said').textContent : box.querySelector(`#y-filter-${k} span`).textContent;
  };
  const chips = Object.entries(FILTERS)
    .filter(([k]) => roll.filter[k])
    .map(([k, name]) =>
      h(
        'button.on-chip',
        {
          type: 'button',
          id: `off-${k}`,
          'aria-label': `Remove filter: ${name}, ${said(k)}`,
          onclick: () => filter({ [k]: '' }),
        },
        h('span', {}, `${name}: `, h('b', {}, said(k))),
        icon('close'),
      ),
    );
  return h(
    'div.filterbar',
    {},
    box,
    n > 0 &&
      h(
        'div.on-chips',
        { role: 'group', 'aria-label': 'Filters that are on' },
        chips,
        h(
          'button.link',
          { type: 'button', id: 'filter-clear', onclick: () => filter(blank(), {}) },
          'Clear all',
        ),
      ),
  );
}
/** The seed of coat number i. Filtering by symbol passes over coats that have none. */
function seedOf(i, rules) {
  const seed = `${roll.seed}${i}`;
  const { theme, charge, count } = roll.filter;
  if (!theme && !charge && !count) return seed;
  for (let n = 0; n < 40; n++) {
    const next = n ? `${seed}-${n}` : seed;
    if (JSON.stringify(generate(next, rules).coat).includes('"charge"')) return next;
  }
  return seed;
}
/** What it takes to draw coat number i. */
function order(i) {
  const colors = roll.real ? {} : { ...(roll.mix ? {} : state.colors), ...roll.own };
  const look = {
    ...app.look(),
    ...(roll.mix ? { style: '', palette: '' } : {}),
    colors,
    layers: [],
    fills: {},
    nudge: {},
    ground: '',
  };
  const size = sizeFor(wall.cell - 26);
  if (roll.real) {
    // Real arms keep their true colours, so mixed styles leave out the ones without colour.
    if (roll.mix)
      Object.assign(look, REAL_LOOK, { form: look.form, style: TRUE[i % TRUE.length], shape: '' });
    return [`${REAL[i]}|${roll.key}`, { design: realDesign(REAL[i]), look }, size];
  }
  const rules = app.rules({ ...state, ...roll.filter, strict: roll.strict });
  const seed = seedOf(i, rules);
  return [`${seed}|${roll.key}`, { seed, rules, look }, size];
}
/** One coat in the Explore grid. */
function card(i) {
  const [key, job, size] = order(i);
  const { look } = job;
  const real = roll.real && FAMOUS[REAL[i]];
  const seed = real ? REAL[i] : job.seed;
  const img = h('img', { alt: '' });
  const name = h('span', {}, '\u00a0');
  const saved = () => ({
    ...snapshot(),
    ...roll.filter,
    strict: roll.strict,
    seed,
    blazon: real ? job.design.blazon : '',
    name: real ? real.name : '',
    motto: real ? real.name : '',
    colors: look.colors,
    layers: [],
    fills: {},
    nudge: {},
    // A real coat keeps the style of its picture. A new one grows its own from the seed.
    ...(roll.mix ? (real ? { style: look.style, palette: look.palette } : { style: '', palette: '' }) : {}),
  });
  const open = h(
    'button.open',
    { type: 'button', onclick: () => openFrom(img, saved()) },
    img,
    name,
    real && h('small', {}, real.who),
  );
  const box = h('article.card', {}, open);
  const keep = iconButton(
    'heart',
    'Save to the library',
    async () => {
      if (await app.keep(name.textContent, saved())) {
        roll.kept.add(seed);
        keep.setAttribute('aria-pressed', 'true');
      }
    },
    { 'aria-pressed': String(roll.kept.has(seed)) },
  );
  const show = (r) => {
    name.textContent = r.name;
    open.title = real ? `${r.blazon} ${real.note}` : r.blazon;
    box.style.setProperty('--tone', r.tone);
    keep.setAttribute('aria-label', `Save ${r.name} to the library`);
    img.src = r.src;
    // Each coat fades in once, not every time it scrolls back into view.
    if (!roll.shown.has(i)) enter(img, { y: 8, scale: 0.96, ms: 420 });
    roll.shown.add(i);
  };
  plate(img, key, job, size, show);
  box.append(
    keep,
    iconButton('share', 'Share this coat', () => app.share(saved(), name.textContent)),
  );
  return box;
}

// ---- Library ----
const shelf = { find: '', sort: 'new', list: [], top: 0 };
let rack;
/** Show the Library page, with its search and order applied. */
export async function library() {
  const none = $('library-none');
  rack ??= virtual($('library-grid'), {
    scroller: $('library'),
    count: 0,
    min: 190,
    gap: 12,
    row: (w) => w + 116,
    over: 500,
    lead: 130,
    draw: saved,
  });
  let all;
  try {
    all = await coats.all();
  } catch {
    none.replaceChildren(
      h(
        'p.empty',
        {},
        'This browser is blocking storage, often because of a private window. Open Coatery in a normal window to use the library.',
      ),
    );
    return;
  }
  $('library-count').textContent = all.length
    ? `${all.length} coat${all.length > 1 ? 's' : ''}, kept in this browser only. Save a backup to move them or keep them safe.`
    : '';
  const q = shelf.find.toLowerCase();
  const list = all.filter((c) => c.name.toLowerCase().includes(q));
  if (shelf.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (shelf.sort === 'old') list.reverse();
  none.replaceChildren(
    ...(all.length
      ? list.length
        ? []
        : [h('p.empty', {}, 'No saved coat has that name.')]
      : [
          h(
            'div.empty',
            {},
            h(
              'p',
              {},
              'Nothing saved yet. Choose “Save to library” while you work, or the heart on any coat in Explore.',
            ),
            h('button.primary', { type: 'button', onclick: () => app.go('explore') }, 'Explore coats'),
          ),
        ]),
  );
  shelf.list = list;
  rack.reset(list.length);
  $('library').scrollTop = shelf.top;
}
/** One coat in the library grid. */
function saved(i) {
  const c = shelf.list[i];
  const s = sane(c.state);
  const img = h('img', { alt: '' });
  const d = app.build(s);
  const box = h('article.card');
  plate(
    img,
    JSON.stringify(c.state),
    { design: d, look: app.look(s.form, s) },
    sizeFor(rack.cell - 26),
    (r) => {
      img.src = r.src;
      box.style.setProperty('--tone', r.tone);
    },
  );
  const menu = h(
    'div.acts',
    {},
    iconButton('edit', `Rename ${c.name}`, async () => {
      const name = await ask('Name in the library', c.name);
      if (name) {
        await coats.put({ ...c, name, saved: Date.now() });
        library();
      }
    }),
    iconButton('copy', `Duplicate ${c.name}`, async () => {
      await coats.put(coats.make(`${c.name} (copy)`, c.state));
      library();
    }),
    iconButton('share', `Share ${c.name}`, () => app.share(s, c.name)),
    iconButton('save', `Save ${c.name} as SVG`, async () =>
      download(
        new Blob([await finish(render(d, app.look(s.form, s)))], { type: 'image/svg+xml' }),
        `${slug(c.name)}-${s.form}.svg`,
      ),
    ),
    iconButton('bin', `Delete ${c.name}`, async () => {
      await coats.drop(c.id);
      if (app.kept === c.id) app.kept = null;
      library();
      toast(`${c.name} deleted`, 'Undo', async () => {
        await coats.put(c);
        library();
      });
    }),
  );
  box.append(
    h(
      'button.open',
      { type: 'button', title: d.blazon, onclick: () => openFrom(img, s, c.id) },
      img,
      h('span', {}, c.name),
      h('small', {}, `${FORM_NAMES[s.form]}, ${new Date(c.saved).toLocaleDateString()}`),
    ),
    menu,
  );
  return box;
}
/** Remember how far a page was scrolled before it is hidden. */
export function leave() {
  if (!$('explore').hidden) roll.top = $('explore').scrollTop;
  if (!$('library').hidden) shelf.top = $('library').scrollTop;
}
/** A name made safe for use as a file name. */
export const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'coat';
/** The search, sort and backup controls. */
export function libraryTools() {
  const find = h('input', {
    id: 'library-find',
    placeholder: 'Search by name',
    'aria-label': 'Search the library',
    oninput: () => {
      shelf.find = find.value;
      library();
    },
  });
  const file = h('input', {
    id: 'library-file',
    accept: '.json',
    onchange: async () => {
      const f = file.files[0];
      if (!f) return;
      try {
        const r = await restore(await f.text());
        for (const x of r.fonts)
          if (!uploaded.some((u) => u.family === x.family)) {
            await addFont(x.family, x.blob)
              .then(() => uploaded.push({ family: x.family }))
              .catch(() => {});
          }
        toast(
          r.added
            ? `${r.added} coat${r.added > 1 ? 's' : ''} added`
            : 'Everything in that backup is already here',
        );
        library();
      } catch (e) {
        toast(e.message);
      }
      file.value = '';
    },
  });
  find.setAttribute('type', 'search');
  file.setAttribute('type', 'file');
  const sort = h(
    'select',
    {
      id: 'library-sort',
      'aria-label': 'Sort by',
      onchange: () => {
        shelf.sort = sort.value;
        library();
      },
    },
    new Option('Newest first', 'new'),
    new Option('Oldest first', 'old'),
    new Option('Name', 'name'),
  );
  $('library-tools').replaceChildren(
    find,
    sort,
    h(
      'button',
      {
        type: 'button',
        onclick: async () => {
          download(await backup(), 'coatery-library.json');
          toast('Backup saved');
        },
      },
      icon('save'),
      'Save a backup',
    ),
    h('label.file', { htmlFor: 'library-file' }, icon('plus'), 'Add from a backup', file),
  );
}
