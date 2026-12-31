import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500-italic.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import {
  generate, render, readBlazon, pickLook, tincturesOf, FORMS, SHAPES, STYLES, PALETTES, TINCTURES, SOLIDS, FURS, DIVISIONS, VARIATIONS, ORDINARIES, PERIPHERALS, CHARGES, THEMES, LINES,
} from '../core/index.js';
import { lightness } from '../core/tinctures.js';
import { FINISHES } from './models.js';
import { Viewer } from './viewer.js';
import { raster, uri, withFont, download } from './raster.js';

const $ = (id) => document.getElementById(id);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const FORM_NAMES = { shield: 'Shield', arms: 'Full arms', banner: 'Banner', flag: 'Flag', badge: 'Badge', icon: 'Icon', seal: 'Wax seal' };
const newSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

// ---- State, mirrored in the address so any design can be shared ----
const DEFAULTS = {
  seed: '', page: 'bench', form: 'shield', view: '3d', style: '', palette: '', finish: '', complexity: '', marshal: '', field: '', ordinary: '', line: '', edge: '', theme: '', charge: '', count: '', tinctures: '', strict: '1', blazon: '', name: '', motto: '',
  'shape.shield': '', 'shape.banner': '', 'shape.flag': '', 'shape.badge': '', 'shape.icon': '', 'shape.seal': '',
};
const GRAMMAR = ['complexity', 'marshal', 'field', 'ordinary', 'line', 'edge', 'theme', 'charge', 'count', 'tinctures'];
const state = { ...DEFAULTS };
function load() {
  const q = new URLSearchParams(location.hash.slice(1));
  for (const k of Object.keys(DEFAULTS)) state[k] = q.get(k) ?? DEFAULTS[k];
  if (!FORMS.includes(state.form)) state.form = 'shield';
  if (state.page !== 'roll') state.page = 'bench';
  state.seed ||= newSeed();
}
function store() {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) if (v !== DEFAULTS[k]) q.set(k, v);
  history.replaceState(null, '', `#${q}`);
}
const shapeKey = () => `shape.${state.form === 'arms' ? 'shield' : state.form}`;
const options = () => ({
  ...Object.fromEntries(['marshal', 'field', 'ordinary', 'line', 'edge', 'theme', 'charge'].map((k) => [k, state[k] || undefined])),
  complexity: +state.complexity || undefined, count: +state.count || undefined, strict: state.strict === '1', tinctures: state.tinctures ? state.tinctures.split(',').filter((t) => SOLIDS.includes(t)) : undefined,
});
const look = (form = state.form) => ({ form, style: state.style, palette: state.palette, finish: state.finish, shape: state[`shape.${form === 'arms' ? 'shield' : form}`] });
let design;

// ---- Controls ----
const named = (o) => Object.entries(o).map(([k, v]) => [k, cap(v.name ?? k)]);
const SELECTS = {
  look: [
    ['style', 'Style', () => named(STYLES)], ['palette', 'Palette', () => named(PALETTES)],
    ['shape', 'Shape', () => named(SHAPES[state.form])], ['finish', '3D finish', () => named(FINISHES).slice(1), 'Painted and gilt'],
  ],
  grammar: [
    ['complexity', 'Richness', () => [['1', 'Very plain'], ['2', 'Plain'], ['3', 'Moderate'], ['4', 'Rich'], ['5', 'Ornate']]],
    ['marshal', 'Marshalling', () => [['simple', 'Single coat'], ['quarterly', 'Quartered'], ['impaled', 'Impaled']]],
    ['field', 'Field', () => [['Divided', named(DIVISIONS)], ['Patterned', [...named(VARIATIONS), ['semy', 'Semy (strewn)']]], ['Plain', [...SOLIDS, ...FURS].map((t) => [t, cap(TINCTURES[t].name)])]]],
    ['ordinary', 'Ordinary', () => [['none', 'None'], ...named(ORDINARIES)]],
    ['line', 'Line', () => Object.keys(LINES).map((l) => [l, cap(l)])],
    ['edge', 'Edge', () => [['none', 'None'], ...named(PERIPHERALS)]],
    ['theme', 'Theme', () => THEMES.map((t) => [t, cap(t)])],
    ['charge', 'Symbol', () => Object.values(CHARGES).map((c) => [c.id, cap(c.one)]).sort((a, b) => a[1].localeCompare(b[1]))],
    ['count', 'How many', () => Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)])],
  ],
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const fill = (sel, list, any) => sel.replaceChildren(new Option(any ?? 'Any', ''), ...list.map(([v, n]) => (Array.isArray(n) ? Object.assign(el('optgroup', { label: v }), {}) : new Option(n, v))));
for (const [box, rows] of Object.entries(SELECTS))
  for (const [key, label, list, any] of rows) {
    const sel = el('select', { id: `s-${key}` });
    const items = list();
    fill(sel, items, any);
    items.forEach(([, n], i) => Array.isArray(n) && sel.children[i + 1].append(...n.map(([v, t]) => new Option(t, v))));
    sel.onchange = () => {
      state[key === 'shape' ? shapeKey() : key] = sel.value;
      if (GRAMMAR.includes(key)) state.blazon = '';
      if (key === 'finish' && sel.value) state.view = '3d';
      refresh();
    };
    $(box).append(el('label', { className: 'row' }, el('span', { textContent: label }), sel));
  }
