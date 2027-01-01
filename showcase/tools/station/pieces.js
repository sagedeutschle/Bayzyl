// Board units are metres. Sculptures are turned in units of one square,
// then batched by silhouette, so a full Gomoku board still takes two
// draws for the stones. No texture or geometry is allocated on a move.
import * as T from 'three';

const FIELD=1.088, TOP=1.184, PI=Math.PI;
const gold=0xe4ab54, brass=0x9d5d24, ink=0x131a2d, pearl=0xffe9c0;
const chessmen='♔♕♖♗♘♙♚♛♜♝♞♟';
const names=['king','queen','rook','bishop','knight','pawn'];
const intersection=id=>id==='go'||id==='gomoku';

// A single inlaid surface. Cell positions use the very same pitch as the
// stone centres and the ray plane. A narrow guard band surrounds Go's lines.
function surface(id,n){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d');
  c.scale(canvas.width/1184,canvas.height/1184);
  c.translate(592,592);
  const step=1088/n, half=544, net=intersection(id), cloth=id==='reversi';
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const frame=(r,color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.strokeRect(-r,-r,2*r,2*r);};
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();};
  let seed=971;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function grain(x,y,w,h,count){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    for(let j=0;j<count;j++){
      const k=x+w*random(),d=(random()-.5)*18;
      c.lineWidth=.5+3*random()**3;
      c.strokeStyle=random()>.46?'rgba(255,233,179,.095)':'rgba(53,17,10,.086)';
      c.beginPath();c.moveTo(k,y);c.bezierCurveTo(k+d,y+.29*h,k-d,y+.73*h,k+.31*d,y+h);c.stroke();
    }
    c.restore();
  }
  rect(-592,-592,1184,1184,cloth?'#142d37':'#4a2720');
  grain(-592,-592,1184,1184,960);
  if(net){
    rect(-half,-half,1088,1088,id==='go'?'#dfa459':'#edbe78');
    grain(-half,-half,1088,1088,1390);
    const r=half-step/2;
    for(let i=0;i<n;i++){
      const p=i*step-r;
      rect(-r,p-1.18,2*r,2.36,'#562d1c');
      rect(p-1.18,-r,2.36,2*r,'#562d1c');
    }
    frame(r,'#40241b',3.6);
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const d=step*(id==='go'?2:4);
      dot(dx*d,dz*d,step*.078,'#38211c');
    }
    dot(0,0,step*.085,'#38211c');
  }else{
    const palette=cloth?['#187365','#126257']:id==='checkers'?['#e9be88','#563637']:['#e6bf89','#663127'];
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const u=x*step-half,v=z*step-half;
      rect(u,v,step+.4,step+.4,palette[(x+z)%2]);
      if(!cloth){
        // Alternate the cut direction at each veneer seam.
        c.save();c.translate(u+step/2,v+step/2);
        if((x+z)%2)c.rotate(PI/2);
        grain(-step/2,-step/2,step,step,120);c.restore();
      }
      rect(u,v,step,1.6,'#fff4d447');rect(u,v,1.6,step,'#fff4d428');
      rect(u,v+step-2,step,2,'#26121455');rect(u+step-2,v,2,step,'#26121455');
    }
    if(cloth){
      for(let j=0;j<40000;j++)rect(random()*1088-half,random()*1088-half,1.8,1.8,'#e1ffd914');
      for(const x of [-272,272])for(const z of [-272,272])dot(x,z,7,'#0c393c');
    }
  }
  const light=c.createLinearGradient(-520,-350,530,220);
  light.addColorStop(0,'#fff6c416');light.addColorStop(.56,'#ffa35500');light.addColorStop(1,'#2c0b341c');
  rect(-592,-592,1184,1184,light);
  for(const [r,w,color] of [[545,4,'#27171c'],[551,5,'#eeba68'],[555,2,'#804120'],[585,3,'#ce9149'],[590,3,'#241016']])frame(r,color,w);
  c.font='bold 24px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffdc98';
  for(let i=0;i<n;i++){
    const k=(i-(n-1)/2)*step;
    const file=String.fromCharCode(65+i+(id==='go'&&i>=8?1:0));
    for(const side of [-1,1]){
      c.fillText(file,k,side*570+2);
      c.fillText(String(n-i),side*570,k+2);
    }
  }
  for(const x of [-570,570])for(const z of [-570,570]){
    dot(x,z,11,'#281715');dot(x,z,8,'#cb8c40');dot(x-2,z-2,4,'#ffeec0');
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// Merge the collars, beads, crowns and bodies into one indexed geometry.
// The metal inlays are vertex colours, not separate transparent shells.
class Carving {
  constructor(){this.positions=[];this.normals=[];this.colors=[];this.indices=[];}
  add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
    const p=g.attributes.position,n=g.attributes.normal,base=this.positions.length/3;
    const tint=new T.Color(color);
    for(let i=0;i<p.count;i++){
      this.positions.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i));
      const shade=.7+.3*Math.min(1,Math.max(0,(p.getY(i)+y)*6));
      this.colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    if(g.index)for(const i of g.index.array)this.indices.push(base+i);
    else for(let i=0;i<p.count;i++)this.indices.push(base+i);
  }
  lathe(profile,color,offset=0){
    this.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),color,0,offset);
  }
  ball(x,y,z,r,color,height=r){
    this.add(new T.SphereGeometry(1,16,10).scale(r,height,r),color,x,y,z);
  }
  ring(r,y,thick,color=gold){
    this.add(new T.TorusGeometry(r,thick,5,24),color,0,y,0,PI/2);
  }
  finish(){
    const g=new T.BufferGeometry();
    for(const [key,array] of [['position',this.positions],['normal',this.normals],['color',this.colors]]){
      g.setAttribute(key,new T.Float32BufferAttribute(array,3));
    }
    g.setIndex(this.indices);g.computeBoundingSphere();return g;
  }
}

