"use client";

import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { TOUR_REFLECTIONS } from "@/lib/sceneAssets";
import { tourReflections } from "@/lib/tourReflections";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { EquirectangularReflectionMapping, SRGBColorSpace, TextureLoader } from "three";
import { isLiteDevice } from "@/lib/threeKit";
import { WorldHorizon } from "./WorldHorizon";
import { CUTS } from "../farmTimeline";

interface StudioEnvironmentProps {
  shadowBounds?: number;
  fogNear?: number;
  fogFar?: number;
  fogColor?: string;
  dayCycle?: boolean;
  dayProgressRef?: MutableRefObject<number>;
}

// Kloofendal 48d Partly Cloudy (Pure Sky), Greg Zaal and Jarod Guest, Poly Haven (CC0).
// The solar disc is at azimuth 34.2°, elevation 47.9° in the source panorama.
const skyRotation: [number, number, number] = [0, -100.8 * Math.PI / 180, 0];

function DaylightSky() {
  const panorama = useLoader(TextureLoader, "/images/kloofendal-sky.webp");
  return <primitive object={panorama} attach="background" mapping={EquirectangularReflectionMapping}
    colorSpace={SRGBColorSpace} dispose={null} />;
}

function SiteReflections() {
  const strip = useLoader(HDRLoader, TOUR_REFLECTIONS);
  const map = useMemo(() => tourReflections(strip), [strip]);
  const scene = useThree(state => state.scene);
  useLayoutEffect(() => {
    const rotation = scene.environmentRotation.clone();
    const sky = scene.backgroundRotation.clone();
    const intensity = scene.environmentIntensity;
    scene.environmentRotation.set(...skyRotation);
    scene.backgroundRotation.set(...skyRotation);
    scene.environmentIntensity = 0.8;
    return () => {
      scene.environmentRotation.copy(rotation);
      scene.backgroundRotation.copy(sky);
      scene.environmentIntensity = intensity;
      map.dispose();
    };
  }, [scene, map]);
  return <primitive attach="environment" object={map} />;
}

interface SkyStop {
  t: number;
  sky: string;
  fog: string;
  sun: string;
  hemiSky: string;
  hemiGround: string;
  sunInt: number;
  hemiInt: number;
  envInt: number;
}

export function getSolarPhase(progress: number) {
  // Each growing period starts and ends in daylight, including when scrolling backwards.
  let start = 0.30;
  for (const cut of CUTS) {
    if (progress >= start && progress < cut.ps) {
      const growth = (progress - start) / (cut.ps - start);
      return 0.32 + 0.50 * Math.sin(Math.PI * growth) ** 2;
    }
    start = cut.pe;
  }
  return 0.32;
}

export function getNightFactor(dayP: number) {
  const phase = getSolarPhase(dayP);
  if (phase >= 0.50 && phase <= 0.99) {
    // Turn on as soon as evening/dusk starts getting dark (0.50 -> 0.62) and off at dawn (0.94 -> 0.99)
    const up = THREE.MathUtils.smoothstep(phase, 0.50, 0.62);
    const down = 1 - THREE.MathUtils.smoothstep(phase, 0.94, 0.99);
    return up * down;
  }
  return 0;
}

