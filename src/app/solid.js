// The heavy half of model building: pixels and polygons, no page and no GPU
// scene. It runs in a worker, so the page stays responsive while it works.
import { cut, toRim, surface, wall, moulding } from './mesh.js';

/** A blank canvas. */
const canvas = (w, h) => new OffscreenCanvas(w, h);
/** A copy of an image, at another size if asked. */
const copy = (src, w = src.width, h = src.height) => {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  return c;
};
/** The RGBA values of a canvas. */
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;

/** Replace the colours of a face with one material, keeping its outline. */
function tint(src, F) {
  const c = canvas(src.width, src.height);
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = F.color;
  g.fillRect(0, 0, c.width, c.height);
  if (F.grain) {
    g.globalCompositeOperation = 'source-atop';
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
      g.fillStyle =
        rnd() > 0.5 ? `rgba(255,245,225,${F.grain * rnd() * 0.5})` : `rgba(20,10,0,${F.grain * rnd()})`;
      const x = rnd() * c.width;
      const y = rnd() * c.height;
      F.streak
        ? g.fillRect(x, y, 1 + rnd() * 2, 30 + rnd() * 160)
        : g.fillRect(x, y, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }
  return c;
}

/** Spread edge colours outward, so the rim never samples empty pixels. */
function bleed(src) {
  const { width: w, height: h } = src;
  const out = canvas(w, h);
  const g = out.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  let small = src;
  for (let k = 2; k <= 256; k *= 2) {
    const c = canvas(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)));
    const q = c.getContext('2d');
    q.imageSmoothingQuality = 'high';
    // Stacking a faint copy on itself brings it back to full strength.
    for (let i = 0; i < 8; i++) q.drawImage(small, 0, 0, c.width, c.height);
    g.drawImage(c, 0, 0, w, h);
    small = c;
  }
  return out;
}
/** A copy blurred by r pixels. */
function blurred(src, r) {
  if (!r) return src;
  const c = canvas(src.width, src.height);
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.filter = `blur(${r}px)`;
  g.drawImage(src, 0, 0);
  return c;
}
/** Red channel of a canvas as a smooth function of u, v. */
function sampler(c) {
  const { width: W, height: H } = c;
  const d = pixels(c);
  return (u, v) => {
    const x = Math.max(0, Math.min(W - 1.001, u * W - 0.5));
    const y = Math.max(0, Math.min(H - 1.001, v * H - 0.5));
    const i = x | 0;
    const j = y | 0;
    const a = x - i;
    const b = y - j;
    const q = (m, n) => d[((j + n) * W + i + m) * 4];
    return ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255;
  };
}
/** Cut the face's silhouette into a plate `w` by `h` in size. */
function plate(face, w, h, q, bevel) {
  const k = q.mesh / Math.max(face.width, face.height);
  const W = Math.round(face.width * k);
  const H = Math.round(face.height * k);
  const c = canvas(W + 4, H + 4);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(face, 2, 2, W, H);
  const px = g.getImageData(0, 0, W + 4, H + 4).data;
  const v = Float32Array.from({ length: (W + 4) * (H + 4) }, (_, i) => px[i * 4 + 3] / 255 - 0.5);
  const m = cut(v, W + 4, H + 4, q.rim);
  const step = w / W;
  const d = toRim(m, Math.max(1, bevel / step));
  const uv = m.pts.map(([x, y]) => [(x - 1.5) / W, (y - 1.5) / H]);
  return {
    ...m,
    uv,
    at: uv.map(([a, b]) => [(a - 0.5) * w, (0.5 - b) * h]),
    edge: d.map((x) => Math.min(1, (x * step) / Math.max(bevel, step))),
  };
}
/**
 * Lay paint over a material. The metal map says which parts are metal.
 * Returns the colour map and a metalness/roughness map.
 */
