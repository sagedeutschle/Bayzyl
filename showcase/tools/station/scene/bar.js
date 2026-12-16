// The Fizz bar in the east lot of Arcade Row, built in world metres under the street group.
import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import * as S from './surface.js';

const {PI,sin,cos}=Math;
const col=new T.Color(),obj=new T.Object3D();

// Bake one constant colour into every vertex.
export function tint(g,hex){
  const a=new Float32Array(g.attributes.position.count*3);
  col.setHex(hex);
  for(let i=0;i<a.length;i+=3)col.toArray(a,i);
  g.setAttribute('color',new T.BufferAttribute(a,3));
  return g;
}
// Collects transformed, coloured parts and merges them into one indexed geometry.
export function kit(){
  const list=[];
  return {
    add(g,hex,x=0,y=0,z=0,ry=0,rx=0,rz=0,sx=1,sy=1,sz=1){
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(sx,sy,sz);obj.updateMatrix();
      g.applyMatrix4(obj.matrix);
      if(hex!==undefined)tint(g,hex);
      list.push(g);return g;
    },
    geometry(uv=false){
      const parts=list.map(g=>{const p=g.index?g.toNonIndexed():g;if(!uv)p.deleteAttribute('uv');return p;});
      const merged=mergeVertices(mergeGeometries(parts));
      for(const g of list)g.dispose();
      return merged;
    }
  };
}
export const triangles=root=>{
  let n=0;
  root.traverse(o=>{
    if(!o.isMesh&&!o.isInstancedMesh)return;
    const g=o.geometry,count=g.index?g.index.count:g.attributes.position.count;
    n+=count/3*(o.isInstancedMesh?o.count:1);
  });
  return n;
};
export const lathe=(pts,seg)=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),seg);
function rounded(x0,y0,x1,y1,r){
  const s=new T.Shape();
  s.moveTo(x0+r,y0);s.lineTo(x1-r,y0);s.absarc(x1-r,y0+r,r,-PI/2,0,false);
  s.lineTo(x1,y1-r);s.absarc(x1-r,y1-r,r,0,PI/2,false);
  s.lineTo(x0+r,y1);s.absarc(x0+r,y1-r,r,PI/2,PI,false);
  s.lineTo(x0,y0+r);s.absarc(x0+r,y0+r,r,PI,PI*1.5,false);
  return s;
}
function stadium(x0,x1,cy,r){
  const s=new T.Shape();
  s.moveTo(x0,cy-r);s.lineTo(x1,cy-r);s.absarc(x1,cy,r,-PI/2,PI/2,false);
  s.lineTo(x0,cy+r);s.absarc(x0,cy,r,PI/2,PI*1.5,false);
  return s;
}
// Shapes are drawn with y = -z, then laid flat so the extrusion rises from y = 0.
function slab(shape,depth,bevel,steps,seg){
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:steps,curveSegments:seg});
  g.rotateX(-PI/2);return g;
}
const lcg=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const BRASS=0xb98a45,NAVY=0x172039,IVORY=0xffedc1,LIME=0xb9e04b,WALNUT=0x3a2a22,TERRAZZO=0x1d2a4a;
const CITRUS=0xc4f06a,AMBER=0xffa338,BERRY=0xff6f9e,CREAM=0xfff0c8,AQUA=0x6fd6e0;

// Atlas regions in canvas pixels (x,y,w,h from the top left).
const SIGN=[0,0,512,128],CLOCK=[0,128,256,256],NICHE=[256,128,128,256],ATLAS=512;
function quad(g,[rx,ry,rw,rh]){
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(rx+uv.getX(i)*rw)/ATLAS,1-(ry+(1-uv.getY(i))*rh)/ATLAS);
  }
  return g;
}

