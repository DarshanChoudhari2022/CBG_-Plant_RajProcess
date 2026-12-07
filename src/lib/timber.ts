import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

let grain: CanvasTexture | undefined;

// Grain runs up the pole. The same relief also catches grazing light on the rail.
export function timberGrain() {
  if (grain) return grain;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    const v = y / canvas.height * Math.PI * 2;
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width * Math.PI * 2;
      const warp = 0.08 * Math.sin(v + u) + 0.035 * Math.cos(v * 2 - u * 3);
      const rings = Math.cos(12 * (u + warp));
      const fibre = Math.sin(51 * u + 8 * warp + Math.sin(v));
      const shade = 0.84 + 0.12 * rings + 0.04 * fibre;
      const i = 4 * (y * canvas.width + x);
      pixels.data[i] = 171 * shade;
      pixels.data[i + 1] = 137 * shade;
      pixels.data[i + 2] = 104 * shade;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  grain = new CanvasTexture(canvas);
  grain.colorSpace = SRGBColorSpace;
  grain.wrapS = grain.wrapT = RepeatWrapping;
  return grain;
}
