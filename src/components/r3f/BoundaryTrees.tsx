import { useEffect, useMemo } from "react";
import { Group, InstancedMesh, Matrix4, Mesh, Object3D } from "three";
import { useSceneModel } from "@/lib/sceneModels";
import { isLiteDevice } from "@/lib/sceneMath";

export function BoundaryTrees() {
  const tree = useSceneModel("/models/plane-tree.glb");
  const grove = useMemo(() => {
    const group = new Group();
    const placements: Matrix4[] = [];
    const pose = new Object3D();
    const count = isLiteDevice() ? 14 : 24;
    for (let i=0; i<count; i++) {
      const angle = i/count * Math.PI*2;
      const x = 6 + Math.cos(angle)*(59+3*Math.sin(i*1.4));
      const z = 10 + Math.sin(angle)*(35+3*Math.cos(i*2.3));
      if (x>25 && z>9 && z<15) continue;
      pose.position.set(x,-0.18,z);
      pose.rotation.y = i*2.4;
      pose.scale.setScalar(0.25 + 0.09*Math.cos(i*1.7));
      pose.updateMatrix();
      placements.push(pose.matrix.clone());
    }
    tree.updateWorldMatrix(true,true);
    tree.traverse(part => {
      if (!(part instanceof Mesh)) return;
      const batch = new InstancedMesh(part.geometry,part.material,placements.length);
      for (const [i,placement] of placements.entries()) {
        batch.setMatrixAt(i,new Matrix4().multiplyMatrices(placement,part.matrixWorld));
      }
      batch.receiveShadow=true;
      group.add(batch);
    });
    return group;
  }, [tree]);
  useEffect(() => () => { grove.children.forEach(child => {
    if (child instanceof InstancedMesh) child.dispose();
  }); }, [grove]);
  return <primitive object={grove} dispose={null} />;
}
