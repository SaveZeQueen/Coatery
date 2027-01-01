// Syntax tree -> SVG, for every form a coat can take.
import { PIXEL_OUTLINES } from './pixel.js';
import { Rng } from './rng.js';
import { PALETTES, TINCTURES, SOLIDS, deltaE, mix, solidOf, lightness } from './tinctures.js';
import { CHARGES } from './charges.js';
import { SHAPES } from './shapes.js';
import { fit, toPath, clip, move, bbox, spline, limb, wind } from './geom.js';
import { region, fieldPieces, ordinary, peripheral, scatter } from './field.js';
import { emblem, tincturesOf, fieldTinctures, lawful } from './grammar.js';
import { editionOf } from './draw.js';
import { Paint, STYLES, ROLES } from './styles.js';
import { fontOf } from './fonts.js';
import {
  MANTLES,
  HELMS,
  CROWNS,
  FLANKS,
  RIBBONS,
  BACKDROPS,
  FRAMES,
  STANDS,
  WAX,
  BORDERS,
  mantling,
  crown,
  flank,
  ribbon,
  backdrop,
  frame,
  stand,
  border,
  wax as pour,
} from './ornament.js';

const PI = Math.PI;
/** Round to two decimals, to keep files small. */
const f = (n) => Math.round(n * 100) / 100;
/** Make text safe inside SVG. */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Is this a plain colour rather than a tincture? */
const isHex = (t) => typeof t === 'string' && t[0] === '#';
/** The two tinctures of a divided field, the other way round. */
const swap = (t) => (t.length === 2 ? [t[1], t[0]] : t);

