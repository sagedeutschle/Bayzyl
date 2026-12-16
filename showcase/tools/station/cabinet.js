import * as T from 'three';
import {blocker} from './scene/street-map.js';
import * as S from './scene/surface.js';

// A cut-back console, tilted screen, illuminated marquee and coin door.
// All cabinet trim is instanced once per cabinet. The monitor uses the
// original game's local library artwork, including its actual board colors.
export function cabinet(room,b,game,index){
  const side=index?1:-1;
  const free=(x,z)=>!b.solids.some(([a,c,w,h])=>Math.abs(x-a)<w+.5&&Math.abs(z-c)<h+.45);
  let position;
  for(const z of [-1.13,-1.67,-2.35,-3.1,-3.9,-4.8,-7.04]){
    for(const u of [2.17,2.48,1.99,2.8]){
      if(free(side*u,z)){position=[side*u,z];break}
    }
    if(position)break;
  }
  if(!position)throw Error("No clear space in "+b.id);
  const [x,z]=position;
  blocker(b.solids)(x,z,1.31,1.22);
  const group=new T.Group();group.position.set(x,0,z);group.rotation.y=-side*.63;
  group.name='cabinet:'+game.id;room.add(group);
  const parts=[],matrix=new T.Object3D();
  function box(x,y,z,w,h,d,tint,angle=0){
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.x=angle;matrix.updateMatrix();
    parts.push([matrix.matrix.clone(),new T.Color(tint)]);
  }
  const trim=b.accent,ink=0x101327,edge=0xfdb567;
  box(0,.55,0,1.02,1.09,.81,ink);
  box(0,.15,0,1.08,.11,.88,trim);
  box(0,.58,.423,.51,.48,.06,0x374254);
  box(0,.65,.47,.15,.038,.04,edge);
  box(0,1.55,-.19,1.09,1.26,.51,ink);
  box(0,1.05,.327,1.15,.18,.5,0x304260,.15);
  box(-.29,1.21,.32,.055,.24,.055,edge);
  box(-.29,1.34,.32,.127,.112,.127,0xff415b);
  for(const s of [-1,1]){
    box(.557*s,1.08,0,.061,2.15,.87,trim);
    box(.538*s,1.63,.446,.055,1.17,.038,edge);
    box(.25+s*.10,1.161,.312,.12,.077,.12,s>0?0x52fafa:0xe6785c);
  }
  box(0,2.19,.03,1.2,.33,.93,ink);
  box(0,2.36,.03,1.19,.041,.91,trim);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),S.family(new T.MeshStandardMaterial({roughness:.38,metalness:.29}),'arch',{finish:false}),parts.length);
  parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});group.add(mesh);
  function display(w,h,y,z,angle){
    const art=document.createElement('canvas');art.width=512;art.height=Math.round(512*h/w);
    const texture=new T.CanvasTexture(art);texture.colorSpace=T.SRGBColorSpace;
    const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
    screen.position.set(0,y,z);screen.rotation.x=angle;group.add(screen);
    return [art.getContext('2d'),texture];
  }
  const [label]=display(1.126,.25,2.19,.5,0);
  label.fillStyle='#121124';label.fillRect(0,0,512,115);label.textAlign='center';label.fillStyle='#fff5c1';
  label.font='800 76px Barlow, sans-serif';label.fillText(game.title.toUpperCase(),256,83,475);
  const [g,texture]=display(.86,.86,1.595,.251,-.14);
  g.fillStyle=game.accent;g.fillRect(0,0,512,512);
  const img=new Image();img.onload=()=>{g.drawImage(img,0,0,512,512);texture.needsUpdate=true};
  img.src=game.image;
}
