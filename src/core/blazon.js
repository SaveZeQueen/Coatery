// Blazon: the formal English description of a coat. `write` and `read` are
// inverses, so a generated blazon can be edited by hand and drawn again.
import { TINCTURES } from './tinctures.js';
import { CHARGES } from './charges.js';
import { LINES, ARRANGEMENTS } from './geom.js';
import { DIVISIONS, VARIATIONS, ORDINARIES, PERIPHERALS } from './grammar.js';

const NUM = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
const PLURAL = new Set(['bars', 'bendlets', 'pallets', 'chevronels', 'flaunches']);
/** "a" or "an" before a word. */
const a = (s) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
/** The heraldic name of a tincture. */
const tin = (t) => (t === 'counterchanged' ? t : TINCTURES[t].name);
/** The name of a line, unless it is straight. */
const lined = (l) => (l && l !== 'straight' ? ` ${l}` : '');
/** Capital first letter. */
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** A group of charges in words: "three lions Or". */
function group(g) {
  const c = CHARGES[g.charge];
  return `${g.n === 1 ? a(c.one) : `${NUM[g.n]} ${c.many}`}${g.arrange ? ` ${g.arrange}` : ''} ${tin(g.t)}`;
}
/** What a band is charged with, if anything. */
const upon = (on) => (on ? ` charged with ${group(on)}` : '');
/** The field in words. */
function field(f) {
  if (f.type === 'plain') return tin(f.t);
  if (f.type === 'semy') return `${tin(f.t)} semy of ${CHARGES[f.charge].many} ${tin(f.ct)}`;
  const D = f.type === 'division' ? DIVISIONS[f.kind] : VARIATIONS[f.kind];
  const list = f.t.map(tin);
  return `${D.name}${lined(f.line)}${f.n ? ` of ${NUM[f.n]}` : ''} ${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}
/** One coat in words, field first, in the usual order of a blazon. */
function simple(c) {
  const out = [field(c.field)];
  const o = c.ordinary;
  if (o) {
    const name = ORDINARIES[o.kind].name;
    out.push(
      `${PLURAL.has(o.kind) ? name : a(name)}${lined(o.line)} ${tin(o.t)}${upon(o.on)}${c.charges ? ` between ${group(c.charges)}` : ''}`,
    );
  } else if (c.charges) out.push(group(c.charges));
  for (const e of c.edges)
    out.push(`${a(PERIPHERALS[e.kind].name)}${lined(e.line)} ${tin(e.t)}${upon(e.on)}`);
  return cap(out.join(', '));
}
/** Syntax tree -> blazon. */
export function write(c) {
  if (c.type === 'simple') return `${simple(c)}.`;
  const [p, q] = c.parts.map(simple);
  if (c.type === 'impaled') return `Impaled: dexter, ${p}; sinister, ${q}.`;
  return `Quarterly: 1st and 4th, ${p}; 2nd and 3rd, ${q}${c.over ? `; overall an escutcheon, ${simple(c.over)}` : ''}.`;
}

// ---- Reading ----
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'");
/** Split a blazon into plain lower-case words. */
const words = (s) =>
  norm(s)
    .replace(/[.,:;]/g, ' ')
    .replace(/-/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
/** Longest-match phrase table. */
function lexicon(entries) {
  const list = entries.map(([phrase, v]) => [words(phrase), v]).sort((x, y) => y[0].length - x[0].length);
  return (tok, i) => {
    for (const [ws, v] of list) if (ws.every((w, k) => tok[i + k] === w)) return [v, ws.length];
    return null;
  };
}
/** [name, id] pairs from a table, for looking names up. */
const nameOf = (table) => Object.entries(table).map(([k, v]) => [v.name, k]);
const COMMON = {
  star: 'mullet',
  stars: 'mullet',
  lion: 'lion',
  lions: 'lion',
  eagle: 'eagle',
  eagles: 'eagle',
  fish: 'fish',
  fishes: 'fish',
  serpent: 'serpent',
  "stag's head": 'stag-head',
  "stags' heads": 'stag-head',
  "wolf's head": 'wolf-head',
  "wolves' heads": 'wolf-head',
  "boar's head": 'boar-head',
  "boars' heads": 'boar-head',
  "bull's head": 'bull-head',
  "bulls' heads": 'bull-head',
  "horse's head": 'horse-head',
  "horses' heads": 'horse-head',
  hand: 'hand',
  hands: 'hand',
  sun: 'sun',
  suns: 'sun',
  torch: 'torch',
  torches: 'torch',
  dragon: 'wyvern',
  dragons: 'wyvern',
  book: 'book',
  books: 'book',
  helm: 'helm',
  shell: 'escallop',
  shells: 'escallop',
  ship: 'ship',
  ships: 'ship',
  cog: 'gear',
  gear: 'gear',
  gears: 'gear',
  axe: 'axe',
  axes: 'axe',
  hammer: 'hammer',
  hammers: 'hammer',
  eye: 'eye',
  griffin: 'griffin',
  griffins: 'griffin',
  gryphon: 'griffin',
  unicorn: 'unicorn',
  unicorns: 'unicorn',
  bear: 'bear',
  bears: 'bear',
  wolf: 'wolf',
  wolves: 'wolf',
  stag: 'stag',
  stags: 'stag',
  pegasus: 'pegasus',
  skull: 'skull',
  skulls: 'skull',
  bezant: 'roundel',
  bezants: 'roundel',
};
const LEX = {
  tincture: lexicon([
    ...Object.entries(TINCTURES).map(([k, v]) => [v.name, k]),
    ['gold', 'or'],
    ['silver', 'argent'],
    ['white', 'argent'],
    ['red', 'gules'],
    ['blue', 'azure'],
    ['green', 'vert'],
    ['black', 'sable'],
    ['purple', 'purpure'],
  ]),
  charge: lexicon([
    ...Object.values(CHARGES).flatMap((c) => [
      [c.one, c.id],
      [c.many, c.id],
    ]),
    ...Object.entries(COMMON),
  ]),
  line: lexicon(
    Object.keys(LINES)
      .filter((l) => l !== 'straight')
      .map((l) => [l, l]),
  ),
  division: lexicon(nameOf(DIVISIONS)),
  variation: lexicon([...nameOf(VARIATIONS), ['checky', 'chequy']]),
  ordinary: lexicon(nameOf(ORDINARIES)),
  edge: lexicon([...nameOf(PERIPHERALS), ['border', 'bordure']]),
  arrange: lexicon(Object.keys(ARRANGEMENTS).map((k) => [k, k])),
  num: lexicon([
    ...NUM.map((n, i) => [n, i]).slice(1),
    ...NUM.map((_, i) => [String(i), i]).slice(1),
    ['a', 1],
    ['an', 1],
  ]),
};

/** Thrown for a blazon that cannot be read, with a message for the reader. */
export class BlazonError extends Error {}

/** Reads a blazon word by word, always taking the longest name that fits. */
class Reader {
  constructor(text) {
    this.tok = words(text);
    this.i = 0;
  }
  get done() {
    return this.i >= this.tok.length;
  }
  fail(want) {
    const at = this.done ? 'the end' : `“${this.tok.slice(this.i, this.i + 3).join(' ')}”`;
    throw new BlazonError(`Expected ${want} at ${at}.`);
  }
  try(kind) {
    const hit = LEX[kind](this.tok, this.i);
    if (!hit) return null;
    this.i += hit[1];
    return hit[0];
  }
  need(kind, want) {
    return this.try(kind) ?? this.fail(want);
  }
  word(...ws) {
    if (!ws.every((w, k) => this.tok[this.i + k] === w)) return false;
    this.i += ws.length;
    return true;
  }
  tincture(cc = false) {
    if (cc && this.word('counterchanged')) return 'counterchanged';
    return this.need('tincture', 'a tincture (such as Or, argent, gules or azure)');
  }
  field() {
    const div = this.try('division');
    if (div) {
      const line = this.try('line') ?? 'straight';
      const t = [this.tincture()];
      if (DIVISIONS[div].three) t.push(this.tincture());
      this.word('of', 'eight');
      this.word('and');
      t.push(this.tincture());
      return { type: 'division', kind: div, line, t };
    }
    const v = this.try('variation');
    if (v) {
      const line = this.try('line') ?? 'straight';
      let n = VARIATIONS[v].count?.[0] ?? 0;
      if (this.word('of')) {
        const k = this.need('num', 'a number');
        if (VARIATIONS[v].count) n = Math.max(4, k);
      }
      const t = [this.tincture()];
      this.word('and');
      return { type: 'variation', kind: v, n, line, t: [...t, this.tincture()] };
    }
    const t = this.need('tincture', 'a field, such as “Azure” or “Per pale Or and gules”');
    if (this.word('semy', 'of') || this.word('semy')) {
      const charge = this.need('charge', 'a charge');
      return { type: 'semy', t, charge, ct: this.tincture() };
    }
    return { type: 'plain', t };
  }
  group(n = this.need('num', 'a number of charges')) {
    const charge = this.need('charge', 'a charge the library knows');
    const arrange = this.try('arrange');
    const t = this.tincture(true);
    return arrange && n > 1 ? { n, charge, t, arrange } : { n, charge, t };
  }
  bearer(kind, on) {
    const line = this.try('line') ?? 'straight';
    const t = this.tincture(true);
    const out = { kind, line, t, on: null };
    if (this.word('charged', 'with') || on) out.on = this.group();
    return out;
  }
  /** An ordinary, unless a longer charge name (cross patty) starts here. */
  ordinary() {
    const o = LEX.ordinary(this.tok, this.i);
    const c = LEX.charge(this.tok, this.i);
    return o && !(c && c[1] > o[1]) ? this.try('ordinary') : null;
  }
  simple() {
    const c = { type: 'simple', field: this.field(), ordinary: null, charges: null, edges: [] };
    while (!this.done) {
      this.word('and');
      const on = this.word('on');
      let ord = this.ordinary();
      let n = 1;
      if (!ord) {
        n = this.need('num', 'an ordinary, a charge or an edge');
        ord = this.ordinary();
      }
      if (ord) {
        if (c.ordinary) throw new BlazonError('Only one ordinary is supported per coat.');
        c.ordinary = this.bearer(ord, on);
        if (this.word('between')) c.charges = this.group();
        continue;
      }
      const e = this.try('edge');
      if (e) c.edges.push(this.bearer(e, on));
      else if (c.charges) throw new BlazonError('Only one group of charges is supported on the field.');
      else c.charges = this.group(n);
    }
    return c;
  }
}
/** Read the blazon of a single coat. */
const readSimple = (s) => new Reader(s).simple();

/** Blazon -> syntax tree. Throws BlazonError with a readable message. */
export function read(text) {
  const s = norm(text).trim();
  if (!s) throw new BlazonError('Write a blazon, such as “Azure, a bend Or”.');
  let m = s.match(
    /^quarterly\s*[:,]?\s*(?:1st|1|first) and (?:4th|4|fourth)[,:]?\s*(.+?);\s*(?:2nd|2|second) and (?:3rd|3|third)[,:]?\s*(.+?)(?:;\s*overall an escutcheon[,:]?\s*(.+))?$/s,
  );
  if (m) {
    const out = { type: 'quarterly', parts: [readSimple(m[1]), readSimple(m[2])] };
    if (m[3]) out.over = readSimple(m[3]);
    return out;
  }
  m = s.match(/^impaled\s*[:,]?\s*dexter[,:]?\s*(.+?);\s*sinister[,:]?\s*(.+)$/s);
  if (m) return { type: 'impaled', parts: [readSimple(m[1]), readSimple(m[2])] };
  return readSimple(s);
}
