import { useCallback, useEffect, useRef, useState } from "react";

let webGL2: boolean | undefined;

export function supportsScene3D() {
  if (webGL2 === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webGL2 = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webGL2 = false;
    }
  }
  return webGL2;
}

export function useSceneAccess(visited: boolean) {
  const [mode, setMode] = useState<"waiting" | "preview" | "live" | "unavailable">("waiting");
  const unavailable = useCallback(() => setMode("unavailable"), []);
  const requested = useRef(false);
  const preferPreview = useCallback(() => {
    if (!requested.current) setMode("preview");
  }, []);
  const load = useCallback(() => {
    requested.current = true;
    setMode(supportsScene3D() ? "live" : "unavailable");
  }, []);
  useEffect(() => {
    if (!visited || requested.current) return;
    const { connection, deviceMemory } = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
      deviceMemory?: number;
    };
    const constrained = connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") ||
        (connection?.downlink !== undefined && connection.downlink < 1.5) ||
        (deviceMemory !== undefined && deviceMemory <= 4) ||
        (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
        (!connection && deviceMemory === undefined && window.matchMedia("(pointer: coarse)").matches);
    const frame = requestAnimationFrame(() => {
      if (!requested.current) setMode(constrained ? "preview" : supportsScene3D() ? "live" : "unavailable");
    });
    return () => cancelAnimationFrame(frame);
  }, [visited]);
  return { mode, load, unavailable, preferPreview };
}