const SKY_STOPS: SkyStop[] = [
  { t: 0.0, sky: "#f2c199", fog: "#e5b89a", sun: "#ffba75", hemiSky: "#ffe0bd", hemiGround: "#8d7456", sunInt: 1.15, hemiInt: 0.6, envInt: 0.55 }, // Dawn / Early Morning
  { t: 0.16, sky: "#cbe4f5", fog: "#c2d6e6", sun: "#fff0d6", hemiSky: "#e0f0ff", hemiGround: "#93805c", sunInt: 1.6, hemiInt: 0.72, envInt: 0.78 }, // Late Morning
  { t: 0.36, sky: "#bfe0f7", fog: "#b9cde0", sun: "#fff7ea", hemiSky: "#e6f3ff", hemiGround: "#9a8968", sunInt: 1.85, hemiInt: 0.78, envInt: 0.85 }, // Afternoon
  { t: 0.58, sky: "#f09d67", fog: "#db9068", sun: "#ff8840", hemiSky: "#ffc59c", hemiGround: "#755d47", sunInt: 1.35, hemiInt: 0.55, envInt: 0.5 }, // Golden Evening
  { t: 0.70, sky: "#23345a", fog: "#1e2c4a", sun: "#7ea2f2", hemiSky: "#3a548c", hemiGround: "#263042", sunInt: 0.55, hemiInt: 0.38, envInt: 0.25 }, // Dusk
  { t: 0.85, sky: "#0b1529", fog: "#0e1a30", sun: "#88acf8", hemiSky: "#2a406e", hemiGround: "#1c2536", sunInt: 0.52, hemiInt: 0.34, envInt: 0.2 }, // Night
  { t: 1.0, sky: "#f2c199", fog: "#e5b89a", sun: "#ffba75", hemiSky: "#ffe0bd", hemiGround: "#8d7456", sunInt: 1.15, hemiInt: 0.6, envInt: 0.55 }, // Wrap Dawn
];

function sampleSky(u: number) {
  const t = ((u % 1) + 1) % 1;
  let i = 0;
  while (i < SKY_STOPS.length - 2 && t > SKY_STOPS[i + 1].t) i++;
  const a = SKY_STOPS[i];
  const b = SKY_STOPS[i + 1];
  const k = (t - a.t) / Math.max(0.0001, b.t - a.t);
  return { a, b, k };
}

function DayNightController({
  dayProgressRef,
  sunLightRef,
  fillLightRef,
  hemiLightRef,
  sunMeshRef,
  moonMeshRef,
  starsMatRef,
}: {
  dayProgressRef?: MutableRefObject<number>;
  sunLightRef: MutableRefObject<THREE.DirectionalLight | null>;
  fillLightRef: MutableRefObject<THREE.DirectionalLight | null>;
  hemiLightRef: MutableRefObject<THREE.HemisphereLight | null>;
  sunMeshRef: MutableRefObject<THREE.Mesh | null>;
  moonMeshRef: MutableRefObject<THREE.Mesh | null>;
  starsMatRef: MutableRefObject<THREE.PointsMaterial | null>;
}) {
  const { scene } = useThree();
  const c1 = useMemo(() => new THREE.Color(), []);
  const c2 = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const dayP = dayProgressRef?.current ?? 0;
    const phase = getSolarPhase(dayP);
    const { a, b, k } = sampleSky(phase);

    if (scene.background instanceof THREE.Color) {
      c1.set(a.sky);
      c2.set(b.sky);
      scene.background.copy(c1).lerp(c2, k);
    }
    if (scene.fog instanceof THREE.Fog) {
      c1.set(a.fog);
      c2.set(b.fog);
      scene.fog.color.copy(c1).lerp(c2, k);
    }

    scene.environmentIntensity = THREE.MathUtils.lerp(a.envInt, b.envInt, k);

    // Sun angle across the sky: phase 0 = sunrise (east), 0.35 = high afternoon, 0.65 = sunset (west)
    const sunAngle = phase * Math.PI * 2;
    const elev = Math.sin(phase * Math.PI * 1.42) * 52;
    const sunX = -Math.cos(sunAngle) * 56;
    const sunY = Math.max(-18, elev);
    const sunZ = 22 * Math.cos(phase * Math.PI);

    const isNight = phase > 0.68 && phase < 0.96;

    if (sunLightRef.current) {
      if (isNight) {
        sunLightRef.current.position.set(-sunX * 0.6, 34, -20);
      } else {
        sunLightRef.current.position.set(sunX, Math.max(10, sunY), sunZ);
      }
      c1.set(a.sun);
      c2.set(b.sun);
      sunLightRef.current.color.copy(c1).lerp(c2, k);
      sunLightRef.current.intensity = THREE.MathUtils.lerp(a.sunInt, b.sunInt, k);
    }

    if (hemiLightRef.current) {
      c1.set(a.hemiSky);
      c2.set(b.hemiSky);
      hemiLightRef.current.color.copy(c1).lerp(c2, k);
      c1.set(a.hemiGround);
      c2.set(b.hemiGround);
      hemiLightRef.current.groundColor.copy(c1).lerp(c2, k);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, k);
    }

    if (fillLightRef.current) {
      fillLightRef.current.intensity = isNight ? 0.14 : 0.35;
    }

    if (sunMeshRef.current) {
      sunMeshRef.current.visible = sunY > -6 && !isNight;
      sunMeshRef.current.position.set(sunX * 3.4, sunY * 3.1, sunZ * 3.2 - 60);
    }

    if (moonMeshRef.current) {
      moonMeshRef.current.visible = isNight || phase > 0.64;
      moonMeshRef.current.position.set(-sunX * 2.8, 95, -135);
    }

    if (starsMatRef.current) {
      const nightStrength =
        phase >= 0.66 && phase <= 0.98
          ? Math.sin(((phase - 0.66) / 0.32) * Math.PI)
          : 0;
      starsMatRef.current.opacity = Math.max(0, nightStrength * 0.9);
    }
  });

  return null;
}

