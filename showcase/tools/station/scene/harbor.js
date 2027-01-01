import * as T from 'three';

// Three freight berths face inward. Local X runs out to the trains and Z runs
// along the quay. The static pieces join the station's existing material batches.
export function buildHarbor({fixed,radial,box,steel,gold,brass,white,aqua,rose,blue,teal,wine,vitreous,lit}) {
  const cranes=[],metal=[],lamps=[];
  // Keep the joint hierarchy off scene. Only two instanced meshes are rendered,
  // regardless of the number of hinges, spreader cables, chassis and lamps.
  function joint(parent,x=0,y=0,z=0){
    const node=new T.Group();
    node.position.set(x,y,z);
    parent?.add(node);
    return node;
  }
  function part(parent,tint,x,y,z,w,h,d,angle=0,light=false){
    const local=new T.Matrix4().makeRotationZ(angle);
    local.scale(new T.Vector3(w,h,d));
    local.setPosition(x,y,z);
    (light?lamps:metal).push({parent,tint,local});
  }
  function beam(parent,tint,x1,y1,x2,y2,z,gauge){
    part(parent,tint,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),gauge,gauge,Math.atan2(y2-y1,x2-x1));
  }
  const amber=0xffaf34,navy=0x1c3051,ice=0xfff7b8;
  const pivot=9.04,reach=1.1,swing=.55,bed=-.31;
  for(let i=0;i<3;i++){
    const angle=Math.PI/6+i*2*Math.PI/3;
    const signal=[aqua,rose,white][i], enamel=[teal,wine,blue][i];
    const paint=[0x32faff,0xff5479,0xffc233][i];
    const freight=[0xfc572d,0x16d6d6,0x986aff][i];
    const quay=(mat,x,y,z,w,h,d)=>radial(fixed,mat,x,y,angle,w,h,d,z);
    const stationary=(mat,x,y,z,w,h,d,turn=0,bank=0)=>{
      const c=Math.cos(angle),s=Math.sin(angle);
      box(fixed,mat,[x*c-z*s,y,x*s+z*c],[w,h,d],turn-angle,bank);
    };
    // Stepped apron, inspection strip and the two outriggers that tie into the ring.
    quay(steel,8.75,-.45,0,1.98,.16,1.93);
    quay(vitreous,8.72,-.362,0,1.9,.026,1.85);
    quay(brass,7.73,-.44,0,.13,.14,1.67);
    quay(signal,7.655,-.405,0,.025,.042,1.48);
    quay(gold,7.76,-.35,0,.065,.037,1.72);
    for(let j=0;j<4;j++)quay(steel,7.98+.18*j,-.337,0,.105,.023,.18);
    quay(steel,pivot,-.225,0,.44,.25,.46);
    quay(gold,pivot,-.085,0,.46,.05,.49);
    quay(vitreous,pivot,-.039,0,.4,.05,.42);
    for(const side of [-1,1]){
      quay(gold,8.77,-.441,.957*side,1.91,.115,.075);
      quay(brass,8.92,-.512,.68*side,1.64,.072,.16);
      quay(signal,8.72,-.369,.955*side,1.52,.028,.033);
      quay(white,7.84,-.323,.95*side,.085,.075,.085);
      quay(steel,9.58,-.417,.66*side,.31,.2,.29);
      // Stanchions taper towards the slew bearing.
      stationary(gold,pivot-.09,-.005,side*.146,.069,.74,.083,0,-.21);
      stationary(brass,pivot+.084,-.005,side*.146,.064,.74,.083,0,.21);
      quay(steel,pivot,.22,side*.146,.22,.055,.1);
      quay(enamel,pivot,.112,side*.148,.14,.124,.072);
      // Receiving cradles match the angle of the suspended container at touchdown.
      const a=swing*side, x=pivot-reach*Math.cos(a), z=reach*Math.sin(a);
      stationary(brass,x,-.33,z,.64,.04,.394,a);
      stationary(steel,x,-.313,z,.519,.007,.275,a);
      for(const lip of [-1,1]){
        stationary(signal,x+lip*.292*Math.cos(a),-.303,z-lip*.292*Math.sin(a),.035,.017,.38,a);
        stationary(gold,x+lip*.172*Math.sin(a),-.308,z+lip*.172*Math.cos(a),.474,.008,.03,a);
      }
      // Stock awaiting collection. Alternate the stack heights at each berth.
      const count=1+Number(side===(i===0?-1:1));
      for(let k=0;k<count;k++){
        const y=-.229+.248*k;
        quay((k+i)%2?steel:brass,8.875,y,.696*side,.474,.239,.315);
        quay(k?gold:enamel,8.875,y+.101,.696*side,.466,.043,.326);
        for(const l of [-1,1])quay(gold,8.875+l*.171,y,.696*side,.035,.253,.333);
        for(const l of [-1,0,1])quay(vitreous,8.875+l*.084,y,.855*side,.025,.168,.012);
      }
      quay(white,8.632,-.164,.696*side,.021,.034,.216);
      quay(steel,9.45+side*.116,-.316,0,.058,.065,1.91);
      quay(gold,9.45+side*.116,-.281,0,.035,.016,1.91);
    }
    quay(brass,pivot,.345,0,.355,.08,.406);
    quay(signal,pivot,.389,0,.32,.019,.371);
    // Fixed-base coordinates match radial(). Slew, trolley and hoist transform
    // independently so the wire length changes without stretching the load.
    const base=joint(null);
    base.rotation.y=-angle;
    const turret=joint(base,pivot),trolley=joint(turret),wire=joint(trolley);
    const hook=joint(trolley),container=joint(trolley),cart=joint(base,9.45,-.263);
    const boom=[.77,.7,.815][i],peak=[1.195,1.08,1.207][i];
    part(turret,navy,0,.458,0,.353,.119,.365);
    part(turret,amber,.018,(boom+.429)/2,0,.204,boom-.429,.207);
    part(turret,navy,-.076,.554,.118,.285,.187,.19);
    part(turret,paint,-.091,.585,.118,.277,.076,.202,0,true);
    part(turret,amber,-.077,.646,.118,.302,.048,.216);
    part(turret,navy,.384,boom-.095,0,.264,.24,.28);
    part(turret,amber,.39,boom-.176,0,.288,.062,.298);
    part(turret,paint,.52,boom-.088,0,.025,.041,.23,0,true);
    // Lattice jib with a raised kingpost, twin stays and a counterweight.
    const tip=-1.296;
    part(turret,amber,-.395,boom,0,1.806,.067,.145);
    part(turret,amber,-.395,boom+.116,0,1.806,.047,.083);
    for(let j=0;j<10;j++){
      const x=tip+.18*j;
      beam(turret,amber,x,boom+(j%2)*.116,x+.18,boom+((j+1)%2)*.116,0,.034);
    }
    beam(turret,amber,-.16,boom+.091,-.035,peak,0,.065);
    beam(turret,amber,.137,boom+.091,-.035,peak,0,.059);
    beam(turret,0xe0b96c,-.035,peak,tip+.039,boom+.116,0,.023);
    beam(turret,0xe0b96c,-.035,peak,.453,boom+.116,0,.025);
    part(turret,0xff4b52,-.035,peak+.036,0,.073,.065,.073,0,true);
    part(turret,ice,tip,boom+.059,0,.063,.159,.129,0,true);
    part(trolley,navy,0,boom-.046,0,.239,.102,.22);
    part(trolley,paint,0,boom-.072,0,.252,.038,.233,0,true);
    for(const s of [-1,1]){
      part(wire,0xfce092,.087*s,0,0,.016,1,.016);
      part(hook,amber,.202*s,-.027,0,.039,.084,.215);
      part(container,navy,s*.171,.121,0,.032,.252,.307);
      part(container,ice,s*.246,.176,0,.019,.044,.224,0,true);
      part(cart,s>0?0xff385c:ice,0,.046,s*.203,.195,.041,.025,0,true);
    }
    part(hook,amber,0,0,0,.46,.06,.181);
    part(container,freight,0,.12,0,.48,.24,.285);
    part(container,freight,0,.146,0,.469,.049,.291,0,true);
    part(cart,navy,0,.04,0,.263,.091,.391);
    part(cart,amber,0,.107,0,.231,.053,.34);
    part(cart,paint,0,.174,0,.188,.095,.257,0,true);
    part(cart,navy,0,.235,0,.193,.047,.268);
    const start=[.36,.83,1.57][i];
    cranes.push({base,turret,trolley,hook,wire,container,cart,boom,start});
  }

  const cube=new T.BoxGeometry(1,1,1);
  function batch(items,material){
    const mesh=new T.InstancedMesh(cube,material,items.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    const color=new T.Color();
    items.forEach(({tint},i)=>mesh.setColorAt(i,color.setHex(tint)));
    fixed.add(mesh);
    return mesh;
  }
  const body=batch(metal,new T.MeshStandardMaterial({metalness:.38,roughness:.39}));
  const glass=batch(lamps,lit(0xffffff));
  const matrix=new T.Matrix4();
  function update(items,mesh){
    for(let i=0;i<items.length;i++){
      const {parent,local}=items[i];
      mesh.setMatrixAt(i,matrix.multiplyMatrices(parent.matrixWorld,local));
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  function tick(t){
    for(let i=0;i<cranes.length;i++){
      const {base,turret,trolley,hook,wire,container,cart,boom,start}=cranes[i];
      const phase=t/(4.94+i*.68)+start,u=phase%1;
      const direction=Math.floor(phase)%2?-1:1;
      const slew=smooth((u-.24)/.52);
      const lift=smooth((u-.095)/.225)-smooth((u-.68)/.225);
      // The clamp releases only after the cargo is on the cradle.
      const clear=1-smooth(u/.095)+smooth((u-.905)/.095);
      turret.rotation.y=swing*direction*(2*slew-1);
      trolley.position.x=-reach+.32*Math.sin(Math.PI*slew)**2;
      container.position.y=bed+.574*lift;
      hook.position.y=container.position.y+.277+.155*clear;
      const ceiling=boom-.097;
      wire.position.y=(ceiling+hook.position.y)/2;
      wire.scale.y=ceiling-hook.position.y;
      const route=(t/(3.64+.38*i)+i*.71)%2;
      cart.position.z=1.48*smooth((Math.min(route,2-route)-.09)/.82)-.74;
      base.updateMatrixWorld();
    }
    update(metal,body);
    update(lamps,glass);
  }
  tick(0);
  return tick;
}
