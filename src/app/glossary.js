// What the words of heraldry mean, and the (i) buttons that explain them.
// `real` names an entry in FAMOUS, shown as an example drawn by Coatery.
import { FAMOUS, generate } from '../core/index.js';
import { h, icon } from './ui.js';
import { place } from './place.js';
import { plate } from './press.js';

export const TERMS = {
  field: {
    name: 'Field',
    text: 'The background of the shield, and the first thing a blazon names. It can be plain, divided into areas, patterned, or strewn with small symbols.',
    real: 'hohenzollern',
  },
  band: {
    name: 'Band',
    text: 'One of the large simple shapes laid over the field, such as a stripe, a cross or a chevron. Heralds call them ordinaries.',
    real: 'austria',
  },
  line: {
    name: 'Line',
    text: 'The shape of an edge between two colours. It can be straight, or wavy, toothed, scalloped or built like battlements.',
    real: 'ufford',
  },
  symbol: {
    name: 'Symbol',
    text: 'Anything placed on the shield: a beast, a plant, a tool or a star. Heralds call it a charge.',
    real: 'habsburg',
  },
  edge: {
    name: 'Edge',
    text: 'A strip along the side of the shield. A chief runs across the top, a bordure goes all the way round, and a canton fills one corner.',
    real: 'douglas',
  },
  combine: {
    name: 'Combined arms',
    text: 'Two coats on one shield, side by side for a marriage or in quarters for lands that were joined or inherited.',
    real: 'castile',
  },
  blazon: {
    name: 'Blazon',
    text: 'The description of the arms in words. The words are what is official. Every artist may draw them differently, and the arms are still the same.',
    real: 'warwick',
  },
  tincture: {
    name: 'Tinctures',
    text: 'The colours of heraldry. Two are metals, Or (gold) and argent (silver). The rest are colours, such as gules (red) and azure (blue). To stay readable, metal goes on colour and colour goes on metal.',
    real: 'scrope',
  },
  rule: {
    name: 'Rule of tincture',
    text: 'Gold and silver never lie on each other, and neither do two colours, so arms can be told apart from far away. Usual practice lets anything lie on a field that is part metal and part colour. Strict does not. Real arms break the rule now and then.',
    real: 'scrope',
  },
  fur: {
    name: 'Furs',
    text: 'Patterns that stand for costly animal skins. Ermine has black tails on white, and vair is made of blue and white bells.',
    real: 'brittany',
  },
  pattern: {
    name: 'Patterned field',
    text: 'A field covered in stripes, checks or lozenges. The blazon gives the pattern, then its two colours.',
    real: 'warenne',
  },
  seed: {
    name: 'Seed',
    text: 'The word that new arms grow from. The same seed with the same rules gives the same arms every time, so a name can be its own seed.',
  },
  richness: {
    name: 'Richness',
    text: 'How much goes on the shield. The oldest arms are very plain. Families added more as they married and inherited.',
    real: 'savoy',
  },
  theme: {
    name: 'Theme',
    text: 'Keeps the symbols to one kind, for example only plants or only fantasy peoples.',
  },
  count: {
    name: 'How many',
    text: 'The number of main symbols. Three is the most common, set two above one.',
    real: 'sweden',
  },
  helm: {
    name: 'Helm',
    text: 'The helmet above the shield. Its shape once showed rank, with open bars for nobles and a closed steel helm for others.',
  },
  crest: {
    name: 'Crest',
    text: 'The figure on top of the helm. Knights wore theirs at tournaments. The word is often used for the whole arms, but it means only this part.',
  },
  torse: {
    name: 'Torse',
    text: 'The twisted roll of cloth that holds the crest on the helm, in the main metal and colour of the arms.',
  },
  mantling: {
    name: 'Mantling',
    text: 'The cloth that hangs from the helm. It kept the sun off the metal. Artists draw it torn into leaves, as if it had been through battle.',
  },
  supporters: {
    name: 'Supporters',
    text: 'The beasts or people who hold up the shield. They are usually a special honour, given to high nobles, cities and nations.',
  },
  ground: {
    name: 'Compartment',
    text: 'The ground the supporters stand on, often a grassy mound with plants of the homeland.',
  },
  motto: {
    name: 'Motto',
    text: 'A short phrase on a ribbon. In English heraldry it is not part of the blazon, so a family may change it.',
  },
  shield: {
    name: 'Shield',
    text: 'The heart of the arms, and the only part that is always needed. Its outline is the artist’s choice.',
  },
  crown: {
    name: 'On the helm',
    text: 'What the crest rises from: a twisted roll of cloth called a torse, a crown or a coronet.',
  },
  border: {
    name: 'Border and vines',
    text: 'Decoration round the whole piece, as in painted manuscripts. It is not part of the arms.',
  },
  relief: {
    name: 'Relief',
    text: 'How far the shapes stand out from the surface of the 3D model.',
  },
  styles: {
    name: 'Mixed styles',
    text: 'Mixed gives every coat a style and palette of its own. Current keeps the ones chosen in the editor.',
  },
};

