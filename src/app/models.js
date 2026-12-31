// Turns rendered faces into meshes: relief from height maps, cloth, and seals.
import * as THREE from 'three';
import { render, pickLook, tincturesOf, coloursOf, TINCTURES } from '../core/index.js';
import { raster } from './raster.js';
import { useFont } from './fonts.js';
import { cut, toRim } from './mesh.js';

/** What the object is made of. */
export const FINISHES = {
  gilt: { name: 'Gilt metal and paint' },
  gold: { name: 'Gold', color: '#ecbb48', metalness: 1, roughness: 0.32 },
  silver: { name: 'Silver', color: '#e6eaee', metalness: 1, roughness: 0.36 },
  bronze: { name: 'Cast bronze', color: '#b57c48', metalness: 1, roughness: 0.42 },
  copper: { name: 'Copper', color: '#dc8a60', metalness: 1, roughness: 0.38 },
  steel: { name: 'Forged steel', color: '#bcc4cc', metalness: 1, roughness: 0.4 },
  iron: { name: 'Black iron', color: '#4b4d50', metalness: 0.9, roughness: 0.52, grain: 0.1 },
  stone: { name: 'Carved stone', color: '#b9b4a6', metalness: 0, roughness: 0.95, grain: 0.16 },
  wood: { name: 'Carved oak', color: '#8a5a32', metalness: 0, roughness: 0.7, grain: 0.3, streak: true },
  clay: { name: 'Ceramic', color: '#e6dccb', metalness: 0, roughness: 0.3 },
};
/** How paint sits on that material. */
export const COATS = { metals: 'Painted, metals left bare', full: 'Painted all over', worn: 'Worn paint', bare: 'No paint' };
/** Per-browser quality settings. Steps outside these ranges are clamped. */
export const QUALITY = {
  mesh: { name: 'Mesh detail', min: 80, max: 720, step: 20, value: 340, hint: 'More polygons give finer edges and relief.' },
  relief: { name: 'Relief height', min: 0, max: 3, step: 0.05, value: 1, hint: 'From perfectly flat to deeply carved.' },
  smooth: { name: 'Relief softness', min: 0, max: 12, step: 0.5, value: 3, hint: 'Higher values melt the steps between shapes.' },
  rim: { name: 'Outline smoothing', min: 0, max: 20, step: 1, value: 4, hint: 'Rounds off jagged corners along the edge.' },
  bevel: { name: 'Edge rounding', min: 0, max: 3, step: 0.1, value: 1, hint: 'Width of the rounded rim.' },
  thick: { name: 'Thickness', min: 0.2, max: 4, step: 0.1, value: 1 },
  bump: { name: 'Surface texture', min: 0, max: 3, step: 0.1, value: 1, hint: 'Fine light and shade that adds no polygons.' },
  cloth: { name: 'Cloth detail', min: 16, max: 200, step: 4, value: 80, hint: 'For flags and banners.' },
};
export const PRESETS = { draft: { name: 'Fast', mesh: 160, texture: 1024, pixels: 1, shadow: 1024, cloth: 40 }, normal: { name: 'Balanced', mesh: 340, texture: 2048, pixels: 2, shadow: 2048, cloth: 80 }, high: { name: 'High', mesh: 520, texture: 4096, pixels: 2, shadow: 4096, cloth: 120 }, ultra: { name: 'Ultra', mesh: 720, texture: 4096, pixels: 3, shadow: 4096, cloth: 180 } };

