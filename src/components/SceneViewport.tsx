"use client";

import { TOUR_REFLECTIONS, TOUR_TRACTOR } from "@/lib/sceneAssets";
import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import type { useSceneAccess } from "@/lib/useSceneAccess";

const SceneCanvas = lazy(() => import("./r3f/SceneCanvas"));

export function SceneViewport({ access, preload, preview, previewAlt, priorityPreview = false, fallbackImageOnly = false, ...props }: ComponentProps<typeof Canvas> & {
  access: ReturnType<typeof useSceneAccess>;
  preview: string;
  previewAlt: string;
  priorityPreview?: boolean;
  fallbackImageOnly?: boolean;
  preload: () => Promise<unknown>;
}) {
  const [ready, setReady] = useState(false);
  const live = access.mode === "live";

  useEffect(() => {
    if (!live) return;
    void preload().catch(access.unavailable);
    void import("@/lib/tourModels").then(module => module.preloadTourAssets()).catch(access.unavailable);
    return () => setReady(false);
  }, [live, preload, access.unavailable]);

  return <>
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_TRACTOR} fetchPriority="high" />}
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_REFLECTIONS} />}
    {live && <SceneErrorBoundary onFailure={access.unavailable}><Suspense fallback={null}>
      <SceneCanvas {...props} onReady={() => setReady(true)} onSustainedSlowFrames={access.preferPreview} />
    </Suspense></SceneErrorBoundary>}
    {(!live || !ready) && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {(!fallbackImageOnly || access.mode === "preview" || access.mode === "unavailable") && <img className="scenePreview" src={preview} alt={previewAlt}
        loading={priorityPreview ? "eager" : "lazy"}
        fetchPriority={priorityPreview ? "high" : "auto"} decoding="async" />}
      {live && <span className="sceneLoading" role="status">Loading 3D view…</span>}
      {access.mode === "unavailable" && <span className="sceneLoading">Illustrated view</span>}
    </>}
  </>;
}
