"use client";

import { useEffect, useRef } from "react";
import { useSmoothScroll } from "./SmoothScrollProvider";

const FEEDS_LIST = [
  "Napier grass",
  "Paddy straw",
  "Agri waste",
  "Press mud",
  "Cow dung",
  "Municipal solid waste",
  "Napier grass",
  "Paddy straw",
  "Agri waste",
  "Press mud",
  "Cow dung",
  "Municipal solid waste",
];

export function Marquee() {
  const trackRef = useRef<HTMLDivElement>(null);
  const { getScrollY } = useSmoothScroll();

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduce) return;

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const track = trackRef.current;
      if (track && track.scrollWidth > 0) {
        const elapsed = (now - start) / 1000;
        const y = getScrollY();
        const offset = (y * 0.5 + elapsed * 28) % (track.scrollWidth / 2);
        track.style.transform = `translateX(${-offset}px)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [getScrollY]);

  return (
    <div className="marquee" aria-hidden="true">
      <div className="track" ref={trackRef}>
        {[0, 1].map((copy) =>
          FEEDS_LIST.map((f, i) => (
            <span key={`${copy}-${i}`} style={{ display: "inline-flex", gap: "36px" }}>
              <span className={i % 3 === 0 ? "f" : undefined}>{f}</span>
              <span>&middot;</span>
            </span>
          ))
        )}
      </div>
    </div>
  );
}
