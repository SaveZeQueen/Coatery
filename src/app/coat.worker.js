// Grows and draws coats as SVG text, away from the page.
import { drawn } from './drawn.js';

onmessage = ({ data: { id, ...job } }) => {
  try {
    postMessage({ id, ...drawn(job) });
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) });
  }
};
