import { Suspense, useMemo, useRef, type RefObject } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";

// Kloofendal sky photograph. Reproject its sun from the photographed elevation
// to the key light's elevation, keeping the horizon in place around the viewer.
const skyVertex = `
varying vec3 ray;
void main() {
  ray = position;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = clip.xyww;
}`;

const skyFragment = `
uniform sampler2D photo;
uniform float photoWeight, night;
uniform vec3 sun;
varying vec3 ray;
void main() {
  vec3 d = normalize(ray);
  float h = max(0.0, d.y);
  float alongSun = max(0.0, dot(d, sun));
  float horizon = exp(-5.5 * h);
  float u = fract(0.596 + (atan(d.z, d.x) - atan(sun.z, sun.x)) / 6.2831853);
  float elevation = atan(h * 1.11 * length(sun.xz) / max(sun.y, 0.12), max(0.0001, length(d.xz)));
  vec2 uv = vec2(u, 0.503 + elevation / 3.14159265);
  // A positive mip bias softens distant cloud edges without filtering equipment or text.
  vec3 cloud = texture2D(photo, uv, 1.2).rgb;
  float luminance = dot(cloud, vec3(0.2126, 0.7152, 0.0722));
  vec3 clear = mix(vec3(0.22,0.43,0.65), vec3(0.85,0.67,0.48), horizon);
  vec3 daylight = mix(clear, mix(cloud * vec3(0.95,0.97,1.04),
    luminance * vec3(1.27,1.03,0.78), horizon * 0.70 + 0.23), photoWeight * 0.85);
  daylight += vec3(1.0,0.64,0.31) * (0.25 * pow(alongSun,12.0) + 0.75 * pow(alongSun,150.0));
  daylight += vec3(2.0,1.50,0.85) * smoothstep(0.99986,0.99997,alongSun);
  vec3 twilight = mix(vec3(0.016,0.032,0.074), vec3(0.16,0.15,0.18), horizon)
    + vec3(0.053,0.06,0.084) * luminance * photoWeight;
  gl_FragColor = vec4(mix(daylight, twilight, night), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function CloudPhoto() {
  const photo = useLoader(THREE.TextureLoader, "/images/kloofendal-sky.webp");
  return <primitive object={photo} attach="uniforms-photo-value" colorSpace={THREE.SRGBColorSpace}
    wrapS={THREE.RepeatWrapping} dispose={null} />;
}

export function EveningSky({ light, darkness }: {
  light: RefObject<THREE.DirectionalLight | null>;
  darkness: RefObject<number>;
}) {
  const sky = useRef<THREE.ShaderMaterial>(null);
  const dust = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
    photo: { value: null as THREE.Texture | null }, photoWeight: { value: 0 },
    sun: { value: new THREE.Vector3(-40, 17, 32).normalize() }, night: { value: 0 },
  }), []);
  const motes = useMemo(() => {
    const pos = new Float32Array(72 * 3);
    let seed = 831;
    const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = (next() - 0.5) * 58;
      pos[i + 1] = 0.6 + next() * 6.5;
      pos[i + 2] = (next() - 0.5) * 42;
    }
    return { pos, reduced: window.matchMedia("(prefers-reduced-motion: reduce)"),
      uniforms: { wind: { value: 0 }, night: uniforms.night, pixelRatio: { value: 1 } } };
  }, [uniforms]);
  useFrame(({ gl }, dt) => {
    if (sky.current) {
      const u = sky.current.uniforms;
      if (light.current) u.sun.value.copy(light.current.position).normalize();
      u.night.value = darkness.current;
      if (u.photo.value) u.photoWeight.value = Math.min(1, u.photoWeight.value + dt * 2);
    }
    if (dust.current) {
      const u = dust.current.uniforms;
      if (!motes.reduced.matches) u.wind.value += Math.min(dt, 0.08) * 0.24;
      u.night.value = darkness.current;
      u.pixelRatio.value = gl.getPixelRatio();
    }
  });
  return <>
    <mesh name="Evening sky" frustumCulled={false} renderOrder={-100}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial ref={sky} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}
        side={THREE.BackSide} depthWrite={false}>
        <Suspense fallback={null}><CloudPhoto /></Suspense>
      </shaderMaterial>
    </mesh>
    <points name="Airborne dust" frustumCulled={false} renderOrder={-1}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[motes.pos, 3]} /></bufferGeometry>
      <shaderMaterial ref={dust} uniforms={motes.uniforms} transparent depthWrite={false} vertexShader={`
        uniform float wind, pixelRatio;
        varying float fade;
        void main() {
          vec3 p = position;
          p.x += 1.8 * sin(wind + position.z);
          p.y += 0.32 * sin(1.4 * wind + position.x);
          vec4 view = modelViewMatrix * vec4(p,1.0);
          float distanceToLens = -view.z;
          fade = smoothstep(1.5,6.0,distanceToLens) * (1.0-smoothstep(16.0,40.0,distanceToLens));
          gl_Position = projectionMatrix * view;
          gl_PointSize = pixelRatio * clamp(19.0 / max(distanceToLens,1.0),1.4,4.0);
        }`} fragmentShader={`
        uniform float night;
        varying float fade;
        void main() {
          float soft = 1.0 - smoothstep(0.04,0.25,dot(gl_PointCoord-0.5,gl_PointCoord-0.5));
          gl_FragColor = vec4(0.98,0.82,0.57,0.38 * soft * fade * (1.0-night));
          #include <colorspace_fragment>
        }`} />
    </points>
  </>;
}
