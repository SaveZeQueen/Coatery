// Small DOM kit: elements, icons and the controls every panel shares.
import { CHARGES, SOLIDS, TINCTURES, nearestTincture } from '../core/index.js';
import { virtual } from './virtual.js';
import { openPicker } from './picker.js';
import { info } from './glossary.js';

export const $ = (id) => document.getElementById(id);
/** Capital first letter. */
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** h('button.primary', { onclick }, 'Text', child) */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const e = document.createElement(name);
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e[k] = v;
    else if (k in e && !['list', 'form', 'type', 'role'].includes(k) && !k.startsWith('aria')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}
const ICONS = {
  arms: 'M4 4h16v7c0 5-4 8-8 10-4-2-8-5-8-10zM12 4v17M4 11h16',
  style: 'M4 20c3 0 4-1 4-3a2 2 0 0 0-4 0zM9 15 19 4l2 2-10 11',
  colours:
    'M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h2c3 0 4-2 4-4 0-5-4-8-9-8zM7.5 11h.01M11 7.5h.01M16 9h.01',
  dressing: 'M6 13V9a6 6 0 0 1 12 0v4l-3 7H9zM6 11h12M12 3v8',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  layers: 'm12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5',
  cube: 'm12 2.5 8.5 4.7v9.6L12 21.5l-8.500-4.700V7.200zM3.500 7.200 12 12l8.500-4.800M12 12v9.500',
  undo: 'M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2',
  redo: 'm15 7 5 5-5 5M20 12H9a5 5 0 0 0 0 10h2',
  heart:
    'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 11.500 19 15 12 20z',
  save: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM7.6 8.3a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0M11.3 12a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0M15 15.7a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0',
  pointer: 'm5 3 14 8-6 2-2 6z',
  bucket: 'm11 3 8 8-8 8-8-8zM11 3 9 1M3 11h16M21 15c1.500 2 1.500 4 0 4s-1.500-2 0-4z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  share:
    'M18 8a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM6 15a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM18 22a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM8.600 13.500l6.800 4M15.400 6.500l-6.800 4',
  cup: 'M4 8h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 10h2a2.500 2.500 0 0 1 0 5h-2M10 15.500l-2.300-2.300a1.400 1.400 0 0 1 2.300-1.500 1.400 1.400 0 0 1 2.300 1.500z',
  github:
    'M9 20c-4.500 1.400-4.500-2.500-6-3m12 5v-3.900a3.400 3.400 0 0 0-.9-2.600c3.100-.4 6.400-1.500 6.400-7a5.400 5.400 0 0 0-1.500-3.700 5 5 0 0 0-.1-3.800s-1.200-.3-3.900 1.500a13.400 13.400 0 0 0-7 0C5.300-.2 4.100.1 4.100.1A5 5 0 0 0 4 3.900a5.400 5.400 0 0 0-1.500 3.800c0 5.400 3.300 6.600 6.400 7A3.400 3.400 0 0 0 8 17.200V22',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  moon: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  hidden:
    'M3 3l18 18M10 5.300A9 9 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.700M6 7a17 17 0 0 0-4 5s4 7 10 7a9 9 0 0 0 4-1',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  check: 'M4 12.5L9.5 18L20 6.5',
  close: 'M6 6l12 12M18 6 6 18',
  reset: 'M4 4v6h6M4.500 10A8 8 0 1 1 4 14',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M15.500 15.500 21 21',
  edit: 'm4 20 1-4L16 5l3 3L8 19z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5.500M12 7.600v.1',
  dropper: 'm14 6 4 4M16 8l-9 9-3 1 1-3 9-9M13 5l2-2a2.100 2.100 0 0 1 3 0l3 3a2.100 2.100 0 0 1 0 3l-2 2z',
  star: 'm12 3 2.700 5.600 6.100.800-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.800z',
  filter: 'M4 5h16l-6 7.500V19l-4 2v-8.500z',
  flip: 'M12 3v18M9 7l-6 10h6zM15 7l6 10h-6z',
  spin: 'M4 12a8 4 0 1 0 5-3.700M9 4v5h5',
};
/** One of the line icons, as an SVG element. */
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('i');
  p.setAttribute('d', ICONS[name]);
  s.append(p);
  return s;
}
/** A button that shows only an icon, with its label for screen readers. */
export const iconButton = (name, label, onclick, props = {}) =>
  h('button.icon', { type: 'button', 'aria-label': label, title: label, onclick, ...props }, icon(name));

