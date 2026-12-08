"use client";

import { TOUR_MATERIALS, TOUR_OPERATOR, TOUR_REFLECTIONS, TOUR_TRACTOR, TOUR_TREE, type TourSurface } from "@/lib/sceneAssets";
import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import type { useSceneAccess } from "@/lib/useSceneAccess";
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
  const live = access.mode === "live";
  const active = frameloop === "always";
  const mobileBudget = isLiteDevice();
  const mounted = live && (!mobileBudget || active || retained);

  useEffect(() => {
    if (!live) return;
    void Promise.all([loadCanvas(), preload()]).catch(access.unavailable);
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
  const loading = (live && active) || (!preview && access.mode === "waiting");
  return <>
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_TRACTOR} fetchPriority="high" />}
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_OPERATOR} />}
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_REFLECTIONS} />}
    {live && <link rel="preload" as="fetch" crossOrigin="anonymous" href={TOUR_TREE} fetchPriority="low" />}
    {live && surfaces.map(surface => <link key={surface} rel="preload" as="image" crossOrigin="anonymous"
      href={`${TOUR_MATERIALS}/${surface}-color.webp`} fetchPriority="low" />)}
    {mounted && <div className="sceneRenderLayer" style={{ visibility: shown ? "visible" : "hidden" }}>
      <SceneErrorBoundary onFailure={access.unavailable}><Suspense fallback={null}>
        <SceneCanvas {...props} frameloop={active ? "always" : "never"} onReadyChange={setReady} onFailure={access.unavailable} />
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
        access.load();
      }}>Retry 3D view</button>}
    </>}
  </>;
}
