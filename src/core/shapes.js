// Outlines for every form, each drawn in its own w x h box starting at 0,0.
import { flatten, toPath } from './geom.js';

const PI = Math.PI;
/** A regular polygon with n sides. */
const ngon = (n, r, rot = 0) =>
  'M' +
  Array.from({ length: n }, (_, i) => {
    const a = rot - PI / 2 + (2 * PI * i) / n;
    return `${110 + r * Math.cos(a)} ${110 + r * Math.sin(a)}`;
  }).join('L') +
  'Z';
/** A circle with n soft waves round its edge. */
const wave = (n, r, amp, pow = 1) =>
  'M' +
  Array.from({ length: n * 14 }, (_, i) => {
    const a = -PI / 2 + (2 * PI * i) / (n * 14);
    const k = r + amp * (2 * Math.abs(Math.cos((a + PI / 2) * n * 0.5)) ** pow - 1);
    return `${110 + k * Math.cos(a)} ${110 + k * Math.sin(a)}`;
  }).join('L') +
  'Z';
/** An ellipse as path data. */
const ellipse = (cx, cy, rx, ry) => {
  const k = 0.5523;
  return `M${cx} ${cy - ry}C${cx + k * rx} ${cy - ry} ${cx + rx} ${cy - k * ry} ${cx + rx} ${cy}C${cx + rx} ${cy + k * ry} ${cx + k * rx} ${cy + ry} ${cx} ${cy + ry}C${cx - k * rx} ${cy + ry} ${cx - rx} ${cy + k * ry} ${cx - rx} ${cy}C${cx - rx} ${cy - k * ry} ${cx - k * rx} ${cy - ry} ${cx} ${cy - ry}Z`;
};
/** A table of outlines from short [id, name, path, weight] entries. */
const set = (w, h, list) =>
  Object.fromEntries(
    list.map(([id, name, d, weight = 1]) => {
      const poly = flatten(d, 16)[0];
      return [
        id,
        {
          id,
          name,
          w: Math.min(w, Math.max(...poly.map((p) => p[0])) + (w < 300 ? w : 0)),
          h,
          poly,
          d: toPath([poly]),
          weight,
        },
      ];
    }),
  );