/** A label with an (i) button after it, if there is a term to explain. */
const titled = (label, term) => (term ? h('span.lab', {}, label, info(term)) : label);

let n = 0;
/** One labelled row. The control gets a stable id so focus survives a redraw. */
export const row = (label, control, hint, after, term) => {
  control.id ||= `c${n++}`;
  const id = `${control.id}-hint`;
  if (hint) control.setAttribute('aria-describedby', id);
  return h(
    'div.row',
    {},
    titled(h('label', { htmlFor: control.id }, label), term),
    h('div.with', {}, control, after),
    hint && h('p.hint', { id }, hint),
  );
};
/** A labelled menu. `list` holds [value, name], or [group, [...]] for groups. */
export function select(id, label, list, value, onpick, { any = 'Any', hint, disabled, after, term } = {}) {
  const opt = ([v, name]) =>
    Array.isArray(name)
      ? h('optgroup', { label: v }, name.map(opt))
      : new Option(name, v, false, v === value);
  const s = h(
    'select',
    { id: `f-${id}`, disabled, onchange: () => onpick(s.value) },
    any === null ? null : new Option(any, ''),
    list.map(opt),
  );
  s.value = value ?? '';
  if (any !== null && value) s.classList.add('set');
  return row(label, s, hint, after, term);
}
/** `live` runs while dragging, `done` once on release. */
export function slider(id, label, { min, max, step, value, base = value, unit = '', hint }, live, done) {
  const show = (v) => `${Math.round(v * 100) / 100}${unit}`;
  const out = h('output', { htmlFor: `f-${id}` }, show(value));
  const s = h('input', {
    id: `f-${id}`,
    type: 'range',
    min,
    max,
    step,
    value,
    oninput: () => {
      out.textContent = show(+s.value);
      reset.hidden = +s.value === base;
      live(+s.value);
    },
    onchange: () => done(+s.value),
  });
  s.setAttribute('type', 'range');
  s.min = min;
  s.max = max;
  s.step = step;
  s.value = value;
  const reset = iconButton(
    'reset',
    `Reset ${label.toLowerCase()}`,
    () => {
      live(base);
      done(base);
    },
    { hidden: value === base },
  );
  const r = row(label, s, hint, h('span.val', {}, out, reset));
  r.classList.add('slide');
  return r;
}
/** A labelled text box, or a larger one if `area` is set. */
export function field(id, label, value, onset, { area, hint, max = 60, placeholder } = {}) {
  const e = h(area ? 'textarea' : 'input', {
    id: `f-${id}`,
    value,
    maxLength: max,
    spellcheck: false,
    autocomplete: 'off',
    placeholder,
    onchange: () => onset(e.value.trim()),
  });
  if (!area) e.setAttribute('type', 'text');
  const r = row(label, e, hint);
  r.classList.add('stack');
  return r;
}
/** A labelled tick box. */
export const check = (id, label, on, onset) =>
  h(
    'label.check',
    {},
    (() => {
      const c = h('input', { id: `f-${id}`, checked: on, onchange: () => onset(c.checked) });
      c.setAttribute('type', 'checkbox');
      return c;
    })(),
    label,
  );
/** A row of buttons where one is chosen. */
export const segment = (label, list, value, onpick, cls = '') =>
  h(
    `div.seg${cls}`,
    { role: 'group', 'aria-label': label },
    list.map(([v, name, ic]) =>
      h(
        'button',
        {
          type: 'button',
          id: `g-${label.replace(/\W/g, '')}-${v}`,
          'aria-pressed': String(v === value),
          onclick: () => onpick(v),
        },
        ic && icon(ic),
        name,
      ),
    ),
  );
