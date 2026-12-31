// The stage: the flat drawing with its select and fill tools, and the 3D view.
import { render } from '../core/index.js';
import { state, quality } from './state.js';
import { $, h, icon, iconButton, segment, colour, toast } from './ui.js';
import { fontsIn } from './fonts.js';
import { finish, uri } from './raster.js';
import { dots } from '../core/pixel.js';
import { Viewer } from './viewer.js';
import { labelOf } from './labels.js';
import { enter } from './motion.js';

/** The 3D viewer, or null where the browser has no WebGL. */
export const viewer = (() => {
  try {
    return new Viewer($('gl'));
  } catch {
    return null;
  }
})();
export const tool = { mode: 'select', paint: '#b8202c', recent: [], picked: null, zoom: 1 };
let app;
let shown;
let drawing = 0;

/** The part that moves when this one is dragged, if it can move. */
const movable = (key) => {
  const m = /^((?:p\d\.|over\.)?(?:charges|on|semy|edge\.\d\.on))\.\d+(\.a)?$/.exec(key ?? '');
  return m ? m[1] : /^layer\./.test(key ?? '') ? 'layer' : null;
};
/** The extra layer a part belongs to, if any. */
const layerOf = (key) => state.layers.find((l) => `layer.${l.id}` === key?.split('.').slice(0, 2).join('.'));
/** Draw the flat view again from the current state. */
export function paintFlat() {
  const box = $('sheet');
  const svg = render(app.design(), { ...app.look(), pick: true, idPrefix: 'stage' });
  const before = box.querySelector('img');
  const mine = ++drawing;
  box.innerHTML = svg;
  fontsIn(svg);
  // Pixel art shows its dots over the drawing, which stays there to be clicked.
  box.classList.toggle('dots', !!dots(svg));
  if (dots(svg)) {
    if (before) box.append(before);
    finish(svg).then((s) => {
      if (mine === drawing) {
        before?.remove();
        box.append(h('img', { alt: '', src: uri(s) }));
      }
    });
  }
  const e = box.firstElementChild;
  const [, , w, hh] = e.getAttribute('viewBox').split(' ').map(Number);
  const room = $('flat');
  const edge = room.clientWidth < 600 ? 16 : 40;
  const k = Math.min((room.clientWidth - edge) / w, (room.clientHeight - edge) / hh) * tool.zoom;
  const g = dots(svg);
  if (g) {
    // A whole number of screen pixels per dot keeps pixel art crisp.
    const zoom = Math.max(1, Math.floor((w * k * devicePixelRatio) / g.cols)) / devicePixelRatio;
    e.setAttribute('width', g.cols * zoom);
    e.setAttribute('height', g.rows * zoom);
    e.setAttribute('preserveAspectRatio', 'none');
  } else {
    e.setAttribute('width', Math.max(40, w * k));
    e.setAttribute('height', Math.max(40, hh * k));
  }
  if (
    tool.picked &&
    !box.querySelector(`[data-k="${CSS.escape(tool.picked)}"]`) &&
    !/^layer\./.test(tool.picked)
  )
    tool.picked = null;
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', `${app.design().name}: ${app.design().blazon}`);
  // A different form glides in; ordinary edits just appear.
  const now = `${state.form}${app.design().seed}`;
  if (shown && shown !== now) enter(box, { y: 0, scale: 0.97, ms: 260 });
  shown = now;
  mark();
}
/** Outline whatever is selected. */
function mark() {
  const m = $('mark');
  const parts =
    tool.picked && tool.mode === 'select'
      ? [...$('sheet').querySelectorAll(`[data-k="${CSS.escape(tool.picked)}"]`)]
      : [];
  m.hidden = !parts.length;
  if (!parts.length) return;
  const base = $('sheet').getBoundingClientRect();
  const r = parts.map((p) => p.getBoundingClientRect());
  const x = Math.min(...r.map((q) => q.left));
  const y = Math.min(...r.map((q) => q.top));
  Object.assign(m.style, {
    left: `${x - base.left - 3}px`,
    top: `${y - base.top - 3}px`,
    width: `${Math.max(...r.map((q) => q.right)) - x + 6}px`,
    height: `${Math.max(...r.map((q) => q.bottom)) - y + 6}px`,
  });
  m.classList.toggle('grab', !!movable(tool.picked));
}
/** Select a part, or nothing. */
export function pick(key) {
  tool.picked = key;
  if (app) {
    mark();
    bar();
    app.picked(key);
  }
}

