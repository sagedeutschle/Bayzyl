import * as T from 'three';
import {createCar} from './vehicle.js';

// An arc-length table keeps the simulation independent of frame rate and pose interpolation.
const tau=Math.PI*2, N=768, V=(...args)=>new T.Vector3(...args);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mod=(x,n)=>(x%n+n)%n;
const skyline=V(0,1,0);
const curve=new T.CatmullRomCurve3(Array.from({length:96},(_,i)=>{
  const a=tau*i/96,r=177+33*Math.cos(3*a+.36)+14*Math.sin(5*a);
  return V(r*Math.sin(a),19*Math.sin(2*a+.1)+6*Math.cos(5*a+.4),r*Math.cos(a));
}),true);
curve.arcLengthDivisions=N*3;
const lap=curve.getLength(),unit=lap/N,total=lap*2;
const path=curve.getSpacedPoints(N).slice(0,N);
const frames=path.map((p,i)=>{
  const at=d=>path[mod(i+d,N)];
  const f=at(1).clone().sub(at(-1)).normalize();
  const r=f.clone().cross(skyline).normalize();
  const curve=at(6).clone().add(at(-6)).addScaledVector(p,-2).dot(r)/(36*unit*unit);
  const bend=clamp(curve*61,-1,1);
  r.applyAxisAngle(f,bend*.37);
  const up=r.clone().cross(f);
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,up,f.clone().negate()));
  return {p,f,r,up,q,bend};
});
const frame=s=>frames[mod(Math.round(s/unit),N)];
const spot=(b,x=0,y=0,z=0)=>b.p.clone().addScaledVector(b.r,x).addScaledVector(b.up,y).addScaledVector(b.f,z);
const boosts=[-1,1,1,0,-1,0,1,-1,-1,1,0,-1,1,0,-1,1];
const pad=n=>boosts[n%16]*4.35;
const padAt=n=>(n+.5)*lap/16;
const timeout=88*60;
const newShip=x=>({s:0,x,dx:0,v:20,pad:0,splits:[],hit:0,kick:0,boost:false,lock:false,finish:0});

export function initial(seed,duel,ghost){
  const best=!duel&&Array.isArray(ghost)&&ghost.length>1&&ghost.length<=timeout+1&&
    ghost[0]>0&&ghost[0]<=timeout&&ghost.slice(1).every((n,i)=>Number.isInteger(n)&&n>=0&&n<16*timeout&&
      (n&3)<3&&(i===0?n<16:(n>>4)>(ghost[i]>>4)))?ghost.slice():null;
  return {t:0,duel:!!duel,over:false,winner:null,score:[0,0],energy:[.78,.78],
    left:timeout/60,event:'',cars:[newShip(-2.55),newShip(best?-2.55:2.55)],length:total,
    best,cursor:1,record:[],seed:seed>>>0};
}
export function ghostFor(s){
  return !s.duel&&s.over&&s.cars[0].finish&&(!s.best||s.cars[0].finish<s.best[0])?[s.cars[0].finish,...s.record]:null;
}
function pilot(s,c){
  if(s.best){
    while(s.cursor+1<s.best.length&&(s.best[s.cursor+1]>>4)<=s.t)s.cursor++;
    const a=s.best[s.cursor];
    return {x:(a&3)-1,y:a&4?1:0,a:!!(a&8)};
  }
  // The pace ship prioritizes the inside apex between pads and saves charge for straights.
  const n=c.pad,b=frame(c.s+14).bend;
  const target=padAt(n)-c.s<28&&n%2!==1?pad(n):1.5*b;
  const error=target-c.x-.14*c.dx;
  return {x:Math.abs(error)>.43?Math.sign(error):0,y:0,a:Math.abs(b)<.62&&n%4===1};
}
export function step(s,inputs){
  if(s.over)return;
  s.event='';
  const drive=(c,i,control)=>{
    const steer=control?.x||0,brake=control?.y>0;
    if(!s.duel&&!i){
      const bits=steer+1+(brake?4:0)+(control?.a?8:0);
      if(!s.record.length||(s.record.at(-1)&15)!==bits)s.record.push(s.t*16+bits);
    }
    const b=frame(c.s).bend;
    if(c.hit)c.hit--;
    if(c.kick)c.kick--;
    if(s.energy[i]>.27)c.lock=false;
    const fire=!!control?.a&&!brake&&!c.lock&&c.hit<11;
    if(fire&&!c.boost&&!i)s.event='boost';
    c.boost=fire;
    s.energy[i]=clamp(s.energy[i]+(fire?-.0056:.00078),0,1);
    if(!s.energy[i])c.lock=true;
    const goal=(brake?26:i===1&&!s.duel&&!s.best?38:43)+(fire?17:0)+(c.kick?13:0);
    c.v+=clamp((goal-c.v)*.052,-.75,.30);
    c.dx+=(steer*13.8-b*4.6*(c.v/43)**2-c.dx)*.105;
    c.x+=c.dx/60;
    if(Math.abs(c.x)>6.33){
      const wall=Math.sign(c.x);
      c.x=6.31*wall;c.dx=-wall*7.8;
      if(!c.hit){c.v=Math.max(21,c.v*.61);c.hit=25;c.kick=0;if(!i)s.event='hit';}
    }
    // Arc length on the inside of a turn is shorter.
    c.s+=c.v/60/(1-b*c.x/61);
    if(c.s>=padAt(c.pad)){
      if(Math.abs(c.x-pad(c.pad))<1.94){
        c.kick=55;c.v+=5;s.energy[i]=Math.min(1,s.energy[i]+.24);
        if(!i)s.event='pickup';
      }
      c.pad++;
    }
    if(c.s>=(s.score[i]+1)*lap/8){
      c.splits.push(s.t+1);s.score[i]++;
      if(!i)s.event='score';
      if(s.score[i]===16)c.finish=s.t+1;
    }
  };
  drive(s.cars[0],0,inputs[0]);
  if(!s.cars[1].finish)drive(s.cars[1],1,s.duel?inputs[1]:pilot(s,s.cars[1]));
  s.t++;s.left=Math.max(0,(timeout-s.t)/60);
  const [a,b]=s.cars;
  if(a.finish||(s.duel&&b.finish)||s.t>=timeout){
    s.over=true;s.event='finish';
    s.winner=a.finish&&b.finish?(a.finish===b.finish?-1:a.finish<b.finish?0:1):a.s===b.s?-1:a.s>b.s?0:1;
  }
}

