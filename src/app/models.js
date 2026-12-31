// Turns rendered faces into meshes: relief from height maps, cloth, and seals.
import * as THREE from 'three';
import { render, pickShape, pickLook, tincturesOf, PALETTES, TINCTURES } from '../core/index.js';
import { raster } from './raster.js';

export const FINISHES = {
  painted: { name: 'Painted and gilt' },
  bronze: { name: 'Cast bronze', color: '#8c5a30', metalness: 1, roughness: 0.38 },
  steel: { name: 'Forged steel', color: '#aab2ba', metalness: 1, roughness: 0.34 },
  gold: { name: 'Gold', color: '#e5b13a', metalness: 1, roughness: 0.22 },
  stone: { name: 'Carved stone', color: '#b9b4a6', metalness: 0, roughness: 0.95, grain: 0.16 },
  wood: { name: 'Carved oak', color: '#8a5a32', metalness: 0, roughness: 0.7, grain: 0.3, streak: true },
};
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

/** Trace the alpha edge of a canvas with marching squares. Returns loops in 0..1. */
function trace(src, size = 320) {
  const k = size / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k);
  const c = canvas(w + 2, h + 2), g = c.getContext('2d');
  g.drawImage(src, 1, 1, w, h);
  const W = w + 2, H = h + 2, px = g.getImageData(0, 0, W, H).data, a = (x, y) => px[(y * W + x) * 4 + 3] - 127.5;
  const next = new Map(), key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const v = [a(x, y), a(x + 1, y), a(x + 1, y + 1), a(x, y + 1)], id = v.reduce((s, q, i) => s | (q > 0 ? 1 << i : 0), 0);
    if (!id || id === 15) continue;
    const L = (p, q) => p / (p - q);
    const e = [[x + L(v[0], v[1]), y], [x + 1, y + L(v[1], v[2])], [x + L(v[3], v[2]), y + 1], [x, y + L(v[0], v[3])]];
    // Each entry is [from edge, to edge] with the solid side kept on the right.
    const seg = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] }[id];
    for (const [p, q] of seg) next.set(key(e[p]), [e[p], e[q]]);
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    let [k0, step] = next.entries().next().value;
    while (step) { next.delete(k0); loop.push([(step[0][0] - 0.5) / w, (step[0][1] - 0.5) / h]); k0 = key(step[1]); step = next.get(k0); }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
/** Resample a closed polygon so walls and rims follow a curved surface. */
function dense(poly, step) {
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / step);
    return l < 1e-4 ? [] : Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });
}

