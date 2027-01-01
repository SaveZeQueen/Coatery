<img src="public/logo.svg" alt="" width="72">

# Coatery

I'm building a fantasy world generator, and I needed coats of arms for its noble houses. Lots of them, made on the fly. Finding assets for that turned out to be hard, and the good ones were expensive. So I made my own generator, and I'm giving it away so nobody else has to hit the same wall.

Type a name or roll a seed and you get a full set: shield, full arms, banner, flag, faction badge, icon, wax seal and board game piece. You can change anything by hand, turn it round in 3D, make it pixel art, and save it as SVG, PNG or a 3D model.

**Try it here: https://coatery.app/**

![Full arms in different drawing styles](docs/roll.png)

![Dragons, eagles, peacocks and other creatures on full arms](docs/creatures.png)

![One coat in all eight forms](docs/forms.png)

![Pixel art shields, banners and wax seals](docs/pixel.png)

![Wax seals, board pieces and plant borders](docs/pieces.png)

## Can I use it in my game, book or shop?

Yes. It's free, and that includes **commercial use**. Everything you make with it is yours. You don't have to credit me or ask first, though I'd love to see what you make.

If it saved you some time or money and you want to give something back, you can [support me on Ko-fi](https://ko-fi.com/savezequeen). It's never required.

## Want to add something?

Please do! I'm open to new emblems, better drawings of the ones I have, new styles, bug fixes, all of it. Open an issue with your idea, or send a pull request.

Emblems are the easiest place to start. Each one is a single `def(...)` call in [src/core/charges.js](src/core/charges.js), drawn in a box 100 units wide and high with 0,0 in the middle:

```js
//  id       one        many        themes        the shape, as an SVG path
def('kite', 'kite', 'kites', ['craft'], [P('M0 -48L30 -8L0 48L-30 -8Z')]);
```

That's all it takes. It shows up in the generator, the symbol picker, the filters and the blazon reader by itself. Run `npm test` before you send it, and `npm run format` tidies the layout for you.

## Using the site

- **Create** is the editor. The space bar rolls new arms. Pick a part of the drawing to recolour or drag it, or use the fill tool to paint areas. Helms, mantling, bands, line types and the rest open a menu of pictures that shows your own arms with each choice. Every colour opens a picker with any shade you like and the heraldic colours by name. The (i) buttons explain what each part is. Ctrl+Z undoes.
- **Explore** shows new coats in batches, up to 480 in a set. Open **Filters** to pick a symbol, theme, pattern, colours and more. Switch it to **Historic arms** to see 36 real ones, such as England, Habsburg and Denmark, drawn from their blazons. Some are simplified: a few details of the originals are not in the library yet.
- **Library** keeps the coats you save. They live in your browser only, so save a backup now and then. Clearing the site's data removes them.
- **Share** gives you a link or a short code that brings back exactly the same coat, edits included. A plain seed works too. Fonts you upload are not included.
- **Export** saves SVG, PNG up to 4096 pixels, a GLB model, or a picture of the 3D view.

### Pixel art

Open **Style**, then **Pixel art**, and turn it on. You can set the scale from 16 to 160 pixels across a shield, and pick an outline: tinted (a darker shade of the colour next to it), dark, or none. "PNG, actual pixels" in the Export menu saves one pixel per dot, ready for a game. In 3D, pixel art becomes blocky models with pixel wood.

## Run it yourself

You need Node 20.19 or newer.

```sh
npm install
npm run dev
```

## Use it in your own code

This is how I use it. The core in `src/core` has no dependencies and doesn't need a browser.

```js
import { generate, render } from './src/core/index.js';

const arms = generate('house-varen', { theme: 'beast', complexity: 3 });
arms.name; // the name of the house
arms.blazon; // the formal description
arms.coat; // the same thing as data

const svg = render(arms, {
  form: 'arms',
  style: 'engraved',
  parts: { mantle: 'acanthus', supporters: 'lion', border: 'ivy' },
  colors: { gules: '#8c1f2b' },
});

// Or start from a blazon
const mine = generate('any-seed', { blazon: 'Azure, a bend Or between two mullets argent' });
```

The same seed and options always give the same result, so your world only has to remember the seed.

`generate(seed, options)` takes `complexity` (1 to 5), `field`, `ordinary`, `line`, `charge`, `count`, `theme`, `edge`, `marshal` (`simple`, `quarterly`, `impaled`), `tinctures` (a list), `strict`, `edition`, `blazon`, `name` and `motto`.

`strict` is the rule of tincture: no metal on metal, no colour on colour. It is on by default, in the way heralds usually apply it. `'full'` also keeps symbols off fields that are partly of their own kind, and `false` turns the rule off.

A seed that starts with `2-` can draw on every symbol. Any other seed uses the first set only, so arms you grew before the newer symbols arrived stay the same. Set `edition` to 1 or 2 to choose for yourself.

`render(design, options)` takes `form`, `style`, `palette`, `shape`, `font`, `width`, `parts`, `colors`, `fills`, `layers`, `nudge`, `tune` and `ground`. Leave any out and the seed decides. The comment above `render` in [src/core/render.js](src/core/render.js) explains each one.

For pixel art, `render` with `style: 'pixel'` gives you the drawing before it becomes dots. [bin/coatery.js](bin/coatery.js) shows the last step in Node.

### From the command line

```sh
node bin/coatery.js --seed guilds --count 20 --form all --theme craft --png 512
node bin/coatery.js --form shield,banner --style pixel --png 512
node bin/coatery.js --blazon "Gules, on a chevron argent three mullets sable"
node bin/coatery.js --help
```

Files go to `out/`, with an `index.json` that lists every name, motto and blazon.

## What's in it

|                 |                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| Forms           | shield, full arms, banner, flag, badge, icon, wax seal, board piece                                                |
| Outlines        | 16 shields, 7 banners, 6 flags, 9 badges, 5 icons, 3 seals, 6 board pieces                                         |
| Fields          | plain, 6 furs, 12 divisions, 11 patterns, strewn with symbols                                                      |
| Bands and edges | 16 bands, 6 edges, 12 line styles                                                                                  |
| Symbols         | 187, all drawn in code, including fantasy classes, peoples and creatures                                           |
| Styles          | 23, from painted metal to pen, pencil, engraving, stickers and stamps, plus pixel art                              |
| Borders         | 13: eight plants, an illuminated frame, knotwork, corners, beads, rope                                             |
| Wax             | round, dripping, poured, overflowing, splattered                                                                   |
| Palettes, fonts | 9 palettes, 10 fonts, and you can add your own font                                                                |
| 3D materials    | gilt, gold, silver, bronze, copper, steel, iron, stone, oak, ceramic, painted all over, partly, worn or not at all |

## Finding your way round the code

Every file starts with a comment that says what it does.

| Where                                                         | What                                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/core/grammar.js`                                         | the rules that grow a coat, including which colours may touch                 |
| `src/core/blazon.js`                                          | writes a coat as formal heraldic text, and reads that text back               |
| `src/core/charges.js`, `beasts.js`, `fantasy.js`, `sundry.js` | the symbols                                                                   |
| `src/core/creatures.js`                                       | birds, dragons and other creatures, built from shared wings, heads and scales |
| `src/core/field.js`, `geom.js`                                | patterns, bands, and fitting symbols into any outline                         |
| `src/core/ornament.js`                                        | mantling, crowns, ribbons, plants, borders and wax                            |
| `src/core/styles.js`, `render.js`                             | paints it all as SVG                                                          |
| `src/core/pixel.js`                                           | turns drawings into pixel art                                                 |
| `src/app`                                                     | the website: panels, stage, Explore, Library                                  |
| `src/app/models.js`, `solid.js`, `voxel.js`                   | the 3D models                                                                 |

## Good to know

- The blazon reader understands everything the generator can write, plus some common wording. It handles one band and one group of symbols per coat.
- The command line doesn't embed fonts in SVG files, so lettering falls back to a system serif there. The site does embed them.
- The highest 3D quality settings can take a few seconds to build. The settings stay in your browser.
- GLB files hold a still pose of flags and banners.

## License

[MIT](LICENSE). Use it, change it, sell what you make with it. If you share the code itself, keep the license file with it.

The bundled fonts come from [Fontsource](https://fontsource.org) under the SIL Open Font License, and the 3D view uses [three.js](https://threejs.org), which is MIT too.
