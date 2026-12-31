// Plain names for the parts of a drawing.
const WORDS = {
  field: 'Field',
  ordinary: 'Band',
  charges: 'Symbol',
  on: 'Symbol on the band',
  semy: 'Scattered symbol',
  edge: 'Edge',
  helm: 'Helm',
  'helm.bars': 'Helm bars',
  crest: 'Crest',
  mantle: 'Mantling',
  ribbon: 'Lower ribbon',
  banner: 'Upper ribbon',
  torse: 'Torse',
  crown: 'Crown',
  frame: 'Frame',
  stand: 'Ground',
  border: 'Border',
  wax: 'Wax',
  wing: 'Wing',
  laurel: 'Laurel',
  rim: 'Rim',
  rim2: 'Inner rim',
  band: 'Ring',
  studs: 'Studs',
  cloth: 'Cloth',
  trim: 'Trim',
  pole: 'Pole',
  finial: 'Finial',
  rod: 'Rod',
  knobs: 'Knobs',
  emblem: 'Emblem',
  pips: 'Stars',
  back: 'Backdrop',
  flank: 'Crest sides',
  dots: 'Dots',
  name: 'Name',
  motto: 'Motto',
  hoist: 'Hoist',
  disc: 'Disc',
};
/** A readable name for a part, from its key: "charges.0" gives "Symbol". */
export function labelOf(key) {
  let k = key;
  let where = '';
  const q = /^(p0|p1|over)\./.exec(k);
  if (q) {
    where = { p0: ', first arms', p1: ', second arms', over: ', centre shield' }[q[1]];
    k = k.slice(q[0].length);
  }
  const p = k.split('.');
  if (p[0] === 'supporter')
    return `${p[1] === 'l' ? 'Left' : 'Right'} supporter${p.at(-1) === 'a' ? ' details' : ''}`;
  if (p[0] === 'layer') return `Added layer${p.at(-1) === 'a' ? ' details' : ''}`;
  if (p[0] === 'edge' && p[2] === 'on')
    return `Symbol on the edge ${+p[3] + 1}${p[4] ? ' details' : ''}${where}`;
  const n = p.find((x, i) => i && /^\d+$/.test(x));
  const tail =
    p.at(-1) === 'a' && ['charges', 'on', 'semy', 'crest', 'emblem'].includes(p[0])
      ? ' details'
      : p.at(-1) === 'text'
        ? ' lettering'
        : '';
  return `${WORDS[p[0]] ?? p[0][0].toUpperCase() + p[0].slice(1)}${n != null && p[0] !== 'crest' ? ` ${+n + 1}` : p.length > 1 && !tail && /^[a-z]+$/.test(p[1]) && p[1].length < 3 ? ` ${p[1]}` : ''}${tail}${where}`;
}
