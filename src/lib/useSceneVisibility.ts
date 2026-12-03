import { useEffect, useState, type RefObject } from "react";

/** Warm up just before entry, then pause offscreen WebGL rendering. */
export function useSceneVisibility(ref: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setVisited(true);
    }, { rootMargin: "180px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return { visible, visited };
}
