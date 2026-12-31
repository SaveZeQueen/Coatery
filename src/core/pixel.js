// Pixel art.
//
// A drawing in the "pixel" style is made at a few samples per dot, with hard
// edges and no smoothing. Colours are flat: only wax has light and shade. This file turns those samples into dots, in steps:
//
//   1. vote     each dot takes the colour most of its samples agree on
//   2. tidy     specks of one, two or three dots are merged into what is round them
//   3. slim     doubled corners in lines are thinned, so lines stay one dot wide
//   4. rim      the whole piece gets one unbroken outline
//   5. melt     wax seals only: light and shade, in seven tones of the wax
//
// Colours are plain numbers, 0xRRGGBB, with CLEAR for see-through. It all works
// on arrays, so it runs in Node, in a page and in a worker.

export const CLEAR = -1;
/** Samples per dot, along each side. */
export const SAMPLES = 4;
/** The outline choices: a darker shade of each shape's own colour, near-black, or nothing. */
export const PIXEL_OUTLINES = { tinted: 'Tinted', dark: 'Dark', none: 'None' };
/** The near-black used for dark outlines. */
export const PIXEL_INK = '#1b1626';
const INK = 0x1b1626;
const TINT = 0x140c24;
const TINT_BY = 0.46;

/** Mix colour `a` towards `b` by `k`, from 0 to 1. */
const blend = (a, b, k) => {
  const part = (shift) => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k) << shift;
  return part(16) | part(8) | part(0);
};
/** A darker shade for edges. Near-black cannot go darker, so it goes lighter instead. */
const tint = (c) => {
  const light = ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  return light < 44 ? blend(c, 0x7a7690, 0.4) : blend(c, TINT, TINT_BY);
};
/** "#rrggbb" as a number, and back. */
const toNumber = (hex) => parseInt(hex.slice(1), 16);
const toHex = (c) => `#${c.toString(16).padStart(6, '0')}`;
/** The outline colour for a shape filled with `hex`, when outlines are tinted. */
export const tintOf = (hex) => toHex(tint(toNumber(hex)));

/** Read the pixel settings that render() left on a drawing, or null if it has none. */
export function dots(svg) {
  const head = svg.slice(0, svg.indexOf('>'));
  const read = (name) => new RegExp(` data-${name}="([^"]*)"`).exec(head)?.[1];
  const cell = +read('cell');
  if (!cell) return null;
  const [, , w, h] = /viewBox="([^"]+)"/.exec(head)[1].split(' ').map(Number);
  return {
    cols: Math.max(8, Math.round(w / cell)),
    rows: Math.max(8, Math.round(h / cell)),
    outline: read('outline'),
    wax: read('wax')?.split(' ').map(toNumber),
    lines: (read('lines') ?? '').split(' ').filter(Boolean).map(toNumber),
  };
}

/**
 * Turn RGBA samples, SAMPLES times as wide and high as the result, into dots.
 * `grid` is what dots() returned. Gives an Int32Array of colours, row by row.
 */
export function pixelate(data, { cols, rows, outline = 'tinted', lines = [], wax }) {
  const ink = new Set([INK, ...lines]);
  const px = vote(data, cols, rows, ink);
  tidy(px, cols, rows);
  if (outline !== 'none') {
    slim(px, cols, rows, ink);
    rim(px, cols, rows, ink, outline === 'dark');
  }
  if (wax) melt(px, cols, rows, wax);
  return px;
}

/** Step 1: the most common colour among each dot's samples. */
function vote(data, cols, rows, ink) {
  const px = new Int32Array(cols * rows);
  const width = cols * SAMPLES;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const votes = new Map();
      let clear = 0;
      let best = CLEAR;
      let most = 0;
      for (let j = 0; j < SAMPLES; j++) {
        for (let i = 0; i < SAMPLES; i++) {
          const p = ((y * SAMPLES + j) * width + x * SAMPLES + i) * 4;
          if (data[p + 3] < 128) {
            clear++;
            continue;
          }
          const c = (data[p] << 16) | (data[p + 1] << 8) | data[p + 2];
          // Lines are thin, so their samples count for a little more.
          const n = (votes.get(c) ?? 0) + (ink.has(c) ? 1.35 : 1);
          votes.set(c, n);
          if (n > most) {
            most = n;
            best = c;
          }
        }
      }
      px[y * cols + x] = clear > (SAMPLES * SAMPLES) / 2 ? CLEAR : best;
    }
  }
  return px;
}