export function bar(group){
  const root=new T.Group();root.name='fizz-bar';group.add(root);
  const rand=lcg(31);
  const M1=S.family(new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.25}),'arch',{finish:false});
  const M2=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const M7=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const lit=kit(),flat=kit(),leaf=kit(),face=kit();

  // 1. Checker floor and brass border.
  for(let i=0;i<14;i++)for(let j=0;j<15;j++){
    const g=new T.PlaneGeometry(.6,.6);g.rotateX(-PI/2);
    lit.add(g,(i+j)%2?0xe0d6bd:0x141b33,8.8+.3+i*.6,.04,-96.85+.3+j*.6);
  }
  for(const [x,z,w,d] of [[13,-96.85,8.4,.05],[13,-87.85,8.4,.05],[8.8,-92.35,.05,9],[17.2,-92.35,.05,9]])
    lit.add(new T.BoxGeometry(w,.05,d),BRASS,x,.05,z);

  // 2. Keeper platform.
  lit.add(slab(rounded(10.3,91.6,15.7,94.0,.12),.185,.015,1,3),WALNUT);
  lit.add(new T.BoxGeometry(5.42,.04,.03),BRASS,13,.08,-91.58);

  // 3. Counter, slab, flutes, inlay and kick band.
  lit.add(slab(stadium(10.5,15.5,91.0,.6),.88,0,0,6),NAVY);
  const top=slab(stadium(10.5,15.5,91.0,.66),.02,.02,1,8);top.translate(0,.9,0);
  lit.add(top,TERRAZZO);
  for(let i=0;i<38;i++){
    const g=new T.CylinderGeometry(.065,.065,.72,6,1,true,-PI/2,PI);
    lit.add(g,scale(0x2f4470,.94+rand()*.12),10.57+i*.13,.4,-90.4);
  }
  flat.add(new T.BoxGeometry(5,.012,.01),0xc4f06a,13,.74,-90.385);
  lit.add(new T.BoxGeometry(5.2,.07,.03),BRASS,13,.07,-90.39);

  // 4. Stools and the foot rail.
  for(const x of [11.1,12.3,13.7,14.9]){
    lit.add(lathe([[0,.56],[.24,.56],[.255,.6],[.24,.64],[.17,.665],[0,.67]],14),LIME,x,0,-89.8);
    lit.add(new T.CylinderGeometry(.03,.03,.5,8),BRASS,x,.31,-89.8);
    lit.add(new T.CylinderGeometry(.2,.22,.03,12),BRASS,x,.015,-89.8);
    lit.add(new T.TorusGeometry(.15,.012,5,12).rotateX(PI/2),BRASS,x,.26,-89.8);
  }
  const rail=new T.CylinderGeometry(.028,.028,5.1,12);rail.rotateZ(PI/2);
  lit.add(rail,BRASS,13,.22,-90.22);
  for(const x of [10.45,15.55])lit.add(new T.SphereGeometry(.028,8,6),BRASS,x,.22,-90.22);

  // 6. Back-bar: cabinet, arched frame, shelves, jars and canisters.
  const cab=slab(rounded(10.3,93.95,15.7,94.65,.06),.84,.02,1,2);cab.translate(0,.2,0);
  lit.add(cab,NAVY);
  lit.add(new T.BoxGeometry(5.4,.04,.72),TERRAZZO,13,1.06,-94.3);
  const outer=rounded(-2.7,0,2.7,2.45,.05);
  for(const cx of [-1.6,0,1.6]){
    const h=new T.Path();
    h.moveTo(cx-.7,.1);h.lineTo(cx+.7,.1);h.lineTo(cx+.7,1.4);h.absarc(cx,1.4,.7,0,PI,false);h.lineTo(cx-.7,.1);
    outer.holes.push(h);
  }
  const frame=new T.ExtrudeGeometry(outer,{depth:.12,bevelEnabled:true,bevelThickness:.015,bevelSize:.015,bevelSegments:1,curveSegments:6});
  lit.add(frame,NAVY,13,1.08,-94.3);
  for(const cx of [11.4,14.6])for(const y of [1.62,2.1,2.58])
    lit.add(new T.BoxGeometry(1.3,.02,.26),BRASS,cx,y,-94.32);
  lit.add(new T.BoxGeometry(1.3,.02,.26),BRASS,13,2.75,-94.32);

  const shell=lathe([[0,0],[.07,0],[.075,.02],[.075,.22],[.072,.23],[0,.23]],10);
  const fill=lathe([[0,.012],[.065,.012],[.067,.19],[.065,.21],[0,.21]],10);
  const spots=[];
  for(const cx of [11.4,14.6])for(const y of [1.63,2.11,2.59])for(const k of [-1,0,1])
    spots.push([cx+k*.4,y,.7+rand()*.55]);
  for(const k of [-1,0,1])spots.push([13+k*.4,2.76,1.25]);
  const GLASS=new T.MeshStandardMaterial({transparent:true,opacity:.24,roughness:.1,depthWrite:false});
  const jars=new T.InstancedMesh(shell,GLASS,spots.length),stuff=new T.InstancedMesh(fill,new T.MeshBasicMaterial({toneMapped:false}),spots.length);
  const flavours=[CITRUS,AMBER,BERRY,CREAM,AQUA];
  spots.forEach(([x,y,sy],i)=>{
    obj.position.set(x,y,-94.32);obj.rotation.set(0,0,0);obj.scale.set(1.2,sy,1.2);obj.updateMatrix();
    jars.setMatrixAt(i,obj.matrix);stuff.setMatrixAt(i,obj.matrix);
    stuff.setColorAt(i,col.setHex(flavours[i%5]));
    lit.add(new T.CylinderGeometry(.1,.1,.03,8),0xe0b04e,x,y+.245*sy,-94.32);
  });
  jars.name='jars';stuff.name='jar-contents';
  jars.renderOrder=2;

  // Atlas: sign, clock face, niche glow.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=ATLAS;
  const g=canvas.getContext('2d');
  const paintSign=()=>{
    g.clearRect(0,0,512,128);
    g.fillStyle='#090e1c';g.fillRect(0,0,512,128);g.fillStyle='#c5f26b';
    g.fillRect(0,3,512,3);g.fillRect(0,122,512,3);
    g.textAlign='center';g.textBaseline='middle';g.font='800 99px Barlow, sans-serif';
    g.shadowColor='#c5f26b';g.shadowBlur=14;g.fillStyle='#fff3d7';g.fillText('FIZZ BAR',256,62,458);g.shadowBlur=0;
  };
  paintSign();
  g.save();g.translate(0,128);
  g.fillStyle='#0c1426';g.beginPath();g.arc(128,128,124,0,PI*2);g.fill();
  g.strokeStyle='#c9a24a';g.lineWidth=10;g.stroke();
  g.fillStyle='#fff3d7';
  for(let i=0;i<12;i++){const a=i*PI/6;g.fillRect(128+sin(a)*96-3,128-cos(a)*96-8,6,i%3?10:18);}
  g.strokeStyle='#fff3d7';g.lineCap='round';g.lineWidth=7;
  g.beginPath();g.moveTo(128,128);g.lineTo(128+sin(-1.05)*60,128-cos(-1.05)*60);g.stroke();
  g.lineWidth=5;g.beginPath();g.moveTo(128,128);g.lineTo(128+sin(.35)*84,128-cos(.35)*84);g.stroke();
  g.restore();
  g.save();g.translate(256,128);
  const sky=g.createLinearGradient(0,0,0,256);sky.addColorStop(0,'#1f6f6a');sky.addColorStop(1,'#0d2a3a');
  g.fillStyle=sky;g.fillRect(0,0,128,256);
  for(let i=0;i<14;i++){
    g.fillStyle='rgba(255,240,200,.18)';g.beginPath();g.arc(rand()*128,rand()*256,5+rand()*9,0,PI*2);g.fill();
  }
  g.restore();
  const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  document.fonts?.load('800 99px Barlow').then(()=>{paintSign();atlas.needsUpdate=true;},()=>{});
  const M3=new T.MeshBasicMaterial({map:atlas,transparent:true,alphaTest:.02,toneMapped:false});
  for(const cx of [11.4,13,14.6]){
    const p=quad(new T.PlaneGeometry(1.4,2),NICHE);
    face.add(p,undefined,cx,2.18,-94.5);
  }
  const clock=new T.CircleGeometry(.38,32);quad(clock,CLOCK);face.add(clock,undefined,13,3.95,-94.3);
  lit.add(new T.TorusGeometry(.38,.025,6,24),BRASS,13,3.95,-94.3);
  // 10. Blade sign: pole, arm and two back-to-back plates.
  lit.add(new T.CylinderGeometry(.05,.06,3,10),BRASS,9.2,1.5,-93);
  lit.add(new T.BoxGeometry(.8,.05,.05),BRASS,8.8,3,-93);
  for(const side of [1,-1]){
    const p=quad(new T.PlaneGeometry(2.2,.62),SIGN);
    face.add(p,undefined,8.4,3.31,-93+.03*side,side>0?0:PI);
  }

  // 7. Canopy: a shallow barrel with striped sections and a matching underside.
  const stripes=[NAVY,IVORY,LIME],R=2.12,cy=3.87-R,sections=13,arcs=6;
  for(const inside of [false,true])for(let i=0;i<sections;i++){
    const x0=9.75+i*.5,c=stripes[i%3],pos=[],nor=[],idx=[];
    for(let j=0;j<=arcs;j++){
      const a=-PI/4+j*PI/2/arcs,z=-91+R*sin(a),y=cy+R*cos(a),n=inside?-1:1;
      for(const x of [x0,x0+.5]){pos.push(x,y,z);nor.push(0,n*cos(a),n*sin(a));}
    }
    for(let j=0;j<arcs;j++){
      const k=j*2;
      if(inside)idx.push(k,k+1,k+3,k,k+3,k+2);else idx.push(k,k+3,k+1,k,k+2,k+3);
    }
    const s=new T.BufferGeometry();
    s.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    s.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    s.setIndex(idx);
    lit.add(s,inside?scale(c,.7):c);
  }
  flat.add(new T.BoxGeometry(6.5,.04,.04),0xc4f06a,13,3.26,-89.5);
  for(const x of [9.85,16.15])lit.add(lathe([[0,0],[.08,0],[.05,.04],[.05,3.2],[.06,3.25],[0,3.25]],14),BRASS,x,0,-91.9);

  // 8. Pendants: warm globes on brass rods.
  for(const x of [10.9,11.9,14.1,15.1]){
    flat.add(new T.SphereGeometry(.15,14,10),0xffd9a0,x,2.35,-91);
    lit.add(new T.CylinderGeometry(.008,.008,1.5,5),BRASS,x,3.1,-91);
  }
  const pools=[[10.9,.955,-91,1,1,0xffb870,.5],[11.9,.955,-91,1,1,0xffb870,.5],[14.1,.955,-91,1,1,0xffb870,.5],[15.1,.955,-91,1,1,0xffb870,.5],[13,.06,-90.5,6,3,0xc5f26b,.3]];
  const dust=new T.CanvasTexture((()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const k=c.getContext('2d');
    const r=k.createRadialGradient(32,32,0,32,32,32);
    for(const [p,a] of [[0,.9],[.4,.45],[1,0]])r.addColorStop(p,'rgba(255,255,255,'+a+')');
    k.fillStyle=r;k.fillRect(0,0,64,64);return c;
  })());dust.colorSpace=T.SRGBColorSpace;
  const halo=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:dust,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}),pools.length);
  halo.name='glow';halo.renderOrder=3;
  const base=pools.map(p=>new T.Color(p[5]).multiplyScalar(p[6]));
  pools.forEach(([x,y,z,w,d],i)=>{
    obj.position.set(x,y,z);obj.rotation.set(0,0,0);obj.scale.set(w,d,1);obj.updateMatrix();halo.setMatrixAt(i,obj.matrix);
  });
  const shine=new T.Color();let lastK=-1;

  // 9. Palms in navy pots.
  for(const [x,z] of [[16.75,-88.45],[9.2,-96.25]]){
    lit.add(lathe([[0,0],[.3,0],[.34,.05],[.38,.5],[.34,.52],[.3,.45],[0,.45]],16),NAVY,x,0,z);
    lit.add(new T.CylinderGeometry(.385,.385,.05,16,1,true),BRASS,x,.38,z);
    lit.add(new T.CylinderGeometry(.04,.055,.7,6),WALNUT,x,.8,z);
    for(let f=0;f<8;f++){
      const p=new T.PlaneGeometry(.2,1.1,1,4),a=f/8*PI*2+rand()*.3,lean=.35+rand()*.35;
      const pos=p.attributes.position,tone=[];
      for(let i=0;i<pos.count;i++){
        const s=pos.getY(i)/1.1+.5,w=pos.getX(i)*(1-.6*s);
        const out=.1+1.0*s*s*lean+.1*s,up=1.1*s-.55*s*s*lean*.5;
        pos.setXYZ(i,out,up,w);
        tone.push(.12+.1*s,.4+.12*s,.28+.07*s);
      }
      p.setAttribute('color',new T.Float32BufferAttribute(tone,3));p.computeVertexNormals();
      p.deleteAttribute('uv');
      obj.position.set(x,1.05,z);obj.rotation.set(0,a,0);obj.scale.set(1,1,1);obj.updateMatrix();p.applyMatrix4(obj.matrix);
      leaf.add(p);
    }
  }

  const build=(geometry,material,name,order=0)=>{const m=new T.Mesh(geometry,material);m.name=name;m.renderOrder=order;root.add(m);return m;};
  build(lit.geometry(),M1,'fizz-lit');
  const glowMesh=build(flat.geometry(),M2,'fizz-glow');
  // The pendant globes share this batch; glow() rewrites their vertex colours.
  const bulbVerts=[],pos=glowMesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)if(Math.abs(pos.getY(i)-2.35)<.2&&Math.abs(pos.getZ(i)+91)<.2)bulbVerts.push(i);
  const cA=new T.Color(0xffd9a0),cB=new T.Color(0xffb347),bulbCol=new T.Color();
  build(face.geometry(true),M3,'fizz-face',1);
  root.add(halo,jars,stuff);
  build(leaf.geometry(),M7,'fizz-palms');

  // World-space solids as [x,z,half width,half depth], with the player padding included.
  const solids=[[13,-92.525,3.39,2.415],[11.1,-89.8,.55,.55],[12.3,-89.8,.55,.55],[13.7,-89.8,.55,.55],[14.9,-89.8,.55,.55],
    [16.75,-88.45,.67,.67],[9.2,-96.25,.67,.67],[9.2,-93,.35,.35]];
  function glow(k){
    if(k===lastK)return;
    lastK=k;
    base.forEach((c,i)=>halo.setColorAt(i,shine.copy(c).multiplyScalar(1+k)));
    halo.instanceColor.needsUpdate=true;
    bulbCol.copy(cA).lerp(cB,k);
    const ca=glowMesh.geometry.attributes.color;
    for(const i of bulbVerts)ca.setXYZ(i,bulbCol.r,bulbCol.g,bulbCol.b);
    ca.needsUpdate=true;
  }
  glow(0);
  return {root,solids,anchors:{keeper:[13,.2,-91.85],glass:[13.42,.94,-91.29],front:-90.56,queue:[13,-90.6]},glow,copy:['FIZZ BAR']};
}
function scale(hex,k){return col.setHex(hex).multiplyScalar(k).getHex();}
