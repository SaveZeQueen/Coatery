// SVG strings to images, canvases and files.
import { withFont } from './fonts.js';

export const uri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

async function picture(svg, longSide) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = longSide / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k), img = new Image();
  img.src = uri((await withFont(svg)).replace('<svg ', `<svg width="${W}" height="${H}" `));
  await img.decode();
  return { img, W, H, unit: [w, h] };
}
/** An SVG as a canvas, for saving as a file. */
export async function raster(svg, longSide) {
  const { img, W, H } = await picture(svg, longSide), c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return c;
}
/**
 * An SVG as an ImageBitmap. The canvas is left on the GPU: textured styles use
 * large filters, which take over half a second to draw on the main thread.
 */
export async function shot(svg, longSide, asTexture = false) {
  const { img, W, H, unit } = await picture(svg, longSide), c = new OffscreenCanvas(W, H);
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return { image: asTexture ? await createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : c.transferToImageBitmap(), unit };
}
export function download(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
