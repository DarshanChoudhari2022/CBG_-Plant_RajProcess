import { useCallback, useEffect, useRef, useState } from "react";

let webGL2: boolean | undefined;

/**
 * Cheap capability check. Creating a throwaway WebGL context here cost hundreds of
 * milliseconds on weak GPUs and used up one of the browser's limited contexts. If the
 * real canvas still fails, SceneErrorBoundary falls back to the preview and retry.
 */
export function supportsScene3D() {
  if (webGL2 === undefined) {
    webGL2 = typeof window !== "undefined" && typeof window.WebGL2RenderingContext === "function";
  }
  return webGL2;
}

let idle: Promise<void> | undefined;
/**
 * Resolves once the page has finished loading and the main thread has a quiet
 * moment, so 3D start-up never competes with first paint, fonts or input.
 * The static scene previews cover this short wait.
 */
export function whenPageIdle() {
  if (typeof window === "undefined") return Promise.resolve();
  idle ??= new Promise<void>(resolve => {
    const afterLoad = () => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(() => resolve(), { timeout: 1500 });
      else window.setTimeout(resolve, 250);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
  });
  return idle;
}

export function useSceneAccess(visited: boolean) {
  const [mode, setMode] = useState<"waiting" | "preview" | "live" | "unavailable">("waiting");
  const unavailable = useCallback(() => setMode("unavailable"), []);
  const requested = useRef(false);
  const load = useCallback(() => {
    requested.current = true;
    setMode(supportsScene3D() ? "live" : "unavailable");
  }, []);
  useEffect(() => {
    if (!visited || requested.current) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    let cancelled = false;
    void whenPageIdle().then(() => {
      if (!cancelled && !requested.current) setMode(connection?.saveData ? "preview" : supportsScene3D() ? "live" : "unavailable");
    });
    return () => { cancelled = true; };
  }, [visited]);
  return { mode, load, unavailable };
}
