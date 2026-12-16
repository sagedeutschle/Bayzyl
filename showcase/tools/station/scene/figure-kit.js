// Human figure kit (Lane 2). Welded loft shapes in two geometry tiers, soft
// contact discs, deterministic wardrobes and the shared role loops. Every
// function here is pure in its arguments; nothing here draws random numbers.
import * as THREE from 'three';

const {PI,sin,cos,abs,min,max}=Math;

// ---------------------------------------------------------------- C1: loft
// Ring tuple [h,rx,rz=rx,zc=0,xc=0]. Axis 'y' runs h along y with zc along z.
// Axis 'z' runs h along z and zc lifts the ring along y (toe spring). Seam
// vertices are welded with a modulo, so triangles are (rings-1)*seg*2 plus
// seg per cap. Radii under .02 are floored so normals stay non-zero.
export function loft(T,seg,rings,{caps='none',axis='y'}={}){
  const n=rings.length,pos=[],idx=[];
  for(let j=0;j<n;j++){
    let [h,rx,rz=rx,zc=0,xc=0]=rings[j];
    if(rx<.02&&rz<.02)rx=rz=.02;
    for(let k=0;k<seg;k++){
      const a=k*PI*2/seg,x=xc+rx*sin(a),c=zc+rz*cos(a);
      if(axis==='z')pos.push(x,c,h);else pos.push(x,h,c);
    }
  }
  // Rings that run downward, and the z axis, mirror the winding.
  const flip=(rings[n-1][0]<rings[0][0])!==(axis==='z');
  for(let j=1;j<n;j++)for(let k=0;k<seg;k++){
    const i=j*seg+k,m=j*seg+(k+1)%seg;
    if(flip)idx.push(i-seg,m,m-seg,i-seg,i,m);
    else idx.push(i-seg,m-seg,m,i-seg,m,i);
  }
  const top=rings[0][0]>rings[n-1][0]?0:n-1,bottom=top?0:n-1;
  const cap=(j,up)=>{
    const [h,,,zc=0,xc=0]=rings[j],c=pos.length/3;
    if(axis==='z')pos.push(xc,zc,h);else pos.push(xc,h,zc);
    // (c,k,k+1) faces +y on the y axis and -z on the z axis.
    const sign=(axis==='y')===up;
    for(let k=0;k<seg;k++){
      const a=j*seg+k,b=j*seg+(k+1)%seg;
      if(sign)idx.push(c,a,b);else idx.push(c,b,a);
    }
  };
  if(caps==='top'||caps==='both')cap(top,true);
  if(caps==='bottom'||caps==='both')cap(bottom,false);
  const g=new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  return g;
}

// Feathered contact disc: a centre fan and two rings, 16 segments, 48
// triangles. The RGBA colours carry the falloff; the instance tint is applied
// by the caller. Faces +z like CircleGeometry.
export function softDisc(T,seg=16,stops=[[0,.66],[.45,.40],[1,0]]){
  const pos=[0,0,0],col=[1,1,1,stops[0][1]],idx=[];
  for(let r=1;r<stops.length;r++){
    for(let k=0;k<seg;k++){
      const a=k*PI*2/seg;
      pos.push(sin(a)*stops[r][0],cos(a)*stops[r][0],0);col.push(1,1,1,stops[r][1]);
    }
  }
  for(let k=0;k<seg;k++)idx.push(0,1+(k+1)%seg,1+k);
  for(let r=1;r<stops.length-1;r++){
    const lo=1+(r-1)*seg,hi=1+r*seg;
    for(let k=0;k<seg;k++){
      const m=(k+1)%seg;
      idx.push(lo+k,lo+m,hi+m,lo+k,hi+m,hi+k);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===2?1:0),3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,4));
  return g;
}

