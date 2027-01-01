import * as T from 'three';

// Each solar cell is one grid unit. Physics runs in fixed point so the two
// clients resolve panel edges and simultaneous claims on exactly the same tick.
const U=1024,EDGE=4200,PERIOD=540,DURATION=2700,RECHARGE=240,LOCK=75;
const CYAN=0x42f5db,CORAL=0xff557f,TEAM=[CYAN,CORAL];
const slot=(x,y)=>(y+4)*9+x+4;
const X=i=>i%9-4,Y=i=>Math.floor(i/9)-4;
const pads=Array.from({length:81},(_,i)=>i).filter(i=>Math.abs(X(i))+Math.abs(Y(i))<8);
const sectors=[[[-3,-2],[0,0],[3,2]],[[-3,3],[0,0],[3,-3]],[[-3,0],[0,0],[3,0]],
  [[-1,-3],[0,0],[1,3]],[[-2,-2],[0,0],[2,2]]].map(row=>row.map(([x,y])=>slot(x,y)));
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const cell=p=>slot(Math.round(p.x/U),Math.round(p.y/U));
const near=(i,j)=>Math.abs(X(i)-X(j))<=1&&Math.abs(Y(i)-Y(j))<=1;
const craft=side=>({x:side*3*U,y:0,vx:0,vy:0,hx:-side,hy:0,burst:-RECHARGE,origin:0});
export function initial(seed,duel){
  const pilots=[craft(-1),craft(1)],owner=Array(81).fill(-1);
  pilots.forEach((p,i)=>{owner[cell(p)]=i;});
  return {seed:seed>>>0,duel:!!duel,t:0,over:false,left:DURATION/60,winner:null,event:'',
    score:[0,0],energy:[1,1],pilots,owner,lock:Array(81).fill(0),changed:Array(81).fill(-90),
    relays:sectors[seed%sectors.length].slice(),bot:{x:0,y:0,a:false,decide:1}};
}
function random(s){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return s.seed/4294967296;
}
// Score several routes rather than racing directly behind the player. The
// rival sees the same frame as a human and commits to each turn briefly.
function rival(s){
  const p=s.pilots[1],b=s.bot;
  if(s.t>=b.decide){
    b.decide=s.t+18+Math.floor(12*random(s));
    const x=p.x/U,y=p.y/U,here=cell(p);
    let best=-Infinity,target=here,gain=0;
    for(const j of pads){
      if(s.lock[j]>s.t||s.owner[j]===1)continue;
      const relay=s.relays.includes(j),enemy=s.owner[j]===0;
      if(near(here,j))gain+=(relay?4:1)+(enemy?1:0);
      const dx=X(j)-x,dy=Y(j)-y,distance=Math.abs(dx)+Math.abs(dy);
      const ahead=(Math.sign(dx)*b.x+Math.sign(dy)*b.y)*.47;
      const value=(relay?3.24:0)+(enemy ? .95 : 0)+ahead+random(s)*1.95-distance;
      if(value>best){best=value;target=j;}
    }
    const steer=v=>Math.abs(v)<.36?0:Math.sign(v);
    b.x=steer(X(target)-x);b.y=steer(Y(target)-y);
    b.a=gain>=6||gain>0&&s.t>DURATION-48;
  }
  return b;
}
function move(p,input){
  const x=clamp(Math.sign(input?.x||0),-1,1),y=clamp(Math.sign(input?.y||0),-1,1);
  if(x||y){p.hx=x;p.hy=y;}
  const speed=x&&y?70:99;
  p.vx=Math.round((p.vx*2+speed*x)/3);
  p.vy=Math.round((p.vy*2+speed*y)/3);
  if(!x&&Math.abs(p.vx)<2)p.vx=0;
  if(!y&&Math.abs(p.vy)<2)p.vy=0;
  const nx=clamp(p.x+p.vx,-EDGE,EDGE),ny=clamp(p.y+p.vy,-EDGE,EDGE);
  // Slide along clipped corners. Diagonal approaches remain on a real panel.
  if(Math.abs(nx)>=3584&&Math.abs(ny)>=3584){
    if(Math.abs(p.x)>Math.abs(p.y)){p.x=nx;p.y=3583*Math.sign(ny);p.vy=0;}
    else{p.y=ny;p.x=3583*Math.sign(nx);p.vx=0;}
  }else{p.x=nx;p.y=ny;}
}
export function step(s,inputs){
  if(s.over)return;
  s.event='';s.t++;
  const t=s.t,second=t%60===0;
  const bot=s.duel?inputs?.[1]:rival(s);
  for(let i=0;i<2;i++){
    const p=s.pilots[i],key=i?bot:inputs?.[0];
    move(p,key);
    if(key?.a&&t-p.burst>=RECHARGE){p.origin=cell(p);p.burst=t;s.event='boost';}
    s.energy[i]=Math.min(1,(t-p.burst)/RECHARGE);
  }
  const [a,b]=s.pilots,ia=cell(a),ib=cell(b);
  for(const j of pads){
    if(t>=s.lock[j]){
      const pa=a.burst===t&&near(a.origin,j),pb=b.burst===t&&near(b.origin,j);
      // A burst outranks a flyover. Equal opposing claims leave a neutral tile.
      const c=pa||pb?(pa?1:0)-(pb?1:0):(j===ia?1:0)-(j===ib?1:0);
      if(pa!==pb)s.lock[j]=t+LOCK;
      if(pa||pb||j===ia||j===ib){
        const side=c===0?-1:c===1?0:1;
        if(side!==s.owner[j]){
          s.owner[j]=side;s.changed[j]=t;
          if(!s.event&&side!==-1&&s.relays.includes(j))s.event='pickup';
        }
      }
    }
    if(second&&s.owner[j]!==-1)s.score[s.owner[j]]+=s.relays.includes(j)?5:1;
  }
  s.left=(DURATION-t)/60;
  if(t===DURATION){
    s.over=true;s.winner=s.score[0]===s.score[1]?-1:s.score[0]>s.score[1]?0:1;
    s.event='finish';
  }else if(t%PERIOD===0){
    const previous=sectors.findIndex(row=>row[0]===s.relays[0]);
    s.relays=sectors[(previous+1+Math.floor(random(s)*(sectors.length-1)))%sectors.length].slice();
    s.event='score';
  }
}

