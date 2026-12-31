// Grows and draws coats as SVG text, away from the page.
import { generate, render } from '../core/index.js';

onmessage = ({ data: { id, seed, rules, design, look } }) => {
  try {
    const d = design ?? generate(seed, rules);
    postMessage({ id, svg: render(d, look), name: d.name, blazon: d.blazon });
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) });
  }
};