for (const t of SOLIDS) {
  const b = el('button', { type: 'button', className: 'chip', title: cap(TINCTURES[t].name), ariaLabel: cap(TINCTURES[t].name) });
  b.dataset.t = t;
  b.onclick = () => {
    const on = new Set(state.tinctures ? state.tinctures.split(',') : []);
    on.has(t) ? on.delete(t) : on.add(t);
    state.tinctures = SOLIDS.filter((x) => on.has(x)).join(',');
    state.blazon = '';
    refresh();
  };
  $('tinctures').append(b);
}
for (const form of FORMS) {
  const b = el('button', { type: 'button' }, el('img', { alt: '' }), el('span', { textContent: FORM_NAMES[form] }));
  b.dataset.form = form;
  b.onclick = () => { state.form = form; refresh(); };
  $('forms').append(b);
}

// ---- Drawing the page ----
const viewer = (() => { try { return new Viewer($('gl')); } catch { return null; } })();
function note(msg) { $('stage-note').hidden = !msg; $('stage-note').textContent = msg ?? ''; }

function syncControls() {
  for (const [key] of [...SELECTS.look, ...SELECTS.grammar]) {
    const sel = $(`s-${key}`), v = key === 'shape' ? state[shapeKey()] : state[key];
    if (key === 'shape') fill(sel, named(SHAPES[state.form]));
    sel.value = v;
    sel.classList.toggle('set', !!v);
  }
  const cloth = state.form === 'flag' || state.form === 'banner' || state.form === 'seal';
  $('s-finish').disabled = cloth;
  $('s-style').disabled = state.form === 'seal';
  const chosen = state.tinctures.split(','), pal = PALETTES[pickLook(design, look()).palette];
  for (const b of $('tinctures').children) { b.style.background = pal[b.dataset.t]; b.setAttribute('aria-pressed', chosen.includes(b.dataset.t)); }
  $('strict').checked = state.strict === '1';
  $('override').hidden = !state.blazon;
  $('undo').disabled = !past.length;
  for (const b of $('forms').children) b.setAttribute('aria-pressed', b.dataset.form === state.form);
  document.querySelectorAll('[data-page]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.page === state.page));
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === state.view));
  for (const id of ['seed', 'name', 'motto', 'blazon']) if (document.activeElement !== $(id)) $(id).value = id === 'seed' ? state.seed : design[id];
  const t = tincturesOf(design.coat).find((x) => TINCTURES[x].cls === 'colour') ?? 'sable', root = document.documentElement.style;
  root.setProperty('--livery', pal[t]);
  root.setProperty('--livery-ink', lightness(pal[t]) > 60 ? '#1c2320' : '#ffffff');
  $('grant').textContent = state.page === 'roll' ? 'Roll new arms' : 'Grant new arms';
  document.title = `${design.name} · Coatery`;
}
let shownThumbs = 0;
async function thumbs() {
  const mine = ++shownThumbs;
  for (const b of [...$('forms').children]) {
    const src = uri(await withFont(render(design, look(b.dataset.form))));
    if (mine !== shownThumbs) return;
    b.firstChild.src = src;
  }
}
async function stage() {
  const flat = state.view === '2d' || !viewer;
  $('gl').hidden = flat;
  $('flat').hidden = !flat;
  $('save-glb').disabled = !viewer;
  if (viewer) viewer.running = !flat && state.page === 'bench';
  if (flat) {
    $('flat').innerHTML = render(design, look());
    note(viewer ? null : 'This browser cannot show 3D, so you see the drawing instead.');
    return;
  }
  try { await viewer.show(design, look()); note(null); } catch (e) { console.error(e); note('The 3D model could not be built. Switch to Drawing to see the arms.'); }
}
function make() {
  const extra = { name: state.name || undefined, motto: state.motto || undefined };
  try { return generate(state.seed, state.blazon ? { ...extra, blazon: state.blazon } : { ...extra, ...options() }); } catch { state.blazon = ''; return generate(state.seed, { ...extra, ...options() }); }
}
function refresh() {
  design = make();
  $('bench').hidden = state.page !== 'bench';
  $('roll').hidden = state.page !== 'roll';
  document.querySelector('.save').hidden = state.page === 'roll';
  syncControls();
  store();
  if (state.page === 'roll') { if (viewer) viewer.running = false; roll(true); } else { stage(); thumbs(); }
}

