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
  const spinEnabled = useRef(true);
  const returning = useRef({ start: -Infinity, from: new Spherical(), to: new Spherical(), offset: new Vector3() });

  useEffect(() => {
    const onSpinToggle = (event: Event) => {
      const detail = (event as CustomEvent<{ spinning: boolean }>).detail;
      spinEnabled.current = detail?.spinning ?? true;
      if (orbit.current) {
        orbit.current.autoRotate = spinEnabled.current;
      }
    };
    window.addEventListener("raj:360-spin", onSpinToggle);
    return () => window.removeEventListener("raj:360-spin", onSpinToggle);
  }, []);

  useEffect(() => {
    if (!inspecting) return;
    const canvas = gl.domElement;
    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(pivot.current);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = spinEnabled.current;
    controls.autoRotateSpeed = 1.15;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.7;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = Math.max(2.5, camera.position.distanceTo(controls.target) * 0.35);
    controls.maxDistance = Math.min(72, camera.position.distanceTo(controls.target) * 2.2);
    controls.update();
    orbit.current = controls;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Continuous 360 degree view. Drag or use arrow keys to rotate. Escape returns to guided view.");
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
      const transition = returning.current;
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
    if (orbit.current) {
      orbit.current.target.lerp(target, 0.08);
      orbit.current.autoRotate = spinEnabled.current;
      orbit.current.update();
    } else {
      const transition = returning.current;
      const t = Math.min(1, (performance.now() - transition.start) / 850);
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
        camera.position.copy(position);
      }
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
  }, [camera]);
}
