import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createTerrainPBR } from "./pbrTextures";

const PI = Math.PI;

let cachedSteelMat: THREE.MeshStandardMaterial | null = null;
let cachedDarkSteelMat: THREE.MeshStandardMaterial | null = null;
let cachedSafetyYellowMat: THREE.MeshStandardMaterial | null = null;
let cachedBrassMat: THREE.MeshStandardMaterial | null = null;
let cachedGratingMat: THREE.MeshStandardMaterial | null = null;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

// These fittings are rigid within their assembly. Submit one mesh per material
// and shadow setting while keeping the assembly's transform and visibility.
export function batchRigidFittings(group: THREE.Group, moving?: Set<THREE.Object3D>) {
  group.updateWorldMatrix(true, true);
  const buckets = new Map<string, { anchor: THREE.Object3D; parts: THREE.Mesh[] }>();
  const position = new THREE.Vector3();
  function collect(part: THREE.Object3D, anchor: THREE.Object3D) {
    if (moving?.has(part) || !part.visible) anchor = part;
    if (part !== anchor && part instanceof THREE.Mesh && !(part instanceof THREE.InstancedMesh)
      && !part.children.length && !Array.isArray(part.material) && !part.material.transparent) {
      // Keep independently animated assemblies intact and retain spatial culling on the site.
      position.setFromMatrixPosition(part.matrixWorld);
      const cell = moving ? Math.floor(position.x / 14) + "," + Math.floor(position.z / 14) : "";
      const geometry = part.geometry;
      const key = [anchor.id, cell, part.material.id, part.castShadow, part.receiveShadow,
        Boolean(geometry.index), Object.keys(geometry.attributes).sort().join(",")].join("/");
      const bucket = buckets.get(key);
      if (bucket) bucket.parts.push(part);
      else buckets.set(key, { anchor, parts: [part] });
    }
    for (const child of part.children) collect(child, anchor);
  }
  collect(group, group);
  const local = new THREE.Matrix4();
  for (const { anchor, parts } of buckets.values()) {
    if (parts.length < 2) continue;
    const inverse = anchor.matrixWorld.clone().invert();
    const shapes = parts.map(part => part.geometry.clone().applyMatrix4(local.multiplyMatrices(inverse, part.matrixWorld)));
    const geometry = mergeGeometries(shapes);
    if (!geometry) continue;
    const first = parts[0];
    const mesh = new THREE.Mesh(geometry, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    parts.forEach(part => part.removeFromParent());
    anchor.add(mesh);
  }
  return group;
}

export function getBrushedSteelMaterial(): THREE.MeshStandardMaterial {
  if (cachedSteelMat) return cachedSteelMat;
  const pbr = createTerrainPBR("steel", 2, 2);
  cachedSteelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#b8c2c4"),
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.roughnessMap,
    roughness: 0.34,
    metalness: 0.84,
    envMapIntensity: 1.2,
  });
  return cachedSteelMat;
}

export function getDarkSteelMaterial(): THREE.MeshStandardMaterial {
  if (cachedDarkSteelMat) return cachedDarkSteelMat;
  const pbr = createTerrainPBR("steel", 2, 2);
  cachedDarkSteelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#3b4448"),
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: pbr.roughnessMap,
    roughness: 0.46,
    metalness: 0.78,
    envMapIntensity: 1.0,
  });
  return cachedDarkSteelMat;
}

export function getSafetyYellowMaterial(): THREE.MeshStandardMaterial {
  if (cachedSafetyYellowMat) return cachedSafetyYellowMat;
  cachedSafetyYellowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e8a81d"),
    roughness: 0.36,
    metalness: 0.25,
    envMapIntensity: 0.85,
  });
  return cachedSafetyYellowMat;
}

export function getBrassMaterial(): THREE.MeshStandardMaterial {
  if (cachedBrassMat) return cachedBrassMat;
  cachedBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#c99e48"),
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.25,
  });
  return cachedBrassMat;
}

function getGratingMaterial(): THREE.MeshStandardMaterial {
  if (cachedGratingMat) return cachedGratingMat;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5c6668";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#2b3235";
  ctx.lineWidth = 4;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGratingMat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.04,
    roughness: 0.52,
    metalness: 0.75,
  });
  return cachedGratingMat;
}

/**
 * Creates a calibrated 0-300 bar industrial pressure gauge dial texture.
 */
