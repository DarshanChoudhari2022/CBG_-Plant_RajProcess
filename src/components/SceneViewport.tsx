"use client";

import { TOUR_MATERIALS, type TourSurface } from "@/lib/sceneAssets";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { whenPageIdle, type useSceneAccess } from "@/lib/useSceneAccess";
import { isLiteDevice } from "@/lib/sceneMath";

const loadCanvas = () => import("./r3f/SceneCanvas");
const SceneCanvas = lazy(loadCanvas);

export function SceneViewport({ access, preload, surfaces, preview, previewAlt, priorityPreview = false, frameloop, ...props }: ComponentProps<typeof Canvas> & {
  access: ReturnType<typeof useSceneAccess>;
  preview?: string;
  previewAlt: string;
  priorityPreview?: boolean;
  preload: () => Promise<unknown>;
  surfaces: readonly TourSurface[];
}) {
  const [ready, setReady] = useState(false);
  const [retained, setRetained] = useState(false);
  // Desktop keeps a scene warm after it scrolls away, then frees its GPU context.
  const [released, setReleased] = useState(false);
  const [generation, setGeneration] = useState(0);
  const recoveries = useRef(0);
  const { unavailable } = access;
  const surfaceKey = surfaces.join(",");
  const live = access.mode === "live";
  const active = frameloop === "always";
  const mobileBudget = isLiteDevice();
  const mounted = live && (active || (mobileBudget ? retained : !released));

  useEffect(() => {
    if (!live) return;
    void Promise.all([loadCanvas(), preload()]).catch(access.unavailable);
    // Shared vehicle and lighting assets are warmed when the page is idle.
    void whenPageIdle()
      .then(() => import("@/lib/tourModels"))
      .then(module => {
        module.preloadTourAssets();
        // Same request mode as THREE.TextureLoader, so the decoded image is reused.
        for (const surface of surfaceKey.split(",").filter(Boolean)) {
          const image = new Image();
          image.crossOrigin = "anonymous";
          image.decoding = "async";
          image.src = `${TOUR_MATERIALS}/${surface}-color.webp`;
        }
      })
      .catch(access.unavailable);
  }, [live, preload, surfaceKey, access.unavailable]);

  useEffect(() => {
    if (!live) return;
    if (active) {
      const frame = requestAnimationFrame(() => {
        setRetained(true);
        setReleased(false);
      });
      return () => cancelAnimationFrame(frame);
    }
    // Release idle GPU contexts while keeping the decoded model assets cached.
    // Fewer live contexts keeps browsers (Safari especially) from dropping one.
    const timer = window.setTimeout(() => {
      setReady(false);
      setRetained(false);
      setReleased(true);
    }, mobileBudget ? 500 : 45_000);
    return () => clearTimeout(timer);
  }, [active, live, mobileBudget]);

  // A lost WebGL context gets one automatic fresh canvas before falling back to the
  // preview and retry button, so a GPU hiccup never leaves a black frame.
  const failed = useCallback(() => {
    setReady(false);
    if (recoveries.current++ < 1) setGeneration(value => value + 1);
    else unavailable();
  }, [unavailable]);

  const shown = mounted && ready;
  const loading = (live && active) || (!preview && access.mode === "waiting");
  return <>
    {mounted && <div className="sceneRenderLayer" style={{ visibility: shown ? "visible" : "hidden" }}>
      <SceneErrorBoundary onFailure={access.unavailable}><Suspense fallback={null}>
        <SceneCanvas key={generation} {...props} frameloop={active ? "always" : "never"} onReadyChange={setReady} onFailure={failed} />
      </Suspense></SceneErrorBoundary>
    </div>}
    {!shown && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <img className="scenePreview" src={preview} alt={previewAlt}
        loading={priorityPreview ? "eager" : "lazy"}
        fetchPriority={priorityPreview ? "high" : "auto"} decoding="async" />}
      {loading && <span className="sceneLoading" role="status">Loading 3D view…</span>}
      {!preview && access.mode === "preview" && <button type="button" className="sceneLoading sceneRetry" onClick={access.load}>Load 3D view</button>}
      {access.mode === "unavailable" && <button type="button" className="sceneLoading sceneRetry" onClick={() => {
        setReady(false);
        recoveries.current = 0;
        access.load();
      }}>Retry 3D view</button>}
    </>}
  </>;
}