// One tooltip serves the whole page. It opens on hover, focus or a tap, and a
// tap keeps it open until the next one.
let tip;
let from = null;
let pinned = false;
let wait;
/** Hide the tooltip. */
export function closeTip() {
  clearTimeout(wait);
  if (!from) return;
  from.setAttribute('aria-expanded', 'false');
  from = null;
  pinned = false;
  tip.hidePopover();
}
/** Show the tooltip for a term beside its button. */
function open(button, term, pin = false) {
  clearTimeout(wait);
  if (from && from !== button) closeTip();
  pinned ||= pin;
  if (from === button) return;
  const T = TERMS[term];
  const real = FAMOUS[T.real];
  tip ??= build();
  const img = real && h('img', { alt: '', width: 76, height: 88 });
  tip.replaceChildren(
    h('strong', {}, T.name),
    h('p', {}, T.text),
    ...(real
      ? [h('figure', {}, img, h('figcaption', {}, h('b', {}, real.name), h('i', {}, `${real.blazon}.`)))]
      : []),
  );
  from = button;
  button.setAttribute('aria-expanded', 'true');
  tip.showPopover();
  place(tip, button, { centre: true });
  if (real)
    plate(img, `real|${T.real}`, { design: realDesign(T.real), look: REAL_LOOK }, 192, (r) => {
      img.src = r.src;
    });
}
/** Make the tooltip, and the listeners that close it. */
function build() {
  const e = h('div', {
    id: 'tip',
    popover: 'manual',
    role: 'tooltip',
    onpointerenter: () => clearTimeout(wait),
    onpointerleave: () => pinned || later(),
  });
  document.body.append(e);
  addEventListener('keydown', (k) => k.key === 'Escape' && closeTip());
  addEventListener('scroll', (s) => s.target !== e && closeTip(), true);
  addEventListener('resize', closeTip);
  addEventListener('pointerdown', (p) => {
    if (from && !from.contains(p.target)) closeTip();
  });
  // Redrawing a panel removes its buttons. The tooltip goes with them.
  new MutationObserver(() => from && !from.isConnected && closeTip()).observe(document.body, {
    childList: true,
    subtree: true,
  });
  return e;
}
const later = () => {
  clearTimeout(wait);
  wait = setTimeout(closeTip, 160);
};
/** The design for one of the historic arms. */
export const realDesign = (id) =>
  generate(id, { blazon: FAMOUS[id].blazon, name: FAMOUS[id].name, motto: FAMOUS[id].name });
/** How historic arms are drawn when no style is asked for: the usual shield in true colours. */
export const REAL_LOOK = { form: 'shield', style: 'crafted', palette: 'classic', shape: 'heater' };
/** An (i) button that explains a term from the list above. */
export function info(term) {
  const T = TERMS[term];
  const b = h(
    'button.info',
    {
      type: 'button',
      'aria-label': `About: ${T.name}`,
      'aria-description': T.text,
      'aria-expanded': 'false',
      onclick: () => (from === b && pinned ? closeTip() : open(b, term, true)),
      onpointerenter: (e) => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(wait);
        wait = setTimeout(() => open(b, term), 120);
      },
      onpointerleave: () => pinned || later(),
      onfocus: () => b.matches(':focus-visible') && open(b, term),
      onblur: () => pinned || closeTip(),
    },
    icon('info'),
  );
  return b;
}