// ---- Roll of arms ----
let rolled = 0, rollSeed = newSeed();
async function roll(reset) {
  const grid = $('roll-grid');
  if (reset) { grid.replaceChildren(); rolled = 0; }
  const opt = options(), start = rolled, mark = (roll.mark = {});
  rolled += 30;
  for (let i = start; i < start + 30; i++) {
    const seed = `${rollSeed}${i}`, d = generate(seed, opt), img = el('img', { alt: '' });
    const b = el('button', { type: 'button', title: d.blazon }, img, el('span', { textContent: d.name }));
    b.onclick = () => { remember(); Object.assign(state, { seed, page: 'bench', blazon: '', name: '', motto: '' }); refresh(); };
    grid.append(b);
    img.src = uri(await withFont(render(d, look())));
    if (i % 6 === 5) await new Promise((ok) => setTimeout(ok));
    if (roll.mark !== mark) return;
  }
}
$('more').onclick = () => roll(false);

// ---- Actions ----
const past = [];
const remember = () => { past.push({ ...state }); if (past.length > 60) past.shift(); };
const grant = () => {
  if (state.page === 'roll') { rollSeed = newSeed(); roll(true); return; }
  remember();
  Object.assign(state, { seed: newSeed(), blazon: '', name: '', motto: '' });
  refresh();
};
$('grant').onclick = grant;
$('undo').onclick = () => { if (past.length) { const { page, view, form } = state; Object.assign(state, past.pop(), { page, view, form }); refresh(); } };
$('seed').onchange = (e) => { remember(); Object.assign(state, { seed: e.target.value.trim() || newSeed(), blazon: '', name: '', motto: '' }); e.target.blur(); refresh(); };
$('name').onchange = (e) => { state.name = e.target.value.trim(); refresh(); };
$('motto').onchange = (e) => { state.motto = e.target.value.trim(); refresh(); };
$('strict').onchange = (e) => { state.strict = e.target.checked ? '1' : '0'; state.blazon = ''; refresh(); };
$('clear').onclick = () => { for (const k of Object.keys(DEFAULTS)) if (!['seed', 'page', 'form', 'view', 'name', 'motto'].includes(k)) state[k] = DEFAULTS[k]; refresh(); };
$('release').onclick = () => { state.blazon = ''; refresh(); };
let typing;
const setError = (m) => { $('blazon-error').textContent = m; $('blazon').setAttribute('aria-invalid', !!m); };
$('blazon').oninput = (e) => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    try { readBlazon(e.target.value); } catch (err) { setError(err.message); return; }
    setError('');
    state.blazon = e.target.value.trim();
    refresh();
  }, 350);
};
$('blazon').onblur = () => { clearTimeout(typing); try { readBlazon($('blazon').value); state.blazon && ($('blazon').value = design.blazon); } catch { $('blazon').value = design.blazon; } setError(''); };
document.querySelectorAll('[data-page]').forEach((b) => { b.onclick = () => { state.page = b.dataset.page; refresh(); }; });
document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { state.view = b.dataset.view; refresh(); }; });
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.target.closest('input, textarea, select, button')) { e.preventDefault(); grant(); } });
addEventListener('hashchange', () => { load(); refresh(); });

let fade;
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(fade); fade = setTimeout(() => $('toast').classList.remove('on'), 2400); }
const file = (ext) => `${design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'coat'}-${state.form}.${ext}`;
const saver = (id, run) => { $(id).onclick = async () => { try { toast(await run()); } catch (e) { console.error(e); toast('That did not work. Try again.'); } }; };
saver('save-svg', async () => { download(new Blob([await withFont(render(design, look()))], { type: 'image/svg+xml' }), file('svg')); return 'SVG saved'; });
saver('save-png', async () => { const c = await raster(render(design, look()), 2048); download(await new Promise((ok) => c.toBlob(ok)), file('png')); return 'PNG saved'; });
saver('save-glb', async () => { if (state.view !== '3d') await viewer.show(design, look()); download(await viewer.glb(), file('glb')); return '3D model saved'; });
saver('copy-link', async () => { await navigator.clipboard.writeText(location.href); return 'Link copied'; });

load();
refresh();
if (import.meta.env.DEV) window.coatery = { state, viewer, refresh };
