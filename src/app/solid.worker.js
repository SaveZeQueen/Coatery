// Runs the slow half of 3D model building away from the page.
import { forge } from './solid.js';
import { voxels } from './voxel.js';
import { woodDot } from '../core/pixel.js';

/** Voxel models: the page cannot send a function, so the backing is named instead. */
function stack(job) {
  const back = job.planks ? (x, y) => woodDot(x, y) : undefined;
  return voxels({ ...job, back });
}

onmessage = async ({ data: { id, job } }) => {
  try {
    const out = job.px ? stack(job) : await forge(job);
    const shells = job.px ? [out] : Object.values(out.shells);
    // Hand the results over instead of copying them.
    const move = shells.flatMap((s) =>
      Object.values(s)
        .filter(ArrayBuffer.isView)
        .map((a) => a.buffer),
    );
    if (out.maps) move.push(...Object.values(out.maps));
    postMessage({ id, out }, move);
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) });
  }
  for (const k of ['art', 'raised', 'metal']) job[k]?.close();
};
