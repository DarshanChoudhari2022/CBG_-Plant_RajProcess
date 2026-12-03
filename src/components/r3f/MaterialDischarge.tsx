"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RigidBody, World } from "@dimforge/rapier3d-compat";
import { isLiteDevice } from "@/lib/sceneMath";

// Positions are local to the receiving bin, whose floor is at y=0.
export function createDischarge() {
  return { emitting: false, batch: 0, outlet: new THREE.Vector3(), velocity: new THREE.Vector3(), color: "#68813b" };
}

async function loadPhysics() {
  const rapier = await import("@dimforge/rapier3d-compat");
  await rapier.init();
  return rapier;
}
let physics: ReturnType<typeof loadPhysics> | undefined;

export function MaterialDischarge({ stream, width, depth, size }: {
  stream: ReturnType<typeof createDischarge>; width: number; depth: number; size: number;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const sim = useRef<{ world: World; bodies: RigidBody[] } | null>(null);
  const [requested, setRequested] = useState(false);
  const capacity = isLiteDevice() ? 24 : 48;
  const state = useMemo(() => ({
    age: new Float32Array(capacity).fill(-1), frame: 0, cursor: 0, remainder: 0,
    batch: -1, pose: new THREE.Object3D(), tint: new THREE.Color(),
  }), [capacity]);

  useEffect(() => {
    if (!requested) return;
    let disposed = false;
    (physics ??= loadPhysics()).then(R => {
      if (disposed) return;
      const world = new R.World({ x: 0, y: -9.81, z: 0 });
      world.timestep = 1 / 60;
      function wall(x: number, y: number, z: number, hx: number, hy: number, hz: number) {
        world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x,y,z).setFriction(0.84));
      }
      wall(0,-0.06,0,width/2,0.06,depth/2);
      for (const side of [-1,1]) {
        wall(side*width/2,0.18,0,0.035,0.18,depth/2);
        wall(0,0.18,side*depth/2,width/2,0.18,0.035);
      }
      const bodies = Array.from({length:capacity}, () => {
        const body = world.createRigidBody(R.RigidBodyDesc.dynamic());
        world.createCollider(R.ColliderDesc.cuboid(size, size*0.46, size*0.68)
          .setRestitution(0.09).setFriction(0.75), body);
        body.setEnabled(false);
        return body;
      });
      sim.current = { world, bodies };
    }).catch(() => { physics = undefined; });
    return () => { disposed = true; sim.current?.world.free(); sim.current = null; };
  }, [capacity, depth, requested, size, width]);

  useFrame((_, delta) => {
    const instances = mesh.current;
    if (!instances) return;
    const engine = sim.current;
    if (!engine) {
      instances.count = 0;
      if (stream.emitting && !requested) setRequested(true);
      return;
    }
    if (stream.batch !== state.batch) {
      state.batch = stream.batch;
      state.age.fill(-1);
      engine.bodies.forEach(body => body.setEnabled(false));
      instances.count = 0;
    }
    if (!stream.emitting && instances.count === 0) return;
    state.remainder += Math.min(delta, 0.08);
    while (state.remainder >= 1/60) {
      state.remainder -= 1/60;
      if (stream.emitting && ++state.frame % 3 === 0) {
        const i = state.cursor++ % capacity;
        const body = engine.bodies[i];
        const scatter = Math.sin(state.cursor * 1.74);
        body.setEnabled(true);
        body.setTranslation(stream.outlet,true);
        body.setLinvel({ x:stream.velocity.x + scatter*0.27, y:stream.velocity.y, z:stream.velocity.z + Math.cos(state.cursor*2.1)*0.45 },true);
        body.setAngvel({ x:scatter*5,y:2,z:4 },true);
        state.age[i] = 0;
      }
      engine.world.step();
      for (let i=0;i<capacity;i++) {
        if (state.age[i]<0) continue;
        state.age[i] += 1/60;
        if (state.age[i]>1.8) { engine.bodies[i].setEnabled(false); state.age[i]=-1; }
      }
    }
    let count=0;
    engine.bodies.forEach((body,i) => {
      if (state.age[i]<0) return;
      state.pose.position.copy(body.translation());
      state.pose.quaternion.copy(body.rotation());
      state.pose.updateMatrix();
      instances.setMatrixAt(count,state.pose.matrix);
      instances.setColorAt(count++,state.tint.set(stream.color).multiplyScalar(0.78+(i%5)*0.09));
    });
    instances.count=count;
    instances.instanceMatrix.needsUpdate=true;
    if (instances.instanceColor) instances.instanceColor.needsUpdate=true;
  });
  return <instancedMesh name="Discharged material" ref={mesh} args={[undefined,undefined,capacity]} frustumCulled={false}>
    <boxGeometry args={[size*2,size*0.92,size*1.36]} />
    <meshStandardMaterial roughness={0.91} />
  </instancedMesh>;
}
