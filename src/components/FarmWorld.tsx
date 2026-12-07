"use client";

import { useInspectionCamera } from "./r3f/useInspectionCamera";

import { Tractor } from "./r3f/Tractor";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { SceneLabel } from "./r3f/SceneLabel";

import * as THREE from "three";
import { brandTex, clamp, isLiteDevice, lerp, ss } from "@/lib/threeKit";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { timberGrain } from "@/lib/timber";
import { animateCutPulse3D } from "@/lib/anime3d";
import {
  createSuspensionState,
  sampleFarmSurface,
  stepVehiclePhysics,
} from "@/lib/vehiclePhysics";
import { getNightFactor, StudioEnvironment } from "./r3f/StudioEnvironment";
import { CUTS, dayAt } from "./farmTimeline";
import { bulkPileGeometry } from "@/lib/bulkPile";
import { napierClumpGeometry } from "@/lib/napierClump";
import { createDischarge, MaterialDischarge } from "./r3f/MaterialDischarge";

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

export function FarmWorld({
  pRef,
  inspecting,
}: {
  pRef: React.MutableRefObject<number>;
  inspecting: boolean;
}) {
  const { camera, size } = useThree();
  const placeCamera = useInspectionCamera(inspecting);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), []);
  const suspRef = useRef(createSuspensionState());

  const soilPBR = useMemo(() => createTerrainPBR("soil", 12, 4), []);

  const grassPBR = useMemo(() => createTerrainPBR("grass", 42), []);
  const timber = useMemo(timberGrain, []);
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
    const lite = isLiteDevice();
    const g = new THREE.PlaneGeometry(FL, FW, lite ? 76 : 152, lite ? 32 : 48);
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
  const soilStages = useMemo(() => new Int8Array(soilGeo.parameters.widthSegments + 1).fill(-1), [soilGeo]);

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

  const clumpGeo = useMemo(() => napierClumpGeometry(isLiteDevice()), []);
  const cropProgress = useRef(-1);
  const windTime = useRef({ value: 0 });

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
  const forage = useMemo(createDischarge, []);
  const foragePile = useMemo(() => bulkPileGeometry(1,1,1,4), []);
  const tiller = useRef<THREE.Group>(null);
  const wheelRefs = useRef<{ g: THREE.Group | null; r: number }[]>([]);
  const discRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lstripRefs = useRef<(THREE.Mesh | null)[]>([]);

  const labelPassRef = useRef<HTMLDivElement>(null);
  const labelPlantRef = useRef<HTMLDivElement>(null);
  const labelCutRef = useRef<HTMLDivElement>(null);
  const labelGateRef = useRef<HTMLDivElement>(null);
  const labelRowRef = useRef<HTMLDivElement>(null);
  const labelLaneRef = useRef<HTMLDivElement>(null);
  const poleLightRefs = useRef<(THREE.PointLight | null)[]>([]);
  const poleBulbMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const lampGlow = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,245,221,0.95)");
    glow.addColorStop(0.14, "rgba(255,222,168,0.52)");
    glow.addColorStop(0.44, "rgba(255,193,115,0.14)");
    glow.addColorStop(1, "rgba(255,182,102,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }, []);
  useEffect(() => () => { lampGlow.map?.dispose(); lampGlow.dispose(); }, [lampGlow]);
  const tractorLightRef = useRef<THREE.PointLight>(null);
  const headlightMount = useRef<THREE.Group>(null);
  const headlightMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const shedLightRef = useRef<THREE.PointLight>(null);
  const shedLampMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const camP = useRef(new THREE.Vector3(-24, 10, 18));
  const camL = useRef(new THREE.Vector3(0, 1, 0));
  const tP = useRef(new THREE.Vector3());
  const tL = useRef(new THREE.Vector3());
  const lastX = useRef<number | null>(null);
  const lastZ = useRef(0);
  const firstRef = useRef(true);

  const M4 = useMemo(() => new THREE.Matrix4(), []);
  const Q = useMemo(() => new THREE.Quaternion(), []);
  const clumpRotation = useMemo(() => new THREE.Euler(), []);
  const V = useMemo(() => new THREE.Vector3(), []);
  const S = useMemo(() => new THREE.Vector3(), []);
  const heading = useMemo(() => new THREE.Vector3(), []);
  const tc = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const p = pRef.current;
    const D = dayAt(p);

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
        const stride = soilStages.length;
        let first = stride, last = -1;
        // Each tractor pass advances across X. Only the crossed strips change.
        for (let col = 0; col < stride; col++) {
          const x = sp.getX(col);
          const s = stAt(x);
          if (soilStages[col] === s) continue;
          soilStages[col] = s;
          first = Math.min(first, col);
          last = col;
          tc.copy(s <= 0 ? dry : wet);
          if (s >= 5) tc.lerp(dry, 0.15);
          for (let i = col; i < sp.count; i += stride) {
            const z = sp.getZ(i);
            sp.setY(i, hgt(x, z, s));
            const v = 0.92 + 0.16 * hash(x, z);
            cols[i * 3] = tc.r * v;
            cols[i * 3 + 1] = tc.g * v;
            cols[i * 3 + 2] = tc.b * v;
          }
        }
        if (last >= first) {
          const normals = soilGeo.attributes.normal;
          for (let col = Math.max(0, first - 1); col <= Math.min(stride - 1, last + 1); col++) {
            for (let i = col; i < sp.count; i += stride) {
              const left = col > 0 ? i - 1 : i, right = col + 1 < stride ? i + 1 : i;
              const back = i >= stride ? i - stride : i, front = i + stride < sp.count ? i + stride : i;
              const dx = (sp.getY(right) - sp.getY(left)) / (sp.getX(right) - sp.getX(left));
              const dz = (sp.getY(front) - sp.getY(back)) / (sp.getZ(front) - sp.getZ(back));
              const length = Math.hypot(dx, 1, dz);
              normals.setXYZ(i, -dx / length, 1 / length, -dz / length);
            }
          }
          normals.needsUpdate = sp.needsUpdate = soilGeo.attributes.color.needsUpdate = true;
        }
      }

      const im = grassRef.current;
      if (im) im.visible = mode !== "prep";
      windTime.current.value = reducedMotion.matches ? 0 : state.clock.elapsedTime;
      if (im?.visible && cropProgress.current !== p) {
        cropProgress.current = p;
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
          Q.setFromEuler(clumpRotation.set(0, c.x * 7, 0));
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
      forage.emitting = mode === "cut";
      forage.batch = ev;
      forage.outlet.set(0.6,1.58,0);
      forage.velocity.set(-1.6,-0.8,0);
      if (mode === "cut" && hvRef.current) {
        if (Math.floor(state.clock.elapsedTime * 4) !== Math.floor((state.clock.elapsedTime - dt) * 4)) {
          animateCutPulse3D(hvRef.current);
        }
      }
      if (mode === "cut" && fillRef.current) {
        const cf = (p - CUTS[ev].ps) / (CUTS[ev].pe - CUTS[ev].ps);
        fillRef.current.scale.set(1.34, 0.84 * clamp(cf * 1.05) + 0.001, 0.78);
        fillRef.current.position.y = 1.015;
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
        fillRef.current.scale.set(1.34, 0.84, 0.78);
        fillRef.current.position.y = 1.015;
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
          state.clock.elapsedTime,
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
      if (pass === 4 && tiller.current) tiller.current.rotation.z -= dt * 8;

      lstripRefs.current.forEach((m) => {
        if (m) m.visible = p >= PLANT[0] && mode !== "prep" && mode !== "haul";
      });

      const hd = heading.set(
        Math.cos(rig.rotation.y),
        0,
        -Math.sin(rig.rotation.y)
      );
      if (mode === "prep") {
        tP.current.set(px - hd.x * 7.5, 3.65, 8.2);
        tL.current.set(px + hd.x * 2, 1.25, 0);
      } else if (mode === "plant") {
        tP.current.set(px - hd.x * 7.5, 4.6, pz - hd.z * 7.5 + 4.2);
        tL.current.set(px + hd.x * 3.5, 1.0, pz + hd.z * 3.5 - 0.6);
      } else if (mode === "cut") {
        tP.current.set(px - hd.x * 4.8 - hd.z * 8.4, 5.4, pz - hd.z * 4.8 + hd.x * 8.4);
        tL.current.set(px - hd.x * 0.8, 1.25, pz - hd.z * 0.8);
      } else if (mode === "haul") {
        tP.current.set(px - 9, 6.5, pz + 11);
        tL.current.set(px + 2, 1, pz - 1);
      } else {
        const a = clamp((p - 0.3) / 0.55);
        tP.current.set(lerp(-18.8, -17.3, a), lerp(5.1, 4.7, a), lerp(4.5, 2.7, a));
        tL.current.set(6, 2.6, 0);
      }

      if (state.size.width < state.size.height && rig.visible) {
        tL.current.set(px, 1, pz);
        tP.current.sub(tL.current).multiplyScalar(1.18).add(tL.current);
      }
      const k = firstRef.current || reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 9);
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
        if (mode === "prep" && labelPassRef.current.textContent !== passN[pass]) labelPassRef.current.textContent = passN[pass];
      }
      if (labelPlantRef.current) {
        labelPlantRef.current.style.display = mode === "plant" ? "" : "none";
      }
      if (labelCutRef.current) {
        labelCutRef.current.style.display = mode === "cut" ? "" : "none";
        if (mode === "cut" && ev >= 0) {
          const text = `CUT ${CUTS[ev].n} · DAY ${CUTS[ev].day} · WHEELS IN THE LANES, CROP CUT BETWEEN`;
          if (labelCutRef.current.textContent !== text) labelCutRef.current.textContent = text;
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
        const text = mode === "plant" ? "4 ft LANE · WHEELS RUN HERE" : "4 ft LANE";
        if (show && labelLaneRef.current.textContent !== text) labelLaneRef.current.textContent = text;
      }
    }

    const night = getNightFactor(p);
    poleLightRefs.current.forEach((l) => {
      if (l) l.intensity = night * 52;
    });
    poleBulbMatsRef.current.forEach((m) => {
      if (m) m.emissiveIntensity = night * 2.8;
    });
    lampGlow.visible = night > 0.01;
    lampGlow.opacity = night * 0.78;
    if (tractorLightRef.current) {
      tractorLightRef.current.intensity = rig?.visible ? night * 18 : 0;
      if (tractorLightRef.current.intensity) headlightMount.current?.getWorldPosition(tractorLightRef.current.position);
    }
    headlightMatsRef.current.forEach((m) => {
      if (m) m.emissiveIntensity = night * 2.8;
    });
    if (shedLightRef.current) shedLightRef.current.intensity = night * 14;
    if (shedLampMatRef.current) shedLampMatRef.current.emissiveIntensity = night * 2.2;
  });

  return (
    <>
      <StudioEnvironment
        shadowBounds={26}
        fogNear={120}
        fogFar={280}
        dayCycle
        dayProgressRef={pRef}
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
        {/* Street light poles surrounding all 4 sides of the farm (front road, back canal, left & right perimeters) */}
        {[
          // Front haul road (south edge, facing plot)
          { x: -24, z: 11.1, ry: 0, lit: false },
          { x: -10, z: 11.1, ry: 0, lit: true },
          { x: 4, z: 11.1, ry: 0, lit: true },
          { x: 18, z: 11.1, ry: 0, lit: true },
          { x: 32, z: 11.1, ry: 0, lit: false },
          // Back perimeter (north edge behind canal, facing plot)
          { x: -15, z: -7.2, ry: Math.PI, lit: true },
          { x: -5, z: -7.2, ry: Math.PI, lit: false },
          { x: 5, z: -7.2, ry: Math.PI, lit: false },
          { x: 15, z: -7.2, ry: Math.PI, lit: true },
          // Left perimeter (west edge, facing plot)
          { x: -20.8, z: -3.2, ry: -Math.PI / 2, lit: false },
          { x: -20.8, z: 4.2, ry: -Math.PI / 2, lit: true },
          // Right perimeter (east edge, facing plot)
          { x: 20.8, z: -3.2, ry: Math.PI / 2, lit: false },
          { x: 20.8, z: 4.2, ry: Math.PI / 2, lit: true },
        ].map(({ x, z, ry, lit }, idx) => (
          <group key={`${x}_${z}`} position={[x, 0, z]} rotation={[0, ry, 0]}>
            <mesh position={[0, 2.7, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.12, 5.8, 8]} />
              <meshStandardMaterial color="#c2ab92" map={timber} bumpMap={timber} bumpScale={0.012} roughness={0.89} />
            </mesh>
            <mesh position={[0, 5.3, 0]} castShadow>
              <boxGeometry args={[0.12, 0.12, 1.3]} />
              <meshStandardMaterial color="#42362a" roughness={0.9} />
            </mesh>
            {/* Lamp arm extending toward farm plot */}
            <mesh position={[0, 5.1, -0.55]} rotation={[0.25, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.035, 1.1, 6]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 5.18, -1.02]}>
              <boxGeometry args={[0.3, 0.11, 0.44]} />
              <meshStandardMaterial
                ref={(el) => {
                  poleBulbMatsRef.current[idx] = el;
                }}
                color="#fff3d6"
                emissive="#ffcf70"
                emissiveIntensity={0}
                roughness={0.3}
              />
            </mesh>
            <sprite position={[0, 5.08, -1.02]} scale={[1.25, 1.25, 1]} material={lampGlow} />
            {lit && (
              <pointLight
                ref={(el) => {
                  poleLightRefs.current[idx] = el;
                }}
                position={[0, 4.9, -1.2]}
                color="#ffd68a"
                intensity={0}
                distance={48}
                decay={1.5}
              />
            )}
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
                <meshStandardMaterial color="#dac5a9" map={timber} bumpMap={timber} bumpScale={0.007} roughness={0.92} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.72, -FW / 2 - 0.35]} rotation={[0,0,-Math.PI / 2]}>
          <boxGeometry args={[0.04, FL, 0.04]} />
          <meshStandardMaterial color="#dac5a9" map={timber} roughness={0.91} />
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
          onBeforeCompile={shader => {
            shader.uniforms.windTime = windTime.current;
            shader.vertexShader = "uniform float windTime;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
              #include <begin_vertex>
              float height = instanceMatrix[1].y;
              float phase = dot(instanceMatrix[3].xz, vec2(0.45, 0.35)) + windTime * 2.1;
              transformed.x += sin(phase) * position.y * position.y * min(height, 3.2) * 0.035;
            `);
          }}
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
            opacity={0.09}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Tractor + Farmer + Implements + Harvester + Trailer */}
      <pointLight ref={tractorLightRef} color="#fff2cc" intensity={0} distance={18} decay={1.65} />
      <group ref={rigRef}>
        <group scale={0.78}>
          <Suspense fallback={null}><Tractor /></Suspense>
          {/* Tractor front headlights for night operations */}
          {[-0.36, 0.36].map((hz, i) => (
            <mesh key={hz} position={[1.82, 0.92, hz]}>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  headlightMatsRef.current[i] = el;
                }}
                color="#fffbe8"
                emissive="#fff2b8"
                emissiveIntensity={0}
                roughness={0.2}
              />
            </mesh>
          ))}
          <group ref={headlightMount} position={[3.1, 1.25, 0]} />

          {/* Farmer seated inside cab */}
          <group position={[-0.64, -0.34, 0]}>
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
            <group position={[-1.88, 0.26, 0]} ref={tiller}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 2.15, 10]} />
              <meshStandardMaterial color="#8f989c" metalness={0.82} roughness={0.28} />
            </mesh>
            {Array.from({length:10},(_,i) => <group key={i} rotation={[0,0,i*2.4]} position={[0,0,(i-4.5)*0.2]}>
              <mesh position={[0.1,0,0]} rotation={[0,0.45,0]} castShadow>
                <boxGeometry args={[0.23,0.046,0.093]} />
                <meshStandardMaterial color="#675d50" roughness={0.62} metalness={0.5} />
              </mesh>
            </group>)}
            </group>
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
            <group position={[-4.3,1.02,0]}>
              <MaterialDischarge stream={forage} width={2.7} depth={1.65} size={0.046} />
            </group>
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
            <mesh ref={fillRef} geometry={foragePile} position={[-4.3, 1.015, 0]} castShadow>
              <meshStandardMaterial {...grassPBR} vertexColors color="#9da65f" roughness={0.87} />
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

      {/* Plant Gate centered over haul road (z = 8.6, width 3.4 -> posts outside edges at ±2.1) */}
      <group position={[24, 0, 8.6]}>
        {[-2.1, 2.1].map((z) => (
          <mesh key={z} position={[0, 1.7, z]} castShadow>
            <boxGeometry args={[0.25, 3.4, 0.25]} />
            <meshStandardMaterial color="#14302b" roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 3.6, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[4.5, 1.05]} />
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
        {/* Shed porch night light */}
        <mesh position={[0.7, 2.15, 1.56]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial
            ref={shedLampMatRef}
            color="#fff4db"
            emissive="#ffcf70"
            emissiveIntensity={0}
            roughness={0.25}
          />
        </mesh>
        <pointLight
          ref={shedLightRef}
          position={[0.7, 2.05, 1.9]}
          color="#ffd68a"
          intensity={0}
          distance={16}
          decay={1.6}
        />
      </group>
    </>
  );
}
