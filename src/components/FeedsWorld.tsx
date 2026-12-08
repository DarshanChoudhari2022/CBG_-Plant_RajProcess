"use client";

import { useInspectionCamera } from "./r3f/useInspectionCamera";
import { Tractor } from "./r3f/Tractor";
import { makeTrolleyWheel, trolleyAxle } from "@/lib/tractorDetails";

import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { SceneLabel } from "./r3f/SceneLabel";
import * as THREE from "three";
import { clamp, lerp, ss } from "@/lib/threeKit";
import { createTerrainPBR } from "@/lib/pbrTextures";
import { StudioEnvironment } from "./r3f/StudioEnvironment";
import { FEED6 } from "./feedstockData";

import { bulkPileGeometry } from "@/lib/bulkPile";
import { napierClumpGeometry } from "@/lib/napierClump";
import { strawSurface } from "@/lib/strawSurface";
import { createDischarge, MaterialDischarge } from "./r3f/MaterialDischarge";

const RS = 13;
// Distances in metres along each lane. The tractor's local +X points to the plant.
const BED_CENTER = 2.05;
const REAR_HINGE = 2.8;
const PICKUP = RS - BED_CENTER;
const DELIVERY = 6.55;
const GRATE = DELIVERY + REAR_HINGE + 0.35;
const TIP_ANGLE = 0.9;
const BED_LENGTH = 1.5;
const slideAcceleration = 9.81 * (Math.sin(TIP_ANGLE) - 0.55 * Math.cos(TIP_ANGLE));
const dischargeTime = Math.sqrt(2 * BED_LENGTH / slideAcceleration);
const cycleSeconds = 20;

// The pit feeds a slow, inclined transfer belt beside the vehicle lane.
function ReceivingConveyor({ color, labelled }: { color: string; labelled: boolean }) {
  const parcels = useRef<THREE.InstancedMesh>(null);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  const length = Math.hypot(GRATE - 3.55, 1.6);
  const slope = -Math.atan2(1.6, GRATE - 3.55);
  useFrame(({ clock }) => {
    if (!parcels.current) return;
    for (let i = 0; i < parcels.current.count; i++) {
      const fraction = (clock.elapsedTime * 0.16 + i / parcels.current.count) % 1;
      parcels.current.setMatrixAt(i, matrix.makeTranslation(length * (0.5 - fraction), 0.12, 0));
    }
    parcels.current.instanceMatrix.needsUpdate = true;
  });
  return <>
    <mesh position={[GRATE,0.06,0.86]}><boxGeometry args={[1.48,0.14,0.66]} /><meshStandardMaterial color="#b98322" /></mesh>
    <group position={[(GRATE + 3.55) / 2,0.99,1.37]} rotation={[0,0,slope]}>
      <mesh><boxGeometry args={[length,0.12,0.56]} /><meshStandardMaterial color="#283735" /></mesh>
      {[-1,1].map(side => <mesh key={side} position={[0,0.04,side*0.30]}>
        <boxGeometry args={[length,0.17,0.055]} /><meshStandardMaterial color="#ae862e" metalness={0.4} roughness={0.55} />
      </mesh>)}
      <instancedMesh ref={parcels} args={[undefined, undefined, 7]} frustumCulled={false}>
        <dodecahedronGeometry args={[0.15,0]} /><meshStandardMaterial color={color} roughness={0.92} />
      </instancedMesh>
    </group>
    <mesh position={[3.55,0.78,1.37]} rotation={[0,Math.PI/4,0]}>
      <cylinderGeometry args={[0.66,0.32,1.4,4,1,true]} /><meshStandardMaterial color="#899c98" side={THREE.DoubleSide} />
    </mesh>
    {labelled && <SceneLabel position={[GRATE,0.65,0]} className="f3lab receptionTag" text="Tip here · Receiving pit" />}
    {labelled && <SceneLabel position={[5.2,2.15,1.37]} className="f3lab receptionTag" text="Conveyor → Feed preparation" />}
  </>;
}

