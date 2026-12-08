"use client";

import { TOUR_REFLECTIONS, TOUR_TRACTOR } from "@/lib/sceneAssets";
import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import type { useSceneAccess } from "@/lib/useSceneAccess";
import { isLiteDevice } from "@/lib/sceneMath";

const SceneCanvas = lazy(() => import("./r3f/SceneCanvas"));

export function SceneViewport({ access, preload, preview, previewAlt, priorityPreview = false, frameloop, ...props }: ComponentProps<typeof Canvas> & {
  access: ReturnType<typeof useSceneAccess>;
  preview: string;
  previewAlt: string;
  priorityPreview?: boolean;
  preload: () => Promise<unknown>;
}) {
  const [ready, setReady] = useState(false);
  const [retained, setRetained] = useState(false);
  const live = access.mode === "live";
  const active = frameloop === "always";
  const mobileBudget = isLiteDevice();
  const mounted = live && (!mobileBudget || active || retained);

  useEffect(() => {
    if (!live) return;
    void preload().catch(access.unavailable);
    void import("@/lib/tourModels").then(module => module.preloadTourAssets()).catch(access.unavailable);
  }, [live, preload, access.unavailable]);

  useEffect(() => {
    if (!live || !mobileBudget) return;
    if (active) {
      const frame = requestAnimationFrame(() => setRetained(true));
      return () => cancelAnimationFrame(frame);
    }
    // Release idle GPU contexts while keeping the decoded model assets cached.
    const timer = window.setTimeout(() => {
      setReady(false);
      setRetained(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [active, live, mobileBudget]);

  const shown = mounted && ready;
  return <>
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_TRACTOR} fetchPriority="high" />}
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_REFLECTIONS} />}
    {mounted && <div className="sceneRenderLayer" style={{ visibility: shown ? "visible" : "hidden" }}>
      <SceneErrorBoundary onFailure={access.unavailable}><Suspense fallback={null}>
        <SceneCanvas {...props} frameloop={active ? "always" : "never"} onReadyChange={setReady} onFailure={access.unavailable} />
      </Suspense></SceneErrorBoundary>
    </div>}
    {!shown && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scenePreview" src={preview} alt={previewAlt}
        loading={priorityPreview ? "eager" : "lazy"}
        fetchPriority={priorityPreview ? "high" : "auto"} decoding="async" />
      {live && active && <span className="sceneLoading" role="status">Loading 3D view…</span>}
      {access.mode === "unavailable" && <button type="button" className="sceneLoading sceneRetry" onClick={() => {
        setReady(false);
        access.load();
      }}>Retry 3D view</button>}
    </>}
  </>;
}
