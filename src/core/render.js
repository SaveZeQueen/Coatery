// Syntax tree -> SVG, for every form a coat can take.
import { Rng } from './rng.js';
import { PALETTES, TINCTURES, SOLIDS, deltaE, mix, solidOf } from './tinctures.js';
import { CHARGES } from './charges.js';
import { SHAPES } from './shapes.js';
import { fit, toPath, clip, limb, move, bbox, spline, wind } from './geom.js';
import { region, fieldPieces, ordinary, peripheral, scatter } from './field.js';
import { emblem, tincturesOf, fieldTinctures, lawful } from './grammar.js';
import { Paint, STYLES } from './styles.js';

const f = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FONT = "Grenze, 'Palatino Linotype', Georgia, serif";
const swap = (t) => (t.length === 2 ? [t[1], t[0]] : t);

// ---- One coat inside one outline ----
export function drawCoat(coat, poly, P) {
  const d = toPath([poly]), clipId = `c${P.defs.size}`;
  const url = P.def(clipId, (id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  return `<g clip-path="${url}">${coat.type === 'simple' ? simple(coat, poly, P) : marshalled(coat, poly, P)}</g>`;
}

function marshalled(coat, poly, P) {
  const R = region(poly), a = [R.cx, R.y - 9], b = [R.cx, R.y + R.h + 9], c = [R.x - 9, R.cy], e = [R.x + R.w + 9, R.cy];
  const L = clip(poly, a, b), Rt = clip(poly, b, a), rule = `<path d="M${a}L${b}${coat.type === 'quarterly' ? `M${c}L${e}` : ''}" stroke="${P.styleId === 'relief' ? '#777' : '#101014'}" stroke-width="${1.2 * P.u}" fill="none"/>`;
  if (coat.type === 'impaled') return drawCoat(coat.parts[0], L, P) + drawCoat(coat.parts[1], Rt, P) + rule;
  const [p, q] = coat.parts;
  let out = drawCoat(p, clip(L, e, c), P) + drawCoat(q, clip(Rt, e, c), P) + drawCoat(q, clip(L, c, e), P) + drawCoat(p, clip(Rt, c, e), P) + rule;
  if (coat.over) {
    const s = R.S * 0.0017, inner = move(SHAPES.shield.heater.poly, R.cx - 100 * s, R.cy - 116 * s, s), id = toPath([inner]);
    out += `<path d="${id}" fill="none" stroke="${P.styleId === 'relief' ? '#999' : '#101014'}" stroke-width="${3 * P.u}"/>` + drawCoat(coat.over, inner, P);
  }
  return out;
}

function simple(coat, poly, P) {
  const R = region(poly), out = [], field = coat.field;
  // Edges first: they decide how much room is left for everything else.
  const edges = coat.edges.map((e) => [e, peripheral(e, R)]);
  let rest = poly, margin = 0;
  for (const [, g] of edges) { margin = Math.max(margin, g.margin); if (g.rest !== poly) rest = g.rest; }
  const Q = rest === poly ? R : region(rest);

  const paintField = (F) => {
    const T = fieldTinctures(F), base = `<path d="${toPath([poly])}" fill="${P.fill(T[0])}"/>`;
    return base + fieldPieces(F, R).map(([polys, i]) => `<path d="${toPath(polys.map((p) => wind(p)))}" fill="${P.fill(T[i], 'piece')}"${F.kind === 'masoned' ? '' : P.stroke(T[i])}/>`).join('');
  };
  out.push(paintField(field));
  /** Draw with a tincture, or with the field's own colours swapped. */
  const cc = (key, shape) => {
    const mask = P.def(`m${P.defs.size}${key}`, (id) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(R.x)}" y="${f(R.y)}" width="${f(R.w)}" height="${f(R.h)}"><g fill="#fff">${shape}</g></mask>`);
    return `<g mask="${mask}">${paintField({ ...field, t: swap(field.t ?? []) })}</g>`;
  };
  const canSwap = field.type === 'division' || field.type === 'variation';
  const place = (g, slots, bg) => slots.length && out.push(charges(g, slots, P, { bg, cc: canSwap ? cc : null }));

  if (field.type === 'semy') place({ charge: field.charge, t: field.ct }, scatter(Q), field.t);
  const band = (item, geo, layer) => {
    if (geo.ring) {
      for (const [a, b] of geo.ring) {
        const d = toPath([poly]);
        const ringMask = (a, b) => P.def(`r${P.defs.size}`, (id) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(R.x)}" y="${f(R.y)}" width="${f(R.w)}" height="${f(R.h)}"><path d="${d}" fill="none" stroke="#fff" stroke-width="${f(b * 2)}" stroke-linejoin="round"/>${a ? `<path d="${d}" fill="none" stroke="#000" stroke-width="${f(a * 2)}" stroke-linejoin="round"/>` : ''}</mask>`);
        const line = P.stroke(solid(item.t, field));
        if (line) {
          const w = (P.style.outline?.w ?? 0.7) * P.u;
          out.push(`<path d="${d}" fill="${line.match(/stroke="([^"]+)"/)[1]}" mask="${ringMask(Math.max(0, a - w), b + w)}"/>`);
        }
        out.push(`<path d="${d}" fill="${P.fill(solid(item.t, field), layer)}" mask="${ringMask(a, b)}"/>`);
      }
      return;
    }
    const d = toPath(geo.polys.map((p) => wind(p)));
    if (P.style.shadow) out.push(`<path d="${d}" transform="translate(${1.1 * P.u} ${1.6 * P.u})" fill="#000" fill-opacity="${P.style.shadow * 0.7}"/>`);
    if (item.t === 'counterchanged' && canSwap) out.push(P.styleId === 'relief' ? `<path d="${d}" fill="${P.fill('or', layer)}"/>` : cc('o', `<path d="${d}"/>`));
    else { const t = solid(item.t, field); out.push(`<path d="${d}" fill="${P.fill(t, layer)}"${P.stroke(t)}/>`); }
  };
  if (coat.ordinary) {
    const o = coat.ordinary, geo = ordinary(o, Q, margin);
    if (coat.charges) place(coat.charges, geo.around(coat.charges.n), field.t);
    band(o, geo, 'ordinary');
    if (o.on) place(o.on, geo.slots(o.on.n), o.t);
  } else if (coat.charges) place(coat.charges, fitted(coat.charges, Q, margin), field.t);
  for (const [e, geo] of edges) {
    band(e, geo, 'edge');
    if (e.on) place(e.on, geo.slots(e.on.n), e.t);
  }
  return out.join('');
}
const solid = (t, field) => (t === 'counterchanged' ? [field.t].flat().at(-1) : t);

function fitted(g, Q, margin) {
  const slots = fit(Q.poly, g.n, g.arrange, margin + Q.S * 0.035);
  // A lone tall or wide charge may use more of the outline than a square would.
  const c = CHARGES[g.charge];
  return g.n === 1 ? slots.map((s) => ({ ...s, s: s.s * Math.min(1.14, 100 / Math.max(c.w, c.h * 0.98)) })) : slots;
}

/** Repeated charges share one <path> definition through <use>. */
function charges(g, slots, P, { bg, cc } = {}) {
  const c = CHARGES[g.charge], key = (k) => P.def(`${k}-${c.id}`, (id) => `<path id="${id}" d="${k === 'd' ? c.d : k === 'x' ? c.detail : c.accent}"/>`).slice(4, -1);
  const main = key('d'), det = c.detail && key('x'), acc = c.accent && key('a');
  const at = (s, dx = 0, dy = 0) => `transform="translate(${f(s.x + dx)} ${f(s.y + dy)}) scale(${f(s.s / 100)})"`;
  const use = (id, attrs = '') => slots.map((s) => `<use href="${id}" ${at(s)}${attrs}/>`).join('');
  const out = [], k = slots[0].s / 100;
  if (P.style.shadow) out.push(`<g fill="#000" fill-opacity="${P.style.shadow}">${slots.map((s) => `<use href="${main}" ${at(s, 1.4 * P.u, 2 * P.u)}/>`).join('')}</g>`);
  if (g.t === 'counterchanged' && cc) {
    if (P.styleId === 'relief') out.push(`<g fill="${P.fill('or', 'charge')}">${use(main)}</g>`);
    else out.push(cc('c', use(main)));
    if (P.style.outline || P.style.two) out.push(`<g fill="none" stroke="${P.style.two ? '#8a8a8a' : P.outer}" stroke-width="${f(((P.style.outline?.w ?? 0.8) * P.u) / k)}">${use(main)}</g>`);
    if (det) out.push(P.styleId === 'relief' ? `<g fill="${P.shade('or')}">${use(det)}</g>` : `<g fill="${P.style.two || P.style.hatch ? '#77777a' : '#14121c'}" fill-opacity=".5">${use(det)}</g>`);
    return out.join('');
  }
  const t = g.t === 'counterchanged' ? 'argent' : g.t;
  out.push(`<g fill="${P.fill(t, 'charge', k)}"${P.stroke(t, k)}>${use(main)}</g>`);
  if (det) out.push(`<g fill="${P.shade(t)}">${use(det)}</g>`);
  if (acc) {
    const bgs = [bg, t].flat().filter((q) => q && q !== 'counterchanged').map(solidOf);
    const a = ['gules', 'or', 'azure', 'argent'].find((q) => !bgs.includes(q) && deltaE(P.palette[q], P.palette[t]) > 30) ?? 'gules';
    out.push(`<g fill="${P.styleId === 'relief' ? P.fill(t, 'accent') : P.styleId === 'wax' || P.style.hatch || P.style.two ? P.shade(t) : P.base(a)}">${use(acc)}</g>`);
  }
  return out.join('');
}

// ---- Shared furniture ----
/** Finished outline: coat, overlays and border. */
function body(coat, shape, P, { face, border = 3 } = {}) {
  const clipUrl = P.def('body', (id) => `<clipPath id="${id}"><path d="${shape.d}"/></clipPath>`);
  const rough = P.style.rough ? ` filter="${P.def('rough', (id) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${0.035 / P.u}" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${2 * P.u}" xChannelSelector="R" yChannelSelector="G"/></filter>`)}"` : '';
  const bloom = P.style.bloom ? ` filter="${P.def('bloom', (id) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${2.6 * P.u}" result="b"/><feColorMatrix in="b" values="1.5 0 0 0 0 0 1.5 0 0 0 0 0 1.5 0 0 0 0 0 1 0"/><feBlend in="SourceGraphic" mode="screen"/></filter>`)}"` : '';
  const art = typeof coat === 'string' ? coat : drawCoat(coat, shape.poly, P);
  return `<g${rough}><g${bloom}><g clip-path="${clipUrl}">${art}${P.finish(shape.d, face)}</g></g>${face || !border ? '' : `<path d="${shape.d}" fill="none" stroke="${P.outer}" stroke-width="${border * P.u}" stroke-linejoin="round"/>`}</g>`;
}
const scaled = (shape, s, dx = 0, dy = 0) => {
  const poly = move(shape.poly, dx, dy, s);
  return { ...shape, poly, d: toPath([poly]) };
};
/** The best tincture from the coat's own colours to set against `bgs`. */
function onto(coat, bgs, P) {
  const all = [...tincturesOf(coat), 'argent', 'or', 'sable', ...SOLIDS];
  return all.find((t) => !bgs.includes(t) && lawful(t, bgs) && bgs.every((b) => deltaE(P.palette[t], P.palette[solidOf(b)]) > 28)) ?? 'argent';
}
/** A coat reduced to a field and one large symbol. */
export function distil(coat, P, plain = false) {
  const id = emblem(coat);
  let main = coat;
  while (main.type !== 'simple') main = main.over ?? main.parts[0];
  if (!id) return main;
  let field = main.field;
  if (plain || field.type === 'semy') field = { type: 'plain', t: solidOf(fieldTinctures(field)[0]) };
  const bgs = fieldTinctures(field), c = main.charges;
  const t = c && c.charge === id && !(plain && c.t === 'counterchanged') ? c.t : onto(coat, bgs.map(solidOf), P);
  return { type: 'simple', field, ordinary: null, charges: { n: 1, charge: id, t: plain && !lawful(t, bgs) ? onto(coat, bgs, P) : t }, edges: [] };
}
const livery = (coat, P) => {
  const all = tincturesOf(coat), a = all.find((t) => TINCTURES[t].cls === 'colour') ?? 'sable';
  return [a, all.find((t) => TINCTURES[t].cls === 'metal') ?? onto(coat, [a], P)];
};

