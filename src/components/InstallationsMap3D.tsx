"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export interface Plant3DItem {
  i: number;
  n: string;
  t: number;
  f: string;
  s: "c" | "u";
  loc: string;
  ll: [number, number] | null;
  xy: [number, number] | null;
  own?: number;
  visible: boolean;
}

export interface CameraTarget {
  pos: [number, number, number];
  lookAt: [number, number, number];
  nonce: number;
}

interface Props {
  W: number;
  H: number;
  east: [number, number][];
  west: [number, number][];
  cities: [string, number, number, number][];
  states: [string, number, number][];
  pj: (lon: number, lat: number) => [number, number];
  plants: Plant3DItem[];
  selIdx: number | null;
  hovIdx: number | null;
  onSelect: (idx: number | null) => void;
  onHover: (idx: number | null) => void;
  cameraTarget: CameraTarget;
  zoomStepNonce: { dir: 1 | -1; nonce: number } | null;
}

const SCALE = 0.015;

export function toWorld(
  xy: [number, number],
  W: number,
  H: number
): [number, number] {
  return [(xy[0] - W / 2) * SCALE, (xy[1] - H / 2) * SCALE];
}

function Landmass3D({
  W,
  H,
  east,
  west,
}: {
  W: number;
  H: number;
  east: [number, number][];
  west: [number, number][];
}) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const pt = (x: number, y: number): [number, number] => [
      (x - W / 2) * SCALE,
      -(y - H / 2) * SCALE,
    ];

    const [sx, sy] = pt(0, 0);
    shape.moveTo(sx, sy);
    const [tx, ty] = pt(W, 0);
    shape.lineTo(tx, ty);

    for (const p of east) {
      const [px, py] = pt(p[0], p[1]);
      shape.lineTo(px, py);
    }
    for (const p of west) {
      const [px, py] = pt(p[0], p[1]);
      shape.lineTo(px, py);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
      curveSegments: 8,
    });
    // Rotate so shape X stays X, shape Y becomes -Z, extrusion Z goes +Y
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [W, H, east, west]);

  const topMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f8fafc",
        roughness: 0.68,
        metalness: 0.04,
      }),
    []
  );

  const sideMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#cbd5e1",
        roughness: 0.55,
        metalness: 0.1,
      }),
    []
  );

  const outlinePoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    const add = (x: number, y: number) => {
      const [wx, wz] = toWorld([x, y], W, H);
      pts.push([wx, 0.53, wz]);
    };
    add(0, 0);
    add(W, 0);
    east.forEach((p) => add(p[0], p[1]));
    west.forEach((p) => add(p[0], p[1]));
    add(0, 0);
    return pts;
  }, [W, H, east, west]);

  return (
    <group>
      <mesh
        geometry={geometry}
        material={[topMat, sideMat]}
        receiveShadow
        castShadow
      />
      <Line
        points={outlinePoints}
        color="#64748b"
        lineWidth={1.3}
        transparent
        opacity={0.7}
      />
    </group>
  );
}

function OceanGrid() {
  return (
    <group position={[0, -0.02, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[70, 70]} />
        <meshStandardMaterial color="#e2eef8" roughness={0.85} metalness={0.02} />
      </mesh>
      <gridHelper args={[44, 36, "#bfd5ea", "#d4e3f2"]} position={[0, 0.01, 0]} />
      {[8, 13, 18].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[r - 0.03, r, 96]} />
          <meshBasicMaterial color="#93c5fd" transparent opacity={0.32} />
        </mesh>
      ))}
    </group>
  );
}

function NetworkArcs({
  plants,
  W,
  H,
}: {
  plants: Plant3DItem[];
  W: number;
  H: number;
}) {
  const arcs = useMemo(() => {
    const hub = plants[0]; // Raj Clean Energy Satara HQ
    if (!hub?.xy) return [];
    const [hx, hz] = toWorld(hub.xy, W, H);
    const targets = plants.filter(
      (p) =>
        p.i !== 0 &&
        p.xy &&
        (p.own === 1 || p.t >= 20 || p.loc.includes("Gujarat") || p.loc.includes("Rajasthan"))
    );
    return targets.map((p) => {
      const [tx, tz] = toWorld(p.xy!, W, H);
      const dist = Math.hypot(tx - hx, tz - hz);
      const midX = (hx + tx) / 2;
      const midZ = (hz + tz) / 2;
      const peakY = 0.75 + Math.min(2.6, dist * 0.28);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(hx, 0.58, hz),
        new THREE.Vector3(midX, peakY, midZ),
        new THREE.Vector3(tx, 0.58, tz)
      );
      return {
        key: p.i,
        points: curve.getPoints(28).map((v) => [v.x, v.y, v.z] as [number, number, number]),
        visible: p.visible && hub.visible,
      };
    });
  }, [plants, W, H]);

  return (
    <group>
      {arcs.map(
        (a) =>
          a.visible && (
            <Line
              key={a.key}
              points={a.points}
              color="#38bdf8"
              lineWidth={1.1}
              transparent
              opacity={0.36}
              dashed
              dashSize={0.22}
              gapSize={0.14}
            />
          )
      )}
    </group>
  );
}

