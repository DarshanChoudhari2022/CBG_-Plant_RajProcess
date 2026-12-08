import { BufferGeometry, Float32BufferAttribute } from "three";

// Slumped shoulders, an offset crest and an irregular footprint catch grazing light.
export function bulkPileGeometry(rx: number, height: number, rz: number, seed = 1) {
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  const rings = 10, sectors = 48;
  for (let ring = 0; ring <= rings; ring++) {
    const r = ring / rings;
    for (let j = 0; j <= sectors; j++) {
      const a = (j % sectors) * Math.PI * 2 / sectors;
      const spread = 1 + Math.sin(a*3+seed)*0.08 + Math.cos(a*5-seed)*0.045;
      const noise = Math.sin((j%sectors)*42.7+ring*29.1+seed)*Math.min(1,r*7);
      const x = Math.cos(a)*r*spread + 0.12*(1-r);
      const z = Math.sin(a)*r*spread - 0.08*(1-r);
      positions.push(x*rx, Math.pow(1-r*r,1.32)*(1+noise*0.075)*height, z*rz);
      // Keep the soil texel density tied to the real pile footprint. This
      // prevents large piles from stretching one texture sample across the
      // whole mound while preserving a continuous top-to-side projection.
      uv.push(0.5 + x * rx, 0.5 + z * rz);
      const shade = 0.84 + noise*0.13;
      colors.push(shade,shade,shade);
      if (ring && j) {
        const k = positions.length/3-1, prev = k-sectors-1;
        indices.push(prev-1,prev,k,prev-1,k,k-1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