// ---- Forms ----
const FORM = {
  shield(D, S, P, o) { return { w: S.w, h: S.h, pad: 10, art: body(D.coat, S, P, o) }; },

  flag(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P), has = emblem(D.coat), ox = S.id === 'pennon' ? 0.3 : 0.5;
    const layout = r.weighted([[5, 'arms'], [has ? 1.6 : 0, 'nordic'], [has ? 1.6 : 0, 'tricolour'], [has ? 1.4 : 0, 'canton'], [has ? 1.4 : 0, 'hoist'], [has ? 1.3 : 0, 'disc'], [1.2, 'shield']]);
    const bar = (x, y, w, h, t) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${P.fill(t, 'piece')}"${P.stroke(t)}/>`;
    const { w, h } = S, third = onto(D.coat, [met], P) === col ? tincturesOf(D.coat).find((t) => t !== col && t !== met) ?? (col === 'gules' ? 'azure' : 'gules') : onto(D.coat, [met], P);
    const sym = (x, y, s, t, bg) => charges({ charge: has, t }, [{ x, y, s }], P, { bg });
    let art;
    if (layout === 'arms') art = D.coat;
    else if (layout === 'shield') { const Sh = pickShape('shield', D, {}), k = 0.62, sh = scaled(Sh, k, w * ox - 100 * k, h / 2 - 118 * k); art = bar(0, 0, w, h, met) + bar(0, 0, w, h * 0.12, col) + bar(0, h * 0.88, w, h * 0.12, col) + drawCoat(D.coat, sh.poly, P) + `<path d="${sh.d}" fill="none" stroke="${P.styleId === 'relief' ? '#888' : P.outer}" stroke-width="2.4"/>`; }
    else if (layout === 'nordic') art = bar(0, 0, w, h, col) + bar(w * 0.27, 0, h * 0.24, h, met) + bar(0, h * 0.38, w, h * 0.24, met) + bar(w * 0.27 + h * 0.06, 0, h * 0.12, h, third) + bar(0, h * 0.44, w, h * 0.12, third) + sym(w * 0.27 / 2 + 2, h * 0.19, h * 0.26, met, col);
    else if (layout === 'tricolour') art = r.chance(0.5) ? bar(0, 0, w, h, met) + bar(0, 0, w, h * 0.27, col) + bar(0, h * 0.73, w, h * 0.27, third) + sym(w * ox, h / 2, h * 0.38, col, met) : bar(0, 0, w, h, met) + bar(0, 0, w * 0.3, h, col) + bar(w * 0.7, 0, w * 0.3, h, third) + sym(w * 0.5, h / 2, h * 0.5, col, met);
    else if (layout === 'canton') art = bar(0, 0, w, h, met) + [0, 2, 4, 6].map((i) => bar(0, (i * h) / 7, w, h / 7, third)).join('') + bar(0, 0, w * 0.42, (h * 4) / 7, col) + sym(w * 0.21, (h * 2) / 7, h * 0.46, met, col);
    else if (layout === 'hoist') art = bar(0, 0, w, h / 2, met) + bar(0, h / 2, w, h / 2, third) + `<path d="M0 0L${h * 0.88} ${h / 2}L0 ${h}Z" fill="${P.fill(col, 'ordinary')}"${P.stroke(col)}/>` + sym(h * 0.29, h / 2, h * 0.38, met, col);
    else art = bar(0, 0, w, h, col) + `<circle cx="${w * (ox - 0.06)}" cy="${h / 2}" r="${h * 0.34}" fill="${P.fill(met, 'ordinary')}"${P.stroke(met)}/>` + sym(w * (ox - 0.06), h / 2, h * 0.46, col, met);
    const pole = o.face ? '' : `<rect x="-11" y="-20" width="8" height="${h + 110}" rx="3" fill="#4d3a2a"/><rect x="-9.5" y="-20" width="2" height="${h + 110}" fill="#fff" fill-opacity=".18"/><path d="M-7 -44L0 -30L-7 -18L-14 -30Z" fill="${P.palette.or}"/>`;
    return { w, h, pad: 14, l: 16, t: 48, b: o.face ? 0 : 90, art: pole + body(art, S, P, { ...o, border: 2 }) };
  },

  banner(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P), { w, h } = S, has = emblem(D.coat);
    const layout = r.weighted([[4, 'arms'], [3, 'shield'], [has ? 3 : 0, 'panel']]);
    let art = D.coat;
    const trim = `<path d="${S.d}" fill="none" stroke="${P.fill(met, 'edge')}" stroke-width="${layout === 'arms' ? 14 : 20}"/>${layout === 'arms' ? '' : `<path d="${S.d}" fill="none" stroke="${P.fill(col, 'field')}" stroke-width="8"/>`}`;
    const rect = (x, y, a, b, t, l = 'piece') => `<rect x="${f(x)}" y="${f(y)}" width="${f(a)}" height="${f(b)}" fill="${P.fill(t, l)}"${P.stroke(t)}/>`;
    if (layout === 'shield') {
      const Sh = pickShape('shield', D, {}), k = 0.66, sh = scaled(Sh, k, w / 2 - 100 * k, 42);
      art = rect(0, 0, w, h, col, 'field') + (r.chance(0.5) ? rect(w / 2, 0, w / 2, h, onto(D.coat, [met], P)) : '') + trim + `<path d="${sh.d}" fill="none" stroke="${P.fill(met, 'ordinary')}" stroke-width="7" stroke-linejoin="round"/>` + drawCoat(D.coat, sh.poly, P) + (has ? charges({ charge: has, t: met }, [{ x: w / 2, y: 238, s: 46 }], P, { bg: col }) : '');
    } else if (layout === 'panel') {
      const top = clip(S.poly, [w, h * 0.56], [0, h * 0.56]);
      art = rect(0, 0, w, h, col, 'field') + [0, 2, 4].map((i) => rect((i + 0.5) * (w / 6), h * 0.56, w / 6, h, met)).join('') + drawCoat(distil(D.coat, P), top, P) + rect(0, h * 0.545, w, h * 0.03, met, 'ordinary') + trim;
    } else art = drawCoat(D.coat, S.poly, P) + trim;
    const rod = o.face ? '' : `<path d="M${w / 2} -52L12 -10M${w / 2} -52L${w - 12} -10" stroke="${P.palette.or}" stroke-width="2.4" fill="none"/><circle cx="${w / 2}" cy="-53" r="5" fill="none" stroke="${P.palette.or}" stroke-width="3"/><rect x="-18" y="-12" width="${w + 36}" height="9" rx="4" fill="#4d3a2a"/><circle cx="-20" cy="-7.5" r="7.5" fill="${P.palette.or}"/><circle cx="${w + 20}" cy="-7.5" r="7.5" fill="${P.palette.or}"/>`;
    return { w, h, pad: 14, l: 20, rr: 20, t: 50, art: rod + body(art, S, P, { ...o, border: 2 }) };
  },

  badge(D, S, P, o, r) {
    const coat = distil(D.coat, P), [col, met] = livery(D.coat, P), ribbon = r.chance(0.6), side = r.weighted([[2, 'none'], [1.4, 'laurel'], [1.2, 'wings']]), pips = r.chance(0.35) ? r.int(1, 5) : 0;
    const inner = scaled(S, 0.83, 110 * 0.17, 110 * 0.17), key = scaled(S, 0.88, 110 * 0.12, 110 * 0.12), out = [];
    const M = P.fill(met, 'edge'), st = P.stroke(met);
    const deco = (polys) => out.push(`<path d="${toPath([...polys, ...polys.map((p) => p.map(([x, y]) => [220 - x, y]))].map((p) => wind(p)))}" fill="${M}"${st || ` stroke="${P.styleId === 'relief' ? 'none' : mix(P.base(met), '#000000', 0.5)}" stroke-width="1.4"`}/>`);
    if (side === 'laurel') deco([limb([[96, 236, 3], [30, 214, 4], [-6, 150, 4], [-6, 70, 2]]), ...Array.from({ length: 9 }, (_, i) => { const a = 1.85 + i * 0.2, x = 110 + 124 * Math.cos(a), y = 112 + 124 * Math.sin(a); return [1, -1].map((k) => move(spline([[0, 0, 1], [8, -6], [22, 0, 1], [8, 6]]), x, y, 1.05, a + PIH + k * 0.6)); }).flat()]);
    if (side === 'wings') deco(Array.from({ length: 6 }, (_, i) => move(spline([[0, -7], [60, -10], [104 - i * 9, 0, 1], [60, 10], [0, 7]]), 44, 74 + i * 14, 1, Math.PI + 0.62 - i * 0.2)));
    out.push(`<path d="${S.d}" fill="${M}" stroke="${P.styleId === 'relief' ? 'none' : P.outer}" stroke-width="3" stroke-linejoin="round"/><path d="${key.d}" fill="none" stroke="${P.fill(col, 'field')}" stroke-width="2.4" stroke-linejoin="round"/>`);
    out.push(body(coat, inner, P, { ...o, border: 2 }));
    if (pips) out.push(charges({ charge: 'mullet', t: met }, Array.from({ length: pips }, (_, i) => ({ x: 110 + (i - (pips - 1) / 2) * 21, y: -10 - 5 * Math.cos((i - (pips - 1) / 2) * 0.8), s: 18 })), P, { bg: 'sable' }));
    if (ribbon) out.push(scroll(D.name.replace(/^The /, ''), 110, 212, 236, 27, P, met, col));
    const x = side === 'wings' ? 62 : side === 'laurel' ? 34 : ribbon ? 22 : 0;
    return { w: 220, h: 220, pad: 8, l: x, rr: x, t: pips ? 26 : 0, b: ribbon ? 26 : side === 'laurel' ? 22 : 0, art: out.join('') };
  },

  icon(D, S, P, o, r) {
    const has = emblem(D.coat), base = distil(D.coat, P, true), c = has ? base : D.coat, frame = r.chance(0.55), out = [];
    if (has) {
      const t = base.field.t, g = base.charges;
      const split = r.chance(0.5) && !P.style.pass;
      let art = `<path d="${S.d}" fill="${P.fill(t)}"/>`;
      if (split) art += `<path d="M110 0H220V220H110Z" fill="#000" fill-opacity=".13"/>`;
      if (frame) { const k = scaled(S, 0.87, 14.3, 14.3); art += `<path d="${k.d}" fill="none" stroke="${P.fill(g.t, 'ordinary')}" stroke-width="4"/>`; }
      art += charges(g, [{ x: 110, y: S.id === 'ward' ? 104 : 110, s: S.id === 'diamond' ? 108 : frame ? 122 : 142 }], P, { bg: t });
      out.push(body(art, S, P, { ...o, border: 3 }));
    } else out.push(body(c, S, P, o));
    return { w: 220, h: 220, pad: 6, art: out.join('') };
  },

  seal(D, S, P, o, r) {
    const wax = P.wax, relief = P.styleId === 'relief', has = emblem(D.coat), out = [];
    const ph = Array.from({ length: 5 }, () => r.range(0, 6.28)), rim = S.id === 'signet' ? 111 : 108;
    const bb = bbox(S.poly), kx = bb.w / 184, ky = bb.h / 184;
    const blob = Array.from({ length: 140 }, (_, i) => {
      const a = (i / 140) * Math.PI * 2, n = 5 * Math.sin(2 * a + ph[0]) + 4 * Math.sin(3 * a + ph[1]) + 3 * Math.sin(5 * a + ph[2]) + 1.6 * Math.sin(9 * a + ph[3]);
      return [130 + (rim * Math.min(1.05, kx) + 4 + n) * Math.cos(a), 130 + (rim * Math.min(1.05, ky) + 4 + n) * Math.sin(a)];
    });
    const d = toPath([blob]), inner = S.d;
    const lit = (k) => mix(wax, k > 0 ? '#ffffff' : '#000000', Math.abs(k));
    if (relief) out.push(`<path d="${d}" fill="#b0b0b0"/><path d="${inner}" fill="#4a4a4a"/>`);
    else {
      out.push(`<path d="${d}" fill="${P.def('wax', (id) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${lit(0.3)}"/><stop offset=".45" stop-color="${wax}"/><stop offset="1" stop-color="${lit(-0.45)}"/></radialGradient>`)}"/>`);
      if (!o.face) out.push(`<path d="${d}" fill="none" stroke="${lit(-0.5)}" stroke-width="2"/><path d="${d}" transform="translate(6 6) scale(.954)" fill="none" stroke="${lit(0.45)}" stroke-width="3" stroke-opacity=".35"/><path d="${inner}" transform="translate(-1.6 -1.8)" fill="${lit(-0.5)}"/><path d="${inner}" transform="translate(1.6 1.8)" fill="${lit(0.32)}"/>`);
      out.push(`<path d="${inner}" fill="${lit(-0.13)}"/>`);
    }
    /** Raised or shaded depending on the pass. */
    const emboss = (draw) => (relief ? draw('#d0d0d0') : o.face ? draw(lit(0.06)) : `<g transform="translate(1.1 1.4)">${draw(lit(-0.5))}</g><g transform="translate(-.9 -1)">${draw(lit(0.42))}</g>${draw(lit(0.02))}`);
    const core = scaled(S, 0.7, 130 * 0.3, 130 * 0.3);
    emboss.ring = (q, w) => emboss((c) => `<path d="${q.d}" fill="none" stroke="${c}" stroke-width="${w}"/>`);
    out.push(emboss.ring(scaled(S, 0.955, 130 * 0.045, 130 * 0.045), 2.6), emboss.ring(core, 2.4));
    if (S.id === 'great') {
      const track = scaled(S, 0.755, 130 * 0.245, 130 * 0.245), legend = `✠ SIGILLVM · ${D.name.toUpperCase().replace(/U/g, 'V')} · ${D.motto.toUpperCase().replace(/U/g, 'V')} `, len = 2 * Math.PI * 92 * 0.755;
      const tp = P.def('legend', (id) => `<path id="${id}" d="${track.d}"/>`).slice(4, -1), z = Math.min(16, (len / legend.length) * 1.62);
      out.push(emboss((c) => `<text font-family="${FONT}" font-weight="700" font-size="${f(z)}" fill="${c}"><textPath href="${tp}" textLength="${f(len - 5)}" lengthAdjust="spacing">${esc(legend)}</textPath></text>`));
    } else out.push(emboss((c) => Array.from({ length: 36 }, (_, i) => core.poly.length && ringPoint(S.poly, i / 36)).map(([x, y]) => `<circle cx="${f(130 + (x - 130) * 0.83)}" cy="${f(130 + (y - 130) * 0.83)}" r="2.3" fill="${c}"/>`).join('')));
    const arms = !has || r.chance(0.45), cs = bbox(core.poly), size = Math.min(cs.w, cs.h);
    if (arms) { const k = (size * 0.8) / 240, sh = scaled(SHAPES.shield.heater, k, 130 - 100 * k, 130 - 112 * k); out.push(emboss((c) => `<path d="${sh.d}" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>`), drawCoat(D.coat, sh.poly, P)); }
    else {
      const c = CHARGES[has], use = `transform="translate(130 130) scale(${f((size * 0.72) / 100)})"`;
      out.push(emboss((q) => `<path d="${c.d}" fill="${q}" ${use}/>`), c.detail ? `<path d="${c.detail}" fill="${relief ? '#8a8a8a' : lit(-0.4)}" ${use}/>` : '');
    }
    return { w: 260, h: 260, pad: 4, art: out.join('') };
  },

  arms(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P), out = [], cx = 260, relief = P.styleId === 'relief', ink = relief ? 'none' : P.outer;
    const has = emblem(D.coat), crest = has ?? 'lion';
    const beasts = ['lion', 'wyvern', 'eagle', 'owl', 'raven', 'swan'], sup = r.chance(0.42) ? (CHARGES[has]?.beast && beasts.includes(has) ? has : r.pick(beasts)) : null;
    const jit = () => r.range(-7, 7);
    const strand = (pts) => { const q = pts.map(([x, y, w]) => [x + (x > 40 ? jit() : 0), y + (x > 40 ? jit() : 0), w]); return q; };
    const cut = sup ? 2 : 4;
    const strands = [
      strand([[14, -4, 20], [58, -40, 27], [104, -38, 24], [126, -8, 17], [104, 14, 11], [86, -2, 0]]),
      strand([[16, 4, 22], [70, 2, 30], [122, 30, 26], [140, 72, 18], [116, 92, 11], [100, 72, 0]]),
      strand([[20, 12, 24], [84, 50, 32], [128, 108, 27], [138, 160, 18], [114, 178, 11], [100, 158, 0]]),
      strand([[24, 20, 24], [92, 100, 30], [124, 186, 25], [136, 236, 17], [164, 246, 10], [170, 222, 0]]),
    ].slice(0, cut);
    const flip = (p) => [p.map(([x, y]) => [cx + x, 150 + y]), p.map(([x, y]) => [cx - x, 150 + y])];
    const pathOf = (polys) => toPath(polys.map((p) => wind(p)));
    for (const s of [...strands].reverse()) {
      out.push(`<path d="${pathOf(flip(limb(s, 10)))}" fill="${P.fill(met, 'piece')}" stroke="${ink}" stroke-width="2.6" paint-order="stroke"/>`);
      out.push(`<path d="${pathOf(flip(limb(s.map(([x, y, w], i) => [x + 2, y - 3 - i * 0.6, w * 0.62]), 10)))}" fill="${P.fill(col, 'ordinary')}"/>`);
      out.push(`<path d="${pathOf(flip(limb(s.slice(0, 5).map(([x, y], i) => [x + 2, y - 3 - i * 0.6, [0, 1.8, 2.2, 1.4, 0][i]]), 10)))}" fill="${P.shade(col)}"/>`);
    }
    // Supporters stand on the scroll and face the shield.
    if (sup) {
      const t = onto(D.coat, [], P), slot = [{ x: 0, y: 0, s: 196 }], one = charges({ charge: sup, t: t === 'sable' ? met : t }, slot, P, { bg: 'sable' });
      out.push(`<g transform="translate(424 318)">${one}</g><g transform="translate(96 318) scale(-1 1)">${one}</g>`);
    }
    const helm = CHARGES.helm, steel = relief ? '#b0b0b0' : P.style.two || P.style.hatch ? '#faf8f1' : P.styleId === 'neon' ? '#141824' : '#aeb6bf';
    out.push(`<g transform="translate(${cx} 146) scale(1.06)"><path d="${helm.d}" fill="${steel}" stroke="${ink}" stroke-width="3" paint-order="stroke"/><path d="${helm.detail}" fill="${relief ? '#666' : '#22252b'}"/></g>`);
    // Torse: six twists of the livery colours.
    out.push(Array.from({ length: 6 }, (_, i) => `<path d="${toPath([move(spline([[-9, 5], [-3, -7], [9, -6], [4, 7]]), cx - 40 + i * 16, 97, 1)])}" fill="${P.fill(i % 2 ? col : met, 'ordinary')}" stroke="${ink}" stroke-width="1.6"/>`).join(''));
    out.push(charges({ charge: crest, t: met }, [{ x: cx, y: 50, s: 82 }], P, { bg: 'sable' }));
    out.push(`<g transform="translate(160 192)">${body(D.coat, S, P, { ...o, border: 4 })}${o.face ? `<path d="${S.d}" fill="none" stroke="${relief ? '#999' : P.outer}" stroke-width="3"/>` : ''}</g>`);
    out.push(scroll(D.motto, cx, 462, 400, 40, P, 'argent', 'sable'));
    return { w: 520, h: 512, pad: 8, art: out.join('') };
  },
};
const PIH = Math.PI / 2;
function ringPoint(poly, t) {
  const seg = poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; });
  let d = t * seg.reduce((a, s) => a + s[2], 0);
  for (const [p, q, l] of seg) { if (d <= l) return [p[0] + ((q[0] - p[0]) * d) / (l || 1), p[1] + ((q[1] - p[1]) * d) / (l || 1)]; d -= l; }
  return poly[0];
}
/** A curved ribbon with folded ends and lettering. */
function scroll(label, x, y, w, h, P, t, ink) {
  const k = w / 2, bow = h * 0.42, relief = P.styleId === 'relief', edgeC = relief ? 'none' : P.outer, fill = P.fill(t, 'ordinary');
  const top = `M${x - k * 0.8} ${y - h / 2}Q${x} ${y - h / 2 + bow * 2} ${x + k * 0.8} ${y - h / 2}`;
  const face = `${top}V${y + h / 2}Q${x} ${y + h / 2 + bow * 2} ${x - k * 0.8} ${y + h / 2}Z`;
  const tail = [-1, 1].map((s) => { const X = (v) => x + s * v; return `<path d="M${X(k * 0.66)} ${y - h * 0.1}L${X(k)} ${y - h * 0.42}L${X(k * 0.91)} ${y + h * 0.1}L${X(k)} ${y + h * 0.6}L${X(k * 0.66)} ${y + h * 0.82}Z" fill="${relief ? '#777' : fill}" stroke="${edgeC}" stroke-width="2"/><path d="M${X(k * 0.8)} ${y + h / 2}L${X(k * 0.66)} ${y + h * 0.82}V${y + h * 0.5}Z" fill="${relief ? '#555' : P.shade(t)}" stroke="${edgeC}" stroke-width="1.4"/>`; }).join('');
  const size = h * 0.68, base = y + size * 0.32, id = P.def(`scroll${P.defs.size}`, (i) => `<path id="${i}" d="M${x - k * 0.8} ${base}Q${x} ${base + bow * 2} ${x + k * 0.8} ${base}"/>`).slice(4, -1);
  const max = k * 1.44, est = label.length * size * 0.54, z = est > max ? (size * max) / est : size;
  const tin = relief ? '#8a8a8a' : P.styleId === 'metal' ? '#00aa00' : P.style.two || P.style.hatch ? '#17171b' : P.styleId === 'neon' ? P.palette[t] : P.base(TINCTURES[ink].cls === 'colour' ? ink : 'sable');
  return `${tail}<path d="${face}" fill="${fill}" stroke="${edgeC}" stroke-width="2" stroke-linejoin="round"/><text font-family="${FONT}" font-weight="600" font-size="${f(z)}" fill="${tin}" text-anchor="middle"><textPath href="${id}" startOffset="50%">${esc(label)}</textPath></text>`;
}

