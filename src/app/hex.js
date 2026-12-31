// Sums on colours, for the picker.

/** "#rrggbb" to hue 0-360, saturation 0-1 and value 0-1. */
export function toHsv(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let hue = 0;
  if (d) {
    if (v === r) hue = ((g - b) / d + 6) % 6;
    else hue = v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  }
  return [hue * 60, v ? d / v : 0, v];
}
/** Hue, saturation and value back to "#rrggbb". */
export function toHex([hue, s, v]) {
  const part = (n) => {
    const k = (n + hue / 60) % 6;
    const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(5)}${part(3)}${part(1)}`;
}
/** Read a typed colour: "#1f4e9e", "1f4e9e", "#14e" or "rgb(31, 78, 158)". Null if it is none. */
export function readHex(text) {
  const s = text.trim().toLowerCase();
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/.exec(s)?.[1];
  if (m) return `#${m.length === 3 ? [...m].map((c) => c + c).join('') : m}`;
  const n = /^(?:rgb)?\(?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)?$/.exec(s);
  if (!n || n.slice(1).some((c) => +c > 255)) return null;
  return `#${n
    .slice(1)
    .map((c) => (+c).toString(16).padStart(2, '0'))
    .join('')}`;
}
