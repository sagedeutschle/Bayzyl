import {roadPoint} from './traffic.js';
import {buildTerminals} from './terminals.js';
import {buildAstrolabe} from './astrolabe.js';
import {ornament,quayBearings,wheel,carriage} from './ornament.js';
import {solarWings} from './outriggers.js';

const pi=Math.PI,sector=pi/3;
const navy=0x122344,indigo=0x312049,steel=0x31516c,teal=0x01777c;
const gold=0xe69b43,brass=0x9e5132,rose=0xd33958,copper=0xb35935;
const pearl=0xffecbe,mint=0x60ffce,cyan=0x53eaff,honey=0xffba4c,ruby=0xff5087;

// A recessed gallery takes the load of the piers without obscuring the
// cranes or crossing the ferry lane above. Three bays have landing cranes
// already, the alternate three are the leisure pier and the watch towers.
function quay(group,a,i){
  const {box,rod}=group(a);
  const trim=[cyan,honey,ruby,0xa596ff,0x9eefff,mint][i];
  box(navy,9.01,-.759,0,1.33,.39,2.18);
  box(brass,9.05,-.56,0,1.50,.08,2.25);
  box(gold,9.18,-.982,0,1.18,.065,2.19);
  for(const side of [-1,1]){
    rod(steel,[8.5,-.89,.98*side],[9.88,-.356,1.14*side],.105);
    rod(gold,[8.67,-.93,.84*side],[9.89,-.41,1.1*side],.046);
    rod(copper,[8.37,-.65,1.04*side],[8.03,-.19,2.35*side],.13);
    rod(steel,[8.96,-1.0,.89*side],[8.03,-.38,2.33*side],.11);
    for(const j of [-1,0,1]){
      box(steel,9.54,-1.11,.625*side+j*.117,.41,.272,.078);
      box(trim,9.69,-1.221,.625*side+j*.117,.14,.053,.071,true);
    }
  }
  for(let j=-4;j<=4;j++){
    box(j%3?trim:pearl,8.338,-.734,j*.227,.028,.11,.159,true);
    box(gold,8.312,-.785,j*.227+.112,.081,.352,.053);
  }
  // The outboard fascia is seen from below on the rail camera.
  for(let j=-2;j<=2;j++){
    box(gold,9.443,-1.206,.224*j,.102,.386,.068);
    box(j%2?trim:pearl,9.502,-1.207,.224*j,.035,.157,.046,true);
  }
  if(i%2===0)return;
  box(indigo,9.049,-.272,0,1.46,.453,2.58);
  box(gold,9.049,-.079,0,1.49,.065,2.626);
  box(navy,9.037,-.036,0,1.38,.066,2.50);
  box(trim,8.304,-.374,0,.028,.042,2.388,true);
  for(const sign of [-1,1]){
    const z=1.147*sign;
    for(const x of [8.49,9.47]){
      box(brass,x,.163,z,.097,.33,.097);
      box(gold,x,.324,z,.155,.06,.155);
      box(pearl,x,.423,z,.081,.14,.081,true);
    }
    box(steel,9,-.26,z,.751,.24,.367);
    box(gold,9,-.176,z,.814,.058,.37);
    box(trim,9,-.211,z,.696,.053,.373,true);
  }
}

