// Both teams reason in a frame where their own goal is at z = -80.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const idle=()=>({x:0,y:0,a:false,j:false,d:false});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Estimate a short ballistic arc and its rebounds from the visible ball.
function intercept(c,b,dir,speed){
  let {x,y,vx,vy}=b,z=b.z*dir,vz=b.vz*dir,t=0;
  const cz=c.z*dir;
  for(let k=1;k<=35;k++){
    t=k*.08;
    x+=vx*.08;z+=vz*.08;y+=vy*.08-.048;vy-=1.2;
    if(y<1.43){y=1.43;vy=Math.abs(vy)*.64;}
    if(y>30.57){y=30.57;vy=-Math.abs(vy)*.7;}
    if(Math.abs(x)>62.57){x=Math.sign(x)*62.57;vx*=-.74;}
    if(Math.abs(z)>78.57){
      if(Math.abs(x)<13&&y<9)break;
      z=Math.sign(z)*78.57;vz*=-.74;
    }
    const dx=x-c.x,dz=z-cz;
    const turn=Math.abs(wrap(Math.atan2(dx,-dir*dz)-c.yaw));
    const run=Math.max(0,t-turn*.24);
    const reach=3.5+run*Math.min(25,speed+9*run);
    if(Math.hypot(dx,dz)<reach&&y<5.65)break;
  }
  return {x,z,y,t};
}

