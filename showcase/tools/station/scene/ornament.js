// Angles start at the Bank and turn towards Docks, like the rail schedule.
// A workshop's local X points out to the trains. Z runs along the waterfront.
const sector=Math.PI/3;
export const quayBearings=[1.5,3.5,5.5].map(i=>i*sector);
export const wheel={x:9.04,y:1.141,r:.806,cabins:12};
export function carriage(t,index){
  const angle=index*2*Math.PI/wheel.cabins+.229*t;
  return {angle,y:wheel.y+wheel.r*Math.cos(angle),z:wheel.r*Math.sin(angle)};
}

// A pair of cabins counterbalance each other across each gulf. The same
// suspended curve positions the bronze cables and the rolling bogies.
export const cableRun={x:8*Math.cos(Math.PI/6),end:2.46,travel:1.972,track:.258};
export const cableHeight=z=>-3.17+.523*(z/cableRun.end)**2;
export function cablePose(t,span,side){
  const u=(t/(5.25+.21*(span%3))+.412*span)%2;
  const f=Math.max(0,Math.min(1,(1-Math.abs(u-1)-.073)/.854));
  const z=side*cableRun.travel*(2*f*f*(3-2*f)-1);
  return [side*cableRun.track,cableHeight(z),z];
}

// Photovoltaic vanes unfold below the lowest courier orbit. The trailing
// edge is shorter on the flanking leaves so a bay reads as one fan.
export const leaves=[-2,-1,0,1,2];
export function foil(k,u,v){
  const half=.107+.065*Math.sin(Math.PI*u)+.11*u;
  const x=10.83+(2.16-.158*k*k)*u;
  const y=-1.695-1.548*u+.32*u*u+.185*v*k/2-.045*Math.abs(v);
  const z=k*(.31+.36*u)+v*half;
  return [x,y,z];
}

// Each material and shape renders once. Local transforms of moving parts
// are cached, so the wheel can keep the cabins hanging vertically.
export function ornament(T,world){
  const enamel=new T.MeshStandardMaterial({roughness:.38,metalness:.57});
  const lamp=new T.MeshBasicMaterial({toneMapped:false});
  const shapes={box:new T.BoxGeometry(),column:new T.CylinderGeometry(.5,.5,1,10),
    gem:new T.OctahedronGeometry(.5),spire:new T.CylinderGeometry(.15,.5,1,8)};
  const sets=new Map(),temp=new T.Object3D(),tint=new T.Color();
  const yAxis=new T.Vector3(0,1,0),vector=new T.Vector3(),result=new T.Matrix4();
  function group(a,x=0,y=0,z=0,moving=false){
    const base=new T.Object3D();
    base.rotation.y=-a;
    base.position.set(x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a));
    base.updateMatrix();
    const pivot=moving?new T.Object3D():null;
    if(pivot)base.add(pivot);
    function insert(type,color,lit){
      const id=type+Number(lit)+Number(moving);
      if(!sets.has(id))sets.set(id,{type,lit,moving,items:[]});
      temp.updateMatrix();
      const matrix=temp.matrix.clone();
      if(!moving)matrix.premultiply(base.matrix);
      sets.get(id).items.push({matrix,color,pivot});
    }
    function shape(type,color,xx,yy,zz,w,h,d,lit=false,roll=0,yaw=0,tilt=0){
      temp.position.set(xx,yy,zz);temp.scale.set(w,h,d);
      temp.rotation.set(tilt,yaw,roll,'YXZ');
      insert(type,color,lit);
    }
    function rod(color,p,q,size,lit=false){
      vector.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
      temp.position.set((p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5);
      temp.scale.set(size,vector.length()+size*.16,size);
      temp.quaternion.setFromUnitVectors(yAxis,vector.normalize());
      insert('box',color,lit);
    }
    return {base,pivot,shape,rod,box:(...args)=>shape('box',...args)};
  }
  function finish(){
    const dynamic=[];
    for(const {type,lit,moving,items} of sets.values()){
      const mesh=new T.InstancedMesh(shapes[type],lit?lamp:enamel,items.length);
      mesh.name='Quays · '+type+(lit?' lamps':'');
      items.forEach(({matrix,color},i)=>{
        mesh.setColorAt(i,tint.set(color));mesh.setMatrixAt(i,matrix);
      });
      if(moving){
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        dynamic.push({mesh,items});
      }
      world.add(mesh);
    }
    return ()=>{
      for(const {mesh,items} of dynamic){
        for(let i=0;i<items.length;i++){
          const {pivot,matrix}=items[i];
          mesh.setMatrixAt(i,result.multiplyMatrices(pivot.matrixWorld,matrix));
        }
        mesh.instanceMatrix.needsUpdate=true;
      }
    };
  }
  return {group,finish};
}