function PlantBeacon({
  plant,
  W,
  H,
  selected,
  hovered,
  onSelect,
  onHover,
}: {
  plant: Plant3DItem;
  W: number;
  H: number;
  selected: boolean;
  hovered: boolean;
  onSelect: (idx: number) => void;
  onHover: (idx: number | null) => void;
}) {
  const crownRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const ownRingRef = useRef<THREE.Mesh>(null);

  const [wx, wz] = useMemo(() => {
    if (!plant.xy) return [0, 0];
    return toWorld(plant.xy, W, H);
  }, [plant.xy, W, H]);

  const isComm = plant.s === "c";
  const baseColor = isComm ? "#0284c7" : "#ea580c";
  const glowColor = isComm ? "#38bdf8" : "#fb923c";
  const spireH = 0.35 + Math.min(1.5, (plant.t / 30) * 1.25);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (crownRef.current) {
      crownRef.current.rotation.y = t * 1.4 + plant.i;
      crownRef.current.position.y =
        spireH + 0.24 + Math.sin(t * 2.2 + plant.i) * 0.05;
    }
    if (pulseRef.current && plant.visible) {
      const phase = ((t * 0.75 + plant.i * 0.17) % 1);
      const s = 1 + phase * 1.8;
      pulseRef.current.scale.set(s, s, 1);
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * (selected ? 0.75 : isComm ? 0.45 : 0.25);
    }
    if (ownRingRef.current) {
      ownRingRef.current.rotation.z = t * 0.8;
    }
  });

  if (!plant.xy) return null;

  const scale = selected ? 1.35 : hovered ? 1.2 : plant.visible ? 1 : 0.45;
  const opacity = plant.visible ? 1 : 0.16;

  return (
    <group
      position={[wx, 0.52, wz]}
      scale={[scale, scale, scale]}
      onClick={(e) => {
        e.stopPropagation();
        if (plant.visible) onSelect(plant.i);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (plant.visible) {
          document.body.style.cursor = "pointer";
          onHover(plant.i);
        }
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
        onHover(null);
      }}
    >
      {/* Base pedestal */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.08, 20]} />
        <meshStandardMaterial
          color={selected ? "#0f172a" : "#ffffff"}
          roughness={0.35}
          metalness={0.2}
          transparent={!plant.visible}
          opacity={opacity}
        />
      </mesh>

      {/* Energy spire */}
      <mesh position={[0, spireH / 2 + 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.085, spireH, 16]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={glowColor}
          emissiveIntensity={selected || hovered ? 0.85 : 0.4}
          roughness={0.25}
          metalness={0.35}
          transparent={!plant.visible}
          opacity={opacity}
        />
      </mesh>

      {/* Floating diamond crown */}
      <mesh ref={crownRef} position={[0, spireH + 0.24, 0]}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={selected || hovered ? 1.1 : 0.55}
          roughness={0.15}
          metalness={0.5}
          transparent={!plant.visible}
          opacity={opacity}
        />
      </mesh>

      {/* Animated ground pulse ring */}
      {plant.visible && (
        <mesh
          ref={pulseRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.015, 0]}
        >
          <ringGeometry args={[0.18, 0.25, 32]} />
          <meshBasicMaterial color={glowColor} transparent opacity={0.45} />
        </mesh>
      )}

      {/* Raj Group orbital ring */}
      {plant.own === 1 && plant.visible && (
        <mesh
          ref={ownRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.025, 0]}
        >
          <ringGeometry args={[0.27, 0.32, 6]} />
          <meshBasicMaterial color="#004096" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Selected / Hovered 3D floating tag */}
      {(selected || hovered) && plant.visible && (
        <Html
          position={[0, spireH + 0.55, 0]}
          center
          distanceFactor={12}
          style={{ pointerEvents: "none" }}
        >
          <div className="pm3dBadge">
            <span className={`dot ${plant.s}`} />
            <strong>{plant.n}</strong>
            <span className="cap">{plant.t} TPD</span>
          </div>
        </Html>
      )}
    </group>
  );
}