const R={
  skull:[[-1,.05,.07,.40],[-.93,.30,.30,.37],[-.78,.52,.50,.28],[-.55,.76,.76,.16],[-.25,.95,.96,.03],[.10,1,1,-.02],[.45,.97,.97,-.05],[.78,.76,.78,-.07],[1,.08,.09,-.08]],
  torso:[[-1,.82,.78],[-.82,.86,.80],[-.5,.78,.72],[-.1,.93,.80],[.35,1,.78],[.72,1.02,.66],[.9,.62,.46],[1,.2,.2]],
  gownA:[[.5,.52,.50],[.44,.56,.53],[.25,.66,.62],[0,.78,.74],[-.25,.89,.86],[-.46,1,.97],[-.5,.98,.95]],
  gownM:[[.5,.52,.50],[.38,.50,.48],[.12,.46,.44],[-.12,.50,.48],[-.30,.66,.63],[-.46,.98,.95],[-.5,.96,.93]],
  limb:[[.5,.86],[.44,1],[.05,.94],[-.42,.80],[-.5,.70]],
  hand:[[.5,.6,.5],[.3,.9,.62],[-.1,1,.6],[-.4,.7,.45],[-.5,.08,.06]],
  shoe:[[-.5,.5,.42],[-.35,.9,.6],[0,1,.62],[.3,.9,.5,.04],[.45,.6,.35,.08],[.5,.1,.08,.08]]
};
// Ring tables are exported so a crowd can loft a lighter variant of a shape
// from the same profile (RINGS.limb, RINGS.skull, ...).
export const RINGS=R;
export const pick=(rings,ix)=>ix.map(i=>rings[i]);
const grade=(rings,fn)=>rings.map((r,i)=>fn([...r],i));

// Called once per crowd module: floor.js clear() disposes geometries on a
// rebuild, so every call returns fresh objects.
export function figureKit(T){
  const skull=loft(T,12,R.skull);
  const torsoRings=R.torso;
  const gown=grade(torsoRings,(r,i)=>{
    if(i===2){r[1]*=.85;r[2]=(r[2]??r[1])*.90}
    if(i===4||i===5){r[2]=(r[2]??r[1])*1.08}
    return r;
  });
  const band=new T.CylinderGeometry(1,1,1,12,1,true);
  const near={
    skull,
    scalp:loft(T,12,grade(R.skull.slice(4),r=>{r[1]*=1.07;r[2]=(r[2]??r[1])*1.07;return r})),
    torsoSuit:loft(T,12,torsoRings,{caps:'both'}),
    torsoGown:loft(T,12,gown,{caps:'both'}),
    gownA:loft(T,14,R.gownA,{caps:'top'}),
    gownM:loft(T,14,R.gownM,{caps:'top'}),
    limb:loft(T,10,R.limb,{caps:'both'}),
    hand:loft(T,6,R.hand),
    shoe:loft(T,8,R.shoe,{axis:'z'}),
    band
  };
  const far={
    skull:loft(T,8,pick(R.skull,[0,2,4,6,8])),
    scalp:loft(T,8,pick(grade(R.skull.slice(4),r=>{r[1]*=1.07;r[2]=(r[2]??r[1])*1.07;return r}),[0,2,4])),
    torsoSuit:loft(T,8,pick(torsoRings,[0,2,4,5,7]),{caps:'both'}),
    torsoGown:loft(T,8,pick(gown,[0,2,4,5,7]),{caps:'both'}),
    gownA:loft(T,8,pick(R.gownA,[0,3,5,6]),{caps:'top'}),
    gownM:loft(T,8,pick(R.gownM,[0,3,5,6]),{caps:'top'}),
    limb:loft(T,6,pick(R.limb,[0,2,4]),{caps:'both'}),
    band
  };
  return {near,far,band};
}

// Which geometry tier a crowd actor uses. The gallery and bridge loops in
// revelers.js are far; populate(), rides and every guests.js actor are near.
export const tierFor=where=>where==='gallery'||where==='bridge'?'far':'near';

// ------------------------------------------------------------ C2: wardrobe
export const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export const win=(u,a,b,f=.03)=>smooth((u-a)/f)*(1-smooth((u-b)/f));
const frac=x=>x-Math.floor(x);
// u(0) lies in the rest window [r0,r1], so every loop starts at rest.
export const cyc=(t,P,seed,r0,r1)=>(t/P+r0+frac(seed*.618)*(r1-r0))%1;
// Local copy of the host lane's spike(t,P,w,seed); this file never imports host-parts.js.
export const spike=(t,P,w,seed=0)=>{const phi=w+.02+frac(seed*.618)*(.96-w),u=(t/P+phi)%1;return u<w?sin(PI*u/w)**2:0;};