/** The outline a design uses for a form, unless one is asked for by id. */
export function pickShape(form, design, { shape } = {}) {
  const set = SHAPES[form], r = new Rng(design.seed).fork(`shape/${form === 'arms' ? 'shield' : form}`);
  return set[shape] ?? set[r.weighted(Object.values(set).map((s) => [s.weight, s.id]))];
}
export function pickLook(design, { style, palette } = {}) {
  const r = new Rng(design.seed).fork('look');
  const s = r.weighted([[6, 'crafted'], [2, 'flat'], [2, 'enamel'], [1.2, 'glass'], [1.6, 'parchment'], [1.2, 'embroidered'], [0.6, 'neon'], [0.8, 'ink'], [0.6, 'hatched']]);
  const p = r.weighted([[4, 'classic'], [2, 'manuscript'], [2, 'vivid'], [1.6, 'nordic'], [1.4, 'ember'], [1.4, 'verdigris'], [1.4, 'dusk'], [1.4, 'meadow'], [1, 'noir']]);
  return { style: STYLES[style] ? style : s, palette: PALETTES[palette] ? palette : p };
}

let serial = 0;
/**
 * Render a design as a standalone SVG string.
 * `face` drops outer furniture and shading so the art can skin a 3D model;
 * `pass` ("relief" or "metal") renders the matching material map instead.
 */