function RecoveredPaper() {
  const items = useMemo(() => {
    // Folded sheets and an open crushed carton have thin edges and a dark interior.
    function folded(quads: number[][]) {
      const vertices = quads.flatMap(q => [0,1,2,0,2,3].flatMap(i => q.slice(i*3, i*3+3)));
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      return geometry;
    }
    const sheet = folded([
      [-0.35,0,-0.21, -0.33,0.02,0.23, -0.05,0.10,0.19, -0.06,0.13,-0.24],
      [-0.06,0.13,-0.24, -0.05,0.10,0.19, 0.07,0.04,0.24, 0.11,0.02,-0.21],
      [0.11,0.02,-0.21, 0.07,0.04,0.24, 0.33,0.08,0.16, 0.36,0.01,-0.18],
    ]);
    const carton = folded([
      [-0.26,0,-0.17, -0.26,0,0.17, 0.26,0,0.17, 0.26,0,-0.17],
      [-0.26,0,0.17, -0.29,0.22,0.19, 0.24,0.19,0.19, 0.26,0,0.17],
      [0.26,0,-0.17, 0.24,0.25,-0.16, -0.26,0.22,-0.20, -0.26,0,-0.17],
      [-0.26,0,-0.17, -0.26,0.22,-0.20, -0.29,0.22,0.19, -0.26,0,0.17],
      [0.26,0,0.17, 0.24,0.19,0.19, 0.24,0.25,-0.16, 0.26,0,-0.17],
      [-0.26,0.22,-0.20, 0.24,0.25,-0.16, 0.22,0.31,-0.31, -0.24,0.28,-0.33],
    ]);
    return { sheet, carton };
  }, []);
  return <group name="Recovered paper and cardboard">
    {Array.from({ length: 13 }, (_, i) => {
      const box = i % 4 === 0;
      return <mesh key={i} geometry={box ? items.carton : items.sheet}
        position={[(i % 4 - 1.5) * 0.46, 1.13 + Math.floor(i / 8) * 0.16, (Math.floor(i / 4) - 1.5) * 0.28]}
        rotation={[0.12 * Math.sin(i), i * 2.4, 0.16 * Math.cos(i)]} castShadow receiveShadow>
        <meshStandardMaterial color={box ? "#b78c5c" : i % 3 ? "#ded7c4" : "#bbbaa8"}
          side={THREE.DoubleSide} roughness={0.98} />
      </mesh>;
    })}
  </group>;
}

