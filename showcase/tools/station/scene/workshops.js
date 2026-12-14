import * as T from 'three';

const {PI:pi,sin,cos}=Math,tau=2*pi;
const black=0x091324,steel=0x263a54,panel=0x47617b,white=0xddebf2,brass=0xc47332,
  orange=0xe9671b,blue=0x176dc9,cyan=0x69ecff,mint=0x65ffcb,amber=0xffbd54,light=0xfff1c6;

function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}
// The berth windows face two sides of the same banded planet.
function horizon(g,w,h,yard){
  let seed=79;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sky=g.createLinearGradient(0,0,w,h);
  sky.addColorStop(0,'#070f2c');sky.addColorStop(.48,yard?'#401937':'#24316a');sky.addColorStop(1,'#081b37');
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  for(let i=0;i<1500;i++){
    g.fillStyle=i%4?'#d5ebffa9':'#ffdcaa';
    const r=.5+rand()**5*2.3;
    g.fillRect(w*rand(),h*rand(),r,r);
  }
  g.translate(w*(yard?.49:.59),h*.79);g.rotate(yard?-.18:.23);
  const r=h*.64;
  const halo=g.createRadialGradient(0,0,r*.96,0,0,r*1.39);
  halo.addColorStop(0,yard?'#ffb153':'#5feaff');halo.addColorStop(.16,yard?'#e3542988':'#586aff87');
  halo.addColorStop(1,'#00000000');g.fillStyle=halo;g.fillRect(-2*r,-2*r,4*r,4*r);
  g.beginPath();g.arc(0,0,r,0,tau);g.clip();
  g.fillStyle=yard?'#df815b':'#2471ae';g.fillRect(-r,-r,r*2,r*2);
  for(let j=-r;j<r;j+=2){
    const band=sin(j*.061)+.32*cos(.12*j);
    g.beginPath();
    for(let x=-r;x<=r;x+=4)g.lineTo(x,j+x*x/(r*9)+4*sin(x*.021+j*.019)+2*sin(x*.05-.04*j));
    g.strokeStyle=band>0?(yard?'#fff5bd':'#afffff'):(yard?'#882948':'#4c2691');
    g.globalAlpha=.12+.45*rand()*Math.abs(band);g.lineWidth=3;g.stroke();
  }
  g.globalAlpha=1;
  const shadow=g.createRadialGradient(-r*.41,-r*1.19,0,0,0,r*2.08);
  shadow.addColorStop(0,'#fffce3');shadow.addColorStop(.22,'#ffe5c222');
  shadow.addColorStop(.53,'#100d38ce');shadow.addColorStop(.9,'#010a23');
  g.fillStyle=shadow;g.fillRect(-r,-r,2*r,2*r);
  g.beginPath();g.arc(0,0,r-2,0,tau);g.lineWidth=6;g.strokeStyle=yard?'#ffdf97':'#8ce5ff';g.stroke();
}

