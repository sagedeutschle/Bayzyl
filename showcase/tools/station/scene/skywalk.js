import * as T from 'three';
import * as S from './surface.js';

// All dimensions are room-local metres. The two faces of a junction share
// actual vertices so the handrails can stop at the entrances to other spans.
export function skywalk(group,id){
  const {PI:pi,sin,cos,hypot}=Math,ring=id==='orrery',atrium=id==='atrium',club=id==='club',H=6.65,W=.95;
  const [enamel,accent,glass]={
    atrium:[0x48192f,0xffc97b,0xaddfff],orrery:[0x223752,0x90ceff,0x4eafff],gardens:[0x133c36,0x86ffd1,0x36deb9],
    reef:[0x113752,0x5af3ff,0x3fccef],club:[0x531932,0xff957f,0xe57d9e]
  }[id];
  const gold=0xd3954f,honey=0xffc367,cream=0xffe7b4,ink=0x141227;
  const metal=S.family(new T.MeshStandardMaterial(),'hull');
  const figure=new T.MeshStandardMaterial({roughness:.36,metalness:.28});
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const windows=new T.MeshBasicMaterial({transparent:true,opacity:.20,depthWrite:false});
  const box=new T.BoxGeometry(),gem=new T.OctahedronGeometry(),drum=new T.CylinderGeometry(1,1,1,8);
  const pieces=new Map(),o=new T.Object3D(),c=new T.Color(),point=(x,z,y=H)=>new T.Vector3(x,y,z);
  const lift=(a,h)=>point(a.x,a.z,a.y+h),mix=(a,b,f)=>a.clone().lerp(b,f);
  function place(shape,finish,tint,p,w,h,d,yaw=0,pitch=0){
    const key=shape.id+':'+finish.id;
    if(!pieces.has(key))pieces.set(key,{shape,finish,items:[]});
    o.position.copy(p);o.scale.set(w,h,d);o.rotation.set(pitch,yaw,0,'YXZ');o.updateMatrix();
    pieces.get(key).items.push([o.matrix.clone(),tint]);
  }
  function bar(a,b,w,h,tint,m=metal){
    const v=b.clone().sub(a);
    place(box,m,tint,mix(a,b,.5),w,h,v.length(),Math.atan2(v.x,v.z),-Math.atan2(v.y,hypot(v.x,v.z)));
  }
  const pin=(p,dy,r,h,color,m=metal)=>place(drum,m,color,lift(p,dy),r,h,r);
  const facet=(p,dy,r,h,color,m=glow)=>place(gem,m,color,lift(p,dy),r,h,r);
  const skin=[],paints=[];
  function face(a,b,d,e,tint){
    c.set(tint);
    for(const v of [a,b,d,a,d,e]){
      skin.push(v.x,v.y,v.z);paints.push(c.r,c.g,c.b);
    }
  }
  // Fluted top surface, gilded racing lines, and contrasting soffit inlays.
  function slab(a,b,d,e){
    for(const [s,t,col,y] of [[0,1,enamel,0],[.14,.16,gold,.004],[.84,.86,gold,.004],
      [.20,.80,ink,.003],[0,1,ink,-.145],[.27,.73,enamel,-.149],[.48,.52,gold,-.151]]){
      face(lift(mix(a,b,s),y),lift(mix(a,b,t),y),lift(mix(e,d,t),y),lift(mix(e,d,s),y),col);
    }
    for(const [u,v] of [[a,b],[b,d],[d,e],[e,a]])face(u,v,lift(v,-.145),lift(u,-.145),enamel);
    const n=Math.max(1,Math.round(a.distanceTo(e)/1.52));
    for(let i=0;i<n;i++){
      const f=(i+.5)/n,u=mix(a,e,f),v=mix(b,d,f);
      bar(lift(u,-.19),lift(v,-.19),.103,.1,gold);
      const center=mix(u,v,.5);
      facet(center,-.244,.155,.071,cream);
      bar(lift(mix(u,v,.04),.007),lift(mix(u,v,.96),.007),.024,.012,gold);
    }
  }
  const posts=new Set();
  function rail(a,b){
    const n=Math.max(1,Math.round(a.distanceTo(b)/1.48));
    for(const [y,w,h,col,m] of [[1.02,.093,.078,gold],[.96,.049,.032,cream,glow],[.18,.055,.055,gold],
      [-.073,.085,.163,enamel],[-.156,.089,.043,accent,glow],[-.50,.082,.075,gold],[-.547,.044,.023,honey,glow]]){
      bar(lift(a,y),lift(b,y),w,h,col,m);
    }
    bar(lift(a,.49),lift(b,.49),.022,.60,glass,windows);
    for(let j=0;j<=n;j++){
      const p=mix(a,b,j/n),key=[p.x,p.y,p.z].map(v=>v.toFixed(3)).join();
      if(!posts.has(key)){
        posts.add(key);
        bar(lift(p,-.515),lift(p,1.067),.073,.073,gold);
        pin(p,.098,.089,.208,enamel);
        if(!j||j%3===0){
          pin(p,1.11,.119,.072,gold);
          facet(p,1.316,.154,.258,cream);
          pin(p,1.495,.092,.055,gold);
          facet(p,1.586,.055,.094,accent);
        }else facet(p,1.071,.069,.077,honey);
      }
      if(j===n)continue;
      const q=mix(a,b,(j+1)/n),mid=mix(p,q,.5);
      for(const k of [p,q]){
        bar(lift(k,-.18),lift(mid,-.488),.051,.064,gold);
        const shoulder=mix(mid,k,.28);
        bar(lift(shoulder,.54),lift(mid,.84),.036,.038,gold);
        bar(lift(shoulder,.54),lift(mid,.235),.036,.038,gold);
      }
      facet(mid,.542,.056,.128,accent);
      facet(mid,-.476,.094,.111,honey);
    }
  }
  const routes=[];
  function route(points,count,speed){
    const path=new T.CatmullRomCurve3(points,true);
    path.arcLengthDivisions=500;
    routes.push({path,count,speed,length:path.getLength()});
  }
  // A door-sized arch follows the two handrail ends. All openings have
  // unobstructed headroom below the train, without any ground-floor posts.
  function portal(a,b,color){
    for(const p of [a,b]){
      pin(p,1.22,.091,2.44,gold);
      for(const y of [1.12,1.95,2.16])pin(p,y,.127,.066,color,glow);
      const inner=mix(p,mix(a,b,.5),.443);
      bar(lift(p,1.954),lift(inner,2.401),.093,.107,gold);
    }
    bar(lift(a,2.398),lift(b,2.398),.162,.147,enamel);
    bar(lift(a,2.49),lift(b,2.49),.13,.053,color,glow);
    for(let i=-2;i<=2;i++){
      const p=mix(a,b,.5+.096*i);
      const h=.254-Math.abs(i)*.081;
      bar(lift(p,2.484),lift(p,2.484+h),.094,.101,gold);
    }
    facet(mix(a,b,.5),2.398,.143,.177,color);
  }
  if(atrium){
    // The south branch from the Orrery lands in a cross-gallery. Both
    // 15-riser staircases meet real breaks in the existing 9.2 m loggias.
    const z=28.76,b=27.55,e=29.97,r=10.4,run=5.6/15;
    slab(point(-r,b),point(-r,e),point(r,e),point(r,b));
    rail(point(-r,b),point(r,b));
    slab(point(-W,e),point(W,e),point(W,30),point(-W,30));
    for(const s of [-1,1]){
      rail(point(s*W,e),point(s*r,e));
      for(let j=0;j<15;j++){
        const y=H+(j+1)*.17;
        const x=s*(r+run*(j+.5));
        place(box,metal,enamel,point(x,z,y-.133),run,.266,e-b);
        place(box,glow,honey,point(x-s*(run/2-.025),z,y-.004),.055,.032,e-b);
        for(const t of [-1,1]){
          place(box,metal,gold,point(x,z+t*.887,y+.003),run,.012,.06);
        }
      }
      for(const v of [b,e]){
        rail(point(s*r,v),point(s*16,v,9.2));
        bar(point(s*r,v,H-.284),point(s*16,v,8.916),.149,.221,enamel);
        const anchor=point(s*6.59,v);
        // Suspension rods tie the span back to the overhead arch at z30.
        bar(lift(anchor,-.127),point(s*6.59,30,21.8),.082,.087,gold);
        pin(anchor,1.316,.115,.674,enamel);
        for(const dy of [1.01,1.62])pin(anchor,dy,.13,.064,cream,glow);
        facet(anchor,-.316,.269,.49,honey);
      }
      portal(point(s*r,b),point(s*r,e),accent);
    }
    const trail=[];
    for(const s of [-1,1]){
      for(const x of [-15.72,-10.4,-7,0,7,10.4,15.72])trail.push(point(s*x,z+.418*s));
      trail.push(point(16.128*s,z));
    }
    route(trail,10,.897);
  }else if(ring){
    const r=10.6,corner=Math.tan(pi/8),vertex=(i,R)=>{
      const a=i*pi/4;
      return point(R*(cos(a)-corner*sin(a)),R*(sin(a)+corner*cos(a)));
    };
    for(let i=0;i<8;i++){
      const a=vertex(i-1,r-W),b=vertex(i-1,r+W),d=vertex(i,r+W),e=vertex(i,r-W);
      slab(a,b,d,e);rail(a,e);
      if(i%2){
        rail(b,d);
        // Offset the piers from the shop entrances on the room diagonals.
        const foot=point(Math.sign(a.x)*5.5,Math.sign(a.z)*(r*Math.SQRT2-5.5));
        pin(foot,-3.36,.189,6.58,enamel);
        for(const dy of [-6.47,-6.23,-5.83,-1.86,-1.70,-.83])pin(foot,dy,.284,.128,gold);
        for(const side of [a,e,b,d]){
          const joint=mix(foot,side,.46);
          bar(lift(foot,-1.8),lift(joint,-.24),.114,.125,gold);
        }
        for(let k=0;k<6;k++){
          const v=point(foot.x+.19*sin(k*pi/3),foot.z+.19*cos(k*pi/3));
          bar(lift(v,-5.76),lift(v,-1.9),.04,.04,accent,glow);
        }
      }else{
        const cross=(u,v)=>point(u*cos(i*pi/4)-v*sin(i*pi/4),u*sin(i*pi/4)+v*cos(i*pi/4));
        const l=cross(r+W,-W),m=cross(r+W,W),x=cross(16,-W),y=cross(16,W);
        rail(b,l);rail(m,d);slab(l,m,y,x);rail(l,x);rail(m,y);
        portal(x,y,[0x8affc5,0x7feaff,0xff927a,honey][i/2]);
      }
    }
    for(const side of [-1,1]){
      const points=[];
      for(let i=0;i<8;i++){
        const R=r+side*.392,a=vertex(i-1,R),b=vertex(i,R);
        for(const t of [.10,.50,.90])points.push(mix(a,b,t));
      }
      route(side>0?points:points.reverse(),side>0?7:6,side>0?1.09:.96);
    }
  }else{
    // The shorter approach frames the full stage in the supper club.
    const fork=club?12.6:id==='gardens'?12.15:9.6,D=hypot(10.5,fork+1),dx=10.5/D,dz=(fork+1)/D;
    const throat=fork+W*dx/(1+dz),nose=point(0,fork-W/dx);
    slab(point(-W,16),point(W,16),point(W,throat),point(-W,throat));
    face(point(-W,throat),point(W,throat),nose,nose,enamel);
    face(point(-W,throat,H-.145),point(W,throat,H-.145),lift(nose,-.145),lift(nose,-.145),ink);
    for(const s of [-1,1]){
      const spot=(u,v=0)=>point(s*(u*dx+v*dz),fork-u*dz+v*dx,H+(club?1.16*Math.min(1,Math.max(0,u/D)):0));
      const l=point(W*s,throat),a=spot(D,-W),b=spot(D,W);
      rail(point(W*s,16),l);rail(l,b);rail(nose,a);slab(l,nose,a,b);
      if(club){
        // Extend past the curved lip of the private stage boxes. A level
        // brass threshold bridges the gap right across their elliptical rim.
        const left=spot(D+1.34,-W),right=spot(D+1.34,W);
        slab(a,b,right,left);rail(a,left);rail(b,right);
        portal(left,right,accent);
        bar(lift(left,.016),lift(right,.016),.104,.034,cream,glow);
      }else{
        const left=spot(D+1.07,-1.72),right=spot(D+1.07,1.72);
        const endL=spot(D+3.26,-1.72),endR=spot(D+3.26,1.72);
        const tipL=spot(D+4,-.92),tipR=spot(D+4,.92);
        slab(a,b,right,left);slab(left,right,endR,endL);slab(endL,endR,tipR,tipL);
        const border=[a,left,endL,tipL,tipR,endR,right,b];
        for(let i=1;i<border.length;i++)rail(border[i-1],border[i]);
        // The two belvederes are working lookouts. Each has a glazed
        // canopy and a brass binocular viewer with two separate lenses.
        const garden=id==='gardens';
        for(const t of [-1,1]){
          const inner=spot(D+1.07,t*1.72),outer=spot(D+3.26,t*1.72);
          for(const q of [inner,outer]){
            pin(q,1.19,.071,2.38,gold);
            pin(q,2.21,.121,.077,accent,glow);
            facet(q,2.476,.127,.227,cream);
          }
          bar(lift(inner,2.35),lift(outer,2.35),.133,.139,enamel);
          bar(lift(outer,2.35),lift(spot(D+4,t*.92),2.35),.093,.109,gold);
          if(garden){
            const pot=spot(D+2.33,t*1.36);
            pin(pot,.295,.257,.59,enamel);pin(pot,.552,.281,.081,gold);
            for(let k=0;k<9;k++){
              const pos=point(pot.x+.179*sin(k*2.39),pot.z+.179*cos(k*2.39));
              const h=.814+.212*sin(k*1.07);
              facet(pos,h,.119,.378,0x34a673,metal);
              facet(pos,h+.347,.1,.106,[0xffc7db,0xfb899e,0xffe9a9][k%3]);
            }
          }
        }
        for(let j=0;j<=6;j++){
          const u=D+1.07+2.19*j/6;
          const p=spot(u,-1.72),q=spot(u,1.72);
          const top=lift(spot(u),garden?2.98:2.69);
          for(const side of [p,q]){
            bar(lift(side,2.35),top,.054,.084,j%3?gold:accent,j%3?metal:glow);
            if(j<6){
              const offset=side===p?-1.72:1.72;
              bar(lift(spot(u+2.19/12,offset),2.35),lift(spot(u+2.19/12),garden?2.98:2.69),.362,.033,glass,windows);
            }
          }
        }
        bar(lift(tipL,2.35),lift(tipR,2.35),.114,.153,accent,glow);
        const scope=spot(D+3.753);
        pin(scope,.416,.113,.832,enamel);pin(scope,.078,.247,.15,gold);
        pin(scope,1.041,.076,.585,gold);
        bar(lift(spot(D+3.751,-.243),1.321),lift(spot(D+3.751,.243),1.321),.115,.138,gold);
        for(const t of [-1,1]){
          const barrel=(distance,height)=>lift(spot(D+distance,.133*t),height);
          bar(barrel(3.49,1.495),barrel(4.062,1.439),.19,.19,enamel);
          bar(barrel(3.391,1.506),barrel(3.51,1.494),.125,.124,gold);
          bar(barrel(3.917,1.452),barrel(4.059,1.439),.208,.213,gold);
          bar(barrel(4.058,1.439),barrel(4.091,1.435),.156,.156,accent,glow);
        }
        // Wall brackets leave the lower gallery and the centre aisle clear.
        for(const q of [endR,endL]){
          const base=point(s*15.78,q.z,H-3.14);
          const top=lift(q,-.3);
          bar(base,top,.172,.20,gold);
          bar(lift(base,2.84),top,.17,.18,enamel);
          bar(base,lift(base,2.84),.26,.29,enamel);
          for(const t of [.22,.42,.62,.82]){
            const mid=mix(base,top,t);
            bar(mid,lift(mid,2.84*(1-t)),.073,.073,gold);
          }
        }
      }
      const far=D+(club?1.297:2.484);
      const lane=(u,v)=>spot(u,v*.397);
      route([lane(1.36,1),lane(3.55,1),lane(far-2,1),lane(far,1),spot(far+.385),
        lane(far,-1),lane(far-2,-1),lane(3.55,-1),lane(1.36,-1),spot(.975)],5,1.035);
    }
  }
  const hull=new T.BufferGeometry();
  hull.setAttribute('position',new T.Float32BufferAttribute(skin,3));
  hull.setAttribute('color',new T.Float32BufferAttribute(paints,3));hull.computeVertexNormals();
  group.add(new T.Mesh(hull,S.detail(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.56}),'baked')));
  for(const {shape,finish,items} of pieces.values()){
    const mesh=new T.InstancedMesh(shape,finish,items.length);
    items.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c.set(tint));});
    group.add(mesh);
  }

  // Shared low-poly tailoring. A planted foot translates opposite to the body
  // in stance, with a bent knee and heel lift during the return stroke.
  const walkers=routes.reduce((n,r)=>n+r.count,0);
  const people=new T.InstancedMesh(new T.IcosahedronGeometry(),figure,walkers*24);
  people.frustumCulled=false;people.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(people);
  const p=new T.Vector3(),v=new T.Vector3(),base=new T.Matrix4(),size=new T.Vector3(),rot=new T.Quaternion();
  const up=new T.Vector3(0,1,0),suits=[0xbc424b,0x2a6984,0xf1b653,0x228575,0x904888,0xe7dbcc];
  let fresh=true;
  function animate(t){
    let i=0,k=0;
    function part(col,x,y,z,w,h,d,pitch=0){
      o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,0,0);o.updateMatrix();
      people.setMatrixAt(i,o.matrix.premultiply(base));
      if(fresh)people.setColorAt(i,c.set(col));
      i++;
    }
    for(const {path,count,speed,length} of routes){
      for(let j=0;j<count;j++,k++){
        const u=(t*speed/length+(j+.23+.11*sin(7*k))/count)%1;
        path.getPointAt(u,p);path.getTangentAt(u,v);
        if(atrium)p.y=H+Math.max(0,Math.min(1,(Math.abs(p.x)-10.4)/5.6))*2.55;
        rot.setFromAxisAngle(up,Math.atan2(v.x,v.z));size.setScalar(.92+.073*cos(k*4.7));
        base.compose(p,rot,size);
        const suit=suits[k%6],skin=[0xfac098,0xb97954,0xd98e67,0x75493c][k%4],hair=k%3===0?0x563127:ink;
        const phase=(t*speed/1.28+.414*k)*2*pi,hip=.867+.014*cos(phase*2);
        part(ink,0,hip,0,.223,.158,.16);
        part(suit,0,hip+.278,.013,.286,.403,.189);
        part(cream,0,hip+.412,.151,.084,.132,.043);
        part(skin,0,hip+.674,.025,.178,.206,.174);
        part(hair,0,hip+.768,-.007,.188,.148,.197);
        if(k%3===1)part(hair,0,hip+.56,-.119,.16,.214,.096);
        else if(k%3===2){
          part(hair,0,hip+.832,.014,.254,.043,.255);
          part(hair,0,hip+.899,.009,.174,.112,.174);
        }
        for(const s of [-1,1]){
          const stride=s*sin(phase),lift=Math.max(0,s*cos(phase)),x=.109*s;
          const foot=.277*stride,ankle=.104+.131*lift,knee=.52*foot+.121+.092*lift;
          function limb(col,x,y,z,Y,Z,r){
            part(col,x,(y+Y)/2,(z+Z)/2,r,hypot(Y-y,Z-z)*.68,r,Math.atan2(Z-z,Y-y));
          }
          limb(ink,x,hip,0,.475,knee,.117);
          limb(ink,x,.475,knee,ankle,foot,.094);
          part(hair,x,ankle-.025,foot+.072,.096,.085,.173);
          const elbow=-.122*stride-.027,hand=elbow-.097*stride+.093;
          limb(suit,s*.249,hip+.48,0,hip+.187,elbow,.094);
          limb(suit,s*.26,hip+.187,elbow,hip-.082,hand,.082);
          part(skin,s*.26,hip-.104,hand,.071,.096,.075);
        }
      }
    }
    people.count=i;people.instanceMatrix.needsUpdate=true;fresh=false;
  }
  animate(0);return animate;
}