// The array uses two finishes. Meshes with fixed positions share a single
// indexed buffer per finish. Interactive components use instance colours.
function workshop(){
  const metal=new T.MeshStandardMaterial({metalness:.49,roughness:.32,vertexColors:true});
  const lamp=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true});
  const sources=new Map(),matrices=new Map(),temp=new T.Object3D(),col=new T.Color();
  const normal=new T.Matrix3(),v=new T.Vector3();
  function shape(key,build){
    if(!sources.has(key))sources.set(key,build());
    return sources.get(key);
  }
  function put(group,g,x,y,z,w,h,d,c,lit,ry=0,rz=0,rx=0){
    if(!matrices.has(group))matrices.set(group,[null,null]);
    const i=lit?1:0,banks=matrices.get(group);
    const {p,n,rgb,ix}=banks[i]??={p:[],n:[],rgb:[],ix:[]};
    const offset=p.length/3;
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,'YXZ');temp.scale.set(w,h,d);
    temp.updateMatrix();normal.getNormalMatrix(temp.matrix);col.set(c);
    const pos=g.attributes.position,norm=g.attributes.normal;
    for(let j=0;j<pos.count;j++){
      v.fromBufferAttribute(pos,j).applyMatrix4(temp.matrix);
      p.push(v.x,v.y,v.z);v.fromBufferAttribute(norm,j).applyNormalMatrix(normal);
      n.push(v.x,v.y,v.z);rgb.push(col.r,col.g,col.b);
    }
    const index=g.index;
    for(let j=0;j<(index?index.count:pos.count);j++)ix.push(offset+(index?index.getX(j):j));
  }
  function kit(group){
    return {
      box:(x,y,z,w,h,d,c,lit=false,yaw=0,roll=0,pitch=0)=>put(group,
        shape('box',()=>new T.BoxGeometry()),x,y,z,w,h,d,c,lit,yaw,roll,pitch),
      drum:(x,y,z,r,h,c,lit=false,sides=12,taper=1)=>put(group,
        shape('drum'+sides+':'+taper,()=>new T.CylinderGeometry(taper,1,1,sides)),x,y,z,r,h,r,c,lit),
      ring:(x,y,z,r,t,c,lit=false,rx=Math.PI/2,rz=0)=>put(group,
        shape('ring'+t,()=>new T.TorusGeometry(1,t,5,28)),x,y,z,r,r,r,c,lit,0,rz,rx),
      gem:(x,y,z,r,h,c,lit=false)=>put(group,
        shape('prism',()=>new T.OctahedronGeometry()),x,y,z,r,h,r,c,lit),
      oval:(x,y,z,w,h,d,c,lit=false)=>put(group,
        shape('orb',()=>new T.SphereGeometry(1,14,8)),x,y,z,w,h,d,c,lit),
      slab:(verts,y,h,c,lit=false)=>{
        const outline=new T.Shape(verts.map(([x,z])=>new T.Vector2(x,-z)));
        const geo=new T.ExtrudeGeometry(outline,{bevelEnabled:false,depth:h}).rotateX(-Math.PI/2);
        put(group,geo,0,y,0,1,1,1,c,lit);
        geo.dispose();
      }
    };
  }
  function finish(){
    for(const [node,banks] of matrices){
      banks.forEach((bank,i)=>{
        if(!bank)return;
        const geo=new T.BufferGeometry();
        for(const [key,val] of [['position',bank.p],['normal',bank.n],['color',bank.rgb]])
          geo.setAttribute(key,new T.Float32BufferAttribute(val,3));
        geo.setIndex(bank.ix);
        node.add(new T.Mesh(geo,i?lamp:metal));
      });
    }
    for(const g of sources.values())g.dispose();
    sources.clear();matrices.clear();
  }
  return {kit,finish};
}
const PI=Math.PI,tau=PI*2;
const navy=0x132747,hull=0x152043,blue=0x364f7d,black=0x060e24,brass=0xaf603b,
  gold=0xffbc53,cream=0xffedb1,white=0xecffff,cyan=0x72efff;
