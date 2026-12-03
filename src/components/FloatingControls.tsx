"use client";

import { useEffect, useRef, useState } from "react";
import { useSmoothScroll } from "./SmoothScrollProvider";

export function FloatingControls() {
  const [touring, setTouring] = useState(false);
  const [away, setAway] = useState(false);
  const [inStage, setInStage] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const touringRef = useRef(false);
  const speedRef = useRef(1);
  const { lenis, scrollTo } = useSmoothScroll();

  useEffect(() => {
    touringRef.current = touring;
    window.dispatchEvent(new CustomEvent("raj:tour-state", { detail: { touring } }));
  }, [touring]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const on = new Set<Element>();
    const targets = [
      document.querySelector(".hero"),
      document.getElementById("feeds"),
      document.getElementById("farm"),
      document.getElementById("scene"),
    ].filter((x): x is Element => Boolean(x));

    const upd = () => setAway(!on.size && !touringRef.current);
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) =>
          e.isIntersecting ? on.add(e.target) : on.delete(e.target)
        );
        upd();
      },
      { threshold: 0 }
    );
    targets.forEach((t) => io.observe(t));
    upd();
    return () => io.disconnect();
  }, [touring]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const on = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) =>
          e.isIntersecting ? on.add(e.target) : on.delete(e.target)
        );
        const active = on.size > 0;
        document.body.classList.toggle("inStage", active);
        document.body.classList.toggle("inPlant", [...on].some(stage => stage.closest("#scene")));
        setInStage(active);
      },
      { threshold: 0.35 }
    );
    document.querySelectorAll(".stage, .feedsStage").forEach((s) => io.observe(s));
    return () => {
      io.disconnect();
      document.body.classList.remove("inStage", "inPlant");
    };
  }, []);

  useEffect(() => {
    const cancel = () => {
      if (touringRef.current) {
        touringRef.current = false;
        setTouring(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (
        touringRef.current &&
        !(e.target instanceof HTMLElement && e.target.id === "tour")
      ) {
        cancel();
      }
    };
    const resume = () => {
      if (!touringRef.current) {
        touringRef.current = true;
        setTouring(true);
      }
    };
    const cancelOnUserScroll = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("[data-lenis-prevent]")) {
        return;
      }
      cancel();
    };
    const onSpeed = (e: Event) => {
      const detail = (e as CustomEvent<{ speed: number }>).detail;
      if (detail?.speed) speedRef.current = detail.speed;
    };
    window.addEventListener("raj:tour-speed", onSpeed);
    window.addEventListener("raj:resume-tour", resume);
    window.addEventListener("raj:pause-tour", cancel);
    window.addEventListener("wheel", cancelOnUserScroll, { passive: true });
    window.addEventListener("touchstart", cancelOnUserScroll, { passive: true });
    window.addEventListener("keydown", onKey, { passive: true });
    return () => {
      window.removeEventListener("raj:tour-speed", onSpeed);
      window.removeEventListener("raj:resume-tour", resume);
      window.removeEventListener("raj:pause-tour", cancel);
      window.removeEventListener("wheel", cancelOnUserScroll);
      window.removeEventListener("touchstart", cancelOnUserScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!touring) return;
    let rafId = 0;
    let last = performance.now();
    let acc = 0;

    const step = (now: number) => {
      if (!touringRef.current) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const sceneEl = document.getElementById("scene");
      if (!sceneEl) return;
      const end =
        sceneEl.getBoundingClientRect().bottom +
        window.scrollY -
        window.innerHeight;
      if (window.scrollY >= end - 2) {
        touringRef.current = false;
        setTouring(false);
        return;
      }
      acc += window.innerHeight * 0.065 * speedRef.current * dt;
      const n = Math.floor(acc);
      if (n > 0) {
        if (lenis) {
          lenis.scrollTo(window.scrollY + n, { immediate: true });
        } else {
          window.scrollBy(0, n);
        }
        acc -= n;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [touring, lenis]);

  const toggleTour = () => {
    const farm = document.getElementById("farm");
    if (
      !touring &&
      farm &&
      farm.getBoundingClientRect().top > window.innerHeight * 0.5
    ) {
      scrollTo(farm.getBoundingClientRect().top + window.scrollY - 10, {
        duration: 1.0,
      });
    }
    setTouring((v) => !v);
  };

  return (
    <>
      {inStage && !rotateDismissed && (
        <div className="rotateHint" role="status" aria-live="polite">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="7" y="2" width="10" height="20" rx="2" />
            <path d="M12 18h.01" />
          </svg>
          <span>Rotate phone to landscape for best 3D view</span>
          <button
            type="button"
            aria-label="Dismiss rotate hint"
            onClick={() => setRotateDismissed(true)}
          >
            &times;
          </button>
        </div>
      )}

      <button
        type="button"
        className={`tour${away ? " away" : ""}`}
        id="tour"
        aria-pressed={touring}
        onClick={toggleTour}
      >
        <i>{touring ? "❚❚" : "▶"}</i> {touring ? "Pause tour" : "Play tour"}
      </button>

      <a
        className="wa"
        id="waBtn"
        href="https://wa.me/918484949040?text=Hello%20Raj%20Process%2C%20I%20would%20like%20to%20know%20more%20about%20a%20CBG%20plant."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Raj Process on WhatsApp"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path
            fill="#fff"
            d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3z"
          />
          <path
            fill="#25d366"
            d="M16 5.2a10.8 10.8 0 0 0-9.2 16.5l.3.4-1.1 4 4.1-1.1.4.2A10.8 10.8 0 1 0 16 5.2z"
          />
          <path
            fill="#fff"
            d="M12.2 10.3c-.3-.6-.5-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.2 2.4 3.8 5.9 5.2 2.9 1.1 3.5.9 4.1.9.6-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.1-.3-.2-.7-.4l-2.3-1.1c-.3-.1-.5-.2-.8.2l-1 1.3c-.2.2-.4.3-.7.1-.4-.2-1.5-.6-2.8-1.8-1-.9-1.7-2-1.9-2.4-.2-.4 0-.5.2-.7l.5-.6c.2-.2.2-.4.4-.6.1-.2 0-.5 0-.6l-1-2.6z"
          />
        </svg>
        <span>Chat on WhatsApp</span>
      </a>
    </>
  );
}
