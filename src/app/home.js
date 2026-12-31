// The front page: type a name, see its arms, carry on in the editor.
import { generate, render, CHARGES, STYLES, FORMS, FAMOUS } from '../core/index.js';
import { state, quality } from './state.js';
import { $, h, icon, glyph, chargeName } from './ui.js';
import { finish, uri } from './raster.js';
import { plate, sizeFor } from './press.js';
import { virtual } from './virtual.js';
import { enter } from './motion.js';
import { viewer } from './stage.js';
import { FORM_NAMES } from './panels.js';
import { TERMS, info, realDesign, REAL_LOOK } from './glossary.js';

const NAMES = [
  'Ravenmoor',
  'Ashdown',
  'Thornwick',
  'Blackfen',
  'Marrowmere',
  'Wolfhollow',
  'Greywater',
  'Emberly',
  'Stormhaven',
  'Hartwell',
];
const SYMBOLS =
  'lion dragon-head griffin wolf owl stag phoenix kraken unicorn raven crossed-swords greataxe bow shield wizard-hat spellbook potion hood lute d20 rune-stone elf dwarf orc goblin tiefling dragonborn undead castle ship skull rose sunflower oak fleur-de-lis hourglass'.split(
    ' ',
  );
const REAL = 'plantagenet capet castile habsburg austria luxembourg douglas brittany'.split(' ');
/**
 * The parts shown on the diagram: the term, how its keys in the drawing begin,
 * and where the pin goes across and down that part.
 */
const PARTS = [
  ['crest', 'crest', 0.5, 0.42],
  ['torse', 'torse', 0.2, 0.6],
  ['helm', 'helm', 0.5, 0.62],
  ['mantling', 'mantle', 0.86, 0.5],
  ['supporters', 'supporter.r', 0.6, 0.45],
  ['shield', 'field', 0.36, 0.74],
  ['band', 'ordinary', 0.5, 0.5],
  ['symbol', 'charges.0', 0.5, 0.5],
  ['ground', 'stand', 0.25, 0.6],
  ['motto', 'ribbon', 0.08, 0.4],
];
let app;
let key = '';
let turn = 0;
let solid = 0;
let styles;

/** Point the document at a name, dropping edits made to the last one. */
function named(name, more = {}) {
  Object.assign(state, {
    seed: name.trim().toLowerCase(),
    name: name.trim(),
    motto: '',
    blazon: '',
    fills: {},
    layers: [],
    nudge: {},
    parts: {},
    ...more,
  });
  app.kept = null;
}
/** Start with a random name from the list, so the page is never empty. */
export function first() {
  named(NAMES[Math.floor(Math.random() * NAMES.length)], { page: 'home', form: 'arms' });
}
/** A drawing as an image address. */
const picture = async (d, look) => uri(await finish(render(d, look)));

/** A small picture of the current arms. */
const small = (img, look, wide) => {
  const design = app.design();
  plate(
    img,
    JSON.stringify([design.seed, design.name, design.motto, design.blazon, look]),
    { design, look },
    sizeFor(wide),
    (r) => {
      img.src = r.src;
    },
  );
};

