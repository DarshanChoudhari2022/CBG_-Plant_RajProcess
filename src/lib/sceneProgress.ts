import { clamp } from "./sceneMath";

// Publish the actual scroll position once per frame. Each camera handles its own easing.
export function watchSceneProgress(
  section: HTMLElement,
  progress: { current: number },
  render: (value: number) => void,
) {
  let frame = 0;
  let previous = -1;

  function tick() {
    frame = 0;
    const rect = section.getBoundingClientRect();
    progress.current = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
    if (progress.current !== previous) {
      previous = progress.current;
      render(previous);
    }
  }

  function refresh() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(refresh) : null;
  observer?.observe(section);
  window.addEventListener("scroll", refresh, { passive: true });
  window.addEventListener("resize", refresh);
  refresh();
  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener("scroll", refresh);
    window.removeEventListener("resize", refresh);
  };
}

export function animateHudPop(element: HTMLElement | null) {
  if (!element?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([{ opacity: 0.65, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
    { duration: 360, easing: "ease-out" });
}
