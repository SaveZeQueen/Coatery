// House names and mottoes, themselves grown from small grammars.
import { CHARGES } from './charges.js';

const HEAD = [
  'Al',
  'Bra',
  'Cael',
  'Dor',
  'El',
  'Fen',
  'Gar',
  'Hal',
  'Is',
  'Kest',
  'Lor',
  'Mar',
  'Nor',
  'Os',
  'Pel',
  'Quen',
  'Rav',
  'Sel',
  'Thorn',
  'Ul',
  'Var',
  'Wyn',
  'Yr',
  'Zan',
  'Ash',
  'Black',
  'Stone',
  'Wolf',
  'Raven',
  'Gold',
];
const MID = ['', '', '', 'a', 'e', 'i', 'en', 'er', 'an', 'or', 'is'];
const TAIL = [
  'mont',
  'wick',
  'holt',
  'mere',
  'gard',
  'ford',
  'dell',
  'bourne',
  'croft',
  'stead',
  'haven',
  'march',
  'thorpe',
  'vale',
  'more',
  'ric',
  'wyn',
  'moor',
];
const ADJ = [
  'Silent',
  'Iron',
  'Gilded',
  'Broken',
  'Last',
  'Burning',
  'Pale',
  'Hollow',
  'Sworn',
  'Wandering',
  'Crimson',
  'Northern',
  'Drowned',
  'Free',
];
const PLAIN = {
  'stag-head': 'Stag',
  'wolf-head': 'Wolf',
  'lion-passant': 'Lion',
  'lion-passant-guardant': 'Lion',
  'boar-head': 'Boar',
  'horse-head': 'Horse',
  'bull-head': 'Bull',
  'bear-paw': 'Bear',
  eye: 'Eye',
  'compass-star': 'Compass',
  sun: 'Sun',
  garb: 'Sheaf',
  pheon: 'Arrow',
  helm: 'Helm',
  torch: 'Torch',
  hand: 'Hand',
  book: 'Book',
  escallop: 'Shell',
  ship: 'Ship',
  gear: 'Cog',
  axe: 'Axe',
  hammer: 'Hammer',
  bow: 'Bow',
  spear: 'Spear',
  oak: 'Oak',
  pine: 'Pine',
  lightning: 'Storm',
  mullet: 'Star',
  'mullet-six': 'Star',
  'mullet-eight': 'Star',
  'mullet-pierced': 'Spur',
  roundel: 'Orb',
  annulet: 'Ring',
  estoile: 'Star',
  flame: 'Flame',
};
/** Capital first letter. */
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** A made-up place name. */
const place = (r) => {
  const h = r.pick(HEAD);
  const t = r.pick(TAIL);
  let m = r.pick(MID);
  if (/[aeiou]$/.test(h) && /^[aeiou]/.test(m)) m = 'n';
  return (h + m + t).replace(/(.)\1\1/g, '$1$1');
};
/** The short name of a symbol, for use in the name of a house. */
const beastName = (id) => {
  if (PLAIN[id]) return PLAIN[id];
  if (id.startsWith('cross')) return 'Cross';
  if (CHARGES[id]?.noun) return CHARGES[id].noun;
  const w = CHARGES[id]?.one.split(' ') ?? ['Shield'];
  return cap(w[0]);
};
/** A name for the bearer, sometimes taken from the main symbol. */
export function makeName(r, charge) {
  const b = charge && beastName(charge);
  return r.weighted([
    [5, () => `House ${place(r)}`],
    [2, () => place(r)],
    [b ? 3 : 0, () => `Order of the ${r.pick(ADJ)} ${b}`],
    [1.4, () => `The ${place(r)} Company`],
    [1, () => `The ${r.pick(ADJ)} Guard`],
    [b ? 1 : 0, () => `${b} of ${place(r)}`],
    [1, () => `Free City of ${place(r)}`],
  ])();
}

const ABL = [
  'virtute',
  'fide',
  'labore',
  'constantia',
  'honore',
  'prudentia',
  'fortitudine',
  'silentio',
  'ferro',
  'vigilantia',
  'igne',
  'sapientia',
];
const ACC = ['aspera', 'ignem', 'umbras', 'undas', 'noctem', 'ardua', 'bellum'];
const GOAL = ['lucem', 'astra', 'gloriam', 'pacem', 'victoriam', 'libertatem'];
const NOM = ['veritas', 'fides', 'patientia', 'virtus', 'constantia'];
const IS = ['fidelis', 'vigilans', 'paratus', 'fortis', 'liber', 'idem'];
/** A short motto in Latin or English. */
export function makeMotto(r) {
  const two = () => {
    const a = r.pick(ABL);
    let b;
    do b = r.pick(ABL);
    while (b === a);
    return [a, b];
  };
  return cap(
    r.weighted([
      [3, () => two().join(' et ')],
      [3, () => `per ${r.pick(ACC)} ad ${r.pick(GOAL)}`],
      [2, () => `${r.pick(NOM)} vincit omnia`],
      [2, () => `semper ${r.pick(IS)}`],
      [
        1.5,
        () => {
          const [a, b] = two();
          return `non ${a} sed ${b}`;
        },
      ],
      [1, () => `ad ${r.pick(GOAL)}`],
    ])(),
  );
}
