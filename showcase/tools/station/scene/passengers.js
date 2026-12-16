import * as T from 'three';
import {markets} from './districts.js';
import {clubBar} from './club.js';
import {orreryBusker} from './promenade.js';
import {revelers} from './revelers.js';
import {patrol} from './figure-kit.js';

const {PI:pi,sin,cos}=Math;
// Build side piers on the water, following the existing lotus-pattern path.
function piers(room){
  const box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,20);
  const brass=new T.MeshStandardMaterial({metalness:.31,roughness:.52});
  const frame=new T.Object3D(),tint=new T.Color(),groups=new Map();
  function part(geo,color,x,y,z,w,h,d,yaw=0){
    if(!groups.has(geo))groups.set(geo,[]);
    frame.position.set(x,y,z);frame.scale.set(w,h,d);frame.rotation.y=yaw;frame.updateMatrix();
    groups.get(geo).push([frame.matrix.clone(),color]);
  }
  for(const s of [-1,1]){
    part(box,0x102334,s*5.65,.075,5.15,7.6,.21,6.27);
    for(let j=0;j<19;j++){
      part(box,j%2?0x34777a:0x245962,s*(2.12+j*.392),.213,5.15,.377,.062,6.1);
    }
    for(const z of [2.05,8.25]){
      part(box,0xe7a14b,s*5.7,.228,z,7.56,.12,.081);
      for(let i=0;i<6;i++){
        const x=(2.36+1.33*i)*s;
        part(cylinder,0xb47535,x,.35,z,.077,.95,.077);
        part(cylinder,0xffd47e,x,.75,z,.103,.117,.103);
      }
      part(box,0xdba567,s*5.68,.765,z,6.74,.065,.08);
    }
  }
  for(const [geo,parts] of groups){
    const mesh=new T.InstancedMesh(geo,brass,parts.length);
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.set(c));});
    room.add(mesh);
  }
}

export function passengers(room,id){
  if(id==='gardens')piers(room);
  const y=({gardens:.25,orrery:.024,atrium:.01,club:.062,reef:.024})[id];
  // Groups share the articulated guests used upstairs in the original atrium.
  const wardrobe={gardens:12,orrery:38,atrium:72,club:22,reef:51}[id];
  return revelers(room,{wardrobe,venue:id,populate(stand,walk){
    for(const [j,s] of markets[id].entries()){
      const offset=(j%2?1:-1)*1.37,distance=id==='club'?2.04:2.26;
      const x=s.x+sin(s.yaw)*distance+cos(s.yaw)*offset;
      const z=s.z+cos(s.yaw)*distance-sin(s.yaw)*offset;
      stand(x,y,z,s.yaw+pi+.34*offset);
    }
    if(id==='club'){
      for(const s of [-1,1]){
        // The aisle-side jukebox sits at club-local lx -2.45, lz 7.5. The s<0 walker
        // starts past its padded rect (lz 6.77 to 8.23) so it never brushes it.
        if(s>0)walk(1.98,y,4,0,1,6.1);else walk(-1.98,y,10.2,0,-1,3.7);
        for(const j of [-1,1]){
          const dance={partner:j,sample:t=>{const beat=2.6*t+s,a=.65*t+s+.118*sin(beat);
            return {x:s*1.48+j*.437*sin(a),z:-1.74+.29*s+j*.437*cos(a),y,yaw:a+(j>0?pi:0),beat};
          }};
          stand(0,y,0,0,null,dance);
        }
      }
    }
    // The tray vendor patrols the lane at lx +.9 between the four booths.
    if(id==='club')stand(0,y,0,0,null,patrol([[.9,2.6],[.9,5.9],[.9,9.1],[.9,12.4]],[0,1,2,3,2,1],{dwell:2.6,speed:.7,y}),0,'vendor');
    // The barkeep stands behind the new jazz-club bar when it exists.
    if(id==='club'&&clubBar){
      // Published interface: use the explicit stand point, else step back from the counter face.
      const [sx,sz]=clubBar.stand??[clubBar.x-sin(clubBar.yaw)*.55,clubBar.z-cos(clubBar.yaw)*.55];
      stand(sx,.02,sz,clubBar.yaw,null,null,0,'barkeep');
    }
    if(id==='gardens'){
      walk(-1.35,.296,9,0,1,7.5);walk(1.06,.303,-.45,0,-1,7.3);
      stand(-1.36,.334,-5.37,pi);stand(.97,.334,-5.87,pi-.71);
      stand(3.34,.256,3.67,pi*.5,null,null,0,'camera');
    }
    if(id==='orrery'){
      for(const s of [-1,1]){
        walk(s*2.97,y,4.395*s,0,s,14);
        walk(5.87*s,y,1.57*s,s,0,10.42);
        walk(7.4*s,y,-5.56*s,.707,.707,5.6);
        // The s<0 pair steps along the arc, 1.4 m clear of the orrery lever at (-4.0,6.4).
        const [mx,mz]=s<0?[-1.02,-1.25]:[0,0];
        for(const j of [-1,1]){
          stand(4.88*s+j*.54+mx,y,-6.15*s+.38*j+mz,1.04-j*pi/2+pi/2);
          stand(3.74*s+j*.17,y,9.01*s+.56*j,j>0?pi:0);
        }
      }
      // Added last, so no other orrery figure changes its wardrobe or droid index.
      const pocket=orreryBusker??{x:6.9,z:4.6,yaw:-pi/2+.4};
      stand(pocket.x,y,pocket.z,pocket.yaw,null,null,0,'busker');
    }
    if(id==='reef'){
      for(const s of [-1,1]){
        walk(4.66*s,y,1+s*.62,0,s,s<0?9.2:12.42);
        walk(s*1.36,y,10+s,0,-s,6.25);
        stand(s*2.79,y,-6.83,pi-s*.48);
        stand(s*3.71,y,-6.93,pi-s*.29);
        stand(s*7.12,y,-4.08,s*2.37,null,null,0,'camera');
      }
    }
    if(id==='atrium'){
      for(const s of [-1,1]){
        walk(5.35*s,y,21.84,0,s,7.33);
        walk(3.9*s,y,27.53,s,0,6.66);
        stand(s*7.5,y,24.33,-s*1.4);
      }
    }
  }});
}
