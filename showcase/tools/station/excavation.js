import * as T from 'three';
import {kit} from './machines.js';

// A low-G mine with a bucket winch, mineral seams and headlamp drones.
export function quarry(group){
  const m=kit(group),slate=0x362737,copper=0xbc5f28,lamp=0xffc249,ice=0x77fff3;
  const rig=new T.Group();group.add(rig);
  m.b(slate,0,.38,0,1.78,.75,1.78);
  m.b(copper,0,.753,0,1.82,.075,1.82);
  for(let n of [-1,1]){
    for(let i=0;i<18;i++){
      for(const [x,z] of [[n*.873,(i-8.5)*.094],[(i-8.5)*.094,n*.873]])
        m.b(i%2?0x1c1c25:lamp,x,.803,z,.079,.012,.079);
    }
    for(let i=0;i<23;i++){
      const x=n*(1.78+Math.sin(i*7.7)*.34+(i%5)*.52),z=1.18-(i/5|0)*1.38-i%5*.16;
      const y=.26+.5*Math.cos(i*4.8);
      m.b([0x4c3044,0x603434,0x894541,0x4b4954][i%4],x,y,z,.63,1.39,.73,.33,i,i*.24);
      if(i%3!==0)for(let j=0;j<3;j++){
        const h=.4+.28*Math.sin(i*8+j);
        m.b(j%2?0x7042ae:0x248b94,x+j*.128-.1,y+.76,z,.165,h*2,.17,.28,i,(j-1)*.38);
        m.b(j%2?0xee8fff:ice,x+j*.128-.1-(j-1)*.32*h,y+.74+h*.87,z+h*.26,.123,.11,.12,.28,i,(j-1)*.38,true);
      }
    }
    // Braced lift tracks set into the shaft.
    for(const z of [-2.84,-3.78]){
      m.b(copper,n*.857,1.8,z,.117,3.6,.122);
      for(let i=0;i<5;i++){
        m.b(lamp,n*.852,.34+i*.695,z+.02,.044,.12,.178,0,0,0,true);
        m.b(0x86432c,n*.857,.34+i*.695,-3.31,.075,1.13,.088,(i%2?1:-1)*.94);
      }
    }
    m.r(lamp,n*.598,1.84,-3.12,.019,3.49,.019);
    m.b(slate,n*1.25,.804,-1.06,.12,1.58,.12);
    m.b(0x331523,n*1.25,1.548,-1.06,.413,.282,.4);
    m.b(lamp,n*1.25,1.548,-.842,.36,.176,.05,0,0,0,true);
  }
  m.b(slate,0,3.56,-3.31,2.18,.28,1.34);
  for(let i=0;i<8;i++)m.b(0x232137,0,i*.416,-4.8,8.88,.24,.536,0,0,i*.065);
  const cage=kit(rig);
  cage.b(0x51242a,0,0,-3.31,1.29,.74,1.29);cage.b(lamp,0,.286,-3.31,1.34,.12,1.34);
  for(let i=0;i<6;i++)cage.b(ice,(i-2.5)*.189,.363,-3.27,.235,.47,.231,i*.07,-i,.59*i);
  m.bake();cage.bake();
  const drone=new T.Group();group.add(drone);
  const bot=kit(drone);
  bot.s(0x1b1f36,0,0,0,.31,.237,.22);bot.r(lamp,0,.16,0,.33,.084,.33);
  bot.s(lamp,0,.2,0,.286,.206,.278);
  bot.s(0xffffa3,0,.258,.272,.076,.076,.061,0,0,0,true);
  for(const n of [-1,1]){
    bot.b(ice,n*.091,.032,.223,.046,.091,.028,0,0,0,true);
    bot.r(slate,n*.319,-.03,0,.071,.25,.071);bot.s(ice,n*.319,-.16,0,.047,.117,.047,0,0,0,true);
  }
  bot.bake();
  return t=>{rig.position.y=1.57+1.182*Math.sin(.66*t);drone.position.set(Math.sin(t*.59)*.76,1.138+.13*Math.cos(2*t),-1.38);drone.rotation.z=.16*Math.cos(t*.59);};
}
const colors=['#fdf4df','#90ecff','#98ffab','#ff987b','#ebbdff','#ffc969','#8efded','#ffd6b7','#ffb5cb'];
function tileMap(i){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#103040';c.fillRect(0,0,128,128);c.fillStyle=colors[i];
  c.font='bold 100px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(i,64,64);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
// Never receive hidden locations. Only already-visible cells affect the
// terrain, water, foam and beacons. A missed shot must leave a clear trace.
export function terrain(group,sea){
  const n=sea?10:9,size=sea?1.44:1.635,d=size/n;
  const mat=c=>new T.MeshStandardMaterial({color:c,roughness:sea?.31:.71,metalness:.16});
  const basic=color=>new T.MeshBasicMaterial({color});
  const water=[mat(0x07516b),mat(0x075c75),mat(0x095779)];
  const sand=[mat(0x9a5531),mat(0x875035),mat(0xa36237)];
  const hidden=mat(0x593236),safe=basic(0x18374b),marker=basic(0xfe6b39),foam=basic(0x92fff5),metal=mat(0xd2c8ac);
  const faces=colors.map((_,i)=>i?new T.MeshBasicMaterial({map:tileMap(i)}):safe);
  const tile=new T.BoxGeometry(d*.952,.066,d*.952),dot=new T.SphereGeometry(d*.145,9,7);
  const wave=new T.TorusGeometry(.04,.005,6,24),flag=new T.ConeGeometry(.039,.088,3);
  const layers=new T.Group();group.add(layers);
  const beam=new T.Mesh(new T.BoxGeometry(d,.003,d),new T.MeshBasicMaterial({color:0xffe9ae,transparent:true,opacity:.49}));
  beam.visible=false;group.add(beam);
  const cells=[];
  const base=sea?.805:.83;
  let time=0,lastEffect=-10,hovered=-1;
  for(let i=0;i<n*n;i++){
    const mesh=new T.Mesh(tile,sea?water[i%3]:sand[i%3]);
    const x=(i%n-(n-1)*.5)*d,z=((i/n|0)-(n-1)*.5)*d;
    mesh.position.set(x,base,z);
    const badge=new T.Mesh(dot,foam);badge.position.set(x,base+.051,z);badge.visible=false;
    const label=new T.Mesh(new T.PlaneGeometry(d*.92,d*.92),safe);label.rotation.x=-Math.PI/2;label.visible=false;
    label.position.set(x,base+.035,z);
    layers.add(mesh,badge,label);
    cells.push({mesh,badge,label,x,z,at:-3,open:false});
  }
  const pulse=new T.Mesh(wave,foam);group.add(pulse);pulse.rotation.x=-Math.PI/2;
  const sparks=new T.InstancedMesh(dot,foam,18),unit=new T.Object3D();group.add(sparks);sparks.frustumCulled=false;
  const plane=new T.Plane(new T.Vector3(0,1,0),-base-.033),spot=new T.Vector3();
  return {
    dispose(){for(const item of [...faces,...sand,...water,hidden,safe,marker,foam,metal,tile,flag,dot,wave]){item.map?.dispose();item.dispose();}},
    hit(ray){
      if(!ray.ray.intersectPlane(plane,spot))return -1;
      layers.worldToLocal(spot);
      const col=Math.floor(spot.x/d+n/2),row=Math.floor(spot.z/d+n/2);
      return col>=0&&row>=0&&col<n&&row<n?row*n+col:-1;
    },
    hover(i){hovered=i;},
    update(view,instant,action,shot){
      let hit=-1;
      view.cells.forEach(({tone,text},i)=>{
        const cell=cells[i],{mesh,badge,label}=cell;
        if(sea){
          const key=tone==='hit'||tone==='miss';
          badge.visible=key||tone==='ship';
          badge.material=tone==='hit'?marker:tone==='ship'?metal:foam;
          mesh.material=tone==='hit'?hidden:water[i%3];
          badge.geometry=tone==='ship'?tile:tone==='miss'?wave:dot;
          badge.rotation.x=tone==='miss'?-Math.PI/2:0;
          badge.scale.set(...(tone==='ship'?[.72,.65,.55]:tone==='hit'?[1.45,1.6,1.45]:[.65,.65,.65]));
          if(!instant&&action?.type==='fire'&&action.index===i)hit=i;
        }else{
          const open=tone.includes('revealed'),marked=tone.includes('flagged'),bomb=tone.split(' ').includes('mine');
          if(open!==cell.open){
            cell.open=open;
            cell.at=instant?-2:time+.018*(Math.abs(action.index%n-i%n)+Math.abs((action.index/n|0)-(i/n|0)));
          }
          mesh.material=open?safe:sand[i%3];
          label.visible=!!+text;
          if(label.visible)label.material=faces[+text];
          badge.visible=marked||bomb;badge.material=bomb?marker:foam;badge.geometry=marked?flag:dot;
          badge.rotation.z=marked?Math.PI/2:0;
          if(!instant&&action?.type==='reveal')hit=action.index;
        }
      });
      if(hit>=0){
        lastEffect=time;
        const c=cells[hit];pulse.position.set(c.x,base+.048,c.z);
        pulse.material=sparks.material=sea&&shot?.hit?marker:foam;
      }
    },
    tick(t){
      time=t;
      for(let i=0;i<cells.length;i++){
        const c=cells[i],h=sea?.007*Math.sin(3*t+c.x*8+c.z*2):c.open?-.035*Math.min(1,Math.max(0,(t-c.at)*5)):0;
        c.mesh.position.y=base+h;c.badge.position.y=base+h+.054;c.label.position.y=base+h+.034;
      }
      beam.visible=hovered>=0;
      if(beam.visible){const c=cells[hovered];beam.position.set(c.x,c.mesh.position.y+.037,c.z);}
      const f=(t-lastEffect)*1.75;
      pulse.visible=sparks.visible=f<1;
      if(f>=1)return;
      pulse.scale.setScalar(.5+f*4.8);
      for(let i=0;i<18;i++){
        const a=i*2.4,r=f*(.082+(i%4)*.045);
        unit.position.copy(pulse.position);unit.position.x+=r*Math.sin(a);unit.position.z+=r*Math.cos(a);
        unit.position.y+=f*(1-f)*(.51+i%5*.172);unit.scale.setScalar((1-f)*.73);unit.updateMatrix();sparks.setMatrixAt(i,unit.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
  };
}
