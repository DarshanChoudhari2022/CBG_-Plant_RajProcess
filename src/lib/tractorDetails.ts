import * as T from "three";
import { invalidate } from "@react-three/fiber";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const tractors = new WeakMap<T.Group,T.Group>();

export function rajTractor(source: T.Group, operator: T.Group) {
  const cached = tractors.get(source);
  if (cached) return cached.clone(true);
  const model = source.clone(true);
  model.traverse(part => {
    if (!(part instanceof T.Mesh)) return;
    const m = part.material;
    if (m.name.startsWith("tractor_body")) {
      const enamel = m.clone() as T.MeshStandardMaterial;
      enamel.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec3 c = diffuseColor.rgb;
          float green = (c.g - max(c.r,c.b)) / max(c.g,0.001);
          float paint = smoothstep(0.10,0.34,green);
          diffuseColor.rgb = mix(c, c.g * vec3(0.095,0.64,2.85), paint);
        `);
      };
      part.material = enamel;
    } else if (m.name === "glass") {
      part.material = new T.MeshStandardMaterial({color:"#bdd4da",roughness:0.09,transparent:true,
        opacity:0.21,depthWrite:false, envMapIntensity:1.15});
      part.castShadow = false;
    }
  });
  const driver = operator.clone(true);
  driver.name = "Seated operator";
  model.add(driver);
  const logo = new T.TextureLoader().load("/images/tractor-nameplate.webp", () => invalidate());
  logo.colorSpace = T.SRGBColorSpace;
  logo.anisotropy = 4;
  const badge = new T.MeshStandardMaterial({map:logo,roughness:0.36,metalness:0.10});
  model.updateMatrixWorld(true);
  const hood = model.getObjectByName("body")!;
  for (const side of [-1,1]) {
    const panel = new T.PlaneGeometry(1.18,0.254,12,3);
    const pos = panel.attributes.position;
    const ray = new T.Raycaster();
    ray.ray.direction.set(-side,0,0);
    for (let i=0; i<pos.count; i++) {
      const z=1.12-side*pos.getX(i), y=1.31+pos.getY(i);
      ray.ray.origin.set(2*side,y,z);
      const surface=ray.intersectObject(hood,true)[0];
      pos.setXYZ(i,(surface?.point.x ?? side*0.42)+side*0.005,y,z);
    }
    panel.computeVertexNormals();
    const plate = new T.Mesh(panel,badge);
    plate.name = "Raj Process bonnet plate";
    model.add(plate);
  }
  tractors.set(source,model);
  return model.clone(true);
}

let trolleyWheel: T.Group | undefined;
// Axle, spring packs and frame hangers sit below the fixed chassis. The box
// can tip about its own hinge while both tyres stay in contact with the lane.
export function trolleyAxle(track: number, frameHeight: number) {
  const steel: T.BufferGeometry[] = [
    new T.CylinderGeometry(0.064,0.064,track,12).rotateX(Math.PI/2),
  ];
  for (const side of [-1,1]) {
    const z = side * track * 0.33;
    for (let leaf=0; leaf<3; leaf++) {
      const span=0.77-leaf*0.14;
      for (const end of [-1,1]) {
        steel.push(new T.BoxGeometry(span/2,0.025,0.078).rotateZ(end*0.13)
          .translate(end*span/4,0.105-leaf*0.026,z));
      }
    }
    for (const x of [-0.37,0.37]) {
      steel.push(new T.BoxGeometry(0.083,frameHeight-0.11,0.10)
        .translate(x,(frameHeight+0.11)/2,z));
    }
  }
  return mergeGeometries(steel);
}

export function makeTrolleyWheel(radius:number,width:number) {
  if (!trolleyWheel) {
    const group = new T.Group();
    const casing = new T.LatheGeometry([[0.49,-0.34],[0.55,-0.44],[0.78,-0.50],[0.91,-0.40],
      [0.966,-0.28],[0.97,0.28],[0.91,0.40],[0.78,0.50],[0.55,0.44],[0.49,0.34],
      [0.49,-0.34]].map(([r,y])=>new T.Vector2(r,y)),40).rotateX(Math.PI/2);
    const tread = [casing as T.BufferGeometry];
    for (let i=0; i<24; i++) for (const side of [-1,1]) {
      const angle = (i+0.18*side)*Math.PI/12;
      tread.push(new T.BoxGeometry(0.092,0.060,0.41).rotateY(side*0.42)
        .translate(0,0.968,side*0.16).rotateZ(angle));
    }
    group.add(new T.Mesh(mergeGeometries(tread),new T.MeshStandardMaterial({color:"#292a28",roughness:0.94})));
    const metal = [new T.CylinderGeometry(0.52,0.52,0.74,36).rotateX(Math.PI/2) as T.BufferGeometry];
    for (const side of [-1,1]) {
      metal.push(new T.TorusGeometry(0.49,0.034,6,36).translate(0,0,side*0.37));
      metal.push(new T.CylinderGeometry(0.19,0.19,0.12,16).rotateX(Math.PI/2).translate(0,0,side*0.40));
      for (let bolt=0; bolt<6; bolt++) {
        const a=bolt*Math.PI/3;
        metal.push(new T.CylinderGeometry(0.042,0.042,0.06,6).rotateX(Math.PI/2)
          .translate(0.30*Math.cos(a),0.30*Math.sin(a),side*0.39));
      }
    }
    group.add(new T.Mesh(mergeGeometries(metal),new T.MeshStandardMaterial({color:"#a5aaa6",roughness:0.44,metalness:0.72})));
    group.children.forEach(part=>{part.castShadow=true;part.receiveShadow=true;});
    group.name="Trolley wheel";
    trolleyWheel=group;
  }
  const wheel=trolleyWheel.clone(true);
  wheel.scale.set(radius,radius,width);
  return wheel;
}
