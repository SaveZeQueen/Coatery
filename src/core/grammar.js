// The heraldic grammar. A coat is grown top-down from weighted productions into
// a small syntax tree, which render.js draws and blazon.js reads and writes.
//
//   coat        -> simple | quarterly | impaled
//   simple      -> field [ordinary] [charges] [peripheral*]
//   field       -> plain | division | variation | semy
//   ordinary    -> kind line tincture [charges upon it]
//   charges     -> count charge tincture [arrangement]
//   peripheral  -> chief | base | canton | bordure | orle | tressure
import { TINCTURES, SOLIDS, METALS, FURS, PALETTES, deltaE, solidOf } from './tinctures.js';
import { CHARGES, CHARGE_IDS } from './charges.js';

export const DIVISIONS = {
  'per-pale': { name: 'Per pale', w: 4, line: true },
  'per-fess': { name: 'Per fess', w: 3, line: true },
  'per-bend': { name: 'Per bend', w: 3, line: true },
  'per-bend-sinister': { name: 'Per bend sinister', w: 2, line: true },
  'per-chevron': { name: 'Per chevron', w: 2.4, line: true },
  quarterly: { name: 'Quarterly', w: 3 },
  'per-saltire': { name: 'Per saltire', w: 2 },
  gyronny: { name: 'Gyronny', w: 1.6 },
  gurges: { name: 'Gyronny arrondy', w: 1 },
  'per-pall': { name: 'Per pall', w: 1.2, three: true },
  'tierced-pale': { name: 'Tierced per pale', w: 0.8, three: true },
  'tierced-fess': { name: 'Tierced per fess', w: 0.8, three: true },
};
export const VARIATIONS = {
  barry: { name: 'Barry', w: 2.2, line: true, count: [6, 8, 10] },
  paly: { name: 'Paly', w: 2, line: true, count: [6, 8] },
  bendy: { name: 'Bendy', w: 2, line: true, count: [6, 8] },
  'bendy-sinister': { name: 'Bendy sinister', w: 0.8, line: true, count: [6, 8] },
  chevronny: { name: 'Chevronny', w: 1.3, line: true, count: [6, 8] },
  chequy: { name: 'Chequy', w: 1.8 },
  lozengy: { name: 'Lozengy', w: 1.5 },
  fusily: { name: 'Fusily', w: 0.7 },
  papellony: { name: 'Papellony', w: 0.8 },
  fretty: { name: 'Fretty', w: 1.2 },
  masoned: { name: 'Masoned', w: 0.6 },
};
export const ORDINARIES = {
  fess: { name: 'fess', w: 3, line: true, on: [1, 3, 3], free: [2, 3, 6] },
  pale: { name: 'pale', w: 2.4, line: true, on: [1, 3, 3], free: [2, 4] },
  bend: { name: 'bend', w: 3.4, line: true, on: [1, 3, 3], free: [2, 6] },
  'bend-sinister': { name: 'bend sinister', w: 1.2, line: true, on: [3, 3, 1], free: [2, 6] },
  chevron: { name: 'chevron', w: 3.4, line: true, on: [3, 3, 5], free: [3, 3, 3] },
  cross: { name: 'cross', w: 2.6, line: true, on: [1, 5, 5], free: [4] },
  saltire: { name: 'saltire', w: 2.6, line: true, on: [1, 5, 5], free: [4] },
  pall: { name: 'pall', w: 1.2, line: true, on: [1, 3], free: [3] },
  pile: { name: 'pile', w: 1.6, line: true, on: [1, 1], free: [2] },
  bars: { name: 'two bars', w: 1.6, line: true, on: [], free: [3] },
  bendlets: { name: 'two bendlets', w: 1.2, line: true, on: [], free: [2] },
  pallets: { name: 'two pallets', w: 1, line: true, on: [], free: [2] },
  chevronels: { name: 'two chevronels', w: 1.3, line: true, on: [], free: [3] },
  flaunches: { name: 'flaunches', w: 0.9, on: [2], free: [1] },
  gyron: { name: 'gyron', w: 0.4, on: [], free: [] },
  fret: { name: 'fret', w: 0.7, on: [], free: [] },
};
export const PERIPHERALS = {
  chief: { name: 'chief', w: 4, line: true, on: [0, 1, 3, 3, 3] },
  base: { name: 'base', w: 1, line: true, on: [0, 1] },
  canton: { name: 'canton', w: 1.4, on: [0, 1, 1] },
  bordure: { name: 'bordure', w: 4, on: [0, 0, 0, 8] },
  orle: { name: 'orle', w: 1.6, on: [0] },
  tressure: { name: 'tressure', w: 1, on: [0] },
};
const LINE_W = [
  [13, 'straight'],
  [1.3, 'engrailed'],
  [1, 'invected'],
  [1.8, 'wavy'],
  [1, 'nebuly'],
  [1.5, 'indented'],
  [0.9, 'dancetty'],
  [1.6, 'embattled'],
  [0.8, 'raguly'],
  [0.8, 'dovetailed'],
  [0.6, 'potenty'],
  [0.6, 'urdy'],
];
const COUNTS = { 1: 26, 2: 8, 3: 34, 4: 4, 5: 6, 6: 9 };

