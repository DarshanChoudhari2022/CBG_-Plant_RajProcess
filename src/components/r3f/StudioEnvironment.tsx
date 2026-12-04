"use client";

import { Environment } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { Suspense } from "react";
import { EquirectangularReflectionMapping, SRGBColorSpace, TextureLoader } from "three";
import { isLiteDevice } from "@/lib/threeKit";
import { WorldHorizon } from "./WorldHorizon";

interface StudioEnvironmentProps {
  shadowBounds?: number;
  fogNear?: number;
  fogFar?: number;
  fogColor?: string;
}

// Kloofendal 48d Partly Cloudy (Pure Sky), Greg Zaal and Jarod Guest, Poly Haven (CC0).
// The solar disc is at azimuth 34.2°, elevation 47.9° in the source panorama.
const skyRotation: [number, number, number] = [0, -100.8 * Math.PI / 180, 0];

function DaylightSky() {
  const panorama = useLoader(TextureLoader, "/images/kloofendal-sky.webp");
  return <primitive object={panorama} attach="background" mapping={EquirectangularReflectionMapping}
    colorSpace={SRGBColorSpace} dispose={null} />;
}

export function StudioEnvironment({
  shadowBounds = 40,
  fogNear = 125,
  fogFar = 320,
  fogColor = "#9ca2b0",
}: StudioEnvironmentProps) {
  const lite = isLiteDevice();

  return (
    <>
      <color attach="background" args={["#d7e8f0"]} />
      <fog attach="fog" args={[fogColor, Math.max(fogNear, 115), Math.max(fogFar, 300)]} />
      <Suspense fallback={null}>
        <DaylightSky />
      </Suspense>
      <Suspense fallback={null}>
        <Environment files="/images/kloofendal-light.hdr" backgroundRotation={skyRotation}
          environmentRotation={skyRotation} environmentIntensity={0.8} />
      </Suspense>
      <Suspense fallback={null}>
        <WorldHorizon innerRadius={shadowBounds > 45 ? 64 : 52} />
      </Suspense>
      <hemisphereLight args={["#dceeff", "#93805c", 0.7]} />
      <directionalLight
        position={[-28.45, 44.52, 28.45]}
        intensity={1.65}
        color="#fff4e2"
        castShadow
        shadow-mapSize-width={lite ? 512 : 1024}
        shadow-mapSize-height={lite ? 512 : 1024}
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