const h=(i,s)=>{let x=Math.imul((i+1)^0x9e3779b9,0x85ebca6b);x^=x>>>13;x=Math.imul(x^Math.imul(s,0x27d4eb2d),0xc2b2ae35);return (x^x>>>16)>>>0;};
export const PAL=[
  [0x8f1d3b,0x2a1020,0xe3b05a],[0x0f7f86,0xf2e6c8,0xd9a24e],[0x2a4fb0,0x10183a,0xc9d3e6],[0x6a2a82,0x2b1038,0xe8a58f],
  [0x12805a,0x0c2e28,0xf0c25c],[0xe29a2b,0x1a1730,0xfff0c8],[0xe4584e,0x172648,0xffd9a8],[0xf3e8cf,0xa81f3e,0xb98a3d],
  [0x39485f,0x0e1626,0x5de7e0],[0xc4246f,0x120c1f,0xffc15e],[0x7da07d,0x24382f,0xc7743c],[0x3a3a9c,0xe9e2f2,0xf0c67a],
  [0xb2512a,0xf0dfbd,0x3a2418],[0x58b7e8,0x1b2d52,0xff9a47],[0x5d1a35,0x167478,0xe8c27a],[0x7fe0c1,0x23262f,0xf6e7b0]];
export const SKIN=[0xf6d5bd,0xe9b998,0xd99f78,0xc98a62,0xb87049,0xa15b3a,0x8a4a30,0x6f3a27,0x58301f,0x45261a,0xedc0b0,0xb88572];
export const HAIR=[0x1b1118,0x2c1b18,0x4a2a1c,0x6b3f23,0x9a6a3a,0xc89b5a,0xe6cf9a,0xa8321e,0x7a7d86,0xe8e6e0,0x5a2a58,0x1f5f6a];
export const METAL=[0xffbe57,0xe6e2d8,0xe9a38a,0xc9824a];
export const GLOW=[0x62f4ff,0xff6fa1,0x8affa6,0xffd54e];
const counts={
  hall:{tux:5,gownA:4,gownM:2,uniform:2,knit:1,robe:2},
  orrery:{tux:4,gownA:3,gownM:2,uniform:2,knit:2,robe:3},
  gardens:{robe:5,knit:4,gownA:3,tux:2,uniform:1,gownM:1},
  club:{gownA:4,gownM:3,tux:6,uniform:1,robe:1,knit:1},
  reef:{knit:5,tux:3,robe:3,gownA:2,uniform:2,gownM:1}};
const pals={hall:[0,1,2,3,9,14,7,11],orrery:[2,3,11,8,13,5,15],gardens:[4,10,1,15,12,14],club:[0,14,3,9,7,5],reef:[13,1,15,8,6,2]};
const salts={hall:0,orrery:3,gardens:7,club:11,reef:5};
// The wardrobe index steps by 5 (coprime with 16), so the sixteen slots are
// dealt so that slots 5 apart never share an archetype, wrap included.
const sixteen=count=>{
  const sorted=Object.entries(count).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)),seq=sorted.flatMap(([k,n])=>Array(n).fill(k));
  const slot=[];for(let k=0;k<16;k+=2)slot.push(k);for(let k=1;k<16;k+=2)slot.push(k);
  const dealt=Array(16);seq.forEach((a,n)=>{dealt[slot[n]]=a;});
  const arr=Array(16);for(let j=0;j<16;j++)arr[(j*5)%16]=dealt[j];
  return arr;
};
const themes=Object.fromEntries(Object.keys(counts).map(v=>[v,{arch:sixteen(counts[v]),pal:pals[v],salt:salts[v]}]));
// Multiplies each sRGB byte; a pure function of the actor index and part key.
export const shade=(hex,i,k=4,amount=.07)=>{
  const m=1+((h(i,k)>>>24)/255-.5)*amount,c=v=>Math.max(0,Math.min(255,Math.round(v*m)));
  return c(hex>>16&255)<<16|c(hex>>8&255)<<8|c(hex&255);
};
export function wardrobe(i,venue='hall'){
  const th=themes[venue]||themes.hall,f=h(i,2);
  return {arch:th.arch[(i*5+th.salt)%16],pal:PAL[th.pal[(i*7+th.salt)%th.pal.length]],skin:shade(SKIN[(i*5+i%7)%12],i),
    hair:HAIR[(i*7+3)%12],style:h(i,1)%6,flags:f,tile:1+(i*7+3)%15,metal:METAL[(i>>1)%4],glow:GLOW[(i+(i>>3))%4]};
}
// The fabric tile rides in the top byte of an instance tint.
export const wear=(hex,tile)=>(hex&0xffffff)|(tile<<24);
export const plain=hex=>hex&0xffffff;

