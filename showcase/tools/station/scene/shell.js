import {baker} from './trim.js';
import {frame,M} from './facade.js';

const {PI:pi}=Math;
// Interior shell kit: skirting, dado, wainscot, pier capitals and bases, cove,
// dropped beams with rosettes and arched niches, baked into one trim baker per
// room. Frame: u across (x), y up, v along z, with -z running into the room.
// Every room is one matte chunk, one draw; hall capitals are brass-toned matte.
// Nothing below 3 m stands more than .17 m off a wall, nothing sits in the aisle
// |u|<1.2 below 3.4 m, and no solid is registered.
const subtract=(lo,hi,cuts)=>{
  let runs=[[lo,hi]];
  for(const [a,c] of cuts){
    const x0=Math.min(a,c),x1=Math.max(a,c);
    runs=runs.flatMap(([p,q])=>x1<=p||x0>=q?[[p,q]]:[[p,Math.min(q,x0)],[Math.max(p,x1),q]]).filter(([p,q])=>q-p>.06);
  }
  return runs;
};
export function shell(group,{width,depth:D,height:H,accent,id},{style='bay',trim=0x39415f,pale=0xd9ceb4,piers,pierW=.13,skip={},back=0}={}){
  const hall=style==='hall',W=width/2,k=hall?1.6:1,b=baker('shell:'+id),f=frame(b,0,0,0),brass=0xbb7942;
  const bz=-D+back;
  piers??=hall?Array.from({length:Math.ceil((D-6)/3.2)},(_,i)=>-4-3.2*i):[];
  // 1 and 2: skirting and dado on the side walls and on the back wall outside the centre.
  const sides=subtract(-(D-.25),-.4,[]);
  const runsBack=[[-(W-.15),-3.6],[3.6,W-.15]].flatMap(([p,q])=>subtract(p,q,skip.back||[]));
  for(const [key,y,s] of [['skirting',0,k],['dado',hall?1.4:1.02,k]]){
    for(const [sd,cuts] of [[-1,skip.left||[]],[1,skip.right||[]]])
      for(const [p,q] of subtract(-(D-.25),-.4,cuts))f.sweep(key,trim,M,sd*(W-.004),y,(p+q)/2,q-p,-sd*pi/2,s);
    for(const [p,q] of runsBack)f.sweep(key,trim,M,(p+q)/2,y,bz+.004,q-p,0,s);
  }
  // 3: wainscot panels between consecutive piers on both side walls.
  piers.slice(1).forEach((z,i)=>{
    const gap=piers[i]-z,len=gap-pierW-.14,v=(piers[i]+z)/2;
    if(len<.3)return;
    for(const sd of [-1,1]){
      f.box(trim,M,sd*(W-.016),.5,v,.03,.84,len);
      f.plane('panel',pale,sd*(W-.034),.5,v,len,.84,-sd*pi/2);
    }
  });
  // 4: capitals and bases on every pier; the base sits flush so it projects .17 at most.
  for(const z of piers)for(const sd of [-1,1]){
    if(hall)f.cham(brass,M,sd*(W-.3),H-1.4,z,.6,.16,.6,.03);
    else{
      f.cham(pale,M,sd*(W-.1),H-.85,z,.33,.07,.34,.02);
      f.cham(trim,M,sd*(W-.1),H-.95,z,.27,.12,.28,.02);
    }
    f.cham(trim,M,sd*(W-.035),.22,z,.27,.18,.28,.02);
  }
  // 5: cove where the walls meet the ceiling.
  const cove=hall?2.2:1;
  for(const sd of [-1,1])f.sweep('cove',trim,M,sd*(W-.004),H-.22*cove,-D/2+.1,D-.2,-sd*pi/2,cove);
  f.sweep('cove',trim,M,0,H-.22*cove,bz+.004,width-.2,0,cove);
  // 6 and 7: dropped beams between the piers, one beam down the middle, rosettes at the crossings.
  const marks=hall?Array.from({length:Math.floor((D-2)/4)},(_,i)=>-4-4*i):piers.slice(1).map((z,i)=>(piers[i]+z)/2);
  for(const z of marks){
    f.cham(trim,M,0,H-.06,z,width-.4,.1,.14,.03);
    if(!hall)f.plane('rosette',accent,0,H-.03,z,1.1,1.1,0,pi/2);
  }
  f.cham(trim,M,0,H-.06,-D/2,.14,.1,D-.4,.03);
  // 8: arched niches on the back wall, except where the room has its own wall objects.
  const nw=hall?3.6:2.2,nh=hall?5.2:3,rise=hall?1:.6;
  for(const u of hall?[-W*.5,0,W*.5]:[-3.1,0,3.1]){
    if((skip.back||[]).some(([p,q])=>u+nw/2>p&&u-nw/2<q))continue;
    f.archPlane('niche',accent,u,.3,bz+.016,nw-.2,nh-.1,rise-.05);
    f.arch(trim,M,u,.3+nh-rise,bz,nw,rise,.16,.12,0,.02);
    for(const sd of [-1,1])f.box(trim,M,u+sd*(nw/2-.08),.3+(nh-rise)/2,bz+.07,.16,nh-rise,.12);
  }
  b.build(group);
}
