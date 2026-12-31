// Small pictures of coats, for grids and thumbnails. Browsers redraw an SVG
// each time it scrolls back into view, and the textured styles are slow to
// draw. So each coat is drawn once here and kept as an ordinary image.
import { generate, render } from '../core/index.js';
import { stamp } from './raster.js';

// More lanes than this draw no faster and make scrolling stutter.
const KEEP = 1500;
const LANES = 4;
const QUIET = 2;
const kept = new Map();
const asks = new Map();
const latest = new WeakMap();
const going = new Set();
let plan = [];
let left = new Set();
let told;
let due = false;

// ---- The worker ----
let worker;
let serial = 0;
const waiting = new Map();
/** Grow and draw a coat on the page itself, if there is no worker. */
const here = ({ seed, rules, design, look }) => {
  const d = design ?? generate(seed, rules);
  return { svg: render(d, look), name: d.name, blazon: d.blazon };
};
/** Send a job to the worker. Resolves to { svg, name, blazon }. */
function draw(job) {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./coat.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        const w = waiting.get(data.id);
        waiting.delete(data.id);
        data.error ? w.no(new Error(data.error)) : w.ok(data);
      };
      worker.onerror = () => {
        worker = null;
        for (const w of waiting.values())
          try {
            w.ok(here(w.job));
          } catch (e) {
            w.no(e);
          }
        waiting.clear();
      };
    } catch {
      worker = null;
    }
  }
  if (!worker) return Promise.resolve(job).then(here);
  const id = ++serial;
  return new Promise((ok, no) => {
    waiting.set(id, { ok, no, job });
    worker.postMessage({ id, ...job });
  });
}

// ---- The queue ----
function recall(key) {
  const r = kept.get(key);
  if (r) {
    kept.delete(key);
    kept.set(key, r);
  }
  return r;
}
/**
 * Give `el` the picture for a job { seed, rules, look } or { design, look },
 * `size` pixels on its longer side. show(result, atOnce) gets { src, name, blazon }.
 */
export function plate(el, key, job, size, show) {
  key = `${size}|${key}`;
  latest.set(el, key);
  const had = recall(key);
  if (had) return show(had, true);
  const a = asks.get(key) ?? { job, size, shows: [] };
  a.shows.push([el, show]);
  asks.set(key, a);
  wake();
}
/**
 * Draw a batch before it is scrolled to: [key, job, size], nearest first.
 * tell(left) hears how many are still to come. A new batch replaces the last.
 */
export function ahead(list, tell) {
  plan = list.map(([key, job, size]) => [`${size}|${key}`, { job, size }]);
  left = new Set(plan.map(([key]) => key).filter((key) => !kept.has(key)));
  told = tell;
  told?.(left.size);
  wake();
}
/** Look at the queue soon. */
function wake() {
  if (!due) {
    due = true;
    setTimeout(pump);
  }
}
/** The most urgent picture: one on screen first, then the batch. */
function next() {
  for (const [key, a] of asks) {
    if (going.has(key)) continue;
    a.shows = a.shows.filter(([el]) => el.isConnected && latest.get(el) === key);
    if (a.shows.length) return [key, a];
    asks.delete(key);
  }
  // Work ahead gently, so it never competes with what is on screen.
  if (going.size < QUIET)
    while (plan.length) {
      const p = plan.shift();
      if (!kept.has(p[0]) && !going.has(p[0])) return p;
    }
  return null;
}
/** Fill the free lanes with work. */
function pump() {
  due = false;
  while (going.size < LANES) {
    const n = next();
    if (!n) return;
    const [key, { job, size }] = n;
    going.add(key);
    draw(job)
      .then(async ({ svg, name, blazon }) => {
        const r = { src: URL.createObjectURL(await stamp(svg, size)), name, blazon };
        kept.set(key, r);
        if (kept.size > KEEP) {
          const [old, o] = kept.entries().next().value;
          kept.delete(old);
          URL.revokeObjectURL(o.src);
        }
        for (const [el, show] of asks.get(key)?.shows ?? []) if (latest.get(el) === key) show(r, false);
      })
      .catch((e) => console.error(e))
      .finally(() => {
        asks.delete(key);
        going.delete(key);
        if (left.delete(key)) told?.(left.size);
        wake();
      });
  }
}
/** A sensible pixel size for a picture shown `wide` CSS pixels wide. */
export const sizeFor = (wide) => Math.min(640, Math.ceil((wide * Math.min(devicePixelRatio, 2)) / 64) * 64);
