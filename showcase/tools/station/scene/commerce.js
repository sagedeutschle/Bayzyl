import * as T from 'three';

const {PI:pi,sin,cos}=Math,tau=2*pi;
const ink=0x121526,gold=0xc58b4a,brass=0xf6ce83,ivory=0xffebc2,warm=0xffce78;
const jade=0x104048,malachite=0x167265,night=0x121f36,steel=0x4d6879,ice=0x84fff4;
const paintHex=n=>'#'+n.toString(16).padStart(6,'0');

// A single tiled art atlas for both sides of the exhibition. All illustrations
// are made locally. Seeded stars, mountains and flowers stay put on reentry.
function art(g,i){
  let seed=3028+i;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const [dark,mid,light,paper]=[
    ['#121639','#af4280','#ff9062','#fff0b1'],['#103041','#2f8c85','#7ed7cd','#ffd481'],
    ['#211339','#66397f','#e59ec1','#fffacd'],['#332436','#b45d32','#d9885a','#ffe3a8'],
    ['#051937','#235896','#66afe3','#fff2db'],['#321c28','#b53a35','#ff8e53','#faffef']
  ][i%6];
  const sky=g.createLinearGradient(0,0,0,440);
  [dark,mid,light,paper].forEach((c,j)=>sky.addColorStop(j/3,c));
  g.fillStyle=sky;g.fillRect(0,0,512,512);
  const disc=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();};
  for(let j=0;j<173;j++)disc(512*rng(),243*rng(),.2+1.55*rng(),paper);
  if(i===1||i===5){
    for(let j=0;j<18;j++){
      const x=512*rng(),y=58+rng()*383,r=20+rng()*46;
      g.strokeStyle=dark;g.lineWidth=4;g.beginPath();g.moveTo(x+45,520);g.quadraticCurveTo(x-28,y+85,x,y);g.stroke();
      for(let k=0;k<6;k++){
        g.beginPath();g.ellipse(x+.52*r*cos(k*pi/3),y+.52*r*sin(k*pi/3),r*.58,r*.40,k*pi/3,0,tau);
        g.fillStyle=[paper,light,'#f69a75'][j%3];g.fill();
      }
      disc(x,y,r*.28,dark);disc(x+3,y-2,r*.10,'#ffc871');
    }
  }else{
    const mx=[261,0,172,332,303][i];
    disc(mx,195,95,paper);
    for(let j=0;j<4;j++){
      g.fillStyle=[light,mid,dark,'#090e22'][j];
      g.beginPath();g.moveTo(0,512);
      for(let x=0;x<=516;x+=4)g.lineTo(x,238+44*j+34*sin(x/62+1.87*j+i)+24*sin(.021*x+5*j)+6*sin(.072*x+j)+3*rng());
      g.lineTo(516,512);g.fill();
    }
    g.fillStyle=dark;g.fillRect(0,396,512,116);
    for(let j=0;j<360;j++){
      const h=rng()*114;
      g.fillStyle=j%4?mid:paper;g.fillRect(mx+(rng()-.5)*(80+h*1.7),396+h,2+24*rng(),rng()*2.7);
    }
    for(let j=0;j<31;j++){
      const x=rng()*512,y=404+rng()*93,h=(1-Math.abs(x/256-1))**4;
      if(Math.abs(x-mx)<115)continue;
      g.fillStyle='#080c21';g.beginPath();g.moveTo(x-24,y+80);g.lineTo(x,y-127+80*h);g.lineTo(x+24,y+80);g.fill();
    }
  }
}

