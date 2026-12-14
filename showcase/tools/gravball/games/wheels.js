import * as T from 'three';

// +X is the visible face of the right wheel. Reflecting the same geometry
// across the vehicle preserves the rake of the spokes and tread on both sides.
const tau=Math.PI*2;
const at=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)];
const graphite=0x252939,black=0x10131e,coal=0x191e2b,slate=0x393e4a;
const cream=0xffe9ad,champagne=0xffcb74,bronze=0x9a572c,gold=0xeaa04d;
const chrome=0xf9e3bb,steel=0x8290a1,rotor=0x566174,red=0xe83448;

// One indexed geometry per finish. Round surfaces have axial creases and
// smooth circumferences. Tread blocks and machined edges retain flat normals.
function batch(){
  const xyz=[],rgb=[],normal=[],index=[];
  const col=new T.Color(),u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3();
  function vertex(p,no,c){
    xyz.push(...p);normal.push(...no);col.set(c);rgb.push(col.r,col.g,col.b);
  }
  function face(points,c){
    const off=xyz.length/3;
    u.fromArray(points[1]).sub(v.fromArray(points[0]));
    v.fromArray(points[2]).sub(n.fromArray(points[0]));
    u.cross(v).normalize();
    const direction=u.toArray();
    for(const p of points)vertex(p,direction,c);
    for(let j=2;j<points.length;j++)index.push(off,off+j-1,off+j);
  }
  function roll(steps,profile){
    for(let k=1;k<profile.length;k++){
      const [x,r]=profile[k-1],[xx,rr,c]=profile[k];
      const dx=xx-x,dr=rr-r,h=Math.hypot(dx,dr),off=xyz.length/3;
      for(let j=0;j<steps;j++){
        const a=tau*j/steps,no=at(-dr/h,dx/h,a);
        vertex(at(x,r,a),no,c);vertex(at(xx,rr,a),no,c);
        const l=off+j*2,m=off+((j+1)%steps)*2;
        if(r)index.push(l,m,m+1);
        if(rr)index.push(l,m+1,l+1);
      }
    }
  }
  // Extrude a convex perimeter in the wheel plane. Positive winding is toward +X.
  function plate(points,x,xx,front,edge,cap=false){
    const top=points.map(([y,z])=>[xx,y,z]),bottom=points.map(([y,z])=>[x,y,z]);
    face(top,front);
    for(let j=0;j<points.length;j++){
      const k=(j+1)%points.length;
      face([bottom[j],bottom[k],top[k],top[j]],edge);
    }
    if(cap)face(bottom.reverse(),edge);
  }
  function patch(x,r,rr,a,b,c){
    face([at(x,r,a),at(x,rr,a),at(x,rr,b),at(x,r,b)],c);
  }
  function bake(material){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geom.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geom.setIndex(index);geom.computeBoundingSphere();
    return new T.Mesh(geom,material);
  }
  return {face,roll,plate,patch,bake};
}
function tire(b,detail){
  // Raised bead, two shoulder bevels, circumferential grooves, sidewall cap.
  const n=detail?56:20;
  b.roll(n,[
    [-.205,.317],[-.231,.348,black],[-.245,.395,graphite],
    [-.224,.439,coal],[-.191,.456,graphite],[-.149,.476,coal],
    [-.057,.476,black],[-.047,.488,slate],[.047,.488,black],
    [.057,.476,black],[.149,.476,coal],[.191,.456,graphite],
    [.224,.439,coal],[.24,.414,graphite],[.243,.37,graphite],
    [.236,.343,coal],[.211,.32,black],[-.205,.317,black]
  ]);
  // Extra circumference samples keep visible floor clearance below 0.7 mm.
  const belt=detail ? .4894 : .49;
  b.roll(detail?144:80,[[-.047,belt],[.047,belt,graphite]]);
  const count=detail?32:20;
  for(let j=0;j<count;j++){
    const a=tau*j/count,q=tau/count;
    for(const side of [-1,1]){
      const piece=(x,r,b)=>at(x*side,r,a+q*b);
      const block=(x,r,t,xx,rr,tt,c)=>{
        const p=[piece(x,r,t),piece(x,r,t+.702),piece(xx,rr,tt+.702),piece(xx,rr,tt)];
        if(side<0)p.reverse();
        b.face(p,c);
      };
      // Opposing shoulders meet in shallow chevrons. The central belt stays
      // continuous, keeping the contact radius steady throughout a turn.
      block(.055,.49,-.07,.161,.487,.12,j%3?graphite:0x303543);
      block(.161,.487,.12,.201,.47,.225,j%3?slate:graphite);
      if(detail){
        block(.201,.47,.225,.219,.451,.283,graphite);
        block(.219,.451,.283,.226,.435,.298,coal);
        block(.055,.472,-.07,.055,.49,-.07,black);
        for(const end of [0,.702]){
          const walls=[
            [piece(.055,.469,end-.07),piece(.055,.49,end-.07),piece(.161,.487,end+.12),piece(.161,.474,end+.12)],
            [piece(.161,.474,end+.12),piece(.161,.487,end+.12),piece(.201,.47,end+.225),piece(.201,.45,end+.225)],
            [piece(.201,.45,end+.225),piece(.201,.47,end+.225),piece(.219,.451,end+.283),piece(.219,.431,end+.283)]
          ];
          for(const wall of walls)b.face((end===0)===(side===1)?wall.reverse():wall,black);
        }
      }
    }
    if(detail){
      const start=a+q*.225;
      b.face([at(-.047,.49,start),at(-.047,.49,start+.015),at(0,.49,start-.016),at(0,.49,start-.031)],black);
      b.face([at(0,.49,start-.031),at(0,.49,start-.016),at(.047,.49,start+.015),at(.047,.49,start)],black);
    }
  }
  if(detail){
    b.roll(n,[[.242,.407],[.243,.402,black],[.245,.397,slate]]);
    b.roll(n,[[.243,.373],[.245,.365,slate],[.244,.361,black]]);
  }
  // The paired blocks and a broken pinstripe are position marks, not lettering.
  for(let j=0;j<2;j++){
    const a=j*Math.PI+.14;
    for(let i=0;i<4;i++){
      const f=a+i*.107;
      b.patch(.245,.382,.41,f,f+(i%2 ? .047 : .086),cream);
    }
    const count=detail?8:4;
    for(let k=0;k<count;k++){
      const f=a+.507+k*.62/count;
      b.patch(.245,.387,.398,f,f+.62/count,cream);
    }
    if(detail)for(let k=0;k<6;k++){
      const f=a+1.827+k*.075;
      b.patch(.245,.388,.407,f,f+.036,0xc7a977);
    }
  }
}
function alloy(b,detail){
  const n=detail?48:20;
  // Deep barrel with a rolled polished lip. The inboard hub closes the
  // underside without a protruding axle or an open end in the wheel well.
  b.roll(n,[[-.223,0],[-.223,.257,black],[-.208,.316,rotor],
    [-.195,.325,steel],[.207,.325,rotor],[.226,.332,champagne],
    [.232,.321,chrome],[.226,.306,gold],[.192,.293,bronze],
    [.176,.289,champagne],[-.196,.289,coal],[-.203,0,black]]);
  b.roll(detail?30:16,[[.033,.069],[.149,.107,bronze],[.206,.109,gold],
    [.219,.09,champagne],[.22,.067,bronze],[.213,.061,black],[.214,0,black]]);
  b.roll(8,[[.209,.055],[.231,.053,steel],[.241,.047,chrome],[.241,.036,0x241e32],
    [.238,.031,red],[.239,0,red]]);
  const arms=6;
  for(let i=0;i<arms;i++){
    const a=i*tau/arms,xy=(r,offset)=>[r*Math.cos(a)-offset*Math.sin(a),r*Math.sin(a)+offset*Math.cos(a)];
    const bar=(coords,x,xx,front,edge)=>b.plate(coords.map(q=>xy(...q)),x,xx,front,edge);
    // Each spoke branches near the hub. A narrower leading edge catches the
    // key light while the hollow between its prongs exposes the brake rotor.
    bar([[.078,-.031],[.272,.014],[.299,.043],[.292,.066],[.092,.025]],.143,.199,gold,bronze);
    bar([[.082,.011],[.186,.031],[.267,.119],[.249,.147]],.154,.185,champagne,bronze);
    if(detail){
      bar([[.099,-.018],[.269,.019],[.292,.044],[.269,.041],[.102,.003]],.198,.205,champagne,gold);
      bar([[.155,.055],[.248,.124],[.24,.132]],.183,.191,chrome,gold);
      const hole=xy(.077,.003);
      const bolt=(r,n=6)=>Array.from({length:n},(_,j)=>[hole[0]+r*Math.cos(j*tau/n),hole[1]+r*Math.sin(j*tau/n)]);
      b.plate(bolt(.013),.212,.224,black,bronze);
      b.plate(bolt(.008),.222,.23,chrome,steel);
    }
  }
  // The ventilated disc turns with the wheel. The caliper uses a separate,
  // non-spinning mount below.
  b.roll(n,[[.031,0],[.031,.257,coal],[.066,.257,steel],[.071,.247,chrome],
    [.071,.135,rotor],[.075,.122,steel],[.075,0,black]]);
  if(detail){
    for(let j=0;j<42;j++){
      const a=j*tau/42;
      for(const r of [.191,.224]){
        const d=r===.191?.039:0;
        b.patch(.072,r-.007,r+.007,a+d,a+d+.051,black);
      }
    }
    b.roll(24,[[-.217,.111],[-.237,.109,graphite],[-.242,.095,steel],[-.239,0,coal]]);
  }
}
function brake(b,detail){
  const q=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  const arc=(r,rr,a,h,count)=>Array.from({length:count+1},(_,i)=>q(rr,a+i*h/count))
    .concat([q(r,a+h),q(r,a)]);
  b.plate(arc(.166,.275,1.05,1.044,detail?9:4),.012,.122,red,0x932237,true);
  b.plate(arc(.181,.25,1.176,.798,detail?5:3),.121,.137,0xff5652,red);
  if(detail)for(const k of [-1,0,1])b.patch(.138,.196,.234,Math.PI/2+.127*k-.029,Math.PI/2+.127*k+.029,cream);
}
export function wheelSet({detail=true}={}){
  const group=new T.Group(),wheels=[];
  group.name='Steering and wheels';
  const rubber=batch(),alloys=batch(),calipers=batch();
  tire(rubber,detail);alloy(alloys,detail);brake(calipers,detail);
  const finish=(metalness,roughness)=>new T.MeshStandardMaterial({vertexColors:true,metalness,roughness});
  const tireMesh=rubber.bake(finish(.066,.794)),rimMesh=alloys.bake(finish(.51,.276)),brakeMesh=calipers.bake(finish(.182,.338));
  for(const z of [-1.26,1.26])for(const side of [-1,1]){
    const steering=new T.Group(),hub=new T.Group();
    steering.position.set(side*1.085,.49,z);
    steering.name=(z<0?'Front ':'Rear ')+(side<0?'left':'right');
    steering.scale.x=side;
    hub.name='Rolling assembly';
    hub.add(tireMesh.clone(),rimMesh.clone());
    steering.add(hub,brakeMesh.clone());group.add(steering);
    wheels.push({steering,hub,front:z<0});
  }
  function pose(spin,steer){
    for(const wheel of wheels){
      wheel.hub.rotation.x=spin;
      if(wheel.front)wheel.steering.rotation.y=steer;
    }
  }
  return {group,pose};
}