const tex = (canvas, srgb = false) => {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Replace the colours of a face with one material, keeping its outline. */
function tint(src, F) {
  const c = canvas(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = F.color;
  g.fillRect(0, 0, c.width, c.height);
  if (F.grain) {
    g.globalCompositeOperation = 'source-atop';
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() > 0.5 ? `rgba(255,245,225,${F.grain * rnd() * 0.5})` : `rgba(20,10,0,${F.grain * rnd()})`;
      const x = rnd() * c.width, y = rnd() * c.height;
      F.streak ? g.fillRect(x, y, 1 + rnd() * 2, 30 + rnd() * 160) : g.fillRect(x, y, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }
  return c;
}

/** Spread edge colours outward, so the rim never samples empty pixels. */
function bleed(src) {
  const { width: w, height: h } = src, out = canvas(w, h), g = out.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'destination-over';
  let small = src;
  for (let k = 2; k <= 256; k *= 2) {
    const c = canvas(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))), q = c.getContext('2d');
    q.imageSmoothingQuality = 'high';
    // Stacking a faint copy on itself brings it back to full strength.
    for (let i = 0; i < 8; i++) q.drawImage(small, 0, 0, c.width, c.height);
    g.drawImage(c, 0, 0, w, h);
    small = c;
  }
  return Object.assign(out, { unitW: src.unitW, unitH: src.unitH });
}
function blurred(src, r) {
  if (!r) return src;
  const c = canvas(src.width, src.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  g.filter = `blur(${r}px)`;
  g.drawImage(src, 0, 0);
  return c;
}
/** Red channel of a canvas as a smooth function of u, v. */
function sampler(c) {
  const { width: W, height: H } = c, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  return (u, v) => {
    const x = Math.max(0, Math.min(W - 1.001, u * W - 0.5)), y = Math.max(0, Math.min(H - 1.001, v * H - 0.5)), i = x | 0, j = y | 0, a = x - i, b = y - j;
    const q = (m, n) => d[((j + n) * W + i + m) * 4];
    return ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255;
  };
}
/** Cut the face's silhouette into a plate `w` by `h` in size. */
function plate(face, w, h, q, bevel) {
  const k = q.mesh / Math.max(face.width, face.height), W = Math.round(face.width * k), H = Math.round(face.height * k), c = canvas(W + 4, H + 4), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(face, 2, 2, W, H);
  const px = g.getImageData(0, 0, W + 4, H + 4).data, v = Float32Array.from({ length: (W + 4) * (H + 4) }, (_, i) => px[i * 4 + 3] / 255 - 0.5);
  const m = cut(v, W + 4, H + 4, q.rim), step = w / W, d = toRim(m, Math.max(1, bevel / step));
  const uv = m.pts.map(([x, y]) => [(x - 1.5) / W, (y - 1.5) / H]);
  return { ...m, uv, at: uv.map(([a, b]) => [(a - 0.5) * w, (0.5 - b) * h]), edge: d.map((x) => Math.min(1, (x * step) / Math.max(bevel, step))) };
}
function surface(P, z, back) {
  const g = new THREE.BufferGeometry(), idx = back ? P.tris : P.tris.map((_, i) => P.tris[i - (i % 3) + [0, 2, 1][i % 3]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.at.flatMap(([x, y], i) => [x, y, z[i]]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv.flatMap(([u, v]) => [u, 1 - v]), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function wall(P, z, zb) {
  const pos = [], uv = [], idx = [];
  for (const loop of P.loops) {
    const base = pos.length / 3, n = loop.length;
    for (const i of loop) { const [x, y] = P.at[i], [u, v] = P.uv[i]; pos.push(x, y, z[i], x, y, zb[i]); uv.push(u, 1 - v, u, 1 - v); }
    for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A round moulding swept along the outline. */
function moulding(loop, w, h, z, r) {
  const P = loop.map(([x, y]) => [x, y, z(x / w + 0.5, 0.5 - y / h)]), n = P.length, K = 10, pos = [], idx = [];
  P.forEach((p, i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n];
    const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    const d0 = unit(p[0] - a[0], p[1] - a[1]), d1 = unit(b[0] - p[0], b[1] - p[1]), t = unit(d0[0] + d1[0], d0[1] + d1[1]);
    const miter = Math.min(1.7, 1 / Math.max(0.5, t[0] * d1[0] + t[1] * d1[1]));
    for (let k = 0; k < K; k++) { const q = (k / K) * Math.PI * 2; pos.push(p[0] - t[1] * Math.cos(q) * r * miter, p[1] + t[0] * Math.cos(q) * r * miter, p[2] + Math.sin(q) * r); }
  });
  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + ((k + 1) % K), c = ((i + 1) % n) * K + k, d = ((i + 1) % n) * K + ((k + 1) % K); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}


/**
 * Lay paint over a material. The metal map says which parts are metal.
 * Returns the colour map and a metalness/roughness map.
 */
function paintOver(face, metal, height, F, coat) {
  const { width: w, height: h } = face, base = tint(face, F), a = face.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h), b = base.getContext('2d').getImageData(0, 0, w, h);
  const read = (src) => { const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const m = read(metal), z = read(height), soft = read(blurred(height, 9 * (w / 2048) + 2)), k = canvas(w, h), kg = k.getContext('2d'), orm = kg.createImageData(w, h), A = a.data, B = b.data, O = orm.data;
  const N = 256, noise = new Float32Array(N * N);
  let s = 77;
  for (let i = 0; i < N * N; i++) noise[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const fbm = (x, y) => { let v = 0, q = 0.5; for (let o = 0; o < 4; o++) { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, n = (i, j) => noise[((Y + j) & 255) * N + ((X + i) & 255)]; v += q * ((n(0, 0) * (1 - fx) + n(1, 0) * fx) * (1 - fy) + (n(0, 1) * (1 - fx) + n(1, 1) * fx) * fy); x *= 2.1; y *= 2.1; q /= 2; } return v; };
  for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    let bare = coat === 'full' ? 0 : m[i + 2] / 255;
    if (coat === 'worn') { const raised = (z[i] - soft[i]) / 255, chip = fbm((x / w) * 26, (y / w) * 26) + Math.max(0, raised) * 1.7; bare = Math.max(bare * 0.8, Math.min(1, Math.max(0, (chip - 0.56) * 14))); }
    // Drawn lines stay visible on bare metal.
    const lum = (A[i] * 0.3 + A[i + 1] * 0.59 + A[i + 2] * 0.11) / 255, ink = lum < 0.35 ? 0.35 + lum * 1.85 : 1;
    for (let j = 0; j < 3; j++) A[i + j] = A[i + j] * (1 - bare) + B[i + j] * bare * ink;
    O[i + 1] = 255 * (0.55 * (1 - bare) + F.roughness * bare); O[i + 2] = 255 * F.metalness * 0.74 * bare; O[i + 3] = 255;
  }
  const out = canvas(w, h);
  out.getContext('2d', { willReadFrequently: true }).putImageData(a, 0, 0);
  kg.putImageData(orm, 0, 0);
  return { map: out, orm: k };
}

// size of the longest side, relief depth, thickness, bevel width and surface curve
const ROUND = (a) => (u, v) => a * (1 - 2 * ((u - 0.5) ** 2 + (v - 0.5) ** 2));
const RELIEF = {
  shield: { size: 2.7, depth: 0.085, thick: 0.09, bevel: 0.02, curve: (u, v) => 0.34 * (1 - (2 * u - 1) ** 2) + 0.07 * (1 - (2 * v - 0.8) ** 2) },
  arms: { size: 3.4, depth: 0.14, thick: 0.13, bevel: 0.03, curve: () => 0 },
  badge: { size: 2.9, depth: 0.08, thick: 0.12, bevel: 0.035, curve: ROUND(0.09) },
  icon: { size: 2.4, depth: 0.09, thick: 0.28, bevel: 0.07, curve: ROUND(0.05) },
  token: { size: 2.4, depth: 0.08, thick: 0.24, bevel: 0.045, curve: () => 0 },
  seal: { size: 2.05, depth: 0.13, thick: 0.02, bevel: 0.13, curve: () => 0 },
};
const MATTE = ['embroidered', 'parchment', 'ink', 'hatched', 'painted', 'sketch', 'sketchcolour', 'pencil', 'marker', 'markermono', 'stamp', 'emboss', 'engraved'];

async function relief(design, look, form, q) {
  const R = RELIEF[form], opt = { ...look, form, face: true }, wax = form === 'seal', F = wax ? {} : FINISHES[look.finish] ?? FINISHES.gilt, coat = COATS[look.coat] ? look.coat : 'metals';
  const [art, raised, metal] = await Promise.all([
    raster(render(design, opt), q.texture), raster(render(design, { ...opt, pass: 'relief' }), q.texture),
    wax || (F.color && coat === 'bare') ? null : raster(render(design, { ...opt, pass: 'metal' }), q.texture / 2),
  ]);
  const k = R.size / Math.max(art.unitW, art.unitH), w = art.unitW * k, h = art.unitH * k, bevel = R.bevel * q.bevel, face = bleed(art);
  const soft = blurred(bleed(raised), (q.smooth * q.texture) / 1280), at = sampler(soft), P = plate(art, w, h, q, bevel), group = new THREE.Group();
  const deep = R.depth * q.relief, thick = R.thick * q.thick, round = P.edge.map((e) => 1 - Math.sqrt(1 - (1 - e) ** 2));
  const drop = wax ? 0.13 * Math.max(0.3, q.thick) : Math.min(bevel, thick * 0.8 + deep * 0.5);
  const z = P.uv.map(([u, v], i) => R.curve(u, v) + (at(u, v) - 0.35) * deep * Math.min(1, P.edge[i] * 1.6) - drop * round[i]), zb = P.uv.map(([u, v]) => R.curve(u, v) - drop - thick);

  const mat = new THREE.MeshPhysicalMaterial({ bumpMap: tex(soft), bumpScale: (wax ? 2.5 : 1.7) * q.bump * Math.min(1.5, q.relief) });
  let map = face;
  if (wax) Object.assign(mat, { roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.28 });
  else if (F.color && coat === 'bare') { map = tint(face, F); Object.assign(mat, { metalness: F.metalness * 0.85, roughness: F.roughness }); }
  else if (F.color || coat === 'worn' || coat === 'bare') {
    const o = paintOver(face, bleed(metal), soft, F.color ? F : { color: coloursOf(design, look).or, metalness: 1, roughness: 0.28 }, coat === 'bare' ? 'metals' : coat);
    map = o.map;
    const m = tex(o.orm);
    Object.assign(mat, { metalnessMap: m, roughnessMap: m, metalness: 1, roughness: 1 });
  } else {
    const m = tex(bleed(metal));
    Object.assign(mat, { metalnessMap: m, roughnessMap: m, metalness: coat === 'full' ? 0.05 : 0.85, roughness: 1, clearcoat: look.style === 'enamel' || form === 'badge' ? 0.8 : 0.2, clearcoatRoughness: 0.25 });
    if (MATTE.includes(look.style)) Object.assign(mat, { metalness: coat === 'full' ? 0 : 0.1, clearcoat: 0.01 });
  }
  // The same features everywhere means one shader to compile, not one per look.
  mat.clearcoat ||= 0.01;
  if (F.color) mat.envMapIntensity = 1.6;
  mat.map = tex(map, true);
  if (look.style === 'neon' && !wax) Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: mat.map, emissiveIntensity: 0.7, metalness: 0.2 });
  if (look.style === 'glass' && !wax) Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: mat.map, emissiveIntensity: 0.22, clearcoat: 1 });

  const front = new THREE.Mesh(surface(P, z), mat), pal = coloursOf(design, look), met = tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'metal') ?? 'or';
  // Sides take the colour at the rim, or the bare material.
  const side = F.color && coat !== 'full' ? new THREE.MeshStandardMaterial({ color: F.color, metalness: F.metalness, roughness: F.roughness }) : new THREE.MeshStandardMaterial({ map: mat.map, roughness: 0.5 });
  group.add(front, new THREE.Mesh(wall(P, z, zb), side));
  if (!wax) {
    const rear = form === 'token' ? { map: mat.map } : { map: tex(tint(face, F.color ? F : form === 'shield' ? FINISHES.wood : { color: '#6d6f73' }), true) };
    group.add(new THREE.Mesh(surface(P, zb, true), new THREE.MeshStandardMaterial({ ...rear, roughness: 0.75, metalness: form === 'token' ? 0 : (F.metalness ?? 0) * 0.8 })));
  }
  const trim = new THREE.MeshStandardMaterial(F.color ? { color: F.color, metalness: F.metalness, roughness: F.roughness } : { color: pal[met], metalness: 0.9, roughness: 0.34 });
  if (F.color) trim.envMapIntensity = side.envMapIntensity = 1.6;
  if (form === 'shield' && P.loops.length === 1 && look.style !== 'sticker') group.add(new THREE.Mesh(moulding(P.loops[0].filter((_, i) => i % Math.max(1, Math.round(q.mesh / 260)) === 0).map((i) => P.at[i]), w, h, (u, v) => R.curve(u, v) - 0.015, 0.036 * Math.max(0.35, q.bevel)), trim));
  if (form === 'token' && art.unitH / art.unitW > 1.2) {
    // A slotted foot holds the standing piece upright.
    const T = thick + drop, foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.58, 0.2, Math.max(24, Math.round(q.mesh / 4))), trim);
    foot.position.set(0, -h / 2 - 0.04, -T / 2);
    group.add(foot);
    group.position.y = 0.08;
  }
  shadows(group);
  return { group, height: h };
}
const shadows = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