/** A button that opens the colour picker. live() runs while choosing, done() at the end. */
export function colour(id, label, value, live, done) {
  const b = h(
    'button.well',
    {
      type: 'button',
      id: `f-${id}`,
      'aria-label': `${label}, ${value}`,
      'aria-haspopup': 'dialog',
      title: label,
      onclick: () =>
        openPicker(b, {
          title: label,
          value,
          live: (v) => {
            // The panel may have been redrawn since the picker opened.
            ($(b.id) ?? b).style.setProperty('--now', v);
            live(v);
          },
          done,
        }),
    },
    h('i.drop'),
  );
  b.style.setProperty('--now', value);
  return b;
}
const PATTERN = {
  ermine:
    'radial-gradient(circle at 30% 35%, var(--b) 18%, transparent 20%), radial-gradient(circle at 72% 72%, var(--b) 18%, transparent 20%), var(--a)',
  vair: 'conic-gradient(from 45deg at 50% 50%, var(--a) 25%, var(--b) 0 50%, var(--a) 0 75%, var(--b) 0)',
  potent: 'repeating-conic-gradient(var(--a) 0 25%, var(--b) 0 50%) 0 0/50% 50%',
};
/** What the tinctures are called in everyday words. */
const PLAIN = {
  or: 'gold',
  argent: 'silver, white',
  gules: 'red',
  azure: 'blue',
  vert: 'green',
  sable: 'black',
  purpure: 'purple',
  tenne: 'orange',
  sanguine: 'blood red',
  ermine: 'black on white',
  erminois: 'black on gold',
  ermines: 'white on black',
  pean: 'gold on black',
  vair: 'bells',
  potent: 'crutches',
  counterchanged: 'field swapped',
};
/** The CSS background that shows a tincture in a palette. */
export function tinctureCss(t, pal) {
  if (t === 'counterchanged') return 'linear-gradient(135deg, #1c2320 50%, #f8f9f5 50%)';
  const T = TINCTURES[t];
  if (!T.fur) return pal[t];
  return PATTERN[T.cut].replaceAll('var(--a)', pal[T.fur[0]]).replaceAll('var(--b)', pal[T.fur[1]]);
}
/** An everyday word for a tincture, such as "gold". */
export const plainly = (t) =>
  TINCTURES[t].fur ? TINCTURES[t].name : t === 'or' ? 'gold' : PLAIN[t].split(',')[0];
const tinctureName = (t) => (t === 'counterchanged' ? 'Counterchanged' : cap(TINCTURES[t].name));
/** The rows of the picker's list of heraldic colours. */
const listed = (list, pal) => list.map((t) => [t, tinctureName(t), PLAIN[t], tinctureCss(t, pal)]);
/**
 * One row for the colour of a part of the arms. The button opens the picker,
 * which offers any colour as well as the heraldic ones in `list`.
 *   t     the tincture in the blazon, and `own` the user's own colour over it
 *   pick  called with a tincture
 *   live  called with a colour while it is dragged, `done` once it is settled
 */
export function dye(id, label, { list, t, own, pal, pick, live, done, term }) {
  const start = own ?? (t === 'counterchanged' ? pal.argent : pal[TINCTURES[t].fur?.[0] ?? t]);
  const b = h(
    'button.dye',
    {
      type: 'button',
      id: `s-${id}`,
      'aria-haspopup': 'dialog',
      'aria-describedby': `l-${id}`,
      onclick: () =>
        openPicker(b, {
          title: label,
          value: start,
          names: listed(list, pal),
          named: own ? null : t,
          pick,
          live: (v) => {
            ($(b.id) ?? b).firstChild.style.background = v;
            live(v);
          },
          done,
        }),
    },
    h('i.drop', { style: `background:${own ?? tinctureCss(t, pal)}` }),
    h('span', {}, own ? 'Custom' : tinctureName(t), h('small', {}, own ?? PLAIN[t])),
  );
  return h('div.row', {}, titled(h('span', { id: `l-${id}` }, label), term), b);
}
/**
 * A set of colours to keep to: a chip for each one, and a button to add more.
 * Each is a tincture, with the user's own shade of it in `own` if they chose one.
 * change(list, own) gets the new set.
 */
