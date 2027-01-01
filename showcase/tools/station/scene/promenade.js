import * as T from 'three';
import {conservatory} from './conservatory.js';
import {reef} from './reef.js';
import {club} from './club.js';
import {frames,markets} from './districts.js';
import {shops} from './arcades.js';
import {skywalk} from './skywalk.js';
import {monorail} from './monorail.js';
import {passengers} from './passengers.js';
import * as S from './surface.js';
import {baker} from './trim.js';
import {hooks,NEVER} from './hooks.js';

const {PI:pi,cos,sin}=Math, tau=2*pi;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
// Orrery tempo as a closed form. The phase is t+(g-1)*A(t), where A integrates a rate that ramps
// from the previous rate to the new one over R seconds. Before any call A(t)=0, so the phase is t.
// call() keeps the phase continuous; NEVER means the end state at once (no ramp, rate g or 1).
export function tempoCurve(g=4,R=.9){
  let st={from:0,to:0,t0:0,A0:0};
  const S=u=>u<=0?0:st.from*u+(st.to-st.from)*(u<R?u*u/(2*R):R/2+(u-R));
  const A=t=>st.A0+S(t-st.t0);
  return {
    A,g,R,
    phase:t=>t+(g-1)*A(t),
    call(t0,fast=true,snap=false){
      if(t0===NEVER){const r=fast?1:0;st={from:r,to:r,t0:0,A0:0};return;}
      const a=A(t0),cur=st.from+(st.to-st.from)*clamp((t0-st.t0)/R);
      st={from:snap?(fast?1:0):cur,to:fast?1:0,t0,A0:a};
    }
  };
}
// Host stars on the dial's star map: world positions, scaled by .09 around (0,-19).
const stars=[['street',-1.05,-34.46],['atrium',1.05,13.48],['projects',-24.68,-105.52,'#58caff'],['products',27.32,-105.52,'#da91ff'],
  ['marketing',-44.57,-65.32,'#ff548b'],['money',43.52,-62.68,'#50ffb3'],['agents',-30.32,-22.43,'#62ffe6'],['machines',27.68,-22.43,'#52ddff'],
  ['orrery',1.32,36.9],['gardens',21.9,44.8],['club',-21.9,47.26],['reef',-1.2,66.85],['skybridge',-8,-80.93,'#ffd17b'],
  ['disc',-10.12,-37.02],['isles',-10.12,-47.32],['glyph',-10.12,-57.62],['weave',-11.17,-70.38],['shift',-10.12,-83.32],['cube',-12.94,-93.62],
  ['deck',10.12,-34.38],['suit',11.72,-44.68],['coil',10.12,-54.98],['spark',10.12,-70.38],['sum',10.12,-80.68]];
