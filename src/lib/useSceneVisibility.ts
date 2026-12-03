import { useEffect, useState, type RefObject } from "react";

/**
 * Pre-warms models shortly before their section enters view,
 * while pausing offscreen WebGL rendering when outside the viewport.
 */
export function useSceneVisibility(ref: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Start decoding while the visitor reads the section introduction.
    const prewarmObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisited(true);
          prewarmObserver.disconnect();
        }
      },
      { rootMargin: "850px 0px" }
    );
    prewarmObserver.observe(el);

    // Toggle active frameloop only while near/inside the viewport
    const visObserver = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
        if (entry.isIntersecting) setVisited(true);
      },
      { rootMargin: "0px" }
    );
    visObserver.observe(el);

    return () => {
      prewarmObserver.disconnect();
      visObserver.disconnect();
    };
  }, [ref]);

  return { visible, visited };
}
