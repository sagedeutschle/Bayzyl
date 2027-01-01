// Small floor machines and moving ornaments share batched geometry with the hall.
// There are no game decisions here. Everything depends on scene time and location.
import * as T from 'three';
const tau=2*Math.PI;
const gold=0xffc463,white=0xffefc2,ink=0x161025,brass=0xb87834,rose=0xff315e,cyan=0x48eaff;
const shades=[0x74eeff,0xff5c9a,0xffc553,0xbf7bff];
function suit(path){
  const g=new T.ExtrudeGeometry(new T.Shape(path.map(([x,y])=>new T.Vector2(x,y))),
    {depth:.115,bevelEnabled:true,bevelSegments:1,bevelThickness:.036,bevelSize:.032});
  g.center();return g;
}
// Reserve the rail, chair backs, dealer, and the player's approach to each
// table. The floor and guests share this plan only while a room is built.
export function planFloor(tables,centers,back,max,width,entrance=false){
  const obstacles=[],landmarks=[];
  const reserve=(x,z,r)=>obstacles.push({x,z,r});
  function clearance(x,z){
    let gap=Math.min(entrance?Math.abs(x)-.78:Infinity,width-1.68-Math.abs(x),z-back-1.04,max-z);
    for(const p of obstacles)gap=Math.min(gap,Math.hypot(x-p.x,z-p.z)-p.r);
    return gap;
  }
  function free(x,z,r){
    if(entrance&&Math.abs(x)<.78+r)return false;
    if(Math.abs(x)+r>width-1.68||z-r<back+1.04||z+r>max)return false;
    for(const p of obstacles)if((x-p.x)**2+(z-p.z)**2<(r+p.r)**2)return false;
    return true;
  }
  for(const {x,z,r,id} of tables){
    reserve(x,z,r);
    reserve(x,z+1.96,.66);
    reserve(id==='slots'?x-1.31:x,z-(id==='slots'?1.03:1.144),.53);
    for(const side of [-1,1])for(const a of [.35,1.02,1.69]){
      reserve(x+side*Math.sin(a)*(r+.29),z+Math.cos(a)*1.4,.43);
    }
  }
  function install(center,i,kind){
    // A slight shift toward the open side accommodates perspective compression.
    let {x,z}=center,gap=clearance(x,z);
    for(const radius of [.39,.78,1.14]){
      for(let j=0;j<12;j++){
        const a=j*tau/12,u=center.x+radius*Math.sin(a),v=center.z+radius*Math.cos(a);
        const space=clearance(u,v);
        if(space>gap+.12){x=u;z=v;gap=space;}
      }
      if(gap>2.2)break;
    }
    if(kind==='fountain'&&gap<1.07)kind='drinks';
    if(kind==='machines'&&gap<1.42)kind='drinks';
    if(gap<.96)return;
    const count=gap>1.95?3:2;
    const r=kind==='fountain'?Math.min(2.38,gap-.12):kind==='machines'?count*.47+.36:.84;
    reserve(x,z,r);
    landmarks.push({x,z,r,i,kind,count});
  }
  centers.forEach((center,i)=>install(center,i,['fountain','drinks','machines','fountain'][i]));
  // Keep a second set of attractions in broad open junctions, if available.
  for(let i=1;i<centers.length;i++){
    const a=centers[i-1],b=centers[i];
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    if(clearance(x,z)>2.42)install({x,z},3+i,i===2?'machines':'drinks');
  }
  return {centers,landmarks,back,max,width,free,reserve};
}

