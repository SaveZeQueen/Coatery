// Rendering styles. A style decides how a tincture becomes paint, how each
// shape is shaded and what is laid over the finished work. The geometry never
// changes between styles.
import { TINCTURES, mix, lightness } from './tinctures.js';
import { strokes, toPath, wind, bbox } from './geom.js';
import { PIXEL_INK, tintOf } from './pixel.js';

const INK = '#17171c';
const dark =
  (k, c = '#000000') =>
  (q) =>
    mix(q, c, k);
const grey = (c) => {
  const v = Math.round(Math.max(18, Math.min(246, lightness(c) * 2.35 + 14)))
    .toString(16)
    .padStart(2, '0');
  return `#${v}${v}${v}`;
};
/*
 * shadow   drop shadow under raised shapes      outline  { w, of(colour), dash }
 * soft     blended light and shade on each shape: { dark, light, size }
 * lines    engraver's strokes: { gap, len, w }  hatch    Petra Sancta patterns
 * two      [metal, colour] pair for two-colour work, or a function giving one
 * wash     pigment texture                      rough    wobble of the hand
 * contour  die-cut edge round the whole piece   ground   backing that suits it
 */
export const STYLES = {
  crafted: { name: 'Crafted', group: 'Classic', shadow: 0.28, rim: 0.2 },
  flat: { name: 'Flat', group: 'Classic' },
  enamel: {
    name: 'Enamel',
    group: 'Classic',
    shadow: 0.3,
    outline: { w: 1.5, of: dark(0.55) },
    gradient: true,
    gloss: true,
  },
  glass: {
    name: 'Stained glass',
    group: 'Classic',
    outline: { w: 3, of: () => '#14151a' },
    glow: true,
    mottled: true,
  },
  parchment: {
    name: 'Manuscript',
    group: 'Classic',
    outline: { w: 1.1, of: () => '#33261c' },
    tone: (c) => mix(c, '#d8c39a', 0.2),
    rough: 2,
    paper: true,
    ground: '#eadfc4',
  },
  embroidered: {
    name: 'Embroidered',
    group: 'Classic',
    shadow: 0.35,
    outline: { w: 1.6, of: (c) => mix(c, '#ffffff', 0.35), dash: '3 1.4' },
    thread: true,
  },
  neon: {
    name: 'Neon',
    group: 'Classic',
    outline: { w: 1.8, of: (c) => (lightness(c) < 32 ? mix(c, '#b9c4ff', 0.6) : c) },
    tone: (c) => mix(c, '#090b14', 0.84),
    bloom: true,
    ground: '#0b0d18',
  },
  ink: { name: 'Ink', group: 'Classic', two: ['#f5f2e9', INK] },
  hatched: { name: 'Hatched', group: 'Classic', hatch: true, outline: { w: 1.3, of: () => '#1b1b1f' } },

  painted: {
    name: 'Painted',
    group: 'Painted and metal',
    shadow: 0.22,
    outline: { w: 0.95, of: dark(0.66, '#1a0f12') },
    soft: { dark: 0.55, light: 0.42, size: 3.4 },
    wash: 0.36,
    rough: 0.7,
    tone: (c) => mix(c, '#b98b52', 0.05),
    ground: '#f4efe4',
  },
  gilded: {
    name: 'Gilt and painted',
    group: 'Painted and metal',
    shadow: 0.3,
    outline: { w: 1.2, of: (c) => mix(c, '#071c1c', 0.78) },
    soft: { dark: 0.46, light: 0.6, size: 2.6 },
    leaf: true,
    lines: { gap: 2.6, len: 9, w: 0.75 },
    ground: '#e4d4ae',
  },
  metallic: {
    name: 'All metal',
    group: 'Painted and metal',
    shadow: 0.34,
    outline: { w: 1.1, of: dark(0.7) },
    soft: { dark: 0.55, light: 0.7, size: 3 },
    leaf: 'all',
    ground: '#23262b',
  },

  engraved: {
    name: 'Engraved, coloured',
    group: 'Drawn',
    outline: { w: 1.5, of: () => INK },
    lines: { gap: 2, len: 15, w: 0.95 },
    soft: { dark: 0.3, light: 0.3, size: 3 },
    ground: '#ffffff',
  },
  sketch: {
    name: 'Pen sketch',
    group: 'Drawn',
    hatch: 'fine',
    outline: { w: 1.25, of: () => '#16161a' },
    lines: { gap: 1.7, len: 17, w: 0.9 },
    rough: 0.8,
    ground: '#e4e8e5',
  },
  sketchcolour: {
    name: 'Pen sketch, coloured',
    group: 'Drawn',
    tone: (c) => mix(c, '#fbf6ea', 0.26),
    outline: { w: 1.2, of: () => '#221c22' },
    lines: { gap: 1.9, len: 16, w: 0.85 },
    wash: 0.5,
    rough: 1.5,
    ghost: true,
    ground: '#fbf7ec',
  },
  pencil: {
    name: 'Soft pencil',
    group: 'Drawn',
    tone: grey,
    outline: { w: 0.75, of: () => '#2b2b2f' },
    soft: { dark: 0.62, light: 0.5, size: 4.6 },
    lines: { gap: 2.4, len: 12, w: 0.5 },
    grain: true,
    rough: 0.7,
    ground: '#f7f6f2',
  },
  marker: {
    name: 'Marker, coloured',
    group: 'Drawn',
    tone: (c) => mix(c, '#ffffff', 0.12),
    outline: { w: 2.5, of: () => '#141418' },
    streak: 0.2,
    rough: 1.7,
    ground: '#ffffff',
  },
  markermono: {
    name: 'Marker, black',
    group: 'Drawn',
    two: ['#ffffff', '#141418'],
    outline: { w: 2.3, of: () => '#141418' },
    lines: { gap: 4.4, len: 12, w: 1.9 },
    streak: 0.12,
    rough: 1.7,
    ground: '#ffffff',
  },

  sticker: {
    name: 'Sticker',
    group: 'Print',
    outline: { w: 1.7, of: dark(0.72, '#12101c') },
    soft: { dark: 0.16, light: 0.24, size: 4 },
    contour: [['#ffffff', 9]],
    drop: 0.36,
  },
  logo: {
    name: 'Logo',
    group: 'Print',
    two: ({ met, col }) => [mix(met, '#ffffff', 0.1), mix(col, '#0a0a12', 0.12)],
    thick: 1.6,
    contour: [
      ['two0', 3.6],
      ['two1', 3.6],
    ],
  },
  stamp: {
    name: 'Cut-paper stamp',
    group: 'Print',
    two: ({ col }) => ['#ffffff', col],
    thick: 1.5,
    contour: [['#ffffff', 7]],
    ground: 'two1',
  },
  foil: {
    name: 'Gold foil',
    group: 'Print',
    two: ['#d9b25f', '#16161a'],
    leaf: true,
    lines: { gap: 2.3, len: 9, w: 0.7 },
    ground: '#16161a',
  },
  // Has its own section in the editor. pixel.js makes the dots.
  pixel: { name: 'Pixel art', pixel: true },
  emboss: {
    name: 'Blind emboss',
    group: 'Print',
    mono: '#ece6d8',
    soft: { dark: 0.36, light: 0.95, size: 2.6 },
    shadow: 0.2,
    grain: true,
    ground: '#ece6d8',
  },
};
// Internal passes that feed the 3D materials.
export const PASSES = {
  relief: { name: 'relief', pass: true },
  metal: { name: 'metal', pass: true },
  wax: { name: 'wax', shadow: 0.4, outline: { w: 0.9, of: dark(0.35) } },
};

