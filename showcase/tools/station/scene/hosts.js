import * as T from 'three';
import {plush} from './host-kit.js';
import {QUALITY} from './host-parts.js';
import {stars} from './host-stars.js';
import {wingCast,wings} from './host-wings.js';
import {shopCast,shops} from './host-shops.js';
import {globalXZ,lane} from './street-map.js';
import * as S from './surface.js';

export const cast={
  street:['Mookie','Cat',0x25233a,0x267491],
  atrium:['Reynard','Fox',0xf57029,0x782044],
  ...wingCast,...shopCast
};
const {PI,atan2,hypot,sin,cos}=Math,clamp=T.MathUtils.clamp;
const design=id=>wingCast[id]?wings:shopCast[id]?shops:stars;

// Small in-world markers use depth testing. A host behind a wall should
// never leave a name floating over a different room.
function nameplate(name,accent){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const g=canvas.getContext('2d'),hsl={};
  // Lift the accent so it holds contrast on the navy pill.
  const c=new T.Color(accent);c.getHSL(hsl,T.SRGBColorSpace);
  const ink='#'+c.setHSL(hsl.h,Math.min(1,hsl.s*1.05),Math.max(hsl.l,.64),T.SRGBColorSpace).getHexString();
  g.font='800 74px system-ui, sans-serif';
  const text=Math.min(352,g.measureText(name).width),w=text+112,left=256-w/2;
  const fill=g.createLinearGradient(0,6,0,98);fill.addColorStop(0,'#1b2656');fill.addColorStop(1,'#070b20');
  g.shadowColor=ink+'b0';g.shadowBlur=14;g.fillStyle=fill;
  g.beginPath();g.roundRect(left,6,w,92,46);g.fill();
  g.shadowColor='rgba(0,0,0,0)';g.shadowBlur=0;
  g.lineWidth=4;g.strokeStyle=ink;g.stroke();
  const gloss=g.createLinearGradient(0,11,0,55);gloss.addColorStop(0,'rgba(255,255,255,.30)');gloss.addColorStop(1,'rgba(255,255,255,0)');
  g.lineWidth=2;g.strokeStyle=gloss;g.beginPath();g.roundRect(left+5,11,w-10,82,41);g.stroke();
  // Pointer toward the host.
  g.fillStyle='#070b20';g.lineWidth=4;g.strokeStyle=ink;
  g.beginPath();g.moveTo(242,96);g.lineTo(256,121);g.lineTo(270,96);g.closePath();g.fill();
  g.beginPath();g.moveTo(242,98);g.lineTo(256,121);g.lineTo(270,98);g.stroke();
  g.fillStyle='rgba(255,255,255,.07)';g.beginPath();g.arc(left+48,48,31,0,Math.PI*2);g.fill();
  g.fillStyle=ink;
  for(const [x,y,r] of [[47,60,16],[27,41,7],[43,29,8],[60,31,7.5],[70,45,6.5]]){
    g.beginPath();g.arc(left+x,y,r,0,Math.PI*2);g.fill();
  }
  g.textBaseline='middle';g.lineJoin='round';g.lineWidth=9;g.strokeStyle='rgba(4,7,22,.92)';
  g.strokeText(name,left+85,52,352);
  g.fillStyle='#fffbec';g.fillText(name,left+85,52,352);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
  sprite.center.set(.5,0);sprite.name='nameplate';return sprite;
}

// Soft contact shadow: a 72-triangle disc (24-segment fan, two rings) with a
// vertex alpha that falls off to the rim. The caller sets scale and position.
export function contact(){
  const seg=24,pos=[0,0,0],col=[.04,.03,.11,.62],index=[];
  for(const [r,a] of [[.45,.38],[1,0]])for(let i=0;i<seg;i++){
    const t=i*Math.PI*2/seg;
    pos.push(Math.cos(t)*r,Math.sin(t)*r,0);col.push(.04,.03,.11,a);
  }
  for(let i=0;i<seg;i++){
    const a=1+i,b=1+(i+1)%seg,c=1+seg+i,d=1+seg+(i+1)%seg;
    index.push(0,a,b,a,c,b,b,c,d);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(col,4));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x0a081c,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.rotation.x=-PI/2;mesh.name='shadow';return mesh;
}

export {nameplate};

