// The balcony, bridges and croupiers share a world scale of one metre per unit.
import * as T from 'three';
import {terraces} from './terraces.js';
import {access} from './access.js';
import {revelers} from './revelers.js';
import {lanterns} from './lanterns.js';
import {still} from './interact.js';

const brass=0xb07943,champagne=0xffd68a,pearl=0xfff3c9,night=0x1e1227;
const garnet=0x700829,ice=0x6ee3ff;
const tau=Math.PI*2;

// Crown ball on a 40 s cycle in wheel-local coordinates: 26 s orbit, 4 s spiral in, 8 s seated in the 7, 2 s launch.
// t=0 is mid-seat. The painted pocket i sits at canvas angle i*tau/37; canvas y is flipped against the mesh, so it is -i*tau/37 here.
const seat=-31*tau/37,rs=2.66,ro=2.25;
// Sweeps run the ball's way (negative) and end on the pocket angle / the orbit angle 0; both stay monotone.
const dSpiral=(seat+31.2)%tau-tau,dLaunch=-seat%tau-tau;
const ease=u=>u*u*(3-2*u),hermite=(a,d,m0,m1,u)=>a+u*(1-u)*(1-u)*m0+ease(u)*d-u*u*(1-u)*m1;
export function crownBall(t){
  const c=((t+32)%40+40)%40;
  if(c<26)return [ro,-1.2*c];
  if(c<30){const u=(c-26)/4;return [ro+(rs-ro)*ease(u),hermite(-31.2,dSpiral,-4.8,0,u)]}
  if(c<38)return [rs,seat];
  const u=(c-38)/2;return [rs+(ro-rs)*ease(u),hermite(seat,dLaunch,0,-2.4,u)];
}