// ---- One coat inside one outline ----
/** `K` prefixes the element keys, so quarters can be told apart. */
export function drawCoat(coat, poly, P, K = '') {
  const d = toPath([poly]);
  const url = P.def(`c${P.count++}`, (id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  return `<g clip-path="${url}">${coat.type === 'simple' ? simple(coat, poly, P, K) : marshalled(coat, poly, P, K)}</g>`;
}

/** Several coats on one shield, side by side or quartered. */
function marshalled(coat, poly, P, K) {
  const R = region(poly);
  const a = [R.cx, R.y - 9];
  const b = [R.cx, R.y + R.h + 9];
  const c = [R.x - 9, R.cy];
  const e = [R.x + R.w + 9, R.cy];
  const ink = P.styleId === 'relief' ? '#777' : P.pass ? '#009a00' : P.outer;
  const L = clip(poly, a, b);
  const Rt = clip(poly, b, a);
  const rule = `<path d="M${a}L${b}${coat.type === 'quarterly' ? `M${c}L${e}` : ''}" stroke="${ink}" stroke-width="${1.2 * P.u}" fill="none"/>`;
  if (coat.type === 'impaled')
    return drawCoat(coat.parts[0], L, P, `${K}p0.`) + drawCoat(coat.parts[1], Rt, P, `${K}p1.`) + rule;
  const [p, q] = coat.parts;
  let out =
    drawCoat(p, clip(L, e, c), P, `${K}p0.`) +
    drawCoat(q, clip(Rt, e, c), P, `${K}p1.`) +
    drawCoat(q, clip(L, c, e), P, `${K}p1.`) +
    drawCoat(p, clip(Rt, c, e), P, `${K}p0.`) +
    rule;
  if (coat.over) {
    const s = R.S * 0.0017;
    const inner = move(SHAPES.shield.heater.poly, R.cx - 100 * s, R.cy - 116 * s, s);
    const id = toPath([inner]);
    out +=
      `<path d="${id}" fill="none" stroke="${ink}" stroke-width="${3 * P.u}"/>` +
      drawCoat(coat.over, inner, P, `${K}over.`);
  }
  return out;
}

/** One coat: field, band, charges and edges, back to front. */
function simple(coat, poly, P, K) {
  const R = region(poly);
  const out = [];
  const field = coat.field;
  const whole = toPath([poly]);
  // Edges first: they decide how much room is left for everything else.
  const edges = coat.edges.map((e) => [e, peripheral(e, R)]);
  let rest = poly;
  let margin = 0;
  for (const [, g] of edges) {
    margin = Math.max(margin, g.margin);
    if (g.rest !== poly) rest = g.rest;
  }
  const Q = rest === poly ? R : region(rest);

  const paintField = (F, keyed) => {
    const T = fieldTinctures(F);
    const t = (i) => (keyed ? P.over(`${K}field.${i}`, T[i]) : T[i]);
    const base = `<path d="${whole}" fill="${P.fill(t(0))}"${keyed ? P.tag(`${K}field.0`) : ''}/>`;
    return (
      base +
      fieldPieces(F, R)
        .map(
          ([polys, i]) =>
            `<path d="${toPath(polys.map((p) => wind(p)))}" fill="${P.fill(t(i), 'piece')}"${F.kind === 'masoned' ? '' : P.stroke(t(i))}${keyed ? P.tag(`${K}field.${i}`) : ''}/>`,
        )
        .join('')
    );
  };
  out.push(paintField(field, true));
  /**
   * Draw inside a mask with the field's own colours swapped. `ink` turns each
   * tincture into the colour to use, for lines and marks that lie on the shape.
   */
  const cc = (shape, ink) => {
    const mask = P.def(
      `m${P.count++}`,
      (id) =>
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(R.x)}" y="${f(R.y)}" width="${f(R.w)}" height="${f(R.h)}"><g fill="#fff">${shape}</g></mask>`,
    );
    const F = { ...field, t: swap(field.t ?? []) };
    if (!ink) return `<g mask="${mask}" pointer-events="none">${paintField(F)}</g>`;
    const T = fieldTinctures(F);
    const areas = fieldPieces(F, R).map(
      ([polys, i]) => `<path d="${toPath(polys.map((p) => wind(p)))}" fill="${ink(T[i])}"/>`,
    );
    return `<g mask="${mask}" pointer-events="none"><path d="${whole}" fill="${ink(T[0])}"/>${areas.join('')}</g>`;
  };
  const canSwap = field.type === 'division' || field.type === 'variation';
  const place = (g, slots, bg, key) =>
    slots.length &&
    out.push(
      charges(g, slots, P, {
        bg,
        cc: canSwap ? cc : null,
        soft: canSwap && P.softIn(R),
        key: K + key,
        S: R.S,
      }),
    );

  if (field.type === 'semy') place({ charge: field.charge, t: field.ct }, scatter(Q), field.t, 'semy');
  const band = (item, geo, layer, key) => {
    const t = P.over(K + key, solid(item.t, field));
    if (geo.ring) {
      for (const [a, b] of geo.ring) {
        const ringMask = (a, b) =>
          P.def(
            `r${P.count++}`,
            (id) =>
              `<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(R.x)}" y="${f(R.y)}" width="${f(R.w)}" height="${f(R.h)}"><path d="${whole}" fill="none" stroke="#fff" stroke-width="${f(b * 2)}" stroke-linejoin="round"/>${a ? `<path d="${whole}" fill="none" stroke="#000" stroke-width="${f(a * 2)}" stroke-linejoin="round"/>` : ''}</mask>`,
          );
        const line = P.line(t);
        if (line)
          out.push(
            `<path d="${whole}" fill="${line.c}" mask="${ringMask(Math.max(0, a - line.w / 2), b + line.w / 2)}" pointer-events="none"/>`,
          );
        // An unfilled stroke carries the key, so clicks inside the ring pass through.
        out.push(
          `<path d="${whole}" fill="${P.fill(t, layer)}" mask="${ringMask(a, b)}" pointer-events="none"/>`,
        );
        if (P.pick)
          out.push(
            `<path d="${whole}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${f(b * 2)}" pointer-events="stroke"${P.tag(K + key)}/>`,
          );
      }
      return;
    }
    if (item.t === 'counterchanged' && canSwap && !isHex(t)) {
      const d = toPath(geo.polys.map((p) => wind(p)));
      out.push(
        P.styleId === 'relief'
          ? `<path d="${d}" fill="${P.fill('or', layer)}"/>`
          : `${swapped(P, cc, { soft: P.softIn(R), body: `<path d="${d}"/>`, strokes: pathOf(P.strokesFor(geo.polys.map((p) => wind(p)))) })}${P.pick ? `<path d="${d}" fill="#000" fill-opacity="0"${P.tag(K + key)}/>` : ''}`,
      );
    } else out.push(P.shape(K + key, geo.polys, t, { layer }));
  };
  if (coat.ordinary) {
    const o = coat.ordinary;
    const geo = ordinary(o, Q, margin);
    if (coat.charges) place(coat.charges, geo.around(coat.charges.n), field.t, 'charges');
    band(o, geo, 'ordinary', 'ordinary');
    if (o.on) place(o.on, geo.slots(o.on.n), o.t, 'on');
  } else if (coat.charges) place(coat.charges, fitted(coat.charges, Q, margin), field.t, 'charges');
  edges.forEach(([e, geo], i) => {
    band(e, geo, 'edge', `edge.${i}`);
    if (e.on) place(e.on, geo.slots(e.on.n), e.t, `edge.${i}.on`);
  });
  return out.join('');
}
/** A path for a mask, or nothing if there is nothing to draw. */
const pathOf = (d) => (d ? `<path d="${d}"/>` : '');
/**
 * A shape in the field's colours swapped over. Every line, highlight and inner
 * mark is drawn in the shade that suits the colour under it, so none of them is
 * lost where the shape turns dark. `k` is the scale the shape is drawn at.
 */
function swapped(P, cc, { body, strokes = '', detail = '', accent = '', k = 1, soft = P.softly }) {
  const l = P.line('sable');
  const lined = (w, what = body) =>
    `<g fill="none" stroke="#fff" stroke-width="${f(w / k)}" stroke-linejoin="round">${what}</g>`;
  // The outline goes underneath, so the edges of overlapping parts stay hidden.
  const under = l ? cc(lined(l.w), (t) => P.line(t).c) : '';
  const plain = P.two || P.style.hatch;
  const over = [
    cc(body),
    strokes && cc(strokes, (t) => P.scratch(t)),
    accent && !plain && cc(accent, (t) => mix(P.base(t), P.rim(t) ? '#ffffff' : '#14121c', 0.22)),
    detail && cc(detail, (t) => P.shade(t)),
  ]
    .filter(Boolean)
    .join('');
  return under + (soft ? `<g${soft}>${over}</g>` : over);
}
/** A single tincture to stand in for "counterchanged". */
const solid = (t, field) => (t === 'counterchanged' ? [field.t].flat().at(-1) : t);

/** Beasts much longer than they are tall, and their height for a width of 1. */
const LONG = { 'lion-passant': 0.7, 'lion-passant-guardant': 0.7 };
/** Places for a group of charges, as large as the outline allows. */
function fitted(g, Q, margin) {
  const flat = LONG[g.charge];
  if (flat && g.arrange === 'in pale' && g.n > 1) {
    // Lay them out on a taller shield, where a long beast takes up a square.
    const tall = Q.poly.map(([x, y]) => [x, y / flat]);
    return fit(tall, g.n, g.arrange, margin + Q.S * 0.025).map(({ x, y, s }) => ({ x, y: y * flat, s }));
  }
  const slots = fit(Q.poly, g.n, g.arrange, margin + Q.S * 0.035);
  // A lone tall or wide charge may use more of the outline than a square would.
  const c = CHARGES[g.charge];
  return g.n === 1
    ? slots.map((s) => ({ ...s, s: s.s * Math.min(1.14, 100 / Math.max(c.w, c.h * 0.98)) }))
    : slots;
}

/** Repeated charges share one <path> definition through <use>. */
function charges(g, slots, P, { bg, cc, soft, key = 'charge', S = 200 } = {}) {
  const c = CHARGES[g.charge];
  const id = (k, d) => P.def(`${k}-${c.id}`, (i) => `<path id="${i}" d="${d}"/>`).slice(4, -1);
  const N = P.nudge?.[key];
  if (N) {
    const mx = slots.reduce((a, s) => a + s.x, 0) / slots.length;
    const my = slots.reduce((a, s) => a + s.y, 0) / slots.length;
    const k = N.s ?? 1;
    const r = ((N.r ?? 0) * PI) / 180;
    slots = slots.map((s) => ({
      ...s,
      x: mx + (s.x - mx) * k + (N.x ?? 0) * S,
      y: my + (s.y - my) * k + (N.y ?? 0) * S,
      s: s.s * k,
      r,
    }));
  }
  const main = id('d', c.d);
  // Small pixel art symbols read better without their inner marks.
  const det = c.detail && !(P.cell && slots[0].s < 15 * P.cell) && id('x', c.detail);
  const acc = c.accent && id('a', c.accent);
  const at = (s, dx = 0, dy = 0) =>
    `transform="translate(${f(s.x + dx)} ${f(s.y + dy)})${s.r || g.r ? ` rotate(${f(((s.r ?? 0) * 180) / PI + (g.r ?? 0))})` : ''} scale(${g.flip ? '-' : ''}${f(s.s / 100)} ${f(s.s / 100)})"`;
  const use = (href, attrs = () => '') =>
    slots.map((s, i) => `<use href="${href}" ${at(s)}${attrs(i)}/>`).join('');
  const out = [];
  const k = slots[0].s / 100;
  const relief = P.styleId === 'relief';
  if (P.style.shadow && !P.pass)
    out.push(
      `<g fill="#000" fill-opacity="${P.style.shadow}" pointer-events="none">${slots.map((s) => `<use href="${main}" ${at(s, 1.4 * P.u, 2 * P.u)}/>`).join('')}</g>`,
    );
  const own = (i) => P.over(`${key}.${i}`, null);
  const any = slots.some((_, i) => own(i));
  if (g.t === 'counterchanged' && cc && !any) {
    // Claws, beaks and the like are swapped along with the rest.
    const whole = use(main) + (acc ? use(acc) : '');
    const marks = P.style.lines && P.chargeStrokes(c, k);
    if (relief) out.push(`<g fill="${P.fill('or', 'charge')}">${whole}</g>`);
    else
      out.push(
        swapped(P, cc, {
          soft,
          body: whole,
          strokes: marks ? use(id(`h-${f(k)}`, marks)) : '',
          detail: det ? use(det) : '',
          accent: acc ? use(acc) : '',
          k,
        }),
      );
    if (P.pick) out.push(`<g fill="#000" fill-opacity="0">${use(main, (i) => P.tag(`${key}.${i}`, S))}</g>`);
    if (relief && det) out.push(`<g fill="${P.shade('or')}">${use(det)}</g>`);
    return out.join('');
  }
  const t0 = g.t === 'counterchanged' ? 'argent' : g.t;
  const t = (i) => own(i) ?? t0;
  // A dark symbol on a partly dark field needs a pale outline to stand clear of it.
  const darkly = [bg].flat().some((q) => q && q !== 'counterchanged' && P.rim(q));
  const body = [];
  body.push(
    use(
      main,
      (i) => ` fill="${P.fill(t(i), 'charge', k)}"${P.stroke(t(i), k, darkly)}${P.tag(`${key}.${i}`, S)}`,
    ),
  );
  if (P.style.lines) {
    const h = P.chargeStrokes(c, k);
    if (h)
      body.push(
        `<g pointer-events="none">${use(P.def(`h-${c.id}-${f(k)}`, (i) => `<path id="${i}" d="${h}"/>`).slice(4, -1), (i) => ` fill="${P.scratch(t(i))}"`)}</g>`,
      );
  }
  if (det) body.push(`<g pointer-events="none">${use(det, (i) => ` fill="${P.shade(t(i))}"`)}</g>`);
  if (acc) {
    const bgs = [bg, t0]
      .flat()
      .filter((q) => q && q !== 'counterchanged')
      .map((q) => (isHex(q) || ROLES[q] ? q : solidOf(q)));
    const a =
      ['gules', 'or', 'azure', 'argent'].find(
        (q) => !bgs.includes(q) && deltaE(P.palette[q], P.palette[t0] ?? t0) > 30,
      ) ?? 'gules';
    const paint = (i) => {
      const q = P.over(`${key}.${i}.a`, null);
      return q
        ? P.fill(q, 'accent', k)
        : relief
          ? P.fill(t0, 'accent')
          : P.styleId === 'wax' || P.style.hatch || P.two
            ? P.shade(t(i))
            : P.fill(a, 'charge', k);
    };
    body.push(
      use(
        acc,
        (i) =>
          ` fill="${paint(i)}"${P.style.soft || P.style.lines ? P.stroke(a, k * 2) : ''}${P.tag(`${key}.${i}.a`)}`,
      ),
    );
  }
  out.push(P.softly ? `<g${P.softly}>${body.join('')}</g>` : body.join(''));
  return out.join('');
}

/** Extra symbols and words the user has laid on top, in shield-size units. */
function layers(D, poly, P) {
  const list = D.layers ?? [];
  if (!list.length) return '';
  const R = region(poly);
  const d = toPath([poly]);
  const url = P.def(`c${P.count++}`, (id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  const art = list
    .filter((l) => !l.hidden)
    .map((l) => {
      const x = R.cx + l.x * R.S;
      const y = R.y + R.h / 2 + l.y * R.S;
      const s = l.s * R.S;
      const key = `layer.${l.id}`;
      if (l.kind !== 'text')
        return CHARGES[l.charge]
          ? charges({ charge: l.charge, t: l.t, r: l.r, flip: l.flip }, [{ x, y, s }], P, {
              bg: 'sable',
              key,
              S: R.S,
            })
          : '';
      const F = fontOf(l.font || P.fontId);
      const t = P.over(`${key}.0`, l.t);
      const attrs = `font-family="${esc(family(F))}" font-weight="${F.weight}" font-size="${f(s * 0.5)}" text-anchor="middle" transform="translate(${f(x)} ${f(y + s * 0.17)}) rotate(${l.r ?? 0} 0 ${f(-s * 0.17)})"`;
      return `<g${P.softly}><text ${attrs} fill="${P.fill(t, 'charge')}"${P.stroke(t)}${P.tag(`${key}.0`, R.S)}>${esc(l.text)}</text></g>`;
    })
    .join('');
  return `<g clip-path="${url}">${art}</g>`;
}
/** The font names for a text element. */
const family = (F) => `'${F.family.replace(/['"\\]/g, '')}', 'Palatino Linotype', Georgia, serif`;
/** The coat and its extra layers, inside an outline. */
const armsIn = (D, poly, P) => drawCoat(D.coat, poly, P) + layers(D, poly, P);

// ---- Shared furniture ----
/** Finished outline: art, overlays and border. */
function body(art, shape, P, { face, border = 3 } = {}) {
  const clipUrl = P.def(`b${P.count++}`, (id) => `<clipPath id="${id}"><path d="${shape.d}"/></clipPath>`);
  return `<g clip-path="${clipUrl}">${art}${P.finish(shape.d, face, shape.poly)}</g>${(face && !P.style.contour) || P.pass || !border ? '' : `<path d="${shape.d}" fill="none" stroke="${P.outer}" stroke-width="${f(border * P.u * Math.max(0.5, P.tune.line))}" stroke-linejoin="round" pointer-events="none"/>`}`;
}
/** An outline moved and scaled. */
const scaled = (shape, s, dx = 0, dy = 0) => {
  const poly = move(shape.poly, dx, dy, s);
  return { ...shape, poly, d: toPath([poly]) };
};
/** The best tincture from the coat's own colours to set against `bgs`. */
function onto(coat, bgs, P) {
  const all = [...tincturesOf(coat), 'argent', 'or', 'sable', ...SOLIDS];
  return (
    all.find(
      (t) =>
        !bgs.includes(t) &&
        lawful(t, bgs) &&
        bgs.every((b) => deltaE(P.palette[t], P.palette[solidOf(b)]) > 28),
    ) ?? 'argent'
  );
}
/** A coat reduced to a field and one large symbol. */
export function distil(coat, P, plain = false) {
  const id = emblem(coat);
  let main = coat;
  while (main.type !== 'simple') main = main.over ?? main.parts[0];
  if (!id) return main;
  let field = main.field;
  if (plain || field.type === 'semy') field = { type: 'plain', t: solidOf(fieldTinctures(field)[0]) };
  const bgs = fieldTinctures(field);
  const c = main.charges;
  const t =
    c && c.charge === id && !(plain && c.t === 'counterchanged') ? c.t : onto(coat, bgs.map(solidOf), P);
  return {
    type: 'simple',
    field,
    ordinary: null,
    charges: { n: 1, charge: id, t: plain && !lawful(t, bgs) ? onto(coat, bgs, P) : t },
    edges: [],
  };
}
/** The main colour and the main metal of a coat. Either may be missing. */
const liveryOf = (coat) => {
  const all = tincturesOf(coat);
  return [
    all.find((t) => TINCTURES[t].cls === 'colour') ?? 'sable',
    all.find((t) => TINCTURES[t].cls === 'metal'),
  ];
};
/** The two livery tinctures, choosing a second one if the coat has none. */
const livery = (coat, P) => {
  const [a, b] = liveryOf(coat);
  return [a, b ?? onto(coat, [a], P)];
};

/** Paint ornament pieces, resolving their roles and moving them into place. */
function pieces(list, P, roles, dx = 0, dy = 0, s = 1, ext) {
  return list
    .map((q) => {
      const t = roles[q.t] ?? q.t;
      const go = (ps) => (dx || dy || s !== 1 ? ps.map((p) => move(p, dx, dy, s)) : ps);
      if (q.ring) {
        const [poly] = go([q.ring[0]]);
        const w = q.ring[1] * 2 * s;
        const d = toPath([poly]);
        const c = P.over(q.key, t);
        const l = P.line(c);
        if (ext) grow(ext, poly, w / 2);
        const art = `${l ? `<path d="${d}" fill="none" stroke="${l.c}" stroke-width="${f(w + l.w)}" stroke-linejoin="round"/>` : ''}<path d="${d}" fill="none" stroke="${P.fill(c, 'piece')}" stroke-width="${f(w)}" stroke-linejoin="round"${P.tag(q.key)}/>`;
        return P.softly ? `<g${P.softly}>${art}</g>` : art;
      }
      const polys = go(q.polys);
      if (ext) for (const p of polys) grow(ext, p);
      return P.shape(q.key, polys, t, { layer: q.layer, veins: go(q.veins ?? []), raw: q.raw });
    })
    .join('');
}
/** Stretch the bounds e = [left, top, right, bottom] to hold a polygon. */
const grow = (e, p, m = 0) => {
  for (const [x, y] of p) {
    e[0] = Math.min(e[0], x - m);
    e[1] = Math.min(e[1], y - m);
    e[2] = Math.max(e[2], x + m);
    e[3] = Math.max(e[3], y + m);
  }
};
/** In pixel art, letters only a few dots tall would just be specks. */
const unreadable = (z, P) => P.cell && z < 9 * P.cell;
/** Lettering along a path, shrunk until it fits `room`. */
function lettering(label, track, size, room, P, key, bg, { spread, caps, up = 0.32 } = {}) {
  const F = P.font;
  const text = caps || F.caps ? label.toUpperCase() : label;
  const wide = text.length * size * F.wide * (caps && !F.caps ? 1.22 : 1);
  const z = wide > room ? (size * room) / wide : size;
  if (unreadable(z, P)) return '';
  const c =
    P.over(key, null) ??
    (P.styleId === 'relief'
      ? '#b4b4b4'
      : P.styleId === 'metal'
        ? '#00aa00'
        : P.palette.lettering ||
          (P.two
            ? P.shade(bg)
            : lightness(P.base(bg)) > 52
              ? mix(P.palette.sable, '#000000', 0.2)
              : P.styleId === 'emboss'
                ? '#6d624a'
                : '#fbf6e8'));
  const id = P.def(`t${P.count++}`, (i) => `<path id="${i}" d="${track(z * up)}"/>`).slice(4, -1);
  return `<text font-family="${esc(family(F))}" font-weight="${F.weight}" font-size="${f(z)}" fill="${c}" text-anchor="middle"${spread ? ` letter-spacing="${f(z * spread)}"` : ''}${P.tag(key)}><textPath href="${id}" startOffset="50%">${esc(text)}</textPath></text>`;
}
/** A ribbon with words on it. */
function scroll(label, kind, x, y, w, h, bow, P, key, ext) {
  const R = ribbon(kind, x, y, w, h, bow, key);
  return (
    pieces(R.pieces, P, {}, 0, 0, 1, ext) +
    (label ? lettering(label, R.track, h * 0.66, R.room, P, `${key}.text`, P.over(`${key}.f`, 'ribbon')) : '')
  );
}

/** Settle every "auto" part from the seed, so a design always dresses alike. */
export function pickParts(design, parts = {}) {
  const r = new Rng(design.seed).fork('dress');
  const out = {};
  const choose = (k, table, bend = {}) => {
    const auto = r.fork(k).weighted(Object.entries(table).map(([id, v]) => [bend[id] ?? v.weight ?? 1, id]));
    out[k] = table[parts[k]] ? parts[k] : auto;
  };
  const has = emblem(design.coat);
  const beasts = Object.values(CHARGES)
    .filter((c) => c.beast && c.stands)
    .map((c) => c.id);
  choose('mantle', { ...MANTLES, none: { weight: 0.2 } });
  choose('helm', { ...HELMS, none: { weight: 0.6 } });
  choose('crown', CROWNS, out.helm === 'none' ? { torse: 0.4, coronet: 3, royal: 3 } : {});
  choose('flank', FLANKS);
  choose('backdrop', BACKDROPS);
  choose('frame', FRAMES);
  choose('ribbon', RIBBONS);
  const sup = r.fork('supporters').chance(0.5)
    ? beasts.includes(has)
      ? has
      : r
          .fork('beast')
          .weighted(
            beasts
              .filter((b) => CHARGES[b].since <= editionOf(design.seed))
              .map((b) => [CHARGES[b].weight, b]),
          )
    : 'none';
  out.supporters = parts.supporters === 'none' || CHARGES[parts.supporters] ? parts.supporters : sup;
  choose('stand', STANDS, out.supporters === 'none' ? { none: 40 } : {});
  out.crest =
    parts.crest === 'none' || CHARGES[parts.crest]
      ? parts.crest
      : out.crown === 'royal' && !parts.crest
        ? 'none'
        : (has ?? 'lion');
  out.top = ['on', 'off'].includes(parts.top) ? parts.top : r.fork('top').chance(0.3) ? 'on' : 'off';
  out.border = BORDERS[parts.border] ? parts.border : 'none';
  out.wax = WAX[parts.wax]
    ? parts.wax
    : r.fork('wax').weighted(Object.entries(WAX).map(([k, v]) => [v.weight, k]));
  out.flow = Math.max(0, Math.min(2, Number(parts.flow ?? 1) || 0));
  out.pour = Math.trunc(Number(parts.pour)) || '';
  out.layout = parts.layout ?? '';
  return out;
}
/** Layouts a user can ask for; without one the seed decides. */
export const LAYOUTS = {
  flag: {
    arms: 'Full coat',
    nordic: 'Nordic cross',
    tricolour: 'Tricolour',
    canton: 'Canton',
    hoist: 'Hoist triangle',
    disc: 'Disc',
    shield: 'Shield on stripes',
  },
  banner: { arms: 'Full coat', shield: 'Shield on cloth', panel: 'Panel and stripes' },
  badge: { classic: 'Rim', laurel: 'Laurel', wings: 'Wings', club: 'Lettered ring' },
  icon: { plain: 'Plain', framed: 'Framed', split: 'Split light' },
  token: { emblem: 'Emblem', arms: 'Full coat' },
  seal: { arms: 'Shield', emblem: 'Emblem' },
};

// ---- Forms ----
const FORM = {
  shield(D, S, P, o) {
    const ext = [0, 0, S.w, S.h];
    const [col, met] = livery(D.coat, P);
    const c = [S.w / 2, S.h / 2];
    const kind = FRAMES[o.asked.frame] ? o.parts.frame : 'none';
    const rim = pieces(frame(kind, move(S.poly, -c[0], -c[1])), P, { col, met }, ...c, 1, ext);
    return {
      w: S.w,
      h: S.h,
      pad: 10,
      l: -ext[0],
      t: -ext[1],
      rr: ext[2] - S.w,
      b: ext[3] - S.h,
      keep: true,
      art: rim + body(armsIn(D, S.poly, P), S, P, o),
    };
  },

  flag(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P);
    const has = emblem(D.coat);
    const ox = S.id === 'pennon' ? 0.3 : 0.5;
    const auto = r.weighted([
      [5, 'arms'],
      [has ? 1.6 : 0, 'nordic'],
      [has ? 1.6 : 0, 'tricolour'],
      [has ? 1.4 : 0, 'canton'],
      [has ? 1.4 : 0, 'hoist'],
      [has ? 1.3 : 0, 'disc'],
      [1.2, 'shield'],
    ]);
    const asked = o.parts.layout;
    const layout =
      LAYOUTS.flag[asked] && (has || ['arms', 'shield'].includes(asked))
        ? asked
        : D.layers?.length
          ? 'arms'
          : auto;
    let n = 0;
    const bar = (x, y, w, h, t) =>
      P.shape(
        `cloth.${n++}`,
        [
          [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
          ],
        ],
        t,
        { layer: 'piece' },
      );
    const { w, h } = S;
    const third =
      onto(D.coat, [met], P) === col
        ? (tincturesOf(D.coat).find((t) => t !== col && t !== met) ?? (col === 'gules' ? 'azure' : 'gules'))
        : onto(D.coat, [met], P);
    const sym = (x, y, s, t, bg) => charges({ charge: has, t }, [{ x, y, s }], P, { bg, key: 'emblem' });
    let art;
    if (layout === 'arms') art = armsIn(D, S.poly, P);
    else if (layout === 'shield') {
      const Sh = pickShape('shield', D, {});
      const k = 0.62;
      const sh = scaled(Sh, k, w * ox - 100 * k, h / 2 - 118 * k);
      art =
        bar(0, 0, w, h, met) +
        bar(0, 0, w, h * 0.12, col) +
        bar(0, h * 0.88, w, h * 0.12, col) +
        armsIn(D, sh.poly, P) +
        `<path d="${sh.d}" fill="none" stroke="${P.styleId === 'relief' ? '#888' : P.outer}" stroke-width="2.4"/>`;
    } else if (layout === 'nordic')
      art =
        bar(0, 0, w, h, col) +
        bar(w * 0.27, 0, h * 0.24, h, met) +
        bar(0, h * 0.38, w, h * 0.24, met) +
        bar(w * 0.27 + h * 0.06, 0, h * 0.12, h, third) +
        bar(0, h * 0.44, w, h * 0.12, third) +
        sym((w * 0.27) / 2 + 2, h * 0.19, h * 0.26, met, col);
    else if (layout === 'tricolour')
      art = r.chance(0.5)
        ? bar(0, 0, w, h, met) +
          bar(0, 0, w, h * 0.27, col) +
          bar(0, h * 0.73, w, h * 0.27, third) +
          sym(w * ox, h / 2, h * 0.38, col, met)
        : bar(0, 0, w, h, met) +
          bar(0, 0, w * 0.3, h, col) +
          bar(w * 0.7, 0, w * 0.3, h, third) +
          sym(w * 0.5, h / 2, h * 0.5, col, met);
    else if (layout === 'canton')
      art =
        bar(0, 0, w, h, met) +
        [0, 2, 4, 6].map((i) => bar(0, (i * h) / 7, w, h / 7, third)).join('') +
        bar(0, 0, w * 0.42, (h * 4) / 7, col) +
        sym(w * 0.21, (h * 2) / 7, h * 0.46, met, col);
    else if (layout === 'hoist')
      art =
        bar(0, 0, w, h / 2, met) +
        bar(0, h / 2, w, h / 2, third) +
        P.shape(
          'hoist',
          [
            [
              [0, 0],
              [h * 0.88, h / 2],
              [0, h],
            ],
          ],
          col,
        ) +
        sym(h * 0.29, h / 2, h * 0.38, met, col);
    else
      art =
        bar(0, 0, w, h, col) +
        P.shape(
          'disc',
          [
            Array.from({ length: 60 }, (_, i) => [
              w * (ox - 0.06) + h * 0.34 * Math.cos((i * PI) / 30),
              h / 2 + h * 0.34 * Math.sin((i * PI) / 30),
            ]),
          ],
          met,
        ) +
        sym(w * (ox - 0.06), h / 2, h * 0.46, col, met);
    const pole = o.face
      ? ''
      : P.shape(
          'pole',
          [
            [
              [-11, -20],
              [-3, -20],
              [-3, h + 90],
              [-11, h + 90],
            ],
          ],
          'wood',
          { layer: 'piece' },
        ) +
        P.shape(
          'finial',
          [
            [
              [-7, -44],
              [0, -30],
              [-7, -18],
              [-14, -30],
            ],
          ],
          'or',
        );
    return {
      w,
      h,
      pad: 14,
      l: 16,
      t: 48,
      b: o.face ? 0 : 90,
      art: pole + body(art, S, P, { ...o, border: 2 }),
    };
  },

  banner(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P);
    const { w, h } = S;
    const has = emblem(D.coat);
    const auto = r.weighted([
      [4, 'arms'],
      [3, 'shield'],
      [has ? 3 : 0, 'panel'],
    ]);
    const layout = LAYOUTS.banner[o.parts.layout]
      ? o.parts.layout
      : D.layers?.length && auto === 'panel'
        ? 'arms'
        : auto;
    const T = P.over('trim', met);
    const trim = `<path d="${S.d}" fill="none" stroke="${P.fill(T, 'edge')}" stroke-width="${layout === 'arms' ? 14 : 20}"${P.tag('trim')}/>${layout === 'arms' ? '' : `<path d="${S.d}" fill="none" stroke="${P.fill(col, 'field')}" stroke-width="8" pointer-events="none"/>`}`;
    let n = 0;
    let art;
    const box = (x, y, a, b, t, layer = 'piece') =>
      P.shape(
        `cloth.${n++}`,
        [
          [
            [x, y],
            [x + a, y],
            [x + a, y + b],
            [x, y + b],
          ],
        ],
        t,
        { layer },
      );
    if (layout === 'shield') {
      const Sh = pickShape('shield', D, {});
      const k = 0.66;
      const sh = scaled(Sh, k, w / 2 - 100 * k, 42);
      art =
        box(0, 0, w, h, col, 'field') +
        (r.chance(0.5) ? box(w / 2, 0, w / 2, h, onto(D.coat, [met], P)) : '') +
        trim +
        `<path d="${sh.d}" fill="none" stroke="${P.fill(met, 'ordinary')}" stroke-width="7" stroke-linejoin="round"/>` +
        armsIn(D, sh.poly, P) +
        (has
          ? charges({ charge: has, t: met }, [{ x: w / 2, y: 238, s: 46 }], P, { bg: col, key: 'emblem' })
          : '');
    } else if (layout === 'panel') {
      const top = clip(S.poly, [w, h * 0.56], [0, h * 0.56]);
      art =
        box(0, 0, w, h, col, 'field') +
        [0, 2, 4].map((i) => box((i + 0.5) * (w / 6), h * 0.56, w / 6, h, met)).join('') +
        drawCoat(distil(D.coat, P), top, P) +
        layers(D, top, P) +
        box(0, h * 0.545, w, h * 0.03, met, 'ordinary') +
        trim;
    } else art = armsIn(D, S.poly, P) + trim;
    const gold = P.pass ? 'none' : P.base('or');
    const rod = o.face
      ? ''
      : `<path d="M${w / 2} -52L12 -10M${w / 2} -52L${w - 12} -10" stroke="${gold}" stroke-width="2.4" fill="none"/><circle cx="${w / 2}" cy="-53" r="5" fill="none" stroke="${gold}" stroke-width="3"/>${P.shape(
          'rod',
          [
            [
              [-18, -12],
              [w + 18, -12],
              [w + 18, -3],
              [-18, -3],
            ],
          ],
          'wood',
          { layer: 'piece' },
        )}${P.shape(
          'knobs',
          [-20, w + 20].map((x) =>
            Array.from({ length: 24 }, (_, i) => [
              x + 7.5 * Math.cos((i * PI) / 12),
              -7.5 + 7.5 * Math.sin((i * PI) / 12),
            ]),
          ),
          'or',
        )}`;
    return { w, h, pad: 14, l: 20, rr: 20, t: 50, art: rod + body(art, S, P, { ...o, border: 2 }) };
  },

  badge(D, S, P, o, r) {
    const coat = distil(D.coat, P);
    const [col, met] = livery(D.coat, P);
    const round = ['round', 'cog', 'scallop', 'octagon'].includes(S.id);
    const pips = r.chance(0.35) ? r.int(1, 5) : 0;
    const side = r.weighted([
      [2, 'classic'],
      [1.4, 'laurel'],
      [1.2, 'wings'],
      [round ? 1.6 : 0, 'club'],
    ]);
    const layout =
      LAYOUTS.badge[o.parts.layout] && (round || o.parts.layout !== 'club') ? o.parts.layout : side;
    const name = D.name.replace(/^The /, '');
    const bannered = r.chance(0.6) && layout !== 'club';
    const ext = [0, 0, 220, 220];
    const out = [];
    const R = { col, met };
    const both = (polys) => [...polys, ...polys.map((p) => p.map(([x, y]) => [220 - x, y]))];
    if (layout === 'laurel') {
      const leaves = Array.from({ length: 11 }, (_, i) => {
        const a = 1.8 + i * 0.19;
        const x = 110 + 121 * Math.cos(a);
        const y = 112 + 121 * Math.sin(a);
        return [1, -1].map((k) => [x, y, a + PI / 2 + k * 0.62]);
      }).flat();
      out.push(
        pieces(
          [
            {
              key: 'laurel.s',
              t: 'met',
              layer: 'piece',
              polys: both([
                limb(
                  Array.from({ length: 9 }, (_, i) => {
                    const a = 1.62 + i * 0.27;
                    return [110 + 121 * Math.cos(a), 112 + 121 * Math.sin(a), i > 7 ? 0 : 4];
                  }),
                ),
              ]),
            },
            {
              key: 'laurel.l',
              t: 'met',
              layer: 'ordinary',
              polys: both(
                leaves.map(([x, y, a]) =>
                  move(
                    spline([
                      [0, 0, 1],
                      [9, -6.6],
                      [25, 0, 1],
                      [9, 6.6],
                    ]),
                    x,
                    y,
                    1.05,
                    a,
                  ),
                ),
              ),
              veins: both(
                leaves.map(([x, y, a]) =>
                  move(
                    limb([
                      [2, 0, 0],
                      [11, 0, 1.6],
                      [21, 0, 0],
                    ]),
                    x,
                    y,
                    1.05,
                    a,
                  ),
                ),
              ),
            },
          ],
          P,
          R,
          0,
          0,
          1,
          ext,
        ),
      );
    }
    if (layout === 'wings')
      out.push(
        pieces(
          [0, 1].flatMap((row) => [
            {
              key: `wing.${row}`,
              t: 'met',
              layer: row ? 'ordinary' : 'piece',
              polys: both(
                Array.from({ length: row ? 5 : 7 }, (_, i) =>
                  move(
                    spline([
                      [0, -6, 1],
                      [50, -9],
                      [(row ? 82 : 116) - i * (row ? 7 : 9), 1, 1],
                      [50, 8],
                      [0, 6, 1],
                    ]),
                    46,
                    (row ? 70 : 70) + i * (row ? 13 : 13),
                    1,
                    PI + 0.72 - i * (row ? 0.2 : 0.17),
                  ),
                ),
              ),
              veins: both(
                Array.from({ length: row ? 5 : 7 }, (_, i) =>
                  move(
                    limb([
                      [40, 0, 0],
                      [66, 0, 1.6],
                      [(row ? 74 : 104) - i * 8, 0, 0],
                    ]),
                    46,
                    70 + i * 13,
                    1,
                    PI + 0.72 - i * (row ? 0.2 : 0.17),
                  ),
                ),
              ),
            },
          ]),
          P,
          R,
          0,
          0,
          1,
          ext,
        ),
      );
    const crowned = CROWNS[o.asked.crown]
      ? o.asked.crown
      : layout === 'club' && r.chance(0.6)
        ? 'coronet'
        : 'none';
    if (!['none', 'torse'].includes(crowned))
      out.push(pieces(crown(crowned), P, { ...R, third: col }, 110, bbox(S.poly).y + 1, 1.35, ext));
    const ring = (q, t, layer, key) => P.shape(key, [q.poly], t, { layer });
    if (layout === 'club') {
      const c = [110, 110];
      const key = scaled(S, 0.95, 5.5, 5.5);
      const inner = scaled(SHAPES.badge.round, 0.64, 110 * 0.36, 110 * 0.36);
      const arc = (q, up) => (dy) => {
        const k = up ? q - dy : q + dy;
        return up
          ? `M${c[0] - k} ${c[1]}A${k} ${k} 0 0 1 ${c[0] + k} ${c[1]}`
          : `M${c[0] - k} ${c[1]}A${k} ${k} 0 0 0 ${c[0] + k} ${c[1]}`;
      };
      out.push(
        ring(S, met, 'edge', 'rim'),
        ring(key, col, 'piece', 'band'),
        ring(scaled(SHAPES.badge.round, 0.68, 110 * 0.32, 110 * 0.32), met, 'edge', 'rim2'),
      );
      out.push(
        body(drawCoat(coat, inner.poly, P) + layers(D, inner.poly, P), inner, P, { ...o, border: 1.5 }),
      );
      const L = { up: 0.34, spread: 0.08, caps: true };
      const bg = P.over('band', col);
      out.push(
        lettering(name, arc(81, true), 19, 200, P, 'name.text', bg, L),
        lettering(D.motto, arc(83, false), 14, 190, P, 'motto.text', bg, L),
      );
      out.push(
        P.shape(
          'dots',
          [-1, 1].map((k) =>
            Array.from({ length: 16 }, (_, i) => [
              110 + k * 83 + 3.4 * Math.cos((i * PI) / 8),
              112 + 3.4 * Math.sin((i * PI) / 8),
            ]),
          ),
          met,
        ),
      );
    } else {
      const inner = scaled(S, 0.83, 110 * 0.17, 110 * 0.17);
      const key = scaled(S, 0.9, 11, 11);
      out.push(
        ring(S, met, 'edge', 'rim'),
        ring(key, col, 'piece', 'band'),
        ring(scaled(S, 0.86, 15.4, 15.4), met, 'edge', 'rim2'),
      );
      out.push(body(drawCoat(coat, inner.poly, P) + layers(D, inner.poly, P), inner, P, { ...o, border: 2 }));
    }
    if (pips && crowned === 'none') {
      ext[1] = -26;
      out.push(
        charges(
          { charge: 'mullet', t: met },
          Array.from({ length: pips }, (_, i) => ({
            x: 110 + (i - (pips - 1) / 2) * 21,
            y: -10 - 5 * Math.cos((i - (pips - 1) / 2) * 0.8),
            s: 18,
          })),
          P,
          { bg: 'sable', key: 'pips' },
        ),
      );
    }
    if (bannered) out.push(scroll(name, o.parts.ribbon, 110, 206, 250, 30, 12, P, 'ribbon', ext));
    return {
      w: 220,
      h: 220,
      pad: 8,
      l: -ext[0],
      rr: ext[2] - 220,
      t: -ext[1],
      b: ext[3] - 220,
      keep: true,
      art: out.join(''),
    };
  },

  icon(D, S, P, o, r) {
    const has = emblem(D.coat);
    const auto = r.weighted([
      [4, 'framed'],
      [2, 'split'],
      [3, 'plain'],
    ]);
    const layout = LAYOUTS.icon[o.parts.layout] ? o.parts.layout : auto;
    if (!has) return { w: 220, h: 220, pad: 6, art: body(armsIn(D, S.poly, P), S, P, o) };
    const base = distil(D.coat, P, true);
    const t = base.field.t;
    const g = base.charges;
    let art = P.shape('field.0', [S.poly], t, { layer: 'field', bare: true });
    if (layout === 'split' && !P.pass)
      art += `<path d="M110 0H220V220H110Z" fill="#000" fill-opacity=".13" pointer-events="none"/>`;
    if (layout === 'framed') {
      const k = scaled(S, 0.87, 14.3, 14.3);
      const c = P.over('rim', g.t);
      art += `<path d="${k.d}" fill="none" stroke="${P.fill(c, 'ordinary')}" stroke-width="4"${P.tag('rim')}/>`;
    }
    art +=
      charges(
        g,
        [
          {
            x: 110,
            y: S.id === 'ward' ? 104 : 110,
            s: S.id === 'diamond' ? 108 : layout === 'framed' ? 122 : 142,
          },
        ],
        P,
        { bg: t, key: 'charges' },
      ) + layers(D, S.poly, P);
    return { w: 220, h: 220, pad: 6, art: body(art, S, P, { ...o, border: 3 }) };
  },

  token(D, S, P, o) {
    const [col, met] = livery(D.coat, P);
    const tall = S.id === 'standee';
    const out = [];
    const c = [110, S.h / 2];
    const layout = LAYOUTS.token[o.parts.layout] ? o.parts.layout : 'emblem';
    const q = (k) => scaled(S, k, c[0] * (1 - k), c[1] * (1 - k));
    const coat = layout === 'arms' ? D.coat : distil(D.coat, P);
    out.push(
      P.shape('rim', [S.poly], met, { layer: 'edge' }),
      P.shape('band', [q(0.94).poly], col, { layer: 'piece' }),
    );
    if (!tall) {
      const poly = q(0.875).poly;
      const n = 24;
      out.push(
        P.shape(
          'studs',
          Array.from({ length: n }, (_, i) => {
            const [x, y] = ringPoint(poly, i / n);
            return Array.from({ length: 12 }, (_, j) => [
              x + 2.9 * Math.cos((j * PI) / 6),
              y + 2.9 * Math.sin((j * PI) / 6),
            ]);
          }),
          met,
          { layer: 'ordinary' },
        ),
      );
    }
    const inner = q(tall ? 0.88 : 0.8);
    out.push(
      P.shape('rim2', [q(tall ? 0.905 : 0.825).poly], met, { layer: 'edge' }),
      body(drawCoat(coat, inner.poly, P) + layers(D, inner.poly, P), inner, P, { ...o, border: 1.6 }),
    );
    if (tall) out.push(scroll(D.name.replace(/^The /, ''), 'plain', 110, 262, 176, 26, 6, P, 'ribbon'));
    return { w: S.w, h: S.h, pad: 8, art: out.join('') };
  },

  seal(D, S, P, o, r) {
    const wax = P.fills['wax'] ?? P.wax;
    const relief = P.styleId === 'relief';
    const has = emblem(D.coat);
    const out = [];
    const bb = bbox(S.poly);
    const c = 130;
    // Pixel art wax is drawn in three plain colours. pixel.js adds the light and shade.
    const flat = P.cell > 0;
    const W = pour(o.parts.wax, bb.w / 2, bb.h / 2, r.fork(`wax${o.parts.pour}`), o.parts.flow);
    const blobs = W.polys.map((p) => move(p, c, c));
    const d = toPath(blobs);
    // Few dots leave no room for a thin lip, so pixel art presses a slightly smaller stamp.
    const inner = flat ? scaled(S, 0.94, c * 0.06, c * 0.06).d : S.d;
    const ext = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of blobs) grow(ext, p, 1);
    const lit = (k) => mix(wax, k > 0 ? '#ffffff' : '#000000', Math.abs(k));
    if (relief)
      out.push(
        `<path d="${d}" fill="#b0b0b0"/>${W.drips.map(([x, y, w]) => `<circle cx="${f(x + c)}" cy="${f(y + c)}" r="${f(w * 0.55)}" fill="#cfcfcf"/>`).join('')}<path d="${inner}" fill="#4a4a4a"/>`,
      );
    else {
      out.push(
        `<path d="${d}" fill="${flat ? wax : P.def('wax', (id) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="96" cy="84" r="190"><stop offset="0" stop-color="${lit(0.3)}"/><stop offset=".45" stop-color="${wax}"/><stop offset="1" stop-color="${lit(-0.4)}"/></radialGradient>`)}"${P.tag('wax')}/>`,
      );
      if (!o.face && !flat) {
        // Rounded wax: light on the upper left, shade below, a wet glint on beads.
        const soft = P.def(
          'puff',
          (id) =>
            `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feOffset in="SourceAlpha" dx="-5" dy="-7"/><feGaussianBlur stdDeviation="5" result="a"/><feComposite in="SourceAlpha" in2="a" operator="out" result="b"/><feFlood flood-color="#000" flood-opacity=".62"/><feComposite in2="b" operator="in" result="lo"/><feOffset in="SourceAlpha" dx="4" dy="5"/><feGaussianBlur stdDeviation="3" result="c"/><feComposite in="SourceAlpha" in2="c" operator="out" result="e"/><feFlood flood-color="#fff" flood-opacity=".5"/><feComposite in2="e" operator="in" result="hi"/><feMerge><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge></filter>`,
        );
        out.push(
          `<g pointer-events="none"><path d="${d}" filter="${soft}"/>${W.drips.map(([x, y, w]) => `<ellipse cx="${f(x + c - w * 0.3)}" cy="${f(y + c - w * 0.25)}" rx="${f(w * 0.2)}" ry="${f(w * 0.32)}" fill="#fff" fill-opacity=".5" transform="rotate(24 ${f(x + c)} ${f(y + c)})"/>`).join('')}<path d="${inner}" transform="translate(-1.6 -1.8)" fill="${lit(-0.5)}"/><path d="${inner}" transform="translate(1.6 1.8)" fill="${lit(0.32)}"/></g>`,
        );
      }
      out.push(`<path d="${inner}" fill="${lit(-0.13)}"${P.tag('wax')}/>`);
    }
    /** Raised or shaded depending on the pass. */
    const emboss = (draw) =>
      relief
        ? draw('#d0d0d0')
        : flat
          ? draw(lit(0.38))
          : o.face
            ? draw(lit(0.06))
            : `<g transform="translate(1.1 1.4)">${draw(lit(-0.5))}</g><g transform="translate(-.9 -1)">${draw(lit(0.42))}</g>${draw(lit(0.02))}`;
    const legible = S.id === 'great' && !flat;
    const [span, gap] = flat ? [0.84, 0.16] : [0.7, 0.3];
    const core = scaled(S, span, c * gap, c * gap);
    const ring = (q, w) => emboss((k) => `<path d="${q.d}" fill="none" stroke="${k}" stroke-width="${w}"/>`);
    out.push(
      '<g pointer-events="none">',
      flat ? '' : ring(scaled(S, 0.955, c * 0.045, c * 0.045), 2.6),
      flat ? '' : ring(core, 2.4),
    );
    if (legible) {
      const V = (s) => s.toUpperCase().replace(/U/g, 'V');
      const track = scaled(S, 0.755, c * 0.245, c * 0.245);
      const legend = `✠ SIGILLVM · ${V(D.name)} · ${V(D.motto)} `;
      const len = 2 * PI * 92 * 0.755;
      const F = P.font;
      const tp = P.def('legend', (id) => `<path id="${id}" d="${track.d}"/>`).slice(4, -1);
      const z = Math.min(16, (len / legend.length) * (0.98 / Math.max(0.6, F.wide * 1.2)));
      if (!unreadable(z, P))
        out.push(
          emboss(
            (k) =>
              `<text font-family="${esc(family(F))}" font-weight="${F.weight}" font-size="${f(z)}" fill="${k}"><textPath href="${tp}" textLength="${f(len - 5)}" lengthAdjust="spacing">${esc(legend)}</textPath></text>`,
          ),
        );
    } else if (!flat)
      out.push(
        emboss((k) =>
          Array.from({ length: 36 }, (_, i) => ringPoint(S.poly, i / 36))
            .map(
              ([x, y]) =>
                `<circle cx="${f(c + (x - c) * 0.83)}" cy="${f(c + (y - c) * 0.83)}" r="2.3" fill="${k}"/>`,
            )
            .join(''),
        ),
      );
    const chance = r.chance(0.45);
    const arms =
      !has ||
      (o.parts.layout === 'arms' ? true : o.parts.layout === 'emblem' ? false : chance || !!D.layers?.length);
    const cs = bbox(core.poly);
    const size = Math.min(cs.w, cs.h);
    if (arms) {
      const k = (size * (flat ? 0.95 : 0.8)) / 240;
      const sh = scaled(SHAPES.shield.heater, k, c - 100 * k, c - 112 * k);
      out.push(
        emboss(
          (q) =>
            `<path d="${sh.d}" fill="${q}" stroke="${q}" stroke-width="${flat ? f(P.cell * 2.8) : 4}" stroke-linejoin="round"/>`,
        ),
        armsIn(D, sh.poly, P),
      );
    } else {
      const g = CHARGES[has];
      const use = `transform="translate(${c} ${c}) scale(${f((size * (flat ? 0.92 : 0.72)) / 100)})"`;
      out.push(
        emboss((q) => `<path d="${g.d}" fill="${q}" ${use}/>`),
        g.detail ? `<path d="${g.detail}" fill="${relief ? '#8a8a8a' : lit(-0.4)}" ${use}/>` : '',
      );
    }
    out.push('</g>');
    return {
      wax,
      w: 260,
      h: 260,
      pad: 6,
      l: -ext[0],
      t: -ext[1],
      rr: ext[2] - 260,
      b: ext[3] - 260,
      keep: true,
      art: out.join(''),
    };
  },

  arms(D, S, P, o, r) {
    const [col, met] = livery(D.coat, P);
    const Q = o.parts;
    const relief = P.styleId === 'relief';
    const ext = [-100, -120, 100, 120];
    const out = [];
    const third =
      tincturesOf(D.coat).find((t) => t !== col && t !== met) ?? (col === 'gules' ? 'azure' : 'gules');
    const roles = { col, met, third };
    const put = (list, x = 0, y = 0, s = 1) => out.push(pieces(list, P, roles, x, y, s, ext));
    const centre = move(S.poly, -S.w / 2, -S.h / 2);
    const top = bbox(centre).y;
    const helmed = Q.helm !== 'none';
    const neck = top - (helmed ? 30 : -4);
    const held = Q.supporters !== 'none';
    put(backdrop(Q.backdrop, r.fork('back')));
    if (Q.mantle !== 'none')
      put(
        mantling(Q.mantle, r.fork('mantle'), held).flatMap((q) => [
          q,
          {
            ...q,
            polys: q.polys.map((p) => p.map(([x, y]) => [-x, y])),
            veins: q.veins.map((p) => p.map(([x, y]) => [-x, y])),
          },
        ]),
        0,
        helmed ? neck - 10 : top - 12,
      );
    const foot = 122;
    if (Q.stand !== 'none') put(stand(Q.stand, held ? 460 : 270, r.fork('stand')), 0, foot - 8);
    const hy = helmed ? neck : top;
    const H = HELMS[Q.helm];
    const crest = Q.crest !== 'none';
    const cap = helmed ? hy - 74 : top - (Q.crown === 'none' ? 0 : 14);
    const ch = { none: 0, torse: 9, coronet: 24, royal: 66 }[Q.crown];
    if (crest) put(flank(Q.flank), 0, cap - ch - 44);
    if (helmed) {
      put([{ key: 'helm', t: 'steel', layer: 'ordinary', polys: H.polys, veins: H.veins }], 0, hy);
      if (H.bars) put([{ key: 'helm.bars', t: 'or', layer: 'charge', polys: H.bars, veins: [] }], 0, hy);
    }
    if (crest) {
      const y = cap - ch - 44;
      // A long beast is shorter than the space for a crest, so lower it onto its feet.
      const drop = LONG[Q.crest] ? (98 - CHARGES[Q.crest].h) * 0.47 : 0;
      out.push(
        charges({ charge: Q.crest, t: met }, [{ x: 0, y: y + drop, s: 94 }], P, {
          bg: 'sable',
          key: 'crest',
        }),
      );
      grow(ext, [
        [-48, y - 49],
        [48, y],
      ]);
    }
    put(crown(Q.crown), 0, cap - (Q.crown === 'torse' ? 0 : 8), Q.crown === 'royal' && !helmed ? 1.5 : 1.04);
    put(frame(Q.frame, centre));
    const s2 = { ...S, poly: centre, d: toPath([centre]) };
    out.push(body(armsIn(D, centre, P), s2, P, { ...o, border: 4 }));
    if (o.face && !relief && !P.pass)
      out.push(`<path d="${s2.d}" fill="none" stroke="${P.outer}" stroke-width="3"/>`);
    if (relief) out.push(`<path d="${s2.d}" fill="none" stroke="#a0a0a0" stroke-width="4"/>`);
    // Supporters stand in front, so their paws can hold the shield.
    if (held) {
      const half = bbox(centre).w / 2 - 13 + (Q.frame === 'none' ? 0 : 14);
      const c = CHARGES[Q.supporters];
      const size = 226;
      const x = half + (c.w * size) / 200;
      const y = foot - (c.h * size) / 200;
      const seen = onto(D.coat, [], P);
      const t = seen === 'sable' ? met : seen;
      out.push(
        charges({ charge: c.id, t }, [{ x, y, s: size }], P, { bg: 'sable', key: 'supporter.r' }),
        charges({ charge: c.id, t, flip: true }, [{ x: -x, y, s: size }], P, {
          bg: 'sable',
          key: 'supporter.l',
        }),
      );
      grow(
        ext,
        [
          [x + (c.w * size) / 200, y - (c.h * size) / 200],
          [-x - (c.w * size) / 200, foot],
        ],
        4,
      );
    }
    out.push(
      scroll(
        D.motto,
        Q.ribbon,
        0,
        foot + (Q.stand === 'none' ? 32 : 52),
        held ? 400 : 356,
        40,
        24,
        P,
        'ribbon',
        ext,
      ),
    );
    if (Q.top === 'on')
      out.push(scroll(D.name, Q.ribbon, 0, Math.min(ext[1], cap - ch) - 18, 330, 38, -26, P, 'banner', ext));
    // Where the parts are, so that a picture can show one of them close up.
    const spots = {
      helm: [-84, hy - 104, 168, 168],
      crown: [-84, cap - ch - 50, 168, 168],
      crest: [-130, cap - ch - 112, 260, 200],
      shield: [-130, top - 30, 260, 290],
      stand: [-245, foot - 130, 490, 180],
      ribbon: [-215, foot + 2, 430, 104],
    };
    return { w: ext[2], h: ext[3], pad: 10, l: -ext[0], t: -ext[1], keep: true, spots, art: out.join('') };
  },
};
/** The point a share t, 0 to 1, of the way round an outline. */
function ringPoint(poly, t) {
  const seg = poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])];
  });
  let d = t * seg.reduce((a, s) => a + s[2], 0);
  for (const [p, q, l] of seg) {
    if (d <= l) return [p[0] + ((q[0] - p[0]) * d) / (l || 1), p[1] + ((q[1] - p[1]) * d) / (l || 1)];
    d -= l;
  }
  return poly[0];
}