/** The tinctures a field shows, as a list. */
export const fieldTinctures = (f) => (f.type === 'plain' ? [f.t] : f.type === 'semy' ? [f.t] : f.t);
/** "metal", "colour" or "fur". */
const cls = (t) => TINCTURES[t].cls;
/** A typical colour for a tincture, to judge contrast. */
const hue = (t) => PALETTES.classic[solidOf(t)];
/** [weight, id] pairs for a weighted pick. */
const tableOf = (obj) => Object.entries(obj).map(([k, v]) => [v.w, k]);

/** Does `t` obey the rule of tincture against every background tincture? */
export function lawful(t, bgs) {
  if (t === 'counterchanged') return true;
  const kinds = new Set(bgs.map(cls));
  if (kinds.size > 1 || kinds.has('mixed') || cls(t) === 'mixed') return true;
  return !kinds.has(cls(t));
}

/** What `lawful` allows, but a divided background must also be lawful part by part. */
const clear = (t, bgs) => t === 'counterchanged' || bgs.every((b) => lawful(t, [b]));

/**
 * Where a coat sets metal on metal or colour on colour. Returns a list of
 * { part, t, on }: the part, its tincture, and the tincture under it.
 *
 * Usual practice calls a field of a metal and a colour neutral, so anything may
 * lie on it. `strict` also reports a part that only partly breaks the rule.
 * Bordures, chiefs and other edges sit beside a divided field, so they pass.
 */
export function clashes(coat, strict = false) {
  if (coat.type !== 'simple')
    return [...coat.parts, coat.over].filter(Boolean).flatMap((c) => clashes(c, strict));
  const { field, ordinary, charges, edges } = coat;
  const out = [];
  const test = (part, t, bgs, partly) => {
    if (!t || (partly ? clear(t, bgs) : lawful(t, bgs))) return;
    out.push({ part, t, on: bgs.find((b) => !lawful(t, [b])) });
  };
  const bgs = fieldTinctures(field);
  if (field.type === 'semy') test('field', field.ct, bgs, strict);
  test('ordinary', ordinary?.t, bgs, strict);
  test('charges', charges?.t, bgs, strict);
  for (const e of edges) test('edge', e.t, bgs, strict && ['orle', 'tressure'].includes(e.kind));
  for (const x of [ordinary, ...edges])
    if (x?.on && x.t !== 'counterchanged') test('on', x.on.t, [x.t], strict);
  return out;
}

/**
 * Recolour a coat so that it has no clashes, even partial ones. Parts that lie
 * over both halves of a divided field are counterchanged; otherwise the field
 * or the part takes the nearest lawful tincture. Shapes are left alone.
 */
