// Discovery tells (Lane 3a, 3a-8): amber lure points and ice paw trails. All state lives in the closure.
import * as T from 'three';
import {still} from './interact.js';
const AMBER=0xffd17b,MINT=0x7bffec,ICE=0x72fff1,ICE_FOUND=0xbfffee,MAX=40,POINTS=16;
const canvas=(n,draw)=>{
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
};
export function lures(parent){
  const glow=canvas(64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.85)');r.addColorStop(.35,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
  const paw=canvas(64,g=>{g.fillStyle='#fff';g.beginPath();g.ellipse(32,40,13,10,0,0,Math.PI*2);g.fill();for(const [x,y] of [[14,22],[25,14],[39,14],[50,22]]){g.beginPath();g.ellipse(x,y,5,6.5,0,0,Math.PI*2);g.fill();}});
  const spots=new Map(),runs=new Map(),c=new T.Color(),d=new T.Object3D();
  let points=null,prints=null,used=0,placed=0;
  const mat=new T.PointsMaterial({size:.42,sizeAttenuation:true,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  function ensurePoints(){
    if(points)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(POINTS*3),3));
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(POINTS*3),3));g.setDrawRange(0,0);
    points=new T.Points(g,mat);points.frustumCulled=false;parent.add(points);
  }
  const paint=(attr,i,hex)=>{c.set(hex);attr.setXYZ(i,c.r,c.g,c.b);};
  function ensurePrints(){
    if(prints)return;
    prints=new T.InstancedMesh(new T.PlaneGeometry(.17,.21),new T.MeshBasicMaterial({map:paw,transparent:true,depthWrite:false,opacity:.5,toneMapped:false}),MAX);
    prints.count=0;prints.frustumCulled=false;parent.add(prints);
  }
  return {
    add(id,x,y,z){
      if(spots.has(id)||spots.size>=POINTS)return;
      ensurePoints();
      const i=spots.size,g=points.geometry;
      g.attributes.position.setXYZ(i,x,y,z);paint(g.attributes.color,i,AMBER);
      spots.set(id,i);g.setDrawRange(0,spots.size);
      g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
    },
    trail(id,pts,y=.058){
      ensurePrints();
      const first=placed,n=Math.min(pts.length,MAX-placed);
      for(let i=0;i<n;i++){
        const [x,z]=pts[i],[nx,nz]=i<pts.length-1?pts[i+1]:pts[i],[px,pz]=i?pts[i-1]:pts[i];
        let dx=nx-px,dz=nz-pz;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
        const side=i%2?-.085:.085;
        d.position.set(x-dz*side,y,z+dx*side);d.rotation.set(-Math.PI/2,Math.atan2(-dx,-dz),0,'YXZ');d.scale.set(1,1,1);d.updateMatrix();
        prints.setMatrixAt(first+i,d.matrix);prints.setColorAt(first+i,c.set(ICE));
      }
      placed+=n;prints.count=placed;runs.set(id,[first,n]);
      prints.instanceMatrix.needsUpdate=true;if(prints.instanceColor)prints.instanceColor.needsUpdate=true;
    },
    found(id){
      if(spots.has(id)){const g=points.geometry;paint(g.attributes.color,spots.get(id),MINT);g.attributes.color.needsUpdate=true;}
      if(runs.has(id)){
        const [first,n]=runs.get(id);
        for(let i=0;i<n;i++)prints.setColorAt(first+i,c.set(ICE_FOUND));
        prints.instanceColor.needsUpdate=true;
      }
    },
    draw(t){mat.opacity=still()?.8:.58+.22*Math.sin(t*1.7);}
  };
}
