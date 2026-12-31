// Bundled and uploaded lettering, for the page and for images that embed it.
import grenze from '@fontsource/grenze/files/grenze-latin-600-normal.woff2?url';
import gotisch from '@fontsource/grenze-gotisch/files/grenze-gotisch-latin-600-normal.woff2?url';
import cinzel from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff2?url';
import cormorant from '@fontsource/cormorant-sc/files/cormorant-sc-latin-700-normal.woff2?url';
import fell from '@fontsource/im-fell-english/files/im-fell-english-latin-400-normal.woff2?url';
import uncial from '@fontsource/uncial-antiqua/files/uncial-antiqua-latin-400-normal.woff2?url';
import medieval from '@fontsource/medievalsharp/files/medievalsharp-latin-400-normal.woff2?url';
import metamorphous from '@fontsource/metamorphous/files/metamorphous-latin-400-normal.woff2?url';
import pirata from '@fontsource/pirata-one/files/pirata-one-latin-400-normal.woff2?url';
import oswald from '@fontsource/oswald/files/oswald-latin-600-normal.woff2?url';
import { FONTS } from '../core/index.js';

const FILES = {
  grenze,
  'grenze-gotisch': gotisch,
  cinzel,
  cormorant,
  fell,
  uncial,
  medieval,
  metamorphous,
  pirata,
  oswald,
};
// family -> { weight, url }
const known = new Map(
  Object.entries(FILES).map(([id, url]) => [FONTS[id].family, { weight: FONTS[id].weight, url }]),
);
const ready = new Map();
const data = new Map();

/** Make a family usable on the page. */
export function useFont(family) {
  const f = known.get(family);
  if (!f) return Promise.resolve();
  if (!ready.has(family))
    ready.set(
      family,
      new FontFace(family, `url(${f.url})`, { weight: String(f.weight) })
        .load()
        .then((face) => {
          document.fonts.add(face);
        })
        .catch(() => ready.delete(family)),
    );
  return ready.get(family);
}
/** Register an uploaded font file. Throws if the browser cannot read it. */
export async function addFont(family, blob) {
  const url = URL.createObjectURL(blob);
  try {
    document.fonts.add(await new FontFace(family, `url(${url})`, { weight: '400' }).load());
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('That file is not a font this browser can read. Use a TTF, OTF, WOFF or WOFF2 file.');
  }
  known.set(family, { weight: 400, url });
  ready.set(family, Promise.resolve());
}
/** Forget an uploaded font. */
export function dropFont(family) {
  known.delete(family);
  ready.delete(family);
  data.delete(family);
}

/** A file as a data: address, for embedding. */
const asData = (blob) =>
  new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.onerror = () => no(f.error);
    f.readAsDataURL(blob);
  });
/** Images cannot see the page's fonts, so lettering carries its own copy. */
export async function withFont(svg) {
  const used = new Set(
    [...svg.matchAll(/font-family="&#39;(.+?)&#39;/g)].map((m) =>
      m[1].replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)),
    ),
  );
  const css = await Promise.all(
    [...used]
      .filter((n) => known.has(n))
      .map(async (n) => {
        const { url, weight } = known.get(n);
        if (!data.has(n))
          data.set(
            n,
            fetch(url)
              .then((r) => r.blob())
              .then(asData)
              .catch(() => ''),
          );
        const src = await data.get(n);
        return (
          src &&
          `@font-face{font-family:"${n.replace(/[<&"\\]/g, '')}";font-weight:${weight};src:url(${src})}`
        );
      }),
  );
  const all = css.filter(Boolean).join('');
  return all ? svg.replace('<defs>', `<defs><style>${all}</style>`) : svg;
}
/** Load every font a drawing uses, then resolve. */
export const fontsIn = (svg) =>
  Promise.all(
    [
      ...new Set(
        [...svg.matchAll(/font-family="&#39;(.+?)&#39;/g)].map((m) =>
          m[1].replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)),
        ),
      ),
    ].map(useFont),
  );