// Things that are not heraldic tinctures but still need a colour of their own.
export const ROLES = {
  steel: { name: 'Steel', cls: 'metal', color: '#aeb6bf' },
  ribbon: { name: 'Ribbon', cls: 'metal', matte: true, color: '#f2ead6' },
  ribbonBack: { name: 'Ribbon, inside', cls: 'colour', matte: true, color: '#b9a983' },
  wood: { name: 'Wood', cls: 'colour', color: '#65452d' },
  stem: { name: 'Stems', cls: 'colour', color: '#4c5a2c' },
  leaf: { name: 'Leaves', cls: 'colour', color: '#3f7d3c' },
  bloom: { name: 'Flowers', cls: 'metal', matte: true, color: '#d8604a' },
  lettering: { name: 'Lettering', cls: 'colour', color: '' },
};
/** Is this a plain colour rather than a tincture? */
const isHex = (t) => typeof t === 'string' && t[0] === '#';
/** What is known about a tincture, a role such as ribbon, or a plain colour. */
const info = (t) => TINCTURES[t] ?? ROLES[t] ?? { cls: lightness(t) > 58 ? 'metal' : 'colour', matte: true };
/** The ground colour of a fur, or the tincture itself. */
const under = (t) => TINCTURES[t]?.fur?.[0] ?? t;
/** Does it count as a metal? */
const metal = (t) => info(under(t)).cls === 'metal';

