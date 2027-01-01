import * as T from 'three';

export const colors=['#6ff5d0','#ffad81','#89caff','#f5a2ef'];
export const seats={
  2:[[-.59,.02],[.59,.02]],
  3:[[-.83,-.10],[0,.22],[.83,-.10]],
  4:[[-.94,-.15],[-.32,.19],[.32,.19],[.94,-.15]]
};
const tau=2*Math.PI;
// Meshes move independently. Only their immutable geometry and materials
// survive a rebuild. Each material here owns its own map, if any.
const used=Symbol('table update');
export const uncached={get:(_,make)=>make()};
export function tableCache(){
  const assets=new Map();
  let update=1;
  function sweep(all=false){
    for(const [key,asset] of assets){
      if(!all&&asset[used]===update)continue;
      asset.map?.dispose();
      asset.dispose();
      assets.delete(key);
    }
    update++;
  }
  return {
    get(key,make){
      if(!assets.has(key))assets.set(key,make());
      const asset=assets.get(key);
      asset[used]=update;
      return asset;
    },
    sweep,close:()=>sweep(true)
  };
}

export function dispose(root){
  const assets=new Set();
  root.traverse(o=>{
    if(o.isInstancedMesh)assets.add(o);
    if(o.geometry&&!o.geometry[used])assets.add(o.geometry);
    for(const m of [o.material].flat())if(m&&!m[used]){assets.add(m);if(m.map)assets.add(m.map);}
  });
  root.removeFromParent();
  for(const a of assets)a.dispose();
}