export function mend(coat) {
  if (coat.type !== 'simple') {
    const out = { ...coat, parts: coat.parts.map(mend) };
    if (coat.over) out.over = mend(coat.over);
    return out;
  }
  const c = structuredClone(coat);
  const bgs = () => fieldTinctures(c.field);
  const used = tincturesOf(c);
  /** A tincture that is lawful on all of `under`, from the coat's own if it can be. */
  const pick = (under, avoid = []) => {
    const ok = [...used, ...SOLIDS].filter(
      (t) => !TINCTURES[t].fur && !under.includes(t) && !avoid.includes(t) && clear(t, under),
    );
    return ok.find((t) => under.every((b) => deltaE(hue(t), hue(b)) > 28)) ?? ok[0];
  };
  const halves = c.field.type === 'division' && c.field.t.length === 2;
  const inner = (e) => ['orle', 'tressure'].includes(e.kind);
  for (const x of [c.ordinary, c.charges, ...c.edges.filter(inner)]) {
    if (!x || clear(x.t, bgs())) continue;
    if (new Set(bgs().map(cls)).size < 2) x.t = pick(bgs());
    else if (halves) x.t = 'counterchanged';
    else {
      // A pattern, or three parts: a metal on a field that is all colours. The
      // other way round would need more metals than there are.
      if (cls(x.t) !== 'metal') x.t = used.find((t) => METALS.includes(t)) ?? 'or';
      const list = [];
      for (const t of c.field.t) list.push(cls(t) === 'colour' && !list.includes(t) ? t : pick([x.t], list));
      c.field.t = list;
    }
  }
  if (c.field.type === 'semy' && !clear(c.field.ct, bgs())) c.field.ct = pick(bgs());
  for (const e of c.edges) if (!inner(e) && !lawful(e.t, bgs())) e.t = pick(bgs()) ?? e.t;
  for (const x of [c.ordinary, ...c.edges])
    if (x?.on && x.t !== 'counterchanged' && !clear(x.on.t, [x.t])) x.on.t = pick([x.t]);
  return c;
}

/** Grows one coat. Each method expands one rule of the grammar above. */
class Grower {
  constructor(rng, opt) {
    this.rng = rng;
    this.opt = opt;
    this.strict = opt.strict !== false;
    this.pool = (opt.tinctures?.length ? opt.tinctures : SOLIDS).filter((t) => !TINCTURES[t].fur);
    // A usable pool always needs something light and something dark.
    if (!this.pool.some((t) => cls(t) === 'metal')) this.pool = [...this.pool, 'argent'];
    if (!this.pool.some((t) => cls(t) === 'colour')) this.pool = [...this.pool, 'sable'];
  }
  weight(t) {
    return (
      {
        or: 5,
        argent: 5,
        gules: 4.5,
        azure: 4.5,
        sable: 3.4,
        vert: 2.6,
        purpure: 1.4,
        tenne: 0.5,
        sanguine: 0.6,
      }[t] ?? 1
    );
  }
  any(rng, list = this.pool) {
    return rng.weighted(list.map((t) => [this.weight(t), t]));
  }
  /** A tincture that is lawful and clearly visible on all of `bgs`. */
  against(rng, bgs, avoid = []) {
    const score = (t) =>
      Math.min(
        ...bgs.flatMap((b) =>
          (TINCTURES[b].fur ?? [b]).map((x, i) => deltaE(hue(t), hue(x)) * (i ? 1.5 : 1)),
        ),
      );
    for (const list of [this.pool, SOLIDS]) {
      const ok = list.filter(
        (t) => !bgs.includes(t) && !avoid.includes(t) && score(t) > 30 && (!this.strict || lawful(t, bgs)),
      );
      if (ok.length) return this.any(rng, ok);
    }
    return [...SOLIDS].filter((t) => !this.strict || lawful(t, bgs)).sort((a, b) => score(b) - score(a))[0];
  }
  line(rng, p = 0.45) {
    if (this.opt.line) return this.opt.line;
    return rng.chance(p) ? rng.weighted(LINE_W) : 'straight';
  }
  charge(rng, small = false) {
    if (this.opt.charge && CHARGES[this.opt.charge]) return this.opt.charge;
    // Seeds from an older edition only know the symbols of their time.
    let ids = CHARGE_IDS.filter((c) => CHARGES[c].since <= (this.opt.edition ?? 1));
    if (this.opt.theme) ids = ids.filter((c) => CHARGES[c].tags.includes(this.opt.theme));
    const fine = new Set([
      'wyvern',
      'lion',
      'ship',
      'eagle',
      'spider',
      'harp',
      'thistle',
      'garb',
      'castle',
      'bear',
      'wolf',
      'griffin',
      'unicorn',
      'pegasus',
      'stag',
      'phoenix',
      'dragon-head',
      'dragon',
      'eagle-double',
      'peacock',
      'scorpion',
      'bridge',
      'windmill',
      'beehive',
      'escarbuncle',
      'lion-passant',
      'lion-passant-guardant',
    ]);
    // Adventuring symbols stay rarer than classic charges until a theme asks for them.
    const rare = (c) =>
      !this.opt.theme && CHARGES[c].tags.some((t) => t === 'class' || t === 'people') ? 0.4 : 1;
    return rng.weighted(ids.map((c) => [CHARGES[c].weight * rare(c) * (small && fine.has(c) ? 0.25 : 1), c]));
  }