/** A displaced grid whose silhouette comes from the texture's alpha. */
function sheet(w, h, segs, z) {
  const nx = Math.round(w >= h ? segs : (segs * w) / h), ny = Math.round(w >= h ? (segs * h) / w : segs);
  const g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setZ(i, z(uv.getX(i), 1 - uv.getY(i)));
  g.computeVertexNormals();
  return g;
}
function wall(loops, w, h, top, bottom) {
  const pos = [], idx = [];
  for (const loop of loops) {
    const base = pos.length / 3, n = loop.length;
    for (const [u, v] of loop) pos.push((u - 0.5) * w, (0.5 - v) * h, top(u, v), (u - 0.5) * w, (0.5 - v) * h, bottom(u, v));
    for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A round moulding swept along the outline. */
function moulding(loop, w, h, z, r) {
  const P = loop.map(([u, v]) => [(u - 0.5) * w, (0.5 - v) * h, z(u, v)]), n = P.length, K = 10, pos = [], idx = [];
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

function sampler(c) {
  const { width: W, height: H } = c, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  return (u, v) => {
    const x = Math.max(0, Math.min(W - 1.001, u * W - 0.5)), y = Math.max(0, Math.min(H - 1.001, v * H - 0.5)), i = x | 0, j = y | 0, a = x - i, b = y - j;
    const q = (m, n) => d[((j + n) * W + i + m) * 4];
    return ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255;
  };
}

const RELIEF = {
  shield: { size: 2.7, depth: 0.075, thick: 0.09, base: '#5a5a5a', curve: (u, v) => 0.34 * (1 - (2 * u - 1) ** 2) + 0.07 * (1 - (2 * v - 0.8) ** 2) },
  arms: { size: 3.05, depth: 0.13, thick: 0.16, base: '#808080', curve: () => 0 },
  badge: { size: 3, depth: 0.07, thick: 0.12, base: '#8a8a8a', curve: (u, v) => 0.09 * (1 - 2 * ((u - 0.5) ** 2 + (v - 0.5) ** 2)) },
  icon: { size: 2.4, depth: 0.09, thick: 0.3, base: '#5a5a5a', curve: (u, v) => 0.05 * (1 - 2 * ((u - 0.5) ** 2 + (v - 0.5) ** 2)) },
  seal: { size: 2.05, depth: 0.13, thick: 0.1, base: '#b0b0b0', curve: () => 0 },
};
const RES = 1280;

async function relief(design, look, form, finish) {
  const R = RELIEF[form], opt = { ...look, form, face: true };
  const [face, height, metal] = await Promise.all([
    raster(render(design, opt), RES), raster(render(design, { ...opt, pass: 'relief' }), RES, { background: R.base, blur: form === 'seal' ? 2.6 : 2.4 }),
    form !== 'seal' && finish.color == null ? raster(render(design, { ...opt, pass: 'metal' }), RES / 2, { background: '#009a00' }) : null,
  ]);
  const k = R.size / Math.max(face.unitW, face.unitH), w = face.unitW * k, h = face.unitH * k;
  const at = sampler(height), z = (u, v) => R.curve(u, v) + (at(u, v) - 0.35) * R.depth, group = new THREE.Group();
  const plain = finish.color == null || form === 'seal';
  const map = tex(plain ? face : tint(face, finish), true);
  const mat = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, bumpMap: tex(height), bumpScale: form === 'seal' ? 2.5 : 1.6 });
  if (form === 'seal') Object.assign(mat, { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.2 });
  else if (plain) {
    const m = tex(metal);
    Object.assign(mat, { metalnessMap: m, roughnessMap: m, metalness: 0.85, roughness: 1, clearcoat: look.style === 'enamel' || form === 'badge' ? 0.9 : 0.25, clearcoatRoughness: 0.25 });
    if (look.style === 'neon') Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.7, metalness: 0.2 });
    if (look.style === 'glass') Object.assign(mat, { roughness: 0.4, metalness: 0.1, clearcoat: 1, emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.22 });
    if (['embroidered', 'parchment', 'ink', 'hatched'].includes(look.style)) Object.assign(mat, { metalness: 0.12, clearcoat: 0 });
  } else Object.assign(mat, { metalness: finish.metalness, roughness: finish.roughness });

  const front = new THREE.Mesh(sheet(w, h, 260, z), mat);
  const pal = PALETTES[look.palette], met = tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'metal') ?? 'or';
  const trim = new THREE.MeshStandardMaterial(!plain ? { color: finish.color, metalness: finish.metalness, roughness: finish.roughness, side: THREE.DoubleSide }
    : form === 'seal' ? { color: averageColour(face), roughness: 0.45, side: THREE.DoubleSide } : { color: form === 'icon' ? averageColour(face) : pal[met], metalness: form === 'icon' ? 0.3 : 0.9, roughness: 0.36, side: THREE.DoubleSide });
  const S = pickShape(form, design, look);
  const loops = form === 'shield' ? [dense(S.poly.map(([x, y]) => [x / face.unitW, y / face.unitH]), 0.012)] : trace(face, form === 'arms' || form === 'badge' ? 480 : 320);
  const back = (u, v) => R.curve(u, v) - R.thick;
  group.add(front, new THREE.Mesh(wall(loops, w, h, z, back), trim));
  if (form !== 'seal') {
    const rear = new THREE.Mesh(sheet(w, h, 60, back), new THREE.MeshStandardMaterial({ map: tex(tint(face, plain && form === 'shield' ? FINISHES.wood : plain ? { color: '#6d6f73' } : finish), true), alphaTest: 0.5, side: THREE.BackSide, roughness: 0.75, metalness: plain ? 0 : finish.metalness }));
    group.add(rear);
  }
  if (form === 'shield') group.add(new THREE.Mesh(moulding(loops[0], w, h, (u, v) => R.curve(u, v) - 0.015, 0.042), trim));
  shadows(group);
  return { group, height: h, front };
}
function averageColour(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4 * 97) if (d[i + 3] > 200) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
  return new THREE.Color(`rgb(${s.map((x) => Math.round(x / (n || 1))).join(',')})`);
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
async function cloth(design, look, form) {
  const face = await raster(render(design, { ...look, form, face: true }), RES), flag = form === 'flag';
  const k = (flag ? 2.9 : 2.75) / Math.max(face.unitW, face.unitH), w = face.unitW * k, h = face.unitH * k, group = new THREE.Group();
  const bump = weaveMap().clone();
  bump.repeat.set(w * 46, h * 46);
  bump.needsUpdate = true;
  const silk = look.style === 'enamel', map = tex(face, true);
  const mat = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: silk ? 0.42 : 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff').multiplyScalar(0.25), bumpMap: bump, bumpScale: 0.5 });
  if (look.style === 'neon') Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.7 });
  const geo = new THREE.PlaneGeometry(w, h, flag ? 72 : 40, flag ? 30 : 60), mesh = new THREE.Mesh(geo, mat), rest = geo.attributes.position.array.slice();
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: PALETTES[look.palette].or, metalness: 1, roughness: 0.28 });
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
async function charter(design, look, finish) {
  const { group: seal } = await relief(design, look, 'seal', finish), group = new THREE.Group();
  await Promise.all([document.fonts.load('600 60px "Grenze Gotisch"'), document.fonts.load('500 40px Grenze')]);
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
  g.font = '500 40px Grenze, serif';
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
  const col = PALETTES[look.palette][tincturesOf(design.coat).find((t) => TINCTURES[t].cls === 'colour') ?? 'gules'];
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

/** Build the model for a design. Returns { group, update? }. */
export async function build(design, choice) {
  const look = { ...choice, ...pickLook(design, choice) }, finish = FINISHES[choice.finish] ?? FINISHES.painted;
  if (choice.form === 'flag' || choice.form === 'banner') return cloth(design, look, choice.form);
  if (choice.form === 'seal') return charter(design, look, finish);
  return relief(design, look, choice.form, finish);
}
