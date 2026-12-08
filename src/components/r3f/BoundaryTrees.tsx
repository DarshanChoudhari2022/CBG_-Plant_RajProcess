import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D } from "three";
import { useTourModel } from "@/lib/tourModels";
import { TOUR_TREE } from "@/lib/sceneAssets";
import { isLiteDevice } from "@/lib/sceneMath";

export interface TreePose { x: number; y: number; z: number; height: number; width: number; yaw: number }

function yardTrees(): TreePose[] {
  const count = isLiteDevice() ? 14 : 24;
  const trees: TreePose[] = [];
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    const x = 6 + Math.cos(angle) * (59 + 3 * Math.sin(i * 1.4));
    const z = 10 + Math.sin(angle) * (35 + 3 * Math.cos(i * 2.3));
    if (x > 25 && z > 9 && z < 15) continue;
    trees.push({ x, z, y: -0.1, yaw: i * 2.4, height: 6.1 + 1.8 * Math.cos(i * 1.7), width: 0.92 });
  }
  return trees;
}

export function BoundaryTrees({ placements }: { placements?: TreePose[] }) {
  const tree = useTourModel(TOUR_TREE);
  const grove = useMemo(() => {
    const group = new Group();
    group.name = "Field boundary trees";
    const layout = placements ?? yardTrees();
    // A single batch bounds the entire grove, including everything behind
    // the camera. Nearby trees in a cell can be culled together by Three.js.
    const cells = new Map<string, number[]>();
    layout.forEach(({ x, z }, i) => {
      const key = Math.floor(x / 48) + "," + Math.floor(z / 48);
      const cell = cells.get(key);
      if (cell) cell.push(i);
      else cells.set(key, [i]);
    });
    const time = { value: 0 };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pose = new Object3D(), matrix = new Matrix4(), tint = new Color();
    const materials: MeshStandardMaterial[] = [];
    tree.updateWorldMatrix(true, true);
    tree.traverse(part => {
      if (!(part instanceof Mesh)) return;
      const leaves = part.name.startsWith("leaves");
      let material = part.material;
      if (leaves && material instanceof MeshStandardMaterial) {
        const foliage = material.clone();
        foliage.alphaTest = 0.32;
        foliage.alphaToCoverage = true;
        foliage.onBeforeCompile = shader => {
          shader.uniforms.groveTime = time;
          shader.vertexShader = "uniform float groveTime;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
            #include <begin_vertex>
            float phase = dot(instanceMatrix[3].xz, vec2(0.19, 0.13));
            float bend = smoothstep(-0.8, 0.9, position.y);
            transformed.x += bend * (0.015 * sin(phase + groveTime) + 0.005 * sin(position.z * 8.0 + groveTime * 2.1));
          `);
          // A thin leaf transmits some sunlight even when its back faces the camera.
          // Bias the leaf atlas only beyond the working yard. Distant canopies
          // soften gently as the camera focuses on machinery in the foreground.
          shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
            #ifdef USE_MAP
              float distanceBias = 0.85 * smoothstep(38.0, 115.0, length(vViewPosition));
              diffuseColor *= texture2D(map, vMapUv, distanceBias);
            #endif
          `);
          shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", `
            #include <lights_fragment_end>
            #if NUM_DIR_LIGHTS > 0
              float throughLeaf = max(0.0, -dot(normal, directionalLights[0].direction));
              reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * throughLeaf * 0.28;
            #endif
          `);
        };
        materials.push(foliage);
        material = foliage;
      }
      for (const cell of cells.values()) {
        const batch = new InstancedMesh(part.geometry, material, cell.length);
        batch.name = part.name;
        cell.forEach((i, slot) => {
          const { x, y, z, height, width, yaw } = layout[i];
          const scale = height / 22.6;
          pose.position.set(x, y, z);
          pose.rotation.y = yaw;
          pose.scale.set(scale * width, scale, scale * width);
          pose.updateMatrix();
          batch.setMatrixAt(slot, matrix.multiplyMatrices(pose.matrix, part.matrixWorld));
          if (leaves) batch.setColorAt(slot, tint.setHSL(0.18 + 0.05 * Math.sin(i), 0.13, 0.92 + 0.035 * Math.cos(i * 1.8)));
        });
        batch.receiveShadow = true;
        group.add(batch);
      }
    });
    return { group, time, motion, materials };
  }, [tree, placements]);
  useFrame((_, delta) => { if (!grove.motion.matches) grove.time.value += Math.min(delta, 0.1); });
  useEffect(() => () => {
    grove.group.children.forEach(child => { if (child instanceof InstancedMesh) child.dispose(); });
    grove.materials.forEach(material => material.dispose());
  }, [grove]);
  return <primitive object={grove.group} dispose={null} />;
}
