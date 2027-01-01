// A menu with pictures. The row shows what is chosen, and its button opens a
// dialog where every choice is drawn.
import { h, icon, iconButton, row } from './ui.js';
import { plate, sizeFor } from './press.js';

/**
 * A frame for the picture of one choice. `art` is an element, or { key, job } for
 * press.js to draw. Small ones are drawn flat, which stays clear at that size.
 */
function picture(art, size, small) {
  if (!art) return h('span.pic.none', {}, icon('dice'));
  if (art instanceof Element) return h('span.pic', {}, art);
  const img = h('img', { alt: '' });
  const look = small ? { ...art.job.look, style: 'flat', ground: '', tune: {} } : art.job.look;
  plate(img, `${small ? 'small' : 'big'}|${art.key}`, { ...art.job, look }, sizeFor(size), (r) => {
    img.src = r.src;
  });
  return h('span.pic', {}, img);
}
/** The choices as groups: [[heading, [[value, name], ...]], ...]. */
function grouped(list) {
  const out = [];
  for (const [v, name] of list)
    if (Array.isArray(name)) out.push([v, name]);
    else if (out.length && !out.at(-1)[0]) out.at(-1)[1].push([v, name]);
    else out.push(['', [[v, name]]]);
  return out;
}
/** Move between the tiles with the arrow keys, as they lie on screen. */
function arrows(e, tiles) {
  const at = tiles.indexOf(document.activeElement);
  if (at < 0) return;
  const box = (t) => t.getBoundingClientRect();
  const me = box(tiles[at]);
  const mid = me.left + me.width / 2;
  let to = { ArrowRight: tiles[at + 1], ArrowLeft: tiles[at - 1], Home: tiles[0], End: tiles.at(-1) }[e.key];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const way = e.key === 'ArrowDown' ? 1 : -1;
    const far = (t) => (box(t).top - me.top) * way;
    const ahead = tiles.filter((t) => far(t) > 4);
    const next = Math.min(...ahead.map(far));
    to = ahead
      .filter((t) => far(t) < next + 4)
      .sort(
        (a, b) => Math.abs(box(a).left + me.width / 2 - mid) - Math.abs(box(b).left + me.width / 2 - mid),
      )[0];
  }
  if (!to) return;
  e.preventDefault();
  to.focus();
}
/** Open the dialog. Resolves to the value chosen, or null if it was closed. */
export function choose({ title, list, value = '', any, draw, wide }) {
  return new Promise((ok) => {
    const done = (v) => {
      d.close();
      d.remove();
      ok(v);
    };
    const tile = ([v, name]) =>
      h(
        'button',
        { type: 'button', 'aria-pressed': String(v === value), onclick: () => done(v) },
        picture(draw(v), 150),
        h('span.said', {}, name),
      );
    const groups = grouped(any == null ? list : [['', any], ...list]);
    const well = h(
      `div.well-scroll.looks${wide ? '.wide-looks' : ''}`,
      {},
      groups.flatMap(([head, items]) => [
        head && h('h3', {}, head),
        h('div.look-grid', { role: 'group', 'aria-label': head || title }, items.map(tile)),
      ]),
    );
    const d = h(
      'dialog.sheet.snug',
      { 'aria-label': title },
      h(
        'header',
        {},
        h('h2', {}, title),
        iconButton('close', 'Close', () => done(null)),
      ),
      well,
    );
    const tiles = [...well.querySelectorAll('button')];
    well.addEventListener('keydown', (e) => arrows(e, tiles));
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(null);
    });
    d.addEventListener('click', (e) => {
      if (e.target === d) done(null);
    });
    document.body.append(d);
    d.showModal();
    const now = tiles.find((t) => t.getAttribute('aria-pressed') === 'true') ?? tiles[0];
    now.focus({ preventScroll: true });
    now.scrollIntoView({ block: 'center' });
  });
}
/** Fuller titles, for labels that only make sense under their own heading. */
const TITLES = {
  kind: 'Field pattern',
  ord: 'Band',
  edge: 'Edge',
  marsh: 'Combine arms',
  layout: 'Layout',
  'p-wax': 'Wax shape',
  finish: 'Material',
};
/**
 * A labelled row whose button opens the dialog. The list holds [value, name], or
 * [group, [...]] for groups. draw(value) gives the picture of a choice.
 */
export function choice(
  id,
  label,
  list,
  value,
  onpick,
  {
    any = 'Any',
    hint,
    disabled,
    after,
    term,
    draw,
    wide,
    title = TITLES[id.replace(/\d+$/, '')] ?? label,
  } = {},
) {
  const flat = grouped(list).flatMap(([, items]) => items);
  const name = flat.find(([v]) => v === (value ?? ''))?.[1] ?? any ?? flat[0][1];
  const b = h(
    `button.choice${any !== null && value ? '.set' : ''}`,
    {
      type: 'button',
      disabled,
      'aria-haspopup': 'dialog',
      onclick: async () => {
        const v = await choose({ title, list, value: value ?? '', any, draw, wide });
        document.getElementById(b.id)?.focus({ preventScroll: true });
        if (v !== null && v !== (value ?? '')) onpick(v);
      },
    },
    picture(draw(value ?? ''), 40, true),
    h('span.said', {}, name),
    icon('down'),
  );
  b.id = `f-${id}`;
  return row(label, b, hint, after, term);
}
