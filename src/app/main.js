import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500-italic.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { generate, render, coloursOf, groundOf, tincturesOf, FORMS, SOLIDS, TINCTURES } from '../core/index.js';
import { lightness, mix } from '../core/tinctures.js';
import { state, history_, readAddress, writeAddress, snapshot, newSeed, sane, quality } from './state.js';
import { coats, fonts } from './library.js';
import { $, h, icon, toast } from './ui.js';
import { withFont, addFont } from './fonts.js';
import { raster, uri, download } from './raster.js';
import * as stage from './stage.js';
import * as panels from './panels.js';
import * as pages from './pages.js';
import * as front from './home.js';
import { swap, enter, theme } from './motion.js';

const { viewer, tool } = stage, { FORM_NAMES, TABS } = panels;
let design, tab = 'arms', triangles = 0;

const rules = (s = state) => ({
  ...Object.fromEntries(['marshal', 'field', 'ordinary', 'line', 'edge', 'theme', 'charge'].map((k) => [k, s[k] || undefined])),
  complexity: +s.complexity || undefined, count: +s.count || undefined, strict: s.strict === '1', tinctures: s.tinctures ? s.tinctures.split(',').filter((t) => SOLIDS.includes(t)) : undefined,
});
function build(s = state) {
  const extra = { name: s.name || undefined, motto: s.motto || undefined };
  if (s.blazon) try { return generate(s.seed, { ...extra, blazon: s.blazon }); } catch (e) { s.blazon = ''; if (s === state) toast(`The blazon could not be read, so the seed’s own arms are shown. ${e.message}`); }
  return generate(s.seed, { ...extra, ...rules(s) });
}
const look = (form = state.form, s = state) => ({
  form, style: s.style, palette: s.palette, finish: s.finish, coat: s.coat, shape: s[`shape.${form === 'arms' ? 'shield' : form}`], font: s.font, ground: s.ground,
  colors: s.colors, fills: s.fills, layers: s.layers, nudge: s.nudge, tune: s.tune, parts: { ...s.parts, layout: s.layouts[form] },
});

// ---- What the panels and stage call ----
let frame = 0, solidTimer;
const app = {
  kept: null,
  design: () => design, ready: () => !!design, look, rules, build,
  palette: () => coloursOf(design, look()),
  inUse: () => tincturesOf(design.coat).map((t) => app.palette()[t]),
  wax: () => mix(app.palette()[tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'colour' && t !== 'sable') ?? 'gules'], '#5a1010', 0.12),
  ground: () => groundOf(design, look()) ?? '#f4efe4',
  another: () => generate(newSeed(), { ...rules(), marshal: 'simple', complexity: 2 }).coat,
  /** Every paintable area in the drawing. */
  keys: () => [...new Set([...render(design, { ...look(), pick: true }).matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]))],
  colourAt(key) { const e = $('sheet').querySelector(`[data-k="${CSS.escape(key)}"]`), v = e?.getAttribute('fill') ?? ''; return /^#[0-9a-f]{6}$/i.test(v) ? v : app.palette()[tincturesOf(design.coat)[0]]; },
  triangles: () => (triangles && state.view === '3d' ? `${triangles.toLocaleString()} triangles in this model.` : 'More detail looks finer and takes longer to build.'),
  /** Redraw while something is being dragged. */
  live() { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { design = build(); if (state.view === '3d') app.solidLater(); else stage.paintFlat(); }); },
  settle() { clearTimeout(app.timer); app.timer = setTimeout(app.save, 400); },
  /** Record the change and bring everything up to date. */
  save() { clearTimeout(app.timer); history_.commit(); refresh(); },
  show: () => refresh(),
  solid() { if (state.view === '3d' && viewer) stage.paint3d((n) => { triangles = n; if ($('tris')) $('tris').textContent = app.triangles(); }); },
  solidLater() { clearTimeout(solidTimer); solidTimer = setTimeout(app.solid, 160); },
  panel, tab(id) { const from = tab; tab = id; panel(); if (from !== id) enter($('panel-body')); },
  picked(key) { if (tab === 'layers' || tab === 'colours') panel(); else if (/^layer\./.test(key ?? '')) app.tab('layers'); },
  undo: () => { if (history_.undo()) refresh(); },
  redo: () => { if (history_.redo()) refresh(); },
  /** Move to another page. The browser's Back button returns. */
  go(page, change = () => {}) { pages.leave(); history.pushState(null, '', location.href); return swap(() => { state.page = page; change(); refresh(); $(page).focus({ preventScroll: true }); }); },
  open(s, id = null) { return app.go('create', () => { Object.assign(state, sane(s), { page: 'create' }); app.kept = id; tool.picked = null; history_.commit(); }); },
  async keep(name, s = snapshot(), id = null) {
    const c = coats.make(name, s);
    if (id) c.id = id;
    try { await coats.put(c); toast(id ? `${name} updated in the library` : `${name} saved to the library`, 'Open library', () => app.go('library')); return c.id; } catch { toast('This browser would not store the coat. A private window can cause this.'); return null; }
  },
};
stage.start(app); panels.connect(app); pages.connect(app); front.connect(app);