/** Paint a part, or give it back its own colour. */
export function pour(key, colour) {
  if (colour) {
    state.fills[key] = colour;
    tool.recent = [colour, ...tool.recent.filter((c) => c !== colour)].slice(0, 8);
  } else delete state.fills[key];
}
/** Where the selected thing sits now, for moving it. */
function pose(key) {
  const kind = movable(key);
  if (kind === 'layer') return layerOf(key);
  if (kind) return (state.nudge[kind] ??= { x: 0, y: 0, s: 1, r: 0 });
  return null;
}
/** Move the selected part, in units of the drawing. */
export function shift(dx, dy) {
  const p = pose(tool.picked);
  if (!p) return false;
  p.x = Math.round((p.x + dx) * 1000) / 1000;
  p.y = Math.round((p.y + dy) * 1000) / 1000;
  app.live();
  app.settle();
  return true;
}

/** Mouse and touch on the flat drawing: select, drag and fill. */
function pointer() {
  const flat = $('flat');
  let drag = null;
  flat.addEventListener('pointerdown', (e) => {
    if (e.button || !e.target.closest('#sheet')) {
      if (e.target === flat) pick(null);
      return;
    }
    const hit = e.target.closest('[data-k]');
    const key = hit?.dataset.k ?? null;
    if (tool.mode === 'fill') {
      if (key) {
        pour(key, tool.paint);
        app.save();
        bar(key);
      } else toast('Nothing to paint there. Try a coloured area.');
      return;
    }
    pick(key);
    if (!movable(key)) return;
    const svg = $('sheet').firstElementChild;
    const k = (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width) * (+hit.dataset.s || 200);
    const p = pose(key);
    drag = { x: e.clientX, y: e.clientY, k, px: p.x, py: p.y, moved: false, id: e.pointerId };
  });
  flat.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      flat.setPointerCapture(e.pointerId);
    }
    const p = pose(tool.picked);
    p.x = Math.round((drag.px + dx / drag.k) * 1000) / 1000;
    p.y = Math.round((drag.py + dy / drag.k) * 1000) / 1000;
    app.live();
  });
  const end = () => {
    if (drag?.moved) app.save();
    drag = null;
  };
  flat.addEventListener('pointerup', end);
  flat.addEventListener('pointercancel', end);
}

