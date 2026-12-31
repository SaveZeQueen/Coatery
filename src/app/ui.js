// Small DOM kit: elements, icons and the controls every panel shares.
import { CHARGES, TINCTURES } from '../core/index.js';
import { virtual } from './virtual.js';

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
  close: 'M6 6l12 12M18 6 6 18',
  reset: 'M4 4v6h6M4.500 10A8 8 0 1 1 4 14',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M15.500 15.500 21 21',
  edit: 'm4 20 1-4L16 5l3 3L8 19z',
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

let n = 0;
/** One labelled row. The control gets a stable id so focus survives a redraw. */
const row = (label, control, hint, after) => {
  control.id ||= `c${n++}`;
  const id = `${control.id}-hint`;
  if (hint) control.setAttribute('aria-describedby', id);
  return h(
    'div.row',
    {},
    h('label', { htmlFor: control.id }, label),
    h('div.with', {}, control, after),
    hint && h('p.hint', { id }, hint),
  );
};
/** A labelled menu. `list` holds [value, name], or [group, [...]] for groups. */
export function select(id, label, list, value, onpick, { any = 'Any', hint, disabled, after } = {}) {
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
  return row(label, s, hint, after);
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
/** A colour picker. live() runs while choosing, done() at the end. */
export function colour(id, label, value, live, done) {
  const c = h('input.well', {
    id: `f-${id}`,
    value,
    'aria-label': label,
    title: label,
    oninput: () => live(c.value),
    onchange: () => done(c.value),
  });
  c.setAttribute('type', 'color');
  c.value = value;
  return c;
}
const PATTERN = {
  ermine:
    'radial-gradient(circle at 30% 35%, var(--b) 18%, transparent 20%), radial-gradient(circle at 72% 72%, var(--b) 18%, transparent 20%), var(--a)',
  vair: 'conic-gradient(from 45deg at 50% 50%, var(--a) 25%, var(--b) 0 50%, var(--a) 0 75%, var(--b) 0)',
  potent: 'repeating-conic-gradient(var(--a) 0 25%, var(--b) 0 50%) 0 0/50% 50%',
};
/** Tincture swatches. `pal` gives their colours. */
export const swatches = (id, label, list, value, pal, onpick) =>
  h(
    'div.row.swrow',
    {},
    h('span', { id: `l-${id}` }, label),
    h(
      'div.sw',
      { role: 'group', 'aria-labelledby': `l-${id}` },
      list.map((t) => {
        const T = TINCTURES[t];
        const name = t === 'counterchanged' ? 'Counterchanged (field colours swapped)' : cap(T.name);
        const b = h('button', {
          type: 'button',
          id: `s-${id}-${t}`,
          title: name,
          'aria-label': name,
          'aria-pressed': String([value].flat().includes(t)),
          onclick: () => onpick(t),
        });
        if (t === 'counterchanged') b.style.background = 'linear-gradient(135deg, #1c2320 50%, #f8f9f5 50%)';
        else if (T.fur) {
          b.style.setProperty('--a', pal[T.fur[0]]);
          b.style.setProperty('--b', pal[T.fur[1]]);
          b.style.background = PATTERN[T.cut];
        } else b.style.background = pal[t];
        return b;
      }),
    ),
  );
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
export const symbolButton = (id, label, value, onclick) =>
  h(
    'div.row',
    {},
    h('span', { id: `l-${id}` }, label),
    h(
      'button.symbol',
      { type: 'button', id: `y-${id}`, onclick, 'aria-describedby': `l-${id}` },
      CHARGES[value] ? glyph(value) : null,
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
/** A titled block in a panel. */
export const section = (title, ...kids) => h('section.block', {}, h('h3', {}, title), ...kids);