export function createPressureGaugeDialTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const cx = 256;
  const cy = 256;

  // Off-white instrument face
  ctx.fillStyle = "#f4f6f3";
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, PI * 2);
  ctx.fill();

  // Outer bezel ring
  ctx.strokeStyle = "#22292d";
  ctx.lineWidth = 14;
  ctx.stroke();

  // Green operating zone (180-250 bar) and red overpressure zone (250-300 bar)
  const startA = PI * 0.75;
  const sweep = PI * 1.5;
  ctx.lineWidth = 16;
  ctx.strokeStyle = "#2b8a44";
  ctx.beginPath();
  ctx.arc(cx, cy, 198, startA + sweep * 0.6, startA + sweep * 0.84);
  ctx.stroke();

  ctx.strokeStyle = "#c9372c";
  ctx.beginPath();
  ctx.arc(cx, cy, 198, startA + sweep * 0.84, startA + sweep);
  ctx.stroke();

  // Tick marks & numbers 0..300
  ctx.fillStyle = "#162024";
  ctx.font = "bold 26px Calibri, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = startA + t * sweep;
    const major = i % 5 === 0;
    const r0 = major ? 168 : 182;
    const r1 = 208;
    ctx.strokeStyle = "#162024";
    ctx.lineWidth = major ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (major) {
      const val = i * 10;
      ctx.fillText(String(val), cx + Math.cos(a) * 134, cy + Math.sin(a) * 134);
    }
  }

  ctx.fillStyle = "#4d595e";
  ctx.font = "bold 28px Calibri, sans-serif";
  ctx.fillText("BAR", cx, cy + 72);
  ctx.font = "600 18px Calibri, sans-serif";
  ctx.fillText("CBG CASCADE", cx, cy + 104);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Adds a vertical steel ladder with safety cage hoops.
 */
export function addCagedLadder(
  x: number,
  y0: number,
  y1: number,
  z: number,
  yaw: number,
  parent: THREE.Object3D
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y0, z);
  g.rotation.y = yaw;
  parent.add(g);

  const h = y1 - y0;
  const railMat = getSafetyYellowMaterial();
  const darkMat = getDarkSteelMaterial();

  // Side rails
  for (const sx of [-0.24, 0.24]) {
    const rail = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, h, 8), railMat));
    rail.position.set(sx, h / 2, 0);
    g.add(rail);
  }

  // Rungs
  const rungGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8);
  rungGeo.rotateZ(PI / 2);
  for (let y = 0.35; y < h; y += 0.35) {
    const rung = shadow(new THREE.Mesh(rungGeo, darkMat));
    rung.position.set(0, y, 0);
    g.add(rung);
  }

  // Safety cage hoops starting above 2.1m
  const cageStart = Math.min(2.1, h * 0.35);
  const hoopGeo = new THREE.TorusGeometry(0.42, 0.02, 6, 18, PI * 1.35);
  hoopGeo.rotateX(PI / 2);
  for (let y = cageStart; y <= h + 0.1; y += 0.95) {
    const hoop = shadow(new THREE.Mesh(hoopGeo, railMat));
    hoop.position.set(0, y, 0.28);
    hoop.rotation.z = -PI * 0.175;
    g.add(hoop);
  }

  // Vertical cage straps
  for (const a of [-0.9, 0, 0.9]) {
    const strap = shadow(
      new THREE.Mesh(new THREE.BoxGeometry(0.025, h - cageStart + 0.2, 0.025), railMat)
    );
    strap.position.set(Math.sin(a) * 0.42, cageStart + (h - cageStart) / 2, 0.28 + Math.cos(a) * 0.42);
    g.add(strap);
  }

  return batchRigidFittings(g);
}

/**
 * Adds a steel grating catwalk platform with safety handrails.
 */
export function addCatwalkAndHandrails(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  parent: THREE.Object3D
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);

  const deck = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), getGratingMaterial()));
  g.add(deck);

  const railMat = getSafetyYellowMaterial();
  const postMat = getDarkSteelMaterial();
  const railH = 1.02;

  const corners: [number, number][] = [
    [-w / 2 + 0.04, -d / 2 + 0.04],
    [w / 2 - 0.04, -d / 2 + 0.04],
    [w / 2 - 0.04, d / 2 - 0.04],
    [-w / 2 + 0.04, d / 2 - 0.04],
  ];

  // Posts
  for (const [px, pz] of corners) {
    const post = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, railH, 8), postMat));
    post.position.set(px, railH / 2, pz);
    g.add(post);
  }

  // Top and mid perimeter rails
  for (const ry of [railH, railH * 0.52]) {
    for (const sz of [-d / 2 + 0.04, d / 2 - 0.04]) {
      const bar = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w - 0.08, 8), railMat));
      bar.rotation.z = PI / 2;
      bar.position.set(0, ry, sz);
      g.add(bar);
    }
    for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
      const bar = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, d - 0.08, 8), railMat));
      bar.rotation.x = PI / 2;
      bar.position.set(sx, ry, 0);
      g.add(bar);
    }
  }

  return batchRigidFittings(g);
}

