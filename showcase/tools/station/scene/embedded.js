import * as T from 'three';
import * as S from './surface.js';
import {loft,pick,RINGS,solveArm,LOOPS} from './figure-kit.js';

// Embedded figures (L1): the people standing and working inside the bays and
// halls, rebuilt from the figure kit's loft recipes. Every room's figures share
// one street-wide bank of two instanced draws (limb, skull), so L1
// costs two draws in a street view however many rooms are in the frustum.
// A room's tick fills the bank only while the room is visible, so faces follow
// the visible rooms. Each figure is six rigid joints that are pure functions
// of t: body, head and an upper arm and forearm per side, the arms following
// a LOOPS verb through solveArm.
const {PI,sin}=Math;
const CAPACITY={limb:2240,skull:480};

const up=new T.Vector3(0,1,0),xAxis=new T.Vector3(1,0,0),down=new T.Vector3(0,-1,0);
const qSway=new T.Quaternion(),qA=new T.Quaternion(),qB=new T.Quaternion(),euler=new T.Euler(),
  shoulder=new T.Vector3(),elbow=new T.Vector3(),one=new T.Vector3(1,1,1),
  rootM=new T.Matrix4(),jointM=new T.Matrix4(),worldM=new T.Matrix4(),partM=new T.Matrix4(),tint=new T.Color();
const UPPER=.3,FORE=.29;

const banks=new WeakMap();
function bankOf(root){
  if(banks.has(root))return banks.get(root);
  const shapes={
    limb:loft(T,5,pick(RINGS.limb,[0,2,4])),
    skull:loft(T,8,pick(RINGS.skull,[0,2,4,6,8]))
  };
  const material=S.family(new T.MeshStandardMaterial({roughness:.62,metalness:.05}),'arch',{finish:false});
  const bank={cursor:{},active:[],frame:-1,primed:0,gen:0};
  for(const k of Object.keys(shapes)){
    const mesh=new T.InstancedMesh(shapes[k],material,CAPACITY[k]);
    mesh.name='embedded:'+k;mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,tint.setHex(0));mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    // The street primes the bank before the renderer uploads instance buffers; each mesh then skips its own flush once. Without a prime, flush here as a fallback.
    mesh.onBeforeRender=(renderer,scene,camera)=>{if(bank.primed>0){bank.primed--;return;}flush(bank,renderer.info.render.frame,camera);};
    bank.cursor[k]=0;bank[k]=mesh;root.add(mesh);
  }
  bank.shapes=shapes;
  banks.set(root,bank);
  return bank;
}

