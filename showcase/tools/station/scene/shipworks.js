// Outboard shipyards. The local +X axis points away from the station and the
// inward aisle and lift shaft are left open on all three foundations.
export function buildShipworks(T,world){
  const TAU=Math.PI*2, floor=-4.395;
  const steel=0x253954,navy=0x0d1b35,copper=0xc36737,gold=0xffb546,pearl=0xc6d9ee;
  const white=0xfff5b1,red=0xff4561;
  const colors=[
    [0x4affa6,0x04856b,0xfcb13f],
    [0x4cfff9,0x117798,0x30bcc1],
    [0xa6eeff,0x3957c9,0xaccaf9]
  ];
  const yards=new T.Group();
  world.add(yards);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const up=V(0,1,0);
  const box=new T.BoxGeometry();
  const post=new T.CylinderGeometry(.5,.5,1,8);
  const jewel=new T.OctahedronGeometry(.5);
  const paint=new T.MeshStandardMaterial({metalness:.47,roughness:.36,flatShading:true});
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const groups=new Map(),motions=[];
  function joint(parent,x=0,y=0,z=0){
    const node=new T.Group();
    node.position.set(x,y,z);
    if(parent)parent.add(node);
    return node;
  }
  // All fixed architecture is baked once. Mobile pieces share batches by shape
  // and finish, so the two-link arms do not add a draw per joint.
  function part(parent,shape,tint,x,y,z,w,h,d,lit=false,rot=null){
    const key=shape.id+':'+lit+':'+!!parent;
    if(!groups.has(key))groups.set(key,{shape,lit,parts:[],mobile:!!parent});
    const local=new T.Matrix4();
    if(rot)local.makeRotationFromQuaternion(rot);
    local.scale(V(w,h,d)).setPosition(x,y,z);
    if(!parent)local.premultiply(root.matrixWorld);
    groups.get(key).parts.push({parent,tint,local});
  }
  const block=(p,...args)=>part(p,box,...args);
  const drum=(p,tint,x,y,z,d,h,lit=false)=>part(p,post,tint,x,y,z,d,h,d,lit);
  function bar(p,tint,a,b,w,lit=false){
    const axis=b.clone().sub(a),length=axis.length();
    const q=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
    const mid=a.clone().lerp(b,.5);
    part(p,box,tint,mid.x,mid.y,mid.z,w,length,w,lit,q);
  }
  const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
  let root;
  function berth(i){
    const [stripe,trim,accent]=colors[i];
    // Two forked keel supports, inset approach lights and a lit service pit.
    block(null,steel,1.171,.085,0,1.558,.167,1.517);
    block(null,copper,1.193,.175,0,1.52,.058,1.421);
    block(null,navy,1.193,.21,0,1.488,.031,1.318);
    for(let j=0;j<9;j++){
      block(null,j%4?steel:trim,.55+.159*j,.238,0,.089,.039,.56);
    }
    for(const side of [-1,1]){
      const s=side;
      block(null,trim,1.238,.122,.747*s,1.546,.196,.115);
      block(null,stripe,1.238,.155,.811*s,1.501,.038,.028,true);
      block(null,gold,1.228,.245,.709*s,1.556,.073,.091);
      block(null,stripe,1.21,.243,.425*s,1.37,.029,.034,true);
      for(const x of [.64,1.08,1.52,1.91]){
        block(null,copper,x,.153,.765*s,.061,.245,.151);
        block(null,white,x,.287,.756*s,.074,.034,.116,true);
      }
      for(let j=0;j<6;j++)block(null,pearl,.7+j*.216,.237,.53*s,.093,.024,.08);
      // Ribs curve toward the approach. An open crown gives the ship headroom.
      for(const lane of [0,1]){
        const x=lane?1.71:.56;
        const height=(lane?[1.08,1.33,.98]:[1.65,1.81,1.55])[i];
        const knee=.68*height;
        const end=i===0?.564:i===1?.72:.606;
        const base=V(x,.25,.724*s),bend=V(x,knee,.724*s),tip=V(x,height,end*s);
        bar(null,lane?gold:copper,base,bend,.089);
        bar(null,accent,bend,tip,.096);
        bar(null,stripe,V(x-.051,knee,.724*s),V(x-.051,height,end*s),.029,true);
        block(null,trim,x,knee,.724*s,.162,.137,.165);
        block(null,white,x,height,end*s,.127,.061,.106,true);
        if(!lane){
          bar(null,gold,V(x,.23,1.005*s),bend,.063);
          block(null,steel,x,.146,.879*s,.274,.279,.381);
          if(i!==1)bar(null,accent,tip,V(x,height+.162,0),.061);
        }else{
          bar(null,copper,V(x-.405,.279,.726*s),bend,.047);
        }
      }
    }
    const chase=joint(root);
    for(const s of [-1,1])block(chase,white,0,.285,.426*s,.16,.036,.047,true);
    motions.push(t=>{chase.position.x=.62+1.179*((t*.658+i*.31)%1);});
  }

  // Three foundry silhouettes. Fluted vaults, a scanning array and twin
  // cryogenic condensers sit behind the gantries on the inboard half.
  function foundry(i,s){
    const [stripe,trim,accent]=colors[i];
    const x=-.79,z=.799*s,h=(s<0?1:.86)*[1.36,1.58,1.71][i];
    drum(null,navy,x,.13,z,.76,.25);
    drum(null,copper,x,.273,z,.696,.05);
    drum(null,trim,x,h/2+.152,z,.523,h-.28);
    for(const y of [.363,h-.218,h-.052]){
      drum(null,gold,x,y,z,.625,.048);
      drum(null,stripe,x,y+.044,z,.552,.04,true);
    }
    for(let n=0;n<8;n++){
      const u=TAU*n/8;
      block(null,n%2?accent:copper,x+.257*Math.cos(u),h*.5+.091,z+.257*Math.sin(u),.051,h-.254,.051);
    }
    drum(null,steel,x,h+.021,z,.62,.113);
    if(i===0){
      drum(null,gold,x,h+.097,z,.52,.095);
      drum(null,trim,x,h+.171,z,.435,.098);
      const vault=joint(root,x,h+.367,z);
      part(vault,jewel,stripe,0,0,0,.364,.511,.364,true);
      for(const sign of [-1,1]){
        bar(null,gold,V(x,h+.694,z),V(x,h+.163,z+sign*.26),.043);
      }
      motions.push(t=>{vault.rotation.y=s*t*.952;vault.position.y=h+.376+.055*Math.sin(1.83*t+s);});
    }else if(i===1){
      drum(null,copper,x,h+.154,z,.14,.21);
      const radar=joint(root,x,h+.31,z);
      block(radar,navy,0,0,0,.156,.251,.72);
      for(const n of [-1,0,1])block(radar,stripe,.082,n*.068,0,.027,.025,.61,true);
      for(const sign of [-1,1]){
        block(radar,gold,0,0,sign*.344,.174,.293,.053);
        bar(radar,copper,V(-.172,0,0),V(-.067,0,sign*.312),.041);
      }
      part(radar,jewel,white,-.173,0,0,.107,.114,.107,true);
      motions.push(t=>{radar.rotation.y=t*.996*s;});
    }else{
      for(let n=0;n<3;n++){
        drum(null,n===1?stripe:pearl,x,h+.119+n*.091,z,.477-.076*n,.086,n===1);
      }
      part(null,jewel,accent,x,h+.412,z,.332,.487,.332);
      drum(null,white,x,h+.637,z,.046,.12,true);
    }
    // A staggered stack of insulated cargo pods and a powered lift.
    const px=-.215,pz=1.259*s;
    // The packing shed overlooks the loading platforms. Two pipes feed it
    // from the adjacent tank without crossing the passenger aisle.
    block(null,navy,px,.254,.797*s,.512,.497,.437);
    block(null,copper,px,.526,.797*s,.552,.065,.488);
    block(null,steel,px,.579,.797*s,.472,.055,.421);
    for(const sign of [-1,1]){
      const dx=px+.176*sign;
      block(null,gold,dx,.25,.797*s,.047,.48,.451);
      block(null,stripe,px,.42,.797*s+.221*sign,.342,.055,.019,true);
      const line=.797*s+.103*sign;
      bar(null,accent,V(-.648,.772,line),V(-.119,.772,line),.047);
      bar(null,accent,V(-.119,.772,line),V(-.119,.602,line),.047);
    }
    for(let n=0;n<3;n++)block(null,white,.047,.362,(.654+.142*n)*s,.024,.064,.081,true);
    block(null,steel,px,.051,pz,.704,.095,.371);
    for(let n=0;n<2+(s<0?1:0);n++){
      const cx=px+(n%2?.149:-.149),cy=n>1?.426:.211;
      block(null,n===1?trim:copper,cx,cy,pz,.286,.199,.32);
      block(null,accent,cx,cy+.101,pz,.254,.021,.343);
      block(null,stripe,cx,cy+.034,pz+s*.168,.154,.034,.019,true);
    }
    const lift=joint(root,-.828,0,.4*s);
    block(null,steel,-1.015,.494,.403*s,.075,.981,.063);
    block(null,gold,-.641,.494,.403*s,.051,.981,.063);
    block(null,copper,-.828,1.012,.403*s,.464,.069,.133);
    block(null,stripe,-.828,.988,.342*s,.267,.034,.039,true);
    block(lift,gold,0,.024,0,.335,.055,.192);
    block(lift,trim,0,.141,0,.273,.185,.168);
    block(lift,white,0,.17,-.087*s,.19,.028,.018,true);
    motions.push(t=>{lift.position.y=.013+.663*ease(.5+Math.sin(t*1.14+s+i)*.688);});
  }

  // A two-link manipulator solves its elbow position in the vertical plane
  // between the shoulder and service head, keeping both links rigid.
  function manipulator(i,s){
    const [stripe,trim,accent]=colors[i],pivot=V(.85,.606,s*1.015);
    drum(null,navy,pivot.x,.22,pivot.z,.425,.423);
    drum(null,copper,pivot.x,.434,pivot.z,.459,.09);
    drum(null,stripe,pivot.x,.494,pivot.z,.351,.049,true);
    drum(null,steel,pivot.x,.554,pivot.z,.291,.086);
    const lower=joint(root),upper=joint(root),claw=joint(root),elbow=joint(root);
    const length=.638;
    for(const link of [lower,upper]){
      block(link,navy,0,length*.5,0,.128,length,.122);
      for(const sign of [-1,1]){
        block(link,link===lower?gold:accent,.063*sign,length*.5,0,.033,length-.085,.138);
      }
      block(link,stripe,0,length*.5,s*.065,.042,length*.57,.023,true);
    }
    drum(elbow,steel,0,0,0,.211,.14);
    drum(elbow,accent,0,.062,0,.235,.075);
    drum(elbow,stripe,0,.109,0,.129,.033,true);
    drum(claw,trim,0,0,0,.186,.144);
    drum(claw,copper,0,-.078,0,.13,.061);
    const torch=joint(claw,0,-.11);
    part(torch,jewel,white,0,-.05,0,.079,.159,.079,true);
    const end=new T.Vector3(),axis=new T.Vector3(),perp=new T.Vector3(),jointPos=new T.Vector3();
    lower.position.copy(pivot);
    return (t,busy)=>{
      const q=t*1.93+i+s;
      end.set(1.042+busy*(.144+.144*Math.cos(q)),1.398+.082*Math.sin(q*.51)-busy*.286,
        s*(1.08-busy*(.712+.05*Math.sin(q))));
      axis.subVectors(end,pivot);
      const distance=axis.length();
      axis.normalize();
      perp.set(1,.4,s*.3).addScaledVector(axis,-perp.dot(axis)).normalize();
      jointPos.lerpVectors(pivot,end,.5).addScaledVector(perp,Math.sqrt(length*length-distance*distance/4));
      claw.position.copy(end);elbow.position.copy(jointPos);upper.position.copy(jointPos);
      lower.quaternion.setFromUnitVectors(up,axis.subVectors(jointPos,pivot).normalize());
      upper.quaternion.setFromUnitVectors(up,axis.subVectors(end,jointPos).normalize());
      torch.scale.setScalar(.07+busy*(.7+.28*Math.sin(t*21+s)));
    };
  }

  // Loft stepped octagonal cross sections for the fuselage and nacelles.
  // The three yards service a bullion carrier, a fast courier and a survey ship.
  function vessel(i){
    const [stripe,trim,accent]=colors[i],pilot=joint(root);
    const vertices=[],colorsRGB=[];
    const color=new T.Color();
    function skin(tint,rings){
      color.setHex(tint);
      const slices=rings.map(([x,y,z,h,w])=>Array.from({length:8},(_,k)=>{
        const a=TAU*(k+.5)/8;
        return [x,y+h*Math.cos(a),z+w*Math.sin(a)];
      }));
      function face(a,b,c){
        vertices.push(...a,...b,...c);
        for(let j=0;j<3;j++)colorsRGB.push(color.r,color.g,color.b);
      }
      for(let j=1;j<slices.length;j++)for(let k=0;k<8;k++){
        const back=slices[j-1],front=slices[j],next=(k+1)%8;
        face(back[k],back[next],front[k]);face(front[k],back[next],front[next]);
      }
      for(let k=1;k<7;k++){
        const last=slices.at(-1);
        face(slices[0][0],slices[0][k+1],slices[0][k]);
        face(last[0],last[k],last[k+1]);
      }
    }
    const width=[.277,.187,.227][i];
    skin(i===0?gold:pearl,[[-.61,0,0,.128,.159],[-.428,0,0,.19,width],
      [.201,.01,0,.158,width],[.49,.023,0,.123,.14],[.734,.02,0,.05,.075]]);
    skin(navy,[[-.56,-.07,0,.091,.205],[.146,-.091,0,.106,width],[.612,-.02,0,.035,.102]]);
    skin(trim,[[.051,.124,0,.037,.154],[.212,.16,0,.099,.141],[.445,.111,0,.053,.098]]);
    part(pilot,jewel,stripe,.316,.178,0,.407,.15,.26,true);
    for(const s of [-1,1]){
      const fin=i===1?.51:.44;
      skin(accent,[[-.535,0,.262*s,.047,.257],[-.283,.02,.251*s,.06,.272],[.254,.027,.118*s,.038,.113]]);
      skin(i===1?trim:steel,[[-.633,.025,.329*s,.105,.097],[-.521,.038,.329*s,.129,.107],
        [-.166,.041,.323*s,.121,.116],[.238,.039,.204*s,.054,.062]]);
      skin(i===2?accent:gold,[[-.606,.099,.337*s,.066,.047],[-.498,i===1?.292:.197,.339*s,.036,.028],
        [-.285,.096,.324*s,.031,.035]]);
      block(pilot,white,-.113,.096,.405*s,.195,.03,.032,true);
      block(pilot,red,-.496,.012,fin*s,.089,.037,.048,true);
      block(pilot,stripe,-.634,.027,.329*s,.036,.126,.132,true);
      block(pilot,steel,-.214,-.209,.147*s,.45,.104,.058);
      block(pilot,steel,.349,-.169,.109*s,.16,.177,.033);
    }
    if(i===0){
      for(let n=0;n<3;n++){
        block(pilot,copper,-.422+n*.149,.184,0,.124,.095,.31);
        block(pilot,gold,-.422+n*.149,.238,0,.096,.026,.316);
      }
    }else if(i===2){
      drum(pilot,navy,-.263,.184,0,.273,.093);
      drum(pilot,stripe,-.263,.242,0,.198,.036,true);
      part(pilot,jewel,accent,-.263,.302,0,.209,.165,.209);
    }else skin(navy,[[-.538,.147,0,.064,.062],[-.34,.228,0,.089,.054],[.069,.15,0,.032,.03]]);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colorsRGB,3));
    geometry.computeVertexNormals();
    const hull=new T.Mesh(geometry,hullPaint);
    hull.matrixAutoUpdate=false;
    yards.add(hull);
    const jets=joint(pilot,-.649);
    for(const s of [-1,1]){
      part(jets,jewel,stripe,-.204,.027,.329*s,.612,.091,.099,true);
      part(jets,jewel,white,-.059,.027,.329*s,.26,.113,.121,true);
    }
    return {pilot,jets,hull};
  }

  function schedule(i,port,starboard){
    const {pilot,jets,hull}=vessel(i);
    const offset=[.156,.394,.946][i];
    motions.push(t=>{
      const u=(offset+t/(17+i*1.53))%1;
      const service=ease((u-.02)/.06)-ease((u-.246)/.061);
      port(t,service);starboard(t,service);
      const lift=ease((u-.312)/.079)-ease((u-.927)/.061);
      // Launch down the radial track. Fly a broad outside turn, nose back
      // toward the yard, then rotate in free space and reverse onto the skids.
      const launch=ease((u-.367)/.212),turn=ease((u-.579)/.075)*Math.PI;
      const back=ease((u-.654)/.135),turnIn=ease((u-.789)/.072)*Math.PI;
      const dock=ease((u-.861)/.089);
      const x=1.151+5.45*launch+.9*Math.sin(turn)-3.27*back-.45*Math.sin(turnIn)-2.18*dock;
      const z=.9*launch+.9*(Math.cos(turn)-1)+.45*(1-Math.cos(turnIn));
      const cruise=launch-back;
      pilot.position.set(x,.513+lift*.41+cruise*.145+.037*lift*Math.sin(2*t+i),z);
      pilot.rotation.set(.422*Math.sin(turn)-.26*Math.sin(turnIn),turn+turnIn,
        .069*Math.sin(Math.PI*launch)-.045*Math.sin(Math.PI*back),'YXZ');
      jets.scale.x=.042+lift*(.15+.776*Math.sin(Math.PI*launch)+.55*Math.sin(Math.PI*back));
    });
    hulls.push({pilot,hull});
  }

  const hullPaint=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.31,flatShading:true});
  const roots=[],hulls=[];
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    root=joint(null,8*Math.cos(a),floor,8*Math.sin(a));
    root.rotation.y=-a;root.updateMatrixWorld();
    roots.push(root);
    berth(i);
    foundry(i,-1);foundry(i,1);
    schedule(i,manipulator(i,-1),manipulator(i,1));
  }
  const moving=[],color=new T.Color(),matrix=new T.Matrix4();
  for(const {shape,lit,parts,mobile} of groups.values()){
    const mesh=new T.InstancedMesh(shape,lit?light:paint,parts.length);
    parts.forEach(({local,tint},j)=>{
      if(!mobile)mesh.setMatrixAt(j,local);
      mesh.setColorAt(j,color.setHex(tint));
    });
    if(mobile){
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      moving.push({mesh,parts});
    }
    yards.add(mesh);
  }
  function tick(t){
    for(const move of motions)move(t);
    for(const base of roots)base.updateMatrixWorld();
    for(const {pilot,hull} of hulls){
      hull.matrix.copy(pilot.matrixWorld);hull.matrixWorldNeedsUpdate=true;
    }
    for(const {mesh,parts} of moving){
      for(let j=0;j<parts.length;j++){
        const {local,parent}=parts[j];
        mesh.setMatrixAt(j,matrix.multiplyMatrices(parent.matrixWorld,local));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);
  return tick;
}