function horse(m,tint,dark){
  const profile=new T.Shape();
  profile.moveTo(-.195,.282);
  profile.bezierCurveTo(-.199,.595,-.124,.831,.123,.914);
  profile.lineTo(.124,.841);profile.lineTo(.238,.771);
  profile.lineTo(.228,.715);profile.lineTo(.331,.59);
  profile.lineTo(.274,.515);profile.lineTo(.104,.568);
  profile.lineTo(.056,.614);profile.bezierCurveTo(.15,.523,.023,.434,.194,.302);
  profile.closePath();
  m.add(new T.ExtrudeGeometry(profile,{depth:.14,bevelSize:.029,bevelThickness:.036,bevelSegments:2,curveSegments:8}),tint,0,0,-.07);
  for(const side of [-1,1]){
    m.add(new T.ConeGeometry(.049,.19,7),tint,.096,.904,side*.065,0,0,.16);
    m.ball(.135,.757,.105*side,.032,gold);
    m.ball(.144,.759,.128*side,.018,ink);
    m.ball(.297,.595,.105*side,.018,dark?brass:ink);
  }
  for(let i=0;i<7;i++){
    const t=i/6;
    m.add(new T.BoxGeometry(.141,.033,.21),dark?brass:gold,.062-.25*Math.sin(t*PI*.48),.89-.44*t,0,0,0,.55*(1-t));
  }
}