function pavilionWheel(group){
  const a=quayBearings[0],{x,y,r,cabins}=wheel;
  const {rod,shape,box}=group(a);
  const rim=group(a,x,y,0,true);
  const cabinsOnWheel=[];
  box(teal,9.04,.032,0,.82,.072,1.925);
  for(const side of [-1,1]){
    const p=x+side*.279;
    for(const foot of [-1,1]){
      rod(steel,[p,.051,.612*foot],[p,y,0],.103);
      rod(gold,[p+side*.056,.051,.612*foot],[p+side*.056,y,0],.039);
      box(brass,p,.142,foot*.578,.216,.219,.208);
      box(pearl,p,.155,foot*.578,.223,.043,.216,true);
    }
    shape('column',gold,p,y,0,.438,.13,.438,false,pi*.5);
    shape('column',navy,p+side*.078,y,0,.345,.05,.345,false,pi*.5);
    shape('gem',cyan,p+side*.122,y,0,.202,.268,.266,true);
    for(let k=0;k<8;k++){
      const a=k*pi/4;
      box(pearl,p+side*.105,y+.158*Math.cos(a),.158*Math.sin(a),.035,.017,.017,true);
    }
  }
  const point=(s,d,v)=>[s,Math.cos(v)*d,Math.sin(v)*d];
  for(let i=0;i<cabins;i++){
    const v=i*2*pi/cabins,w=v+2*pi/cabins;
    const color=[ruby,honey,cyan,mint][i%4];
    for(const side of [-1,1]){
      const dx=.15*side;
      rim.rod(gold,point(dx,.04,v),point(dx,r,v),.026);
      rim.rod(pearl,point(dx,.38,v),point(dx,.63,v),.011,true);
      rim.rod(i%2?brass:copper,point(dx,r,v),point(dx,r,w),.047);
      rim.rod(color,point(dx,.715,v),point(dx,.715,w),.023,true);
      // Headlamps sit outside the hanging cabins. A twelve-sided clock
      // is circumscribed by a finer, dotted ring of marquee lights.
      for(let step=0;step<5;step++){
        const angle=v+(w-v)*step/5;
        const offset=step===0?.049:.024;
        rim.box(step?pearl:color,...point(dx*1.16,r-.013,angle),.032,offset,offset,true,0,0,angle);
      }
      rim.rod(gold,point(dx,.492,v),point(dx,.717,(v+w)/2),.015);
      rim.rod(gold,point(dx,.492,w),point(dx,.717,(v+w)/2),.015);
    }
    rim.rod(gold,point(-.157,r,v),point(.157,r,v),.038);
    const cab=group(a,x,0,0,true);
    cab.box(brass,0,-.03,0,.04,.081,.038);
    cab.box(navy,0,-.114,0,.19,.137,.17);
    cab.box(color,0,-.107,0,.197,.069,.177,true);
    cab.box(gold,0,-.058,0,.207,.032,.195);
    cab.box(rose,0,-.174,0,.185,.051,.189);
    for(const edge of [-1,1])cab.box(brass,0,-.108,edge*.048,.203,.099,.016);
    cab.box(gold,0,-.194,0,.191,.012,.191);
    cab.box(pearl,0,-.207,0,.095,.015,.114,true);
    cabinsOnWheel.push(cab);
  }
  return t=>{
    rim.pivot.rotation.x=carriage(t,0).angle;
    rim.base.updateMatrixWorld();
    cabinsOnWheel.forEach(({base,pivot},i)=>{
      const pose=carriage(t,i);
      pivot.position.set(0,pose.y,pose.z);
      base.updateMatrixWorld();
    });
  };
}

