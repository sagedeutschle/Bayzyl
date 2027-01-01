// Mallow the capybara keeper of the Fizz bar, the pour, and the drink order flow.
import * as T from 'three';
import {plush} from './host-kit.js';
import {nameplate,contact} from './hosts.js';
import * as S from './surface.js';
import {still,pan} from './interact.js';
import {kit,lathe} from './bar.js';
import {session} from './session.js';

const {PI,sin,hypot,atan2,min,max}=Math;
const clamp=T.MathUtils.clamp;
// Tuning block: where he stands, where his hand rests and reaches, and where the glass lands.
const K=[13,.2,-91.85],G=[13.42,.94,-91.29],Q=[13,-90.6],END=2.9,RIM=1.06;
const SH=new T.Vector3(.30,.76,0),HAND=new T.Vector3(.13,-.30,.16),L=.364;
const REST=new T.Vector3(.43,.77,.29),OVER=new T.Vector3(.40,.88,.33);
const GRIP=new T.Vector3(0,.06,-.075),SPOUT=new T.Vector3(0,.215,.075);
const SKY=new T.Color(0xffc27a),GROUND=new T.Color(0xffb36b);
const DRINKS={
  lime:{hex:'#c4f06a',name:'Lime fizz'},ember:{hex:'#ffa338',name:'Ember tea'},
  berry:{hex:'#ff6f9e',name:'Berry float'},gold:{hex:'#ffd27a',name:'Gold fizz'}
};

// The sum shop (x 8.6..17.2, z -86.7..-77.3) stands between the avenue and the bar: a sight line through it never sees Mallow.
const SHOP=[8.6,-86.7,17.2,-77.3];
function through(ex,ez){
  let lo=0,hi=1;
  for(const [a,d,l,h] of [[ex,K[0]-ex,SHOP[0],SHOP[2]],[ez,K[2]-ez,SHOP[1],SHOP[3]]]){
    if(Math.abs(d)<1e-9){if(a<l||a>h)return false;continue;}
    let t0=(l-a)/d,t1=(h-a)/d;if(t0>t1)[t0,t1]=[t1,t0];
    lo=max(lo,t0);hi=min(hi,t1);if(lo>hi)return false;
  }
  return true;
}
const sm=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
const ease3=x=>1-(1-min(1,max(0,x)))**3;
export const pour=u=>({
  lift:sm(0,.4,u)*(1-sm(1.8,2.3,u)),tilt:.8*sm(.4,.9,u)*(1-sm(1.35,1.8,u)),fill:sm(.55,1.3,u),
  stream:sm(.5,.6,u)*(1-sm(1.3,1.4,u)),drain:.45*sm(.55,1.3,u),slide:ease3((u-1.9)/.7),take:sm(2.45,2.7,u),
  nod:.22*sm(0,.4,u)*(1-sm(1.8,2.3,u)),warm:sm(2.3,2.9,u)*(1-sm(10.4,12.2,u))
});

// Kit coordinates, metres. Colours: muzzle, dark, cream, bow and fruit greens.
function design(id,k){
  const {head:h,body:b,tail:t,eyes,smile,fur,black,white,rose}=k;
  const muz=0xd7b88a,dark=0x6e4c30,cream=0xf1e7cf,bow=0xb4ec4e,fruit=0x86cf3b;
  h.pelt(0,1.22,-.02,.44,.40,.46,fur);
  h.pelt(0,1.09,.31,.30,.24,.28,muz);
  h.oval(0,.99,.42,.17,.09,.15,cream);
  h.oval(0,1.185,.56,.17,.08,.07,dark);
  for(const s of [-1,1]){
    h.pelt(s*.28,1.06,.12,.14,.12,.13,fur);
    h.oval(s*.07,1.205,.53,.03,.02,.02,black);
    h.pelt(s*.30,1.58,-.12,.10,.10,.07,fur);
    h.oval(s*.30,1.58,-.07,.06,.06,.03,rose);
    h.oval(s*.255,1.318,.38,.076,.04,.04,dark);
    h.oval(s*.255,1.365,.33,.07,.018,.03,dark,0,0,s*.12);
  }
  eyes(.255,1.28,.345,.066);
  smile(1.02,.572,.075);
  h.oval(.02,1.655,-.02,.105,.09,.105,fruit);
  h.oval(-.03,1.69,.04,.03,.02,.02,white);
  h.oval(.02,1.745,-.02,.02,.02,.02,dark);
  for(const s of [-1,1]){
    b.pelt(s*.30,.30,-.05,.16,.17,.20,fur);
    b.line([[s*-.135,.69,.24],[s*-.07,.80,.22]],.011,cream);
    b.oval(s*.07,.82,.235,.065,.045,.04,bow,0,0,s*.35);
  }
  b.oval(0,.62,.262,.18,.14,.04,cream);
  b.oval(0,.38,.275,.30,.215,.052,cream);
  b.oval(.10,.36,.31,.09,.07,.02,0xd9cdb0);
  b.oval(0,.82,.245,.03,.03,.03,bow);
  t.pelt(0,.33,-.30,.085,.08,.08,fur);
}

