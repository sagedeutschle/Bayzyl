import * as T from 'three';

const pi=Math.PI,gold=0xf0b757,edge=0xffe8a1,bronze=0x995331,ink=0x170f27;
const wine=0x65172f,velvet=0xb82142,teal=0x096476,cyan=0x4adce4,rose=0xff647c;
const ivory=0xffefce,amber=0xffba5d;

// Backlit fan windows, glass and the suit medallions share a single texture atlas.
function windows(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<8;i++){
    ctx.save();ctx.translate(i%4*512,Math.floor(i/4)*512);
    ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();
    if(i<3){
      const g=ctx.createLinearGradient(0,0,0,512);
      g.addColorStop(0,'#241125');g.addColorStop(.28,['#ad3448','#138597','#ffb451'][i]);
      g.addColorStop(.61,['#f38950','#54c6df','#ffe1a1'][i]);g.addColorStop(1,'#471627');
      ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
      ctx.strokeStyle='#4c1e2c88';ctx.lineWidth=7;
      for(let k=0;k<19;k++){
        ctx.beginPath();ctx.moveTo(256,491);ctx.lineTo(256+(k-9)*65,-32);ctx.stroke();
      }
      for(let k=0;k<5;k++){
        const r=230-k*13;
        ctx.lineWidth=k%2?4:7;ctx.strokeStyle=k%2?'#f7c564':'#461223';
        ctx.beginPath();ctx.moveTo(256-r,512);ctx.lineTo(256-r,270);
        ctx.arc(256,270,r,pi,2*pi);ctx.lineTo(256+r,512);ctx.stroke();
      }
    }else if(i===3){
      const g=ctx.createLinearGradient(0,0,420,200);
      for(const [u,a] of [[0,.21],[.16,.08],[.17,.32],[.235,.27],[.24,.07],[.28,.22],[.285,.08],[.77,.09],[.78,.20],[1,.08]])
        g.addColorStop(u,'rgba(134,226,255,'+a+')');
      ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
    }else{
      ctx.fillStyle='#261428';ctx.strokeStyle='#ffce67';ctx.lineWidth=25;
      ctx.beginPath();ctx.arc(256,256,229,0,2*pi);ctx.fill();ctx.stroke();
      ctx.fillStyle=['#ffd577','#ff456b','#60efff','#ff6060'][i-4];
      ctx.translate(256,256);
      if(i===5)ctx.fill(new Path2D('M0 -181L132 0L0 181L-132 0Z'));
      else{
        if(i===4||i===6)ctx.fill(new Path2D('M0 0L-69 156L69 156Z'));
        if(i===6){
          for(const [x,y] of [[0,-85],[-76,24],[76,24]]){
            ctx.beginPath();ctx.arc(x,y,78,0,pi*2);ctx.fill();
          }
        }else{
          if(i===4)ctx.scale(1,-1);
          ctx.fill(new Path2D('M0 -84C98 -206 219 -72 108 36L0 149L-108 36C-219 -72 -98 -206 0 -84Z'));
        }
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Palm fronds have a folded central vein and droop at the tips.
function foliage(){
  const vertices=[];
  for(let i=0;i<9;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),h=i%2?.64:.41;
    const point=(r,y,w)=>[dx*r-dz*w,y,dz*r+dx*w];
    const mid=point(.38,h,0),tip=point(.83,h-.35,0);
    for(const side of [-1,1]){
      const rim=point(.39,h-.09,side*.15);
      vertices.push(0,0,0,...rim,...mid,...mid,...rim,...tip);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
  return geo;
}

export function terraces(world,{width,back,max,entrance,box,pill,orb,beam,slots,bridges=[]}){
  const front=back+2,wall=width-2,depth=max-front;
  const signs=[],glass=[],palms=[],lifts=[];
  // Each gallery uses tangent coordinates and a positive depth measured from its rail.
  for(const side of [0,-1,1]){
    const rear=!side,angle=-side*pi/2,C=Math.cos(angle),S=Math.sin(angle);
    const length=rear?2*wall:depth;
    const X=(u,d)=>side*wall+u*C-d*S;
    const Z=(u,d)=>(rear?front:(front+max)/2)-u*S-d*C;
    const B=(u,y,d,w,h,l,tint,lit=false)=>box(X(u,d),y,Z(u,d),w,h,l,tint,angle,lit);
    const P=(u,y,d,r,h,tint,lit=false)=>pill(X(u,d),y,Z(u,d),r,r,h,tint,lit);
    const line=(u,y,d,v,h,f,r,tint,lit=false)=>beam(X(u,d),y,Z(u,d),X(v,f),h,Z(v,f),r,r,tint,lit);
    const panel=(u,y,d,w,h,icon,turn=0)=>(icon===3?glass:signs).push([X(u,d),y,Z(u,d),w,h,angle+turn,icon]);
    const bays=rear?[-11,-4,4,11]:[-16,-8,0,8,16,24].map(z=>side*(z-(front+max)/2));
    function plant(u,y,d){
      P(u,y+.29,d,.286,.56,ink);P(u,y+.56,d,.312,.085,gold);
      B(u,y+.94,d,.085,.776,.085,bronze);
      palms.push([X(u,d),y+1.29,Z(u,d),u]);
    }
    function rail(a,b,y){
      const span=b-a,mid=(a+b)/2;
      B(mid,y+.91,0,span,.074,.105,gold);
      B(mid,y+.877,-.053,span,.045,.044,edge,true);
      B(mid,y+.156,0,span,.053,.067,bronze);
      const n=Math.ceil(span/1.75);
      for(let i=0;i<=n;i++)B(a+span*i/n,y+.45,0,.052,.91,.056,gold);
    }
    function slab(y,cap=false){
      const run=length+(rear?12:0);
      B(0,y-.207,3,run,.414,6,ink);
      B(0,y-.052,3,run,.12,5.96,wine);
      B(0,y-.16,-.035,length,.34,.18,bronze);
      B(0,y-.158,-.136,length,.153,.049,ink);
      B(0,y-.063,-.16,length,.064,.054,edge,true);
      B(0,y-.313,-.16,length,.053,.058,amber,true);
      B(0,y-.437,1.12,run,.063,.17,gold,true);
      if(cap)return;
      const gaps=rear?(y===4.6?[[0,2.5]]:[]):(y===9.2?[2,18,28.76]:[-6,10])
        .map(z=>[side*(z-(front+max)/2),1.3]);
      if(!rear)for(const bridge of bridges){
        if(bridge.y!==y)continue;
        const z=side>0?bridge.z2:bridge.z1;
        gaps.push([side*(z-(front+max)/2),bridge.width*.5+.05]);
      }
      gaps.sort((a,b)=>a[0]-b[0]);
      let start=-length/2;
      for(const [u,w] of gaps){
        if(u-w>start)rail(start,u-w,y);
        start=Math.max(start,u+w);
      }
      if(start<length/2)rail(start,length/2,y);
    }
    function column(u,y){
      P(u,y+2,2.05,.229,4.1,ink);
      P(u,y+.24,2.05,.337,.47,bronze);
      P(u,y+3.92,2.05,.411,.33,gold);
      for(const k of [-1,1]){
        B(u+.153*k,y+2.12,1.876,.043,3.32,.058,amber,true);
        line(u,y+3.12,2,u+k*.988,y+4.12,2,.091,gold);
      }
      B(u,y+2.1,1.83,.091,3.38,.07,bronze);
    }
    function bar(u,y,tint){
      B(u,y+.52,3.84,5.43,1.04,.73,wine);
      B(u,y+.93,3.45,5.48,.071,.053,tint,true);
      B(u,y+1.11,3.82,5.77,.145,.94,gold);
      for(let i=-2;i<=2;i++){
        const x=u+i;
        B(x,y+.37,2.815,.109,.74,.109,gold);
        B(x,y+.74,2.815,.53,.14,.53,velvet);
        B(x,y+.96,2.571,.52,.36,.083,ink);
        B(x,y+1.14,2.571,.52,.059,.083,gold);
      }
      for(const h of [1.65,2.31]){
        B(u,y+h,5.16,5.13,.075,.45,edge,true);
        for(let i=0;i<10;i++){
          const x=u+(i-4.5)*.46;
          B(x,y+h+.18,5.1,.183,.295,.168,[ink,teal,wine][i%3]);
          B(x,y+h+.39,5.1,.068,.13,.076,gold);
        }
      }
    }
    function suite(u,y,tint){
      // Projecting bay window, brass valance, dark satin drapes and a curved banquette.
      B(u,y+.071,3.61,6.62,.142,4.29,bronze);
      B(u,y+.151,3.68,6.4,.048,4.01,wine);
      B(u,y+3.844,3.466,6.725,.45,4.57,ink);
      for(const h of [.186,3.641,3.936])B(u,y+h,1.401,6.66,.081,.116,h===3.641?edge:gold,h===3.641);
      panel(u,y+1.916,1.477,6.43,3.39,3);
      for(const k of [-1,1]){
        B(u+k*3.218,y+1.98,1.51,.164,3.6,.198,gold);
        B(u+k*2.55,y+1.98,1.51,.05,3.6,.083,gold);
        for(let j=0;j<3;j++)B(u+k*(3.04-j*.22),y+1.923,5.23-j*.108,.277,3.56,.46,j%2?wine:velvet);
        B(u+k*2.85,y+1.565,4.82,.695,.126,.083,gold);
        B(u+k*1.944,y+.469,3.74,.69,.525,1.741,tint);
        B(u+k*1.944,y+.834,3.8,.796,.274,1.57,velvet);
        B(u+k*2.287,y+1.047,3.8,.167,.891,1.78,tint);
        B(u+k*1.254,y+.967,4.235,.623,.63,.611,gold);
      }
      B(u,y+.519,4.493,4.219,.703,.97,tint);
      B(u,y+.913,4.73,4.319,.986,.46,velvet);
      B(u,y+1.459,4.73,4.338,.084,.496,gold);
      P(u,y+.53,2.909,.128,.76,gold);
      P(u,y+.844,2.909,.889,.106,ink);
      P(u,y+.908,2.909,.89,.044,edge,true);
      B(u,y+1.133,2.9,.134,.419,.134,teal);
      for(const k of [-.31,.31]){
        B(u+k,y+1.064,2.886,.036,.264,.036,gold);
        orb(X(u+k,2.886),y+1.233,Z(u+k,2.886),.093,ivory,true);
      }
      plant(u+2.68,y+.172,2.611);
      B(u,y+3.312,3,.064,1.072,.064,gold);
      P(u,y+2.721,3,.431,.293,ivory,true);
      P(u,y+2.612,3,.496,.066,gold);
    }
    // Ground-floor girders sit behind the reels and connect the globe lamps
    // to the underside of the mezzanine. Leave the bar's panorama open.
    if(rear){
      for(let j=-6;j<=6;j+=2){
        if(entrance&&j===0)continue;
        const x=width*j/7;
        B(x,2.1,2.56,.387,4.2,.46,ink);
        for(const k of [-1,1]){
          B(x+.143*k,2.13,2.317,.043,4.06,.052,gold,true);
          line(x,3.24,2.52,x+1.25*k,4.15,2.52,.145,bronze);
        }
      }
      B(0,4.083,2.56,2*width,.12,.58,gold);
    }else{
      const center=side*(back-front)/2;
      B(center,2.1,2.84,max-back,4.2,.35,ink);
      for(const h of [2.38,3.838,4.082])B(center,h,2.52,max-back,.063,.113,gold,true);
      for(let i=0;i<=7;i++){
        const u=side*(back+7.2*i-(max+front)/2);
        B(u,2.08,2.421,.57,4.16,.502,bronze);
        B(u,3.935,2.025,.583,.62,.55,ink);
        B(u,3.998,2.025,.83,.096,.83,edge,true);
        if(i<7)panel(u+side*3.6,2.128,2.636,6.518,3.22,i%2);
      }
    }
    for(const y of [4.6,9.2,13.8]){
      slab(y);
      B(0,y+2.04,6.13,length+(rear?12:0),4.12,.27,ink);
      for(let i=0;i<bays.length;i++){
        const u=bays[i],top=y===13.8;
        const hue=(i+(y===9.2?1:0))%2;
        panel(u,y+2.03,5.934,6.838,4.01,top?2:hue);
        if(top){
          suite(u,y,hue?teal:wine);
        }else{
          if(hue)bar(u,y,rose);
          else{
            for(let j=-2;j<=2;j++)slots(X(u+j*.921,3.76),Z(u+j*.921,3.76),angle,[cyan,gold,rose][i%3],y);
            for(const j of [-1,1])plant(u+2.94*j,y,4.316);
          }
          B(u,y+3.47,3.88,6.33,.695,1.139,wine);
          for(const h of [3.127,3.773])B(u,y+h,3.29,6.37,.064,.094,amber,true);
          panel(u,y+3.251,3.133,1.34,1.34,4+(i+(y===9.2?2:0))%4);
        }
      }
      const columns=rear?[-15,-7.5,0,7.5,15]:[-20,-12,-4,4,12,20].map(z=>side*(z-(front+max)/2));
      for(const u of columns)column(u,y);
    }
    slab(18.4,true);
    if(rear)for(const k of [-1,1]){
      const x=k*16.585;
      B(x,10.87,4.45,2.51,14.33,.823,ink);
      for(const s of [-1,1])B(x+s*1.03,10.87,3.932,.094,14.322,.191,amber,true);
      lifts.push(x);
    }
  }
  // Atlas UVs are per panel. Draw the opaque surfaces first, then the tinted glazing.
  const map=windows(),tmp=new T.Object3D();
  for(const entries of [signs,glass]){
    const pos=[],uv=[],idx=[];
    for(const [x,y,z,w,h,a,tile] of entries){
      const k=pos.length/3;
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
        pos.push(x+(i-.5)*w*Math.cos(a),y+(j-.5)*h,z-(i-.5)*w*Math.sin(a));
        uv.push((tile%4+.01+i*.98)/4,(1-Math.floor(tile/4)+.01+j*.98)/2);
      }
      idx.push(k,k+1,k+2,k,k+2,k+3);
    }
    const geo=new T.BufferGeometry();geo.setIndex(idx);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const pane=entries===glass;
    const mat=new T.MeshBasicMaterial({map,transparent:pane,depthWrite:!pane,alphaTest:pane?0:.4,side:T.DoubleSide});
    mat.forceSinglePass=true;
    world.add(new T.Mesh(geo,mat));
  }
  const greenery=new T.InstancedMesh(foliage(),new T.MeshStandardMaterial({color:0x16805b,side:T.DoubleSide}),palms.length);
  palms.forEach(([x,y,z,a],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.set(0,a,0);tmp.updateMatrix();greenery.setMatrixAt(i,tmp.matrix);
  });
  world.add(greenery);
  const car=[[0,1.34,1.73,2.335,teal],[0,.128,2,.193,amber],[0,2.565,2,.193,amber],
             [-.82,1.34,.065,2.3,edge],[.82,1.34,.065,2.3,edge]];
  const cars=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),lifts.length*car.length);
  cars.frustumCulled=false;world.add(cars);
  for(let i=0;i<cars.count;i++)cars.setColorAt(i,new T.Color(car[i%car.length][4]));
  tmp.rotation.set(0,0,0);
  return t=>{
    lifts.forEach((x,i)=>{
      const base=9.2+4.6*Math.cos(t*.47+i*pi);
      car.forEach(([dx,dy,w,h],j)=>{
        tmp.position.set(x+dx,base+dy,front-3.812+(j?.088:0));
        tmp.scale.set(w,h,.14);tmp.updateMatrix();cars.setMatrixAt(i*car.length+j,tmp.matrix);
      });
    });
    cars.instanceMatrix.needsUpdate=true;
  };
}
