// The work behind one small picture. Runs in the worker, or on the page if there is none.
import { generate, render, coloursOf, tincturesOf, TINCTURES } from '../core/index.js';

/** Grow and draw a coat: { svg, name, blazon, tone }, where tone is its main strong colour. */
export function drawn({ seed, rules, design, look }) {
  const d = design ?? generate(seed, rules);
  const list = tincturesOf(d.coat);
  const main = list.find((t) => TINCTURES[t].cls === 'colour' && t !== 'sable') ?? list[0];
  return { svg: render(d, look), name: d.name, blazon: d.blazon, tone: coloursOf(d, look)[main] };
}
