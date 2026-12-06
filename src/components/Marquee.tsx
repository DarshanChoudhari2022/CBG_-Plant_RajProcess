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
    const track = trackRef.current;
    if (reduce || !track) return;

    let rafId = 0;
    let visible = true;
    let repeatWidth = track.scrollWidth / 2;
    const start = performance.now();

    const tick = (now: number) => {
      if (repeatWidth > 0) {
        const elapsed = (now - start) / 1000;
        const y = getScrollY();
        const offset = (y * 0.5 + elapsed * 28) % repeatWidth;
        track.style.transform = `translateX(${-offset}px)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    function refresh() {
      cancelAnimationFrame(rafId);
      if (visible && !document.hidden) rafId = requestAnimationFrame(tick);
    }
    const visibility = typeof IntersectionObserver === "function" ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }) : null;
    const measure = () => { repeatWidth = track!.scrollWidth / 2; };
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    visibility?.observe(track.parentElement ?? track);
    resize?.observe(track);
    window.addEventListener("resize", measure);
    document.addEventListener("visibilitychange", refresh);
    refresh();
    return () => {
      cancelAnimationFrame(rafId);
      visibility?.disconnect();
      resize?.disconnect();
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", refresh);
    };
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
