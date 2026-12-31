// The Explore and Library pages.
import { generate, render } from '../core/index.js';
import { state, newSeed, sane, snapshot } from './state.js';
import { coats, backup, restore } from './library.js';
import { $, h, iconButton, icon, toast, ask, segment } from './ui.js';
import { withFont, addFont } from './fonts.js';
import { uri, download } from './raster.js';
import { virtual, later } from './virtual.js';
import { enter } from './motion.js';
import { FORM_NAMES, uploaded } from './panels.js';

let app;
export const connect = (a) => { app = a; };

/** Open a coat in the editor; its picture glides into place there. */
function openFrom(img, s, id) { img.style.viewTransitionName = 'coat'; app.open(s, id).then(() => { img.style.viewTransitionName = ''; }); }

// ---- Explore ----
// An endless grid. Coat number i always comes from the same seed, so it can be
// thrown away when it scrolls out of sight and drawn again later.
const roll = { seed: newSeed(), mix: true, key: '', top: 0, kept: new Set(), seen: new Map() };
let wall;
export function explore() {
  $('explore-tools').replaceChildren(
    h('button.primary', { type: 'button', onclick: fresh }, icon('dice'), 'New set'),
    segment('Styles', [['mix', 'Mixed styles'], ['one', 'Current style']], roll.mix ? 'mix' : 'one', (v) => { roll.mix = v === 'mix'; explore(); }),
    h('label.inline', {}, 'Show as', (() => { const s = h('select', { id: 'explore-form', onchange: () => { state.form = s.value; app.show(); } }, Object.entries(FORM_NAMES).map(([v, n]) => new Option(n, v))); s.value = state.form; return s; })()));
  const key = JSON.stringify([roll.seed, roll.mix, app.rules(), app.look()]);
  wall ??= virtual($('explore-grid'), { scroller: $('explore'), count: 0, min: 176, gap: 12, row: (w) => w + 58, over: 700, lead: 130, draw: card, more: () => { wall.count += 120; } });
  if (key === roll.key) { $('explore').scrollTop = roll.top; return; }
  roll.key = key;
  roll.seen.clear();
  $('explore').scrollTop = 0;
  wall.reset(120);
}
export function fresh() { roll.seed = newSeed(); explore(); }
function card(i) {
  const seed = `${roll.seed}${i}`, look = app.look(), own = roll.mix ? { ...look, style: '', palette: '' } : look, img = h('img', { alt: '' }), name = h('span', {}, '\u00a0');
  const saved = () => ({ ...snapshot(), seed, blazon: '', name: '', motto: '', layers: [], fills: {}, nudge: {}, ...(roll.mix ? { style: '', palette: '' } : {}) });
  const open = h('button.open', { type: 'button', onclick: () => openFrom(img, saved()) }, img, name), keep = iconButton('heart', 'Save to the library', async () => { if (await app.keep(name.textContent, saved())) { roll.kept.add(seed); keep.setAttribute('aria-pressed', 'true'); } }, { 'aria-pressed': String(roll.kept.has(seed)) });
  const show = (r, quick) => { name.textContent = r.name; open.title = r.blazon; keep.setAttribute('aria-label', `Save ${r.name} to the library`); img.src = r.src; if (!quick) enter(img, { y: 0, scale: 0.96 }); };
  const had = roll.seen.get(seed);
  if (had) show(had, true); else later(img, async () => {
    const d = generate(seed, app.rules()), r = { name: d.name, blazon: d.blazon, src: uri(await withFont(render(d, { ...own, layers: [], fills: {}, nudge: {}, ground: '' }))) };
    if (roll.seen.size > 240) roll.seen.delete(roll.seen.keys().next().value);
    roll.seen.set(seed, r);
    show(r);
  });
  return h('article.card', {}, open, keep);
}

