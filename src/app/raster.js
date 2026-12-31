// SVG strings to images, canvases and files.
import grenze from '@fontsource/grenze/files/grenze-latin-600-normal.woff2?url';

export const uri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// Images cannot see the page's web fonts, so lettering carries its own copy.
let fontCss;
export async function withFont(svg) {
  if (!svg.includes('<text')) return svg;
  fontCss ??= fetch(grenze).then((r) => r.blob()).then((b) => new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(`<style>@font-face{font-family:Grenze;font-weight:500 700;src:url(${f.result}) format("woff2")}</style>`);
    f.onerror = no;
    f.readAsDataURL(b);
  })).catch(() => '');
  return svg.replace('<defs>', `<defs>${await fontCss}`);
}
export async function raster(svg, longSide, { background, blur } = {}) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = longSide / Math.max(w, h);
  const img = new Image();
  const W = Math.round(w * k), H = Math.round(h * k);
  img.src = uri((await withFont(svg)).replace('<svg ', `<svg width="${W}" height="${H}" `));
  await img.decode();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (background) { g.fillStyle = background; g.fillRect(0, 0, W, H); }
  if (blur) g.filter = `blur(${blur}px)`;
  g.drawImage(img, 0, 0, W, H);
  g.filter = 'none';
  return Object.assign(c, { unitW: w, unitH: h });
}
export function download(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
