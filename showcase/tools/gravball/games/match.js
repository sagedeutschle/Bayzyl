// Fixed 60 Hz. The contact solver substeps twice per tick, independent of rendering.
import {Vector3 as V,Quaternion as Q} from 'three';
import {driveBot} from './opponent.js';
export const R=1.43,GOAL=14,ROOF=32;
const dt=1/120,up=new V(0,1,0),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),toward=(a,b,n)=>a+clamp(b-a,-n,n);
const path=(x)=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const vec=p=>new V(p.x,p.y,p.z),vel=p=>new V(p.vx,p.vy,p.vz);
function pos(p,v){p.x=v.x;p.y=v.y;p.z=v.z}
function speed(p,v){p.vx=v.x;p.vy=v.y;p.vz=v.z}
import {collect,pads} from './boost.js';
export {pads};
// Signed clearance with an inward normal, including the recessed goal, crossbar,
// rounded corners and the quarter-pipe transition from the floor.
export function surface(x,y,z){
  const X=Math.abs(x),Z=Math.abs(z),sx=Math.sign(x)||1,sz=Math.sign(z)||1;
  const a=X-48,b=Z-64;
  let nx=0,ny=0,nz=0,d;
  if(a>0&&b>0){
    const l=Math.hypot(a,b);d=16-l;nx=-sx*a/l;nz=-sz*b/l;
  }else if(a>b){d=64-X;nx=-sx}
  else{d=80-Z;nz=-sz}
  let radius=6;
  if(Z>60&&X<20){
    radius=6*path((X-14)/6);
    const jamb=GOAL-X,bar=10-y,edge=Math.min(jamb,bar);
    if(edge>0&&d>0){
      const l=Math.hypot(d,edge);
      nx=jamb<bar?-sx*edge/l:0;ny=jamb<bar?0:-edge/l;
      nz=-sz*d/l;d=l;
    }else if(edge>d){
      d=edge;nx=jamb<bar?-sx:0;ny=jamb<bar?0:-1;nz=0;
    }
    if(94-Z<d){d=94-Z;nx=0;ny=0;nz=-sz}
  }
  if(radius>.001&&d<radius&&y<radius){
    const mx=radius-d,my=radius-y,len=Math.hypot(mx,my);
    nx*=mx/len;nz*=mx/len;ny=my/len;d=radius-len;
  }else if(y<d){d=y;nx=0;ny=1;nz=0}
  if(ROOF-y<d){d=ROOF-y;nx=0;ny=-1;nz=0}
  return {d,n:new V(nx,ny,nz)};
}
const car=(seat)=>{
 const side=seat%2,row=seat>>1;
 return {seat,side,x:[0,-23,23][row]*(side?-1:1),y:0,z:(side?-1:1)*(row?54:45),vx:0,vy:0,vz:0,yaw:side?Math.PI:0,
  fx:0,fy:0,fz:side?1:-1,nx:0,ny:1,nz:0,ground:true,jumps:0,jumpHeld:false,air:0,detach:0,
  pitch:0,steer:0,travel:0,speed:0,boost:0,burst:0,boostHeld:false,drift:0,brake:0,hit:0,juice:-100,full:false};
};
function reset(s){
  s.p=Array.from({length:2*s.size},(_,i)=>car(i));s.bot={};s.kick=0;s.round++;
  s.ball={x:0,y:R,z:0,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,qx:0,qy:0,qz:0,qw:1};
  s.locations=pads;s.energy=s.p.map(()=>s.practice?1:.34);s.pads=pads.map(()=>0);s.scored=-1;s.lastTouch=-1;s.lastHit=-50;
  s.trail=[];s.effects=[];s.pause=0;
}
export function initial(seed=17,duel=false,size=1){
  size=[1,2,3].includes(size)?size:1;
  const duration=[0,75,120,150][size];
  const s={t:0,seed:seed>>>0,duel:!!duel,practice:false,size,duration,left:duration,extra:false,round:0,over:false,winner:null,score:[0,0],event:''};
  reset(s);return s;
}
export function kickoff(s){if(s.practice)reset(s)}
function fx(s,type,v,i){
  s.effects.push({type,x:v.x,y:v.y,z:v.z,at:s.t,team:i%2});
  if(s.effects.length>12)s.effects.shift();
  if(!s.event||type==='score')s.event=type;
}
export const forward=p=>new V(p.fx,p.fy,p.fz);
export const normal=p=>new V(p.nx,p.ny,p.nz);
function axes(p,f,n){
  p.nx=n.x;p.ny=n.y;p.nz=n.z;p.fx=f.x;p.fy=f.y;p.fz=f.z;
  if(f.x*f.x+f.z*f.z>.0001)p.yaw=Math.atan2(f.x,-f.z);
}
function settle(p,f,n,v,newUp){
  const q=new Q().setFromUnitVectors(n,newUp);
  f.applyQuaternion(q).projectOnPlane(newUp).normalize();
  v.applyQuaternion(q).projectOnPlane(newUp);
  n.copy(newUp);
}
const flat=p=>new V(Math.sin(p.yaw),0,-Math.cos(p.yaw));
function updateCar(s,i,control,sub){
  const p=s.p[i],u=control||{},gas=-(u.y||0),turn=u.x||0;
  const v=vel(p),o=vec(p),n=normal(p),f=forward(p);
  const isJump=u.j&&!p.jumpHeld;
  p.jumpHeld=!!u.j;p.detach=Math.max(0,p.detach-1);p.hit=Math.max(0,p.hit-dt);
  // Cover even a single-tick tap. A long hold still ends on release.
  if(u.a&&!p.boostHeld)p.burst=16;
  p.boostHeld=!!u.a;
  const jet=(p.boostHeld||p.burst>0)&&s.energy[i]>.001;
  if(p.burst>0)p.burst--;
  if(jet&&p.boost<.008&&s.t-(p.lastBoost??-30)>17){s.event='boost';p.lastBoost=s.t}
  p.boost=toward(p.boost,jet?1:0,dt*(jet?7.4:5.5));
  s.energy[i]=s.practice?1:clamp(s.energy[i]+dt*(jet?-1/3:0),0,1);
  p.steer+=(turn-p.steer)*.222;
  const vs=v.dot(f);
  p.brake=toward(p.brake,gas<0&&vs>0?1:0,dt*6);
  p.drift=toward(p.drift,p.ground&&u.d?1:0,dt*8);
  if(isJump&&(p.ground||p.jumps<2&&p.air<1.65)){
    const ground=p.ground;
    p.ground=false;p.jumps=ground?1:2;p.detach=17;p.air=0;p.pitch=0;
    if(ground){v.addScaledVector(n,11.65);o.addScaledVector(n,.045)}
    else{
      v.y=Math.max(v.y,0)+8.6;
      v.addScaledVector(f,gas*4.4).addScaledVector(new V().crossVectors(f,n),turn*4);
    }
    fx(s,'jump',o,i);
  }
  if(p.ground){
    const rate=3.08-1.47*Math.min(1,Math.abs(vs)/26)+p.drift*1.02;
    const sign=vs<-.75&&!u.d?-1:1;
    f.applyAxisAngle(n,-p.steer*rate*sign*dt).projectOnPlane(n).normalize();
    const right=new V().crossVectors(f,n),lat=v.dot(right);
    v.addScaledVector(right,-lat*dt*(14.8-12.2*p.drift));
    const throttle=jet?1:gas;
    let dv=0;
    if(!throttle)dv=toward(vs,0,dt*(5.4+Math.abs(vs)*.08))-vs;
    else if(vs*throttle<0)dv=throttle*dt*42;
    else if(throttle>0)dv=(vs<26?Math.min(21*dt,26-vs):jet?0:-Math.min(vs-26,6*dt));
    else dv=-Math.max(0,Math.min(16*dt,vs+12));
    v.addScaledVector(f,dv+(jet?28*dt:0));
    v.y-=dt*18;v.projectOnPlane(n);
    if(n.y<.18&&(o.y>26.3||v.length()<3.3&&o.y>6.05)){
      p.ground=false;p.air=0;p.jumps=1;p.detach=22;v.addScaledVector(n,5.7);
    }
  }else{
    p.air+=dt;v.y-=dt*21;
    p.yaw+=turn*dt*2.32;
    const pitch=toward(p.pitch,gas*(jet?.88:.38),dt*3.5);
    p.pitch=pitch;
    const target=flat(p).multiplyScalar(Math.cos(pitch));target.y=Math.sin(pitch);
    const blend=Math.min(1,dt*(p.air>.24?10:6));
    f.lerp(target,blend).normalize();
    const right=new V(Math.cos(p.yaw),0,Math.sin(p.yaw));
    n.crossVectors(right,f).normalize();
    if(n.y<-.03)n.negate();
    v.addScaledVector(f,dt*(jet?30:gas*3.2));v.multiplyScalar(1-.08*dt);
  }
  v.clampLength(0,42);o.addScaledVector(v,dt);
  for(let pass=0;pass<2;pass++){
    const {d,n:k}=surface(o.x,o.y,o.z);
    if(k.y<-.45){
      if(d<1.54){o.addScaledVector(k,1.54-d);const vn=v.dot(k);if(vn<0)v.addScaledVector(k,-1.25*vn)}
      continue;
    }
    if(p.ground&&k.y>.9&&n.y<.6&&d<=.16){
      // At a square goal jamb the side plane can end abruptly at the floor.
      // Transport the wheels into the new tangent, even at a right angle.
      o.addScaledVector(k,-d);
      settle(p,f,n,v,k);p.pitch=0;p.air=0;p.jumps=0;
      break;
    }
    if(p.ground&&d<.33&&n.dot(k)>.59){
      o.addScaledVector(k,-d);
      settle(p,f,n,v,k);p.pitch=0;
      break;
    }
    if(p.ground&&d>.33){p.ground=false;p.jumps=1;p.air=0}
    if(d>.002)break;
    o.addScaledVector(k,-d);
    const approach=v.dot(k);
    if(!p.ground&&!p.detach&&approach<=.15&&k.y>=.24){
      v.projectOnPlane(k);n.copy(k);
      f.copy(flat(p)).projectOnPlane(k).normalize();
      p.ground=true;p.jumps=0;p.air=0;p.pitch=0;
      if(approach<-7)fx(s,'land',o,i);break;
    }
    if(approach<0)v.addScaledVector(k,-approach*1.48);
    if(k.y<.16)o.addScaledVector(k,.075);
  }
  // The recessed net is playable but the car cannot lodge inside its back panel.
  if(Math.abs(o.z)>91.55){
    o.z=Math.sign(o.z)*91.55;
    if(v.z*o.z>0)v.z*=-.3;
  }
  // Test the upper envelope independently. Near a sidewall the closest
  // surface can be the wall even when the roof already intersects the car.
  const roofSpace=1.71*Math.abs(n.y)+2.18*Math.abs(f.y)+1.34*Math.abs(f.z*n.x-f.x*n.z)+.1;
  if(o.y>ROOF-roofSpace){
    o.y=ROOF-roofSpace;
    if(v.y>0)v.y*=-.32;
    if(p.ground){p.ground=false;p.detach=16;p.jumps=1;p.air=0;v.addScaledVector(n,6)}
  }
  if(o.y<.08&&n.y<.48&&p.ground){
    settle(p,f,n,v,up);o.y=0;p.air=0;p.jumps=0;p.pitch=0;
  }
  p.speed=v.dot(f);p.travel+=p.ground?p.speed*dt:p.speed*dt*.85;
  axes(p,f,n);pos(p,o);speed(p,v);
  const key=collect(s,i);
  if(key>=0){
    p.juice=s.t;p.full=pads[key][2];fx(s,'pickup',o,i);
  }
}
function carImpact(s,a,b){
  if((a.x-b.x)**2+(a.z-b.z)**2>24)return;
  const va=vel(a),vb=vel(b),oa=vec(a),ob=vec(b);
  if(oa.distanceToSquared(ob)>24)return;
  let best=10,axis;
  for(const u of [-.76,.76])for(const w of [-.76,.76]){
    const delta=ob.clone().addScaledVector(forward(b),w).sub(oa).addScaledVector(forward(a),-u);
    delta.y*=1.38;
    const length=delta.length();
    if(length<best){axis=delta.normalize();best=length}
  }
  if(best>=2.49)return;
  if(best<.001)axis.set(1,0,0);
  const j=Math.max(0,(va.clone().sub(vb)).dot(axis)*.72);
  const shift=Math.max(0,(2.49-best)*.502);
  oa.addScaledVector(axis,-shift);ob.addScaledVector(axis,shift);
  va.addScaledVector(axis,-j);vb.addScaledVector(axis,j);
  if(j>3){a.hit=b.hit=.18;fx(s,'hit',oa.clone().lerp(ob,.5),-1)}
  for(const [p,o,v] of [[a,oa,va],[b,ob,vb]]){
    const h=surface(o.x,o.y,o.z);
    if(h.d<0||p.ground&&h.d<.3)o.addScaledVector(h.n,-h.d);
    if(p.ground)v.projectOnPlane(normal(p));
    pos(p,o);speed(p,v);
  }
}
function strike(s,i,o,v){
  const p=s.p[i],n=normal(p),f=forward(p),right=new V().crossVectors(f,n);
  const hub=vec(p).addScaledVector(n,.78),to=o.clone().sub(hub);
  if(to.lengthSq()>20.25)return;
  const nearest=hub.clone().addScaledVector(right,clamp(to.dot(right),-1.23,1.23))
    .addScaledVector(f,clamp(to.dot(f),-2.035,2.035)).addScaledVector(n,clamp(to.dot(n),-.66,.62));
  const dir=o.clone().sub(nearest),l=dir.length();
  if(l>=R)return;
  if(l<.001)dir.copy(to.lengthSq()>.001?to.normalize():n);else dir.divideScalar(l);
  o.addScaledVector(dir,R-l+.001);
  const cv=vel(p),towardBall=cv.clone().sub(v).dot(dir);
  if(towardBall<.01)return;
  const push=1.46*towardBall;
  const hitSpeed=Math.max(0,cv.dot(dir));
  v.addScaledVector(dir,push);
  if(p.ground&&dir.y>=-.1&&dir.y<.28)v.y+=hitSpeed*.152+Math.min(1.3,.18*hitSpeed);
  v.addScaledVector(f,Math.max(0,dir.dot(f))*.064*hitSpeed);
  cv.addScaledVector(dir,-push*.115);
  if(p.ground)cv.projectOnPlane(n);speed(p,cv);
  s.lastTouch=i;
  if(s.t-s.lastHit>3&&towardBall>1){s.lastHit=s.t;fx(s,'hit',nearest,i)}
}
function freeBall(s){
  const b=s.ball,o=vec(b),v=vel(b);
  v.y-=15*dt;v.multiplyScalar(1-.041*dt);
  o.addScaledVector(v,dt);
  for(let i=0;i<(s.practice?1:s.p.length);i++)strike(s,i,o,v);
  v.clampLength(0,53);
  for(let k=0;k<4;k++){
    const h=surface(o.x,o.y,o.z);
    if(h.d>=R-.000001)break;
    o.addScaledVector(h.n,R-h.d+.000001);
    const vn=v.dot(h.n);
    if(vn<0){
      const bounce=h.n.y>.9&&-vn<1.37?0:.752;
      v.addScaledVector(h.n,-vn*(1+bounce));
      if(vn<-7)fx(s,'bounce',o,-1);
      if(!bounce)v.multiplyScalar(1-.24*dt);
    }
  }
  const spin=new V(v.z/R,0,-v.x/R);
  const q=new Q(b.qx,b.qy,b.qz,b.qw);
  if(spin.lengthSq()>.00001)q.premultiply(new Q().setFromAxisAngle(spin.clone().normalize(),spin.length()*dt)).normalize();
  b.qx=q.x;b.qy=q.y;b.qz=q.z;b.qw=q.w;
  pos(b,o);speed(b,v);
  if(Math.abs(o.z)>=80+R&&Math.abs(o.x)<GOAL&&o.y<10){
    const team=o.z<0?0:1;s.score[team]++;s.scored=team;s.pause=92;fx(s,'score',o,team);
  }
}
const idle={x:0,y:0,a:false,j:false,d:false};
export function step(s,inputs){
  if(s.over)return;
  s.t++;s.event='';
  if(!s.practice)s.left=Math.max(0,s.duration-s.t/60);
  if(s.pause){
    if(--s.pause===0)reset(s);
  }else{
    const count=s.practice?1:s.p.length;
    const controls=[];
    for(let seat=0;seat<count;seat++){
      const cpu=s.humans?!s.humans.includes(seat):seat>=(s.duel?2:1);
      controls.push(cpu&&!s.practice?driveBot(s,seat):inputs[seat]||idle);
    }
    s.kick++;
    for(let j=0;j<s.pads.length;j++)if(s.pads[j])s.pads[j]--;
    for(let sub=0;sub<2;sub++){
      for(let k=0;k<count;k++)updateCar(s,k,controls[k],sub);
      for(let k=1;k<count;k++)for(let j=0;j<k;j++)carImpact(s,s.p[j],s.p[k]);
      freeBall(s);if(s.pause)break;
    }
    if(s.t%2===0){s.trail.unshift([s.ball.x,s.ball.y,s.ball.z]);if(s.trail.length>18)s.trail.pop()}
    while(s.effects.length&&s.t-s.effects[0].at>96)s.effects.shift();
  }
  // Sudden death for tied matches, with a bounded clock for local rooms.
  if(!s.practice&&!s.extra&&s.left<=0&&s.score[0]===s.score[1]){
    s.extra=true;s.duration+=60;s.left=60;
  }
  if(!s.practice&&(s.left<=0||(s.extra&&s.score[0]!==s.score[1])||Math.max(...s.score)>=5)){
    s.over=true;s.winner=s.score[0]===s.score[1]?-1:s.score[0]>s.score[1]?0:1;
    if(!s.pause)s.event='finish';
  }
}
