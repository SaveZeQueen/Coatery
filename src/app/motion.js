// Theme and movement. Everything here steps aside for reduced motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Change the page with a cross-fade; parts that share a name glide across. */
export function swap(change) {
  if (!document.startViewTransition || calm.matches || document.hidden) {
    change();
    return Promise.resolve();
  }
  const t = document.startViewTransition(change);
  t.ready.catch(() => {});
  return t.finished.catch(() => {});
}
/** Let an element arrive from a short distance. */
export function enter(el, { x = 0, y = 6, scale = 1, ms = 220 } = {}) {
  if (calm.matches) return;
  el.animate(
    [
      { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${scale})` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: ms, easing: 'cubic-bezier(.2, .7, .2, 1)' },
  );
}
const KEY = 'coatery.theme';
const root = document.documentElement;
export const theme = {
  get now() {
    return root.dataset.theme === 'light' ? 'light' : 'dark';
  },
  set(name) {
    root.dataset.theme = name;
    document.querySelector('meta[name=theme-color]').content = name === 'light' ? '#f2f4ee' : '#141716';
    try {
      localStorage.setItem(KEY, name);
    } catch {
      /* private windows may refuse */
    }
  },
};
