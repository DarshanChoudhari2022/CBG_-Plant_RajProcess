"use client";

import { useEffect, useRef, useState } from "react";
import { useSmoothScroll } from "./SmoothScrollProvider";

export function InspectionToggle({ active, onChange, compact = false }: {
  active: boolean;
  onChange: (value: boolean) => void;
  compact?: boolean;
}) {
  const { lenis } = useSmoothScroll();
  const rootRef = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rotated, setRotated] = useState(false);
  const [touring, setTouring] = useState(false);
  const [speed, setSpeed] = useState(1);
  const touringRef = useRef(false);
  const activeRef = useRef(active);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) {
        setRotated(false);
        const stage = rootRef.current?.closest(".stage, .feedsStage") as HTMLElement | null;
        stage?.removeAttribute("data-rotated");
        try {
          (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        } catch {
          // Ignore unlock errors
        }
      }
    };
    const onTourState = (e: Event) => {
      const detail = (e as CustomEvent<{ touring: boolean }>).detail;
      const next = Boolean(detail?.touring);
      touringRef.current = next;
      setTouring(next);
      if (next && !activeRef.current && !compact) {
        setSpinning(false);
        onChangeRef.current(true);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("raj:tour-state", onTourState);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("raj:tour-state", onTourState);
    };
  }, [compact]);

  useEffect(() => {
    if (!toolsOpen) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setToolsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setToolsOpen(false);
        menuButton.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [toolsOpen]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("raj:360-spin", { detail: { spinning } }));
  }, [spinning]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("raj:tour-speed", { detail: { speed } }));
  }, [speed]);

  const cycleSpeed = () => {
    const speeds = [1, 1.5, 2, 3];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
  };

  useEffect(() => {
    if (!active) return;
    let start = window.scrollY;
    const leave = () => {
      if (touringRef.current) {
        start = window.scrollY;
        return;
      }
      if (!document.fullscreenElement && Math.abs(window.scrollY - start) > 12) {
        onChange(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) {
        onChange(false);
        button.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("scroll", leave, { passive: true });
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", leave);
      window.removeEventListener("keydown", escape);
    };
  }, [active, onChange]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const stage = rootRef.current?.closest(".stage, .feedsStage") as HTMLElement | null;
      if (stage?.requestFullscreen) {
        await stage.requestFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by browser policy
    }
  };

  const toggleRotatePhone = async () => {
    const stage = rootRef.current?.closest(".stage, .feedsStage") as HTMLElement | null;
    if (!stage) return;

    if (rotated) {
      setRotated(false);
      stage.removeAttribute("data-rotated");
      try {
        (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
      } catch {
        // Ignore
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore
        }
      }
      return;
    }

    try {
      if (!document.fullscreenElement && stage.requestFullscreen) {
        await stage.requestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient?.lock) {
        await orient.lock("landscape");
      } else {
        stage.setAttribute("data-rotated", "true");
      }
      setRotated(true);
    } catch {
      // Fallback for iOS Safari / browsers that block orientation.lock
      stage.setAttribute("data-rotated", "true");
      setRotated(true);
    }
  };

  const handleTourToggle = () => {
    if (touring) {
      window.dispatchEvent(new Event("raj:pause-tour"));
    } else {
      window.dispatchEvent(new Event("raj:resume-tour"));
    }
  };

  return (
    <div className="inspectionTools" ref={rootRef} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setToolsOpen(false);
    }}>
      <div className="inspectionRow">
        <button
          ref={button}
          type="button"
          className={active ? "isActive" : undefined}
          aria-pressed={active}
          title={active ? "Exit 360° orbit" : "Explore in continuous 360°"}
          onClick={() => {
            if (!active) {
              if (!touringRef.current) {
                lenis?.scrollTo(window.scrollY, { immediate: true });
              }
              setSpinning(false);
            }
            onChange(!active);
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <ellipse cx="12" cy="12" rx="9" ry="3.5" />
            <path d="M12 3a9 9 0 0 1 0 18" />
          </svg>
          <span>{active ? "Exit 360°" : compact || isFullscreen ? "360° view" : "Explore in 360°"}</span>
        </button>
        {compact && <button type="button" ref={menuButton} aria-expanded={toolsOpen} onClick={() => setToolsOpen(!toolsOpen)}>
          View tools <span aria-hidden="true">⌄</span>
        </button>}
        <div className={compact ? "plantToolMenu" : "inspectionActions"} hidden={compact && !toolsOpen}>
        {active && (
          <button
            type="button"
            className={spinning ? "isActive" : undefined}
            aria-pressed={spinning}
            title={spinning ? "Pause continuous 360° spin" : "Resume continuous 360° spin"}
            onClick={() => setSpinning((s) => !s)}
          >
            {spinning ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
                <span>{isFullscreen ? "Pause" : "Pause 360°"}</span>
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>{isFullscreen ? "Spin" : "Spin 360°"}</span>
              </>
            )}
          </button>
        )}

        {(compact || isFullscreen || active) && (
          <button
            type="button"
            className={touring ? "isActive" : undefined}
            aria-pressed={touring}
            title={touring ? "Pause guided tour" : "Continue guided tour"}
            onClick={handleTourToggle}
          >
            {touring ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
                <span>{isFullscreen ? "Pause Tour" : "Pause Tour"}</span>
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Continue Tour</span>
              </>
            )}
          </button>
        )}

        {(compact || isFullscreen || active || touring) && (
          <button
            type="button"
            title="Cycle tour & simulation speed"
            onClick={cycleSpeed}
          >
            <span>{speed}× Speed</span>
          </button>
        )}

        <button
          type="button"
          className={`rotateBtn${rotated ? " isActive" : ""}`}
          aria-pressed={rotated}
          title={rotated ? "Exit landscape view" : "Rotate phone to landscape"}
          onClick={toggleRotatePhone}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <rect x="6" y="3" width="12" height="18" rx="2" />
            <path d="M12 17h.01" />
          </svg>
          <span>{rotated ? "Portrait" : "Rotate"}</span>
        </button>

        <button
          type="button"
          className={isFullscreen ? "isActive" : undefined}
          aria-pressed={isFullscreen}
          title={isFullscreen ? "Exit full screen" : "Play in full screen"}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
              </svg>
              <span>Exit</span>
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
              <span>Full Screen</span>
            </>
          )}
        </button>
        </div>
      </div>
      {active && !isFullscreen && (
        <span className="inspectionHint">
          Drag to choose your angle · pinch or scroll to zoom
        </span>
      )}
    </div>
  );
}
