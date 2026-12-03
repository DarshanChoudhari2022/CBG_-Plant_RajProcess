"use client";

import { InspectionToggle } from "./InspectionToggle";
import { useInspectionCamera } from "./r3f/useInspectionCamera";

import { Tractor } from "./r3f/Tractor";
import { useSceneVisibility } from "@/lib/useSceneVisibility";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneLabel } from "./r3f/SceneLabel";

import * as THREE from "three";
import { brandTex, clamp, lerp, ss } from "@/lib/threeKit";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { animateCutPulse3D, animateHudPop } from "@/lib/anime3d";
import {
  createSuspensionState,
  sampleFarmSurface,
  stepVehiclePhysics,
} from "@/lib/vehiclePhysics";
import { StudioEnvironment } from "./r3f/StudioEnvironment";
import { useSmoothScroll } from "./SmoothScrollProvider";

const FB = [0, 0.2, 0.3, 0.56, 0.85, 1];
const FUNITS = [
  "Land preparation",
  "Paired-row planting",
  "First cut · day 90",
  "Ratoon cuts · every 60 days",
  "To the CBG plant",
];
const CUTS = [
  { ps: 0.48, pe: 0.56, day: 90, n: 1 },
  { ps: 0.65, pe: 0.72, day: 150, n: 2 },
  { ps: 0.78, pe: 0.85, day: 210, n: 3 },
];
const DAYK: [number, number][] = [
  [0.2, 0],
  [0.3, 0],
  [0.48, 90],
  [0.56, 90],
  [0.65, 150],
  [0.72, 150],
  [0.78, 210],
  [0.85, 210],
  [1, 215],
];

function dayAt(p: number) {
  if (p <= DAYK[0][0]) return 0;
  for (let i = 0; i < DAYK.length - 1; i++) {
    const [a, da] = DAYK[i];
    const [b, db] = DAYK[i + 1];
    if (p <= b) return lerp(da, db, (p - a) / (b - a));
  }
  return DAYK[DAYK.length - 1][1];
}

const PAIRZ = [-2.52, -0.84, 0.84, 2.52];
const LANEZ = [-3.36, -1.68, 0, 1.68, 3.36];
const X0 = -14.5;
const X1 = 14.5;
const FL = 38;
const FW = 12;
const PLANT = [0.2, 0.3];

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function hgt(x: number, z: number, s: number) {
  if (s <= 0)
    return (
      (0.11 *
        (Math.sin(x * 2.1) +
          Math.sin(z * 1.7 + 1) +
          Math.sin(x * 0.7 + z * 1.3))) /
        3 +
      0.08 * hash(Math.round(x * 3), Math.round(z * 3))
    );
  if (s === 1) return 0.015 * Math.sin(x * 3);
  if (s === 2)
    return (
      0.015 * Math.sin(x * 3) -
      0.07 * Math.pow(Math.max(0, Math.cos(z * 2.6)), 10)
    );
  if (s === 3) return 0.13 * Math.abs(Math.sin(z * 4));
  if (s === 4)
    return 0.05 * Math.abs(Math.sin(z * 9)) + 0.02 * Math.sin(x * 5);
  return 0.012 * Math.sin(x * 11 + z * 7);
}

function rigPose(ff: number) {
  const seg = Math.min(3.9999, ff * 4);
  const k = Math.floor(seg);
  const t = seg - k;
  const dir = k % 2 ? -1 : 1;
  // Keep tractor + rear implements strictly inside the 38m farmland plot ([-19, 19])
  const xs = dir > 0 ? X0 + 0.5 : X1 - 0.5;
  const xe = dir > 0 ? X1 - 0.5 : X0 + 0.5;
  if (t < 0.85 || k === 3)
    return {
      x: lerp(xs, xe, clamp(t / 0.85)),
      z: PAIRZ[k],
      yaw: dir > 0 ? 0 : Math.PI,
      dir,
      k,
      tf: clamp(t / 0.85),
    };
  const a = ((t - 0.85) / 0.15) * Math.PI;
  return {
    x: xe + dir * 0.8 * Math.sin(a),
    z: PAIRZ[k] + 0.84 * (1 - Math.cos(a)),
    yaw: dir > 0 ? -a : Math.PI + a,
    dir,
    k,
    tf: 1,
  };
}

function passed(
  rp: ReturnType<typeof rigPose> | null,
  j: number,
  x: number,
  ah = -0.03
) {
  if (!rp) return false;
  if (j < rp.k) return true;
  if (j > rp.k) return false;
  const u = (x - X0) / (X1 - X0);
  return rp.dir > 0 ? u < rp.tf + ah : 1 - u < rp.tf + ah;
}

