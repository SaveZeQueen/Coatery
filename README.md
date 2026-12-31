<img src="public/logo.svg" alt="" width="72">

# Coatery

Coatery grows coats of arms from a heraldic grammar and draws them as SVG on the fly. One seed gives you a matching set: shield, full arms, banner, flag, faction badge, icon, wax seal and board piece. Edit any part by hand, view it in 3D, and keep the ones you like in a library.

![Full arms in every drawing style](docs/roll.png)

![One coat in all eight forms](docs/forms.png)

![Wax seals, board pieces and plant borders](docs/pieces.png)

**Try it: https://savezequeen.github.io/Coatery/**

## Run it

You need Node 20.19 or newer.

```sh
npm install
npm run dev
```

Open the address it prints. The front page grows arms from any name you type, and leads into the editor. The sun and moon button switches between the dark theme (the default) and the light one.

### Create

- **New arms** (or the space bar) grows a new coat.
- **Arms** sets the field, bands, symbols and edges, combines several coats, and holds the blazon, which you can edit as text.
- **Style** and **Colours** change the look. Every colour can be replaced, for the whole design or for one area.
- **Dressing** picks the helm, crest, mantling, supporters, backdrop, frame, border and wax.
- **Text** sets the name, motto and font. You can add your own TTF, OTF, WOFF or WOFF2 font.
- **Layers** adds symbols and words anywhere, and moves the arms' own symbols.
- **3D** sets the material, paint, light and quality.

On the drawing, **Select** (V) picks a part to recolour or move by dragging or with the arrow keys. **Fill** (F) paints single areas. Ctrl+Z undoes.

### Explore and Library

**Explore** is an endless page of new coats. **Save to library** (Ctrl+S) keeps a coat in this browser. Clearing the browser's site data removes the library, so use **Save a backup** to keep a copy or move it to another computer.

### Export

Save as SVG, PNG up to 4096 pixels, a GLB 3D model, or a picture of the 3D view. The address holds the design, so a copied link shares it. A font you uploaded is not part of the link.

## What it can make

| | |
|---|---|
| Forms | shield, full arms, banner, flag, badge, icon, wax seal, board piece |
| Outlines | 16 shields, 7 banners, 6 flags, 9 badges, 5 icons, 3 seals, 6 board pieces |
| Fields | plain, 6 furs, 12 divisions, 11 patterns, semy |
| Ordinaries and edges | 16 ordinaries, 6 edges, 12 line styles |
| Symbols | 152, all drawn in code, including fantasy classes, peoples and creatures |
| Styles | 23: classic, painted and metal, drawn (pen, pencil, marker, engraving), and print (sticker, logo, stamp, foil, emboss) |
| Borders | 13: eight plants, an illuminated frame, knotwork, corners, beads, rope |
| Wax | round, dripping, poured, overflowing, splattered |
| Palettes and fonts | 9 palettes, 10 fonts |
| 3D materials | gilt and paint, gold, silver, bronze, copper, steel, iron, stone, oak, ceramic; painted all over, with metals left bare, worn, or unpainted |

## 3D quality

The 3D tab has presets and separate sliders for mesh detail, relief height and softness, edge rounding, outline smoothing, thickness, surface texture and cloth detail. The settings are kept per browser and are not part of a shared link. The highest settings can pass a million triangles and take several seconds to build.

## Use it as a library

The core in `src/core` has no dependencies and needs no browser.

```js
import { generate, render } from './src/core/index.js';

const arms = generate('house-varen', { theme: 'beast', complexity: 3 });
arms.blazon; // the formal description
arms.coat;   // the syntax tree

const svg = render(arms, {
  form: 'arms',
  style: 'engraved',
  parts: { mantle: 'acanthus', supporters: 'lion', border: 'ivy' },
  colors: { gules: '#8c1f2b' },
});

// Or start from a blazon
const mine = generate('any-seed', { blazon: 'Azure, a bend Or between two mullets argent' });
```

The same seed and options always give the same result.

`generate(seed, options)` accepts `complexity` (1 to 5), `field`, `ordinary`, `line`, `charge`, `count`, `theme`, `edge`, `marshal` (`simple`, `quarterly`, `impaled`), `tinctures` (a list), `strict`, `blazon`, `name` and `motto`.

`render(design, options)` accepts `form`, `style`, `palette`, `shape`, `font`, `width`, `parts`, `colors`, `fills`, `layers`, `nudge`, `tune` and `ground`. Leave any out and the seed decides. The comment above `render` in `src/core/render.js` describes each one.

## Use it from the command line

```sh
node bin/coatery.js --seed guilds --count 20 --form all --theme craft --png 512
node bin/coatery.js --form seal --wax dripping
node bin/coatery.js --blazon "Gules, on a chevron argent three mullets sable"
node bin/coatery.js --help
```

Files go to `out/`, with an `index.json` that lists every name, motto and blazon.

## How it works

1. `grammar.js` expands weighted rules into a small syntax tree: a coat is a field, perhaps an ordinary, charges and edges. It keeps the rule of tincture (no metal on metal, no colour on colour) unless you switch that off.
2. `blazon.js` writes the tree as a blazon and reads a blazon back into the same tree.
3. `field.js` and `geom.js` turn the tree into geometry for any outline, and find the largest size at which the charges fit.
4. `ornament.js` grows the mantling, ribbons, plants, borders and wax. `styles.js` and `render.js` paint everything as SVG.
5. The app renders each design again as a height map and a metal map. `mesh.js` traces a smooth outline and `models.js` builds the 3D model from them.

6. `solid.js` does the heavy 3D work in a worker, and `viewer.js` keeps recent models ready, so going back to one is instant.
7. `virtual.js` runs the long lists (Explore, Library, styles, symbols, layers). It keeps only the rows near the screen in the page.

To add a symbol, add one `def(...)` call in `src/core/charges.js`. It then appears in the grammar, the blazon reader and the app.

## Limits

- The blazon reader covers what the grammar can write, plus some common wording. It allows one ordinary and one group of charges per coat. Extra layers and painted areas are not part of the blazon.
- The fill tool paints whole areas of the drawing. It is not a freehand brush.
- On flags with a cut or pointed fly, charges that would not fit in the tip are left out.
- The app embeds the chosen font when saving an SVG. The command line does not, so those files fall back to a system serif.
- GLB files hold a still pose of flags and banners.

## Test

```sh
npm test
```
