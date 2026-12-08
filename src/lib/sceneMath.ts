export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function isLiteDevice() {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (
    window.matchMedia("(pointer: coarse)").matches ||
    window.innerWidth <= 860 ||
    (!!nav.deviceMemory && nav.deviceMemory <= 4)
  );
}

// Base the buffer budget on the display so mobile browser bars and frame rate
// changes do not alter the pixel ratio during a walkthrough.
export function scenePixelRatio() {
  if (typeof window === "undefined") return 1;
  const pixels = window.screen.width * window.screen.height;
  const budget = isLiteDevice() ? 4_000_000 : 4_500_000;
  const limit = Math.floor(Math.sqrt(budget / Math.max(1, pixels)) * 4) / 4;
  return clamp(window.devicePixelRatio || 1, 1, clamp(limit, 1, 2));
}