const chains=[['disc','isles','glyph','weave','shift','cube'],['deck','suit','coil','spark','sum'],['street','atrium','orrery','reef']];
function starmap(g,w){
  const at=Object.fromEntries(stars.map(([id,x,z])=>[id,[w/2+x*.09*48.76,w/2+(z+19)*.09*48.76]]));
  g.clearRect(0,0,w,w);
  g.strokeStyle='rgba(233,184,114,.35)';g.lineWidth=1.5;
  for(const r of [3,6,9]){g.beginPath();g.arc(w/2,w/2,r*48.76,0,tau);g.stroke();}
  g.strokeStyle='rgba(255,237,194,.5)';g.lineWidth=2;
  for(const chain of chains){
    g.beginPath();chain.forEach((id,i)=>g[i?'lineTo':'moveTo'](...at[id]));g.stroke();
  }
  for(const [id,,,accent] of stars){
    const [x,y]=at[id],hall=accent&&id!=='skybridge',tint=accent||'#ffedc2';
    const halo=g.createRadialGradient(x,y,0,x,y,14);
    halo.addColorStop(0,tint+'aa');halo.addColorStop(1,tint+'00');
    g.fillStyle=halo;g.beginPath();g.arc(x,y,14,0,tau);g.fill();
    g.fillStyle=tint;g.beginPath();g.arc(x,y,hall?9:6,0,tau);g.fill();
    if(id==='skybridge'){g.strokeStyle=tint;g.lineWidth=2;g.beginPath();g.arc(x,y,13,0,tau);g.stroke();}
  }
}
function artwork(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function dial(g,w){
  g.translate(w/2,w/2);g.scale(w/32,w/32);
  const night=g.createRadialGradient(0,0,.2,0,0,20);
  night.addColorStop(0,'#31596e');night.addColorStop(.4,'#0d1b37');night.addColorStop(.78,'#222543');night.addColorStop(1,'#080d21');
  g.fillStyle=night;g.fillRect(-16,-16,32,32);
  for(let n=0;n<4;n++){
    g.rotate(pi/2);
    for(const x of [-5.5,-5.3,5.3,5.5]){
      g.fillStyle='#cb965b';g.fillRect(x,9,.041,7);
    }
    for(let i=0;i<11;i++){
      g.fillStyle='#929fc61a';g.fillRect(-16,10+i*.65,32,.024);
    }
  }
  for(let i=0;i<144;i++){
    g.rotate(tau/144);
    g.fillStyle=i%6?'#7389a2':'#ffdf94';
    g.fillRect(-.023,10.9,.046,i%6?.23:.72);
    if(i%3)continue;
    g.beginPath();g.moveTo(0,1.12);g.lineTo(.61,4.15);g.lineTo(0,i%12===0?10.52:7.83);
    g.lineTo(-.61,4.15);g.closePath();g.fillStyle=i%12===0?'#c7934f':'#324264';g.fill();
    g.strokeStyle='#d9b17a';g.lineWidth=.022;g.stroke();
    if(i%12===0){
      g.beginPath();g.moveTo(0,1.12);g.lineTo(-.61,4.15);g.lineTo(0,10.52);g.fillStyle='#f3d9a1';g.fill();
    }
  }
  for(const r of [1.15,1.36,2.25,4.15,7.84,8.08,10.55,10.74,11.75,12,12.1,14.75]){
    g.beginPath();g.arc(0,0,r,0,tau);g.strokeStyle='#e9b872';g.lineWidth=r%1?.035:.11;g.stroke();
  }
}
function crossing(group){
  const brass=0xc28245,lit=0xffdc91,midnight=0x091326,lapis=0x162d4b,ice=0x88ddff;
  const metal=S.family(new T.MeshStandardMaterial({metalness:.22,roughness:.4}),'hull');
  const unlit=new T.MeshBasicMaterial(),mesh=(geo,mat,x,y,z,parent=group)=>{
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;
  };
  const tile=mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({map:artwork(1536,1536,dial)}),0,.023,0);
  tile.rotation.x=-pi/2;
  const tmp=new T.Object3D(),c=new T.Color(),batches=new Map();
  const cube=new T.BoxGeometry(),pillar=new T.CylinderGeometry(1,1,1,20),bead=new T.SphereGeometry(1,8,6);
  function add(geo,color,x,y,z,w,h,d,angle=0,on=false,tilt=0){
    const k=geo.id*2+(on?1:0);
    if(!batches.has(k))batches.set(k,{geo,on,parts:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,angle,tilt,'YXZ');tmp.updateMatrix();
    batches.get(k).parts.push([tmp.matrix.clone(),color]);
  }
  const rooms=['Aquarium','Gardens','Atrium','Jazz club'];
  for(let n=0;n<4;n++){
    const a=pi*n/2,dx=sin(a),dz=cos(a),tint=[ice,0x79ffbd,lit,0xff8993][n];
    const row=(geo,col,u,y,r,w,h,d,on)=>add(geo,col,r*dx+u*dz,y,r*dz-u*dx,w,h,d,a,on);
    const panel=(...args)=>row(cube,...args);
    panel(midnight,0,19.5,15.83,32,7,.24);
    panel(lapis,0,16.7,15.46,14.32,2.21,.57);
    for(const y of [15.55,15.74,17.78,18.02,19.94])panel(y>19?brass:lit,0,y,15.08,32,.055,.14,true);
    for(const sign of [-1,1]){
      panel(midnight,sign*11.5,8,15.8,9,16,.31);
      for(let i=0;i<7;i++){
        const x=sign*(8.26+i*1.09),span=7.4+6.5*Math.sin((i+1)*pi/8);
        panel(lapis,x,7.9,15.51,.95,span,.28);
        for(const k of [-.39,.39])panel(brass,x+k,7.9,15.31,.054,span,.12);
        panel(tint,x,7.9,15.31,.051,span-.8,.14,true);
        for(const k of [-1,1])row(bead,lit,x,7.9+k*span/2,15.2,.1,.1,.1,true);
      }
      for(const x of [7.5,14.88]){
        row(pillar,brass,sign*x,9.9,14.96,.49,19.8,.49);
        for(let i=-2;i<=2;i++)panel(i%2?midnight:lit,sign*x+i*.174,8.12,14.48,.073,14.25,.08,!(i%2));
        for(const y of [.3,.78,3.15,3.38,12.72,13,15.32,15.62,18.18,19.46])
          row(pillar,y===3.38||y===13?lit:brass,sign*x,y,14.96,.68,.175,.68,true);
        row(bead,tint,sign*x,10.68,14.27,.53,.83,.53,true);
      }
      for(let k=0;k<6;k++){
        panel(k%2?lit:brass,sign*(4.7+.38*k),16.68,15.1,.16,.41+.25*k,.27,true);
      }
    }
    const map=artwork(768,144,(g,w,h)=>{
      g.fillStyle='#101628';g.fillRect(0,0,w,h);
      g.textAlign='center';g.textBaseline='middle';
      g.font='bold 92px Georgia,serif';g.fillStyle='#ffe7bc';g.shadowBlur=12;g.shadowColor='#ffb359';
      g.fillText(rooms[n].toUpperCase().split('').join(' '),w/2,h*.54,w-28);
    });
    mesh(new T.PlaneGeometry(8.6,1.59),new T.MeshBasicMaterial({map}),15.02*dx,16.67,15.02*dz).rotation.y=a+pi;
  }
  // A coffered crown surrounds a rotating armillary suspended over the dial.
  const dome=mesh(new T.SphereGeometry(22.6,44,20,0,tau,0,pi/2),new T.MeshBasicMaterial({color:0x080e26,side:T.BackSide}),0,19,0);
  dome.scale.y=.48;
  for(let i=0;i<32;i++){
    const a=tau*i/32;
    const r=15.6/Math.max(Math.abs(sin(a)),Math.abs(cos(a)));
    add(cube,brass,r*.52*sin(a),20.6,r*.52*cos(a),.15,.2,r,a);
    for(const radius of [6.2,10.5,14.1]){
      add(bead,lit,radius*sin(a),20.32,radius*cos(a),.104,.104,.104,0,true);
    }
  }
  const glow=new T.MeshBasicMaterial({color:lit}),gold=S.family(new T.MeshStandardMaterial({color:brass}),'brass');
  for(const r of [3.6,6.2,10.5,14.1,14.32])mesh(new T.TorusGeometry(r,.067,6,96),r<11?gold:glow,0,20.48,0).rotation.x=pi/2;
  for(const b of batches.values()){
    const batch=new T.InstancedMesh(b.geo,b.on?unlit:metal,b.parts.length);
    b.parts.forEach(([m,col],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c.set(col));});
    group.add(batch);
  }
  const dust=new Float32Array(3600);
  for(let n=0;n<dust.length;n+=3){
    const a=n*1.9683,r=2+13.89*(.5+.5*sin(n*61.5));
    dust[n]=r*sin(a);dust[n+1]=10.1+14.6*(.5+.5*sin(n*28.81));dust[n+2]=r*cos(a);
  }
  const specks=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dust,3)),new T.PointsMaterial({color:0xffeca9,size:.056}));
  group.add(specks);
  const map=artwork(1024,512,(g,w,h)=>{
    const palette=['#704361','#ba6b59','#de8656','#ffba6b','#f6d389','#edc9a4','#f9ecc0','#dd8468','#9b5357'];
    for(let y=0;y<h;y++){
      g.fillStyle=palette[Math.floor(4.45+2.4*sin(.047*y)+1.14*sin(y*.15)+.7*sin(.42*y))];
      g.beginPath();g.moveTo(0,h);
      for(let x=0;x<=w;x+=4)g.lineTo(x,y+3*sin(y*.008+x*tau/256)+7*cos(x*tau/1024+y*.028));
      g.lineTo(w,h);g.fill();
    }
  });
  const globe=mesh(new T.SphereGeometry(2.53,56,32),new T.MeshStandardMaterial({map,emissive:0x77271e,emissiveIntensity:.54}),0,11.42,0);
  globe.rotation.z=-.31;
  const bands=mesh(new T.RingGeometry(3,5.06,112,12),new T.MeshBasicMaterial({color:0xe59860,transparent:true,opacity:.44,side:T.DoubleSide,depthWrite:false}),0,11.42,0);
  bands.rotation.set(pi/2-.31,-.28,.19,'ZXY');
  for(const r of [3.12,3.5,4.46,4.88,5.14])mesh(new T.TorusGeometry(r,.036,5,96),glow,0,0,0,bands);
  const satellites=[];
  for(let j=0;j<3;j++){
    const r=6.2+1.58*j;
    const orbit=mesh(new T.TorusGeometry(r,.045,6,100),gold,0,11.42,0);
    orbit.rotation.set(1.41+j*.13,0,.55-.59*j,'ZXY');
    const pivot=new T.Group();orbit.add(pivot);
    mesh(new T.SphereGeometry(.46+.126*j,24,16),new T.MeshStandardMaterial({color:[0xff8e48,0x52e4e6,0xc68cfc][j]}),r,0,0,pivot);
    mesh(new T.TorusGeometry(.68+.126*j,.02,5,32),glow,r,0,0,pivot);
    satellites.push(pivot);
  }
  // Four lapis benches face the dial from radius 3.6, backs outward, on 40 degree arcs.
  const bake=baker('orrery');
  for(let k=0;k<4;k++){
    const c=(45+90*k)*pi/180,at=(a,r)=>[r*cos(a),r*sin(a)];
    for(let j=0;j<5;j++){
      const a=c+(-16+8*j)*pi/180,[x,z]=at(a,3.625),[bx,bz]=at(a,3.94);
      bake.chamfer(lapis,'matte',x,.42,z,.55,.08,.53,.02,-a);
      bake.box(lapis,'matte',bx,.71,bz,.04,.5,.55,-a);
      const [rx,rz]=at(a-4*pi/180,3.94);
      bake.sweep('rail',brass,'metal',rx,.96,rz,.55,-(a+pi/2));
    }
    for(const d of [-18,0,18]){const [x,z]=at(c+d*pi/180,3.625);bake.cyl(brass,'metal',x,.19,z,.04,.38,6);}
  }
  bake.build(group);
  // Soft shadows of the three satellites fall on the dial tile.
  const soft=artwork(64,64,g=>{
    const fade=g.createRadialGradient(32,32,0,32,32,32);
    fade.addColorStop(0,'rgba(255,255,255,1)');fade.addColorStop(.5,'rgba(255,255,255,.55)');fade.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=fade;g.fillRect(0,0,64,64);
  });
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({map:soft,color:0x040813,transparent:true,opacity:.42,depthWrite:false,toneMapped:false}),3);
  // The puck positions change every frame, so give the batch a fixed sphere over the dial instead of
  // disabling culling (the room box test is conservative and would otherwise draw it from the reef).
  shadows.boundingSphere=new T.Sphere(new T.Vector3(0,.034,0),10.5);group.add(shadows);
  const where=new T.Vector3(),puck=new T.Object3D();
  // The star map stays hidden until the four-arm lap fires it; its 1024 canvas is painted then.
  const chartMat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const chart=mesh(new T.PlaneGeometry(21,21),chartMat,0,.031,0);
  chart.rotation.x=-pi/2;chart.visible=false;chart.name='orrery:starmap';
  let s0=null;
  hooks.set('starmap',{fire(t0){
    if(!chartMat.map){chartMat.map=artwork(1024,1024,starmap);chartMat.needsUpdate=true;}
    s0=t0;chart.visible=true;
    if(t0===NEVER)chartMat.opacity=.92;
  }});
  const tempo=tempoCurve();
  hooks.set('orrery',{tempo:(t0,fast=true,snap=false)=>tempo.call(t0,fast,snap)});
  return t=>{
    const ph=tempo.phase(t);
    globe.rotation.y=.085*ph;specks.rotation.y=.013*ph;
    satellites.forEach((p,j)=>{p.rotation.z=j*2.8+ph*(.28-j*.048);});
    satellites.forEach((p,j)=>{
      p.children[0].getWorldPosition(where);group.worldToLocal(where);
      puck.position.set(where.x,.034,where.z);puck.rotation.set(-pi/2,0,0);
      puck.scale.setScalar((.52+.14*j)*(1+.025*(where.y-11.42)));puck.updateMatrix();
      shadows.setMatrixAt(j,puck.matrix);
    });
    shadows.instanceMatrix.needsUpdate=true;
    if(s0!==null)chartMat.opacity=.92*clamp((t-s0)/1.2);
  };
}

