import { useEffect, useState, type RefObject } from "react";

/**
 * Pre-warms 3D scenes well ahead of scroll (1600px) and on browser idle,
 * while pausing offscreen WebGL rendering when outside the viewport.
 */
export function useSceneVisibility(ref: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Pre-mount & compile shaders 1600px before the section enters the viewport
    const prewarmObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisited(true);
          prewarmObserver.disconnect();
        }
      },
      { rootMargin: "1600px 0px" }
    );
    prewarmObserver.observe(el);

    // Toggle active frameloop only while near/inside the viewport
    const visObserver = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (entry.isIntersecting) setVisited(true);
      },
      { rootMargin: "220px 0px" }
    );
    visObserver.observe(el);

    // Also pre-warm during browser idle time so jumping via header nav is instant
    let idleId: number | undefined;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(() => setVisited(true), { timeout: 1500 });
    } else {
      idleId = window.setTimeout(() => setVisited(true), 900);
    }

    return () => {
      prewarmObserver.disconnect();
      visObserver.disconnect();
      if (idleId !== undefined) {
        if (win.cancelIdleCallback) win.cancelIdleCallback(idleId);
        else clearTimeout(idleId);
      }
    };
  }, [ref]);

  return { visible, visited };
}
