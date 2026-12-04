import { isLiteDevice } from "./sceneMath";
import * as THREE from "three";

type Surface = "grass" | "concrete" | "asphalt" | "soil" | "steel";
interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}
const sets = new Map<string, SurfaceMaps>();
const loader = new THREE.TextureLoader();
const sources = new Map<string, { base: THREE.Texture; waiting: THREE.Texture[] }>();

function surfaceTexture(url: string) {
  let source = sources.get(url);
  if (!source) {
    const waiting: THREE.Texture[] = [];
    const base = loader.load(url, () => {
      for (const variant of waiting) variant.needsUpdate = true;
      waiting.length = 0;
    });
    source = { base, waiting };
    sources.set(url, source);
  }
  // UV repeats belong to the material variant. Decoded pixels and GPU storage can be shared.
  const texture = source.base.clone();
  if (!source.base.image) source.waiting.push(texture);
  return texture;
}

// Photo-scanned color, OpenGL normal and microsurface roughness from Poly Haven.
export function createTerrainPBR(kind: Surface, repeat: number, verticalRepeat = repeat): SurfaceMaps {
  const folder = isLiteDevice() ? "/materials/mobile" : "/materials";
  const key = `${folder}/${kind}/${repeat}/${verticalRepeat}`;
  const cached = sets.get(key);
  if (cached) return cached;
  function load(channel: string) {
    const texture = surfaceTexture(`${folder}/${kind}-${channel}.webp`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, verticalRepeat);
    texture.anisotropy = 4;
    texture.colorSpace = channel === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return texture;
  }
  const maps = { map: load("color"), normalMap: load("normal"), roughnessMap: load("rough") };
  sets.set(key, maps);
  return maps;
}

export function createCorrugatedMetalBump(repX = 3): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  const x = c.getContext("2d")!;
  c.height = 64;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 512; i += 16) {
    x.fillStyle = "#c0c0c0";
    x.fillRect(i, 0, 4, 64);
    x.fillStyle = "#505050";
    x.fillRect(i + 4, 0, 3, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, 1);
  return t;
}
