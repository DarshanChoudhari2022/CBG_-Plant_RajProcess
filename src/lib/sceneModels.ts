import { useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { isLiteDevice } from "./threeKit";

const loaders = new WeakMap<THREE.WebGLRenderer, GLTFLoader>();
const loadersByFormat = new Map<string, GLTFLoader>();

// Compressed textures are decoded into a format supported by this renderer.
export function useSceneModel(path: string) {
  const gl = useThree(state => state.gl);
  let loader = loaders.get(gl);
  if (!loader) {
    const textures = new KTX2Loader().setTranscoderPath("/models/basis/").setWorkerLimit(1);
    textures.detectSupport(gl);
    // Compatible canvases can reuse the already decoded model and textures.
    const format = JSON.stringify(textures.workerConfig);
    loader = loadersByFormat.get(format);
    if (!loader) {
      loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(textures);
      loadersByFormat.set(format, loader);
    }
    loaders.set(gl, loader);
  }
  return useLoader(loader, path).scene;
}

export function useTractorModel(distant = false) {
  return useSceneModel(`/models/tractor/farm-${distant || isLiteDevice() ? 1 : 0}.glb`);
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
      part.castShadow = true;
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
