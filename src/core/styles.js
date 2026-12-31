// Rendering styles. A style decides how a tincture becomes paint and what is
// laid over the finished work; the geometry never changes between styles.
import { TINCTURES, mix, lightness } from './tinctures.js';

const metal = (t) => TINCTURES[t].cls === 'metal';
export const STYLES = {
  crafted: { name: 'Crafted', shadow: 0.28, rim: 0.2 },
  flat: { name: 'Flat' },
  enamel: { name: 'Enamel', shadow: 0.3, outline: { w: 1.5, of: (c) => mix(c, '#000000', 0.55) }, gradient: true, gloss: true },
  glass: { name: 'Stained glass', outline: { w: 3, of: () => '#14151a' }, glow: true, mottled: true },
  parchment: { name: 'Manuscript', outline: { w: 1.1, of: () => '#33261c' }, tone: (c) => mix(c, '#d8c39a', 0.2), rough: true, paper: true },
  embroidered: { name: 'Embroidered', shadow: 0.35, outline: { w: 1.6, of: (c) => mix(c, '#ffffff', 0.35), dash: '3 1.4' }, thread: true },
  neon: { name: 'Neon', outline: { w: 1.8, of: (c) => (lightness(c) < 32 ? mix(c, '#b9c4ff', 0.6) : c) }, tone: (c) => mix(c, '#090b14', 0.84), bloom: true },
  ink: { name: 'Ink', two: ['#f5f2e9', '#17171b'] },
  hatched: { name: 'Hatched', hatch: true, outline: { w: 1.3, of: () => '#1b1b1f' } },
};
// Internal passes that feed the 3D materials.
export const PASSES = { relief: { name: 'relief', pass: true }, metal: { name: 'metal', pass: true }, wax: { name: 'wax', shadow: 0.4, outline: { w: 0.9, of: (c) => mix(c, '#000000', 0.35) } } };

// Petra Sancta hatching: each tincture has its own line pattern.
const HATCH = {
  or: '<circle cx="1.6" cy="1.6" r=".75"/><circle cx="4.8" cy="4.8" r=".75"/>',
  argent: '', gules: '<path d="M1.6 0V6.4M4.8 0V6.4"/>', azure: '<path d="M0 1.6H6.4M0 4.8H6.4"/>',
  vert: '<path d="M-1.6 -1.6L8 8M-1.6 4.8L1.6 8M4.8 -1.6L8 1.6"/>', purpure: '<path d="M8 -1.6L-1.6 8M1.6 -1.6L-1.6 1.6M8 4.8L4.8 8"/>',
  sable: '<path d="M1.6 0V6.4M4.8 0V6.4M0 1.6H6.4M0 4.8H6.4"/>',
  tenne: '<path d="M8 -1.6L-1.6 8M1.6 -1.6L-1.6 1.6M8 4.8L4.8 8M0 3.2H6.4"/>', sanguine: '<path d="M-1.6 -1.6L8 8M8 -1.6L-1.6 8"/>',
};
// Relief height by layer, as grey levels.
const HEIGHT = { field: '#5a5a5a', piece: '#626262', edge: '#8a8a8a', ordinary: '#8c8c8c', charge: '#dcdcdc', detail: '#a6a6a6', accent: '#e8e8e8' };

