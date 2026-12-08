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
  const load = useCallback(() => {
    requested.current = true;
    setMode(supportsScene3D() ? "live" : "unavailable");
  }, []);
  useEffect(() => {
    if (!visited || requested.current) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    const frame = requestAnimationFrame(() => {
      if (!requested.current) setMode(connection?.saveData ? "preview" : supportsScene3D() ? "live" : "unavailable");
    });
    return () => cancelAnimationFrame(frame);
  }, [visited]);
  return { mode, load, unavailable };
}