function marble(bank,w,d,shadows){
  const sheet=document.createElement('canvas');sheet.width=sheet.height=1536;
  const g=sheet.getContext('2d');
  g.scale(1536/w,1536/d);g.translate(w/2,d);
  g.fillStyle=bank?'#122c32':'#221b39';g.fillRect(-w/2,-d,w,d);
  for(let i=-10;i<10;i++)for(let j=0;j<20;j++){
    g.fillStyle=(i+j)%2?'#ffffff0b':'#08031930';
    g.fillRect(i*w/20,-d+j*d/20,w/20,d/20);
    g.strokeStyle='#eddbcb38';g.lineWidth=.011;g.strokeRect(i*w/20,-d+j*d/20,w/20,d/20);
  }
  const wash=(x,z,a,b,color)=>{
    g.save();g.translate(x,z);g.scale(a,b);
    const f=g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,color);f.addColorStop(1,color.slice(0,7)+'00');g.fillStyle=f;
    g.fillRect(-1,-1,2,2);g.restore();
  };
  for(const s of [-1,1]){
    for(const x of [2.18,2.29,2.54,w/2-.78,w/2-.91]){
      g.fillStyle=bank?'#ecbd74':'#c1a4ef';g.fillRect(x*s-.014,-d,x===2.29?.074:.028,d);
    }
    for(let j=0;j<10;j++){
      const z=-d*(j+.5)/10,x=2.985*s;
      g.save();g.translate(x,z);g.rotate(pi/4);
      g.strokeStyle='#e9ba73';g.lineWidth=.034;g.strokeRect(-.20,-.20,.4,.4);g.restore();
      wash(5*s,z,2.7,2.1,bank?'#ffc5695a':'#ff65c54a');
    }
  }
  for(const z of [-d*.213,-d*.5,-d*.787]){
    g.save();g.translate(0,z);g.fillStyle=bank?'#093137':'#221037';
    for(const r of [1.89,1.80,1.64,.91,.36]){
      g.strokeStyle=bank?'#ffd890':'#d0c1fc';g.lineWidth=r===1.80?.059:.024;
      g.beginPath();g.arc(0,0,r,0,tau);if(r===1.89)g.fill();g.stroke();
    }
    for(let j=0;j<16;j++){
      g.rotate(pi/8);g.beginPath();g.moveTo(-.205,.42);g.lineTo(0,j%2?1.12:1.69);g.lineTo(.205,.42);
      g.lineTo(0,.28);g.closePath();g.fillStyle=bank?'#dba166':'#709ddc';g.fill();
      g.beginPath();g.moveTo(0,.28);g.lineTo(0,j%2?1.12:1.69);g.lineTo(.205,.42);
      g.fillStyle=bank?'#f7deb4':'#ffe5c0';g.fill();
    }
    g.restore();wash(0,z,2.23,3.1,bank?'#ffd58c4f':'#6aeaff59');
  }
  for(const [x,z,a,b] of shadows)wash(x,z,a*.96+.22,b*.94+.22,'#03040afc');
  const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function commerce(group,id,{width,depth,height},block){
  const bank=id==='money';
  if(!bank&&id!=='products')return null;
  const half=width/2,wall=bank?jade:0x251d41,tint=bank?warm:0x86ecff;
  const solid=new T.MeshStandardMaterial({metalness:.21,roughness:.43});
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const glass=new T.MeshBasicMaterial({transparent:true,opacity:.18,depthWrite:false});
  const forms={
    box:new T.BoxGeometry(),disc:new T.CylinderGeometry(1,1,1,48),pipe:new T.CylinderGeometry(1,1,1,8),
    gem:new T.OctahedronGeometry(),oval:new T.IcosahedronGeometry(),hoop:new T.TorusGeometry(1,.025,5,44)
  };
  const scratch=new T.Object3D(),frame=new T.Matrix4(),batches=new Map(),motions=[],shadows=[];
  const obstacle=(...args)=>{shadows.push(args);block(...args);};
  let joint=null;
  function local(x,y,z,yaw,make){
    const last=frame.clone();frame.multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z));
    make();frame.copy(last);
  }
  function moving(x,y,z,turn,make){
    const base=frame.clone().multiply(new T.Matrix4().makeTranslation(x,y,z));
    joint=new T.Matrix4();
    const transform=joint,q=new T.Object3D();
    motions.push(t=>{turn(q,t);q.updateMatrix();transform.multiplyMatrices(base,q.matrix);});
    make();joint=null;
  }
  function part(shape,color,x,y,z,w,h,d,mat=solid,rx=0,ry=0,rz=0){
    const key=shape+mat.id;
    if(!batches.has(key))batches.set(key,{shape,mat,items:[]});
    scratch.position.set(x,y,z);scratch.scale.set(w,h,d);
    scratch.rotation.set(rx,ry,rz,'YXZ');scratch.updateMatrix();
    const m=scratch.matrix.clone();
    if(!joint)m.premultiply(frame);
    batches.get(key).items.push({m,color,joint});
  }
  const box=(...p)=>part('box',...p),oval=(...p)=>part('oval',...p);
  const pipe=(c,x,y,z,r,h,m)=>part('pipe',c,x,y,z,r,h,r,m);
  const bead=(c,x,y,z,r,h,m=light)=>part('gem',c,x,y,z,r,h,r,m);
  const axis=(c,x,y,z,r,d,m=solid,shape='disc')=>part(shape,c,x,y,z,r,d,r,m,pi/2);
  const ring=(c,x,y,z,r,m=light,tilt=0,yaw=0)=>part('hoop',c,x,y,z,r,r,r,m,tilt,yaw);
  // Independent display atlas rectangles can share one material and draw call.
  const atlas=document.createElement('canvas'),g=atlas.getContext('2d');
  atlas.width=bank?1024:2048;atlas.height=bank?512:1536;
  const illustrations=[],uv=[];
  function print(x,y,z,w,h,a,b,u,v){
    for(const [s,t] of [[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]]){
      const p=new T.Vector3(x+w*(s-.5),y+h*(t-.5),z).applyMatrix4(frame);
      illustrations.push(p.x,p.y,p.z);
      uv.push((a+1+(u-2)*s)/atlas.width,1-(b+1+(v-2)*(1-t))/atlas.height);
    }
  }
  function frameArt(x,y,z,w,h,index){
    box(gold,x,y,z,w+.18,h+.18,.079);
    box(0xe3d8cc,x,y,z+.046,w+.082,h+.082,.035);
    print(x,y,z+.067,w,h,index%4*512,Math.floor(index/4)*512,512,512);
  }
  // The short labels on the front of each counter identify the exhibits.
  function caption(x,y,z,w,h,k,text,col=ivory){
    const off=bank?k*128:1024+k*80;
    g.fillStyle=bank?'#102529':'#171129';g.fillRect(0,off,1024,bank?128:80);
    g.font='bold '+(bank?84:62)+'px Georgia,serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=paintHex(col);
    g.fillText(text,512,off+(bank?68:43),955);
    print(x,y,z,w,h,0,off,1024,bank?128:80);
  }
  function plant(x,z,r){
    obstacle(x,z,.95*r,.95*r);
    local(x,0,z,0,()=>{
      pipe(night,0,.34*r,0,.34*r,.68*r);
      for(const y of [.08,.59,.687])pipe(gold,0,y*r,0,.36*r,.049*r);
      for(let i=0;i<15;i++){
        const a=i*2.4,f=.17+(i%4)*.124;
        part('gem',[0x21816e,0x3dade1,0x43a679,0x86c490][i%4],r*f*sin(a),r*(1.29-f*.42),r*f*cos(a),
          .124*r,.70*r,.118*r,solid,f*1.8,a);
        if(i%4===1)bead(warm,r*f*sin(a)*2,1.77*r,r*f*cos(a)*2,.041*r,.085*r);
      }
    });
  }
  function visitor(x,z,facing,k,jacket){
    obstacle(x,z,.70,.69);
    local(x,0,z,facing,()=>{
      const skin=[0xe8ad88,0xb47a55,0x8f563e,0xf3c79e][k%4],hair=[ink,0x563331,0x271d29,0xcd9760][k%4];
      for(const s of [-1,1]){
        oval(ink,s*.112,.47,0,.126,.544,.144);
        oval(0x26172a,s*.112,.077,.061,.124,.085,.213);
        oval(jacket,s*.235,1.235,.022,.098,.23,.11,solid,-.17);
        oval(jacket,s*.23,1.098,.193,.085,.215,.084,solid,1.69);
        oval(skin,s*.184,1.112,.352,.082,.075,.092);
      }
      oval(jacket,0,1.124,0,.314,.449,.198);
      oval(ivory,0,1.315,.132,.131,.203,.069);
      bead(gold,0,1.32,.20,.045,.094,solid);
      box(ink,0,1.161,.373,.389,.245,.042,solid,-.6);
      box(ice,0,1.178,.342,.332,.188,.01,light,-.6);
      pipe(skin,0,1.495,0,.087,.16);
      moving(0,1.622,0,(q,t)=>{
        q.rotation.y=.349*sin(t*(.64+.046*k)+z+x);
        q.rotation.x=.13+.132*cos(.88*t+k+z);
      },()=>{
        oval(skin,0,0,0,.175,.211,.183);
        oval(hair,0,.11,-.033,.19,.151,.203);
        if(k%2)oval(hair,0,-.014,-.121,.181,.231,.108);
        for(const s of [-1,1]){
          oval(skin,s*.151,0,-.012,.043,.064,.041);
          oval(ink,s*.062,.023,.155,.017,.018,.016);
        }
        oval(skin,0,-.019,.166,.028,.041,.043);
        if(k%3===0)oval(hair,0,.195,-.12,.112,.114,.12);
        if(k%4===2){
          pipe(jacket,0,.183,-.021,.254,.029);pipe(jacket,0,.234,-.034,.17,.113);
          pipe(brass,0,.212,-.034,.174,.032);
        }else if(k%4===1){
          for(const s of [-1,1])oval(night,s*.074,.034,.152,.059,.043,.014);
          box(brass,0,.042,.171,.074,.017,.014);
        }
      });
    });
  }

  // A visitor may be waiting, comparing a study or carrying a framed print.
  function carrying(x,z,facing,k,suit,study){
    visitor(x,z,facing,k,suit);
    local(x,0,z,facing,()=>{
      const color=study?0xb64e70:night;
      box(color,-.355,.79,.078,.168,.428,.363);
      for(const s of [-1,1])pipe(brass,-.355,1.012,.07+s*.096,.015,.208);
      box(brass,-.355,1.093,.083,.041,.024,.243);
      if(study)box(ivory,-.347,.973,.074,.072,.251,.306);
      else box(gold,-.355,.897,.269,.078,.042,.018);
    });
  }
  function reception(x,z,angle){
    obstacle(x,z,1.18,1.12);
    local(x,0,z,angle,()=>{
      box(jade,0,.531,0,.817,1.036,.664);
      for(const h of [.07,.97,1.047])box(gold,0,h,0,1.003,.084,.809);
      for(let i=-3;i<4;i++)box(i%2?malachite:gold,.096*i,.538,.34,.043,.724,.041);
      // Small document punch with a moving ribbon, tray and bank lamp.
      box(night,-.235,1.166,-.173,.436,.157,.345);
      box(gold,-.235,1.377,-.249,.402,.294,.095);
      moving(-.23,1.363,-.129,(o,t)=>o.position.y=.049*cos(t*4.7+x),()=>{
        box(malachite,0,0,0,.351,.122,.246);box(ice,0,0,.13,.234,.024,.018,light);
      });
      for(let i=0;i<4;i++)box(ivory,.242,1.102+.021*i,.122,.314,.02,.398,solid,0,sin(i)*.23);
      pipe(gold,.323,1.367,-.237,.022,.594);
      oval(malachite,.323,1.665,-.186,.217,.115,.162);
      box(warm,.323,1.626,-.139,.251,.021,.206,light);
    });
  }
  function bankRush(){
    for(const s of [-1,1]){
      const x=s*1.997;
      // Each break between the velvet ropes is a working cross-aisle.
      for(const [z,length] of [[-8.36,3.21],[-13.61,3.12]]){
        obstacle(x,z,.348,length+.315);
        for(const a of [-1,1]){
          const v=z+a*length/2;
          pipe(gold,x,.512,v,.043,.966);pipe(brass,x,.065,v,.174,.127);
          bead(warm,x,1.022,v,.086,.106);
        }
        for(let k=0;k<12;k++){
          const f=(k+.5)/12;
          box(0xba3353,x,.922-.187*sin(f*pi),z+(f-.5)*length,
            .067,.061,length/12+.012,solid,.187*pi/length*cos(f*pi));
        }
      }
      visitor(3.54*s,-10.982,s*1.55,s+2,malachite);
      carrying(3.42*s,-11-3.39*s,s*1.33,4-s,s<0?0x653080:0x326391,false);
      carrying(2.778*s,s<0?-8.675:-13.192,s*.41+pi,3+s,0x8d4d59,false);
      visitor(5.82*s,-11-3.39*s,-s*pi/2,s+5,night);
      reception(2.643*s,-5.13,-s*.252);
      reception(2.682*s,-17.633,s*.29+pi);
      // Pneumatic carriers race above the teller windows. The inner capsule
      // never crosses the line of sight to the central vault handle.
      const u=s*3.49;
      for(const a of [-1,1])axis(gold,u+a*.23,4.535,-11,.038,13.68,solid,'pipe');
      for(let i=0;i<5;i++){
        const z=-5-i*3;
        pipe(gold,u,6.784,z,.029,4.422);
        axis(jade,u,4.53,z,.299,.197,solid,'pipe');
        axis(warm,u,4.53,z+.11,.241,.04,light,'pipe');
      }
      moving(u,4.53,-11,(o,t)=>o.position.z=6.388*sin(t*(s<0?.89:1.18)+1.35*s),()=>{
        axis(brass,0,0,0,.191,.753,solid,'pipe');
        for(const a of [-1,1])axis(ice,0,0,a*.31,.211,.067,light,'pipe');
      });
      for(const v of [-6.517,-10.12,-13.267]){
        for(let j=0;j<4;j++){
          const u=s*(4.73+.151*sin(j));
          box(j%2?ivory:brass,u,1.382+j*.031,v,.396,.03,.236,solid,0,j*.19);
        }
      }
    }
    carrying(-2.236,-3.992,pi,4,0x873867,false);
    visitor(2.365,-3.476,pi*.819,1,0x22457c);
  }
  function fair(s,z,i,color){
    // Prints and sleeves spill from reversible wood-panel bins at the side aisles.
    const x=s*(9.731+(i%2)*.389);
    obstacle(x,z,2.709,1.403);
    local(x,0,z,-s*.157,()=>{
      box(ink,0,.506,0,2.38,.981,.922);
      for(const h of [.138,.913])box(gold,0,h,0,2.48,.079,.989);
      for(const d of [-1,1])box(color,0,.922,d*.437,2.403,.359,.067);
      for(let a=-1;a<=1;a++){
        const u=a*.781;
        for(let j=0;j<5;j++){
          box([night,gold,color,ivory][(i+j)%4],u,1.257,-.272+j*.103,.631,.656,.053,solid,-.213);
        }
        frameArt(u,1.321,.227,.533,.519,(i+a+6)%6);
      }
      for(const a of [-1,1])pipe(gold,1.205*a,1.447,0,.032,2.854);
      box(color,0,2.853,0,2.623,.129,1.048);
      box(ice,0,2.788,.391,2.377,.03,.056,light);
    });
    plant(x+s*1.891,z,1.02);
  }
  function pennant(x,z,y,c,phase){
    pipe(gold,x,(height+y)/2,z,.022,height-y);
    moving(x,y,z,(o,t)=>{
      o.rotation.z=.16*sin(phase+t*1.47);
      o.rotation.y=.38*sin(phase+t*.91);
    },()=>{
      box(c,0,-.682,0,.661,1.383,.049);
      box(gold,0,-.106,0,.818,.048,.064);
      for(const a of [-1,1])box(brass,a*.276,-.682,0,.021,1.306,.066);
      box(ivory,0,-.63,0,.291,.291,.066,light,0,0,pi/4);
      box(c,0,-.63,0,.17,.17,.071,solid,0,0,pi/4);
      bead(gold,0,-1.471,0,.19,.19,solid);
    });
  }

  // Open front. A recessed luminous cornice separates the side bays from the roof.
  box(ink,0,height+.06,-depth/2,width,.12,depth);
  box(wall,0,height/2,-depth-.064,width,height,.128);
  for(const side of [-1,1]){
    const x=half*side;
    box(ink,x+side*.061,height/2,-depth/2,.122,height,depth);
    for(const y of [.14,.39,height-1.26,height-.84,height-.59]){
      box(gold,x-side*.074,y,-depth/2,.144,.084,depth);
      box(y<1?brass:tint,x-side*.148,y-.037,-depth/2,.026,.039,depth,light);
    }
    for(let i=0;i<5;i++){
      const z=-depth*(i+.5)/5,a=x-side*.052;
      box(wall,a,height*.426,z,.08,height*.75,depth/5-.21);
      for(const t of [-1,1]){
        const b=z+t*(depth/10-.198);
        box(gold,x-side*.128,height*.46,b,.14,height*.86,.116);
        box(tint,x-side*.206,height*.46,b,.034,height*.78,.043,light);
      }
      for(let j=-3;j<=3;j++){
        const h=1.285-.208*Math.abs(j);
        box(j%2?gold:tint,x-side*.169,height-2.36,z+j*.29,.082,h,.152,j%2?solid:light);
      }
      if(bank){
        for(let j=-4;j<=4;j++){
          const h=3.66-.449*Math.abs(j);
          box(j%2?steel:malachite,x-side*.169,3.4,z+j*.317,.055,h,.29);
          box(j%2?warm:ice,x-side*.205,3.4,z+j*.317,.018,h*.81,.05,light);
        }
      }else local(x-side*.184,0,z,-side*pi/2,()=>frameArt(0,3.13,0,3.43,3.99,(i+(side+1))%6));
    }
  }
  if(bank){
    // The lock is built into the back wall. The revolving wheel, bronze
    // indexing marks, radial bolts and two side hinge plates share its axis.
    const y=4.19,z=-depth;
    // Keep the whole assembly inside the rear wall's pedestrian margin.
    frame.makeScale(1,1,.55).setPosition(0,0,z*.45);
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const x=s*(4.65+i*1.05);
        box(ink,x,4.15,z+.048,1.023,7.1,.085);
        for(let j=0;j<12;j++){
          const h=.97+j*.57;
          box((i+j)%2?jade:0x213942,x,h,z+.093,.964,.515,.068);
          box(gold,x,h,z+.134,.309,.119,.026);
          box(ink,x,h,z+.152,.098,.057,.02);
        }
      }
    }
    for(const [r,d,c,m] of [[4.03,.09,gold],[3.92,.118,night],[3.71,.17,steel],[3.48,.189,brass],
      [3.27,.211,ink],[3.13,.232,malachite],[2.82,.25,jade],[2.15,.277,gold],[2.04,.291,night],[1.67,.319,steel],[1.47,.34,ink]])
      axis(c,0,y,z+d/2,r,d,m);
    ring(warm,0,y,z+.148,3.86);ring(ice,0,y,z+.271,2.72);ring(brass,0,y,z+.309,1.97,solid);
    for(let j=0;j<72;j++){
      const a=tau*j/72,x=sin(a),v=cos(a);
      box(j%3?brass:ivory,3.61*x,y+3.61*v,z+.184,.055,j%3?.118:.234,.064,j%3?solid:light,0,0,-a);
      if(j%3)continue;
      axis(gold,2.97*x,y+2.97*v,z+.259,.114,.072,solid,'pipe');
      axis(ink,2.97*x,y+2.97*v,z+.309,.048,.041,solid,'pipe');
      if(j%6)continue;
      box(steel,1.92*x,y+1.92*v,z+.352,.32,1.19,.104,solid,0,0,-a);
      box(gold,2.34*x,y+2.34*v,z+.421,.398,.24,.061,solid,0,0,-a);
    }
    for(const dy of [-1.65,1.65]){
      box(night,3.28,y+dy,z+.231,1.85,.592,.207);
      box(gold,3.28,y+dy,z+.344,1.85,.091,.052);
      pipe(steel,4.05,y+dy,z+.237,.194,1.024);
      for(const sign of [-1,1])pipe(gold,4.05,y+dy+.46*sign,z+.237,.205,.099);
    }
    moving(0,y,z+.472,(q,t)=>q.rotation.z=.118*sin(.42*t),()=>{
      for(let i=0;i<4;i++)box(brass,0,0,0,.12,2.67,.121,solid,0,0,i*pi/4);
      ring(gold,0,0,.058,1.34,solid);axis(gold,0,0,.09,.476,.121);axis(jade,0,0,.173,.355,.067);
      bead(ice,0,0,.22,.182,.253);
    });
    frame.identity();
    for(const s of [-1,1]){
      const yaw=-s*pi/2;
      // Counters and backbars have their own footprints. The service area
      // remains accessible from either end of the row of teller windows.
      obstacle(4.75*s,-11,1.08,10.26);obstacle(7.52*s,-11,.55,10.26);
      local(4.75*s,0,-11,yaw,()=>{
        box(jade,0,.615,0,10.25,1.23,.969);
        box(gold,0,1.219,0,10.32,.133,1.044);
        box(night,0,1.31,0,10.35,.082,1.082);
        box(warm,0,1.229,.54,10.34,.044,.031,light);
        box(jade,0,.79,-2.77,10.25,1.55,.502);
        for(const y of [.12,1.43,1.56])box(gold,0,y,-2.77,10.32,.077,.545);
        for(let i=0;i<4;i++){
          const x=(i-1.5)*3.39;
          box(gold,x,2.12,0,.16,4.24,.696);
          box(ice,x,2.68,.36,.04,2.48,.036,light);
        }
        for(let j=-1;j<=1;j++){
          const x=j*3.39;
          for(const k of [-1,1]){
            box(gold,x+1.33*k,.68,.49,.051,.719,.038);
            box(gold,x,.68+k*.348,.49,2.68,.048,.036);
            box(0x91f3ff,x+k*1.087,2.573,.054,1.005,2.42,.04,glass);
            box(gold,x+k*.57,2.603,.054,.058,2.51,.065);
          }
          for(let k=-4;k<=4;k++){
            const h=.66-.085*Math.abs(k);
            box(k%2?gold:brass,x+.323*k,3.61-h/2,.154,.108,h,.065,k%2?solid:light);
          }
          bead(gold,x,.68,.551,.293,.308,solid);
          box(ink,x+.93,1.404,0,.57,.068,.397);
          box(ink,x+.93,1.628,-.086,.535,.38,.082,solid,-.23);
          box(ice,x+.93,1.634,-.039,.461,.294,.024,light,-.23);
          for(let k=0;k<6;k++)box([night,malachite,brass][k%3],x-.47+k*.156,1.819,-2.73,.14,.431+.057*cos(k),.316);
          if(j!==0){
            bead(brass,x,3.884,.465,.157,.171);
            for(const side of [-1,1])box(gold,x+.693*side,3.884,.461,.921,.039,.048);
          }
        }
        box(night,0,3.89,0,10.52,.484,.881);
        for(const y of [3.63,4.125,4.24])box(y===3.63?warm:gold,0,y,0,10.52,.076,.945,y===3.63?light:solid);
        caption(0,3.87,.475,2.42,.298,1,'TELLERS');
      });
      for(let j=-1;j<=1;j++){
        if(j===-1)continue;
        visitor(5.79*s,-11+s*j*3.39,yaw,3+j+s,night);
      }
      visitor(3.46*s,-11+3.42*s,-yaw,3+s,0x702b40);
      for(const z of [-5,-17]){
        const x=4.33*s;
        obstacle(x,z,1.23,1.23);
        part('disc',jade,x,height/2,z,.45,height,.45);
        for(let i=0;i<12;i++){
          const a=i*tau/12;
          pipe(i%3?gold:warm,x+.451*sin(a),4.157,z+.451*cos(a),.031,6.43,i%3?solid:light);
        }
        for(const [h,r,b] of [[.28,.611,.56],[.68,.566,.29],[.898,.51,.1],[7.41,.52,.17],[7.73,.595,.33],[8.43,.685,1]])
          pipe(b<.2?brass:gold,x,h,z,r,b,b<.2?light:solid);
      }
      for(const z of [-2.92,-19.14]){
        plant(3.38*s,z,1.07);
        const x=6.72*s;
        obstacle(x,z,3.55,1.22);
        local(x,0,z,z<-10?0:pi,()=>{
          box(gold,0,.239,0,3.54,.36,1.12);
          box(jade,0,.829,-.496,3.53,.96,.203);
          for(let k=-1;k<=1;k++)box(malachite,k*1.055,.51,.038,1.035,.201,.867);
          for(const k of [-1,1])box(jade,1.68*k,.651,0,.208,.515,1.17);
        });
      }
    }
    bankRush();
    // Two stepped, fluted glass chandeliers below gilded coffers.
    for(const z of [-5.73,-16.27]){
      for(let k=0;k<4;k++){
        const r=2.28-.44*k,y=height-.54-k*.465;
        part('disc',k%2?jade:night,0,y,z,r,.232,r);
        ring(gold,0,y-.129,z,r,solid,pi/2);
        for(let j=0;j<24;j++){
          const a=tau*j/24;
          pipe(j%3?ivory:warm,.90*r*sin(a),y-.352,z+.90*r*cos(a),.073,.48,light);
        }
      }
      bead(ice,0,height-2.736,z,.438,.732);
    }
    for(let j=0;j<6;j++){
      const z=-depth*(j+.5)/6;
      box(gold,0,height-.121,z,width,.178,.203);
      box(warm,0,height-.222,z,width,.044,.082,light);
    }
    for(const x of [-8,-3.91,3.91,8])box(gold,x,height-.134,-depth/2,.17,.193,depth);
  }else{
    for(let i=0;i<6;i++){
      g.save();g.translate(i%4*512,Math.floor(i/4)*512);
      g.beginPath();g.rect(0,0,512,512);g.clip();art(g,i);g.restore();
    }
    const themes=[
      [0x542242,0xe46b85,0xffddae,'ART PRINTS'],[0x11394a,0x218895,0x80fff6,'GAMES'],
      [0x372257,0x884ec4,0xffa8e6,'AUDIO'],[0x263456,0x246ba3,0x83edff,'APPS'],
      [0x542d33,0xb15932,0xffcc77,'TOOLS'],[0x14453d,0x25836b,0x8afac7,'WORLDS']
    ];
    // Each freestanding cabinet has a different exhibit. Cabinets face the
    // doorway at a shallow angle, with a passable cross aisle behind each.
    for(const [i,[body,trim,neon,title]] of themes.entries()){
      const s=i%2?1:-1,j=i>>1,x=(j===1?5.17:4.86)*s,z=-5.47-6.95*j+s*.284;
      obstacle(x,z,5.39,3.34);
      local(x,0,z,-s*.226,()=>{
        box(ink,0,.096,0,4.91,.19,2.15);
        box(body,0,.581,0,4.76,.906,2.03);
        for(let k=-10;k<=10;k++){
          const h=.32+.34*(.5+.5*sin(.915*k));
          box(k%3?trim:gold,k*.212,.555,1.029,.151,h,.04);
        }
        for(const y of [.136,.969,1.05]){
          box(y===1.05?body:gold,0,y,0,4.96,.072,2.187);
          box(neon,0,y+.034,1.098,4.83,.032,.026,light);
        }
        for(const sign of [-1,1]){
          const a=sign*2.27;
          pipe(gold,a,2.16,-.882,.098,4.31);
          box(trim,a,2.521,-.89,.26,3.2,.253);
          box(neon,a,2.521,-.748,.092,3.12,.044,light);
          box(gold,a,3.774,.036,.117,1.31,.115,solid,.972);
          box(body,a,4.182,-.04,.317,.322,2.08);
          for(const u of [-.734,.734])bead(neon,a,4.11,u,.14,.287);
        }
        box(body,0,4.18,-.052,4.92,.201,1.998);
        box(trim,0,4.33,-.077,4.692,.111,1.804);
        box(ink,0,4.098,.944,4.779,.565,.159);
        for(const y of [3.808,4.396])box(gold,0,y,.936,4.832,.049,.195);
        box(neon,0,3.988,.111,4.123,.063,.179,light);
        caption(0,4.084,1.03,4.64,.445,i,title,neon);
        if(i===0){
          // A matched pair of framed prints and a rack of mounted studies.
          for(const t of [-1,1]){
            const a=t*1.034;
            frameArt(a,2.41,-.26,1.764,2.155,t===1?1:0);
            for(const h of [-1,1])box(gold,a+h*.57,1.258,-.278,.071,.41,.057);
          }
          for(let k=0;k<5;k++)frameArt(-1.562+k*.78,1.43,.788,.556,.651,(k+1)%6);
        }else if(i===1){
          // Small tabletop kingdom with towers, crenellations and flags.
          box(0x42796d,0,1.203,0,3.85,.223,1.697);
          for(const l of [-1,1]){
            for(const v of [-1,1]){
              const a=l*1.445,b=.56*v;
              pipe(0x7e919f,a,1.802,b,.308,1.031);
              pipe(brass,a,2.315,b,.349,.111);
              part('gem',trim,a,2.358,b,.448,.613,.448,solid,0,pi/4);
              pipe(gold,a,3.063,b,.022,.396);
              box(neon,a+.14,3.191,b,.283,.131,.03,light);
            }
            box(steel,l*.814,1.589,.486,1.052,.569,.193);
            for(let n=0;n<5;n++)box(gold,l*(.424+.195*n),1.927,.486,.128,.18,.183);
          }
          pipe(0xbfa497,0,1.979,-.416,.502,1.375);
          for(let k=0;k<10;k++)box(brass,.461*sin(k*tau/10),2.723,-.416+.461*cos(k*tau/10),.134,.164,.166);
          box(ink,0,1.789,.098,.39,.86,.056);
          bead(neon,0,2.061,.146,.081,.142);
        }else if(i===2){
          for(const t of [-1,1]){
            box(ink,1.576*t,2.102,-.084,.735,1.994,.653);
            for(const y of [1.649,2.541]){
              axis(trim,1.576*t,y,.272,.331,.113);
              axis(ink,1.576*t,y,.334,.239,.039);
              axis(neon,1.576*t,y,.366,.071,.037,light);
            }
          }
          moving(0,2.47,0,(q,t)=>q.rotation.z=-.685*t,()=>{
            axis(ink,0,0,0,1.042,.108);
            for(const r of [.603,.811,.997])ring(trim,0,0,.064,r,solid);
            axis(gold,0,0,.083,.427,.073);
            axis(body,0,0,.124,.19,.053);
            box(neon,0,.32,.128,.224,.062,.021,light);
          });
          for(let k=0;k<19;k++){
            moving((k-9)*.116,1.146,.775,(q,t)=>q.scale.y=.47+.32*sin(k*.63+t*3.6)+.12*sin(8*t-k),()=>{
              box(neon,0,.334,0,.074,.668,.061,light);
            });
          }
        }else if(i===3){
          for(let j=-1;j<=1;j++){
            const h=j?1.83:2.22,w=j?.926:1.437;
            pipe(steel,1.369*j,1.27,.09,.392,.322);
            pipe(neon,1.369*j,1.459,.09,.362,.041,light);
            moving(1.369*j,2.598,j?.08:-.154,(q,t)=>{
              q.position.y=.085*sin(1.74*t+j);q.rotation.y=.32*sin(.86*t+j);
            },()=>{
              box(ink,0,0,0,w,h,.101);
              box(trim,0,0,.056,w-.086,h-.13,.034);
              box(neon,0,h*.396,.088,w*.712,.038,.029,light);
              for(let n=0;n<6;n++){
                const x=(n%2-.5)*w*.403,y=.36-.426*Math.floor(n/2);
                box([0x594db0,0xfca262,0x119ca1][n%3],x,y,.09,.299,.291,.043);
                bead(n%2?ivory:ice,x,y,.144,.059,.087);
              }
            });
          }
        }else if(i===4){
          // Exploded voxel sculpture and its drafting grid.
          for(let k=-4;k<=4;k++){
            box(trim,k*.409,2.391,-.715,.021,2.089,.022,light);
            box(trim,0,2.391+k*.261,-.715,3.28,.018,.022,light);
          }
          moving(0,2.475,.016,(q,t)=>{q.rotation.set(.48,t*.49,.336);},()=>{
            for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
              box([body,trim,brass,neon][(a*a+2*b*b+c+4)%4],a*.438,b*.438,c*.438,.375,.375,.375);
            }
          });
          for(const t of [-1,1])for(let j=0;j<4;j++){
            box(t>0?gold:steel,t*(1.067+j*.272),1.379+j*.083,.265,.176,.568+j*.166,.167);
            box(neon,t*(1.067+j*.272),1.688+j*.166,.265,.176,.051,.167,light);
          }
        }else{
          for(let k=-4;k<=4;k++){
            const a=k*.476,h=.12+.38*Math.abs(sin(k*1.3));
            box(steel,a,1.154+h/2,-.109,.478,h,1.252);
            box(trim,a,1.189+h,-.109,.479,.09,1.255);
            if(k===0)continue;
            pipe(gold,a,1.438+h,-.317,.048,.496);
            for(let n=0;n<3;n++)part('gem',n===2?0x6fffbd:malachite,a,1.638+h+n*.244,-.317,.27-.044*n,.457,.294);
          }
          moving(0,2.906,-.327,(q,t)=>{q.rotation.y=t*.51;q.position.y=sin(t*.95)*.112;},()=>{
            oval(0x1e90aa,0,0,0,.582,.582,.582);
            ring(neon,0,0,0,.843,light,1.07);
            ring(brass,0,0,0,.672,solid,-.6);
          });
        }
      });
      visitor(x+s*2.947,z+.39,-s*pi/2,i,i%2?night:body);
      fair(s,z+1.441,i,trim);
      pennant(s*2.489,z+1.29,5.965+(i%3)*.327,trim,i);
      carrying(x-s*1.473,z+2.197,pi-s*.637,i+3,i%2?0xe17447:0x0c7685,true);
      if(i%2===1)visitor(x+.965,z+2.214,pi+.122,i,0x844d92);
      if(j!==1)plant(x+3.462*s,z-1.209,.91);
    }
    visitor(2.163,-8.437,pi*.25,2,0x326691);
    visitor(-2.368,-15.622,-pi*.246,1,0x963754);
    for(const s of [-1,1]){
      carrying(s*5.92,-22.113,-s*.801+pi,4+s,0xa8416a,true);
      plant(s*3.324,-22.248,.989);
      for(let i=0;i<5;i++)pennant(s*(6.979+.278*i),-2.857-4.428*i,6.677-.251*i,
        themes[(i+(s<0?1:0))%6][1],2*i+s);
    }
    // A floating prism and a triptych form the end of the sightline.
    for(const s of [-1,1]){
      frameArt(8.361*s,3.97,-depth+.114,4.788,5.857,s>0?2:4);
      for(let j=-4;j<=4;j++){
        const x=s*(3.643+.441*j),h=6.89-.945*Math.abs(j);
        box(j%2?steel:0x613862,x,4.87,-depth+.104,.347,h,.18);
        box(j%2?ice:0xf7a4d7,x,4.87,-depth+.202,.056,h-.288,.04,light);
      }
    }
    for(const [r,c] of [[3.643,0xffc896],[3.48,gold],[2.989,0x7eb2ff]]){
      ring(c,0,4.952,-depth+.396,r,c===gold?solid:light);
    }
    for(let n=0;n<32;n++){
      const a=n*tau/32;
      box(n%2?gold:ivory,sin(a)*3.248,4.952+cos(a)*3.248,-depth+.386,.059,n%4?.152:.403,.073,n%4?solid:light,0,0,-a);
    }
    moving(0,5.072,-depth+2.38,(q,t)=>{q.rotation.y=t*.417;q.position.y=.168*sin(t);},()=>{
      part('gem',0x8145ce,0,0,0,1.281,2.028,1.281,solid);
      part('gem',0x90eeff,0,0,0,1.468,2.227,1.468,glass,0,pi/4);
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        bead(i%2?0x71dcff:0xf7a7e4,1.54*cos(a),.323*sin(2*a),1.54*sin(a),.106,.443);
      }
      ring(ice,0,0,0,2.016,light,1.27);
      ring(0xffa7c9,0,0,0,2.145,light,-1.281);
    });
    // Stepped roof ribs, illuminated skylights and a suspended constellation.
    for(let i=0;i<7;i++){
      const z=-(i+.5)*depth/7;
      for(const s of [-1,1]){
        box(0x47305e,8.231*s,height-.333,z,9.46,.419,3.08);
        for(const x of [4.59,8.41,11.5])box(x===8.41?gold:ice,x*s,height-.562,z,.097,.054,2.928,x===8.41?solid:light);
        box(steel,s*3.422,height-.409,z,.388,.763,depth/7);
        box(tint,s*3.217,height-.487,z,.076,.129,depth/7,light);
      }
    }
    for(let i=0;i<11;i++){
      const z=-1.36-i*1.882,a=.508*i;
      for(const s of [-1,1]){
        const x=2.24*s*cos(a),y=height-2.173+s*.751*sin(a);
        pipe(gold,x,(height+y)/2,z,.019,height-y);
        bead(s<0?ice:0xffbad6,x,y,z,.198,.476);
        bead(gold,x,y+.409,z,.114,.21,solid);
      }
    }
  }
  const surface=new T.PlaneGeometry(width,depth);surface.rotateX(-pi/2);surface.translate(0,0,-depth/2);
  group.add(new T.Mesh(surface,new T.MeshBasicMaterial({map:marble(bank,width,depth,shadows)})));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(illustrations,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  group.add(new T.Mesh(geo,new T.MeshBasicMaterial({map})));
  const animated=[],temp=new T.Matrix4(),color=new T.Color();
  for(const {shape,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(forms[shape],mat,items.length),active=[];
    items.forEach(({m,joint,color:tint},i)=>{
      if(joint)active.push({m,joint,i});else mesh.setMatrixAt(i,m);
      mesh.setColorAt(i,color.set(tint));
    });
    if(active.length){
      mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      animated.push({mesh,active});
    }
    group.add(mesh);
  }
  function tick(t){
    for(const move of motions)move(t);
    for(const {mesh,active} of animated){
      for(const {m,joint,i} of active)mesh.setMatrixAt(i,temp.multiplyMatrices(joint,m));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);return tick;
}
