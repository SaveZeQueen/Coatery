// Heraldic tinctures. `cls` drives the rule of tincture: no metal on metal,
// no colour on colour. Mixed furs are exempt, as tradition allows.
export const TINCTURES = {
  or: { name: 'Or', cls: 'metal' },
  argent: { name: 'argent', cls: 'metal' },
  gules: { name: 'gules', cls: 'colour' },
  azure: { name: 'azure', cls: 'colour' },
  vert: { name: 'vert', cls: 'colour' },
  sable: { name: 'sable', cls: 'colour' },
  purpure: { name: 'purpure', cls: 'colour' },
  tenne: { name: 'tenné', cls: 'colour' },
  sanguine: { name: 'sanguine', cls: 'colour' },
  ermine: { name: 'ermine', cls: 'metal', fur: ['argent', 'sable'], cut: 'ermine' },
  erminois: { name: 'erminois', cls: 'metal', fur: ['or', 'sable'], cut: 'ermine' },
  ermines: { name: 'ermines', cls: 'colour', fur: ['sable', 'argent'], cut: 'ermine' },
  pean: { name: 'pean', cls: 'colour', fur: ['sable', 'or'], cut: 'ermine' },
  vair: { name: 'vair', cls: 'mixed', fur: ['argent', 'azure'], cut: 'vair' },
  potent: { name: 'potent', cls: 'mixed', fur: ['argent', 'azure'], cut: 'potent' },
};
export const SOLIDS = Object.keys(TINCTURES).filter((t) => !TINCTURES[t].fur);
export const METALS = SOLIDS.filter((t) => TINCTURES[t].cls === 'metal');
export const COLOURS = SOLIDS.filter((t) => TINCTURES[t].cls === 'colour');
export const FURS = Object.keys(TINCTURES).filter((t) => TINCTURES[t].fur);
/** The ground colour of a fur, or the tincture itself. */
export const solidOf = (t) => TINCTURES[t].fur?.[0] ?? t;

/** One palette, from nine colours in a fixed order. */
const p = (name, or, argent, gules, azure, vert, sable, purpure, tenne, sanguine) => ({
  name,
  or,
  argent,
  gules,
  azure,
  vert,
  sable,
  purpure,
  tenne,
  sanguine,
});

// Every palette keeps metals light and colours dark, so a coat that obeys the
// rule of tincture stays readable in all of them. test/ checks this.
export const PALETTES = {
  classic: p(
    'Classic',
    '#e8b923',
    '#f1f1ec',
    '#b8202c',
    '#1f4e9e',
    '#1d7a46',
    '#1b1b20',
    '#6e3079',
    '#b4591c',
    '#7c1d2b',
  ),
  manuscript: p(
    'Manuscript',
    '#d9a94a',
    '#ece2cb',
    '#a23a2c',
    '#34548a',
    '#4c7146',
    '#2b2522',
    '#6b4468',
    '#a5602f',
    '#74312c',
  ),
  vivid: p(
    'Vivid',
    '#ffc800',
    '#ffffff',
    '#e6193c',
    '#1555e0',
    '#0a8f4d',
    '#121218',
    '#8a2bc2',
    '#d1560a',
    '#96102e',
  ),
  nordic: p(
    'Nordic',
    '#d8c27a',
    '#e9eef0',
    '#9c3b43',
    '#2d5673',
    '#3b6b5e',
    '#22292f',
    '#56496f',
    '#99603f',
    '#69323d',
  ),
  ember: p(
    'Ember',
    '#f2a93b',
    '#f7dfc4',
    '#a51d14',
    '#3b3a5c',
    '#5c5a22',
    '#1d1211',
    '#662446',
    '#b34a10',
    '#6b1414',
  ),
  verdigris: p(
    'Verdigris',
    '#cfa75c',
    '#dfe9df',
    '#93402f',
    '#1f5f6b',
    '#2c6e57',
    '#18282a',
    '#4f4a6b',
    '#96592f',
    '#66302f',
  ),
  dusk: p(
    'Dusk',
    '#f0bf7a',
    '#ece4f1',
    '#a92f57',
    '#383f8c',
    '#2e6b72',
    '#1c1830',
    '#6a3594',
    '#ad4f4a',
    '#732348',
  ),
  meadow: p(
    'Meadow',
    '#f3cf55',
    '#fbf8e9',
    '#c1443a',
    '#2f6fa3',
    '#4a8431',
    '#2d3427',
    '#7d4b8a',
    '#b9672a',
    '#883038',
  ),
  noir: p(
    'Noir',
    '#c9b27c',
    '#e8e8e6',
    '#8a1c24',
    '#34383f',
    '#3c443d',
    '#121214',
    '#433a45',
    '#5a4a3c',
    '#511a20',
  ),
};

/** "#rrggbb" as [red, green, blue]. */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Mix colour a towards b by k, from 0 to 1. */
export const mix = (a, b, k) => {
  const x = rgb(a);
  const y = rgb(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
/** A colour in CIE Lab, where distance matches how different it looks. */
export function lab(hex) {
  const [r, g, b] = rgb(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** How different two colours look. About 2 is just visible. */
export const deltaE = (a, b) => {
  const x = lab(a);
  const y = lab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
/** How light a colour looks, from 0 to 100. */
export const lightness = (hex) => lab(hex)[0];
/** The solid tincture that looks most like a colour, leaving out any in `not`. */
export function nearestTincture(hex, palette = PALETTES.classic, not = []) {
  const list = SOLIDS.filter((t) => !not.includes(t));
  return list.reduce((a, b) => (deltaE(hex, palette[b]) < deltaE(hex, palette[a]) ? b : a));
}