// Linear mix of two 0xRRGGBB colours in sRGB bytes.
export const mix=(a,b,k)=>{
  const c=s=>Math.round((a>>s&255)*(1-k)+(b>>s&255)*k);
  return c(16)<<16|c(8)<<8|c(0);
};

// Two-link arm solve. The target is (dx,dy,dz) from the shoulder in the
// body's frame, y up and z forward. Returns the upper-arm pitch and yaw
// (YXZ order, yaw outermost) and the elbow bend; set the forearm to -bend.
export function solveArm(dx,dy,dz,a,b){
  const reach=Math.hypot(dx,dz),drop=-dy,dist=min(Math.hypot(reach,drop),a+b-.002);
  const alpha=Math.acos(Math.max(-1,Math.min(1,(a*a+dist*dist-b*b)/(2*a*dist))));
  const bend=Math.acos(Math.max(-1,Math.min(1,(dist*dist-a*a-b*b)/(2*a*b))));
  return {pitch:alpha-Math.atan2(Math.hypot(reach,0),drop),yaw:Math.atan2(dx,dz),bend};
}

// -------------------------------------------------- C5: the LOOPS role library
// Pure functions of t and a seed. Each verb returns a pose description that
// the caller feeds to its own arm solve: hand targets {x,y,z} in the figure's
// own frame (metres, y up, z forward, scale 1), a torso lean in radians and a
// head yaw. Every loop starts inside its rest window, so t=0 is the rest pose.
const rest={r:[.19,.78,.08],l:[-.19,.78,.08]};
const mixV=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const pose=(u,k,over)=>({u,k,lean:0,nod:0,turn:0,r:rest.r,l:rest.l,...over});
const role=(P,r0,r1,fn)=>(t,seed=0)=>{const u=cyc(t,P,seed,r0,r1);return fn(u,t,seed);};
export const LOOPS={
  // Operator at a keyboard: both hands tap in bursts, head follows the screen.
  type:role(9,.80,.98,(u,t,s)=>{
    const k=win(u,.04,.76),f=2*PI*5.1*t+s;
    return pose(u,k,{lean:.06*k,nod:.05*k*sin(2*PI*.35*t),
      r:mixV(rest.r,[.11+.012*sin(f),.86+.014*sin(f*1.3),.3],k),l:mixV(rest.l,[-.11+.012*sin(f+2),.86+.014*sin(f*1.1+1),.3],k)});
  }),
  // Steam wand, kettle pour, hand-off.
  pour:role(12,.80,.98,(u,t,s)=>{
    const wand=win(u,.05,.30),kettle=win(u,.36,.58),hand=win(u,.62,.72),tilt=.95*win(u,.40,.54);
    let r=mixV(rest.r,[.2,1.0,.34],wand);r=mixV(r,[.14,1.22,.3],kettle);r=mixV(r,[.04,1.0,.5],hand);
    let l=mixV(rest.l,[-.16,1.0,.3],Math.max(kettle,wand*.5));l=mixV(l,[-.04,1.0,.5],hand);
    return {...pose(u,Math.max(wand,kettle,hand),{r,l,lean:.05*kettle}),wand,kettle,hand,tilt};
  }),
  // Press a button or lever with the right hand.
  press:role(4.8,.80,.98,(u)=>{
    const k=win(u,.12,.46),d=win(u,.26,.34);
    return pose(u,k,{lean:.08*k,r:mixV(rest.r,[.12,1.0-.07*d,.3+.04*d],k),l:rest.l});
  }),
  // Lift and bring down a stamp.
  stamp:role(7,.80,.98,(u)=>{
    const k=win(u,.16,.58),down=win(u,.40,.46,.02);
    return pose(u,k,{lean:.07*k,r:mixV(rest.r,[.1,1.18-.16*down,.32],k),l:mixV(rest.l,[-.2,.95,.25],k*.6)});
  }),
  // Small circles with both hands at the bench.
  tinker:role(6.6,.80,.98,(u,t,s)=>{
    const k=win(u,.05,.75),f=2*PI*2.1*t+s;
    return pose(u,k,{lean:.07*k,nod:.04*k*sin(f*.5),r:mixV(rest.r,[.1+.025*cos(f),.92+.02*sin(f),.32],k),l:mixV(rest.l,[-.1-.02*cos(f+1),.92+.02*sin(f+1),.32],k)});
  }),
  // Slow strokes across a page with the head bowed.
  write:role(8,.80,.98,(u,t,s)=>{
    const k=win(u,.04,.76),f=2*PI*.5*t+s;
    return pose(u,k,{lean:.1*k,nod:.12*k,r:mixV(rest.r,[.08+.07*sin(f)+.012*sin(f*7),.9,.3+.02*cos(f*3)],k),l:mixV(rest.l,[-.12,.9,.26],k)});
  }),
  // Head turns over goods, one hand lifts to look.
  browse:role(10,.80,.98,(u,t,s)=>{
    const k=win(u,.06,.74),f=2*PI*t/10+s;
    return pose(u,k,{turn:.4*k*sin(f*2),lean:.04*k,r:mixV(rest.r,[.12,.98+.05*sin(f*3),.3],win(u,.2,.5)),l:rest.l});
  }),
  // Casino barkeep: wipe, pour from a kettle into a glass, stir, slide it over.
  barkeep:role(14.6,.78,.98,(u,t,s)=>{
    const wipe=win(u,0,.20,.05),pour=win(u,.24,.46,.05),stir=win(u,.48,.62,.05),slide=win(u,.62,.73,.05);
    const sweep=sin(2*PI*1.4*t+s),lift=smooth((u-.24)/.06)*(1-smooth((u-.44)/.04));
    const tilt=.95*smooth((u-.30)/.08)*(1-smooth((u-.42)/.04));
    const a=2*PI*3*t;
    // The glass slides from x -.12 to +.55 (the spec's travel); the arm solve stops at its reach.
    const k=smooth((u-.62)/.10),glass=[-.12+.67*k,1.0-.02*k,.36+.08*k];
    let r=mixV(rest.r,[.1+.14*sweep,1.0,.36],wipe);
    r=mixV(r,[.14,1.0+.28*lift,.3],pour);
    r=mixV(r,[-.12+.015*cos(a),1.14,.36+.015*sin(a)],stir);
    r=mixV(r,[.12,.98,.44],slide);
    let l=mixV(rest.l,[-.12,1.0,.36],Math.max(pour,stir));
    l=mixV(l,glass,slide);
    const taken=smooth((u-.74)/.04),shown=win(u,.22,.78,.02);
    return {u,wipe,pour,stir,slide,r,l,lean:.08*wipe+.04*pour,nod:0,turn:.5*slide,
      tilt,kettle:smooth((u-.20)/.04)*(1-smooth((u-.48)/.03)),cloth:win(u,-.03,.22,.02),
      spoon:win(u,.46,.64,.02),liquid:smooth((u-.31)/.10),glass:shown*(1-taken)};
  }),
  // Orrery accordion: bellows breathe from closed at t=0; a flourish with a head toss.
  busker:(t,seed=0)=>{
    const b=sin(2*PI*1.15*t-PI/2),u=cyc(t,9.5,seed,.80,.98),f=win(u,.62,.70);
    return {b,bellows:.26+.10*b,sep:.13+.05*b,upper:.25*b,sway:.03*sin(2*PI*.4*t),tap:.12*sin(2*PI*2.3*t),toss:.25*f,u};
  }
};
// Patrol along a polyline of stations: dwell at each, walk between them at a
// constant speed. Pure in t. Returns {period,sample(t)}; sample gives
// {x,z,y,yaw,walk,step,d} with d the dwell weight (1 while standing at a station).
export function patrol(stations,order,{dwell=2.6,speed=.7,y=0,face=PI/2,turn=.45}={}){
  const legs=[];let time=0,travelled=0;
  for(let n=0;n<order.length;n++){
    const a=stations[order[n]],b=stations[order[(n+1)%order.length]];
    const dist=Math.hypot(b[0]-a[0],b[1]-a[1]),walkTime=dist/speed;
    legs.push({a,b,dist,t0:time,dwell,walkTime,travelled});
    time+=dwell+walkTime;travelled+=dist;
  }
  const period=time,total=travelled;
  const angle=(from,to,k)=>{const d=Math.atan2(sin(to-from),cos(to-from));return from+d*k;};
  return {period,speed,sample(t){
    const u=((t%period)+period)%period;
    let leg=legs[legs.length-1];
    for(const l of legs)if(u>=l.t0)leg=l;
    const local=u-leg.t0,heading=leg.dist?Math.atan2(leg.b[0]-leg.a[0],leg.b[1]-leg.a[1]):face;
    if(local<leg.dwell){
      // At the station: face the booths, turning toward the next heading in the last moments.
      const k=smooth((local-(leg.dwell-turn))/turn);
      const dw=smooth(local/turn)*(1-smooth((local-(leg.dwell-turn))/turn));
      return {x:leg.a[0],z:leg.a[1],y,yaw:angle(face,heading,k),walk:0,step:leg.travelled*6,d:dw};
    }
    const w=local-leg.dwell,k=Math.min(1,w/leg.walkTime);
    // The turn that began at the end of the dwell completes in the first moments of the walk.
    const x=leg.a[0]+(leg.b[0]-leg.a[0])*k,z=leg.a[1]+(leg.b[1]-leg.a[1])*k;
    const arrive=smooth((w-(leg.walkTime-turn))/turn);
    const nextHeading=face;
    return {x,z,y,yaw:angle(heading,nextHeading,arrive),walk:1-smooth((w-(leg.walkTime-.3))/.3),step:(leg.travelled+leg.dist*k)*6,d:0};
  }};
}

