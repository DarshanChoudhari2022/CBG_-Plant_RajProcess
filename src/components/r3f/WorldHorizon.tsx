"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { useSceneModel } from "@/lib/sceneModels";
import { isLiteDevice } from "@/lib/threeKit";

const PI = Math.PI;

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Full 360° open-world agricultural horizon:
 * - Rolling distant hills & mountain ridges
 * - Patchwork neighbouring farm plots with raised earthen bunds (medh)
 * - Realistic plane-tree.glb trees swaying in the wind
 * - Drifting 3D clouds & sun-lit atmospheric motes
 */
export function WorldHorizon({ innerRadius = 56 }: { innerRadius?: number }) {
  const lite = isLiteDevice();
  const cloudsRef = useRef<THREE.Group>(null);
  const motesRef = useRef<THREE.InstancedMesh>(null);
  const treeGroupRef = useRef<THREE.Group>(null);
  const treeSource = useSceneModel("/models/plane-tree.glb");

  // 1. 360-degree rolling hills & agricultural patchwork terrain ring
  const terrainGeo = useMemo(() => {
    const geo = new THREE.RingGeometry(innerRadius, 260, lite ? 72 : 128, 20);
    geo.rotateX(-PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colCrop = new THREE.Color("#4d6d36");
    const colFallow = new THREE.Color("#7c6848");
    const colPasture = new THREE.Color("#5b7341");
    const colRidge = new THREE.Color("#5a6c75");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const t = THREE.MathUtils.clamp((r - innerRadius) / (260 - innerRadius), 0, 1);

      const angle = Math.atan2(z, x);
      const hill =
        (Math.sin(angle * 5 + 0.4) * 0.5 + 0.5) * 8.5 +
        (Math.cos(angle * 9 - 1.1) * 0.5 + 0.5) * 4.8 +
        Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.0;

      // Subtle raised earthen field bunds in the mid-ground agricultural belt
      const gridBund =
        t < 0.45
          ? Math.pow(Math.max(0, Math.cos(x * 0.14) * Math.cos(z * 0.14)), 14) * 0.45
          : 0;

      const ridge = t > 0.48 ? Math.pow((t - 0.48) / 0.52, 1.45) * 24 : 0;
      const y = -0.3 + Math.pow(t, 1.2) * hill + gridBund + ridge;
      pos.setY(i, y);

      // Patchwork agricultural field colors
      const patch = hash2(Math.floor(x / 22), Math.floor(z / 22));
      if (t < 0.5) {
        if (patch < 0.45) tmp.copy(colCrop);
        else if (patch < 0.75) tmp.copy(colPasture);
        else tmp.copy(colFallow);
        tmp.lerp(colPasture, t * 0.4);
      } else {
        tmp.copy(colPasture).lerp(colRidge, (t - 0.5) / 0.5);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [innerRadius, lite]);

  const terrainMat = useMemo(() => {
    const pbr = createTerrainPBR("grass", 22, 22);
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.28,
    });
  }, []);

  // 2. Realistic GLB trees placed along field boundaries & rolling hills
  const treeClones = useMemo(() => {
    const count = lite ? 28 : 54;
    const items: { obj: THREE.Object3D; phase: number; baseRotY: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * PI * 2 + (hash2(i, 1) - 0.5) * 0.1;
      const r = (i % 3 === 0 ? 24 : innerRadius + 2) + hash2(i, 2) * 38;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Keep the focal plot and main haul road corridor clear
      if (Math.abs(x) < 23 && z > -10 && z < 13) continue;
      if (Math.abs(z - 8.6) < 4.5 && x > -24) continue;

      const t = THREE.MathUtils.clamp((r - innerRadius) / (260 - innerRadius), 0, 1);
      const y = -0.2 + Math.pow(t, 1.2) * 5.2;
      const s = 0.72 + hash2(i, 3) * 0.75;
      const clone = treeSource.clone(true);
      clone.position.set(x, y, z);
      const rotY = hash2(i, 4) * PI * 2;
      clone.rotation.y = rotY;
      clone.scale.setScalar(s);
      clone.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = !lite;
          child.receiveShadow = true;
        }
      });
      items.push({ obj: clone, phase: hash2(i, 5) * PI * 2, baseRotY: rotY });
    }
    return items;
  }, [innerRadius, lite, treeSource]);

  // 3. Drifting 3D clouds
  const clouds = useMemo(() => {
    const count = lite ? 10 : 18;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * PI * 2;
      const r = 92 + hash2(i, 11) * 95;
      return {
        x: Math.cos(a) * r,
        y: 46 + hash2(i, 12) * 22,
        z: Math.sin(a) * r,
        sx: 12 + hash2(i, 13) * 14,
        sy: 3.4 + hash2(i, 14) * 2.5,
        sz: 7 + hash2(i, 15) * 7,
      };
    });
  }, [lite]);

  // 4. Atmospheric golden-hour dust/pollen motes
  const moteCount = lite ? 45 : 110;
  const moteData = useMemo(() => {
    return Array.from({ length: moteCount }, (_, i) => ({
      x: (hash2(i, 21) - 0.5) * 64,
      y: 0.8 + hash2(i, 22) * 11,
      z: (hash2(i, 23) - 0.5) * 64,
      s: 0.03 + hash2(i, 24) * 0.04,
      speed: 0.25 + hash2(i, 25) * 0.45,
      phase: hash2(i, 26) * PI * 2,
    }));
  }, [moteCount]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Gentle wind sway on real GLB trees
    for (let i = 0; i < treeClones.length; i++) {
      const tr = treeClones[i];
      tr.obj.rotation.z = Math.sin(t * 0.9 + tr.phase) * 0.022;
      tr.obj.rotation.x = Math.cos(t * 0.7 + tr.phase) * 0.015;
    }

    // Drift clouds slowly across sky
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = t * 0.008;
    }

    // Floating sun-lit atmospheric motes
    if (motesRef.current) {
      for (let i = 0; i < moteData.length; i++) {
        const m = moteData[i];
        dummy.position.set(
          m.x + Math.sin(t * m.speed + m.phase) * 1.6,
          m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 0.6,
          m.z + Math.cos(t * m.speed * 0.7 + m.phase) * 1.6
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(m.s);
        dummy.updateMatrix();
        motesRef.current.setMatrixAt(i, dummy.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 360° rolling hills & agricultural patchwork */}
      <mesh geometry={terrainGeo} material={terrainMat} receiveShadow />

      {/* Realistic GLB perimeter trees */}
      <group ref={treeGroupRef}>
        {treeClones.map((tr, i) => (
          <primitive key={i} object={tr.obj} />
        ))}
      </group>

      {/* Drifting 3D cloud clusters */}
      <group ref={cloudsRef}>
        {clouds.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]}>
            <mesh scale={[c.sx, c.sy, c.sz]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial
                color="#fffaf2"
                roughness={1}
                metalness={0}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[c.sx * 0.45, -c.sy * 0.18, c.sz * 0.2]} scale={[c.sx * 0.7, c.sy * 0.78, c.sz * 0.75]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial
                color="#f5efe6"
                roughness={1}
                metalness={0}
                transparent
                opacity={0.72}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Floating sun-lit atmospheric motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteCount]}>
        <sphereGeometry args={[1, 6, 4]} />
        <meshBasicMaterial color="#fff3cf" transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}