  coat(depth = 0) {
    const r = this.rng.fork(`coat${depth}`);
    const c = this.opt.complexity ?? 3;
    const free = !this.opt.field && !this.opt.ordinary && !this.opt.charge && !this.opt.count;
    const kind =
      this.opt.marshal ??
      (depth === 0 && free && c >= 4
        ? r.weighted([
            [c === 5 ? 5 : 9, 'simple'],
            [1.6, 'quarterly'],
            [0.8, 'impaled'],
          ])
        : 'simple');
    if (depth === 0 && (kind === 'quarterly' || kind === 'impaled')) {
      const part = (k) =>
        new Grower(this.rng.fork(`${kind}${k}`), {
          ...this.opt,
          marshal: 'simple',
          complexity: Math.min(2, c),
        }).coat(1);
      const out = { type: kind, parts: [part(1), part(2)] };
      if (kind === 'quarterly' && r.chance(0.3)) out.over = part(3);
      return out;
    }
    return this.simple(c);
  }

  field(r, c) {
    const o = this.opt.field;
    let type = r.weighted([
      [c < 2 ? 70 : 44, 'plain'],
      [c < 2 ? 14 : 26, 'division'],
      [c < 2 ? 10 : 20, 'variation'],
      [c < 2 ? 3 : 9, 'semy'],
    ]);
    if (this.opt.charge && type === 'semy' && !o) type = 'plain';
    if (o)
      type = o in DIVISIONS ? 'division' : o in VARIATIONS ? 'variation' : o === 'semy' ? 'semy' : 'plain';
    const a = this.any(r);
    if (type === 'plain') {
      if (o && TINCTURES[o]) return { type, t: o };
      return { type, t: !o && !this.opt.tinctures?.length && r.chance(0.08) ? r.pick(FURS) : a };
    }
    const b = this.against(r, [a]);
    if (type === 'semy') return { type, t: a, charge: this.charge(r, true), ct: b };
    if (type === 'division') {
      const kind = o ?? r.weighted(tableOf(DIVISIONS));
      const D = DIVISIONS[kind];
      const t = D.three ? [a, b, this.against(r, [b], [a])] : [a, b];
      return { type, kind, line: D.line ? this.line(r, 0.35) : 'straight', t };
    }
    const kind = o ?? r.weighted(tableOf(VARIATIONS));
    const V = VARIATIONS[kind];
    const line = V.line ? this.line(r, 0.2) : 'straight';
    return { type, kind, n: V.count ? r.pick(V.count) : 0, line, t: [a, b] };
  }

  group(rng, counts, bgs, field, avoid) {
    const n = rng.pick(counts);
    if (!n) return null;
    const two = field && field.type === 'division' && field.t.length === 2;
    const cc = two && rng.chance(0.62);
    return { n, charge: this.charge(rng, n > 3), t: cc ? 'counterchanged' : this.against(rng, bgs, avoid) };
  }

