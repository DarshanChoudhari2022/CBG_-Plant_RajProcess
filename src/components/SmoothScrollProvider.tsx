"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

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

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const instance = new Lenis({
      lerp: reduce ? 1 : 0.10,
      smoothWheel: !reduce,
      wheelMultiplier: 0.82,
      touchMultiplier: 1,
      autoRaf: false,
    });

    lenisRef.current = instance;
    setLenis(instance);

    instance.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      instance.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, []);

  const scrollTo = useCallback(
    (
      target: string | number | HTMLElement,
      options?: { offset?: number; duration?: number; immediate?: boolean }
    ) => {
      const l = lenisRef.current;
      if (l) {
        l.scrollTo(target, {
          offset: options?.offset ?? 0,
          duration: options?.duration ?? 0.75,
          immediate: options?.immediate ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
      } else if (typeof target === "number") {
        window.scrollTo({ top: target });
      } else {
        (typeof target === "string" ? document.querySelector(target) : target)?.scrollIntoView();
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
