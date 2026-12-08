import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { TOUR_REFLECTIONS, TOUR_TRACTOR } from "./sceneAssets";
import { rajTractor } from "./tractorDetails";
import { prepareSceneGeometry } from "./meshQuality";

// The tour GLBs contain browser-decodable textures and can be parsed before a canvas exists.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const operatorPath = "/models/tractor/operator.glb?v=grip2";

export function useTractorOperator() {
  const scene = useLoader(loader, operatorPath).scene;
  return useMemo(() => prepareSceneGeometry(scene), [scene]);
}

export function useTourTractor() {
  const [tractor, operator] = useLoader(loader, [TOUR_TRACTOR, operatorPath]);
  return useMemo(() => {
    prepareSceneGeometry(tractor.scene);
    prepareSceneGeometry(operator.scene);
    return rajTractor(tractor.scene, operator.scene);
  }, [tractor, operator]);
}

export function preloadTourAssets() {
  useLoader.preload(loader, [TOUR_TRACTOR, operatorPath]);
  useLoader.preload(HDRLoader, TOUR_REFLECTIONS);
}

export function useTourModel(path: string) {
  const scene = useLoader(loader, path).scene;
  return useMemo(() => prepareSceneGeometry(scene), [scene]);
}

export function makeVehicle(source: THREE.Group, scale: number, truck = false) {
  const model = source.clone(true);
  // Keep the Raj cascade bed and its filling animation; use the donor cab and chassis.
  if (truck) model.getObjectByName("trailer")?.removeFromParent();
  model.rotation.y = Math.PI / 2;
  model.scale.setScalar(scale);
  const wheels: { pivot: THREE.Object3D; radius: number }[] = [];
  model.traverse(part => {
    if (part instanceof THREE.Mesh) {
      part.castShadow = !part.material.transparent;
      part.receiveShadow = true;
    }
    if (/^wheel_[FMR][LR]$/.test(part.name)) {
      wheels.push({ pivot: part, radius: Math.max(0.2, part.position.y * scale) });
    }
  });
  return { model, roll(distance: number) {
    for (const wheel of wheels) wheel.pivot.rotation.x += distance / wheel.radius;
  } };
}
