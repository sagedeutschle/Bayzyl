import * as T from 'three';
import {plush} from './host-kit.js';
import {stars} from './host-stars.js';
import {wingCast,wings} from './host-wings.js';
import {shopCast,shops} from './host-shops.js';
import {globalXZ,lane} from './street-map.js';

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
  const g=canvas.getContext('2d');
  g.font='800 76px system-ui, sans-serif';
  const text=Math.min(368,g.measureText(name).width),w=text+114,left=256-w/2;
  g.fillStyle='#0a1029';g.strokeStyle=accent;g.lineWidth=5;
  g.beginPath();g.roundRect(left,8,w,112,55);g.fill();g.stroke();
  g.fillStyle=accent;
  for(const [x,y,r] of [[47,74,16],[27,55,7],[43,43,8],[60,45,7.5],[70,59,6.5]]){
    g.beginPath();g.arc(left+x,y,r,0,Math.PI*2);g.fill();
  }
  g.fillStyle='#fffbec';g.textBaseline='middle';g.fillText(name,left+85,64,368);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  sprite.name='nameplate';return sprite;
}

// Each character uses a small floor disc as a contact shadow. Placement
// stays outside the central path through each door and both lift landings.
export function greeter(id,accent){
  const {root,tick}=plush(id,cast[id],design(id));
  const badge=nameplate(cast[id][0],accent);
  const bounds=new T.Box3().setFromObject(root);
  badge.position.set(0,bounds.max.y+.26,0);root.add(badge);
  const base=new T.Mesh(new T.CircleGeometry(.49,32),
    new T.MeshBasicMaterial({color:0x0c0b21,transparent:true,opacity:.52,depthWrite:false}));
  base.rotation.x=-PI/2;base.position.y=.006;root.add(base);
  return {root,tick,badge};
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
        group.add(actor.root);
      }
      const {root,tick,badge}=host.actor;
      root.visible=true;
      const a=atan2(dx,dz)-facing,angle=atan2(sin(a),cos(a));
      const close=clamp((6.8-d)/2.9,0,1),look=clamp(angle,-1.23,1.23)*close;
      root.rotation.y=facing+look*.61;
      tick(t,look*.39,clamp(atan2(eye.y-y-1.28*scale,d),-.21,.2)*close,close);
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
