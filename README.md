# Coatery

Coatery grows coats of arms from a heraldic grammar and draws them as SVG on the fly. One seed gives you a matching set: shield, full arms, banner, flag, faction badge, icon and wax seal. The app shows each of them in 3D.

![A roll of generated shields](docs/roll.png)

![One coat in all seven forms](docs/forms.png)

## Run it

You need Node 20.19 or newer.

```sh
npm install
npm run dev
```

Open the address it prints.

- **Grant new arms** (or the space bar) grows a new coat.
- Lock any choice on the left, such as the field, symbol or palette, and the grammar works around it.
- Edit the blazon and the arms follow. Mistakes are explained under the box.
- Drag to turn the 3D model, scroll to zoom, double-click to reset.
- **Roll of arms** shows many coats at once.
- Save as SVG, PNG or a GLB 3D model. The address holds the whole design, so **Copy link** shares it.

## What it can make

| | |
|---|---|
| Forms | shield, full arms (helm, crest, mantling, supporters, motto), banner, flag, badge, icon, wax seal |
| Outlines | 16 shields, 7 banners, 6 flags, 9 badges, 5 icons, 3 seals |
| Fields | plain, 6 furs, 12 divisions, 11 patterns, semy |
| Ordinaries and edges | 16 ordinaries, 6 edges, 12 line styles |
| Symbols | 88, all drawn in code |
| Styles | crafted, flat, enamel, stained glass, manuscript, embroidered, neon, ink, hatched |
| Palettes | 9 |
| 3D finishes | painted and gilt, bronze, steel, gold, stone, oak |

## Use it as a library

The core in `src/core` has no dependencies and needs no browser.

```js
import { generate, render } from './src/core/index.js';

const arms = generate('house-varen', { theme: 'beast', complexity: 3 });
arms.blazon; // the formal description
arms.coat;   // the syntax tree

const svg = render(arms, { form: 'banner', style: 'enamel', palette: 'vivid' });

// Or start from a blazon
const mine = generate('any-seed', { blazon: 'Azure, a bend Or between two mullets argent' });
```

The same seed and options always give the same result.

`generate(seed, options)` accepts `complexity` (1 to 5), `field`, `ordinary`, `line`, `charge`, `count`, `theme`, `edge`, `marshal` (`simple`, `quarterly`, `impaled`), `tinctures` (a list), `strict`, `blazon`, `name` and `motto`.

`render(design, options)` accepts `form`, `style`, `palette`, `shape` and `width`. Leave any out and the seed decides.

## Use it from the command line

```sh
node bin/coatery.js --seed guilds --count 20 --form all --theme craft --png 512
node bin/coatery.js --blazon "Gules, on a chevron argent three mullets sable"
node bin/coatery.js --help
```

Files go to `out/`, with an `index.json` that lists every name, motto and blazon.

## How it works

1. `grammar.js` expands weighted rules into a small syntax tree: a coat is a field, perhaps an ordinary, charges and edges. It keeps the rule of tincture (no metal on metal, no colour on colour) unless you switch that off.
2. `blazon.js` writes the tree as a blazon and reads a blazon back into the same tree.
3. `field.js` and `geom.js` turn the tree into geometry for any outline, and find the largest size at which the charges fit.
4. `styles.js` and `render.js` paint that geometry as SVG.
5. The app renders each design again as a height map and a metal map, and `models.js` builds the 3D model from them.

To add a symbol, add one `def(...)` call in `src/core/charges.js`. It then appears in the grammar, the blazon reader and the app.

## Limits

- The blazon reader covers what the grammar can write, plus some common wording. It allows one ordinary and one group of charges per coat.
- On flags with a cut or pointed fly, charges that would not fit in the tip are left out.
- SVG lettering uses the Grenze font. The app embeds it when saving; the command line does not, so those files fall back to a system serif.
- GLB files hold a still pose of flags and banners.

## Test

```sh
npm test
```
