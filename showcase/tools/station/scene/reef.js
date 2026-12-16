import * as T from 'three';
import * as S from './surface.js';
import {baker} from './trim.js';
import {hooks} from './hooks.js';

const tau=Math.PI*2,pi=Math.PI,{sin,cos,abs}=Math;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const brass=0xd59752,teal=0x083044,ice=0x80fffe;
function surface(paint){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  paint(canvas.getContext('2d'));
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// The same continuous tank surrounds the balcony on three sides.
export function reef(group){
  let seed=811;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tile=surface(g=>{
    const ocean=g.createLinearGradient(0,0,0,1024);
    for(const [h,c] of [[0,'#91fff9'],[.1,'#109fbb'],[.4,'#065286'],[.8,'#031433'],[1,'#03204a']])ocean.addColorStop(h,c);
    g.fillStyle=ocean;g.fillRect(0,0,1024,1024);
    g.globalCompositeOperation='lighter';
    for(let i=0;i<90;i++){
      const x=random()*1280-220,w=4+random()**3*80;
      g.save();g.transform(1,-.02,.32,1,x,0);
      const ray=g.createLinearGradient(0,0,0,920);
      ray.addColorStop(0,'#4cfffa22');ray.addColorStop(.6,'#28bfff0a');ray.addColorStop(1,'#00000000');
      g.fillStyle=ray;g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w*1.6,930);g.lineTo(-w*.7,930);g.fill();g.restore();
    }
    for(let i=0;i<1800;i++){
      g.fillStyle='#87ffff42';g.beginPath();g.arc(random()*1024,random()*980,.3+random()**5*2,0,tau);g.fill();
    }
    g.globalCompositeOperation='source-over';
    for(let i=0;i<90;i++){
      const x=random()*1024,y=550-200*sin(x/210)+random()*220;
      g.fillStyle='#01284c77';g.beginPath();g.moveTo(x-8,y);g.lineTo(x+4,y-2);g.lineTo(x+13,y-5);
      g.lineTo(x+10,y);g.lineTo(x+13,y+5);g.lineTo(x+4,y+2);g.fill();
    }
    for(let layer=0;layer<3;layer++){
      g.fillStyle=['#053761','#042447','#031937'][layer];
      g.beginPath();g.moveTo(0,1024);
      for(let x=0;x<=1024;x+=4)g.lineTo(x,800+layer*70+sin(x*.013+layer)*68+sin(x*.06)*17-random()*21);
      g.lineTo(1024,1024);g.fill();
    }
  });
  const pavement=surface(g=>{
    const grad=g.createRadialGradient(512,512,0,512,512,660);
    grad.addColorStop(0,'#125677');grad.addColorStop(.5,'#092b49');grad.addColorStop(1,'#010d24');
    g.fillStyle=grad;g.fillRect(0,0,1024,1024);
    g.lineWidth=2;g.strokeStyle='#4781a144';
    for(let y=-1;y<23;y++)for(let x=-1;x<23;x++){
      g.beginPath();g.arc((x+y%2*.5)*48,y*48,30,0,Math.PI);g.stroke();
    }
    g.translate(512,512);
    for(let i=0;i<32;i++){
      g.rotate(tau/32);g.strokeStyle=i%2?'#4699ab':'#edb875';
      g.beginPath();g.moveTo(0,37);g.lineTo(-20,230);g.lineTo(0,i%4?290:334);g.lineTo(20,230);g.closePath();g.stroke();
      g.fillStyle=i%2?'#04759555':'#5eb6be33';g.fill();
    }
    for(const r of [33,39,295,304,341,345,472]){
      g.beginPath();g.arc(0,0,r,0,tau);g.strokeStyle='#e5bc85';g.stroke();
    }
  });
  function panel(map,x,y,z,w,h,angle=0,pitch=0){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    m.position.set(x,y,z);m.rotation.set(pitch,angle,0,'YXZ');group.add(m);
  }
  panel(pavement,0,.02,0,32,32,0,-tau/4);
  // Periodic ripples are baked once, then drift across the dark glass inlay.
  const glints=surface(g=>{
    const data=g.createImageData(256,256);
    for(let i=0;i<256*256;i++){
      const x=i%256*tau/256,y=Math.floor(i/256)*tau/256;
      const u=x+.18*sin(y*3+x)+.09*sin(x*3-y*7);
      const v=y+.29*cos(x*2-y)+.08*cos(y*4+x*5);
      const crest=1-abs(sin(4*u+3*v)*sin(5*v-4*u));
      data.data.set([20,170,220,24+165*crest**8],i*4);
    }
    g.canvas.width=g.canvas.height=256;g.putImageData(data,0,0);
  });
  glints.wrapS=glints.wrapT=T.RepeatWrapping;glints.repeat.set(2.8,2.8);
  const caustics=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({
    map:glints,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending
  }));
  caustics.rotation.x=-tau/4;caustics.position.y=.032;group.add(caustics);
  for(const s of [-1,1])panel(tile,s*16,10,0,32,20,-s*tau/4);
  panel(tile,0,10,-16,32,20);panel(tile,0,20,0,32,32,0,tau/4);
  const parts=new Map(),tmp=new T.Object3D(),color=new T.Color();
  const lit=S.family(new T.MeshStandardMaterial({roughness:.42,metalness:.23}),'arch',{finish:false});
  const glow=new T.MeshBasicMaterial();
  // The coral stands under the new rock arches still draw their random() calls but emit nothing.
  let quiet=false;
  function part(shape,tint,x,y,z,w,h,d,a=0,light=false){
    if(quiet)return;
    const key=shape+(light?'lit':'');
    if(!parts.has(key))parts.set(key,{shape,mat:light?glow:lit,list:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(0,0,a);tmp.scale.set(w,h,d);tmp.updateMatrix();
    parts.get(key).list.push([tmp.matrix.clone(),tint]);
  }
  const box=(...args)=>part('box',...args);
  // Gilded pressure ribs sweep above the glass, leaving a clear passage at the threshold.
  box(teal,0,18,15.83,32,4,.08);
  for(const s of [-1,1]){
    box(teal,s*11.5,8,15.96,9,16,.08);
    for(const x of [7,8,11,14,15])box(brass,s*x,8,15.87,.14,16,.13);
    box(ice,s*7,8,15.76,.045,16,.06,0,true);
  }
  // The fan over the open portal is also visible from the promenade.
  for(const z of [15.72,15.93]){
    box(brass,0,16.15,z,14,.2,.12);
    for(const s of [-1,1])for(let i=1;i<=9;i++){
      const a=tau*i/44,length=3.45+.24*i;
      box(i%3?brass:ice,s*length*sin(a)/2,16.18+length*cos(a)/2,z,.08,length,.09,-s*a,i%3===0);
    }
  }
  for(const z of [-15.6,-8,0,8,15.55]){
    for(const s of [-1,1]){
      const x=s*15.57;
      box(teal,x,7,z,.65,14,.66);
      for(const a of [-1,1])box(brass,x-s*.32,7,z+a*.26,.18,14,.12);
      box(ice,x-s*.34,7,z,.09,14,.1,0,true);
      for(const y of [1.6,2,12.8,13])box(brass,x,y,z,.95,.11,1.05);
      for(let i=0;i<12;i++){
        const a=tau*(i+.5)/48;
        for(const [r,w,d,c,on] of [[6,.54,.76,teal],[5.77,.12,.85,brass],[5.69,.08,.14,ice,true]]){
          box(c,s*(9.57+r*cos(a)),14+r*sin(a),z,w,.84,d,s*a,on);
        }
      }
    }
    for(const [y,h,d,c,on] of [[19.84,.43,.73,teal],[19.65,.11,.88,brass],[19.55,.08,.14,ice,true]]){
      box(c,0,y,z,19.2,h,d,0,on);
    }
  }
  for(const x of [-14,-9,-4,4,9,14]){
    box(brass,x,19.68,0,.16,.25,32);
    if(abs(x)>4)box(brass,x,10,-15.84,.15,20,.15);
  }
  // Low reef shelves run below the viewing line. Branch fans and plate corals
  // use a seeded layout to avoid changing positions on every return visit.
  const coral=[0xff615d,0xdb5d98,0xff9d4c,0x6ca2fc,0x27dfca];
  // Staghorn branches fork in the current and terminate in pale tips.
  function sprig(x,y,z,length,a,c,depth){
    const dx=-sin(a)*length,dy=cos(a)*length;
    const r=.04+length*.19;
    part('stem',c,x+dx/2,y+dy/2,z,r,length*1.18,r,a,depth===0);
    if(depth){
      for(const s of [-1,1]){
        sprig(x+dx,y+dy,z,length*(.55+.2*random()),a+s*(.25+.45*random()),c,depth-1);
      }
    }
  }
  for(let i=0;i<155;i++){
    const side=i%3-1,depth=11.25+random()*2.42;
    const x=side?side*depth:random()*26.6-13.3,z=side?random()*26.6-13.3:-depth;
    const y=.4+random()*(depth-10)*.54,c=coral[i%5];
    quiet=(abs(x)<4.8&&z<-11.6)||Math.hypot(abs(x)-12.4,z+12.4)<3.2;
    part('rock',i%2?0x074064:0x132556,x,0,z,1.1+random(),y,1.3,random()*.3);
    if(random()<.62){
      for(let k=-1;k<=1;k++){
        const a=k*.6,h=.33+random()*.96;
        sprig(x-k*.085,y*.62,z,h,a,c,2);
      }
    }else{
      part('stem',0xa9507d,x,y*.75,z,.34,2.1,.34);
      for(let j=0;j<4;j++)part('rock',c,x+sin(j)*.3,y*.72+j*.32,z,.9-j*.095,.17,.71,sin(j)*.32);
    }
    quiet=false;
  }
  for(const {shape,mat,list} of parts.values()){
    const geo=shape==='box'?new T.BoxGeometry():shape==='stem'?new T.CylinderGeometry(.63,1,1,5,1,true):new T.IcosahedronGeometry(1);
    const mesh=new T.InstancedMesh(geo,mat,list.length);
    list.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(tint));});
    group.add(mesh);
  }
  // One continuous, tapered disc. Both halves share a fixed spine and
  // progressively lag the swimming stroke toward the tips of the wings.
  const ray=new T.Group();group.add(ray);
  function wingPoint(x,v,side){
    const u=abs(x)/6.3;
    const bow=Math.sqrt(1-u)*2.6-.81*u;
    const stern=-3.15+2.95*u**.52-.61*u;
    const spine=Math.exp(-x*x*.55);
    const thick=(.16*(1-u)+.65*spine)*Math.sqrt(Math.max(0,4*v*(1-v)));
    return [x,.22*u*u+.25*spine+thick*side,bow+(stern-bow)*v];
  }
  const positions=[],colors=[],indices=[];
  for(const side of [1,-1]){
    const start=positions.length/3;
    for(let i=-26;i<=26;i++)for(let j=0;j<=24;j++){
      const u=abs(i)/26,v=j/24;
      positions.push(...wingPoint(i*6.3/26,v,side));
      const tint=side>0?
        (j===0?0x4efcff:abs(v-.16)<.09&&u>.19&&u<.79?0x9acbd8:(i+j)%5===0&&u<.28?0x256293:0x0e3965):
        (u>.9||v>.94?0x215284:u>.62?0x69c3dc:0xe2ffff);
      color.set(tint);
      if(side<0)color.multiplyScalar(.42+.39*(1-u)+.18*cos(v*tau));
      if(side>0)color.multiplyScalar(.66+.34*cos(v*tau)+.32*cos(u*4));
      color.toArray(colors,colors.length);
      if(i<26&&j<24){
        const n=start+(i+26)*25+j;
        indices.push(n,n+25,n+1,n+1,n+25,n+26);
      }
    }
  }
  const disc=new T.BufferGeometry();
  const vertices=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  disc.setAttribute('position',vertices);disc.setIndex(indices);
  disc.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  disc.boundingSphere=new T.Sphere(new T.Vector3(),8);
  ray.add(new T.Mesh(disc,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  const ball=new T.SphereGeometry(1,12,8);
  const details=new T.InstancedMesh(ball,glow,17);
  let n=0;
  function detail(tint,x,y,z,w,h,d,a=0){
    tmp.position.set(x,y,z);tmp.rotation.set(0,a,0);tmp.scale.set(w,h,d);tmp.updateMatrix();
    details.setMatrixAt(n,tmp.matrix);details.setColorAt(n++,color.set(tint));
  }
  detail(0x07253f,0,.15,2.57,.69,.13,.15);
  for(const s of [-1,1]){
    detail(0x98f2ff,s*.86,.23,2.69,.29,.19,.9,s*.22);
    detail(0x0b3659,s*.89,.36,2.72,.24,.13,.81,s*.22);
    detail(0xffd589,s*1.1,.33,2.21,.18,.16,.17);
    detail(0x011730,s*1.13,.34,2.32,.116,.117,.12);
    for(let j=0;j<4;j++){
      const [x,y,z]=wingPoint(s*.51,.24+j*.048,-1);
      detail(0x1c698c,x,y-.004,z,.22,.063,.045,-s*.32);
    }
  }
  ray.add(details);
  const tail=new T.Mesh(new T.CylinderGeometry(.015,.109,5.8,6),new T.MeshBasicMaterial({color:0x22476b}));
  tail.rotation.x=-tau/4;tail.position.set(0,.26,-5.2);
  ray.add(tail);

  // Small fusiliers bank together in two counter-moving schools. Their forked
  // tails, silver bellies and dorsal bands are part of one instanced mesh.
  const fish=new T.BufferGeometry(),fishPoints=[],fishTints=[];
  function facet(a,b,c,tint){
    fishPoints.push(...a,...b,...c);
    for(let k=0;k<3;k++)color.set(tint).toArray(fishTints,fishTints.length);
  }
  const nose=[.65,0,0],top=[.1,.21,0],belly=[.05,-.21,0],rear=[-.46,0,0];
  for(const s of [-1,1]){
    const mid=[.09,.02,s*.125];
    facet(nose,mid,top,0x6692ad);facet(mid,top,rear,0x477197);
    facet(nose,mid,belly,0xffffff);facet(mid,belly,rear,0xbcefff);
    facet([.36,.028,s*.074],[.29,.074,s*.082],[.31,-.01,s*.083],0x142540);
    facet(rear,[-.71,s*.225,0],[-.55,0,0],0xffae39);
  }
  fish.setAttribute('position',new T.Float32BufferAttribute(fishPoints,3));
  fish.setAttribute('color',new T.Float32BufferAttribute(fishTints,3));
  const shoal=new T.InstancedMesh(fish,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),88);
  shoal.boundingSphere=new T.Sphere(new T.Vector3(0,8,0),23);group.add(shoal);
  const swimmers=Array.from({length:shoal.count},(_,i)=>{
    shoal.setColorAt(i,color.set([0x9dffff,0xffd184,0xb7ebff,0xffab6d][i%4]));
    return {a:random()*1.85-1,r:random()*3+9.5,h:random()*2.3,scale:.55+random()*.64};
  });
  const specks=new T.BufferGeometry(),bubbles=[];
  for(let i=0;i<550;i++)bubbles.push((random()-.5)*29,random()*17,(random()-.5)*29);
  specks.setAttribute('position',new T.Float32BufferAttribute(bubbles,3));
  const plankton=new T.Points(specks,new T.PointsMaterial({color:0xb1ffff,size:.054,transparent:true,opacity:.68,depthWrite:false}));
  group.add(plankton);
  // Viewing rail, benches and plaques bake into one trim baker; rock arches, kelp, jellyfish and the
  // manta shadow follow. Every new random draw comes from local generators, never from random().
  const bake=baker('reef'),cyan=0x6be9f7;
  const post=(x,z)=>bake.chamfer(brass,'metal',x,.525,z,.1,1.05,.1,.02);
  const run=(x0,z0,x1,z1)=>{
    const len=Math.hypot(x1-x0,z1-z0),mx=(x0+x1)/2,mz=(z0+z1)/2,along=abs(x1-x0)>abs(z1-z0);
    for(const y of [1.05,.55])bake.chamfer(brass,'metal',mx,y,mz,along?len:.09,.06,along?.09:len,.02);
    const n=Math.round(len/2.4);
    for(let i=0;i<=n;i++)post(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n);
    for(let d=.11;d<len;d+=.22)bake.box(brass,'metal',x0+(x1-x0)*d/len,.5,z0+(z1-z0)*d/len,.018,.9,.018);
  };
  run(-9.45,-9.45,9.45,-9.45);run(-9.45,-9.45,-9.45,-3.2);run(9.45,-9.45,9.45,-3.2);
  for(const s of [-1,1]){
    const x=s*6.9,z=-7.9;
    bake.chamfer(0x0a4a66,'matte',x,.46,z,3.2,.06,.5,.02);
    bake.chamfer(0x0a4a66,'matte',x,.69,z+.22,3.2,.4,.06,.02);
    for(const u of [-1.45,1.45])for(const v of [-.2,.2])bake.cyl(brass,'metal',x+u,.215,z+v,.03,.43,6);
  }
  // Pictogram plaques (no text): manta, fusilier and moon jellyfish in cyan on ink plates.
  const ink=0x0a0c1d;
  for(const [px,icon] of [[-6,'manta'],[0,'fusilier'],[6,'jelly']]){
    bake.chamfer(ink,'matte',px,.78,-9.42,.9,.22,.03,.01);
    const bx=(dx,dy,w,h,roll=0)=>bake.box(cyan,'matte',px+dx,.78+dy,-9.395,w,h,.01,0,0,roll);
    if(icon==='manta'){bx(0,0,.075,.075,pi/4);bx(-.12,.015,.22,.035,-.35);bx(.12,.015,.22,.035,.35);bx(0,-.085,.012,.07);}
    else if(icon==='fusilier'){bx(0,0,.26,.075);bx(.12,0,.07,.045);bx(0,.05,.1,.02);bx(-.15,.03,.08,.02,.7);bx(-.15,-.03,.08,.02,-.7);}
    else{bx(0,.04,.18,.04);bx(0,.065,.12,.035);bx(0,.085,.06,.03);for(const u of [-.06,0,.06])bx(u,-.045,.012,.09+(u?0:.01));}
  }
  bake.build(group);
  // Rock arches: displaced icospheres, flat shaded, grey height ramp, tinted per instance.
  const lcg=(s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296))(811);
  const lattice=Array.from({length:256},lcg),fade=u=>u*u*(3-2*u);
  const noise=(x,y,z)=>{
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=fade(x-ix),fy=fade(y-iy),fz=fade(z-iz);
    const at=(a,b,c)=>lattice[((a*73856093)^(b*19349663)^(c*83492791))&255];
    const lerp=(a,b,u)=>a+(b-a)*u;
    return lerp(lerp(lerp(at(ix,iy,iz),at(ix+1,iy,iz),fx),lerp(at(ix,iy+1,iz),at(ix+1,iy+1,iz),fx),fy),
      lerp(lerp(at(ix,iy,iz+1),at(ix+1,iy,iz+1),fx),lerp(at(ix,iy+1,iz+1),at(ix+1,iy+1,iz+1),fx),fy),fz);
  };
  function boulder(detail){
    const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,shade=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.22*(noise(x*1.7+9,y*1.7+9,z*1.7+9)*2-1);
      p.setXYZ(i,x*k,y*k,z*k);
      shade.fill(y*k<-.3?.45:y*k<.3?.75:1,i*3,i*3+3);
    }
    g.setAttribute('color',new T.BufferAttribute(shade,3));g.computeVertexNormals();
    return g;
  }
  const rockMat=S.detail(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.85,metalness:0}),{kind:'grain',scale:1.5,bump:.4,tone:.08,tri:true});
  const tints=[0x274a5f,0x2d5a66,0x35606a,0x4a5d6e],big=[],small=[];
  const stone=(list,x,y,z,sx,sy,sz,yaw)=>list.push([x,y,z,sx,sy,sz,yaw]);
  const spin=(cx,cz,yaw,u,v)=>[cx+u*cos(yaw)+v*sin(yaw),cz-u*sin(yaw)+v*cos(yaw)];
  // Hero arch: two pillar stacks of five and a lintel cluster of six.
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const r=[2.2,2.0,1.8,1.55,1.3][j];
    stone(big,s*3,[1,2.6,4.1,5.4,6.3][j],-14.3+(j%2?.3:-.2),r,r*.9,r*.85,j+s);
  }
  for(let j=0;j<6;j++)stone(big,-2.5+j,6.4+(j%2)*.7+(j===2||j===3?.4:0),-14.3,1.2,1.05,1.1,j*1.3);
  // Flank arches, yawed toward the room.
  for(const s of [-1,1]){
    const yaw=s*.785;
    for(const u of [-1.5,1.5])for(let j=0;j<4;j++){
      const [x,z]=spin(s*12.4,-12.4,yaw,u,j%2?.2:-.15),r=[1.3,1.2,1,.8][j];
      stone(small,x,[.8,1.9,3,3.9][j],z,r,r*.9,r*.85,j+u);
    }
    for(const u of [-.6,.6]){const [x,z]=spin(s*12.4,-12.4,yaw,u,0);stone(small,x,4.4,z,.85,.7,.8,u);}
  }
  for(let i=0;i<14;i++){
    const a=lcg()*tau,cx=i<7?0:(i%2?12.4:-12.4),r=(i<7?5.4:2.8)*lcg()+(i<7?.6:.8);
    const x=cx+r*cos(a)*(i<7?1.1:.8),z=(i<7?-13.7:-12.4)+r*sin(a)*.5,k=.5+.6*lcg();
    stone(small,x,k*.45,Math.max(-15.2,z),k,k*.7,k,a);
  }
  // One InstancedMesh for every boulder (hero, flanks, loose), all on the detail-2 shape.
  const stones=[...big,...small],rocks=new T.InstancedMesh(boulder(2),rockMat,stones.length);
  stones.forEach(([x,y,z,sx,sy,sz,yaw],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.set(0,yaw,0);tmp.scale.set(sx,sy,sz);tmp.updateMatrix();
    rocks.setMatrixAt(i,tmp.matrix);rocks.setColorAt(i,color.set(tints[i%4]));
  });
  group.add(rocks);
  // Kelp: 60 ribbons in ten clumps, swaying from the passed time only.
  const kelpTime={value:0},ribbon=[],ribbonTint=[],ribbonIdx=[],low=new T.Color(0x0f5a46),high=new T.Color(0x3fb36f);
  for(let k=0;k<=10;k++){
    const y=k*.8,w=.11*(1-k/10);
    ribbon.push(-w,y,0,w,y,0);
    for(let c=0;c<2;c++)ribbonTint.push(...low.clone().lerp(high,k/10).toArray());
    if(k<10)ribbonIdx.push(k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2);
  }
  const kelpGeo=new T.BufferGeometry();
  kelpGeo.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));kelpGeo.setAttribute('color',new T.Float32BufferAttribute(ribbonTint,3));kelpGeo.setIndex(ribbonIdx);
  const kelpMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  kelpMat.onBeforeCompile=shader=>{
    shader.uniforms.uTime=kelpTime;
    shader.vertexShader='uniform float uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float sway=pow(position.y/8.,1.6)*.32;
      transformed.x+=sin(uTime*.9+instanceMatrix[3].x*.7+position.y*.45)*sway;
      transformed.z+=cos(uTime*.8+instanceMatrix[3].z*.7+position.y*.4)*sway;
    `);
  };
  kelpMat.customProgramCacheKey=()=>'reef-kelp';
  const kelp=new T.InstancedMesh(kelpGeo,kelpMat,60);
  const clumps=[];for(const s of [-1,1]){for(const z of [-8,-2,5,10])clumps.push([s*13.3,z]);clumps.push([s*8.5,-13.3]);}
  for(let i=0;i<60;i++){
    const [cx,cz]=clumps[i%10],h=5+4*lcg();
    tmp.position.set(cx+(lcg()-.5)*1.1,0,cz+(lcg()-.5)*1.1);tmp.rotation.set(0,lcg()*tau,0);tmp.scale.set(1,h/8,1);tmp.updateMatrix();
    kelp.setMatrixAt(i,tmp.matrix);
  }
  group.add(kelp);
  // Nine moon jellyfish on slow loops around the tank edge. Each instance is a bell plus eight
  // tentacle ribbons in one geometry (tentacles in a dimmer vertex colour), so the school is one draw.
  const bellGeo=new T.LatheGeometry([[0,.1],[.18,.12],[.3,.06],[.34,0],[.3,-.05],[.2,-.08],[0,-.06]].map(([r,y])=>new T.Vector2(r,y)),10);
  const jPos=[...bellGeo.attributes.position.array],jIdx=[...bellGeo.index.array],jCol=new Array(bellGeo.attributes.position.count*3).fill(1);
  for(let k=0;k<8;k++){
    const q=k*tau/8,base=jPos.length/3;
    for(let n=0;n<=5;n++){
      const w=.02*(1-n/5)+.004,r=.26+.03*sin(k+n),cx=cos(q)*r,cz=sin(q)*r;
      jPos.push(cx-w*sin(q),-.05-n*.22,cz+w*cos(q),cx+w*sin(q),-.05-n*.22,cz-w*cos(q));
      jCol.push(.73,.73,.73,.73,.73,.73);
      if(n<5)jIdx.push(base+n*2,base+n*2+1,base+n*2+2,base+n*2+1,base+n*2+3,base+n*2+2);
    }
  }
  const jellyGeo=new T.BufferGeometry();
  jellyGeo.setAttribute('position',new T.Float32BufferAttribute(jPos,3));jellyGeo.setAttribute('color',new T.Float32BufferAttribute(jCol,3));jellyGeo.setIndex(jIdx);
  const school=new T.InstancedMesh(jellyGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.62,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide}),9);
  // Instances move every frame: one fixed sphere over the jelly ring replaces per-frame bounds.
  school.boundingSphere=new T.Sphere(new T.Vector3(0,6.5,0),17);
  const jelly=Array.from({length:9},(_,i)=>({a:lcg()*tau,w:(.045+.012*(i%4))*(i%2?1:-1),r:13.2+.8*(lcg()*2-1),ph:lcg()*tau,sp:.17+.02*(i%5)}));
  jelly.forEach((j,i)=>school.setColorAt(i,color.set([0xc9b6ff,0x8ff0ff,0xffb5d6][i%3])));
  group.add(school);
  // The manta's soft shadow on the pavement: a stacked diamond silhouette.
  const silhouette=surface(g=>{
    g.canvas.width=g.canvas.height=128;g.clearRect(0,0,128,128);
    for(const grow of [6,4,2,0]){
      g.fillStyle='rgba(255,255,255,.25)';g.beginPath();
      g.moveTo(64,64-26-grow);g.lineTo(64+60+grow,64+8);g.lineTo(64+8,64+4+grow*.4);g.lineTo(64,64+44+grow);
      g.lineTo(64-8,64+4+grow*.4);g.lineTo(64-60-grow,64+8);g.closePath();g.fill();
    }
  });
  const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:silhouette,color:0x00070f,transparent:true,opacity:.3,depthWrite:false,toneMapped:false}));
  shade.position.y=.034;group.add(shade);
  // Pearl and ring for the manta egg: hidden until hooks 'manta' fire(t0); NEVER shows the end state.
  const pearl=new T.Mesh(new T.SphereGeometry(.12,16,12),new T.MeshBasicMaterial({color:0xfffaf0,toneMapped:false}));
  const halo=new T.Mesh(new T.RingGeometry(.2,.34,32),new T.MeshBasicMaterial({color:0xffd27a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
  pearl.position.set(0,.14,0);halo.rotation.x=-tau/4;halo.position.y=.036;
  pearl.visible=halo.visible=false;pearl.name='reef:pearl';halo.name='reef:ring';group.add(pearl,halo);
  let m0=null;
  hooks.set('manta',{fire(t0){m0=t0;}});
  const apex=new T.Vector3(0,3.2,0),puck=new T.Object3D();
  const flex=new Float32Array(27);
  const grade=10.6/10.5,norm=Math.hypot(1,grade);
  return t=>{
    const stroke=t*1.33;
    glints.offset.set(.012*t,.015*sin(.45*t));
    ray.position.set(3.5*sin(.22*t),6.65+.84*sin(.45*t),-3+1.6*sin(t*.29));
    if(m0!==null){
      // The manta swoops over the medallion for 4.5 s, then returns; NEVER leaves it swimming and the pearl lit.
      const u=t-m0,sw=sin(pi*clamp(u/4.5)),w=u>=4.5?0:sw*sw*(3-2*sw);
      ray.position.lerp(apex,w);
      pearl.visible=halo.visible=true;pearl.scale.setScalar(clamp(u/1.5));
    }
    ray.rotation.set(-.11+.08*cos(.45*t),.5*cos(.22*t),.17*cos(.4*t),'YXZ');
    shade.position.set(ray.position.x,.034,ray.position.z);shade.rotation.set(-pi/2,0,ray.rotation.y);
    const grow=1+(ray.position.y-6.65)*.045;
    shade.scale.set(6.6*grow,4.8*grow,1);shade.material.opacity=.26+.06*sin(t*.45);
    kelpTime.value=t;
    jelly.forEach((j,i)=>{
      const a=j.a+j.w*t,r=j.r+.8*sin(t*.31+i),c=cos(a),beat=.85+.15*sin(t*1.8+i*1.3);
      const x=r*sin(a),z=-r*c*(c>0?.62:1),y=6.5+2.5*sin(t*j.sp+j.ph);
      puck.position.set(x,y,z);puck.rotation.set(sin(t*.9+i)*.08,a,cos(t*.8+i*1.7)*.08);
      puck.scale.set(beat,.85+.3*sin(t*1.8+i*1.3+.6),beat);puck.updateMatrix();
      school.setMatrixAt(i,puck.matrix);
    });
    school.instanceMatrix.needsUpdate=true;
    for(let i=0;i<flex.length;i++){
      const u=i/26;
      flex[i]=u*u*2.13*sin(stroke-u*1.82);
    }
    for(let i=0;i<vertices.count;i++){
      const offset=flex[abs(Math.floor(i/25)%53-26)];
      vertices.setY(i,positions[i*3+1]+offset);
    }
    vertices.needsUpdate=true;
    plankton.position.y=1.4+sin(.44*t);
    swimmers.forEach(({a,r,h,scale},i)=>{
      const s=i<44?1:-1,angle=a+s*(.14*t-.74);
      // The schools rise and turn before crossing the entrance approach.
      const near=Math.max(0,-cos(angle)),lift=near*near;
      const tangent=Math.atan2(sin(angle)*(1-1.26*lift),cos(angle));
      const z=-r*cos(angle)*(1-.42*lift);
      // Dive beneath the elevated line and steer around the new displays.
      const dive=s<0?3.22*(1-T.MathUtils.smoothstep(Math.abs(z+2.3),1.6,5.1)):0;
      const y=(s>0?3.45:9.8)+h+sin(angle*3+t*.52)+lift*(s>0?5:2)-dive;
      // Leave room for both the narrow ramp and the expanded viewing pier.
      // Ease into the dive before the leading fish reaches the outer truss.
      const x=r*sin(angle),gap=Math.abs(z+Math.abs(x)*grade-9.6)/norm;
      const freeY=Math.max(y,5.08-1.85*T.MathUtils.smoothstep(Math.abs(z-1.45),3.2,5.4));
      const lowY=Math.min(freeY,5.27+.18*cos(t*.79+i));
      tmp.position.set(x,T.MathUtils.lerp(lowY,freeY,T.MathUtils.smoothstep(gap,2.75,5.42)),z);
      tmp.rotation.set(0,-tangent+(s<0?Math.PI:0)+sin(t*5+i)*.15,.14*cos(angle*3+t*.52),'YXZ');
      tmp.scale.setScalar(scale);tmp.updateMatrix();shoal.setMatrixAt(i,tmp.matrix);
    });
    shoal.instanceMatrix.needsUpdate=true;
  };
}
