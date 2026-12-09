"use client";

import { useInspectionCamera } from "./r3f/useInspectionCamera";
import { makeTireTreads } from "@/lib/threeKit";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  brandTex,
  clamp,
  isLiteDevice,
  lerp,
  readColors,
  ss,
} from "@/lib/threeKit";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { makeVehicle, useTourTractor } from "@/lib/tourModels";
import { makeTrolleyWheel } from "@/lib/tractorDetails";
import {
  createSuspensionState,
  stepVehiclePhysics,
} from "@/lib/vehiclePhysics";
import {
  batchRigidFittings,
  addBoltedManway,
  addCagedLadder,
  addCatwalkAndHandrails,
  addCompressorSkid,
  addFlareStack,
  addIndustrialValve,
  addPipeFlanges,
  addSolarRoofArray,
  createPressureGaugeDialTexture,
} from "@/lib/realisticModels";
import {
  animateEquipmentReveal3D,
  animateValve3D,
} from "@/lib/anime3d";
import { StudioEnvironment } from "./r3f/StudioEnvironment";
import { B } from "./plantTimeline";
import { createDischarge, MaterialDischarge } from "./r3f/MaterialDischarge";
import { screwFlight } from "@/lib/screwFlight";
import { bulkPileGeometry } from "@/lib/bulkPile";
import { strawSurface } from "@/lib/strawSurface";
import { napierClumpGeometry } from "@/lib/napierClump";
import { createMixerSupportGeometry } from "@/lib/plantMixerSupports";
import { BoundaryTrees } from "./r3f/BoundaryTrees";
import { SceneLabel } from "./r3f/SceneLabel";

const MUD_HOPPER_X = -28.6;
const overviewLabels: [string, [number, number, number]][] = [
  ["Feed lines", [-29, 4.5, 0]], ["Digester", [-10, 12, 0]], ["Upgrading", [8, 12.5, 0]],
  ["Control room", [19.2, 5.6, -4.6]], ["Compression", [20, 3.5, 3]],
  ["Raj refueling station", [50, 6.2, 7.4]], ["Manure", [-1, 5, 13]], ["Field", [0, 2.5, 26]],
];

// Attach optional vehicle detail after the plant itself can draw its first frame.
type VehicleSlot = { parent: THREE.Group; vehicle?: ReturnType<typeof makeVehicle>; scale: number };
function PlantTractors({
  slots,
  trailerParent,
}: {
  slots: VehicleSlot[];
  trailerParent: THREE.Group;
}) {
  const source = useTourTractor();
  const trailerGltf = useGLTF("/models/forage-trailer.glb");
  useEffect(() => {
    for (const slot of slots) {
      slot.vehicle = makeVehicle(source, slot.scale);
      slot.parent.add(slot.vehicle.model);
    }
    const trailerModel = trailerGltf.scene.clone(true);
    trailerModel.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    trailerParent.add(trailerModel);
    return () => {
      for (const slot of slots) {
        slot.vehicle?.model.removeFromParent();
        slot.vehicle = undefined;
      }
      trailerModel.removeFromParent();
    };
  }, [source, slots, trailerGltf, trailerParent]);
  return null;
}