// ------------------------------------------------------------ C4: fabric
// Sixteen periodic 128 px cloth tiles in one array texture. Each pixel comes
// from a closed-form function of (x,y) and a seeded noise field, written
// straight into a typed array. R holds luminance, G the lurex mask, B 128.
const TILE=128,LAYERS=16;
const wrap=(a,p)=>((a%p)+p)%p;
const ramp=(v,lo=0,hi=255)=>v<lo?lo:v>hi?hi:v;
const pixelFn=[
  ()=>[255,0],
  (x,y,n)=>[ramp(244+((((x>>2)+(y>>2))&1)?12:-12)+(((x^y)&1)?-5:5)+n*12-6),0],
  (x,y)=>{const a=wrap(x,16);return [a===0?190:a===1?222:255,wrap(x,64)===0?255:0];},
  (x,y)=>{const a=wrap(x,16),d=a<8?a&7:7-(a&7);return [wrap(y+d,16)<8?255:205,0];},
  (x,y)=>{
    const sy=y&7,k=(((x+(sy>>1))>>3)+(y>>3))&1;
    return [k?150:255,0];
  },
  (x,y)=>{
    let best=1e9,dx=0,dy=0;
    for(const [ox,oy] of [[0,0],[32,32]]){
      const ax=wrap(x-ox+32,64)-32,ay=wrap(y-oy+32,64)-32;
      if(ax*ax+ay*ay<best){best=ax*ax+ay*ay;dx=ax;dy=ay;}
    }
    const ring=Math.abs(Math.hypot(dx/13,dy/22)-1)*13<1.5;
    const petal=Math.hypot(dx,dy*.45)<(5+(Math.abs(dx)<2||Math.abs(dy)<2?5:0))&&Math.hypot(dx,dy)<11;
    const diamond=Math.abs(dx)+Math.abs(dy)<5;
    return [ring||petal||diamond?205:255,0];
  },
  (x,y)=>{
    const ax=wrap(x,32)-16,ay=wrap(y,32)-16,bx=wrap(x+16,32)-16,by=wrap(y+16,32)-16;
    const arc=Math.abs(Math.hypot(ax,ay)-16)<1||Math.abs(Math.hypot(bx,by)-16)<1;
    const dot=Math.hypot(wrap(x+16,32)-16,wrap(y+16,32)-16)<2;
    return [248,arc||dot?255:0];
  },
  (x,y)=>{
    // Scalloped fans in half-drop columns every 64 px.
    const cx=wrap(x,64)-32,half=(x>>6)&1,cy=wrap(y+(half?32:0),64)-32,r=Math.hypot(cx,cy);
    let ring=0;
    for(const R of [28,20,12])if(Math.abs(r-R)<1.6)ring=1;
    return [ring?220:255,Math.abs(r-28)<1&&cy<0?255:0];
  },
  (x,y)=>[Math.hypot(wrap(x+32,64)-32,wrap(y+32,64)-32)<5?170:255,0],
  (x,y)=>{
    const f=v=>{const a=wrap(v,64);return a<24?190:a>=32&&a<40?150:255;};
    return [f(x)*f(y)/255,wrap(x,64)===0||wrap(y,64)===0?255:0];
  },
  (x,y)=>{
    const seam=wrap(x+y,32)<2||wrap(x-y,32)<2;
    const h=(Math.abs(wrap(x+y,32)-16)+Math.abs(wrap(x-y,32)-16))/32;
    return [seam?120:225+30*(1-h),0];
  },
  (x,y)=>{
    const row=y>>4,cx=wrap(x+(row&1?8:0),16)-8,cy=wrap(y,16)-8,r=Math.hypot(cx,cy);
    return [r<7.5?255-105*(r/7.5):150,r>4.5&&r<7&&cx+cy<0?160:0];
  },
  (x)=>[235+20*cos(2*PI*x/32),0],
  (x,y,n,noise)=>{
    let v=0,amp=.5,norm=0;
    for(let k=0;k<4;k++){
      const sx=8>>k||1,sy=sx*4,fx=x/sx,fy=y/sy,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy;
      const gx=TILE/sx,gy=TILE/sy,at=(i,j)=>noise[(wrap(j,gy)*gx+wrap(i,gx)+k*37)&16383];
      const sm=q=>q*q*(3-2*q),u=sm(tx),w=sm(ty);
      const a=at(ix,iy)*(1-u)+at(ix+1,iy)*u,b=at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u;
      v+=(a*(1-w)+b*w)*amp;norm+=amp;amp*=.55;
    }
    return [150+105*(v/norm),0];
  },
  (x,y)=>{
    const r=Math.hypot(wrap(x,16)-8,wrap(y,16)-8);
    return [r<3.5?90:r<5.5?210:255,0];
  },
  (x,y)=>{
    const v=wrap(y+Math.abs(wrap(x,32)-16),32),edge=v<2||(v>=6&&v<8);
    return [edge?130:240,v<8?255:0];
  }
];
let fabricData=null;
export function fabricTexture(){
  if(fabricData)return fabricData;
  const data=new Uint8Array(TILE*TILE*LAYERS*4);
  for(let layer=0;layer<LAYERS;layer++){
    let seed=1000+layer;
    const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const noise=new Float32Array(16384);
    for(let k=0;k<noise.length;k++)noise[k]=rnd();
    for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++){
      const [l,m]=pixelFn[layer](x,y,noise[x+y*TILE],noise);
      const o=((layer*TILE+y)*TILE+x)*4;
      data[o]=Math.round(ramp(l));data[o+1]=Math.round(ramp(m));data[o+2]=128;data[o+3]=255;
    }
  }
  const T3=THREE;
  const t=new T3.DataArrayTexture(data,TILE,TILE,LAYERS);
  t.format=T3.RGBAFormat;t.type=T3.UnsignedByteType;t.colorSpace=T3.NoColorSpace;
  t.wrapS=t.wrapT=T3.RepeatWrapping;t.minFilter=T3.LinearMipmapLinearFilter;t.magFilter=T3.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  t.userData.shared=true;
  return fabricData=t;
}
// Visibility gate for a crowd module. WebGLRenderer.projectObject (three 0.187,
// WebGLRenderer.js:1885) calls object.update(camera) on every LOD with
// autoUpdate before it walks the children, so a LOD subclass sees the real
// camera in the same frame the instance attributes are uploaded. Gate uses
// that call as its flush point, poses only the actors whose bounding sphere is
// inside the frustum and within 95 m, and writes zero-scale matrices once for
// an actor that just left. It owns the batch meshes as plain children.
let gateTools=null;
export function gate(T,world,batches,actors,full,forced=null){
  gateTools||={frustum:new T.Frustum(),view:new T.Matrix4(),sphere:new T.Sphere(),eye:new T.Vector3(),out:new T.Matrix4(),zero:new T.Matrix4().makeScale(0,0,0)};
  const {frustum,view,sphere,eye,out,zero}=gateTools;
  const groups=[...batches].filter(g=>g.mesh);
  for(const a of actors)a.slots=[];
  for(const g of groups)g.items.forEach((p,k)=>actors[p.owner].slots.push([g.mesh,k,p]));
  const state={t:0,chair:null,cue:null,dirty:false,attached:false,posed:0,flushes:0,
    active:new Uint8Array(actors.length).fill(1),key:new Float64Array(10).fill(NaN)};
  const write=(a,m)=>{
    for(const [mesh,k,p] of a.slots)mesh.setMatrixAt(k,m||out.multiplyMatrices(p.joint?p.joint.world:p.pose,p.localMatrix));
  };
  class Gate extends T.LOD{
    update(camera){
      state.attached=true;
      const e=camera.matrixWorld.elements,q=camera.projectionMatrix.elements,k=state.key;
      const now=[e[12],e[13],e[14],e[8],e[9],e[10],q[0],q[5],q[10],e[0]];
      if(!state.dirty&&now.every((v,i)=>v===k[i]))return;
      now.forEach((v,i)=>{k[i]=v;});
      state.dirty=false;state.flushes++;
      view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
      const w=this.matrixWorld,scale=w.getMaxScaleOnAxis(),{t,chair,cue}=state;
      const table=forced&&chair?forced(chair):-1;
      eye.setFromMatrixPosition(camera.matrixWorld);
      for(let n=0;n<actors.length;n++){
        const a=actors[n];
        let on=!a.sphere||(table>=0&&a.table===table);
        if(!on){
          const [x,y,z,r]=a.sphere;
          sphere.center.set(x,y,z).applyMatrix4(w);sphere.radius=r*scale;
          on=frustum.intersectsSphere(sphere)&&sphere.center.distanceTo(eye)-sphere.radius<95;
        }
        if(on){a.animate(t,chair,cue);write(a);state.active[n]=1;state.posed++;}
        else if(state.active[n]){write(a,zero);state.active[n]=0;}
      }
      for(const g of groups){g.mesh.instanceMatrix.needsUpdate=true;g.mesh.instanceMatrix.clearUpdateRanges?.();}
    }
  }
  const node=new Gate();
  node.name='crowd';
  for(const g of groups)node.add(g.mesh);
  world.add(node);
  node.request=(t,chair,cue)=>{
    if(!state.attached){full(t,chair,cue);state.t=t;state.chair=chair;state.cue=cue;return;}
    if(t!==state.t||chair!==state.chair||cue!==state.cue){state.t=t;state.chair=chair;state.cue=cue;state.dirty=true;}
  };
  node.stats=state;
  return node;
}

