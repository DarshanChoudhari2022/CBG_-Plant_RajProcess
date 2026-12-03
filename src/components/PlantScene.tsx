"use client";

import { InspectionToggle } from "./InspectionToggle";
import { useInspectionCamera } from "./r3f/useInspectionCamera";
import { makeTireTreads } from "@/lib/threeKit";
import { useSceneVisibility } from "@/lib/useSceneVisibility";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  brandTex,
  clamp,
  isLiteDevice,
  lerp,
  readColors,
  ss,
} from "@/lib/threeKit";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { makeVehicle, useTractorModel } from "@/lib/sceneModels";
import {
  createSuspensionState,
  stepVehiclePhysics,
} from "@/lib/vehiclePhysics";
import {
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
  animateHudPop,
  animateValve3D,
} from "@/lib/anime3d";
import { StudioEnvironment } from "./r3f/StudioEnvironment";
import { useSmoothScroll } from "./SmoothScrollProvider";

const B = [0, 0.12, 0.25, 0.37, 0.49, 0.62, 0.74, 0.86, 1];

const GUIDE = [
  ["How do three feeds enter one plant?", "Each feed is prepared separately. Follow the three mixing tanks to the single feeding tank.", "Feedstock → slurry"],
  ["Where does the gas come from?", "Microbes break down the slurry inside the sealed digester. Gas collects above the liquid.", "Slurry → raw biogas"],
  ["How does raw gas become fuel?", "The plant removes impurities and checks the methane content before sending gas to the compressor.", "Raw biogas → clean gas"],
  ["How does the fuel fit on a truck?", "The compressor raises the pressure so the truck’s cylinders can carry more gas.", "Clean gas → compressed gas"],
  ["How does the fuel reach vehicles?", "Follow the filled cylinders to the station, where a dispenser supplies the fuel to vehicles.", "Compressed gas → station"],
  ["What stays behind in the digester?", "Return to the tank. Its remaining slurry flows to a separator that produces solid and liquid manure.", "Digestate → solid and liquid manure"],
  ["Where does the manure go?", "Solid manure goes onto the soil. Liquid manure feeds the crop that will supply the plant again.", "Manure → field"],
  ["What does the whole plant deliver?", "Trace both routes from the digester. One carries fuel to vehicles. The other returns nutrients to the land.", "Feedstock → fuel and fertiliser"],
];
const UNITS = [
  "Feed lines · mixing and feeding tanks",
  "Digester · agitator and mixers",
  "Gas cleaning · quality check",
  "Compressor · cascades on truck",
  "Truck to Raj Refueling Station",
  "Manure separator",
  "Field use · FOM / LFOM",
  "Full process flow",
];

const INFO: Record<string, [string, string]> = {
  loader: [
    "Tractor with front loader",
    "Scoops press mud from the heap and tips it into the receiving hopper.",
  ],
  pmfeed: [
    "Press mud hopper, screw feeder & conveyor",
    "The receiving hopper holds the press mud; a screw feeder meters it out onto a belt conveyor that carries it up into mixing tank 1.",
  ],
  grinder: [
    "Napier grinder",
    "Grinds the Napier into short pieces so it mixes into a slurry and digests faster. A belt carries it up into mixing tank 2.",
  ],
  straw: [
    "Paddy straw line",
    "Bales are opened in a shredder, ground fine in a hammer mill and carried into mixing tank 3, where they soak in recycled digestate.",
  ],
  feedtank: [
    "Feeding tank",
    "The slurries from all three mixing tanks come together here. A pump feeds the digester from this tank at a steady rate.",
  ],
  mixtank: [
    "Mixing tanks",
    "One round tank per feedstock. A top-mounted agitator mixes each feed with water or recycled digestate into a slurry, which is pumped to the digester.",
  ],
  pd: [
    "Raj MudX digester (CSTR)",
    "A patented continuously stirred tank with a fixed steel roof. The central agitator, driven from the roof, is the core of the CSTR; four submerged side mixers on masts add to it, keeping the slurry evenly mixed at mesophilic temperature.",
  ],
  abs: [
    "Gas upgrading",
    "The patented biochemical / redox scrubber removes hydrogen sulphide. Our METHASCRUB™ chilled-water scrubber (two columns) then removes carbon dioxide, lifting methane above 98%. Our METHARANE™ membrane unit is the option in place of water scrubbing.",
  ],
  gc: [
    "Online gas chromatograph",
    "Measures the methane in the cleaned gas all the time and sends the reading to the control room.",
  ],
  xv: [
    "Automatic shut-off valve",
    "Sits just before the compressor. If the gas is below 95% methane, it closes automatically, so off-spec gas never reaches the cascades.",
  ],
  scada: [
    "Control room (SCADA)",
    "Operators watch the whole plant here. The methane reading and the shut-off valve are linked through SCADA.",
  ],
  memb: [
    "METHARANE™ membrane (option)",
    "Instead of the METHASCRUB™ chilled-water scrubber, our METHARANE™ membrane unit can separate CO₂ from methane after H₂S removal.",
  ],
  comp: [
    "Compressor",
    "Compresses the upgraded gas to 250 bar for storage and transport.",
  ],
  gauge: [
    "Pressure gauge",
    "Shows the cascade filling pressure, up to 250 bar.",
  ],
  casc: [
    "Cascade truck",
    "Small cylinder cascades fixed on one truck. They are filled to 250 bar at the plant, then the truck drives to the refuelling station and unloads the gas there.",
  ],
  station: [
    "Raj Refueling Station",
    "The cascade truck unloads its gas here, and the dispenser fills vehicles with CBG.",
  ],
  sep: [
    "Manure separator",
    "Splits the digested slurry into solid FOM and liquid LFOM.",
  ],
  fom: [
    "FOM · Fermented Organic Manure",
    "Solid organic manure, spread on fields to build up the soil.",
  ],
  lfom: [
    "LFOM · Liquid FOM",
    "Liquid organic manure. Part of it is pumped back to the mixing tanks to make the slurry (recirculation, which saves fresh water); the rest is sold as fertiliser for spraying or drip irrigation.",
  ],
  field: [
    "Field use",
    "FOM goes on the soil; LFOM is sprayed on growing crops or given through drip.",
  ],
};

