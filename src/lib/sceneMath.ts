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

export type QualityTier = "high" | "balanced" | "performance";
type HintNavigator = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

/** True when the browser reports Data Saver or a 2G/3G-class connection. */
export function isConstrainedNetwork() {
  if (typeof navigator === "undefined") return false;
  const connection = (navigator as HintNavigator).connection;
  return !!connection?.saveData || /(^|-)(2g|3g)$/.test(connection?.effectiveType ?? "");
}

let tier: QualityTier | undefined;
/**
 * Rendering budget for this device. It only changes resolution, shadow detail and
 * effect cost: every scene keeps the same models, colours and animations.
 */
export function qualityTier(): QualityTier {
  if (typeof window === "undefined") return "high";
  if (tier) return tier;
  const nav = navigator as HintNavigator;
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency || 8;
  if (memory <= 2 || cores <= 2 || (isLiteDevice() && (memory <= 3 || cores <= 4 || isConstrainedNetwork()))) {
    tier = "performance";
  } else if (isLiteDevice() || memory <= 4 || cores <= 4) {
    tier = "balanced";
  } else {
    tier = "high";
  }
  return tier;
}

// Base the buffer budget on the display so mobile browser bars and frame rate
// changes do not alter the pixel ratio during a walkthrough.
export function scenePixelRatio() {
  if (typeof window === "undefined") return 1;
  const pixels = window.screen.width * window.screen.height;
  const level = qualityTier();
  const budget = level === "performance" ? 2_400_000 : isLiteDevice() ? 4_000_000 : level === "balanced" ? 3_200_000 : 4_500_000;
  const ceiling = level === "performance" ? 1.5 : 2;
  const limit = Math.floor(Math.sqrt(budget / Math.max(1, pixels)) * 4) / 4;
  return clamp(window.devicePixelRatio || 1, 1, clamp(limit, 1, ceiling));
}