/** The dots of one colour joined to dot `start`, corners included if `corners`. */
function patch(px, cols, start, seen, corners) {
  const c = px[start];
  const part = [start];
  seen[start] = 1;
  const visit = (q) => {
    if (q >= 0 && q < px.length && !seen[q] && px[q] === c) {
      seen[q] = 1;
      part.push(q);
    }
  };
  for (let k = 0; k < part.length; k++) {
    const p = part[k];
    const x = p % cols;
    for (const dx of [-1, 0, 1]) {
      if (x + dx < 0 || x + dx >= cols) continue;
      for (const dy of [-1, 0, 1]) if (corners || !dx || !dy) visit(p + dx + dy * cols);
    }
  }
  return part;
}

/** Step 2: fill every speck with the colour that surrounds it most. */
function tidy(px, cols, rows) {
  for (let round = 0; round < 3; round++) {
    const seen = new Uint8Array(px.length);
    let changed = false;
    for (let s = 0; s < px.length; s++) {
      if (seen[s]) continue;
      const part = patch(px, cols, s, seen, true);
      if (part.length > 3) continue;
      const round = new Map();
      for (const p of part) {
        const x = p % cols;
        const y = (p - x) / cols;
        for (const [dx, dy] of SIDES) {
          const inside = x + dx >= 0 && x + dx < cols && y + dy >= 0 && y + dy < rows;
          const c = inside ? px[p + dx + dy * cols] : CLEAR;
          if (c !== px[p]) round.set(c, (round.get(c) ?? 0) + 1);
        }
      }
      if (!round.size) continue;
      const [to] = [...round].sort((a, b) => b[1] - a[1])[0];
      for (const p of part) px[p] = to;
      changed = true;
    }
    if (!changed) return;
  }
}
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Step 3: where a line turns through an L, drop the corner dot so it runs diagonally. */
function slim(px, cols, rows, ink) {
  const line = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && ink.has(px[y * cols + x]);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!line(x, y)) continue;
      const [e, w, s, n] = SIDES.map(([dx, dy]) => line(x + dx, y + dy));
      if (e === w || n === s) continue;
      const dx = e ? 1 : -1;
      const dy = s ? 1 : -1;
      // Only a true corner: nothing filled in between its two arms.
      if (line(x + dx, y + dy) || line(x - dx, y - dy)) continue;
      const to = [px[y * cols + x - dx], px[(y - dy) * cols + x]];
      if (x - dx < 0 || x - dx >= cols || y - dy < 0 || y - dy >= rows) continue;
      if (to[0] === to[1] && to[0] !== CLEAR) px[y * cols + x] = to[0];
    }
  }
}

/** Step 4: one unbroken line round the whole piece. Parts a dot wide keep their colour. */
function rim(px, cols, rows, ink, dark) {
  const old = px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? CLEAR : old[y * cols + x]);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const c = at(x, y);
      if (c === CLEAR || ink.has(c)) continue;
      for (const [dx, dy] of SIDES) {
        if (at(x + dx, y + dy) !== CLEAR) continue;
        const back = at(x - dx, y - dy);
        if (back === CLEAR) continue;
        // A sliver outside the line is dropped, rather than doubling the line.
        const line = dark ? INK : tint(c);
        px[y * cols + x] = ink.has(back) ? CLEAR : line;
        ink.add(line);
        break;
      }
    }
  }
}

/**
 * Seven tones of one wax, dark to light. Shadows lean towards violet and lights
 * towards gold, which keeps them rich where plain black and white would turn grey.
 */
