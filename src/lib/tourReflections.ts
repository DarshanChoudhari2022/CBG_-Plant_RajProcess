import { CompressedCubeTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, type DataTexture } from "three";

// The HDR strip stores the six prefiltered faces at each roughness level,
// starting at 64 px and ending at 2 px. Each mip refers to the decoded buffer.
export function tourReflections(strip: DataTexture) {
  const width = strip.image.width;
  const pixels = strip.image.data;
  const faces = Array.from({ length: 6 }, () => ({
    width, height: width,
    mipmaps: [] as { data: Uint16Array; width: number; height: number }[],
  }));
  let offset = 0;
  if (!(pixels instanceof Uint16Array)) throw new Error("Expected half-float reflection data");
  for (let size = width; size >= 2; size >>= 1) {
    const length = size * size * 4;
    for (const face of faces) {
      face.mipmaps.push({ data: pixels.subarray(offset, offset + length), width: size, height: size });
      offset += length;
    }
  }
  const map = new CompressedCubeTexture(faces, undefined, HalfFloatType);
  map.colorSpace = LinearSRGBColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.isPMREMTexture = true;
  map.needsUpdate = true;
  return map;
}
