import * as THREE from "three";

function noise(x:number,z:number) {
  const n = Math.sin(x*127.1+z*311.7)*43758.5453;
  return n-Math.floor(n);
}

export function napierClumpGeometry(lite = false) {
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const leaves = lite ? 9 : 14;
    const segments = lite ? 4 : 5;
    // A folded midrib gives each tapering leaf two surfaces that catch light differently.
    for (let leaf = 0; leaf < leaves; leaf++) {
      const angle = leaf * 2.4;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const height = 0.70 + 0.30 * noise(leaf, 3);
      const reach = 0.22 + 0.36 * noise(leaf, 4);
      const first = positions.length / 3;
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const spread = 0.035 + reach * t * t;
        const y = height * (t - 0.28 * t ** 3);
        const width = (0.018 + Math.sin(Math.PI * t) * 0.038) * (1 - t * 0.98);
        for (const edge of [-1, 0, 1]) {
          positions.push(dx * spread - dz * edge * width,
            y + (edge === 0 ? width * 0.35 : 0), dz * spread + dx * edge * width);
          const light = 0.48 + 0.48 * t + (edge === 0 ? 0.12 : 0);
          colors.push(light, light, light * 0.85);
        }
        if (j < segments) {
          const base = first + j * 3;
          indices.push(base, base + 3, base + 1, base + 1, base + 3, base + 4,
            base + 1, base + 4, base + 2, base + 2, base + 4, base + 5);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
}
