// Long lists and grids that only keep what is on screen in the page.
// `layout` is plain arithmetic, so it can be tested without a browser.

/**
 * Rows for `count` items at a given width. Items where head(i) is true take a
 * whole row of their own. Returns { cols, cell, rows: [{ y, h, from, to }], height }.
 */
export function layout(count, width, { min, gap = 0, row, head, headRow = 40 }) {
  const cols = min ? Math.max(1, Math.floor((width + gap) / (min + gap))) : 1;
  const cell = (width - gap * (cols - 1)) / cols;
  const h = typeof row === 'function' ? row(cell) : row;
  const rows = [];
  let y = 0;
  for (let i = 0; i < count;) {
    const top = head?.(i);
    let to = i + 1;
    if (!top) while (to < count && to - i < cols && !head?.(to)) to++;
    rows.push({ y, h: top ? headRow : h, from: i, to, top });
    y += (top ? headRow : h) + gap;
    i = to;
  }
  return { cols, cell, rows, height: Math.max(0, y - gap) };
}
/** Items in the rows that touch [top, bottom], as [from, to). */
export function windowOf(rows, top, bottom) {
  let a = 0;
  let b = rows.length;
  while (a < b) {
    const m = (a + b) >> 1;
    rows[m].y + rows[m].h < top ? (a = m + 1) : (b = m);
  }
  let e = a;
  while (e < rows.length && rows[e].y <= bottom) e++;
  return a < e ? [rows[a].from, rows[e - 1].to] : [0, 0];
}

/**
 * Fill `box` with a virtual grid.
 *   scroller  the element that scrolls
 *   count     how many items; grow() adds more
 *   draw(i)   makes the element for one item
 *   gone(i)   told when an item leaves the page
 */
export function virtual(box, { scroller, count, draw, gone, over = 400, role = 'list', ...shape }) {
  const live = new Map();
  let L = { rows: [], cols: 1 };
  let wide = 0;
  let frame = 0;
  box.classList.add('virtual');
  if (role) box.setAttribute('role', role);
  const rowOf = (i) => {
    let a = 0;
    let b = L.rows.length;
    while (a < b) {
      const m = (a + b) >> 1;
      L.rows[m].to <= i ? (a = m + 1) : (b = m);
    }
    return L.rows[a];
  };
  const place = (i, e) => {
    const r = rowOf(i);
    const k = i - r.from;
    Object.assign(e.style, {
      width: `${r.top ? wide : L.cell}px`,
      height: `${r.h}px`,
      transform: `translate(${r.top ? 0 : k * (L.cell + (shape.gap ?? 0))}px, ${r.y}px)`,
    });
  };
  const drop = (i) => {
    live.get(i).remove();
    live.delete(i);
    gone?.(i);
  };
  const paint = () => {
    frame = 0;
    if (!box.isConnected) return api.stop();
    if (!wide || !scroller.clientHeight) return;
    const y = scroller.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const [from, to] = windowOf(L.rows, y - over, y + scroller.clientHeight + over);
    // Whatever has the focus stays, even off screen, so the keyboard keeps its place.
    for (const [i, e] of live) if ((i < from || i >= to) && !e.contains(document.activeElement)) drop(i);
    for (let i = from; i < to; i++) {
      if (live.has(i)) continue;
      const e = document.createElement('div');
      e.className = 'cell';
      if (role) {
        e.setAttribute('role', 'listitem');
        e.setAttribute('aria-setsize', api.count);
        e.setAttribute('aria-posinset', i + 1);
      }
      e.append(draw(i));
      place(i, e);
      // Keep page order the same as reading order.
      const after = [...live.keys()].filter((k) => k > i).sort((a, b) => a - b)[0];
      box.insertBefore(e, after === undefined ? null : live.get(after));
      live.set(i, e);
    }
  };
  const ask = () => {
    frame ||= requestAnimationFrame(paint);
  };
  function measure(force) {
    const w = box.clientWidth;
    if (!w || (w === wide && !force)) return;
    wide = w;
    L = layout(api.count, w, shape);
    box.style.height = `${L.height}px`;
    for (const [i, e] of live) i < api.count ? place(i, e) : drop(i);
    ask();
  }
  const eye = new ResizeObserver(() => {
    measure();
    ask();
  });
  const keys = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -L.cols, ArrowDown: L.cols }[e.key];
    const cell = e.target.closest?.('.cell');
    if (!step || !cell || e.target.matches('input, select, textarea')) return;
    const at = [...live].find(([, x]) => x === cell)?.[0];
    let to = at + step;
    while (shape.head?.(to)) to += Math.sign(step);
    if (at === undefined || to < 0 || to >= api.count) return;
    e.preventDefault();
    e.stopPropagation();
    api.reveal(to);
    live.get(to)?.querySelector('button')?.focus({ preventScroll: true });
  };
  const api = {
    count,
    /** Draw everything again, keeping the scroll position. */
    reset(n = api.count) {
      api.count = n;
      for (const i of [...live.keys()]) drop(i);
      wide = 0;
      measure(true);
      if (frame) {
        cancelAnimationFrame(frame);
      }
      paint();
    },
    /** Add items to the end without disturbing the rest. */
    grow(n) {
      api.count = n;
      for (const e of live.values()) if (role) e.setAttribute('aria-setsize', n);
      measure(true);
    },
    /** Scroll just far enough to show item i. */
    reveal(i) {
      const r = rowOf(i);
      if (!r) return;
      const y = scroller.getBoundingClientRect().top - box.getBoundingClientRect().top;
      const lead = shape.lead ?? 8;
      if (r.y < y + lead) scroller.scrollTop += r.y - y - lead;
      else if (r.y + r.h > y + scroller.clientHeight - 8)
        scroller.scrollTop += r.y + r.h - y - scroller.clientHeight + 8;
      paint();
    },
    stop() {
      eye.disconnect();
      scroller.removeEventListener('scroll', ask);
    },
    live,
    /** How wide one item is. */
    get cell() {
      return L.cell;
    },
  };
  box.start = () => api.reset();
  box.addEventListener('keydown', keys);
  scroller.addEventListener('scroll', ask, { passive: true });
  eye.observe(box);
  eye.observe(scroller);
  return api;
}
