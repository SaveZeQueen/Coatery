// Turns rendered faces into models: reliefs, cloth, and seals. The heavy work
// happens in solid.js, inside a worker.
import * as THREE from 'three';
import { render, pickLook, tincturesOf, coloursOf, TINCTURES } from '../core/index.js';
import { shot } from './raster.js';
import { useFont } from './fonts.js';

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

/** A texture from a bitmap. Bitmaps are never flipped, so v runs downward. */
const tex = (image, srgb = false) => {
  const t = image instanceof ImageBitmap ? new THREE.Texture(image) : new THREE.CanvasTexture(image);
  if (image instanceof ImageBitmap) { t.flipY = false; t.needsUpdate = true; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const MATTE = ['embroidered', 'parchment', 'ink', 'hatched', 'painted', 'sketch', 'sketchcolour', 'pencil', 'marker', 'markermono', 'stamp', 'emboss', 'engraved'];

// ---- The worker ----
let worker, serial = 0;
const waiting = new Map();
function forge(job) {
  worker ??= (() => {
    const w = new Worker(new URL('./solid.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: { id, out, error } }) => { const [ok, no] = waiting.get(id); waiting.delete(id); error ? no(new Error(error)) : ok(out); };
    w.onerror = (e) => { for (const [, no] of waiting.values()) no(new Error(e.message || 'The model worker stopped')); waiting.clear(); worker = null; };
    return w;
  })();
  const id = ++serial;
  return new Promise((ok, no) => { waiting.set(id, [ok, no]); worker.postMessage({ id, job }, [job.art, job.raised, job.metal].filter(Boolean)); });
}
const geometry = (s) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.nor, 3));
  if (s.uv) g.setAttribute('uv', new THREE.BufferAttribute(s.uv, 2));
  g.setIndex(new THREE.BufferAttribute(s.idx, 1));
  return g;
};

async function relief(design, look, form, q, stale) {
  const opt = { ...look, form, face: true }, wax = form === 'seal', F = wax ? {} : FINISHES[look.finish] ?? FINISHES.gilt, coat = COATS[look.coat] ? look.coat : 'metals', pal = coloursOf(design, look);
  const paint = wax ? 'wax' : F.color && coat === 'bare' ? 'bare' : F.color || coat === 'worn' || coat === 'bare' ? 'over' : 'own';
  const [art, raised, metal] = await Promise.all([
    shot(render(design, opt), q.texture), shot(render(design, { ...opt, pass: 'relief' }), q.texture),
    wax || paint === 'bare' ? null : shot(render(design, { ...opt, pass: 'metal' }), q.texture / 2),
  ]);
  if (stale?.()) { for (const b of [art, raised, metal]) b?.image.close(); return null; }
  const S = await forge({
    art: art.image, raised: raised.image, metal: metal?.image, unit: art.unit, form, q, paint, coat: coat === 'bare' ? 'metals' : coat, trim: form === 'shield' && look.style !== 'sticker',
    F: paint === 'over' && !F.color ? { color: pal.or, metalness: 1, roughness: 0.28 } : F,
  });
  const map = tex(S.maps.map, true), group = new THREE.Group(), { w, h, thick, drop } = S;
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: tex(S.maps.bump), bumpScale: (wax ? 2.5 : 1.7) * q.bump * Math.min(1.5, q.relief) });
  if (S.maps.orm) mat.metalnessMap = mat.roughnessMap = tex(S.maps.orm);
  if (paint === 'wax') Object.assign(mat, { roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.28 });
  else if (paint === 'bare') Object.assign(mat, { metalness: F.metalness * 0.85, roughness: F.roughness });
  else if (paint === 'over') Object.assign(mat, { metalness: 1, roughness: 1 });
  else if (MATTE.includes(look.style)) Object.assign(mat, { metalness: coat === 'full' ? 0 : 0.1, roughness: 1, clearcoatRoughness: 0.25 });
  else Object.assign(mat, { metalness: coat === 'full' ? 0.05 : 0.85, roughness: 1, clearcoat: look.style === 'enamel' || form === 'badge' ? 0.8 : 0.2, clearcoatRoughness: 0.25 });
  // The same features everywhere means one shader to compile, not one per look.
  mat.clearcoat ||= 0.01;
  if (F.color) mat.envMapIntensity = 1.6;
  if (look.style === 'neon' && !wax) Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.7, metalness: 0.2 });
  if (look.style === 'glass' && !wax) Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.22, clearcoat: 1 });

  const met = tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'metal') ?? 'or';
  // Sides take the colour at the rim, or the bare material.
  const side = S.maps.side ? new THREE.MeshStandardMaterial({ map: tex(S.maps.side, true), roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: F.color, metalness: F.metalness, roughness: F.roughness });
  group.add(new THREE.Mesh(geometry(S.shells.front), mat), new THREE.Mesh(geometry(S.shells.side), side));
  if (S.shells.back) {
    const plain = F.color ? { color: F.color, metalness: F.metalness * 0.8, roughness: 0.6 } : form === 'shield' ? { map: grain(), roughness: 0.75 } : { color: '#8b8e92', metalness: 0.5, roughness: 0.55 };
    group.add(new THREE.Mesh(geometry(S.shells.back), new THREE.MeshStandardMaterial(form === 'token' ? { map, roughness: 0.75 } : plain)));
  }
  const trim = new THREE.MeshStandardMaterial(F.color ? { color: F.color, metalness: F.metalness, roughness: F.roughness } : { color: pal[met], metalness: 0.9, roughness: 0.34 });
  if (F.color) trim.envMapIntensity = side.envMapIntensity = 1.6;
  if (S.shells.trim) group.add(new THREE.Mesh(geometry(S.shells.trim), trim));
  if (form === 'token' && h / w > 1.2) {
    // A slotted foot holds the standing piece upright.
    const T = thick + drop, foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.58, 0.2, Math.max(24, Math.round(q.mesh / 4))), trim);
    foot.position.set(0, -h / 2 - 0.04, -T / 2);
    group.add(foot);
    group.position.y = 0.08;
  }
  shadows(group);
  return { group, height: h };
}
let planks;
/** Boards for the backs of shields, shared by every model. */
function grain() {
  if (planks) return planks;
  const c = canvas(512, 512), g = c.getContext('2d');
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${26 + rnd() * 5} ${36 + rnd() * 8}% ${31 + rnd() * 6}%)`; g.fillRect((i * 512) / 6, 0, 86, 512); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = rnd() > 0.5 ? `rgba(255,235,200,${rnd() * 0.07})` : `rgba(20,10,0,${rnd() * 0.2})`; g.fillRect(rnd() * 512, rnd() * 512 - 60, 1 + rnd() * 1.6, 30 + rnd() * 160); }
  g.fillStyle = 'rgba(15,8,0,.6)';
  for (let i = 1; i < 6; i++) g.fillRect((i * 512) / 6 - 1, 0, 2, 512);
  planks = tex(c, true);
  planks.userData.shared = true;
  return planks;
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
  weave.userData.shared = true;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  return weave;
}
async function cloth(design, look, form, q) {
  const art = await shot(render(design, { ...look, form, face: true }), q.texture, true), pal = coloursOf(design, look), flag = form === 'flag';
  const k = (flag ? 2.9 : 2.75) / Math.max(...art.unit), w = art.unit[0] * k, h = art.unit[1] * k, group = new THREE.Group();
  const bump = weaveMap().clone();
  bump.repeat.set(w * 46, h * 46);
  bump.needsUpdate = true;
  const silk = look.style === 'enamel', map = tex(art.image, true);
  const mat = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: silk ? 0.42 : 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff').multiplyScalar(0.25), bumpMap: bump, bumpScale: 0.5 * q.bump });
  if (look.style === 'neon') Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.7 });
  const geo = new THREE.PlaneGeometry(w, h, Math.round(flag ? q.cloth : q.cloth * 0.6), Math.round(flag ? q.cloth * 0.5 : q.cloth)), mesh = new THREE.Mesh(geo, mat), rest = geo.attributes.position.array.slice();
  // The picture is stored top row first.
  for (let i = 0, uv = geo.attributes.uv; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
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
async function charter(design, look, q, stale) {
  const made = await relief(design, look, 'seal', q, stale);
  if (!made) return null;
  const { group: seal } = made, group = new THREE.Group();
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

/**
 * Build the model for a design. Returns { group, update?, triangles }, or null
 * when `stale()` says part-way that it is no longer wanted.
 */
export async function build(design, choice, quality, stale) {
  const look = { ...choice, ...pickLook(design, choice) }, q = { ...PRESETS.normal, ...Object.fromEntries(Object.entries(QUALITY).map(([k, v]) => [k, Math.max(v.min, Math.min(v.max, quality?.[k] ?? v.value))])), texture: quality?.texture ?? 2048 };
  const out = await (choice.form === 'flag' || choice.form === 'banner' ? cloth(design, look, choice.form, q) : choice.form === 'seal' ? charter(design, look, q, stale) : relief(design, look, choice.form, q, stale));
  if (!out) return null;
  out.triangles = 0;
  out.group.traverse((o) => { if (o.isMesh) out.triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
  return out;
}
