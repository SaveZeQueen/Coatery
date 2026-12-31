import { forge } from './solid.js';

onmessage = async ({ data: { id, job } }) => {
  try {
    const out = await forge(job), move = [...Object.values(out.maps), ...Object.values(out.shells).flatMap((s) => [s.pos, s.uv, s.idx, s.nor].filter(Boolean).map((a) => a.buffer))];
    postMessage({ id, out }, move);
  } catch (e) { postMessage({ id, error: String(e?.message ?? e) }); }
  for (const k of ['art', 'raised', 'metal']) job[k]?.close();
};