function chessFigure(name,dark){
  const m=new Carving(),tint=dark?0x22283b:pearl,detail=dark?0x43516c:0xd3a570;
  const pawn=name==='pawn',short=name==='knight',rook=name==='rook';
  const w=pawn?.272:.337;
  m.lathe([[0,0],[w-.015,0],[w,.032],[w,.06],[w-.022,.081],[w-.047,.087],[w-.019,.11],[w-.031,.144],[w-.059,.175],[.157,.201],[.124,.233],[0,.23]],tint);
  m.ring(w-.008,.061,.014);m.ring(w-.048,.169,.011,detail);
  const shoulder=pawn?.426:short?.292:rook?.545:name==='king'?.736:.675;
  if(short||rook)m.lathe([[0,.195],[.161,.195],[.167,.272],[.185,.29],[.173,.322],[0,.322]],tint);
  else m.lathe([[0,.196],[.157,.195],[.169,.223],[.154,.253],[.128,.274],[.107,.306],[.094,shoulder-.085],[.13,shoulder-.05],[.184,shoulder-.036],[.187,shoulder],[.133,shoulder+.026],[0,shoulder+.026]],tint);
  m.ring(.16,.237,.015);m.ring(.179,shoulder-.023,.012);
  if(pawn)m.ball(0,.557,0,.155,tint);
  else if(short)horse(m,tint,dark);
  else if(rook){
    m.lathe([[0,.229],[.165,.229],[.175,.558],[.237,.614],[.252,.658],[.25,.736],[.211,.746],[.154,.738],[.145,.682],[0,.682]],tint);
    m.ring(.245,.661,.013);
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      m.add(new T.BoxGeometry(.122,.122,.092),tint,.199*Math.sin(a),.794,.199*Math.cos(a),0,a);
    }
  }else if(name==='bishop'){
    m.lathe([[0,.689],[.1,.69],[.15,.745],[.164,.807],[.154,.871],[.109,.936],[.05,1.004],[0,1.047]],tint);
    // A curved mitre inlay runs down each side of the carved cap.
    for(const sign of [-1,1])for(let i=0;i<8;i++){
      const t=i/7;
      m.ball(.072-.103*t,.97-.126*t,sign*(.048+.165*t-.062*t*t),.015,dark?gold:ink,.017);
    }
    m.ball(0,1.034,0,.048,gold);
  }else if(name==='queen'){
    m.lathe([[0,.68],[.131,.68],[.12,.784],[.179,.873],[.207,.912],[.143,.94],[0,.956]],tint);
    m.ball(0,.94,0,.112,tint,.119);m.ball(0,1.073,0,.046,gold);
    m.ring(.197,.912,.018);
    for(let j=0;j<8;j++){
      const a=j*PI/4,x=Math.cos(a),z=Math.sin(a);
      m.add(new T.ConeGeometry(.052,.155,6),tint,.201*x,.949,.201*z);
      m.ball(.201*x,1.016,.201*z,.031,gold);
    }
  }else{
    m.lathe([[0,.741],[.12,.738],[.14,.803],[.221,.905],[.23,.957],[.193,.999],[.123,1.018],[0,1.024]],tint);
    m.ring(.224,.946,.016);m.ring(.124,1.007,.014,detail);
    m.add(new T.BoxGeometry(.066,.24,.064),gold,0,1.117,0);
    m.add(new T.BoxGeometry(.218,.066,.064),gold,0,1.147,0);
  }
  return m.finish();
}
function figure(id,key){
  const dark=key[0]==='b',m=new Carving();
  if(id==='chess')return chessFigure(key.slice(1),dark);
  if(intersection(id)){
    m.lathe([[0,.005],[.188,.012],[.335,.035],[.417,.087],[.441,.139],[.437,.194],[.402,.234],[.345,.269],[.24,.296],[.105,.313],[0,.317]],dark?0x191e2b:0xfff1d7);
  }else if(id==='reversi'){
    // The pivot runs through the middle of a real two-sided disk.
    m.lathe([[.399,0],[.399,.043],[.385,.068],[.325,.073],[0,.073]],ink);
    m.lathe([[0,-.073],[.33,-.073],[.385,-.066],[.399,-.04],[.399,0]],pearl);
    m.ring(.397,0,.009,brass);
  }else{
    const tint=dark?0xae2527:0xffedc8,edge=dark?0x541325:0xb37e40;
    const count=key.length>1?2:1;
    for(let i=0;i<count;i++){
      const y=i*.176;
      m.lathe([[0,.001],[.323,.001],[.367,.026],[.375,.074],[.366,.146],[.328,.177],[.3,.181],[.279,.138],[0,.138]],tint,y);
      m.ring(.365,y+.069,.014,edge);m.ring(.315,y+.173,.012,gold);m.ring(.24,y+.14,.009,edge);
    }
    if(count===2){
      const crown=new T.Shape();
      crown.moveTo(-.147,.091);
      for(const [x,y] of [[-.102,-.087],[.106,-.087],[.147,.091],[.057,.026],[0,.12],[-.057,.026]])crown.lineTo(x,y);
      crown.closePath();
      m.add(new T.ShapeGeometry(crown),dark?gold:brass,0,.32,0,-PI/2);
    }
  }
  return m.finish();
}

function tileKey(cell,id){
  if(!cell.text||cell.text==='·')return '';
  if(id==='chess'){
    const i=chessmen.indexOf(cell.text);
    return i===-1?'':(i<6?'w':'b')+names[i%6];
  }
  if(id==='checkers')return (cell.tone==='dark'?'b':'w')+(cell.text==='♛'?'king':'');
  if(cell.tone==='black')return 'b';
  if(cell.tone==='white')return 'w';
  return '';
}

function contact(tall){
  const g=new T.PlaneGeometry(1,1);
  g.rotateX(-PI/2);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  // The second lobe is the penumbra cast away from the warm key light.
  const lobes=tall?[[91,50,36,.32],[78,58,35,.31],[65,64,35,.59],[64,64,28,.82]]:
    [[68,58,59,.42],[64,64,46,.77]];
  for(const [x,y,size,power] of lobes){
    const fade=c.createRadialGradient(x,y,0,x,y,size);
    fade.addColorStop(0,'rgba(19,5,10,'+power+')');
    fade.addColorStop(.64,'rgba(19,5,10,'+power*.88+')');fade.addColorStop(1,'rgba(19,5,10,0)');
    c.fillStyle=fade;c.fillRect(0,0,128,128);
  }
  return [g,new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})];
}
function disc(a,b){
  const g=a?new T.RingGeometry(a,b,48):new T.CircleGeometry(b,28);
  return g.rotateX(-PI/2);
}