// ---- The page ----
for (const [id, [name, ic]] of Object.entries(TABS)) $('tabs').append(h('button', { type: 'button', id: `tab-${id}`, onclick: () => { app.tab(id); $('panel').scrollTop = 0; } }, icon(ic), h('span', {}, name)));
for (const form of FORMS) $('forms').append(h('button', { type: 'button', id: `form-${form}`, onclick: () => { state.form = form; tool.picked = null; tool.zoom = 1; refresh(); }, onpointerenter: () => { if (state.view === '3d') viewer?.warm(design, look(form), quality); } }, h('img', { alt: '' }), h('span', {}, FORM_NAMES[form])));
$('undo').append(icon('undo')); $('redo').append(icon('redo'));
$('keep').prepend(icon('heart')); $('new').prepend(icon('dice')); $('export').prepend(icon('save'));

function panel() {
  const box = $('panel-body'), focus = box.contains(document.activeElement) ? document.activeElement.id : null, scroll = $('panel').scrollTop;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', String(b.id === `tab-${tab}`));
  $('panel-title').textContent = { solid: '3D and quality' }[tab] ?? TABS[tab][0];
  box.replaceChildren(...TABS[tab][2]().flat(3).filter((x) => x != null && x !== false && typeof x !== 'boolean'));
  for (const v of box.querySelectorAll('.virtual')) v.start();
  $('panel').scrollTop = scroll;
  if (focus) $(focus)?.focus({ preventScroll: true });
}
let thumbRun = 0, thumbTimer, thumbKey;
/** Redraw the little pictures of each form, when the arms have changed. */
function strip() {
  const key = JSON.stringify([design.blazon, design.name, design.motto, design.seed, { ...look(), form: '', shape: '', parts: state.parts }, state.layouts, FORMS.map((f) => state[`shape.${f}`])]);
  if (key === thumbKey) return;
  thumbKey = key;
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(async () => {
    const mine = ++thumbRun;
    for (const form of FORMS) {
      const src = uri(await withFont(render(design, { ...look(form), ground: '' })));
      await new Promise((ok) => setTimeout(ok));
      if (mine !== thumbRun) return;
      $(`form-${form}`).firstChild.src = src;
    }
  }, 220);
}
function refresh() {
  design = build();
  writeAddress();
  const root = document.documentElement.style, pal = app.palette(), t = tincturesOf(design.coat).find((x) => TINCTURES[x].cls === 'colour') ?? 'sable';
  // Very light picks are darkened and near-blacks lifted, so buttons stay readable and stand out.
  const L = lightness(pal[t]), livery = L > 46 ? mix(pal[t], '#10151a', 0.45) : L < 22 ? mix(pal[t], '#8b9aa8', 0.48) : pal[t];
  root.setProperty('--livery', livery);
  root.setProperty('--livery-lift', mix(livery, '#ffffff', 0.42));
  for (const p of PAGES) { $(p).hidden = state.page !== p; $(`nav-${p}`).setAttribute('aria-current', state.page === p ? 'page' : 'false'); }
  $('undo').disabled = !history_.canUndo; $('redo').disabled = !history_.canRedo;
  document.body.dataset.page = state.page;
  document.title = state.page === 'home' ? 'Coatery: a coat of arms for every name' : `${{ library: 'Library', explore: 'Explore' }[state.page] ?? design.name} · Coatery`;
  const solid = state.view === '3d' && !!viewer;
  if (viewer) viewer.running = state.page === 'home' || (solid && state.page === 'create');
  if (state.page === 'home') return front.home();
  if (viewer) viewer.mount($('gl-room'));
  if (state.page === 'explore') return pages.explore();
  if (state.page === 'library') { pages.libraryTools(); return pages.library(); }
  $('gl').hidden = !solid; $('flat').hidden = solid;
  for (const b of $('forms').children) b.setAttribute('aria-pressed', String(b.id === `form-${state.form}`));
  $('title-name').textContent = design.name; $('title-blazon').textContent = design.blazon;
  if (solid) app.solid(); else { stage.note(viewer ? null : 'This browser cannot show 3D, so you see the drawing instead.'); stage.paintFlat(); }
  stage.bar(); panel(); strip();
}

