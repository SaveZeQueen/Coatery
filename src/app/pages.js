// The Explore and Library pages.
import { generate, render } from '../core/index.js';
import { state, newSeed, sane, snapshot } from './state.js';
import { coats, backup, restore } from './library.js';
import { $, h, iconButton, icon, toast, ask, segment } from './ui.js';
import { withFont, addFont } from './fonts.js';
import { uri, download } from './raster.js';
import { FORM_NAMES, uploaded } from './panels.js';

let app;
export const connect = (a) => { app = a; };

// ---- Explore ----
const roll = { seed: newSeed(), n: 0, mark: null, mix: true };
export function explore() {
  $('explore-tools').replaceChildren(
    h('button.primary', { type: 'button', onclick: () => { roll.seed = newSeed(); more(true); } }, icon('dice'), 'New set'),
    segment('Styles', [['mix', 'Mixed styles'], ['one', 'Current style']], roll.mix ? 'mix' : 'one', (v) => { roll.mix = v === 'mix'; explore(); }),
    h('label.inline', {}, 'Show as', (() => { const s = h('select', { id: 'explore-form', onchange: () => { state.form = s.value; explore(); } }, Object.entries(FORM_NAMES).map(([v, n]) => new Option(n, v))); s.value = state.form; return s; })()));
  more(true);
}
export async function more(reset) {
  const grid = $('explore-grid'), mark = (roll.mark = {});
  if (reset) { grid.replaceChildren(); roll.n = 0; }
  const from = roll.n, opt = app.rules(), look = app.look();
  roll.n += 24;
  for (let i = from; i < from + 24; i++) {
    const seed = `${roll.seed}${i}`, d = generate(seed, opt), own = roll.mix ? { ...look, style: '', palette: '' } : look, img = h('img', { alt: '' });
    const saved = () => ({ ...snapshot(), seed, blazon: '', name: '', motto: '', layers: [], fills: {}, nudge: {}, ...(roll.mix ? { style: '', palette: '' } : {}) });
    const keep = iconButton('heart', `Save ${d.name} to the library`, async () => { await app.keep(d.name, saved()); keep.setAttribute('aria-pressed', 'true'); }, { 'aria-pressed': 'false' });
    grid.append(h('article.card', {}, h('button.open', { type: 'button', title: d.blazon, onclick: () => app.open(saved()) }, img, h('span', {}, d.name)), keep));
    img.src = uri(await withFont(render(d, { ...own, layers: [], fills: {}, nudge: {}, ground: '' })));
    if (i % 4 === 3) await new Promise((ok) => setTimeout(ok));
    if (roll.mark !== mark) return;
  }
}

// ---- Library ----
const shelf = { find: '', sort: 'new', mark: null };
export async function library() {
  const mark = (shelf.mark = {}), grid = $('library-grid');
  let all;
  try { all = await coats.all(); } catch { grid.replaceChildren(h('p.empty', {}, 'This browser is blocking storage, often because of a private window. Open Coatery in a normal window to use the library.')); return; }
  $('library-count').textContent = all.length ? `${all.length} coat${all.length > 1 ? 's' : ''}, kept in this browser only. Save a backup to move them or keep them safe.` : '';
  const q = shelf.find.toLowerCase(), list = all.filter((c) => c.name.toLowerCase().includes(q));
  if (shelf.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (shelf.sort === 'old') list.reverse();
  grid.replaceChildren(...(all.length ? list.length ? [] : [h('p.empty', {}, 'No saved coat has that name.')] : [h('div.empty', {}, h('p', {}, 'Nothing saved yet. Choose “Save to library” while you work, or the heart on any coat in Explore.'), h('button.primary', { type: 'button', onclick: () => app.go('explore') }, 'Explore coats'))]));
  for (const c of list) {
    const s = sane(c.state), img = h('img', { alt: '' }), d = app.build(s);
    const menu = h('div.acts', {},
      iconButton('edit', `Rename ${c.name}`, async () => { const name = await ask('Name in the library', c.name); if (name) { await coats.put({ ...c, name, saved: Date.now() }); library(); } }),
      iconButton('copy', `Duplicate ${c.name}`, async () => { await coats.put(coats.make(`${c.name} (copy)`, c.state)); library(); }),
      iconButton('save', `Save ${c.name} as SVG`, async () => download(new Blob([await withFont(render(d, app.look(s.form, s)))], { type: 'image/svg+xml' }), `${slug(c.name)}-${s.form}.svg`)),
      iconButton('bin', `Delete ${c.name}`, async () => { await coats.drop(c.id); if (app.kept === c.id) app.kept = null; library(); toast(`${c.name} deleted`, 'Undo', async () => { await coats.put(c); library(); }); }));
    grid.append(h('article.card', {}, h('button.open', { type: 'button', title: d.blazon, onclick: () => app.open(s, c.id) }, img, h('span', {}, c.name), h('small', {}, `${FORM_NAMES[s.form]}, ${new Date(c.saved).toLocaleDateString()}`)), menu));
    img.src = uri(await withFont(render(d, app.look(s.form, s))));
    await new Promise((ok) => setTimeout(ok));
    if (shelf.mark !== mark) return;
  }
}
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
