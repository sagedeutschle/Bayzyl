import {atrium} from './atrium.js';
import * as T from 'three';
import {guests} from './guests.js';
import {salon,planFloor} from './salon.js';
import * as S from './surface.js';

const tau=Math.PI*2;
const velvet=0x650e38,oxblood=0x400d22,black=0x150f22,brass=0xc5833b,gold=0xffcd6a;
const pearl=0xfff4d7,blue=0x63edff,ruby=0xff3663;
const colors=[blue,0xff72ae,0xffd575,0xb398ff];
const felt=[0x05465a,0x861733,0x076353,0x422570];
function painting(size,draw){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;return tex;
}
// The Art Deco fan pattern is tiled in world units rather than screen space.
function carpet(){
  const t=painting(384,(g,s)=>{
    g.fillStyle='#210d20';g.fillRect(0,0,s,s);
    for(let y=0;y<3;y++)for(let x=-1;x<3;x++){
      g.save();g.translate((x+(y%2)/2)*s/2,y*s/2);
      for(let i=0;i<14;i++){
        g.beginPath();g.arc(0,0,s*.335-i*7,-Math.PI*.74,-Math.PI*.26);
        g.lineWidth=i%4?2:4;g.strokeStyle=i%4?'#380e26':'#54203c';g.stroke();
      }
      g.restore();
    }
  });
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(19,23);return t;
}
const gameColor=id=>['roulette','slots','wheel','numbers','coin'].includes(id)?0:
  ['blackjack','baccarat','war','high','higher','color'].includes(id)?1:
  ['draw','holdem','omaha','three','stud','pai'].includes(id)?2:3;