// ---- Library ----
const shelf = { find: '', sort: 'new', list: [], top: 0 };
let rack;
export async function library() {
  const none = $('library-none');
  rack ??= virtual($('library-grid'), { scroller: $('library'), count: 0, min: 190, gap: 12, row: (w) => w + 116, over: 500, lead: 130, draw: saved });
  let all;
  try { all = await coats.all(); } catch { none.replaceChildren(h('p.empty', {}, 'This browser is blocking storage, often because of a private window. Open Coatery in a normal window to use the library.')); return; }
  $('library-count').textContent = all.length ? `${all.length} coat${all.length > 1 ? 's' : ''}, kept in this browser only. Save a backup to move them or keep them safe.` : '';
  const q = shelf.find.toLowerCase(), list = all.filter((c) => c.name.toLowerCase().includes(q));
  if (shelf.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (shelf.sort === 'old') list.reverse();
  none.replaceChildren(...(all.length ? list.length ? [] : [h('p.empty', {}, 'No saved coat has that name.')] : [h('div.empty', {}, h('p', {}, 'Nothing saved yet. Choose “Save to library” while you work, or the heart on any coat in Explore.'), h('button.primary', { type: 'button', onclick: () => app.go('explore') }, 'Explore coats'))]));
  shelf.list = list;
  rack.reset(list.length);
  $('library').scrollTop = shelf.top;
}
function saved(i) {
  const c = shelf.list[i], s = sane(c.state), img = h('img', { alt: '' }), d = app.build(s);
  later(img, async () => { img.src = uri(await withFont(render(d, app.look(s.form, s)))); });
  const menu = h('div.acts', {},
    iconButton('edit', `Rename ${c.name}`, async () => { const name = await ask('Name in the library', c.name); if (name) { await coats.put({ ...c, name, saved: Date.now() }); library(); } }),
    iconButton('copy', `Duplicate ${c.name}`, async () => { await coats.put(coats.make(`${c.name} (copy)`, c.state)); library(); }),
    iconButton('save', `Save ${c.name} as SVG`, async () => download(new Blob([await withFont(render(d, app.look(s.form, s)))], { type: 'image/svg+xml' }), `${slug(c.name)}-${s.form}.svg`)),
    iconButton('bin', `Delete ${c.name}`, async () => { await coats.drop(c.id); if (app.kept === c.id) app.kept = null; library(); toast(`${c.name} deleted`, 'Undo', async () => { await coats.put(c); library(); }); }));
  return h('article.card', {}, h('button.open', { type: 'button', title: d.blazon, onclick: () => openFrom(img, s, c.id) }, img, h('span', {}, c.name), h('small', {}, `${FORM_NAMES[s.form]}, ${new Date(c.saved).toLocaleDateString()}`)), menu);
}
/** Remember how far a page was scrolled before it is hidden. */
export function leave() { if (!$('explore').hidden) roll.top = $('explore').scrollTop; if (!$('library').hidden) shelf.top = $('library').scrollTop; }
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'coat';
export function libraryTools() {
  const find = h('input', { id: 'library-find', placeholder: 'Search by name', 'aria-label': 'Search the library', oninput: () => { shelf.find = find.value; library(); } }), file = h('input', { id: 'library-file', accept: '.json', onchange: async () => {
    const f = file.files[0];
    if (!f) return;
    try { const r = await restore(await f.text()); for (const x of r.fonts) if (!uploaded.some((u) => u.family === x.family)) { await addFont(x.family, x.blob).then(() => uploaded.push({ family: x.family })).catch(() => {}); } toast(r.added ? `${r.added} coat${r.added > 1 ? 's' : ''} added` : 'Everything in that backup is already here'); library(); } catch (e) { toast(e.message); }
    file.value = '';
  } });
  find.setAttribute('type', 'search'); file.setAttribute('type', 'file');
  const sort = h('select', { id: 'library-sort', 'aria-label': 'Sort by', onchange: () => { shelf.sort = sort.value; library(); } }, new Option('Newest first', 'new'), new Option('Oldest first', 'old'), new Option('Name', 'name'));
  $('library-tools').replaceChildren(find, sort, h('button', { type: 'button', onclick: async () => { download(await backup(), 'coatery-library.json'); toast('Backup saved'); } }, icon('save'), 'Save a backup'), h('label.file', { htmlFor: 'library-file' }, icon('plus'), 'Add from a backup', file));
}
