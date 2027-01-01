import * as T from 'three';

// Paired dispatch routes over the side aisles, below both viaducts.
// One draw for the moving fleet, with small parcels in the open frame.
export function couriers(group){
  const shape=new T.BoxGeometry(),paint=new T.MeshStandardMaterial({metalness:.28,roughness:.38});
  const parts=[],m=new T.Object3D(),pose=new T.Object3D(),transform=new T.Matrix4();
  for(let i=0;i<8;i++){
    const color=[0xff8446,0x69e9eb,0xfebb52,0xf8629f][i%4];
    function part(x,y,z,w,h,d,c){
      m.position.set(x,y,z);m.scale.set(w,h,d);m.updateMatrix();
      parts.push([i,m.matrix.clone(),new T.Color(c)]);
    }
    part(0,0,0,.79,.39,1.18,color);
    part(0,.079,.41,.72,.26,.46,0x14263e);
    part(0,-.35,0,.624,.39,.76,0xbb7a46);
    part(0,-.344,0,.054,.41,.779,0xffe2b1);
    part(0,.31,-.13,.074,.29,.08,0xafc2d2);
    part(0,.477,-.13,.11,.072,.13,0xff4777);
    for(const s of [-1,1]){
      part(s*.209,.079,.646,.176,.083,.025,0xd5ffff);
      part(s*.488,-.06,0,.18,.22,.91,0x203956);
      part(s*.488,-.163,0,.152,.061,.791,0x62fffc);
      part(s*.25,-.35,0,.041,.479,.79,0x453448);
    }
  }
  const fleet=new T.InstancedMesh(shape,paint,parts.length);group.add(fleet);
  fleet.frustumCulled=false;
  parts.forEach(([, ,color],i)=>fleet.setColorAt(i,color));
  return t=>{
    let last=-1;
    parts.forEach(([i,local],j)=>{
      if(last!==i){
        const a=t*(i<4?.213:.173)+i*Math.PI/2;
        const x=(i<4?-1:1)*24+2.78*Math.cos(a);
        pose.position.set(x,4.1+.2*Math.sin(4*a+i),30*Math.sin(a));
        pose.rotation.set(-.041*Math.cos(4*a),Math.atan2(-2.78*Math.sin(a),30*Math.cos(a)),.14*Math.sin(a));
        pose.updateMatrix();last=i;
      }
      fleet.setMatrixAt(j,transform.multiplyMatrices(pose.matrix,local));
    });
    fleet.instanceMatrix.needsUpdate=true;
  };
}
