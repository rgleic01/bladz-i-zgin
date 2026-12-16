/* Pure noise helpers (no Phaser), so they can be unit tested. */

/** Value noise that wraps at the edges (so the fog tiles seamlessly): octaves of [cells, weight]. */
export function tileableNoise(size: number, octaves: readonly (readonly [number, number])[], seed = 7): Float32Array {
  const out = new Float32Array(size * size);
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (const [cells, weight] of octaves) {
    const grid = Array.from({ length: cells * cells }, random);
    const at = (gx: number, gy: number) => grid[((gy + cells) % cells) * cells + ((gx + cells) % cells)];
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y += 1) {
      const fy = (y / size) * cells;
      const y0 = Math.floor(fy);
      const ty = smooth(fy - y0);
      for (let x = 0; x < size; x += 1) {
        const fx = (x / size) * cells;
        const x0 = Math.floor(fx);
        const tx = smooth(fx - x0);
        const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        out[y * size + x] += (top + (bottom - top) * ty) * weight;
      }
    }
  }
  return out;
}
