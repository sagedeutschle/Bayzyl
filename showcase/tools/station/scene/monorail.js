import * as T from 'three';
import * as S from './surface.js';
import {carPose,doorOpening,ringRadius,shuttleZ,spacing} from './tracks.js';

const {PI:pi,sin,cos}=Math,tau=2*pi;
const ink=0x0c192c,carbon=0x182a41,gold=0xc78d45,silver=0xb2ccd4,cream=0xfff3d8;
const liveries={
  orrery:[0xba4733,0xffbd68,0x145688],
  reef:[0x066baa,0x66faff],
  gardens:[0x055844,0x70ffbe],
  club:[0x8a1743,0xff8775]
};
export function monorail(group,id){
  const ring=id==='orrery',deck=ring?11.55:11.4;
  const [paint,line,second]=liveries[id];
  const materials=[S.family(new T.MeshStandardMaterial({roughness:.36,metalness:.38}),'hull'),new T.MeshBasicMaterial()];
  const block=new T.BoxGeometry(),head=new T.IcosahedronGeometry(1);
  const batches=new Map(),tmp=new T.Object3D(),shade=new T.Color(),cars=[];
  let car,leaf=0;
  function part(shape,c,x,y,z,w,h,d,on=false,yaw=0,pitch=0,roll=0){
    const key=shape.id*4+Number(on)*2+Number(!!car);
    if(!batches.has(key))batches.set(key,{shape,surface:materials[Number(on)],items:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(pitch,yaw,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
    batches.get(key).items.push({car,c,leaf,local:tmp.matrix.clone(),origin:x});
  }
  const box=(...args)=>part(block,...args);
  const orb=(...args)=>part(head,...args);
  if(ring){
    // A continuous central guideway with gold rail caps and outriggers.
    // Narrow suspension rods land on the coffered ceiling, leaving the dial clear.
    const at=(a,c,r,y,w,h,d,on=false)=>box(c,r*sin(a),y,r*cos(a),w,h,d,on,a);
    for(let i=0;i<80;i++){
      const a=tau*i/80,R=ringRadius;
      at(a,carbon,R,deck-.32,1.02,.43,.84);
      at(a,ink,R,deck-.075,.13,.11,1.55);
      if(i%2===0)at(a,line,R,deck-.548,.46,.032,.32,true);
      if(i%10!==5)continue;
      for(const s of [-1,1]){
        const r=R+s*1.22;
        at(a,gold,r,15.82,.063,9.32,.063);
        at(a,line,r,11.94,.09,.57,.09,true);
        at(a,gold,r,11.25,.2,.32,.2);
      }
      at(a,carbon,R,11.14,.21,.16,2.52);
      at(a,gold,R,20.42,.16,.12,4.05);
    }
    for(const s of [-1,1]){
      for(const [r,y,d,c] of [[.56,-.028,.066,silver],[.433,-.34,.056,line]]){
        const rail=new T.Mesh(new T.TorusGeometry(ringRadius+s*r,d,5,104),new T.MeshBasicMaterial({color:c}));
        rail.rotation.x=-pi/2;rail.position.y=deck+y;group.add(rail);
      }
    }
  }else{
    const z=shuttleZ;
    box(ink,0,deck-.32,z,31,.44,.86);
    for(const s of [-1,1]){
      box(silver,0,deck-.03,z+s*.56,31,.12,.12);
      box(gold,0,deck-.53,z+s*.42,31,.07,.095);
      box(line,0,deck-.3,z+s*.44,31,.07,.045,true);
    }
    for(let i=-25;i<=25;i++){
      box(carbon,i*.6,deck-.115,z,.12,.11,1.57);
      if(i%2===0)box(line,i*.6,deck-.545,z,.31,.032,.33,true);
    }
    for(const s of [-1,1]){
      // Recessed octagonal terminal doors. The cab stops well before the buffer.
      const cy=deck+1.02;
      box(ink,s*15,cy,z,.18,4.68,4.68);
      for(const [x,r,w,c,on] of [[14.88,2.23,.12,gold],[14.77,2.06,.07,line,true],
        [14.74,1.87,.2,carbon],[14.83,1.62,.054,gold],[14.87,1.36,.034,line,true]]){
        for(let j=0;j<8;j++){
          const a=(j+.5)*tau/8;
          box(c,x*s,cy+r*cos(a),z+r*sin(a),.077,w,r*.84,on,0,a);
        }
      }
      for(let j=-3;j<=3;j++){
        const h=1.81-Math.abs(j)*.2;
        box(carbon,s*14.88,cy,z+j*.28,.1,h,.26);
        box(line,s*14.82,cy,z+j*.28,.05,.067,.19,true);
      }
      // Cantilevered side platforms behind the train, with warm marker lights.
      box(ink,11.23*s,deck+.07,z-1.68,7.32,.27,1.77);
      box(gold,11.23*s,deck+.215,z-1.01,7.32,.055,.089,true);
      box(paint,11.23*s,deck+2.59,z-1.68,7.32,.23,2.07);
      box(line,11.23*s,deck+2.55,z-.62,7.32,.075,.04,true);
      for(let i=0;i<4;i++){
        const x=s*(8.02+i*2.12);
        box(gold,x,deck+1.35,z-2.38,.11,2.42,.11);
        box(cream,x,deck+2.41,z-1.74,.89,.06,.34,true);
      }
      for(let j=0;j<25;j++){
        box(cream,s*(7.79+j*.282),deck+.226,z-.892,.11,.022,.1,true);
      }
      // Brass bench, handrail and two travellers with overnight bags.
      box(carbon,10.86*s,deck+.61,z-2.06,2.47,.17,.57);
      box(paint,10.86*s,deck+.81,z-2.29,2.47,.59,.13);
      box(gold,11.23*s,deck+1.03,z-2.45,7.28,.07,.07);
      for(const j of [-1,1]){
        const x=(10.86+j*.6)*s,y=deck+.71;
        box(gold,x,deck+.43,z-2.06,.16,.44,.35);
        box(j>0?paint:0xce8033,x,y+.31,z-2.025,.45,.6,.31);
        orb(j>0?0xc68757:0xf2bc93,x,y+.74,z-2.015,.183,.213,.17);
        orb(ink,x,y+.87,z-2.054,.19,.141,.18);
        for(const k of [-1,1]){
          box(ink,x+k*.12,y+.04,z-1.78,.157,.17,.51);
          box(ink,x+k*.12,y-.19,z-1.6,.16,.48,.175);
          box(ink,x+k*.12,y-.397,z-1.54,.17,.15,.32);
        }
        box(j<0?0x87382a:0x24475b,x+.395,y-.204,z-1.64,.291,.52,.34);
        box(gold,x+.395,y+.083,z-1.64,.126,.067,.085);
      }
      const hanger=s*10.94;
      box(ink,hanger,deck-.45,z-.76,.32,.25,4.11);
      for(const d of [-1,1]){
        const cable=z+(d>0?1.19:-2.68);
        box(gold,hanger,15.43,cable,.103,9.02,.13);
        box(line,hanger,13.97,cable,.122,.91,.14,true);
        box(gold,s*13.28,10.56,z+d*.38,3.72,.16,.14,false,0,0,-s*.29);
      }
    }
  }
  // Cars share three instance batches across the entire room. Passengers
  // sit between the glazing bands, with a separate head, jacket and hair.
  const count=ring?4:3;
  for(let train=0;train<(ring?2:1);train++)for(let i=0;i<count;i++){
    const cab=i===0?1:i===count-1?-1:0;
    car={train,index:i,cab,matrix:new T.Matrix4()};cars.push(car);
    const body=train?second:paint,trim=train?0x71e4ff:line;
    box(ink,0,.26,0,3.11,.29,1.28);
    box(body,0,.61,0,3.28,.55,1.48);
    box(cream,0,.86,0,3.31,.11,1.49);
    box(carbon,0,1.32,0,3.24,.84,1.12);
    box(body,0,1.79,0,3.31,.2,1.47);
    box(silver,0,1.91,0,3.11,.06,1.29);
    box(ink,0,1.97,0,1.49,.095,.78);
    for(let k=-2;k<=2;k++)box(gold,k*.25,2.023,0,.063,.03,.59);
    if(i!==count-1)box(ink,-spacing/2,1.06,0,.58,1.28,.98);
    for(const s of [-1,1]){
      box(ink,s*1.03,.125,0,.52,.19,1.24);
      box(cream,0,1.3,.58*s,2.98,.74,.06,true);
      box(ink,0,1.31,.68*s,3.13,.09,.066);
      box(trim,0,1.72,.74*s,3.32,.065,.05,true);
      box(trim,0,.46,.74*s,3.3,.057,.034,true);
      for(let j=-2;j<=2;j++)box(body,j*.76,1.3,s*.674,.092,.81,.154);
      // Twin sliding doors with illuminated thresholds.
      const door=.76*(cab||1);
      box(cream,door,.98,.757*s,.5,1.23,.018,true);
      for(const k of [-1,1]){
        leaf=!ring&&cab&&s===-1?k:0;
        box(ink,door+.128*k,.98,.78*s,.252,1.24,.026);
        box(trim,door+.121*k,1.27,.8*s,.156,.49,.021,true);
      }
      leaf=0;
      box(silver,door,.32,.73*s,.58,.08,.21);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.76;
        if(Math.abs(x-door)<.4&&j%2===1)continue;
        const q=(i+j+train+(s>0?0:2))%4,h=1.32+.045*(q%3);
        const skin=[0xc68757,0xeeaf7b,0x944832,0xe39d63][q];
        box([0x204661,0x77143c,0x5e334d,0x162a3b][q],x,1.053,.67*s,.273,.312,.11);
        box(skin,x,h-.14,.67*s,.112,.23,.092);
        orb(skin,x,h,.665*s,.133,.157,.115);
        orb(q===1?0x68291e:ink,x,h+.107,.668*s,.141,.08,.123);
      }
      if(cab){
        box(cream,cab*1.679,.72,s*.46,.066,.121,.27,true);
        box(trim,cab*1.684,.57,s*.46,.066,.043,.28,true);
      }
    }
    if(cab){
      box(body,cab*1.63,.7,0,.13,.59,1.41);
      box(ink,cab*1.667,1.3,0,.117,.81,1.36,false,0,0,cab*.19);
      box(0x257295,cab*1.729,1.34,0,.066,.57,1.19,true,0,0,cab*.19);
      box(gold,cab*1.773,1.34,0,.044,.66,.052,false,0,0,cab*.19);
      box(cream,cab*1.656,1.766,0,.116,.075,.81,true);
    }
  }
  const moving=[],matrix=new T.Matrix4();
  for(const {shape,surface,items} of batches.values()){
    const mesh=new T.InstancedMesh(shape,surface,items.length);
    items.forEach(({c,local},i)=>{mesh.setColorAt(i,shade.set(c));mesh.setMatrixAt(i,local);});
    if(items[0].car){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,deck+1,ring?0:shuttleZ),16);
      moving.push({mesh,items});
    }
    group.add(mesh);
  }
  function tick(t){
    for(const c of cars){
      const {x,y,z,angle,bank}=carPose(id,t,c.index,c.train);
      c.open=c.cab&&!ring?doorOpening(t,c.cab):0;
      tmp.position.set(x,y,z);tmp.rotation.set(bank,angle,0,'YXZ');tmp.scale.setScalar(1);tmp.updateMatrix();
      c.matrix.copy(tmp.matrix);
    }
    for(const {mesh,items} of moving){
      for(let i=0;i<items.length;i++){
        const {car,local,leaf,origin}=items[i];
        if(leaf)local.elements[12]=origin+leaf*car.open*.258;
        mesh.setMatrixAt(i,matrix.multiplyMatrices(car.matrix,local));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);
  return tick;
}