/** The outline a design uses for a form, unless one is asked for by id. */
export function pickShape(form, design, { shape } = {}) {
  const set = SHAPES[form];
  const r = new Rng(design.seed).fork(`shape/${form === 'arms' ? 'shield' : form}`);
  return set[shape] ?? set[r.weighted(Object.values(set).map((s) => [s.weight, s.id]))];
}
const STYLE_WEIGHT = {
  crafted: 3,
  flat: 1,
  enamel: 1.4,
  glass: 0.8,
  parchment: 1,
  embroidered: 0.6,
  neon: 0.4,
  ink: 0.5,
  hatched: 0.3,
  painted: 4,
  gilded: 3,
  metallic: 0.8,
  engraved: 3.4,
  sketch: 1,
  sketchcolour: 1.6,
  pencil: 0.5,
  marker: 0.8,
  markermono: 0.4,
  sticker: 1.2,
  logo: 0.8,
  stamp: 0.7,
  foil: 0.7,
  emboss: 0.5,
};
/** The style and palette of a design: those asked for, or else the ones its seed gives. */
export function pickLook(design, { style, palette } = {}) {
  const r = new Rng(design.seed).fork('look');
  const s = r.weighted(Object.entries(STYLE_WEIGHT).map(([k, w]) => [w, k]));
  const p = r.weighted([
    [4, 'classic'],
    [2, 'manuscript'],
    [2, 'vivid'],
    [1.6, 'nordic'],
    [1.4, 'ember'],
    [1.4, 'verdigris'],
    [1.4, 'dusk'],
    [1.4, 'meadow'],
    [1, 'noir'],
  ]);
  return { style: STYLES[style] ? style : s, palette: PALETTES[palette] ? palette : p };
}
/** Colours in force: the palette with the user's own replacements. */
export const coloursOf = (design, { palette, colors } = {}) => ({
  ...PALETTES[pickLook(design, { palette }).palette],
  ...Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.color])),
  ...colours(colors),
});

