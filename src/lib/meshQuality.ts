import * as THREE from "three";

const preparedGeometries = new WeakSet<THREE.BufferGeometry>();

function hasFiniteValues(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  for (let i = 0; i < attribute.count; i += 1) {
    for (let component = 0; component < attribute.itemSize; component += 1) {
      if (!Number.isFinite(attribute.getComponent(i, component))) return false;
    }
  }
  return true;
}

function ensureNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (!position || (normal && normal.count === position.count && hasFiniteValues(normal))) return;
  geometry.computeVertexNormals();
}

function projectMissingUv(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  if (!position) return;

  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) return;

  const size = bounds.getSize(new THREE.Vector3());
  const normal = geometry.getAttribute("normal");
  let axis: "xz" | "yz" | "xy" = "xz";

  if (normal) {
    const average = new THREE.Vector3();
    for (let i = 0; i < normal.count; i += 1) {
      average.x += Math.abs(normal.getX(i));
      average.y += Math.abs(normal.getY(i));
      average.z += Math.abs(normal.getZ(i));
    }
    if (average.y >= average.x && average.y >= average.z) axis = "xz";
    else if (average.x >= average.z) axis = "yz";
    else axis = "xy";
  } else if (size.x >= size.z) {
    axis = "xy";
  }

  const uv = new Float32Array(position.count * 2);
  const safe = (value: number) => Math.max(value, 0.0001);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (axis === "xz") {
      uv[i * 2] = (x - bounds.min.x) / safe(size.x);
      uv[i * 2 + 1] = (z - bounds.min.z) / safe(size.z);
    } else if (axis === "yz") {
      uv[i * 2] = (z - bounds.min.z) / safe(size.z);
      uv[i * 2 + 1] = (y - bounds.min.y) / safe(size.y);
    } else {
      uv[i * 2] = (x - bounds.min.x) / safe(size.x);
      uv[i * 2 + 1] = (y - bounds.min.y) / safe(size.y);
    }
  }
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

function prepareGeometry(geometry: THREE.BufferGeometry, materials: THREE.Material[]) {
  if (preparedGeometries.has(geometry)) return;
  preparedGeometries.add(geometry);

  const position = geometry.getAttribute("position");
  if (!position) return;

  const textured = materials.some(material => {
    const candidate = material as THREE.MeshStandardMaterial;
    return Boolean(candidate.map || candidate.normalMap || candidate.roughnessMap || candidate.metalnessMap);
  });
  const uv = geometry.getAttribute("uv");
  if (textured && (!uv || uv.count !== position.count || !hasFiniteValues(uv))) {
    ensureNormals(geometry);
    projectMissingUv(geometry);
  }

  const hasNormalMap = materials.some(material => Boolean((material as THREE.MeshStandardMaterial).normalMap));
  if (hasNormalMap && geometry.getAttribute("uv")) {
    ensureNormals(geometry);
    if (geometry.index) geometry.computeTangents();
  }

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

export function prepareSceneGeometry<T extends THREE.Object3D>(scene: T) {
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    prepareGeometry(object.geometry, materials);
  });
  return scene;
}
