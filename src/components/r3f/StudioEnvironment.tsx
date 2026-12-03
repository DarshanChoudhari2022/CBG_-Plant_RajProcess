"use client";

import { Environment } from "@react-three/drei";
import { Suspense } from "react";
import { isLiteDevice } from "@/lib/threeKit";
import { WorldHorizon } from "./WorldHorizon";

interface StudioEnvironmentProps {
  sunPosition?: [number, number, number];
  shadowBounds?: number;
  shadowTarget?: [number, number, number];
  fogNear?: number;
  fogFar?: number;
  fogColor?: string;
}

export function StudioEnvironment({
  sunPosition = [-26, 17, 22],
  shadowBounds = 40,
  fogNear = 125,
  fogFar = 320,
  fogColor = "#dce8ef",
}: StudioEnvironmentProps) {
  const lite = isLiteDevice();

  return (
    <>
      <color attach="background" args={["#d7e8f0"]} />
      <fog attach="fog" args={[fogColor, Math.max(fogNear, 115), Math.max(fogFar, 300)]} />
      {/* Locally bundled outdoor HDR panorama, Spruit Sunrise by Poly Haven (CC0). */}
      <Suspense fallback={null}>
        <Environment files="/images/spruit-sunrise-1k.hdr" background
          backgroundBlurriness={0.035} backgroundIntensity={0.78} environmentIntensity={0.63} />
      </Suspense>
      <Suspense fallback={null}>
        <WorldHorizon innerRadius={shadowBounds > 45 ? 64 : 52} />
      </Suspense>
      <hemisphereLight args={["#e6f3ff", "#6f624c", 0.42]} />
      <directionalLight
        position={sunPosition}
        intensity={1.35}
        color="#fff3de"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-shadowBounds}
        shadow-camera-right={shadowBounds}
        shadow-camera-top={shadowBounds}
        shadow-camera-bottom={-shadowBounds}
        shadow-camera-near={1}
        shadow-camera-far={shadowBounds * 5}
        shadow-bias={lite ? -0.001 : -0.0003}
        shadow-normalBias={lite ? 0.06 : 0.025}
      />
      <directionalLight
        position={[24, 14, -18]}
        intensity={0.35}
        color="#c6e4ff"
      />

    </>
  );
}
