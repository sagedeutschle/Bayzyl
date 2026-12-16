import * as T from 'three';

// The landings line up with the openings in the three gallery railings.
// Stair and escalator traffic is scenery, independent of the game state.
export function access(world,{width,back,box,pill,orb,beam,rides,entrance}){
  const ink=0x161127,brass=0xa3602d,gold=0xffca6a,pearl=0xffefbe;
  const claret=0x55102d,ruby=0xba153d,rose=0xff507c,ice=0x5ff5ff;
  const rise=4.6,edge=width-2;
  const tau=2*Math.PI;
  const sat=x=>Math.max(0,Math.min(1,x));
  const wrap=x=>x-Math.floor(x);
  const runs=[],railPanes=[];
  const tmp=new T.Object3D(),color=new T.Color();
  const post=(x,y,z,c)=>{
    pill(x,y+.46,z,.074,.074,.92,brass);
    for(const h of [.07,.82])pill(x,y+h,z,.125,.125,.105,gold);
    orb(x,y+.99,z,.149,c,true);
  };
  function landing(sign,z,y,length){
    const x=sign*(edge-length/2);
    box(x,y-.17,z,length,.34,1.84,ink,0,false,true);
    box(x,y-.08,z,length+.01,.073,1.88,gold);
    box(x,y-.012,z,length,.029,1.81,claret);
    const side=sign*(edge-length+.075);
    const dz=y===rise*2?.836:-.836;
    for(const a of [-1,1])post(side,y,z+a*.836,pearl);
    box(side,y+.84,z,.088,.092,1.69,gold);
    box(x,y+.84,z+dz,length,.09,.09,gold,0,false,true);
    box(x,y+.23,z+dz,length,.043,.043,brass);
    for(let i=1;i<6;i++)box(sign*(edge-i*length/6),y+.51,z+dz,.042,.65,.042,brass);
    // The top floor only has one arriving escalator.
    if(y===3*rise){
      box(sign*(edge-1.12),y+.85,z-dz,2.24,.086,.086,gold);
      post(sign*(edge-2.19),y,z-dz,pearl);
    }
  }

  // Local along/across coordinates keep the paired rails and passengers
  // on the same path, including on the diagonal runs.
  const n=24;
  function escalator(x0,y0,z0,x1,z1,up,tint){
    const y1=y0+rise,dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz);
    const yaw=Math.atan2(dx,dz),ux=dz/L,uz=-dx/L;
    function rail(q,h,w,d,c,lit=false){
      beam(x0+q*ux,y0+h,z0+q*uz,x1+q*ux,y1+h,z1+q*uz,w,d,c,lit);
    }
    rail(0,-.37,.54,.54,ink);
    for(const s of [-1,1]){
      const side=s*.812;
      // The illuminated lower truss and the brass handrail frame smoked glass.
      rail(s*.504,-.335,.476,.476,ink);
      rail(s*.715,-.592,.068,.068,brass);
      rail(s*.635,-.647,.042,.042,tint,true);
      rail(side,-.226,.125,.125,brass);
      rail(side,-.107,.124,.124,ink);
      rail(side,.016,.084,.084,gold);
      rail(side,.091,.038,.038,tint,true);
      rail(side,.91,.066,.066,pearl,true);
      rail(side,.974,.112,.112,gold);
      rail(side,1.037,.052,.052,ink);
      railPanes.push([x0+side*ux,y0,z0+side*uz,x1+side*ux,y1,z1+side*uz]);
      for(let i=0;i<=6;i++){
        const a=i/6,x=x0+dx*a+side*ux,z=z0+dz*a+side*uz,y=y0+rise*a;
        box(x,y+.484,z,.047,.865,.047,brass,yaw);
        if(i===0||i===6)orb(x,y+.917,z,.091,tint,true);
      }
    }
    for(const end of [0,1]){
      const x=end?x1:x0,y=end?y1:y0,z=end?z1:z0;
      if(y>0){
        box(x,y-.42,z,1.65,.64,.45,ink,yaw);
        box(x,y-.692,z,1.68,.051,.48,brass,yaw);
      }
      box(x,y-.079,z,1.74,.158,.41,ink,yaw);
      box(x,y+.013,z,1.47,.025,.19,brass,yaw);
      box(x,y+.028,z,1.44,.012,.031,pearl,yaw,true);
    }
    const speed=.92,period=Math.hypot(L,rise)/speed;
    const direction=up?1:-1,heading=up?yaw:yaw+Math.PI;
    const phase=t=>direction*t/period;
    const lift=p=>sat((p*n-.5)/(n-1));
    function sample(t,offset=0){
      // Riders are locked to individual moving steps. They ease out of
      // view at the gate before the step re-enters at the opposite end.
      const p=wrap(phase(t)+Math.floor(offset*n)/n);
      const a=sat(Math.min(p,1-p)*14);
      return {x:x0+dx*p,y:y0+rise*lift(p)+.017,z:z0+dz*p,yaw:heading,scale:a*a*(3-2*a)};
    }
    rides.push({x0,y0,z0,x1,y1,z1,speed,sample});
    runs.push({x0,y0,z0,dx,dz,L,yaw,ux,uz,phase,lift,tint});
  }
  for(const side of [-1,1]){
    for(const far of [false,true]){
      const z=far?-6:10,near=z+8;
      const x=d=>side*(edge-d);
      const up=(side<0)!==far;
      const tint=up?ice:rose;
      for(let k=1;k<=3;k++)landing(side,k===2?near:z,k*rise,4.75);
      // Parallel return flight in the outside lane, open above the climbers.
      escalator(x(3.98),0,near-.92,x(3.37),z+.92,up,tint);
      escalator(x(1.13),rise,z+.92,x(1.13),near-.92,up,tint);
      escalator(x(3.37),rise*2,near-.92,x(3.82),z+.92,up,tint);
      box(x(3.98),.018,near,1.89,.032,1.8,ink);
      box(x(3.98),.04,near,1.67,.017,1.72,claret);
      for(const d of [-1,1])post(x(3.98)+d*.87,0,near+.18,tint);
    }
  }

  // A split stair sweeps from the rear gallery to the gaming floor.
  // Each riser is terraced, including the contrasting runner and brass nosing.
  const zTop=back+3.22,zFoot=back+6.25;
  if(entrance){
    // Open the middle of the stair landing. Keep the original runner,
    // both sweeping flights and their balustrades above the passage.
    box(0,rise-.54,back+3.31,4.88,1.06,2.64,claret);
    for(const side of [-1,1]){
      box(2.18*side,1.85,back+3.32,.46,3.7,2.66,claret);
      for(const z of [back+2,back+4.68]){
        box(side*2.04,1.57,z,.15,3.14,.12,brass);
        box(side*1.96,1.54,z,.059,3.08,.16,gold,0,true);
        beam(side*1.96,3.06,z,side*1.41,3.52,z,.09,.13,gold,true);
        box(0,3.52,z,2.83,.09,.17,gold,0,true);
      }
    }
    for(let k=0;k<=5;k++)box(0,3.48,back+2.08+.5*k,3.48,.064,.061,pearl,0,true);
  }else box(0,rise/2,back+3.31,4.88,rise,2.64,claret);
  box(0,rise-.081,back+3.31,4.98,.161,2.72,brass);
  box(0,rise+.012,back+3.31,4.72,.034,2.64,ruby);
  if(!entrance)for(let k=-6;k<=6;k++){
    const h=1.4+1.35*(1-Math.abs(k)/7);
    box(k*.35,h/2,back+4.665,.105,h,.121,brass);
    beam(k*.35,h,back+4.67,0,3.11,back+4.67,.047,.047,gold,true);
  }
  if(!entrance)orb(0,3.18,back+4.68,.311,pearl,true);
  for(const h of (entrance?[3.77,4.19,4.51,5.47]:[.12,3.77,4.19,4.51,5.47]))box(0,h,back+4.66,4.9,.068,.097,gold);
  for(const side of [-1,1]){
    const x0=side*2,x1=side*9.85,dx=x1-x0,dz=zFoot-zTop;
    const yaw=Math.atan2(dx,dz),L=Math.hypot(dx,dz),ux=dz/L,uz=-dx/L;
    const count=26,depth=L/count;
    for(let i=0;i<count;i++){
      const p=(i+.5)/count,x=x0+dx*p,z=zTop+dz*p,h=rise*(1-i/count);
      box(x,h/2,z,3.09,h,depth+.008,claret,yaw);
      box(x,h-.03,z,3.18,.075,depth,brass,yaw);
      box(x,h-.06,z,2.53,.172,depth+.013,ruby,yaw);
      box(x+.45*dx/count,h+.025,z+.45*dz/count,2.63,.024,.037,gold,yaw,true);
      for(const q of [-1.12,1.12])box(x+q*ux,h+.034,z+q*uz,.053,.025,depth,gold,yaw);
    }
    // Recessed bronze fanlights and pilasters along the stair cheeks.
    const u=x0-side*ux*1.56,v=zTop-side*uz*1.56;
    for(const h of [.084,.22]){
      beam(u+dx*.072,h,v+dz*.072,u+dx*.91,h,v+dz*.91,.054,.054,gold);
      beam(u+dx*.072,.928*rise-h-.153,v+dz*.072,u+dx*.87,.13*rise-h-.153,v+dz*.87,.045,.045,brass);
    }
    for(let i=0;i<9;i++){
      const p=.12+.079*i,x=u+dx*p,z=v+dz*p,h=rise*(1-p)-.51;
      box(x,(h+.21)/2,z,.077,h-.21,.07,brass,yaw);
      if(i%2===0)orb(x,h,z,.061,pearl,true);
    }
    for(const q of [-1.47,1.47]){
      const a=x0+q*ux,b=zTop+q*uz,c=x1+q*ux,d=zFoot+q*uz;
      for(const [h,w,tint] of [[.16,.072,brass],[.97,.106,gold],[1.03,.042,pearl]]){
        beam(a,rise+h,b,c,h,d,w,w,tint,h>1);
      }
      for(let j=0;j<=16;j++){
        const p=j/16,x=a+p*dx,y=rise*(1-p),z=b+p*dz;
        if(j%4===0)post(x,y,z,pearl);
        else box(x,y+.55,z,.047,.87,.047,brass,yaw);
      }
    }
    post(2.36*side,rise,back+4.64,pearl);
    box(1.19*side,rise+.49,back+4.64,2.34,.055,.072,brass);
    for(let i=0;i<5;i++)box((i+.5)*.46*side,rise+.45,back+4.64,.04,.9,.04,gold);
  }

  // Bake the grooved tread once. Full riser, tread and metallic lip travel
  // together as a single instanced mesh, with a second for the running lights.
  const vertices=[],colors=[];
  function face(a,b,c,d,hue){
    color.set(hue);
    for(const p of [a,b,c,a,c,d]){
      vertices.push(...p);colors.push(color.r,color.g,color.b);
    }
  }
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    vertices.length=colors.length=0;
    return g;
  }
  for(const [x,y,z,u,v,w] of railPanes){
    face([x,y-.27,z],[x,y+.94,z],[u,v+.94,w],[u,v-.27,w],0x8c6994);
  }
  world.add(new T.Mesh(geometry(),new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.24
  })));
  const strip=(a,b,z,w,c)=>face([a,0,z],[a,0,w],[b,0,w],[b,0,z],c);
  strip(-.76,.76,-.50,-.39,gold);
  strip(-.76,.76,-.39,.505,0x645979);
  face([-.76,0,-.5],[.76,0,-.5],[.76,-.275,-.5],[-.76,-.275,-.5],0x201b39);
  for(let k=-6;k<=6;k++){
    const x=k*.112;
    face([x,.003,-.39],[x,.003,.47],[x+.02,.003,.47],[x+.02,.003,-.39],0x271d36);
  }
  const treads=new T.InstancedMesh(geometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),runs.length*n);
  const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),runs.length*6);
  for(const m of [treads,lights]){
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(m);
  }
  runs.forEach(({tint},i)=>{
    for(let k=0;k<6;k++)lights.setColorAt(i*6+k,color.set(k<2?pearl:tint));
  });
  function animate(t){
    let step=0,lamp=0;
    for(const {x0,y0,z0,dx,dz,L,yaw,ux,uz,phase,lift} of runs){
      const f=phase(t);
      tmp.rotation.set(0,yaw,0);tmp.scale.set(1,1,L/n);
      for(let k=0;k<n;k++){
        const p=wrap(f+k/n);
        tmp.position.set(x0+dx*p,y0+rise*lift(p),z0+dz*p);
        tmp.updateMatrix();treads.setMatrixAt(step++,tmp.matrix);
      }
      tmp.rotation.set(-Math.atan2(rise,L),yaw,0,'YXZ');tmp.scale.set(.139,.084,.46);
      for(let j=0;j<3;j++)for(const q of [-.812,.812]){
        const p=wrap(f*1.72+j/3);
        tmp.position.set(x0+dx*p+ux*q,y0+rise*p+.904,z0+dz*p+uz*q);
        tmp.updateMatrix();lights.setMatrixAt(lamp++,tmp.matrix);
      }
    }
    treads.instanceMatrix.needsUpdate=lights.instanceMatrix.needsUpdate=true;
  }
  animate(0);
  return animate;
}