export function salon(world,{tables,plan,box,polo,orb,pill,slots}){
  const {back,width,landmarks}=plan;
  const cube=new T.BoxGeometry(),globe=new T.SphereGeometry(1,6,4),drum=new T.CylinderGeometry(1,1,1,10);
  const shapes=[
    suit([[0,-.82],[-.7,-.08],[-.8,.34],[-.63,.67],[-.31,.72],[0,.45],[.31,.72],[.63,.67],[.8,.34],[.7,-.08]]),
    suit([[0,.91],[.61,.05],[0,-.91],[-.61,.05]]),
    suit([[0,.96],[-.66,.24],[-.77,-.09],[-.59,-.41],[-.28,-.39],[-.076,-.24],[-.28,-.74],[.28,-.74],[.076,-.24],[.28,-.39],[.59,-.41],[.77,-.09],[.66,.24]])
  ];
  const material=new T.MeshBasicMaterial({toneMapped:false});
  const instances=new Map(),moving=[];
  const tmp=new T.Object3D(),shade=new T.Color();
  function adorn(shape,hue,run){
    if(!instances.has(shape))instances.set(shape,[]);
    instances.get(shape).push([run,hue]);
  }
  const phase=(a,b)=>.5+.5*Math.cos(a+b);
  function marque(x,z,y,hue,n,size=1){
    const r=.67*size;
    // Double-sided enamel suit turns on a brass plinth with a chasing light halo.
    pill(x,y-.72*size,z,.34*size,.34*size,.11,gold);
    pill(x,y-.61*size,z,.19*size,.19*size,.18,ink);
    adorn(shapes[n%3],hue,(o,t)=>{
      o.position.set(x,y+.052*Math.sin(2*t+n),z);
      o.rotation.set(-.27,t*1.48+n*.71,.08);o.scale.setScalar(.57*size);
    });
    for(let i=0;i<14;i++){
      const a=tau*i/14;
      adorn(globe,i%2?white:hue,(o,t)=>{
        o.position.set(x+Math.sin(a)*r,y+Math.cos(a)*r*.86,z-Math.cos(a)*r*.5);
        o.rotation.set(0,0,0);o.scale.setScalar(size*(.026+.037*phase(a,t*4)));
      });
    }
  }
  function jar(x,y,z,i){
    const hue=shades[i%4],h=.12+.025*(i%3);
    pill(x,y+h/2,z,.085,.085,h,hue);
    box(x,y+h+.0125,z,.17,.025,.17,gold);
    box(x,y+h*.4,z+.087,.097,.068,.01,white,0,true);
  }
  function reels(x,z,a,n){
    for(let k=-1;k<=1;k++){
      const dx=.18*k;
      adorn(cube,shades[(n+k+1)%4],(o,t)=>{
        const p=t*3.2+n;
        const th=(p<0?0:p%9<4?Math.min(1,p%9/3.6)**.87:1)*tau*(3+k);
        o.position.set(x+dx*Math.cos(a)+.377*Math.sin(a),1.348,z+.377*Math.cos(a)-dx*Math.sin(a));
        o.rotation.set(th,a,0,'YXZ');o.scale.set(.11,.17,.083);
      });
    }
  }
  for(const {x,z,kind,i:n,count} of landmarks){
    const hue=shades[n%4];
    if(kind==='drinks'){
      // The soda glasses stay upright on the rotating tray.
      pill(x,.07,z,.8,.8,.12,ink);
      pill(x,.32,z,.16,.16,.64,gold);
      pill(x,.77,z,.70,.70,.15,ink);polo(x,.85,z,.72,.72,gold,true);
      pill(x,1.18,z,.099,.099,.67,0x773451);
      for(let k=0;k<5;k++){
        const a=tau*k/5;
        // Tumbler, cream float and a tilted straw.
        for(const [shape,tone,size,dy,tilt] of [[drum,shades[k%4],[.075,.16,.075],.08,0],[globe,white,[.07,.05,.07],.17,0],[cube,white,[.012,.14,.012],.22,.25]])adorn(shape,tone,(o,t)=>{
          const b=a+t*.68;
          o.position.set(x+.49*Math.cos(b),.87+dy+.034*Math.sin(2*t+a),z+.49*Math.sin(b));
          o.rotation.set(0,b,tilt);o.scale.set(...size);
        });
      }
      marque(x,z,2.04,hue,n);
    }else if(kind==='machines'){
      for(let j=0;j<count;j++){
        const u=(j-(count-1)/2)*.97,a=u*.33;
        slots(x+u,z-.16*Math.abs(u),a,hue);reels(x+u,z-.16*Math.abs(u),a,n+j);
      }
      marque(x,z,2.68,hue,n,.96);
      for(const side of [-1,1]){
        const xx=x+side*(count*.47+.16);
        pill(xx,.87,z,.064,.064,1.73,ink);
        orb(xx,1.8,z,.113,white,true);
      }
    }
  }
  // Working reels on the playable slot bank and in the gallery.
  for(const t of tables)if(t.id==='slots')for(let i=-1;i<=1;i++)reels(t.x+i*.81,t.z-.3,0,i+1);
  // Backlit jar shelves, stepped rail and the bright bar behind the first aisle.
  for(let i=-7;i<7;i++){
    if(plan.entrance&&(i===0||i===-1))continue;
    const x=(i+.5)*width/7,span=width/7-.12;
    const hue=shades[(i+7)%4];
    box(x,.57,back+.43,span,1.1,.84,ink,0,false,true);
    for(const y of [.15,.89,1.11])box(x,y,back+.87,span,.056,.072,y===.89?hue:gold,0,true);
    box(x,1.14,back+.48,span,.11,1,0x622434,0,false,true);
    for(let j=-2;j<=2;j++){
      jar(x+j*span*.14,1.22,back+.52,j+9+i);
      box(x+j*span*.15,.52,back+.88,.053,.57,.04,0x884917);
    }
    if(i%2)marque(x,back,3.78,hue,i+7,1.25);
    for(let j=0;j<12;j++){
      const u=(j-5.5)/12;
      box(x+u*span,4.46+.23*Math.sin(u*tau),back+.19,.035,.38+.3*Math.cos(u*tau),.035,white,0,true);
    }
  }
  // Rows of staggered circular pendant lights above each window.
  for(let i=-6;i<=6;i++){
    const x=i*width/7,z=back+.82;
    const h=2.78+.21*Math.sin(i*5);
    pill(x,4.2,z,.026,.026,3,brass);
    for(const k of [0,1,2])polo(x,h+k*.137,z,.42-.061*k,.42-.061*k,k?gold:rose,true);
    orb(x,h-.025,z,.153,white,true);
  }
  // Brass stems fan out to each table with a chasing pearl on each curve.
  // These are batched floor inlays. Nothing protrudes into a chair or aisle.
  for(const [i,origin] of plan.centers.entries()){
    const center=landmarks.find(f=>f.i===i) || origin;
    const group=tables.filter(p=>p.salon===i);
    for(const [j,p] of group.entries()){
      const dx=p.x-center.x,dz=p.z-center.z,d=Math.hypot(dx,dz);
      if(d<2.78)continue;
      const bend=(i%2?1:-1)*Math.min(d*.13,1.04);
      const pos=k=>k*(1-1.71/d);
      const bow=k=>4*k*(1-k)*bend/d;
      const x=k=>center.x+dx*pos(k)+dz*bow(k),z=k=>center.z+dz*pos(k)-dx*bow(k);
      for(let step=0;step<12;step++){
        const a=step/12,b=(step+1)/12,u=x(b)-x(a),v=z(b)-z(a);
        const angle=Math.atan2(u,v);
        for(const s of [-1,1]){
          box((x(a)+x(b))/2+s*.069*Math.cos(angle),.014,(z(a)+z(b))/2-s*.069*Math.sin(angle),
            .024,.009,Math.hypot(u,v)+.012,brass,angle);
        }
      }
      adorn(globe,shades[i],(o,t)=>{
        const k=(.23*t+j*.618+i*.3)%1;
        o.position.set(x(k),.026,z(k));o.rotation.set(0,0,0);o.scale.setScalar(.002+.063*Math.sin(Math.PI*k));
      });
    }
  }
  for(const [geometry,items] of instances){
    const group=new T.InstancedMesh(geometry,material,items.length);
    group.frustumCulled=false;
    items.forEach(([,hue],i)=>group.setColorAt(i,shade.set(hue)));
    world.add(group);moving.push({items,group});
  }
  return t=>{
    for(const {items,group} of moving){
      items.forEach(([run],i)=>{run(tmp,t);tmp.updateMatrix();group.setMatrixAt(i,tmp.matrix);});
      group.instanceMatrix.needsUpdate=true;
    }
  };
}