// Each character stands on a soft contact shadow. Placement
// stays outside the central path through each door and both lift landings.
export function greeter(id,accent){
  const {root,tick,lod}=plush(id,cast[id],design(id));
  const badge=nameplate(cast[id][0],accent);
  const bounds=new T.Box3().setFromObject(root);
  badge.position.set(0,bounds.max.y+.05,0);root.add(badge);
  const box=new T.Box3();
  for(const n of ['feet','tail']){const o=root.getObjectByName(n);if(o)box.expandByObject(o)}
  if(box.isEmpty())box.copy(bounds);
  const base=contact();
  base.scale.set(Math.min(.95,(box.max.x-box.min.x)/2+.27),Math.min(.78,(box.max.z-box.min.z)/2+.24),1);
  base.position.set((box.min.x+box.max.x)/2+.05,.006,(box.min.z+box.max.z)/2-.025);
  root.add(base);
  return {root,tick,badge,lod};
}

function doorstep(b){
  // Consult the actual interior furniture and cabinet footprints so neither
  // a second machine nor a themed furnishing shares the host's position.
  const clear=(u,v)=>!b.solids.some(([x,z,w,d])=>Math.abs(x-u)<w+.31&&Math.abs(z-v)<d+.31);
  for(const v of [-1.52,-2.04,-2.57,-3.12,-3.68,-4.34,-5.1,-5.74]){
    for(const u of [1.32,1.65,-1.32,-1.65,2.08,-2.08]){
      if(clear(u,v))return [u,v];
    }
  }
  return [1.3,-1.22];
}

export function hosts(parent,plots){
  const group=new T.Group();group.name='street';parent.add(group);
  const list=[];
  function post(id,x,y,z,facing,scale,accent){
    const item={id,x,y,z,facing,scale,accent};
    list.push(item);
  }
  post('street',-1.05,.065,-34.46,.23,1.05,'#6df9e0');
  post('atrium',1.05,.05,13.48,-.23,1.09,'#ffcb63');
  post('orrery',1.32,.075,36.9,PI+.3,1,'#ffe67c');
  post('gardens',21.9,.075,44.8,-PI*.5+.31,1,'#75ffc4');
  post('club',-21.9,.075,47.26,PI*.5+.31,1,'#ff9dcd');
  post('reef',-1.2,.075,66.85,PI-.3,1,'#85dfff');
  post('skybridge',-8,10.04,lane-16-.93,PI*.39,.68,'#e3a4ff');
  for(const b of plots){
    const [u,v]=doorstep(b),[x,z]=globalXZ(b,u,v);
    post(b.id,x,.087,z,b.yaw-Math.sign(u)*.61,b.shop?.78:.94,'#'+b.accent.toString(16).padStart(6,'0'));
  }
  const nearBy=new T.Sphere(new T.Vector3(),1.78);
  function draw(t,camera,frustum){
    const eye=camera.position;
    for(const host of list){
      const {id,x,y,z,scale,facing,accent}=host;
      const dx=eye.x-x,dz=eye.z-z,d=hypot(dx,dz);
      nearBy.center.set(x,y+scale,z);
      const show=d<19&&Math.abs(eye.y-y)<6&&frustum.intersectsSphere(nearBy);
      if(!show){if(host.actor)host.actor.root.visible=false;continue}
      if(!host.actor){
        const actor=host.actor=greeter(id,accent);
        actor.root.position.set(x,y,z);actor.root.scale.setScalar(scale);
        group.add(actor.root);S.settle(actor.root);
      }
      const {root,tick,badge}=host.actor;
      root.visible=true;
      const r=d/scale;host.far=host.far?r>QUALITY.lodNear:r>QUALITY.lodFar;host.actor.lod(host.far);
      const a=atan2(dx,dz)-facing,angle=atan2(sin(a),cos(a));
      const close=clamp((6.8-d)/2.9,0,1),look=clamp(angle,-1.23,1.23)*close;
      root.rotation.y=facing+look*.61;
      tick(t,look*.39,clamp(atan2(eye.y-y-1.28*scale,d),-.21,.2)*close,close,host.far);
      badge.visible=d<8.2&&Math.abs(eye.y-y)<3.7;
      if(badge.visible){
        const w=clamp(d*.37,1.17,2.05)/scale;
        badge.scale.set(w,w*.25,1);badge.material.opacity=clamp((8.2-d)*.77,0,1);
      }
    }
  }
  function clear(x,z,above){
    for(const a of list){
      if(above!==(a.id==='skybridge'))continue;
      const dx=x-a.x,dz=z-a.z;
      if(dx*dx+dz*dz<(.5*a.scale+.26)**2)return false;
    }
    return true;
  }
  return {draw,clear};
}
