import * as T from 'three';
import {lane} from './street-map.js';

const {PI:pi,sin,cos}=Math,tau=pi*2;

// One shared canvas atlas for the two floor discs (writer's call 36): rows
// 0..1023 hold the cross-street compass, rows 1024..1535 the belvedere star.
// Spokes and colours carry the meaning; the discs have no letters.
const ring=(g,c,r,w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(c,c,r,0,tau);g.stroke();};
const polar=(c,r,a)=>[c+r*sin(a),c-r*cos(a)];
function compass(g){
  const C=512,rad=d=>d*pi/180,brass='#b98a45';
  const bg=g.createRadialGradient(C,C,0,C,C,C);bg.addColorStop(0,'#0b1730');bg.addColorStop(1,'#142b4a');
  g.fillStyle=bg;g.beginPath();g.arc(C,C,C,0,tau);g.fill();
  ring(g,C,405,50,'#162d4b');
  g.strokeStyle='#d4a45a';g.lineWidth=3;g.beginPath();
  for(let i=0;i<48;i++){
    const a=tau*i/48,d=tau/48;
    for(const [r,k] of [[388,0],[420,0],[420,.62],[400,.62],[400,.3],[410,.3],[410,.5]]){
      const [x,y]=polar(C,r,a+d*k);i||k||r!==388?g.lineTo(x,y):g.moveTo(x,y);
    }
  }
  g.stroke();
  ring(g,C,484,10,brass);ring(g,C,440,4,brass);
  g.fillStyle='#ffc061';
  for(let i=0;i<90;i++){const [x,y]=polar(C,484,rad(i*4));g.beginPath();g.arc(x,y,4.5,0,tau);g.fill();}
  g.strokeStyle=brass;
  for(let i=0;i<72;i++){
    const a=rad(i*5),n=i%3?14:28;g.lineWidth=i%3?2:3;
    const [x0,y0]=polar(C,376,a),[x1,y1]=polar(C,376-n,a);g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
  }
  for(const [b,col] of [[-33,'#58caff'],[33,'#da91ff'],[-90,'#ff548b'],[90,'#50ffb3'],[-143.4,'#62ffe6'],[143.4,'#52ddff']]){
    const a=rad(b);
    g.strokeStyle=g.fillStyle=col;g.lineWidth=12;g.beginPath();g.moveTo(...polar(C,70,a));g.lineTo(...polar(C,376,a));g.stroke();
    g.beginPath();g.moveTo(...polar(C,410,a));
    for(const s of [-1,1])g.lineTo(...polar(C,376,a+s*.045));
    g.fill();
    const [x,y]=polar(C,440,a);g.beginPath();g.arc(x,y,22,0,tau);g.fill();
  }
  for(const b of [-67.7,67.7]){
    const a=rad(b);
    g.strokeStyle=g.fillStyle='#ffd17b';g.lineWidth=12;g.beginPath();g.moveTo(...polar(C,70,a));g.lineTo(...polar(C,380,a));g.stroke();
    const [x,y]=polar(C,400,a);g.fillRect(x-15,y-15,30,30);
    g.strokeStyle='#0b1730';g.lineWidth=4;g.beginPath();g.moveTo(x-8,y+5);g.lineTo(x,y-5);g.lineTo(x+8,y+5);g.stroke();
  }
  g.fillStyle=brass;g.beginPath();g.arc(C,C,64,0,tau);g.fill();
  g.fillStyle='#0b1730';g.beginPath();
  for(let i=0;i<16;i++){const [x,y]=polar(C,i%2?24:56,tau*i/16);i?g.lineTo(x,y):g.moveTo(x,y);}
  g.fill();
}
function starInlay(g){
  const cx=256,cy=1280,R=256,at=(r,a)=>[cx+r*sin(a),cy-r*cos(a)];
  g.fillStyle='#0b1730';g.beginPath();g.arc(cx,cy,R,0,tau);g.fill();
  g.fillStyle='#ffedc1';g.beginPath();
  for(let i=0;i<24;i++){const [x,y]=at(R*(i%2?.34:.8),tau*i/24);i?g.lineTo(x,y):g.moveTo(x,y);}
  g.fill();
  for(const [r,w] of [[.86,6],[.93,6]]){g.strokeStyle='#b98a45';g.lineWidth=w;g.beginPath();g.arc(cx,cy,R*r,0,tau);g.stroke();}
  g.fillStyle='#ffc061';
  for(let i=0;i<24;i++){const [x,y]=at(R*.895,tau*i/24);g.beginPath();g.arc(x,y,4,0,tau);g.fill();}
}
export const discPaint=g=>{compass(g);starInlay(g);};
// Both discs merged: compass at the cross street (local z 0), star at the belvedere.
export function discGeometry(){
  const pos=[],uv=[],nor=[],idx=[];
  for(const [cx,cz,y,R,px,py,pr] of [[0,0,.02,3.5,512,512,484],[0,-35.2,.018,3.6,256,1280,256]]){
    const c0=pos.length/3;
    pos.push(cx,y,cz);nor.push(0,1,0);uv.push(px/1024,1-py/1536);
    for(let i=0;i<48;i++){
      const a=tau*i/48;
      pos.push(cx+R*cos(a),y,cz-R*sin(a));nor.push(0,1,0);
      uv.push((px+pr*cos(a))/1024,1-(py-pr*sin(a))/1536);
      idx.push(c0,c0+1+i,c0+1+(i+1)%48);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  return g;
}

// Ornament for the avenue and the interiors. Every piece goes through a trim
// baker in the local frame of a facade (u across, y up, v outward) or of an
// interior (u across, v negative into the room). The finishes are strings:
// metal for brass, matte for navy and stone, glow for lanterns and beads.
export const M='matte',B='metal',G='glow';
const navy=0x172039,ink=0x0c1224,brass=0xbb7942,gold=0xffc061,ivory=0xffedc1,glowAmber=0xffd27a,leaf=0x318a73;
// Baker anchors (scene/trim.js): boxes, cylinders and chamfers are placed by
// their centre; lathes, arches and arch planes by their base; a sweep starts at
// its x and runs len along the piece's local +x, so frame.sweep takes the run's
// centre in u and steps back half a length.
export function frame(b,ox,oz,Y){
  const c=Math.round(cos(Y)),s=Math.round(sin(Y)),at=(u,v)=>[ox+u*c+v*s,oz+v*c-u*s];
  return {
    box(col,fin,u,y,v,w,h,d,a=0,pitch=0,roll=0){const [x,z]=at(u,v);b.box(col,fin,x,y,z,w,h,d,Y+a,pitch,roll);},
    cham(col,fin,u,y,v,w,h,d,bev,a=0){const [x,z]=at(u,v);b.chamfer(col,fin,x,y,z,w,h,d,bev,Y+a);},
    cyl(col,fin,u,y,v,r,h,seg=10,rTop=r){const [x,z]=at(u,v);b.cyl(col,fin,x,y,z,r,h,seg,rTop);},
    lathe(prof,col,fin,u,y,v,sx=1,sy=1,sz=1,seg=10){const [x,z]=at(u,v);b.lathe(prof,col,fin,x,y,z,sx,sy,sz,seg);},
    sweep(key,col,fin,u,y,v,len,a=0,k=1){
      const h=len/2,[x,z]=at(u-h*cos(a),v+h*sin(a));b.sweep(key,col,fin,x,y,z,len,Y+a,k);},
    arch(col,fin,u,y,v,w,rise,thick,depth,a=0,bev=.03){const [x,z]=at(u,v);b.arch(col,fin,x,y,z,w,rise,thick,depth,Y+a,bev);},
    plane(tile,tint,u,y,v,w,h,a=0,pitch=0){const [x,z]=at(u,v);b.quad(tile,tint,x,y,z,w,h,Y+a,pitch);},
    archPlane(tile,tint,u,y,v,w,h,rise,a=0){const [x,z]=at(u,v);b.archPlane(tile,tint,x,y,z,w,h,rise,Y+a);},
  };
}
const ball=[[0,0],[.08,.02],[.12,.08],[.14,.16],[.12,.24],[.08,.3],[0,.32]];
const urn=[[0,0],[.12,0],[.16,.1],[.2,.26],[.14,.42],[.17,.5],[0,.5]];
const lantern=[[0,0],[.08,0],[.11,.04],[.11,.19],[.07,.25],[0,.3]];
// Bay archetypes: A arcade arch, B stepped, C terrace. Plot widths are 9.4.
export const bayType={disc:'A',isles:'B',glyph:'C',weave:'A',shift:'B',cube:'C',deck:'B',suit:'C',coil:'A',spark:'B',sum:'C'};
export function bayOrnament(bake,plot,type){
  const f=frame(bake,plot.x,plot.z-lane,plot.yaw),t=plot.accent;
  // Stepped cornice, frieze and the shared dressing.
  f.sweep('cornice',brass,B,0,5.95,-.05,9.7);
  f.plane(type==='A'?'key':type==='B'?'chev':'dentil',t,0,5.17,.12,8.8,.78);
  // Valance: nine stepped scallops on the canopy front, and striped slats on top.
  for(let i=0;i<9;i++){
    const u=(i-4)*.74,col=i%2?ivory:t;
    for(const [w,y] of [[.72,3.17],[.56,3.05],[.32,2.93]])f.box(col,M,u,y,1.3,w,.12,.025);
  }
  for(let i=0;i<11;i++)f.plane('stripe',i%2?ivory:t,(i-5)*.59,3.385,.7,.58,1.3,0,-pi/2+.03);
  for(const s of [-1,1]){
    f.box(brass,B,s*4.62,2.575,.41,.05,.05,.62);
    f.box(brass,B,s*4.62,2.4,.31,.03,.03,.58,0,-.66);
    f.lathe(lantern,glowAmber,G,s*4.62,2.25,.72,1,1,1,8);
    f.cyl(brass,B,s*4.62,2.62,.72,.13,.1,8,.01);
  }
  if(type==='A'){
    f.arch(brass,B,0,5.97,-.1,6.8,1.05,.22,.5,0,.04);
    f.archPlane('solid',navy,0,5.97,.2,6.36,.95,.9);
    f.plane('sun',t,0,6.47,.26,5.2,.95);
    f.cham(ivory,M,0,6.92,.2,.3,.36,.26,.04);
    for(const s of [-1,1])f.lathe(ball,gold,B,s*4.55,6.05,.1);
  }else if(type==='B'){
    [6.6,4.6,2.6].forEach((w,i)=>{
      const y=6.13+i*.52;
      f.cham(navy,M,0,y,.2,w,.52,.6,.04);
      f.plane('chev',t,0,y,.51,w-.3,.36);
    });
    f.box(t,G,0,6.7,.62,.16,1.6,.1);
    for(const s of [-1,1]){
      f.cham(ivory,M,s*4.4,6.6,.2,.5,1.3,.5,.04);
      f.cham(brass,B,s*4.4,7.31,.2,.62,.12,.62,.03);
      f.lathe(ball,glowAmber,G,s*4.4,7.37,.2,.9,.9,.9,8);
    }
  }else{
    for(const s of [-1,1])f.plane('balust',ivory,s*2.25,6.45,-.1,3.7,1);
    f.sweep('rail',brass,B,0,6.95,-.05,9);
    f.sweep('rail',brass,B,0,5.97,-.05,9);
    for(let i=-2;i<=2;i++){
      f.cham(ivory,M,i*2.1,6.52,0,.26,1.1,.26,.03);
      f.cham(brass,B,i*2.1,7.1,0,.34,.08,.34,.02);
    }
    for(const s of [-1,1]){
      f.lathe(urn,navy,M,s*3.3,7.05,0,1,1,1,10);
      for(let k=0;k<3;k++)f.lathe(ball,leaf,M,s*3.3+(k-1)*.11,7.6+(k%2)*.05,0,.45,.45,.45,6);
    }
    for(let i=0;i<9;i++)f.lathe(ball,glowAmber,G,(i-4)*1.0,7.07,.12,.35,.35,.35,6);
  }
}

// Terminus belvedere (4-5): plinth, brass telescope aimed at the planet, two benches.
// Coordinates are world-local; the scope stands at global (0,-100.6) and registers
// its own solid. The tube is built from octagonal box pairs because the baker's
// lathe takes no tilt.
export function belvedere(bake,block){
  const Z=-100.6-lane,stone=0xd8cba8,P=[0,1.75,Z],tilt=.41,yaw=-.123;
  const d=[-cos(tilt)*sin(yaw),sin(tilt),-cos(tilt)*cos(yaw)],at=k=>[P[0]+d[0]*k,P[1]+d[1]*k,P[2]+d[2]*k];
  bake.chamfer(stone,M,0,.25,Z,1.2,.5,1.2,.06);
  bake.lathe([[.5,0],[.5,.1],[.34,.18],[.3,.5],[0,.5]],stone,M,0,.5,Z,1,1,1,12);
  bake.lathe([[.18,0],[.18,.1],[.1,.2],[.08,.9],[.14,.96],[.14,1.02],[0,1.02]],brass,B,0,1,Z,1,.6,1,12);
  for(const s of [-1,1])bake.box(brass,B,s*.17,1.82,Z,.08,.4,.08);
  const tube=(w,len,k,col=brass,fin=B)=>{
    const [x,y,z]=at(k);
    for(const r of [0,pi/4])bake.box(col,fin,x,y,z,w,w,len,yaw,tilt,r);
  };
  tube(.22,1.5,.35);
  for(const k of [.05,.55,1.0])tube(.3,.06,k);
  tube(.26,.1,1.1,ink,M);
  {const [x,y,z]=at(-.62);bake.box(brass,B,x,y,z,.08,.08,.22,yaw,tilt);}
  {const [x,y,z]=at(1.14);bake.box(0xfff3d7,G,x,y,z,.1,.1,.02,yaw,tilt);}
  {const [x,y,z]=at(-.5);bake.lathe(ball,brass,B,x,y-.55,z,.8,.8,.8,8);}
  block(0,-100.6,1.1,1.1);
  for(const s of [-1,1]){
    const X=s*3.9,Zb=-101.2-lane,Y=-s*.35,c=Math.cos(Y),n=Math.sin(Y);
    bake.chamfer(stone,M,X,.23,Zb,2.4,.46,.5,.03,Y);
    for(const i of [-1,0,1]){
      const a=i*.4,lx=i*.62,lz=-.3-.04*(1-Math.abs(i));
      bake.chamfer(stone,M,X+lx*c+lz*n,.75,Zb-lx*n+lz*c,.68,.5,.08,.02,Y+a*-1);
    }
    block(X,-101.2,2.4,.7);
  }
}

// Hall crowns (4-7): one silhouette per hall, on the avenue face only. Doors,
// lintels, jambs and signs are untouched. `top` is the roofline, h+.5.
const ringOf=(f,col,fin,u,y,v,r,n,w,thick)=>{
  for(let i=0;i<n;i++){
    const a=tau*i/n;
    f.box(col,fin,u+r*sin(a),y+r*cos(a),v,w,2*pi*r/n+.03,thick,0,0,-a);
  }
};
export function hallCrown(bake,plot){
  const f=frame(bake,plot.x,plot.z-lane,plot.yaw),{width:w,height:h,accent:t}=plot,top=h+.5,stone=0x3a4466;
  if(plot.id==='projects'){
    const stack=[[0,0],[.9,0],[.8,5],[.55,6.4],[.7,6.6],[.7,7],[0,7]];
    for(const u of [-9,-5.5,10])f.lathe(stack,0x425776,M,u,top+.1,-4,1,1,1,12);
    for(const u of [-6,0,6]){
      f.cham(0x263a54,M,u,top+.8,-7,4.4,1.6,5.4,.05);
      f.box(0x9be8ff,G,u,top+1.15,-4.27,3.8,.3,.05);
    }
    f.plane('stud',t,0,12.3,.13,w-1,.8);
  }else if(plot.id==='products'){
    const cap=[[.42,0],[.5,.06],[.55,.14],[.62,.2],[.62,.32]];
    for(const s of [-1,1])for(const u of [5.2,8,10.8]){
      f.cyl(0x5b5683,M,s*u,5,.3,.42,7.8,8);
      f.lathe(cap,gold,B,s*u,9,.3,1,1,1,8);
    }
    for(let i=0;i<5;i++)f.cham(0xe8dcc0,M,0,10.7+i*.32,.25,8-i*1.6,.32,.5,.03);
    f.plane('sun',t,0,11.15,.52,3.6,.9);
    f.plane('key',t,0,9.55,.13,w-1,.7);
  }else if(plot.id==='marketing'){
    for(let i=0;i<17;i++){
      const a=(i-8)*10*pi/180;
      f.box(i%2?t:brass,i%2?G:B,sin(a)*2.1,8.8+cos(a)*2.1,.2,.18,4.2,.1,0,0,-a);
    }
    f.lathe([[0,0],[.5,.04],[.9,.16],[1.3,.36],[1.5,.58]],0xd8cba8,M,6.5,8.6,-3.5,1,1,1,12);
    f.lathe(ball,t,G,0,8.5,.3,.7,.7,.7,8);
  }else if(plot.id==='money'){
    [8,5.6,3.2].forEach((bw,i)=>f.cham(i%2?navy:0x1c4a52,M,0,top+.3+i*.6,-.5,bw,.6,1.6,.04));
    ringOf(f,brass,B,0,14,.2,2,24,.4,.12);
    for(let i=0;i<12;i++){const a=tau*i/12;f.box(gold,B,sin(a)*.9,14+cos(a)*.9,.2,.1,1.3,.1,0,0,-a);}
    f.lathe(ball,glowAmber,G,0,13.84,.2,.9,.9,.9,8);
  }else if(plot.id==='agents'){
    for(let i=0;i<21;i++)f.cham(stone,M,(i-10)*1.15,top+.55,.05,.9,.9,.5,.04);
    for(const s of [-1,1]){
      f.cyl(stone,M,s*(w/2-1.4),top+1.6,-1.2,1.4,3.2,12);
      f.cyl(brass,B,s*(w/2-1.4),top+3.8,-1.2,1.5,1.2,12,.05);
    }
    f.plane('stone',0x6a7a9e,0,8.3,.13,w-1,.9);
  }else if(plot.id==='machines'){
    for(let i=0;i<8;i++){
      const u=-9.8+i*2.8;
      ringOf(f,0x7f95b8,B,u,8.6,.16,.55,12,.26,.12);
      f.box(0x9be8ff,G,u,8.6,.12,.9,.9,.02);
    }
    const bollard=[[0,0],[.2,0],[.14,.1],[.16,.5],[.24,.6],[0,.6]];
    for(const u of [-9.6,-3.6,3.6,9.6])f.lathe(bollard,0x7f95b8,B,u,0,1.1,1,1,1,8);
  }
}

// Side plaza furniture (4-8), global x and z. Each helper bakes visuals only; the
// caller registers the matching block().
export function kiosk(bake,x,z){
  const f=frame(bake,x,z-lane,0),body=0x253457;
  f.cham(0x5a6178,M,0,.06,0,3.0,.12,2.6,.04);
  f.cham(body,M,0,1.32,-.1,2.8,2.4,2.2,.04);
  for(const u of [-.95,0,.95]){
    f.archPlane('niche',ink,u,.3,1.02,.9,1.5,.35);
    f.arch(brass,B,u,.3+1.15,1.0,.98,.35,.07,.1,0,.02);
    for(const s of [-1,1])f.box(brass,B,u+s*.47,.3+.575,1.03,.07,1.15,.08);
    f.plane('rosette',gold,u,2.2,1.015,.5,.5);
  }
  f.box(brass,B,0,1.02,1.25,2.9,.06,.35);
  f.box(glowAmber,G,0,2.45,1.015,2.7,.05,.04);
  f.cyl(0xb35a43,M,0,3.1,-.1,2.2,1.1,8,.06);
  f.lathe(ball,gold,B,0,3.62,-.1,.5,.5,.5,8);
}
export function bench(bake,x,z){
  const f=frame(bake,x,z-lane,0);
  f.cham(0xd8cba8,M,0,.23,0,2.0,.46,.5,.03);
  f.cham(0xd8cba8,M,0,.66,-.22,2.0,.4,.08,.02);
  for(const s of [-1,1])f.box(brass,B,s*.8,.1,.12,.06,.2,.3);
}
export function planter(bake,x,z,w=2.4,d=.9,beds=3){
  const f=frame(bake,x,z-lane,0),h=w>d?.7:.5;
  f.cham(0x4a5578,M,0,h/2,0,w,h,d,.04);
  const long=Math.max(w,d)>1.5,span=Math.max(w,d)*.6;
  for(let i=0;i<beds;i++){
    const t=beds>1?i/(beds-1)-.5:0;
    f.lathe(ball,leaf,M,long&&w>d?t*span:0,h-.02,long&&w>d?0:t*span,1.1,1.1,1.1,6);
  }
}