/**
 * Adds a bolted circular inspection manway hatch to a tank or digester wall.
 */
export function addBoltedManway(
  x: number,
  y: number,
  z: number,
  yaw: number,
  parent: THREE.Object3D
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  parent.add(g);

  const steel = getBrushedSteelMaterial();
  const dark = getDarkSteelMaterial();

  const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 24), dark));
  neck.rotation.x = PI / 2;
  g.add(neck);

  const flange = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.06, 24), steel));
  flange.rotation.x = PI / 2;
  flange.position.z = 0.12;
  g.add(flange);

  const cover = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.05, 24), steel));
  cover.rotation.x = PI / 2;
  cover.position.z = 0.17;
  g.add(cover);

  // Bolts around perimeter
  const boltGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 6);
  boltGeo.rotateX(PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const b = new THREE.Mesh(boltGeo, dark);
    b.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.16);
    g.add(b);
  }

  // Davit hinge arm
  const hinge = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.12), dark));
  hinge.position.set(0.48, 0, 0.18);
  g.add(hinge);

  return batchRigidFittings(g);
}

/**
 * Adds an industrial flanged control valve with an animatable handwheel.
 */
export function addIndustrialValve(
  x: number,
  y: number,
  z: number,
  wheelColor: string,
  parent: THREE.Object3D
): { group: THREE.Group; handwheel: THREE.Group; indicator: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);

  const dark = getDarkSteelMaterial();
  const brass = getBrassMaterial();
  const wheelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(wheelColor),
    roughness: 0.32,
    metalness: 0.35,
  });

  // Valve body + flanges
  const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), dark));
  group.add(body);
  for (const sx of [-0.26, 0.26]) {
    const fl = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 16), dark));
    fl.rotation.z = PI / 2;
    fl.position.x = sx;
    group.add(fl);
  }

  // Bonnet & stem
  const bonnet = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.32, 12), dark));
  bonnet.position.y = 0.28;
  group.add(bonnet);

  const stem = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 10), brass));
  stem.position.y = 0.52;
  group.add(stem);

  // Handwheel (animatable)
  const handwheel = new THREE.Group();
  handwheel.position.y = 0.64;
  group.add(handwheel);

  const rim = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 24), wheelMat));
  rim.rotation.x = PI / 2;
  handwheel.add(rim);

  for (let i = 0; i < 3; i++) {
    const spoke = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 6), wheelMat));
    spoke.rotation.z = PI / 2;
    spoke.rotation.y = (i * PI) / 3;
    handwheel.add(spoke);
  }

  // Status beacon
  const indicator = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#c9372c"),
      emissive: new THREE.Color("#c9372c"),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  indicator.position.set(0, 0.82, 0);
  group.add(indicator);

  return { group, handwheel, indicator };
}

/**
 * Adds a realistic multi-stage finned CBG compressor skid with drive motor & intercoolers.
 */
