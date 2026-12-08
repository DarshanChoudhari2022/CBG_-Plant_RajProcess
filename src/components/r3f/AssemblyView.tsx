"use client";

import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";
import { animate, stagger } from "animejs";
import { MathUtils, Vector3 } from "three";
import { useTractorModel } from "@/lib/sceneModels";
import { useTractorOperator } from "@/lib/tourModels";
import { rajTractor } from "@/lib/tractorDetails";
import { scenePixelRatio } from "@/lib/sceneMath";

type ViewProps = { expanded: boolean; zoom: number };

function TractorParts({ expanded, zoom }: ViewProps) {
  const operator = useTractorOperator();
  const source = useTractorModel();
  const model = useMemo(() => rajTractor(source, operator), [source, operator]);
  const parts = useMemo(() => {
    const offsets = [
      ["wheel_FL", 1.2, 0, 0.35], ["wheel_FR", -1.2, 0, 0.35],
      ["wheel_RL", 1.4, 0, -0.35], ["wheel_RR", -1.4, 0, -0.35],
      ["cab_glass", 0, 1.35, 0], ["lamps", 0, 0.4, 1.2],
    ] as const;
    return offsets.flatMap(([name, x, y, z]) => {
      const part = model.getObjectByName(name);
      return part ? [{ part, origin: part.position.clone(), offset: new Vector3(x,y,z), fraction:0 }] : [];
    });
  }, [model]);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    if (reduced) {
      parts.forEach(part => { part.fraction = Number(expanded); });
      invalidate();
      return;
    }
    const motion = animate(parts, {
      fraction: Number(expanded), duration: 720, ease: "inOutCubic",
      delay: stagger(55,{from:expanded ? "first" : "last"}), onUpdate: () => invalidate(),
    });
    return () => { motion.cancel(); };
  }, [expanded, invalidate, parts, reduced]);
  useEffect(() => { invalidate(); }, [expanded, zoom, invalidate]);
  useFrame(({ camera, invalidate }, dt) => {
    for (const { part, origin, offset, fraction } of parts) {
      part.position.copy(origin).addScaledVector(offset, fraction);
    }
    camera.zoom = reduced ? zoom : MathUtils.damp(camera.zoom, zoom, 6, dt);
    camera.updateProjectionMatrix();
    if (Math.abs(camera.zoom - zoom) > 0.001) invalidate();
  });
  return <primitive object={model} dispose={null} />;
}

export default function AssemblyView(props: ViewProps) {
  return <Canvas frameloop="demand" dpr={scenePixelRatio()} resize={{ scroll: false }} camera={{position:[7,4.7,7],fov:38}}
    fallback={<p>This device needs WebGL to display the tractor.</p>}>
    <color attach="background" args={["#e6e9e6"]} />
    <hemisphereLight args={["#fff9ed","#8c989b",2.3]} />
    <directionalLight position={[5,8,4]} intensity={2.7} />
    <Suspense fallback={null}>
      <Environment files="/images/kloofendal-light.hdr" environmentIntensity={0.7} />
    </Suspense>
    <TractorParts {...props} />
    <gridHelper args={[24,24,"#a2adaa","#cbd1cb"]} />
    <OrbitControls target={[0,1.4,0]} enablePan={false} minDistance={4} maxDistance={16}
      maxPolarAngle={Math.PI * 0.48} />
  </Canvas>;
}
