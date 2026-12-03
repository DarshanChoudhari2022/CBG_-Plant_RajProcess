import { CanvasTexture, SRGBColorSpace } from "three";

let texture: CanvasTexture | undefined;
export function strawSurface() {
  if (texture) return texture;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#a98d54";
  ctx.fillRect(0,0,256,128);
  let seed=1234;
  const random = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tones=["#dbca91","#766743","#b59b66","#e1ce9b","#bca16c"];
  for (let i=0;i<2800;i++) {
    const x=random()*286-30, y=random()*140-6;
    ctx.strokeStyle=tones[i%tones.length];
    ctx.lineWidth=0.5+random();
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+4+random()*29,y+(random()-0.5)*12);
    ctx.stroke();
  }
  for (const x of [68,187]) {
    ctx.fillStyle="#716548";
    ctx.fillRect(x,0,3,128);
    ctx.fillStyle="#c7bb90";
    ctx.fillRect(x+1,0,1,128);
  }
  texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}