function FarmWorld({
  pRef,
  onLabelState,
  inspecting,
}: {
  pRef: React.MutableRefObject<number>;
  inspecting: boolean;
  onLabelState: (s: { day: number }) => void;
}) {
  const { camera, size } = useThree();
  const placeCamera = useInspectionCamera(inspecting);
  const suspRef = useRef(createSuspensionState());

  const soilPBR = useMemo(() => createTerrainPBR("soil", 12, 4), []);

  const grassPBR = useMemo(() => createTerrainPBR("grass", 42), []);
  const asphaltPBR = useMemo(() => createTerrainPBR("asphalt", 25, 1), []);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (size.width > 860) {
      cam.setViewOffset(size.width, size.height, -0.15 * size.width, 0, size.width, size.height);
    } else {
      cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  /* Displaced Soil Geometry */
  const soilGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(FL, FW, 152, 48);
    g.rotateX(-Math.PI / 2);
    const sp = g.attributes.position;
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(sp.count * 3), 3));
    return g;
  }, []);

  const dry = useMemo(
    () =>
      new THREE.Color("#eee1cd"),
    []
  );
  const wet = useMemo(
    () =>
      new THREE.Color("#c6ad93"),
    []
  );
  const soilKeyRef = useRef("");

  /* Napier Clump Geometry + Instances */
  const CL = useMemo(() => {
    const arr: { x: number; z: number; j: number; v: number }[] = [];
    PAIRZ.forEach((pz, j) => {
      for (const dz of [-0.23, 0.23]) {
        for (let x = X0; x <= X1 + 0.01; x += 0.5) {
          arr.push({
            x: x + (hash(x, pz + dz) - 0.5) * 0.12,
            z: pz + dz + (hash(pz, x) - 0.5) * 0.05,
            j,
            v: 0.85 + 0.3 * hash(x * 3, dz),
          });
        }
      }
    });
    return arr;
  }, []);

  const clumpGeo = useMemo(() => {
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    // A folded midrib gives each tapering leaf two surfaces that catch light differently.
    for (let leaf = 0; leaf < 14; leaf++) {
      const angle = leaf * 2.4;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const height = 0.70 + 0.30 * hash(leaf, 3);
      const reach = 0.22 + 0.36 * hash(leaf, 4);
      const first = positions.length / 3;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const spread = 0.035 + reach * t * t;
        const y = height * (t - 0.28 * t ** 3);
        const width = (0.018 + Math.sin(Math.PI * t) * 0.038) * (1 - t * 0.98);
        for (const edge of [-1, 0, 1]) {
          positions.push(dx * spread - dz * edge * width,
            y + (edge === 0 ? width * 0.35 : 0), dz * spread + dx * edge * width);
          const light = 0.48 + 0.48 * t + (edge === 0 ? 0.12 : 0);
          colors.push(light, light, light * 0.85);
        }
        if (j < 8) {
          const base = first + j * 3;
          indices.push(base, base + 3, base + 1, base + 1, base + 3, base + 4,
            base + 1, base + 4, base + 2, base + 2, base + 4, base + 5);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, []);

  const grassRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = grassRef.current;
    if (!im) return;
    const gcol = new THREE.Color("#59843b");
    CL.forEach((c, i) => im.setColorAt(i, gcol.clone().multiplyScalar(c.v)));
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [CL]);

  const spoutCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.55, 1.5, 0),
        new THREE.Vector3(1.2, 3.1, 0.35),
        new THREE.Vector3(-1.5, 3.4, 0.35),
        new THREE.Vector3(-3.7, 2.6, 0),
      ]),
    []
  );

  const farmSignTex = useMemo(
    () =>
      brandTex("RAJ FARM", "Napier energy crop for CBG", {
        w: 1024,
        h: 512,
        stack: true,
        ls: 0.3,
        fs: 0.2,
      }),
    []
  );

  const gateSignTex = useMemo(() => {
    const sc = document.createElement("canvas");
    sc.width = 1024;
    sc.height = 256;
    const sx = sc.getContext("2d")!;
    sx.fillStyle = "#14302b";
    sx.fillRect(0, 0, 1024, 256);
    sx.fillStyle = "#ffffff";
    sx.font = "bold 92px Calibri, Carlito, sans-serif";
    sx.textAlign = "center";
    sx.textBaseline = "middle";
    sx.fillText("RAJ PROCESS", 512, 90);
    sx.font = "bold 64px Calibri, Carlito, sans-serif";
    sx.fillText("CBG PLANT \u2192", 512, 184);
    const t = new THREE.CanvasTexture(sc);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  const rigRef = useRef<THREE.Group>(null);
  const impRefs = useRef<(THREE.Group | null)[]>([]);
  const plRef = useRef<THREE.Group>(null);
  const hvRef = useRef<THREE.Group>(null);
  const trlRef = useRef<THREE.Group>(null);
  const fillRef = useRef<THREE.Mesh>(null);
  const drumRef = useRef<THREE.Mesh>(null);
  const chipRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wheelRefs = useRef<{ g: THREE.Group | null; r: number }[]>([]);
  const discRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lstripRefs = useRef<(THREE.Mesh | null)[]>([]);

  const labelPassRef = useRef<HTMLDivElement>(null);
  const labelPlantRef = useRef<HTMLDivElement>(null);
  const labelCutRef = useRef<HTMLDivElement>(null);
  const labelGateRef = useRef<HTMLDivElement>(null);
  const labelRowRef = useRef<HTMLDivElement>(null);
  const labelLaneRef = useRef<HTMLDivElement>(null);

  const camP = useRef(new THREE.Vector3(-24, 10, 18));
  const camL = useRef(new THREE.Vector3(0, 1, 0));
  const tP = useRef(new THREE.Vector3());
  const tL = useRef(new THREE.Vector3());
  const lastX = useRef<number | null>(null);
  const lastZ = useRef(0);
  const firstRef = useRef(true);

  const M4 = useMemo(() => new THREE.Matrix4(), []);
  const Q = useMemo(() => new THREE.Quaternion(), []);
  const V = useMemo(() => new THREE.Vector3(), []);
  const S = useMemo(() => new THREE.Vector3(), []);
  const AX = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tc = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const time = state.clock.elapsedTime * 0.52;
    const p = pRef.current;
    const D = dayAt(p);
    onLabelState({ day: Math.round(D) });

    let mode = "grow";
    let rp: ReturnType<typeof rigPose> | null = null;
    let ev = -1;
    let pass = -1;

    if (p < 0.2) mode = "prep";
    else if (p < PLANT[1]) {
      mode = "plant";
      rp = rigPose(clamp((p - PLANT[0]) / (PLANT[1] - PLANT[0])));
    } else if (p >= 0.85) {
      mode = "haul";
    } else {
      CUTS.forEach((c, i) => {
        if (p >= c.ps && p <= c.pe) {
          mode = "cut";
          ev = i;
          rp = rigPose((p - c.ps) / (c.pe - c.ps));
        }
      });
    }

    const rig = rigRef.current;
    if (rig) {
      let stAt: (x: number) => number;
      if (mode === "prep") {
        const s5 = (p / 0.2) * 5;
        pass = Math.min(4, Math.floor(s5));
        const f = s5 - pass;
        const dir = pass % 2 ? -1 : 1;
        // Keep tractor + rear implements strictly inside the 38m farmland plot ([-19, 19])
        const tx = dir > 0 ? lerp(X0 - 0.8, X1 + 0.8, f) : lerp(X1 + 0.8, X0 - 0.8, f);
        rig.position.set(tx, 0, 0);
        rig.rotation.y = dir > 0 ? 0 : Math.PI;
        stAt = (x) =>
          pass + (dir > 0 ? (x < tx - 1.5 ? 1 : 0) : x > tx + 1.5 ? 1 : 0);
      } else {
        stAt = () => 5;
      }

      const key =
        mode === "prep" ? pass + ":" + Math.round(rig.position.x * 4) : "done";
      if (key !== soilKeyRef.current) {
        soilKeyRef.current = key;
        const sp = soilGeo.attributes.position;
        const cols = soilGeo.attributes.color.array as Float32Array;
        for (let i = 0; i < sp.count; i++) {
          const x = sp.getX(i);
          const z = sp.getZ(i);
          const s = stAt(x);
          sp.setY(i, hgt(x, z, s));
          tc.copy(s <= 0 ? dry : wet);
          if (s >= 5) tc.lerp(dry, 0.15);
          const v = 0.92 + 0.16 * hash(x, z);
          cols[i * 3] = tc.r * v;
          cols[i * 3 + 1] = tc.g * v;
          cols[i * 3 + 2] = tc.b * v;
        }
        sp.needsUpdate = true;
        soilGeo.attributes.color.needsUpdate = true;
        soilGeo.computeVertexNormals();
      }

      const im = grassRef.current;
      if (im) {
        const nowSec = state.clock.getElapsedTime();
        for (let i = 0; i < CL.length; i++) {
          const c = CL[i];
          let h = 0;
          const planted =
            p >= PLANT[1] || (mode === "plant" && passed(rp, c.j, c.x));
          if (planted) {
            let lastD = 0;
            let re = false;
            CUTS.forEach((ct, k) => {
              if (
                p > ct.pe ||
                (mode === "cut" && ev === k && passed(rp, c.j, c.x, 0.055))
              ) {
                lastD = ct.day;
                re = true;
              }
            });
            const g = clamp((D - lastD) / (re ? 60 : 90));
            h = re ? lerp(0.22, 3.2, g) : lerp(0.1, 3.2, g);
            if (!re && p < 0.33)
              h = lerp(0.22, 0.34, clamp((p - PLANT[0]) / 0.12));
          }
          const w = h <= 0 ? 0 : 0.55 + 0.38 * clamp(h / 3.2);
          const sway = h > 0.35 ? Math.sin(nowSec * 2.1 + c.x * 0.45 + c.z * 0.35) * 0.045 * clamp(h / 3.2) : 0;
          Q.setFromEuler(new THREE.Euler(sway * 0.6, c.x * 7, sway));
          M4.compose(
            V.set(c.x, 0, c.z),
            Q,
            S.set(w * c.v, Math.max(h, 0.0001) * c.v, w * c.v)
          );
          im.setMatrixAt(i, M4);
        }
        im.instanceMatrix.needsUpdate = true;
      }

      impRefs.current.forEach((g, i) => {
        if (g) g.visible = mode === "prep" ? i === pass : false;
      });
      if (plRef.current) plRef.current.visible = mode === "plant";
      if (hvRef.current) hvRef.current.visible = mode === "cut";
      if (trlRef.current)
        trlRef.current.visible = mode === "cut" || mode === "haul";
      rig.visible = mode !== "grow";

      if (rp) {
        rig.position.set(rp.x, 0, rp.z);
        rig.rotation.y = rp.yaw;
      }
      if (mode === "cut" && hvRef.current) {
        if (Math.floor(state.clock.getElapsedTime() * 4) !== Math.floor((state.clock.getElapsedTime() - dt) * 4)) {
          animateCutPulse3D(hvRef.current);
        }
      }
      if (mode === "cut" && fillRef.current) {
        const cf = (p - CUTS[ev].ps) / (CUTS[ev].pe - CUTS[ev].ps);
        fillRef.current.scale.set(1.34, 0.53 * clamp(cf * 1.05) + 0.001, 0.78);
        fillRef.current.position.y =
          0.95 + 0.5 * fillRef.current.scale.y * 0.75;
      }
      if (mode === "haul" && fillRef.current) {
        const hp = ss(clamp((p - 0.85) / 0.13));
        // Exit left farm gate (x = -21.6), turn cleanly onto asphalt road center (z = 8.6), then drive to plant
        const pts: [number, number][] = [
          [X0 - 2.5, PAIRZ[3]],
          [-21.6, PAIRZ[3]],
          [-21.6, 8.6],
          [34, 8.6],
        ];
        const segs: number[] = [];
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          segs.push(len);
          total += len;
        }
        let rem = hp * total;
        let x = pts[0][0], z = pts[0][1], yaw = 0;
        for (let i = 0; i < segs.length; i++) {
          if (rem <= segs[i] || i === segs.length - 1) {
            const u = clamp(rem / Math.max(0.001, segs[i]));
            x = lerp(pts[i][0], pts[i + 1][0], u);
            z = lerp(pts[i][1], pts[i + 1][1], u);
            yaw = -Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
            break;
          }
          rem -= segs[i];
        }
        rig.position.set(x, 0, z);
        rig.rotation.y = yaw;
        fillRef.current.scale.set(1.34, 0.53, 0.78);
        fillRef.current.position.y = 1.32;
      }

      // Apply real-time terrain-normal & rigid-body suspension physics to tractor + trailer rig
      if (rig.visible) {
        const surf = sampleFarmSurface(rig.position.x, rig.position.z, rig.rotation.y, (sx, sz) =>
          hgt(sx, sz, stAt(sx))
        );
        const phys = stepVehiclePhysics(
          suspRef.current,
          rig.position.x,
          rig.position.z,
          rig.rotation.y,
          dt,
          state.clock.getElapsedTime(),
          surf
        );
        rig.position.y = phys.yOffset;
        rig.rotation.z = phys.pitch;
        rig.rotation.x = phys.roll;
      }

      const px = rig.position.x;
      const pz = rig.position.z;
      const dist =
        lastX.current === null
          ? 0
          : Math.hypot(px - lastX.current, pz - lastZ.current);
      lastX.current = px;
      lastZ.current = pz;

      wheelRefs.current.forEach((w) => {
        if (w.g) w.g.rotation.z -= dist / w.r;
      });
      discRefs.current.forEach((d) => {
        if (d) d.rotation.z -= dist / 0.26;
      });
      if (drumRef.current) drumRef.current.rotation.y += dt * 6;
      chipRefs.current.forEach((c, i) => {
        if (!c) return;
        const q = (((i / 16 + time * 1.3) % 1) + 1) % 1;
        c.position.copy(spoutCurve.getPoint(q));
        c.visible = mode === "cut";
      });

      lstripRefs.current.forEach((m) => {
        if (m) m.visible = p >= PLANT[0] && mode !== "prep" && mode !== "haul";
      });

      const hd = new THREE.Vector3(
        Math.cos(rig.rotation.y),
        0,
        -Math.sin(rig.rotation.y)
      );
      if (mode === "prep") {
        tP.current.set(px - hd.x * 7.5, 5.8, 9.5);
        tL.current.set(px + hd.x * 2, 0.6, 0);
      } else if (mode === "plant") {
        tP.current.set(px - hd.x * 7.5, 4.6, pz - hd.z * 7.5 + 4.2);
        tL.current.set(px + hd.x * 3.5, 1.0, pz + hd.z * 3.5 - 0.6);
      } else if (mode === "cut") {
        tP.current.set(px - hd.x * 8.5, 8.2, pz - hd.z * 8.5 + 1.4);
        tL.current.set(px + hd.x * 4, 0.4, pz + hd.z * 4);
      } else if (mode === "haul") {
        tP.current.set(px - 9, 6.5, pz + 11);
        tL.current.set(px + 2, 1, pz - 1);
      } else {
        const a = clamp((p - 0.3) / 0.55);
        tP.current.set(lerp(-26, -21, a), lerp(7.5, 5.5, a), lerp(4.5, 2.2, a));
        tL.current.set(6, 0.6, 0);
      }

      const k = firstRef.current ? 1 : 1 - Math.exp(-dt * 3.2);
      firstRef.current = false;
      camP.current.lerp(tP.current, k);
      camL.current.lerp(tL.current, k);
      placeCamera(camP.current, camL.current);

      const passN = [
        "1/5 · LAND LEVELLER",
        "2/5 · SUBSOILER (2 TINES)",
        "3/5 · MB PLOUGH",
        "4/5 · DISC HARROW",
        "5/5 · ROTAVATOR",
      ];
      if (labelPassRef.current) {
        labelPassRef.current.style.display = mode === "prep" ? "" : "none";
        if (mode === "prep") labelPassRef.current.textContent = passN[pass] || "";
      }
      if (labelPlantRef.current) {
        labelPlantRef.current.style.display = mode === "plant" ? "" : "none";
      }
      if (labelCutRef.current) {
        labelCutRef.current.style.display = mode === "cut" ? "" : "none";
        if (mode === "cut" && ev >= 0) {
          labelCutRef.current.textContent = `CUT ${CUTS[ev].n} · DAY ${CUTS[ev].day} · WHEELS IN THE LANES, CROP CUT BETWEEN`;
        }
      }
      if (labelGateRef.current) {
        labelGateRef.current.style.display = mode === "haul" ? "" : "none";
      }
      if (labelRowRef.current) {
        const show = mode === "plant" || (mode === "grow" && p < 0.62);
        labelRowRef.current.style.display = show ? "" : "none";
      }
      if (labelLaneRef.current) {
        const show = mode === "plant" || (mode === "grow" && p < 0.62);
        labelLaneRef.current.style.display = show ? "" : "none";
        labelLaneRef.current.textContent =
          mode === "plant" ? "4 ft LANE · WHEELS RUN HERE" : "4 ft LANE";
      }
    }
  });

  return (
    <>
      <StudioEnvironment
        sunPosition={[-14, 26, 14]}
        shadowBounds={26}
        fogNear={120}
        fogFar={280}
      />

      {/* Surrounding Ground + Road */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.16, 0]}
        receiveShadow
      >
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial
          map={grassPBR.map}
          normalMap={grassPBR.normalMap}
          roughnessMap={grassPBR.roughnessMap}
          roughness={0.95}
          envMapIntensity={0.22}
        />
      </mesh>
      {/* Asphalt Haul Road cleanly outside front bund (z = 8.6, width 3.4) + road markings & utility poles */}
      <group>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[8, -0.145, 8.6]}
          receiveShadow
        >
          <planeGeometry args={[96, 3.4]} />
          <meshStandardMaterial
            map={asphaltPBR.map}
            normalMap={asphaltPBR.normalMap}
            roughnessMap={asphaltPBR.roughnessMap}
            roughness={0.88}
            envMapIntensity={0.28}
          />
        </mesh>
        {/* Farm gate gravel apron connecting left plot exit to haul road */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-21.6, -0.148, 5.1]} receiveShadow>
          <planeGeometry args={[4.0, 4.2]} />
          <meshStandardMaterial color="#6e685f" roughness={0.95} envMapIntensity={0.2} />
        </mesh>
        {/* Dashed road center line */}
        {Array.from({ length: 18 }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-18 + i * 4.2, -0.14, 8.6]}>
            <planeGeometry args={[1.9, 0.11]} />
            <meshBasicMaterial color="#e5c86b" transparent opacity={0.85} />
          </mesh>
        ))}
        {/* Roadside utility poles */}
        {[-24, -10, 4, 18, 32].map((px) => (
          <group key={px} position={[px, 0, 11.1]}>
            <mesh position={[0, 2.7, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.12, 5.8, 8]} />
              <meshStandardMaterial color="#594633" roughness={0.92} />
            </mesh>
            <mesh position={[0, 5.3, 0]} castShadow>
              <boxGeometry args={[0.12, 0.12, 1.3]} />
              <meshStandardMaterial color="#42362a" roughness={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Displaced Soil Field */}
      <mesh geometry={soilGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={soilPBR.map}
          normalMap={soilPBR.normalMap}
          roughnessMap={soilPBR.roughnessMap}
          roughness={0.98}
          metalness={0}
          envMapIntensity={0.16}
        />
      </mesh>

      {/* Raised Earthen Field Bunds (Medh) with open farm gate on left, Fence & Irrigation Channel */}
      <group>
        {[
          [0, 0.14, -FW / 2 - 0.35, FL + 1.4, 0.28, 0.7],
          [0, 0.14, FW / 2 + 0.35, FL + 1.4, 0.28, 0.7],
          [-FL / 2 - 0.35, 0.14, -2.5, 0.7, 0.28, 7.6],
          [FL / 2 + 0.35, 0.14, 0, 0.7, 0.28, FW + 0.7],
        ].map(([bx, by, bz, bw, bh, bd], idx) => (
          <mesh key={idx} position={[bx, by, bz]} receiveShadow castShadow>
            <boxGeometry args={[bw, bh, bd]} />
            <meshStandardMaterial color="#5e4934" roughness={0.96} envMapIntensity={0.18} />
          </mesh>
        ))}

        {/* Irrigation water channel along back bund */}
        <mesh position={[0, -0.02, -FW / 2 - 1.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[FL + 4, 0.9]} />
          <meshPhysicalMaterial color="#2a575e" roughness={0.08} metalness={0.1} clearcoat={1} envMapIntensity={1.1} />
        </mesh>

        {/* Wooden farm boundary fence posts */}
        {Array.from({ length: 13 }).map((_, i) => {
          const fx = -FL / 2 + i * (FL / 12);
          return (
            <group key={i}>
              <mesh position={[fx, 0.45, -FW / 2 - 0.35]} castShadow>
                <cylinderGeometry args={[0.055, 0.065, 0.9, 7]} />
                <meshStandardMaterial color="#5b432c" roughness={0.92} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.72, -FW / 2 - 0.35]}>
          <boxGeometry args={[FL, 0.04, 0.04]} />
          <meshStandardMaterial color="#73583c" roughness={0.9} />
        </mesh>
      </group>

      {/* Instanced Napier Clumps */}
      <instancedMesh
        ref={grassRef}
        args={[clumpGeo, undefined, CL.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#6aa344"
          vertexColors
          roughness={0.72}
          envMapIntensity={0.28}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 4-ft Lane Highlights */}
      {LANEZ.map((z, idx) => (
        <mesh
          key={z}
          ref={(el) => {
            lstripRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.04, z]}
          visible={false}
        >
          <planeGeometry args={[X1 - X0 + 1.5, 1.0]} />
          <meshBasicMaterial
            color="#0878b8"
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Tractor + Farmer + Implements + Harvester + Trailer */}
      <group ref={rigRef}>
        <group scale={0.78}>
          <Tractor />

          {/* Farmer */}
          <group position={[-0.72, 0, 0]}>
            <mesh position={[0, 1.76, 0]} castShadow>
              <boxGeometry args={[0.24, 0.36, 0.34]} />
              <meshStandardMaterial color="#f3efe4" roughness={0.85} />
            </mesh>
            <mesh position={[0.03, 2.06, 0]} castShadow>
              <sphereGeometry args={[0.1, 14, 10]} />
              <meshStandardMaterial color="#8a5a3c" roughness={0.75} />
            </mesh>
            <mesh position={[0, 2.17, 0]} castShadow>
              <boxGeometry args={[0.16, 0.065, 0.2]} />
              <meshStandardMaterial color="#ffffff" roughness={0.85} />
            </mesh>
          </group>

          {/* 5 Realistic Land-Prep Implements */}
          {/* 0: Land Leveller (A-frame 3-point hitch + angled scraper blade + side skids) */}
          <group
            ref={(el) => {
              impRefs.current[0] = el;
            }}
            visible={false}
          >
            <mesh position={[-1.35, 0.72, 0]} castShadow>
              <boxGeometry args={[0.7, 0.08, 0.08]} />
              <meshStandardMaterial color="#14302b" metalness={0.6} roughness={0.45} />
            </mesh>
            {[-0.45, 0.45].map((z) => (
              <mesh key={z} position={[-1.5, 0.62, z * 0.6]} rotation={[0, z * 0.4, 0.35]} castShadow>
                <boxGeometry args={[0.75, 0.07, 0.07]} />
                <meshStandardMaterial color="#14302b" metalness={0.6} roughness={0.45} />
              </mesh>
            ))}
            <mesh position={[-1.85, 0.28, 0]} castShadow>
              <boxGeometry args={[0.14, 0.36, 2.5]} />
              <meshStandardMaterial color="#4b645e" metalness={0.65} roughness={0.38} />
            </mesh>
            {[-1.25, 1.25].map((z) => (
              <mesh key={z} position={[-1.78, 0.16, z]} castShadow>
                <boxGeometry args={[0.55, 0.22, 0.06]} />
                <meshStandardMaterial color="#2a3538" metalness={0.7} roughness={0.4} />
              </mesh>
            ))}
          </group>

          {/* 1: 2-Tine Subsoiler (heavy toolbar + curved ripper shanks + chisel points + gauge wheels) */}
          <group
            ref={(el) => {
              impRefs.current[1] = el;
            }}
            visible={false}
          >
            <mesh position={[-1.55, 0.82, 0]} castShadow>
              <boxGeometry args={[0.24, 0.2, 1.5]} />
              <meshStandardMaterial color="#1b3a34" metalness={0.55} roughness={0.42} />
            </mesh>
            <mesh position={[-1.35, 1.02, 0]} rotation={[0, 0, -0.5]} castShadow>
              <boxGeometry args={[0.08, 0.55, 0.08]} />
              <meshStandardMaterial color="#2a3538" metalness={0.6} roughness={0.4} />
            </mesh>
            {[-0.46, 0.46].map((z) => (
              <group key={z} position={[-1.72, 0.42, z]}>
                <mesh rotation={[0, 0, -0.32]} castShadow>
                  <boxGeometry args={[0.09, 0.92, 0.12]} />
                  <meshStandardMaterial color="#243033" metalness={0.72} roughness={0.35} />
                </mesh>
                <mesh position={[-0.14, -0.4, 0]} rotation={[0, 0, 0.25]} castShadow>
                  <coneGeometry args={[0.075, 0.28, 6]} />
                  <meshStandardMaterial color="#b4bec2" metalness={0.85} roughness={0.25} />
                </mesh>
              </group>
            ))}
          </group>

          {/* 2: MB Plough (diagonal tubular beam + twin curved mouldboards + furrow wheel) */}
          <group
            ref={(el) => {
              impRefs.current[2] = el;
            }}
            visible={false}
          >
            <mesh position={[-1.65, 0.78, 0]} rotation={[0, -0.38, 0]} castShadow>
              <boxGeometry args={[1.15, 0.14, 0.14]} />
              <meshStandardMaterial color="#b8382c" metalness={0.45} roughness={0.4} />
            </mesh>
            <mesh position={[-1.35, 0.8, 0]} castShadow>
              <boxGeometry args={[0.14, 0.14, 1.1]} />
              <meshStandardMaterial color="#14302b" metalness={0.6} roughness={0.45} />
            </mesh>
            {[-0.38, 0.36].map((z, idx) => (
              <group key={z} position={[-1.55 - idx * 0.42, 0.34, z]}>
                <mesh castShadow>
                  <boxGeometry args={[0.08, 0.55, 0.08]} />
                  <meshStandardMaterial color="#252d30" metalness={0.7} roughness={0.4} />
                </mesh>
                <mesh position={[-0.12, -0.14, 0.08]} rotation={[0.15, 0.65, -0.25]} castShadow>
                  <boxGeometry args={[0.58, 0.32, 0.05]} />
                  <meshStandardMaterial color="#cfd6d8" metalness={0.85} roughness={0.22} />
                </mesh>
              </group>
            ))}
            <mesh position={[-2.25, 0.24, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.08, 16]} />
              <meshStandardMaterial color="#2a2f32" roughness={0.85} />
            </mesh>
          </group>

          {/* 3: Disc Harrow (twin-gang angled frame + scalloped steel discs + bearing hangers) */}
          <group
            ref={(el) => {
              impRefs.current[3] = el;
            }}
            visible={false}
          >
            <mesh position={[-1.65, 0.68, 0]} castShadow>
              <boxGeometry args={[0.55, 0.12, 2.25]} />
              <meshStandardMaterial color="#2c4e6e" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[-1.35, 0.72, 0]} castShadow>
              <boxGeometry args={[0.6, 0.1, 0.12]} />
              <meshStandardMaterial color="#14302b" metalness={0.6} roughness={0.45} />
            </mesh>
            <mesh position={[-1.8, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 2.25, 10]} />
              <meshStandardMaterial color="#384044" metalness={0.8} roughness={0.3} />
            </mesh>
            {Array.from({ length: 8 }).map((_, i) => (
              <mesh
                key={i}
                ref={(el) => {
                  discRefs.current[i] = el;
                }}
                position={[-1.8, 0.28, -1.05 + i * 0.3]}
                rotation={[Math.PI / 2, 0.24, 0]}
                castShadow
              >
                <cylinderGeometry args={[0.27, 0.27, 0.03, 18]} />
                <meshStandardMaterial color="#9aa4a8" metalness={0.86} roughness={0.24} />
              </mesh>
            ))}
          </group>

          {/* 4: Realistic Rotavator (rounded steel safety hood + PTO gearbox + side drive + rotor blades) */}
          <group
            ref={(el) => {
              impRefs.current[4] = el;
            }}
            visible={false}
          >
            {/* 3-point hitch mast */}
            <mesh position={[-1.4, 0.72, 0]} castShadow>
              <boxGeometry args={[0.55, 0.1, 1.1]} />
              <meshStandardMaterial color="#252c2f" metalness={0.65} roughness={0.4} />
            </mesh>
            {/* Central PTO gearbox */}
            <mesh position={[-1.65, 0.72, 0]} castShadow>
              <boxGeometry args={[0.36, 0.32, 0.36]} />
              <meshStandardMaterial color="#2c3438" metalness={0.75} roughness={0.35} />
            </mesh>
            {/* Rounded steel rotary hood */}
            <mesh position={[-1.88, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 2.24, 16, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color="#d47b16" metalness={0.38} roughness={0.38} side={THREE.DoubleSide} />
            </mesh>
            {/* Side gear-drive cover */}
            <mesh position={[-1.88, 0.42, 1.16]} castShadow>
              <boxGeometry args={[0.52, 0.44, 0.12]} />
              <meshStandardMaterial color="#1e2528" metalness={0.65} roughness={0.4} />
            </mesh>
            {/* Trailing spring-loaded levelling flap */}
            <mesh position={[-2.22, 0.24, 0]} rotation={[0, 0, 0.38]} castShadow>
              <boxGeometry args={[0.28, 0.04, 2.2]} />
              <meshStandardMaterial color="#384145" metalness={0.65} roughness={0.42} />
            </mesh>
            {/* Internal rotor shaft & tines */}
            <mesh position={[-1.88, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 2.15, 10]} />
              <meshStandardMaterial color="#8f989c" metalness={0.82} roughness={0.28} />
            </mesh>
          </group>

          {/* Planter */}
          <group ref={plRef} visible={false}>
            <mesh position={[-1.3, 0.7, 0]} castShadow>
              <boxGeometry args={[1.1, 0.15, 0.15]} />
              <meshStandardMaterial color="#14302b" />
            </mesh>
            <mesh position={[-1.9, 1.14, 0]} rotation={[0, Math.PI / 4, 0]} scale={[0.82, 1, 1.12]} castShadow>
              <cylinderGeometry args={[0.78, 0.48, 0.63, 4, 1, true]} />
              <meshStandardMaterial color="#8c9692" side={THREE.DoubleSide} metalness={0.7} roughness={0.45} />
            </mesh>
            {[-0.23, 0.23].map(z => <mesh key={z} position={[-2.04, 0.59, z]} rotation={[0, 0, -0.38]} castShadow>
              <boxGeometry args={[0.13, 0.72, 0.16]} />
              <meshStandardMaterial color="#484d4c" metalness={0.58} roughness={0.65} />
            </mesh>)}
            {Array.from({ length: 14 }, (_, i) => (
              <mesh key={i} position={[-2.13 + (i % 4) * 0.13, 1.39 + Math.floor(i / 7) * 0.07, (i % 7 - 3) * 0.09]}
                rotation={[1.30 + hash(i, 2) * 0.27, 0, hash(i, 5) * 0.3]} castShadow>
                <cylinderGeometry args={[0.032, 0.044, 0.64 + hash(i, 7) * 0.20, 8]} />
                <meshStandardMaterial color={i % 3 ? "#6e843c" : "#b09a5a"} roughness={0.76} />
              </mesh>
            ))}
          </group>

          {/* Forage Harvester */}
          <group ref={hvRef} visible={false}>
            <mesh position={[2.0, 0.5, 0]} castShadow>
              <boxGeometry args={[0.9, 0.75, 1.3]} />
              <meshStandardMaterial color="#4f8426" roughness={0.45} />
            </mesh>
            <mesh position={[1.55, 1.05, 0]} castShadow>
              <boxGeometry args={[0.5, 1.0, 0.5]} />
              <meshStandardMaterial color="#c47d14" roughness={0.4} />
            </mesh>
            <mesh
              ref={drumRef}
              position={[2.45, 0.35, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.28, 0.28, 1.2, 12]} />
              <meshStandardMaterial color="#14302b" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh castShadow>
              <tubeGeometry args={[spoutCurve, 30, 0.12, 8, false]} />
              <meshStandardMaterial color="#d4dad7" metalness={0.4} roughness={0.4} side={THREE.DoubleSide} />
            </mesh>
            {Array.from({ length: 16 }).map((_, i) => (
              <mesh
                key={i}
                ref={(el) => {
                  chipRefs.current[i] = el;
                }}
              >
                <boxGeometry args={[0.09, 0.09, 0.09]} />
                <meshStandardMaterial color="#4f8426" roughness={0.8} />
              </mesh>
            ))}
          </group>

          {/* Trailer */}
          <group ref={trlRef} visible={false}>
            {[-1, 1].map(side => <group key={side}>
              <group position={[-4.42, 0.43, side * 0.81]} ref={el => {
                wheelRefs.current[side === 1 ? 0 : 1] = { g: el, r: 0.43 };
              }}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.43, 0.43, 0.25, 32]} />
                  <meshStandardMaterial color="#27282a" roughness={0.93} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.20, 0.20, 0.27, 20]} />
                  <meshStandardMaterial color="#8f9896" metalness={0.7} roughness={0.44} />
                </mesh>
              </group>
              {[-5.58, -4.72, -3.88, -3.02].map(x => <mesh key={x} position={[x, 1.38, side * 0.89]} castShadow>
                <boxGeometry args={[0.055, 0.76, 0.06]} />
                <meshStandardMaterial color="#737f79" metalness={0.64} roughness={0.51} />
              </mesh>)}
            </group>)}
            <mesh position={[-2.0, 0.62, 0]} castShadow>
              <boxGeometry args={[1.3, 0.1, 0.1]} />
              <meshStandardMaterial color="#14302b" />
            </mesh>
            <mesh position={[-4.3, 0.95, 0]} castShadow>
              <boxGeometry args={[2.8, 0.12, 1.7]} />
              <meshStandardMaterial color="#14302b" />
            </mesh>
            {[
              [2.8, 0.75, 0.06, -4.3, 1.38, 0.85],
              [2.8, 0.75, 0.06, -4.3, 1.38, -0.85],
              [0.06, 0.75, 1.7, -2.9, 1.38, 0],
              [0.06, 0.75, 1.7, -5.7, 1.38, 0],
            ].map(([w, h, d, x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <boxGeometry args={[w, h, d]} />
                <meshStandardMaterial color="#b6bfad" metalness={0.5} roughness={0.56} />
              </mesh>
            ))}
            <mesh ref={fillRef} position={[-4.3, 1.0, 0]} castShadow>
              <sphereGeometry args={[1, 24, 10]} />
              <meshStandardMaterial color="#4f8426" roughness={0.85} />
            </mesh>
          </group>

          <SceneLabel position={[0, 3.0, 0]} labelRef={labelPassRef} className="f3lab dark" />
          <SceneLabel position={[0, 3.0, 0]} labelRef={labelPlantRef} className="f3lab dark" text="Planter · tractor straddles the pair" />
          <SceneLabel position={[0, 3.7, 0]} labelRef={labelCutRef} className="f3lab dark" />
        </group>
      </group>

      {/* Static Row & Lane Callouts */}
      <SceneLabel position={[-2, 3.4, PAIRZ[1]]} labelRef={labelRowRef} className="f3lab dim" text="Paired row · 18 in apart" />
      <SceneLabel position={[-6, 0.3, LANEZ[1]]} labelRef={labelLaneRef} className="f3lab dim lane" />

      {/* Plant Gate */}
      <group position={[24, 0, 6.4]}>
        {[-1.7, 1.7].map((z) => (
          <mesh key={z} position={[0, 1.7, z]} castShadow>
            <boxGeometry args={[0.25, 3.4, 0.25]} />
            <meshStandardMaterial color="#14302b" roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 3.6, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[4, 1]} />
          <meshBasicMaterial map={gateSignTex} side={THREE.DoubleSide} />
        </mesh>
        <SceneLabel position={[0, 4.5, 0]} labelRef={labelGateRef} className="f3lab dark" text="Raj Farm → CBG plant feed yard" />
      </group>

      {/* Raj Farm Sign + Shed */}
      <group position={[-25.5, 0, -9.2]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 2.6, 0]}>
          <planeGeometry args={[4.4, 2.2]} />
          <meshBasicMaterial map={farmSignTex} side={THREE.DoubleSide} />
        </mesh>
        {[-1.9, 1.9].map((dx) => (
          <mesh key={dx} position={[dx, 0.8, 0]} castShadow>
            <boxGeometry args={[0.14, 1.6, 0.14]} />
            <meshStandardMaterial color="#14302b" />
          </mesh>
        ))}
      </group>
      <group position={[-28, 0, -3]}>
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[4, 2.4, 3]} />
          <meshStandardMaterial color="#e9e4d6" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.55, 0]} castShadow>
          <boxGeometry args={[4.6, 0.15, 3.6]} />
          <meshStandardMaterial color="#a33b2a" roughness={0.6} />
        </mesh>
        <mesh position={[-0.8, 0.85, 1.52]}>
          <boxGeometry args={[1, 1.7, 0.05]} />
          <meshStandardMaterial color="#14302b" />
        </mesh>
      </group>
    </>
  );
}

export function FarmScene() {
  const secRef = useRef<HTMLElement>(null);
  const { visible, visited } = useSceneVisibility(secRef);
  const [inspecting, setInspecting] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);
  const fdayRef = useRef<HTMLSpanElement>(null);
  const fcutRef = useRef<HTMLSpanElement>(null);
  const fhudSRef = useRef<HTMLElement>(null);
  const fhudURef = useRef<HTMLSpanElement>(null);
  const ovDayRef = useRef<HTMLElement>(null);
  const ovDotsRef = useRef<HTMLElement>(null);

  const [curF, setCurF] = useState(0);
  const curFRef = useRef(-1);
  const pFRef = useRef(0);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const sec = secRef.current;
    if (!sec) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let lastNow = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const r = sec.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
      pFRef.current += (target - pFRef.current) * (reduce ? 1 : Math.min(1, dt * 4));
      const pF = pFRef.current;

      let fs = FB.findIndex((b, i) => i < 5 && pF < FB[i + 1]);
      if (fs < 0) fs = 4;
      if (fs !== curFRef.current) {
        curFRef.current = fs;
        setCurF(fs);
        if (fhudSRef.current) fhudSRef.current.textContent = String(fs + 1);
        if (fhudURef.current) {
          fhudURef.current.textContent = FUNITS[fs];
          animateHudPop(fhudURef.current);
        }
      }

      if (railRef.current) {
        [...railRef.current.children].forEach((el, i) => {
          const b = el.querySelector("b");
          if (b) {
            (b as HTMLElement).style.transform = `scaleX(${clamp(
              (pF - FB[i]) / (FB[i + 1] - FB[i])
            )})`;
          }
        });
      }

      const d = Math.round(dayAt(pF));
      if (fdayRef.current) fdayRef.current.textContent = "Day " + d;
      if (ovDayRef.current) ovDayRef.current.textContent = String(d);
      if (ovDotsRef.current) {
        [...ovDotsRef.current.children].forEach((e, i) =>
          e.classList.toggle("on", d >= [90, 150, 210, 270, 330][i] - 0.5)
        );
      }
      if (fcutRef.current) {
        let nc = 1;
        for (const c of CUTS) if (pF >= c.ps) nc = c.n;
        fcutRef.current.textContent =
          "Cut " + nc + " · day " + [0, 90, 150, 210][nc];
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const jumpTo = (i: number) => {
    setInspecting(false);
    const sec = secRef.current;
    if (!sec) return;
    const frac =
      i === FB.length - 2 ? 0.97 : FB[i] + (FB[i + 1] - FB[i]) * 0.55;
    const top =
      sec.getBoundingClientRect().top +
      window.scrollY +
      (sec.offsetHeight - window.innerHeight) * frac;
    scrollTo(top, { duration: 1.35, immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  };

  return (
    <>
      <div className="wrap partHead">
        <div className="no">01</div>
        <div>
          <h2>Grow the feedstock: Napier at Raj Farm</h2>
          <p>
            Napier is one of many feedstocks a Raj Process CBG plant runs on.
            Grown as a dedicated energy crop, it gives the plant a supply it
            controls. Scroll to follow one plot from bare soil to the feed
            yard.
          </p>
        </div>
      </div>

      <section
        ref={secRef}
        className="scene"
        id="farm"
        aria-label="Napier energy crop from land preparation to harvest"
      >
        <div className="stage">
          <div className="copy">
            <div className="panels">
              <article className={`panel${curF === 0 ? " on" : ""}`}>
                <div className="step">
                  <em>01</em>Land preparation
                </div>
                <h2>Five tractor passes before planting.</h2>
                <p>
                  The plot is <b>levelled</b>, broken deep with a{" "}
                  <b>2-tine subsoiler</b>, turned with an <b>MB plough</b>,
                  broken up with a <b>disc harrow</b> and finished with a{" "}
                  <b>rotavator</b> into a fine seedbed.
                </p>
                <div className="readout">
                  <span className="v">5</span>
                  <span className="k">
                    passes: level &middot; subsoil &middot; plough &middot;
                    harrow &middot; rotavate
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 1 ? " on" : ""}`}>
                <div className="step">
                  <em>02</em>Planting
                </div>
                <h2>Paired rows, with lanes for the tractor.</h2>
                <p>
                  A sugarcane-type planter sets <b>Napier stem cuttings (setts)</b>{" "}
                  in paired rows. The two rows of a pair are 18 inches apart,
                  with a <b>4-foot lane</b> on each side. The tractor wheels stay
                  in the lanes and never crush the roots.
                </p>
                <div className="readout">
                  <span className="v">18 in</span>
                  <span className="k">
                    between rows of a pair &middot; 4 ft lane between pairs
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 2 ? " on" : ""}`}>
                <div className="step">
                  <em>03</em>First cut
                </div>
                <h2>First harvest at 90 days.</h2>
                <p>
                  The crop grows for about <b>90 days</b>. Then a tractor with a
                  forage harvester straddles each pair,{" "}
                  <b>one wheel in the 4-ft lane on either side</b>, cuts and
                  chops the stalks and blows them straight into the trailer.
                </p>
                <div className="readout">
                  <span className="v" id="fday" ref={fdayRef}>
                    Day 0
                  </span>
                  <span className="k">
                    days since planting &middot; first cut at day 90
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 3 ? " on" : ""}`}>
                <div className="step">
                  <em>04</em>Ratoon cuts
                </div>
                <h2>Then a fresh cut every 60 days.</h2>
                <p>
                  Napier regrows from the same roots without replanting.
                  Between cuts, <b>liquid organic manure (LFOM)</b> from the
                  plant is sprayed back on the rows. The crop is cut again{" "}
                  <b>every 60 days</b> &mdash; about <b>5 cuts in year 1</b>{" "}
                  and <b>6 cuts a year</b> after that.
                </p>
                <div className="readout">
                  <span className="v" id="fcut" ref={fcutRef}>
                    Cut 1
                  </span>
                  <span className="k">
                    60-day ratoon cycle &middot; no replanting
                  </span>
                </div>
              </article>

              <article className={`panel${curF === 4 ? " on" : ""}`}>
                <div className="step">
                  <em>05</em>To the plant
                </div>
                <h2>Chopped Napier, straight to the digester yard.</h2>
                <p>
                  Trailers haul the chopped Napier straight to the CBG
                  plant&apos;s feed yard, or to silage storage so the digester is
                  fed every day of the year.
                </p>
                <div className="readout">
                  <span className="v">23</span>
                  <span className="k">kg fresh Napier per kg of CBG</span>
                </div>
              </article>
            </div>

            <div className="guideNav">
              <button type="button" disabled={curF === 0} onClick={() => jumpTo(curF - 1)}>← Previous</button>
              <span>{curF + 1} / {FUNITS.length}</span>
              <button type="button" disabled={curF === FUNITS.length - 1} onClick={() => jumpTo(curF + 1)}>Next →</button>
            </div>
            <div className="rail r5" id="frail" ref={railRef}>
              {["Prepare", "Plant", "90d cut", "Ratoon", "To plant"].map(
                (label, i) => (
                  <div
                    key={label}
                    className={curF === i ? "cur" : undefined}
                    role="button"
                    tabIndex={0}
                    aria-current={curF === i ? "step" : undefined}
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
                )
              )}
            </div>
          </div>

          <InspectionToggle active={inspecting} onChange={setInspecting} />
          <div className="canvasWrap" data-lenis-prevent={inspecting || undefined}>
            {visited && <Canvas
              frameloop={visible ? "always" : "never"}
              shadows
              dpr={[1, 2]}
              camera={{ position: [-24, 10, 18], fov: 38, near: 0.3, far: 400 }}
              gl={{ antialias: true, powerPreference: "high-performance" }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            >
              <FarmWorld inspecting={inspecting} pRef={pFRef} onLabelState={() => {}} />
            </Canvas>}

            <div className="f3ov">
              <div className="f3farm">RAJ FARM</div>
              <div className="f3day">
                <span>DAY</span>
                <b ref={ovDayRef}>0</b>
                <i ref={ovDotsRef}>
                  {[90, 150, 210, 270, 330].map((d, i) => (
                    <em key={d} title={`Cut ${i + 1}: day ${d}`}>
                      {i + 1}
                    </em>
                  ))}
                </i>
              </div>
            </div>

            <div className="hud" aria-hidden="true">
              Sheet <b id="fhudS" ref={fhudSRef}>1</b> / 5
              <br />
              <span id="fhudU" ref={fhudURef}>
                Land preparation
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
