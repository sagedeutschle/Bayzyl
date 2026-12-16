// Toys: terminus telescope (interaction only), vault dial, jukebox and Orrery lever.
import {session} from './session.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {hooks,NEVER} from './hooks.js';
import {still,pan} from './interact.js';
import {globalXZ} from './street-map.js';
import {kit,lathe,tint} from './bar.js';
import * as S from './surface.js';

const {PI,sin,cos,hypot,abs,floor}=Math;
const clamp=T.MathUtils.clamp;
const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const wrap=a=>a-2*PI*Math.round(a/(2*PI));
const JUKE=[-24.5,48.45],LEVER=[-4.0,52.4],SCOPE=[0,-100.6];
const TRACKS=[['win',1,.8],['merge',1,.3],['win',.8409,.8],['build',1,.35],['draw',1.1225,.4]];
const BRASS=0xc58b4a,NAVY=0x121526,LACQUER=0x7a1830,RED=0xd8344b,AMBER=0xffbf63,ICE=0x6effdb;

// One Basic vertex-colour mesh whose parts keep known vertex ranges.
function ranges(parts){
  const list=parts.map(([g,hex])=>{const p=g.index?g.toNonIndexed():g;p.deleteAttribute('uv');return tint(p,hex);});
  const edges=[0];for(const g of list)edges.push(edges.at(-1)+g.attributes.position.count);
  return {geometry:mergeGeometries(list),edges};
}

