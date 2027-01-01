// The six drive wells hang from the small taper under each district.
// Fixed metal and illuminated insets each share a single indexed mesh.
export function buildKeel(T, world) {
  const {PI, sin, cos} = Math, tau = 2*PI;
  const gilt=0xf8ae43, copper=0xb9582c, iron=0x1c2c4c, blue=0x355789;
  const pearl=0xc4f8ff, ice=0x5ee2ff, amber=0xffbe5c;
  const lamps=[0x4dffb8,0xffb54a,0x4af0ff,0xff5881,0x6cbdff,0xdd90ff];
  const surface=()=>({xyz:[],rgb:[],idx:[]});
  const metal=surface(),light=surface(),plume=surface();
  const tint=new T.Color(),pose=new T.Object3D(),cube=new T.BoxGeometry(),p=new T.Vector3();
  const engines=[];
  let cx=0,cz=0;

  function box(a,r,y,z,w,h,d,color,batch=metal,slope=0) {
    const i=batch.xyz.length/3;
    pose.position.set(cx+r*cos(a)-z*sin(a),y,cz+r*sin(a)+z*cos(a));
    pose.rotation.set(0,-a,slope,'YXZ');
    pose.scale.set(w,h,d);pose.updateMatrix();
    tint.setHex(color);
    for(let j=0;j<cube.attributes.position.count;j++){
      p.fromBufferAttribute(cube.attributes.position,j).applyMatrix4(pose.matrix);
      batch.xyz.push(p.x,p.y,p.z);
      batch.rgb.push(tint.r,tint.g,tint.b);
    }
    for(const j of cube.index.array)batch.idx.push(i+j);
  }
  function beam(a,x,y,u,v,z,h,d,color,batch=metal){
    box(a,(x+u)*.5,(y+v)*.5,z,Math.hypot(u-x,v-y),h,d,color,batch,Math.atan2(v-y,u-x));
  }

  // Turn a profile down the axis, keeping the machined edges of the steps crisp.
  function band(top,r0,bottom,r1,color,batch=metal,n=16,shade=color) {
    const i=batch.xyz.length/3;
    for(const [radius,y,hex] of [[r0,top,color],[r1,bottom,shade]]){
      tint.setHex(hex);
      for(let j=0;j<n;j++){
        const a=j*tau/n;
        batch.xyz.push(cx+radius*cos(a),y,cz+radius*sin(a));
        batch.rgb.push(tint.r,tint.g,tint.b);
      }
    }
    for(let j=0;j<n;j++){
      const u=i+j,v=i+(j+1)%n;
      batch.idx.push(u,v,u+n);
      if(r1>0)batch.idx.push(v,v+n,u+n);
    }
  }

  // Service galleries drop under both freight tracks. The middle span has
  // extra clearance for the carriers and the existing transverse supports.
  const joints=[[1.76,-5.146],[2.66,-5.25],[3.54,-5.347],[4.29,-5.49],
    [5.84,-5.49],[6.55,-5.305],[7.35,-5.20]];
  for(let k=0;k<6;k++){
    const a=k*tau/6;
    for(let j=1;j<joints.length;j++){
      const [r,y]=joints[j-1],[s,v]=joints[j],stripe=j===4 ? .23 : .16;
      beam(a,r,y,s,v,0,.086,.22,iron);
      beam(a,r,y+.043,s,v+.043,0,.015,.095,blue);
      for(const q of [-1,1]){
        const z=q*.123;
        beam(a,r,y,s,v,z,.044,.032,gilt);
        beam(a,r,y-.23,s,v-.23,z,.042,.033,copper);
        beam(a,r,y,s*.5+r*.5,(y+v)*.5-.23,z,.037,.031,blue);
        beam(a,s*.5+r*.5,(y+v)*.5-.23,s,v,z,.037,.031,blue);
      }
      box(a,r,y-.099,0,.059,.285,.298,gilt);
      box(a,r,y-.113,0,.081,.062,.32,amber,light);
      box(a,(r+s)*.5,(y+v)*.5+.06,0,stripe,.018,.059,lamps[k],light);
    }
  }
  for(let k=0;k<6;k++){
    const a=k*tau/6,yard=k%2===0,signal=lamps[k];
    cx=8*cos(a);cz=8*sin(a);
    const width=yard ? .63 : .53, lip=yard ? -5.974 : -5.868;
    const fins=yard ? 8 : 6;
    // Alternating heavy shipyard turbines and slender conservatory wells.
    // The original collar above contracts from .91 to .53 at y=-5.23.
    band(-5.108,.76,-5.19,.94,iron);
    band(-5.19,.94,-5.235,.94,gilt);
    band(-5.235,.94,-5.292,.80,copper);
    band(-5.292,.80,-5.292,.615,iron);
    band(-5.292,.615,-5.368,.615,signal,light);
    band(-5.368,.615,-5.368,.67,copper);
    band(-5.368,.67,-5.47,.54,gilt);
    band(-5.47,.54,lip+.17,width*.70,iron);
    band(lip+.17,width*.70,lip+.094,width*.95,blue);
    band(lip+.094,width*.95,lip+.051,width,gilt);
    band(lip+.051,width,lip+.025,width,iron);
    band(lip+.025,width,lip,width,ice,light);
    band(lip,width,lip,width*.83,copper);
    band(lip,width*.83,lip+.058,width*.70,ice,light);
    band(lip+.058,width*.70,lip+.058,0,pearl,light);
    for(let j=0;j<fins;j++){
      const b=a+(j+.5)*tau/fins;
      const hook=yard?1.16:1.04;
      // Swept buttresses terminate in short gold-tipped louvres.
      beam(b,.81,-5.17,hook,-5.17,0,.097,.156,blue);
      beam(b,hook,-5.17,.75,-5.501,0,.088,.098,copper);
      beam(b,.75,-5.501,width*.89,lip+.11,0,.085,.10,gilt);
      box(b,hook,-5.17,0,.115,.123,.182,gilt);
      box(b,hook+.062,-5.17,0,.016,.065,.091,signal,light);
      box(b,.662,-5.45,0,.244,.119,.146,iron);
      box(b,.788,-5.45,0,.015,.051,.079,amber,light);
      beam(b,.53,-5.492,width*.724,lip+.18,0,.037,.096,ice,light);
      box(b,width*.951,lip+.07,0,.096,.099,.094,copper);
    }
    // Light vanes echo each canopy. Yard drives have paired split vents.
    for(let j=0;j<fins;j++){
      const b=a+j*tau/fins;
      beam(b,.537,-5.49,width*.718,lip+.17,0,.032,yard ? .15 : .075,blue);
      beam(b,.555,-5.50,width*.74,lip+.19,0,.023,.041,signal,light);
      if(yard)box(b,.57,-5.533,0,.045,.036,.215,gilt);
    }
    engines.push({cx,cz,lip,width});
  }
  cube.dispose();
  function geometry({xyz,rgb,idx}){
    const g=new T.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    return g;
  }
  const alloy=geometry(metal);
  alloy.computeVertexNormals();
  world.add(new T.Mesh(alloy,new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.38})));
  world.add(new T.Mesh(geometry(light),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})));

  // Bright inner column and faint blue sheath fade into space. Black vertices
  // contribute no light under additive blending. Only six matrices move.
  cx=cz=0;
  band(0,.79,-.33,.56,0x36a2ce,plume,16,0x195f9c);
  band(-.33,.56,-1,.15,0x195f9c,plume,16,0x000000);
  band(.01,.47,-.21,.33,0xd3ffff,plume,16,0x5ce5ff);
  band(-.21,.33,-.86,.038,0x5ce5ff,plume,16,0x000000);
  band(-.11,.215,-.63,.08,0xc6ffff,plume,12,0x30b2ed);
  band(-.63,.08,-.97,.03,0x30b2ed,plume,12,0x000000);
  const jets=new T.InstancedMesh(geometry(plume),new T.MeshBasicMaterial({
    vertexColors:true,toneMapped:false,transparent:true,opacity:.79,
    depthWrite:false,blending:T.AdditiveBlending
  }),engines.length);
  jets.instanceMatrix.setUsage(T.DynamicDrawUsage);
  jets.frustumCulled=false;
  world.add(jets);
  const matrix=new T.Matrix4();
  function update(seconds){
    for(let i=0;i<engines.length;i++){
      const {cx,cz,lip,width}=engines[i];
      const length=.503+.073*sin(3.14*seconds+i*2.42)+.031*sin(7.2*seconds+i);
      matrix.makeScale(width,length,width).setPosition(cx,lip+.031,cz);
      jets.setMatrixAt(i,matrix);
    }
    jets.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
