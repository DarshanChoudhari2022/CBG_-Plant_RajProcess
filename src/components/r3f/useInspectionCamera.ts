import { useCallback, useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Spherical, Vector3 } from "three";

// The guided scenes supply their actual look-at point so inspection starts
// around the selected equipment, including the moving tractor and truck.
export function useInspectionCamera(inspecting: boolean) {
  const { camera, gl } = useThree();
  const orbit = useRef<OrbitControls | null>(null);
  const pivot = useRef(new Vector3());
  const entrance = useRef({ elapsed: 0, last: 0 });
  const motion = useRef<MediaQueryList | null>(null);
  const returning = useRef({ start: -Infinity, from: new Spherical(), to: new Spherical(), offset: new Vector3() });

  useEffect(() => {
    motion.current = window.matchMedia("(prefers-reduced-motion: reduce)");
  }, []);

  useEffect(() => {
    if (!inspecting) return;
    const transition = returning.current;
    const shot = entrance.current;
    const canvas = gl.domElement;
    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(pivot.current);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotate = false;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 0.75;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = Math.max(2.5, camera.position.distanceTo(controls.target) * 0.35);
    controls.maxDistance = Math.min(72, camera.position.distanceTo(controls.target) * 2.2);
    controls.update();
    orbit.current = controls;
    canvas.setAttribute("tabindex", "0");
    canvas.setAttribute("aria-label", "360 degree view. Drag or use arrow keys to choose your viewing angle. Escape returns to guided view.");
    canvas.focus({ preventScroll: true });
    const turn = (event: KeyboardEvent) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const angle = Math.PI / 18;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        controls.rotateLeft(event.key === "ArrowLeft" ? angle : -angle);
      } else {
        controls.rotateUp(event.key === "ArrowUp" ? angle : -angle);
      }
      controls.update();
    };
    canvas.addEventListener("keydown", turn);
    return () => {
      shot.elapsed = 8;
      transition.from.setFromVector3(transition.offset.copy(camera.position).sub(controls.target));
      transition.start = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? -Infinity : performance.now();
      controls.dispose();
      orbit.current = null;
      canvas.removeEventListener("keydown", turn);
      canvas.removeAttribute("aria-label");
      canvas.removeAttribute("tabindex");
    };
  }, [camera, gl, inspecting]);

  return useCallback((position: Vector3, target: Vector3) => {
    pivot.current.copy(target);
    const now = performance.now();
    const shot = entrance.current;
    const delta = shot.last ? Math.min(0.05, (now - shot.last) / 1000) : 0;
    shot.last = now;
    if (orbit.current) {
      orbit.current.target.lerp(target, 0.08);
      orbit.current.autoRotate = false;
      orbit.current.update();
    } else {
      const transition = returning.current;
      const t = Math.min(1, (now - transition.start) / 850);
      if (t < 1) {
        const u = t * t * (3 - 2 * t);
        const { from, to, offset } = transition;
        to.setFromVector3(offset.copy(position).sub(target));
        const delta = to.theta - from.theta;
        to.set(from.radius + (to.radius - from.radius) * u,
          from.phi + (to.phi - from.phi) * u,
          from.theta + Math.atan2(Math.sin(delta), Math.cos(delta)) * u);
        camera.position.copy(target).add(offset.setFromSpherical(to));
      } else {
        // Ease from a slightly wider lens position into the authored framing.
        shot.elapsed = Math.min(8, shot.elapsed + delta);
        const u = motion.current?.matches ? 1 : shot.elapsed / 8;
        const distance = 1 + 0.047 * (1 - u * u * (3 - 2 * u));
        camera.position.copy(position).sub(target).multiplyScalar(distance).add(target);
      }
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
  }, [camera]);
}