export function hall(world,tables,backdrop,centers=[],grand=false,walkway=null){
  const batches=new Map(),tmp=new T.Object3D(),color=new T.Color();
  const enamel=S.family(new T.MeshStandardMaterial({roughness:.53,metalness:.15}),'arch',{period:4.6});
  const bevelMat=S.family(new T.MeshStandardMaterial({roughness:.53,metalness:.15}),'arch',{period:4.6,chamfer:.025});
  const emissive=new T.MeshBasicMaterial({toneMapped:false});
  const ring=()=>new T.TorusGeometry(1,.028,5,32);
  const drum=()=>new T.CylinderGeometry(1,1,1,24);
  const cube=()=>new T.BoxGeometry();
  const ball=()=>new T.SphereGeometry(1,10,6);
  const bevel=()=>S.chamferBox('full').clone();
  function place(shape,tint,x,y,z,w,h,d,angle=0,glow=false,tilt=0){
    const key=shape.name+(glow?'lit':'');
    if(!batches.has(key))batches.set(key,{geometry:shape(),material:glow?emissive:shape===bevel?bevelMat:enamel,parts:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(tilt,angle,0,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
    batches.get(key).parts.push([tmp.matrix.clone(),tint]);
  }
  const polo=(x,y,z,rx,rz,c,l=false)=>place(ring,c,x,y,z,rx,rz,Math.min(rx,rz)*.67,0,l,tau/4);
  const pill=(x,y,z,rx,rz,h,c,l=false)=>place(drum,c,x,y,z,rx,h,rz,0,l);
  // The last flag chamfers rails, counters, bar tops and similar solid edges; lit glass and glow strips stay sharp.
  const box=(x,y,z,w,h,d,c,a=0,l=false,r=false)=>place(r&&!l?bevel:cube,c,x,y,z,w,h,d,a,l);
  const orb=(x,y,z,r,c,l=false)=>place(ball,c,x,y,z,r,r,r,0,l);
  const back=grand?-22:Math.min(...tables.map(t=>t.z))-4.5,max=grand?30:Math.max(...tables.map(t=>t.z))+4;
  const width=grand?18:Math.max(...tables.map(t=>Math.abs(t.x)))+4.7;
  const carpetMesh=new T.Mesh(new T.PlaneGeometry(width*2+16,max-back+10),
    S.family(new T.MeshStandardMaterial({map:carpet(),roughness:.8}),'floor.carpet',{w:width*2+16,h:max-back+10}));
  carpetMesh.rotation.x=-tau/4;carpetMesh.position.z=(max+back)/2;world.add(carpetMesh);
  // Inlaid paths and soft pools mark the four colored playing salons.
  const rug=painting(1024,(g,size)=>{
    g.scale(size/6,size/6);g.translate(3,3);
    const gradient=g.createRadialGradient(0,0,.35,0,0,3);
    gradient.addColorStop(0,'#ffffffd9');gradient.addColorStop(.58,'#ffffff80');
    gradient.addColorStop(.7,'#ffffff47');gradient.addColorStop(1,'#ffffff00');
    g.fillStyle=gradient;g.fillRect(-3,-3,6,6);
    for(const [r,l] of [[1.75,.04],[1.93,.075],[2.09,.018]]){
      g.strokeStyle='#ffffffa0';g.beginPath();g.arc(0,0,r,0,tau);g.lineWidth=l;g.stroke();
    }
    for(let i=0;i<48;i++){
      g.rotate(tau/48);g.beginPath();g.moveTo(-.07,2);g.lineTo(0,i%6?2.15:2.48);
      g.lineTo(.07,2);g.lineTo(0,1.9);g.closePath();g.fillStyle='#ffffffbb';g.fill();
    }
  });
  const sky=new T.Mesh(new T.PlaneGeometry(width*3.6,39),new T.MeshBasicMaterial({color:0x36254d}));
  sky.name='panorama';sky.position.set(0,grand?6:-10.9,back-(grand?6:3.4));if(!walkway)world.add(sky);else{sky.geometry.dispose();sky.material.dispose();}
  if(backdrop){sky.material.map=backdrop;sky.material.color.set(0xe1bced);}
  const slots=(x,z,angle,hue,baseY=0)=>{
    const part=(dx,y,dz,w,h,d,c,lit=false,r=false)=>box(x+dx*Math.cos(angle)+dz*Math.sin(angle),y+baseY,z+dz*Math.cos(angle)-dx*Math.sin(angle),w,h,d,c,angle,lit,r);
    part(0,.89,0,.78,1.78,.46,black,false,true);
    part(0,.87,.29,.78,.16,.38,brass,false,true);
    part(0,1.34,.24,.7,.7,.04,hue,true);
    part(0,1.34,.28,.6,.6,.08,velvet,false,true);
    part(0,1.79,0,.78,.1,.48,hue,true);
    for(const i of [-1,0,1]){part(i*.18,1.34,.34,.142,.27,.04,pearl,true);part(i*.18,.96,.39,.08,.04,.08,hue,true);}
    part(0,.34,.24,.58,.15,.04,brass);
    orb(x,1.98+baseY,z,.15,gold,true);
  };
  const plan=planFloor(tables,centers,back,max,width,!!walkway);
  if(walkway){plan.entrance=true;walkway.push(...plan.landmarks);}
  const spin=salon(world,{tables:tables.map(p=>({...p,salon:gameColor(p.id)})),plan,box,polo,orb,pill,slots});
  const roulette=[];
  for(const {id,x,z,r} of tables){
    const c=gameColor(id),tint=colors[c];
    // Illuminated parquet inlay, pedestal, lacquer rail and a raised baize insert.
    pill(x,.016,z,1.85,1.53,.03,0x150820);polo(x,.06,z,2.02,1.74,brass);
    polo(x,.068,z,1.88,1.6,0x783842);
    pill(x,.24,z,r*.73,.66,.47,black);
    pill(x,.4,z,r*.74,.67,.044,tint,true);
    pill(x,.6,z,r*.86,.76,.36,oxblood);pill(x,.73,z,r,.88,.18,brass);
    pill(x,.81,z,r,.89,.08,black);polo(x,.836,z,r,.88,tint,true);
    pill(x,.842,z,r*.91,.78,.05,felt[c]);
    polo(x,.873,z,r*.78,.61,gold);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const a=side*(.35+i*.67),cx=x+Math.sin(a)*(r+.19),cz=z+Math.cos(a)*1.27;
        pill(cx,.25,cz,.088,.088,.49,brass);
        pill(cx,.49,cz,.282,.282,.13,black);
        pill(cx,.55,cz,.24,.24,.07,velvet);
        box(cx+.24*Math.sin(a),.73,cz+.24*Math.cos(a),.55,.42,.09,velvet,a,false,true);
        box(cx+.24*Math.sin(a),.94,cz+.24*Math.cos(a),.55,.035,.09,gold,a);
      }
      for(let i=0;i<3;i++)pill(x+side*(r*.55+i*.1),.902,z-.22+i*.094,.065,.065,.085+.025*i,[pearl,ruby,blue][i],true);
    }
    if(id==='roulette'||id==='wheel'){
      pill(x,.93,z,.61,.61,.15,oxblood);
      polo(x,1,z,.57,.57,gold,true);
      for(let i=0;i<24;i++){
        const a=i*tau/24;
        box(x+Math.sin(a)*.45,1.018,z+Math.cos(a)*.45,.103,.015,.17,i%2?0xe01b44:black,a);
      }
      pill(x,1.06,z,.14,.14,.2,gold);orb(x,1.2,z,.095,gold,true);
      const marble=new T.Mesh(ball(),emissive);marble.scale.setScalar(.055);world.add(marble);
      roulette.push({marble,x,z});
    }else if(id==='slots'){
      for(let i=-1;i<=1;i++)slots(x+i*.81,z-.3,0,ruby);
    }else if(c===3){
      for(let i=-1;i<=1;i++){
        box(x+i*.38,1.01,z,.32,.3,.32,i?pearl:ruby,.14*i);
        orb(x+i*.38,1.165,z,.043,i?black:pearl);
      }
    }else{
      for(let i=-2;i<=2;i++){
        const ax=x+i*.24,az=z+.06+i*i*.032;
        box(ax,.887,az,.19,.02,.31,pearl,-i*.18,true);
        box(ax,.901,az,.062,.008,.082,i%2?black:ruby,.72);
      }
    }
  }
  // Promenades, bar, tall glazed gallery openings and the ascending slot banks.
  for(const side of [-1,1]){
    const edge=side*width;
    for(const s of [.3,.42,1.78])box(edge-side*s,.035,(max+back)/2,.056,.046,max-back,brass);
    for(let j=0;j<(max-back)/1.2;j++){
      const z=back+j*1.2;
      if(j%6===0){
        pill(edge,1.4,z,.33,.33,2.8,black);
        for(const y of [.13,2.4,2.6,2.83])pill(edge,y,z,.43,.43,.078,gold,true);
        orb(edge,3.28,z,.4,pearl,true);
      }else slots(edge-side*1.1,z,-side*tau/4,colors[Math.floor(j/6)%4]);
    }
    if(grand)continue;
    box(edge+side*.9,2.7,(max+back)/2,.4,5.43,max-back,0x241329);
    for(const h of [1.1,2.6,4.4,4.52,5.51])box(edge+side*.5,h,(max+back)/2,.38,.072,max-back,h<4?ruby:gold,0,true);
  }
  if(!grand)for(let i=-7;i<=7;i++){
    const x=width*i/7;
    pill(x,3.8,back,.25,.25,7.6,black);
    for(const h of [.28,1.3,5.45,6.8])pill(x,h,back,.385,.385,.126,brass);
    for(const x1 of [-.14,.14])box(x+x1,3.3,back+.244,.052,4.4,.072,gold,0,true);
    for(let k=-1;k<=1;k++)orb(x+k*.33,5.95+Math.abs(k)*.35,back,.18,pearl,true);
  }
  if(!grand)for(const h of [1.07,4.87,5.01,7.15]){
    box(0,h,back,width*2,.29,.58,black,0,false,true);box(0,h,back+.32,width*2,.079,.07,gold,0,true);
  }
  // Fit each tier, the reflecting pool and both jet rings to the same footprint.
  const showers=[];
  for(const {x,z,r:radius,kind,i:index} of plan.landmarks){
    const hue=colors[index%4];
    for(const r of [radius+.09,radius+.22])polo(x,.036,z,r,r,brass);
    if(kind!=='fountain')continue;
    const size=radius/2.38,height=.57+.43*size;
    for(const [r,y,c] of [[2.38,.1,brass],[2.26,.2,black],[2.07,.28,0x13618a],[1,.45,brass],[.9,.63,black],[.36,.92,brass]]){
      pill(x,y*height,z,r*size,r*size,.19*height,c);
      polo(x,(y+.106)*height,z,r*size,r*size,r===2.07?hue:gold,true);
    }
    orb(x,1.4*height,z,.46*height,gold,true);
    for(let j=0;j<12;j++){
      const a=tau*j/12,c=Math.cos(a),s=Math.sin(a);
      for(let i=0;i<5;i++)showers.push({x,z,c,s,phase:i/5,j,size,height,hue});
    }
  }
  const drops=new T.InstancedMesh(ball(),emissive,showers.length);
  showers.forEach(({j,hue},i)=>drops.setColorAt(i,color.set(j%2?hue:pearl)));
  drops.frustumCulled=false;
  if(showers.length)world.add(drops);
  // Golden planetary clock above the rear bar, visible from the balcony and floor.
  const clock=new T.Group();clock.position.set(0,walkway?5.82:2.92,back+.45);world.add(clock);
  for(let i=0;i<3;i++){
    const orbit=new T.Mesh(new T.TorusGeometry(1.4+i*.27,.051,6,64),new T.MeshBasicMaterial({color:[gold,blue,ruby][i]}));
    orbit.rotation.x=.3+i*.55;orbit.rotation.y=i*.52;clock.add(orbit);
    const bead=new T.Mesh(ball(),emissive);bead.position.x=1.4+i*.27;bead.scale.setScalar(.14);orbit.add(bead);
  }
  orb(0,walkway?5.8:2.9,back+.45,.7,gold,true);
  // Ground pools and light halos are additive, depth tested against the models.
  const tex=painting(128,(g,n)=>{
    const grad=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    for(const [p,a] of [[0,1],[.18,.56],[.48,.19],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')');
    g.fillStyle=grad;g.fillRect(0,0,n,n);
  });
  const lights=[];
  for(let i=-7;i<=7;i++){
    const x=width*i/7;
    lights.push([x,4.62,back+.43,2.1,gold],[x,.68,back+.46,1.95,i%2?ruby:blue]);
    for(const side of [-1,1])lights.push([side*(width-1.1),1.93,back+(max-back)*(i+7)/14,2.88,i%2?ruby:gold]);
  }
  const flares=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),lights.length);
  lights.forEach(([x,y,z,d,hue],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.set(-.29,0,0);tmp.scale.set(d,d,1);tmp.updateMatrix();
    flares.setMatrixAt(i,tmp.matrix);flares.setColorAt(i,color.set(hue));
  });world.add(flares);
  const glows=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:rug,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.44}),tables.length);
  tables.forEach(({x,z,id},i)=>{
    tmp.position.set(x,.057,z);tmp.rotation.set(-Math.PI/2,0,0);tmp.scale.set(6.3,5.38,1);tmp.updateMatrix();
    glows.setMatrixAt(i,tmp.matrix);glows.setColorAt(i,color.set(colors[gameColor(id)]));
  });
  world.add(glows);
  // Rectangular beams share the box batch, including inclined and diagonal members.
  const direction=new T.Vector3(),up=new T.Vector3(0,1,0);
  function beam(x1,y1,z1,x2,y2,z2,w,d,c,lit=false){
    direction.set(x2-x1,y2-y1,z2-z1);
    const len=direction.length();if(len<1e-6)return;
    tmp.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
    tmp.quaternion.setFromUnitVectors(up,direction.normalize());
    tmp.scale.set(w,len,d);tmp.updateMatrix();
    const key=cube.name+(lit?'lit':'');
    batches.get(key).parts.push([tmp.matrix.clone(),c]);
  }
  const upper=grand?atrium(world,{entrance:!!walkway,width,back,max,box,pill,polo,orb,beam,slots}):null;
  for(const {parts,geometry,material} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,parts.length);
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(c));});world.add(mesh);
    if(material===emissive)continue;
    S.finishByTint(mesh,{metal:[brass,gold],gloss:[black,0x150820],cloth:[velvet,oxblood]});
    S.jitter(mesh);
  }
  const animate=guests(T,world,tables,plan);
  const halo=new T.Mesh(new T.TorusGeometry(2.15,.048,6,60),new T.MeshBasicMaterial({color:0xffec95}));
  halo.rotation.x=-tau/4;world.add(halo);
  return (t,focus,chair,cue)=>{
    flares.material.opacity=.69+.15*Math.sin(3*t);
    if(showers.length){
      showers.forEach(({x,z,c,s,phase,j,size,height},i)=>{
        const k=(phase+t*.79)%1,r=(.32+1.65*k)*size;
        tmp.position.set(x+c*r,height*(.82-.48*k+(1.4+.53*Math.sin(j*2+t*2))*4*k*(1-k)),z+s*r);
        tmp.rotation.set(0,0,0);tmp.scale.set(.049*height,.15*height,.049*height);tmp.updateMatrix();
        drops.setMatrixAt(i,tmp.matrix);
      });drops.instanceMatrix.needsUpdate=true;
    }
    clock.rotation.y=.32*Math.sin(t*.77);clock.rotation.z=t*.41;
    glows.material.opacity=.41+.075*Math.sin(t*2.6);
    for(const {marble,x,z} of roulette)marble.position.set(x+.51*Math.sin(t*2),1.08,z+.51*Math.cos(t*2));
    halo.visible=!!focus;
    if(focus){halo.position.set(focus.x,.08,focus.z);halo.scale.set(1,.85,1).multiplyScalar(1+.03*Math.cos(t*4));}
    upper?.(t);spin(t);animate(t,chair,cue);
  };
}
