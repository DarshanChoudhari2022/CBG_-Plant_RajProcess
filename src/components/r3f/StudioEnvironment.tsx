"use client";

import { Environment, Sky } from "@react-three/drei";
import { EffectComposer, Bloom, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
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
      {/* Physical Rayleigh/Mie atmospheric sky */}
      <Sky
        distance={450000}
        sunPosition={sunPosition}
        turbidity={5.5}
        rayleigh={2.1}
        mieCoefficient={0.0045}
        mieDirectionalG={0.82}
      />
      {/* Locally bundled outdoor HDR panorama, Spruit Sunrise by Poly Haven (CC0). */}
      <Environment files="/images/spruit-sunrise-1k.hdr" environmentIntensity={0.85} />
      <WorldHorizon innerRadius={shadowBounds > 45 ? 64 : 52} />
      <hemisphereLight args={["#e6f3ff", "#6f624c", 0.62]} />
      <directionalLight
        position={sunPosition}
        intensity={2.05}
        color="#fff1d9"
        castShadow
        shadow-mapSize-width={lite ? 2048 : 4096}
        shadow-mapSize-height={lite ? 2048 : 4096}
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
        intensity={0.52}
        color="#c6e4ff"
      />

      {!lite && (
        <EffectComposer multisampling={4}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.94}
            luminanceSmoothing={0.2}
            intensity={0.12}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette eskil={false} offset={0.24} darkness={0.24} />
        </EffectComposer>
      )}
    </>
  );
}