let weave;
function weaveMap() {
  if (weave) return weave;
  const c = canvas(8, 8), g = c.getContext('2d');
  g.fillStyle = '#777'; g.fillRect(0, 0, 8, 8);
  g.fillStyle = '#ddd'; g.fillRect(0, 0, 4, 3); g.fillRect(4, 4, 4, 3);
  g.fillStyle = '#222'; g.fillRect(0, 3, 8, 1); g.fillRect(0, 7, 8, 1);
  weave = tex(c);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  return weave;
}
async function cloth(design, look, form, q) {
  const art = await raster(render(design, { ...look, form, face: true }), q.texture), pal = coloursOf(design, look), flag = form === 'flag';
  const k = (flag ? 2.9 : 2.75) / Math.max(art.unitW, art.unitH), w = art.unitW * k, h = art.unitH * k, group = new THREE.Group();
  const bump = weaveMap().clone();
  bump.repeat.set(w * 46, h * 46);
  bump.needsUpdate = true;
  const silk = look.style === 'enamel', map = tex(art, true);
  const mat = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: silk ? 0.42 : 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff').multiplyScalar(0.25), bumpMap: bump, bumpScale: 0.5 * q.bump });
  if (look.style === 'neon') Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.7 });
  const geo = new THREE.PlaneGeometry(w, h, Math.round(flag ? q.cloth : q.cloth * 0.6), Math.round(flag ? q.cloth * 0.5 : q.cloth)), mesh = new THREE.Mesh(geo, mat), rest = geo.attributes.position.array.slice();
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: pal.or, metalness: 1, roughness: 0.28 });
  const rod = (r, len) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), wood);
  const ball = (r, x, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), gold); m.position.set(x, y, 0); return m; };
  group.add(mesh);
  let frame;
  if (flag) {
    const x = -w / 2 - 0.045, pole = rod(0.038, 3.5);
    pole.position.set(x, h / 2 + 0.2 - 1.75, 0);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), gold);
    tip.scale.set(0.75, 1.9, 0.5); tip.position.set(x, h / 2 + 0.38, 0);
    group.add(pole, tip, ball(0.055, x, h / 2 + 0.2));
    frame = (t) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x0 = rest[i * 3], y0 = rest[i * 3 + 1], u = x0 / w + 0.5, a = Math.min(1, u * 1.5);
        p.setXYZ(i, x0 - 0.05 * u * u, y0 - 0.09 * u * u + 0.02 * a * Math.sin(3 * u - 2 * t), a * (0.13 * Math.sin(5.4 * u - 2.5 * t + y0 * 0.9) + 0.045 * Math.sin(11 * u - 4.1 * t - y0 * 2.1)));
      }
    };
    group.position.set(0, 0.42, 0);
  } else {
    const y = h / 2 + 0.03, bar = rod(0.035, w + 0.36);
    bar.rotation.z = Math.PI / 2; bar.position.y = y;
    group.add(bar, ball(0.062, -w / 2 - 0.19, y), ball(0.062, w / 2 + 0.19, y));
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(s * w * 0.46, y, 0), new THREE.Vector3(0, y + 0.42, 0)), 1, 0.012, 8), gold);
      group.add(c);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 10, 28), gold);
    ring.position.y = y + 0.45;
    group.add(ring);
    frame = (t) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x0 = rest[i * 3], y0 = rest[i * 3 + 1], v = 0.5 - y0 / h, u = x0 / w;
        p.setZ(i, v * (0.05 * Math.sin(u * 9 + 0.5 * Math.sin(t * 0.7)) + 0.07 * Math.sin(v * 3 - t * 1.25 + u * 1.5)) + 0.012 * Math.sin(u * 26));
      }
    };
    group.position.y = -0.14;
  }
  const update = (t) => { frame(t); geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  update(0.6);
  shadows(group);
  return { group, update, height: h };
}