const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,toneMapped:false,transparent:opacity<1,opacity,depthWrite:opacity>=1});
const shellMat=opacity=>new T.MeshStandardMaterial({color:0xdff7ff,transparent:true,opacity,roughness:.1,side:T.DoubleSide,depthWrite:false});

export function npcs(group,{fizz,eggs,ui}){
  const sphere=new T.Sphere(new T.Vector3(K[0],K[1]+1.04,K[2]),1.78);
  let clock=0,pending=null,lastPose=[13,1.67,-88.8,0,0],lastX=13,mallow=null,lit=-1;
  let order={id:null,t0:-1e9,x:13};
  const tmp={h:new T.Vector3(),dir:new T.Vector3(),sp:new T.Vector3(),q:new T.Quaternion(),qt:new T.Quaternion(),r:new T.Quaternion(),g:new T.Vector3()};
  const X=new T.Vector3(1,0,0),HDIR=HAND.clone().normalize();

  function build(){
    const {root,tick}=plush('barkeep',['Mallow','Capybara',0xb98a5c,0x2b3454],design);
    root.name='npc-barkeep';root.position.set(...K);root.scale.setScalar(1.04);
    const badge=nameplate('Mallow','#c5f26b');
    badge.position.set(0,new T.Box3().setFromObject(root).max.y+.26,0);badge.renderOrder=3;root.add(badge);
    const disc=contact();disc.scale.setScalar(.51);disc.position.y=.006;root.add(disc);
    const paw=root.getObjectByName('paw');
    // Pitcher: glass shell, liquid, and one brass mesh for bands, handle and lid.
    const pitcher=new T.Group();pitcher.name='fizz-pitcher';
    const shell=new T.Mesh(lathe([[0,0],[.055,0],[.07,.02],[.075,.08],[.07,.16],[.06,.2],[.07,.215]],14),shellMat(.3));
    const brass=kit();
    for(const y of [.03,.17])brass.add(new T.TorusGeometry(.075,.007,6,14).rotateX(PI/2),0xb98a45,0,y,0);
    brass.add(new T.TorusGeometry(.06,.012,6,12,PI).rotateZ(-PI/2),0xb98a45,0,.1,-.075,PI/2);
    brass.add(new T.CylinderGeometry(.062,.07,.025,12),0xe0b04e,0,.225,0);
    const trim=new T.Mesh(brass.geometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.5}));
    const liquid=new T.Mesh(new T.CylinderGeometry(.058,.062,.15,12).translate(0,.075,0),basic(0xc4f06a));
    liquid.position.y=.02;
    pitcher.add(shell,trim,liquid);paw.add(pitcher);
    // Glass and its garnishes live in world space beside the bar.
    const glass=new T.Group();glass.name='fizz-glass';glass.visible=false;
    const cup=new T.Mesh(lathe([[0,0],[.032,0],[.036,.01],[.046,.12]],12),shellMat(.28));cup.name='fizz-cup';
    const fillM=new T.Mesh(new T.CylinderGeometry(.04,.033,.11,12).translate(0,.055,0),basic(0xc4f06a));
    fillM.position.y=.012;fillM.name='fizz-fill';
    const garnish={
      lime:new T.Mesh(new T.CylinderGeometry(.05,.05,.008,14),basic(0x86cf3b)),
      ember:new T.Mesh(new T.CylinderGeometry(.005,.005,.17,6),basic(0xb5651d)),
      berry:new T.Group()
    };
    garnish.lime.position.set(.04,.12,0);garnish.lime.rotation.z=.5;
    garnish.ember.position.set(.012,.1,0);garnish.ember.rotation.z=-.16;
    garnish.berry.add(new T.Mesh(new T.SphereGeometry(.035,10,8),basic(0xfff0c8)).translateY(.14),new T.Mesh(new T.SphereGeometry(.012,8,6),basic(0xd6285b)).translateY(.178));
    glass.add(cup,fillM,...Object.values(garnish));
    const stream=new T.Mesh(new T.CylinderGeometry(.008,.008,1,6),basic(0xc4f06a));stream.name='fizz-stream';stream.visible=false;
    group.add(root,glass,stream);
    S.settle(root);
    mallow={root,tick,badge,paw,pitcher,liquid,glass,fillM,garnish,stream,shell};
    dress();
  }
  // Colour the pitcher, stream and glass for the drink being poured, and show only its garnish.
  function dress(){
    if(!mallow||!order.id)return;
    const c=new T.Color(DRINKS[order.id].hex);
    for(const m of [mallow.liquid,mallow.fillM,mallow.stream])m.material.color.copy(c);
    for(const [id,g] of Object.entries(mallow.garnish))g.visible=id===order.id;
  }

  function phase(){return order.id?(still()?END+1:clock-order.t0):-1;}
  function resolve(e){
    if(pending&&e.take>=1){
      session.held=pending;pending=null;
      const d=DRINKS[session.held];ui.held(session.held,d.hex,d.name);ui.redraw();
    }
  }
  function draw(t,camera,frustum){
    clock=t;
    const u=phase(),e=pour(u);
    resolve(e);
    const eye=camera.position,dx=eye.x-K[0],dz=eye.z-K[2],d=hypot(dx,dz);
    const show=d<19&&Math.abs(eye.y-K[1])<6&&frustum.intersectsSphere(sphere)&&!through(eye.x,eye.z);
    if(!show){
      if(mallow){mallow.root.visible=mallow.glass.visible=mallow.stream.visible=false;}
      return;
    }
    if(!mallow)build();
    const {root,tick,badge,paw,pitcher,liquid,glass,fillM,stream}=mallow;
    root.visible=true;
    // Paused or reduced motion freezes every idle term, so two draws at different times give one pose.
    const tt=still()?0:t;
    const pouring=u>=0&&u<END,close=clamp((7.5-d)/3,0,1);
    const look=clamp(atan2(dx,dz),-1,1)*close;
    root.rotation.y=pouring?0:look*.55+.42*sin(.37*tt+1.3)*(1-close);
    const tilt=clamp(atan2(eye.y-K[1]-1.33,d),-.21,.2)*close;
    tick(tt,pouring?0:.45*look,pouring?-e.nod:tilt,0);
    // Aim the right arm at the hand target, then hold the pitcher level against that arm.
    const h=tmp.h.lerpVectors(REST,OVER,e.lift);h.y+=.006*sin(1.7*tt);
    const dir=tmp.dir.subVectors(h,SH);
    if(dir.length()>.98*L)dir.setLength(.98*L);
    paw.quaternion.setFromUnitVectors(HDIR,dir.normalize());
    tmp.qt.setFromAxisAngle(X,e.tilt+(pouring?0:.04*sin(2.1*tt)*(1-close)));
    pitcher.quaternion.copy(paw.quaternion).invert().multiply(tmp.qt);
    pitcher.position.copy(HAND).sub(tmp.g.copy(GRIP).applyQuaternion(pitcher.quaternion));
    liquid.scale.y=max(.001,1-e.drain);liquid.rotation.z=.03*sin(2.1*tt+1);
    badge.visible=d<8.2&&Math.abs(eye.y-K[1])<3.7;
    if(badge.visible){
      const w=clamp(d*.37,1.17,2.05)/1.04;
      badge.scale.set(w,w*.25,1);badge.material.opacity=clamp((8.2-d)*.77,0,1);
    }
    // The glass travels from the counter back to the player's side, shrinks as it is taken, and the stream joins spout to rim.
    const live=order.id&&u>=0&&e.take<1;
    glass.visible=!!live;
    if(live){
      glass.position.set(G[0]+(clamp(order.x,12.2,15.2)-G[0])*e.slide,G[1],G[2]+(-90.56-G[2])*e.slide);
      glass.scale.setScalar(1-e.take);
      fillM.scale.y=max(.001,e.fill);
    }
    pitcher.updateWorldMatrix(true,false);
    const sp=tmp.sp.copy(SPOUT).applyMatrix4(pitcher.matrixWorld);
    stream.visible=!!order.id&&e.stream>.5&&e.tilt>.55&&sp.y>RIM+.02;
    if(stream.visible){
      stream.position.set(sp.x,(sp.y+RIM)/2,sp.z);stream.scale.y=sp.y-RIM;
    }
  }
  // Reduced motion (not pause) tints the light while an Ember tea glass is held: no envelope, no cues.
  const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches&&!document.body.classList.contains('station-paused');
  function warm(){
    if(still())return reduced()&&session.held==='ember'?.55:0;
    if(!order.id||order.id!=='ember')return 0;
    return pour(clock-order.t0).warm;
  }
  // Called after the street rewrites the plaza light each frame; zero warmth leaves the baseline colours untouched.
  function light(hemi){
    const k=warm();
    hemi.color.setHex(0xdeeaff);hemi.groundColor.setHex(0x94d9ff);
    if(k>0){
      hemi.color.lerp(SKY,.6*k);hemi.groundColor.lerp(GROUND,.5*k);
      hemi.intensity*=1+.4*k;
    }
    fizz.glow(k);
  }

  function choose(id){
    if(id==='return'){
      session.held=pending=null;ui.held(null);
      if(!still())ui.cue([{kind:'wood',pitch:1.45,strength:.45}]);
      ui.redraw();return;
    }
    if(!DRINKS[id])return;
    const tip=id==='berry'?eggs.hint():null;
    order={id,t0:still()?-1e9:clock,x:lastX};pending=id;
    dress();
    if(tip)ui.note(tip.text);
    if(!still()){
      const p=pan(Q[0],Q[1],lastPose);
      const seq=[{kind:'splash',delay:.6,pitch:1.15,strength:.8,pan:p},{kind:'slide',delay:1.9,pitch:.95,strength:.55,pan:p},
        {kind:'wood',delay:2.6,pitch:1.45,strength:.45,pan:p}];
      if(tip)seq.push({kind:'reveal',delay:2.7,strength:.6});
      if(id==='ember')seq.push({kind:'switch',delay:2.9,strength:.5});
      if(id==='gold')seq.push({kind:'win',delay:2.7,pitch:1.12,strength:.6});
      ui.cue(seq);
    }
    ui.redraw();
  }
  const items=[{id:'bar',x:Q[0],z:Q[1],reach:2.9,cone:1.22,label:()=>'Order a drink',
    enabled:()=>still()||clock-order.t0>=END,
    use(p){
      lastPose=[p[0],p[1],p[2],p[3],p[4]];lastX=p[0];
      const options=[{id:'lime',label:'Lime fizz · glass'},{id:'ember',label:'Ember tea · warm lights'},
        {id:'berry',label:eggs.hint(false)?'Berry float · hint':'Berry float · glass'}];
      if(eggs.count()===eggs.total)options.push({id:'gold',label:'Gold fizz · glass'});
      if(session.held)options.push({id:'return',label:'Put glass down'});
      ui.talk({title:'Fizz bar',accent:'#c5f26b',say:'Drinks · free',options,choose});
      ui.cue([{kind:'select',strength:.8}]);
    }}];
  function clear(x,z,above){
    if(above)return true;
    for(const [cx,cz,hw,hd] of fizz.solids)if(Math.abs(x-cx)<hw&&Math.abs(z-cz)<hd)return false;
    return hypot(x-K[0],z-K[2])>=.6;
  }
  // A rebuilt HUD starts with an empty glass slot.
  function reheld(){if(session.held){const d=DRINKS[session.held];ui.held(session.held,d.hex,d.name);}else ui.held(null);}
  return {items,draw,light,clear,reheld};
}