function FeedHeap({ k }: { k: string }) {
  const leaves = useMemo(() => k === "napier" ? napierClumpGeometry() : undefined, [k]);
  const straw = useMemo(() => k === "paddy" ? strawSurface() : undefined, [k]);
  const pile = useMemo(() => bulkPileGeometry(1.6, 1.2, 1.4, k.length), [k]);
  const maps = useMemo(() => createTerrainPBR(k === "napier" || k === "agri" ? "grass" : "soil", 1.5), [k]);
  const h = (a: number, b: number) => {
    const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5;
    return s - Math.floor(s);
  };

  if (k === "napier") {
    return (
      <group>
        <mesh geometry={pile} scale={[1,1,1]} position={[0,0.01,0]} castShadow receiveShadow>
          <meshStandardMaterial {...maps} vertexColors color="#9cad54" roughness={0.86} />
        </mesh>
        {Array.from({ length: 7 }).map((_, i) => {
          const a = (i / 7) * 6.28;
          const ht = 2.2 + h(i, 1) * 0.6;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.5 - 1.4, 0.03, Math.sin(a) * 0.5 + 0.6]}
              rotation={[0, a, (h(i, 2) - 0.5) * 0.15]} scale={[0.85,ht,0.85]} geometry={leaves}
              castShadow
            >
              <meshStandardMaterial vertexColors side={THREE.DoubleSide} color="#69973f" roughness={0.77} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (k === "paddy") {
    const bales: { pos: [number, number, number]; alt: boolean }[] = [];
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 3 - l; i++)
        for (let j = 0; j < 2; j++) {
          bales.push({
            pos: [(i - (2 - l) / 2) * 1.15, 0.28 + l * 0.56, (j - 0.5) * 0.65],
            alt: (i + j + l) % 2 === 1,
          });
        }
    return (
      <group>
        {bales.map((b, idx) => (
          <mesh key={idx} position={b.pos} castShadow receiveShadow>
            <boxGeometry args={[1.1, 0.55, 0.6]} />
            <meshStandardMaterial
              map={straw} bumpMap={straw} bumpScale={0.022}
              color={b.alt ? "#dfc391" : "#f7e7c1"}
              roughness={0.88}
            />
          </mesh>
        ))}
      </group>
    );
  }

  if (k === "agri") {
    return (
      <group>
        <mesh geometry={pile} scale={[1,0.9,1]} position={[0,0.01,0]} castShadow receiveShadow>
          <meshStandardMaterial {...maps} vertexColors color="#dabb92" roughness={0.86} />
        </mesh>
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh
            key={i}
            position={[(h(i, 3) - 0.5) * 2.2, 0.08, (h(i, 4) - 0.5) * 2.2 + 1.4]}
            rotation={[0, h(i, 5) * 3, 0]}
            castShadow
          >
            <boxGeometry args={[1.3, 0.06, 0.12]} />
            <meshStandardMaterial
              color={i % 3 ? "#c8b06a" : "#8a6a33"}
              roughness={0.85}
            />
          </mesh>
        ))}
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh
            key={`c-${i}`}
            position={[(h(i, 6) - 0.5) * 1.6 - 1.6, 0.12, (h(i, 7) - 0.5) * 1.4]}
            rotation={[0, h(i, 8) * 3, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.12, 0.12, 0.5, 8]} />
            <meshStandardMaterial color="#d9b24a" roughness={0.78} />
          </mesh>
        ))}
      </group>
    );
  }

  if (k === "pm") {
    return (
      <group>
        <mesh geometry={pile} scale={[1,1,1]} position={[0,0.01,0]} castShadow receiveShadow>
          <meshStandardMaterial {...maps} vertexColors color="#ac8869" roughness={0.86} />
        </mesh>
        <mesh position={[1.5, 0.35, 0.8]} castShadow receiveShadow>
          <coneGeometry args={[1.0, 0.7, 12]} />
          <meshStandardMaterial color="#5d4129" roughness={0.92} />
        </mesh>
      </group>
    );
  }

  if (k === "dung") {
    return (
      <group>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.5, 1.7, 0.45, 16]} />
          <meshStandardMaterial color="#6a5730" roughness={0.9} />
        </mesh>
        <mesh geometry={pile} scale={[0.72,0.5,0.72]} position={[0,0.42,0]} castShadow receiveShadow>
          <meshStandardMaterial {...maps} vertexColors color="#96875f" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.25, -1.9]} castShadow>
          <boxGeometry args={[2.4, 0.5, 0.12]} />
          <meshStandardMaterial color="#9fb3a8" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.25, 1.9]} castShadow>
          <boxGeometry args={[2.4, 0.5, 0.12]} />
          <meshStandardMaterial color="#9fb3a8" roughness={0.6} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 1.1, 1.3]} />
        <meshStandardMaterial color="#56706a" roughness={0.75} />
      </mesh>
      <RecoveredPaper />
    </group>
  );
}