// Petra Sancta hatching: each tincture has its own line pattern.
const HATCH = {
  or: '<circle cx="1.6" cy="1.6" r=".75"/><circle cx="4.8" cy="4.8" r=".75"/>',
  argent: '',
  gules: '<path d="M1.6 0V6.4M4.8 0V6.4"/>',
  azure: '<path d="M0 1.6H6.4M0 4.8H6.4"/>',
  vert: '<path d="M-1.6 -1.6L8 8M-1.6 4.8L1.6 8M4.8 -1.6L8 1.6"/>',
  purpure: '<path d="M8 -1.6L-1.6 8M1.6 -1.6L-1.6 1.6M8 4.8L4.8 8"/>',
  sable: '<path d="M1.6 0V6.4M4.8 0V6.4M0 1.6H6.4M0 4.8H6.4"/>',
  tenne: '<path d="M8 -1.6L-1.6 8M1.6 -1.6L-1.6 1.6M8 4.8L4.8 8M0 3.2H6.4"/>',
  sanguine: '<path d="M-1.6 -1.6L8 8M8 -1.6L-1.6 8"/>',
};
// Relief height by layer, as grey levels.
const HEIGHT = {
  field: '#5a5a5a',
  piece: '#6c6c6c',
  edge: '#8a8a8a',
  ordinary: '#949494',
  charge: '#dcdcdc',
  detail: '#a6a6a6',
  accent: '#e8e8e8',
};
/** Round to two decimals, to keep files small. */
const f = (n) => Math.round(n * 100) / 100;
const strokeCache = new Map();
/** Pen strokes are slow to work out, so equal shapes share them. */
function cachedStrokes(key, make) {
  if (!strokeCache.has(key)) {
    if (strokeCache.size > 700) strokeCache.clear();
    strokeCache.set(key, make());
  }
  return strokeCache.get(key);
}