function PlantWorld({
  pSRef,
  digType,
  gasType,
  wrapRef,
  onHotspots,
  inspecting,
}: {
  pSRef: React.MutableRefObject<number>;
  digType: "cstr" | "pfr";
  gasType: "ms" | "mb";
  wrapRef: React.RefObject<HTMLDivElement | null>;
  inspecting: boolean;
  onHotspots: (
    list: { id: string; x0: number; y0: number; x1: number; y1: number }[]
  ) => void;
}) {
  const { camera, size } = useThree();
  const placeCamera = useInspectionCamera(inspecting);
  const rootGroupRef = useRef<THREE.Group>(null);
  const digRef = useRef(digType);
  const gasRef = useRef(gasType);
  const tractorSource = useTractorModel();

  useEffect(() => {
    digRef.current = digType;
  }, [digType]);

  useEffect(() => {
    gasRef.current = gasType;
  }, [gasType]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (size.width > 860) {
      cam.setViewOffset(
        size.width,
        size.height,
        -0.15 * size.width,
        0,
        size.width,
        size.height
      );
    } else {
      cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  const engine = useMemo(() => {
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
            Math.max(seg || 40, Math.max(rt, rb) > 0.5 ? 40 : 14)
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
          new THREE.TubeGeometry(cv, n || 120, r, 10, false),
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

    const tractor = (p: THREE.Object3D, body?: string) => {
      const g = new THREE.Group();
      p.add(g);
      const W0 = wheels.length;
      wheel(0.6, 0.32, -0.7, 0.62, g);
      wheel(0.6, 0.32, -0.7, -0.62, g);
      wheel(0.35, 0.2, 1.0, 0.5, g);
      wheel(0.35, 0.2, 1.0, -0.5, g);
      box(2.2, 0.28, 0.5, C.ink, 0.15, 0.62, 0, g);
      box(1.3, 0.6, 0.62, body || C.feed, 0.7, 1.0, 0, g);
      box(0.9, 0.12, 0.4, body || C.feed, -0.7, 1.3, 0.62, g);
      box(0.9, 0.12, 0.4, body || C.feed, -0.7, 1.3, -0.62, g);
      box(0.9, 0.85, 0.95, C.methane, -0.62, 1.75, 0, g, {
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
      });
      box(1.1, 0.08, 1.1, C.ink, -0.62, 2.22, 0, g);
      return { g, W: wheels.slice(W0) };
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

    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * PI * 2,
        rx = 58 + Math.random() * 10,
        rz = 34 + Math.random() * 8;
      const x = 6 + Math.cos(a) * rx,
        z = 10 + Math.sin(a) * rz;
      if (z > 9 && z < 15 && x > 25) continue;
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      tg.scale.setScalar(1.1 + Math.random() * 0.6);
      root.add(tg);
      cyl(0.14, 0.2, 1.8, "#6b4f34", 0, 0.9, 0, tg, null, 8);
      const tCol = ["#4f7a32", "#5d8a3a", "#46702c"][i % 3];
      for (let k = 0; k < 4; k++) {
        const cm = sh(
          new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.9 + Math.random() * 0.4, 1),
            mat(tCol)
          )
        );
        cm.position.set(
          (Math.random() - 0.5) * 1.1,
          2.2 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.1
        );
        tg.add(cm);
      }
    }

    const DUST = (
      n: number,
      c: string,
      r?: number,
      op?: THREE.MeshStandardMaterialParameters
    ) =>
      Array.from({ length: n }, () => {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(r || 0.2, 8, 6),
          mat(c, op)
        );
        root.add(m);
        return m;
      });
    const BITS = (n: number, c: string, w: number, h: number, d: number) =>
      Array.from({ length: n }, () => box(w, h, d, c, 0, -5, 0, root));
    const along = (
      arr: THREE.Mesh[],
      curve: THREE.Curve<THREE.Vector3>,
      t: number,
      speed: number,
      on: boolean
    ) =>
      arr.forEach((m, i) => {
        m.visible = on;
        if (on)
          m.position.copy(
            curve.getPointAt((((i / arr.length + t * speed) % 1) + 1) % 1)
          );
      });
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
          box(0.16, fy, 0.16, MS, x + dx, fy / 2, z + dz, root);
      for (const dx of [-0.6, 0.6])
        box(0.14, 0.2, bz * 2 + 0.2, MS, x + dx, fy + 0.1, z, root);
      for (const dz of [-bz, bz])
        box(1.36, 0.18, 0.14, MS, x, fy + 0.1, z + dz, root);
      box(1.36, 0.05, 1.5, "#6d7a80", x, fy + 0.22, z, root);
      for (const dx of [-0.66, 0.66])
        for (const dz of [-0.72, 0.72])
          box(0.04, 0.75, 0.04, HRC, x + dx, fy + 0.6, z + dz, root);
      for (const dz of [-0.72, 0.72])
        box(1.36, 0.04, 0.04, HRC, x, fy + 0.96, z + dz, root);
      for (const dx of [-0.66, 0.66])
        box(0.04, 0.04, 1.48, HRC, x + dx, fy + 0.96, z, root);
      box(0.5, 0.4, 0.5, C.ink, x, fy + 0.45, z, root);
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
    cone(1.9, 1.5, FC[0], -38.4, 0, -6, root, 11);
    cone(1.2, 0.9, "#5d4129", -37.6, 0, -4.4, root, 9);
    cone(1.0, 0.7, "#5d4129", -37.8, 0, -7.8, root, 9);
    const PHX = -28.6;
    cyl(1.15, 0.45, 1.0, C.card, PHX, 2.1, -6, root, null, 4).rotation.y =
      PI / 4;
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
    box(0.5, 0.5, 0.5, C.ink, PHX, 1.35, -6.75, root);
    const sfBits = BITS(6, FC[0], 0.18, 0.14, 0.18);
    const B0 = belt(-26.5, 1.0, -24.0, 2.95, -6, 0.8);
    const b0Bits = BITS(10, FC[0], 0.22, 0.14, 0.22);

    const LD = tractor(root, C.feed);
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
    const pmFall = BITS(10, FC[0], 0.22, 0.18, 0.22);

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

    /* Line 3: Paddy straw */
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 3 - l; i++)
        for (let j = 0; j < 2; j++) {
          box(
            0.6,
            0.55,
            1.1,
            (i + j + l) % 2 ? "#c39a36" : "#d1a843",
            -36.6 + (j - 0.5) * 0.65,
            0.28 + l * 0.56,
            6 + (i - (2 - l) / 2) * 1.15,
            root
          );
        }
    const B3 = belt(-35.0, 0.55, -33.1, 1.5, 6, 1.0);
    box(1.6, 1.6, 1.4, C.feed, -32.2, 0.8, 6, root);
    const drum = new THREE.Group();
    drum.position.set(-32.2, 1.0, 6.75);
    root.add(drum);
    cyl(0.45, 0.45, 0.1, C.ink, 0, 0, 0, drum, null, 10).rotation.x = PI / 2;
    box(0.8, 0.1, 0.12, C.card, 0, 0, 0.06, drum);
    const B4 = belt(-31.3, 0.5, -30.1, 1.9, 6, 0.6);
    cyl(0.7, 0.7, 2.0, C.card, -29.3, 1.0, 6, root, null, 18);
    cone(0.7, 0.6, C.card, -29.3, 2.0, 6, root, 18);
    const B5 = belt(-28.6, 0.55, -24.0, 2.95, 6, 0.7);
    const bales = BITS(3, "#d1a843", 0.55, 0.35, 0.45);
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
    const shellSteel = "#abb6b5",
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

    const BUBG = new THREE.SphereGeometry(0.09, 6, 5),
      BUBM = mat(C.card, { transparent: true, opacity: 0.85 });
    const BUB = Array.from({ length: 50 }, () => {
      const th = TS + 0.12 + Math.random() * (TL - 0.24),
        rr = Math.sqrt(Math.random()) * (DR - 0.6);
      const m = new THREE.Mesh(BUBG, BUBM);
      dg.add(m);
      return {
        m,
        x: rr * Math.sin(th),
        z: rr * Math.cos(th),
        o: Math.random(),
        s: 0.25 + Math.random() * 0.3,
      };
    });

    /* PFR Option */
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
    box(PFL + 3.2, 0.3, PFW + 2.2, "#9aa29e", 0, 0.15, 0, PF);
    box(PFL, PFH, 0.3, "#e4e7e4", 0, PFH / 2 + 0.3, -PFW / 2, PF);
    for (const sx of [-1, 1])
      box(0.3, PFH, PFW, "#e4e7e4", (sx * PFL) / 2, PFH / 2 + 0.3, 0, PF);
    box(PFL, 0.25, PFW, "#e4e7e4", 0, PFH + 0.42, 0, PF);
    const fwGlass = new THREE.Mesh(
      new THREE.BoxGeometry(PFL, PFH, 0.1),
      mat("#d9e6ea", { transparent: true, opacity: 0.28, depthWrite: false })
    );
    fwGlass.position.set(0, PFH / 2 + 0.3, PFW / 2);
    PF.add(fwGlass);
    box(PFL + 1.8, 0.14, PFW + 1.6, "#4f5559", 0, PFH + 2.08, 0, PF);
    const PFP = PFX.map((x) => {
      box(0.7, 0.7, 0.6, "#2f4f8f", x, PFY + 0.3, PFW / 2 + 0.45, PF);
      const g = new THREE.Group();
      g.position.set(x, PFY, 0);
      PF.add(g);
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.z = (b * PI) / 2 + 0.35;
        g.add(arm);
        box(0.08, 1.95, 0.08, C.ink, 0, 1.0, 0, arm);
        box(0.5, 0.18, 0.6, C.feed, 0, 1.95, 0, arm);
      }
      return g;
    });
    const slPfr = new THREE.Mesh(
      new THREE.BoxGeometry(PFL - 0.4, PFS, PFW - 0.5),
      mat(C.soil, { transparent: true, opacity: 0.62, depthWrite: false })
    );
    slPfr.position.set(0, PFS / 2 + 0.35, 0);
    PF.add(slPfr);

    /* 2 Upgrading */
    const STEEL = "#9aa5a8",
      U1 = 5.5,
      U2 = 9.5,
      U3 = 11.6;
    const SM: THREE.MeshStandardMaterialParameters = {
      metalness: 0.55,
      roughness: 0.25,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    };
    const INNER: {
      x: number;
      z: number;
      r: number;
      h: number;
      up: THREE.Mesh[];
      dn: THREE.Mesh[];
    }[] = [];
    const vessel = (
      r: number,
      h: number,
      x: number,
      z: number,
      col: string,
      plats: number[],
      gasC: string,
      liqC: string
    ) => {
      cyl(r + 0.08, r + 0.08, 0.3, C.ink, x, 0.15, z, root, null, 20);
      cyl(r, r, h, col, x, h / 2, z, root, SM, 28);
      const top = new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 8, 0, PI * 2, 0, PI / 2),
        mat(col, { metalness: 0.6, roughness: 0.25 })
      );
      top.position.set(x, h, z);
      top.scale.y = 0.45;
      root.add(top);
      plats.forEach((y) => {
        const pl = new THREE.Mesh(
          new THREE.RingGeometry(r, r + 0.7, 28, 1, 0, PI * 1.4),
          mat("#7d8486", { side: THREE.DoubleSide })
        );
        pl.rotation.x = -PI / 2;
        pl.position.set(x, y, z);
        root.add(pl);
        const rl = new THREE.Mesh(
          new THREE.TorusGeometry(r + 0.68, 0.05, 6, 28, PI * 1.4),
          mat(YEL)
        );
        rl.rotation.x = -PI / 2;
        rl.position.set(x, y + 1, z);
        root.add(rl);
      });
      INNER.push({
        x,
        z,
        r,
        h,
        up: DUST(12, gasC, 0.12),
        dn: DUST(12, liqC, 0.07),
      });
    };

    vessel(1.6, 5, U1, 0, "#eef1ee", [], C.muted, C.sulfur);
    cyl(0.7, 0.7, 2.4, "#3f8f4e", 3.4, 1.2, -3.6, root, null, 20);

    const MS_GROUP = new THREE.Group();
    root.add(MS_GROUP);
    const vesselMS = (
      r: number,
      h: number,
      x: number,
      z: number,
      col: string,
      plats: number[],
      gasC: string,
      liqC: string
    ) => {
      cyl(r + 0.08, r + 0.08, 0.3, C.ink, x, 0.15, z, MS_GROUP, null, 20);
      cyl(r, r, h, col, x, h / 2, z, MS_GROUP, SM, 28);
      const top = new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 8, 0, PI * 2, 0, PI / 2),
        mat(col, { metalness: 0.6, roughness: 0.25 })
      );
      top.position.set(x, h, z);
      top.scale.y = 0.45;
      MS_GROUP.add(top);
      plats.forEach((y) => {
        const pl = new THREE.Mesh(
          new THREE.RingGeometry(r, r + 0.7, 28, 1, 0, PI * 1.4),
          mat("#7d8486", { side: THREE.DoubleSide })
        );
        pl.rotation.x = -PI / 2;
        pl.position.set(x, y, z);
        MS_GROUP.add(pl);
      });
      INNER.push({
        x,
        z,
        r,
        h,
        up: DUST(12, gasC, 0.12),
        dn: DUST(12, liqC, 0.07),
      });
    };
        vesselMS(0.9, 11, U2, 0, STEEL, [3.6, 7.2, 10.4], "#7fa6b8", C.methane);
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
    vesselMS(0.7, 9, U3, -2.2, STEEL, [4.2, 8.3], "#c9d3d1", C.methane);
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
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 2; c++) {
          cyl(0.26, 0.26, 3.8, C.methane, 0, 0.6 + r * 0.6, -0.4 + c * 0.8, mb, {
            transparent: true,
            opacity: 0.58,
          }, 14).rotation.z = PI / 2;
        }
    });
    const GP3m = poly([
      [12.75, 1.2, 0],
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
    const GP3b = poly([
      [14.45, 1.2, 3],
      [15.3, 1.2, 3],
    ]);
    [GP1, GP2, GP3b].forEach((c) => processPipe(c, 0.15, C.methane, root));
    addPipeFlanges(GP1Pts, 0.15, root);
    addPipeFlanges(GP2Pts, 0.15, root);
    const g1 = DUST(18, C.methane, 0.24),
      g2 = DUST(
        12,
        new THREE.Color(C.muted).lerp(new THREE.Color(C.methane), 0.5).getStyle(),
        0.24
      ),
      g3 = DUST(18, C.methane, 0.24),
      g3m = DUST(10, C.methane, 0.24),
      g3b = DUST(4, C.methane, 0.24),
      cwD = DUST(8, C.methane, 0.12),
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

    const NC = 4;
    const TK = new THREE.Group();
    root.add(TK);
    const TW0: { g: THREE.Group; r: number }[] = [];
    box(8.6, 0.25, 2.2, C.ink, -0.5, 1.0, 0, TK);
    box(3.6, 0.35, 1.6, C.ink, 4.9, 0.85, 0, TK);
    const CABC = "#c4471f";
    box(1.9, 2.0, 2.2, CABC, 4.75, 2.05, 0, TK);
    box(1.0, 1.0, 2.1, CABC, 6.15, 1.35, 0, TK);
    for (const x of [-3.6, -2.6, 3.9, 5.9])
      for (const z of [1.0, -1.0]) TW0.push(wheel(0.45, 0.3, x, z, TK));

    const cylG = new THREE.CylinderGeometry(0.18, 0.18, 1.96, 16);
    cylG.rotateX(PI / 2);
    const CAS = [-4.0, -2.0, 0, 2.0].map((x) => {
      const g = new THREE.Group();
      g.position.set(x, 0, 0);
      TK.add(g);
      const cm = mat("#f1f3f0").clone();
      const cs: THREE.Mesh[] = [];
      for (const y of [1.5, 1.9, 2.3, 2.7])
        for (const dx of [-0.76, -0.38, 0, 0.38, 0.76]) {
          const c = new THREE.Mesh(cylG, cm);
          c.position.set(dx, y, 0);
          c.castShadow = true;
          g.add(c);
          cs.push(c);
        }
      return { g, cs };
    });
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
    const t1Veh = makeVehicle(tractorSource, 0.72);
    T1Group.add(t1Veh.model);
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
    for (const sz of [-0.82, 0.82]) {
      const tw = cyl(0.38, 0.38, 0.24, "#252528", -0.1, 0.38, sz, spreader, null, 18);
      tw.rotation.x = PI / 2;
    }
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
    const t2Veh = makeVehicle(tractorSource, 0.72);
    T2Group.add(t2Veh.model);
    const t2Susp = createSuspensionState();

    const sprayer = new THREE.Group();
    sprayer.position.set(-2.35, 0, 0);
    T2Group.add(sprayer);
    box(1.9, 0.14, 1.35, C.ink, 0, 0.56, 0, sprayer);
    box(0.85, 0.08, 0.1, C.ink, 1.1, 0.52, 0, sprayer);
    for (const sz of [-0.76, 0.76]) {
      const tw = cyl(0.36, 0.36, 0.22, "#252528", -0.1, 0.36, sz, sprayer, null, 18);
      tw.rotation.x = PI / 2;
    }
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

    /* Hotspots */
    const HOT_DEFS: {
      id: string;
      c: [number, number, number] | (() => [number, number, number]);
      r: number;
    }[] = [
      { id: "loader", c: () => [LD.g.position.x, 1.4, -6], r: 2.4 },
      { id: "pmfeed", c: [-27.6, 1.8, -6], r: 1.6 },
      { id: "grinder", c: [-29.6, 1.2, 0], r: 1.6 },
      { id: "straw", c: [-30.8, 1.2, 6], r: 2.2 },
      { id: "mixtank", c: [TX, 1.4, 0], r: 1.8 },
      { id: "feedtank", c: [FTX, 1.6, 0], r: 2.0 },
      { id: "pd", c: [DX, 3.4, 0], r: 6.5 },
      { id: "abs", c: [8.5, 5, 0], r: 4 },
      { id: "gc", c: [14.9, 1.2, -0.7], r: 1.2 },
      { id: "xv", c: [14.2, 1.4, 3], r: 0.6 },
      { id: "scada", c: [19.2, 1.6, -4.6], r: 2.6 },
      { id: "comp", c: [16.8, 0.9, 3], r: 1.6 },
      { id: "gauge", c: [17.4, 2.7, 3.8], r: 0.6 },
      { id: "casc", c: () => [TK.position.x - 1, 2.4, TK.position.z], r: 3.5 },
      { id: "station", c: [SX, 2.4, SZ], r: 4.5 },
      { id: "sep", c: [0.3, 3, 11], r: 1.6 },
      { id: "fom", c: [2.6, 0.6, 11.6], r: 1.2 },
      { id: "lfom", c: [-4.6, 1.5, 12.4], r: 1.5 },
      { id: "field", c: [0, 0.5, 26], r: 9 },
    ];

    const KK = [0, 0.075, 0.185, 0.29, 0.338, 0.43, 0.555, 0.615, 0.64, 0.66, 0.68, 0.8, 0.95];
    const KP: ([number, number, number, number, number, number] | null)[] = [
      [8, 104, 16, 8, 0, 11],
      [-29, 14, 27, -29, 1, 2.5],
      [-11, 13, 25, -10, 5, 0],
      [9, 12, 24, 10.5, 4.6, 0],
      [13.4, 5.4, 9.6, 16.4, 1.7, -0.9],
      [17, 9, 21, 22, 1.6, 4],
      null,
      null,
      [8, 42, 59, 8, 1, 11],
      [-8, 16, 28, -9, 3, 2],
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

    let lastDigType = digRef.current;
    let lastGasType = gasRef.current;

    const step = (
      p: number,
      dt: number,
      tt: number,
      cam: THREE.PerspectiveCamera,
      W: number,
      H: number,
      aim: (position: THREE.Vector3, target: THREE.Vector3) => void
    ) => {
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

      if (PF.visible) {
        PFP.forEach((g) => (g.rotation.z -= dt * 0.45));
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
        if (ldLast !== null) spin(LD.W, Math.abs(x - ldLast));
        ldLast = x;
        bk.getWorldPosition(WV);
        pmFall.forEach((m, i) => {
          const s = (q - 0.47) / 0.14 - i * 0.05;
          m.visible = s > 0 && s < 1;
          if (m.visible)
            m.position.set(
              WV.x + 0.3 + Math.sin(i * 2) * 0.3,
              lerp(WV.y - 0.3, 1.9, s * s),
              -6 + Math.cos(i * 2) * 0.45
            );
        });
      }

      along(sfBits, SF, tt, 0.3, true);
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
      BUB.forEach((b) => {
        const q = (b.o + tt * b.s) % 1;
        b.m.position.set(b.x, 0.3 + q * (SH - 0.4), b.z);
        b.m.visible = g > 0.02;
        b.m.scale.setScalar(0.6 + 0.4 * g);
      });
      AG.forEach((a) => (a.rotation.y += dt * 1.4));
      dome.scale.y = 0.3; // The cutaway exposes a fixed steel roof.
      (dome.material as THREE.MeshPhysicalMaterial).color
        .copy(DC0)
        .lerp(DC1, g * 0.7);

      const chv = lerp(55, 98.4, u),
        open = chv >= 95;
      along(g1, GP1, tt, 0.09, g > 0.05);
      along(g2, GP2, tt, 0.12, u > 0.02);
      along(g3, GP3a, tt, 0.1, u > 0.02 && isMS);
      along(g3m, GP3m, tt, 0.25, u > 0.02 && !isMS);
      along(g3b, GP3b, tt, 0.6, u > 0.02 && open);
      along(cwD, CW, tt, 0.3, u > 0.02 && isMS);
      along(wD, WL, tt, 0.3, u > 0.02 && isMS);

      INNER.forEach((v) => {
        const von = u > 0.02 && (isMS || v.x === U1);
        v.up.forEach((m, i) => {
          const q = (i / v.up.length + tt * 0.3) % 1;
          m.visible = von;
          m.position.set(
            v.x + Math.sin(i * 2.3) * v.r * 0.55,
            0.5 + q * (v.h - 1),
            v.z + Math.cos(i * 2.3) * v.r * 0.55
          );
        });
        v.dn.forEach((m, i) => {
          const q = (i / v.dn.length + tt * 0.45) % 1;
          m.visible = von;
          m.position.set(
            v.x + Math.cos(i * 1.7) * v.r * 0.6,
            v.h - 0.5 - q * (v.h - 1),
            v.z + Math.sin(i * 1.7) * v.r * 0.6
          );
        });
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
        (c.cs[0].material as THREE.MeshStandardMaterial).color
          .set("#f1f3f0")
          .lerp(new THREE.Color(C.methane), f * 0.55);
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
        t1Veh.roll(Math.abs(fxPos - lastF[0]));
        t2Veh.roll(Math.abs(sxPos - lastF[1]));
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
      for (let i = 0; i < GRANULE_COUNT; i++) {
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
      fomGranules.instanceMatrix.needsUpdate = true;

      // Fluid-gravity spray physics for LFOM liquid mist from 8 boom nozzles
      for (let i = 0; i < MIST_COUNT; i++) {
        if (!moving) {
          fieldDummy.scale.setScalar(0);
        } else {
          const nozzleIdx = i % nozzleZ.length;
          const dropPhase = ((Math.floor(i / nozzleZ.length) / (MIST_COUNT / nozzleZ.length)) + tt * 2.6) % 1;
          const fallT = dropPhase * 0.52;
          const gy = Math.max(0.05, 1.32 - 0.5 * G_ACCEL * fallT * fallT);
          const fanZ = (hsh(i, 23) - 0.5) * 0.55 * dropPhase;
          const fanX = (hsh(i, 29) - 0.5) * 0.35 * dropPhase;
          fieldDummy.position.set(sxPos - 3.4 + fanX, gy, 26 + nozzleZ[nozzleIdx] + fanZ);
          fieldDummy.rotation.set(0, 0, 0);
          fieldDummy.scale.setScalar(0.75 + dropPhase * 0.5);
        }
        fieldDummy.updateMatrix();
        lfomMist.setMatrixAt(i, fieldDummy.matrix);
      }
      lfomMist.instanceMatrix.needsUpdate = true;

      const phase = (p - B[st]) / (B[st + 1] - B[st]);
      const travel = reducedMotion.matches || W <= 860 ? 1 : ss(clamp(phase / 0.5));
      const cameraProgress = lerp(st ? stops[st - 1] : 0, stops[st], travel);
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
      const k = first || reducedMotion.matches || W <= 860 ? 1 : 1 - Math.exp(-dt * 3.4);
      first = false;
      camP.lerp(tP, k);
      camL.lerp(tL, k);
      aim(camP, camL);

      const out: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
      const fy = H / (2 * Math.tan((cam.fov * PI) / 360));
      HOT_DEFS.forEach((h) => {
        const c = typeof h.c === "function" ? h.c() : h.c;
        PV.set(c[0], c[1], c[2]).project(cam);
        if (PV.z > 1 || Math.abs(PV.x) > 1.02 || Math.abs(PV.y) > 1.02) return;
        const qx = (PV.x * 0.5 + 0.5) * W;
        const qy = (-PV.y * 0.5 + 0.5) * H;
        const dist = cam.position.distanceTo(PV.set(c[0], c[1], c[2]));
        const r = Math.max(16, Math.min(220, (h.r * fy) / Math.max(0.1, dist)));
        out.push({ id: h.id, x0: qx - r, y0: qy - r, x1: qx + r, y1: qy + r });
      });
      return out;
    };

    return { root, step };
  }, [tractorSource]);

  const hotElsRef = useRef<HTMLDivElement[]>([]);
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const els: HTMLDivElement[] = [];
    for (let i = 0; i < 20; i++) {
      const e = document.createElement("div");
      e.className = "hot3 p3ov";
      e.textContent = "i";
      e.hidden = true;
      wrap.appendChild(e);
      els.push(e);
    }
    hotElsRef.current = els;
    return () => {
      els.forEach((e) => e.remove());
    };
  }, [wrapRef]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta) * 0.56;
    const out = engine.step(
      pSRef.current,
      dt,
      state.clock.elapsedTime * 0.56,
      state.camera as THREE.PerspectiveCamera,
      state.size.width,
      state.size.height,
      placeCamera
    );
    onHotspots(out);
    hotElsRef.current.forEach((el, i) => {
      const h = out[i];
      if (!h) {
        el.hidden = true;
        return;
      }
      const r = (h.x1 - h.x0) / 2;
      const cx = (h.x0 + h.x1) / 2;
      const cy = (h.y0 + h.y1) / 2;
      const mx = cx + r * 0.62;
      const my = cy - r * 0.62;
      if (
        r < 20 ||
        mx < 10 ||
        my < 10 ||
        mx > state.size.width - 10 ||
        my > state.size.height - 10
      ) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.style.transform = `translate(${(mx - 11).toFixed(1)}px,${(my - 11).toFixed(1)}px)`;
    });
  });

  return (
    <>
      <StudioEnvironment
        sunPosition={[-18, 36, 28]}
        shadowBounds={48}
        fogNear={120}
        fogFar={300}
      />
      <primitive ref={rootGroupRef} object={engine.root} />
    </>
  );
}

