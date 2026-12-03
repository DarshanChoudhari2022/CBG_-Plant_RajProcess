"use client";

import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";

const SceneCanvas = lazy(() => import("./r3f/SceneCanvas"));

export function SceneViewport({ visited, preload, ...props }: ComponentProps<typeof Canvas> & {
  visited: boolean;
  preload: () => Promise<unknown>;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (visited) void preload().catch(() => {
      // React.lazy reports a failed import through the page's error boundary.
    });
  }, [visited, preload]);

  return <>
    {visited && <Suspense fallback={null}>
      <SceneCanvas {...props} onReady={() => setReady(true)} />
    </Suspense>}
    {!ready && <span className="sceneLoading" role="status">Loading 3D view…</span>}
  </>;
}
