import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createCar} from '../games/vehicle.js';

const pi=Math.PI,tau=2*pi,clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const colors=[
  ['Lagoon',0x00afa0],['Marigold',0xff8809],['Carmine',0xed1944],
  ['Iris',0x7152ef],['Ice',0xd1e1ef],['Graphite',0x29354d]
];
const storageKey='prismet.overdrive.paint.v1';
function saved(){
  try{const value=Number(localStorage.getItem(storageKey));if(colors[value])return value}catch{}
  return 0;
}
// A stationary service bay. The turntable and all of its tyre contacts rotate together.
function hangar(scene){
  const parts=new Map();
  const cast=(m,g)=>{
    if(!parts.has(m))parts.set(m,[]);
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute('uv');parts.get(m).push(g);
  };
  const steel=(c,r=.47,metalness=.42)=>new T.MeshStandardMaterial({color:c,metalness,roughness:r});
  const lit=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
  const deck=steel(0x273149,.48),edge=steel(0x475370,.38),shadow=steel(0x080d19),gold=steel(0xe5ab61,.37),paint=steel(0x8397ad,.37);
  const bulb=lit(0x83f6ff),white=lit(0xf5eddb),strip=lit(0xf9b657),sub=lit(0x306783);
  const beam=(m,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>cast(m,new T.BoxGeometry(w,h,d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z));
  function base(m,r,y,h){cast(m,new T.CylinderGeometry(r,r,h,128).translate(0,y-h/2,0))}
  function arc(m,r,width,y,a=0,s=tau){
    cast(m,new T.RingGeometry(r-width,r,Math.max(6,Math.ceil(72*s/pi)),1,a,s).rotateX(-pi/2).translate(0,y,0));
  }
  beam(shadow,0,-.43,2.25,35,.48,15);
  base(shadow,3.56,-.082,.103);base(edge,3.47,-.067,.046);base(shadow,3.37,-.043,.026);
  base(bulb,3.314,-.039,.023);base(deck,3.30,-.014,.039);base(shadow,3.145,-.008,.016);
  base(steel(0x25324a,.43,.38),3.084,-.001,.017);
  arc(edge,2.815,.014,.0001);arc(shadow,2.90,.055,.0002);arc(edge,3.25,.026,-.011);
  arc(paint,2.44,.018,.0004);
  for(let i=0;i<8;i++){
    const a=i*pi/4;
    arc(i%2?sub:bulb,3.205,.046,-.009,a+.072,.61);
    arc(i%2?gold:paint,2.48,.043,.0005,a+.24,.26);
    arc(shadow,3.08,.617,.001,a,.006);
    for(let k=0;k<7;k++)arc(k===0?gold:edge,3.022,k===0?.13:.068,.002,a+.048+k*.096,.011);
  }
  // Ribbed sill and lamps at the panoramic window.
  for(const [y,h,c] of [[-.22,.42,shadow],[.028,.084,edge],[.13,.065,sub],[.192,.037,white],[.26,.115,shadow],[.345,.025,edge]]){
    beam(c,0,y,-5.25,31,h,.49);
  }
  for(let i=-12;i<=12;i++){
    beam(deck,i*.915,.073,-4.98,.848,.281,.06);
    beam(edge,i*.915,.255,-4.96,.786,.022,.08);
    if(i%4===0)beam(strip,i*.915,.12,-4.922,.23,.034,.018);
    beam(edge,i*.915,-.183,-3.52,.015,.015,2.94);
  }
  for(const x of [-8.7,-5.3,-2.52,2.52,5.3,8.7]){
    const d=Math.sign(x);
    for(const [offset,w,m,z] of [[0,.346,shadow,-5.41],[.17,.107,edge,-5.24],[-.11,.036,sub,-5.21],[-.16,.024,bulb,-5.20]]){
      beam(m,x+d*offset,2.65,z,w,6.2,.215,0,d*.21);
    }
    beam(shadow,x+.45*d,.58,-4.98,.74,.65,.5);
    beam(edge,x+.45*d,.885,-4.98,.68,.12,.42);
    for(let i=0;i<4;i++)beam(i===3?strip:edge,x+.45*d,.36+.119*i,-4.72,.464,.036,.024);
  }
  for(const d of [-1,1]){
    for(const x of [3.87,4.1])beam(x>4?edge:paint,d*x,-.18,0,.046,.02,10);
    for(let i=0;i<18;i++)beam(gold,d*4.44,-.18,i*.57-5,.192,.019,.475,d*.56);
    beam(shadow,d*6.1,.57,-1.2,.82,1.42,6.75);
    beam(sub,d*5.672,.91,-1.28,.033,.09,6.55);
  }
  for(const [m,l] of parts){
    const mesh=new T.Mesh(mergeGeometries(l),m);scene.add(mesh);mesh.receiveShadow=true;
    for(const g of l)g.dispose();
  }
}
export function createGarage(renderer,onPaint,onAction){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.12,80),car=createCar({detail:true});
  const $=id=>document.getElementById(id);
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const carRoot=new T.Group();scene.add(carRoot);carRoot.add(car.group);
  car.group.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true});
  hangar(scene);
  const room=new RoomEnvironment(),baker=new T.PMREMGenerator(renderer);
  scene.environment=baker.fromScene(room,.04).texture;scene.environmentIntensity=.41;
  room.dispose();baker.dispose();
  scene.add(new T.HemisphereLight(0xbbd6ff,0x655683,1.15));
  function lamp(c,i,x,y,z){const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);return l}
  const key=lamp(0xffecd5,2.25,-3.1,6,3.5);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-3.7,right:3.7,top:3.7,bottom:-3.7,far:14});
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.014;key.shadow.bias=-.0003;
  lamp(0x55caff,2.52,2,2.7,-3);lamp(0xffb27b,1.16,4,.9,1);
  const rim=new T.PointLight(0x30b2ff,7,8);rim.position.set(0,2,-3);scene.add(rim);
  let current=saved(),committed=0,amount=0,heading=pi+.83,angle=heading,tilt=.285,tiltGoal=tilt,grab=null;
  let dirty=true,range=9,t=0;
  const apply=i=>{
    current=i;const hex=colors[i][1];car.setPaint(hex);onPaint(hex);
    for(const [j,b] of Array.from($('paints').children).entries())b.setAttribute('aria-pressed',String(j===i));
    try{localStorage.setItem(storageKey,String(current))}catch{}
    dirty=true;
  };
  for(const [i,[name,color]] of colors.entries()){
    const btn=document.createElement('button');
    btn.style.setProperty('--swatch','#'+color.toString(16).padStart(6,'0'));
    btn.title=name;btn.setAttribute('aria-label',name);btn.onclick=()=>{apply(i);onAction('pickup')};$('paints').append(btn);
  }
  apply(current);
  const drag=$('turn');
  drag.onpointerdown=e=>{
    if(e.button!==0)return;
    drag.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY,angle,tilt];heading=angle;drag.classList.add('turning');
  };
  drag.onpointermove=e=>{
    if(!grab||!drag.hasPointerCapture(e.pointerId))return;
    heading=grab[2]+(e.clientX-grab[0])*pi/Math.max(180,drag.clientWidth*.61);
    tiltGoal=clamp(grab[3]+(e.clientY-grab[1])*.003,.14,.66);
    angle=heading;tilt=tiltGoal;dirty=true;
  };
  drag.onlostpointercapture=()=>{grab=null;drag.classList.remove('turning')};
  drag.onkeydown=e=>{
    const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:-2,ArrowUp:2}[e.key];
    if(!d)return;e.preventDefault();e.stopPropagation();
    if(Math.abs(d)===1)heading+=d*.33;else tiltGoal=clamp(tiltGoal+d*.048,.14,.66);
    dirty=true;
  };
  $('transform').onclick=()=>{
    committed=1-committed;dirty=true;
    const dest=committed?tau-.91:pi+.83;
    heading=dest+tau*Math.round((angle-dest)/tau);tiltGoal=committed?.33:.285;
    $('transform').setAttribute('aria-pressed',String(!!committed));$('transformLabel').textContent=committed?'Road setup':'Transform';onAction(committed?'boost':'pickup');
  };
  function resize(w,h){

    const ar=w/h,phone=matchMedia('(max-aspect-ratio: 1/1), (max-width: 740px) and (orientation:portrait)').matches;
    const widthAtTarget=phone?Math.max(5.91,9.88*ar):Math.max(5.64*ar,9.66);
    range=widthAtTarget/(2*ar*Math.tan(camera.fov*pi/360));
    const cx=phone?.5:ar>2?.692:.674;
    const cy=phone?clamp(($('custom').getBoundingClientRect().top+54)/(2*h),.27,.39):.42;
    camera.aspect=ar;camera.setViewOffset(w,h,w*(.5-cx),h*(.5-cy),w,h);camera.updateProjectionMatrix();
    dirty=true;update(0);
  }
  function update(dt){
    if(!dirty&&!grab)return false;
    const k=reduced.matches?1:1-Math.exp(-dt*7.9);
    t+=dt;
    angle+=(heading-angle)*k;amount+=(committed-amount)*k;tilt+=(tiltGoal-tilt)*k;
    dirty=Math.abs(heading-angle)+Math.abs(committed-amount)+Math.abs(tiltGoal-tilt)>.0008;
    if(!dirty){angle=heading;amount=committed;tilt=tiltGoal}
    carRoot.rotation.y=angle;
    car.pose({steer:.115,boost:amount,lean:0,time:t,distance:.39});
    camera.position.set(0,.81+range*Math.sin(tilt),range*Math.cos(tilt));camera.lookAt(0,.81,0);
    key.shadow.needsUpdate=true;
    return true;
  }
  return {scene,camera,resize,update,paint:()=>colors[current][1]};
}
