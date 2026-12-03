import * as THREE from "three";

type Surface = "grass" | "concrete" | "asphalt" | "soil" | "steel";
interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}
const sets = new Map<string, SurfaceMaps>();
const loader = new THREE.TextureLoader();

// Photo-scanned color, OpenGL normal and microsurface roughness from Poly Haven.
export function createTerrainPBR(kind: Surface, repeat: number, verticalRepeat = repeat): SurfaceMaps {
  const key = `${kind}/${repeat}/${verticalRepeat}`;
  const cached = sets.get(key);
  if (cached) return cached;
  function load(channel: string) {
    const texture = loader.load(`/materials/${kind}-${channel}.webp`);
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