const sides=[-1,1];
function arena(kit,parent){
  const {box,ring,slab,drum,gem}=kit(parent);
  const plate=(r,w,y,h,col,lit=false)=>slab([
    [-w,-r],[w,-r],[r,-w],[r,w],[w,r],[-w,r],[-r,w],[-r,-w]],y,h,col,lit);
  plate(4.84,3.48,-.847,.24,hull);
  plate(4.902,3.48,-.628,.066,cyan,true);
  plate(4.962,3.51,-.566,.362,blue);
  plate(5.021,3.49,-.207,.096,brass);
  plate(4.971,3.5,-.113,.041,gold);
  plate(4.907,3.489,-.077,.091,navy);
  plate(4.592,3.55,.012,.021,cream,true);
  plate(4.553,3.56,.031,.039,black);
  const turbines=[];
  for(let i=0;i<4;i++){
    const a=i*PI/2,sn=Math.sin(a),cs=Math.cos(a);
    function edge(x,y,r,w,h,d,c,lit=false){
      box(sn*r+cs*x,y,cs*r-sn*x,w,h,d,c,lit,a);
    }
    // The switchyard under each long side has lit glass insets and three
    // horizontal cable runs. Corner generators sit in the missing cells.
    edge(0,.054,4.763,6.973,.092,.277,black);
    edge(0,.112,4.877,6.854,.063,.061,gold);
    edge(0,-.398,4.974,6.789,.178,.08,black);
    for(let j=-3;j<=3;j++){
      const x=j*.978;
      edge(x,.116,4.729,.812,.042,.065,j===0?white:j%2?0x448fac:0x64cfec,true);
      edge(x,-.371,5.018,.864,.044,.025,cream,true);
      edge(x,-.451,5.018,.864,.029,.026,0x52a5c4,true);
      for(const side of sides){
        edge(x+.443*side,.119,4.754,.043,.066,.247,brass);
        edge(x+.443*side,-.343,5.032,.062,.409,.152,brass);
      }
    }
    for(const dir of sides){
      edge(dir*2.135,-.158,5.047,1.023,.48,.252,hull);
      edge(dir*2.135,.074,5.064,.897,.095,.259,steelTint(i));
      for(let j=-2;j<=2;j++)edge(dir*2.135+j*.138,.14,5.052,.084,.066,.218,brass);
      edge(dir*2.135,-.151,5.177,.728,.108,.031,cyan,true);
    }
    const x=4.028*(sn+cs),z=4.028*(cs-sn);
    drum(x,-.23,z,.687,.878,black,false,8);
    drum(x,.144,z,.677,.184,brass,false,8);
    drum(x,.244,z,.588,.049,cream,true,8);
    drum(x,.304,z,.567,.084,navy,false,8);
    ring(x,.355,z,.463,.079,gold);
    drum(x,.351,z,.398,.028,black);
    drum(x,.386,z,.165,.061,cyan,true);
    const rotor=new T.Group();parent.add(rotor);rotor.position.set(x,.381,z);
    const rot=kit(rotor);
    for(let j=0;j<7;j++){
      const phase=j*tau/7;
      rot.box(.282*Math.sin(phase),.005,.282*Math.cos(phase),.077,.052,.181,blue,false,phase+.47);
      rot.box(.28*Math.sin(phase),.039,.28*Math.cos(phase),.028,.017,.143,cyan,true,phase+.47);
    }
    gem(x,.483,z,.106,.149,cream,true);
    turbines.push(rotor);
  }
  return turbines;
}
function steelTint(i){return i%2?0x497994:0x445887;}

