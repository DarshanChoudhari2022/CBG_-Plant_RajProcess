import * as THREE from "three";

/** Two staggered rows of rubber lugs, batched into one draw per wheel. */
export function makeTireTreads(radius: number, width: number) {
  const steps = 24;
  const tread = new THREE.InstancedMesh(
    new THREE.BoxGeometry(radius * 0.13, radius * 0.075, width * 0.59),
    new THREE.MeshStandardMaterial({ color: "#27282a", roughness: 0.94 }),
    steps * 2
  );
  const pose = new THREE.Object3D();
  for (let i = 0; i < steps; i++) {
    for (let side = 0; side < 2; side++) {
      const sign = side ? 1 : -1;
      const angle = (i + side * 0.36) * 2 * Math.PI / steps;
      pose.position.set(-radius * Math.sin(angle), radius * Math.cos(angle), sign * width * 0.23);
      pose.rotation.set(0, sign * 0.52, angle, "ZYX");
      pose.updateMatrix();
      tread.setMatrixAt(i * 2 + side, pose.matrix);
    }
  }
  tread.castShadow = true;
  return tread;
}

export interface ThemeColors {
  paper: string;
  card: string;
  ink: string;
  muted: string;
  line: string;
  methane: string;
  feed: string;
  soil: string;
  napier: string;
  sulfur: string;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function skipRS(W: number, H: number, r: DOMRect) {
  return (
    W > 1 &&
    Math.abs(r.width - W) < 1 &&
    Math.abs(r.height - H) < Math.max(140, H * 0.2)
  );
}

export function isLiteDevice() {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (
    window.matchMedia("(pointer: coarse)").matches ||
    window.innerWidth <= 860 ||
    (!!nav.deviceMemory && nav.deviceMemory <= 4)
  );
}

export function readColors(): ThemeColors {
  if (typeof window === "undefined") {
    return {
      paper: "#ffffff",
      card: "#ffffff",
      ink: "#14302b",
      muted: "#56706a",
      line: "#b7c6be",
      methane: "#0878b8",
      feed: "#c0821a",
      soil: "#7a5426",
      napier: "#5a8a2c",
      sulfur: "#a88a00",
    };
  }
  const cs = getComputedStyle(document.documentElement);
  return {
    paper: cs.getPropertyValue("--paper").trim() || "#ffffff",
    card: cs.getPropertyValue("--card").trim() || "#ffffff",
    ink: cs.getPropertyValue("--ink").trim() || "#14302b",
    muted: cs.getPropertyValue("--muted").trim() || "#56706a",
    line: cs.getPropertyValue("--line").trim() || "#b7c6be",
    methane: cs.getPropertyValue("--methane").trim() || "#0878b8",
    feed: cs.getPropertyValue("--feed").trim() || "#c0821a",
    soil: cs.getPropertyValue("--soil").trim() || "#7a5426",
    napier: cs.getPropertyValue("--napier").trim() || "#5a8a2c",
    sulfur: cs.getPropertyValue("--sulfur").trim() || "#a88a00",
  };
}

let cachedLogo: HTMLImageElement | null = null;
function getBoardLogo() {
  if (typeof window === "undefined") return null;
  if (!cachedLogo) {
    cachedLogo = new Image();
    cachedLogo.src = "/images/raj-board-logo.webp";
  }
  return cachedLogo;
}

export interface BrandTexOptions {
  w?: number;
  h?: number;
  bg?: string;
  fg?: string;
  nologo?: boolean;
  stack?: boolean;
  ls?: number;
  fs?: number;
}

export function brandTex(
  t1?: string | null,
  t2?: string | null,
  b: BrandTexOptions = {}
) {
  const w = b.w || 1024;
  const h = b.h || 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  const LOGO = getBoardLogo();

  const paint = () => {
    x.fillStyle = b.bg || "#ffffff";
    x.fillRect(0, 0, w, h);
    const ok = !b.nologo && !!(LOGO && LOGO.complete && LOGO.naturalWidth);
    const ar = ok && LOGO ? LOGO.naturalWidth / LOGO.naturalHeight : 4.66;
    const fit = (t: string, mx: number, sz: number) => {
      let s = Math.round(sz);
      x.font = `bold ${s}px Calibri, Carlito, sans-serif`;
      while (s > 8 && x.measureText(t).width > mx) {
        s -= 2;
        x.font = `bold ${s}px Calibri, Carlito, sans-serif`;
      }
    };
    x.fillStyle = b.fg || "#14302b";
    x.textBaseline = "middle";
    if (!t1) {
      if (ok && LOGO) {
        let lh = h * 0.76;
        let lw = lh * ar;
        if (lw > w * 0.92) {
          lw = w * 0.92;
          lh = lw / ar;
        }
        x.drawImage(LOGO, (w - lw) / 2, (h - lh) / 2, lw, lh);
      } else {
        x.textAlign = "center";
        x.font = `bold ${Math.round(h * 0.5)}px Calibri, Carlito, sans-serif`;
        x.fillText("RAJ PROCESS", w / 2, h / 2);
      }
    } else if (b.stack) {
      const ls = b.ls || 0.42;
      const fs = b.fs || 0.2;
      let y = h * 0.1;
      if (ok && LOGO) {
        const lh = h * ls;
        const lw = Math.min(w * 0.9, lh * ar);
        x.drawImage(LOGO, (w - lw) / 2, y, lw, lw / ar);
        y += lw / ar + h * 0.06;
      } else if (!b.nologo) {
        x.textAlign = "center";
        x.font = `bold ${Math.round(h * ls * 0.7)}px Calibri, Carlito, sans-serif`;
        x.fillText("RAJ PROCESS", w / 2, y + (h * ls) / 2);
        y += h * ls + h * 0.06;
      } else {
        y = h * 0.22;
      }
      x.textAlign = "center";
      fit(t1, w * 0.92, h * fs);
      x.fillText(t1, w / 2, y + h * fs * 0.6);
      if (t2) {
        fit(t2, w * 0.92, h * fs * 0.7);
        x.fillText(t2, w / 2, y + h * fs * 1.6);
      }
    } else {
      let lx = h * 0.12;
      if (ok && LOGO) {
        const lh = h * 0.66;
        const lw = lh * ar;
        x.drawImage(LOGO, lx, (h - lh) / 2, lw, lh);
        lx += lw + h * 0.25;
        x.fillStyle = b.fg || "#0878b8";
        x.fillRect(lx - h * 0.14, h * 0.18, h * 0.04, h * 0.64);
        x.fillStyle = b.fg || "#14302b";
      }
      x.textAlign = ok ? "left" : "center";
      fit(t1, ok ? w - lx - h * 0.15 : w * 0.92, h * 0.46);
      x.fillText(t1, ok ? lx : w / 2, h * 0.54);
    }
    tex.needsUpdate = true;
  };

  paint();
  if (LOGO && !LOGO.complete) {
    LOGO.addEventListener("load", paint);
  }
  return tex;
}

export function realify(R: THREE.WebGLRenderer, scene: THREE.Scene) {
  const seen = new Set<THREE.Material>();
  scene.traverse((o) => {
    const obj = o as THREE.Object3D & {
      isLight?: boolean;
      color?: THREE.Color;
      groundColor?: THREE.Color;
      intensity?: number;
      isDirectionalLight?: boolean;
      isHemisphereLight?: boolean;
      material?: THREE.Material | THREE.Material[];
    };
    if (obj.isLight) {
      if (obj.intensity !== undefined) {
        obj.intensity *= obj.isDirectionalLight
          ? 2.3
          : obj.isHemisphereLight
            ? 1.7
            : 1;
      }
    }
    const ms = obj.material
      ? Array.isArray(obj.material)
        ? obj.material
        : [obj.material]
      : [];
    ms.forEach((m) => {
      if (seen.has(m)) return;
      seen.add(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.needsUpdate = true;
      }
      m.needsUpdate = true;
    });
  });
  if (scene.background && (scene.background as THREE.Texture).isTexture) {
    const bg = scene.background as THREE.Texture;
    bg.colorSpace = THREE.SRGBColorSpace;
    bg.needsUpdate = true;
  }
}

export interface FXController {
  focusY: number;
  focusW: number;
  dof: number;
  render: (scene: THREE.Scene, cam: THREE.Camera) => void;
  dispose?: () => void;
}

export function makeFX(R: THREE.WebGLRenderer, lite: boolean): FXController {
  const fallback: FXController = {
    focusY: 0.5,
    focusW: 0.2,
    dof: 0.8,
    render: (s, c) => {
      R.toneMapping = THREE.ACESFilmicToneMapping;
      R.toneMappingExposure = 1.0;
      R.outputColorSpace = THREE.SRGBColorSpace;
      R.render(s, c);
    },
  };
  if (lite) return fallback;

  try {
    const gl2 = R.capabilities.isWebGL2;
    const hf =
      gl2 &&
      (R.extensions.get("EXT_color_buffer_float") ||
        R.extensions.get("EXT_color_buffer_half_float"));
    const type = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const main = new THREE.WebGLRenderTarget(4, 4, {
      type,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: true,
      samples: gl2 ? 4 : 0,
    });
    const A = new THREE.WebGLRenderTarget(4, 4, {
      type,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });
    const B = new THREE.WebGLRenderTarget(4, 4, {
      type,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });

    const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const qs = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    qs.add(quad);

    const VS =
      "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
    const copy = new THREE.ShaderMaterial({
      uniforms: { t: { value: null } },
      vertexShader: VS,
      fragmentShader:
        "uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}",
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const blur = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } },
      vertexShader: VS,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fragmentShader:
        "uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec4 c=texture2D(t,vUv)*.2270270270;c+=(texture2D(t,vUv+dir*1.3846153846)+texture2D(t,vUv-dir*1.3846153846))*.3162162162;c+=(texture2D(t,vUv+dir*3.2307692308)+texture2D(t,vUv-dir*3.2307692308))*.0702702703;gl_FragColor=c;}",
    });
    const fin = new THREE.ShaderMaterial({
      uniforms: {
        tS: { value: null },
        tB: { value: null },
        time: { value: 0 },
        res: { value: new THREE.Vector2(1, 1) },
        focusY: { value: 0.5 },
        focusW: { value: 0.2 },
        dof: { value: 0.8 },
        exposure: { value: 1.0 },
      },
      vertexShader: VS,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fragmentShader: `uniform sampler2D tS,tB;uniform float time,focusY,focusW,dof,exposure;uniform vec2 res;varying vec2 vUv;
        vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
        vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
        void main(){vec3 s=texture2D(tS,vUv).rgb,b=texture2D(tB,vUv).rgb;
          float d=smoothstep(focusW,focusW+.32,abs(vUv.y-focusY))*dof;vec3 col=mix(s,b,d);
          col+=max(b-vec3(.85),vec3(0.))*.55;
          col=srgb(aces(col*exposure));
          float v=1.-smoothstep(.32,1.0,length((vUv-.5)*vec2(1.0,1.15)));col*=mix(.78,1.,v);
          col=mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.06);
          float n=fract(sin(dot(vUv*res+fract(time)*61.7,vec2(12.9898,78.233)))*43758.5453);col+=(n-.5)*.022;
          gl_FragColor=vec4(col,1.);}`,
    });

