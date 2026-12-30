/**
 * The page's `--duration` in milliseconds (0 with reduced motion). The CSS minifier of the production build rewrites
 * `140ms` to `.14s` and `0ms` to `0s`, so the value has to be read with its unit: a plain `parseFloat` gave 0.14 there,
 * which made every JS animation (smooth resizing, `Reveal`) last a fraction of a millisecond, i.e. invisible.
 */
export function parseDuration(value: string): number {
  const v = value.trim();
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return 0;
  return /[\d.]s$/.test(v) && !v.endsWith('ms') ? n * 1000 : n;
}

export function motionDuration(el: Element = document.documentElement): number {
  return parseDuration(getComputedStyle(el).getPropertyValue('--duration'));
}
