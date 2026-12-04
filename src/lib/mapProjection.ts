export const SCALE = 0.015;

export function toWorld(
  xy: [number, number],
  W: number,
  H: number
): [number, number] {
  return [(xy[0] - W / 2) * SCALE, (xy[1] - H / 2) * SCALE];
}

