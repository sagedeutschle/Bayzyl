import * as T from 'three';
import * as S from './scene/surface.js';

// Fixed architectural details share one draw call per material and shape.
export function kit(group){
  const m=new T.Object3D(),parts=new Map();
  const box=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8),rod=new T.CylinderGeometry(1,1,1,12);
  const std=S.family(new T.MeshStandardMaterial({roughness:.51,metalness:.24}),'arch',{finish:false}),lit=new T.MeshBasicMaterial();
  function part(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,glow=false){
    const key=shape.uuid+glow;
    if(!parts.has(key))parts.set(key,{shape,mat:glow?lit:std,items:[]});
    m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.scale.set(w,h,d);m.updateMatrix();
    parts.get(key).items.push([m.matrix.clone(),new T.Color(c)]);
  }
  return {b:(...a)=>part(box,...a),s:(...a)=>part(sphere,...a),r:(...a)=>part(rod,...a),
    bake(){
      for(const {shape,mat,items}of parts.values()){
        const mesh=new T.InstancedMesh(shape,mat,items.length);
        items.forEach(([matrix,c],i)=>{mesh.setColorAt(i,c);mesh.setMatrixAt(i,matrix);});
        group.add(mesh);
      }
      parts.clear();
    }};
}
export function sign(group,text,w,h,x,y,z,color,angle=0){
  const c=document.createElement('canvas');c.width=768;c.height=144;
  const g=c.getContext('2d');
  g.fillStyle='#0b1028';g.fillRect(0,0,768,144);
  g.fillStyle=g.strokeStyle='#'+color.toString(16).padStart(6,'0');
  g.lineWidth=5;g.strokeRect(6,6,756,132);
  for(let i=0;i<5;i++)for(const x of[24,724])g.fillRect(x,33+i*17,18,7);
  g.shadowBlur=16;g.shadowColor=g.fillStyle;g.font='900 82px Barlow,system-ui';g.textAlign='center';g.textBaseline='middle';
  g.fillText(text.toUpperCase(),384,74,644);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
}
const ink=0x111429,gold=0xf7aa51;
export function machines(group,id,title,accent){
  const {b,s,r,bake}=kit(group);
  const glow=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>b(c,x,y,z,w,h,d,rx,ry,rz,true);
  const parts=[];
  function consoleAt(x,z,side=0){
    const top=2.68,depth=side?.72:.92;
    b(ink,x,1.36,z-depth/2,1.71,2.66,depth);
    b(0x262148,x,.43,z+.04,1.67,.73,.32);
    b(0x080920,x,1.61,z+.018,1.53,1.53,.12);
    b(0x061425,x,1.61,z+.084,1.367,1.367,.022);
    for(const n of [-1,1]){
      b(accent,x+n*.84,1.36,z-.22,.092,2.63,1.02);
      glow(accent,x+n*.86,1.36,z+.304,.041,2.57,.047);
      b(0x34304c,x+n*.786,.83,z+.22,.144,.18,.59,-.15);
      for(let i=0;i<7;i++)glow(i===1?gold:accent,x+n*(.22+i*.073),.36,z+.21,.043,.08,.032,0,0,n*.28);
      glow(0xfde7ca,x+n*.694,1.61,z+.088,.016,1.42,.015);
      glow(accent,x,1.61+n*.694,z+.088,1.4,.013,.017);
    }
    b(0x211938,x,2.52,z+.09,1.65,.36,.32);
    b(0x3d3262,x,.79,z+.24,1.74,.153,.62,-.13);
    glow(accent,x,.748,z+.554,1.71,.035,.021);
    glow(gold,x,top,z+.26,1.66,.022,.04);
    b(0x090817,x,.46,z+.24,.29,.34,.06);
    for(const n of [-1,1])glow(0xff635f,x+n*.064,.504,z+.275,.039,.116,.013);
    r(0x11111d,x-.49,.862,z+.34,.096,.03,.096);
    r(gold,x-.49,.947,z+.34,.024,.18,.024);
    s(0xfe285c,x-.49,1.037,z+.34,.076,.076,.076);
    for(let i=0;i<4;i++){
      r(ink,x+.17+i*.137,.85,z+.348,.067,.028,.067);
      r([0xfd4e51,0x79f7ef,0xfbbc43,accent][i],x+.17+i*.137,.871,z+.348,.052,.028,.052,0,0,0,true);
    }
    if(side){
      for(let i=0;i<29;i++){
        const col=i%7,row=i/7|0;
        glow([0x74ebff,0xf265c4,accent,gold][(i+row)%4],x+(col-3)*.156,2.11-row*.156,z+.113,.125,.091,.026);
      }
      glow(gold,x,1.104,z+.11,.312,.046,.021);
    }
    sign(group,title,1.53,.287,x,2.515,z+.261,accent);
  }
  consoleAt(0,0);
  for(const n of [-1,1]){
    consoleAt(n*2.27,-1.32,n);
    // Attendant with visor, coiled headphones, boots and a hand on the controls.
    const x=n*2.41;
    r(ink,x,.46,-.24,.073,.8,.073);
    r(0x892550,x,.85,-.24,.32,.115,.32);
    for(const t of [-1,1]){
      b(ink,x+t*.127,.67,-.462,.17,.43,.21);
      b(0x292743,x+t*.127,.895,-.386,.178,.169,.42);
      b(n<0?0x728cda:0x9a2a66,x+t*.213,1.148,-.56,.115,.54,.15,-.95);
      s(gold,x+t*.213,.975,-.809,.077,.08,.092);
    }
    b(n<0?0x325084:0x9a2a66,x,1.151,-.294,.431,.496,.297);
    b(accent,x,1.4,-.294,.463,.075,.313);
    const head=new T.Group();head.position.set(x,1.65,-.33);group.add(head);
    const h=kit(head);h.s(ink,0,0,0,.22,.246,.225);
    h.b(0x344061,0,.043,0,.431,.172,.457);
    for(const t of [-1,1])h.s(accent,t*.221,0,0,.064,.127,.122,0,0,0,true);
    h.b(gold,0,.243,0,.181,.038,.19);h.b(accent,0,.06,.232,.243,.023,.016,0,0,0,true);h.bake();
    parts.push([head,n]);
    for(let k=0;k<4;k++){
      const u=3.47+k*.257;
      glow(k%2?accent:0x9d42e4,n*u,2,-2.34,.092,4.86,.094,0,0,n*.34);
    }
    for(let k=0;k<4;k++)glow(k%2?accent:0x6064ae,n*(1.03+k*.12),.021,.04,.036,.01,2.72);
  }
  const deco=new T.Group();deco.position.set(0,3.03,-2.2);group.add(deco);
  const d=kit(deco),key=['snake','2048','wordle','lights-out','sliding-15','nonogram','sudoku','connect-four'].indexOf(id);
  for(let i=0;i<31;i++){
    const u=i/30,theta=u*Math.PI*2,x=(u-.5)*6.6;
    const color=i%3===1?0xfed685:accent;
    if(key===0)d.s(color,x,Math.sin(x*2)*.61,Math.cos(x*2)*.47,.145,.145,.14);
    if(key===1)d.b(color,x,.2*(i%5),0,.177,.21+(i%5)*.22,.19,0,.32);
    if(key===2||key===5)d.b(color,x,Math.sin(i*7)*.73,0,.145,.31,.15,0,0,i*.3);
    if(key===3||key===7)d.r(color,x,Math.cos(i*3)*.72,0,.15,.08,.15,Math.PI*.5);
    if(key===4||key===6)d.b(color,Math.cos(theta)*3,Math.sin(theta)*.93,Math.sin(theta*2),.22,.22,.22,.4,i);
  }
  d.bake();bake();
  return t=>{for(const [h,n]of parts)h.rotation.y=n*.25+.24*Math.sin(t*1.42+n);
    deco.position.y=3.2+Math.sin(t*.79)*.17;deco.rotation.y=.12*Math.sin(.68*t);};
}
