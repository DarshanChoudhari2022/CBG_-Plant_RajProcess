import { animate, createTimeline, spring, stagger } from "animejs";
import type * as THREE from "three";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Actuates a 3D industrial valve handwheel and status beacon with Anime.js v5 spring physics.
 */
export function animateValve3D(
  handwheel: THREE.Object3D,
  indicator: THREE.Mesh,
  open: boolean
) {
  const colorHex = open ? "#3c9a4f" : "#c9372c";
  const mat = indicator.material as THREE.MeshStandardMaterial;
  mat.color.set(colorHex);
  mat.emissive.set(colorHex);

  if (prefersReducedMotion()) {
    handwheel.rotation.y = open ? Math.PI * 1.5 : 0;
    return;
  }

  animate(handwheel.rotation, {
    y: open ? Math.PI * 1.5 : 0,
    ease: spring({ bounce: 0.35, duration: 950 }),
  });

  animate(indicator.scale, {
    x: [1, 1.45, 1],
    y: [1, 1.45, 1],
    z: [1, 1.45, 1],
    duration: 550,
    ease: "outBack(1.8)",
  });
}

/**
 * Smoothly reveals a 3D equipment assembly (e.g. CSTR/PFR or METHASCRUB/METHARANE swap)
 * using Anime.js v5 spring scaling.
 */
export function animateEquipmentReveal3D(group: THREE.Object3D) {
  if (prefersReducedMotion()) {
    group.scale.set(1, 1, 1);
    return;
  }

  group.scale.set(0.94, 0.9, 0.94);
  animate(group.scale, {
    x: 1,
    y: 1,
    z: 1,
    ease: spring({ bounce: 0.28, duration: 750 }),
  });
}

/**
 * Staggered Anime.js v5 entrance choreography for the Hero section.
 */
export function animateHeroEntrance(container: HTMLElement) {
  if (prefersReducedMotion()) return null;

  const eyebrow = container.querySelector(".eyebrow");
  const lines = container.querySelectorAll("h1 .l");
  const lede = container.querySelector(".lede");
  const cue = container.querySelector(".cue");
  const portrait = container.querySelector(".plantPortrait");
  const offerItems = container.querySelectorAll(
    ".offer .oTag, .offer .oBig, .offer .oTxt, .offer .oTech, .offer .oGo"
  );

  const tl = createTimeline({
    defaults: {
      ease: "outExpo",
      duration: 780,
    },
  });

  if (eyebrow) {
    tl.add(eyebrow, {
      opacity: [0, 1],
      translateY: [14, 0],
      duration: 520,
    });
  }

  if (lines.length) {
    tl.add(
      lines,
      {
        opacity: [0, 1],
        translateY: [28, 0],
        delay: stagger(110),
        duration: 720,
      },
      "-=360"
    );
  }

  if (lede) {
    tl.add(
      lede,
      {
        opacity: [0, 1],
        translateY: [16, 0],
        duration: 600,
      },
      "-=480"
    );
  }

  if (portrait) {
    tl.add(
      portrait,
      {
        opacity: [0, 1],
        scale: [0.96, 1],
        duration: 850,
        ease: spring({ bounce: 0.2, duration: 900 }),
      },
      "-=620"
    );
  }

  if (offerItems.length) {
    tl.add(
      offerItems,
      {
        opacity: [0, 1],
        translateY: [16, 0],
        delay: stagger(65),
        duration: 580,
      },
      "-=580"
    );
  }

  if (cue) {
    tl.add(
      cue,
      {
        opacity: [0, 1],
        translateY: [10, 0],
        duration: 480,
      },
      "-=360"
    );
  }

  return tl;
}

/**
 * Animates a HUD stage transition pill or hotspot tooltip with Anime.js v5.
 */
export function animateHudPop(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  animate(el, {
    opacity: [0.65, 1],
    translateY: [6, 0],
    duration: 360,
    ease: "outCubic",
  });
}

/**
 * Animates a harvester cutter head oscillation & chaff burst using Anime.js v5 spring physics.
 */
export function animateCutPulse3D(cutterHead: THREE.Object3D | null) {
  if (!cutterHead || prefersReducedMotion()) return;
  animate(cutterHead.position, {
    y: [0, -0.045, 0],
    duration: 280,
    ease: spring({ bounce: 0.4, duration: 320 }),
  });
}
