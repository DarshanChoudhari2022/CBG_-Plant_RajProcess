"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ACESFilmicToneMapping, Frustum, Group, Matrix4, Sprite, SRGBColorSpace } from "three";
import { isLiteDevice, qualityTier, scenePixelRatio } from "@/lib/sceneMath";
import { Suspense, useLayoutEffect, useRef, type ComponentProps } from "react";

interface FrameCallbacks {
  onReadyChange: (ready: boolean) => void;
  onFailure: () => void;
}

function RenderScene({ onReadyChange, onFailure }: FrameCallbacks) {
  const renderer = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  const shadowElapsed = useRef(0);
  const shadowInterval = isLiteDevice() || qualityTier() === "performance" ? 1 / 8 : qualityTier() === "balanced" ? 1 / 12 : 1 / 20;
  const nextFrame = useRef<number | null>(null);
  const compilation = useRef<"initial" | "pending" | "ready">("initial");
  const generation = useRef(0);
  const contextLost = useRef(false);
  useFrame(({ gl, camera, scene }, delta) => {
    if (contextLost.current || gl.getContext().isContextLost()) return;
    if (compilation.current === "initial" && gl.extensions.has("KHR_parallel_shader_compile")) {
      compilation.current = "pending";
      const current = generation.current;
      // Compile the opening view, after the camera and world animation have updated.
      // Borrow drawables without reparenting them or adding the scene's lights twice.
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const frustum = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      );
      const visible = new Group();
      scene.traverseVisible(object => {
        if (!("material" in object) || !object.layers.test(camera.layers)) return;
        if (!object.frustumCulled || (object instanceof Sprite
          ? frustum.intersectsSprite(object)
          : frustum.intersectsObject(object))) visible.children.push(object);
      });
      const resume = () => {
        if (generation.current === current) {
          compilation.current = "ready";
          invalidate();
        }
      };
      // Never let a slow or stalled async compile keep the scene hidden.
      const fallback = window.setTimeout(resume, 2500);
      const done = () => { clearTimeout(fallback); resume(); };
      try {
        void gl.compileAsync(visible, camera, scene).then(done, done);
      } catch {
        done();
      }
    }
    if (compilation.current === "pending") return;
    shadowElapsed.current += delta;
    if (shadowElapsed.current >= shadowInterval || nextFrame.current === null) {
      gl.shadowMap.needsUpdate = true;
      shadowElapsed.current = 0;
    }
    // Render directly on every device. A post-processing composer here rendered a
    // black canvas in Safari (and any browser without KHR_parallel_shader_compile).
    gl.render(scene, camera);
    if (nextFrame.current === null) {
      nextFrame.current = requestAnimationFrame(() => {
        if (!gl.getContext().isContextLost()) onReadyChange(true);
      });
    }
  }, 1);

  useLayoutEffect(() => {
    const canvas = renderer.domElement;
    let recovery: number | undefined;
    function resetFrame() {
      generation.current++;
      compilation.current = "initial";
      if (nextFrame.current !== null) cancelAnimationFrame(nextFrame.current);
      nextFrame.current = null;
    }
    function lost(event: Event) {
      event.preventDefault();
      contextLost.current = true;
      resetFrame();
      onReadyChange(false);
      clearTimeout(recovery);
      recovery = window.setTimeout(onFailure, 8000);
    }
    function restored() {
      clearTimeout(recovery);
      contextLost.current = false;
      renderer.shadowMap.autoUpdate = false;
      invalidate();
    }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      clearTimeout(recovery);
      resetFrame();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [renderer, invalidate, onReadyChange, onFailure]);

  return null;
}

export default function SceneCanvas({ children, onCreated, onReadyChange, onFailure, ...props }: ComponentProps<typeof Canvas> & FrameCallbacks) {
  const dpr = scenePixelRatio();
  const lite = isLiteDevice();
  return <Canvas {...props} gl={{ antialias: !lite || dpr < 1.75, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.06, outputColorSpace: SRGBColorSpace }}
    resize={{ scroll: false }} shadows={props.shadows === true ? "percentage" : props.shadows} dpr={dpr} onCreated={state => {
    state.gl.shadowMap.autoUpdate = false;
    state.gl.shadowMap.needsUpdate = true;
    state.gl.toneMapping = ACESFilmicToneMapping;
    state.gl.toneMappingExposure = 1.06;
    onCreated?.(state);
  }}>
    <Suspense fallback={null}>
      {children}
      <RenderScene onReadyChange={onReadyChange} onFailure={onFailure} />
    </Suspense>
  </Canvas>;
}