// Outboard solar wings tuck away when the available width is needed for play.
function arrays(kit,root){
  const bank=new T.Group();root.add(bank);
  const {box,drum,ring,slab,gem}=kit(bank);
  for(const dir of sides){
    const col=TEAM[dir===1?1:0];
    const plate=[[-.472,-2.931],[.203,-2.564],[.716,-1.83],[.716,1.83],[.203,2.564],[-.472,2.931]];
    slab(plate.map(([x,z])=>[(x+5.492)*dir,z]),-.51,.289,blue);
    slab(plate.map(([x,z])=>[(x*.916+5.492)*dir,z*.972]),-.221,.078,brass);
    slab(plate.map(([x,z])=>[(x*.86+5.492)*dir,z*.932]),-.143,.062,navy);
    box(5.277*dir,-.061,0,.075,.069,4.393,col,true);
    for(const sign of sides){
      for(let n=0;n<5;n++){
        box(5.624*dir,.001,sign*(.863+n*.227),.442,.135,.161,steelTint(n),false,0,0,sign*.26);
        box(5.624*dir,-.042,sign*(.937+n*.227),.4,.047,.089,col,true);
      }
      box(6.357*dir,-.332,sign*1.63,1.187,.171,.234,brass);
      box(6.357*dir,-.231,sign*1.63,1.175,.101,.074,cream,true);
      for(let i=0;i<3;i++){
        const z=sign*(.61+i*1.202);
        box(6.768*dir,-.367,z,1.18,.115,1.12,black);
        box(6.768*dir,-.285,z,1.132,.074,1.059,steelTint(i));
        for(let j=-1;j<=1;j++)
          box((6.768+j*.356)*dir,-.233,z,.314,.044,1.027,navy);
        for(let j=-2;j<=2;j++)
          box(6.768*dir,-.205,z+j*.198,1.09,.018,.028,0x5483a9,true);
        for(const k of sides)
          box((6.768+k*.55)*dir,-.195,z,.048,.033,1.145,brass);
      }
      box(6.768*dir,-.226,sign*3.613,1.195,.123,.057,gold);
    }
    drum(5.733*dir,.018,0,.548,.251,hull,false,8);
    drum(5.733*dir,.138,0,.439,.107,gold,false,8);
    ring(5.733*dir,.213,0,.34,.106,col,true);
    drum(5.733*dir,.224,0,.311,.105,black,false,8);
    gem(5.733*dir,.336,0,.24,.342,col,true);
  }
  return bank;
}
function reflection(geo){
  const pos=geo.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i),x=pos.getX(i);
    const tint=(.83-.69*z-.073*x)*(pos.getY(i)>.01?1:.45);
    colors.push(tint*.91,tint,tint*1.08);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}
