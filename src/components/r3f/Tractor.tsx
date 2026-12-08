import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { makeVehicle, useTourTractor } from "@/lib/tourModels";

export function Tractor() {
  const source = useTourTractor();
  const vehicle = useMemo(() => makeVehicle(source, 0.76), [source]);
  const previous = useRef<Vector3 | null>(null);
  const point = useRef(new Vector3());
  const forward = useRef(new Vector3());
  const travel = useRef(new Vector3());
  const parentScale = useRef(new Vector3(1,1,1));
  const baseRotation = useRef({ x: 0, z: 0 });

  useFrame(({ clock }, delta) => {
    vehicle.model.getWorldPosition(point.current);
    let speed = 0;
    if (previous.current) {
      vehicle.model.getWorldDirection(forward.current);
      const distance = travel.current.subVectors(point.current, previous.current).dot(forward.current);
      // A jump between tour stops repositions the rig instantly.
      vehicle.model.parent?.getWorldScale(parentScale.current);
      if (Math.abs(distance) < 2) vehicle.roll(distance / parentScale.current.x);
      speed = Math.abs(distance) / Math.max(0.001, delta);
      previous.current.copy(point.current);
    } else {
      previous.current = point.current.clone();
    }

    // Real-time suspension bounce and diesel engine vibration physics
    const t = clock.elapsedTime;
    const moving = Math.min(1, speed * 0.45);
    const targetBounceY = moving * Math.sin(t * 11.5) * 0.018 + Math.sin(t * 28) * 0.0025;
    const targetPitch = moving * Math.sin(t * 8.2) * 0.014;
    const targetRoll = moving * Math.cos(t * 6.4) * 0.016;

    vehicle.model.position.y += (targetBounceY - vehicle.model.position.y) * Math.min(1, delta * 12);
    baseRotation.current.x += (targetPitch - baseRotation.current.x) * Math.min(1, delta * 10);
    baseRotation.current.z += (targetRoll - baseRotation.current.z) * Math.min(1, delta * 10);
    vehicle.model.rotation.x = baseRotation.current.x;
    vehicle.model.rotation.z = baseRotation.current.z;
  });

  return <primitive object={vehicle.model} />;
}
