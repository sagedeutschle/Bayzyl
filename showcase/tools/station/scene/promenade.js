import * as T from 'three';
import {conservatory} from './conservatory.js';
import {reef} from './reef.js';
import {club} from './club.js';
import {frames,markets} from './districts.js';
import {shops} from './arcades.js';
import {skywalk} from './skywalk.js';
import {monorail} from './monorail.js';
import {passengers} from './passengers.js';

const {PI:pi,cos,sin}=Math, tau=2*pi;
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
  const metal=new T.MeshStandardMaterial({metalness:.22,roughness:.4});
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
  const glow=new T.MeshBasicMaterial({color:lit}),gold=new T.MeshStandardMaterial({color:brass});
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
  return t=>{
    globe.rotation.y=.085*t;specks.rotation.y=.013*t;
    satellites.forEach((p,j)=>{p.rotation.z=j*2.8+t*(.28-j*.048);});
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