export const SHAPES = {
  shield: set(200, 240, [
    ['heater', 'Heater', 'M0 0H200V96C200 160 160 210 100 240C40 210 0 160 0 96Z', 3],
    [
      'french',
      'French',
      'M0 0H200V196C200 224 176 228 144 228C118 228 106 232 100 240C94 232 82 228 56 228C24 228 0 224 0 196Z',
      1.5,
    ],
    ['spanish', 'Spanish', 'M0 0H200V140C200 196 156 240 100 240C44 240 0 196 0 140Z', 2],
    [
      'english',
      'English',
      'M0 0C30 14 70 14 100 0C130 14 170 14 200 0C190 24 190 44 194 72C206 156 160 204 100 240C40 204 -6 156 6 72C10 44 10 24 0 0Z',
      1.4,
    ],
    [
      'swiss',
      'Swiss',
      'M0 6C34 18 70 14 100 0C130 14 166 18 200 6V110C200 172 160 214 100 240C40 214 0 172 0 110Z',
      1.4,
    ],
    [
      'curved',
      'Curved heater',
      'M0 14C60 -4 140 -4 200 14V90C200 156 162 204 100 240C38 204 0 156 0 90Z',
      1.6,
    ],
    [
      'tournament',
      'Tournament',
      'M0 0H58C62 34 92 34 98 0H200V120C200 176 162 214 100 240C38 214 0 176 0 120Z',
      0.9,
    ],
    [
      'kite',
      'Kite',
      'M100 0C150 0 184 32 184 76C184 132 136 196 100 240C64 196 16 132 16 76C16 32 50 0 100 0Z',
      1,
    ],
    ['norse', 'Round', ellipse(100, 120, 100, 100), 0.9],
    ['oval', 'Oval', ellipse(100, 120, 96, 120), 0.7],
    ['lozenge', 'Lozenge', 'M100 0L200 120L100 240L0 120Z', 0.7],
    [
      'italian',
      'Horse-head',
      'M60 0C80 12 120 12 140 0C152 20 172 26 192 24C200 60 176 78 180 112C186 164 148 212 100 240C52 212 14 164 20 112C24 78 0 60 8 24C28 26 48 20 60 0Z',
      0.9,
    ],
    [
      'polish',
      'Polish',
      'M22 0C60 16 140 16 178 0C174 24 186 36 200 40C180 70 182 96 192 124C204 178 160 220 100 240C40 220 -4 178 8 124C18 96 20 70 0 40C14 36 26 24 22 0Z',
      0.9,
    ],
    [
      'cartouche',
      'Cartouche',
      'M100 0C118 14 150 6 176 10C172 30 200 40 194 70C184 90 200 110 198 140C196 184 150 206 100 240C50 206 4 184 2 140C0 110 16 90 6 70C0 40 28 30 24 10C50 6 82 14 100 0Z',
      0.8,
    ],
    ['bastion', 'Bastion', 'M30 0H170L200 30V150L100 240L0 150V30Z', 0.8],
    ['talon', 'Talon', 'M0 0L58 20H142L200 0L186 128L100 240L14 128Z', 0.7],
  ]),
  banner: set(200, 340, [
    ['straight', 'Straight', 'M0 0H200V340H0Z', 1],
    ['pointed', 'Pointed', 'M0 0H200V270L100 340L0 270Z', 1.6],
    ['swallowtail', 'Swallowtail', 'M0 0H200V340L100 270L0 340Z', 1.6],
    ['tongue', 'Tongue', 'M0 0H200V240C200 300 156 340 100 340C44 340 0 300 0 240Z', 1],
    [
      'gonfalon',
      'Three tails',
      'M0 0H200V300C200 324 144 324 138 296C136 286 130 286 128 296V312C126 350 74 350 72 312V296C70 286 64 286 62 296C56 324 0 324 0 300Z',
      1.4,
    ],
    ['dagged', 'Dagged', 'M0 0H200V290L175 330L150 290L125 330L100 290L75 330L50 290L25 330L0 290Z', 1],
    ['ogee', 'Ogee', 'M0 0H200V236C200 290 120 280 100 340C80 280 0 290 0 236Z', 1],
  ]),
  flag: set(320, 200, [
    ['ensign', 'Ensign', 'M0 0H320V200H0Z', 2.4],
    ['square', 'Heraldic banner', 'M0 0H230V200H0Z', 1],
    ['swallow', 'Swallowtail', 'M0 0H320L262 100L320 200H0Z', 1.3],
    ['pennon', 'Pennon', 'M0 0L320 100L0 200Z', 0.7],
    ['burgee', 'Burgee', 'M0 0L320 36L262 100L320 164L0 200Z', 0.8],
    [
      'guidon',
      'Guidon',
      'M0 0H262C304 0 320 24 320 50C320 78 296 96 262 100C296 104 320 122 320 150C320 176 304 200 262 200H0Z',
      0.9,
    ],
  ]),
  badge: set(220, 220, [
    ['round', 'Round', ellipse(110, 110, 102, 102), 2],
    ['hex', 'Hexagon', ngon(6, 108), 1.3],
    ['octagon', 'Octagon', ngon(8, 108, PI / 8), 1],
    ['cog', 'Cog', wave(12, 101, 6, 0.5), 0.8],
    ['scallop', 'Scalloped', wave(16, 103, 4.5), 1],
    [
      'star',
      'Sheriff star',
      'M' +
        Array.from({ length: 16 }, (_, i) => {
          const a = -PI / 2 + (i * PI) / 8;
          const r = i % 2 ? 88 : 109;
          return `${110 + r * Math.cos(a)} ${110 + r * Math.sin(a)}`;
        }).join('L') +
        'Z',
      0.9,
    ],
    ['quatre', 'Quatrefoil', wave(4, 94, 14, 1), 0.8],
    ['lozenge', 'Lozenge', 'M110 2L218 110L110 218L2 110Z', 0.6],
    ['crest', 'Crest shield', 'M16 8H204V104C204 158 166 194 110 218C54 194 16 158 16 104Z', 1.2],
  ]),
  icon: set(220, 220, [
    [
      'tile',
      'Tile',
      'M58 4H162C200 4 216 20 216 58V162C216 200 200 216 162 216H58C20 216 4 200 4 162V58C4 20 20 4 58 4Z',
      2,
    ],
    ['coin', 'Coin', ellipse(110, 110, 106, 106), 1.4],
    ['hex', 'Hexagon', ngon(6, 108), 1],
    [
      'diamond',
      'Diamond',
      'M94 12C104 2 116 2 126 12L208 94C218 104 218 116 208 126L126 208C116 218 104 218 94 208L12 126C2 116 2 104 12 94Z',
      0.8,
    ],
    ['ward', 'Ward', 'M20 10H200V112C200 166 164 196 110 216C56 196 20 166 20 112Z', 1],
  ]),
  seal: set(260, 260, [
    ['great', 'Great seal', ellipse(130, 130, 92, 92), 2],
    [
      'vesica',
      'Vesica',
      'M130 26C176 60 198 94 198 130C198 166 176 200 130 234C84 200 62 166 62 130C62 94 84 60 130 26Z',
      0.8,
    ],
    ['signet', 'Signet', 'M84 44H176L216 84V176L176 216H84L44 176V84Z', 1],
  ]),
  token: set(220, 300, [
    ['coin', 'Coin', ellipse(110, 110, 106, 106), 2],
    ['hex', 'Hex tile', ngon(6, 109), 1.6],
    ['square', 'Square tile', 'M22 4H198L216 22V198L198 216H22L4 198V22Z', 1],
    ['counter', 'Shield counter', 'M14 6H206V112C206 166 166 196 110 216C54 196 14 166 14 112Z', 1],
    ['octagon', 'Octagon', ngon(8, 109, PI / 8), 0.7],
    ['standee', 'Standing piece', 'M14 296V104C14 44 52 6 110 4C168 6 206 44 206 104V296Z', 1.4],
  ]),
};
for (const s of Object.values(SHAPES.token)) if (s.id !== 'standee') s.h = 220;
SHAPES.arms = SHAPES.shield;
export const FORMS = ['shield', 'arms', 'banner', 'flag', 'badge', 'icon', 'seal', 'token'];
