// SVG strings to images, canvases and files.
import { withFont } from './fonts.js';

export const uri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export async function raster(svg, longSide, { background } = {}) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = longSide / Math.max(w, h);
  const img = new Image();
  const W = Math.round(w * k), H = Math.round(h * k);
  img.src = uri((await withFont(svg)).replace('<svg ', `<svg width="${W}" height="${H}" `));
  await img.decode();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (background) { g.fillStyle = background; g.fillRect(0, 0, W, H); }
  g.drawImage(img, 0, 0, W, H);
  return Object.assign(c, { unitW: w, unitH: h });
}
export function download(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