/** The strip above the drawing: view, tools and what is selected. */
export function bar(just) {
  const flat = state.view !== '3d' || !viewer;
  const box = $('tools');
  const view = segment(
    'View',
    [
      ['2d', 'Drawing'],
      ['3d', '3D'],
    ],
    state.view,
    (v) => {
      state.view = v;
      app.show();
    },
  );
  if (!viewer) view.lastChild.disabled = true;
  const kids = [view];
  if (flat) {
    kids.push(
      segment(
        'Tool',
        [
          ['select', 'Select', 'pointer'],
          ['fill', 'Fill', 'bucket'],
        ],
        tool.mode,
        (v) => {
          setTool(v);
        },
      ),
    );
    if (tool.mode === 'fill') {
      kids.push(
        h(
          'div.paint',
          {},
          colour(
            'paint',
            'Fill colour',
            tool.paint,
            (v) => {
              tool.paint = v;
            },
            () => bar(),
          ),
          [...new Set([...tool.recent, ...app.inUse()])].slice(0, 9).map((c) =>
            h('button.dot', {
              type: 'button',
              'aria-label': `Fill with ${c}`,
              title: c,
              'aria-pressed': String(c === tool.paint),
              style: `background:${c}`,
              onclick: () => {
                tool.paint = c;
                bar();
              },
            }),
          ),
        ),
      );
      const n = Object.keys(state.fills).length;
      kids.push(
        h(
          'p',
          { role: 'status' },
          just ? `${labelOf(just)} painted.` : 'Click any part of the drawing to paint it.',
        ),
        n > 0 &&
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                state.fills = {};
                app.save();
                bar();
              },
            },
            `Clear ${n} painted area${n > 1 ? 's' : ''}`,
          ),
      );
    } else if (tool.picked) {
      const key = tool.picked;
      const now = state.fills[key];
      const kind = movable(key);
      kids.push(
        h(
          'div.paint',
          {},
          h('strong', {}, labelOf(key)),
          colour(
            'part',
            `Colour of ${labelOf(key)}`,
            now ?? app.colourAt(key),
            (v) => {
              pour(key, v);
              app.live();
            },
            () => app.save(),
          ),
          now &&
            h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  pour(key);
                  app.save();
                },
              },
              'Original colour',
            ),
        ),
      );
      if (kind)
        kids.push(
          h('p', {}, 'Drag to move, or use the arrow keys.'),
          kind !== 'layer' &&
            state.nudge[kind] &&
            h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  delete state.nudge[kind];
                  app.save();
                },
              },
              'Put back',
            ),
        );
    } else kids.push(h('p', {}, 'Click a part to recolour or move it.'));
  } else
    kids.push(
      iconButton('fit', 'Reset the view', () => viewer.recentre()),
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': String(viewer.swing),
          onclick: (e) => {
            viewer.swing = !viewer.swing;
            e.currentTarget.setAttribute('aria-pressed', viewer.swing);
          },
        },
        icon('spin'),
        'Sway',
      ),
    );
  box.replaceChildren(...kids.filter(Boolean));
  $('zoom').hidden = !flat;
  $('flat').classList.toggle('filling', flat && tool.mode === 'fill');
}
/** Switch between the select and fill tools. */
export function setTool(mode) {
  tool.mode = mode;
  if (mode === 'fill') tool.picked = null;
  if (state.view === '3d') {
    state.view = '2d';
    app.show();
  } else {
    mark();
    bar();
  }
}

/** A short message over the stage. Empty hides it. */
export const note = (msg) => {
  $('stage-note').hidden = !msg;
  $('stage-note').textContent = msg ?? '';
};
let slow;
/** Show the current design as a model, building it if needed. */
export async function paint3d(onbuilt) {
  clearTimeout(slow);
  slow = setTimeout(() => note('Building the 3D model…'), 350);
  try {
    viewer.tune({ ...quality, light: state.light || 'studio' });
    if (await viewer.show(app.design(), app.look(), quality)) {
      clearTimeout(slow);
      note(null);
      onbuilt?.(viewer.model.triangles);
    }
  } catch (e) {
    clearTimeout(slow);
    console.error(e);
    note('The 3D model could not be built. Switch to Drawing, or lower the quality under 3D.');
  }
}
/** Connect the stage to the app and start listening. */
export function start(hooks) {
  app = hooks;
  pointer();
  const zoom = (z) => {
    tool.zoom = Math.max(1, Math.min(8, z));
    paintFlat();
  };
  $('zoom').append(
    iconButton('minus', 'Zoom out', () => zoom(tool.zoom / 1.5)),
    iconButton('fit', 'Fit to view', () => zoom(1)),
    iconButton('plus', 'Zoom in', () => zoom(tool.zoom * 1.5)),
  );
  $('flat').addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        zoom(tool.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2));
      }
    },
    { passive: false },
  );
  new ResizeObserver(() => {
    if (!$('flat').hidden && app.ready()) paintFlat();
  }).observe($('flat'));
}
