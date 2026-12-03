import { lerp } from "@/lib/sceneMath";

export const CUTS = [
  { ps: 0.48, pe: 0.56, day: 90, n: 1 },
  { ps: 0.65, pe: 0.72, day: 150, n: 2 },
  { ps: 0.78, pe: 0.85, day: 210, n: 3 },
];
const DAYK: [number, number][] = [
  [0.2, 0],
  [0.3, 0],
  [0.48, 90],
  [0.56, 90],
  [0.65, 150],
  [0.72, 150],
  [0.78, 210],
  [0.85, 210],
  [1, 215],
];

export function dayAt(p: number) {
  if (p <= DAYK[0][0]) return 0;
  for (let i = 0; i < DAYK.length - 1; i++) {
    const [a, da] = DAYK[i];
    const [b, db] = DAYK[i + 1];
    if (p <= b) return lerp(da, db, (p - a) / (b - a));
  }
  return DAYK[DAYK.length - 1][1];
}