/** Draw the front page for the current design. */
export function home() {
  const d = app.design();
  const look = { ...app.look('arms'), ground: '' };
  const now = JSON.stringify([d.seed, d.name, d.blazon, look]);
  const input = $('hero-name');
  if (document.activeElement !== input) input.value = d.name;
  if (viewer) {
    viewer.mount($('hero-solid'), false);
    $('gl').hidden = false;
  }
  if (now === key) {
    if (viewer) cast();
    return;
  }
  key = now;
  const mine = ++turn;
  $('hero-blazon').textContent = d.blazon;
  $('hero-solid').classList.remove('on');
  picture(d, look).then(async (src) => {
    const img = h('img', { alt: `The arms of ${d.name}: ${d.blazon}`, src });
    await img.decode().catch(() => {});
    if (mine !== turn) return;
    $('hero-flat').replaceChildren(img);
    enter(img, { y: 0, scale: 0.97, ms: 320 });
  });
  clearTimeout(solid);
  if (viewer) solid = setTimeout(cast, 450);
  const set = $('home-set');
  for (const form of FORMS.filter((f) => f !== 'arms')) {
    let b = set.querySelector(`[data-form=${form}]`);
    if (!b) {
      b = h(
        'button',
        {
          type: 'button',
          onclick: () => {
            state.form = form;
            app.go('create');
          },
        },
        h('img', { alt: '' }),
        h('span', {}, FORM_NAMES[form]),
      );
      b.dataset.form = form;
      set.append(b);
    }
    small(b.firstChild, { ...app.look(form), ground: '' }, 150);
  }
  styles.reset();
}
/** The diagram of a full coat of arms, with a numbered pin on each part. */
async function parts() {
  const d = generate('parts of a coat', {
    blazon: 'Per pale azure and gules, a fess Or between three mullets argent',
    name: 'Example',
    motto: 'Every part has a name',
  });
  const look = {
    form: 'arms',
    style: 'crafted',
    palette: 'classic',
    parts: {
      crest: 'lion',
      crown: 'torse',
      helm: 'barred',
      supporters: 'griffin',
      stand: 'mound',
      flank: 'none',
      backdrop: 'none',
      frame: 'none',
      top: 'off',
    },
  };
  const art = h('div.anatomy-art');
  // Measured on a hidden drawing with every part marked, then shown as a picture.
  art.innerHTML = render(d, { ...look, pick: true });
  $('home-parts').append(
    art,
    h(
      'ol',
      {},
      PARTS.map(([term], i) => {
        const li = h('li', {}, h('b.pin', {}, String(i + 1)), h('span', {}, TERMS[term].name), info(term));
        li.dataset.part = i;
        return li;
      }),
    ),
  );
  const svg = art.firstChild;
  svg.setAttribute('role', 'img');
  const all = svg.getBoundingClientRect();
  const light = (i) => {
    for (const e of $('home-parts').querySelectorAll('[data-part]'))
      e.classList.toggle('lit', +e.dataset.part === i);
    const start = PARTS[i]?.[1];
    svg.classList.toggle('dim', i >= 0);
    for (const e of svg.querySelectorAll('[data-k]'))
      e.classList.toggle('lit', !!start && e.dataset.k.startsWith(start));
  };
  PARTS.forEach(([term, start, across, down], i) => {
    const boxes = [...svg.querySelectorAll(`[data-k^="${start}"]`)].map((x) => x.getBoundingClientRect());
    if (!boxes.length) return;
    const left = Math.min(...boxes.map((e) => e.left));
    const right = Math.max(...boxes.map((e) => e.right));
    const top = Math.min(...boxes.map((e) => e.top));
    const bottom = Math.max(...boxes.map((e) => e.bottom));
    const pin = info(term);
    pin.replaceChildren(String(i + 1));
    pin.className = 'pin';
    pin.dataset.part = i;
    pin.style.left = `${((left + (right - left) * across - all.left) / all.width) * 100}%`;
    pin.style.top = `${((top + (bottom - top) * down - all.top) / all.height) * 100}%`;
    art.append(pin);
  });
  for (const e of $('home-parts').querySelectorAll('[data-part]')) {
    e.addEventListener('pointerenter', () => light(+e.dataset.part));
    e.addEventListener('pointerleave', () => light(-1));
  }
}
/** Build the hero in 3D, then fade it in over the drawing. */
async function cast() {
  const mine = turn;
  viewer.tune({ ...quality, light: state.light || 'studio' });
  try {
    if (
      (await viewer.show(app.design(), app.look('arms'), quality)) &&
      mine === turn &&
      state.page === 'home'
    )
      $('hero-solid').classList.add('on');
  } catch (e) {
    console.error(e);
  }
}
/** Receive the shared app object from main.js. */
export function connect(a) {
  app = a;
  const input = $('hero-name');
  let wait;
  input.oninput = () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (input.value.trim()) {
        named(input.value);
        app.save();
      }
    }, 220);
  };
  $('hero-roll').append(icon('dice'));
  $('hero-roll').onclick = () => {
    const left = NAMES.filter((n) => n !== state.name);
    named(left[Math.floor(Math.random() * left.length)]);
    app.save();
  };
  $('hero-form').onsubmit = (e) => {
    e.preventDefault();
    clearTimeout(wait);
    if (input.value.trim() && input.value.trim() !== app.design().name) named(input.value);
    state.form = 'arms';
    app.go('create');
  };
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => app.go(b.dataset.go);
  const all = Object.entries(STYLES).filter(([, s]) => s.group);
  styles = virtual($('home-styles'), {
    scroller: $('home'),
    count: all.length,
    min: 132,
    gap: 10,
    row: (w) => w * 1.08 + 44,
    draw(i) {
      const [id, s] = all[i];
      const img = h('img', { alt: '' });
      small(img, { ...app.look('shield'), style: id, ground: 'auto' }, styles.cell);
      return h(
        'button.tile',
        {
          type: 'button',
          onclick: () => {
            state.style = id;
            state.form = 'arms';
            app.go('create');
          },
        },
        img,
        h('span', {}, s.name),
      );
    },
  });
  $('home-symbols').append(
    ...SYMBOLS.filter((id) => CHARGES[id]).map((id) =>
      h(
        'button',
        {
          type: 'button',
          title: chargeName(id),
          'aria-label': chargeName(id),
          onclick: () => {
            const g = generate(`${state.seed}`, {
              ...app.rules(),
              charge: id,
              complexity: 2,
              marshal: 'simple',
            });
            Object.assign(state, {
              blazon: g.blazon,
              fills: {},
              layers: [],
              nudge: {},
              name: app.design().name,
              motto: app.design().motto,
            });
            app.save();
            $('home').scrollTo({ top: 0, behavior: 'smooth' });
          },
        },
        glyph(id),
      ),
    ),
  );
  $('home-real').append(
    ...REAL.map((id) => {
      const F = FAMOUS[id];
      const img = h('img', { alt: '', loading: 'lazy' });
      const design = realDesign(id);
      const b = h(
        'button.tile',
        {
          type: 'button',
          title: design.blazon,
          onclick: () =>
            app.open({
              seed: id,
              form: 'shield',
              style: REAL_LOOK.style,
              palette: REAL_LOOK.palette,
              'shape.shield': REAL_LOOK.shape,
              blazon: F.blazon,
              name: F.name,
              motto: F.name,
            }),
        },
        img,
        h('span', {}, F.name),
        h('small', {}, `${F.blazon}.`),
      );
      // Waits for the page, since a picture is only drawn for something on show.
      requestAnimationFrame(() =>
        plate(img, `real|${id}`, { design, look: REAL_LOOK }, 320, (r) => {
          img.src = r.src;
          b.style.setProperty('--tone', r.tone);
        }),
      );
      return b;
    }),
  );
  $('see-all').onclick = () => app.real();
  // The diagram is built when it is first scrolled near.
  new IntersectionObserver(
    ([e], me) => {
      if (!e.isIntersecting) return;
      me.disconnect();
      parts();
    },
    { root: $('home'), rootMargin: '400px' },
  ).observe($('home-parts'));
  // The model only turns while it can be seen.
  if (viewer)
    new IntersectionObserver(([e]) => {
      if (state.page === 'home') viewer.running = e.isIntersecting;
    }).observe($('hero-solid'));
}