    const sz = new THREE.Vector2();
    let W = 0,
      H = 0;
    const t0 = performance.now();
    const pass = (
      m: THREE.ShaderMaterial,
      src: THREE.WebGLRenderTarget,
      dst: THREE.WebGLRenderTarget
    ) => {
      quad.material = m;
      m.uniforms.t.value = src.texture;
      R.setRenderTarget(dst);
      R.render(qs, qc);
    };

    const fx: FXController = {
      focusY: 0.5,
      focusW: 0.2,
      dof: 0.8,
      render(scene, cam) {
        R.getDrawingBufferSize(sz);
        if (sz.x !== W || sz.y !== H) {
          W = sz.x;
          H = sz.y;
          main.setSize(W, H);
          A.setSize(Math.max(1, W >> 1), Math.max(1, H >> 1));
          B.setSize(Math.max(1, W >> 1), Math.max(1, H >> 1));
        }
        R.toneMapping = THREE.NoToneMapping;
        R.outputColorSpace = THREE.LinearSRGBColorSpace;
        R.setRenderTarget(main);
        R.render(scene, cam);
        pass(copy, main, A);
        for (const s of [1, 2.2]) {
          blur.uniforms.dir.value.set(s / Math.max(1, W >> 1), 0);
          pass(blur, A, B);
          blur.uniforms.dir.value.set(0, s / Math.max(1, H >> 1));
          pass(blur, B, A);
        }
        const u = fin.uniforms;
        u.tS.value = main.texture;
        u.tB.value = A.texture;
        u.time.value = (performance.now() - t0) / 1000;
        u.res.value.set(W, H);
        u.focusY.value = fx.focusY;
        u.focusW.value = fx.focusW;
        u.dof.value = fx.dof;
        quad.material = fin;
        R.setRenderTarget(null);
        R.render(qs, qc);
      },
      dispose() {
        main.dispose();
        A.dispose();
        B.dispose();
        copy.dispose();
        blur.dispose();
        fin.dispose();
        quad.geometry.dispose();
      },
    };
    return fx;
  } catch (e) {
    console.warn("FX off", e);
    return fallback;
  }
}

