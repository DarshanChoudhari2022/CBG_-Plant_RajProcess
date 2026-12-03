import * as THREE from "three";

export type SurfaceType = "soil" | "asphalt" | "grass";

export interface TerrainSample {
  y: number;
  pitch: number;
  roll: number;
  surface: SurfaceType;
  bumpiness: number;
}

export interface SuspensionState {
  y: number;
  vy: number;
  pitch: number;
  vpitch: number;
  roll: number;
  vroll: number;
  prevX: number;
  prevZ: number;
  prevYaw: number;
  forwardSpeed: number;
  initialized: boolean;
}

export function createSuspensionState(): SuspensionState {
  return {
    y: 0,
    vy: 0,
    pitch: 0,
    vpitch: 0,
    roll: 0,
    vroll: 0,
    prevX: 0,
    prevZ: 0,
    prevYaw: 0,
    forwardSpeed: 0,
    initialized: false,
  };
}

/**
 * Samples terrain height, surface type, and slope along vehicle's heading.
 */
export function sampleFarmSurface(
  x: number,
  z: number,
  yaw: number,
  heightFn?: (x: number, z: number) => number
): TerrainSample {
  // Asphalt haul road centered at z = 8.6 (width 3.4 -> z in [6.9, 10.3])
  const onRoad = z >= 6.9 && z <= 10.3 && x >= -32;
  // Focal tilled soil plot: x in [-19, 19], z in [-6, 6]
  const onSoil = x >= -19 && x <= 19 && z >= -6 && z <= 6;

  const surface: SurfaceType = onRoad ? "asphalt" : onSoil ? "soil" : "grass";
  const bumpiness = surface === "asphalt" ? 0.004 : surface === "soil" ? 0.022 : 0.014;

  const hAt = (px: number, pz: number) => {
    if (onRoad) return -0.14;
    if (heightFn && px >= -19 && px <= 19 && pz >= -6 && pz <= 6) {
      return heightFn(px, pz);
    }
    return -0.14;
  };

  const y = hAt(x, z);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const wb = 1.1; // half wheelbase
  const tw = 0.75; // half track width

  const yFront = hAt(x + cos * wb, z - sin * wb);
  const yRear = hAt(x - cos * wb, z + sin * wb);
  const yLeft = hAt(x - sin * tw, z - cos * tw);
  const yRight = hAt(x + sin * tw, z + cos * tw);

  const pitch = Math.atan2(yFront - yRear, wb * 2);
  const roll = Math.atan2(yLeft - yRight, tw * 2);

  return { y, pitch, roll, surface, bumpiness };
}

/**
 * Steps a damped spring-mass suspension + chassis inertia physics solver.
 */
export function stepVehiclePhysics(
  state: SuspensionState,
  x: number,
  z: number,
  yaw: number,
  dt: number,
  time: number,
  sample: TerrainSample
): { yOffset: number; pitch: number; roll: number; speed: number; yawRate: number } {
  const safeDt = Math.min(0.08, Math.max(0.001, dt));

  if (!state.initialized || Math.hypot(x-state.prevX,z-state.prevZ)>2) {
    state.prevX = x;
    state.prevZ = z;
    state.prevYaw = yaw;
    state.y = sample.y;
    state.pitch = sample.pitch;
    state.roll = sample.roll;
    state.forwardSpeed = state.vy = state.vpitch = state.vroll = 0;
    state.initialized = true;
    return { yOffset: sample.y, pitch: sample.pitch, roll: sample.roll, speed: 0, yawRate: 0 };
  }

  const dx = x - state.prevX;
  const dz = z - state.prevZ;
  const speed = Math.hypot(dx, dz) / safeDt;
  const signedSpeed = (dx*Math.cos(yaw)-dz*Math.sin(yaw))/safeDt;
  const previousSpeed = state.forwardSpeed;
  state.forwardSpeed += (signedSpeed-previousSpeed)*(1-Math.exp(-safeDt*6));
  const acceleration = (state.forwardSpeed-previousSpeed)/safeDt;

  let dYaw = yaw - state.prevYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const yawRate = dYaw / safeDt;

  state.prevX = x;
  state.prevZ = z;
  state.prevYaw = yaw;

  const moving = Math.min(1, speed * 0.4);
  // High-frequency diesel idle + terrain micro-impulses
  const microBump =
    moving * Math.sin(time * 13.5 + x * 1.7) * sample.bumpiness +
    Math.sin(time * 32) * 0.0022;

  const targetY = sample.y + microBump;
  const targetPitch =
    sample.pitch +
    THREE.MathUtils.clamp(acceleration*0.0025,-0.035,0.035) +
    moving * Math.sin(time * 9.2) * (sample.surface === "soil" ? 0.016 : 0.004);
  const targetRoll =
    sample.roll +
    THREE.MathUtils.clamp(-yawRate * speed * 0.008, -0.06, 0.06) +
    moving * Math.cos(time * 7.1) * (sample.surface === "soil" ? 0.018 : 0.004);

  // Spring-damper solver (stiffness k, damping c)
  const kY = 145, cY = 20;
  const kRot = 110, cRot = 16;

  // Small integration steps keep the suspension stable during slow GPU frames.
  const steps = Math.ceil(safeDt*120);
  const h = safeDt/steps;
  for (let i=0;i<steps;i++) {
    state.vy += ((targetY-state.y)*kY-state.vy*cY)*h;
    state.y += state.vy*h;
    state.vpitch += ((targetPitch-state.pitch)*kRot-state.vpitch*cRot)*h;
    state.pitch += state.vpitch*h;
    state.vroll += ((targetRoll-state.roll)*kRot-state.vroll*cRot)*h;
    state.roll += state.vroll*h;
  }

  return {
    yOffset: state.y,
    pitch: state.pitch,
    roll: state.roll,
    speed,
    yawRate,
  };
}