export function pieces(group,id){
  const n=id==='go'?9:id==='gomoku'?15:8,step=FIELD/n,total=n*n;
  const net=intersection(id),reversi=id==='reversi',figures=id==='chess'||id==='checkers';
  const root=new T.Group();
  root.name=id+' board';root.position.y=.80;group.add(root);
  const main=new T.MeshStandardMaterial({vertexColors:true,roughness:net?.235:.31,metalness:net?.1:.16});
  function base(side,height,y,color){
    const layer=new T.Mesh(new T.BoxGeometry(side,height,side),new T.MeshStandardMaterial({color,roughness:.35,metalness:color===gold?.55:.1}));
    layer.position.y=y;root.add(layer);
  }
  base(1.2,.019,-.0255,0x392028);
  base(1.196,.005,-.0135,gold);
  base(1.19,.010,-.006,0x612e1a);
  const face=new T.Mesh(new T.PlaneGeometry(TOP,TOP),new T.MeshStandardMaterial({map:surface(id,n),roughness:.64,metalness:.05}));
  face.rotation.x=-PI/2;root.add(face);

  const batches=[],targets=[],models=new Map(),pose=new T.Object3D();
  function batch(name,g,material,capacity=2*total){
    const mesh=new T.InstancedMesh(g,material,capacity);
    mesh.count=0;mesh.name=name;mesh.userData.squares=[];
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Everything, including lifted and captured pieces, stays inside the board.
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),1);
    batches.push(mesh);root.add(mesh);return mesh;
  }
  const shade=batch('contact',...contact(id==='chess'));
  const accent=(name,g,tint)=>batch(name,g,new T.MeshBasicMaterial({color:tint}),total);
  const selected=accent('selected',disc(.372,.468),0xffcf4d);
  const legal=accent('destination',disc(0,.109),0x27f5da);
  const rim=accent('marker edge',disc(.109,.149),0x163437);
  const capture=accent('capture',disc(.385,.46),0xff6933);
  const hoverRing=accent('pointer',disc(.4,.457),0xadefff);
  const previous=accent('last move',disc(.38,.403),0xf7b94d);
  const spot=accent('last stone',disc(0,.091),0xef5632);
  function model(key){
    const k=reversi?'disk':key;
    if(!models.has(k)){
      const mesh=batch(k,figure(id,k),main);
      targets.push(mesh);models.set(k,mesh);
    }
    return models.get(k);
  }
  const points=Array.from({length:total},(_,i)=>({
    x:(i%n-(n-1)*.5)*step,z:(Math.floor(i/n)-(n-1)*.5)*step
  }));
  function stamp(mesh,index,x,z,lift,size=1,pitch=0,yaw=0){
    pose.position.set(x,lift*step,z);
    pose.rotation.set(pitch,yaw,0);pose.scale.setScalar(step*size);pose.updateMatrix();
    mesh.userData.squares[mesh.count]=index;
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  function mark(mesh,i,height=.018){
    const p=points[i];
    stamp(mesh,i,p.x,p.z,height);
  }

  let cells=[],keys=[],motion=[],cursor=-1,last=-1,source=-1,focus=-1;
  let now=0,started=null;
  function draw(age=Infinity){
    for(const mesh of batches)mesh.count=0;
    let running=false;
    for(const item of motion){
      const {key,i,from,style,lag,length}=item;
      const p=Math.min(1,Math.max(0,(age-lag)/length));
      if(p<1)running=true;
      const s=p*p*(3-2*p),arch=Math.sin(s*PI);
      let x=points[i].x,z=points[i].z,size=1,y=0,yaw=key==='bknight'?PI:0;
      let pitch=reversi&&key==='w'?PI:0;
      if(style==='take'){
        if(p===1)continue;
        size=1-s;y=s*.38;yaw+=s*.58;
      }else if(style==='move'){
        x+=(points[from].x-x)*(1-s);z+=(points[from].z-z)*(1-s);
        y=arch*(key.endsWith('knight')||id==='checkers'&&Math.abs(from-i)>=14?.64:.26);
      }else if(style==='flip'){
        pitch=(key==='w'?s:1-s)*PI;
        y=.43*arch;
      }else if(style==='place'){
        y=p<.72?.68*(1-(p/.72)**2):.054*Math.sin(PI*(p-.72)/.28);
      }
      if(i===focus&&style!=='take')y+=.055;
      const contactScale=net?1.29:reversi||id==='checkers'?1.18:key.endsWith('pawn')?1.51:1.85;
      stamp(shade,-1,x,z,.004,size*contactScale*(1-.3*y));
      stamp(model(key),style==='take'?-1:i,x,z,y+(reversi?.074:0),size,pitch,yaw);
      if(net&&last===i&&style!=='take')stamp(spot,-1,x,z,y+.32,.93);
    }
    if(focus!==-1)mark(selected,focus);
    if(!net&&last>=0&&last!==focus)mark(previous,last);
    if(source>=0&&source!==focus)mark(previous,source);
    if(cursor>=0)mark(hoverRing,cursor,.025);
    cells.forEach((cell,i)=>{
      if(cell.disabled||!cell.action||i===focus||net)return;
      if(!keys[i]){mark(rim,i);mark(legal,i);}
      else if(id==='chess'&&focus>=0&&keys[focus][0]!==keys[i][0])mark(capture,i);
    });
    for(const mesh of batches){
      if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
    }
    return running;
  }
  function update(view,instant=false){
    if(view?.columns!==n||view.cells?.length!==total)return;
    const before=keys,selectedBefore=focus;
    cells=view.cells;keys=cells.map(cell=>tileKey(cell,id));
    focus=cells.findIndex(cell=>cell.selected);
    if(cursor>=0&&cells[cursor].disabled)cursor=-1;
    const changed=keys.flatMap((k,i)=>before[i]!==k?[i]:[]);
    if(!changed.length&&!instant){draw(started===null?Infinity:now-started);return;}
    const animate=!instant&&before.length>0;
    const gone=changed.filter(i=>before[i]);
    const arrivals=changed.filter(i=>keys[i]&&!before[i]);
    motion=[];
    if(changed.length){
      last=before.length?arrivals[0]??changed.find(i=>keys[i])??-1:-1;
      source=-1;
    }
    keys.forEach((key,i)=>{
      if(!key)return;
      let style='',from=-1,lag=0,length=.25;
      if(animate&&before[i]!==key){
        if(reversi&&before[i]){
          const d=Math.hypot(points[last].x-points[i].x,points[last].z-points[i].z)/step;
          style='flip';lag=.085+d*.026;length=.30;
        }else if(figures){
          // Use the previous selection first. For an automatic move match
          // removed pieces of the same shape, including rook and king.
          const owner=key[0];
          const exact=gone.findIndex(j=>before[j]===key);
          const at=exact>=0?exact:gone.findIndex(j=>before[j][0]===owner);
          if(at>=0){
            from=gone.splice(at,1)[0];
            style='move';length=key.endsWith('knight')?.32:.255;
            if(source===-1||from===selectedBefore||key.endsWith('king')){source=from;last=i;}
          }else style='place';
        }else style='place';
      }
      motion.push({i,key,style,from,lag,length});
    });
    if(animate)for(const i of gone){
      if(reversi&&keys[i])continue;
      motion.push({i,key:before[i],style:'take',lag:net?.096:0,length:.17});
    }
    started=animate&&changed.length?now:null;
    draw(started===null?Infinity:0);
  }
  function tick(t){
    if(!Number.isFinite(t))return;
    if(started!==null&&now===0&&t>1)started=t;
    now=t;
    if(started!==null&&!draw(Math.max(0,now-started)))started=null;
  }
  function hover(index){
    const i=cells[index]?.action&&!cells[index].disabled?index:-1;
    if(cursor===i)return;
    cursor=i;draw(started===null?Infinity:now-started);
  }
  const inverse=new T.Matrix4(),ray=new T.Ray(),point=new T.Vector3();
  const plane=new T.Plane(new T.Vector3(0,1,0),0);
  const hits=[];
  function hit(raycaster){
    if(!cells.length)return -1;
    root.updateWorldMatrix(true,true);
    // A king's crown often projects over another square. Test the actual
    // instantiated mesh first, then map the uncovered surface into cells.
    hits.length=0;
    raycaster.intersectObjects(targets,false,hits);
    let piece=-1;
    for(const entry of hits){
      piece=entry.object.userData.squares[entry.instanceId];
      if(piece>=0)break;
    }
    // A tall, immovable piece should not hide a legal target behind it.
    if(piece>=0&&!cells[piece].disabled)return piece;
    inverse.copy(root.matrixWorld).invert();
    ray.copy(raycaster.ray).applyMatrix4(inverse);
    if(!ray.intersectPlane(plane,point))return piece;
    const col=Math.floor(point.x/step+n/2),row=Math.floor(point.z/step+n/2);
    if(col<0||col>=n||row<0||row>=n)return piece;
    const square=row*n+col;
    return piece>=0&&cells[square].disabled?piece:square;
  }
  return {update,tick,hover,hit};
}
