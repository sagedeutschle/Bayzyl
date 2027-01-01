// Six discoveries: the engine, the trigger table and the hint chain.
// State lives in this closure only; a reload starts again.
import {hooks,NEVER} from './hooks.js';
import {still} from './interact.js';
import {session} from './session.js';
import {local} from './street-map.js';

const {PI,sin,cos,hypot,abs}=Math;
const wrap=a=>a-2*PI*Math.round(a/(2*PI));
const ARMS=[[0,33.4],[12.6,46],[0,58.6],[-12.6,46]];
const T=[
  {id:'planet',kind:'look',lvl:0,box:[-8.2,8.2,-103.3,-96.5],aim:[12,43,-196],cone:.157,hold:2,
    cue:[{kind:'reveal'}],note:'Rings aligned',hint:'Face the planet from the end of the row.',after:null},
  {id:'crystal',kind:'jump',lvl:1,box:[-2.2,2.2,-81.17,-78.83],echo:['planet'],
    cue:[{kind:'reveal',pitch:1.26},{kind:'switch',pitch:1.2,delay:.25}],note:'Crystal lit',hint:'Jump under the crystal on the Skybridge.',after:'planet'},
  {id:'starmap',kind:'lap',lvl:0,cue:[{kind:'win'}],note:'Star map lit',hint:'Walk all four Orrery arms in a loop.',after:'crystal'},
  {id:'manta',kind:'look',lvl:0,disc:[0,78,1.2],pitch:.9,yaw:PI,tol:1.2,hold:1.5,
    cue:[{kind:'splash',pitch:.8},{kind:'reveal',pitch:.8,delay:.5}],note:'Pearl on the medallion',hint:'Look straight up from the Aquarium medallion.',after:null},
  {id:'invader',kind:'jump',lvl:0,bay:'disc',cue:[{kind:'hit'}],note:'Invader hit',hint:'Jump at the back wall in Reversi.',after:'manta'},
  {id:'grotto',kind:'enter',lvl:0,rings:[[45.2,41.0,1.1],[45.2,51.0,1.1]],
    cue:[{kind:'reveal',pitch:.9}],note:'Lanterns lit',hint:'Walk round behind the Gardens cascade.',after:null}
];

export function secrets(plots,ui){
  const found=session.found,since=new Map(),total=T.length;
  let air=false,ring=[],replay=true;
  const disc=plots.find(b=>b.id==='disc');
  function hint(commit=true){
    for(let k=1;k<=total;k++){
      const i=(session.tip+k)%total,e=T[i];
      if(found.has(e.id)||(e.after&&!found.has(e.after)))continue;
      if(commit)session.tip=i;
      return {id:e.id,text:e.hint};
    }
    return null;
  }
  const inside=(e,x,z)=>{
    if(e.box)return x>=e.box[0]&&x<=e.box[1]&&z>=e.box[2]&&z<=e.box[3];
    if(e.disc)return hypot(x-e.disc[0],z-e.disc[1])<=e.disc[2];
    if(e.bay){const [u,v]=local(disc,x,z);return abs(u)<1.4&&v>=-8.06&&v<=-6.2;}
    return e.rings.some(([cx,cz,r])=>hypot(x-cx,z-cz)<=r);
  };
  function gaze(e,x,y,z,pitch,yaw){
    if(e.aim){
      const el=-pitch,dx=e.aim[0]-x,dy=e.aim[1]-y,dz=e.aim[2]-z,d=hypot(dx,dy,dz);
      return (-sin(yaw)*cos(el)*dx+sin(el)*dy-cos(yaw)*cos(el)*dz)/d>cos(e.cone);
    }
    return -pitch>=e.pitch&&abs(wrap(yaw-e.yaw))<e.tol;
  }
  // Four adjacent arms in one direction make a lap; an opposite arm or a reversal restarts the ring.
  function lapStep(x,z){
    const a=ARMS.findIndex(([cx,cz])=>hypot(x-cx,z-cz)<1.7);
    if(a<0||a===ring.at(-1))return false;
    if(!ring.length){ring=[a];return false;}
    const d=(a-ring.at(-1)+4)%4,dir=ring.length>1?(ring[1]-ring[0]+4)%4:d;
    if(d===2||d!==dir){ring=[a];return false;}
    ring.push(a);
    return ring.length===4;
  }
  function fire(e,room){
    found.add(e.id);room.dataset.secret=e.id;
    const n=found.size,second=n===total?'Gold fizz is at the bar.':(hint()?.text||'');
    ui.note(e.note+' · '+n+' of '+total+(second?'\n'+second:''));
    ui.cue(e.cue);
    const t0=still()?NEVER:clock;
    hooks.call(e.id,'fire',t0);
    for(const name of e.echo||[])hooks.call(name,'echo',t0);
    ui.redraw();
  }
  let clock=0;
  function update(p,room,above,now){
    if(room.dataset.trip)return;
    clock=now;
    // A rebuilt street shows the end state of every egg already found, with no note and no cue.
    if(replay){replay=false;for(const e of T)if(found.has(e.id))hooks.call(e.id,'fire',NEVER);}
    const [x,y,z,pitch,yaw]=p,base=1.67+(above?10.028:0),hi=y>base+.55,hop=hi&&!air;
    air=hi?true:(y<base+.2?false:air);
    for(const e of T){
      if(found.has(e.id)||e.lvl!==(above?1:0))continue;
      let go=false;
      if(e.kind==='jump')go=hop&&inside(e,x,z);
      else if(e.kind==='look'){
        if(inside(e,x,z)&&gaze(e,x,y,z,pitch,yaw)){
          if(!since.has(e.id))since.set(e.id,now);
          go=still()||now-since.get(e.id)>=e.hold;
        }else since.delete(e.id);
      }else if(e.kind==='lap')go=lapStep(x,z);
      else go=inside(e,x,z);
      if(go)fire(e,room);
    }
  }
  return {update,hint,count:()=>found.size,total,
    _force(id){for(const e of T)if(!id||e.id===id)found.add(e.id);}};
}
