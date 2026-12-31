// SVG strings to images, canvases and files.
import { withFont } from './fonts.js';
import { dots, pixelate, pixelSvg, SAMPLES } from '../core/pixel.js';

/** An SVG as an image address. */
export const uri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** The same SVG with a fixed size in pixels. */
const sized = (svg, W, H) => svg.replace('<svg ', `<svg width="${W}" height="${H}" `);
/** Load an SVG as an image, ready to draw. */
async function load(svg) {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.src = url;
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  return img;
}
/** Pixel art as an array of colours: { px, cols, rows, ... }, or null for other drawings. */
export async function grid(svg) {
  const g = dots(svg);
  if (!g) return null;
  const W = g.cols * SAMPLES;
  const H = g.rows * SAMPLES;
  const pen = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  pen.drawImage(await load(sized(await withFont(svg), W, H)), 0, 0, W, H);
  return { ...g, px: pixelate(pen.getImageData(0, 0, W, H).data, g) };
}
/** A drawing ready to stand alone: lettering embedded, pixel art made into dots. */
export async function finish(svg) {
  const g = await grid(svg);
  return g ? pixelSvg(svg, g.px, g) : withFont(svg);
}
/** Load a drawing at a size. `whole` gives every dot of pixel art the same number of pixels. */
async function picture(svg, longSide, whole = true) {
  const [, , w, h] = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number);
  const k = longSide / Math.max(w, h);
  const g = dots(svg);
  let W = Math.round(w * k);
  let H = Math.round(h * k);
  if (g && whole) {
    const zoom = Math.max(1, Math.floor(longSide / Math.max(g.cols, g.rows)));
    W = g.cols * zoom;
    H = g.rows * zoom;
  }
  return { img: await load(sized(await finish(svg), W, H)), W, H, unit: [w, h], dotted: !!g };
}
/** An SVG as a canvas, for saving as a file. */
export async function raster(svg, longSide) {
  const { img, W, H } = await picture(svg, longSide);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return c;
}
/**
 * An SVG as an ImageBitmap. The canvas is left on the GPU: textured styles use
 * large filters, which take over half a second to draw on the main thread.
 */
export async function shot(svg, longSide, asTexture = false) {
  const { img, W, H, unit } = await picture(svg, longSide);
  const c = new OffscreenCanvas(W, H);
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return {
    image: asTexture
      ? await createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      : c.transferToImageBitmap(),
    unit,
  };
}
/** An SVG as a small image file, for grids and thumbnails. */
export async function stamp(svg, longSide) {
  // Pixel art is made larger than it is shown and kept lossless, so its dots stay crisp.
  const { img, W, H, dotted } = await picture(svg, dots(svg) ? longSide * 2 : longSide);
  const c = new OffscreenCanvas(W, H);
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return c.convertToBlob(dotted ? { type: 'image/png' } : { type: 'image/webp', quality: 0.9 });
}
/** Save a file to the computer. */
export function download(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
