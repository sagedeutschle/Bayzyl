import * as T from 'three';

// The promenades, escalators and bridges use the same articulated models.
// Each cut of cloth, face and accessory shares its geometry across all floors.
export function revelers(world,{width,back,max,rides=[],bridges=[],populate,wardrobe=0}){
  const {sin,cos,PI}=Math;
  const ink=0x17142c,ivory=0xfff3d3,gold=0xffbf58;
  const silk=[0x0b928e,0xdd2352,ivory,0x2753a6,0x9f2866,0xe59338,0x603487,0x147784,0xdb2847,0x344071,0x10af97];
  const tones=[0x874333,0xd59166,0x673b35,0xf5c294,0xb46d4d,0xeeab83,0x975342];
  const hair=[0x241628,0x451b26,0x151328,0xb75230,0x291433,0xf0c480,0x633949];
  const gems=[0x62f4ff,0xff6fa1,0x8affa6,0xffd54e];
  const cloth=new T.MeshLambertMaterial();
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const batch=(shape,material=cloth)=>({shape,material,items:[]});
  const box=batch(new T.BoxGeometry());
  const bead=batch(new T.OctahedronGeometry());
  // Rings run from hem to collar. Sharing the vertices gives rounded edges
  // and clean normals without high-resolution primitives for every patron.
  function cut(segments,rings){
    const pos=[],idx=[];
    for(let j=0;j<rings.length;j++){
      const [h,r,d=r,z=0]=rings[j];
      for(let k=0;k<segments;k++){
        const a=k*PI*2/segments,i=j*segments+k,n=j*segments+(k+1)%segments;
        pos.push(r*sin(a),h,z+d*cos(a));
        if(j)idx.push(i-segments,n-segments,n,i-segments,n,i);
      }
    }
    const shape=new T.BufferGeometry();
    shape.setIndex(idx);
    shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    shape.computeVertexNormals();return shape;
  }
  const oval=batch(new T.SphereGeometry(1,7,4));
  const face=batch(cut(9,[[-1,.04,.06,.37],[-.85,.48,.52,.33],[-.53,.78,.81,.14],
    [-.15,.98,1],[.37,1,.98,-.04],[.74,.8,.78,-.08],[1,.1,.11,-.08]]));
  const silkCoat=batch(cut(8,[[0,.84,.81],[.27,.7,.72],[.73,.96,1],[.88,1,.94],[1,.46,.54]]));
  const sleeve=batch(cut(6,[[-1,.704],[.06,1]]));
  const tux=batch(cut(6,[[-1.048,.79],[-.06,1],[.066,.73]]));
  const cap=batch(new T.SphereGeometry(1,5,3));
  const jacket=batch(new T.CylinderGeometry(1,.55,1,7));
  const skirt=batch(new T.CylinderGeometry(.52,1,1,8));
  const sparkle=batch(new T.OctahedronGeometry(),glow);
  const contact=new T.CircleGeometry(1,9);
  const rgba=new Float32Array(contact.attributes.position.count*4);
  rgba.set([1,1,1,.68]);
  contact.setAttribute('color',new T.BufferAttribute(rgba,4));
  const shade=batch(contact,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
  const groups=[box,bead,oval,cap,jacket,skirt,sparkle,shade,face,silkCoat,sleeve,tux];
  const actors=[];
  const temp=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color();
  function joint(parent){
    const pose=new T.Matrix4();
    return {pose,set(x,y,z,pitch=0,yaw=0,roll=0,size=1,stretch=1){
      temp.position.set(x,y,z);temp.rotation.set(pitch,yaw,roll,'YXZ');temp.scale.set(size,size*stretch,size);
      temp.updateMatrix();
      if(parent)pose.multiplyMatrices(parent.pose,temp.matrix);
      else pose.copy(temp.matrix);
    }};
  }
  function part(mesh,bone,tint,x,y,z,w,h,d,rx=0,rz=0,ry=0){
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(w,h,d);
    temp.updateMatrix();
    mesh.items.push({pose:bone.pose,tint,localMatrix:temp.matrix.clone()});
  }
  function patron(x,y,z,yaw,route=null,ride=null,offset=0,prop=null){
    const i=actors.length+wardrobe,phase=i*2.39996;
    const robot=i%9===6,dress=!robot&&i%5<2,hat=!dress&&!robot&&i%4===2;
    const skin=robot?gold:tones[i%7],coif=hair[(3*i+1)%7],suit=silk[(5*i+1)%silk.length];
    const gem=gems[(i+Math.floor(i/7))%4],drink=!ride&&!route&&!prop&&i%3!==0;
    const tall=.914+.026*(i%6),broad=(dress ? .165:.187)+.009*(i%4);
    const trim=suit===ivory?ink:gold,style=(i*5+3)%7,cutaway=!dress&&!robot&&i%3===2;
    const tier=i%3,drop=[.519,.695,.837][tier],flare=[.233,.294,.257][tier];
    const dancing=ride?.partner,bag=route&&!robot&&i%3===0;
    const feet=joint(),root=joint(feet),chest=joint(root),head=joint(chest),eyes=joint(head);
    const hem=dress?joint(root):null;
    part(shade,feet,0x140924,0,.012,0,.372,.262,1,-PI/2);
    // Structured jacket with a fitted waist, silk lapels and a jewelled clasp.
    part(silkCoat,chest,suit,0,.073,0,broad,.471,.133);
    if(!dress)part(cap,root,ink,0,.895,0,broad*.993,.148,.121);
    part(jacket,chest,skin,0,.584,0,.062,.175,.061);
    part(tux,chest,dress?trim:ink,0,.139,0,broad*.995,.047,.148);
    part(box,chest,trim,0,.116,.143,.051,.043,.018,0,.785);
    part(jacket,chest,dress?skin:ivory,0,.413,.078,.086,.214,.069,.117);
    for(const s of [-1,1]){
      part(box,chest,dress&&tier!==2?trim:ink,s*.071,.398,.118,dress?.029:.049,.246,.027,.025,-s*.397);
      part(box,chest,trim,s*.101,.42,.134,.008,.182,.013,.025,-s*.397);
      if(!dress&&!cutaway)part(bead,chest,ink,s*.032,.493,.159,.047,.028,.023,0,s*.29);
      if(cutaway){
        part(box,chest,ink,s*.083,-.025,-.104,.145,.298,.034,.113,s*.132);
        part(box,chest,ivory,s*.068,.223,.121,.062,.009,.018,0,s*.159);
      }
      // Piped yoke and collar remain visible when guests turn away.
      part(box,chest,trim,s*.078,.421,-.122,.163,.013,.018,0,s*.33,s*.22);
      if(robot||i%4===1)part(cap,chest,trim,s*(broad-.012),.508,0,.092,.041,.101);
      if(dress&&tier===1)part(oval,chest,ink,s*.113,.475,.022,.143,.062,.112,0,-s*.259);
    }
    part(sparkle,chest,gem,0,dress ? .377:.493,.165,.021,.032,.018);
    part(sparkle,chest,gem,0,.401,-.133,.022,.039,.018);
    if(!dress){
      if(cutaway)part(bead,chest,suit,0,.431,.15,.035,.091,.019);
      for(const h of [.204,.262,.319])part(bead,chest,gold,0,h,.121,.012,.012,.012);
      part(box,chest,ivory,-.139,.401,.098,.047,.029,.019,0,.24,-.63);
    }else{
      part(skirt,hem,suit,0,-drop/2,0,flare,drop,.22);
      part(skirt,hem,trim,0,-drop+.013,0,flare+.01,.044,.229);
      if(tier!==0){
        part(skirt,hem,suit,0,-drop*.283,0,flare*.878,drop*.585,.198,0,.079);
        part(skirt,hem,tier===1?ink:trim,0,-drop*.573,0,flare*.905,.047,.206,0,.079);
      }
      part(bead,chest,gem,.097,.134,.094,.041,.041,.035);
      part(jacket,chest,ink,0,.559,0,.072,.03,.072);
    }
    if(bag){
      part(box,chest,0x492336,.022,.31,.146,.04,.624,.023,0,.662);
      part(box,chest,0x492336,.022,.31,-.139,.039,.624,.019,0,.662);
      part(box,root,0x4f2132,.179,.852,.117,.181,.168,.088,0,.065,.44);
      part(box,root,0x984331,.19,.884,.159,.18,.084,.023,0,.065,.44);
      part(box,root,gold,.198,.85,.175,.036,.037,.015,0,.065,.44);
    }

    // Eyes have an independent blink joint. Eyelids, brows and sculpted cheeks
    // stay attached to the head as it follows conversation and passing traffic.
    part(face,head,skin,0,0,0,.121,.157,.119);
    if(robot){
      part(oval,head,ink,0,.006,.061,.13,.086,.085);
      part(box,head,ink,0,-.073,.096,.065,.012,.017);
      part(box,head,gold,-.058,.163,0,.014,.126,.015,0,.27);
      part(sparkle,head,gem,-.073,.222,0,.024,.033,.024);
      for(const s of [-1,1]){
        part(sparkle,eyes,gem,.046*s,0,.145,.021,.032,.013);
        part(cap,head,ivory,.123*s,.004,0,.034,.064,.068);
        part(sparkle,head,gem,.15*s,.004,0,.018,.039,.037);
      }
    }else{
      part(oval,head,coif,0,.078,-.036,.139,.124,.124);
      part(cap,head,coif,0,.003,-.08,.135,.135,.083);
      const sweep=style%2===0?1:-1;
      part(oval,head,coif,sweep*.052,.113,.068,.103,.062,.063,.07,-sweep*.34);
      for(const s of [-1,1]){
        part(cap,head,skin,.114*s,-.019,.001,.027,.045,.024);
        part(cap,head,coif,.105*s,.054,.012,.034,.087,.059,0,.14*s);
        part(cap,eyes,ivory,s*.047,0,.108,.03,.017,.012,0,.04*s,s*.38);
        part(cap,eyes,ink,s*.044,.001,.119,.015,.017,.01);
        part(sparkle,eyes,ivory,s*.044-.004,.007,.127,.005,.005,.004);
        part(box,head,ink,s*.048,.044+(s>0&&i%3===1 ? .006:0),.106,.056,.01,.01,0,(.074-.051*(i%4))*s,s*.41);
        part(box,head,dress?0xad2848:0x61212e,s*.016,-.067,.115,.035,.009,.01,0,s*.184,s*.28);
        if(i%6===3){
          part(cap,head,trim,s*.049,.004,.119,.049,.042,.015,0,0,s*.294);
          part(cap,head,ink,s*.049,.004,.126,.043,.035,.014,0,0,s*.294);
          part(sparkle,head,gem,s*.053-.013,.015,.141,.014,.004,.005,0,.52);
          part(box,head,trim,s*.106,.009,.055,.013,.013,.11,0,0,-s*.23);
        }
        if(dress||i%4===0){
          part(bead,head,gold,s*.127,-.048,.016,.015,.019,.017);
          part(sparkle,head,gem,s*.129,-.079,.016,.014,.025,.014);
        }
      }
      part(bead,head,skin,0,-.021,.118,.018,.023,.017);
      if(i%6===3)part(box,head,gold,0,.008,.13,.03,.01,.012);
      if(!dress&&i%3===0){
        for(const s of [-1,1])part(cap,head,coif,s*.023,-.049,.114,.03,.011,.011,0,-s*.214,s*.31);
        if(i%2)part(cap,head,coif,0,-.108,.069,.073,.059,.052);
      }
      if(hat){
        part(skirt,head,ink,0,.17,0,.142,.146,.143);
        part(cap,head,ink,0,.117,0,.194,.025,.192);
        part(jacket,head,gold,0,.143,0,.136,.031,.136);
        part(sparkle,head,gem,-.112,.148,.093,.03,.061,.032);
      }else if(dress&&style===1){
        part(oval,head,coif,.049,.059,-.155,.083,.094,.077);
        for(let n=0;n<4;n++)part(cap,head,coif,.068+.027*sin(n*2),-.009-.057*n,-.166,.058-n*.006,.069,.061);
        part(bead,head,trim,.062,-.194,-.166,.049,.026,.052);
        part(sparkle,head,gem,.102,.071,.093,.036,.033,.033);
      }else if(dress&&style<4){
        part(oval,head,coif,.03,.147,-.109,.107,.106,.106);
        part(bead,head,gold,-.061,.166,-.027,.044,.112,.041,.25,.4);
        part(sparkle,head,gem,-.076,.189,.011,.019,.04,.026);
      }else if(style===0||style===4){
        for(let j=-2;j<=2;j++)part(cap,head,coif,.047*j,.152-.013*j*j,.016,.068,.069,.089,0,j*.21);
      }else if(style===1||style===5){
        part(oval,head,coif,0,-.067,-.096,.14,.174,.091);
        part(cap,head,trim,0,.109,-.116,.113,.021,.071);
      }else{
        part(cap,head,coif,.076,.124,.04,.062,.076,.076,0,-.58);
        part(box,head,gold,.119,.064,.038,.019,.011,.089,-.21);
      }
    }
    const camera=prop==='camera'?joint(chest):null;
    if(camera){
      part(box,camera,ink,0,0,0,.218,.107,.085);
      part(box,camera,trim,0,.045,0,.219,.024,.089);
      part(box,camera,ink,0,.068,0,.082,.033,.072);
      part(box,camera,ivory,-.075,.061,0,.035,.018,.042);
      part(skirt,camera,trim,0,0,.068,.061,.076,.061,-PI/2);
      part(jacket,camera,ink,0,0,.108,.055,.044,.055,PI/2);
      part(cap,camera,0x166286,0,0,.126,.043,.043,.012);
      part(sparkle,camera,ivory,.014,.013,.134,.006,.007,.005);
    }
    const arms=[];
    for(const s of [-1,1]){
      const upper=joint(chest),elbow=joint(upper),hand=joint(elbow);
      const leg=joint(root),knee=joint(leg),shoe=joint(knee);
      if(!dress)part(tux,leg,ink,0,0,0,.087,.418,.095);
      if(dress)part(tux,knee,skin,0,0,0,.057,.423,.062);
      else part(tux,knee,ink,0,0,0,.067,.417,.079);
      part(cap,shoe,0x130d22,0,-.012,.04,.073,.058,.138);
      part(box,shoe,ink,0,-.051,.036,.108,.026,.199);
      part(box,shoe,trim,0,.025,.066,.076,.013,.037,.223);
      part(sleeve,upper,suit,0,0,0,.071,.297,.071);
      part(cap,upper,suit,0,-.013,0,.087,.086,.088);
      part(sleeve,elbow,dress?skin:suit,0,0,0,.057,.266,.058);
      part(sleeve,elbow,dress?gold:ivory,0,-.218,0,.063,.054,.063);
      part(sparkle,elbow,gem,s*.048,-.235,0,.012,.019,.018);
      part(cap,hand,skin,0,-.024,.011,.047,.069,.049);
      part(cap,hand,skin,-s*.032,-.015,.042,.02,.037,.02,-.47);
      if(drink&&s===1){
        part(box,hand,gold,0,.061,.029,.014,.18,.014);
        part(jacket,hand,gem,0,.153,.029,.072,.088,.069);
        part(sparkle,hand,ivory,.057,.194,.029,.032,.03,.021);
      }
      arms.push({s,upper,elbow,hand,leg,knee,shoe});
    }
    actors.push(t=>{
      let step=0,walk=0,scale=tall,heading=1,beat=0;
      if(ride){
        const p=ride.sample(t,offset);
        x=p.x;y=p.y;z=p.z;yaw=p.yaw;scale*=Math.max(.0001,p.scale??1);
        if(dancing){beat=p.beat;step=beat*dancing;walk=.57;}
      }else if(route){
        const beat=phase+t*route.rate,run=route.radius*sin(beat);
        x=route.x+run*route.dx;z=route.z+run*route.dz;
        const direction=cos(beat);
        heading=Math.tanh(7*direction);
        yaw=route.heading+PI*(.5-.5*heading);
        walk=Math.min(1,Math.abs(direction)*2.4);
        step=run*(dress?7.86:5.63)/tall+phase;
      }
      const sway=sin(t*1.26+phase),nod=sin(t*3.12+phase);
      const cycle=(t/(5.5+i%6*.47)+i*.379)%1;
      const lift=route||ride?0:Math.max(0,sin((cycle-.15)*PI*2))**(camera?1.5:4);
      const stride=sin(step)*walk*heading,weight=walk*cos(step);
      const bounce=dancing?.044*stride**2:.031*stride**2*(dress ? .51:1);
      feet.set(x,y+.006,z,0,yaw,0,scale);
      const shift=dancing?.061*stride:.016*weight,spine=.891+.005*sway;
      root.set(shift,-bounce,0);
      if(dancing){
        chest.set(0,spine,0);
        head.set(0,.698,.018,.058+.052*cos(beat),.119*sin(beat),.11*stride);
      }else{
        chest.set(.013*weight,spine,0,.042-(camera?.029:.127)*lift,.103*sway+.145*stride,.029*sway);
        head.set(0,.698,.018,camera?.353*(1-lift):.046+.082*nod-.16*lift,
          camera?0:.356*sin(phase+t*.79)-.09*stride,.052*sway);
      }
      const viewHeight=.302+.376*lift,viewDistance=.334-.145*lift;
      if(camera)camera.set(0,viewHeight,viewDistance,-.22*(1-lift));
      const blink=Math.max(0,1-Math.abs((t*.28+i*.611)%1-.5)*46);
      eyes.set(0,.007,0,0,0,0,1,1-.963*blink);
      if(hem)hem.set(0,.985,0,.071*stride,dancing?.27*weight:0,.049*weight);
      for(const a of arms){
        const {s}=a;
        // Solve a two-link leg to a moving ankle target. During stance
        // the shoe remains flat, and the free foot lifts on the return.
        const swing=Math.max(0,s*weight),ankle=.065+.092*swing*swing;
        const reach=(dress ? .094:.187)*Math.asin(.958*stride*s);
        const down=.893-bounce-ankle;
        const angle=Math.acos(Math.min(1,Math.hypot(down,reach)/.836));
        const hip=-angle-Math.atan2(reach,down);
        a.leg.set(s*.08,.893,0,hip);
        a.knee.set(0,-.418,0,2*angle);
        a.shoe.set(0,-.418,0,-hip-2*angle+.119*swing);
        if(dancing||camera){
          // Both partners target the same world-space grip, even at different
          // heights. A photographer uses the same two-link solve to frame a shot.
          const grip=s*dancing;
          const dx=(camera?s*.116:(s*(.298+.042*cos(beat))/scale-shift))-s*broad;
          const dz=camera?viewDistance:.437/scale;
          const dy=camera?.455-viewHeight:.455+spine-bounce-(1.276+grip*(.097+.082*sin(beat)))/scale;
          const reach=Math.hypot(dx,dz),dist=Math.hypot(dy,reach),u=.286,v=.266;
          const elbow=Math.acos(T.MathUtils.clamp((dist**2-u*u-v*v)/(2*u*v),-1,1));
          const shoulder=Math.atan2(v*sin(elbow),u+v*cos(elbow))-Math.atan2(reach,dy);
          a.upper.set(s*broad,.455,0,shoulder,Math.atan2(dx,dz));
          a.elbow.set(0,-u,0,-elbow);
          a.hand.set(0,-v,0,elbow-shoulder-PI/2);
          continue;
        }
        const toast=drink&&s===1,gesture=s===1?lift:.21*lift;
        const shoulder=route ? .389*stride*s-.033:-.15-1.18*gesture+.074*sway*s;
        const bend=route?-.27-.16*Math.max(0,-s*stride):toast?-1.62+.33*gesture:-.56-.68*gesture;
        const roll=s*(.091+.297*gesture);
        a.upper.set(s*broad,.455,0,shoulder,-s*.11,roll);
        a.elbow.set(0,-.286,0,bend);
        a.hand.set(0,-.266,0,toast?-shoulder-bend:.094*sin(t*2+phase),0,-roll);
      }
    });
  }
  function walk(x,y,z,dx,dz,length){
    const radius=length*.5;
    patron(x,y,z,0,{x,z,dx,dz,heading:Math.atan2(dx,dz),radius,rate:(.98+.075*(actors.length%5))/radius});
  }
  // Partition the U into bounded walking lanes. Conversation pairs stand
  // closer to the rail, leaving a continuous passing lane behind them.
  function gallery(floor,x,z,dx,dz,nx,nz,length,n,parity){
    const pitch=length/n;
    for(let j=0;j<n;j++){
      const cx=x+dx*(j+.5)*pitch,cz=z+dz*(j+.5)*pitch;
      walk(cx+nx*.975,floor,cz+nz*.975,dx,dz,pitch-1.07);
      if((j+parity)%2)continue;
      for(const side of [-1,1]){
        const yaw=Math.atan2(-side*dx-.39*nx,-side*dz-.39*nz);
        patron(cx+nx*.376+side*dx*.514,floor,cz+nz*.376+side*dz*.514,yaw);
      }
    }
  }
  if(populate)populate(patron,walk);
  else for(let level=1;level<=3;level++){
    const y=4.6*level;
    for(const side of [-1,1]){
      gallery(y,side*(width-2),back+3,0,1,side,0,max-back-4,4,level+(side>0?1:0));
    }
    gallery(y,3-width,back+2,1,0,0,-1,2*(width-3),3,level%2);
  }
  for(const [i,ride] of rides.entries()){
    for(const offset of [.12,.62])patron(0,0,0,0,null,ride,(i*.197+offset)%1);
  }
  const budget=Math.max(0,126-actors.length);
  for(const b of bridges){
    const length=Math.hypot(b.x2-b.x1,b.z2-b.z1);
    if(length<2.5)continue;
    const dx=(b.x2-b.x1)/length,dz=(b.z2-b.z1)/length;
    const perLane=Math.min(Math.max(1,Math.floor(length/7)),Math.floor(budget/(2*bridges.length)));
    if(!perLane)continue;
    for(const side of [-1,1]){
      const gap=(length-1)/perLane;
      for(let j=0;j<perLane;j++){
        const d=.5+gap*(j+.5),lane=side*b.width*.215;
        walk(b.x1+d*dx-lane*dz,b.y,b.z1+d*dz+lane*dx,side*dx,side*dz,gap-.84);
      }
    }
  }
  for(const b of groups){
    const mesh=b.mesh=new T.InstancedMesh(b.shape,b.material,b.items.length);
    mesh.name='Gallery guests';
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.items.forEach(({tint},index)=>mesh.setColorAt(index,color.set(tint)));
    world.add(mesh);
  }
  function animate(t){
    for(const move of actors)move(t);
    for(const {items,mesh} of groups){
      for(let k=0;k<items.length;k++){
        const p=items[k];
        mesh.setMatrixAt(k,matrix.multiplyMatrices(p.pose,p.localMatrix));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  animate(0);
  return animate;
}
