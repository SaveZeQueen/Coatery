// Saved coats and uploaded fonts, kept in this browser with IndexedDB.
import { sane } from './state.js';

let opening;
/** Open the database once, creating its stores on the first visit. */
const open = () =>
  (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('coatery', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('coats', { keyPath: 'id' });
      r.result.createObjectStore('fonts', { keyPath: 'family' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => {
      opening = null;
      no(r.error);
    };
  }));
/** Do one action on a store and wait for it to be saved. */
async function run(store, mode, act) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode);
    const q = act(t.objectStore(store));
    t.oncomplete = () => ok(q?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const coats = {
  all: async () => (await run('coats', 'readonly', (s) => s.getAll())).sort((a, b) => b.saved - a.saved),
  put: (c) => run('coats', 'readwrite', (s) => s.put(c)),
  drop: (id) => run('coats', 'readwrite', (s) => s.delete(id)),
  make: (name, state) => ({ id: crypto.randomUUID(), name, saved: Date.now(), state }),
};
export const fonts = {
  all: () => run('fonts', 'readonly', (s) => s.getAll()),
  put: (f) => run('fonts', 'readwrite', (s) => s.put(f)),
  drop: (family) => run('fonts', 'readwrite', (s) => s.delete(family)),
};
/** A file as a data: address, so it fits in a JSON backup. */
const asData = (blob) =>
  new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.onerror = () => no(f.error);
    f.readAsDataURL(blob);
  });
/** Every saved coat and uploaded font as one JSON file. */
export async function backup() {
  const f = await Promise.all(
    (await fonts.all()).map(async (x) => ({ family: x.family, data: await asData(x.blob) })),
  );
  return new Blob(
    [JSON.stringify({ app: 'coatery', version: 1, coats: await coats.all(), fonts: f }, null, 1)],
    { type: 'application/json' },
  );
}
/** Add the coats from a backup. Coats already here keep their newest version. */
export async function restore(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a Coatery backup.');
  }
  if (data?.app !== 'coatery' || !Array.isArray(data.coats))
    throw new Error('That file is not a Coatery backup.');
  const here = new Map((await coats.all()).map((c) => [c.id, c]));
  const added = [];
  const newFonts = [];
  for (const c of data.coats) {
    if (!c || typeof c.id !== 'string' || typeof c.state !== 'object') continue;
    const saved = Number(c.saved) || Date.now();
    if (here.has(c.id) && here.get(c.id).saved >= saved) continue;
    const one = { id: c.id, name: String(c.name ?? 'Untitled').slice(0, 80), saved, state: sane(c.state) };
    await coats.put(one);
    added.push(one);
  }
  for (const f of Array.isArray(data.fonts) ? data.fonts : [])
    if (typeof f?.family === 'string' && /^data:[^,]*;base64,/.test(f.data ?? '')) {
      const x = { family: f.family.slice(0, 80), blob: await (await fetch(f.data)).blob() };
      await fonts.put(x);
      newFonts.push(x);
    }
  return { added: added.length, fonts: newFonts };
}