function MapLabels({
  cities,
  states,
  pj,
  W,
  H,
}: {
  cities: [string, number, number, number][];
  states: [string, number, number][];
  pj: (lon: number, lat: number) => [number, number];
  W: number;
  H: number;
}) {
  return (
    <group>
      {states.map(([name, lon, lat]) => {
        const [wx, wz] = toWorld(pj(lon, lat), W, H);
        return (
          <Html
            key={name}
            position={[wx, 0.56, wz]}
            center
            distanceFactor={18}
            style={{ pointerEvents: "none" }}
          >
            <span className="pm3dState">{name}</span>
          </Html>
        );
      })}
      {cities.map(([name, lon, lat, major]) => {
        const [wx, wz] = toWorld(pj(lon, lat), W, H);
        return (
          <group key={name} position={[wx, 0.54, wz]}>
            <mesh>
              <sphereGeometry args={[major ? 0.065 : 0.045, 12, 12]} />
              <meshBasicMaterial color="#475569" />
            </mesh>
            <Html
              position={[0.15, 0.1, 0]}
              distanceFactor={16}
              style={{ pointerEvents: "none" }}
            >
              <span className={`pm3dCity${major ? " major" : ""}`}>{name}</span>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function CameraRig({
  cameraTarget,
  zoomStepNonce,
}: {
  cameraTarget: CameraTarget;
  zoomStepNonce: { dir: 1 | -1; nonce: number } | null;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...cameraTarget.pos));
  const goalLook = useRef(new THREE.Vector3(...cameraTarget.lookAt));

  useEffect(() => {
    goalPos.current.set(...cameraTarget.pos);
    goalLook.current.set(...cameraTarget.lookAt);
    animatingRef.current = true;
  }, [cameraTarget]);

  useEffect(() => {
    if (!zoomStepNonce || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const dirVec = new THREE.Vector3().subVectors(camera.position, ctrl.target);
    const factor = zoomStepNonce.dir > 0 ? 0.78 : 1.28;
    const nextDist = Math.min(28, Math.max(4.5, dirVec.length() * factor));
    dirVec.setLength(nextDist);
    goalPos.current.copy(ctrl.target).add(dirVec);
    goalLook.current.copy(ctrl.target);
    animatingRef.current = true;
  }, [zoomStepNonce, camera]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const alpha = Math.min(1, delta * 5.2);
    camera.position.lerp(goalPos.current, alpha);
    controlsRef.current.target.lerp(goalLook.current, alpha);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(goalPos.current) < 0.05 &&
      controlsRef.current.target.distanceTo(goalLook.current) < 0.05
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.25}
      minDistance={4.5}
      maxDistance={28}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

export function InstallationsMap3D(props: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 12.5, 13.5], fov: 40, near: 0.1, far: 120 }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#e6f0f9"]} />
      <fog attach="fog" args={["#e6f0f9", 24, 52]} />
      <ambientLight intensity={0.85} />
      <directionalLight
        position={[10, 18, 12]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-10, 8, -10]} intensity={0.45} color="#bfdbfe" />

      <OceanGrid />
      <Landmass3D W={props.W} H={props.H} east={props.east} west={props.west} />
      <NetworkArcs plants={props.plants} W={props.W} H={props.H} />
      <MapLabels
        cities={props.cities}
        states={props.states}
        pj={props.pj}
        W={props.W}
        H={props.H}
      />

      {props.plants.map((p) => (
        <PlantBeacon
          key={p.i}
          plant={p}
          W={props.W}
          H={props.H}
          selected={props.selIdx === p.i}
          hovered={props.hovIdx === p.i}
          onSelect={(idx) => props.onSelect(props.selIdx === idx ? null : idx)}
          onHover={props.onHover}
        />
      ))}

      <CameraRig
        cameraTarget={props.cameraTarget}
        zoomStepNonce={props.zoomStepNonce}
      />
    </Canvas>
  );
}