export function PlantWorld({
  pSRef,
  digType,
  gasType,
  markerRefs,
  stage,
  inspecting,
}: {
  pSRef: React.MutableRefObject<number>;
  digType: "cstr" | "pfr";
  gasType: "ms" | "mb";
  markerRefs: React.RefObject<Map<string, HTMLButtonElement>>;
  stage: number;
  inspecting: boolean;
}) {
  const placeCamera = useInspectionCamera(inspecting);
  const rootGroupRef = useRef<THREE.Group>(null);
  const digRef = useRef(digType);
  const gasRef = useRef(gasType);
  const { camera, size } = useThree();
  useEffect(() => {
    const lens = camera as THREE.PerspectiveCamera;
    if (size.width > 860) lens.setViewOffset(size.width, size.height, -0.15 * size.width, 0, size.width, size.height);
    else lens.clearViewOffset();
    lens.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  const mud = useMemo(createDischarge, []);

  useEffect(() => {
    digRef.current = digType;
  }, [digType]);

  useEffect(() => {
    gasRef.current = gasType;
  }, [gasType]);

  const engine = useMemo(() => {
    const lite = isLiteDevice();
    const C = readColors();
    const PI = Math.PI;
    const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const WV = new THREE.Vector3();
    const root = new THREE.Group();
    const hsh = (a: number, b: number) => {
      const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5;
      return s - Math.floor(s);
    };

    const MAT: Record<string, THREE.MeshStandardMaterial> = {};
    const METAL = /^#(9aa5a8|7d8486|c9ced0|c3c7c0|9fb3ad)$/i;
    const mat = (c: string, op?: THREE.MeshStandardMaterialParameters) => {
      const k = c + (op ? JSON.stringify(op) : "");
      if (MAT[k]) return MAT[k];
      const cs = String(c).toLowerCase();
      const metal = METAL.test(cs);
      const ink = cs === String(C.ink).toLowerCase();
      return (MAT[k] = new THREE.MeshStandardMaterial(
        Object.assign(
          {
            color: new THREE.Color(c),
            roughness: metal ? 0.28 : ink ? 0.42 : 0.55,
            metalness: metal ? 0.82 : ink ? 0.35 : 0.08,
            envMapIntensity: metal ? 1.15 : 0.65,
          },
          op || {}
        )
      ));
    };

    const sh = <T extends THREE.Object3D>(m: T) => {
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const box = (
      w: number,
      h: number,
      d: number,
      c: string,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D,
      op?: THREE.MeshStandardMaterialParameters
    ) => {
      const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, op)));
      m.position.set(x, y, z);
      p.add(m);
      return m;
    };

    const cyl = (
      rt: number,
      rb: number,
      h: number,
      c: string,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D,
      op?: THREE.MeshStandardMaterialParameters | null,
      seg?: number
    ) => {
      const m = sh(
        new THREE.Mesh(
          new THREE.CylinderGeometry(
            rt,
            rb,
            h,
            Math.max(seg ?? (lite ? 16 : 40), Math.max(rt, rb) > 0.5 ? (lite ? 24 : 40) : 14)
          ),
          mat(c, op || undefined)
        )
      );
      m.position.set(x, y, z);
      p.add(m);
      return m;
    };

    const cone = (
      r: number,
      h: number,
      c: string,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D,
      seg?: number
    ) => {
      const m = sh(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 10), mat(c)));
      m.position.set(x, y + h / 2, z);
      p.add(m);
      return m;
    };

    const poly = (pts: [number, number, number][]) => {
      const P = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 1; i < pts.length; i++) {
        P.add(
          new THREE.LineCurve3(
            new THREE.Vector3(...pts[i - 1]),
            new THREE.Vector3(...pts[i])
          )
        );
      }
      return P;
    };

    const tube = (
      cv: THREE.Curve<THREE.Vector3>,
      r: number,
      c: string,
      p: THREE.Object3D,
      op?: THREE.MeshStandardMaterialParameters,
      n?: number
    ) => {
      const m = sh(
        new THREE.Mesh(
          new THREE.TubeGeometry(cv, n || (lite ? 72 : 120), r, lite ? 8 : 10, false),
          mat(c, op)
        )
      );
      p.add(m);
      return m;
    };

    // Raised flanges catch the sky reflections. The thinner bands identify the material inside.
    const processPipe = (path: THREE.Curve<THREE.Vector3>, radius: number, band: string, parent: THREE.Object3D) => {
      const steel = "#9aa5a8";
      tube(path, radius, steel, parent);
      const count = Math.max(1, Math.floor(path.getLength() / 3));
      const rings = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(radius * 1.3, radius * 1.3, radius * 0.48, 16),
        mat(steel), count
      );
      const bands = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, radius * 1.5, 16),
        mat(band), count
      );
      const pose = new THREE.Object3D();
      const axis = V3(0, 1, 0);
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        path.getPointAt(u, pose.position);
        const direction = path.getTangentAt(u);
        pose.quaternion.setFromUnitVectors(axis, direction);
        pose.updateMatrix();
        rings.setMatrixAt(i, pose.matrix);
        pose.position.addScaledVector(direction, radius * 1.25);
        pose.updateMatrix();
        bands.setMatrixAt(i, pose.matrix);
      }
      parent.add(rings, bands);
    };

    const plane = (
      w: number,
      d: number,
      c: string,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D
    ) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c));
      m.rotation.x = -PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      p.add(m);
      return m;
    };

    const tplane = (
      w: number,
      d: number,
      kind: "grass" | "concrete" | "asphalt" | "soil",
      rep: number,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D
    ) => {
      const pbr = createTerrainPBR(kind, rep);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(
            kind === "grass" ? 0.55 : 0.35,
            kind === "grass" ? 0.55 : 0.35
          ),
          roughnessMap: pbr.roughnessMap,
          roughness: kind === "asphalt" ? 0.85 : 0.94,
          metalness: 0,
        })
      );
      m.rotation.x = -PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      p.add(m);
      return m;
    };

    const wheels: { g: THREE.Group; r: number }[] = [];
    const wheel = (
      r: number,
      w: number,
      x: number,
      z: number,
      p: THREE.Object3D
    ) => {
      const q = new THREE.Group();
      q.position.set(x, r, z);
      p.add(q);
      const t = cyl(r, r, w, "#252528", 0, 0, 0, q, null, 20);
      t.rotation.x = PI / 2;
      const hb = cyl(r * 0.5, r * 0.5, w + 0.02, C.feed, 0, 0, 0, q, null, 10);
      hb.rotation.x = PI / 2;
      q.add(makeTireTreads(r, w));
      const obj = { g: q, r };
      wheels.push(obj);
      return obj;
    };

    const spin = (Wlist: { g: THREE.Group; r: number }[], dist: number) =>
      Wlist.forEach((w) => {
        w.g.rotation.z -= dist / w.r;
      });

    const board = (
      texObj: THREE.Texture,
      w: number,
      h: number,
      x: number,
      y: number,
      z: number,
      ry = 0,
      p: THREE.Object3D = root
    ) => {
      texObj.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: texObj, side: THREE.DoubleSide })
      );
      m.position.set(x, y, z);
      m.rotation.y = ry;
      p.add(m);
      return m;
    };

    /* Terrain & Site */
    tplane(420, 420, "grass", 70, 0, 0, 0, root);
    tplane(68, 28, "concrete", 10, -6, 0.01, 4, root);
    tplane(30, 3.2, "asphalt", 6, 40, 0.02, 12, root);
    tplane(3.2, 7, "asphalt", 2, 30.5, 0.02, 8.6, root);
    tplane(14, 3.2, "asphalt", 3, 25, 0.02, 4.6, root);

    const WC = "#e9e6de";
    for (const [x0, z0, x1, z1] of [
      [-42.5, -10, 28, -10],
      [-42.5, -10, -42.5, 18],
      [28, -10, 28, 2.6],
      [28, 6.4, 28, 10.2],
      [28, 13.8, 28, 18],
      [-42.5, 18, -10, 18],
      [-6, 18, 28, 18],
    ]) {
      const L = Math.hypot(x1 - x0, z1 - z0);
      box(
        x1 === x0 ? 0.3 : L,
        1.6,
        x1 === x0 ? L : 0.3,
        WC,
        (x0 + x1) / 2,
        0.8,
        (z0 + z1) / 2,
        root
      );
      box(
        x1 === x0 ? 0.36 : L,
        0.12,
        x1 === x0 ? L : 0.36,
        "#c9372c",
        (x0 + x1) / 2,
        1.62,
        (z0 + z1) / 2,
        root
      );
    }

    for (let x = -36; x <= 24; x += 12) {
      cyl(0.06, 0.06, 5, "#7d8486", x, 2.5, -9.6, root, null, 8);
      box(0.8, 0.12, 0.25, "#7d8486", x + 0.3, 5, -9.6, root);
    }

    const particles = (count: number, geometry: THREE.BufferGeometry, material: THREE.Material, parent = root) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.visible = false;
      // Positions change every frame. Path streams get a fixed bound covering their whole route.
      mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    };
    const DUST = (n: number, c: string, r = 0.2) => particles(n, new THREE.SphereGeometry(r, 8, 6), mat(c));
    const BITS = (n: number, c: string, w: number, h: number, d: number) =>
      sh(particles(n, new THREE.BoxGeometry(w, h, d), mat(c)));
    const pathSamples = new WeakMap<THREE.Curve<THREE.Vector3>, THREE.Vector3[]>();
    const particleMatrix = new THREE.Matrix4();
    const particlePoint = V3();
    const along = (
      mesh: THREE.InstancedMesh,
      curve: THREE.Curve<THREE.Vector3>,
      t: number,
      speed: number,
      on: boolean
    ) => {
      mesh.visible = on;
      if (!on) return;
      let samples = pathSamples.get(curve);
      if (!samples) {
        samples = curve.getSpacedPoints(128);
        pathSamples.set(curve, samples);
      }
      if (mesh.userData.path !== curve) {
        mesh.userData.path = curve;
        mesh.geometry.computeBoundingSphere();
        mesh.boundingSphere = new THREE.Sphere().setFromPoints(samples);
        mesh.boundingSphere.radius += mesh.geometry.boundingSphere!.radius;
        mesh.frustumCulled = true;
      }
      for (let i = 0; i < mesh.count; i++) {
        const position = THREE.MathUtils.euclideanModulo(i / mesh.count + t * speed, 1) * (samples.length - 1);
        const index = Math.min(Math.floor(position), samples.length - 2);
        particlePoint.lerpVectors(samples[index], samples[index + 1], position - index);
        mesh.setMatrixAt(i, particleMatrix.makeTranslation(particlePoint));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    const belt = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      z: number,
      w: number
    ) => {
      const L = Math.hypot(x1 - x0, y1 - y0);
      const b = box(L, 0.12, w, C.ink, (x0 + x1) / 2, (y0 + y1) / 2, z, root);
      b.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      // Galvanised stringers, spaced carrying idlers and the head drive.
      for (const side of [-1,1]) box(L,0.13,0.055,"#9aa5a8",0,-0.11,side*(w/2+0.035),b);
      const rollers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11,0.11,w+0.08,12),
        mat("#7d8486"),Math.max(3,Math.ceil(L/0.55)));
      const rollerPose = new THREE.Object3D();
      rollerPose.rotation.x = PI/2;
      for (let j=0; j<rollers.count; j++) {
        rollerPose.position.set(-L/2+j*L/(rollers.count-1),-0.12,0);
        rollerPose.updateMatrix();
        rollers.setMatrixAt(j,rollerPose.matrix);
      }
      b.add(rollers);
      box(0.32,0.28,0.2,"#476373",L/2-0.15,-0.09,w/2+0.16,b);
      box(0.1, y0, 0.1, C.ink, x0 + 0.15, y0 / 2, z, root);
      box(0.1, y1, 0.1, C.ink, x1 - 0.15, y1 / 2, z, root);
      return poly([
        [x0, y0 + 0.14, z],
        [x1, y1 + 0.14, z],
      ]);
    };

    /* 0 Feed Lines */
    const TX = -23.4,
      TZ = [-6, 0, 6],
      TR = 1.6,
      TH = 2.6,
      FC = ["#4e3521", "#4f8426", "#d1a843"];
    const MS = "#4a5a63",
      HRC = "#e0b000";

    const mixerSupports = new Map<string, THREE.Matrix4[]>();
    const supportPose = new THREE.Object3D();
    const mixerSupport = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => {
      supportPose.scale.set(w, h, d);
      supportPose.position.set(x, y, z);
      supportPose.updateMatrix();
      let instances = mixerSupports.get(color);
      if (!instances) mixerSupports.set(color, instances = []);
      instances.push(supportPose.matrix.clone());
    };

    function mixTank(
      x: number,
      z: number,
      R: number,
      H: number,
      fc: string,
      cut: number
    ) {
      const w = 1.9,
        ts = cut + w / 2,
        tl = PI * 2 - w;
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, H, 40, 1, true, ts, tl),
        mat(C.card, { side: THREE.DoubleSide })
      );
      wall.position.set(x, H / 2, z);
      wall.castShadow = wall.receiveShadow = true;
      root.add(wall);
      for (const yy of [H, 0.12]) {
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(R + 0.02, 0.06, 6, 40, tl),
          mat(C.ink)
        );
        rim.rotation.x = PI / 2;
        rim.rotation.z = PI / 2 - ts - tl;
        rim.position.set(x, yy, z);
        root.add(rim);
      }
      for (const a of [ts, ts + tl])
        box(0.07, H, 0.07, C.ink, x + R * Math.sin(a), H / 2, z + R * Math.cos(a), root);
      cyl(
        R,
        R,
        0.1,
        new THREE.Color(fc).lerp(new THREE.Color(C.ink), 0.4).getStyle(),
        x,
        0.05,
        z,
        root,
        null,
        36
      );
      const sc = new THREE.Color(fc)
        .lerp(new THREE.Color(C.soil), 0.3)
        .getStyle();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.05, R - 0.05, H - 0.55, 36),
        mat(sc, { transparent: true, opacity: 0.34, depthWrite: false })
      );
      body.position.set(x, (H - 0.55) / 2 + 0.1, z);
      root.add(body);
      const top = new THREE.Mesh(
        new THREE.CircleGeometry(R - 0.05, 36),
        mat(sc, { transparent: true, opacity: 0.72, depthWrite: false })
      );
      top.rotation.x = -PI / 2;
      top.position.set(x, H - 0.44, z);
      root.add(top);

      const fy = H + 0.8,
        bz = R + 0.3;
      for (const dx of [-0.6, 0.6])
        for (const dz of [-bz, bz])
          mixerSupport(0.16, fy, 0.16, MS, x + dx, fy / 2, z + dz);
      for (const dx of [-0.6, 0.6])
        mixerSupport(0.14, 0.2, bz * 2 + 0.2, MS, x + dx, fy + 0.1, z);
      for (const dz of [-bz, bz])
        mixerSupport(1.36, 0.18, 0.14, MS, x, fy + 0.1, z + dz);
      mixerSupport(1.36, 0.05, 1.5, "#6d7a80", x, fy + 0.22, z);
      for (const dx of [-0.66, 0.66])
        for (const dz of [-0.72, 0.72])
          mixerSupport(0.04, 0.75, 0.04, HRC, x + dx, fy + 0.6, z + dz);
      for (const dz of [-0.72, 0.72])
        mixerSupport(1.36, 0.04, 0.04, HRC, x, fy + 0.96, z + dz);
      for (const dx of [-0.66, 0.66])
        mixerSupport(0.04, 0.04, 1.48, HRC, x + dx, fy + 0.96, z);
      mixerSupport(0.5, 0.4, 0.5, C.ink, x, fy + 0.45, z);
      cyl(0.2, 0.2, 0.6, "#2f6f8f", x, fy + 0.95, z, root, null, 16);
      cyl(0.22, 0.22, 0.08, C.ink, x, fy + 1.27, z, root, null, 16);

      const sw = new THREE.Group();
      sw.position.set(x, 0, z);
      root.add(sw);
      cyl(0.05, 0.05, fy + 0.2 - 0.3, "#9aa5a8", 0, (fy + 0.5) / 2, 0, sw, null, 8);
      for (const hy of [0.6, H * 0.55]) {
        cyl(0.1, 0.1, 0.14, C.ink, 0, hy, 0, sw, null, 10);
        for (let k = 0; k < 3; k++) {
          const bl = new THREE.Group();
          bl.rotation.y = (k * PI * 2) / 3;
          bl.position.y = hy;
          sw.add(bl);
          const b = box(R * 0.5, 0.05, 0.2, "#c9d3d1", R * 0.3, 0, 0, bl);
          b.rotation.x = 0.55;
        }
      }
      return sw;
    }

    const CUT = -0.3;
    const TANKS = TZ.map((z, i) => {
      const sw = mixTank(TX, z, TR, TH, FC[i], CUT);
      cyl(0.26, 0.26, 0.36, C.methane, -21.5, 0.45, z, root, null, 12).rotation.x =
        PI / 2;
      return { z, sw };
    });

    const FTX = -19.4,
      FTR = 1.8,
      FTH = 3.1;
    const ftSw = mixTank(FTX, 0, FTR, FTH, C.soil, CUT);
    const supportGeometry = createMixerSupportGeometry();
    for (const [color, matrices] of mixerSupports) {
      const supports = sh(new THREE.InstancedMesh(supportGeometry, mat(color), matrices.length));
      supports.name = "Mixer platform supports";
      matrices.forEach((matrix, i) => supports.setMatrixAt(i, matrix));
      supports.computeBoundingSphere();
      root.add(supports);
    }
    const FP = TZ.map((z) =>
      z === 0
        ? poly([
            [TX + TR, 0.45, 0],
            [FTX - FTR, 0.45, 0],
          ])
        : poly([
            [TX + TR, 0.45, z],
            [-21.5, 0.45, z],
            [-21.5, 0.45, z > 0 ? 0.5 : -0.5],
            [FTX - FTR + 0.05, 0.45, z > 0 ? 0.5 : -0.5],
          ])
    );
    FP.forEach((c) => processPipe(c, 0.13, C.feed, root));
    const fpD = FP.map(() => DUST(7, C.feed, 0.17));
    const FTO = poly([
      [FTX + FTR, 0.45, 0],
      [-17.05, 0.45, 0],
    ]);
    processPipe(FTO, 0.16, C.feed, root);
    const ftD = DUST(5, C.feed, 0.2);

    /* Line 1: Press mud */
    const pressMud = sh(new THREE.Mesh(bulkPileGeometry(2.0,1.5,1.9),
      new THREE.MeshStandardMaterial({...createTerrainPBR("soil",1.5),color:"#a7886a",vertexColors:true,roughness:0.88})));
    pressMud.position.set(-38.4,0,-6);
    root.add(pressMud);
    cone(1.2, 0.9, "#5d4129", -37.6, 0, -4.4, root, 9);
    cone(1.0, 0.7, "#5d4129", -37.8, 0, -7.8, root, 9);
    const PHX = MUD_HOPPER_X;
    const hopper = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.22,0.48,1,4,1,true),
      mat("#9aa5a8",{side:THREE.DoubleSide})));
    hopper.position.set(PHX,2.1,-6);
    hopper.rotation.y = PI/4;
    root.add(hopper);
    for (const [dx, dz] of [
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ])
      box(0.1, 1.6, 0.1, C.ink, PHX + dx, 0.8, -6 + dz, root);
    const SF = poly([
      [PHX, 1.35, -6],
      [-26.6, 1.35, -6],
    ]);
    tube(SF, 0.3, C.card, root, { transparent: true, opacity: 0.5 }, 20);
    const auger = new THREE.Mesh(screwFlight(1.98,0.25,4.5),mat("#7d8486",{side:THREE.DoubleSide}));
    auger.position.set(PHX,1.35,-6);
    root.add(auger);
    cyl(0.068,0.068,2,"#9aa5a8",PHX+1,1.35,-6,root).rotation.z = PI/2;
    box(0.5, 0.5, 0.5, C.ink, PHX, 1.35, -6.75, root);
    const sfBits = BITS(6, FC[0], 0.18, 0.14, 0.18);
    const B0 = belt(-26.5, 1.0, -24.0, 2.95, -6, 0.8);
    const b0Bits = BITS(10, FC[0], 0.22, 0.14, 0.22);

    const LD = { g: new THREE.Group() };
    const loaderSlot: VehicleSlot = { parent: LD.g, scale: 0.78 };
    root.add(LD.g);
    const arm = new THREE.Group();
    arm.position.set(-0.3, 1.7, 0);
    LD.g.add(arm);
    box(3.0, 0.12, 0.12, C.ink, 1.5, 0, 0.56, arm);
    box(3.0, 0.12, 0.12, C.ink, 1.5, 0, -0.56, arm);
    box(0.12, 0.12, 1.2, C.ink, 2.2, 0, 0, arm);
    const bk = new THREE.Group();
    bk.position.set(3.0, 0, 0);
    arm.add(bk);
    box(0.08, 0.6, 1.5, C.ink, 0, 0, 0, bk);
    box(0.7, 0.08, 1.5, C.muted, 0.35, -0.28, 0, bk);
    const bkL = box(0.55, 0.32, 1.3, FC[0], 0.33, -0.1, 0, bk);
    const rams = [-0.49,0.49].map(z => {
      const pivot = new THREE.Group();
      pivot.position.set(-0.25,1.05,z);
      LD.g.add(pivot);
      cyl(0.084,0.084,0.77,"#4d626a",0,0.38,0,pivot);
      const rod = cyl(0.045,0.045,1,"#c9ced0",0,0,0,pivot);
      return {pivot,rod};
    });

    function loader(q: number): [number, number, number, number, boolean] {
      const A = -34.0,
        Bx = -31.0,
        M = -32.3;
      if (q < 0.15) {
        const u = q / 0.15;
        return [A, PI, lerp(-0.47, -0.15, u), lerp(-0.2, 0.35, u), u > 0.35];
      }
      if (q < 0.3) {
        const u = ss((q - 0.15) / 0.15);
        return [lerp(A, M, u), lerp(PI, 2 * PI, u), -0.15, 0.35, true];
      }
      if (q < 0.45) {
        const u = ss((q - 0.3) / 0.15);
        return [lerp(M, Bx, u), 2 * PI, lerp(-0.15, 0.6, u), 0.35, true];
      }
      if (q < 0.6) {
        const u = (q - 0.45) / 0.15;
        return [
          Bx,
          2 * PI,
          0.6,
          lerp(0.35, -1.6, ss(clamp(u * 1.8))),
          u < 0.35,
        ];
      }
      if (q < 0.75) {
        const u = ss((q - 0.6) / 0.15);
        return [
          lerp(Bx, M, u),
          lerp(2 * PI, PI, u),
          lerp(0.6, -0.15, u),
          lerp(-1.6, 0, u),
          false,
        ];
      }
      const u = ss((q - 0.75) / 0.25);
      return [lerp(M, A, u), PI, lerp(-0.15, -0.47, u), lerp(0, -0.2, u), false];
    }
    let ldLast: number | null = null;

    /* Line 2: Napier */
    for (let i = 0; i < 16; i++) {
      const b = box(
        2.6,
        0.13,
        0.13,
        i % 3 ? "#4f7f26" : "#6f9e3a",
        -36.2 + (hsh(i, 1) - 0.5) * 0.5,
        0.08 + Math.floor(i / 5) * 0.14,
        (hsh(i, 2) - 0.5) * 1.3,
        root
      );
      b.rotation.y = (hsh(i, 3) - 0.5) * 0.4;
    }
    const B1 = belt(-34.6, 0.55, -30.7, 2.25, 0, 0.8);
    box(1.6, 1.5, 1.5, C.methane, -29.6, 0.75, 0, root);
    cyl(1.0, 0.45, 0.8, C.card, -29.6, 1.9, 0, root, null, 4).rotation.y =
      PI / 4;
    const rot = new THREE.Group();
    rot.position.set(-29.6, 0.85, 0.8);
    root.add(rot);
    cyl(0.5, 0.5, 0.1, C.ink, 0, 0, 0, rot, null, 16).rotation.x = PI / 2;
    box(0.9, 0.1, 0.12, C.feed, 0, 0, 0.06, rot);
    const B2 = belt(-28.7, 0.55, -24.0, 2.95, 0, 0.7);
    const stalks = BITS(5, "#4f7f26", 1.0, 0.1, 0.1);
    const chop = BITS(14, "#6f9e3a", 0.16, 0.12, 0.16);

    // Belt-driven cutter housing, inspection cover and finned electric motor.
    function cutterDrive(x: number, z: number, width: number) {
      for (const side of [-1,1]) {
        box(1.96,0.12,0.14,"#4d565a",x,0.08,z+side*width/2,root);
        for (const end of [-1,1]) {
          box(0.23,0.05,0.26,"#9aa5a8",x+end*0.86,0.03,z+side*width/2,root);
        }
      }
      const front = z+width/2;
      const access = box(1.34,0.44,0.05,"#65787d",x,0.31,front+0.045,root);
      for (const end of [-1,1]) for (const edge of [-1,1]) {
        cyl(0.036,0.036,0.04,"#c9ced0",end*0.59,edge*0.15,0.035,access,null,6).rotation.x=PI/2;
      }
      const motorZ=z-width/2-0.38;
      box(0.62,0.67,0.48,"#546066",x,0.34,motorZ,root);
      cyl(0.27,0.27,0.86,"#46616b",x,0.91,motorZ,root).rotation.x=PI/2;
      for (let j=0;j<7;j++) {
        cyl(0.295,0.295,0.026,"#728589",x,0.91,motorZ-0.29+j*0.09,root).rotation.x=PI/2;
      }
      box(0.23,0.13,0.29,"#788b8d",x,1.21,motorZ,root);
    }
    cutterDrive(-29.6,0,1.5);

    /* Line 3: Paddy straw */
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 3 - l; i++)
        for (let j = 0; j < 2; j++) {
          const bale = box(
            0.6,
            0.55,
            1.1,
            (i + j + l) % 2 ? "#c39a36" : "#d1a843",
            -36.6 + (j - 0.5) * 0.65,
            0.28 + l * 0.56,
            6 + (i - (2 - l) / 2) * 1.15,
            root
          );
          bale.material = mat("#dfcba5");
          bale.material.map = strawSurface();
          bale.material.bumpMap = bale.material.map;
          bale.material.bumpScale = 0.018;
        }
    const B3 = belt(-35.0, 0.55, -33.1, 1.5, 6, 1.0);
    box(1.6, 1.6, 1.4, C.feed, -32.2, 0.8, 6, root);
    cutterDrive(-32.2,6,1.4);
    const drum = new THREE.Group();
    drum.position.set(-32.2, 1.0, 6.75);
    root.add(drum);
    cyl(0.45, 0.45, 0.1, C.ink, 0, 0, 0, drum, null, 10).rotation.x = PI / 2;
    box(0.8, 0.1, 0.12, C.card, 0, 0, 0.06, drum);
    const B4 = belt(-31.3, 0.5, -30.1, 1.9, 6, 0.6);
    cyl(0.7, 0.7, 2.0, C.card, -29.3, 1.0, 6, root, null, 18);
    cone(0.7, 0.6, C.card, -29.3, 2.0, 6, root, 18);
    const B5 = belt(-28.6, 0.55, -24.0, 2.95, 6, 0.7);
    const bales = BITS(3, "#dfcba5", 0.55, 0.35, 0.45);
    const straw = BITS(10, "#e0c060", 0.3, 0.05, 0.05);
    const meal = BITS(14, "#c9a446", 0.12, 0.1, 0.12);
    const RD = poly([
      [-17.6, 0.3, 8.6],
      [-21.0, 0.3, 8.6],
      [-21.0, 3.05, 8.6],
      [-21.6, 3.05, 6.8],
    ]);
    tube(RD, 0.1, C.soil, root);
    const rdD = DUST(
      6,
      new THREE.Color(C.soil).lerp(new THREE.Color(C.methane), 0.3).getStyle(),
      0.13
    );

    /* 1 Digester: CSTR + PFR */
    const DX = -10,
      DR = 7,
      DH = 6,
      SH = 4.4,
      TS = (55 * PI) / 180,
      TL = PI * 2 - 2 * TS;
    const dg = new THREE.Group();
    dg.position.set(DX, 0, 0);
    root.add(dg);
    const shellSteel = "#4c9a5c",
      YEL = "#e3b21c";

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(DR, DR, DH, 96, 1, true, TS, TL),
      (() => {
        const c = document.createElement("canvas");
        c.width = 1024;
        c.height = 64;
        const x = c.getContext("2d")!;
        x.fillStyle = "#808080";
        x.fillRect(0, 0, 1024, 64);
        for (let i = 0; i < 1024; i += 16) {
          x.fillStyle = "#b4b4b4";
          x.fillRect(i, 0, 3, 64);
          x.fillStyle = "#5a5a5a";
          x.fillRect(i + 3, 0, 2, 64);
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = THREE.RepeatWrapping;
        t.repeat.set(3, 1);
        return new THREE.MeshStandardMaterial({
          color: new THREE.Color(shellSteel),
          bumpMap: t,
          bumpScale: 0.035,
          roughness: 0.38,
          metalness: 0.72,
          side: THREE.DoubleSide,
        });
      })()
    );
    wall.position.y = DH / 2;
    wall.castShadow = wall.receiveShadow = true;
    dg.add(wall);
    // Stiffening rings and bolted shell seams follow the open cutaway.
    const shellMetal = mat("#9aa5a8");
    for (const height of [0.16, DH / 2, DH - 0.12]) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(DR + 0.04, DR + 0.04, 0.10, 96, 1, true, TS, TL),
        shellMetal
      );
      ring.position.y = height;
      dg.add(ring);
    }
    const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 4), shellMetal, 96);
    const boltPose = new THREE.Matrix4();
    for (let i = 0; i < bolts.count; i++) {
      const angle = TS + TL * ((i % 32) / 31);
      boltPose.makeTranslation((DR + 0.06) * Math.sin(angle), [0.16, DH / 2, DH - 0.12][Math.floor(i / 32)], (DR + 0.06) * Math.cos(angle));
      bolts.setMatrixAt(i, boltPose);
    }
    dg.add(bolts);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(DR + 0.05, 0.05, 6, 64, TL), mat(YEL));
    rail.rotation.set(-PI / 2, 0, TS - PI / 2);
    rail.position.y = DH + 0.9;
    dg.add(rail);
    const uprights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), mat(YEL), 31);
    for (let i = 0; i < uprights.count; i++) {
      const angle = TS + TL * i / (uprights.count - 1);
      uprights.setMatrixAt(i, boltPose.makeTranslation((DR + 0.05) * Math.sin(angle), DH + 0.45, (DR + 0.05) * Math.cos(angle)));
    }
    dg.add(uprights);
    for (const th of [TS, TS + TL]) {
      const e = box(
        0.35,
        DH + 0.05,
        0.5,
        C.ink,
        DR * Math.sin(th),
        DH / 2,
        DR * Math.cos(th),
        dg
      );
      e.rotation.y = th;
    }
    {
      const bt = brandTex("RAJ MUDX CSTR DIGESTER", null, { w: 2048, h: 256 });
      bt.colorSpace = THREE.SRGBColorSpace;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(
          DR + 0.05,
          DR + 0.05,
          1.2,
          40,
          1,
          true,
          TS + 0.1,
          1.2
        ),
        new THREE.MeshBasicMaterial({ map: bt })
      );
      band.position.y = 3.3;
      dg.add(band);
    }
    const flr = new THREE.Mesh(new THREE.CircleGeometry(DR, 48), mat(C.line));
    flr.rotation.x = -PI / 2;
    flr.position.y = 0.03;
    dg.add(flr);

    const slM = mat(C.soil, {
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const slurry = new THREE.Mesh(
      new THREE.CylinderGeometry(DR - 0.12, DR - 0.12, SH, 64, 1, false, TS, TL),
      slM
    );
    slurry.position.y = SH / 2;
    dg.add(slurry);
    for (const angle of [TS, TS + TL]) {
      const face = new THREE.PlaneGeometry(DR - 0.12, SH);
      face.translate((DR - 0.12) / 2, 0, 0);
      const slice = new THREE.Mesh(face, slM);
      slice.rotation.y = angle - PI / 2;
      slice.position.y = SH / 2;
      dg.add(slice);
    }

    const DC0 = new THREE.Color("#e6ece9"),
      DC1 = new THREE.Color("#bfe0ef");
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(DR + 0.1, 64, 16, TS + PI / 2, TL, 0, PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: DC0.clone(),
        transparent: true,
        opacity: 0.93,
        metalness: 0.65,
        side: THREE.DoubleSide,
        roughness: 0.4,
        clearcoat: 0.5,
      })
    );
    dome.position.y = DH;
    dome.castShadow = true;
    dg.add(dome);

    cyl(0.2, 0.2, 3.0, "#7d8486", 0, DH + 1.5, 0, dg, null, 12);
    cyl(1.0, 1.0, 0.16, "#7d8486", 0, 9.0, 0, dg, null, 20);
    for (const x of [-0.8, 0.8]) box(0.12, 1.9, 0.12, "#d0682a", x, 10, 0, dg);
    box(1.8, 0.14, 0.3, "#d0682a", 0, 10.95, 0, dg);
    box(0.7, 0.5, 0.7, "#2f4f8f", 0, 9.35, 0, dg);
    cyl(0.32, 0.32, 0.9, "#2f5fb3", 0, 10.05, 0, dg, null, 18);
    // Realistic industrial details: caged access ladder, roof catwalk & bolted manways
    addCagedLadder(0, 0, DH + 0.2, -(DR + 0.32), PI, dg);
    addCatwalkAndHandrails(0, DH + 0.35, -2.4, 3.2, 2.2, dg);
    addBoltedManway(DR * Math.sin(TS + 0.55), 1.4, DR * Math.cos(TS + 0.55), TS + 0.55, dg);
    addBoltedManway(DR * Math.sin(TS + TL - 0.55), 1.4, DR * Math.cos(TS + TL - 0.55), TS + TL - 0.55, dg);

    const MX = [75, 140, 220, 285].map((d) => {
      const th = (d * PI) / 180,
        r = 5.3;
      const g = new THREE.Group();
      g.position.set(r * Math.sin(th), 0, r * Math.cos(th));
      g.rotation.y = th;
      dg.add(g);
      cyl(0.09, 0.09, 6.5, C.ink, 0, 4.15, 0, g, null, 8);
      box(0.5, 0.45, 0.5, C.ink, 0, 7.6, 0, g);
      const pod = cyl(0.34, 0.34, 1.1, C.feed, 0, 0.85, -1.05, g, null, 14);
      pod.rotation.z = PI / 2;
      const pr = new THREE.Group();
      pr.position.set(0.66, 0.85, -1.05);
      g.add(pr);
      for (let b = 0; b < 3; b++) {
        const bl = box(0.05, 0.62, 0.2, C.ink, 0, 0, 0, pr);
        bl.position.set(0, Math.cos(b * 2.09) * 0.3, Math.sin(b * 2.09) * 0.3);
        bl.rotation.x = b * 2.09;
      }
      return pr;
    });

    cyl(0.13, 0.13, 8.4, C.ink, 0, 4.8, 0, dg, null, 10);
    const AG = [1.2, 3.1].map((y) => {
      const g = new THREE.Group();
      g.position.y = y;
      dg.add(g);
      for (let k = 0; k < 3; k++) {
        const b = box(1.5, 0.07, 0.45, C.feed, 0.8, 0, 0, g);
        const q = new THREE.Group();
        q.rotation.y = k * 2.094;
        g.add(q);
        q.add(b);
        b.rotation.x = 0.35;
      }
      return g;
    });

    const bubbles = particles(50, new THREE.SphereGeometry(0.09, 6, 5), mat(C.card, { transparent: true, opacity: 0.85 }), dg);
    const BUB = Array.from({ length: bubbles.count }, () => {
      const th = TS + 0.12 + Math.random() * (TL - 0.24),
        rr = Math.sqrt(Math.random()) * (DR - 0.6);
      return {
        x: rr * Math.sin(th),
        z: rr * Math.cos(th),
        o: Math.random(),
        s: 0.25 + Math.random() * 0.3,
      };
    });

    /* PFR Option: plug flow digester for dry digestion, shown in place of the CSTR when selected.
       Rectangular insulated steel tank in a portal frame with a flat canopy roof, four transverse
       paddle agitators driven from outside, feed screw at the feed end, pumps at the outlet end. */
    const PF = new THREE.Group();
    PF.position.set(DX, 0, 0);
    PF.visible = false;
    root.add(PF);
    const PFL = 14.2,
      PFW = 5.6,
      PFH = 4.6,
      PFS = 3.0,
      PFY = 2.4,
      PFX = [-4.9, -1.7, 1.7, 4.9];
    {
      const PNL = "#e4e7e4", FRM = "#cfd5d3", CAN = "#4f5559";
      // Slab stops at the feed wall so it never runs under the feed tank; it extends past the outlet pumps.
      box(PFL + 3.2, 0.3, PFW + 2.2, "#9aa29e", 1.2, 0.15, 0, PF);
      box(PFL, PFH, 0.3, PNL, 0, PFH / 2 + 0.3, -PFW / 2, PF);
      for (const sx of [-1, 1]) box(0.3, PFH, PFW, PNL, (sx * PFL) / 2, PFH / 2 + 0.3, 0, PF);
      box(PFL, 0.25, PFW, PNL, 0, PFH + 0.42, 0, PF);
      // Cutaway front so the plug of material and the paddles stay visible
      const fw = new THREE.Mesh(
        new THREE.BoxGeometry(PFL, PFH, 0.1),
        mat("#d9e6ea", { transparent: true, opacity: 0.26, depthWrite: false })
      );
      fw.position.set(0, PFH / 2 + 0.3, PFW / 2);
      PF.add(fw);
      for (let k = 1; k < 4; k++) box(PFL, 0.06, 0.14, FRM, 0, 0.3 + (k * PFH) / 4, PFW / 2 + 0.05, PF);
      // Portal frame columns front and back, canopy roof and braced roof trusses
      const CH = PFH + 1.7;
      for (let k = 0; k <= 8; k++) {
        const x = -PFL / 2 + (k * PFL) / 8;
        for (const sz of [-1, 1]) box(0.22, CH, 0.22, FRM, x, CH / 2 + 0.3, sz * (PFW / 2 + 0.25), PF);
      }
      box(PFL + 1.8, 0.14, PFW + 1.6, CAN, 0, CH + 0.38, 0, PF);
      for (let k = 0; k < 12; k++) box(0.05, 0.06, PFW + 1.6, "#3b4044", -PFL / 2 - 0.8 + (k * (PFL + 1.8)) / 11, CH + 0.48, 0, PF);
      const braceL = Math.hypot(PFL / 4, CH - PFH - 0.5), braceA = Math.atan2(CH - PFH - 0.5, PFL / 4);
      for (const sz of [-1, 1]) {
        box(PFL, 0.14, 0.14, FRM, 0, PFH + 0.75, sz * (PFW / 2 + 0.25), PF);
        box(PFL, 0.14, 0.14, FRM, 0, CH + 0.25, sz * (PFW / 2 + 0.25), PF);
        for (const bx of [(-PFL * 3) / 8, -PFL / 8, PFL / 8, (PFL * 3) / 8]) {
          for (const sg of [-1, 1]) {
            box(braceL, 0.07, 0.07, FRM, bx, (PFH + 0.75 + CH + 0.25) / 2, sz * (PFW / 2 + 0.25), PF).rotation.z = sg * braceA;
          }
        }
      }
      // Paddle drives on the front face, serviced from outside the tank
      PFX.forEach((x) => {
        box(0.7, 0.7, 0.6, "#2f4f8f", x, PFY + 0.3, PFW / 2 + 0.45, PF);
        cyl(0.25, 0.25, 0.5, "#8d989c", x, PFY + 0.3, PFW / 2 + 0.95, PF, { flatShading: false }, 14).rotation.x = PI / 2;
        box(0.5, 0.5, 0.3, "#8d989c", x, PFY + 0.3, -PFW / 2 - 0.3, PF);
        box(0.9, 0.08, 0.9, C.ink, x, PFY - 0.15, PFW / 2 + 0.5, PF);
      });
      // Feed end: stair tower, feed hopper and inclined feed screw. It stands behind the feed end
      // (clear of the feed tank and its inlet pipe) and the screw enters the back corner of the end wall.
      const TX = -PFL / 2 - 2.5, TZ = -4.4, TH = PFH + 0.9;
      for (const dx of [-1, 1]) for (const dz of [-1.2, 1.2]) box(0.14, TH, 0.14, FRM, TX + dx, TH / 2 + 0.3, TZ + dz, PF);
      box(2.4, 0.12, 2.8, C.ink, TX, TH + 0.3, TZ, PF);
      for (const dz of [-1.3, 1.3]) box(2.4, 0.06, 0.06, C.ink, TX, TH + 1.2, TZ + dz, PF);
      {
        const L = Math.hypot(2.3, TH);
        box(L, 0.08, 0.8, C.ink, TX - 0.1, (TH + 0.3) / 2 + 0.2, TZ - 1.75, PF).rotation.z = Math.atan2(TH, 2.3);
      }
      const hop = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.35, 1.3, 4, 1, true), mat("#9aa5a8", { side: THREE.DoubleSide })));
      hop.rotation.y = PI / 4;
      hop.position.set(TX, TH + 1.15, TZ);
      PF.add(hop);
      {
        const from = V3(TX + 0.5, TH + 0.5, TZ + 0.7), to = V3(-PFL / 2 + 0.2, PFH - 0.4, -1.4);
        const dir = to.clone().sub(from);
        const screw = cyl(0.28, 0.28, dir.length(), "#b7bfc2", 0, 0, 0, PF, { flatShading: false }, 16);
        screw.position.copy(from).addScaledVector(dir, 0.5);
        screw.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
      }
      // Outlet end: digestate discharge pumps
      box(2.2, 0.2, 2.2, C.ink, PFL / 2 + 1.5, 0.4, 1.2, PF);
      for (const dz of [0.6, 1.8]) cyl(0.32, 0.32, 0.6, "#2f5fb3", PFL / 2 + 1.5, 0.82, dz, PF, { flatShading: false }, 16).rotation.z = PI / 2;
      box(0.9, 0.9, 0.9, "#8d989c", PFL / 2 + 0.75, 0.75, -1.0, PF);
      // Biogas off-take from the roof
      cyl(0.16, 0.16, 1.4, "#b7bfc2", PFL / 2 - 1.2, PFH + 1.1, -1.4, PF, { flatShading: false }, 12);
      const slPfr = new THREE.Mesh(
        new THREE.BoxGeometry(PFL - 0.4, PFS, PFW - 0.5),
        mat(C.soil, { transparent: true, opacity: 0.62, depthWrite: false })
      );
      slPfr.position.set(0, PFS / 2 + 0.35, 0);
      PF.add(slPfr);
      // The tank, frame, canopy, feed end and pumps never move: merge them per material so
      // ~110 separate draw calls become a handful. Same geometry, colours and shadows.
      const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
      for (const child of [...PF.children]) {
        if (!(child instanceof THREE.Mesh) || Array.isArray(child.material) || child.material.transparent) continue;
        child.updateMatrix();
        const geometry = (child.geometry as THREE.BufferGeometry).clone().applyMatrix4(child.matrix);
        const list = groups.get(child.material) ?? [];
        list.push(geometry);
        groups.set(child.material, list);
        PF.remove(child);
        (child.geometry as THREE.BufferGeometry).dispose();
      }
      for (const [material, geometries] of groups) {
        const merged = mergeGeometries(geometries, false);
        geometries.forEach((g) => g.dispose());
        if (merged) PF.add(sh(new THREE.Mesh(merged, material)));
      }
    }
    // Digestate recirculation (<2%) from the outlet back to the feed end, under the tank front
    const PRC = poly([
      [DX + PFL / 2 + 1.5, 0.5, 1.8],
      [DX + PFL / 2 + 1.5, 0.5, PFW / 2 + 0.9],
      [DX - PFL / 2 + 0.8, 0.5, PFW / 2 + 0.9],
      [DX - PFL / 2 + 0.8, 1.0, PFW / 2 + 0.9],
      [DX - PFL / 2 + 0.8, 1.0, PFW / 2 + 0.1],
    ]);
    const prcT = tube(PRC, 0.1, C.feed, root);
    prcT.visible = false;
    const prcD = DUST(8, C.feed, 0.13);
    const PFP = PFX.map((x) => {
      const g = new THREE.Group();
      g.position.set(x, PFY, 0);
      PF.add(g);
      cyl(0.11, 0.11, PFW - 0.2, "#5d666a", 0, 0, 0, g, null, 10).rotation.x = PI / 2;
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.z = (b * PI) / 2 + 0.35;
        g.add(arm);
        for (const dz of [-1.4, 0, 1.4]) {
          box(0.08, 1.95, 0.08, C.ink, 0, 1.0, dz, arm);
          box(0.5, 0.18, 0.6, C.feed, 0, 1.95, dz, arm);
        }
      }
      // Each paddle assembly turns as one piece: merge its 25 parts per material.
      g.updateMatrixWorld(true);
      const toLocal = g.matrixWorld.clone().invert();
      const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
        const list = parts.get(o.material) ?? [];
        list.push((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(toLocal.clone().multiply(o.matrixWorld)));
        parts.set(o.material, list);
      });
      g.clear();
      for (const [material, geometries] of parts) {
        const merged = mergeGeometries(geometries, false);
        geometries.forEach((geometry) => geometry.dispose());
        if (merged) g.add(sh(new THREE.Mesh(merged, material)));
      }
      return g;
    });
    // Material advancing plug by plug, and biogas rising out of it (instanced: one draw each)
    const pfChunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), mat("#ffffff"), lite ? 40 : 70);
    const pfGas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), mat(C.card, { transparent: true, opacity: 0.85 }), lite ? 14 : 24);
    for (const m of [pfChunks, pfGas]) {
      m.frustumCulled = false;
      PF.add(m);
    }
    // Fixed pseudo-random scatter, so the digester looks the same on every visit.
    const scatter = (n: number) => {
      const v = Math.sin(n * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    };
    const PFB = Array.from({ length: pfChunks.count }, (_, i) => {
      pfChunks.setColorAt(i, new THREE.Color(i % 3 ? "#6b4a26" : "#8a6a33"));
      return { o: scatter(i + 1), y: 0.6 + scatter(i + 101) * (PFS - 0.6), z: (scatter(i + 201) - 0.5) * (PFW - 1.2) };
    });
    const PFG = Array.from({ length: pfGas.count }, (_, i) => ({
      o: scatter(i + 301), x: (scatter(i + 401) - 0.5) * (PFL - 1.5), z: (scatter(i + 501) - 0.5) * (PFW - 1.2),
    }));
    const pfPose = new THREE.Object3D();

    /* 2 Upgrading */
    const U1 = 5.5, U2 = 9.5, U3 = 11.6;
    const sectionAngle = PI * 0.32;
    const sectionArc = 2 * PI - 2 * sectionAngle;
    const silverSteel = new THREE.MeshStandardMaterial({
      color: "#dce3e8",
      metalness: 0.72,
      roughness: 0.24,
      side: THREE.DoubleSide,
    });
    const blueSteel = new THREE.MeshStandardMaterial({
      color: "#1d5fb8",
      metalness: 0.34,
      roughness: 0.34,
      side: THREE.DoubleSide,
    });
    const MS_GROUP = new THREE.Group();
    root.add(MS_GROUP);
    const INNER: {
      x: number; z: number; r: number; h: number;
      front: THREE.Mesh; up: THREE.InstancedMesh; dn: THREE.InstancedMesh;
    }[] = [];

    const vessel = (r: number, h: number, x: number, z: number,
      levels: number[], gasColor: string, liquidColor: string, parent: THREE.Group,
      shellMat: THREE.Material = silverSteel) => {
      const body = new THREE.Group();
      body.position.set(x, 0, z);
      parent.add(body);
      cyl(r + 0.14, r + 0.22, 0.28, "#8c969e", 0, 0.14, 0, body);
      const shell = (angle: number, arc: number) => {
        const wall = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true, angle, arc), shellMat));
        wall.position.y = h / 2;
        body.add(wall);
        return wall;
      };
      shell(sectionAngle, sectionArc);
      const front = shell(-sectionAngle, 2 * sectionAngle);
      const head = sh(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 12, 0, 2 * PI, 0, PI / 2), shellMat));
      head.scale.y = 0.48;
      head.position.y = h;
      body.add(head);
      for (const y of [0.34, h * 0.5, h - 0.08]) {
        const seam = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 48), silverSteel);
        seam.rotation.x = PI / 2;
        seam.position.y = y;
        body.add(seam);
      }
      const yaw = 1.24;
      addBoltedManway(r * Math.sin(yaw), 1.3, r * Math.cos(yaw), yaw, body).scale.setScalar(Math.min(1, r));
      for (const y of levels) {
        addCatwalkAndHandrails(0, y, -r - 0.45, r * 2 + 0.8, 1, body);
      }
      INNER.push({ x, z, r, h, front, up: DUST(10, gasColor, 0.09), dn: DUST(12, liquidColor, 0.052) });
    };

    // H2S Scrubbing column (U1) in Blue; both CO2 Scrubbing columns (U2, U3) in Silver
    vessel(1.6, 5, U1, 0, [], C.muted, C.sulfur, root, blueSteel);
    cyl(0.7, 0.7, 2.4, "#3f8f4e", 3.4, 1.2, -3.6, root, null, 20);
    vessel(0.9, 11, U2, 0, [3.6, 7.2, 10.4], "#9fcbd4", C.methane, MS_GROUP, silverSteel);
    addCagedLadder(U2, 0, 10.6, -(0.9 + 0.32), PI, MS_GROUP);
    board(
      brandTex("METHASCRUB™", null, { w: 1024, h: 256, nologo: true }),
      1.7,
      0.42,
      U2,
      2.4,
      0.93,
      0,
      MS_GROUP
    );
    vessel(0.7, 9, U3, -2.2, [4.2, 8.3], "#c9d3d1", C.methane, MS_GROUP, silverSteel);
    box(2.4, 1.3, 1.5, C.card, 8.6, 0.65, -4.6, MS_GROUP);
    const CW = poly([
      [8.6, 1.3, -4.0],
      [8.6, 9.8, -4.0],
      [U2, 9.8, -4.0],
      [U2, 9.8, -0.95],
    ]);
    tube(CW, 0.09, C.methane, MS_GROUP);
    const WL = poly([
      [U2, 0.6, -0.95],
      [U2, 0.6, -2.2],
      [U3 - 0.7, 0.6, -2.2],
    ]);
    tube(WL, 0.09, C.methane, MS_GROUP);
    const GP3a = poly([
      [U2, 11.4, 0],
      [U2, 12.2, 0],
      [13, 12.2, 0],
      [13, 1.2, 0],
      [13, 1.2, 3],
      [13.95, 1.2, 3],
    ]);
    tube(GP3a, 0.15, C.line, MS_GROUP);

    const MB_GROUP = new THREE.Group();
    MB_GROUP.visible = false;
    root.add(MB_GROUP);
    [
      [10.4, -1.25],
      [10.4, 1.25],
    ].forEach(([mx, mz]) => {
      const mb = new THREE.Group();
      mb.position.set(mx, 0, mz);
      MB_GROUP.add(mb);
      box(4.2, 0.2, 1.8, C.ink, 0, 0.1, 0, mb);
      board(
        brandTex("METHARANE™", null, { w: 1024, h: 256, nologo: true }),
        2.2,
        0.55,
        0,
        2.5,
        0,
        0,
        mb
      ).rotation.x = -0.35;
      for (const end of [-1, 1]) {
        box(0.14, 2.0, 1.6, "#616e75", end * 1.55, 1.12, 0, mb);
        tube(poly([[end * 2.05, 0.6, 0], [end * 2.05, 1.9, 0]]), 0.11, "#9aa5a8", mb);
        for (const level of [0.6, 1.2, 1.8]) {
          tube(poly([[end * 2.05, level, -0.4], [end * 2.05, level, 0.4]]), 0.095, "#9aa5a8", mb);
        }
        tube(poly([[end * 2.05, 1.2, 0], [end * 2.05, 1.2, -mz]]), 0.13, "#9aa5a8", mb);
      }
      for (const y of [0.6, 1.2, 1.8]) {
        for (const z of [-0.4, 0.4]) {
          cyl(0.24, 0.24, 3.8, "#dae0dc", 0, y, z, mb).rotation.z = PI / 2;
          for (const end of [-1, 1]) {
            cyl(0.26, 0.26, 0.13, "#455966", end * 1.91, y, z, mb).rotation.z = PI / 2;
            cyl(0.10, 0.10, 0.12, "#9aa5a8", end * 2.0, y, z, mb).rotation.z = PI / 2;
          }
        }
      }
    });
    const GP3m = poly([
      [12.45, 1.2, 0],
      [13, 1.2, 0],
      [13, 1.2, 3],
      [13.95, 1.2, 3],
    ]);
    tube(GP3m, 0.15, C.line, MB_GROUP);

    const GP1Pts: [number, number, number][] = [
      [DX + 6.0, 5.5, -3.6],
      [2, 5.5, -3.6],
      [2, 1, -3.6],
      [2, 1, 0],
      [U1 - 1.62, 1, 0],
    ];
    const GP1 = poly(GP1Pts);
    const GP2Pts: [number, number, number][] = [
      [U1, 5.5, 0],
      [U1, 6.6, 0],
      [7.6, 6.6, 0],
      [7.6, 1, 0],
      [U2 - 0.9, 1, 0],
    ];
    const GP2 = poly(GP2Pts);
    const membraneInlet = poly([...GP2Pts.slice(0, 3), [7.6, 1.2, 0], [8.35, 1.2, 0]]);
    processPipe(GP2, 0.15, C.methane, MS_GROUP);
    processPipe(membraneInlet, 0.15, C.methane, MB_GROUP);
    const GP3b = poly([
      [14.45, 1.2, 3],
      [15.3, 1.2, 3],
    ]);
    [GP1, GP3b].forEach((c) => processPipe(c, 0.15, C.methane, root));
    addPipeFlanges(GP1Pts, 0.15, root);
    addPipeFlanges(GP2Pts, 0.15, MS_GROUP);
    // Short travelling bands expose direction without obscuring the pipe or its flanges.
    const flowGeometry = new THREE.CylinderGeometry(0.18, 0.157, 0.42, 12);
    const flowSurface = mat(C.methane, { emissive: C.methane, emissiveIntensity: 0.22 });
    const flowAxis = V3(0, 1, 0), tangent = V3();
    const gasBands = (count: number) => Array.from({ length: count }, () => {
      const band = new THREE.Mesh(flowGeometry, flowSurface);
      root.add(band);
      return band;
    });
    const showFlow = (bands: THREE.Mesh[], path: THREE.Curve<THREE.Vector3>, time: number, on: boolean) => {
      bands.forEach((band, i) => {
        band.visible = on;
        if (!on) return;
        const u = (i / bands.length + time * 1.45 / path.getLength()) % 1;
        path.getPointAt(u, band.position);
        band.quaternion.setFromUnitVectors(flowAxis, path.getTangentAt(u, tangent));
      });
    };
    const g1 = gasBands(4), g2 = gasBands(3), g3 = gasBands(5), g3m = gasBands(2), g3b = gasBands(1);
    const cwD = DUST(8, C.methane, 0.12),
      wD = DUST(5, C.methane, 0.11);

    /* GC-201 + XV-301 + SCADA */
    const GCX = 14.9,
      GCZ = -0.7;
    box(1.6, 2.2, 1.3, C.card, GCX, 1.1, GCZ, root);
    box(1.8, 0.12, 1.5, C.ink, GCX, 2.26, GCZ, root);
    box(0.9, 0.6, 0.04, "#1b2a33", GCX, 1.25, GCZ + 0.66, root);
    const xvValve = addIndustrialValve(14.2, 1.2, 3, "#c9372c", root);
    let lastXvOpen = false;
    const flare = addFlareStack(13.2, 0, -6.2, root);

    const CRX = 19.2,
      CRZ = -4.6;
    box(5, 3, 3.2, "#e9eee9", CRX, 1.5, CRZ, root);
    box(5.4, 0.25, 3.6, C.ink, CRX, 3.1, CRZ, root);
    addSolarRoofArray(CRX, 3.26, CRZ, 4, 3, root);
    const scCanvas = document.createElement("canvas");
    scCanvas.width = 512;
    scCanvas.height = 288;
    const sx = scCanvas.getContext("2d")!;
    const sTex = new THREE.CanvasTexture(scCanvas);
    sTex.colorSpace = THREE.SRGBColorSpace;
    let sKey = "";
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.07),
      new THREE.MeshBasicMaterial({ map: sTex })
    );
    scr.position.set(CRX + 0.1, 1.85, CRZ + 1.63);
    root.add(scr);
    function scada(ch: number, open: boolean, on: boolean) {
      const k = on ? ch.toFixed(1) + (open ? "o" : "c") : "off";
      if (k === sKey) return;
      sKey = k;
      sx.fillStyle = "#0e1c22";
      sx.fillRect(0, 0, 512, 288);
      sx.fillStyle = "#6fd0ff";
      sx.font = "bold 30px Calibri, Carlito, sans-serif";
      sx.textAlign = "left";
      sx.textBaseline = "middle";
      sx.fillText("SCADA · GAS QUALITY", 22, 32);
      sx.fillStyle = "#ffffff";
      sx.font = "bold 92px Calibri, Carlito, sans-serif";
      sx.fillText(on ? ch.toFixed(1) + "%" : "--", 22, 122);
      sx.fillStyle = open ? "#3c9a4f" : "#c9372c";
      sx.fillRect(22, 190, 468, 70);
      sx.fillStyle = "#ffffff";
      sx.font = "bold 34px Calibri, Carlito, sans-serif";
      sx.fillText(
        open ? "VALVE OPEN · GAS TO COMPRESSOR" : "VALVE CLOSED · BELOW 95%",
        40,
        226
      );
      sTex.needsUpdate = true;
    }
    scada(55, false, false);
    board(
      brandTex("CONTROL ROOM · SCADA", "GOBARdhan compliant plant", {
        w: 1024,
        h: 512,
        stack: true,
        ls: 0.3,
        fs: 0.17,
        nologo: true,
      }),
      3.6,
      1.8,
      CRX,
      4.3,
      CRZ + 1.62,
      0
    );

    /* 3 Compressor + Cascade Truck */
    const compSkid = addCompressorSkid(16.6, 0, 3, root);
    const fw = compSkid.flywheel;
    box(0.1, 1.4, 0.1, C.ink, 17.4, 1.9, 3.7, root);
    const gaugeBody = cyl(0.54, 0.54, 0.12, C.ink, 17.4, 2.7, 3.76, root, null, 28);
    gaugeBody.rotation.x = PI / 2;
    const dialTex = createPressureGaugeDialTexture();
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 28),
      new THREE.MeshBasicMaterial({ map: dialTex })
    );
    dialFace.position.set(17.4, 2.7, 3.83);
    root.add(dialFace);
    const needle = new THREE.Group();
    needle.position.set(17.4, 2.7, 3.86);
    root.add(needle);
    box(0.045, 0.38, 0.025, "#c9372c", 0, 0.16, 0, needle);
    const glazing = new THREE.MeshStandardMaterial({
      color: "#bad0d3", roughness: 0.08, metalness: 0, envMapIntensity: 1.4,
      transparent: true, opacity: 0.39, depthWrite: false, side: THREE.DoubleSide,
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.49, 28, 8, 0, PI * 2, 0, PI / 2), glazing.clone());
    lens.name = "Pressure gauge glass";
    lens.material.opacity = 0.16;
    lens.rotation.x = PI / 2;
    lens.scale.y = 0.075;
    lens.position.set(17.4, 2.7, 3.89);
    root.add(lens);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.497, 0.034, 6, 32), mat("#9aa5a8"));
    bezel.position.copy(lens.position);
    root.add(bezel);

    const NC = 4;
    const TK = new THREE.Group();
    root.add(TK);
    const TW0: { g: THREE.Group; r: number }[] = [];
    box(8.6, 0.25, 2.2, C.ink, -0.5, 1.0, 0, TK);
    box(3.6, 0.35, 1.6, C.ink, 4.9, 0.85, 0, TK);
    const CABC = "#c4471f";
    box(1.9, 1.02, 2.2, CABC, 4.75, 1.56, 0, TK);
    box(1.74, 0.12, 2.22, CABC, 4.63, 3.02, 0, TK);
    box(0.10, 0.97, 2.12, CABC, 3.84, 2.53, 0, TK);
    box(0.55, 0.43, 0.62, C.ink, 4.30, 2.25, 0.54, TK);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.97, 2.05), glazing);
    screen.name = "Cascade truck windscreen";
    screen.position.set(5.57, 2.52, 0);
    screen.rotation.z = 0.21;
    TK.add(screen);
    const windowProfile = new THREE.Shape();
    windowProfile.moveTo(3.90, 2.07);
    windowProfile.lineTo(5.64, 2.07);
    windowProfile.lineTo(5.45, 2.96);
    windowProfile.lineTo(3.90, 2.96);
    windowProfile.closePath();
    const sidePane = new THREE.ShapeGeometry(windowProfile);
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(sidePane, glazing);
      pane.position.z = side * 1.065;
      TK.add(pane);
      const pillar = box(0.075, 0.98, 0.08, CABC, 5.57, 2.52, side * 1.06, TK);
      pillar.rotation.z = 0.21;
      box(0.044, 0.89, 0.052, C.ink, 4.32, 2.52, side * 1.07, TK);
    }
    box(1.0, 1.0, 2.1, CABC, 6.15, 1.35, 0, TK);
    for (const x of [-3.6, -2.6, 3.9, 5.9])
      for (const z of [1.0, -1.0]) TW0.push(wheel(0.45, 0.3, x, z, TK));

    // Domed pressure heads narrow into a valve neck. Keep the original overall
    // dimensions and instancing so the cascade fills and travels as before.
    const cylG = new THREE.LatheGeometry([
      [0,-0.98], [0.09,-0.96], [0.15,-0.92], [0.176,-0.86], [0.18,-0.80],
      [0.18,0.78], [0.176,0.83], [0.147,0.88], [0.093,0.92], [0.042,0.94],
      [0.042,0.98], [0,0.98],
    ].map(([r,y]) => new THREE.Vector2(r,y)), 16);
    cylG.rotateX(PI / 2);
    const CAS = [-4.0, -2.0, 0, 2.0].map((x) => {
      const material = mat("#f1f3f0").clone();
      const cylinders = new THREE.InstancedMesh(cylG, material, 20);
      const placement = new THREE.Matrix4();
      let index = 0;
      for (const y of [1.5, 1.9, 2.3, 2.7]) {
        for (const dx of [-0.76, -0.38, 0, 0.38, 0.76]) {
          cylinders.setMatrixAt(index++, placement.makeTranslation(dx, y, 0));
        }
      }
      cylinders.position.x = x;
      cylinders.castShadow = true;
      TK.add(cylinders);
      for (const side of [-1, 1]) {
        for (const edge of [-1, 1]) {
          box(0.055, 1.69, 0.07, "#7d8486", x + edge * 0.97, 2.13, side * 0.77, TK);
        }
        box(2.00, 0.07, 0.07, "#7d8486", x, 2.95, side * 0.77, TK);
      }
      return material;
    });
    const gasTint = new THREE.Color(C.methane);
    const HOSE = poly([
      [18.1, 1.2, 3],
      [19.0, 1.2, 3],
      [19.0, 1.2, 4.6],
      [19.9, 2.0, 4.6],
    ]);
    const hoseM = tube(HOSE, 0.09, C.ink, root);
    const g4 = DUST(8, C.methane, 0.16);
    const ROUTE = new THREE.CatmullRomCurve3([
      V3(24.5, 0, 4.6),
      V3(28.5, 0, 4.6),
      V3(30.6, 0, 6.4),
      V3(31.6, 0, 10),
      V3(34, 0, 12),
      V3(38, 0, 12),
      V3(44, 0, 12),
    ]);

    /* 4 Refueling Station */
    const SX = 50,
      SZ = 7.4;
    box(9, 0.45, 7, C.card, SX, 4.7, SZ, root);
    box(9.15, 0.8, 7.15, C.methane, SX, 4.3, SZ, root);
    {
      const ft = brandTex("RAJ REFUELING STATION", null, {
        w: 2048,
        h: 256,
        nologo: true,
      });
      board(ft, 9.0, 0.76, SX, 4.3, SZ + 3.6, 0);
      board(ft, 9.0, 0.76, SX, 4.3, SZ - 3.6, PI);
    }
    for (const [dx, dz] of [
      [-3.8, -2.6],
      [3.8, -2.6],
      [-3.8, 2.6],
      [3.8, 2.6],
    ])
      box(0.3, 4.3, 0.3, C.ink, SX + dx, 2.15, SZ + dz, root);
    box(0.9, 1.8, 0.6, C.card, SX, 0.9, SZ + 0.8, root);
    plane(10, 7.5, C.line, SX, 0.025, SZ, root);
    const car = new THREE.Group();
    car.position.set(SX - 0.2, 0, SZ - 1.2);
    root.add(car);
    box(3.4, 0.7, 1.6, C.feed, 0, 0.62, 0, car);
    box(1.8, 0.62, 1.4, C.card, -0.2, 1.28, 0, car);

    {
      const W2 = 1024,
        H2 = 640,
        bcv = document.createElement("canvas");
      bcv.width = W2;
      bcv.height = H2;
      const x = bcv.getContext("2d")!;
      const tex = new THREE.CanvasTexture(bcv);
      const drawBoard = (img: HTMLImageElement | null) => {
        x.fillStyle = "#ffffff";
        x.fillRect(0, 0, W2, H2);
        x.fillStyle = "#4f8426";
        x.fillRect(0, 0, W2, 14);
        x.fillRect(0, H2 - 14, W2, 14);
        if (img && img.width) {
          const h = 150,
            w = (img.width * h) / img.height;
          x.drawImage(img, (W2 - w) / 2, 36, w, h);
        }
        x.textAlign = "center";
        x.fillStyle = "#14302b";
        x.font = "800 44px Calibri, sans-serif";
        x.fillText("NEW GOBARdhan SCHEME", W2 / 2, 248);
        x.fillStyle = "#0878b8";
        x.font = "800 64px Calibri, sans-serif";
        x.fillText("₹ 2,110 per MMBTU", W2 / 2, 372);
        x.fillStyle = "#c4471f";
        x.font = "800 110px Calibri, sans-serif";
        x.fillText("₹ 106 / kg", W2 / 2, 566);
        tex.needsUpdate = true;
      };
      drawBoard(null);
      const im = new Image();
      im.onload = () => drawBoard(im);
      im.src = "/images/gobardhan.webp";
      const BXp = SX + 7.0,
        BZp = SZ + 4.2,
        ry = -0.3;
      board(tex, 4.3, 2.69, BXp + 0.07 * Math.sin(ry), 3.45, BZp + 0.07 * Math.cos(ry), ry);
    }

    const SUP = poly([
      [40.5, 1.6, 10.9],
      [45.6, 0.12, 10.6],
      [SX, 0.12, SZ + 1.2],
      [SX, 0.6, SZ + 1.1],
    ]);
    const g5 = DUST(10, C.methane, 0.18);
    const FILL = poly([
      [SX, 1.2, SZ + 0.45],
      [SX, 0.95, SZ - 0.25],
      [SX + 0.3, 0.85, SZ - 0.45],
    ]);
    const g6 = DUST(5, C.methane, 0.12);

    /* 5 Digestate: separator, FOM, LFOM */
    const DP = poly([
      [DX + 6.76, 0.6, 1.81],
      [-1.6, 0.6, 1.81],
      [-1.6, 0.6, 11],
      [-1.6, 3.0, 11],
      [-1.05, 3.0, 11],
    ]);
    processPipe(DP, 0.16, C.soil, root);
    const s1 = DUST(14, C.soil, 0.22);
    cyl(0.55, 0.55, 2.7, C.card, 0.3, 3.0, 11, root, null, 18).rotation.z =
      PI / 2;
    const FOMC = new THREE.Color(C.soil)
      .lerp(new THREE.Color(C.ink), 0.3)
      .getStyle();
    const fom = cone(1, 1, FOMC, 2.6, 0, 11.6, root, 12);
    const LP = poly([
      [0.1, 2.45, 11],
      [0.1, 0.4, 11],
      [0.1, 0.4, 12.4],
      [-3.2, 0.4, 12.4],
    ]);
    processPipe(LP, 0.12, C.soil, root);
    const s2 = DUST(8, C.soil, 0.15);
    cyl(1.35, 1.35, 3, C.card, -4.6, 1.5, 12.4, root, {
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
    }, 28);
    const liq = cyl(
      1.25,
      1.25,
      2.8,
      new THREE.Color(C.soil)
        .lerp(new THREE.Color(C.methane), 0.25)
        .getStyle(),
      -4.6,
      0,
      12.4,
      root,
      null,
      28
    );
    const RCX = TX + 1.0;
    const RC = poly([
      [-5.95, 0.3, 12.4],
      [-6.6, 0.3, 12.4],
      [-6.6, 0.3, 9.4],
      [RCX, 0.3, 9.4],
      [RCX, 4.0, 9.4],
      [RCX, 4.0, -6],
    ]);
    tube(RC, 0.11, "#3f8f9a", root);
    const rcD = DUST(16, C.soil, 0.13);

    /* 6 Field Use — Realistic GLB Tractors, FOM Ballistic Granule Spreader & LFOM Boom Sprayer */
    tplane(15, 12, "soil", 4, -9, 0.03, 26, root);
    tplane(15, 12, "soil", 4, 9, 0.03, 26, root);
    const rows = [21.6, 22.1, 24, 24.5, 27.5, 28, 29.9, 30.4];
    const clumpsPerRow = 23;
    const crop = new THREE.InstancedMesh(napierClumpGeometry(true),
      mat(C.napier, { vertexColors: true, side: THREE.DoubleSide }), rows.length * clumpsPerRow);
    const planting = new THREE.Object3D();
    rows.forEach((z, row) => {
      for (let i = 0; i < clumpsPerRow; i++) {
        const x = 2.4 + i * 0.6;
        planting.position.set(x, 0.04, z);
        planting.rotation.y = x * 5 + z;
        planting.scale.set(1, 1.35 + Math.sin(x * 3 + z) * 0.2, 1);
        planting.updateMatrix();
        crop.setMatrixAt(row * clumpsPerRow + i, planting.matrix);
      }
    });
    crop.receiveShadow = true;
    root.add(crop);

    // Subtle wet soil moisture darkening behind LFOM boom sprayer
    const wetTrail = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 8.6),
      new THREE.MeshStandardMaterial({
        color: "#1e160d",
        transparent: true,
        opacity: 0.42,
        roughness: 0.45,
        depthWrite: false,
      })
    );
    wetTrail.rotation.x = -PI / 2;
    wetTrail.position.set(2.5, 0.042, 26);
    root.add(wetTrail);

    // T1: Real GLB Tractor + Realistic FOM V-Hopper Manure Spreader with spinning beater drum
    const T1Group = new THREE.Group();
    root.add(T1Group);
    const spreaderSlot: VehicleSlot = { parent: T1Group, scale: 0.72 };
    const t1Susp = createSuspensionState();

    // V-Hopper spreader trailer
    const spreader = new THREE.Group();
    spreader.position.set(-2.35, 0, 0);
    T1Group.add(spreader);
    box(2.1, 0.14, 1.5, C.ink, 0, 0.56, 0, spreader);
    box(1.85, 0.72, 1.42, "#4a6234", 0, 0.98, 0, spreader);
    box(1.72, 0.14, 1.3, FOMC, 0, 1.36, 0, spreader);
    // Drawbar hitch
    box(0.85, 0.08, 0.1, C.ink, 1.15, 0.52, 0, spreader);
    // Trailer wheels
    const spreaderWheels = [-0.82, 0.82].map(z => {
      const wheel = makeTrolleyWheel(0.38,0.24);
      wheel.position.set(-0.1,0.38,z);
      spreader.add(wheel);
      return wheel;
    });
    // Spinning rear horizontal beater/spinner drum
    const beaterDrum = new THREE.Group();
    beaterDrum.position.set(-1.02, 0.85, 0);
    spreader.add(beaterDrum);
    cyl(0.16, 0.16, 1.34, C.ink, 0, 0, 0, beaterDrum, null, 12).rotation.x = PI / 2;
    for (let b = 0; b < 6; b++) {
      const paddle = box(0.28, 0.06, 1.28, "#8c9698", 0, 0, 0, beaterDrum);
      paddle.rotation.z = (b * PI) / 3;
    }

    // T2: Real GLB Tractor + Realistic LFOM Tank & Multi-Nozzle Boom Sprayer
    const T2Group = new THREE.Group();
    root.add(T2Group);
    const sprayerSlot: VehicleSlot = { parent: T2Group, scale: 0.72 };
    const t2Susp = createSuspensionState();

    const sprayer = new THREE.Group();
    sprayer.position.set(-2.35, 0, 0);
    T2Group.add(sprayer);
    box(1.9, 0.14, 1.35, C.ink, 0, 0.56, 0, sprayer);
    box(0.85, 0.08, 0.1, C.ink, 1.1, 0.52, 0, sprayer);
    const sprayerWheels = [-0.76, 0.76].map(z => {
      const wheel = makeTrolleyWheel(0.36,0.22);
      wheel.position.set(-0.1,0.36,z);
      sprayer.add(wheel);
      return wheel;
    });
    // Stainless steel LFOM tank + bands
    cyl(0.54, 0.54, 1.65, "#dce3e0", 0.05, 1.12, 0, sprayer, { metalness: 0.72, roughness: 0.28 }, 20).rotation.z = PI / 2;
    for (const bx of [-0.45, 0.55]) {
      cyl(0.56, 0.56, 0.07, C.ink, bx, 1.12, 0, sprayer, null, 20).rotation.z = PI / 2;
    }
    // Spray boom & 8 brass nozzles
    box(0.12, 0.1, 8.8, C.ink, -1.05, 1.45, 0, sprayer);
    const nozzleZ = Array.from({ length: 8 }, (_, i) => -3.85 + i * 1.1);
    nozzleZ.forEach((nz) => {
      cyl(0.035, 0.025, 0.14, "#c99e48", -1.05, 1.34, nz, sprayer, { metalness: 0.85, roughness: 0.25 }, 8);
    });

    // Ballistic FOM Granules (InstancedMesh: airborne projectile + settled soil granules)
    const GRANULE_COUNT = 240;
    const fomGranules = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.065, 0),
      new THREE.MeshStandardMaterial({ color: "#4a331d", roughness: 0.92, metalness: 0.02 }),
      GRANULE_COUNT
    );
    fomGranules.castShadow = true;
    fomGranules.receiveShadow = true;
    root.add(fomGranules);

    // Fluid-Gravity LFOM Mist Droplets (InstancedMesh)
    const MIST_COUNT = 96;
    const lfomMist = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.045, 6, 4),
      new THREE.MeshStandardMaterial({
        color: "#6ec3e8",
        transparent: true,
        opacity: 0.62,
        roughness: 0.2,
        depthWrite: false,
      }),
      MIST_COUNT
    );
    root.add(lfomMist);
    const fieldDummy = new THREE.Object3D();

    const returnRoute = new THREE.CatmullRomCurve3([
      V3(12, 0, 19.6),
      V3(-2, 0, 19.6),
      V3(-8, 0, 19.6),
      V3(-8, 0, 18.0),
      V3(-8, 0, 14.6),
      V3(-18, 0, 14.6),
      V3(-30, 0, 14.6),
      V3(-37.8, 0, 13.8),
      V3(-39.0, 0, 10.5),
      V3(-39.0, 0, 5.5),
      V3(-39.0, 0, 2.8),
    ]);

    // Napier Unloading Hopper + Inclined Belt Conveyor at west end of Line 2 (collision-free)
    box(2.0, 0.9, 1.8, "#475569", -39.0, 0.45, 0.8, root);
    box(1.7, 0.12, 1.5, C.napier, -39.0, 0.92, 0.8, root);
    belt(-38.4, 0.75, -34.6, 0.75, 0.8, 0.8);
    const unloadChop = BITS(10, C.napier, 0.22, 0.14, 0.22);
    const unloadCurve = poly([
      [-38.4, 0.95, 0.8],
      [-34.6, 0.95, 0.8],
    ]);

    // Napier Haulage GLB Tractor (with suspension physics) + Articulated Forage Trailer
    const returnHauler = new THREE.Group();
    root.add(returnHauler);
    const haulerSlot: VehicleSlot = { parent: returnHauler, scale: 0.72 };
    const returnTrailerGroup = new THREE.Group();
    root.add(returnTrailerGroup);
    const napierLabelAnchor = new THREE.Group();
    const haulerSusp = createSuspensionState();
    const trailerWheels: THREE.Object3D[] = [];
    // Side forage harvester cutter head + curved blower chute (active during collection start phase)
    const haulerChute = new THREE.Group();
    returnHauler.add(haulerChute);
    box(0.55, 0.45, 0.75, "#4f8426", 1.35, 0.35, 0.75, haulerChute);
    box(0.35, 0.9, 0.35, "#c47d14", 0.95, 1.0, 0.55, haulerChute);
    tube(poly([[0.95, 1.45, 0.55], [0.2, 2.35, 0.25], [-1.35, 1.85, 0]]), 0.11, "#dce3e0", haulerChute);
    const harvestSpray = BITS(12, C.napier, 0.18, 0.12, 0.18);
    returnHauler.add(harvestSpray);
    const harvestCurve = poly([[0.95, 1.45, 0.55], [0.2, 2.35, 0.25], [-1.6, 1.55, 0]]);
    // Articulated forage trailer body is loaded from Sculta-generated /models/forage-trailer.glb
    // Chopped green Napier load inside trailer (scales up smoothly during field collection)
    const napierLoadGroup = new THREE.Group();
    napierLoadGroup.position.set(0, 1.25, 0);
    returnTrailerGroup.add(napierLoadGroup);
    box(1.98, 0.34, 1.18, C.napier, 0, 0.16, 0, napierLoadGroup);
    box(1.5, 0.22, 0.9, "#5f9c32", 0, 0.36, 0, napierLoadGroup);
    [-0.82, 0.82].forEach((wz) => {
      const w = makeTrolleyWheel(0.38, 0.24);
      w.position.set(-0.1, 0.38, wz);
      returnTrailerGroup.add(w);
      trailerWheels.push(w);
    });

    // Group fixed steelwork within each moving frame of reference. Valves, wheels,
    // cutaways and material streams retain their original pivots and visibility.
    batchRigidFittings(root, new Set<THREE.Object3D>([
      dg, PF, MS_GROUP, MB_GROUP, ...PFP, ...MX, ...AG, dome,
      ...TANKS.map(tank => tank.sw), ftSw, LD.g, arm, bk, bkL,
      ...rams.flatMap(ram => [ram.pivot, ram.rod]), rot, drum, auger,
      ...INNER.map(vessel => vessel.front), ...g1, ...g2, ...g3, ...g3m, ...g3b,
      xvValve.handwheel, xvValve.indicator, flare.flame, fw, needle, hoseM, TK,
      ...TW0.map(wheel => wheel.g), fom, liq, T1Group, T2Group, beaterDrum, wetTrail,
      ...spreaderWheels, ...sprayerWheels, returnHauler, returnTrailerGroup, ...trailerWheels,
    ]));

    /* Hotspots */
    type Anchor = [number, number, number];
    const anchors: Record<string, Anchor | (() => Anchor)> = {
      loader: () => [LD.g.position.x, 1.4, -6],
      pmfeed: [-27.6, 1.8, -6],
      grinder: [-29.6, 1.2, 0],
      straw: [-30.8, 1.2, 6],
      mixtank: [TX, 1.4, 0],
      feedtank: [FTX, 1.6, 0],
      pd: [DX, 3.4, 0],
      pfr: [DX, 4.3, 1.8],
      memb: [10.4, 2.3, 1.25],
      scrub: [U2, 7.2, 0.9],
      abs: [U1, 4.8, 0],
      gc: [14.9, 1.2, -0.7],
      xv: [14.2, 1.4, 3],
      scada: [19.2, 1.6, -4.6],
      comp: [16.8, 0.9, 3],
      gauge: [17.4, 2.7, 3.8],
      casc: () => [TK.position.x - 1, 2.4, TK.position.z],
      station: [SX, 2.4, SZ],
      sep: [0.3, 3, 11],
      fom: [2.6, 0.6, 11.6],
      lfom: [-4.6, 1.5, 12.4],
      field: [0, 0.5, 26],
    };

    const KK = [0, 0.075, 0.185, 0.29, 0.338, 0.43, 0.555, 0.615, 0.68, 0.8, 0.95];
    const KP: ([number, number, number, number, number, number] | null)[] = [
      [8, 104, 16, 8, 0, 11],
      [-29, 14, 27, -29, 1, 2.5],
      [-11, 13, 25, -10, 5, 0],
      [9, 12, 24, 10.5, 4.6, 0],
      [13.4, 5.4, 9.6, 16.4, 1.7, -0.9],
      [17, 9, 21, 22, 1.6, 4],
      null,
      null,
      [1, 8, 23, -0.8, 2, 12],
      [0, 16, 50, 0, 0, 25.5],
      [8, 54, 68, 8, 0, 12],
    ];
    const key = (i: number, tk: THREE.Vector3) =>
      i === 6 || i === 7
        ? [tk.x + 0.5, 10.5, tk.z + 19, tk.x + 9.5, 1.6, tk.z - 2.5]
        : KP[i]!;

    const stops = [0.075, 0.185, 0.29, 0.43, 0.615, 0.68, 0.8, 0.95];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const camP = V3(-27, 17, 26),
      camL = V3(-27, 1, 0.5),
      tP = V3(),
      tL = V3();
    let first = true;
    let lastT: THREE.Vector3 | null = null;
    let lastF: [number, number] | null = null;
    const PV = new THREE.Vector3();

    const placed: { x: number; y: number }[] = [];
    let lastDigType = digRef.current;
    let lastGasType = gasRef.current;

    const step = (
      p: number,
      frameDelta: number,
      tt: number,
      cam: THREE.PerspectiveCamera,
      W: number,
      H: number,
      aim: (position: THREE.Vector3, target: THREE.Vector3) => void
    ) => {
      const dt = frameDelta * 0.56;
      if (digRef.current !== lastDigType) {
        lastDigType = digRef.current;
        animateEquipmentReveal3D(lastDigType === "cstr" ? dg : PF);
      }
      if (gasRef.current !== lastGasType) {
        lastGasType = gasRef.current;
        animateEquipmentReveal3D(lastGasType === "ms" ? MS_GROUP : MB_GROUP);
      }
      dg.visible = digRef.current === "cstr";
      PF.visible = digRef.current === "pfr";
      const isMS = gasRef.current === "ms";
      MS_GROUP.visible = isMS;
      MB_GROUP.visible = !isMS;

      prcT.visible = PF.visible;
      along(prcD, PRC, tt, 0.12, PF.visible);
      if (PF.visible) {
        PFP.forEach((g) => (g.rotation.z -= dt * 0.45));
        PFB.forEach((b, i) => {
          const q = (b.o + tt * 0.025) % 1;
          pfPose.position.set(-PFL / 2 + 0.5 + q * (PFL - 1), b.y + 0.08 * Math.sin(tt * 2 + b.o * 9), b.z);
          pfPose.updateMatrix();
          pfChunks.setMatrixAt(i, pfPose.matrix);
        });
        pfChunks.instanceMatrix.needsUpdate = true;
        PFG.forEach((b, i) => {
          const q = (b.o + tt * 0.3) % 1;
          pfPose.position.set(b.x, 0.6 + q * (PFH - 0.2), b.z);
          pfPose.scale.setScalar(q < 0.95 ? 1 : 0);
          pfPose.updateMatrix();
          pfGas.setMatrixAt(i, pfPose.matrix);
        });
        pfPose.scale.setScalar(1);
        pfGas.instanceMatrix.needsUpdate = true;
      }

      const g = ss(clamp((p - 0.14) / 0.1)),
        u = ss(clamp((p - 0.27) / 0.09)),
        bar = ss(clamp((p - 0.385) / 0.09)),
        cylF = clamp((p - 0.4) / 0.085) * NC,
        dp = clamp((p - 0.49) / 0.125),
        d = ss(clamp((p - 0.63) / 0.09)),
        fld = ss(clamp((p - 0.75) / 0.09));
      const drive = ss(clamp((dp - 0.08) / 0.6)),
        arrived = drive > 0.98,
        unl = clamp((dp - 0.72) / 0.26) * NC;
      let st = B.findIndex((b, i) => i < 8 && p < B[i + 1]);
      if (st < 0) st = 7;
      const showHauler = st >= 6;
      returnHauler.visible = showHauler;
      returnTrailerGroup.visible = showHauler;
      const hq = (((tt * 0.055) % 1) + 1) % 1;
      const collecting = showHauler && hq < 0.24;
      haulerChute.visible = collecting;
      along(harvestSpray, harvestCurve, tt, 0.55, collecting);
      along(unloadChop, unloadCurve, tt, 0.32, showHauler && hq > 0.72);
      if (showHauler) {
        const tq = Math.max(0, hq - 0.048);
        const hPos = returnRoute.getPointAt(hq);
        const hTan = returnRoute.getTangentAt(hq);
        const tPos = returnRoute.getPointAt(tq);
        const tTan = returnRoute.getTangentAt(tq);
        const hYaw = Math.atan2(-hTan.z, hTan.x);
        const tYaw = Math.atan2(-tTan.z, tTan.x);
        const sState = stepVehiclePhysics(
          haulerSusp,
          hPos.x,
          hPos.z,
          hYaw,
          dt,
          tt,
          {
            y: 0.03,
            pitch: 0,
            roll: 0,
            surface: hPos.z <= 18 ? "asphalt" : "soil",
            bumpiness: hPos.z <= 18 ? 0.01 : 0.018,
          }
        );
        returnHauler.position.set(hPos.x, 0.04 + sState.yOffset, hPos.z);
        returnHauler.rotation.set(sState.roll, hYaw, sState.pitch);
        returnTrailerGroup.position.set(tPos.x, 0.04 + sState.yOffset * 0.6, tPos.z);
        returnTrailerGroup.rotation.set(sState.roll * 0.5, tYaw, sState.pitch * 0.5);
        napierLabelAnchor.position.set(hPos.x, 3.0, hPos.z);
        // Load grows from 0.15 -> 1.0 during initial Napier collection, then unloads at end
        const fillAmt =
          hq < 0.24
            ? lerp(0.15, 1.0, clamp(hq / 0.22))
            : hq > 0.9
              ? lerp(1.0, 0.2, clamp((hq - 0.9) / 0.1))
              : 1.0;
        napierLoadGroup.scale.y = fillAmt;
        haulerSlot.vehicle?.roll(dt * 3.4);
        trailerWheels.forEach((w) => {
          w.rotation.z -= dt * 4.2;
        });
      }

      TANKS.forEach((t, i) => (t.sw.rotation.y += dt * (1.2 + i * 0.2)));
      FP.forEach((c, i) => along(fpD[i], c, tt, 0.16, true));
      along(ftD, FTO, tt, 0.25, true);
      ftSw.rotation.y += dt * 1.3;

      {
        const q = (((tt * 0.075) % 1) + 1) % 1;
        const [x, yaw, a, tl, ld] = loader(q);
        LD.g.position.set(x, 0, -6);
        LD.g.rotation.y = yaw;
        arm.rotation.z = a;
        bk.rotation.z = -a + tl;
        bkL.visible = ld;
        if (ldLast !== null) loaderSlot.vehicle?.roll((x - ldLast) * Math.cos(yaw));
        ldLast = x;
        rams.forEach(({pivot,rod}) => {
          const dx = arm.position.x+1.25*Math.cos(a)-pivot.position.x;
          const dy = arm.position.y+1.25*Math.sin(a)-pivot.position.y;
          const extension = Math.hypot(dx,dy)-0.72;
          pivot.rotation.z = -Math.atan2(dx,dy);
          rod.scale.y = extension;
          rod.position.y = 0.72+extension/2;
        });
        bk.localToWorld(WV.set(0.59,-0.23,0));
        mud.outlet.set(WV.x-PHX,WV.y-1.82,WV.z+6);
        mud.velocity.set(0.28,-0.65,0);
        mud.color = FC[0];
        mud.emitting = st === 0 && q > 0.48 && q < 0.59;
      }

      along(sfBits, SF, tt, 0.3, true);
      auger.rotation.x -= dt*5;
      along(b0Bits, B0, tt, 0.18, true);
      along(stalks, B1, tt, 0.12, true);
      rot.rotation.z -= dt * 10;
      along(chop, B2, tt, 0.2, true);
      along(bales, B3, tt, 0.07, true);
      drum.rotation.z -= dt * 8;
      along(straw, B4, tt, 0.3, true);
      along(meal, B5, tt, 0.2, true);
      along(rdD, RD, tt, 0.2, true);

      MX.forEach((m) => (m.rotation.x += dt * 9));
      bubbles.visible = g > 0.02 && dg.visible;
      if (bubbles.visible) {
        const radiusScale = 0.6 + 0.4 * g;
        particleMatrix.makeScale(radiusScale, radiusScale, radiusScale);
        BUB.forEach((b, i) => {
          const q = (b.o + tt * b.s) % 1;
          bubbles.setMatrixAt(i, particleMatrix.setPosition(b.x, 0.3 + q * (SH - 0.4), b.z));
        });
        bubbles.instanceMatrix.needsUpdate = true;
      }
      AG.forEach((a) => (a.rotation.y += dt * 1.4));
      dome.scale.y = 0.3; // The cutaway exposes a fixed steel roof.
      (dome.material as THREE.MeshPhysicalMaterial).color
        .copy(DC0)
        .lerp(DC1, g * 0.7);

      const chv = lerp(55, 98.4, u),
        open = chv >= 95;
      showFlow(g1, GP1, tt, g > 0.05);
      showFlow(g2, isMS ? GP2 : membraneInlet, tt, u > 0.02);
      showFlow(g3, GP3a, tt, u > 0.02 && isMS);
      showFlow(g3m, GP3m, tt, u > 0.02 && !isMS);
      showFlow(g3b, GP3b, tt, u > 0.02 && open);
      along(cwD, CW, tt, 0.3, u > 0.02 && isMS);
      along(wD, WL, tt, 0.3, u > 0.02 && isMS);

      INNER.forEach((v) => {
        v.front.visible = st !== 2;
        const von = st === 2 && u > 0.02 && (isMS || v.x === U1);
        v.up.visible = v.dn.visible = von;
        if (!von) return;
        for (let i = 0; i < v.up.count; i++) {
          const q = (i / v.up.count + tt * 0.3) % 1;
          v.up.setMatrixAt(i, particleMatrix.makeTranslation(
            v.x + Math.sin(i * 2.3) * v.r * 0.55,
            0.5 + q * (v.h - 1),
            v.z + Math.cos(i * 2.3) * v.r * 0.55
          ));
        }
        for (let i = 0; i < v.dn.count; i++) {
          const q = (i / v.dn.count + tt * 0.45) % 1;
          v.dn.setMatrixAt(i, particleMatrix.makeTranslation(
            v.x + Math.cos(i * 1.7) * v.r * 0.6,
            v.h - 0.5 - q * (v.h - 1),
            v.z + Math.sin(i * 1.7) * v.r * 0.6
          ));
        }
        v.up.instanceMatrix.needsUpdate = v.dn.instanceMatrix.needsUpdate = true;
      });
      const xvOpen = u > 0.02 && open;
      if (xvOpen !== lastXvOpen) {
        lastXvOpen = xvOpen;
        animateValve3D(xvValve.handwheel, xvValve.indicator, xvOpen);
      }
      flare.flame.scale.set(
        1 + Math.sin(tt * 14) * 0.12,
        1 + Math.cos(tt * 19) * 0.22,
        1 + Math.sin(tt * 11) * 0.12
      );
      flare.light.intensity = 1.5 + Math.sin(tt * 17) * 0.45;
      scada(chv, open, u > 0.02);

      fw.rotation.x += dt * (bar > 0 && bar < 1 ? 14 : cylF > 0 && cylF < NC ? 9 : 0);
      needle.rotation.z = lerp(2.3, -2.3, bar);
      hoseM.visible = drive < 0.01;
      along(g4, HOSE, tt, 0.5, cylF > 0 && cylF < NC && drive < 0.01);

      const pt = ROUTE.getPointAt(drive),
        tg = ROUTE.getTangentAt(Math.min(0.999, drive));
      TK.position.copy(pt);
      TK.rotation.y = Math.atan2(-tg.z, tg.x);
      if (lastT) spin(TW0, TK.position.distanceTo(lastT));
      lastT = TK.position.clone();
      CAS.forEach((c, i) => {
        const f = clamp(clamp(cylF - i) - clamp(unl - i));
        c.color
          .set("#f1f3f0")
          .lerp(gasTint, f * 0.55);
      });
      along(g5, SUP, tt, 0.35, arrived && unl < NC && st <= 4);
      along(g6, FILL, tt, 0.6, arrived);

      along(s1, DP, tt, 0.12, d > 0.02);
      along(s2, LP, tt, 0.25, d > 0.05);
      along(rcD, RC, tt, 0.06, true);
      fom.scale.set(lerp(0.25, 1.5, d), lerp(0.2, 1.15, d), lerp(0.25, 1.5, d));
      fom.position.y = 0.5 * fom.scale.y;
      liq.scale.y = Math.max(0.03, d);
      liq.position.y = 1.4 * liq.scale.y;

      const fxPos = lerp(-14.5, -3.5, fld),
        sxPos = lerp(4.5, 15.5, fld),
        moving = fld > 0.01 && fld < 0.99;

      // Roll GLB tractor wheels + apply rigid-body soil suspension physics
      if (lastF) {
        spreaderSlot.vehicle?.roll(fxPos - lastF[0]);
        sprayerSlot.vehicle?.roll(sxPos - lastF[1]);
        for (const wheel of spreaderWheels) wheel.rotation.z -= (fxPos - lastF[0]) / 0.38;
        for (const wheel of sprayerWheels) wheel.rotation.z -= (sxPos - lastF[1]) / 0.36;
      }
      lastF = [fxPos, sxPos];

      const phys1 = stepVehiclePhysics(t1Susp, fxPos, 26, 0, dt, tt, {
        y: 0.03,
        pitch: 0,
        roll: 0,
        surface: "soil",
        bumpiness: 0.018,
      });
      T1Group.position.set(fxPos, phys1.yOffset, 26);
      T1Group.rotation.set(phys1.roll, 0, phys1.pitch);

      const phys2 = stepVehiclePhysics(t2Susp, sxPos, 26, 0, dt, tt, {
        y: 0.03,
        pitch: 0,
        roll: 0,
        surface: "soil",
        bumpiness: 0.018,
      });
      T2Group.position.set(sxPos, phys2.yOffset, 26);
      T2Group.rotation.set(phys2.roll, 0, phys2.pitch);

      // Spin rear FOM beater drum when spreading
      if (moving) {
        beaterDrum.rotation.z -= dt * 16;
      }

      // Wet soil moisture trail behind LFOM boom sprayer
      const wetStart = 1.5;
      const wetEnd = Math.max(wetStart + 0.05, sxPos - 3.4);
      wetTrail.scale.x = wetEnd - wetStart;
      wetTrail.position.x = wetStart + wetTrail.scale.x / 2;
      wetTrail.visible = fld > 0.02;

      // Ballistic physics for FOM organic manure granules (y = y0 + vy*t - 0.5*g*t^2)
      const G_ACCEL = 9.81;
      fomGranules.visible = fld > 0.01;
      for (let i = 0; fomGranules.visible && i < GRANULE_COUNT; i++) {
        if (i < 60) {
          // 60 airborne ballistic granules ejected from the spinning rear beater drum
          if (!moving) {
            fieldDummy.scale.setScalar(0);
          } else {
            const phase = ((i / 60) + tt * 2.1) % 1;
            const flightT = phase * 0.62;
            const spreadZ = ((hsh(i, 7) - 0.5) * 2.6) * (0.3 + phase * 1.1);
            const vx = -(2.4 + hsh(i, 3) * 2.6);
            const vy = 1.6 + hsh(i, 5) * 1.4;
            const gx = fxPos - 3.35 + vx * flightT;
            const gy = Math.max(0.055, 0.86 + vy * flightT - 0.5 * G_ACCEL * flightT * flightT);
            const gz = 26 + spreadZ;
            fieldDummy.position.set(gx, gy, gz);
            fieldDummy.rotation.set(tt * 5 + i, tt * 4 + i, i);
            fieldDummy.scale.setScalar(0.85 + hsh(i, 9) * 0.5);
          }
        } else {
          // 180 settled compost granules distributed across the soil behind the spreader
          const idx = i - 60;
          const sx = -16.2 + (idx / 180) * 12.6;
          const sz = 26 + (hsh(idx, 11) - 0.5) * 2.7;
          const settled = sx <= fxPos - 3.8 && fld > 0.02;
          if (!settled) {
            fieldDummy.scale.setScalar(0);
          } else {
            fieldDummy.position.set(sx, 0.055, sz);
            fieldDummy.rotation.set(hsh(idx, 13) * PI, hsh(idx, 17) * PI, 0);
            fieldDummy.scale.setScalar(0.9 + hsh(idx, 19) * 0.7);
          }
        }
        fieldDummy.updateMatrix();
        fomGranules.setMatrixAt(i, fieldDummy.matrix);
      }
      if (fomGranules.visible) fomGranules.instanceMatrix.needsUpdate = true;

      // Fluid-gravity spray physics for LFOM liquid mist from 8 boom nozzles
      lfomMist.visible = moving;
      for (let i = 0; moving && i < MIST_COUNT; i++) {
          const nozzleIdx = i % nozzleZ.length;
          const dropPhase = ((Math.floor(i / nozzleZ.length) / (MIST_COUNT / nozzleZ.length)) + tt * 2.6) % 1;
          const fallT = dropPhase * 0.52;
          const gy = Math.max(0.05, 1.32 - 0.5 * G_ACCEL * fallT * fallT);
          const fanZ = (hsh(i, 23) - 0.5) * 0.55 * dropPhase;
          const fanX = (hsh(i, 29) - 0.5) * 0.35 * dropPhase;
          fieldDummy.position.set(sxPos - 3.4 + fanX, gy, 26 + nozzleZ[nozzleIdx] + fanZ);
          fieldDummy.rotation.set(0, 0, 0);
          fieldDummy.scale.setScalar(0.75 + dropPhase * 0.5);
        fieldDummy.updateMatrix();
        lfomMist.setMatrixAt(i, fieldDummy.matrix);
      }
      if (moving) lfomMist.instanceMatrix.needsUpdate = true;

      const cameraProgress = reducedMotion.matches ? stops[st] : p;
      let A: number[], Bk: number[], tCam = 0;
      if (cameraProgress <= KK[0]) {
        A = Bk = key(0, pt);
      } else if (cameraProgress >= KK[KK.length - 1]) {
        A = Bk = key(KK.length - 1, pt);
      } else {
        A = Bk = key(0, pt);
        for (let i = 0; i < KK.length - 1; i++) {
          if (cameraProgress <= KK[i + 1]) {
            A = key(i, pt);
            Bk = key(i + 1, pt);
            tCam = ss((cameraProgress - KK[i]) / (KK[i + 1] - KK[i]));
            break;
          }
        }
      }
      tP.set(lerp(A[0], Bk[0], tCam), lerp(A[1], Bk[1], tCam), lerp(A[2], Bk[2], tCam));
      tL.set(lerp(A[3], Bk[3], tCam), lerp(A[4], Bk[4], tCam), lerp(A[5], Bk[5], tCam));
      const fit = Math.min(1.7, Math.max(1, 1.42 * H / W));
      tP.sub(tL).multiplyScalar(fit).add(tL);
      const k = first || reducedMotion.matches ? 1 : 1 - Math.exp(-frameDelta * 14);
      first = false;
      camP.lerp(tP, k);
      camL.lerp(tL, k);
      aim(camP, camL);

      placed.length = 0;
      for (const [id, button] of markerRefs.current) {
        const anchor = anchors[id];
        const point = typeof anchor === "function" ? anchor() : anchor;
        PV.set(...point).project(cam);
        const x = (PV.x + 1) * W / 2, y = (1 - PV.y) * H / 2 - 18;
        const outside = Math.abs(PV.z) > 1 || x < 23 || x > W - 23 || y < 64 || y > H - 28;
        const overlaps = placed.some(other => Math.hypot(x - other.x, y - other.y) < 45);
        if (button.hidden !== (outside || overlaps)) button.toggleAttribute("hidden", outside || overlaps);
        if (!button.hidden) {
          placed.push({ x, y });
          const transform = `translate3d(${Math.round(x - 22)}px, ${Math.round(y - 22)}px, 0px)`;
          if (button.style.transform !== transform) button.style.setProperty("transform", transform);
        }
      }
    };

    return { root, step, vehicles: [loaderSlot, spreaderSlot, sprayerSlot, haulerSlot], napierLabelAnchor, returnTrailerGroup };
  }, [mud, markerRefs]);

  const warmedEngine = useRef<THREE.Group | null>(null);
  const warmup = useRef<number | null>(null);
  useEffect(() => () => {
    if (warmup.current !== null) window.cancelIdleCallback(warmup.current);
    warmup.current = null;
    warmedEngine.current = null;
  }, [engine]);

  useFrame((state, delta) => {
    // After daylight reflections are ready, compile the other chapters' materials
    // during idle time so the first scroll into an equipment bay can reuse them.
    if (warmedEngine.current !== engine.root && state.scene.environment &&
      typeof window.requestIdleCallback === "function" && state.gl.extensions.has("KHR_parallel_shader_compile")) {
      warmedEngine.current = engine.root;
      warmup.current = window.requestIdleCallback(() => {
        warmup.current = null;
        void state.gl.compileAsync(engine.root, state.camera, state.scene).catch(() => {
          // The renderer can still compile materials lazily after a context reset.
          warmedEngine.current = null;
        });
      });
    }
    const dt = Math.min(0.05, delta);
    engine.step(
      pSRef.current,
      dt,
      state.clock.elapsedTime * 0.56,
      state.camera as THREE.PerspectiveCamera,
      state.size.width,
      state.size.height,
      placeCamera
    );

  });

  return (
    <>
      <StudioEnvironment
        shadowBounds={48}
        fogNear={120}
        fogFar={300}
      />
      <primitive ref={rootGroupRef} object={engine.root} />
      <Suspense fallback={null}><PlantTractors slots={engine.vehicles} trailerParent={engine.returnTrailerGroup} /></Suspense>
      {stage === 1 && digType === "cstr" && <>
        <SceneLabel position={[-10, 11.4, 0]} className="plantCallout" text="Central agitator" />
        <SceneLabel position={[-6.6, 0.9, -4]} className="plantCallout" text="+ 4 submersible mixers" />
        <SceneLabel position={[-13.2, 7.8, -2.4]} className="plantCallout"
          text={() => `Gas dome · ${Math.round(100 * ss(clamp((pSRef.current - 0.14) / 0.1)))}% full`} />
        <SceneLabel position={[-5.8, 6.9, 4.6]} className="plantCallout wideCallout" text="Raj MudX digester" />
      </>}
      {stage === 1 && digType === "pfr" && <>
        <SceneLabel position={[-10, 8, 2.4]} className="plantCallout wideCallout" text="Option · Plug flow digester (PFR) · Dry digestion" />
        <SceneLabel position={[-11.7, 3.7, 4]} className="plantCallout" text="4 transverse paddle agitators" />
        <SceneLabel position={[-8, 0.9, 4.1]} className="plantCallout" text="Digestate <2% recirculation" />
        <SceneLabel position={[-19.5, 7.8, -4.4]} className="plantCallout" text="Feed end" />
        <SceneLabel position={[-1.4, 2, 1.2]} className="plantCallout" text="Outlet end" />
      </>}
      {stage === 7 && overviewLabels.map(([text, position]) =>
        <SceneLabel key={text} position={position} className="plantCallout wideCallout" text={text} />)}
      {(stage === 6 || stage === 7) && (
        <primitive object={engine.napierLabelAnchor}>
          <SceneLabel position={[0, 0.2, 0]} className="napierReturn"
            text="Napier → Back to the plant · Circular economy" />
        </primitive>
      )}
      <Suspense fallback={null}><BoundaryTrees /></Suspense>
      <group position={[MUD_HOPPER_X,1.82,-6]}>
        <MaterialDischarge stream={mud} width={1.1} depth={1.1} size={0.092} />
      </group>
    </>
  );
}
