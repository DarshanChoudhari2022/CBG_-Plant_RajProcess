"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Group } from "three";
import { isLiteDevice } from "@/lib/sceneMath";
import { Suspense, useLayoutEffect, useRef, type ComponentProps } from "react";

interface FrameCallbacks {
  onReady: () => void;
  onSustainedSlowFrames: () => void;
}

function FirstFrame({ onReady, onSustainedSlowFrames }: FrameCallbacks) {
  const shadowElapsed = useRef(0);
  const shadowInterval = isLiteDevice() ? 1 / 12 : 1 / 20;
  const nextFrame = useRef<number | null>(null);
  const compilation = useRef<"initial" | "pending" | "ready">("initial");
  const mounted = useRef(false);
  const sample = useRef({ elapsed: 0, frames: 0, slowWindows: 0 });
  useFrame(({ gl, camera, scene, invalidate, viewport, setDpr, frameloop }, delta) => {
    if (compilation.current === "initial" && gl.extensions.has("KHR_parallel_shader_compile")) {
      compilation.current = "pending";
      // Compile just the opening view, after the world's animation has set its visibility.
      // Borrow drawables without reparenting them or adding the scene's lights twice.
      const visible = new Group();
      scene.traverseVisible(object => {
        if ("material" in object) visible.children.push(object);
      });
      const resume = () => {
        if (mounted.current) {
          compilation.current = "ready";
          invalidate();
        }
      };
      try {
        void gl.compileAsync(visible, camera, scene).then(resume, resume);
      } catch {
        resume();
      }
    }
    if (compilation.current === "pending") return;
    shadowElapsed.current += delta;
    if (shadowElapsed.current >= shadowInterval || frameloop !== "always") {
      gl.shadowMap.needsUpdate = true;
      shadowElapsed.current = 0;
    }
    gl.render(scene, camera);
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
  }, 1);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      compilation.current = "initial";
      if (nextFrame.current !== null) cancelAnimationFrame(nextFrame.current);
      nextFrame.current = null;
    };
  }, []);
  return null;
}

export default function SceneCanvas({ children, onCreated, onReady, onSustainedSlowFrames, ...props }: ComponentProps<typeof Canvas> & FrameCallbacks) {
  return <Canvas {...props} shadows={props.shadows === true ? "percentage" : props.shadows} dpr={isLiteDevice() ? 1 : props.dpr} onCreated={state => {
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
