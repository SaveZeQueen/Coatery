// Coatery's public API. No dependencies and no DOM: runs in Node and browsers.
import { Rng } from './rng.js';
import { editionOf } from './draw.js';
import { growCoat, emblem } from './grammar.js';
import { write, read } from './blazon.js';
import { makeName, makeMotto } from './names.js';

/**
 * Grow a design from a seed. The same seed and options always give the same
 * design. Options (all optional): complexity 1-5, field, ordinary, line,
 * charge, count, theme, edge, marshal, tinctures, strict, edition, blazon, name, motto.
 *
 * `strict` is the rule of tincture: false ignores it, true (the default) keeps to
 * it as heralds usually do, and 'full' also keeps symbols off fields that are
 * partly of their own kind. `edition` says which symbols may be drawn at random:
 * 1 for the first set, 2 for all of them. A seed that starts with "2-" is of the
 * second edition and any other of the first, so old seeds keep their arms.
 */
export function generate(seed, options = {}) {
  const rng = new Rng(seed);
  const complexity =
    options.complexity ??
    rng.fork('complexity').weighted([
      [2, 1],
      [4, 2],
      [5, 3],
      [3, 4],
      [1, 5],
    ]);
  const coat = options.blazon
    ? read(options.blazon)
    : growCoat(rng, { edition: editionOf(seed), ...options, complexity });
  return {
    seed: String(seed),
    name: options.name || makeName(rng.fork('name'), emblem(coat)),
    motto: options.motto || makeMotto(rng.fork('motto')),
    coat,
    blazon: write(coat),
  };
}
export { render, pickShape, pickLook, pickParts, coloursOf, groundOf, LAYOUTS } from './render.js';
export { write as writeBlazon, read as readBlazon, BlazonError } from './blazon.js';
export {
  DIVISIONS,
  VARIATIONS,
  ORDINARIES,
  PERIPHERALS,
  emblem,
  tincturesOf,
  clashes,
  mend,
} from './grammar.js';
export { TINCTURES, SOLIDS, METALS, COLOURS, FURS, PALETTES, nearestTincture } from './tinctures.js';
export { FAMOUS } from './famous.js';
export { CHARGES, CHARGE_IDS, THEMES } from './charges.js';
export { SHAPES, FORMS } from './shapes.js';
export { STYLES, ROLES } from './styles.js';
export { FONTS, fontOf } from './fonts.js';
export {
  MANTLES,
  HELMS,
  CROWNS,
  FLANKS,
  RIBBONS,
  BACKDROPS,
  FRAMES,
  STANDS,
  WAX,
  BORDERS,
} from './ornament.js';
export { LINES } from './geom.js';
export { pixelate, pixelSvg, dots, SAMPLES, PIXEL_OUTLINES } from './pixel.js';
export { Rng } from './rng.js';
