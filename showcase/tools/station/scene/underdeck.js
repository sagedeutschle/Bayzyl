import {buildAerials} from './outriggers.js';
import {buildKeel} from './keel.js';
import {buildDynamo} from './dynamo.js';
import {buildHabitat} from './habitat.js';
import {buildShipworks} from './shipworks.js';

const tau=2*Math.PI;
const gold=0xe8a247,brass=0x995338,navy=0x253654,carbon=0x101d3b;
const ice=0xcfffff,amber=0xffc361;
const districts=[0x4dffb8,0xffb54a,0x4af0ff,0xff5881,0x6cbdff,0xdd90ff];

// The lower city is continuous with the superstructure. The same platforms,
// lifts and carriers are visible through the gaps from above and in cutaway.
export function buildUnderdeck(T,world){
  const updates=[buildKeel(T,world),buildAerials(T,world),buildDynamo(T,world),buildHabitat(T,world),buildShipworks(T,world)];
  const temp=new T.Object3D(),tint=new T.Color(),batches=new Map();
  const metal=new T.MeshStandardMaterial({roughness:.48,metalness:.53});
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const shapes={box:new T.BoxGeometry(),disk:new T.CylinderGeometry(1,1,1,36),
    bell:new T.CylinderGeometry(1,.58,1,24)};
  function place(type,lit,color,x,y,z,w,h,d,yaw,bank=0){
    const key=type+lit;
    if(!batches.has(key))batches.set(key,{shape:shapes[type],material:lit?glow:metal,items:[]});
    temp.rotation.set(0,yaw,bank,'YXZ');
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix();
    batches.get(key).items.push([temp.matrix.clone(),color]);
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6,accent=districts[i],c=Math.cos(a),s=Math.sin(a);
    const box=(r,y,offset,w,h,d,color,lit=false,bank=0)=>
      place('box',lit,color,r*c-offset*s,y,r*s+offset*c,w,h,d,-a,bank);
    const disk=(r,y,h,color,lit=false,type='disk')=>
      place(type,lit,color,8*c,y,8*s,r,h,r,-a);
    // Cantilevered observation decks. Two floors of lit bays sit on flared keels.
    disk(1.65,-4.46,.12,navy);
    disk(1.67,-4.514,.063,gold);
    disk(1.60,-4.67,.25,carbon);
    disk(1.53,-4.91,.24,brass,false,'bell');
    disk(.92,-5.038,.06,accent,true);
    disk(.91,-5.145,.17,carbon,false,'bell');
    disk(.47,-5.247,.039,amber,true);
    for(let j=0;j<24;j++){
      const b=a+j*tau/24;
      const side=(r,y,w,h,color,lit=false)=>place('box',lit,color,8*c+r*Math.cos(b),y,
        8*s+r*Math.sin(b),.049,h,w,-b);
      side(1.60,-4.66,.274,.094,j%5?accent:ice,true);
      if(j%2===0)side(1.61,-4.66,.062,.265,gold);
      if(j%3===0)side(1.50,-4.849,.12,.128,navy);
    }
    // The lift shaft enters the narrow foot of the structure overhead.
    disk(.319,-4.34,.12,brass);disk(.265,-1.21,.14,gold);
    disk(.222,-1.117,.052,accent,true);
    for(const q of [-1,1]){
      box(8,-2.76,.285*q,.115,3.1,.059,navy);
      box(8,-2.76,.32*q,.052,3.1,.014,accent,true);
      box(8+.28*q,-2.76,0,.035,3.1,.05,gold);
    }
    // Six enclosed passenger ways and light pipes back to the crystal.
    box(4.575,-4.534,0,3.68,.258,.68,navy);
    box(4.575,-4.405,0,3.68,.026,.394,carbon);
    for(const q of [-1,1]){
      box(4.575,-4.435,q*.322,3.66,.136,.051,gold);
      box(4.575,-4.365,q*.322,3.66,.034,.05,accent,true);
      box(4.575,-4.59,q*.276,3.66,.065,.15,brass);
      for(let j=0;j<10;j++){
        const r=2.94+j*.36;
        box(r,-4.38,q*.161,.18,.014,.033,ice,true);
        if(!(j%3)){
          box(r,-4.296,q*.314,.089,.17,.075,brass);
          box(r,-4.20,q*.314,.065,.065,.058,ice,true);
        }
      }
    }
    // Struts under the concourse suspend the two pneumatic freight tracks.
    box(5.10,-4.78,0,1.45,.18,.17,brass);
    for(const q of [-1,1]){
      box(5.10+q*.617,-4.99,0,.086,.56,.136,gold);
      box(5.10+q*.617,-5.231,0,.093,.066,.144,accent,true);
    }
    box(5.10,-5.298,0,1.32,.089,.115,navy);
  }
  for(const {shape,material,items} of batches.values()){
    const mesh=new T.InstancedMesh(shape,material,items.length);
    items.forEach(([matrix,color],index)=>{mesh.setMatrixAt(index,matrix);mesh.setColorAt(index,tint.set(color))});
    world.add(mesh);
  }

  for(const [radius,color] of [[4.80,0x2887c1],[5.40,0xd9675d]]){
    const line=new T.Mesh(new T.TorusGeometry(radius,.044,5,100),
      new T.MeshBasicMaterial({color,toneMapped:false}));
    line.rotation.x=Math.PI/2;line.position.y=-5.17;
    world.add(line);
  }
  // Instance the moving lifts, shuttles and slung freight pods by finish.
  const pieces=[[],[]],pose=new T.Object3D(),rigs=[];
  function rig(count,parts,move){
    for(let i=0;i<count;i++){
      const matrix=new T.Matrix4();
      rigs.push({i,matrix,move});
      for(const [x,y,z,w,h,d,color,lit] of parts){
        const local=new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
        pieces[lit?1:0].push({matrix,local,color:color||districts[i%6]});
      }
    }
  }
  const shuttle=u=>{const p=Math.max(0,Math.min(1,1.32*(1-Math.abs(u%2-1))-.16));return p*p*(3-2*p)};
  const aim=(r,y,a)=>{pose.position.set(r*Math.cos(a),y,r*Math.sin(a));pose.rotation.y=-a};
  rig(6,[
    [0,0,0,.391,.43,.40,navy],[0,.034,0,.412,.19,.433,null,true],
    [0,.25,0,.43,.08,.452,gold],[0,-.222,0,.423,.079,.45,brass],
    [0,-.174,0,.413,.026,.426,amber,true]
  ],(i,t)=>aim(8,-4.01+2.38*shuttle(i*.64+t/(3.2+i*.16)),i*tau/6));
  rig(6,[
    [0,0,0,.54,.153,.265,brass],[0,.038,0,.48,.095,.272,null,true],
    [0,.119,0,.396,.067,.247,navy],[0,.158,0,.258,.024,.061,ice,true]
  ],(i,t)=>aim(3.17+2.80*shuttle(i*.53+t/3.8),-4.278,i*tau/6));
  for(const dir of [-1,1])rig(12,[
    [0,0,0,.26,.208,.48,navy],[0,.069,0,.28,.063,.456,dir>0?ice:amber,true],
    [0,.135,0,.23,.06,.334,gold],[0,.018,.245*dir,.17,.085,.053,ice,true]
  ],(i,t)=>aim(5.10+dir*.30,-5.023,i*tau/12+dir*(t*.241+.164)));
  const mobile=pieces.map((items,k)=>{
    const mesh=new T.InstancedMesh(shapes.box,k?glow:metal,items.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
    items.forEach(({color},j)=>mesh.setColorAt(j,tint.set(color)));
    world.add(mesh);
    return mesh;
  });
  const result=new T.Matrix4();
  return t=>{
    for(const update of updates)update(t);
    for(const {move,i,matrix} of rigs){move(i,t);pose.updateMatrix();matrix.copy(pose.matrix)}
    mobile.forEach((mesh,k)=>{
      pieces[k].forEach(({matrix,local},j)=>mesh.setMatrixAt(j,result.multiplyMatrices(matrix,local)));
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
}
