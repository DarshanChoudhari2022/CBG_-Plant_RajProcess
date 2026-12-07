import { useEffect, useState, type RefObject } from "react";

export function useSceneVisibility(ref: RefObject<HTMLElement | null>, warmDistance = 0) {
  const [visible, setVisible] = useState(false);
  const [visited, setVisited] = useState(false);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    let intersecting = false;
    let nearby = false;
    let entered = false;
    let timer: number | undefined;
    function update() {
      const active = intersecting && !document.hidden;
      setVisible(active);
      if (document.hidden || !(intersecting || nearby)) {
        clearTimeout(timer);
        timer = undefined;
      } else if (!entered && active && section?.id && location.hash === "#" + section.id) {
        clearTimeout(timer);
        entered = true;
        setVisited(true);
        prefetch?.disconnect();
      } else if (!entered && timer === undefined) {
        // Warm the first frame on approach. Continuous animation starts on entry.
        timer = window.setTimeout(() => {
          entered = true;
          setVisited(true);
          prefetch?.disconnect();
        }, 200);
      }
    }
    const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      update();
    }) : null;
    const prefetch = observer && warmDistance > 0 ? new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      update();
    }, { rootMargin: warmDistance + "px 0px" }) : null;
    prefetch?.observe(section);
    function measure() {
      const rect = section!.getBoundingClientRect();
      intersecting = rect.bottom > 0 && rect.top < window.innerHeight;
      nearby = rect.bottom > -warmDistance && rect.top < window.innerHeight + warmDistance;
      update();
    }
    if (observer) observer.observe(section);
    else {
      measure();
      window.addEventListener("scroll", measure, { passive: true });
      window.addEventListener("resize", measure);
    }
    document.addEventListener("visibilitychange", update);
    return () => {
      observer?.disconnect();
      prefetch?.disconnect();
      clearTimeout(timer);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref, warmDistance]);
  return { visible, visited };
}