// Designs travel in links and files, so nothing from them reaches the SVG
// unchecked: colours must be #rrggbb, numbers finite and in range.
const isColour = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Only the valid colours from an object. */
const colours = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => isColour(v)));
/** A number kept between two limits, or `or` if it is not a number. */
const num = (v, lo, hi, or) =>
  Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, +v)) : or;
/** Extra layers with every value checked, since they may come from a link. */
const cleanLayers = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((l) => l && (l.kind === 'text' ? String(l.text ?? '').trim() : CHARGES[l.charge]))
    .slice(0, 60)
    .map((l, i) => ({
      ...l,
      id: String(l.id ?? i).replace(/[^\w-]/g, ''),
      x: num(l.x, -2, 2, 0),
      y: num(l.y, -2, 2, 0),
      s: num(l.s, 0.02, 3, 0.3),
      r: num(l.r, -360, 360, 0),
      t: isColour(l.t) || SOLIDS.includes(l.t) ? l.t : 'or',
      font: typeof l.font === 'string' ? l.font : '',
      text: String(l.text ?? '').slice(0, 120),
    }));
/** Checked moves and turns for the parts of a coat. */
const cleanNudge = (o) =>
  Object.fromEntries(
    Object.entries(o ?? {})
      .filter(([, v]) => v)
      .map(([k, v]) => [
        k,
        { x: num(v.x, -2, 2, 0), y: num(v.y, -2, 2, 0), s: num(v.s, 0.1, 5, 1), r: num(v.r, -360, 360, 0) },
      ]),
  );