/** Paint source for one drawing: resolves tinctures and collects <defs>. */
export class Paint {
  constructor(id, style, palette, unit = 1, waxColour) {
    Object.assign(this, { id, palette, u: unit, defs: new Map(), wax: waxColour, styleId: style });
    this.style = STYLES[style] ?? PASSES[style] ?? STYLES.crafted;
  }
  def(key, make) {
    const id = `${this.id}-${key}`;
    if (!this.defs.has(key)) { this.defs.set(key, ''); this.defs.set(key, make(id)); }
    return `url(#${id})`;
  }
  get defsMarkup() { return [...this.defs.values()].join(''); }
  /** Flat colour of a solid tincture in this style. */
  base(t) {
    t = TINCTURES[t].fur?.[0] ?? t;
    if (this.styleId === 'metal') return metal(t) ? '#0052ff' : '#009a00';
    if (this.styleId === 'wax') return mix(this.wax, metal(t) ? '#ffffff' : '#000000', metal(t) ? 0.16 : 0.14);
    if (this.style.two) return this.style.two[metal(t) ? 0 : 1];
    if (this.style.hatch) return '#faf8f1';
    const c = this.palette[t];
    return this.style.tone ? this.style.tone(c) : c;
  }
  /** Fill for a tincture on a layer (field, piece, ordinary, charge...). */
  fill(t, layer = 'field', k = 1) {
    if (this.styleId === 'relief') return HEIGHT[layer];
    const T = TINCTURES[t];
    if (T.fur && this.styleId !== 'metal' && this.styleId !== 'wax') return this.fur(t, T);
    // Charges are drawn in their own scaled box, so patterns must undo that scale.
    const own = layer === 'charge' ? `-${k.toFixed(2)}` : '';
    if (this.style.hatch && HATCH[t]) {
      const s = this.u / k;
      return this.def(`h-${t}${own}`, (id) => `<pattern id="${id}" width="6.4" height="6.4" patternUnits="userSpaceOnUse" patternTransform="scale(${0.8 * s})"><rect width="6.4" height="6.4" fill="#faf8f1"/><g fill="${t === 'or' ? '#1b1b1f' : 'none'}" ${t === 'or' ? '' : 'stroke="#1b1b1f" stroke-width=".75"'}>${HATCH[t]}</g></pattern>`);
    }
    const c = this.base(t);
    if (this.style.gradient) {
      const m = metal(t);
      const stops = m ? [[0, 0.5, '#ffffff'], [0.28, 0], [0.5, 0.28, '#6b4a1a'], [0.72, 0.1, '#ffffff'], [1, 0.32, '#4a3312']] : [[0, 0.2, '#ffffff'], [0.45, 0], [1, 0.32, '#000000']];
      const [a, bx, by] = own ? [-50, 50, 50] : [0, 200 * this.u, 240 * this.u];
      return this.def(`g-${t}${own && '-c'}`, (id) => `<linearGradient id="${id}" x1="${a}" y1="${a}" x2="${bx}" y2="${by}" gradientUnits="userSpaceOnUse">${stops.map(([o, k, w]) => `<stop offset="${o}" stop-color="${k ? mix(c, w, k) : c}"/>`).join('')}</linearGradient>`);
    }
    return c;
  }
  fur(t, T) {
    const [a, b] = T.fur, A = this.fill(a), B = this.style.hatch ? '#1b1b1f' : this.base(b), k = this.u;
    if (T.cut === 'ermine')
      return this.def(`f-${t}`, (id) => `<pattern id="${id}" width="40" height="48" patternUnits="userSpaceOnUse" patternTransform="translate(${100 * k} ${4 * k}) scale(${k * 0.86})"><rect width="40" height="48" fill="${A}"/><g fill="${B}">${[[0, 6], [40, 6], [20, 30]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0 0C1 7 3 11 7 15C4 14 2 14 0 17C-2 14 -4 14 -7 15C-3 11 -1 7 0 0Z"/><circle cx="${x}" cy="${y - 3.4}" r="1.9"/><circle cx="${x - 3.6}" cy="${y + 0.6}" r="1.9"/><circle cx="${x + 3.6}" cy="${y + 0.6}" r="1.9"/>`).join('')}</g></pattern>`);
    const d = T.cut === 'vair'
      ? 'M0 24L4 20V10L10 0L16 10V20L20 24ZM20 24L24 20V10L30 0L36 10V20L40 24ZM-10 48L-6 44V34L0 24L6 34V44L10 48ZM10 48L14 44V34L20 24L26 34V44L30 48ZM30 48L34 44V34L40 24L46 34V44L50 48Z'
      : 'M0 0H20V8H14V24H6V8H0ZM20 0H40V8H34V24H26V8H20ZM-10 24H10V32H4V48H-4V32H-10ZM10 24H30V32H24V48H16V32H10ZM30 24H50V32H44V48H36V32H30Z';
    return this.def(`f-${t}`, (id) => `<pattern id="${id}" width="40" height="48" patternUnits="userSpaceOnUse" patternTransform="scale(${k})"><rect width="40" height="48" fill="${A}"/><path d="${d}" fill="${B}"/></pattern>`);
  }
  /** Stroke attributes that outline a shape painted in tincture t. */
  stroke(t, scale = 1) {
    if (this.style.two) return ` stroke="${this.style.two[metal(TINCTURES[t].fur?.[0] ?? t) ? 1 : 0]}" stroke-width="${(1.3 * this.u) / scale}" paint-order="stroke" stroke-linejoin="round"`;
    const o = this.style.outline;
    if (!o) return '';
    const solid = TINCTURES[t].fur?.[0] ?? t, c = this.styleId === 'wax' ? this.base(solid) : this.palette[solid];
    return ` stroke="${o.of(c)}" stroke-width="${(2 * o.w * this.u) / scale}" paint-order="stroke" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash.split(' ').map((d) => (d * this.u) / scale).join(' ')}"` : ''}`;
  }
  shade(t) {
    if (this.styleId === 'relief') return HEIGHT.detail;
    if (this.styleId === 'metal') return '#00aa40';
    if (this.style.two || this.style.hatch) return this.style.two?.[metal(t) ? 1 : 0] ?? '#1b1b1f';
    if (this.styleId === 'neon') return this.style.outline.of(this.palette[t]);
    const c = this.base(t);
    return lightness(c) < 22 ? mix(c, '#ffffff', 0.3) : mix(c, '#0c0a14', 0.42);
  }
  /** Overlays that finish a clipped outline `d`. */
  finish(d, face) {
    const s = this.style, u = this.u, out = [];
    if (s.pass) return '';
    if (s.mottled) out.push(`<path d="${d}" fill="#fff" filter="${this.def('mottle', (id) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.03 / u}" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.6 0 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>`)}" opacity=".26"/>`);
    if (s.glow) out.push(`<path d="${d}" fill="${this.def('glow', (id) => `<radialGradient id="${id}" cx=".42" cy=".34" r=".75"><stop offset="0" stop-color="#fff8d8" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#05060f" stop-opacity=".5"/></radialGradient>`)}"/>`);
    if (s.paper) out.push(`<path d="${d}" fill="#000" filter="${this.def('paper', (id) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.09 / u} ${0.13 / u}" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .28  0 0 0 0 .18  0 0 0 0 .08  0 0 1.5 0 -.62"/><feComposite in2="SourceGraphic" operator="in"/></filter>`)}" opacity=".38"/>`);
    if (s.thread) out.push(`<path d="${d}" fill="${this.def('thread', (id) => `<pattern id="${id}" width="2.4" height="7" patternUnits="userSpaceOnUse" patternTransform="scale(${u}) rotate(28)"><path d="M.5 0V6.4M1.7 3.4V7M1.7 0V2.8" stroke="#fff" stroke-opacity=".24" stroke-width=".6"/><path d="M1.1 0V7M2.3 0V7" stroke="#000" stroke-opacity=".26" stroke-width=".5"/></pattern>`)}"/>`);
    if (s.gloss && !face) out.push(`<path d="${d}" fill="${this.def('gloss', (id) => `<linearGradient id="${id}" x1=".1" y1="0" x2=".55" y2=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".42" stop-color="#fff" stop-opacity=".08"/><stop offset=".43" stop-color="#fff" stop-opacity="0"/></linearGradient>`)}"/>`);
    if (s.rim && !face) out.push(`<path d="${d}" fill="none" stroke="#0b0a12" stroke-opacity="${s.rim}" stroke-width="${17 * u}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="${3 * u}"/>`);
    return out.join('');
  }
  get outer() { return this.style.two || this.style.hatch ? '#17171b' : this.styleId === 'neon' ? '#8fa2ff' : this.styleId === 'parchment' ? '#33261c' : '#101014'; }
}