// Rank once per team per third of a second. Prefer a clear approach from
// behind the ball. Off-ball cars move into passing lanes and cover the net.
function rotation(s,i,dir){
  if(!(s.size>1))return 0;
  const key='line'+i%2,old=s.bot[key];
  if(old&&old.next>s.t)return old.order.indexOf(i);
  const b=s.ball,all=s.p.filter(p=>p.side===i%2);
  function cost(c){
    const dx=b.x-c.x,dz=b.z-c.z;
    const turn=Math.abs(wrap(Math.atan2(dx,-dz)-c.yaw));
    return Math.hypot(dx,dz)+turn*4+Math.max(0,-dz*dir)*.55+(c.y>6?12:0)
       -(old?.order[0]===c.seat?4:0)+(s.humans?.includes(c.seat)&&s.kick>98&&Math.abs(c.speed)<2?22:0);
  }
  const order=all.sort((a,b)=>cost(a)-cost(b)||a.seat-b.seat).map(c=>c.seat);
  s.bot[key]={order,next:s.t+20};
  return order.indexOf(i);
}
export function driveBot(s,i){
  const round=s.round??1,delay=8+(((s.seed||0)+13*round)>>>0)%11;
  if(s.pause||s.over||s.kick<delay)return idle();
  const mind=s.bot[i]??(s.bot[i]={});
  // Reconsider every five ticks. Jump is a press, never held.
  if(mind.next>s.t)return {...mind.cmd,j:false};
  mind.next=s.t+5;
  const c=s.p[i],b=s.ball,dir=i%2?1:-1,cz=c.z*dir;
  const speed=Math.hypot(c.vx,c.vz);
  const p=intercept(c,b,dir,speed);
  const bx=b.x-c.x,bz=b.z*dir-cz,gap=Math.hypot(bx,bz);
  // Meet an incoming shot before it passes our bumper. The next
  // landing spot may be behind us when a hard shot is already in reach.
  const closing=-b.vz*dir;
  if(closing>6&&bz>0&&bz<38&&p.z<=cz+2.2){
    const t=Math.max(0,(bz-2.2)/closing);
    if(Math.abs(bx+b.vx*t)<4+19*t&&b.y+b.vy*t-7.5*t*t<6){
      p.x=b.x+b.vx*t;p.z=cz+2.2;p.t=t;p.y=Math.max(1.43,b.y+b.vy*t-7.5*t*t);
      mind.retreat=false;
    }
  }
  const dist=Math.hypot(p.x-c.x,p.z-cz);
  const danger=p.z<-44&&Math.abs(p.x)<24;
  const phase=(s.seed||0)*.017+s.t*.019;
  let x=p.x,z=p.z;
  // If caught ahead of the play, curl around the ball instead of
  // driving it into our own net. Drop toward the near post on a break.
  if(!mind.retreat&&p.z<cz-2.8)mind.retreat=true;
  if(mind.retreat&&(p.z>cz+3.4||cz<-74))mind.retreat=false;
  if(mind.retreat){
    const side=Math.sign(c.x-p.x)||Math.sign(p.x)||1;
    x=danger?p.x*.60:clamp(p.x*.55,-11,11);
    z=Math.max(-75,p.z-12);
    if(gap<13&&Math.abs(bx)<4&&bz<1)x=p.x+side*7;
  }else{
    // Approach along the shot line and commit through the ball on contact.
    const aim=2.6*Math.sin(phase*.39);
    const ux=p.x-aim,uz=p.z-80,len=Math.hypot(ux,uz)||1;
    const offset=clamp((dist-3.4)*.66,0,danger?3.2:6);
    x+=ux/len*offset;z+=uz/len*offset;
    if(danger)x+=Math.sign(p.x)*-.9;
    if(s.kick<144&&s.lastTouch===-1){
      // Vary the opening angle, squaring up to an opponent who challenges.
      const rival=s.p[1-i%2],pressure=Math.abs(rival.x)<5&&rival.vz*dir<-5&&rival.vz*dir>-31;
      x+=(pressure ? .42 : 3.1)*Math.sin((s.seed||0)*.018+round*2.4);
    }
  }
  const role=rotation(s,i,dir);
  let wait=false;
  if(role){
    const keeper=role===2||s.size===2&&p.z<10;
    if(keeper){
      z=clamp(p.z*.43-44,-74,-19);
      x=clamp(p.x*.42,-20,20);
    }else{
      z=clamp(p.z-19,-58,58);
      x=clamp(p.x*.56+(p.x>=0?-21:21),-47,47);
    }
    // Top up on the way to a support position without abandoning a save.
    if(s.energy[i]<.28&&!danger&&s.pads){
      let cost=19;
      for(let k=0;k<s.locations.length;k++){
        if(s.pads[k])continue;
        const [px,pz,big]=s.locations[k],err=Math.hypot(px-x,pz*dir-z)-(big?6:0);
        if(err<cost){cost=err;mind.supply=[px,pz*dir]}
      }
      if(cost<19)[x,z]=mind.supply;
    }
    wait=Math.hypot(x-c.x,z-cz)<5.7;
    mind.retreat=false;
  }
  x=clamp(x,-59,59);z=clamp(z,-76,76);
  const yaw=wrap(Math.atan2(x-c.x,-dir*(z-cz))-c.yaw);
  const angle=Math.abs(yaw);
  const wall=Math.abs(c.x)>57||Math.abs(c.z)>73;
  if(wall&&angle>1.96&&speed<5&&!mind.back)mind.back=s.t+24;
  const backing=mind.back>s.t;
  if(mind.back&&s.t>mind.back+40)mind.back=0;
  const drift=!backing&&angle>1.04&&speed>8&&c.ground;
  const steering=angle<.085?0:Math.sign(yaw);
  const reversed=!drift&&c.vx*Math.sin(c.yaw)-c.vz*Math.cos(c.yaw)<-.75;
  const coast=(angle>1.23&&speed>14)||(angle>.58&&speed>20);
  const boost=!role&&s.kick>70&&!backing&&angle<.22&&speed<32&&c.ground&&s.energy[i]>(danger ? .01 : .08)&&
    (dist>22||(!mind.retreat&&gap<11&&bz>2&&p.z<68));
  const elevated=p.y>3.15&&p.y<6.1;
  mind.stall=speed<1.6&&s.kick>60?(mind.stall||0)+5:0;
  const trapped=mind.stall>31||c.ny<.32&&(speed<4||c.y>3);
  const challenge=!mind.retreat&&angle<.68&&p.t<.53&&elevated&&gap<15;
  const jump=!!(c.ground&&(trapped||challenge)&&s.t>(mind.jump||0));
  if(jump)mind.jump=s.t+65;
  mind.cmd=wait&&!trapped?idle():{x:reversed?-steering:steering,y:backing?1:coast?0:-1,a:!!boost,j:jump,d:!!drift};
  return {...mind.cmd};
}
