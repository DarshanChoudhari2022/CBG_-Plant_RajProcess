"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { isLiteDevice } from "@/lib/sceneMath";
import { Suspense, useEffect, useRef, type ComponentProps } from "react";

interface FrameCallbacks {
  onReady: () => void;
  onSustainedSlowFrames: () => void;
}

function FirstFrame({ onReady, onSustainedSlowFrames }: FrameCallbacks) {
  const shadowElapsed = useRef(0);
  const shadowInterval = isLiteDevice() ? 1 / 12 : 1 / 20;
  const nextFrame = useRef<number | null>(null);
  const sample = useRef({ elapsed: 0, frames: 0, slowWindows: 0 });
  useFrame(({ gl, viewport, setDpr, frameloop }, delta) => {
    shadowElapsed.current += delta;
    if (shadowElapsed.current >= shadowInterval || frameloop !== "always") {
      gl.shadowMap.needsUpdate = true;
      shadowElapsed.current = 0;
    }
    if (nextFrame.current === null) nextFrame.current = requestAnimationFrame(onReady);
    const window = sample.current;
    if (frameloop !== "always" || document.hidden || delta > 2) {
      window.elapsed = window.frames = 0;
      window.slowWindows = 0;
      return;
    }
    window.elapsed += delta;
    window.frames++;
    if (window.elapsed < 2) return;
    const fps = window.frames / window.elapsed;
    const ceiling = viewport.initialDpr;
    window.slowWindows = viewport.dpr <= 0.75 && fps < 18 ? window.slowWindows + 1 : 0;
    if (window.slowWindows === 3) onSustainedSlowFrames();
    if (fps < 27 && viewport.dpr > 0.75) setDpr(Math.max(0.75, viewport.dpr - 0.25));
    if (fps > 54 && viewport.dpr < ceiling) setDpr(Math.min(ceiling, viewport.dpr + 0.25));
    window.elapsed = window.frames = 0;
  });
  useEffect(() => () => {
    if (nextFrame.current !== null) cancelAnimationFrame(nextFrame.current);
    nextFrame.current = null;
  }, []);
  return null;
}

export default function SceneCanvas({ children, onCreated, onReady, onSustainedSlowFrames, ...props }: ComponentProps<typeof Canvas> & FrameCallbacks) {
  return <Canvas {...props} dpr={isLiteDevice() ? 1 : props.dpr} onCreated={state => {
    state.gl.shadowMap.autoUpdate = false;
    state.gl.shadowMap.needsUpdate = true;
    onCreated?.(state);
  }}>
    <Suspense fallback={null}>
      {children}
      <FirstFrame onReady={onReady} onSustainedSlowFrames={onSustainedSlowFrames} />
    </Suspense>
  </Canvas>;
}