// Patches a cloth material with a triplanar fabric lookup. WC-16: call the
// previous patch first, keep every #include token, and extend the cache key.
export function fabric(material,{metal=true}={}){
  const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){
    previous?.call(material,shader,renderer);
    shader.uniforms.fabricMap={value:fabricTexture()};
    shader.uniforms.fabricScale={value:.11};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float aTile;\nflat varying float vTile;\nvarying vec3 vFabP;\nvarying vec3 vFabN;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      vTile=aTile;
      #ifdef USE_INSTANCING
      vec3 fs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #else
      vec3 fs=vec3(1.0);
      #endif
      vFabP=position*fs;vFabN=objectNormal;`);
    // Beyond about 8 m the weave is replaced by the tile's average (the last
    // mip), so a walking crowd never shimmers. Tile 0 skips every fetch.
    let fragment=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform highp sampler2DArray fabricMap;\nuniform float fabricScale;\nflat varying float vTile;\nvarying vec3 vFabP;\nvarying vec3 vFabN;')
      .replace('#include <color_fragment>',`#include <color_fragment>
      float fabricLurex=0.0;
      vec3 fp=vFabP/fabricScale;
      vec3 fgx=dFdx(fp),fgy=dFdy(fp);
      if(vTile>.5){
        float fd=1.0-smoothstep(7.0,11.0,length(vViewPosition));
        vec4 fa=textureLod(fabricMap,vec3(.5,.5,vTile),7.0);
        if(fd>.001){
          vec3 fw=pow(abs(normalize(vFabN)),vec3(5.0));fw/=fw.x+fw.y+fw.z;
          vec4 fx=textureGrad(fabricMap,vec3(fp.zy,vTile),fgx.zy,fgy.zy);
          vec4 fy=textureGrad(fabricMap,vec3(fp.xz,vTile),fgx.xz,fgy.xz);
          vec4 fz=textureGrad(fabricMap,vec3(fp.xy,vTile),fgx.xy,fgy.xy);
          fa=mix(fa,fx*fw.x+fy*fw.y+fz*fw.z,fd);
        }
        fabricLurex=fa.g;
        diffuseColor.rgb=mix(diffuseColor.rgb*fa.r*1.14,vec3(1.0,.52,.1),fa.g*.8);
      }`);
    if(metal){
      fragment=fragment
        // Both lurex lines follow the metalness token: a later detail() finish
        // override (S.family cloth) writes roughness there, and lurex must win.
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n      roughnessFactor=mix(roughnessFactor,.34,fabricLurex);\n      metalnessFactor=mix(metalnessFactor,.8,fabricLurex);');
    }
    shader.fragmentShader=fragment;
  };
  material.customProgramCacheKey=function(){return (previousKey?previousKey.call(this):'')+'fabric'+metal;};
  material.needsUpdate=true;
  return material;
}
