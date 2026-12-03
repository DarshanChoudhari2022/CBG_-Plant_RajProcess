import { useLayoutEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, Vector3 } from "three";

interface Props {
  position: [number, number, number];
  text?: string;
  className: string;
  labelRef?: RefObject<HTMLDivElement | null>;
}

/** Screen-sized annotation anchored to a point on the machine. */
export function SceneLabel({ position, text, className, labelRef }: Props) {
  const gl = useThree(state => state.gl);
  const anchor = useRef<Group>(null);
  const label = useRef<HTMLDivElement | null>(null);
  const projected = useRef(new Vector3());
  useLayoutEffect(() => {
    const element = document.createElement("div");
    gl.domElement.parentElement!.appendChild(element);
    label.current = element;
    if (labelRef) {
      labelRef.current = element;
      element.style.display = "none";
    }
    return () => {
      element.remove();
      label.current = null;
      if (labelRef) labelRef.current = null;
    };
  }, [gl, labelRef]);
  useLayoutEffect(() => {
    if (!label.current) return;
    label.current.className = className + " sceneLabel";
    if (text !== undefined) label.current.textContent = text;
  }, [className, text]);
  useFrame(({ camera, size }) => {
    if (!label.current || !anchor.current) return;
    const p = anchor.current.getWorldPosition(projected.current).project(camera);
    const visible = Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1;
    label.current.hidden = !visible;
    if (visible) {
      const x = (p.x + 1) * size.width / 2;
      const y = (1 - p.y) * size.height / 2;
      label.current.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  });
  return <group ref={anchor} position={position} />;
}
