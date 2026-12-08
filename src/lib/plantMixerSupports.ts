import { BufferGeometry, Float32BufferAttribute } from "three";

// Sculta 0.4.6, exported with --raw-box --strict:
// support = box(1,1,1) | flat()
// The GLB's face corners and indices are inlined to avoid a separate download.
export function createMixerSupportGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([
    -0.5, 0.5, 0.5,   0.5, 0.5, 0.5,    0.5, 0.5, -0.5,  -0.5, 0.5, -0.5,
    -0.5, -0.5, 0.5, -0.5, -0.5, -0.5,  0.5, -0.5, -0.5,  0.5, -0.5, 0.5,
    -0.5, -0.5, 0.5,  0.5, -0.5, 0.5,   0.5, 0.5, 0.5,   -0.5, 0.5, 0.5,
     0.5, -0.5, -0.5,-0.5, -0.5, -0.5, -0.5, 0.5, -0.5,   0.5, 0.5, -0.5,
    -0.5, -0.5, -0.5,-0.5, -0.5, 0.5,  -0.5, 0.5, 0.5,   -0.5, 0.5, -0.5,
     0.5, -0.5, 0.5,  0.5, -0.5, -0.5,  0.5, 0.5, -0.5,   0.5, 0.5, 0.5,
  ], 3));
  geometry.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
    20, 21, 22, 20, 22, 23,
  ]);
  geometry.computeVertexNormals();
  return geometry;
}
