import {eyeHeight,lane} from './street-map.js';

const high=10.028, z0=lane-16, ease=x=>x*x*(3-2*x);
const unit=x=>Math.min(1,Math.max(0,x));
// Both cars are called to the player's level. Only the car at this level
// opens, so neither end of the upper walk can leave the visitor stranded.
export function pedestrianDeck(){
  const car={y:0,open:1},lifts={'-1':car,'1':car};
  let upstairs=false,rideAt=null,takeoff=null;
  function reset(){
    car.y=0;car.open=1;upstairs=false;rideAt=takeoff=null;
  }
  function cabin(p){return Math.abs(p[0])>=38.0&&Math.abs(p[0])<=40.2&&Math.abs(p[2]-z0)<1.32;}
  function canStep(ground,x,z){
    if(rideAt!==null)return false;
    const ax=Math.abs(x),dz=Math.abs(z-z0);
    if(ax>=36.88&&ax<41.04&&dz<2.1){
      // An open threshold leads into the broader cabin. Keep the solid
      // side and back panels collidable from outside just like the walls.
      return ax<=40.2&&dz<(ax<38?.71:1.32);
    }
    return upstairs?ax<37&&dz<1.17:ground(x,z);
  }
  function jump(p,now=performance.now()){
    if(rideAt===null&&takeoff===null&&!cabin(p))takeoff=now;
  }
  function ride(p,now=performance.now()){
    if(rideAt===null&&takeoff===null&&cabin(p))rideAt=now;
  }
  function update(now,p,reduced){
    if(rideAt!==null){
      const t=reduced?2.76:Math.max(0,(now-rideAt)*.001);
      car.open=1-ease(unit(t/.38))+ease(unit((t-2.38)/.38));
      const f=ease(unit((t-.38)/2));
      car.y=high*(upstairs?1-f:f);
      if(t>=2.76){upstairs=!upstairs;car.open=1;rideAt=null;}
    }
    let rise=0;
    if(takeoff!==null){
      const t=Math.max(0,(now-takeoff)*.001);
      rise=Math.max(0,t*(6.4-8*t));
      if(t>=.8)takeoff=null;
    }
    const next=eyeHeight+car.y+rise;
    const changed=p[1]!==next;
    p[1]=next;return changed;
  }
  return {canStep,jump,ride,lifts,reset,update,
    moving:()=>takeoff!==null||rideAt!==null,
    above:()=>upstairs||rideAt!==null,
    prompt(p,button){
      if(!button)return;
      button.hidden=!cabin(p);button.disabled=rideAt!==null||takeoff!==null;
      const text=rideAt!==null?(upstairs?'Descending':'Ascending'):upstairs?'Street level':'Skybridge';
      if(button.textContent!==text)button.textContent=text;
    }};
}