export function StudioEnvironment({
  shadowBounds = 40,
  fogNear = 125,
  fogFar = 320,
  fogColor = "#9ca2b0",
  dayCycle = false,
  dayProgressRef,
}: StudioEnvironmentProps) {
  const lite = isLiteDevice();
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const sunMeshRef = useRef<THREE.Mesh | null>(null);
  const moonMeshRef = useRef<THREE.Mesh | null>(null);
  const starsMatRef = useRef<THREE.PointsMaterial | null>(null);

  const starGeo = useMemo(() => {
    const count = 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (15 + ((i * 29) % 68)) * (Math.PI / 180);
      const r = 210;
      pos[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi);
      pos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  return (
    <>
      <color attach="background" args={["#d7e8f0"]} />
      <fog attach="fog" args={[fogColor, Math.max(fogNear, 115), Math.max(fogFar, 300)]} />
      {!dayCycle && (
        <Suspense fallback={null}>
          <DaylightSky />
        </Suspense>
      )}
      <SiteReflections />
      <Suspense fallback={null}>
        <WorldHorizon innerRadius={shadowBounds > 45 ? 64 : 52} />
      </Suspense>
      <hemisphereLight ref={hemiLightRef} args={["#dceeff", "#93805c", 0.7]} />
      <directionalLight
        ref={sunLightRef}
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
        ref={fillLightRef}
        position={[24, 14, -18]}
        intensity={0.35}
        color="#c6e4ff"
      />
      {dayCycle && (
        <>
          <mesh ref={sunMeshRef} position={[-60, 80, -120]}>
            <sphereGeometry args={[7.5, 20, 20]} />
            <meshBasicMaterial color="#ffe4a3" fog={false} />
          </mesh>
          <mesh ref={moonMeshRef} visible={false} position={[60, 90, -135]}>
            <sphereGeometry args={[5.2, 20, 20]} />
            <meshBasicMaterial color="#e2ecff" fog={false} />
          </mesh>
          <points geometry={starGeo}>
            <pointsMaterial
              ref={starsMatRef}
              color="#ffffff"
              size={1.3}
              sizeAttenuation={false}
              transparent
              opacity={0}
              fog={false}
            />
          </points>
          <DayNightController
            dayProgressRef={dayProgressRef}
            sunLightRef={sunLightRef}
            fillLightRef={fillLightRef}
            hemiLightRef={hemiLightRef}
            sunMeshRef={sunMeshRef}
            moonMeshRef={moonMeshRef}
            starsMatRef={starsMatRef}
          />
        </>
      )}
    </>
  );
}
