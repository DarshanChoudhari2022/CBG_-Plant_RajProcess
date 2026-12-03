"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useRef, type ComponentProps } from "react";

function FirstFrame({ onReady }: { onReady: () => void }) {
  const nextFrame = useRef<number | null>(null);
  useFrame(() => {
    if (nextFrame.current === null) nextFrame.current = requestAnimationFrame(onReady);
  });
  useEffect(() => () => {
    if (nextFrame.current !== null) cancelAnimationFrame(nextFrame.current);
    nextFrame.current = null;
  }, []);
  return null;
}

export default function SceneCanvas({ children, onReady, ...props }: ComponentProps<typeof Canvas> & {
  onReady: () => void;
}) {
  return <Canvas {...props}>
    <Suspense fallback={null}>
      {children}
      <FirstFrame onReady={onReady} />
    </Suspense>
  </Canvas>;
}