export function workshops(group,id,{width,depth,height},block){
  if(id!=='projects'&&id!=='machines')return null;
  const yard=id==='projects',W=width/2,H=height,D=depth,C=-D/2;
  const edge=yard?amber:mint,trim=yard?orange:blue;
  const metal=new T.MeshStandardMaterial({roughness:.56,metalness:.26,flatShading:true});
  const lit=new T.MeshBasicMaterial({toneMapped:false});
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,10),
    pebble=new T.IcosahedronGeometry(1),globe=new T.SphereGeometry(1,14,8);
  const tmp=new T.Object3D(),joint=new T.Object3D(),color=new T.Color(),matrix=new T.Matrix4();
  const batches=new Map(),motions=[],movers=[];
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0);
  let pivot=null;
  function move(fn,build){
    const old=pivot;
    pivot={fn,matrix:new T.Matrix4()};motions.push(pivot);
    build();pivot=old;
  }
  function put(shape,c,x,y,z,w,h,d,on=false,yaw=0,pitch=0,roll=0){
    const key=shape.id*4+(on?2:0)+(pivot?1:0);
    if(!batches.has(key))batches.set(key,{shape,mat:on?lit:metal,items:[]});
    tmp.position.set(x,y,z);
    if(yaw?.isQuaternion)tmp.quaternion.copy(yaw);
    else tmp.rotation.set(pitch,yaw,roll,'YXZ');
    tmp.scale.set(w,h,d);tmp.updateMatrix();
    batches.get(key).items.push({c,pivot,m:tmp.matrix.clone()});
  }
  const box=(...args)=>put(cube,...args),rod=(c,x,y,z,r,h,on=false,tilt=0)=>put(round,c,x,y,z,r,h,r,on,0,tilt);
  const dot=(c,x,y,z,r,on=false)=>put(pebble,c,x,y,z,r,r,r,on);
  function beam(c,a,b,w,on=false){
    const turn=vec(...b).sub(vec(...a)),length=turn.length();
    const q=new T.Quaternion().setFromUnitVectors(up,turn.normalize());
    box(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,length,w,on,q);
  }
  function plaque(w,h,x,y,z,mat,horizontal=false){
    const obj=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    obj.position.set(x,y,z);if(horizontal)obj.rotation.x=-pi/2;group.add(obj);
  }
  function island(x,z,w,d){
    block(x,z,w,d);
    box(black,x,.083,z,w,.17,d);
    box(panel,x,.18,z,w-.08,.043,d-.08);
    for(const s of [-1,1]){
      box(edge,x+s*(w/2-.09),.208,z,.071,.019,d-.19,true);
      box(brass,x,.208,z+s*(d/2-.09),w-.21,.019,.072);
    }
  }
  // Fine floor joins, inset running lights, and soft pools under each work bay.
  plaque(width,D,0,0,C,paint(1024,1024,(g,w,h)=>{
    g.scale(w/width,h/D);g.translate(W,D);
    g.fillStyle=yard?'#192535':'#102039';g.fillRect(-W,-D,width,D);
    for(let z=-3;z>-D;z-=6)for(const x of [-7,0,7]){
      const spot=g.createRadialGradient(x,z,0,x,z,5);
      spot.addColorStop(0,yard?'#bb97685c':'#45d8f957');spot.addColorStop(1,'#519dff00');
      g.fillStyle=spot;g.fillRect(x-5,z-5,10,10);
    }
    for(let z=-D;z<0;z+=2)for(let x=-W;x<W;x+=2){
      g.lineWidth=.031;g.strokeStyle='#060e22';g.strokeRect(x,z,2,2);
      g.strokeStyle='#8cabb337';g.strokeRect(x+.07,z+.07,1.86,1.86);
      g.fillStyle='#060e21';g.fillRect(x+.17,z+.17,.11,.06);
    }
    for(const s of [-1,1]){
      for(let i=0;i<D*4;i++){
        g.fillStyle='#08142b';g.fillRect(s*1.7-.135,-i*.25,.27,.16);
        g.fillStyle=i%6?'#b8ccd2':yard?'#ffbe54':'#53f5e0';
        g.fillRect(s*1.45,-i*.25,.041,.244);
      }
      for(let i=0;i<D;i+=4){
        g.fillStyle=yard?'#e9b66f':'#61d6bd';g.fillRect(s*1.26,-i-1.5,.11,.55);
        g.strokeStyle='#c8d7e875';g.lineWidth=.06;g.beginPath();g.moveTo(0,-i-2);g.lineTo(s*.41,-i-1.7);g.stroke();
      }
    }
  }),true);
  box(black,0,H+.054,C,width,.105,D);
  plaque(width,H,0,H/2,-D,paint(1536,768,(g,w,h)=>horizon(g,w,h,yard)));
  const bays=yard?6:5;
  for(const s of [-1,1]){
    box(steel,(W+.07)*s,H/2,C,.14,H,D);
    for(const u of [2.5,6.5,W-1.1]){
      box(steel,u*s,H-.21,C,.51,.42,D);
      box(u===6.5?light:edge,u*s,H-.43,C,.14,.038,D,true);
    }
    for(const y of [.11,2.3,3.1,H-1.4]){
      box(black,(W-.08)*s,y,C,.16,.38,D);
      box(y===3.1?edge:panel,(W-.18)*s,y,C,.077,.078,D,y===3.1);
    }
    for(let i=0;i<bays;i++){
      const z=-(i+.5)*D/bays;
      box(black,(W-.06)*s,6.09,z,.14,4.8,4.17);
      for(let k=0;k<8;k++)box(i%2?panel:steel,(W-.15)*s,4.27+k*.5,z,.15,.35,3.89);
      box(trim,(W-.27)*s,6.14,z+1.79,.07,4.52,.23);
      box(cyan,(W-.22)*s,2.35,z,.15,.19,2.75,true);
      box(steel,(W-.29)*s,H/2,z-2.13,.58,H,.53);
      beam(trim,[(W-.3)*s,H-3.8,z-2.13],[(W-3.8)*s,H-.4,z-2.13],.26);
      beam(edge,[(W-.42)*s,H-4.25,z-2.13],[(W-4.4)*s,H-.42,z-2.13],.11,true);
      for(const k of [-1,1])box(light,4.61*s,H-.18,z+k*.48,2.29,.14,.28,true);
      if(s>0)box(panel,0,H-.33,z-2.13,width-.2,.42,.26);
    }
    for(const x of [3.6,8.61,W-.56]){
      box(black,x*s,H/2,-D+.15,.34,H,.3);
      box(steel,(x+.13)*s,H/2,-D+.33,.12,H,.11);
    }
    beam(steel,[s*9,H-.27,-D+.23],[s*(W-.31),H-4.57,-D+.23],.46);
  }
  for(const y of [.22,H-.22]){
    box(black,0,y,-D+.14,width,.44,.26);
    box(edge,0,y,-D+.31,width,.079,.08,true);
  }

  function worker(x,z,angle,suit,n){
    const skin=[0x9c5334,0xedae89,0x6f3929,0xc47b48][n%4];
    block(x,z,.65,.58);
    move((node,t)=>{
      node.position.set(x,0,z);node.rotation.y=angle+.099*sin(t*(1.18+.057*n)+x+.51*z);
    },()=>{
      for(const s of [-1,1]){
        box(black,s*.132,.087,.055,.205,.174,.36);
        box(steel,s*.132,.45,0,.184,.69,.22);
        box(suit,s*.246,1.23,0,.123,.34,.19,false,0,.23,s*.19);
        beam(suit,[s*.278,1.085,.056],[s*.171,1.19,.27],.113);
        dot(skin,s*.171,1.19,.27,.074);
      }
      box(suit,0,1.06,0,.4,.6,.26);
      box(black,0,.855,0,.43,.087,.292);
      box(steel,0,1.125,-.174,.319,.409,.119);
      box(black,0,1.146,-.241,.248,.256,.058);
      for(let i=0;i<3;i++)box(i===2?cyan:panel,0,1.064+i*.079,-.275,.188,.037,.029,i===2);
      for(const s of [-1,1]){
        box(white,s*.136,.498,.116,.135,.056,.036);
        box(steel,s*.218,.872,0,.094,.134,.192);
      }
      box(edge,0,1.28,0,.416,.048,.27,true);
      box(skin,0,1.429,0,.149,.178,.155);
      box(black,0,1.171,.29,.326,.046,.215,false,0,.52);
      box(cyan,0,1.194,.303,.284,.014,.171,true,0,.52);
    });
    move((node,t)=>{
      node.position.set(x,0,z);
      node.rotation.y=angle+.474*sin(t*(.727+n*.067)+x+z);
    },()=>{
      for(const s of [-1,1])dot(black,s*.148,1.56,0,.057);
      put(globe,skin,0,1.549,0,.161,.184,.17);
      put(globe,white,0,1.669,-.017,.187,.111,.191);
      rod(suit,0,1.63,.038,.204,.041);
      box(black,0,1.572,.14,.265,.068,.063);
      box(cyan,0,1.565,.173,.191,.021,.017,true);
    });
  }
  function chest(x,z,y,c){
    box(c,x,y+.45,z,1.15,.9,1.06);box(steel,x,y+.885,z,1.18,.085,1.08);
    for(const s of [-1,1]){
      box(black,x+s*.41,y+.46,z,.078,.954,1.13);
      box(brass,x+s*.41,y+.71,z+.574,.109,.117,.037);
    }
    box(white,x,y+.27,z+.534,.47,.072,.019);
  }
  // A survey vessel is built from octagonal sections. Separate side panels,
  // window bands and unfinished tail frames keep its profile readable up close.
  function vessel(){
    const x=-6.62,y=3.62,z=-14.31;
    island(x,z-1.35,8.83,20.2);
    const positions=[],colors=[],tone=new T.Color();
    function face(c,a,b,d,e){
      tone.set(c);
      for(const point of [a,b,d,a,d,e]){
        positions.push(...point);colors.push(tone.r,tone.g,tone.b);
      }
    }
    const rings=[[8.21,.86,.64,.11],[7.83,1.05,.78,.07],[5.92,1.52,1.03,0],
      [4.96,1.76,1.19,0],[2.57,2.05,1.55,0],[1.77,2.09,1.58,0],
      [-2.4,2.09,1.58,0],[-3.2,2.09,1.58,0],[-5.6,1.97,1.46,0]];
    const corners=[[-.66,1],[.66,1],[1,.43],[1,-.48],[.7,-1],[-.7,-1],[-1,-.48],[-1,.43]];
    const point=(i,k)=>{
      const [dz,w,h,lift]=rings[i],[u,v]=corners[k%8];return [x+w*u,y+h*v+lift,z+dz];
    };
    for(let k=0;k<8;k++){
      for(let i=0;i<rings.length-1;i++){
        const c=i===0||i===2||i===6?orange:k===4?steel:k===2||k===6?0x94b1c2:white;
        face(c,point(i,k),point(i,k+1),point(i+1,k+1),point(i+1,k));
      }
      face(steel,point(0,k),point(0,k+1),[x,y,z+8.21],[x,y,z+8.21]);
      for(const i of [4,5,8])beam(steel,point(i,k),point(i,k+1),.081);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.49})));
    box(black,x,y+.14,z+8.223,1.24,.57,.06);
    for(const s of [-1,1]){
      box(steel,x+s*.71,y+.14,z+8.226,.166,.61,.069);
      for(const dy of [-.18,0,.18])dot(light,x+s*.71,y+.14+dy,z+8.269,.061,true);
      beam(white,[x+s*.19,y+2.37,z+4.96],[x+s*.27,y+1.1,z+7.31],.078);
    }
    box(cyan,x,y+.14,z+8.27,1.05,.11,.046,true);
    put(globe,steel,x,y+1.22,z+4.75,1.37,.99,2.52);
    put(globe,0x115a83,x,y+1.39,z+4.89,1.36,.99,2.52,true);
    for(const dz of [3.42,4.65,5.23]){
      for(let i=0;i<8;i++){
        const p=k=>[x+1.39*cos(k*pi/8),y+1.33+.91*sin(k*pi/8),z+dz];
        beam(steel,p(i),p(i+1),.074);
      }
    }
    for(const s of [-1,1]){
      // Exposed engine plumbing, nacelle cowls and hull access lights.
      box(steel,x+2.23*s,y-.28,z-.18,1.96,.46,9.89);
      const u=x+3.09*s;
      for(const [dz,r,len,c,on] of [[4.04,.49,1.23,steel],[4.69,.36,.11,cyan,true],
        [3.34,.66,.51,orange],[1.24,.73,3.81,white],[-1.38,.68,1.32,steel],
        [-2.37,.73,.64,orange],[-4.65,.81,3.95,white],[-6.6,.85,.34,steel],[-6.84,.67,.27,cyan,true]])
        rod(c,u,y,z+dz,r,len,on,pi/2);
      for(let j=0;j<9;j++){
        const v=z-5.48+.234*j;
        box(steel,u+s*.795,y,v,.087,.494,.127);
        box(j%3?orange:cyan,u+s*.846,y+.046,v,.026,.205,.088,j%3===0);
      }
      for(const dz of [-5.8,-3.24,1.19,2.8])rod(steel,u,y,z+dz,.856,.093,false,pi/2);
      for(let i=0;i<7;i++){
        box(black,x+s*2.104,y+.31,z+1.35-i*.55,.06,.41,.47);
        box(cyan,x+s*2.143,y+.31,z+1.35-i*.55,.025,.28,.344,true);
      }
      for(let i=0;i<5;i++)rod(i%2?brass:panel,x+s*(.11+i*.23),y,z-7.13,.2,3.61,false,pi/2);
      rod(steel,x+s*.9,y,z-8.6,.89,.74,false,pi/2);
      rod(cyan,x+s*.9,y,z-8.99,.71,.07,true,pi/2);
      for(const [rx,rz] of [[x+s*.9,z-9.041],[u,z-6.993]]){
        rod(black,rx,y,rz,.548,.07,false,pi/2);
        rod(blue,rx,y,rz-.05,.37,.06,true,pi/2);
        rod(light,rx,y,rz-.09,.143,.033,true,pi/2);
        for(let j=0;j<8;j++){
          const a=j*pi/4;
          box(steel,rx+cos(a)*.512,y+sin(a)*.512,rz-.046,.205,.085,.085,false,0,0,a);
        }
      }
      box(panel,x+s*1.53,2.514,z-6.83,.58,.92,5.73);
      box(steel,x+s*1.73,2.405,z+2.7,.61,.92,8.13);
      for(const dz of [-7,-.73,5.19]){
        box(steel,x+1.73*s,1.11,z+dz,.69,1.8,.9);
        box(orange,x+1.73*s,1.91,z+dz,.79,.33,.99);
        beam(brass,[x+2.61*s,.31,z+dz],[x+1.73*s,1.8,z+dz],.19);
      }
      for(let i=0;i<3;i++){
        const dz=z-6.08-i*1.02;
        for(let j=0;j<4;j++){
          const pt=k=>[x+2.04*s*sin(k*pi/4),y+1.53*cos(k*pi/4),dz];
          beam(orange,pt(j),pt(j+1),.14);
        }
      }
    }
    // The suspended service head traverses the unfinished ribs.
    move((o,t)=>o.position.set(x,y,z-7.2+.94*sin(t*.73)),()=>{
      for(const s of [-1,1]){
        box(steel,s*2.73,3.47,0,.18,5.33,.17);
        box(orange,s*2.42,1.04,0,.71,.57,.41);
        box(cyan,s*2.07,1.04,0,.117,.31,.16,true);
      }
      box(brass,0,6.12,0,6.46,.46,.55);
      box(amber,0,5.9,0,5.13,.093,.56,true);
    });
    for(let j=0;j<13;j++)move((o,t)=>{
      const u=(t*1.64+j*.169)%1;
      o.position.set(x+2.07+.93*sin(j*3.4)*u,y+1.01+.63*u-3.21*u*u,z-7.22+.94*sin(t*.73)+u*sin(j*6.51));
      o.scale.setScalar(1-u);
    },()=>box(j%3?amber:cyan,0,0,0,.045,.21,.045,true,0,.55,j*.49));
  }
  function shipyard(){
    vessel();
    // Overhead travelling bridge with a paired sling and a suspended cargo module.
    for(const x of [-10.31,-3.19,3.31,10.62]){
      box(steel,x,H-1.41,C,.62,.56,D);
      box(orange,x,H-1.76,C,.76,.16,D);
      for(let i=0;i<7;i++)box(panel,x,H-.82,-2-i*4.6,.28,1.48,.47);
    }
    for(const z of [-5.69,-14,-24.5]){
      box(orange,0,H-2.11,z,width-1.5,.64,.64);
      for(let i=0;i<42;i++)box(black,-12.31+.6*i,H-2.09,z+.33,.25,.61,.035,false,0,0,.41);
      box(light,0,H-2.43,z,4.27,.09,.21,true);
    }
    island(7.1,-14,6.4,5.6);
    move((o,t)=>o.position.set(7.2+1.05*sin(t*.44),0,-14),()=>{
      box(steel,0,H-2.5,0,3.1,.55,1.74);
      for(const s of [-1,1]){
        rod(brass,s*.95,H-2.63,0,.36,1.93,false,pi/2);
        for(const k of [-1,1])beam(white,[s*.95,H-2.71,k*.62],[s*1.22,5.37,k*.92],.047);
      }
      box(orange,0,4.42,0,2.94,1.92,2.35);
      for(let j=-4;j<=4;j++)box(j%4?brass:steel,j*.31,4.41,0,.133,2.04,2.41);
      for(const y of [3.53,5.32])box(black,0,y,0,3.11,.15,2.48);
      box(white,0,4.41,1.233,1.01,.41,.045);
    });
    for(const x of [5,6.42,7.84,9.26])chest(x,-15.63,.2,x<7?steel:orange);
    island(6.55,-22.65,7.26,4.75);
    for(let n=0;n<4;n++){
      const x=4.22+n*1.54;
      chest(x,-23.3,.2,n%2?brass:panel);
      if(n<3)chest(x,-23.3,1.14,n%2?panel:orange);
      rod(steel,x,.71,-21.35,.456,1.03);
      rod(amber,x,1.21,-21.35,.47,.093,true);
    }
    worker(-2.31,-8.91,-1.49,orange,1);worker(-2.2,-20.24,-1,blue,2);
    worker(5.36,-10.32,2.88,orange,0);worker(8.31,-20.02,pi,white,3);
  }
  function racks(x,z,phase){
    island(x,z,4.66,2.25);
    for(let k=0;k<3;k++){
      const u=x+(k-1)*1.42;
      box(black,u,1.87,z,1.32,3.33,1.64);
      box(panel,u,3.52,z,1.36,.11,1.71);
      for(const s of [-1,1]){
        const v=z+s*.841;
        box(steel,u,1.83,v,1.21,3.11,.09);
        for(let j=0;j<10;j++){
          const y=.53+.288*j;
          box(black,u,y,v+.06*s,1.16,.234,.07);
          box(j%2?blue:panel,u-.13,y,v+.108*s,.69,.09,.026);
          box((k+j+phase)%4?mint:amber,u+.46,y,v+.108*s,.087,.073,.023,true);
        }
        for(const d of [-1,1])box(cyan,u+d*.628,1.84,v,.041,3.11,.088,true);
        for(const j of [0,1,2]){
          const a=u+.21*(j-1);
          beam(j===1?mint:blue,[a,3.5,z+.47*s],[a,4.26,z+.65*s],.072,j===1);
          beam(j===1?mint:blue,[a,4.26,z+.65*s],[x,5.62,z],.069,j===1);
        }
      }
    }
    for(const s of [-1,1]){
      rod(steel,x+.18*s,7.69,z,.157,5.5);
      for(let j=0;j<9;j++)rod(edge,x+.18*s,5.41+j*.53,z,.17,.073,true);
    }
    move((o,t)=>o.position.set(x,1.83+1.23*sin(t*1.63+phase),z),()=>{
      for(const s of [-1,1])box(cyan,0,0,s*.971,4.01,.041,.035,true);
    });
  }
  function tender(x,z,body){
    island(x,z,7.45,8.68);
    for(const s of [-1,1]){
      box(steel,x+s*2.72,1.04,z,.48,1.76,6.23);
      box(body,x+s*2.72,1.95,z,.57,.16,6.51);
      for(const j of [-1,1]){
        beam(brass,[x+s*2.69,1,z+j*1.42],[x+s*.68,2.38,z+j*1.42],.29);
        rod(mint,x+s*2.72,2.11,z+j*2.91,.12,.28,true);
      }
    }
    put(globe,white,x,2.94,z,1.83,1.67,3.12);
    put(globe,body,x,3.18,z+.84,1.71,1.57,2.58);
    put(globe,0x075077,x,3.48,z+1.43,1.53,1.19,2.06,true);
    rod(steel,x,2.96,z-.51,1.89,.48,false,pi/2);
    rod(mint,x,2.96,z-.46,1.914,.079,true,pi/2);
    for(const s of [-1,1]){
      rod(steel,x+1.79*s,2.78,z-.5,.61,3.83,false,pi/2);
      rod(body,x+1.79*s,2.78,z+1.37,.64,.48,false,pi/2);
      rod(light,x+1.79*s,2.78,z+1.64,.41,.061,true,pi/2);
      rod(cyan,x+1.79*s,2.78,z-2.44,.47,.11,true,pi/2);
      beam(white,[x+s*.25,4.59,z+1.23],[x+s*.49,3.4,z+3.37],.093);
      box(steel,x+s*.54,2.75,z+3.038,.46,.267,.46);
      box(mint,x+s*.54,2.75,z+3.289,.245,.085,.056,true);
      for(const v of [z-1.92,z+1.01])rod(body,x+s*1.79,2.78,v,.661,.168,false,pi/2);
      for(let i=-3;i<=3;i++){
        const v=z+i*.74;
        box(black,x+s*2.963,1.21,v,.062,.75,.616);
        box(i%3?panel:mint,x+s*3.01,1.31,v,.05,.148,.315,i%3===0);
      }
      box(black,x+s*2.72,1.19,z+3.11,.387,1.07,.087);
      for(const u of [-1,0,1])box(light,x+s*2.72,1.29+u*.245,z+3.16,.287,.087,.046,true);
    }
  }
  function docks(){
    for(const s of [-1,1]){
      tender(6.57*s,-17,s<0?orange:blue);
      for(let k=0;k<3;k++){
        const x=(4.4+2.2*k)*s;
        for(const l of [-1,1])rod(l>0?mint:blue,x+l*.26,6.4,-17,.062,5.38,l>0);
        box(panel,x,7.72,-17,1.02,1.03,1.02);
        beam(steel,[x,3.8,-17],[x+(k===1?0:k===0?.68:-.68)*s,2.88,-17],.22);
        box(steel,x,3.73,-17,.741,.369,.57);
        rod(steel,x,9.83,-17,.128,2.52);
        for(let i=0;i<4;i++)box(cyan,x,7.38+i*.24,-17,1.045,.056,1.045,true);
      }
      racks(s*6.46,-9.29,s+1);
      worker(s*4.69,-11.49,-s*1.76,blue,s+1);
    }
    racks(-6.46,-4.16,1);
    worker(-3.16,-4.18,-1.58,white,3);
  }
  // Pairs of runners transfer small bins above head height between the work bays.
  // Z stays in the service aisle between the hull and the main bridge cranes.
  function courier(z,index){
    const c=index===1?blue:orange;
    move((o,t)=>{
      const phase=t*(.62+index*.087)+index*2.6;
      o.position.set((yard?1.22:1.65)*sin(phase),3.42+.172*cos(phase*2),z+1.18*cos(phase));
      o.rotation.set(.043*sin(phase),-phase,.072*cos(phase));
    },()=>{
      box(black,0,0,0,.74,.184,.54);
      box(c,0,.11,0,.49,.084,.438);
      box(cyan,0,.022,.281,.331,.046,.012,true);
      box(index===1?brass:panel,0,-.34,0,.62,.464,.444);
      for(const s of [-1,1]){
        box(white,s*.21,-.323,0,.06,.5,.463);
        for(const a of [-1,1]){
          beam(steel,[0,0,0],[s*.503,0,a*.321],.075);
          rod(black,s*.503,.036,a*.321,.177,.189);
          rod(edge,s*.503,-.063,a*.321,.148,.023,true);
          rod(mint,s*.503,-.108,a*.321,.084,.062,true);
        }
      }
    });
  }
  function cart(x,z,c,spooled=false){
    block(x,z,1.28,1.86);
    box(black,x,.307,z,1.18,.171,1.74);
    box(c,x,.409,z,1.228,.092,1.743);
    for(const s of [-1,1]){
      for(const a of [-1,1]){
        put(round,black,x+s*.52,.155,z+a*.59,.155,.163,.155,false,0,0,pi/2);
        put(round,steel,x+s*.607,.155,z+a*.59,.084,.036,.084,false,0,0,pi/2);
      }
      rod(steel,x+.486*s,.719,z+.768,.043,.723);
      box(edge,x+s*.59,.313,z,.031,.048,1.74,true);
      box(white,x+s*.37,.407,z-.882,.17,.064,.033);
    }
    beam(black,[x-.49,1.081,z+.768],[x+.49,1.081,z+.768],.09);
    if(spooled){
      for(let k=0;k<3;k++){
        const v=z+.446-k*.485;
        for(const d of [-1,1])put(round,panel,x+d*.46,.744,v,.278,.087,.278,false,0,0,pi/2);
        for(let j=-5;j<=5;j++)put(round,j%3===0?mint:c,x+.076*j,.744,v,.213,.069,.213,j%3===0,0,0,pi/2);
      }
    }else{
      chest(x,z-.169,.456,c);
      for(let i=0;i<4;i++)box(i%2?steel:brass,x+.06*i,1.435+i*.064,z-.19,.74,.061,.46,false,.12*i);
    }
  }
  function toolwall(x,z){
    island(x,z,1.81,3.76);
    const dir=-Math.sign(x);
    box(steel,x,.724,z,1.35,1.076,3.454);
    box(black,x,1.273,z,1.516,.136,3.52);
    box(trim,x-dir*.62,1.844,z,.161,1.253,3.393);
    for(let i=0;i<7;i++){
      const v=z+(i-3)*.449;
      box(i%2?panel:black,x+dir*.682,.771,v,.06,.854,.393);
      for(const h of [.532,.914])box(brass,x+dir*.73,h,v,.067,.048,.28);
      const size=.29+.159*sin(2*i);
      box(black,x-dir*.526,2.02-size*.5,v,.089,size,.082);
      box(i%2?white:edge,x-dir*.49,2.02,v,.095,.116,.221,i%2===0);
      rod(i%3?blue:orange,x+.216*sin(i*7),1.485,v,.126,.287);
    }
    box(light,x-dir*.502,2.452,z,.081,.071,3.41,true);
  }
  function bayWork(){
    courier(-8,0);courier(-18.4,1);
    if(yard){
      courier(-27.05,2);
      cart(-3.53,-3.42,orange,true);cart(2.71,-13.11,panel);
      cart(2.96,-18.19,orange,true);cart(-3.21,-27.94,blue);
      toolwall(10.27,-5.46);toolwall(-11.92,-28.17);
      worker(-5.03,-3.74,1.19,white,2);worker(2.39,-11.54,2.73,white,3);
      worker(2.75,-20.941,.19,blue,1);worker(-1.934,-15.29,-1.44,white,0);
      worker(8.97,-5.27,1.24,blue,0);worker(-4.53,-27.65,1.42,orange,1);
      // A stripped engine is being reassembled at the window.
      island(6.703,-28.218,6.88,3.043);
      for(let j=0;j<8;j++){
        const u=4.22+j*.735;
        box(black,u,.577,-28.218,.284,.737,1.974);
        put(round,j%2?steel:panel,u,1.68,-28.218,.94,.474,.94,false,0,0,pi/2);
        put(round,j%2?edge:brass,u+.213,1.68,-28.218,.974,.089,.974,j%2===1,0,0,pi/2);
      }
      put(round,cyan,6.703,1.68,-28.218,.244,6.18,.244,true,0,0,pi/2);
      worker(5.34,-26.182,pi,white,0);
    }else{
      cart(-2.803,-9.58,blue,true);cart(2.657,-7.674,panel);
      cart(2.201,-15.11,orange,true);cart(-2.201,-19.524,panel);
      toolwall(-10.77,-6.13);toolwall(10.416,-6.147);
      worker(-2.253,-11.263,1.31,blue,0);worker(2.06,-10.713,-1.75,orange,2);
      worker(2.47,-18.82,1.61,white,3);worker(-2.31,-15.147,-1.122,orange,1);
      for(const s of [-1,1]){
        const x=s*7.253,v=-23.56;
        island(x,v,5.93,2.13);
        for(let i=-2;i<=2;i++){
          const a=x+i*1.1;
          rod(black,a,.38,v,.493,.33);rod(steel,a,1.236,v,.359,1.497);
          for(let j=0;j<5;j++)rod(i===1?amber:mint,a,.683+j*.24,v,.379,.099,true);
          rod(panel,a,1.987,v,.432,.323);rod(trim,a,2.261,v,.14,.31);
        }
        worker(x-s*3.42,v,s*1.34,white,s+2);
      }
    }
  }
  // Navigator's plinth and a slowly rotating wireframe sight.
  const deskZ=yard?-5.86:-4.52,deskX=5.26;
  island(deskX,deskZ,4.41,3.24);
  for(let i=0;i<32;i++){
    const a=i*tau/32;
    box(i%4?panel:edge,deskX+1.135*cos(a),.609,deskZ+1.135*sin(a),.151,.352,.144,i%4===0,-a);
  }
  for(const [r,y,h,c,on] of [[1.45,.26,.12,steel],[1.13,.66,.87,black],[1.2,.86,.095,edge,true],
    [1.46,1.11,.21,panel],[1.36,1.24,.06,cyan,true]])rod(c,deskX,y,deskZ,r,h,on);
  move((o,t)=>{
    o.position.set(deskX,2.52+.119*sin(t*.77),deskZ);o.rotation.set(.19,.5*t,.21);
  },()=>{
    for(const k of [-1,0,1])for(let i=0;i<24;i++){
      const v=j=>[cos(k)*sin(j*tau/24),cos(j*tau/24),sin(k)*sin(j*tau/24)];
      beam(k===0?edge:cyan,v(i),v(i+1),.024,true);
    }
    put(globe,0x136299,0,0,0,.63,.62,.63,true);
    dot(light,0,0,1,.105,true);
  });
  worker(2.54,deskZ,1.49,trim,2);
  if(yard)shipyard();else docks();
  bayWork();

  for(const {shape,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(shape,mat,items.length);
    items.forEach(({c,m},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(c));});
    if(items[0].pivot){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere=new T.Sphere(vec(0,H/2,C),Math.hypot(W,H/2,D/2));movers.push({mesh,items});
    }
    group.add(mesh);
  }
  function tick(t){
    for(const p of motions){
      joint.position.set(0,0,0);joint.rotation.set(0,0,0);joint.scale.setScalar(1);
      p.fn(joint,t);joint.updateMatrix();p.matrix.copy(joint.matrix);
    }
    for(const {mesh,items} of movers){
      items.forEach(({m,pivot},i)=>mesh.setMatrixAt(i,matrix.multiplyMatrices(pivot.matrix,m)));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);return tick;
}
