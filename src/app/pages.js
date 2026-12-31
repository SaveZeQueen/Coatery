// The Explore and Library pages.
import { generate, render, PALETTES } from '../core/index.js';
import { state, newSeed, sane, snapshot, GRAMMAR } from './state.js';
import { coats, backup, restore } from './library.js';
import { $, h, iconButton, icon, toast, ask, segment } from './ui.js';
import { addFont } from './fonts.js';
import { finish, download } from './raster.js';
import { plate, ahead, sizeFor } from './press.js';
import { virtual } from './virtual.js';
import { enter } from './motion.js';
import { FORM_NAMES, uploaded, grammarFields } from './panels.js';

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
const roll = {
  seed: newSeed(),
  mix: true,
  /** The filters, in the same form as the rules for new arms. */
  filter: null,
  open: innerWidth > 700,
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
  tools();
  const key = JSON.stringify([roll.seed, roll.mix, roll.filter, state.strict, app.look()]);
  wall ??= virtual($('explore-grid'), {
    scroller: $('explore'),
    count: 0,
    // Two to a row on a phone.
    min: innerWidth < 500 ? 140 : 176,
    gap: 12,
    row: (w) => w + 58,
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
  wall.reset(BATCH);
  batch(0);
}
/** Start a new set of coats. */
export function fresh() {
  roll.seed = newSeed();
  explore();
}
/** Draw the coats from number `from` to the end, and say how it is going. */
function batch(from) {
  const list = Array.from({ length: wall.count - from }, (_, i) => order(from + i));
  ahead(list, (left) => footer(left, list.length));
}
/** The line under the grid: progress while drawing, then what comes next. */
function footer(left, size) {
  const full = wall.count >= LIMIT;
  $('explore-status').replaceChildren(
    ...(left
      ? [h('i.spin', { 'aria-hidden': 'true' }), `Drawing ${size - left} of ${size}`]
      : [
          full
            ? `That is all ${LIMIT} coats in this set. Start a new set for more.`
            : `${wall.count} coats so far, up to ${LIMIT} in a set`,
        ]),
  );
  $('explore-more').hidden = full;
  $('explore-fresh').hidden = !full;
}
/** Bring in the next batch. */
export function more() {
  const from = wall.count;
  wall.grow(Math.min(LIMIT, from + BATCH));
  batch(from);
}
/** The row of controls above the grid. */
function tools() {
  const focus = document.activeElement?.id;
  const form = h(
    'select',
    {
      id: 'explore-form',
      onchange: () => {
        state.form = form.value;
        app.show();
      },
    },
    Object.entries(FORM_NAMES).map(([v, n]) => new Option(n, v)),
  );
  form.value = state.form;
  const styles = [
    ['mix', 'Mixed styles'],
    ['one', 'Current style'],
  ];
  const pick = (v) => {
    roll.mix = v === 'mix';
    explore();
  };
  const filter = (patch) => {
    Object.assign(roll.filter, patch);
    explore();
  };
  const n = chosen();
  const filters = h(
    'details.filters',
    {
      open: roll.open,
      ontoggle: () => {
        roll.open = filters.open;
      },
    },
    h('summary', { id: 'explore-filters' }, n ? `Filters (${n} on)` : 'Filters'),
    h('div.fields', {}, grammarFields(roll.filter, filter, PALETTES.classic, 'filter-')),
    n > 0 &&
      h(
        'button.link',
        { type: 'button', id: 'filter-clear', onclick: () => filter(blank()) },
        'Clear all filters',
      ),
  );
  $('explore-tools').replaceChildren(
    h('button.primary', { type: 'button', id: 'explore-new', onclick: fresh }, icon('dice'), 'New set'),
    segment('Styles', styles, roll.mix ? 'mix' : 'one', pick),
    h('label.inline', {}, 'Show as', form),
    filters,
  );
  // Redrawing the controls must not lose the keyboard's place.
  if (focus) $(focus)?.focus({ preventScroll: true });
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
  const rules = app.rules({ ...state, ...roll.filter });
  const seed = seedOf(i, rules);
  const look = {
    ...app.look(),
    ...(roll.mix ? { style: '', palette: '' } : {}),
    layers: [],
    fills: {},
    nudge: {},
    ground: '',
  };
  return [`${seed}|${roll.key}`, { seed, rules, look }, sizeFor(wall.cell - 26)];
}
/** One coat in the Explore grid. */
function card(i) {
  const [key, job, size] = order(i);
  const { seed } = job;
  const img = h('img', { alt: '' });
  const name = h('span', {}, '\u00a0');
  const saved = () => ({
    ...snapshot(),
    ...roll.filter,
    seed,
    blazon: '',
    name: '',
    motto: '',
    layers: [],
    fills: {},
    nudge: {},
    ...(roll.mix ? { style: '', palette: '' } : {}),
  });
  const open = h('button.open', { type: 'button', onclick: () => openFrom(img, saved()) }, img, name);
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
    open.title = r.blazon;
    keep.setAttribute('aria-label', `Save ${r.name} to the library`);
    img.src = r.src;
    // Each coat fades in once, not every time it scrolls back into view.
    if (!roll.shown.has(i)) enter(img, { y: 8, scale: 0.96, ms: 420 });
    roll.shown.add(i);
  };
  plate(img, key, job, size, show);
  return h(
    'article.card',
    {},
    open,
    keep,
    iconButton('share', 'Share this coat', () => app.share(saved(), name.textContent)),
  );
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
  plate(
    img,
    JSON.stringify(c.state),
    { design: d, look: app.look(s.form, s) },
    sizeFor(rack.cell - 26),
    (r) => {
      img.src = r.src;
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
  return h(
    'article.card',
    {},
    h(
      'button.open',
      { type: 'button', title: d.blazon, onclick: () => openFrom(img, s, c.id) },
      img,
      h('span', {}, c.name),
      h('small', {}, `${FORM_NAMES[s.form]}, ${new Date(c.saved).toLocaleDateString()}`),
    ),
    menu,
  );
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