export function FeedsWorld({
  fSel,
  fUser,
  onAutoSelect,
  inspecting,
}: {
  fSel: number;
  fUser: boolean;
  inspecting: boolean;
  onAutoSelect: (idx: number) => void;
}) {
  const placeCamera = useInspectionCamera(inspecting);
  const groundPBR = useMemo(() => createTerrainPBR("grass", 40), []);
  const padPBR = useMemo(() => createTerrainPBR("concrete", 4), []);

  const domeRef = useRef<THREE.Mesh>(null);
  const ag1Ref = useRef<THREE.Group>(null);
  const ag2Ref = useRef<THREE.Group>(null);
  const mixerRefs = useRef<(THREE.Group | null)[]>([]);
  const tractorRefs = useRef<(THREE.Group | null)[]>([]);
  const trolleyWheels = useMemo(() => FEED6.map(() => [-1,1].map(() => makeTrolleyWheel(0.38,0.28))), []);
  const axle = useMemo(() => trolleyAxle(1.24,0.35), []);
  const loadRefs = useRef<(THREE.Mesh | null)[]>([]);
  const beds = useRef<(THREE.Group | null)[]>([]);
  const dischargeFrame = useRef<THREE.Group>(null);
  const pickupFrame = useRef<THREE.Group>(null);
  const streams = useMemo(() => ({ pickup: createDischarge(), discharge: createDischarge() }), []);
  const haulState = useRef({ streams, elapsed: 0 });
  const gates = useRef<(THREE.Group | null)[]>([]);
  const loadShape = useMemo(() => bulkPileGeometry(0.71,0.48,0.48), []);
  const bottle = useMemo(() => new THREE.LatheGeometry([
    [0,0],[0.23,0.025],[0.29,0.09],[0.32,0.19],[0.32,1.87],
    [0.30,1.99],[0.23,2.09],[0.095,2.17],[0.072,2.2],[0.072,2.28],[0,2.28],
  ].map(([r,h]) => new THREE.Vector2(r,h)),32), []);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bubRefs = useRef<(THREE.Mesh | null)[]>([]);

  const camP = useRef(new THREE.Vector3(0, 16, 30));
  const camL = useRef(new THREE.Vector3(0, 1, 0));
  const tP = useRef(new THREE.Vector3());
  const tL = useRef(new THREE.Vector3());
  const orbRef = useRef(0);
  const autoRef = useRef(0);
  const firstRef = useRef(true);

  const stations = useMemo(
    () =>
      FEED6.map((f, i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        return {
          ...f,
          i,
          a,
          ca: Math.cos(a),
          sa: Math.sin(a),
        };
      }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta) * 0.5;
    const t = state.clock.elapsedTime * 0.5;
    if (!inspecting) orbRef.current += dt * 0.07;

    if (!fUser && !inspecting) {
      autoRef.current += dt;
      if (autoRef.current > 3.2) {
        autoRef.current = 0;
        onAutoSelect((fSel + 1) % 6);
      }
    }

    if (domeRef.current) {
      domeRef.current.scale.y = 0.55 + 0.04 * Math.sin(t * 1.3);
    }
    if (ag1Ref.current) ag1Ref.current.rotation.y += dt * 1.6;
    if (ag2Ref.current) ag2Ref.current.rotation.y += dt * 1.6;
    mixerRefs.current.forEach((m) => {
      if (m) m.rotation.x += dt * 9;
    });

    bubRefs.current.forEach((b, i) => {
      if (!b) return;
      const q = (t * 0.25 + i / 10) % 1;
      b.position.set(
        Math.cos(i * 2.4) * 1.6,
        3.6 + q * 3.2,
        Math.sin(i * 2.4) * 1.6
      );
      b.scale.setScalar(1 - q * 0.6);
    });

    // Advance on the same capped clock as the falling particles, including on slow GPUs.
    haulState.current.elapsed += Math.min(delta, 0.08);
    const { pickup, discharge } = haulState.current.streams;
    pickup.emitting = false;
    discharge.emitting = false;
    stations.forEach((s, i) => {
      const time = (haulState.current.elapsed + i * cycleSeconds / stations.length) % cycleSeconds;
      const haul = ss(clamp((time - 3) / 5));
      const returning = ss(clamp((time - 12) / 7));
      const r = lerp(PICKUP, DELIVERY, haul - returning);
      const tr = tractorRefs.current[i];
      if (tr) {
        tr.position.set(s.ca * r, 0, s.sa * r);
        tr.rotation.y = Math.PI - s.a;
        for (const wheel of trolleyWheels[i]) wheel.rotation.z = (r - PICKUP) / 0.38;
      }
      // Hold the gate shut while raising the bed. Once released, gravity
      // accelerates the load down the bed against sliding friction.
      const slideTime = Math.max(0, time - 9.3);
      const slide = clamp(0.5 * slideAcceleration * slideTime ** 2 / BED_LENGTH);
      const full = clamp((time - 0.38) / 1.7) * (1 - slide);
      const ld = loadRefs.current[i];
      if (ld) {
        ld.position.x = 0.75 * (1 - slide);
        ld.scale.set(1 - slide, clamp((time - 0.38) / 1.7), 1);
        ld.visible = full > 0.01;
      }
      const tilt = TIP_ANGLE * ss(clamp((time - 8) / 1.3)) * (1 - ss(clamp(time - 10.7)));
      const bed = beds.current[i];
      if (bed) bed.rotation.z = tilt;
      const gate = gates.current[i];
      if (gate) gate.rotation.z = -1.45 * ss(clamp((time - 9.05) / 0.25)) * (1 - ss(clamp(time - 10.7)));

      if (time < 1.7 && pickupFrame.current) {
        pickupFrame.current.rotation.y = Math.PI - s.a;
        pickupFrame.current.position.set(s.ca * RS, 0.88, s.sa * RS);
        pickup.batch = i;
        pickup.color = s.c;
        pickup.outlet.set(0, 1.05, 0.32);
        pickup.velocity.set(0, 0, -0.7);
        pickup.emitting = true;
      }
      if (slideTime > 0 && slideTime < dischargeTime && dischargeFrame.current) {
        dischargeFrame.current.rotation.y = Math.PI - s.a;
        dischargeFrame.current.position.set(s.ca * GRATE, -0.15, s.sa * GRATE);
        discharge.batch = i;
        discharge.color = s.c;
        discharge.outlet.set(0.35, 1, 0);
        const speed = slideAcceleration * slideTime;
        discharge.velocity.set(-speed * Math.cos(tilt), -speed * Math.sin(tilt), 0);
        discharge.emitting = true;
      }
      const rg = ringRefs.current[i];
      if (rg) {
        const mat = rg.material as THREE.MeshBasicMaterial;
        mat.opacity = lerp(mat.opacity, i === fSel ? 0.9 : 0, Math.min(1, dt * 6));
      }
    });

    if (fUser && fSel >= 0) {
      const s = stations[fSel];
      const a = s.a + 0.38;
      tP.current.set(Math.cos(a) * (RS + 10), 8.5, Math.sin(a) * (RS + 10));
      tL.current.set(s.ca * 8, 1.2, s.sa * 8);
    } else {
      const aspect = state.size.width / Math.max(1, state.size.height);
      const rr = 31 * Math.max(1, 1.5 / Math.max(0.3, aspect));
      tP.current.set(
        Math.cos(orbRef.current) * rr,
        (17 * rr) / 31,
        Math.sin(orbRef.current) * rr
      );
      tL.current.set(0, 1, 0);
    }

    const k = firstRef.current ? 1 : 1 - Math.exp(-dt * 2.2);
    firstRef.current = false;
    camP.current.lerp(tP.current, k);
    camL.current.lerp(tL.current, k);
    placeCamera(camP.current, camL.current);
  });

  return (
    <>
      <StudioEnvironment shadowBounds={22} fogNear={55} fogFar={145} />

      {/* Ground & Concrete Pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[280, 280]} />
        <meshStandardMaterial
          map={groundPBR.map}
          normalMap={groundPBR.normalMap}
          roughnessMap={groundPBR.roughnessMap}
          roughness={0.9}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[5.6, 48]} />
        <meshStandardMaterial
          map={padPBR.map}
          normalMap={padPBR.normalMap}
          roughnessMap={padPBR.roughnessMap}
          roughness={0.85}
        />
      </mesh>

      {/* Center Patented CSTR Digester */}
      <group>
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[3.2, 3.2, 3, 48]} />
          <meshPhysicalMaterial
            color="#e6f2ef"
            transparent
            opacity={0.28}
            roughness={0.12}
            metalness={0.05}
            clearcoat={1}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.3, 3.3, 0.12, 48]} />
          <meshStandardMaterial color="#14302b" metalness={0.45} roughness={0.45} />
        </mesh>
        {[3.0, 0.18].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[3.22, 0.08, 8, 48]} />
            <meshStandardMaterial color="#14302b" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        {Array.from({ length: 8 }).map((_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return (
            <mesh
              key={k}
              position={[Math.cos(a) * 3.22, 1.5, Math.sin(a) * 3.22]}
              castShadow
            >
              <boxGeometry args={[0.1, 3, 0.1]} />
              <meshStandardMaterial color="#14302b" metalness={0.5} roughness={0.4} />
            </mesh>
          );
        })}

        {/* Slurry */}
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[3.08, 3.08, 2.2, 40]} />
          <meshStandardMaterial
            color="#7a5426"
            transparent
            opacity={0.45}
            roughness={0.7}
            depthWrite={false}
          />
        </mesh>

        {/* Central Shaft + Drive */}
        <mesh position={[0, 3.0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 5.6, 12]} />
          <meshStandardMaterial color="#9aa5a8" metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[0, 5.1, 0]} castShadow>
          <boxGeometry args={[0.8, 0.5, 0.8]} />
          <meshStandardMaterial color="#2f4f8f" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0, 5.7, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.7, 16]} />
          <meshStandardMaterial color="#2f5fb3" metalness={0.4} roughness={0.4} />
        </mesh>

        {/* Central Agitators */}
        {[0.7, 1.7].map((y, idx) => (
          <group
            key={y}
            position={[0, y, 0]}
            ref={idx === 0 ? ag1Ref : ag2Ref}
          >
            {[0, 1, 2].map((k) => (
              <group key={k} rotation={[0, k * 2.094, 0]}>
                <mesh position={[0.7, 0, 0]} rotation={[0.35, 0, 0]} castShadow>
                  <boxGeometry args={[1.2, 0.06, 0.36]} />
                  <meshStandardMaterial color="#c47d14" metalness={0.3} roughness={0.45} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* 4 Submersible Mixers */}
        {[45, 135, 225, 315].map((d, idx) => {
          const a = (d * Math.PI) / 180;
          const r = 2.35;
          return (
            <group
              key={d}
              position={[Math.cos(a) * r, 0, Math.sin(a) * r]}
              rotation={[0, -a, 0]}
            >
              <mesh position={[0, 2.25, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.05, 3.9, 10]} />
                <meshStandardMaterial color="#14302b" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0.35, 0.55, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.2, 0.2, 0.6, 14]} />
                <meshStandardMaterial color="#c47d14" metalness={0.35} roughness={0.4} />
              </mesh>
              <group
                position={[0.7, 0.55, 0]}
                ref={(el) => {
                  mixerRefs.current[idx] = el;
                }}
              >
                {[0, 1, 2].map((b) => (
                  <mesh
                    key={b}
                    position={[0, Math.cos(b * 2.09) * 0.18, Math.sin(b * 2.09) * 0.18]}
                    rotation={[b * 2.09, 0, 0]}
                  >
                    <boxGeometry args={[0.04, 0.38, 0.13]} />
                    <meshStandardMaterial color="#c9ced0" metalness={0.8} roughness={0.25} />
                  </mesh>
                ))}
              </group>
            </group>
          );
        })}

        {/* Gas Dome */}
        <mesh ref={domeRef} position={[0, 3.05, 0]} castShadow>
          <sphereGeometry args={[3.2, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            color="#0878b8"
            transparent
            opacity={0.55}
            roughness={0.2}
            clearcoat={0.8}
            depthWrite={false}
          />
        </mesh>

        {/* Methane Bubbles */}
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              bubRefs.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshStandardMaterial
              color="#4cc2ff"
              emissive="#0878b8"
              emissiveIntensity={0.4}
              transparent
              opacity={0.78}
            />
          </mesh>
        ))}

        {/* 1 kg CBG Cascade */}
        {[0, 1, 2].map((i) => (
          <group key={i} position={[4.3,0.11,-0.8+i*0.8]}>
            <mesh geometry={bottle} castShadow>
              <meshStandardMaterial color="#0878b8" metalness={0.48} roughness={0.35} />
            </mesh>
            <mesh position={[0,2.34,0]} castShadow>
              <cylinderGeometry args={[0.09,0.08,0.14,8]} />
              <meshStandardMaterial color="#c39a54" metalness={0.78} roughness={0.32} />
            </mesh>
          </group>
        ))}
        <mesh position={[4.3,2.52,0]} rotation={[Math.PI/2,0,0]} castShadow>
          <cylinderGeometry args={[0.042,0.042,1.88,12]} />
          <meshStandardMaterial color="#9aa5a8" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[4.3,0.07,0]} receiveShadow>
          <boxGeometry args={[0.92,0.14,2.48]} />
          <meshStandardMaterial color="#46545a" roughness={0.55} metalness={0.58} />
        </mesh>

        <SceneLabel position={[0, 7.6, 0]} className="f3lab h3ov dim" text="Patented CSTR · central agitator + 4 submersible mixers" />
        <SceneLabel position={[4.3, 2.7, 0]} className="f3lab h3ov lane" text="1 kg CBG" />
      </group>

      {/* 6 Feedstock Stations + Shuttling Tractors */}
      <group ref={pickupFrame}>
        <MaterialDischarge stream={streams.pickup} width={1.44} depth={1.05} size={0.055} />
      </group>
      <group ref={dischargeFrame}>
        <MaterialDischarge stream={streams.discharge} width={1.7} depth={1.15} size={0.065} />
      </group>
      {stations.map((s, i) => {
        const on = i === fSel;
        return (
          <group key={s.k}>
            <group position={[s.ca * RS, 0, s.sa * RS]} rotation={[0, Math.PI - s.a, 0]}>
              <group position={[0, 0, 3.1]}><FeedHeap k={s.k} /></group>
              <mesh position={[0, 1.25, 1.7]} rotation={[0.43, 0, 0]} castShadow>
                <boxGeometry args={[0.55, 0.16, 3.04]} />
                <meshStandardMaterial color="#42545b" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.7, 1.35]} castShadow>
                <boxGeometry args={[0.22, 1.4, 0.22]} />
                <meshStandardMaterial color="#697a75" />
              </mesh>
            </group>

            {/* Road */}
            <group rotation={[0,-s.a,0]}><ReceivingConveyor color={s.c} labelled={i === (fSel < 0 ? 0 : fSel)} /></group>
            <group position={[s.ca * GRATE, 0.04, s.sa * GRATE]} rotation={[0,-s.a,0]}>
              <mesh><boxGeometry args={[1.8, 0.04, 1.3]} /><meshStandardMaterial color="#1e2828" /></mesh>
              {Array.from({ length: 9 }, (_, bar) => <mesh key={bar} position={[(bar-4)*0.2,0.03,0]}>
                <boxGeometry args={[0.045,0.04,1.3]} /><meshStandardMaterial color="#82908b" metalness={0.6} />
              </mesh>)}
            </group>
            <mesh
              position={[s.ca * 9, 0.015, s.sa * 9]}
              rotation={[-Math.PI / 2, 0, -s.a]}
              receiveShadow
            >
              <planeGeometry args={[10.4, 1.8]} />
              <meshStandardMaterial color="#b7c6be" roughness={0.9} />
            </mesh>

            {/* Selection Ring */}
            <mesh
              ref={(el) => {
                ringRefs.current[i] = el;
              }}
              position={[s.ca * RS + s.sa * 3.1, 0.05, s.sa * RS - s.ca * 3.1]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[2.6, 2.9, 44]} />
              <meshBasicMaterial
                color="#0878b8"
                transparent
                opacity={0}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>

            {/* Tractor + Trailer */}
            <group
              name={`Feed haul · ${s.n}`}
              ref={(el) => {
                tractorRefs.current[i] = el;
              }}
            >
              {trolleyWheels[i].map((wheel,wi) =>
                <primitive key={wi} object={wheel} position={[-2,0.38,wi === 0 ? -0.62 : 0.62]} />)}
              <mesh geometry={axle} position={[-2,0.38,0]} castShadow>
                <meshStandardMaterial color="#485050" metalness={0.66} roughness={0.63} />
              </mesh>
              <Suspense fallback={null}><Tractor /></Suspense>
              <mesh position={[-1.25,0.46,0]} castShadow>
                <boxGeometry args={[0.9,0.12,0.14]} /><meshStandardMaterial color="#42545b" />
              </mesh>
              <mesh position={[-2.0, 0.75, 0]} castShadow>
                <boxGeometry args={[1.5, 0.12, 1.1]} />
                <meshStandardMaterial color="#14302b" roughness={0.5} />
              </mesh>
              <group name="Tipping bed" position={[-REAR_HINGE,0.84,0]} ref={el => { beds.current[i]=el; }}>
                <group position={[0,0.42,0]} ref={el => { gates.current[i]=el; }}>
                  <mesh position={[0,-0.19,0]} castShadow>
                    <boxGeometry args={[0.045,0.38,1.1]} /><meshStandardMaterial color="#849587" />
                  </mesh>
                </group>
                <mesh position={[0.75,0,0]} castShadow>
                  <boxGeometry args={[1.54,0.08,1.14]} />
                  <meshStandardMaterial color="#697a75" metalness={0.58} roughness={0.5} />
                </mesh>
                <mesh position={[BED_LENGTH,0.19,0]} castShadow>
                  <boxGeometry args={[0.045,0.38,1.1]} /><meshStandardMaterial color="#849587" />
                </mesh>
                {[-1,1].map(side => <mesh key={side} position={[0.75,0.19,side*0.56]} castShadow>
                  <boxGeometry args={[1.54,0.38,0.045]} />
                  <meshStandardMaterial color="#849587" metalness={0.52} roughness={0.5} />
                </mesh>)}
              <mesh
                name="Trailer payload"
                ref={(el) => {
                  loadRefs.current[i] = el;
                }}
                geometry={loadShape}
                position={[0.76,0.045,0]}
                castShadow
              >
                <meshStandardMaterial color={s.c} vertexColors roughness={0.85} />
              </mesh>
              </group>
            </group>

            <SceneLabel position={[s.ca * RS + s.sa * 3.1, on ? 3.6 : 3.1, s.sa * RS - s.ca * 3.1]} className={`f3lab h3ov ${on ? "dark" : "dim"}`} text={`${s.n} · ${s.r} kg`} />
          </group>
        );
      })}
    </>
  );
}
