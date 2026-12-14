import * as T from 'three';

// The other two games are scenery. Their clocks never read a player's board.
const gardens = {
  chess:    [0x25584a,0x7cb769,0xebe8ac,0x266256,0xefe6cf,0x8995ac],
  checkers: [0xae3d16,0xf68a19,0xffce44,0xab283e,0xda6130,0x672839],
  go:       [0x922436,0xe84932,0xff9651,0x297565,0xf3e6c8,0x449387],
  gomoku:   [0x524386,0x9966d6,0xffa4e3,0x783968,0xc6a1ea,0x613589],
  reversi:  [0x146984,0x3cb9b7,0xb1feec,0x215895,0x519fd2,0x244571]
};
const {PI,sin,cos,abs,max,min}=Math, tau=2*PI;
const ink=0x151b33,bronze=0x834624,gold=0xe9ae54,cream=0xfff2cd,light=0xffd580;
const timber=0x72362a,cedar=0xb86837,shadow=0x202038;
const clamp=x=>max(0,min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

export function pavilion(group,id){
  const [deep,leaf,flower,coat,fur,mask]=gardens[id]||gardens.chess;
  const index=Object.keys(gardens).indexOf(id);
  let seed=84291+index;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const batches=new Map(),moves=[],updates=[];
  const obj=new T.Object3D(),world=new T.Matrix4(),paint=new T.Color();
  const v=new T.Vector3(),up=new T.Vector3(0,1,0);
  const geometries={
    box:new T.BoxGeometry(),oval:new T.SphereGeometry(1,12,8),
    bud:new T.IcosahedronGeometry(1,0),tube:new T.CylinderGeometry(1,1,1,12),
    cone:new T.CylinderGeometry(.07,1,1,9),rail:new T.TorusGeometry(1,.067,6,48)
  };
  const matte=new T.MeshStandardMaterial({roughness:.78});
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const shade=new T.MeshBasicMaterial({transparent:true,opacity:.54,vertexColors:true,depthWrite:false});
  const disk=new T.CircleGeometry(1,20);
  const alpha=new Float32Array(disk.attributes.position.count*4);
  for(let i=0;i<alpha.length;i+=4)alpha.set([1,1,1,i===0?1:0],i);
  disk.setAttribute('color',new T.BufferAttribute(alpha,4));
  geometries.disk=disk;
  geometries.halo=disk;
  const halo=new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,
    opacity:.285,vertexColors:true,toneMapped:false,depthWrite:false});

  // Static instances never get uploaded again. Joints write into small
  // dynamic batches and share the static geometry and lighting.
  function pose(parent,x,y,z,yaw=0,pitch=0,roll=0,k=1){
    obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.setScalar(k);
    obj.updateMatrix();
    if(parent)this.matrix.multiplyMatrices(parent.matrix,obj.matrix);
    else this.matrix.copy(obj.matrix);
  }
  function joint(parent,x=0,y=0,z=0,yaw=0,k=1,live=false){
    const node={matrix:new T.Matrix4(),live};
    node.set=pose.bind(node,parent);node.set(x,y,z,yaw,0,0,k);
    return node;
  }
  function stamp(parent,kind,color,lit){
    const key=kind+(lit?'*':'')+(parent.live?'!':'');
    let list=batches.get(key);
    if(!list)batches.set(key,list={kind,lit,live:parent.live,entries:[]});
    const local=obj.matrix.clone();
    if(!parent.live)local.premultiply(parent.matrix);
    list.entries.push({local,parent,color});
  }
  function part(p,kind,c,x,y,z,w,h,d,tilt=0,yaw=0,roll=0,lit=false){
    obj.position.set(x,y,z);obj.rotation.set(tilt,yaw,roll,'YXZ');
    obj.scale.set(w,h,d);obj.updateMatrix();stamp(p,kind,c,lit);
  }
  function beam(p,c,x,y,z,a,b,d,r,lit=false){
    v.set(a-x,b-y,d-z);
    obj.position.set((x+a)*.5,(y+b)*.5,(z+d)*.5);
    obj.scale.set(r,v.length()+.006,r);obj.quaternion.setFromUnitVectors(up,v.normalize());
    obj.updateMatrix();stamp(p,'tube',c,lit);
  }
  const box=(p,...a)=>part(p,'box',...a);
  const oval=(p,...a)=>part(p,'oval',...a);
  const bud=(p,...a)=>part(p,'bud',...a);
  const tube=(p,c,x,y,z,r,h,lit=false)=>part(p,'tube',c,x,y,z,r,h,r,0,0,0,lit);
  const contact=(p,x,z,w,d,y=.016)=>part(p,'disk',0x090829,x,y,z,w,d,1,-PI/2);
  const base=joint(null),sides=[-1,1];

  function bench(p,width,back=.9){
    for(const s of sides){
      const x=s*(width*.5-.115);
      contact(p,x,0,.32,.385);
      box(p,shadow,x,.058,0,.154,.092,.426);
      box(p,0x79707a,x,.228,0,.121,.295,.337);
      box(p,gold,x,.325,0,.129,.021,.358);
      box(p,ink,x,.364,0,.148,.056,.409);
      beam(p,bronze,x,.369,-.16,x,back,-.232,.034);
      for(const z of [-.134,0,.134])tube(p,gold,x,.437,z,.013,.006);
    }
    for(let i=-1;i<=1;i++){
      box(p,i?cedar:0xcd7950,0,.411,i*.134,width,.051,.125);
      box(p,bronze,0,.424,i*.134+.061,width,.015,.007);
    }
    for(let i=0;i<3;i++){
      const y=back-.232+i*.099;
      box(p,i===1?0x984727:cedar,0,y,-.14-y*.066,width,.089,.044,-.12);
      for(const s of sides)oval(p,gold,s*(width*.5-.115),y,-.116-y*.066,.013,.013,.008);
    }
    box(p,gold,0,back+.004,-.14-back*.066,width,.013,.054);
  }
  function table(p,main){
    const r=main ? .76 : .488;
    contact(p,0,0,r*1.42,r*1.39);
    for(const s of sides){
      const x=s*r*.67;
      box(p,shadow,x,.068,0,.208,.112,r*1.45);
      box(p,0x746777,x,.361,0,.17,.5,r*.74);
      box(p,bronze,x,.565,0,.24,.077,r*1.24);
      box(p,gold,x,.613,0,.258,.021,r*1.32);
      beam(p,timber,x,.237,0,x,.62,r*.72,.038);
      beam(p,timber,x,.237,0,x,.62,-r*.72,.038);
    }
    box(p,ink,0,.658,0,2*r-.04,.066,2*r-.04);
    box(p,gold,0,.699,0,2*r-.01,.021,2*r-.01);
    for(let i=-5;i<=5;i++){
      const tint=[0x91452a,0xa75531,0x9c4932,0x8c402e][(i+5)%4];
      box(p,tint,0,.735,i*r*2/11,r*2,.06,r*2/11-.002);
    }
    if(!main)return;
    box(p,shadow,0,.765,0,1.246,.004,1.246);
    for(let i=0;i<4;i++){
      const edge=joint(p,0,0,0,i*PI/2);
      for(const z of [.623,.64,.735])box(edge,gold,0,.766,z,z*2,.003,.006);
      for(let j=-8;j<=8;j++){
        const x=j*.075;
        box(edge,j%2?bronze:gold,x,.767,.687,.047,.004,.047,0,PI/4);
        box(edge,j%2?0xee9e52:coat,x,.77,.687,.028,.003,.028,0,PI/4);
      }
      box(edge,ink,.686,.767,.686,.088,.004,.088,0,PI/4);
      box(edge,gold,.686,.771,.686,.064,.004,.064,0,PI/4);
      box(edge,coat,.686,.775,.686,.04,.004,.04,0,PI/4);
    }
  }
  function lantern(p,x,y,z,k=1){
    const h=joint(p,x,y,z,0,k);
    tube(h,ink,0,.036,0,.135,.072);
    tube(h,gold,0,.087,0,.113,.034);
    tube(h,0xffad46,0,.221,0,.107,.257,true);
    tube(h,0xffedab,0,.216,0,.109,.174,true);
    for(let i=0;i<6;i++) {
      const a=tau*i/6;
      tube(h,bronze,.108*cos(a),.217,.108*sin(a),.009,.27);
    }
    tube(h,gold,0,.352,0,.139,.019);
    part(h,'cone',0x26324c,0,.409,0,.184,.11,.184);
    oval(h,gold,0,.478,0,.033,.04,.033);
    part(h,'halo',0xff9b32,0,.257,.126,.337,.342,1,-.44);
  }

  // A travelling piece and the placing hand use the same cubic path.
  function piece(p,x,z,dark){
    const c=dark?id==='checkers'?0xc93928:ink:cream;
    if(id==='chess'){
      tube(p,c,x,.812,z,.042,.018);
      part(p,'cone',c,x,.854,z,.033,.075,.033);
      oval(p,c,x,.891,z,.026,.026,.026);
      tube(p,gold,x,.866,z,.026,.008);
    }else oval(p,c,x,.819,z,.047,.019,.047);
  }
  function sideBoard(p){
    const brown=id==='gomoku'||id==='go';
    box(p,bronze,0,.781,0,.877,.032,.877);
    box(p,brown?0xffc06b:id==='reversi'?0x348665:cream,0,.798,0,.824,.006,.824);
    for(let i=0;i<8;i++){
      if(brown||id==='reversi'){
        const line=(i-(brown?3.5:3))*.1;
        box(p,ink,line,.802,0,.004,.002,.805);
        box(p,ink,0,.802,line,.805,.002,.004);
      }else for(let j=0;j<8;j++)if((i+j)%2)box(p,coat,(i-3.5)*.1,.802,(j-3.5)*.1,.1,.002,.1);
    }
    const positions=id==='checkers'?[[.25,.35],[.05,.35],[-.15,.35],[-.35,.35],[-.25,.25],[.35,.25],[.25,.15]]:
      [[-.35,.35],[-.15,.35],[.25,.35],[-.25,.25],[.35,.15],[-.15,.05],[.25,-.05]];
    for(const s of sides)for(const [x,z] of positions){
      piece(p,x*s,z*s,s>0);
    }
  }
  function character(parent,variant,main,start) {
    const [color,face,trim]=main?[coat,fur,mask]:[
      [0x30558b,0xffc993,0xb84d36],[0xcf5261,0xb3daea,0x315681],
      [0x487260,0xf0d6b4,0x73517f],[0x7b4176,0xe5a980,0x924227]
    ][variant%4];
    const robot=main?id==='chess':variant===1;
    const longEar=main?(id==='go'||id==='gomoku'):variant===2;
    const head=joint(parent,0,0,0,0,1,true);
    const eyes=joint(head,0,0,0,0,1,true);
    const elbow=joint(parent,0,0,0,0,1,true);
    const hand=joint(parent,0,0,0,0,1,true);
    const chip=main?null:joint(parent,0,0,0,0,1,true);
    // Short boots, folded trousers, coat lining and a knotted cravat.
    for(const s of sides){
      oval(parent,ink,s*.111,.505,.137,.094,.091,.203);
      beam(parent,ink,s*.11,.478,.267,s*.119,.118,.28,.078);
      oval(parent,0x402735,s*.12,.09,.318,.092,.081,.146);
      oval(parent,bronze,s*.12,.052,.318,.094,.038,.149);
      tube(parent,gold,s*.118,.162,.278,.08,.016);
      beam(parent,color,s*.169,.899,.024,s*.236,.801,.16,.081);
      oval(parent,color,s*.202,.857,.082,.088,.107,.095);
    }
    oval(parent,color,0,.739,0,.244,.307,.177);
    oval(parent,cream,0,.826,.119,.14,.171,.08);
    for(const s of sides)box(parent,trim,s*.106,.853,.178,.071,.214,.021,-.28,0,-s*.44);
    for(let i=0;i<2;i++)oval(parent,gold,0,.824+i*.043,.203,.012,.012,.008);
    oval(parent,trim,0,.973,.023,.214,.057,.18);
    oval(parent,gold,0,.961,.2,.044,.043,.019);
    oval(parent,color,0,.961,.214,.027,.026,.011);
    // The resting paw stays outside the playable board.
    beam(parent,color,-.232,.818,.157,-.279,.838,.314,.067);
    beam(parent,gold,-.268,.834,.282,-.273,.836,.301,.069);
    oval(parent,face,-.282,.826,.337,.066,.051,.059);
    for(let j=-1;j<=1;j++)oval(parent,cream,-.279+j*.031,.813,.376,.02,.025,.026);
    // The free arm has a turning sleeve and a separate articulated paw.
    part(elbow,'tube',color,0,0,.5,.061,1,.062,PI/2);
    part(elbow,'tube',gold,0,0,.89,.063,.087,.065,PI/2);
    oval(hand,face,0,0,0,.064,.054,.067);
    for(let j=-1;j<=1;j++)oval(hand,cream,j*.03,-.015,.046,.02,.025,.026);
    if(chip)piece(chip,0,0,variant%2!==0);

    oval(head,face,0,.003,0,.216,.19,.19);
    if(robot){
      oval(head,ink,0,-.002,.093,.19,.132,.139);
      oval(head,trim,0,.009,-.087,.231,.176,.119);
      for(const s of sides){
        oval(head,bronze,s*.203,0,0,.038,.091,.089);
        oval(head,gold,s*.228,0,0,.022,.06,.057);
        oval(head,0x8efbf1,s*.241,0,0,.016,.032,.036,0,0,0,true);
      }
      for(let i=-2;i<=2;i++)box(head,0x84ffe1,i*.018,-.06+.002*i*i,.218,.014,.013,.009,0,0,0,true);
      if(main){
        tube(head,gold,0,.163,-.022,.105,.042);
        for(let j=0;j<6;j++){
          const x=.081*sin(tau*j/6),z=.081*cos(tau*j/6)-.022;
          part(head,'cone',gold,x,.204,z,.052,.068,.052);
          oval(head,j?gold:0x80ffe5,x,.242,z,.014,.015,.014);
        }
      }
    }else{
      for(const s of sides){
        if(longEar){
          part(head,'cone',trim,s*.154,.173,-.029,.09,.206,.083,0,0,-s*.27);
          part(head,'cone',0xffb593,s*.154,.169,.004,.053,.133,.052,0,0,-s*.27);
        }else{
          oval(head,trim,s*.153,.132,-.044,.083,.082,.059);
          oval(head,0xef9f8b,s*.155,.134,-.002,.052,.052,.031);
        }
        oval(head,trim,s*.081,.022,.15,.081,.067,.042,.11,s*.2,-s*.23);
        oval(head,cream,s*.038,-.056,.181,.065,.055,.044);
        oval(head,0xfb9879,s*.143,-.047,.135,.033,.015,.009,0,s*.58);
        oval(head,cream,s*.086,.09,.142,.04,.013,.015,0,s*.21,-s*.19);
      }
      oval(head,ink,0,-.028,.227,.028,.018,.014);
      oval(head,0xffba9b,0,-.024,.241,.011,.004,.004,0,0,0,true);
      for(const s of sides)box(head,0x512239,s*.017,-.073,.225,.042,.007,.006,0,0,s*.32);
      if(main){
        for(let j=0;j<5;j++){
          const a=j*tau/5;
          oval(head,flower,.145+.033*cos(a),.117+.033*sin(a),.09,.024,.026,.014);
        }
        oval(head,gold,.145,.117,.106,.019,.019,.013);
      }
    }
    for(const s of sides){
      const z=robot?.22:.19;
      oval(eyes,robot?0x61fff0:ink,s*.076,0,z,.031,.044,.018,0,s*.21,0,robot);
      oval(eyes,0xffffff,s*.076-.008,.015,z+.015,.011,.012,.006,0,0,0,true);
      if(main&&!robot)oval(eyes,0xffffff,s*.076+.011,-.01,z+.016,.005,.005,.003,0,0,0,true);
    }
    moves.push(t=>{
      const a=t+start,b=.5+.5*sin(a*.92);
      const phase=(a%8+8)%8;
      const progress=smooth((phase-.66)/.72)-smooth((phase-4.66)/.72);
      const active=phase%4;
      const reach=smooth(active/.49)*(1-smooth((active-1.47)/.62));
      const lift=sin(PI*smooth((active-.66)/.72));
      const x=main?.262+.02*cos(a*1.3):.219+reach*(.15-progress*.1-.219);
      const z=main?.329+.009*sin(a*1.6):.335+reach*(.49+progress*.1-.335);
      const y=main?.829+.006*b:.83+reach*.058+lift*.104;
      const dx=x-.236,dy=y-.805,dz=z-.164;
      elbow.set(.236,.805,.164,Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)));
      elbow.matrix.scale(v.set(1,1,Math.hypot(dx,dy,dz)));
      hand.set(x,y,z,.13*sin(a),.07+.04*cos(a));
      if(chip)chip.set(.15-progress*.1,lift*.104,.49+progress*.1);
      const glance=main?smooth((b-.62)*3):1-reach;
      head.set(.01*sin(a),1.155+.008*sin(a*2.14),.051+.019*reach,.19*sin(.83*a),
        .255-.20*glance+.034*cos(a*2.4),.065*cos(a*.91));
      eyes.set(0,.023,0);
      eyes.matrix.scale(v.set(1,1-.94*max(0,1-abs((a%3.47)-1.23)/.116),1));
    });
  }

  // A tiled walk and two narrow reflecting pools run along the planted edge.
  const path=[0x625466,0x78483f,0x3c5959,0x544566,0x3b5773][index]||0x514566;
  box(base,shadow,0,-.033,-2.05,8.88,.078,7.28);
  for(let i=-6;i<=6;i++)for(let j=0;j<11;j++){
    const tint=new T.Color(path).multiplyScalar(.79+.26*rand());
    box(base,tint,i*.68,.007,-5.336+j*.66,.672,.009,.652);
  }
  for(const s of sides){
    box(base,gold,s*.901,.013,-1.967,.022,.002,6.93);
    box(base,bronze,s*.95,.013,-1.967,.057,.002,6.93);
    for(let i=0;i<29;i++)box(base,cream,s*.951,.015,1.37-i*.236,.034,.002,.034,0,PI/4);
    const middle=joint(base,0,0,s*1.03,s<0?0:PI);
    bench(middle,1.337,s<0?.94:.838);
    if(s<0)character(middle,0,true,1.8+index*.33);

    const lane=joint(base,s*1.719,0,-1.731,s*1.523,.718);
    table(lane,false);sideBoard(lane);
    for(const q of sides){
      const chair=joint(lane,0,0,q*.74,q<0?0:PI);
      bench(chair,.848);
      character(chair,(s<0?0:2)+(q<0?0:1),false,(s<0?.07:1.85)+(q<0?0:2)+index*.68);
    }
  }
  table(base,true);

  function blossoms(x,z,y,k,count){
    for(let i=0;i<count;i++){
      const a=rand()*tau,f=k*Math.sqrt(rand());
      const xx=x+cos(a)*f,zz=z+sin(a)*f,yy=y+.082+rand()*.123;
      bud(base,i%2?0x235642:0x366249,xx,yy-.063,zz,.092,.137,.072,.3,a,.56);
      if(i%2===0){
        bud(base,i%4?flower:cream,xx,yy+.052,zz,.054,.041,.053);
        bud(base,light,xx,yy+.081,zz,.027,.019,.027);
      }
    }
  }
  function tree(x,z,k,form){
    const p=joint(base,x,0,z,0,k);
    contact(p,0,0,.623,.561);
    tube(p,shadow,0,.113,0,.434,.207);
    tube(p,bronze,0,.225,0,.451,.042);
    tube(p,0x21483a,0,.263,0,.411,.044);
    beam(p,timber,0,.227,0,.022,1.32,0,.084);
    if(form){
      for(const [h,r] of [[.76,.42],[1.36,.336],[1.879,.274]]){
        bud(p,deep,0,h,0,r*1.09,r*1.09,r*1.09);
        for(let i=0;i<21;i++){
          const a=i*2.4, y=(i/21-.49)*1.73,u=Math.sqrt(1-y*y)*r;
          bud(p,i%4?deep:leaf,u*sin(a),h+y*r,u*cos(a),.12,.117,.118,0,a);
        }
        tube(p,gold,0,h-r,0,.125,.062);
      }
      return;
    }
    for(let j=0;j<5;j++){
      const angle=j*2.4,x=.408*cos(angle),z=.399*sin(angle),y=1.48+j*.166;
      beam(p,timber,.014,.837+j*.099,0,x*.56,y-.365,z*.58,.054);
      beam(p,timber,x*.56,y-.365,z*.58,x,y,z,.041);
      for(let i=0;i<12;i++){
        const a=i*2.4,r=.29*rand(),xx=x+sin(a)*r,zz=z+cos(a)*r;
        const yy=y+.18*rand();
        bud(p,i%4?leaf:deep,xx,yy,zz,.256,.167,.247,.12,a,.17);
        bud(p,i%3?leaf:flower,xx,yy+.08,zz,.174,.144,.185);
        if(id==='gomoku'&&i%3===0){
          for(let n=0;n<5;n++)bud(p,n>2?flower:leaf,xx,yy-n*.103,zz,.12-n*.015,.147,.113-n*.015);
        }
      }
    }
  }
  function koi(x,z,n){
    const fish=joint(base,0,0,0,0,1,true);
    const c=n%2?cream:0xff843e;
    oval(fish,c,0,0,0,.053,.015,.118);
    oval(fish,n%2?0xff672a:cream,0,.009,.043,.049,.012,.043);
    for(const s of sides){
      bud(fish,c,s*.025,0,-.117,.034,.013,.069,0,-s*.49);
      bud(fish,cream,s*.046,0,.009,.023,.011,.049,0,-s*.81);
      bud(fish,ink,s*.031,.012,.079,.007,.008,.009);
    }
    moves.push(t=>{
      const a=.975*t+n*1.2;
      fish.set(x+.201*sin(a),.182+.003*sin(3*a),z+.394*cos(a),Math.atan2(.201*cos(a),-.394*sin(a))+.15*sin(7*a));
    });
  }
  for(const s of sides){
    const x=s*1.51;
    box(base,0x38354a,x,.074,.33,1.025,.122,2.03);
    box(base,gold,x,.139,.33,1.015,.016,2.023);
    box(base,0x203c42,x,.152,.33,.982,.024,1.974);
    if(id==='reversi'){
      box(base,0x228db6,x,.167,.33,.904,.015,1.91);
      for(let i=0;i<4;i++)koi(x,s<0?.024:.217,i+(s>0?4:0));
      for(let i=0;i<19;i++){
        const px=x+rand()*.7-.35,pz=i<8?(-.59+.14*rand()):(.79+.4*rand());
        const w=.05+rand()*.053;
        tube(base,i%2?0x218887:0x47b58e,px,.182,pz,w,.013);
        if(i%3===1)bud(base,cream,px,.205,pz,.031,.034,.035);
      }
      for(let i=0;i<36;i++) {
        const xx=x-.384+rand()*.764,zz=-.552+rand()*1.726;
        box(base,0x6fddfc,xx,.176,zz,.016+.083*rand(),.002,.004,0,.17,0,true);
      }
    }else{
      for(let i=0;i<4;i++)blossoms(x,-.361+i*.43,.194,.376,24);
    }
    // Warm lamps sit below eye level so the players at the next board stay visible.
    contact(base,s*1.128,-.534,.323,.308,.19);
    tube(base,ink,s*1.128,.268,-.534,.139,.394);
    tube(base,gold,s*1.128,.45,-.534,.148,.04);
    lantern(base,s*1.128,.466,-.534,.932);
    tree(s*2.992,-1.089,.944,id==='chess');
    tree(s*3.208,-3.88,1.203,id==='chess');
    tree(s*1.75,-4.308,.868,id==='chess');
    for(let i=0;i<5;i++){
      const x=s*(2.90+rand()*.868),z=.93-i*1.37;
      contact(base,x,z,.618,.639);
      blossoms(x,z,.038,.44,17);
    }
    for(let j=0;j<3;j++){
      const x=s*(1.256+j*.382),z=-3.047-j*.321;
      contact(base,x,z,.385,.408);
      tube(base,ink,x,.376+j*.03,z,.172,.723+j*.06);
      tube(base,gold,x,.688+j*.062,z,.176,.047);
      lantern(base,x,.748+j*.061,z,1.08);
    }
    for(let j=0;j<3;j++)blossoms(s*(.57+j*.48),-2.67,.045,.315,16);
  }
  // The entry arch frames the island from the promenade.
  const gate=joint(base,0,0,-4.31);
  if(id==='go'||id==='reversi'){
    for(let i=0;i<3;i++){
      const r=1.305-i*.086;
      part(gate,'rail',i===1?coat:gold,0,1.213,0,r,r,i===1?1.72:.68);
    }
    part(gate,'rail',flower,0,1.213,.056,1.208,1.208,.117,0,0,0,true);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      oval(gate,cream,1.218*cos(a),1.213+1.218*sin(a),.119,.036,.036,.027,0,0,0,true);
    }
  }else{
    for(const s of sides){
      tube(gate,timber,s*1.353,1.23,0,.094,2.442);
      for(const y of [.192,1.926,2.314])tube(gate,gold,s*1.353,y,0,.108,.09);
      beam(gate,timber,s*1.34,1.593,0,s*.72,2.281,0,.051);
      for(const z of [-.2,.2])beam(gate,bronze,s*1.353,2.221,0,s*1.612,2.512,z,.043);
    }
    box(gate,coat,0,2.32,0,3.392,.189,.357);
    box(gate,gold,0,2.4,0,3.461,.031,.382);
    for(let i=-6;i<=6;i++){
      box(gate,timber,i*.244,2.493,0,.125,.114,.779);
      box(gate,gold,i*.244,2.493,.399,.132,.122,.022);
      if(id==='gomoku')for(let k=0;k<6;k++){
        bud(gate,k>3?flower:leaf,i*.241,2.38-k*(.07+.04*sin(4*i)),.31,.099-k*.013,.123,.104-k*.013);
      }
    }
  }
  for(let i=-8;i<=8;i++){
    const x=i*.403, y=2.397+.0095*i*i;
    if(i<8)beam(base,bronze,x,y,-3.31,x+.403,2.397+.0095*(i+1)*(i+1),-3.31,.013);
    tube(base,bronze,x,y-.077,-3.31,.01,.159);
    oval(base,i%4?light:flower,x,y-.177,-3.31,.047,.057,.047,0,0,0,true);
  }
  for(let i=0;i<36;i++){
    const mote=joint(base,0,0,0,0,1,true),a=rand()*tau;
    const x=(i%2?1:-1)*(1.164+rand()*2.295),z=-3.975+rand()*4.89;
    const particle=i%3===0;
    part(mote,'bud',particle?light:flower,0,0,0,.019,.013,.037,0,a,0,particle);
    moves.push(t=>{
      const h=(t*.31+i*.712)%2.55;
      mote.set(x+.16*sin(a+t),particle?.9+.42*sin(a+1.27*t):2.578-h,z+.153*cos(a+t),a+t,t*.67,t*1.37,
        particle?.54+.34*cos(a+2.1*t):min(1,h*3,(2.55-h)*4));
    });
  }

  for(const {kind,lit,live,entries} of batches.values()){
    const material=kind==='disk'?shade:kind==='halo'?halo:lit?glow:matte;
    const mesh=new T.InstancedMesh(geometries[kind],material,entries.length);
    mesh.name='Park '+id+' '+kind;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.3,-2.05),6.1);
    for(let i=0;i<entries.length;i++){
      const e=entries[i];
      mesh.setColorAt(i,paint.set(e.color));
      if(!live)mesh.setMatrixAt(i,e.local);
    }
    if(live){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      updates.push({mesh,entries});
    }
    group.add(mesh);
  }
  function tick(t){
    if(!group.visible)return;
    for(let i=0;i<moves.length;i++)moves[i](t);
    for(let i=0;i<updates.length;i++){
      const {mesh,entries}=updates[i];
      for(let j=0;j<entries.length;j++){
        const e=entries[j];
        mesh.setMatrixAt(j,world.multiplyMatrices(e.parent.matrix,e.local));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);
  return tick;
}
