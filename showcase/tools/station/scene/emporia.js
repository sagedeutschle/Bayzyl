// Six shops on the market deck. Group static trim by finish and moving trim by pivot.
// Metres here are local to each pedestal, with the entrance facing +Z.
export function buildEmporium(T,group,id,accent){
  const pi=Math.PI,tau=2*pi;
  const ink=0x10132b,hull=0x222647,glass=0x124270,steel=0x49649c,brass=0xd59448,
    gold=0xffc16c,pearl=0xeaf9ff,warm=0xffebb2,ice=0x86ecff;
  const batches=new Map(),cache=new Map(),motion=[];
  const transform=new T.Object3D(),normal=new T.Matrix3(),v=new T.Vector3(),tint=new T.Color();
  const cacheShape=(key,create)=>{
    if(!cache.has(key))cache.set(key,create());
    return cache.get(key);
  };
  let parent=group;
  function pivot(x,y,z,move,paint){
    const node=new T.Group(),prev=parent;
    node.position.set(x,y,z);prev.add(node);parent=node;
    paint();parent=prev;
    motion.push(t=>move(node,t));
  }
  function add(shape,x,y,z,w,h,d,c,lit,rx=0,ry=0,rz=0){
    const key=parent.id*2+(lit?1:0);
    if(!batches.has(key))batches.set(key,{parent,lit,p:[],n:[],rgb:[],ix:[]});
    const {p,n,rgb,ix}=batches.get(key);
    transform.position.set(x,y,z);transform.rotation.set(rx,ry,rz,'YXZ');
    transform.scale.set(w,h,d);transform.updateMatrix();normal.getNormalMatrix(transform.matrix);
    tint.set(c);
    const a=shape.attributes,start=p.length/3;
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i).applyMatrix4(transform.matrix);
      p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      n.push(v.x,v.y,v.z);
      rgb.push(tint.r,tint.g,tint.b);
    }
    const index=shape.index;
    for(let i=0;i<(index?index.count:a.position.count);i++)ix.push(start+(index?index.getX(i):i));
  }
  const box=(x,y,z,w,h,d,c,lit=false,ry=0,rz=0,rx=0)=>
    add(cacheShape('box',()=>new T.BoxGeometry()),x,y,z,w,h,d,c,lit,rx,ry,rz);
  const drum=(x,y,z,r,h,c,lit=false,k=1,sides=24)=>
    add(cacheShape('drum'+k+'/'+sides,()=>new T.CylinderGeometry(k,1,1,sides)),x,y,z,r,h,r,c,lit);
  const ring=(x,y,z,r,thick,c,lit=false,rx=pi/2,ry=0,arc=tau)=>
    add(cacheShape('ring'+thick+'/'+arc,()=>new T.TorusGeometry(1,thick,6,32,arc)),x,y,z,r,r,r,c,lit,rx,ry);
  const orb=(x,y,z,w,h,d,c,lit=false,ry=0,rz=0)=>
    add(cacheShape('orb',()=>new T.SphereGeometry(1,14,9)),x,y,z,w,h,d,c,lit,0,ry,rz);
  function steps(z,width=1){
    for(let i=0;i<3;i++){
      box(0,.033+i*.063,z-.094*i,width-.085*i,.066,.18,steel);
      box(0,.052+i*.063,z-.094*i+.088,width-.13*i,.014,.012,warm,true);
    }
  }
  function entry(z,y=.53){
    box(0,y,z,.63,.7,.08,brass);
    box(0,y,z+.048,.54,.63,.036,ink);
    for(const s of [-1,1]){
      box(s*.127,y,z+.07,.229,.565,.025,glass);
      box(s*.127,y+.045,z+.087,.18,.402,.018,warm,true);
      box(s*.025,y-.061,z+.11,.028,.15,.027,gold);
    }
    box(0,y+.356,z+.044,.64,.034,.082,accent,true);
  }
  const sides=[-1,1];
  if(id==='coil'){
    // A tiered picture palace, with a coiled neon snake above the marquee.
    const plum=0x53206b,pink=0xff91ec;
    box(0,.1,0,2.8,.2,1.723,ink);
    box(0,1.04,-.17,2.36,1.76,1.55,plum);
    for(const s of sides){
      for(let i=0;i<3;i++){
        const x=s*(.885+i*.225),h=2.76-i*.43;
        box(x,h/2,-.12,.19,h,1.67,ink);
        box(x,h/2,.73,.14,h-.08,.14,plum);
        box(x,h/2,.815,.046,h-.22,.04,accent,true);
        box(x,h+.016,-.12,.205,.053,1.68,gold);
        for(let j=0;j<3;j++)box(x,h-.12-.083*j,.835,.155,.032,.04,warm,true);
      }
      for(let i=0;i<7;i++){
        box(1.435*s,1.02,-.77+.202*i,.019,1.36,.12,i%2?brass:accent,i%2===0);
      }
      for(let j=0;j<2;j++)box(s*(.45+.195*j),.58,.64,.144,.58,.095,pink,true);
    }
    entry(.65);steps(1.04);
    for(let i=0;i<3;i++)box(0,2.2+i*.23,-.3,1.76-i*.33,.28,1.17,plum);
    for(let j=-2;j<=2;j++)box(j*.151,2.84,-.391,.081,.085,.705,brass);
    box(0,1.958,.332,1.62,1.66,.14,ink);
    for(const s of sides)box(s*.782,2.06,.427,.035,1.31,.052,gold);
    for(let i=0;i<4;i++)box(0,2.69+i*.097,.325,1.57-i*.33,.048,.2,i%2?accent:gold,true);
    box(0,1.092,.827,2.18,.19,.694,brass);
    box(0,1.124,.851,2.26,.1,.722,accent,true);
    for(let i=-7;i<=7;i++)orb(i*.14,1.052,1.206,.039,.039,.039,warm,true);
    pivot(0,1.996,.65,(p,t)=>{p.rotation.y=.23*Math.sin(t*1.24);p.position.y=1.996+.049*Math.cos(t*1.24);},()=>{
      const trail=[[-3,1],[-3,2],[-2,2],[-1,2],[-1,1],[-1,0],[-1,-1],[-2,-1],[-2,-2],[-1,-2],[0,-2],[1,-2],[1,-1],[1,0],[1,1],[2,1]];
      trail.forEach(([x,y],i)=>box(x*.18,y*.186,0,.17,.171,.149,i===trail.length-1?pearl:i%3?0x6afac2:accent,true));
      for(const side of sides)orb(.406,.186+.05*side,.077,.017,.017,.018,ink);
      orb(.604,.177,0,.084,.084,.084,0xff354c,true);
    });
  }else if(id==='spark'){
    // A brass lamp with a dancing filament beside twin induction coils.
    const amber=0xffac18,espresso=0x421c21;
    drum(0,.119,-.021,1.046,.235,espresso);
    drum(0,.248,0,1.04,.058,accent,true);
    drum(0,.533,0,.952,.536,espresso);
    for(let i=0;i<20;i++){
      const a=i*tau/20;
      box(.953*Math.sin(a),.51,.953*Math.cos(a),.22,.405,.043,i%3?warm:amber,true,a);
    }
    entry(.947);steps(1.218);
    for(const s of sides){
      const x=s*1.121;
      drum(x,.472,-.276,.323,.869,brass,false,1,12);
      orb(x,.91,-.276,.32,.246,.32,brass);
      for(const y of [.142,.246,.75,.858])drum(x,y,-.276,.338,.049,espresso);
      drum(x,1.225,-.276,.098,.282,espresso);
      drum(x,1.39,-.276,.172,.089,gold);
    }
    drum(0,.849,0,1.091,.095,espresso);
    drum(0,.92,0,1.07,.066,accent,true);
    for(let i=0;i<4;i++)drum(0,1.024+i*.102,0,.459+.025*i,.096,i%2?gold:steel);
    orb(0,2.112,0,.766,.837,.766,amber,true);
    ring(0,2.14,0,1.021,.043,gold,true,0);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      orb(1.115*Math.cos(a),2.14+1.115*Math.sin(a),0,.053,.053,.053,pearl,true);
    }
    pivot(0,2.14,0,(p,t)=>{p.rotation.y=.24*Math.sin(t*1.35);p.scale.y=.88+.115*Math.sin(t*1.85);},()=>{
      for(const side of sides){
        box(.186*side,-.083,.761,.083,.603,.109,ink,true,0,-side*.43);
        orb(.31*side,.217,.76,.109,.109,.082,warm,true);
      }
      ring(0,.19,.774,.262,.149,warm,true,0,0,pi);
    });
  }else if(id==='sum'){
    // Offset terraces and a bouncing eight tile over the merge gates.
    const jade=0x086258;
    for(let i=0;i<3;i++){
      const x=[0,-.165,.118][i],y=.172+.707*i,w=[2.8,2.475,2.14][i],d=1.959-.232*i;
      box(x,y-.083,0,w,.168,d,ink);
      box(x,y-.023,0,w+.019,.035,d+.023,accent,true);
      box(x,y+.256,0,w-.221,.538,d-.202,jade);
      for(let j=-4;j<=4;j++){
        box(x+j*(w-.186)/9,y+.254,d/2-.086,(w-.32)/10,.314,.061,(i+j)%3?0x8ff8ca:ice,true);
      }
      for(const s of sides){
        for(let j=-2;j<=2;j++){
          box(x+s*(w/2-.086),y+.26,j*(d-.19)/5,.03,.31,.186,accent,true);
        }
        box(x+s*(w/2-.137),y+.275,d/2-.05,.092,.545,.125,brass);
      }
      box(x,y+.566,0,w,.077,d,steel);
      box(x,y+.638,0,w+.01,.054,d,ink);
    }
    entry(.953);steps(1.217);
    box(.118,2.26,0,2.115,.09,1.45,jade);
    for(const z of [-.423,.415]){
      ring(.118,2.267,z,.767,.105,ink,false,0,0,pi);
      ring(.118,2.267,z+.061,.769,.055,accent,true,0,0,pi);
      for(const s of sides)drum(.118+s*.771,2.36,z,.142,.18,brass);
    }
    pivot(.121,2.614,.622,(p,t)=>{p.rotation.y=.4*Math.sin(t);p.position.y=2.614+.046*Math.sin(t*1.545);},()=>{
      box(0,.031,0,.742,.779,.229,0xea6536,true);
      for(const side of sides)for(const y of [-.098,.159])
        ring(0,y,.124*side,.141,.263,pearl,true,0);
    });
  }else if(id==='deck'){
    // A fan of diamond playing cards turns between brass dealer arms.
    drum(0,.136,-.068,1.153,.26,ink,false,1,8);
    drum(0,.303,-.043,1.14,.082,accent,true,1,8);
    drum(0,.59,0,1.143,.515,hull,false,1,8);
    for(let i=0;i<8;i++){
      const a=i*pi/4+pi/8;
      box(1.063*Math.sin(a),.579,1.063*Math.cos(a),.663,.273,.038,warm,true,a);
    }
    entry(1.14,.55);steps(1.219);
    drum(0,.922,0,1.264,.134,brass,false,.9,8);
    for(let i=0;i<3;i++)drum(0,1.017+i*.107,0,.86-.129*i,.086,i%2?ink:accent,i%2===0);
    for(const s of sides){
      const x=s*1.133;
      box(x,1.006,-.206,.387,1.914,.644,steel,false,0,-s*.128);
      box(s*1.198,1.471,.137,.111,.924,.088,accent,true,0,-s*.128);
      box(s*1.14,2.187,-.196,.286,.735,.44,steel,false,0,s*.47);
      box(s*1.14,2.187,.031,.089,.624,.047,accent,true,0,s*.47);
      for(let i=0;i<4;i++)box(x,1.164+.17*i,-.215,.482,.059,.708,brass);
      orb(s*.963,2.523,-.189,.143,.143,.143,warm,true);
    }
    pivot(0,2.258,0,(p,t)=>{p.rotation.y=.59+t*.294;p.position.y=2.258+.073*Math.sin(t*1.61);},()=>{
      for(const side of [-1,0,1]){
        const angle=-side*.42,x=side*.397,y=side?-.088:.03,z=side?-.062:.111;
        box(x,y,z,.714,1.048,.103,pearl,true,0,angle);
        for(const face of sides){
          box(x,y,z+.062*face,.29,.29,.038,0xe52940,true,0,pi/4+angle);
          for(const n of sides)box(x-n*.36*Math.sin(angle),y+n*.36*Math.cos(angle),z+.062*face,.094,.094,.037,ink,true,0,pi/4+angle);
        }
      }
    });
  }else if(id==='suit'){
    // A red glass spider inside a pair of orbital hoops.
    const vermilion=0xb3233f;
    drum(0,.129,-.021,1.098,.245,ink);
    drum(0,.298,0,1.099,.11,vermilion);
    drum(0,.55,0,1.092,.401,glass);
    for(let i=0;i<24;i++){
      const a=tau*i/24;
      box(1.093*Math.sin(a),.552,1.093*Math.cos(a),.163,.283,.026,i%3?0xffc78e:accent,true,a);
    }
    entry(1.117);steps(1.221);
    drum(0,.826,0,1.242,.132,ink);
    drum(0,.926,0,1.282,.077,accent,true);
    drum(0,1.052,0,1.224,.202,vermilion,false,.76);
    ring(0,1.159,0,.833,.026,warm,true);
    for(const s of sides){
      ring(.07*s,1.263,-.527,1.21,.083,vermilion,false,0,.156*s,pi);
      ring(.07*s,1.263,-.426,1.21,.021,accent,true,0,.156*s,pi);
    }
    drum(0,1.247,.272,.463,.218,ink,false,.56);
    pivot(0,2.209,.449,(p,t)=>{p.rotation.y=.26+t*.343;p.position.y=2.209+.065*Math.sin(t*1.36);},()=>{
      orb(0,.055,0,.318,.377,.312,vermilion,true);
      orb(0,-.383,0,.198,.163,.197,ink);
      for(const side of sides){
        orb(.086*side,-.399,.165,.049,.049,.049,warm,true);
        for(let j=0;j<4;j++){
          const a=(j-1.5)*.48;
          box(.416*side,a*.381,0,.523,.074,.076,gold,true,0,side*a);
          box((.689-Math.abs(a)*.061)*side,a*.588,0,.073,.278,.077,accent,true,0,-side*a*.596);
        }
      }
    });
    for(const s of sides){
      drum(1.144*s,1.136,-.283,.186,.34,brass);
      drum(1.168*s,1.137,-.534,.18,.387,brass);
      orb(1.144*s,1.287,-.283,.153,.153,.153,pearl,true);
    }
  }else if(id==='cube'){
    // Sky-lit pavilion with a suspended three-by-three puzzle cube.
    const blue=0x167add;
    box(0,.089,0,2.88,.177,2.07,pearl);
    box(0,.186,0,2.738,.049,1.971,accent,true);
    box(0,.846,-.087,2.487,1.277,1.654,glass);
    for(const s of sides){
      for(let i=0;i<3;i++)box(s*(.476+i*.313),.867,.751,.259,1.164,.062,i%2?0x568bdf:blue,true);
      for(let i=0;i<5;i++)box(s*1.259,.834,-.68+.321*i,.057,1.135,.268,i%2?ice:blue,true);
      for(const z of [-.842,.845])box(s*1.282,.839,z,.095,1.275,.094,pearl);
    }
    entry(.796);steps(1.212);
    for(const s of sides){
      box(.746*s,.524,.791,.849,.041,.029,pearl);
      for(let j=0;j<6;j++)box(1.343*s,.85,-.829+j*.329,.032,1.27,.029,ice,true);
    }
    box(0,1.47,0,2.881,.083,2.01,ice,true);
    box(0,1.55,0,2.95,.119,2.064,pearl);
    drum(0,1.647,0,.983,.095,glass);
    ring(0,1.713,0,.838,.024,ice,true);
    pivot(0,2.553,0,(p,t)=>{p.rotation.y=.358*Math.sin(.742*t);p.position.y=2.553+.035*Math.sin(1.75*t);},()=>{
      parent.rotation.x=.294;
      box(0,0,0,1.231,1.231,1.231,ink);
      const tile=[0xe82d4f,pearl,0x2694ed,0xff9522,0x29af74,0xffd248];
      for(const s of sides)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const c=(8+i+j*3+s)%6;
        box(i*.402,j*.402,s*.621,.371,.371,.044,tile[c],true);
        box(i*.402,s*.621,j*.402,.371,.044,.371,tile[(c+2)%6],true);
        box(s*.621,i*.402,j*.402,.044,.371,.371,tile[(c+4)%6],true);
      }
    });
  }else throw new Error('Unknown emporium');
  for(const {parent:node,lit,p,n,rgb,ix} of batches.values()){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(ix);
    const mat=lit?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
      new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.33});
    node.add(new T.Mesh(geo,mat));
  }
  for(const geom of cache.values())geom.dispose();
  return seconds=>{for(const animate of motion)animate(seconds);};
}
