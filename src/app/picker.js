// The colour picker: a field of shades, a hue slider, a hex code, a dropper
// where the browser has one, the named colours of heraldry, and recent colours.
import { h, iconButton } from './ui.js';
import { place } from './place.js';
import { toHsv, toHex, readHex } from './hex.js';

// ---- Recent colours, kept in this browser ----
const KEY = 'coatery.recent';
let recent = [];
try {
  recent = (JSON.parse(localStorage.getItem(KEY)) ?? []).filter((c) => /^#[0-9a-f]{6}$/.test(c));
} catch {
  /* private windows may refuse */
}
/** Put a colour at the front of the recent list. */
function remember(hex) {
  recent = [hex, ...recent.filter((c) => c !== hex)].slice(0, 9);
  try {
    localStorage.setItem(KEY, JSON.stringify(recent));
  } catch {
    /* private windows may refuse */
  }
}

let shut = null;
/**
 * Open the picker next to `anchor`.
 *   value    the colour to start from, as "#rrggbb"
 *   names    [id, name, meaning, css] for the named colours, if there are any
 *   named    the id of the named colour in use now
 *   live     called while a colour is being dragged
 *   done     called when a colour is settled on
 *   pick     called with the id of a named colour
 */
export function openPicker(anchor, { title, value, names = [], named, live, done, pick }) {
  shut?.();
  let now = toHsv(value);
  let loose = false;
  const before = value;
  const hex = () => toHex(now);

  const knob = h('i.knob');
  const shades = h('div.shades', {
    tabIndex: 0,
    role: 'slider',
    'aria-label': 'Shade. Left and right change how strong it is, up and down how light.',
  });
  shades.append(knob);
  const hue = h('input.hue', { 'aria-label': 'Hue' });
  hue.setAttribute('type', 'range');
  hue.max = 359;
  const code = h('input', { id: 'picker-code', spellcheck: false, autocomplete: 'off', maxLength: 24 });
  code.setAttribute('type', 'text');
  const chip = h('span.chip', { 'aria-hidden': 'true' });
  const wrong = h('p.error', { role: 'alert', hidden: true }, 'Use a code such as #1f4e9e');

  /** Show the colour as it is now in every part of the picker. */
  const paint = (typing) => {
    const [H, s, v] = now;
    box.style.setProperty('--hue', `hsl(${H} 100% 50%)`);
    box.style.setProperty('--now', hex());
    knob.style.left = `${s * 100}%`;
    knob.style.top = `${(1 - v) * 100}%`;
    hue.value = Math.round(H);
    if (!typing) code.value = hex();
    wrong.hidden = true;
    shades.setAttribute('aria-valuenow', Math.round(s * 100));
    shades.setAttribute(
      'aria-valuetext',
      `${Math.round(s * 100)}% strong, ${Math.round(v * 100)}% light, ${hex()}`,
    );
  };
  const move = (next, typing) => {
    now = next;
    loose = true;
    paint(typing);
    for (const b of box.querySelectorAll('.names [aria-pressed]')) b.setAttribute('aria-pressed', 'false');
    live?.(hex());
  };
  const settle = () => {
    if (!loose) return;
    loose = false;
    remember(hex());
    done(hex());
  };

  shades.onpointerdown = (e) => {
    e.preventDefault();
    shades.focus({ preventScroll: true });
    shades.setPointerCapture(e.pointerId);
    const r = shades.getBoundingClientRect();
    const at = (p) =>
      move([
        now[0],
        Math.max(0, Math.min(1, (p.clientX - r.left) / r.width)),
        1 - Math.max(0, Math.min(1, (p.clientY - r.top) / r.height)),
      ]);
    at(e);
    shades.onpointermove = at;
    shades.onpointerup = shades.onpointercancel = () => {
      shades.onpointermove = shades.onpointerup = shades.onpointercancel = null;
      settle();
    };
  };
  shades.onkeydown = (e) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const add = (v, by) => Math.max(0, Math.min(1, v + by * step));
    move([now[0], add(now[1], d[0]), add(now[2], d[1])]);
  };
  shades.onkeyup = settle;
  hue.oninput = () => {
    // Grey and black have no hue to change, so give them one that can be seen.
    const [, s, v] = now;
    move([+hue.value, s < 0.05 ? 0.6 : s, v < 0.12 ? 0.6 : v]);
  };
  hue.onchange = settle;
  code.oninput = () => {
    const c = readHex(code.value);
    if (c) move(toHsv(c), true);
  };
  code.onchange = () => {
    const c = readHex(code.value);
    wrong.hidden = !!c;
    code.toggleAttribute('aria-invalid', !c);
    if (c) {
      code.value = c;
      settle();
    }
  };
  code.onkeydown = (e) => {
    if (e.key === 'Enter') code.onchange();
  };
  /** Use a colour at once. */
  const use = (c) => {
    move(toHsv(c));
    settle();
  };
  const dropper =
    'EyeDropper' in window &&
    iconButton('dropper', 'Pick a colour from the screen', async () => {
      const got = await new window.EyeDropper().open().catch(() => null);
      if (!got) return;
      const c = readHex(got.sRGBHex);
      if (c) use(c);
    });

  const box = h(
    'div.picker',
    { popover: 'auto', role: 'dialog', 'aria-label': title },
    h(
      'header',
      {},
      h('strong', {}, title),
      iconButton('close', 'Close', () => box.hidePopover()),
    ),
    shades,
    hue,
    h('div.code', {}, chip, h('label', { htmlFor: 'picker-code' }, 'Hex'), code, dropper),
    wrong,
    names.length > 0 && h('h4', {}, 'Heraldic colours'),
    names.length > 0 &&
      h(
        'div.names',
        { role: 'group', 'aria-label': 'Heraldic colours' },
        names.map(([id, name, meaning, css]) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': String(id === named),
              onclick: () => {
                loose = false;
                box.hidePopover();
                pick(id);
              },
            },
            h('i.drop', { style: `background:${css}` }),
            h('span', {}, name, meaning && h('small', {}, meaning)),
          ),
        ),
      ),
    recent.length > 0 && h('h4', {}, 'Recent'),
    recent.length > 0 &&
      h(
        'div.recent',
        { role: 'group', 'aria-label': 'Recent colours' },
        recent.map((c) =>
          h('button', {
            type: 'button',
            'aria-label': c,
            title: c,
            style: `background:${c}`,
            onclick: () => use(c),
          }),
        ),
      ),
  );
  box.style.setProperty('--before', before);
  const id = anchor.id;
  shut = () => {
    shut = null;
    settle();
    box.remove();
  };
  box.addEventListener('toggle', (e) => {
    if (e.newState !== 'closed' || !box.isConnected) return;
    const mine = box.contains(document.activeElement) || document.activeElement === document.body;
    shut?.();
    // The panel may have been redrawn, so look the button up again.
    if (mine) document.getElementById(id)?.focus({ preventScroll: true });
  });
  // Inside a dialog the picker has to live there too, or it could not be used.
  (anchor.closest('dialog') ?? document.body).append(box);
  paint();
  box.showPopover();
  place(box, anchor);
  shades.focus({ preventScroll: true });
}
