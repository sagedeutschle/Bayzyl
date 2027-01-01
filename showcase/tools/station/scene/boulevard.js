import {couriers} from './street-life.js';
import * as T from 'three';
import {revelers} from './revelers.js';
import {viaduct} from './viaduct.js';
import {lane,gate} from './street-map.js';
import * as S from './surface.js';
import {baker} from './trim.js';
import {discPaint,discGeometry,bayOrnament,bayType,belvedere,hallCrown,kiosk,bench,planter,frame,B} from './facade.js';
import {hooks} from './hooks.js';
import {still} from './interact.js';

const {cos,sin,PI:pi}=Math;
const brass=0xbb7942,gold=0xffc061,ivory=0xffedc1,navy=0x172039,ink=0x0c1224,metal=0x425776,ice=0x70efff;
const hex=color=>'#'+color.toString(16).padStart(6,'0');
function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
function backdrop(world){
  const dome=new T.Mesh(new T.SphereGeometry(240,56,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
    void main(){
      vec3 p=normalize(dir);
      vec3 c=mix(vec3(.22,.055,.126),vec3(.035,.047,.157),smoothstep(-.06,.25,p.y));
      c=mix(c,vec3(.003,.005,.027),smoothstep(.19,.72,p.y));
      float band=.5+.5*cos(17.*p.x+12.*p.z+p.y*7.);
      c+=vec3(.026,.085,.115)*exp(-pow(abs(p.y-.4-.21*sin(6.*p.z+2.*p.x))*6.,2.))*band;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  world.add(dome);
  const stars=[];
  for(let j=1;j<3300;j++){
    const a=j*2.39996,y=j/3300,r=Math.sqrt(1-y*y);
    stars.push(187*cos(a)*r,187*y,187*sin(a)*r);
  }
  world.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),
    new T.PointsMaterial({color:0xffeadc,size:.26,fog:false})));
  // One shooting star every 31 s, visible for 1.2 s; never at rest.
  const streak=new T.Mesh(new T.PlaneGeometry(9,.09),new T.MeshBasicMaterial({map:paint(256,4,(g,w,h)=>{
    const fade=g.createLinearGradient(0,0,w,0);fade.addColorStop(0,'rgba(255,240,220,0)');fade.addColorStop(1,'rgba(255,240,220,1)');
    g.fillStyle=fade;g.fillRect(0,0,w,h);
  }),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));
  streak.rotation.z=-.255;streak.visible=false;world.add(streak);
  function sky(t){
    if(still()){streak.visible=false;return;}
    const u=((t+9)%31)/1.2;
    streak.visible=u<1;
    if(u<1){
      const e=1-(1-u)**2;
      streak.position.set(-80+130*e,128-34*e,-175);streak.material.opacity=sin(pi*u)**.6;
    }
  }
  const planet=new T.Group();planet.name='planet';planet.position.set(12,43,-132);planet.rotation.z=-.24;world.add(planet);
  const marble=paint(1024,512,(g,w,h)=>{
    for(let i=0;i<h;i++){
      g.fillStyle='hsl('+(201+8*sin(i*.13))+',62%,'+(53+13*sin(i*.046)+5*sin(i*.39)+2*cos(i*.85))+'%)';
      g.beginPath();g.moveTo(0,0);
      for(let x=0;x<=w;x+=5)g.lineTo(x,h-i+sin(x*.072+i*.013)*3+sin(x*.018-i*.047)*5);
      g.lineTo(w,0);g.fill();
    }
  });
  planet.add(new T.Mesh(new T.SphereGeometry(19,52,40),new T.MeshStandardMaterial({map:marble,fog:false})));
  const rings=[];
  for(const [r,d] of [[22,1],[23.5,3.2],[27,.3],[28,.5],[29,2.3]]){
    const band=new T.Mesh(new T.RingGeometry(r,r+d,96),new T.MeshBasicMaterial({color:0xffcd98,side:T.DoubleSide,transparent:true,opacity:.56,fog:false}));
    band.rotation.x=pi*.53;planet.add(band);rings.push(band);
  }
  return {planet,rings,sky};
}
export function boulevard(group,plots,block){
  const world=new T.Group();group.add(world);world.position.z=lane;
  const dummy=new T.Object3D(),color=new T.Color(),batches=new Map();
  const solid=S.family(new T.MeshStandardMaterial({metalness:.28,roughness:.45}),'arch'),lit=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,12),orb=new T.IcosahedronGeometry(1,0);
  const glass=S.family(new T.MeshStandardMaterial({transparent:true,opacity:.16,roughness:.1,depthWrite:false}),'glass');
  let ox=0,oz=0,yaw=0;
  const base=(x=0,z=0,a=0)=>{ox=x;oz=z;yaw=a;};
  function place(obj,x,y,z,a=0){
    obj.position.set(ox+x*cos(yaw)+z*sin(yaw),y,oz+z*cos(yaw)-x*sin(yaw));
    obj.rotation.set(0,yaw+a,0,'YXZ');
  }
  function part(shape,x,y,z,w,h,d,tint,light=false,a=0,tilt=0){
    const mat=light===2?glass:light?lit:solid,key=shape.id+'-'+mat.id;
    if(!batches.has(key))batches.set(key,{shape,mat,items:[]});
    place(dummy,x,y,z,a);dummy.rotation.z=tilt;dummy.scale.set(w,h,d);dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(),tint]);
  }
  const box=(...args)=>part(cube,...args);
  const cylinder=(x,y,z,r,h,tint,light)=>part(drum,x,y,z,r,h,r,tint,light);
  function sign(name,x,y,z,w,h,tint,a=0){
    const map=paint(768,128,(g,u,v)=>{
      g.fillStyle='#090e1c';g.fillRect(0,0,u,v);g.fillStyle=hex(tint);
      g.fillRect(0,3,u,3);g.fillRect(0,v-6,u,3);
      g.textAlign='center';g.textBaseline='middle';g.font='800 99px Barlow, sans-serif';
      g.shadowColor=hex(tint);g.shadowBlur=14;g.fillStyle='#fff3d7';g.fillText(name.toUpperCase(),u/2,62,u-54);
    });
    const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    place(plate,x,y,z,a);world.add(plate);
  }
  const glow=paint(128,128,g=>{
    const light=g.createRadialGradient(64,64,0,64,64,64);
    for(const [p,k] of [[0,.68],[.23,.4],[.54,.12],[1,0]])light.addColorStop(p,'rgba(255,255,255,'+k+')');
    g.fillStyle=light;g.fillRect(0,0,128,128);
  });
  const pools=[];
  function pool(x,y,z,w,d,tint){
    place(dummy,x,y,z);dummy.rotation.x=-pi/2;dummy.scale.set(w,d,1);dummy.updateMatrix();
    pools.push([dummy.matrix.clone(),tint]);
  }
  const {planet,rings,sky}=backdrop(world);
  const ashlar=S.family(new T.MeshStandardMaterial({map:S.tex('ashlar').map}),'floor.ashlar',{w:88,h:82});
  const floor=new T.Mesh(new T.PlaneGeometry(88,82),ashlar);
  floor.rotation.x=-pi/2;floor.position.y=.012;world.add(floor);
  // Ground work, in world-local coordinates (local z is global z plus 64): basket
  // fields on the shop aprons and side plazas, brass plaza borders, kerbs, and
  // the compass and star discs, which share one atlas material and one draw.
  const bake=baker('avenue');
  const fields=[[7.16,8.5,-97.2,-67.2],[7.16,8.5,-60.8,-30.8],[27,40.5,-102.5,-89.5],[31.5,41.3,-61,-44],[25,41,-38,-29.8]];
  {
    const pos=[],uv=[],idx=[],nor=[];
    for(const s of [-1,1])fields.forEach(([a,b,z0,z1],k)=>{
      const [x0,x1]=s>0?[a,b]:[-b,-a],n=pos.length/3;
      for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]){pos.push(x,.0165,z-lane);nor.push(0,1,0);uv.push(x/.8,z/.8);}
      idx.push(n,n+2,n+1,n,n+3,n+2);
      if(k<2)return;
      const cx=(x0+x1)/2,cz=(z0+z1)/2-lane;
      for(const t of [z0,z1])bake.box(brass,'metal',cx,.029,t-lane,x1-x0,.025,.1);
      for(const t of [x0,x1])bake.box(brass,'metal',t,.029,cz,.1,.025,z1-z0-.1);
    });
    const geometry=new T.BufferGeometry().setIndex(idx);
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const basket=S.family(new T.MeshStandardMaterial({map:S.tex('basket').map,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'floor.basket');
    world.add(new T.Mesh(geometry,basket));
  }
  for(const s of [-1,1])for(const [z0,z1] of [[-97.2,-94.6],[-90,-84.3],[-79.7,-74],[-69.4,-67.2],[-60.8,-58.6],[-54,-48.3],[-43.7,-38],[-33.4,-30.8]]){
    // One piece length for every run (the baker bevels at most 40 distinct sizes); the last piece overlaps its neighbour.
    const L=1.3,n=Math.ceil((z1-z0)/L),step=n>1?(z1-z0-L)/(n-1):0;
    for(let j=0;j<n;j++)bake.chamfer(0x5a6178,'matte',s*7.06,.045,z0+L/2+step*j-lane,.2,.09,L,.03);
  }
  {
    const disc=new T.MeshStandardMaterial({map:paint(1024,1536,discPaint),roughness:.5,metalness:.15,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    // The marble family sets the shared env numbers; the disc keeps its own map.
    S.family(disc,'floor.marble',{maps:false});disc.roughness=.5;disc.metalness=.15;
    world.add(new T.Mesh(discGeometry(),disc));
  }
  // Radiant inlays draw a path to the six halls. The central avenue stays clear.
  for(const s of [-1,1]){
    for(const [x,w,c] of [[3.9,.068,brass],[4.08,.045,gold],[6.72,.1,brass],[6.93,.04,ice]]){
      box(x*s,.023,0,w,.015,81,c,c!==brass);
    }
    for(let j=-19;j<=19;j++)box(4.25*s,.021,2*j,.24,.02,.08,j%4?brass:gold,j%4===0);
    for(const x of [25*s,34*s])box(x,.019,0,.08,.016,78,brass);
    for(const z of [-3.6,3.6,-34.8,34.8])box(s*24,.024,z,34,.019,.09,gold,true);
  }
  function facade({id,name,x,z,yaw:a,accent:t,width:w,height:h,door:d,shop}){
    base(x,z-lane,a);
    const lintel=shop?3.24:4.9,top=shop?5.85:h+.5,r=w*.5;
    const panel=(r-d)/2;
    box(0,(top+lintel)/2,-.03,w,top-lintel,.27,navy);
    box(0,top,-.03,w+.18,.2,.58,brass);
    box(0,top-.18,.23,w,.073,.1,t,true);
    box(0,lintel-.05,.3,w-.32,.19,1,ink);
    for(const i of [-1,1]){
      for(const u of [d+.12,r-.29]){
        box(u*i,lintel/2,0,.48,lintel,.61,metal);
        box(u*i,lintel/2,.322,.084,lintel-.21,.052,t,true);
        for(const y of [.19,lintel-.18])box(u*i,y,.04,.56,.26,.7,brass);
      }
      const m=(d+panel)*i;
      box(m,.29,0,panel*2,.62,.33,navy);
      box(m,.62,.11,panel*2,.067,.28,brass);
      box(m,(lintel+.6)*.5,0,panel*2-.38,lintel-.61,.036,t,2);
      for(let j=1;j<(shop?2:4);j++)box((d+j*panel*2/(shop?2:4))*i,lintel/2,0,.067,lintel,.15,brass);
      for(let j=0;j<4;j++){
        const u=(r-.56-j*(shop?.15:.35))*i;
        box(u,lintel+.85,.15,.08,1.3-j*.22,.15,gold,true);
      }
      if(!shop){
        for(let j=0;j<3;j++)box(i*(4.9+j*.42),top-.9,.11,.2,1.5,.26,j===1?t:brass,j===1);
      }
    }
    box(0,.035,.045,d*2,.024,.094,t,true);
    const canopy=shop?1.37:2.26;
    box(0,lintel+.02,canopy*.42,shop?6.6:12.4,.19,canopy,ink);
    for(let j=0;j<3;j++)box(0,lintel-.07,canopy*(.89-j*.305),shop?6.58:12.2,.05,.062,j===0?t:ivory,true);
    const sy=lintel+(shop?.76:1.24),sw=shop?6.18:11.8,sh=shop?1.18:2;
    box(0,sy,.25,sw+.3,sh+.23,.3,brass);
    sign(name,0,sy,.411,sw,sh,t);
    pool(0,.048,.53,shop?8:13,shop?5:9,t);
    if(shop){
      // A secondary illuminated blade can be read along the shopping street.
      box(-3.73,4.81,1.04,.16,1.35,2.42,brass);
      for(const i of [-1,1])sign(name,-3.73+i*.086,4.81,1.04,2.37,.96,t,i*pi/2);
      box(0,3.73,-8.62,w,7.5,.06,navy);
      for(let j=0;j<8;j++){
        box((j-3.5)*1.13,3.4,-8.68,.93,5.97,.13,metal);
        box((j-3.5)*1.13,4.9,-8.77,.082,2.38,.05,j%2?t:gold,true);
      }
      sign(name,0,3.37,-8.85,6.7,1.28,t,pi);
      // Closed service spine, with individual rooftop gardens and skylights.
      box(0,5.89,-4.3,w,.43,8.6,metal);
      for(const i of [-1,1]){
        box(i*3.3,6.28,-4.3,1.34,.63,6,ink);
        for(let j=0;j<8;j++)part(orb,i*3.3,6.74,-6.7+j*.66,.68,.62,.62,j%2?0x236358:0x318a73);
      }
    }
  }
  for(const plot of plots)facade(plot);
  for(const plot of plots)if(plot.shop)bayOrnament(bake,plot,bayType[plot.id]);
  facade({name:'Casino',x:0,z:gate,yaw:pi,accent:0xff6593,width:32,height:18,door:2.54});
  // The upstairs terraces project three metres over the walking exit.
  // A stepped marquee and cornice wrap their outer face.
  for(const [y,w,h,d,c,on] of [[10.7,32,13,3.52,navy,false],[4.31,32,.22,3.87,brass,false],[4.45,39,.055,3.96,gold,true],
    [17.3,39,.21,3.9,brass,false],[17.56,39,.06,4,gold,true],[6.46,20,3.12,4.05,ink,false]]){
    box(0,y,d/2,w,h,d,c,on);
  }
  for(let i=-17;i<=17;i++){
    const x=i*.91,h=2.44+5.7*(1-Math.abs(i)/21);
    box(x,8.14+h*.5,3.74,.4,h,.28,brass);
    box(x,8.14+h*.5,3.91,.129,h,.09,i%3?gold:ivory,true);
    if(Math.abs(i)>11)for(const y of [5.13,6.29,7.45])part(orb,x,y,3.85,.164,.164,.164,0xff668d,true);
  }
  for(const i of [-1,1]){
    for(let k=0;k<4;k++)box((10.36+k*.45)*i,6.42,4.19,.13,3-.56*k,.12,k%2?gold:ivory,true);
    box(0,6.46+1.62*i,4.17,20.3,.07,.11,0xff76ac,true);
  }
  for(let k=0;k<=32;k++)part(orb,k*.59-9.44,4.53,4.18,.082,.082,.082,ivory,true);
  sign('Casino',0,6.46,4.19,16.6,2.84,0xff79b3);
  sign('Arcade Row',0,3.79,-6.17,5.67,1.06,ice,pi);
  // Distinctive stepped rooflines, clerestories and light wells on the big halls.
  for(const [i,b] of plots.slice(0,6).entries()){
    base(b.x,b.z-lane,b.yaw);
    const h=b.height,w=b.width,t=b.accent;
    box(0,h+.34,-b.depth/2,w+.4,.68,b.depth,metal);
    for(const s of [-1,1]){
      const high=[5,11,17,9,7,12][i]+(i%2?s*2:0);
      for(let j=0;j<3;j++){
        const x=(w*.5-2.3-j*.91)*s,v=high-j*1.1;
        box(x,h+v/2,-4-j,2.2,v,5,navy);
        box(x,h+v/2,-1.42-j,.176,v,t===ice?.23:.19,t,true);
        box(x,h+v,-4-j,2.31,.32,5.28,brass);
        cylinder(x,h+v+.52,-4-j,.088,1,t,true);
      }
    }
  }
  for(const plot of plots.slice(0,6))hallCrown(bake,plot);
  base();
  // Balcony rails run between, never across, the open thresholds.
  function rail(x,z,w,a=0){
    base(x,z,a);
    // Chamfered rails and posts are baked with the avenue trim: no extra draw.
    const f=frame(bake,x,z,a);
    for(const h of [.16,1.18])f.cham(brass,B,0,h,0,w,h<.3?.28:.079,.18,.02);
    box(0,.81,0,w,.079,.18,ice,true);
    box(0,.62,0,w,1,.045,0x77ddff,2);
    const n=Math.ceil(w/2.65);
    for(let j=0;j<=n;j++)f.cham(metal,B,(j/n-.5)*w,.63,0,.13,1.27,.19,.02);
  }
  rail(.5,-40,25);
  for(const s of [-1,1]){
    rail(42*s,-25.5,29,pi/2);rail(42*s,25,28,pi/2);
    rail(s*16.24,39,.52);rail(s*16,40,2,pi/2);
  }
  // Layered orbital skyline outside the terrace.
  for(let i=0;i<104;i++){
    const a=2.39996*i,r=(cos(a)>.64?176:108)+sin(i*1.6)*14+(i%5)*7,w=4+i%7,h=8+(i*31%43);
    base(r*sin(a),r*cos(a),a+pi);
    box(0,(h-42)/2,0,w,h+42,w*.8,i%2?0x111833:0x212545);
    box(0,h,0,w+.41,.28,w*.8+.2,metal);
    for(let j=0;j<12;j++){
      const c=[0x27639a,0x6863ae,0x266984,0xab5a69,0x92735c][(i+Math.floor(j/3))%5];
      box(0,h-j*1.6-.68,w*.41,w*.88,.49,.09,c,true);
    }
    cylinder(0,h+1.4,0,.087,2.8,metal);cylinder(0,h+2.89,0,.125,.21,0xff6e89,true);
  }
  // Suspended greenhouses, curved canopies, lamps and illuminated planters.
  function island(x,z,size){
    base(x,z);block(x,z+lane,size*2,size*2);
    for(const [y,r,h,c,on] of [[.24,1,.47,navy],[.48,1.03,.09,brass],[.19,1.01,.045,gold,true],[.53,.9,.09,0x155353]]){
      cylinder(0,y,0,r*size,h,c,on);
    }
    cylinder(0,1.68,0,.128,2.56,brass);
    for(let j=0;j<19;j++){
      const a=j*2.4,r=.2+j%6*.16;
      part(orb,r*sin(a),2.45+j%4*.42,r*cos(a),.71,.62,.72,[0x248678,0x134963,0x3cae83,0x267876][j%4]);
      part(orb,.9*sin(a),.66,.9*cos(a),.21,.28,.24,j%3?0x348178:0xffaf78,j%3===0);
    }
    for(let j=0;j<10;j++)part(orb,1.14*cos(j*2.4),2.34+.44*(j%3),1.14*sin(j*2.4),.071,.087,.081,ivory,true);
    pool(0,.039,0,6,6,0x339587);
  }
  for(const s of [-1,1]){
    for(const z of [-35.2,35.2])island(s*10.95,z,1.29);
    for(const z of [-22,-8,8,22])island(s*29.54,z,1.38);
    for(const z of [-23.15,-2.76,2.76,23.15]){
      const x=s*6.28;
      base(x,z);block(x,z+lane,.53,.53);
      cylinder(0,1.62,0,.114,3.24,brass);
      for(const [y,r,h,c] of [[.35,.24,.69,metal],[2.91,.27,.16,brass],[3.47,.18,1.02,ivory],[4.02,.26,.14,brass],[4.22,.092,.38,gold]])cylinder(0,y,0,r,h,c,c===ivory||c===gold);
      pool(0,.044,0,6.5,6.5,0xf99558);
    }
  }
  // Cross streets align with the two gaps in the market row. Route signs
  // face both ways so the correct left and right turns survive the return.
  base();
  for(const s of [-1,1]){
    for(const z of [-2.4,2.4]){
      box(12.9*s,.029,z,17.1,.025,.052,s>0?0x5bffb6:0xff5c96,true);
      for(let k=0;k<9;k++)box((8.6+k)*s,.035,z*.86,.44,.022,.28,ivory,true);
    }
    for(const z of [-2.74,2.74]){
      box(9.5*s,4.5,z,.22,4.05,.38,brass);
      box(9.5*s,6.43,z,1.22,.24,.48,metal);
    }
    box(9.5*s,5.5,0,.37,1.28,5.96,ink);
    for(const side of [-1,1])sign(s<0?'Signal':'Reactor',9.5*s+.2*side,5.5,0,5.91,1.2,s>0?0x5bffb6:0xff5c96,side*pi/2);
  }
  for(const s of [-1,1]){
    base(0,-39.6);
    cylinder(s*10.4,3.22,0,.21,6.43,brass);
    cylinder(s*10.4,6.54,0,.32,.34,ivory,true);
    box(5*s,5.48,0,10.73,1.92,.47,navy);
    sign(s<0?'Foundry':'Archive',5*s,5.48,.25,10,1.76,s<0?0x58caff:0xda91ff);
    for(let j=0;j<3;j++){
      for(const k of [-1,1])box(s*(7.8+j*.8),3.5+k*.36,.1,1.12,.14,.15,gold,true,0,-s*k*.7);
    }
    block(s*10.4,lane-39.6,.46,.46);
  }
  // Brass lift headers and inset guides mark both routes off the plaza.
  for(const side of [-1,1]){
    base(36.99*side,-16,-side*pi/2);
    box(0,3.34,0,3.82,.94,.29,navy);
    sign('Lift ↑',0,3.34,.151,3.61,.85,gold);
    for(const turn of [-1,1]){
      box(.93*turn,.027,6.28,.058,.032,11.7,gold,true);
      for(let j=0;j<11;j++)box(.55*turn,.029,1+j, .46,.04,.093,ice,true,-turn*.47);
    }
    base(24*side,0);
    for(let k=0;k<15;k++)box(0,.026,-k,.081,.024,.66,gold,true);
  }
  for(const {shape,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(shape,mat,items.length);
    items.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(tint));});
    if(mat===solid)S.finishByTint(mesh,{metal:[brass,gold,metal],gloss:[ink]});
    world.add(mesh);
  }
  belvedere(bake,block);
  // Side plaza furniture: each piece registers its own footprint.
  for(const s of [-1,1]){
    kiosk(bake,s*33.5,-95.2);block(s*33.5,-95.2,3,2.6);
    for(const [x,z] of [[31.2,-100],[37.8,-100],[38,-34.5]]){bench(bake,s*x,z);block(s*x,z,2,.7);}
    for(const [x,z,d] of [[33.8,-27.4,.9],[24.2,-27.4,.9],[29.6,-94,.8],[38.6,-94,.8]]){planter(bake,s*x,z,2.4,d);block(s*x,z,2.4,d);}
    for(const z of [-51.15,-76.85]){planter(bake,s*7.6,z,.5,1.6);block(s*7.6,z,.5,1.6);}
  }
  bake.build(world);
  const spill=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glow,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),pools.length);
  pools.forEach(([matrix,tint],i)=>{spill.setMatrixAt(i,matrix);spill.setColorAt(i,color.set(tint));});
  world.add(spill);
  for(const x of [-38,38])block(x,lane-10,2.1,2.1);
  const dispatch=couriers(world);
  const railTime=viaduct(world),people=revelers(world,{populate(stand,walk){
    for(const s of [-1,1]){
      for(const z of [-19,4,21])walk(s*2.85,.023,z,0,s,14.6);
      for(const z of [-28,-6,12,28])walk(s*22,.023,z,0,-s,12.42);
      for(const z of [-32,33])walk(s>0&&z===-32?21.2:s*18,.023,z,s,0,s>0&&z===-32?6.0:10.32);
      stand(s*6.36,.02,14,s*1.5);stand(s*6.44,.02,-12,s*1.42);
      stand(s*30,.02,-10.2,2.6);
    }
  }});
  // The planet's rings answer a fire or an echo: the tilt eases to level, the
  // bands brighten and one ripple runs through them. NEVER shows the end state.
  let p0=null,e0=null;
  hooks.set('planet',{fire:t0=>{p0=t0;},echo:t0=>{e0=t0;}});
  const clamp=x=>Math.min(1,Math.max(0,x));
  const planetTick=t=>{
    if(p0===null&&e0===null)return;
    if(p0!==null){
      const x=clamp((t-p0)/2.5),l=x*x*(3-2*x);
      planet.rotation.z=-.24*(1-l);
      for(const band of rings)band.material.opacity=.56+.3*l;
    }
    const k=sin(pi*clamp((t-Math.max(p0??-Infinity,e0??-Infinity))/2.5));
    rings.forEach((band,i)=>band.scale.setScalar(1+.05*sin(pi*clamp(k*1.7-i*.17))));
  };
  return (t,lifts)=>{dispatch(t);people(t);railTime(t,lifts);sky(t);planetTick(t);};
}