// ---- Actions ----
function grow() {
  if (state.page === 'explore') return pages.fresh();
  Object.assign(state, { seed: newSeed(), blazon: '', name: '', motto: '', fills: {}, layers: [], nudge: {} });
  app.kept = null; tool.picked = null;
  app.save();
}
$('new').onclick = grow;
$('undo').onclick = app.undo; $('redo').onclick = app.redo;
const keep = async () => { app.kept = (await app.keep(design.name, snapshot(), app.kept)) ?? app.kept; };
$('keep').onclick = keep;
const PAGES = ['home', 'create', 'explore', 'library'];
for (const p of PAGES) $(`nav-${p}`).onclick = () => app.go(p);

const file = (ext) => `${pages.slug(design.name)}-${state.form}.${ext}`;
const blobOf = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('too large')))));
const png = (size) => async () => { download(await blobOf(await raster(render(design, look()), size)), file('png')); return `PNG saved, ${size} pixels`; };
const EXPORTS = [
  ['SVG drawing', 'Sharp at any size', async () => { download(new Blob([await withFont(render(design, look()))], { type: 'image/svg+xml' }), file('svg')); return 'SVG saved'; }],
  ['PNG, 1024 pixels', 'For screens', png(1024)], ['PNG, 2048 pixels', 'Good for most uses', png(2048)], ['PNG, 4096 pixels', 'For print', png(4096)],
  ['3D model (GLB)', 'For games and 3D tools', async () => { if (state.view !== '3d') await viewer.show(design, look(), quality); download(await viewer.glb(), file('glb')); return '3D model saved'; }, () => !!viewer],
  ['Picture of the 3D view', 'As it looks now', async () => { if (state.view !== '3d') { await viewer.show(design, look(), quality); viewer.tune({ ...quality, light: state.light }); } download(await viewer.photo(), file('3d.png')); return 'Picture saved'; }, () => !!viewer],
  ['Copy a link', 'Holds the whole design', async () => { await navigator.clipboard.writeText(location.href); return 'Link copied'; }],
];
const menu = $('export-menu');
menu.append(...EXPORTS.map(([name, hint, run, ok = () => true]) => h('button', { type: 'button', disabled: !ok(), onclick: async () => {
  menu.hidePopover(); toast('Working…');
  try { toast(await run()); } catch (e) { console.error(e); toast('That did not work. Try a smaller size, or try again.'); }
} }, h('b', {}, name), h('small', {}, hint))));

addEventListener('keydown', (e) => {
  const typing = e.target.closest('input:not([type=range]):not([type=checkbox]):not([type=color]), textarea, select, dialog'), mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
  if (typing) return;
  if (mod && key === 'z') { e.preventDefault(); e.shiftKey ? app.redo() : app.undo(); } else if (mod && key === 'y') { e.preventDefault(); app.redo(); } else if (mod && key === 's' && state.page === 'create') { e.preventDefault(); keep(); }
  if (mod || e.altKey || state.page === 'library' || state.page === 'home') return;
  if (e.code === 'Space' && !e.target.closest('button, summary, a, input')) { e.preventDefault(); grow(); return; }
  if (state.page !== 'create' || e.target.closest('input, #gl')) return;
  if (key === 'f') stage.setTool('fill'); else if (key === 'v') stage.setTool('select'); else if (key === 'escape' && tool.picked) stage.pick(null);
  else if ((key === 'delete' || key === 'backspace') && panels.layerKey()) panels.dropLayer(panels.layerKey());
  else { const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key], k = e.shiftKey ? 0.05 : 0.01; if (d && tool.picked && state.view !== '3d' && stage.shift(d[0] * k, d[1] * k)) e.preventDefault(); }
});
addEventListener('hashchange', () => { pages.leave(); swap(() => { readAddress(); history_.commit(); refresh(); }); });
const lamp = () => { const to = theme.now === 'dark' ? 'light' : 'dark'; $('theme').replaceChildren(icon(to === 'light' ? 'sun' : 'moon')); $('theme').title = `Use the ${to} theme`; $('theme').setAttribute('aria-label', $('theme').title); return to; };
$('theme').onclick = () => swap(() => { theme.set(lamp()); lamp(); });
lamp();

if (location.hash.length > 1) readAddress(); else front.first();
history_.start();
for (const f of await fonts.all().catch(() => [])) await addFont(f.family, f.blob).then(() => panels.uploaded.push({ family: f.family })).catch(() => {});
refresh();
if (import.meta.env.DEV) window.coatery = { state, viewer, refresh, app, tool, quality };
