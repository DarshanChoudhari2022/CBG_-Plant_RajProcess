"use client";

import { Suspense, useMemo } from "react";
import * as THREE from "three";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { isLiteDevice } from "@/lib/threeKit";
import { BoundaryTrees, type TreePose } from "./BoundaryTrees";

function noise(i: number, seed: number) {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function elevation(x: number, z: number, inner: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const near = (r - 148 - 14 * Math.sin(3 * a)) / 30;
  const far = (r - 245 - 16 * Math.cos(2 * a)) / 45;
  const rolls = 1.5 + 1.25 * Math.sin(x * 0.036) * Math.cos(z * 0.044);
  return -0.35 + THREE.MathUtils.smoothstep(r, inner, inner + 38) * (
    rolls + (3.5 + 2.6 * Math.cos(5 * a)) * Math.exp(-near * near)
    + (7.5 + 4.8 * Math.sin(4 * a) + 2 * Math.cos(7 * a)) * Math.exp(-far * far)
  );
}

export function WorldHorizon({ innerRadius = 56 }: { innerRadius?: number }) {
  const lite = isLiteDevice();
  const terrain = useMemo(() => {
    const geometry = new THREE.RingGeometry(innerRadius, 345, lite ? 96 : 160, 40);
    geometry.rotateX(-Math.PI / 2);
    const {position, uv} = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    const tint = new THREE.Color(), grass = new THREE.Color("#b2bf9a");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      position.setY(i, elevation(x, z, innerRadius));
      uv.setXY(i, x / 6.2, -z / 6.2);
      const blend = THREE.MathUtils.smoothstep(Math.hypot(x, z), innerRadius + 25, 155);
      tint.setRGB(1, 1, 1).lerp(grass, blend * (0.65 + 0.3 * Math.sin(x * 0.07)));
      tint.toArray(colors, i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, [innerRadius, lite]);
  const maps = useMemo(() => createTerrainPBR("grass", 1), []);
  const trees = useMemo(() => {
    const layout: TreePose[] = [];
    for (let belt = 0; belt < 2; belt++) {
      const groups = lite ? 8 : 12;
      for (let j = 0; j < groups; j++) {
        const seed = j + 31 * belt;
        const bearing = 2 * Math.PI * (j + noise(seed, 1) * 0.65 + belt * 0.5) / groups;
        const radius = innerRadius + 22 + belt * 67 + noise(seed, 2) * 28;
        const count = 1 + Math.floor(noise(seed, 3) * (lite ? 3 : 4));
        for (let k = 0; k < count; k++) {
          const i = seed * 5 + k;
          const a = bearing + k * (0.051 + noise(i, 4) * 0.033);
          const r = radius + noise(i, 5) * 13;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (Math.abs(z - 8.6) < 5 && x > -26) continue;
          layout.push({ x, z, y: Math.max(-0.15, elevation(x, z, innerRadius)) - 0.06,
            height: 6 + noise(i, 6) * 8, width: 0.93 + noise(i, 7) * 0.4, yaw: a + i * 2.4 });
        }
      }
    }
    return layout;
  }, [innerRadius, lite]);
  return <>
    <mesh geometry={terrain} receiveShadow>
      <meshStandardMaterial {...maps} vertexColors roughness={0.96} envMapIntensity={0.3} />
    </mesh>
    <Suspense fallback={null}><BoundaryTrees placements={trees} /></Suspense>
  </>;
}