// Once per rendered frame: of the figures that visible rooms registered, pose and write
// those inside the frustum and within 70 m, then start the next frame empty.
const frustum=new T.Frustum(),view=new T.Matrix4(),ball=new T.Sphere(),eye=new T.Vector3();
function flush(bank,frame,camera){
  if(bank.frame===frame)return;
  bank.frame=frame;
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(view);
  eye.setFromMatrixPosition(camera.matrixWorld);
  for(const k of ['limb','skull'])bank.cursor[k]=0;
  for(const f of bank.active){
    if(!f.room.visible)continue;
    ball.center.set(f.world.elements[12],f.world.elements[13]+.9,f.world.elements[14]);ball.radius=1.2;
    if(!frustum.intersectsSphere(ball)||ball.center.distanceTo(eye)>70)continue;
    f.pose(f.t);
    for(const it of f.items){
      const mesh=bank[it.shape],i=bank.cursor[it.shape];
      if(i>=CAPACITY[it.shape])continue;
      mesh.setMatrixAt(i,partM.multiplyMatrices(f.world,jointM.multiplyMatrices(f.joints[it.joint],it.m)));
      mesh.setColorAt(i,it.color);
      bank.cursor[it.shape]=i+1;
    }
  }
  bank.active.length=0;bank.gen++;
  for(const k of ['limb','skull']){
    const mesh=bank[k];mesh.count=bank.cursor[k];mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
}

// Called at the end of the street's draw, before gpu.render: three r187 uploads instanceMatrix and
// instanceColor while projecting the scene, before any onBeforeRender, so a flush there arrives a frame late.
let primeFrame=-2;
export function prime(root,camera){
  const bank=banks.get(root);if(!bank)return;
  flush(bank,primeFrame--,camera);bank.primed=2;
}

// A room's figures. group is the room's own group (its matrix places the room in the street).
export function embodied(group){
  const root=group.parent||group,bank=bankOf(root),people=[];
  const make=({x,z,yaw,n=0,verb='browse',seated=false,lift=0,look,base=null})=>{
    const {skin,hair,coat,trouser,shoe}=look,items=[];
    const part=(joint,shape,c,px,py,pz,sx,sy,sz,pitch=0,ry=0,roll=0)=>{
      euler.set(pitch,ry,roll,'YXZ');
      items.push({joint,shape,color:new T.Color(c),m:new T.Matrix4().compose(new T.Vector3(px,py,pz),new T.Quaternion().setFromEuler(euler),new T.Vector3(sx,sy,sz))});
    };
    // joints: 0 body, 1 head, 2..5 upper and forearm of each side
    for(const s of [-1,1]){
      if(seated){
        part(0,'limb',trouser,s*.1,.5,.2,.085,.44,.085,PI/2);
        part(0,'limb',trouser,s*.1,.26,.42,.075,.5,.075);
        part(0,'limb',shoe,s*.1,.04,.52,.055,.2,.045,PI/2);
      }else{
        part(0,'limb',trouser,s*.1,.46,0,.085,.9,.085);
        part(0,'limb',shoe,s*.1,.04,.07,.055,.2,.045,PI/2);
      }
    }
    part(0,'limb',coat,0,1.17,0,.21,.58,.14);
    part(0,'limb',skin,0,1.49,0,.045,.12,.045);
    part(1,'skull',skin,0,.1,0,.095,.12,.105);
    for(const s of [-1,1])part(1,'limb',0x111329,s*.036,.112,.1,.014,.03,.014,PI/2);
    part(1,'skull',hair,0,.135,-.018,.1,.105,.112);
    if(n%3===0)part(1,'skull',hair,0,.2,-.1,.045,.045,.045);
    [-1,1].forEach((s,k)=>{
      part(2+k*2,'limb',coat,0,-UPPER/2,0,.05,UPPER,.05);
      part(3+k*2,'limb',coat,0,-FORE/2,0,.043,FORE,.043);
      part(3+k*2,'limb',skin,0,-FORE-.03,.01,.04,.09,.04);
    });
    const poses=[0,0,0,0,0,0].map(()=>({p:new T.Vector3(),q:new T.Quaternion()})),joints=poses.map(()=>new T.Matrix4());
    const frame=(t,j)=>{
      qSway.setFromAxisAngle(up,.068*sin(t*1.47+n));
      j.p.applyQuaternion(qSway);j.p.y+=lift;j.q.premultiply(qSway);
    };
    const pose=t=>{
      const [b,h]=poses;
      b.p.set(0,0,0);b.q.identity();frame(t,b);
      const lp=LOOPS[verb](t,n);
      h.p.set(0,1.52,0);
      h.q.setFromEuler(euler.set(lp.nod+.05*sin(2.15*t+n)+.08,lp.turn+.12*sin(.98*t+n),0,'YXZ'));frame(t,h);
      [-1,1].forEach((s,k)=>{
        const hand=s>0?lp.r:lp.l,u=poses[2+k*2],f=poses[3+k*2];
        shoulder.set(s*.215,1.4,0);
        const a=solveArm(hand[0]-shoulder.x,hand[1]-shoulder.y,hand[2]-shoulder.z,UPPER,FORE);
        qA.setFromEuler(euler.set(a.pitch,a.yaw,0,'YXZ'));
        elbow.copy(down).multiplyScalar(UPPER).applyQuaternion(qA).add(shoulder);
        qB.setFromAxisAngle(xAxis,-a.bend);
        u.p.copy(shoulder);u.q.copy(qA);f.p.copy(elbow);f.q.copy(qA).multiply(qB);
        frame(t,u);frame(t,f);
      });
      poses.forEach((j,i)=>joints[i].compose(j.p,j.q,one));
    };
    const spin=new T.Quaternion().setFromAxisAngle(up,yaw);
    const place=(base?base.clone():new T.Matrix4()).multiply(new T.Matrix4().compose(new T.Vector3(x,0,z),spin,one));
    return {items,pose,place,joints,world:new T.Matrix4(),t:0,room:group,gen:-1};
  };
  return {
    person(o){people.push(make(o));},
    // Registers every figure of this room for the frame; the bank poses the ones in view.
    update(t){
      group.updateMatrix();rootM.copy(group.matrix);
      for(const f of people){
        f.world.multiplyMatrices(rootM,f.place);f.t=t;
        if(f.gen!==bank.gen){f.gen=bank.gen;bank.active.push(f);}
      }
    }
  };
}