/** The seal hangs on a charter that carries the blazon in ink. */
async function charter(design, look, q) {
  const { group: seal } = await relief(design, look, 'seal', q), group = new THREE.Group();
  await Promise.all([useFont('Grenze Gotisch'), useFont('Grenze')]);
  const c = canvas(1200, 1200), g = c.getContext('2d');
  g.fillStyle = '#e9ddbf'; g.fillRect(0, 0, 1200, 1200);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() > 0.4 ? '120,84,36' : '255,250,230'},${rnd() * 0.09})`; g.beginPath(); g.arc(rnd() * 1200, rnd() * 1200, 1 + rnd() * 9, 0, 7); g.fill(); }
  const edge = g.createRadialGradient(600, 600, 420, 600, 600, 860);
  edge.addColorStop(0, 'rgba(110,70,20,0)'); edge.addColorStop(1, 'rgba(110,70,20,.42)');
  g.fillStyle = edge; g.fillRect(0, 0, 1200, 1200);
  g.fillStyle = '#2b1d12'; g.textAlign = 'center';
  let size = 84;
  do g.font = `600 ${size}px "Grenze Gotisch", serif`; while (g.measureText(design.name).width > 960 && (size -= 4));
  g.fillText(design.name, 600, 150);
  g.font = '600 40px Grenze, serif';
  const lines = [];
  let line = '';
  for (const word of design.blazon.split(' ')) { if (g.measureText(`${line} ${word}`).width > 900) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word; }
  lines.push(line);
  if (lines.length > 5) lines.splice(5, Infinity, '…');
  lines.forEach((l, i) => g.fillText(l, 600, 228 + i * 50));
  const page = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3, 40, 40), new THREE.MeshStandardMaterial({ map: tex(c, true), roughness: 0.95, side: THREE.DoubleSide }));
  const p = page.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.65, y = p.getY(i) / 1.65; p.setZ(i, 0.1 * Math.max(0, Math.abs(x) - 0.55) ** 2 * 6 * (0.6 + 0.4 * y) + 0.14 * Math.max(0, -y - 0.7) ** 2 * 5); }
  page.geometry.computeVertexNormals();
  page.position.z = -0.14;
  const col = coloursOf(design, look)[tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'colour') ?? 'gules'];
  const silk = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).multiplyScalar(0.75), roughness: 0.55, sheen: 0.8, side: THREE.DoubleSide });
  for (const k of [-1, 1]) {
    const r = new THREE.Shape([[-0.12, 0], [0.12, 0], [0.12, -1.02], [0, -0.9], [-0.12, -1.02]].map((q) => new THREE.Vector2(...q)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(r), silk);
    m.position.set(k * 0.12, -0.62, -0.095 + k * 0.008); m.rotation.z = k * 0.24;
    group.add(m);
  }
  seal.position.set(0, -0.5, 0.02);
  seal.rotation.z = 0.06;
  group.add(page, seal);
  shadows(group);
  return { group, height: 3 };
}

/** Build the model for a design. Returns { group, update?, triangles }. */
export async function build(design, choice, quality) {
  const look = { ...choice, ...pickLook(design, choice) }, q = { ...PRESETS.normal, ...Object.fromEntries(Object.entries(QUALITY).map(([k, v]) => [k, Math.max(v.min, Math.min(v.max, quality?.[k] ?? v.value))])), texture: quality?.texture ?? 2048 };
  const out = await (choice.form === 'flag' || choice.form === 'banner' ? cloth(design, look, choice.form, q) : choice.form === 'seal' ? charter(design, look, q) : relief(design, look, choice.form, q));
  out.triangles = 0;
  out.group.traverse((o) => { if (o.isMesh) out.triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
  return out;
}