export function atrium(world,kit){
  const {width,back,max,box,beam,pill,polo,orb}=kit;
  const rides=[],bridges=[],glass=[];
  const side=width-2;
  function bridge(y,z1,z2,w){
    const x1=-side,x2=side;
    const d=Math.hypot(x2-x1,z2-z1),a=Math.atan2(z2-z1,x2-x1);
    const sin=Math.sin(a),cos=Math.cos(a);
    const pt=(u,r)=>[x1+u*cos-r*sin,z1+u*sin+r*cos];
    bridges.push({x1,z1,x2,z2,y,width:w});
    const band=(v,o,h,b,c,on=false,r=false)=>{
      const [x,z]=pt(d/2,o);box(x,y+v,z,d+.75,h,b,c,-a,on,r);
    };
    band(-.31,0,.52,w,night,false,true);
    band(-.05,0,.08,w,garnet);
    for(const s of [-1,1]){
      const k=s*w*.5;
      for(const [v,h,b,c,on,r] of [[-.6,.056,.14,champagne,true],[-.43,.25,.16,brass,false,true],
        [-.25,.095,.19,pearl,true],[-.04,.15,.23,night,false,true],[.06,.054,.15,champagne,true],
        [.94,.053,.14,champagne,false],[1,.024,.082,pearl,true]])band(v,k,h,b,c,on,r);
      const [cx,cz]=pt(d/2,k);glass.push([cx,y+.48,cz,d,.82,.043,-a]);
      for(let i=0;i<=20;i++){
        const [x,z]=pt(d*i/20,k);
        box(x,y+.46,z,.062,.98,.062,brass);
        if(i%4===0){
          box(x,y-.24,z,.27,.76,.29,night,-a,false,true);
          orb(x,y-.23,z+.16,.085,champagne,true);
          orb(x,y+1.09,z,.11,pearl,true);
        }
      }
      // Segmented arches and tension struts beneath the span.
      for(let i=0;i<32;i++){
        const u=i/32,v=(i+1)/32;
        const arc=f=>y-.65-2.4*(f*2-1)**4;
        const [x,z]=pt(u*d,k),[xx,zz]=pt(v*d,k);
        beam(x,arc(u),z,xx,arc(v),zz,.135,.15,brass);
        beam(x,arc(u)-.10,z,xx,arc(v)-.10,zz,.04,.06,champagne,true);
        if(i<10||i>22)beam(x,y-.52,z,x,arc(u),z,.073,.083,brass);
      }
    }
    for(let j=1;j<22;j++){
      const [x,z]=pt(j*d/22,0);
      box(x,y-.61,z,.102,.05,w-.18,champagne,-a,true);
    }
  }
  bridge(9.2,back+9.5,back+12,2.3);
  bridge(13.8,12.96,13.28,2.5);

  // Open loggia outside the eastern suites, with a low glass rail and a
  // velvet banquette. The penthouse camera looks out from the lounge.
  const deck=13.8;
  box(14,deck-.24,4,4.15,.45,6.2,night);
  box(14,deck-.04,4,4.12,.08,6.15,garnet);
  box(11.94,deck-.24,4,.06,.085,6.24,champagne,0,true);
  for(const s of [-1,1]){
    const z=4+s*3.04;
    box(14,deck-.24,z,4.1,.085,.08,champagne,0,true);
    box(14,deck+.86,z,4.1,.054,.08,champagne);
    glass.push([14,deck+.44,z,4,.79,.03,0]);
    for(const x of [12,14,15.93])pill(x,deck+.46,z,.045,.045,.92,brass);
    box(14.68,deck+.32,z-.73*s,2.37,.65,1.04,0x8c1240,0,false,true);
    box(14.68,deck+.71,z-.32*s,2.41,.99,.31,garnet,0,false,true);
    box(14.68,deck+1.21,z-.32*s,2.44,.065,.32,champagne);
    for(const x of [13.55,15.81])box(x,deck+.7,z-.7*s,.22,.35,.97,garnet);
    for(const x of [14.07,15.16])box(x,deck+.87,z-.61*s,.54,.5,.27,0xeb8851);
  }
  for(let i=0;i<=4;i++)pill(12,deck+.4,1+1.5*i,.036,.036,.8,brass);
  box(12,deck+.84,4,.079,.056,6.13,champagne);
  glass.push([12,deck+.422,4,.032,.789,6.08,0]);
  const tx=13.19,tz=3.66;
  pill(tx,deck+.36,tz,.12,.12,.74,brass);
  pill(tx,deck+.73,tz,.81,.81,.12,night);
  polo(tx,deck+.8,tz,.79,.79,champagne,true);
  for(const x of [tx-.31,tx+.29]){
    pill(x,deck+.81,tz,.12,.12,.03,champagne);
    pill(x,deck+.95,tz,.019,.019,.28,champagne);
    pill(x,deck+1.1,tz,.14,.14,.097,pearl);
    pill(x,deck+1.15,tz,.133,.133,.018,0xe47646,true);
  }
  pill(tx,deck+1.07,tz-.38,.127,.127,.54,0x035a59);
  pill(tx,deck+1.45,tz-.38,.057,.057,.24,brass);
  pill(tx,deck+1.05,tz-.38,.13,.13,.23,champagne);

  // A vaulted observation roof. The central open bays look out into orbit.
  const roof=x=>18.45+4.1*(1-(x/side)**2);
  for(let i=0;i<=8;i++){
    const z=back+(max-back)*i/8;
    for(let j=0;j<16;j++){
      const x=-side+j*side/8,u=x+side/8;
      beam(x,roof(x),z,u,roof(u),z,.24,.28,0x362234);
      beam(x,roof(x)-.15,z,u,roof(u)-.15,z,.042,.07,i%2?brass:champagne,i%2===0);
      if(i<8){
        const l=(max-back)/8;
        beam(x,roof(x),z,x,roof(x),z+l,.13,.14,brass);
        if(j%2===0)beam(x,roof(x),z,u+side/8,roof(u+side/8),z+l,.052,.052,0x544161);
      }
    }
  }
  const stars=new Float32Array(3300);
  for(let i=0;i<stars.length;i+=3){
    stars[i]=Math.sin(i*11.088)*32;stars[i+1]=24+6*Math.cos(i*34.8);stars[i+2]=Math.cos(i*97.03)*32;
  }
  const field=new T.BufferGeometry();field.setAttribute('position',new T.BufferAttribute(stars,3));
  world.add(new T.Points(field,new T.PointsMaterial({size:.064,color:0xffedc9,depthWrite:false})));
  const space=new T.Mesh(new T.PlaneGeometry(112,112),new T.MeshBasicMaterial({color:0x131333}));
  space.position.y=33;space.rotation.x=Math.PI/2;world.add(space);
  // Readable enamel marquee, with inlaid illuminated suit emblems.
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=384;
  const g=canvas.getContext('2d');
  g.textAlign='center';g.textBaseline='middle';
  const grad=g.createRadialGradient(768,210,50,768,210,800);
  grad.addColorStop(0,'#921639');grad.addColorStop(1,'#260920');
  g.fillStyle=grad;g.fillRect(0,0,1536,384);
  g.font='900 254px Georgia,serif';
  g.shadowBlur=32;g.shadowColor='#ff610a';g.lineWidth=12;g.strokeStyle='#7c310c';g.strokeText('CASINO',768,206);
  g.fillStyle='#fff1b7';g.fillText('CASINO',768,206);
  g.font='bold 172px Georgia,serif';g.fillStyle='#ffbb65';
  for(const x of [120,1416])g.fillText('♦',x,206);
  for(const y of [28,356]){
    g.fillRect(50,y-3,1436,6);
    for(let i=0;i<=46;i++){g.beginPath();g.arc(55+31*i,y<100?52:332,5,0,tau);g.fill();}
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const logo=new T.Mesh(new T.PlaneGeometry(12,3),new T.MeshBasicMaterial({map:tex}));
  const mz=back+5.1,my=6.98;
  logo.position.set(0,my,mz);world.add(logo);
  box(0,my,mz-.25,12.4,3.25,.46,night,0,false,true);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      box(s*(6.1+i*.23),my,mz,.2,3.8-.52*i,.24,brass,0,false,true);
      box(s*(6.1+i*.23),my,mz+.14,.058,3.75-.52*i,.04,pearl,0,true);
    }
    for(let j=0;j<=2;j++)box(0,my+s*(1.5+j*.089),mz,12.1-.5*j,.054,.12,j===1?brass:champagne,0,true);
    for(let i=0;i<9;i++){
      const x=s*(.38+i*.48),y=my+1.65;
      beam(x,y,mz,x*1.45,y+2.7-i*.31,mz,.13,.14,i%2?brass:champagne,i%2===0);
    }
  }
  // Kinetic roulette crown over the marquee. Its brass ball follows the outer track.
  const wheel=new T.Group();
  wheel.position.set(0,12.16,mz+.11);world.add(wheel);
  const wheelFace=document.createElement('canvas');
  wheelFace.width=wheelFace.height=1024;
  const ctx=wheelFace.getContext('2d');
  ctx.translate(512,512);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 40px Georgia,serif';
  const order=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  for(let i=0;i<37;i++){
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,510,-Math.PI/37,Math.PI/37);ctx.closePath();
    ctx.fillStyle=i%2?'#c6083e':i?'#120823':'#087972';ctx.fill();ctx.strokeStyle='#ffd785';ctx.lineWidth=4;ctx.stroke();
    ctx.fillStyle='#fff5b5';ctx.fillText(String(order[i]),442,0);
    ctx.rotate(tau/37);
  }
  for(const [r,c] of [[378,'#ffc979'],[358,'#541127'],[280,'#e3ae46'],[260,'#1f122d'],[145,'#fca948']]){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();
  }
  for(let i=0;i<16;i++){
    ctx.rotate(tau/16);
    ctx.beginPath();ctx.moveTo(0,-352);ctx.lineTo(-28,-295);ctx.lineTo(0,-235);ctx.lineTo(28,-295);ctx.closePath();
    ctx.fillStyle=i%2?'#f97a46':'#ffeab5';ctx.fill();
    if(i%2)continue;
    ctx.beginPath();ctx.moveTo(0,-242);ctx.lineTo(48,-81);ctx.lineTo(0,0);ctx.lineTo(-48,-81);ctx.closePath();
    ctx.fillStyle='#ffedb4';ctx.fill();
    ctx.lineTo(0,-242);ctx.lineTo(0,0);ctx.fillStyle='#ce7137';ctx.fill();
  }
  for(const [r,c] of [[73,'#610b32'],[55,'#ffb054'],[40,'#ffedbc']]){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();
  }
  const wheelTex=new T.CanvasTexture(wheelFace);wheelTex.colorSpace=T.SRGBColorSpace;
  wheel.add(new T.Mesh(new T.CircleGeometry(2.86,64),new T.MeshBasicMaterial({map:wheelTex})));
  for(const [r,tint] of [[3,champagne],[2.86,pearl],[2.04,brass]]){
    const ring=new T.Mesh(new T.TorusGeometry(r,.066,6,60),new T.MeshBasicMaterial({color:tint}));
    wheel.add(ring);
  }
  for(let i=0;i<36;i++){
    const a=tau*i/36;orb(Math.cos(a)*3.17,wheel.position.y+Math.sin(a)*3.17,mz+.07,.084,i%3?champagne:pearl,true);
  }
  const marble=new T.Mesh(new T.SphereGeometry(.14,9,6),new T.MeshBasicMaterial({color:0xfffaff}));
  wheel.add(marble);
  const shared={...kit,rides,bridges};
  const movers=[terraces(world,shared),access(world,shared),revelers(world,shared),lanterns(world,shared)];
  const windows=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x71c4e4,transparent:true,opacity:.28,depthWrite:false}),glass.length);
  const o=new T.Object3D();
  glass.forEach(([x,y,z,w,h,d,a],i)=>{
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=a;o.updateMatrix();windows.setMatrixAt(i,o.matrix);
  });
  world.add(windows);
  return t=>{
    wheel.rotation.z=.24*t;
    const [r,a]=crownBall(still()?0:t);marble.position.set(r*Math.cos(a),r*Math.sin(a),.16);
    for(const update of movers)update?.(t);
  };
}