  simple(c) {
    const fr = this.rng.fork('field');
    const or = this.rng.fork('ordinary');
    const cr = this.rng.fork('charges');
    const pr = this.rng.fork('edge');
    const field = this.field(fr, c);
    const bgs = fieldTinctures(field);
    const busy = field.type === 'variation' || field.type === 'semy';
    const coat = { type: 'simple', field, ordinary: null, charges: null, edges: [] };

    // Ordinary
    const wantCharge = !!(this.opt.charge || this.opt.count);
    const pOrd =
      [0, 0.3, 0.42, 0.52, 0.6, 0.72][c] *
      (field.type === 'division' ? 0.55 : busy ? 0.9 : 1) *
      (wantCharge ? 0.6 : 1);
    const want = this.opt.ordinary ? this.opt.ordinary !== 'none' : or.chance(pOrd);
    if (want) {
      const kind = this.opt.ordinary ?? or.weighted(tableOf(ORDINARIES));
      const O = ORDINARIES[kind];
      const cc =
        field.type === 'division' && field.t.length === 2 && field.line === 'straight' && or.chance(0.5);
      const t = cc ? 'counterchanged' : this.against(or, bgs);
      coat.ordinary = { kind, line: O.line ? this.line(or) : 'straight', t, on: null };
      const roomy = !busy && O.free.length;
      const mode = cr.weighted([
        [c < 2 && !wantCharge ? 4 : 1.4, 'none'],
        [!cc && O.on.length ? 3 : 0, 'on'],
        [roomy ? 3 : 0, 'around'],
        [c >= 4 && roomy && !cc && O.on.length ? 2.4 : 0, 'both'],
      ]);
      if (mode === 'on' || mode === 'both') coat.ordinary.on = this.group(cr, O.on, [t]);
      if (mode === 'around' || mode === 'both') coat.charges = this.group(cr, O.free, bgs, field);
    }
    // Charges alone upon the field
    const bare = !coat.ordinary;
    if (bare && field.type !== 'semy') {
      const p =
        field.type === 'plain' ? (TINCTURES[field.t].fur ? 0.8 : 1) : field.type === 'division' ? 0.7 : 0.45;
      if (this.opt.count !== 0 && (wantCharge || cr.chance(p))) {
        const counts = busy ? [1, 1, 3] : Object.entries(COUNTS).flatMap(([n, w]) => Array(w).fill(+n));
        coat.charges = this.group(cr, this.opt.count ? [this.opt.count] : counts, bgs, field);
        if (!this.opt.count && [2, 3].includes(coat.charges.n) && cr.chance(0.25))
          coat.charges.arrange = cr.pick(['in fess', 'in pale', 'in bend']);
      }
    }
    // Edges
    const pEdge = [0, 0, 0.24, 0.4, 0.6, 0.85][c];
    const eligible = tableOf(PERIPHERALS).filter(
      ([, k]) =>
        !(k === 'chief' && ['pile', 'pall', 'pale'].includes(coat.ordinary?.kind)) &&
        !(k === 'canton' && (coat.ordinary || coat.charges)) &&
        !(k === 'base' && (coat.ordinary || (coat.charges && coat.charges.n > 3))) &&
        !(['orle', 'tressure'].includes(k) && coat.ordinary) &&
        !(busy && k === 'orle'),
    );
    const forced = this.opt.edge && this.opt.edge !== 'none' ? this.opt.edge : null;
    if (forced || (this.opt.edge !== 'none' && pr.chance(pEdge)))
      coat.edges.push(this.edge(pr, forced ?? pr.weighted(eligible), coat, bgs, c));
    if (!this.opt.edge && c >= 4 && coat.edges[0]?.kind === 'chief' && pr.chance(0.35))
      coat.edges.push(this.edge(pr, 'bordure', coat, bgs, 1, [coat.edges[0].t]));
    return coat;
  }

  edge(r, kind, coat, bgs, c, avoid = []) {
    const E = PERIPHERALS[kind];
    const main = coat.charges?.t;
    let t = this.against(r, bgs, avoid);
    if (main && !avoid.includes(main) && main !== 'counterchanged' && lawful(main, bgs) && r.chance(0.45))
      t = main;
    const out = { kind, line: E.line ? this.line(r, 0.35) : 'straight', t, on: null };
    const n = c >= 2 ? r.pick(E.on) : 0;
    if (n) out.on = { n, charge: this.charge(r, true), t: this.against(r, [t]) };
    if (out.on && kind === 'bordure')
      out.on.charge = r.pick(['roundel', 'mullet', 'billet', 'cross-patty', 'fleur-de-lis', 'trefoil']);
    return out;
  }
}

/** Grow a syntax tree. See README for the options. */
export const growCoat = (rng, opt = {}) => {
  const coat = new Grower(rng, opt).coat();
  return opt.strict === 'full' ? mend(coat) : coat;
};

/** The first charge that best represents a coat, for badges, seals and names. */
export function emblem(coat) {
  if (coat.type !== 'simple') return emblem(coat.over ?? coat.parts[0]) ?? emblem(coat.parts[1]);
  const { field, ordinary, charges, edges } = coat;
  return (
    charges?.charge ??
    ordinary?.on?.charge ??
    edges.find((e) => e.on && e.kind !== 'bordure')?.on.charge ??
    (field.type === 'semy' ? field.charge : null)
  );
}
/** Every tincture used, most prominent first. */
export function tincturesOf(coat) {
  if (coat.type !== 'simple') return [...new Set(coat.parts.flatMap(tincturesOf))];
  const { field, ordinary, charges, edges } = coat;
  const all = [...fieldTinctures(field)];
  if (field.type === 'semy') all.push(field.ct);
  for (const x of [ordinary, charges, ...edges]) if (x) all.push(x.t, x.on?.t);
  return [...new Set(all.filter((t) => t && t !== 'counterchanged').flatMap((t) => TINCTURES[t].fur ?? [t]))];
}