export interface Kit3Options {
  fov?: number;
  f0?: number;
  f1?: number;
  sh?: number;
  sx?: number;
  sz?: number;
  shift?: number;
  tag?: string;
}

export function kit3(
  wrap: HTMLElement,
  id: string,
  C: ThemeColors,
  o: Kit3Options = {}
) {
  const LITE = isLiteDevice();
  const cvs = document.createElement("canvas");
  cvs.id = id;
  cvs.className = "cv3";
  cvs.setAttribute("aria-hidden", "true");
  const c2 = wrap.querySelector("canvas");
  wrap.insertBefore(cvs, c2 ? c2.nextSibling : wrap.firstChild);

  const R = new THREE.WebGLRenderer({
    canvas: cvs,
    antialias: true,
    logarithmicDepthBuffer: true,
  });
  R.setPixelRatio(
    LITE
      ? Math.min(1.5, window.devicePixelRatio || 1)
      : Math.max(1.5, Math.min(2, window.devicePixelRatio || 1))
  );
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(o.fov || 38, 1, 0.3, 700);

  {
    const g = document.createElement("canvas");
    g.width = 4;
    g.height = 256;
    const gx = g.getContext("2d")!;
    const gr = gx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#a9cbe6");
    gr.addColorStop(0.55, "#e4eef4");
    gr.addColorStop(1, "#f6f7f3");
    gx.fillStyle = gr;
    gx.fillRect(0, 0, 4, 256);
    scene.background = new THREE.CanvasTexture(g);
  }
  scene.fog = new THREE.Fog(
    new THREE.Color("#eef2f2"),
    (o.f0 || 80) * 1.2,
    (o.f1 || 220) * 1.3
  );

  {
    const pm = new THREE.PMREMGenerator(R);
    const es = new THREE.Scene();
    const sg = new THREE.SphereGeometry(50, 48, 24);
    const p = sg.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50;
      const c =
        y > 0
          ? new THREE.Color("#ffffff").lerp(
              new THREE.Color("#8fbbe0"),
              Math.pow(y, 0.6)
            )
          : new THREE.Color("#d8d3c6").lerp(
              new THREE.Color("#6a675e"),
              Math.min(1, -y * 2)
            );
      cols.push(c.r, c.g, c.b);
    }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    es.add(
      new THREE.Mesh(
        sg,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.BackSide,
        })
      )
    );
    const sb = new THREE.Mesh(
      new THREE.SphereGeometry(5, 16, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.7) })
    );
    sb.position.set(-22, 30, 26);
    es.add(sb);
    scene.environment = pm.fromScene(es, 0.035).texture;
    pm.dispose();
  }

  scene.add(
    new THREE.HemisphereLight(0xeaf3ff, new THREE.Color("#8a7a5e"), 0.35)
  );
  const sun = new THREE.DirectionalLight(0xfff3e2, 0.95);
  const s = o.sh || 40;
  sun.target.position.set(o.sx || 0, 0, o.sz || 0);
  sun.position.set((o.sx || 0) - s * 0.45, s * 0.9, (o.sz || 0) + s * 0.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LITE ? 2048 : 4096, LITE ? 2048 : 4096);
  sun.shadow.bias = LITE ? -0.001 : -0.0003;
  sun.shadow.normalBias = LITE ? 0.07 : 0.03;
  Object.assign(sun.shadow.camera, {
    left: -s,
    right: s,
    top: s,
    bottom: -s,
    near: 1,
    far: s * 4,
  });
  scene.add(sun, sun.target);

  const MAT: Record<string, THREE.MeshStandardMaterial> = {};
  const METAL = /^#(9aa5a8|7d8486|c9ced0|c3c7c0|9fb3ad)$/i;
  const mat = (c: string, op?: THREE.MeshStandardMaterialParameters) => {
    const k = c + (op ? JSON.stringify(op) : "");
    if (MAT[k]) return MAT[k];
    const cs = String(c).toLowerCase();
    const metal = METAL.test(cs);
    const ink = cs === String(C.ink).toLowerCase();
    return (MAT[k] = new THREE.MeshStandardMaterial(
      Object.assign(
        {
          color: new THREE.Color(c),
          roughness: metal ? 0.32 : ink ? 0.45 : 0.55,
          metalness: metal ? 0.75 : ink ? 0.3 : 0.08,
          envMapIntensity: metal ? 1.0 : 0.55,
          flatShading: false,
        },
        op || {},
        { flatShading: false }
      )
    ));
  };

  const sh = <T extends THREE.Object3D>(m: T) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const RB: Record<string, THREE.BufferGeometry> = {};
  const rbox = (w: number, h: number, d: number) => {
    const mn = Math.min(w, h, d);
    if (mn < 0.3) return new THREE.BoxGeometry(w, h, d);
    const k = [w, h, d].map((v) => v.toFixed(3)).join();
    if (RB[k]) return RB[k];
    const b = Math.min(0.05, mn * 0.1);
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + b, -h / 2 + b);
    shape.lineTo(w / 2 - b, -h / 2 + b);
    shape.lineTo(w / 2 - b, h / 2 - b);
    shape.lineTo(-w / 2 + b, h / 2 - b);
    shape.lineTo(-w / 2 + b, -h / 2 + b);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: d - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 1,
    });
    g.translate(0, 0, -(d - 2 * b) / 2);
    g.computeVertexNormals();
    return (RB[k] = g);
  };

  const box = (
    w: number,
    h: number,
    d: number,
    c: string,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D,
    op?: THREE.MeshStandardMaterialParameters
  ) => {
    const m = sh(new THREE.Mesh(rbox(w, h, d), mat(c, op)));
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };

  const cyl = (
    rt: number,
    rb: number,
    h: number,
    c: string,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D,
    op?: THREE.MeshStandardMaterialParameters | null,
    seg?: number
  ) => {
    const m = sh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(
          rt,
          rb,
          h,
          Math.max(seg || 48, Math.max(rt, rb) > 0.5 ? 48 : 16)
        ),
        mat(c, op || undefined)
      )
    );
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };

  const cone = (
    r: number,
    h: number,
    c: string,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D,
    seg?: number
  ) => {
    const m = sh(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 9), mat(c)));
    m.position.set(x, y + h / 2, z);
    p.add(m);
    return m;
  };

  const poly = (pts: [number, number, number][]) => {
    const P = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < pts.length; i++) {
      P.add(
        new THREE.LineCurve3(
          new THREE.Vector3(...pts[i - 1]),
          new THREE.Vector3(...pts[i])
        )
      );
    }
    return P;
  };

  const tube = (
    cv: THREE.Curve<THREE.Vector3>,
    r: number,
    c: string,
    p: THREE.Object3D,
    op?: THREE.MeshStandardMaterialParameters,
    n?: number
  ) => {
    const m = sh(
      new THREE.Mesh(new THREE.TubeGeometry(cv, n || 160, r, 10, false), mat(c, op))
    );
    p.add(m);
    return m;
  };

  const TEX: Record<string, THREE.CanvasTexture> = {};
  const tex = (kind: "grass" | "concrete" | "asphalt" | "soil", rep: number) => {
    const k = kind + rep;
    if (TEX[k]) return TEX[k];
    const cv = document.createElement("canvas");
    cv.width = cv.height = 512;
    const x = cv.getContext("2d")!;
    const P: Record<
      string,
      [string, [string, number][], [string, number][]]
    > = {
      grass: [
        "#7b9850",
        [
          ["#5f7f3c", 1],
          ["#93ad62", 0.9],
          ["#a89a6a", 0.15],
        ],
        [
          ["#6d8b46", 0.35],
          ["#8aa65b", 0.3],
        ],
      ],
      concrete: [
        "#d8dad4",
        [
          ["#c6c9c2", 1],
          ["#e6e7e2", 0.8],
          ["#adb0a9", 0.2],
        ],
        [["#cfd1cb", 0.3]],
      ],
      asphalt: [
        "#6c6f6c",
        [
          ["#5a5d5a", 1],
          ["#878a86", 0.7],
        ],
        [["#626562", 0.3]],
      ],
      soil: [
        "#7c5c3c",
        [
          ["#654a2e", 1],
          ["#90704a", 0.8],
        ],
        [["#6f5232", 0.35]],
      ],
    };
    const pal = P[kind];
    x.fillStyle = pal[0];
    x.fillRect(0, 0, 512, 512);
    for (const [col, a] of pal[2]) {
      x.fillStyle = col;
      x.globalAlpha = a;
      for (let i = 0; i < 26; i++) {
        x.beginPath();
        x.arc(
          Math.random() * 512,
          Math.random() * 512,
          30 + Math.random() * 90,
          0,
          7
        );
        x.fill();
      }
    }
    for (const [col, d] of pal[1]) {
      x.fillStyle = col;
      for (let i = 0; i < 14000 * d; i++) {
        x.globalAlpha = 0.2 + Math.random() * 0.45;
        x.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          1 + Math.random() * 2.2,
          1 + Math.random() * 2.2
        );
      }
    }
    x.globalAlpha = 1;
    if (kind === "concrete") {
      x.strokeStyle = "rgba(110,114,108,.35)";
      x.lineWidth = 2;
      x.strokeRect(1, 1, 510, 510);
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
    return (TEX[k] = t);
  };

  let BLOB: THREE.CanvasTexture | null = null;
  const blob = (
    x: number,
    z: number,
    r: number,
    p?: THREE.Object3D,
    a?: number
  ) => {
    if (!BLOB) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 128;
      const g = cv.getContext("2d")!;
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, "rgba(0,0,0,.55)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      BLOB = new THREE.CanvasTexture(cv);
    }
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 2, r * 2),
      new THREE.MeshBasicMaterial({
        map: BLOB,
        transparent: true,
        depthWrite: false,
        opacity: a || 0.5,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.04, z);
    (p || scene).add(m);
    return m;
  };

  const tplane = (
    w: number,
    d: number,
    kind: "grass" | "concrete" | "asphalt" | "soil",
    rep: number,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D
  ) => {
    const tx = tex(kind, rep);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        map: tx,
        bumpMap: tx,
        bumpScale: kind === "grass" ? 0.06 : 0.025,
        roughness: kind === "asphalt" ? 0.85 : 0.95,
        metalness: 0,
        envMapIntensity: 0.4,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    const L = Math.round(y * 100);
    if (L > 0) {
      m.material.polygonOffset = true;
      m.material.polygonOffsetFactor = -L;
      m.material.polygonOffsetUnits = -L * 4;
    }
    p.add(m);
    return m;
  };

  const tree = (x: number, z: number, s2: number, p?: THREE.Object3D) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s2);
    (p || scene).add(g);
    const tk = sh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 10), mat("#6b4f34"))
    );
    tk.position.y = 0.9;
    g.add(tk);
    const tm = mat(["#4f7a32", "#5d8a3a", "#46702c"][Math.floor(Math.random() * 3)]);
    for (let k = 0; k < 4; k++) {
      const c = sh(
        new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.9 + Math.random() * 0.4, 2),
          tm
        )
      );
      c.position.set(
        (Math.random() - 0.5) * 1.1,
        2.2 + Math.random() * 0.8,
        (Math.random() - 0.5) * 1.1
      );
      g.add(c);
    }
    return g;
  };

  const plane = (
    w: number,
    d: number,
    c: string,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D,
    op?: THREE.MeshStandardMaterialParameters
  ) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c, op));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    const L = Math.round(y * 100);
    if (L > 0) {
      m.material.polygonOffset = true;
      m.material.polygonOffsetFactor = -L;
      m.material.polygonOffsetUnits = -L * 4;
    }
    p.add(m);
    return m;
  };

  const tag = o.tag || "x3ov";
  const labs: Record<string, HTMLDivElement> = {};
  const createdEls: HTMLElement[] = [];

  const lab = (k: string, t: string, cls?: string) => {
    let e = labs[k];
    if (!e) {
      e = document.createElement("div");
      e.className = "f3lab " + tag + " " + (cls || "");
      e.hidden = true;
      wrap.appendChild(e);
      labs[k] = e;
      createdEls.push(e);
    }
    if (e.textContent !== t) e.textContent = t;
    const want = "f3lab " + tag + " " + (cls || "");
    if (e.className !== want) e.className = want;
    return e;
  };

  let W = 1,
    H = 1;
  const ro = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    if (skipRS(W, H, r)) return;
    W = r.width;
    H = r.height;
    R.setSize(W, H, false);
    cam.aspect = W / Math.max(1, H);
    cam.updateProjectionMatrix();
    const shOff = o.shift && W > 860 ? o.shift * W : 0;
    if (shOff) cam.setViewOffset(W, H, -shOff, 0, W, H);
    else cam.clearViewOffset();
  });
  ro.observe(wrap);

  const PV = new THREE.Vector3();
  const proj = (x: number, y: number, z: number): [number, number] | null => {
    PV.set(x, y, z).project(cam);
    if (PV.z > 1 || Math.abs(PV.x) > 1.02 || Math.abs(PV.y) > 1.02) return null;
    return [(PV.x * 0.5 + 0.5) * W, (-PV.y * 0.5 + 0.5) * H];
  };

  const place = (
    e: HTMLElement,
    x: number,
    y: number,
    z: number,
    on: boolean
  ) => {
    const q = on ? proj(x, y, z) : null;
    if (!q) {
      e.hidden = true;
      return;
    }
    e.hidden = false;
    e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`;
  };

  const hots = (
    list: { id: string; c: [number, number, number] | (() => [number, number, number]); r: number }[]
  ) => {
    const els = list.map(() => {
      const e = document.createElement("div");
      e.className = "hot3 " + tag;
      e.textContent = "i";
      e.hidden = true;
      wrap.appendChild(e);
      createdEls.push(e);
      return e;
    });
    return (on: boolean) => {
      const out: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
      const fy = H / (2 * Math.tan((cam.fov * Math.PI) / 360));
      list.forEach((h, i) => {
        const e = els[i];
        const c = typeof h.c === "function" ? h.c() : h.c;
        const q = on ? proj(c[0], c[1], c[2]) : null;
        if (!q) {
          e.hidden = true;
          return;
        }
        const d = cam.position.distanceTo(PV.set(c[0], c[1], c[2]));
        const r = Math.max(16, Math.min(220, (h.r * fy) / Math.max(0.1, d)));
        out.push({
          id: h.id,
          x0: q[0] - r,
          y0: q[1] - r,
          x1: q[0] + r,
          y1: q[1] + r,
        });
        const mx = q[0] + r * 0.62;
        const my = q[1] - r * 0.62;
        if (r < 20 || mx < 10 || my < 10 || mx > W - 10 || my > H - 10) {
          e.hidden = true;
          return;
        }
        e.hidden = false;
        e.style.transform = `translate(${(mx - 11).toFixed(1)}px,${(my - 11).toFixed(1)}px)`;
      });
      return out;
    };
  };

  interface WheelObj {
    g: THREE.Group;
    r: number;
  }
  const wheels: WheelObj[] = [];
  const wheel = (
    r: number,
    w: number,
    x: number,
    z: number,
    p: THREE.Object3D
  ) => {
    const q = new THREE.Group();
    q.position.set(x, r, z);
    p.add(q);
    const t = cyl(r, r, w, C.ink, 0, 0, 0, q, null, 20);
    t.rotation.x = Math.PI / 2;
    const hb = cyl(r * 0.5, r * 0.5, w + 0.02, C.feed, 0, 0, 0, q, null, 10);
    hb.rotation.x = Math.PI / 2;
    box(r * 1.5, 0.06, w + 0.04, C.ink, 0, 0, 0, q);
    const obj = { g: q, r };
    wheels.push(obj);
    return obj;
  };

  const tractor = (p: THREE.Object3D, body?: string) => {
    const g = new THREE.Group();
    p.add(g);
    const W0 = wheels.length;
    wheel(0.6, 0.32, -0.7, 0.62, g);
    wheel(0.6, 0.32, -0.7, -0.62, g);
    wheel(0.35, 0.2, 1.0, 0.5, g);
    wheel(0.35, 0.2, 1.0, -0.5, g);
    box(2.2, 0.28, 0.5, C.ink, 0.15, 0.62, 0, g);
    box(1.3, 0.6, 0.62, body || C.feed, 0.7, 1.0, 0, g);
    box(0.9, 0.12, 0.4, body || C.feed, -0.7, 1.3, 0.62, g);
    box(0.9, 0.12, 0.4, body || C.feed, -0.7, 1.3, -0.62, g);
    box(0.9, 0.85, 0.95, C.methane, -0.62, 1.75, 0, g, {
      transparent: true,
      opacity: 0.35,
      roughness: 0.2,
    });
    box(1.1, 0.08, 1.1, C.ink, -0.62, 2.22, 0, g);
    return { g, W: wheels.slice(W0) };
  };

  const spin = (Wlist: WheelObj[], dist: number) =>
    Wlist.forEach((w) => {
      w.g.rotation.z -= dist / w.r;
    });

  const signTex = (l1: string, l2?: string, bg?: string, fg?: string) => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const x = c.getContext("2d")!;
    x.fillStyle = bg || C.ink;
    x.fillRect(0, 0, 1024, 256);
    x.fillStyle = fg || C.card;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = "bold 96px Calibri, Carlito, sans-serif";
    x.fillText(l1, 512, l2 ? 92 : 128);
    if (l2) {
      x.font = "bold 62px Calibri, Carlito, sans-serif";
      x.fillText(l2, 512, 190);
    }
    return new THREE.CanvasTexture(c);
  };

  const board = (
    texObj: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry?: number,
    p?: THREE.Object3D
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: texObj, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.y = ry || 0;
    (p || scene).add(m);
    return m;
  };

  let FXK: FXController | null = null;
  const finish = () => {
    realify(R, scene);
    FXK = makeFX(R, LITE);
  };
  const draw = (s2: THREE.Scene, c2: THREE.Camera) =>
    FXK ? FXK.render(s2, c2) : R.render(s2, c2);

  const dispose = () => {
    ro.disconnect();
    FXK?.dispose?.();
    R.dispose();
    cvs.remove();
    createdEls.forEach((el) => el.remove());
  };

  return {
    finish,
    draw,
    dispose,
    fx: () => FXK,
    R,
    scene,
    cam,
    mat,
    box,
    cyl,
    cone,
    poly,
    tube,
    plane,
    tex,
    blob,
    tplane,
    tree,
    lab,
    place,
    proj,
    hots,
    wheel,
    tractor,
    spin,
    signTex,
    brand: brandTex,
    board,
    cvs,
    dims: (): [number, number] => [W, H],
  };
}