/** Paint source for one drawing: resolves tinctures and collects <defs>. */
export class Paint {
  constructor({
    id,
    style,
    palette,
    unit = 1,
    wax,
    col = 'gules',
    met = 'or',
    fills = {},
    tune = {},
    pick = false,
    font,
  }) {
    const own = Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.color]));
    Object.assign(this, { id, u: unit, defs: new Map(), wax, styleId: style, fills, pick, font, count: 0 });
    this.palette = { ...own, ...palette };
    this.style = STYLES[style] ?? PASSES[style] ?? STYLES.crafted;
    this.pass = !!this.style.pass;
    this.tune = { line: 1, shade: 1, texture: 1, ...tune };
    // Lines in pixel art are one dot wide, whatever the size of the dots.
    this.lines = new Set();
    if (this.style.pixel && tune.outline !== 'none')
      this.style = {
        ...this.style,
        outline: {
          w: (0.62 * 240) / (tune.pixel ?? 64),
          of: tune.outline === 'dark' ? () => PIXEL_INK : tintOf,
        },
      };
    const two = this.style.two;
    this.two = typeof two === 'function' ? two({ met: this.palette[met], col: this.palette[col] }) : two;
  }
  def(key, make) {
    const id = `${this.id}-${key}`;
    if (!this.defs.has(key)) {
      this.defs.set(key, '');
      this.defs.set(key, make(id));
    }
    return `url(#${id})`;
  }
  get defsMarkup() {
    return [...this.defs.values()].join('');
  }
  /**
   * A user's own colour for this element, if they poured one. Symbols in a group
   * are numbered, "charges.0" and so on. A fill for "charges" covers them all.
   */
  over(key, t) {
    if (this.pass && this.styleId !== 'metal') return t;
    return this.fills[key] || this.fills[key.replace(/\.\d+$/, '')] || t;
  }
  tag(key, unit) {
    return this.pick ? ` data-k="${key}"${unit ? ` data-s="${f(unit)}"` : ''}` : '';
  }
  /** Flat colour of a solid tincture, role or hex in this style. */
  base(t) {
    t = under(t);
    if (this.styleId === 'metal') return info(t).cls === 'metal' && !info(t).matte ? '#0052ff' : '#009a00';
    if (this.styleId === 'wax') {
      const k = this.tune.flat ? 0.38 : metal(t) ? 0.16 : 0.14;
      return mix(this.wax, metal(t) ? '#ffffff' : '#000000', k);
    }
    if (isHex(t)) return this.style.tone && this.styleId !== 'pencil' ? mix(this.style.tone(t), t, 0.6) : t;
    if (this.two) return this.two[metal(t) ? 0 : 1];
    if (this.style.mono) return metal(t) ? this.style.mono : mix(this.style.mono, '#3a2f1c', 0.1);
    if (this.style.hatch) return '#faf8f1';
    const c = this.palette[t];
    return this.style.tone ? this.style.tone(c) : c;
  }
  /** Fill for a tincture on a layer (field, piece, ordinary, charge...). */
  fill(t, layer = 'field', k = 1) {
    if (this.styleId === 'relief') return HEIGHT[layer];
    const T = info(t);
    if (T.fur && this.styleId !== 'metal' && this.styleId !== 'wax') return this.fur(t, T);
    // Charges are drawn in their own scaled box, so patterns must undo that scale.
    const own = layer === 'charge' ? `-${k.toFixed(2)}` : '';
    if (this.style.hatch && HATCH[t]) {
      const fine = this.style.hatch === 'fine';
      const s = (this.u / k) * (fine ? 0.62 : 0.8);
      if (fine && t === 'sable') return '#1b1b20';
      if (fine && layer !== 'field' && layer !== 'piece' && metal(t)) return '#faf8f1';
      return this.def(
        `h-${t}${own}`,
        (id) =>
          `<pattern id="${id}" width="6.4" height="6.4" patternUnits="userSpaceOnUse" patternTransform="scale(${s})"><rect width="6.4" height="6.4" fill="#faf8f1"/><g fill="${t === 'or' ? '#1b1b1f' : 'none'}" ${t === 'or' ? '' : 'stroke="#1b1b1f" stroke-width=".75"'}>${HATCH[t]}</g></pattern>`,
      );
    }
    if (this.style.hatch && ROLES[t])
      return metal(t) ? '#faf8f1' : t === 'ribbonBack' ? '#8f8f90' : '#d9d8d2';
    const c = this.base(t);
    const leaf = this.style.leaf;
    const shiny = leaf && !this.pass && (leaf === 'all' || (metal(t) && !T.matte));
    if (this.style.gradient || shiny) {
      const m = shiny || metal(t);
      const stops = m
        ? [
            [0, 0.5, '#ffffff'],
            [0.28, 0],
            [0.5, 0.28, '#6b4a1a'],
            [0.72, 0.1, '#ffffff'],
            [1, 0.32, '#4a3312'],
          ]
        : [
            [0, 0.2, '#ffffff'],
            [0.45, 0],
            [1, 0.32, '#000000'],
          ];
      const [a, bx, by] = own ? [-50, 50, 50] : [0, 200 * this.u, 240 * this.u];
      return this.def(
        `g-${t.replace('#', 'x')}${own && '-c'}`,
        (id) =>
          `<linearGradient id="${id}" x1="${a}" y1="${a}" x2="${bx}" y2="${by}" gradientUnits="userSpaceOnUse"${shiny ? ' spreadMethod="reflect"' : ''}>${stops.map(([o, k, w]) => `<stop offset="${o}" stop-color="${k ? mix(c, w, k) : c}"/>`).join('')}</linearGradient>`,
      );
    }
    return c;
  }
  /** Furs drawn dot by dot: a small ermine tail, and a stepped vair bell. */
  pixelFur(t, T) {
    const [a, b] = T.fur.map((x) => this.base(x));
    const dot = 240 / (this.tune.pixel ?? 64);
    const rects = (list, dx = 0, dy = 0) =>
      list.map(([x, y, w, h]) => `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="${h}"/>`).join('');
    const tail = [
      [1, 0, 1, 1],
      [0, 2, 3, 1],
      [1, 1, 1, 4],
    ];
    const bell = [
      [3, 0, 2, 2],
      [2, 2, 4, 2],
      [1, 4, 6, 1],
    ];
    const ermine = T.cut === 'ermine';
    const [w, h] = ermine ? [10, 14] : [8, 10];
    const art = ermine
      ? rects(tail, 1, 1) + rects(tail, 6, 8)
      : rects(bell) + rects(bell, -4, 5) + rects(bell, 4, 5);
    return this.def(
      `f-${t}`,
      (id) =>
        `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="scale(${f(dot)})"><rect width="${w}" height="${h}" fill="${a}"/><g fill="${b}">${art}</g></pattern>`,
    );
  }
  fur(t, T) {
    if (this.style.pixel) return this.pixelFur(t, T);
    const [a, b] = T.fur;
    const A = this.fill(a);
    const B = this.style.hatch ? '#1b1b1f' : this.base(b);
    const k = this.u;
    if (T.cut === 'ermine')
      return this.def(
        `f-${t}`,
        (id) =>
          `<pattern id="${id}" width="40" height="48" patternUnits="userSpaceOnUse" patternTransform="translate(${100 * k} ${4 * k}) scale(${k * 0.86})"><rect width="40" height="48" fill="${A}"/><g fill="${B}">${[
            [0, 6],
            [40, 6],
            [20, 30],
          ]
            .map(
              ([x, y]) =>
                `<path transform="translate(${x} ${y})" d="M0 0C1 7 3 11 7 15C4 14 2 14 0 17C-2 14 -4 14 -7 15C-3 11 -1 7 0 0Z"/><circle cx="${x}" cy="${y - 3.4}" r="1.9"/><circle cx="${x - 3.6}" cy="${y + 0.6}" r="1.9"/><circle cx="${x + 3.6}" cy="${y + 0.6}" r="1.9"/>`,
            )
            .join('')}</g></pattern>`,
      );
    const d =
      T.cut === 'vair'
        ? 'M0 24L4 20V10L10 0L16 10V20L20 24ZM20 24L24 20V10L30 0L36 10V20L40 24ZM-10 48L-6 44V34L0 24L6 34V44L10 48ZM10 48L14 44V34L20 24L26 34V44L30 48ZM30 48L34 44V34L40 24L46 34V44L50 48Z'
        : 'M0 0H20V8H14V24H6V8H0ZM20 0H40V8H34V24H26V8H20ZM-10 24H10V32H4V48H-4V32H-10ZM10 24H30V32H24V48H16V32H10ZM30 24H50V32H44V48H36V32H30Z';
    return this.def(
      `f-${t}`,
      (id) =>
        `<pattern id="${id}" width="40" height="48" patternUnits="userSpaceOnUse" patternTransform="scale(${k})"><rect width="40" height="48" fill="${A}"/><path d="${d}" fill="${B}"/></pattern>`,
    );
  }
  /** Colour and width of the line drawn round a shape painted in t. */
  line(t) {
    const thick = this.u * this.tune.line;
    const s = under(t);
    if (this.pass) return null;
    if (this.two) return { c: this.two[metal(s) ? 1 : 0], w: 1.3 * (this.style.thick ?? 1) * thick };
    const o = this.style.outline;
    if (!o || !thick) return null;
    const c = this.styleId === 'wax' || isHex(s) ? this.base(s) : this.palette[s];
    const ink = o.of(c);
    if (this.style.pixel) this.lines.add(ink);
    return { c: ink, w: 2 * o.w * thick, dash: o.dash };
  }
  /** Stroke attributes that outline a shape painted in tincture t. */
  stroke(t, scale = 1, onDark = false) {
    const rim = onDark && this.rim(t);
    const l = rim ? { w: 2.4 * this.rimWidth, c: rim } : this.line(t);
    if (!l) return '';
    return ` stroke="${l.c}" stroke-width="${f(l.w / scale)}" paint-order="stroke" stroke-linejoin="round"${
      l.dash
        ? ` stroke-dasharray="${l.dash
            .split(' ')
            .map((d) => f((d * this.u) / scale))
            .join(' ')}"`
        : ''
    }`;
  }
  shade(t) {
    if (this.styleId === 'relief') return HEIGHT.detail;
    if (this.styleId === 'metal') return '#00aa40';
    if (this.two) return this.two[metal(t) ? 1 : 0];
    if (this.style.hatch) return under(t) === 'sable' ? '#faf8f1' : '#1b1b1f';
    if (this.styleId === 'neon') return this.style.outline.of(this.palette[t] ?? t);
    const c = this.base(t);
    return lightness(c) < 22 ? mix(c, '#ffffff', 0.36) : mix(c, '#0c0a14', this.style.soft ? 0.56 : 0.42);
  }
  /**
   * The pale line just inside the edge of a very dark shape. A black outline
   * cannot be seen on black, so this shows where the shape ends. Null if the
   * shape is light enough, or the style marks its edges in another way.
   */
  rim(t) {
    const s = this.style;
    if (this.pass || this.two || s.hatch || s.pixel || s.bloom || s.mono || this.styleId === 'wax')
      return null;
    if (!this.tune.line) return null;
    const c = this.base(t);
    return lightness(c) < 22 ? mix(c, '#ffffff', 0.34) : null;
  }
  get rimWidth() {
    return 0.75 * this.u * Math.min(1.6, this.tune.line);
  }
  /** Ink used for engraver's strokes on a shape painted in t. */
  scratch(t) {
    if (this.two) return this.two[metal(t) ? 1 : 0];
    if (this.style.hatch) return under(t) === 'sable' ? '#faf8f1' : '#17171b';
    const c = this.base(t);
    return lightness(c) < 26 ? mix(c, '#ffffff', 0.4) : mix(c, '#0d0a12', 0.72);
  }
  get softly() {
    return this.softIn();
  }
  /** The same blend, over a fixed area `R` for shapes that are drawn through a mask. */
  softIn(R) {
    const s = this.style.soft;
    const k = this.tune.shade;
    if (!s || !k || this.pass) return '';
    const u = this.u * s.size;
    const sh = (dx, dy, sd, inn, out) =>
      `<feOffset in="SourceAlpha" dx="${f(dx)}" dy="${f(dy)}"/><feGaussianBlur stdDeviation="${f(sd)}" result="${inn}"/><feComposite in="SourceAlpha" in2="${inn}" operator="out" result="${out}"/>`;
    return ` filter="${this.def(R ? `soft${Math.round(R.x)}.${Math.round(R.y)}.${Math.round(R.w)}.${Math.round(R.h)}` : 'soft', (id) => `<filter id="${id}" ${R ? `filterUnits="userSpaceOnUse" x="${f(R.x)}" y="${f(R.y)}" width="${f(R.w)}" height="${f(R.h)}"` : 'x="-12%" y="-12%" width="124%" height="124%"'} color-interpolation-filters="sRGB">${sh(-u * 0.75, -u, u * 0.8, 'a1', 'a2')}<feFlood flood-color="#0b0710" flood-opacity="${f(Math.min(1, s.dark * k))}"/><feComposite in2="a2" operator="in" result="lo"/>${sh(u * 0.55, u * 0.75, u * 0.55, 'b1', 'b2')}<feFlood flood-color="#fffaf0" flood-opacity="${f(Math.min(1, s.light * k))}"/><feComposite in2="b2" operator="in" result="hi"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge></filter>`)}"`;
  }
  strokesFor(polys, k = 1, seed = 1, extra = {}) {
    const L = this.style.lines;
    const q = this.tune.shade;
    if (!L || !q || this.pass) return '';
    const s = this.u / k;
    return toPath(
      strokes(polys, {
        gap: (L.gap * s) / Math.max(0.5, Math.min(1.6, q)),
        len: L.len * s * Math.min(1.5, 0.5 + q / 2),
        w: L.w * s * this.tune.line,
        seed,
        ...extra,
      }),
    );
  }
  /**
   * Paint one shape made of polygons: fill, outline, shading strokes, veins.
   * `raw` keeps the given windings, for shapes with holes.
   */
  shape(key, polys, t, { layer = 'ordinary', veins = [], raw = false, bare = false } = {}) {
    if (!polys.length) return '';
    t = this.over(key, t);
    const P = raw ? polys : polys.map((p) => wind(p));
    const d = toPath(P);
    const line = bare ? '' : this.stroke(t);
    const box = this.style.lines && !this.pass ? bbox(P[0]) : null;
    let out =
      this.style.shadow && layer !== 'piece' && !this.pass
        ? `<path d="${d}" transform="translate(${f(1.1 * this.u)} ${f(1.6 * this.u)})" fill="#000" fill-opacity="${f(this.style.shadow * 0.7)}"/>`
        : '';
    let body = `<path d="${d}" fill="${this.fill(t, layer)}"${line}${this.tag(key)}/>`;
    if (box) {
      const h = this.strokesFor(P, 1, 1 + (Math.abs(Math.round(box.x * 7 + box.y * 13)) % 997));
      if (h) body += `<path d="${h}" fill="${this.scratch(t)}" pointer-events="none"/>`;
    }
    // Parts that overlap within one shape would show their hidden edges.
    const rim = !bare && polys.length === 1 && this.rim(t);
    if (rim)
      body += `<path d="${d}" clip-path="${this.def(`e${this.count++}`, (id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`)}" fill="none" stroke="${rim}" stroke-width="${f(this.rimWidth * 2)}" pointer-events="none"/>`;
    if (veins.length && !this.style.pixel)
      body += `<path d="${toPath(veins.map((p) => wind(p)))}" fill="${this.shade(t)}" pointer-events="none"/>`;
    out += this.softly ? `<g${this.softly}>${body}</g>` : body;
    return out;
  }
  /** Strokes for a library charge, cached because charges repeat a lot. */
  chargeStrokes(c, k) {
    const L = this.style.lines;
    const s = Math.min(1.5, Math.max(0.35, k / this.u));
    const q = Math.round(s * 5) / 5 || 0.2;
    if (!L || !this.tune.shade || this.pass || k / this.u < 0.16) return '';
    return cachedStrokes(`${c.id}|${this.styleId}|${q}|${this.tune.shade}|${this.tune.line}`, () =>
      toPath(
        strokes(c.polys, {
          gap: L.gap / q / Math.max(0.5, Math.min(1.6, this.tune.shade)),
          len: Math.min(17, L.len / q) * Math.min(1.5, 0.5 + this.tune.shade / 2),
          w: (L.w / q) * this.tune.line,
          seed: 5,
        }),
      ),
    );
  }
  /** Overlays that finish a clipped outline `d`. */
  finish(d, face, poly) {
    const s = this.style;
    const u = this.u;
    const out = [];
    const q = this.tune.texture;
    if (s.pass) return '';
    const cover = (rest) => out.push(`<path d="${d}" pointer-events="none" ${rest}/>`);
    if (s.mottled && q)
      cover(
        `fill="#fff" filter="${this.def('mottle', (id) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.03 / u}" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.6 0 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>`)}" opacity="${f(Math.min(1, 0.26 * q))}"`,
      );
    if (s.glow)
      cover(
        `fill="${this.def('glow', (id) => `<radialGradient id="${id}" cx=".42" cy=".34" r=".75"><stop offset="0" stop-color="#fff8d8" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#05060f" stop-opacity=".5"/></radialGradient>`)}"`,
      );
    if (s.paper && q)
      cover(
        `fill="#000" filter="${this.def('paper', (id) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.09 / u} ${0.13 / u}" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .28  0 0 0 0 .18  0 0 0 0 .08  0 0 1.5 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>`)}" opacity="${f(Math.min(1, 0.38 * q))}"`,
      );
    if (s.thread)
      cover(
        `fill="${this.def('thread', (id) => `<pattern id="${id}" width="2.4" height="7" patternUnits="userSpaceOnUse" patternTransform="scale(${u}) rotate(28)"><path d="M.5 0V6.4M1.7 3.4V7M1.7 0V2.8" stroke="#fff" stroke-opacity=".24" stroke-width=".6"/><path d="M1.1 0V7M2.3 0V7" stroke="#000" stroke-opacity=".26" stroke-width=".5"/></pattern>`)}"`,
      );
    // The turn of the shield's edge, drawn or blended to match the style.
    if (s.lines && poly) {
      const h = this.strokesFor([wind(poly)], 1, 3, { reach: 1.6, lean: 0.12 });
      if (h)
        out.push(
          `<path d="${h}" fill="${this.two ? (this.styleId === 'foil' ? '#8d6f32' : '#141418') : '#17131a'}" fill-opacity="${this.two ? 0.8 : 0.62}" pointer-events="none"/>`,
        );
    }
    if (s.soft && this.tune.shade)
      cover(
        `fill="none" stroke="#0b0a12" stroke-opacity="${f(Math.min(0.5, 0.16 * this.tune.shade))}" stroke-width="${f(20 * u)}" filter="${this.def('turn', (id) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${f(5 * u)}"/></filter>`)}"`,
      );
    if (s.gloss && !face)
      cover(
        `fill="${this.def('gloss', (id) => `<linearGradient id="${id}" x1=".1" y1="0" x2=".55" y2=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".42" stop-color="#fff" stop-opacity=".08"/><stop offset=".43" stop-color="#fff" stop-opacity="0"/></linearGradient>`)}"`,
      );
    if (s.rim && !face)
      out.push(
        `<g pointer-events="none"><path d="${d}" fill="none" stroke="#0b0a12" stroke-opacity="${s.rim}" stroke-width="${17 * u}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="${3 * u}"/></g>`,
      );
    return out.join('');
  }
  /** Effects over the whole drawing. `box` is [x, y, w, h] in user units. */
  wrap(art, box) {
    if (this.pass || this.styleId === 'wax') return art;
    const s = this.style;
    const u = this.u;
    const q = this.tune.texture;
    const area = `filterUnits="userSpaceOnUse" x="${f(box[0])}" y="${f(box[1])}" width="${f(box[2])}" height="${f(box[3])}" color-interpolation-filters="sRGB"`;
    const run = this.count++;
    const put = (key, body) => {
      art = `<g filter="${this.def(`${key}${run}`, (id) => `<filter id="${id}" ${area}>${body}</filter>`)}">${art}</g>`;
    };
    const noise = (fx, fy, o, seed) =>
      `<feTurbulence type="fractalNoise" baseFrequency="${f((fx / u) * 1000) / 1000} ${f((fy / u) * 1000) / 1000}" numOctaves="${o}" seed="${seed}"`;
    if (s.bloom)
      put(
        'bloom',
        `<feGaussianBlur stdDeviation="${2.6 * u}" result="b"/><feColorMatrix in="b" values="1.5 0 0 0 0 0 1.5 0 0 0 0 0 1.5 0 0 0 0 0 1 0"/><feBlend in="SourceGraphic" mode="screen"/>`,
      );
    if (s.rough && q)
      put(
        'rough',
        `${noise(0.03, 0.03, 2, 3)}/><feDisplacementMap in="SourceGraphic" scale="${f(2 * s.rough * u * q)}" xChannelSelector="R" yChannelSelector="G"${s.ghost ? ' result="a"' : ''}/>${s.ghost ? `${noise(0.018, 0.018, 2, 11)} result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${f(5 * u * q)}" xChannelSelector="G" yChannelSelector="R"/><feBlend in="a" mode="multiply"/><feComposite in2="a" operator="atop"/>` : ''}`,
      );
    // Pigment pools and lifts: noise darkens and lightens the paint.
    const pigment = (key, fx, fy, o, seed, lo, hi, amount) =>
      put(
        key,
        `${noise(fx, fy, o, seed)}/><feColorMatrix values="${[0, 1, 2].map(() => `0 ${hi - lo} 0 0 ${lo}`).join(' ')} 0 0 0 0 1" result="n"/><feComposite in="SourceGraphic" in2="n" operator="arithmetic" k1="${f(amount)}" k2="${f(1 - amount)}" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/>`,
      );
    if (s.wash && q) pigment('wash', 0.022, 0.04, 5, 8, 0.4, 1.6, Math.min(1, s.wash * q));
    if (s.grain && q) pigment('grain', 0.55, 0.55, 2, 5, 0.45, 1.55, Math.min(1, 0.55 * q));
    if (s.streak && q) pigment('streak', 0.005, 0.13, 2, 6, 0.1, 1.9, Math.min(1, s.streak * 3 * q));
    if (s.contour) {
      let reach = 0;
      const rings = s.contour.map(([c, w]) => [
        c.startsWith('two') ? this.two[+c[3]] : c,
        (reach += w * u * Math.max(0.4, this.tune.line)),
      ]);
      put(
        'contour',
        `${rings.map(([c, w], i) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${f(w / 1.3)}"/><feComponentTransfer result="r${i}"><feFuncA type="linear" slope="16" intercept="-1.1"/></feComponentTransfer><feFlood flood-color="${c}"/><feComposite in2="r${i}" operator="in" result="c${i}"/>`).join('')}${s.drop ? `<feGaussianBlur in="r${rings.length - 1}" stdDeviation="${f(2.4 * u)}"/><feOffset dx="${f(1.5 * u)}" dy="${f(3 * u)}" result="sb"/><feFlood flood-color="#000" flood-opacity="${s.drop}"/><feComposite in2="sb" operator="in" result="sh"/>` : ''}<feMerge>${s.drop ? '<feMergeNode in="sh"/>' : ''}${rings.map((_, i) => `<feMergeNode in="c${rings.length - 1 - i}"/>`).join('')}<feMergeNode in="SourceGraphic"/></feMerge>`,
      );
    }
    return art;
  }
  /** Space the die-cut edge needs outside the drawing. */
  get bleed() {
    return this.pass
      ? 0
      : (this.style.contour ?? []).reduce((a, [, w]) => a + w * this.u * Math.max(0.4, this.tune.line), 0) *
          1.1 +
          (this.style.drop ? 5 * this.u : 0);
  }
  get ground() {
    const g = this.style.ground;
    return g?.startsWith('two') ? this.two[+g[3]] : g;
  }
  get outer() {
    // Pixel art gets its outer line from pixel.js.
    if (this.style.pixel) return 'none';
    return this.pass
      ? 'none'
      : this.styleId === 'foil'
        ? this.two[0]
        : this.two
          ? this.two[1]
          : this.style.mono
            ? mix(this.style.mono, '#4a3c20', 0.35)
            : this.style.hatch
              ? '#17171b'
              : this.styleId === 'neon'
                ? '#8fa2ff'
                : this.styleId === 'parchment'
                  ? '#33261c'
                  : '#101014';
  }
}
