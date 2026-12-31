// Puts a floating box next to the thing it belongs to, always inside the window.
const EDGE = 8;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/**
 * Work out where a box of w by h goes, next to the rectangle `a`, in a window of
 * W by H. Below if there is room, then above, then to a side.
 */
export function spot(a, w, h, W, H, { gap = 8, centre = false } = {}) {
  let x = centre ? (a.left + a.right - w) / 2 : a.left;
  let y;
  if (a.bottom + gap + h <= H - EDGE) y = a.bottom + gap;
  else if (a.top - gap - h >= EDGE) y = a.top - gap - h;
  else {
    y = (a.top + a.bottom - h) / 2;
    if (a.right + gap + w <= W - EDGE) x = a.right + gap;
    else if (a.left - gap - w >= EDGE) x = a.left - gap - w;
  }
  return [clamp(x, EDGE, Math.max(EDGE, W - w - EDGE)), clamp(y, EDGE, Math.max(EDGE, H - h - EDGE))];
}
/** Move `box`, a fixed element that is already showing, next to `anchor`. */
export function place(box, anchor, options) {
  const W = document.documentElement.clientWidth;
  const H = innerHeight;
  box.style.maxWidth = `${W - 2 * EDGE}px`;
  box.style.maxHeight = `${H - 2 * EDGE}px`;
  const [x, y] = spot(anchor.getBoundingClientRect(), box.offsetWidth, box.offsetHeight, W, H, options);
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(y)}px`;
}
