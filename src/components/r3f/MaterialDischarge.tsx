"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RigidBody, World } from "@dimforge/rapier3d-compat";
import { isConstrainedNetwork, isLiteDevice, qualityTier } from "@/lib/sceneMath";
import { whenPageIdle } from "@/lib/useSceneAccess";

// Positions are local to the receiving bin, whose floor is at y=0.
export function createDischarge() {
  return { emitting: false, batch: 0, outlet: new THREE.Vector3(), velocity: new THREE.Vector3(), color: "#68813b" };
}

// Rapier (~750 KB gzip) is only worth its download on capable devices and networks.
const physicsEngineWanted = () => qualityTier() === "high" && !isConstrainedNetwork();

async function loadPhysics() {
  await whenPageIdle();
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
    // Lightweight ballistic motion: used on lighter devices and while Rapier loads.
    position: new Float32Array(capacity * 3), velocity: new Float32Array(capacity * 3),
    spin: new Float32Array(capacity * 3), rotation: new Float32Array(capacity * 3), rest: new Float32Array(capacity),
    euler: new THREE.Euler(),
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
      state.batch = -1;
      state.age.fill(-1);
    }).catch(() => { physics = undefined; });
    return () => { disposed = true; sim.current?.world.free(); sim.current = null; };
  }, [capacity, depth, requested, size, state, width]);

  useFrame((_, delta) => {
    function stepLight(instances: THREE.InstancedMesh, delta: number) {
      const { age, position: p, velocity: v, spin, rotation: r, rest } = state;
      if (stream.batch !== state.batch) {
        state.batch = stream.batch;
        age.fill(-1);
        instances.count = 0;
      }
      if (!stream.emitting && instances.count === 0) return;
      const floor = size * 0.46, limitX = width / 2 - size, limitZ = depth / 2 - size * 0.68;
      state.remainder += Math.min(delta, 0.08);
      while (state.remainder >= 1 / 60) {
        state.remainder -= 1 / 60;
        if (stream.emitting && ++state.frame % 3 === 0) {
          const i = state.cursor++ % capacity, k = i * 3;
          const scatter = Math.sin(state.cursor * 1.74);
          p[k] = stream.outlet.x; p[k + 1] = stream.outlet.y; p[k + 2] = stream.outlet.z;
          v[k] = stream.velocity.x + scatter * 0.27; v[k + 1] = stream.velocity.y; v[k + 2] = stream.velocity.z + Math.cos(state.cursor * 2.1) * 0.45;
          spin[k] = scatter * 5; spin[k + 1] = 2; spin[k + 2] = 4;
          // Small deterministic offsets so settled pieces stack into a loose heap.
          rest[i] = floor + (Math.abs(Math.sin(state.cursor * 3.7)) * 0.9) * size;
          age[i] = 0;
        }
        for (let i = 0; i < capacity; i++) {
          if (age[i] < 0) continue;
          const k = i * 3;
          age[i] += 1 / 60;
          if (age[i] > 1.8) { age[i] = -1; continue; }
          v[k + 1] -= 9.81 / 60;
          p[k] += v[k] / 60; p[k + 1] += v[k + 1] / 60; p[k + 2] += v[k + 2] / 60;
          if (Math.abs(p[k]) > limitX) { p[k] = Math.sign(p[k]) * limitX; v[k] *= -0.2; }
          if (Math.abs(p[k + 2]) > limitZ) { p[k + 2] = Math.sign(p[k + 2]) * limitZ; v[k + 2] *= -0.2; }
          const grounded = p[k + 1] <= rest[i];
          if (grounded) {
            p[k + 1] = rest[i];
            v[k + 1] = Math.abs(v[k + 1]) > 0.6 ? -v[k + 1] * 0.09 : 0;
            v[k] *= 0.75; v[k + 2] *= 0.75;
            spin[k] *= 0.8; spin[k + 1] *= 0.8; spin[k + 2] *= 0.8;
          }
          r[k] += spin[k] / 60; r[k + 1] += spin[k + 1] / 60; r[k + 2] += spin[k + 2] / 60;
        }
      }
      let count = 0;
      for (let i = 0; i < capacity; i++) {
        if (age[i] < 0) continue;
        const k = i * 3;
        state.pose.position.set(p[k], p[k + 1], p[k + 2]);
        state.pose.quaternion.setFromEuler(state.euler.set(r[k], r[k + 1], r[k + 2]));
        state.pose.updateMatrix();
        instances.setMatrixAt(count, state.pose.matrix);
        instances.setColorAt(count++, state.tint.set(stream.color).multiplyScalar(0.78 + (i % 5) * 0.09));
      }
      instances.count = count;
      instances.instanceMatrix.needsUpdate = true;
      if (instances.instanceColor) instances.instanceColor.needsUpdate = true;
    }

    const instances = mesh.current;
    if (!instances) return;
    const engine = sim.current;
    if (!engine) {
      if (stream.emitting && !requested && physicsEngineWanted()) setRequested(true);
      stepLight(instances, delta);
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