export function promenade(world,main){
  const rooms=[],frustum=new T.Frustum(),vp=new T.Matrix4();
  function wing(id,make){
    const [x,z,a]=frames[id];
    const room=new T.Group();
    room.position.set(x,0,z);room.rotation.y=a;world.add(room);
    const updates=[make(room),shops(room,markets[id]),skywalk(room,id),monorail(room,id),passengers(room,id)];
    rooms.push({room,bounds:new T.Box3(new T.Vector3(x-16,0,z-16),new T.Vector3(x+16,31,z+16)),update:t=>{for(const step of updates)step?.(t);}});
  }
  wing('orrery',crossing);wing('gardens',conservatory);
  wing('reef',reef);wing('club',club);
  const storefront=shops(main,markets.atrium),lobby=passengers(main,'atrium'),gallery=skywalk(main,'atrium');
  const tables=new T.Box3(new T.Vector3(-26,-1,-30),new T.Vector3(26,31,30));
  return (time,camera)=>{
    // Cull distant chambers before Three visits their individual meshes.
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const {x,z}=camera.position;
    for(const {room,bounds,update} of rooms){
      room.visible=frustum.intersectsBox(bounds);
      if(room.visible)update(time);
    }
    main.visible=frustum.intersectsBox(tables);
    if(main.visible){storefront?.(time);lobby(time);gallery?.(time);}
    return main.visible;
  };
}

// Busker pocket published by the wings lane (W1); undefined until it lands.
export const orreryBusker=undefined;