export function props(parent,plots,ui){
  const money=plots.find(b=>b.id==='money'),[dialX,dialZ]=globalXZ(money,0,-21.53);
  let clock=0,on=false,leaving=false,settled=true,before=72,applied=72,x0=0,z0=0,a3=0,a4=0,t0=0,t1=0;
  let s0=-1e9,next=0,lock=-1e9,replayed=false;
  const dim=new T.Color();

  // Telescope: the belvedere supplies the geometry and the solid; this holds the view.
  const scope={id:'scope',x:SCOPE[0],z:SCOPE[1],reach:2.4,cone:1.22,held:()=>on,
    label:()=>on?'Leave telescope':'Look through telescope',
    use(p,t){
      if(!on){
        before=applied=p[5];x0=p[0];z0=p[2];a3=p[3];a4=p[4];t0=still()?NEVER:t;on=true;leaving=false;settled=false;
        ui.scope(true);
      }else{
        t1=still()?NEVER:t;on=false;leaving=true;ui.scope(false);
      }
      ui.cue([{kind:'select',pan:pan(SCOPE[0],SCOPE[1],p)}]);
      ui.redraw();
    }};
  function tick(p){
    // A rebuilt street restores the lever's orrery tempo at once.
    if(!replayed){replayed=true;if(session.fast)hooks.call('orrery','tempo',NEVER,true,true);}
    if((on||leaving)&&abs(p[5]-applied)>.6){release(p);ui.redraw();return;}
    if(on){
      if(hypot(p[0]-x0,p[2]-z0)>.45||abs(p[1]-1.67)>.3){
        on=false;leaving=true;t1=still()?NEVER:clock;ui.scope(false);ui.redraw();
      }else{
        const k=sm((clock-t0)/.7);
        p[5]=applied=clamp(before+(26-before)*k,24,90);
        if(k<1||!settled){
          p[3]=a3+(-.400-a3)*k;p[4]=a4+wrap(-.123-a4)*k;
          if(k>=1)settled=true;
        }
      }
    }
    if(leaving){
      const k=sm((clock-t1)/.5);
      p[5]=applied=clamp(26+(before-26)*k,24,90);
      if(k>=1)leaving=false;
    }
  }

  function release(p){
    if(!on&&!leaving)return;
    // Explore reuses the pose for the next room. Restore now, unless the player zoomed.
    if(abs(p[5]-applied)<=.6)p[5]=before;
    on=leaving=false;ui.scope(false);
  }

  // Vault dial: the money hall's wheel spins through the vault hook.
  const dial={id:'dial',x:dialX,z:dialZ,reach:3.8,cone:1.4,label:()=>'Spin dial',
    enabled:()=>still()||clock-s0>=2.4,
    use(p,t){
      s0=still()?NEVER:t;hooks.call('vault','spin',s0);
      if(still())ui.cue([{kind:'coin'}]);
      else{
        const seq=[.08,.17,.26,.36,.48,.61,.76,.95,1.21,1.70].map((delay,i)=>({kind:'switch',delay,pitch:1.35-.025*i,strength:.8}));
        seq.push({kind:'coin',delay:2.45});ui.cue(seq);
      }
      ui.redraw();
    }};

  // Jukebox: five records cycle through the club band's sting.
  let jb=null,jt0=NEVER,jlen=0,jlast=-1,jdone=-1;
  const juke={id:'juke',x:JUKE[0],z:JUKE[1],reach:3.1,cone:1.13,label:()=>'Play record '+(next+1),
    use(p,t){
      const k=next,[kind,pitch,nominal]=TRACKS[k];next=(next+1)%TRACKS.length;
      jt0=still()?NEVER:t;jlen=nominal/pitch+.4;jdone=k;jlast=-2;
      ui.cue([{kind,pitch,strength:.9,pan:pan(JUKE[0],JUKE[1],p)}]);
      hooks.call('band','sting',jt0,jlen);ui.redraw();
    }};
  function buildJuke(){
    const g=new T.Group();g.name='jukebox';g.position.set(JUKE[0],0,JUKE[1]);g.rotation.y=PI;
    const body=kit();
    const arch=new T.Shape();
    arch.moveTo(-.43,0);arch.lineTo(.43,0);arch.lineTo(.43,.98);arch.absarc(0,.98,.43,0,PI,false);arch.lineTo(-.43,0);
    const shape=new T.ExtrudeGeometry(arch,{depth:.45,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:3,curveSegments:24});
    body.add(shape,LACQUER,0,.14,-.25);
    body.add(new T.BoxGeometry(.9,.14,.56),NAVY,0,.07,0);
    body.add(new T.TorusGeometry(.40,.012,8,32,PI),BRASS,0,1.12,.27);
    for(const x of [-.4,.4])body.add(new T.CylinderGeometry(.012,.012,.98,8),BRASS,x,.63,.27);
    const base=new T.Mesh(body.geometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.3}));
    // Window and grille share one 256 x 384 canvas.
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=384;
    const c=canvas.getContext('2d');
    const glow=c.createRadialGradient(128,140,10,128,140,150);glow.addColorStop(0,'#ffcf7a');glow.addColorStop(.5,'#b25a2a');glow.addColorStop(1,'#0b1226');
    c.fillStyle=glow;c.fillRect(0,0,256,256);
    c.strokeStyle='#0b1226';c.lineWidth=5;
    for(let r=0;r<3;r++)for(let q=0;q<5;q++){c.beginPath();c.arc(48+q*40,70+r*52,15,.25*PI,1.75*PI);c.stroke();}
    c.fillStyle='#1c1010';c.fillRect(0,256,256,128);
    c.fillStyle='#8a5a2c';for(let x=6;x<256;x+=14)c.fillRect(x,262,5,116);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const win=new T.Shape();win.moveTo(-.33,.35);win.lineTo(.33,.35);win.lineTo(.33,.7);win.absarc(0,.7,.33,0,PI,false);win.lineTo(-.33,.35);
    const wg=new T.ShapeGeometry(win,16),wp=wg.attributes.position,wuv=wg.attributes.uv;
    for(let i=0;i<wp.count;i++)wuv.setXY(i,(wp.getX(i)+.33)/.66,1-(1-(wp.getY(i)-.35)/.68)*256/384);
    const grille=new T.PlaneGeometry(.6,.2),gp=grille.attributes.uv;
    for(let i=0;i<gp.count;i++)gp.setXY(i,gp.getX(i),gp.getY(i)*128/384);
    const fronts=mergeGeometries([wg.translate(0,.14,.29),grille.translate(0,.3,.285)]);
    const face=new T.Mesh(fronts,new T.MeshBasicMaterial({map,toneMapped:false}));
    // Fourteen bulbs round the arch and five record pips, one instanced mesh.
    const lamps=new T.InstancedMesh(new T.SphereGeometry(.03,8,6),new T.MeshBasicMaterial({toneMapped:false}),19);
    const o=new T.Object3D();
    for(let j=0;j<14;j++){
      const a=PI*(j+.5)/14;o.position.set(cos(a)*.47,1.12+sin(a)*.47,.29);o.scale.setScalar(1);o.updateMatrix();lamps.setMatrixAt(j,o.matrix);
    }
    for(let j=0;j<5;j++){o.position.set(-.2+j*.1,.205,.3);o.scale.setScalar(.6);o.updateMatrix();lamps.setMatrixAt(14+j,o.matrix);}
    g.add(base,face,lamps);parent.add(g);S.settle(g);
    return {g,lamps,base,face};
  }
  function bulbs(t){
    const playing=jdone>=0&&jt0!==NEVER&&t-jt0<jlen,step=playing?floor((t-jt0)*9):-1;
    const key=playing?step:jdone*100+(jt0===NEVER?1:0);
    if(key===jlast)return;
    jlast=key;
    for(let j=0;j<14;j++){
      const lit=playing?(j+step)%3===0:false;
      jb.lamps.setColorAt(j,dim.setHex(AMBER).multiplyScalar(lit?1:j%3===0?.45:.12));
    }
    for(let j=0;j<5;j++)jb.lamps.setColorAt(14+j,dim.setHex(j===jdone?ICE:AMBER).multiplyScalar(j===jdone?1:.3));
    jb.lamps.instanceColor.needsUpdate=true;
  }

  // Orrery lever: a console with a lamp ring and a lever that eases between its two stops.
  let lv=null,applyLever=0;
  const lever={id:'lever',x:LEVER[0],z:LEVER[1],reach:3.4,cone:1.22,label:()=>session.fast?'Slow orrery':'Speed up orrery',
    enabled:()=>still()||clock-lock>=.9,
    use(p,t){
      session.fast=!session.fast;lock=t;const s=still();
      hooks.call('orrery','tempo',s?NEVER:t,session.fast,s);
      ui.cue([{kind:'switch',pitch:session.fast?.9:1.2,pan:pan(LEVER[0],LEVER[1],p)}]);
      ui.redraw();
    }};
  const STOP=.7,PIVOT_Y=1.02;
  function buildLever(){
    const g=new T.Group();g.name='orrery-lever';g.position.set(LEVER[0],0,LEVER[1]);g.rotation.y=2.8;
    const body=kit();
    body.add(lathe([[0,0],[.2,0],[.21,.03],[.17,.07],[.12,.12],[.09,.22],[.08,.5],[.085,.7],[.1,.82],[.12,.9],[.16,.94],[0,.94]],24),BRASS);
    const plate=new T.BoxGeometry(.34,.04,.3);
    body.add(plate,NAVY,0,.97,0,0,-.3);
    body.add(new T.BoxGeometry(.05,.012,.2),0x05060c,0,.995,0,0,-.3);
    const solid=new T.Mesh(body.geometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.3}));
    const rod=new T.CylinderGeometry(.012,.012,.36,8).translate(0,.18,0);
    const ball=new T.SphereGeometry(.035,14,10).translate(0,.375,0);
    const ring=new T.TorusGeometry(.075,.012,8,32).rotateX(PI/2-.3).translate(0,1.0,.13);
    const {geometry,edges}=ranges([[ring,AMBER],[rod,BRASS],[ball,RED]]);
    const pos=geometry.attributes.position,rest=pos.array.slice(),paint=geometry.attributes.color;
    const glow=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
    g.add(solid,glow);parent.add(g);S.settle(g);
    return {g,glow,pos,rest,paint,edges,angle:null,tone:null};
  }
  function updateLever(t){
    const to=session.fast?STOP:-STOP,from=-to,u=still()?1:sm((t-lock)/.35),a=from+(to-from)*u;
    if(a!==lv.angle){
      lv.angle=a;
      const c=cos(a),s=sin(a);
      for(let i=lv.edges[1];i<lv.edges[3];i++){
        const y=lv.rest[i*3+1],z=lv.rest[i*3+2];
        lv.pos.setXYZ(i,lv.rest[i*3],PIVOT_Y+y*c-z*s,y*s+z*c);
      }
      lv.pos.needsUpdate=true;
    }
    if(lv.tone!==session.fast){
      lv.tone=session.fast;
      const hex=session.fast?ICE:AMBER,col=new T.Color(hex);
      for(let i=lv.edges[0];i<lv.edges[1];i++)lv.paint.setXYZ(i,col.r,col.g,col.b);
      lv.paint.needsUpdate=true;
    }
  }

  // Both toys build when the camera is within 26 m and hide when it leaves or looks away.
  const bounds=[JUKE,LEVER].map(([x,z])=>new T.Sphere(new T.Vector3(x,.9,z),1.4));
  const near=(c,[x,z])=>hypot(c.x-x,c.z-z)<26&&abs(c.y-1.67)<6;
  function draw(t,camera,frustum){
    clock=t;
    const eye=camera.position;
    const a=near(eye,JUKE)&&frustum.intersectsSphere(bounds[0]),b=near(eye,LEVER)&&frustum.intersectsSphere(bounds[1]);
    if(a&&!jb)jb=buildJuke();
    if(jb){jb.g.visible=a;if(a)bulbs(t);}
    if(b&&!lv)lv=buildLever();
    if(lv){lv.g.visible=b;if(b)updateLever(t);}
  }
  const rects=[[JUKE[0],JUKE[1],.75,.58],[LEVER[0],LEVER[1],.55,.5]];
  function clear(x,z,above){
    if(above)return true;
    for(const [cx,cz,hw,hd] of rects)if(abs(x-cx)<hw&&abs(z-cz)<hd)return false;
    return true;
  }
  return {items:[scope,dial,juke,lever],draw,tick,clear,release};
}