let serial = 0;
/**
 * Render a design as a standalone SVG string.
 *   form, style, palette, shape, font   which look
 *   colors   { tincture or role: '#hex' } replaces palette colours
 *   fills    { element key: '#hex' } recolours single elements
 *   parts    { mantle, helm, crown, crest, supporters, backdrop, frame, ... }
 *   layers   extra symbols and words; nudge moves or scales charge groups
 *   tune     { line, shade, texture } strengths, 1 is normal
 *   ground   '#hex' or 'auto' paints a backing
 *   focus    shows one part of the full arms close up: helm, crown, crest, ...
 *   pick     adds data-k keys, so elements can be found by clicking
 * `face` drops outer furniture and shading so the art can skin a 3D model;
 * `pass` ("relief" or "metal") renders the matching material map instead.
 */
export function render(design, options = {}) {
  const {
    form = 'shield',
    style,
    palette,
    shape,
    face = false,
    pass,
    width,
    idPrefix,
    parts = {},
    font,
    pick = false,
  } = options;
  const colors = colours(options.colors);
  const fills = colours(options.fills);
  const extra = cleanLayers(options.layers ?? design.layers);
  const nudge = cleanNudge(options.nudge ?? design.nudge);
  const ground = options.ground === 'auto' || isColour(options.ground) ? options.ground : null;
  const tune = Object.fromEntries(
    ['line', 'shade', 'texture'].map((k) => [k, num(options.tune?.[k], 0, 3, 1)]),
  );
  tune.pixel = Math.round(num(options.tune?.pixel, 16, 160, 64));
  tune.flat = pickLook(design, { style, palette }).style === 'pixel';
  tune.outline = Object.hasOwn(PIXEL_OUTLINES, options.tune?.outline) ? options.tune.outline : 'tinted';
  if (!FORM[form]) throw new Error(`Unknown form "${form}". Use one of: ${Object.keys(FORM).join(', ')}.`);
  const S = pickShape(form, design, { shape });
  const look = pickLook(design, { style, palette });
  const pal = { ...PALETTES[look.palette], ...colors };
  const [col, met] = liveryOf(design.coat);
  const tint = tincturesOf(design.coat).filter((t) => TINCTURES[t].cls === 'colour' && t !== 'sable');
  const wax = colors.wax ?? mix(pal[tint[0] ?? 'gules'], '#5a1010', 0.12);
  const P = new Paint({
    id: idPrefix ?? `k${(serial = (serial + 1) % 1e6).toString(36)}`,
    style: pass ?? (form === 'seal' ? 'wax' : look.style),
    palette: pal,
    unit: ['icon', 'badge', 'token'].includes(form) ? 1.05 : 1,
    wax,
    col,
    met: met ?? 'or',
    fills,
    tune,
    pick,
    font: fontOf(font),
  });
  Object.assign(P, { nudge, fontId: font ?? '', cell: look.style === 'pixel' ? 240 / tune.pixel : 0 });
  const D = { ...design, layers: extra };
  const dress = pickParts(design, parts);
  const out = FORM[form](
    D,
    S,
    P,
    { face, parts: dress, asked: parts },
    new Rng(design.seed).fork(`form/${form}`),
  );
  const bleed = P.bleed;
  const show = !face || out.keep;
  const pad = (face ? 0 : out.pad) + bleed;
  const side = (v) => (show ? (v ?? 0) : 0) + pad;
  let l = side(out.l);
  let r = side(out.rr);
  let t = side(out.t);
  let b = (out.b ?? 0) + pad;
  let art = P.wrap(out.art, [-l, -t, out.w + l + r, out.h + t + b]);
  if (dress.border !== 'none' && !['flag', 'banner', 'seal'].includes(form)) {
    const w = out.w + l + r;
    const h = out.h + t + b;
    const round = ['round', 'coin'].includes(S.id) && Math.abs(w - h) < 12;
    const B = border(dress.border, w, h, new Rng(design.seed).fork('border'), round);
    const c = livery(design.coat, P);
    art += P.wrap(
      pieces(B.pieces, P, { col: c[0], met: c[1], leaf: P.palette.leaf ? 'leaf' : 'vert' }, -l, -t),
      [-l - B.m, -t - B.m, w + 2 * B.m, h + 2 * B.m],
    );
    l += B.m;
    r += B.m;
    t += B.m;
    b += B.m;
  }
  const spot = Object.hasOwn(out.spots ?? {}, options.focus) ? out.spots[options.focus] : null;
  if (spot) [l, t] = [-spot[0], -spot[1]];
  const W = spot ? spot[2] : out.w + l + r;
  const H = spot ? spot[3] : out.h + t + b;
  const back = ground === 'auto' ? P.ground : ground;
  const size = width ? ` width="${Math.round(width)}" height="${Math.round((width * H) / W)}"` : '';
  const title = pass ? '' : `<title>${esc(design.name)}</title><desc>${esc(design.blazon)}</desc>`;
  // Settings for pixel.js, which turns drawings marked this way into dots.
  const waxes =
    form === 'seal'
      ? ` data-wax="${[0, -0.13, 0.38, -0.38, -0.4].map((k) => mix(out.wax, k > 0 ? '#ffffff' : '#000000', Math.abs(k))).join(' ')}"`
      : '';
  const dotted =
    look.style === 'pixel' && !pass
      ? ` data-cell="${f(240 / tune.pixel)}" data-outline="${tune.outline}" data-lines="${[...P.lines].join(' ')}"${waxes} shape-rendering="crispEdges"`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-l)} ${f(-t)} ${f(W)} ${f(H)}"${size}${dotted}>${title}<defs>${P.defsMarkup}</defs>${back && !pass ? `<rect x="${f(-l)}" y="${f(-t)}" width="${f(W)}" height="${f(H)}" fill="${back}"/>` : ''}${art}</svg>`;
}
/** The backing colour that suits a design's style, if it has one. */
export function groundOf(design, { style, palette, colors } = {}) {
  const look = pickLook(design, { style, palette });
  const [col, met] = liveryOf(design.coat);
  return new Paint({
    id: 'g',
    style: look.style,
    palette: { ...PALETTES[look.palette], ...colours(colors) },
    col,
    met: met ?? 'or',
  }).ground;
}