export function render(design, { form = 'shield', style, palette, shape, face = false, pass, width, idPrefix } = {}) {
  if (!FORM[form]) throw new Error(`Unknown form "${form}". Use one of: ${Object.keys(FORM).join(', ')}.`);
  const S = pickShape(form, design, { shape }), look = pickLook(design, { style, palette }), pal = PALETTES[look.palette];
  const colours = tincturesOf(design.coat).filter((t) => TINCTURES[t].cls === 'colour' && t !== 'sable');
  const wax = mix(pal[colours[0] ?? 'gules'], '#5a1010', 0.12);
  const P = new Paint(idPrefix ?? `k${(serial = (serial + 1) % 1e6).toString(36)}`, pass ?? (form === 'seal' ? 'wax' : look.style), pal, form === 'icon' || form === 'badge' ? 1.05 : 1, wax);
  const out = FORM[form](design, S, P, { face }, new Rng(design.seed).fork(`form/${form}`));
  const pad = face ? 0 : out.pad, l = (out.l ?? 0) * (face && form !== 'badge' ? 0 : 1) + pad, r = (out.rr ?? 0) * (face && form !== 'badge' ? 0 : 1) + pad, t = (out.t ?? 0) * (face && form !== 'badge' ? 0 : 1) + pad, b = (out.b ?? 0) + pad;
  const W = out.w + l + r, H = out.h + t + b;
  const size = width ? ` width="${Math.round(width)}" height="${Math.round((width * H) / W)}"` : '';
  const title = pass ? '' : `<title>${esc(design.name)}</title><desc>${esc(design.blazon)}</desc>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-l)} ${f(-t)} ${f(W)} ${f(H)}"${size}>${title}<defs>${P.defsMarkup}</defs>${out.art}</svg>`;
}
