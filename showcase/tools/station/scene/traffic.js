// The expressway climbs over the six surface tram lines. Between districts it
// sweeps out and down under the ferries. Positive offset is the outside lane.
const tau=2*Math.PI, spans=6;
export function roadPoint(a,offset,out){
  const c=Math.cos(a),s=Math.sin(a),rise=Math.cos(spans*a);
  const r=5.2-.42*rise,dr=.42*spans*Math.sin(spans*a);
  const d=offset/Math.hypot(r,dr);
  out.x=r*c+d*(r*c+dr*s);
  out.z=r*s+d*(r*s-dr*c);
  out.y=.28+.62*rise;
  return out;
}

// Vary spacing along a lane while keeping its order fixed. One in five
// vehicles has a cargo compartment. Long traffic cycles need no saved state.
export function trafficPlan(){
  const perLane=18,plan=[];
  for(const dir of [1,-1])for(let j=0;j<perLane;j++){
    const angle=tau*(j+(dir===1 ? .35 : .72)+.22*Math.sin(j*2.3+dir))/perLane;
    plan.push({dir,angle,van:j%5===0,paint:j*3+dir+1});
  }
  return plan;
}

export function bearing(angle,dir,t){
  const u=angle+(dir===1 ? .265 : -.352)*t;
  return u+.023*Math.sin(spans*u);
}

function viaduct(T,parent,radial,{brass,gold,steel,teal,white}){
  // Sweep each profile along the same curve as the cars. Each pass is one mesh
  // with vertex colours, including the rails along both deck edges.
  const segments=216;
  function sweep(strips,material){
    const xyz=[],rgb=[],indices=[],point={},color=new T.Color();
    for(const [inner,y0,outer,y1,tint] of strips){
      const start=xyz.length/3;
      color.set(tint);
      for(let i=0;i<=segments;i++){
        const angle=i*tau/segments;
        for(const [offset,height] of [[inner,y0],[outer,y1]]){
          roadPoint(angle,offset,point);
          xyz.push(point.x,point.y+height,point.z);
          rgb.push(color.r,color.g,color.b);
        }
        const k=start+i*2;
        if(i)indices.push(k-2,k,k-1,k-1,k,k+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    parent.add(new T.Mesh(geometry,material));
  }
  const shell=[[-.44,0,.44,0,0x203252],[.30,-.2,-.30,-.2,0x301e45]];
  const trim=[[-.017,.008,.017,.008,0xffbf57]];
  for(const edge of [-1,1]){
    shell.push([edge*.44,0,edge*.40,-.105,0xc88039],[edge*.40,-.105,edge*.30,-.2,0x372b4d]);
    trim.push([edge*.418,.012,edge*.446,.012,0xffcb6b],
      [edge*.41,-.085,edge*.427,-.038,edge===1?0x44dbed:0xfe759e]);
  }
  sweep(shell,new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.69,side:T.DoubleSide}));
  sweep(trim,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}));
  // Side towers stand on the truss edges, outside both the tram and taxi envelopes.
  for(let i=0;i<spans;i++){
    const a=i*tau/spans;
    for(const sign of [-1,1]){
      radial(parent,steel,4.80,.18,a,.57,.95,.14,sign*.40);
      radial(parent,gold,4.8,.40,a,.74,.15,.18,sign*.40);
      radial(parent,brass,4.8,.60,a,.88,.16,.21,sign*.40);
      for(const end of [-1,1]){
        radial(parent,teal,4.8+end*.29,.19,a,.038,.36,.08,sign*.4);
        radial(parent,gold,4.8+end*.443,.75,a,.088,.38,.114,sign*.40);
        radial(parent,white,4.8+end*.443,.963,a,.073,.06,.093,sign*.40);
      }
    }
  }
}

export function buildTraffic({T,fixed,radial,hullGeometry,fleet,plating,luminous,...finishes}){
  viaduct(T,fixed,radial,finishes);
  // Low slung coupes and tall, short-wheelbase delivery vans use the same
  // headlamp, brake and tail fin layout but different glasshouses and liveries.
  const paint=[0xffad19,0x58a5ff,0xf84265,0x5df1db,0xd589ff,0xffdd89,0xc6e9ff];
  const plan=trafficPlan(),bodyColor=new T.Color(),pose=new T.Object3D(),p={},front={},back={};
  const vehicles=[];
  for(const van of [false,true]){
    const metal=[
      [0x283049,[[0,.067,-.27,.095,.047],[0,.067,-.15,.142,.06],[0,.067,.15,.142,.06],[0,.05,.28,.09,.032]]],
      [0xffffff,[[0,.113,-.255,.139,.051],[0,.114,-.152,.15,.079],[0,.108,.13,.148,.051],[0,.085,.30,.097,.036]]],
      [0x294069,[[0,.148,van ? .024:-.157,.121,.021],[0,.165,van ? .05:-.101,.111,.073],[0,.17,.077,.11,.066],[0,.119,.204,.116,.029]]]
    ];
    if(van)metal.push([0xffffff,[[0,.174,-.327,.157,.132],[0,.174,.028,.157,.132]]]);
    else metal.push([0xeeeeff,[[0,.22,-.133,.092,.016],[0,.227,.055,.092,.014]]]);
    const lamps=[
      [van?0xf9b258:0x83eaff,[[0,.191,.089,.104,.037],[0,.143,.177,.116,.02]]],
      [van?0x81e9ff:0xffdf62,[[0,van ? .291:.241,-.078,.058,.016],[0,van ? .291:.241,-.012,.058,.016]]]
    ];
    for(const side of [-1,1]){
      metal.push([0xffffff,[[side*.136,.147,-.293,.022,.065],[side*.141,.11,.096,.016,.023]]]);
      lamps.push([0xfffcd5,[[side*.073,.10,.234,.043,.033],[side*.073,.093,.30,.036,.02]]],
        [0xff3450,[[side*.097,.104,van?-.345:-.29,.043,.026],[side*.097,.105,-.245,.043,.033]]]);
    }
    const batch=plan.filter(v=>v.van===van),count=batch.length;
    const hulls=fleet(hullGeometry(metal),plating,count),glass=fleet(hullGeometry(lamps),luminous,count);
    hulls.name=van?'Freight vans':'Sky taxis';
    batch.forEach(({dir,angle,paint:color},index)=>{
      hulls.setColorAt(index,bodyColor.set(paint[color%paint.length]));
      vehicles.push({hulls,glass,index,dir,angle});
    });
  }
  return t=>{
    for(const {hulls,glass,index,angle,dir} of vehicles){
      // A single monotonic curve per lane keeps headways even on the climbs.
      const a=bearing(angle,dir,t),lane=dir*.205;
      roadPoint(a,lane,p);
      roadPoint(a+.028*dir,lane,front);roadPoint(a-.028*dir,lane,back);
      const dx=front.x-back.x,dz=front.z-back.z;
      pose.position.set(p.x,p.y+.036,p.z);
      pose.rotation.set(-Math.atan2(front.y-back.y,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');
      pose.updateMatrix();
      hulls.setMatrixAt(index,pose.matrix);glass.setMatrixAt(index,pose.matrix);
    }
  };
}