export function addCompressorSkid(
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D
): { skid: THREE.Group; flywheel: THREE.Group } {
  const skid = new THREE.Group();
  skid.position.set(x, y, z);
  parent.add(skid);

  const steel = getBrushedSteelMaterial();
  const dark = getDarkSteelMaterial();
  const blueMotor = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#224c78"),
    roughness: 0.35,
    metalness: 0.65,
  });

  // Heavy I-beam skid base
  const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 2.1), dark));
  base.position.y = 0.11;
  skid.add(base);

  // Electric drive motor with cooling ribs
  const motor = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.35, 24), blueMotor));
  motor.rotation.z = PI / 2;
  motor.position.set(-0.95, 0.78, 0.35);
  skid.add(motor);

  for (let i = -5; i <= 5; i++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.03, 24), blueMotor);
    fin.rotation.z = PI / 2;
    fin.position.set(-0.95 + i * 0.1, 0.78, 0.35);
    skid.add(fin);
  }

  // Multi-stage compressor crankcase + finned cylinders
  const crankcase = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.95), dark));
  crankcase.position.set(0.75, 0.62, 0);
  skid.add(crankcase);

  for (const [cx, tilt] of [
    [0.5, -0.35],
    [1.0, 0.35],
  ] as [number, number][]) {
    const cylGroup = new THREE.Group();
    cylGroup.position.set(cx, 0.98, 0);
    cylGroup.rotation.x = tilt;
    skid.add(cylGroup);

    const barrel = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.68, 16), steel));
    barrel.position.y = 0.34;
    cylGroup.add(barrel);

    for (let f = 0; f < 6; f++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 16), dark);
      fin.position.y = 0.14 + f * 0.09;
      cylGroup.add(fin);
    }
  }

  // Acoustic / belt guard flywheel
  const flywheel = new THREE.Group();
  flywheel.position.set(-0.05, 0.78, 0.35);
  skid.add(flywheel);

  const wheel = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.14, 24), dark));
  wheel.rotation.z = PI / 2;
  flywheel.add(wheel);

  const spoke = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.96, 0.1), getSafetyYellowMaterial()));
  flywheel.add(spoke);

  // Intercooler stainless steel vessel
  const cooler = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.5, 18), steel));
  cooler.rotation.z = PI / 2;
  cooler.position.set(0.35, 0.56, -0.72);
  skid.add(cooler);

  return { skid, flywheel };
}

/**
 * Adds a realistic enclosed/elevated biogas safety flare stack with animated flame.
 */
export function addFlareStack(
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D
): { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);

  const steel = getBrushedSteelMaterial();
  const dark = getDarkSteelMaterial();

  // Concrete plinth
  const plinth = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.35, 16), dark));
  plinth.position.y = 0.175;
  group.add(plinth);

  // Main stack column
  const stack = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 8.2, 20), steel));
  stack.position.y = 4.25;
  group.add(stack);

  // Flame arrestor & wind shroud at top
  const shroud = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.1, 20, 1, true), dark));
  shroud.position.y = 8.45;
  group.add(shroud);

  // 3 structural guy-struts
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3;
    const strut = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 5.2, 8), dark));
    strut.position.set(Math.sin(a) * 0.55, 2.4, Math.cos(a) * 0.55);
    strut.rotation.z = Math.sin(a) * 0.18;
    strut.rotation.x = -Math.cos(a) * 0.18;
    group.add(strut);
  }

  // Animated pilot / flare flame
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.95, 12),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ff8c2b"),
      transparent: true,
      opacity: 0.88,
    })
  );
  flame.position.y = 9.05;
  group.add(flame);

  const light = new THREE.PointLight("#ff8c2b", 1.8, 12, 2);
  light.position.y = 9.2;
  group.add(light);

  return { group, flame, light };
}

/**
 * Adds a realistic tilted monocrystalline solar panel array on a building roof.
 */
export function addSolarRoofArray(
  x: number,
  y: number,
  z: number,
  cols: number,
  rows: number,
  parent: THREE.Object3D
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);

  const frameMat = getBrushedSteelMaterial();
  const cellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#0e2444"),
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  });

  const pw = 1.05;
  const pd = 0.72;
  const gap = 0.12;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const panel = new THREE.Group();
      panel.position.set(
        (c - (cols - 1) / 2) * (pw + gap),
        0.16,
        (r - (rows - 1) / 2) * (pd + gap)
      );
      panel.rotation.x = 0.24;
      g.add(panel);

      const frame = shadow(new THREE.Mesh(new THREE.BoxGeometry(pw, 0.04, pd), frameMat));
      panel.add(frame);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.06, 0.045, pd - 0.06), cellMat);
      glass.position.y = 0.005;
      panel.add(glass);
    }
  }

  return batchRigidFittings(g);
}

/**
 * Adds bolted flange rings along a process pipe's intermediate elbow points.
 */
export function addPipeFlanges(
  points: [number, number, number][],
  radius: number,
  parent: THREE.Object3D
) {
  const dark = getDarkSteelMaterial();
  const geo = new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.07, 14);
  for (let i = 1; i < points.length - 1; i++) {
    const pPrev = new THREE.Vector3(...points[i - 1]);
    const pCurr = new THREE.Vector3(...points[i]);
    const dir = pCurr.clone().sub(pPrev).normalize();
    const flange = shadow(new THREE.Mesh(geo, dark));
    flange.position.copy(pCurr).addScaledVector(dir, -0.22);
    flange.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    parent.add(flange);
  }
}
