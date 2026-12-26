/** How loud a humming NPC (`hum`) is at `tiles` away: full within 1.5 tiles, fading out (eased) to nothing at `radius`. */
export function humLevel(tiles: number, radius: number): number {
  if (tiles >= radius) return 0;
  const t = Math.max(0, (tiles - 1.5) / Math.max(0.5, radius - 1.5));
  return (1 - Math.min(1, t)) ** 2;
}