const ink=0x101c36,slate=0x293f61,brass=0xe39b4a,ivory=0xfff3cb,
  mint=0x42f5db,pink=0xff557f,gold=0xffbb26,blue=0x48bbff,glass=0x154782;
const fixed={p:V(),f:V(0,0,-1),r:V(1,0,0),up:skyline};
// Bake architectural details directly into two vertex-colored meshes per object.
function batch(group){
  const banks=[{v:[],c:[]},{v:[],c:[]}],color=new T.Color();
  function quad(col,lit,a,b,c,d){
    const bank=banks[+!!lit];color.set(col);
    for(const p of [a,b,d,b,c,d]){
      bank.v.push(p.x,p.y,p.z);bank.c.push(color.r,color.g,color.b);
    }
  }
  function bar(a,b,w,h,col,lit=false,normal=skyline){
    const f=b.clone().sub(a).normalize();
    let r=f.clone().cross(normal);
    if(r.lengthSq()<.0001)r=f.clone().cross(fixed.r);
    r.normalize();const u=r.clone().cross(f);
    const corners=p=>[-1,1].flatMap(i=>[-1,1].map(j=>p.clone().addScaledVector(r,w*.5*i).addScaledVector(u,h*.5*j)));
    const A=corners(a),B=corners(b);
    for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]])quad(col,lit,A[i],B[i],B[j],A[j]);
    quad(col,lit,A[0],A[1],A[3],A[2]);quad(col,lit,B[2],B[3],B[1],B[0]);
  }
  function finish(){
    return banks.map(({v,c},i)=>{
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(v,3));
      geom.setAttribute('color',new T.Float32BufferAttribute(c,3));
      const opts={vertexColors:true,side:T.DoubleSide};
      const material=i?new T.MeshBasicMaterial({...opts,toneMapped:false}):
        new T.MeshStandardMaterial({...opts,roughness:.43,metalness:.42,flatShading:true});
      const m=new T.Mesh(geom,material);group.add(m);return m;
    });
  }
  return {quad,bar,finish};
}
function circuit(scene){
  const {quad,bar,finish}=batch(scene);
  for(let i=0;i<N;i++){
    const a=frames[i],b=frames[(i+1)%N];
    const P=(x,y,z)=>spot(a,x,y,z);
    const strip=(x,y,lift,end,col,lit=false)=>quad(col,lit,P(x,y),P(lift,end),spot(b,lift,end),spot(b,x,y));
    for(let j=0;j<4;j++)strip(-7.8+j*3.9,0,-7.8+(j+1)*3.9,0,i%32<16?0x253855:0x213351);
    if(i%8<4)strip(-.06,.012,.06,.012,0x99b7df,true);
    if(i%8===0)quad(0x486189,false,P(-7.8,.007,0),P(7.8,.007,0),P(7.8,.007,.095),P(-7.8,.007,.095));
    for(const d of [-1,1]){
      const hue=d===1?pink:mint;
      strip(d*6.48,.014,d*6.6,.014,ivory,true);
      strip(d*6.66,.012,d*7.8,.012,i%6<3?hue:ink,i%6<3);
      strip(d*7.78,0,d*8,1.04,ink);
      strip(d*8,1.04,d*8.2,1.04,hue,true);
      strip(d*7.93,.69,d*7.97,.84,brass);
      strip(d*8.2,1.04,d*8.2,-1.34,slate);
      if(i%8===0){
        bar(P(d*8,-1),P(d*8,1.45),.4,.42,brass);
        bar(P(d*8,1),P(d*8,1.38),.45,.45,hue,true);
      }
      if(i%24===0&&Math.abs(a.bend)>.3&&Math.sign(a.bend)===-d){
        for(let h=-1;h<=1;h++){
          const u=d*11+h*1.65;
          bar(P(u,1.35),P(u-d,2.55),.34,.35,gold,true,a.f);
          bar(P(u,3.75),P(u-d,2.55),.34,.35,gold,true,a.f);
        }
      }
    }
    if(i%12===0){
      for(const d of [-1,1]){
        bar(P(6.01*d,.026,-1.02),P(6.01*d,.026,1.02),.075,.018,blue,true,a.up);
        for(let j=-1;j<=1;j++){
          const r=d*(5.68-.215*j);
          bar(P(r,.026,-1.02),P(r,.026,-.54),.075,.022,brass,true,a.up);
        }
      }
    }
    if(i%96===0){
      const color=i===0?gold:blue;
      for(const d of [-1,1]){
        const pts=[[8,-.6],[9.1,6],[6.5,9],[0,9.55]];
        for(const z of [-.8,.8]){
          bar(P(d*8.81,-1,z),P(d*9.84,6,z),.38,.32,slate,false,a.f);
          bar(P(d*9.84,6,z),P(d*5.41,9.9,z),.28,.22,slate,false,a.f);
          bar(P(d*5.41,9.9,z),P(0,10.57,z),.19,.18,ivory,true,a.f);
        }
        for(let step=1;step<7;step++){
          const xx=8+.18*step;
          bar(P(d*xx,step,-.83),P(d*(xx+.8),step,-.83),.21,.145,step%2?blue:ivory,true,a.f);
        }
        for(let j=1;j<pts.length;j++){
          const [x,y]=pts[j-1],[u,v]=pts[j];
          bar(P(d*x,y),P(d*u,v),1.3,1.05,brass,false,a.f);
          bar(P(d*x,y,-.6),P(d*u,v,-.6),.4,.24,color,true,a.f);
        }
        for(let j=0;j<5;j++)bar(P(d*(.5+j*.96),8.5,-.15),P(d*(1.1+j*.96),8.5,-.15),.3,.5,color,true,a.f);
      }
      for(let j=-9;j<9;j++)for(let k=0;k<2;k++)if((j+k)%2===0)
        quad(ivory,true,P(j*.8,.028,k*.8),P((j+1)*.8,.028,k*.8),P((j+1)*.8,.028,(k+1)*.8),P(j*.8,.028,(k+1)*.8));
    }
  }
  for(let n=0;n<16;n++){
    const s=padAt(n),x=pad(n);
    const p=(dx,z)=>onRoad(s+z,x+dx,V()).addScaledVector(frame(s+z).up,.024);
    for(let j=-2;j<3;j++){
      for(const d of [-1,1])quad(gold,true,p(d*1.64,j*1.84-1.55),p(0,j*1.84-.6),p(0,j*1.84+.48),p(d*1.64,j*1.84-.5));
    }
    for(const d of [-1,1])for(let z=-5;z<4;z+=1.5)
      quad(ivory,true,p(d*1.7,z),p(d*1.78,z),p(d*1.78,z+1.5),p(d*1.7,z+1.5));
  }
  finish();
}
function towers(scene){
  const {quad,bar,finish}=batch(scene);
  for(let i=0;i<80;i++){
    const b=frames[(i*10+6)%N],d=i%3?1:-1;
    const x=d*(25+27*Math.sin(i*.91)**2),h=6+34*(.5+.5*Math.sin(i*9.86));
    const led=[mint,pink,blue,ivory][i%4];
    const p=(xx,y)=>spot(b,x+xx,y,0);
    bar(p(0,-52),p(0,h),7,7,ink,false,b.f);
    bar(p(0,h),p(0,h+2),5,5,slate,false,b.f);
    bar(p(0,h+2),p(0,h+6),.24,.24,brass);
    bar(p(0,h+6),p(0,h+6.6),.34,.34,led,true);
    for(let j=0;j<8;j++)bar(p(0,h-1-j*2),p(0,h-.7-j*2),7.15,7.15,j%3?glass:led,j%3===0,b.f);
    for(const s of [-1,1])bar(spot(b,x+s*3.6,-12,-3.45),spot(b,x+s*3.6,h,-3.45),.17,.16,led,true);
    for(const orientation of [-1,1]){
      const wall=(u,v)=>spot(b,x+u,v,orientation*3.52);
      bar(wall(-2.87,h-21),wall(-2.87,h-1.1),.14,.14,brass,false,b.f);
      bar(wall(2.87,h-21),wall(2.87,h-1.1),.14,.14,brass,false,b.f);
      for(let k=0;k<15;k++){
        const offset=((k*13+i*3)%5)-2;
        quad(k%3?0xb2deff:gold,true,wall(offset-.33,h-3.9-k),wall(offset+.33,h-3.9-k),
          wall(offset+.33,h-3.67-k),wall(offset-.33,h-3.67-k));
      }
    }
    bar(p(0,h+.27),p(0,h+.69),6.72,6.72,brass,false,b.f);
    bar(p(0,h+1),p(0,h+1.28),5.94,5.94,led,true,b.f);
    if(i%4===0){
      bar(spot(b,0,-1),spot(b,0,-48),4,5,ink);
      bar(spot(b,0,-8),p(0,-26),1.58,2.12,brass);
      bar(spot(b,0,-9),p(0,-27),.26,.26,led,true);
    }
  }
  finish();
}
// Match the exact ABD, BCD split of each track strip. On a changing bank a
// single centerline tangent leaves one axle floating near the guard rails.
function onRoad(s,x,out){
  const u=mod(s/unit,N),i=Math.floor(u),t=u-i,a=frames[i],b=frames[(i+1)%N];
  const left=3.9*clamp(Math.floor(x/3.9),-2,1);
  // Diagonal between the near right and far left vertices.
  const far=t*left+Math.max(0,x-left-3.9*(1-t));
  return out.copy(a.p).multiplyScalar(1-t).addScaledVector(b.p,t)
    .addScaledVector(a.r,x-far).addScaledVector(b.r,far);
}
function chassis(){
  const fl=V(),fr=V(),rl=V(),rr=V(),right=V(),back=V(),up=V(),basis=new T.Matrix4();
  const samples=[fl,fr,rl,rr].map(p=>({p,s:0,x:0}));
  return (group,c,bend,axles)=>{
    const angle=clamp(Math.atan2(c.dx,c.v)*.64,-.26,.26);
    const sin=Math.sin(angle),cos=Math.cos(angle),scale=1-bend*c.x/61;
    for(let i=0;i<4;i++){
      const {x,z}=axles[i].position,tire=samples[i];
      tire.s=c.s-(z*cos+x*sin)/scale;
      tire.x=c.x-z*sin+x*cos;
      onRoad(tire.s,tire.x,tire.p);
    }
    group.position.copy(fl).add(fr).add(rl).add(rr).multiplyScalar(.25);
    back.copy(rl).add(rr).sub(fl).sub(fr).normalize();
    right.copy(fr).add(rr).sub(fl).sub(rl);
    up.crossVectors(back,right).normalize();
    right.crossVectors(up,back);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,back));
    // A rigid chassis spans both axles. Suspension takes up the small
    // difference between the fitted plane and each patch of banked road.
    for(let i=0;i<4;i++){
      const wheel=axles[i].position,{s,x,p}=samples[i],f=frame(s);
      p.sub(group.position).addScaledVector(right,-wheel.x).addScaledVector(back,-wheel.z);
      onRoad(s-p.dot(f.f)/scale,x-p.dot(f.r),p);
      wheel.y=.49+p.sub(group.position).dot(up);
    }
  };
}
function readPose(s,pose){
  const u=mod(s/unit,N),i=Math.floor(u),a=frames[i],b=frames[(i+1)%N];
  pose.p.lerpVectors(a.p,b.p,u-i);pose.r.lerpVectors(a.r,b.r,u-i);pose.up.lerpVectors(a.up,b.up,u-i);
  pose.f.lerpVectors(a.f,b.f,u-i);
}
const scratch=()=>({p:V(),r:V(),f:V(),up:V()});
export function createView(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.12,395);
  scene.fog=new T.FogExp2(0x18244d,.0058);
  scene.add(new T.HemisphereLight(0xd5e8ff,0x9455b9,1.85));
  const sun=new T.DirectionalLight(0xffe6bc,3.4);sun.position.set(5,11,7);scene.add(sun);
  const rim=new T.DirectionalLight(0x59baff,2.8);rim.position.set(-4,3,-6);scene.add(rim);
  circuit(scene);towers(scene);
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const vehicles=[mint,pink].map(team=>{
    const car=createCar({detail:false,paint:team,team});
    scene.add(car.group);
    return {car,team,paint:team,boost:0,steer:0,brake:0,v:0,dx:0};
  });
  const here=scratch(),ahead=scratch(),look=V(),straight=V(),place=chassis();
  let prev=null,tick=-1,localPaint=null,side=0;
  function resize(w,h){camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}
  function paint(){
    for(let i=0;i<2;i++){
      const obj=vehicles[i],color=i===side?localPaint??obj.team:obj.team;
      if(obj.paint!==color){obj.car.setPaint(color);obj.paint=color;}
    }
  }
  function setPaint(color){localPaint=color;paint();}
  function draw(s,local=0){
    if(local!==side){side=local;paint();}
    const driver=s.cars[local],narrow=clamp((1.5-camera.aspect)/.9,0,1);
    const dt=s.t-tick,snap=s!==prev||dt<0||dt>7,quiet=reduced?.matches;
    const blend=snap?1:1-Math.exp(-.38*dt);
    for(let i=0;i<2;i++){
      const c=s.cars[i],obj=vehicles[i],{group}=obj.car,bend=frame(c.s).bend;
      const ds=c.s-driver.s,dx=Math.abs(c.x-driver.x);
      // Fade the other racer only when the two footprints would overlap.
      const gap=Math.max(Math.abs(ds)/4.35,dx/2.92);
      const alpha=i===local?1:clamp((gap-.20)/.80,0,1)**3;
      group.visible=i===local||(ds>-3&&alpha>.005);
      place(group,c,bend,obj.car.axles);
      // Solo runs already record exact input. Infer steering from lateral
      // acceleration for room play without changing the simulation or tape.
      const bits=s.duel||!s.t?null:i?s.best?.[s.cursor]:s.record.at(-1);
      const accel=snap||!dt?0:(c.dx-obj.dx)/(.105*dt);
      const steer=bits!=null?(bits&3)-1:clamp((c.dx+accel+bend*4.6*(c.v/43)**2)/13.8,-1,1);
      const braking=bits!=null?bits&4:(c.v<31&&s.t>40)||(!snap&&c.v<obj.v-.32*dt&&!c.boost);
      obj.steer+=(-.34*steer-.036*bend-obj.steer)*blend;
      obj.boost+=((c.boost||c.kick?1:0)-obj.boost)*blend;
      obj.brake+=((braking||c.hit?1:0)-obj.brake)*blend;
      obj.dx=c.dx;obj.v=c.v;
      obj.car.pose({distance:c.s,steer:obj.steer,boost:obj.boost,brake:obj.brake,
        lean:quiet?0:-obj.steer*.24,time:s.t/60,alpha});
    }
    prev=s;tick=s.t;
    readPose(driver.s,here);readPose(driver.s+13,ahead);
    // Establish both grid slots on phones, then draw in behind the driver.
    const grid=clamp(Math.min(1-driver.s/29,1-(Math.abs(driver.x)-2.55)/2.4),0,1);
    const launch=grid*grid*(3-2*grid)*clamp((.92-camera.aspect)/.31,0,1);
    const follow=driver.x*(1-launch);
    camera.fov=54+narrow*20+(quiet?0:clamp((driver.v-45)*.18,0,5));camera.updateProjectionMatrix();
    camera.position.copy(here.p).addScaledVector(here.f,-9.05-1.6*narrow-launch*clamp(6.45/camera.aspect-10.4,0,6))
      .addScaledVector(here.r,follow*(.80+.21*narrow)+(quiet?0:driver.hit*.004*Math.sin(s.t*2)))
      .addScaledVector(here.up,4.04+1.05*narrow+.56*launch);
    camera.up.copy(skyline).lerp(here.up,quiet?.28:.61);
    look.copy(ahead.p).addScaledVector(ahead.r,follow*(.54+.45*narrow)).addScaledVector(ahead.up,.08+.55*narrow);
    // On tall screens keep the car near the center, including at full lock.
    straight.copy(here.p).addScaledVector(here.f,13).addScaledVector(here.r,follow).addScaledVector(here.up,.55);
    look.lerp(straight,narrow*.67);
    camera.lookAt(look);
  }
  return {scene,camera,resize,draw,setPaint};
}
