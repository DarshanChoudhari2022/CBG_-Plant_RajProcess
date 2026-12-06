"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import type Lenis from "lenis";

interface SmoothScrollContextValue {
  lenis: Lenis | null;
  scrollTo: (
    target: string | number | HTMLElement,
    options?: { offset?: number; duration?: number; immediate?: boolean }
  ) => void;
  getScrollY: () => number;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  lenis: null,
  scrollTo: () => {},
  getScrollY: () => (typeof window !== "undefined" ? window.scrollY : 0),
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const wake = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let disposed = false;
    let frame = 0;
    void import("lenis").then(({ default: Lenis }) => {
      if (disposed) return;
      const instance = new Lenis({ lerp: 0.10, wheelMultiplier: 0.82, autoRaf: false });
      const tick = (time: number) => {
        instance.raf(time);
        frame = instance.isScrolling === "smooth" ? requestAnimationFrame(tick) : 0;
      };
      const start = () => {
        if (frame) return;
        instance.time = performance.now();
        frame = requestAnimationFrame(tick);
      };
      instance.on("virtual-scroll", start);
      wake.current = start;
      lenisRef.current = instance;
      setLenis(instance);
    }).catch(() => { /* Native scrolling remains available. */ });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      lenisRef.current?.destroy();
      lenisRef.current = null;
      wake.current = null;
    };
  }, []);

  const scrollTo = useCallback(
    (
      target: string | number | HTMLElement,
      options?: { offset?: number; duration?: number; immediate?: boolean }
    ) => {
      const l = lenisRef.current;
      const immediate = options?.immediate ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (l) {
        l.scrollTo(target, {
          offset: options?.offset ?? 0,
          duration: options?.duration ?? 0.75,
          immediate,
        });
        if (!immediate) wake.current?.();
      } else {
        const element = typeof target === "string" ? document.querySelector(target) : target;
        if (element === null) return;
        const top = typeof element === "number" ? element : window.scrollY + element.getBoundingClientRect().top;
        window.scrollTo({ top: top + (options?.offset ?? 0), behavior: immediate ? "auto" : "smooth" });
      }
    },
    []
  );

  const getScrollY = useCallback(() => {
    if (lenisRef.current) return lenisRef.current.scroll;
    return typeof window !== "undefined" ? window.scrollY : 0;
  }, []);

  return (
    <SmoothScrollContext.Provider value={{ lenis, scrollTo, getScrollY }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