function tones(c) {
  const rgb = [16, 8, 0].map((s) => ((c >> s) & 255) / 255);
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  const spread = max - min;
  const [r, g, b] = rgb;
  let hue = 0;
  if (spread) {
    if (max === r) hue = ((g - b) / spread + 6) % 6;
    else hue = max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  }
  hue *= 60;
  // Very dark and very pale wax are pulled in a little, so every tone has room.
  const light = Math.min(0.7, Math.max(0.24, (max + min) / 2));
  const full = spread ? spread / (1 - Math.abs(max + min - 1)) : 0;
  const lean = (to, by) => {
    const way = ((to - hue + 540) % 360) - 180;
    return hue + Math.sign(way) * Math.min(Math.abs(way), by);
  };
  const make = (h, s, l) => {
    const part = (n) => {
      const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
      return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return (part(0) << 16) | (part(8) << 8) | part(4);
  };
  const up = (k) => light + (0.97 - light) * k;
  return [
    make(lean(265, 20), full * 0.9, light * 0.38),
    make(lean(265, 12), full * 0.95, light * 0.6),
    make(lean(265, 5), full, light * 0.8),
    make(hue, full, light),
    make(lean(45, 6), Math.min(1, full * 1.02), up(0.2)),
    make(lean(45, 12), Math.min(1, full * 1.02), up(0.44)),
    make(lean(45, 16), full, up(0.82)),
  ];
}

/**
 * The height of a rounded shape at each dot: steep at the edge, level once it is
 * `round` dots in. Smoothed, so that light falls across it in clean bands.
 */
function mound(inside, cols, rows, round, smooth = 2) {
  const at = (a, x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : a[y * cols + x]);
  const d = Float32Array.from(inside, (v) => (v ? round + 1 : 0));
  // Two sweeps, down then up, carry the distance from the edge across the shape.
  const sweep = (i, s) => {
    if (!inside[i]) return;
    const x = i % cols;
    const y = (i - x) / cols;
    const straight = Math.min(at(d, x - s, y), at(d, x, y - s)) + 1;
    const slanted = Math.min(at(d, x - s, y - s), at(d, x + s, y - s)) + Math.SQRT2;
    d[i] = Math.min(d[i], straight, slanted);
  };
  for (let i = 0; i < d.length; i++) sweep(i, 1);
  for (let i = d.length - 1; i >= 0; i--) sweep(i, -1);
  let h = d.map((v) => round * Math.sqrt(1 - (1 - Math.min(1, v / round)) ** 2));
  for (let n = 0; n < smooth; n++)
    h = h.map((_, i) => {
      const x = i % cols;
      const y = (i - x) / cols;
      let sum = 0;
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++) sum += at(h, x + k, y + j) * (j && k ? 1 : j || k ? 2 : 4);
      return sum / 16;
    });
  return h;
}
/** How squarely each dot of a height map faces a light at the upper left, from -1 to 1. */
function facing(h, cols, steep) {
  return h.map((_, i) => {
    const dx = ((h[i + 1] ?? 0) - (h[i - 1] ?? 0)) * steep;
    const dy = ((h[i + cols] ?? 0) - (h[i - cols] ?? 0)) * steep;
    return (dx * 0.5 + dy * 0.62 + 0.6) / Math.hypot(dx, dy, 1);
  });
}

/**
 * Step 5: light wax from the upper left. The poured lip is round and wet, the
 * pressed floor is a shallow dish, and the design stands up from it.
 */