export function dyes(id, label, { list, own, pal, change, term }) {
  /** Open the picker to replace tincture `was`, or to add one if it is null. */
  const choose = (anchor, was) => {
    let at = was;
    const put = (t, hex) => {
      const colours = { ...own };
      delete colours[at];
      delete colours[t];
      if (hex) colours[t] = hex;
      list = at && list.includes(at) ? list.map((x) => (x === at ? t : x)) : [...list, t];
      own = colours;
      at = t;
      change(list, own);
    };
    const free = SOLIDS.filter((t) => t === was || !list.includes(t));
    openPicker(anchor, {
      title: was ? `Change ${tinctureName(was)}` : 'Add a colour',
      value: was ? (own[was] ?? pal[was]) : pal[free[0]],
      names: listed(free, pal),
      named: was && !own[was] ? was : null,
      pick: (t) => put(t),
      // The nearest tincture that is still free stands for it in the blazon.
      done: (hex) =>
        put(
          nearestTincture(
            hex,
            pal,
            list.filter((t) => t !== at),
          ),
          hex,
        ),
    });
  };
  const chips = list.map((t) => {
    const name = own[t] ? own[t] : tinctureName(t);
    const b = h(
      'button.dye',
      { type: 'button', id: `s-${id}-${t}`, 'aria-haspopup': 'dialog', onclick: () => choose(b, t) },
      h('i.drop', { style: `background:${own[t] ?? pal[t]}` }),
      h('span', {}, name),
    );
    return h(
      'span.dye-chip',
      {},
      b,
      iconButton('close', `Remove ${name}`, () => {
        const colours = { ...own };
        delete colours[t];
        change(
          list.filter((x) => x !== t),
          colours,
        );
      }),
    );
  });
  const add =
    list.length < SOLIDS.length &&
    h(
      'button.add-dye',
      { type: 'button', id: `s-${id}-add`, 'aria-haspopup': 'dialog', onclick: () => choose(add, null) },
      icon('plus'),
      list.length ? 'Add' : 'Add a colour',
    );
  return h(
    'div.row.dyes-row',
    {},
    titled(h('span', { id: `l-${id}` }, label), term),
    h('div.dyes', { role: 'group', 'aria-labelledby': `l-${id}` }, chips, add),
  );
}
/** A small picture of a symbol from the library. */
export function glyph(id) {
  const c = CHARGES[id];
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '-52 -52 104 104');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('glyph');
  // Library paths are generated from this code, never from a user's data.
  s.innerHTML = `<path d="${c.d}"/>${c.detail ? `<path class="dt" d="${c.detail}"/>` : ''}${c.accent ? `<path class="ac" d="${c.accent}"/>` : ''}`;
  return s;
}
/** The name of a symbol, for menus. */
export const chargeName = (id) => cap(CHARGES[id].one);
/** A button that shows a symbol and opens the picker. */
export const symbolButton = (id, label, value, onclick, term) =>
  h(
    'div.row',
    {},
    titled(h('span', { id: `l-${id}` }, label), term),
    h(
      'button.symbol',
      { type: 'button', id: `y-${id}`, onclick, 'aria-describedby': `l-${id}` },
      CHARGES[value]
        ? glyph(value)
        : value === 'Any' || value === 'Auto'
          ? h('span.pic', {}, icon('dice'))
          : null,
      h('span', {}, CHARGES[value] ? chargeName(value) : value || 'Choose'),
    ),
  );

