"use client";

import { isLiteDevice } from "@/lib/sceneMath";
import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import type { Canvas } from "@react-three/fiber";

const SceneCanvas = lazy(() => import("./r3f/SceneCanvas"));

export function SceneViewport({ visited, preload, preview, distantTractor = false, ...props }: ComponentProps<typeof Canvas> & {
  visited: boolean;
  preview: string;
  distantTractor?: boolean;
  preload: () => Promise<unknown>;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (visited) void preload().catch(() => {
      // React.lazy reports a failed import through the page's error boundary.
    });
  }, [visited, preload]);

  return <>
    {visited && <link rel="preload" as="fetch" crossOrigin="anonymous" href={`/models/tractor/farm-${distantTractor || isLiteDevice() ? 1 : 0}.glb`} />}
    {visited && <Suspense fallback={null}>
      <SceneCanvas {...props} onReady={() => setReady(true)} />
    </Suspense>}
    {!ready && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scenePreview" src={preview} alt="" loading="lazy" decoding="async" />
      <span className="sceneLoading" role="status">Loading 3D view…</span>
    </>}
  </>;
}