export function mesh(parent,geo,mat,x,y,z){
  const item=new T.Mesh(geo,mat);
  item.position.set(x,y,z);
  parent.add(item);return item;
}
function texture(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// All dimensions are metres on the casino floor. Keep the pedestal, dealer
// and chairs. The removable insert covers the display pieces on idle tables.
export function baize(game){
  const root=new T.Group();
  function rim(y,height,r,color,metalness){
    const layer=mesh(root,new T.CylinderGeometry(r,r,height,96),
      new T.MeshStandardMaterial({color,metalness,roughness:.43}),0,y,0);
    layer.scale.z=.647;
  }
  // Leave the outer rail exposed so spectators' arms stay outside the dice tray.
  const diceTray=game==='duel';
  const bottom=diceTray?-.46:-.14;
  if(diceTray)root.scale.setScalar(.76);
  rim(bottom/2-.026,-bottom-.052,1.49,0x311228,.23);
  rim(-.101,.02,1.51,0xcd8e4f,.38);
  rim(-.058,.071,1.52,0x25172c,.11);
  rim(-.018,.02,1.514,0xfcc26a,.4);
  rim(-.014,.024,1.474,0x100e20,.18);
  const rail=mesh(root,new T.TorusGeometry(1.45,.06,12,96),
    new T.MeshStandardMaterial({color:0x53192a,roughness:.45}),0,.006,0);
  rail.rotation.x=-Math.PI/2;rail.scale.y=.646;

  const map=texture(1536,1024,(g,w,h)=>{
    const grad=g.createRadialGradient(w*.45,h*.42,0,w*.5,h*.5,w*.56);
    const dice=game==='duel';
    grad.addColorStop(0,dice?'#136568':'#195947');
    grad.addColorStop(.75,dice?'#0a393f':'#0a362f');
    grad.addColorStop(1,'#06161d');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    let seed=91;
    const data=g.getImageData(0,0,w,h);
    for(let p=0;p<data.data.length;p+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const n=(seed>>>28)-7;
      for(let i=0;i<3;i++)data.data[p+i]+=n;
    }
    g.putImageData(data,0,0);
    g.translate(w/2,h/2);g.scale(w/2,h/2);
    const gold='#f4ca82';
    function circle(r,line,color){
      g.strokeStyle=color;g.lineWidth=line;
      g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
    }
    for(const r of [.913,.967,.979])circle(r,.004,gold);
    for(let i=0;i<120;i++){
      g.rotate(tau/120);
      g.fillStyle=i%5?'#dfcb9388':gold;
      g.fillRect(-.002,.925,.004,i%5?.012:.032);
      if(i%10===0){
        g.save();g.translate(0,.943);g.rotate(Math.PI/4);g.fillRect(-.012,-.012,.024,.024);g.restore();
      }
    }
    // Three interlocking rosettes embroidered behind the chip well.
    g.translate(0,-.39);g.scale(.67,1);
    circle(.376,.003,'#ffe9ab77');circle(.317,.004,'#ead19496');
    for(let i=0;i<16;i++){
      g.rotate(tau/16);
      g.beginPath();g.moveTo(0,.08);g.lineTo(.066,.22);g.lineTo(0,i%2?.336:.412);g.lineTo(-.066,.22);
      g.closePath();g.strokeStyle='#ffda8370';g.lineWidth=.003;g.stroke();
    }
  });
  const felt=mesh(root,new T.CircleGeometry(1,96),new T.MeshBasicMaterial({map,toneMapped:false}),0,0,0);
  felt.rotation.x=-Math.PI/2;felt.scale.set(1.405,.91,1);
  return root;
}

// A stack is a single textured cylinder. The edge has one stripe per layer.
function edge(tint,layers){
  const band=texture(256,32,g=>{
    g.fillStyle=tint;g.fillRect(0,0,256,32);
    g.fillStyle='#112135';for(let i=0;i<8;i++)g.fillRect(i*32,0,12,32);
    g.fillStyle='#02091baa';g.fillRect(0,27,256,5);
    g.fillStyle='#fffc';g.fillRect(0,0,256,3);
  });
  band.wrapT=T.RepeatWrapping;band.repeat.y=layers;
  return new T.MeshBasicMaterial({map:band,toneMapped:false});
}
function face(tint){
  const top=texture(128,128,g=>{
    g.fillStyle=tint;g.fillRect(0,0,128,128);g.translate(64,64);
    g.fillStyle='#122138';
    for(let i=0;i<8;i++){g.rotate(tau/8);g.fillRect(-9,48,18,17);}
    g.beginPath();g.arc(0,0,44,0,tau);g.fill();
    g.strokeStyle=tint;g.lineWidth=3;g.beginPath();g.arc(0,0,37,0,tau);g.stroke();
    g.rotate(Math.PI/4);g.fillStyle=tint;g.fillRect(-15,-15,30,30);
  });
  return new T.MeshBasicMaterial({map:top,toneMapped:false});
}

export function stack(parent,x,z,count,tint,r=.063,cache=uncached){
  const size=Math.max(1,Math.min(12,count)),height=.019*size,layers=Math.round(size);
  const body=cache.get('stack:'+r+':'+size,()=>new T.CylinderGeometry(r,r,height,32));
  const band=cache.get('edge:'+tint+':'+layers,()=>edge(tint,layers));
  const cap=cache.get('cap:'+tint,()=>face(tint));
  return mesh(parent,body,[band,cap,cap],x,height/2+.003,z);
}

function plate(name,index,lit,status){
  const tint=colors[index];
  const map=texture(384,132,g=>{
    g.fillStyle=lit?tint:'#071620';
    g.strokeStyle=tint;g.lineWidth=5;
    g.beginPath();g.roundRect(4,4,376,124,22);g.fill();g.stroke();
    g.textAlign='center';g.fillStyle=lit?'#051627':'#fff7e6';
    g.font='800 54px system-ui';g.fillText(name,192,58,342);
    g.font='700 42px system-ui';g.fillStyle=lit?'#071929':tint;
    g.fillText(status,192,109,344);
  });
  return new T.MeshBasicMaterial({map,transparent:true,toneMapped:false,depthWrite:false});
}

export function placeMark(parent,x,z,player,index,lit,status,cache=uncached){
  const plane=cache.get('plate',()=>new T.PlaneGeometry(.50,.172));
  const key=JSON.stringify([player.name,index,lit,status]);
  const print=cache.get(key,()=>plate(player.name,index,lit,status));
  const mark=mesh(parent,plane,print,x,.004,z+.248);
  mark.rotation.x=-Math.PI/2;
}