function paintOver(face, metal, height, F, coat) {
  const { width: w, height: h } = face;
  const base = tint(face, F);
  const a = face.getContext('2d').getImageData(0, 0, w, h);
  const b = base.getContext('2d').getImageData(0, 0, w, h);
  const read = (src) => {
    const c = canvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  const m = read(metal);
  const z = read(height);
  const soft = read(blurred(height, 9 * (w / 2048) + 2));
  const k = canvas(w, h);
  const kg = k.getContext('2d');
  const orm = kg.createImageData(w, h);
  const A = a.data;
  const B = b.data;
  const O = orm.data;
  const N = 256;
  const noise = new Float32Array(N * N);
  let s = 77;
  for (let i = 0; i < N * N; i++) noise[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const fbm = (x, y) => {
    let v = 0;
    let q = 0.5;
    for (let o = 0; o < 4; o++) {
      const X = Math.floor(x);
      const Y = Math.floor(y);
      const fx = x - X;
      const fy = y - Y;
      const n = (i, j) => noise[((Y + j) & 255) * N + ((X + i) & 255)];
      v += q * ((n(0, 0) * (1 - fx) + n(1, 0) * fx) * (1 - fy) + (n(0, 1) * (1 - fx) + n(1, 1) * fx) * fy);
      x *= 2.1;
      y *= 2.1;
      q /= 2;
    }
    return v;
  };
  for (let i = 0, y = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let bare = coat === 'full' ? 0 : m[i + 2] / 255;
      if (coat === 'worn') {
        const raised = (z[i] - soft[i]) / 255;
        const chip = fbm((x / w) * 26, (y / w) * 26) + Math.max(0, raised) * 1.7;
        bare = Math.max(bare * 0.8, Math.min(1, Math.max(0, (chip - 0.56) * 14)));
      }
      // Drawn lines stay visible on bare metal.
      const lum = (A[i] * 0.3 + A[i + 1] * 0.59 + A[i + 2] * 0.11) / 255;
      const ink = lum < 0.35 ? 0.35 + lum * 1.85 : 1;
      for (let j = 0; j < 3; j++) A[i + j] = A[i + j] * (1 - bare) + B[i + j] * bare * ink;
      O[i + 1] = 255 * (0.55 * (1 - bare) + F.roughness * bare);
      O[i + 2] = 255 * F.metalness * 0.74 * bare;
      O[i + 3] = 255;
    }
  const out = canvas(w, h);
  out.getContext('2d', { willReadFrequently: true }).putImageData(a, 0, 0);
  kg.putImageData(orm, 0, 0);
  return { map: out, orm: k };
}

// size of the longest side, relief depth, thickness, bevel width and surface curve
const ROUND = (a) => (u, v) => a * (1 - 2 * ((u - 0.5) ** 2 + (v - 0.5) ** 2));
const RELIEF = {
  shield: {
    size: 2.7,
    depth: 0.085,
    thick: 0.09,
    bevel: 0.02,
    curve: (u, v) => 0.34 * (1 - (2 * u - 1) ** 2) + 0.07 * (1 - (2 * v - 0.8) ** 2),
  },
  arms: { size: 3.4, depth: 0.14, thick: 0.13, bevel: 0.03, curve: () => 0 },
  badge: { size: 2.9, depth: 0.08, thick: 0.12, bevel: 0.035, curve: ROUND(0.09) },
  icon: { size: 2.4, depth: 0.09, thick: 0.28, bevel: 0.07, curve: ROUND(0.05) },
  token: { size: 2.4, depth: 0.08, thick: 0.24, bevel: 0.045, curve: () => 0 },
  seal: { size: 2.05, depth: 0.13, thick: 0.02, bevel: 0.13, curve: () => 0 },
};

/** A canvas as an image the page can hand to the GPU unchanged. */
const bitmap = (c) => createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

/**
 * Turn rendered faces into shells and texture maps.
 *   art, raised, metal  ImageBitmaps of the colour, height and metal passes
 *   unit                [w, h] of the art in drawing units
 *   F                   the material
 *   paint               'wax', 'bare', 'over' (paint on F) or 'own' (gilt look)
 */
export async function forge({ art, raised, metal, unit, form, q, F, paint, coat, trim }) {
  const R = RELIEF[form];
  const wax = form === 'seal';
  const k = R.size / Math.max(...unit);
  const w = unit[0] * k;
  const h = unit[1] * k;
  const bevel = R.bevel * q.bevel;
  const cutter = copy(art);
  const face = bleed(cutter);
  const soft = blurred(bleed(raised), (q.smooth * Math.max(raised.width, raised.height)) / 1280);
  const at = sampler(copy(soft, Math.ceil(soft.width / 2), Math.ceil(soft.height / 2)));
  const P = plate(cutter, w, h, q, bevel);
  const deep = R.depth * q.relief;
  const thick = R.thick * q.thick;
  const round = P.edge.map((e) => 1 - Math.sqrt(1 - (1 - e) ** 2));
  const drop = wax ? 0.13 * Math.max(0.3, q.thick) : Math.min(bevel, thick * 0.8 + deep * 0.5);
  const under = wax ? 0 : Math.min(bevel, thick) * 0.5;
  const z = P.uv.map(
    ([u, v], i) => R.curve(u, v) + (at(u, v) - 0.35) * deep * Math.min(1, P.edge[i] * 1.6) - drop * round[i],
  );
  const zb = P.uv.map(([u, v], i) => R.curve(u, v) - drop - thick + under * round[i]);
  const shells = { front: surface(P, z), side: wall(P, z, zb) };
  const maps = {};
  if (!wax) shells.back = surface(P, zb, true);
  if (trim && P.loops.length === 1)
    shells.trim = moulding(
      P.loops[0]
        .filter((_, i) => i % Math.max(1, Math.round(q.mesh / 260)) === 0)
        .map((i) => [...P.at[i], R.curve(...P.uv[i]) - 0.015]),
      0.036 * Math.max(0.35, q.bevel),
    );

  let map = face;
  if (paint === 'bare') map = tint(face, F);
  else if (paint === 'over') {
    const o = paintOver(face, bleed(metal), soft, F, coat);
    map = o.map;
    maps.orm = o.orm;
  } else if (metal) maps.orm = bleed(metal);
  Object.assign(maps, { map, bump: soft });
  // Sides show the rim's colours, softened so they do not streak.
  if (!F.color || coat === 'full')
    maps.side = copy(map, Math.ceil(map.width / 10), Math.ceil(map.height / 10));
  for (const n of Object.keys(maps)) maps[n] = await bitmap(maps[n]);
  return { shells, maps, w, h, thick, drop };
}