export function PlantScene() {
  const secRef = useRef<HTMLElement>(null);
  const { visible, visited } = useSceneVisibility(secRef);
  const [inspecting, setInspecting] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const ch4Ref = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const hudSRef = useRef<HTMLElement>(null);
  const hudURef = useRef<HTMLSpanElement>(null);

  const [curStage, setCurStage] = useState(0);
  const [digType, setDigType] = useState<"cstr" | "pfr">("cstr");
  const [gasType, setGasType] = useState<"ms" | "mb">("ms");
  const [tip, setTip] = useState<{
    title: string;
    desc: string;
    left: number;
    top: number;
    width: number;
  } | null>(null);

  const pSRef = useRef(0);
  const curStageRef = useRef(-1);
  const hsRef = useRef<{ id: string; x0: number; y0: number; x1: number; y1: number }[]>(
    []
  );
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const sec = secRef.current;
    const wrap = wrapRef.current;
    if (!sec || !wrap) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let pinned = false;
    const findHot = (e: PointerEvent | MouseEvent) => {
      const r = wrap.getBoundingClientRect();
      const x = e.clientX - r.left,
        y = e.clientY - r.top;
      const L = hsRef.current;
      for (let i = L.length - 1; i >= 0; i--) {
        const h = L[i];
        if (x >= h.x0 - 6 && x <= h.x1 + 6 && y >= h.y0 - 6 && y <= h.y1 + 6)
          return { h, x, y, W: r.width, H: r.height };
      }
      return { h: null, x, y, W: r.width, H: r.height };
    };
    const showHot = (f: ReturnType<typeof findHot>) => {
      if (!f.h || !INFO[f.h.id]) return;
      const [title, desc] = INFO[f.h.id];
      const w = Math.min(300, f.W - 24);
      let left = f.x + 16;
      if (left + w > f.W - 8) left = Math.max(8, f.x - w - 16);
      let top = f.y + 16;
      if (top + 120 > f.H - 8) top = Math.max(8, f.y - 120 - 16);
      setTip({ title, desc, left, top, width: w });
    };
    const onPMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const f = findHot(e);
      wrap.style.cursor = f.h ? "pointer" : "";
      if (pinned) return;
      if (f.h) showHot(f);
      else setTip(null);
    };
    const onPLeave = () => {
      if (!pinned) setTip(null);
    };
    const onPClick = (e: MouseEvent) => {
      const f = findHot(e);
      if (f.h) {
        showHot(f);
        pinned = true;
      } else {
        setTip(null);
        pinned = false;
      }
    };
    const onScrollHide = () => {
      pinned = false;
      setTip(null);
    };

    wrap.addEventListener("pointermove", onPMove);
    wrap.addEventListener("pointerleave", onPLeave);
    wrap.addEventListener("click", onPClick);
    window.addEventListener("scroll", onScrollHide, { passive: true });

    let lastNow = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const r = sec.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
      pSRef.current += (target - pSRef.current) * (reduce ? 1 : Math.min(1, dt * 4));
      const pS = pSRef.current;

      let st = B.findIndex((b, i) => i < 8 && pS < B[i + 1]);
      if (st < 0) st = 7;
      if (st !== curStageRef.current) {
        curStageRef.current = st;
        setCurStage(st);
        if (hudSRef.current) hudSRef.current.textContent = String(st + 1);
        if (hudURef.current) {
          hudURef.current.textContent = UNITS[st];
          animateHudPop(hudURef.current);
        }
      }

      if (railRef.current) {
        [...railRef.current.children].forEach((el, i) => {
          const b = el.querySelector("b");
          if (b) {
            (b as HTMLElement).style.transform = `scaleX(${clamp(
              (pS - B[i]) / (B[i + 1] - B[i])
            )})`;
          }
        });
      }

      const u = ss(clamp((pS - 0.27) / 0.09));
      const bar = ss(clamp((pS - 0.385) / 0.09));
      if (ch4Ref.current) {
        ch4Ref.current.textContent =
          (u >= 0.999 ? ">98" : lerp(55, 98.4, u).toFixed(1)) + "%";
      }
      if (barRef.current) {
        barRef.current.textContent = String(Math.round(250 * bar));
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      wrap.removeEventListener("pointermove", onPMove);
      wrap.removeEventListener("pointerleave", onPLeave);
      wrap.removeEventListener("click", onPClick);
      window.removeEventListener("scroll", onScrollHide);
    };
  }, []);

  const jumpTo = (i: number) => {
    setInspecting(false);
    const sec = secRef.current;
    if (!sec) return;
    const frac = i === B.length - 2 ? 0.97 : B[i] + (B[i + 1] - B[i]) * 0.55;
    const top =
      sec.getBoundingClientRect().top +
      window.scrollY +
      (sec.offsetHeight - window.innerHeight) * frac;
    scrollTo(top, { duration: 1.35, immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  };

  const dprMax = isLiteDevice() ? 1.5 : 2;

  return (
    <>
      <div className="wrap partHead">
        <div className="no">02</div>
        <div>
          <h2>Run the plant: every feedstock to fuel and fertiliser</h2>
          <p>
            Every feedstock goes into the same plant: digestion, gas upgrading,
            compression and dispatch, with the manure going back to the fields.
            Scroll to run it, and tap any <b>i</b> marker to learn more.
          </p>
        </div>
      </div>

      <section
        ref={secRef}
        className="scene"
        id="scene"
        aria-label="CBG process walkthrough"
      >
        <div className="stage">
          <div className="copy">
            <div className="guideIntro" aria-live="polite">
              <span className="guideRoute" data-stream={curStage < 2 ? "slurry" : curStage < 5 ? "gas" : curStage < 7 ? "digestate" : "all"}>{GUIDE[curStage][2]}</span>
              <h2 key={curStage}>{GUIDE[curStage][0]}</h2>
              <p key={GUIDE[curStage][0]}>{GUIDE[curStage][1]}</p>
            </div>
            <details key={curStage} className="guideDetails" data-lenis-prevent>
              <summary>Equipment and process details</summary>
            <div className="panels">
              <article className={`panel${curStage === 0 ? " on" : ""}`}>
                <div className="step">
                  <em>01</em>Feed &middot; 3 lines, 3 mixing tanks
                </div>
                <h2>Three feeds, three mixing tanks.</h2>
                <p>
                  <b>Press mud</b>: a tractor loader tips it into a{" "}
                  <b>hopper</b>, a <b>screw feeder</b> meters it onto a{" "}
                  <b>conveyor</b>, and the conveyor fills mixing tank 1.{" "}
                  <b>Napier</b> goes through a <b>grinder</b> and up a belt into
                  tank 2. <b>Paddy straw</b> bales are shredded, hammer-milled
                  and soaked with recycled digestate in tank 3. All three
                  slurries flow into one <b>feeding tank</b>, which feeds the
                  digester.
                </p>
                <div className="readout">
                  <span className="v">25</span>
                  <span className="k">kg press mud per kg of CBG</span>
                </div>
                <div className="chips">
                  <span>Napier 23</span>
                  <span>Paddy straw 10</span>
                </div>
              </article>

              <article className={`panel${curStage === 1 ? " on" : ""}`}>
                <div className="step">
                  <em>02</em>Digestion
                </div>
                <h2>A central agitator, plus four side mixers.</h2>
                <p>
                  A patented <b>CSTR biodigester</b> (Raj MudX) with a fixed
                  steel roof. The <b>central agitator</b>, driven from the roof,
                  is the core of the CSTR.{" "}
                  <b>Four fully submerged side mixers</b>, each on a mast from
                  the roof to the floor, add to it, so the slurry stays evenly
                  mixed at mesophilic temperature.
                </p>
                <div className="chips">
                  <span>CSTR</span>
                  <span>Central agitator</span>
                  <span>4 submersible mixers</span>
                  <span>Mesophilic</span>
                </div>
              </article>

              <article className={`panel${curStage === 2 ? " on" : ""}`}>
                <div className="step">
                  <em>03</em>Gas cleaning
                </div>
                <h2>Clean it, check it, then compress it.</h2>
                <p>
                  The patented <b>biochemical / redox scrubber</b> removes
                  hydrogen sulphide, then <b>METHASCRUB&trade;</b> chilled-water
                  scrubbing removes carbon dioxide (our <b>METHARANE&trade;</b>{" "}
                  membrane unit is the option). An{" "}
                  <b>online gas chromatograph</b> checks the gas continuously
                  and reports to the <b>SCADA control room</b>. If methane is
                  below <b>95%</b>, the <b>auto shut-off valve</b> closes and no
                  gas reaches the compressor.
                </p>
                <div className="readout">
                  <span className="v" id="ch4" ref={ch4Ref}>
                    55.0%
                  </span>
                  <span className="k">
                    methane in the gas &middot; valve opens at 95%
                  </span>
                </div>
                <div className="chips">
                  <span>GOBARdhan compliant</span>
                  <span>Online GC</span>
                  <span>SCADA</span>
                  <span>Auto shut-off</span>
                </div>
              </article>

              <article className={`panel${curStage === 3 ? " on" : ""}`}>
                <div className="step">
                  <em>04</em>Compression
                </div>
                <h2>Squeezed to 250 bar.</h2>
                <p>
                  Upgraded gas is compressed and filled straight into the{" "}
                  <b>small cylinder cascades fixed on the truck</b>, one cascade
                  after another.
                </p>
                <div className="readout">
                  <span className="v" id="bar" ref={barRef}>
                    0
                  </span>
                  <span className="k">bar of pressure</span>
                </div>
              </article>

              <article className={`panel${curStage === 4 ? " on" : ""}`}>
                <div className="step">
                  <em>05</em>Dispatch
                </div>
                <h2>Off to Raj Refueling Station.</h2>
                <p>
                  With every cascade full, the truck drives to{" "}
                  <b>Raj Refueling Station</b>. There the gas is{" "}
                  <b>unloaded</b> from the cascades into the station, and the
                  dispenser fills vehicles.
                </p>
                <div className="chips">
                  <span>Cascades fixed on the truck</span>
                  <span>Unloaded at the station</span>
                  <span>Vehicle refuelling</span>
                </div>
              </article>

              <article className={`panel${curStage === 5 ? " on" : ""}`}>
                <div className="step">
                  <em>06</em>Manure
                </div>
                <h2>The leftovers become manure.</h2>
                <p>
                  Digested slurry is separated into{" "}
                  <b>Fermented Organic Manure (FOM)</b> and{" "}
                  <b>Liquid FOM (LFOM)</b>, a second product line from the same
                  plant. Part of the <b>LFOM is recirculated</b> back to the
                  mixing tanks to make fresh slurry, which saves water.
                </p>
                <div className="chips">
                  <span>FOM</span>
                  <span>LFOM</span>
                  <span>LFOM recirculation</span>
                  <span>Compliance &amp; marketing support</span>
                </div>
              </article>

              <article className={`panel${curStage === 6 ? " on" : ""}`}>
                <div className="step">
                  <em>07</em>Field use &middot; FOM &amp; LFOM
                </div>
                <h2>Back to the soil. Back to the plant.</h2>
                <p>
                  <b>FOM</b> is spread on the soil, and <b>LFOM</b> is sprayed
                  on the <b>Napier</b> crop. That Napier is harvested and goes
                  back into the plant as feedstock, closing the loop: a{" "}
                  <b>circular economy</b>.
                </p>
                <div className="chips">
                  <span>FOM &middot; soil</span>
                  <span>LFOM &middot; Napier crop</span>
                  <span>Circular economy</span>
                </div>
              </article>

              <article className={`panel${curStage === 7 ? " on" : ""}`}>
                <div className="step">
                  <em>08</em>Full plant
                </div>
                <h2>One plant. Fuel and fertiliser.</h2>
                <p>
                  Designed, fabricated and commissioned by Raj Process from its
                  own units in Pune and Satara. Installations span{" "}
                  <b>India, Brazil, Africa and Southeast Asia</b>.
                </p>
                <div className="chips">
                  <span>EPC</span>
                  <span>In-house fabrication</span>
                  <span>After-sales</span>
                </div>
              </article>
            </div>

            </details>
            <div className="guideNav">
              <button type="button" disabled={!curStage} onClick={() => jumpTo(curStage - 1)}>← Previous</button>
              <span>{curStage + 1} / 8</span>
              <button type="button" disabled={curStage === 7} onClick={() => jumpTo(curStage + 1)}>Next →</button>
            </div>
            <div className="rail" id="rail" ref={railRef}>
              {[
                "Feed",
                "Digest",
                "Upgrade",
                "Compress",
                "Dispatch",
                "Manure",
                "Field",
                "Plant",
              ].map((label, i) => (
                <div
                  key={label}
                  className={curStage === i ? "cur" : undefined}
                  role="button"
                  tabIndex={0}
                  aria-current={curStage === i ? "step" : undefined}
                  aria-label={`Stage ${i + 1}: ${label}`}
                  title="Jump to this step"
                  onClick={() => jumpTo(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      jumpTo(i);
                    }
                  }}
                >
                  <i>
                    <b />
                  </i>
                  {label}
                </div>
              ))}
            </div>
          </div>

          <InspectionToggle active={inspecting} onChange={setInspecting} />
          <div className="canvasWrap" ref={wrapRef} data-lenis-prevent={inspecting || undefined}>
            {visited && <Canvas
              frameloop={visible ? "always" : "never"}
              shadows
              dpr={[1, dprMax]}
              camera={{ position: [-27, 17, 26], fov: 40, near: 0.3, far: 700 }}
              gl={{ antialias: true, powerPreference: "high-performance" }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            >
              <PlantWorld
                inspecting={inspecting}
                pSRef={pSRef}
                digType={digType}
                gasType={gasType}
                wrapRef={wrapRef}
                onHotspots={(list) => {
                  hsRef.current = list;
                }}
              />
            </Canvas>}

            <div className="tapHint" aria-hidden="true">
              <b>i</b>Tap a marker to learn more
            </div>
            <div className="gob">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="gobImg"
                src="/images/gobardhan.webp"
                alt="GOBARdhan"
                width={311}
                height={120}
              />
              <span>
                <b>Compliant</b>
                <br />
                plant
              </span>
            </div>
            <div className="hud" aria-hidden="true">
              Sheet <b id="hudS" ref={hudSRef}>1</b> / 8
              <br />
              <span id="hudU" ref={hudURef}>
                Feed lines
              </span>
            </div>
            {tip && (
              <div
                className="tip"
                role="status"
                style={{
                  left: `${tip.left}px`,
                  top: `${tip.top}px`,
                  width: `${tip.width}px`,
                }}
              >
                <b>{tip.title}</b>
                <span>{tip.desc}</span>
              </div>
            )}
          </div>

          <div className="digSw" role="group" aria-label="Digester type">
            <span>Digester</span>
            <button
              type="button"
              aria-pressed={digType === "cstr"}
              onClick={() => setDigType("cstr")}
            >
              CSTR · patented
            </button>
            <button
              type="button"
              aria-pressed={digType === "pfr"}
              onClick={() => setDigType("pfr")}
            >
              Plug flow · option
            </button>
          </div>

          <div
            className="digSw gasSw"
            role="group"
            aria-label="Gas upgrading type"
          >
            <span>Gas upgrading</span>
            <button
              type="button"
              aria-pressed={gasType === "ms"}
              onClick={() => setGasType("ms")}
            >
              METHASCRUB™ water scrubbing
            </button>
            <button
              type="button"
              aria-pressed={gasType === "mb"}
              onClick={() => setGasType("mb")}
            >
              METHARANE™ membrane
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