const GROUPS = {
  beast: 'Beasts',
  air: 'Winged',
  class: 'Classes',
  people: 'Peoples',
  flora: 'Plants',
  celestial: 'Sky',
};
/** Ask for a symbol. Resolves to an id, 'none', '' (seed decides) or null. */
export function pickSymbol({ title = 'Choose a symbol', filter = () => true, none, auto, value } = {}) {
  const tags = new Set(
    Object.values(CHARGES)
      .filter(filter)
      .flatMap((c) => c.tags),
  );
  const groups = [['all', 'All'], ...[...tags].sort().map((t) => [t, GROUPS[t] ?? cap(t)])];
  return new Promise((ok) => {
    let group = 'all';
    const find = h('input', {
      id: 'find',
      placeholder: 'Search, for example wolf or wizard',
      oninput: () => draw(),
      'aria-label': 'Search symbols',
    });
    const grid = h('div.symbols');
    const well = h('div.well-scroll', {}, grid);
    const chips = h('div.chips', { role: 'group', 'aria-label': 'Kind' });
    const count = h('p.hint', { role: 'status' });
    find.setAttribute('type', 'search');
    const d = h(
      'dialog.sheet',
      { 'aria-label': title },
      h(
        'header',
        {},
        h('h2', {}, title),
        iconButton('close', 'Close', () => done(null)),
      ),
      find,
      chips,
      count,
      well,
      (none || auto) &&
        h(
          'footer',
          {},
          none && h('button', { type: 'button', onclick: () => done('none') }, none),
          auto && h('button', { type: 'button', onclick: () => done('') }, auto),
        ),
    );
    const done = (v) => {
      d.close();
      d.remove();
      ok(v);
    };
    let list = [];
    const V = virtual(grid, {
      scroller: well,
      count: 0,
      min: 104,
      gap: 6,
      row: 108,
      draw: (i) => {
        const c = list[i];
        return h(
          'button',
          { type: 'button', 'aria-pressed': String(c.id === value), onclick: () => done(c.id) },
          glyph(c.id),
          h('span', {}, cap(c.one)),
        );
      },
    });
    const draw = () => {
      const q = find.value.trim().toLowerCase();
      list = Object.values(CHARGES)
        .filter(
          (c) =>
            filter(c) &&
            (group === 'all' || c.tags.includes(group)) &&
            (!q || [c.one, c.many, c.id, ...c.tags].some((s) => s.toLowerCase().includes(q))),
        )
        .sort((a, b) => a.one.replace(/^(an?|the) /, '').localeCompare(b.one.replace(/^(an?|the) /, '')));
      chips.replaceChildren(
        ...groups.map(([v, name]) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': String(v === group),
              onclick: () => {
                group = v;
                draw();
              },
            },
            name,
          ),
        ),
      );
      count.textContent = list.length
        ? `${list.length} symbol${list.length === 1 ? '' : 's'}`
        : 'Nothing matches. Try a shorter word or another kind.';
      well.scrollTop = 0;
      V.reset(list.length);
    };
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(null);
    });
    d.addEventListener('click', (e) => {
      if (e.target === d) done(null);
    });
    document.body.append(d);
    d.showModal();
    draw();
    const at = list.findIndex((c) => c.id === value);
    if (at > 0) V.reveal(at);
    find.focus();
  });
}
/** A short question in a dialog. Resolves to the text, or null. */
export function ask(title, value, action = 'Save') {
  return new Promise((ok) => {
    const input = h('input', { id: 'ask', value, maxLength: 80 });
    const done = (v) => {
      d.close();
      d.remove();
      ok(v);
    };
    input.setAttribute('type', 'text');
    const d = h(
      'dialog.sheet.small',
      { 'aria-label': title },
      h(
        'form',
        {
          onsubmit: (e) => {
            e.preventDefault();
            done(input.value.trim() || null);
          },
        },
        h('label', { htmlFor: 'ask' }, title),
        input,
        h(
          'footer',
          {},
          h('button', { type: 'button', onclick: () => done(null) }, 'Cancel'),
          h('button.primary', { type: 'submit' }, action),
        ),
      ),
    );
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(null);
    });
    document.body.append(d);
    d.showModal();
    input.select();
  });
}
let fade;
/** A short message at the bottom of the page, with an optional action. */
export function toast(msg, action, run) {
  const t = $('toast');
  t.replaceChildren(
    msg,
    ...(action
      ? [
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                t.classList.remove('on');
                run();
              },
            },
            action,
          ),
        ]
      : []),
  );
  t.classList.add('on');
  clearTimeout(fade);
  fade = setTimeout(() => t.classList.remove('on'), action ? 7000 : 3000);
}
const open = new Set();
/** A folding section that stays open across redraws. */
export function fold(id, title, ...kids) {
  const d = h(
    'details',
    { id: `d-${id}`, open: open.has(id), ontoggle: () => (d.open ? open.add(id) : open.delete(id)) },
    h('summary', {}, title),
    ...kids,
  );
  return d;
}
/** A titled block in a panel. `title` may be [title, term] to add an (i) button. */
export const section = (title, ...kids) => {
  const [name, term] = [title].flat();
  return h(
    'section.block',
    {},
    term ? h('div.lab', {}, h('h3', {}, name), info(term)) : h('h3', {}, name),
    ...kids,
  );
};