function melt(px, cols, rows, [poured, floor, raised, sunk, cut]) {
  const T = tones(poured);
  const old = px.slice();
  const get = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? CLEAR : old[y * cols + x]);
  const unit = Math.min(cols, rows) / 64;
  const mask = (...list) => old.map((v) => +list.includes(v));
  const lip = facing(mound(mask(poured), cols, rows, 3.6 * unit), cols, 0.62);
  const dish = mound(mask(floor, raised, sunk, cut), cols, rows, 9 * unit, 3);
  const bowl = facing(
    dish.map((v) => -v),
    cols,
    0.34,
  );
  const design = facing(mound(mask(raised), cols, rows, Math.max(1.5, 2.8 * unit), 1), cols, 0.7);
  const line = tint(poured);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const p = y * cols + x;
      const near = (c, dx, dy) => get(x + dx, y + dy) === c;
      const is = old[p];
      if (is === line) px[p] = T[0];
      else if (is === poured) {
        const k = lip[p];
        // The wet shine breaks into streaks along the crest.
        const streak = Math.sin(Math.atan2(y - rows / 2, x - cols / 2) * 9) > -0.55;
        px[p] = T[k > 0.94 && streak ? 6 : k > 0.82 ? 5 : k > 0.68 ? 4 : k > 0.34 ? 3 : k > 0.02 ? 2 : 1];
      } else if (is === floor) {
        const cast = near(raised, -1, -1) || near(raised, -1, 0) || near(raised, 0, -1);
        const k = bowl[p];
        const walled = k < 0.5 && (near(poured, -1, 0) || near(poured, 0, -1));
        px[p] = T[walled || cast ? 1 : k < 0.44 ? 2 : k > 0.76 ? 4 : 3];
      } else if (is === raised) {
        const k = design[p];
        px[p] = T[k > 0.86 ? 6 : k > 0.42 ? 5 : k > 0.16 ? 4 : 3];
      } else if (is === sunk) px[p] = T[near(raised, -1, 0) || near(raised, 0, -1) ? 1 : 2];
      else if (is === cut) px[p] = T[2];
      // Lines between the parts of a small coat of arms.
      else if (is !== CLEAR && is !== INK) px[p] = T[1];
    }
  }
}

/** Dots as a sharp SVG, with the same frame as the drawing they came from. */
export function pixelSvg(svg, px, { cols, rows }) {
  const box = /viewBox="([^"]+)"/.exec(svg)[1];
  const [x, y, w, h] = box.split(' ').map(Number);
  // Each colour becomes one path, made of runs of dots along each row.
  const runs = new Map();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols;) {
      const c = px[j * cols + i];
      let n = 1;
      while (i + n < cols && px[j * cols + i + n] === c) n++;
      if (c !== CLEAR) runs.set(c, `${runs.get(c) ?? ''}M${i} ${j}h${n}v1h-${n}z`);
      i += n;
    }
  }
  const words = /<title>.*?<\/desc>/s.exec(svg)?.[0] ?? '';
  const paths = [...runs].map(([c, d]) => `<path fill="${toHex(c)}" d="${d}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" shape-rendering="crispEdges">${words}<defs></defs>` +
    `<g transform="translate(${x} ${y}) scale(${w / cols} ${h / rows})">${paths}</g></svg>`
  );
}

// ---- Wood ----
const WOOD = [0x4a3038, 0x65453c, 0x7c543e, 0x966c4b, 0xa9825a, 0xc4a77d];
/** A steady random number from 0 to 1 for a pair of whole numbers. */
const chance = (a, b) => {
  const n = Math.imul(a * 374761393 + b * 668265263, 1274126177);
  return (((n ^ (n >>> 13)) >>> 0) % 1000) / 1000;
};
/** The colour of one dot of planking. Boards run along y; `shade` 0 is dark, 2 is light. */
export function woodDot(x, y, shade = 1) {
  const board = Math.floor(x / 8);
  const across = x - board * 8;
  if (across === 0) return WOOD[0];
  const joint = Math.floor(chance(board, 5) * 34);
  if ((y + joint) % 34 === 0) return WOOD[0];
  let tone = 1 + shade + (chance(board, 9) > 0.6 ? 1 : 0);
  if (across === 1) tone += 1;
  // Grain: long streaks that shift sideways now and then.
  const drift = x + Math.floor(chance(board, Math.floor(y / 9)) * 3);
  if (chance(drift, Math.floor((y + drift * 5) / 11)) > 0.7) tone -= 1;
  // Nails near the end of each board.
  if (across === 4 && (y + joint) % 34 === 3) return WOOD[0];
  return WOOD[Math.max(1, Math.min(5, tone))];
}
