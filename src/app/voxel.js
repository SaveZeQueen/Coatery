// Pixel art in 3D: every dot of the drawing becomes a small block. The face
// is flat, with no emboss, so it looks just like the drawing.
// Only faces that can be seen are made, and runs of equal faces are joined.
// Plain arrays in and out, so it runs in a worker and in tests.
import { CLEAR } from '../core/pixel.js';

/**
 * Build a voxel model.
 *   px, cols, rows   the dots, as pixel.js makes them
 *   slab             how many dots thick the model is
 *   size             width of one dot
 *   back(x, y, c)    colour of the rear of a dot
 * The model is centred, with its face at z = 0. Returns
 * { pos, nor, col, idx } with colours as 0 to 255.
 */
export function voxels({ px, cols, rows, slab, size, back = (x, y, c) => c }) {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const solid = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && px[y * cols + x] !== CLEAR;
  const X = (x) => (x - cols / 2) * size;
  const Y = (y) => (rows / 2 - y) * size;
  /** Four corners, counter-clockwise seen from outside. */
  const face = (corners, normal, c) => {
    const n = pos.length / 3;
    for (const p of corners) {
      pos.push(...p);
      nor.push(...normal);
      col.push((c >> 16) & 255, (c >> 8) & 255, c & 255);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  /** Walk a line of dots and join neighbours for which key() gives the same value. */
  const joined = (length, key, make) => {
    for (let i = 0; i < length;) {
      const k = key(i);
      let n = 1;
      while (i + n < length && key(i + n) === k) n++;
      if (k !== null) make(i, i + n);
      i += n;
    }
  };

  for (let y = 0; y < rows; y++) {
    const front = (x) => (solid(x, y) ? px[y * cols + x] : null);
    joined(cols, front, (a, b) => {
      const corners = [
        [X(a), Y(y + 1), 0],
        [X(b), Y(y + 1), 0],
        [X(b), Y(y), 0],
        [X(a), Y(y), 0],
      ];
      face(corners, [0, 0, 1], px[y * cols + a]);
    });
    const rear = (x) => (solid(x, y) ? back(x, y, px[y * cols + x]) : null);
    joined(cols, rear, (a, b) => {
      const z = -slab * size;
      const corners = [
        [X(b), Y(y + 1), z],
        [X(a), Y(y + 1), z],
        [X(a), Y(y), z],
        [X(b), Y(y), z],
      ];
      face(corners, [0, 0, -1], rear(a));
    });
  }

  // Side walls, wherever a dot has nothing beside it.
  const [low, high] = [-slab * size, 0];
  const wall = (x, y, dx, dy) => (solid(x, y) && !solid(x + dx, y + dy) ? px[y * cols + x] : null);
  for (const side of [1, -1]) {
    const across = side === 1 ? 1 : 0;
    for (let x = 0; x < cols; x++) {
      const make = (a, b) => {
        const at = X(x + across);
        const [y0, y1] = side === 1 ? [Y(b), Y(a)] : [Y(a), Y(b)];
        const corners = [
          [at, y0, high],
          [at, y0, low],
          [at, y1, low],
          [at, y1, high],
        ];
        face(corners, [side, 0, 0], px[a * cols + x]);
      };
      joined(rows, (y) => wall(x, y, side, 0), make);
    }
    for (let y = 0; y < rows; y++) {
      const make = (a, b) => {
        const at = Y(y + across);
        const [x0, x1] = side === 1 ? [X(a), X(b)] : [X(b), X(a)];
        const corners = [
          [x0, at, low],
          [x1, at, low],
          [x1, at, high],
          [x0, at, high],
        ];
        face(corners, [0, -side, 0], px[y * cols + a]);
      };
      joined(cols, (x) => wall(x, y, 0, side), make);
    }
  }
  return {
    pos: new Float32Array(pos),
    nor: new Float32Array(nor),
    col: new Uint8Array(col),
    idx: new Uint32Array(idx),
  };
}
