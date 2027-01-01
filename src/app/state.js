// The document being edited: one flat object, mirrored in the address, with
// undo. Browser settings (quality) and the saved library live apart from it.
import { FORMS } from '../core/index.js';
import { fromQuery } from './share.js';

export const DEFAULTS = {
  seed: '',
  page: 'create',
  form: 'shield',
  view: '2d',
  style: '',
  palette: '',
  finish: '',
  coat: '',
  light: '',
  font: '',
  ground: '',
  complexity: '',
  marshal: '',
  field: '',
  ordinary: '',
  line: '',
  edge: '',
  theme: '',
  charge: '',
  count: '',
  tinctures: '',
  strict: '1',
  blazon: '',
  name: '',
  motto: '',
  ...Object.fromEntries(FORMS.filter((f) => f !== 'arms').map((f) => [`shape.${f}`, ''])),
  // Objects, stored as JSON.
  colors: {},
  fills: {},
  parts: {},
  layouts: {},
  layers: [],
  nudge: {},
  tune: {},
};
/** Choices that steer newly grown arms. */
export const GRAMMAR = [
  'complexity',
  'marshal',
  'field',
  'ordinary',
  'line',
  'edge',
  'theme',
  'charge',
  'count',
  'tinctures',
];
const VIEW = ['page', 'form', 'view'];
/**
 * Six random characters, leaving out ones that look alike. The "2-" in front
 * lets the seed draw on the newer symbols.
 */
export const newSeed = () =>
  `2-${Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31],
  ).join('')}`;

/** Keep only known keys with the expected type. */
export function sane(raw) {
  const out = structuredClone(DEFAULTS);
  for (const [k, d] of Object.entries(DEFAULTS)) {
    const v = raw?.[k];
    if (v == null) continue;
    if (Array.isArray(d)) {
      if (Array.isArray(v)) out[k] = v.filter((x) => x && typeof x === 'object').slice(0, 60);
    } else if (typeof d === 'object') {
      if (typeof v === 'object' && !Array.isArray(v)) out[k] = { ...v };
    } else out[k] = String(v).slice(0, 2000);
  }
  if (!FORMS.includes(out.form)) out.form = 'shield';
  if (!['home', 'create', 'explore', 'library'].includes(out.page)) out.page = 'create';
  if (out.view !== '3d') out.view = '2d';
  out.seed ||= newSeed();
  return out;
}
export const state = sane({});
/** Load the design held in the page address. */
export function readAddress() {
  Object.assign(state, sane(fromQuery(location.hash.slice(1))));
}
/** Put the design in the page address, so a copied link shares it. */
export function writeAddress() {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) {
    const s = typeof v === 'object' ? JSON.stringify(v) : v;
    if (s !== (typeof DEFAULTS[k] === 'object' ? JSON.stringify(DEFAULTS[k]) : DEFAULTS[k])) q.set(k, s);
  }
  history.replaceState(null, '', `#${q}`);
}
/** A copy of the document without where you happen to be looking. */
export const snapshot = () => {
  const s = structuredClone(state);
  delete s.page;
  return s;
};

// ---- Undo ----
const past = [];
const future = [];
/** The state as text, for comparing and undo. */
const flat = () =>
  JSON.stringify(Object.fromEntries(Object.entries(state).filter(([k]) => !VIEW.includes(k))));
let last = '';
export const history_ = {
  start() {
    last = flat();
    past.length = future.length = 0;
  },
  /** Record the state as it is now, if anything changed since the last call. */
  commit() {
    const now = flat();
    if (now === last) return false;
    past.push(last);
    if (past.length > 120) past.shift();
    future.length = 0;
    last = now;
    return true;
  },
  undo() {
    return step(past, future);
  },
  redo() {
    return step(future, past);
  },
  get canUndo() {
    return past.length > 0;
  },
  get canRedo() {
    return future.length > 0;
  },
};
/** Move one step between the undo and redo lists. */
function step(from, to) {
  if (!from.length) return false;
  to.push(last);
  last = from.pop();
  Object.assign(state, JSON.parse(last));
  return true;
}

// ---- Quality settings, kept per browser ----
const KEY = 'coatery.quality';
/** The saved quality settings. */
export const quality = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
})();
/** Remember the quality settings in this browser. */
export function saveQuality() {
  try {
    localStorage.setItem(KEY, JSON.stringify(quality));
  } catch {
    /* private windows may refuse */
  }
}
