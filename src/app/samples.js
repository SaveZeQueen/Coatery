// Example pictures for choices that are not about the arms being edited: the
// filters in Explore, the rules for new arms, materials and lights.
import { generate, DIVISIONS, VARIATIONS, ORDINARIES, PERIPHERALS, TINCTURES } from '../core/index.js';
import { FINISHES } from './models.js';
import { LIGHTS } from './viewer.js';
import { h } from './ui.js';

const LOOK = { form: 'shield', style: 'crafted', palette: 'classic', shape: 'heater' };
/** A very plain coat with one thing changed. */
const coat = (change) => ({
  seed: 'sample',
  name: 'Example',
  motto: '',
  blazon: '',
  coat: {
    type: 'simple',
    field: { type: 'plain', t: 'argent' },
    ordinary: null,
    charges: null,
    edges: [],
    ...change,
  },
});
const field = (v) => {
  const D = DIVISIONS[v];
  const V = VARIATIONS[v];
  if (D)
    return {
      type: 'division',
      kind: v,
      line: 'straight',
      t: D.three ? ['or', 'azure', 'gules'] : ['azure', 'or'],
    };
  if (V)
    return {
      type: 'variation',
      kind: v,
      n: V.count ? V.count[0] : 0,
      line: 'straight',
      t: ['argent', 'azure'],
    };
  if (v === 'semy') return { type: 'semy', t: 'azure', charge: 'fleur-de-lis', ct: 'or' };
  return { type: 'plain', t: TINCTURES[v] ? v : 'argent' };
};
const band = (kind, line = 'straight') => ({ kind, line, t: 'gules', on: null });
/** The same arms with more and more added. */
const RICHER = [
  'Azure, a chevron Or.',
  'Azure, a chevron Or between three mullets Or.',
  'Azure, a chevron Or between three mullets Or, a bordure argent.',
  'Per pale azure and gules, a chevron Or between three mullets Or, a bordure argent.',
  'Per pale azure and gules, a chevron Or charged with three roses gules between three mullets Or, a bordure argent.',
];
/** One coat, two side by side, and four in quarters. */
const JOINED = {
  simple: 'Azure, a lion rampant Or.',
  impaled: 'Impaled: dexter, Azure, a lion rampant Or; sinister, Argent, a cross gules.',
  quarterly: 'Quarterly: 1st and 4th, Azure, a lion rampant Or; 2nd and 3rd, Argent, a cross gules.',
};
/** A symbol that shows a theme well. */
const THEMED = {
  air: 'eagle',
  arcane: 'wizard-hat',
  beast: 'lion',
  celestial: 'moon-star',
  class: 'greataxe',
  craft: 'gear',
  faith: 'candle',
  fantasy: 'dragon',
  flora: 'rose-stem',
  geometric: 'lozenge',
  martial: 'crossed-swords',
  nature: 'maple-leaf',
  people: 'elf',
  sea: 'seahorse',
  shadow: 'hood',
};
/** An example of each rule or filter, by its key in GRAMMAR. */
const EXAMPLE = {
  field: (v) => coat({ field: field(v) }),
  ordinary: (v) => coat({ ordinary: ORDINARIES[v] ? band(v) : null }),
  line: (v) => coat({ ordinary: band('fess', v) }),
  edge: (v) => coat({ edges: PERIPHERALS[v] ? [{ ...band(v), t: 'azure' }] : [] }),
  count: (v) => coat({ charges: { n: +v, charge: 'mullet', t: 'azure' } }),
  theme: (v) => coat({ field: { type: 'plain', t: 'azure' }, charges: { n: 1, charge: THEMED[v], t: 'or' } }),
  complexity: (v) => generate('example', { blazon: RICHER[v - 1] }),
  marshal: (v) => generate('example', { blazon: JOINED[v] }),
};
/** The picture for choice `v` of rule `k`, or null where the seed decides. */
export const example = (k, colors) => (v) =>
  v
    ? {
        key: JSON.stringify(['example', k, v, colors]),
        job: { design: EXAMPLE[k](v), look: { ...LOOK, colors } },
      }
    : null;

/** A coat drawn in one of the forms, for the menu of what Explore shows. */
export const inForm = (form) => ({
  key: `form|${form}`,
  job: {
    design: generate('example', { blazon: 'Azure, a lion rampant Or.', name: 'Example' }),
    look: { ...LOOK, form, shape: '' },
  },
});

/** A ball of a material, lit from the upper left. */
const ball = (background, shine = 0.85) =>
  h('i.ball', {
    style: `background: radial-gradient(circle at 34% 28%, rgb(255 255 255 / ${shine}), transparent 34%), radial-gradient(circle at 40% 36%, transparent 40%, rgb(0 0 0 / 0.62)), ${background}`,
  });
const GOLD = FINISHES.gold.color;
const PAINT = '#b8202c';
/** What an object is made of. */
export const finishBall = (v) => {
  const F = FINISHES[v];
  if (!F?.color) return ball(`linear-gradient(115deg, ${GOLD} 50%, ${PAINT} 50%)`);
  const grain = F.streak
    ? 'repeating-linear-gradient(100deg, rgb(40 16 0 / 0.32) 0 2px, transparent 2px 7px), '
    : '';
  return ball(grain + F.color, F.metalness ? 0.9 : F.roughness > 0.6 ? 0.12 : 0.6);
};
/** How paint sits on it. */
export const coatBall = (v) =>
  ball(
    {
      full: PAINT,
      bare: GOLD,
      worn: `radial-gradient(circle at 70% 62%, ${GOLD} 11%, transparent 12%), radial-gradient(circle at 24% 66%, ${GOLD} 8%, transparent 9%), radial-gradient(circle at 56% 22%, ${GOLD} 9%, transparent 10%), linear-gradient(${PAINT}, ${PAINT})`,
    }[v] ?? `linear-gradient(115deg, ${GOLD} 50%, ${PAINT} 50%)`,
  );
/** A plain ball under each light. */
export const lightBall = (v) => {
  const L = LIGHTS[v] ?? LIGHTS.studio;
  const x = 50 + L.at[0] * 8;
  const y = 50 - L.at[1] * 8;
  const tint = L.color ?? '#ffffff';
  const dark = Math.round((1 - Math.min(1, L.env * 0.8)) * 90);
  return h('i.ball', {
    style: `background: radial-gradient(circle at ${x}% ${y}%, ${tint}, color-mix(in srgb, ${tint} 62%, #8d8a84) 38%, color-mix(in srgb, #000 ${dark}%, #8d8a84) 88%)`,
  });
};
