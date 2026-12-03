import { BufferGeometry, Float32BufferAttribute } from "three";

/** Continuous helical flight around the feeder shaft, oriented along +X. */
export function screwFlight(length: number, radius: number, turns: number) {
  const points: number[] = [], triangles: number[] = [];
  const segments = Math.ceil(turns * 20);
  for (let i=0; i<=segments; i++) {
    const t = i/segments, a=t*turns*2*Math.PI;
    for (const r of [radius*0.26,radius]) points.push(length*t, r*Math.cos(a), r*Math.sin(a));
    if (i) {
      const k = 2*i;
      triangles.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(points,3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}