function aureole(){
  const g=new T.RingGeometry(.003,1,30,9).rotateX(-PI/2);
  const p=g.attributes.position,rgb=[];
  for(let i=0;i<p.count;i++){
    const v=Math.pow(Math.max(0,1-Math.hypot(p.getX(i),p.getZ(i))),2.6);
    rgb.push(v,v,v);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return g;
}

function makeCraft(kit,parent,id){
  const group=new T.Group();parent.add(group);
  const {box,slab,ring,oval,drum}=kit(group),color=TEAM[id];
  const shell=id?0xa91b48:0x007977;
  // Both craft fly along local -Z. A twin-hull swept dart faces a compact
  // delta skimmer, with different light signatures even in monochrome.
  if(id===0){
    slab([[0,-.63],[.203,-.121],[.245,.331],[0,.46],[-.245,.331],[-.203,-.121]],0,.192,navy);
    slab([[0,-.63],[.16,-.131],[.146,.304],[-.146,.304],[-.16,-.131]],.19,.057,color,true);
    for(const dir of sides){
      const wing=[[.127,-.271],[.526,.292],[.539,.441],[.213,.365],[.127,.193]].map(([x,z])=>[dir*x,z]);
      slab(wing,.037,.147,shell);
      box(.342*dir,.195,.115,.138,.058,.619,color,true,.6*dir);
      box(.318*dir,.136,.35,.226,.145,.18,hull);
      box(.318*dir,.157,.446,.149,.087,.045,white,true);
      box(.092*dir,.376,-.168,.092,.046,.307,white,true,.699*dir);
    }
    oval(0,.237,.021,.183,.132,.299,black);
    oval(0,.318,.098,.127,.056,.116,0x23638a);
  }else{
    slab([[0,-.477],[.587,.049],[.46,.302],[0,.488],[-.46,.302],[-.587,.049]],0,.211,shell);
    for(const dir of sides){
      box(.266*dir,.221,-.178,.155,.067,.702,color,true,.83*dir);
      box(.315*dir,.226,.244,.083,.066,.501,color,true,-1.123*dir);
      box(.43*dir,.155,.236,.19,.14,.32,navy);
      box(.428*dir,.169,.401,.152,.087,.056,white,true);
    }
    drum(0,.251,0,.339,.11,hull,false,8,.805);
    ring(0,.313,0,.244,.096,color,true);
    oval(0,.287,0,.194,.099,.194,black);
    box(0,.397,0,.224,.045,.224,white,true,PI/4);
    box(0,.428,0,.11,.022,.11,color,true,PI/4);
  }
  return group;
}
// A clipped rectangle reads as an inset photovoltaic panel at map scale.
function bevel(width,cut,height){
  const h=width/2,e=h-cut;
  const path=new T.Shape([[-e,-h],[e,-h],[h,-e],[h,e],[e,h],[-e,h],[-h,e],[-h,-e]]
    .map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(path,{depth:height,bevelEnabled:false}).rotateX(-PI/2);
}
export function createView(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,6,-6,.1,100);
  const {kit,finish}=workshop(),root=new T.Group();
  scene.add(root,new T.HemisphereLight(0xb9d9ff,0x9a4761,2.12));
  for(const [color,x,y,z,power] of [[0xffdfb3,-6,9,4,3.18],[0x5dcfff,4,3,-7,3.75],[0xff785a,7,2,6,2.3]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  const wings=arrays(kit,root),turbines=arena(kit,root),temp=new T.Object3D(),tint=new T.Color();
  const colorLamp=new T.MeshBasicMaterial({toneMapped:false});
  const enamel=new T.MeshStandardMaterial({roughness:.26,metalness:.39});
  const sparks=new T.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:.63,blending:T.AdditiveBlending,depthWrite:false});
  function instances(shape,n,mat=colorLamp,moving=true){
    const mesh=new T.InstancedMesh(shape,mat,n);
    if(moving)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    root.add(mesh);return mesh;
  }
  function stamp(mesh,index,x,y,z,w,h,d,col,yaw=0){
    temp.position.set(x,y,z);temp.rotation.set(0,yaw,0);temp.scale.set(w,h,d);temp.updateMatrix();
    mesh.setMatrixAt(index,temp.matrix);
    mesh.setColorAt(index,tint.set(col));
  }
  function commit(...meshes){
    for(const mesh of meshes){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  }
  const base=instances(bevel(.973,.139,.089),pads.length,enamel,false);
  const rim=instances(bevel(.928,.118,.029),pads.length);
  const face=instances(reflection(bevel(.856,.11,.024)),pads.length,
    new T.MeshBasicMaterial({toneMapped:false,vertexColors:true}));
  const soft=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,transparent:true,depthWrite:false,opacity:.56});
  const pool=instances(aureole(),11,soft);
  const line=instances(new T.BoxGeometry(),pads.length*3);
  const lock=instances(new T.BoxGeometry(),pads.length*4);
  const trail=instances(new T.BoxGeometry(),20,sparks);
  const relays=[],pulses=[],pilots=[],shadows=[],outlines=[];
  const flat=(geo,mat)=>{
    const item=new T.Mesh(geo.rotateX(-PI/2),mat);root.add(item);return item;
  };
  const transparent=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,toneMapped:false});
  for(let i=0;i<pads.length;i++)stamp(base,i,X(pads[i]),.069,Y(pads[i]),1,1,1,0x255075);
  for(let i=0;i<3;i++){
    const relay=new T.Group();root.add(relay);
    const {box,ring,gem,drum}=kit(relay);
    drum(0,.005,0,.393,.062,black,false,6);
    drum(0,.045,0,.336,.039,0xffc13b,true,6);
    drum(0,.071,0,.27,.034,0x794321,false,6);
    ring(0,.101,0,.218,.082,cream,true);
    gem(0,.236,0,.208,.244,gold,true);
    gem(0,.349,0,.112,.167,cream,true);
    for(let j=0;j<6;j++){
      const angle=tau*j/6;
      box(.377*Math.sin(angle),.087,.377*Math.cos(angle),.123,.077,.078,cream,true,angle);
    }
    relays.push(relay);
  }
  for(let i=0;i<2;i++){
    pilots.push(makeCraft(kit,root,i));
    shadows.push(flat(new T.CircleGeometry(.546,24),transparent(0x020a18,.56)));
    outlines.push(flat(new T.RingGeometry(.569,.604,40),transparent(TEAM[i],.86)));
    const pulse=flat(new T.RingGeometry(.949,1,48),transparent(TEAM[i],.86));
    pulses.push(pulse);
  }
  const beacon=new T.Group();root.add(beacon);
  const indicator=kit(beacon);
  indicator.slab([[-.112,0],[.112,0],[0,.219]],0,.025,white,true);
  finish();
  const panelColor=[new T.Color(0x17acac),new T.Color(0xdb3565)];
  const dark=[new T.Color(0x163258),new T.Color(0x183960)];
  const grid=[new T.Color(0x2e5a7e),new T.Color(0x36c0b9),new T.Color(0xef5b79)];
  const neutralEdge=new T.Color(0x396281),lenses=TEAM.map(c=>new T.Color(c)),light=new T.Color(white);
  const hot=new T.Color(),surface=new T.Color();
  function resize(width,height){
    const w=Math.max(1,width),h=Math.max(1,height),portrait=w<h;
    const top=Math.min(71,h*.174),bottom=portrait?Math.min(153,h*.248):Math.min(55,h*.123);
    const tilt=portrait?1.145:.951;
    const units=Math.min(w/11.19,(h-top-bottom)/(10.74*Math.sin(tilt)+1.86*Math.cos(tilt)));
    wings.visible=w/units>15.17;
    const mid=(top-bottom)*.5/units;
    camera.left=-w*.5/units;camera.right=w*.5/units;
    camera.top=h*.5/units+mid;camera.bottom=-h*.5/units+mid;
    camera.position.set(0,22*Math.sin(tilt),22*Math.cos(tilt));camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function draw(s,local=0){
    const sec=s.t/60,beat=(s.t%60)/60;
    let locks=0;
    for(let k=0;k<pads.length;k++){
      const i=pads[k],x=X(i),z=Y(i),side=s.owner[i],held=side>=0;
      const pop=Math.max(0,1-(s.t-s.changed[i])/18);
      const blink=held&&beat<.22?(.22-beat)*.47:0;
      const y=.158+pop*.093;
      hot.copy(held?lenses[side]:neutralEdge).lerp(light,pop*.864);
      surface.copy(held?panelColor[side]:dark[i%2]).lerp(light,pop*.593+blink);
      stamp(rim,k,x,y,z,1,1,1,hot);
      stamp(face,k,x,y+.029,z,1,1,1,surface);
      for(let n=0;n<3;n++)stamp(line,k*3+n,x+(n-1)*.209,y+.054,z,
        .013,.006,.716,grid[side+1]);
      if(s.lock[i]>s.t){
        const d=(s.lock[i]-s.t)/LOCK;
        for(const sign of sides){
          stamp(lock,locks++,x+.303*sign,y+.068,z+.301*sign,.185,.035,.064+.04*d,white);
          stamp(lock,locks++,x+.364*sign,y+.068,z+.235*sign,.059,.035,.193,white);
        }
      }
    }
    lock.count=locks;commit(rim,face,line,lock);
    for(let i=0;i<3;i++){
      const cell=s.relays[i],r=relays[i];
      const warn=s.t%PERIOD>448&&s.t<DURATION-91;
      const a=s.pilots[0],b=s.pilots[1];
      const busy=Math.min(Math.hypot(a.x/U-X(cell),a.y/U-Y(cell)),
        Math.hypot(b.x/U-X(cell),b.y/U-Y(cell)))<.69;
      r.position.set(X(cell),.263+.025*Math.sin(sec*2.73+i),Y(cell));
      r.rotation.y=sec*.9+i;
      stamp(pool,i,X(cell),.337,Y(cell),1.069,1,1.069,0xffcd47);
      r.scale.setScalar(busy ? .34 : warn ? .855+.161*Math.sin(sec*18):1+.045*Math.cos(sec*3.6));
    }
    for(let i=0;i<4;i++){
      const rotor=turbines[i];rotor.rotation.y=(i%2?1:-1)*sec*1.72;
      stamp(pool,3+i,rotor.position.x,.574,rotor.position.z,.821,1,.821,0x35dfff);
    }
    let count=0;
    for(let i=0;i<2;i++){
      const p=s.pilots[i],craft=pilots[i],yaw=Math.atan2(-p.hx,-p.hy);
      const over=Math.abs(s.pilots[0].x-s.pilots[1].x)<636&&Math.abs(s.pilots[0].y-s.pilots[1].y)<636;
      const x=p.x/U+(over?(i ? .23 : -.23):0),z=p.y/U;
      const y=.511+.048*Math.sin(sec*3.412+i*PI);
      craft.position.set(x,y,z);craft.rotation.y=yaw;
      const radius=1.22+.084*Math.sin(sec*4);
      stamp(pool,7+i,x,.354,z,radius,1,radius,TEAM[i]);
      stamp(pool,9+i,0,.34,0,.001,1,.001,TEAM[i]);
      shadows[i].position.set(x+.048,.287,z+.037);outlines[i].position.set(x,.317,z);
      outlines[i].material.opacity=s.energy[i]===1 ? .83+.165*Math.sin(sec*5):.275;
      const age=(s.t-p.burst)/27,m=pulses[i];
      m.visible=age<1;
      if(m.visible){
        m.scale.setScalar(.48+1.363*(1-(1-age)**3));m.material.opacity=.98*(1-age);
        m.position.set(X(p.origin),.371,Y(p.origin));
        const wave=2.21*(1-age);
        stamp(pool,9+i,X(p.origin),.416,Y(p.origin),wave,1,wave,TEAM[i]);
      }
      if(p.vx||p.vy){
        for(let j=0;j<5;j++){
          const q=(1-j/5);
          for(const sign of sides){
            const lateral=sign*(i ? .411 : .299),rear=.492+j*.127;
            stamp(trail,count++,x+lateral*Math.cos(yaw)+rear*Math.sin(yaw),y+.14,
              z-lateral*Math.sin(yaw)+rear*Math.cos(yaw),.095*q,.079*q,.181,TEAM[i],yaw);
          }
        }
      }
      if(i===local)beacon.position.set(x,1.10+.058*Math.sin(sec*4.202),z-.672);
    }
    trail.count=count;commit(trail,pool);
  }
  resize(960,600);
  return {scene,camera,resize,draw};
}
