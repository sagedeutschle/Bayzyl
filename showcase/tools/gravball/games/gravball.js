import * as T from 'three';
import {initial,step,kickoff,forward,normal,R} from './match.js';
import {pickups} from './boost.js';
import {createCar} from './vehicle.js';
import {buildField} from './field.js';
import {buildArena} from './arena.js';
import {stadiumScene} from './lights.js';
import {chaseRig} from './chase.js';
export {initial,step,kickoff};
const V=T.Vector3,pi=Math.PI,Y=new V(0,1,0),colors=[0x42f5db,0xff557f],gold=0xffc467;
function material(color,opacity=1){
  return new T.MeshBasicMaterial({color,toneMapped:false,opacity,transparent:opacity<1,depthWrite:opacity===1});
}
function ring(scene,c,r,w,opacity=.92){
  const mesh=new T.Mesh(new T.RingGeometry(r-w,r,56).rotateX(-pi/2),material(c,opacity));
  scene.add(mesh);return mesh;
}
function glowMaterial(color,opacity=.6){
  const n=64,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const d=(((i%n)-31.5)**2+(Math.floor(i/n)-31.5)**2)/1024;
    bytes.set([255,255,255,Math.round(255*Math.max(0,1-d)**3)],i*4);
  }
  const map=new T.DataTexture(bytes,n,n);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,toneMapped:false});
}
function shadow(scene){
  const obj=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),glowMaterial(0x000814,.92));
  obj.renderOrder=-2;scene.add(obj);return obj;
}
function makeBall(scene){
  const ball=new T.Group();
  scene.add(ball);
  // Ceramic facets sit slightly above an illuminated triangular cage.
  const light=new T.Mesh(new T.IcosahedronGeometry(R*.952,2),material(0xffaf24));ball.add(light);
  const raw=new T.IcosahedronGeometry(R,1),src=raw.attributes.position,points=[],tints=[];
  for(let k=0;k<src.count;k+=3){
    const corners=[0,1,2].map(j=>new V().fromBufferAttribute(src,k+j));
    const mid=corners.reduce((a,b)=>a.add(b),new V()).multiplyScalar(1/3);
    const badge=(Math.floor(k/3)%4)===3;
    for(const p of corners){
      const v=p.clone().lerp(mid,.118).normalize().multiplyScalar(R);
      points.push(v.x,v.y,v.z);
      const c=new T.Color(badge?0x243454:0xffebbd);tints.push(c.r,c.g,c.b);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));geo.computeVertexNormals();
  const shell=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.33,metalness:.23,emissive:0x311706}));
  ball.add(shell);
  const halo=new T.Mesh(new T.PlaneGeometry(7,7),glowMaterial(0xffb528,.28));
  halo.material.blending=T.AdditiveBlending;
  const sheen=new T.PointLight(0xffbd52,18,7);scene.add(sheen,halo);
  const ground=shadow(scene),locator=ring(scene,gold,1.86,.091,.86);
  const streak=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material(gold,.62),18);
  streak.frustumCulled=false;streak.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(streak);
  const tmp=new T.Object3D();
  return (s,cam)=>{
    const b=s.ball;
    ball.position.set(b.x,b.y,b.z);ball.quaternion.set(b.qx,b.qy,b.qz,b.qw);
    halo.position.copy(ball.position);halo.quaternion.copy(cam.quaternion);
    sheen.position.copy(ball.position);
    const z=Math.abs(b.z)>78?Math.sign(b.z)*Math.min(79.6,Math.abs(b.z)):b.z;
    ground.position.set(b.x,.037,z);ground.scale.setScalar(5.2+.16*b.y);
    ground.material.opacity=.98/(1+b.y*.055);
    locator.position.set(b.x,.051,z);locator.scale.setScalar(1+.026*b.y);
    const v=Math.hypot(b.vx,b.vy,b.vz);
    streak.count=v>11&&!s.pause?Math.min(12,s.trail.length):0;
    streak.material.color.set(s.lastTouch<0?gold:colors[s.lastTouch%2]);
    for(let i=0;i<streak.count;i++){
      tmp.position.fromArray(s.trail[i]);tmp.scale.setScalar(Math.pow(1-i/streak.count,1.34)*.38);
      tmp.updateMatrix();streak.setMatrixAt(i,tmp.matrix);
    }
    streak.instanceMatrix.needsUpdate=true;
  };
}
function effects(scene){
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),material(0xffffff),320);
  sparks.frustumCulled=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(sparks);
  const ripple=ring(scene,0xffffff,1,.125);
  const hoop=new T.Mesh(new T.TorusGeometry(1,.02,5,56),material(0xfff2db,.9));
  const flare=new T.PointLight(0xffffff,0,22);scene.add(hoop,flare);
  const t=new T.Object3D(),color=new T.Color();
  return s=>{
    let n=0;ripple.visible=false;hoop.visible=false;flare.intensity=0;
    for(const e of s.effects){
      const goal=e.type==='score',jump=e.type==='jump'||e.type==='land',age=(s.t-e.at)/(goal?89:jump?24:30);
      if(age>=1)continue;
      const base=colors[e.team]||gold;
      if(goal){
        hoop.visible=true;hoop.position.set(e.x,e.y,e.z+(e.z>0?-1.9:1.9));
        hoop.scale.setScalar(.5+age*16);hoop.material.color.set(base);hoop.material.opacity=1-age;
        flare.position.copy(hoop.position);flare.intensity=440*(1-age)**3;flare.color.set(base);
      }
      if(jump||goal){
        ripple.visible=true;ripple.material.color.set(base);ripple.material.opacity=1-age;
        ripple.scale.setScalar(.67+age*(goal?26:3));ripple.position.set(e.x,Math.max(.08,e.y+.055),e.z);
      }
      for(let j=0;j<(goal?208:jump?10:19)&&n<320;j++){
        const a=j*2.399963+e.at*.4,k=age*(goal?26:4)*(.4+.6*Math.abs(Math.cos(j*717)));
        const dx=k*Math.sin(a),dz=goal?-Math.sign(e.z)*k*(.45+.55*Math.sin(j)*Math.sin(j)):k*Math.cos(a);
        const dy=goal?k*Math.cos(a)*.78+k*.45-5*age*age:k*Math.cos(j*31);
        t.position.set(e.x+dx,Math.abs(e.y+dy),e.z+dz);
        t.rotation.set(age*8+j,a,age*9);
        t.scale.set(.47,1.71,.38).multiplyScalar((1-age)*(goal?.41:.102));t.updateMatrix();
        sparks.setMatrixAt(n,t.matrix);sparks.setColorAt(n++,color.set(j%3?base:j%2?0xfffff0:gold));
      }
    }
    sparks.count=n;sparks.instanceMatrix.needsUpdate=true;if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
  };
}
function buildDriver(scene,i){
  const car=createCar({detail:false,team:colors[i%2],paint:colors[i%2]});
  const marker=ring(scene,colors[i%2],2.34,.076,.684),contact=shadow(scene);
  const deck=new T.Matrix4();
  const decal=car.group.children.find(o=>o.isMesh&&o.material.transparent&&o.geometry.type==='PlaneGeometry');
  // A small team pennant stays legible when a car is across the pitch.
  const tag=new T.Mesh(new T.ConeGeometry(.53,.68,4).rotateZ(pi),material(colors[i%2]));
  scene.add(car.group,tag);
  return {car,tag,draw(p,visible,t){
    car.group.visible=visible;contact.visible=visible&&(!p.ground||p.y>.16);marker.visible=visible&&p.ground;
    if(!visible){tag.visible=false;return}
    const f=forward(p),n=normal(p),right=new V().crossVectors(f,n).normalize();
    deck.makeBasis(right,n,f.negate());
    car.group.position.set(p.x,p.y+.025,p.z);
    car.group.quaternion.setFromRotationMatrix(deck);
    car.pose({distance:p.travel,steer:-p.steer*.38,boost:p.boost,brake:p.brake,
      lean:-p.steer*.046*Math.min(1,Math.abs(p.speed)/8),time:t});
    if(decal)decal.visible=p.ground;
    contact.position.set(p.x,.044,p.z);contact.scale.set(4.75+p.y*.2,1,6.05+p.y*.2);
    contact.material.opacity=.95/(1+p.y*.17);contact.rotation.y=-p.yaw;
    marker.position.set(p.x,p.y,p.z).addScaledVector(n,.060);marker.quaternion.copy(car.group.quaternion);
  }};
}
export function createView(){
  const scene=stadiumScene(),field=buildField(scene),upper=buildArena(scene),orb=makeBall(scene),charge=pickups(scene),vfx=effects(scene);
  const cars=[buildDriver(scene,0),buildDriver(scene,1)],cams=Array.from({length:6},()=>chaseRig());
  let local=0,paint=colors[0],quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function setPaint(c){
    paint=c;
    // Reserve the standard lagoon finish for the mint team in team play.
    // Keep an explicitly different garage livery across both sports.
    const driver=local%2&&paint===0x00afa0?0xed3767:paint;
    cars.forEach((o,i)=>o.car.setPaint(local===i?driver:colors[i%2]));
  }
  function resize(w,h){for(const c of cams)c.resize(w,h)}
  function draw(s,i=0,ballCam=false,split=false){
    const seat=split?0:i;
    while(cars.length<s.p.length)cars.push(buildDriver(scene,cars.length));
    if(local!==seat){local=seat;setPaint(paint)}
    const cam=cams[i];
    const marker=cam.follow(s,i,ballCam,quiet);
    if(!split||i===0){
      for(let k=0;k<cars.length;k++)cars[k].draw(s.p[k],k===0||!!s.p[k]&&!s.practice,s.t/60);
      field(s);upper(s);charge(s);vfx(s);
    }
    for(let k=0;k<cars.length;k++){
      const tag=cars[k].tag,p=s.p[k];
      tag.visible=!!p&&!s.practice&&k!==i;
      if(!tag.visible)continue;
      const distance=cam.camera.position.distanceTo(cars[k].car.group.position);
      tag.visible=distance>10;
      const size=T.MathUtils.clamp(distance/43,.72,3.2);
      tag.scale.setScalar(size);tag.position.set(p.x,Math.min(31,p.y+2.44+size*.86),p.z);
    }
    orb(s,cam.camera);
    return {camera:cam.camera,marker};
  }
  return {scene,camera:cams[0].camera,draw,resize,setPaint};
}
