// Links and short codes that bring back exactly the same coat.
import { DEFAULTS, sane } from './state.js';

const PLACE = ['page', 'view'];
/** Do two values hold the same data? */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Everything about a coat that differs from the defaults, without its seed. */
const changes = (s) =>
  Object.fromEntries(
    Object.entries(s).filter(
      ([k, v]) => k in DEFAULTS && k !== 'seed' && !PLACE.includes(k) && !same(v, DEFAULTS[k]),
    ),
  );
/** Run bytes through a compression stream. */
const pipe = async (bytes, by) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());

/** The seed alone if that is all it takes, otherwise the seed, "~" and the changes. */
export async function codeOf(s) {
  const c = changes(s);
  if (!Object.keys(c).length) return s.seed;
  const b = await pipe(new TextEncoder().encode(JSON.stringify(c)), new CompressionStream('deflate-raw'));
  return `${s.seed}~${btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')}`;
}
/** A link that opens exactly this coat. */
export function linkOf(s, base) {
  const q = new URLSearchParams({ seed: s.seed });
  for (const [k, v] of Object.entries(changes(s))) q.set(k, typeof v === 'object' ? JSON.stringify(v) : v);
  return `${base}#${q}`;
}
/** Read a state back from the text of a link. */
export function fromQuery(text) {
  const q = new URLSearchParams(text);
  const raw = {};
  for (const [k, d] of Object.entries(DEFAULTS))
    if (q.has(k)) {
      if (typeof d !== 'object') raw[k] = q.get(k);
      else
        try {
          raw[k] = JSON.parse(q.get(k));
        } catch {
          /* a damaged link loses only this part */
        }
    }
  return raw;
}
/** Read a link, a code or a plain seed back into a document. */
export async function readShared(text) {
  text = text.trim();
  if (/^https?:\/\/[^#]*#/.test(text))
    return sane({ ...fromQuery(text.slice(text.indexOf('#') + 1)), page: 'create' });
  const cut = text.lastIndexOf('~');
  if (cut > 0)
    try {
      const b = Uint8Array.from(
        atob(
          text
            .slice(cut + 1)
            .replace(/-/g, '+')
            .replace(/_/g, '/'),
        ),
        (c) => c.charCodeAt(0),
      );
      return sane({
        ...JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw')))),
        seed: text.slice(0, cut),
        page: 'create',
      });
    } catch {
      throw new Error('That code is incomplete. Copy all of it and try again.');
    }
  return sane({ seed: text });
}