// A two-sided mechanical clock and an observatory bookend the rear quays.
// Each has a stepped silhouette of its own above the avenue's roof line.
function watchtower(group,a,east){
  const {shape,box,rod}=group(a,9.034);
  const tint=east?mint:ruby,h=east?1.27:1.84;
  const stone=east?teal:indigo;
  for(const side of [-1,1]){
    for(let row=0;row<3;row++){
      const z=side*(.51+row*.215);
      const top=(2-row)*.184+.36+(east ? .14 : 0);
      box(stone,0,top/2,z,.562,top,.206);
      box(gold,0,top,z,.591,.063,.231);
      box(tint,0,top*.59,z,.569,top*.51,.065,true);
      shape('spire',brass,0,top+.19,z,.235,.33,.235);
      shape('gem',pearl,0,top+.377,z,.082,.128,.082,true);
    }
  }
  for(let n=0;n<4;n++){
    const width=1.04-.111*n;
    const bottom=h*n*.25;
    box(stone,0,bottom+h*.124,0,width*.87,h*.25,width);
    box(gold,0,bottom+.024,0,width*.95,.051,width+.043);
    for(let j=-2;j<=2;j++)box((j+n)%3?tint:pearl,0,bottom+h*.14,j*width*.176,width*.887,h*.142,.048,true);
    for(const s of [-1,1])box(copper,0,bottom+h*.147,s*width*.5,.18,h*.227,.082);
  }
  box(gold,0,h,0,.91,.119,.926);
  if(east){
    shape('column',navy,0,h+.141,0,.85,.192,.85);
    shape('column',mint,0,h+.25,0,.769,.033,.769,true);
    const barrel=group(a,9.034,h+.384,0,true);
    for(const [base,length,diameter,color,glow] of [
      [-.39,.29,.236,brass],[-.253,.118,.333,gold],[-.064,.301,.165,navy],
      [.212,.26,.269,teal],[.564,.446,.362,steel],[.412,.061,.423,gold],
      [.791,.166,.445,gold],[.892,.049,.38,mint,true]
    ])barrel.box(color,base,0,0,length,diameter,diameter,glow);
    for(const s of [-1,1]){
      barrel.rod(gold,[.36,s*.141,.142],[.812,s*.221,.209],.038);
      barrel.rod(gold,[.36,s*.141,-.142],[.812,s*.221,-.209],.038);
    }
    return t=>{
      barrel.pivot.rotation.set(0,.72*Math.sin(t*.24),.78+.19*Math.cos(t*.43),'YXZ');
      barrel.base.updateMatrixWorld();
    };
  }
  const clock=h+.315;
  const hands=group(a,9.034,clock,0,true);
  shape('column',gold,0,clock,0,.92,.58,.92,false,pi/2);
  for(const s of [-1,1]){
    shape('column',navy,s*.315,clock,0,.811,.06,.811,false,pi/2);
    for(let j=0;j<12;j++){
      const v=2*pi*j/12;
      box(j%3?pearl:tint,s*.355,clock+.333*Math.cos(v),.333*Math.sin(v),.021,j%3 ? .048 : .092,.033,true,0,0,v);
    }
    hands.box(honey,s*.379,.137,0,.026,.292,.029,true);
    rod(gold,[s*.369,clock,0],[s*.369,clock+.10,-.129],.035);
    shape('gem',pearl,s*.398,clock,0,.078,.096,.096,true);
  }
  shape('spire',brass,0,clock+.528,0,.305,.384,.305);
  shape('gem',ruby,0,clock+.757,0,.133,.187,.133,true);
  return t=>{hands.pivot.rotation.x=t*.116;hands.base.updateMatrixWorld();};
}

// On the inside edge of the road a scalloped bow rises as the pavement
// descends. Derive the hangers from the actual curve, including its slope.
function viaducts(group){
  const {rod,box}=group(0);
  for(let i=0;i<6;i++){
    const tint=[mint,cyan,honey,ruby,0x89aaff,0xf58aff][i];
    let previous,edge;
    for(let j=0;j<=14;j++){
      const u=j/14,v=Math.sin(pi*u),a=i*sector+.137+u*(sector-.274);
      const p=roadPoint(a,-.46,{});
      const cap=[p.x,.667+.43*v,p.z];
      const foot=[p.x,p.y-.065,p.z];
      if(previous){
        rod(gold,previous,cap,.044);
        rod(brass,edge,foot,.047);
      }
      if(j%2===0){
        rod(steel,cap,foot,.043);
        box(j%4?pearl:tint,p.x,cap[1]+.024,p.z,.062,.062,.062,true);
      }
      if(j===7){
        box(gold,p.x,cap[1]+.042,p.z,.123,.163,.123,true);
        box(tint,p.x,cap[1]+.185,p.z,.06,.173,.06,true);
      }
      previous=cap;edge=foot;
    }
  }
}

export function buildExterior(T,world){
  const {group,finish}=ornament(T,world);
  const movement=[buildAstrolabe(T,world),buildTerminals(T,world),solarWings(T,world,group)];
  for(let i=0;i<6;i++)quay(group,(i+.5)*sector,i);
  viaducts(group);
  movement.push(pavilionWheel(group),watchtower(group,quayBearings[1],false),watchtower(group,quayBearings[2],true));
  const commit=finish();
  return t=>{
    for(const update of movement)update(t);
    commit();
  };
}
