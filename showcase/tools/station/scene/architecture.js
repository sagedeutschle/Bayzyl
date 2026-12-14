import {buildExterior} from './exterior.js';
// Model coordinates are in station units. Positive Y faces the sky and +Z faces the arrivals camera.
// Batch the repeating masonry, glass and lit inlays; the moving ornaments have their own pivots.
export function buildArchitecture(T,world){
  const pi=Math.PI,tau=2*pi;
  const brass=0xac6436,gold=0xffb94b,edge=0xffdf8e,copper=0xce7346,bronze=0x773950;
  const hull=0x1a183d,steel=0x385183,glass=0x0e477a,floor=0x1d294d;
  const lamp=0xffbf53,white=0xfff3c3,cyan=0x2eefff,rose=0xff478c;
  const metal=new T.MeshStandardMaterial({metalness:.66,roughness:.32});
  const enamel=new T.MeshStandardMaterial({metalness:.44,roughness:.18});
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const batches=new Map(),motions=[],dummy=new T.Object3D(),color=new T.Color();
  let ox=0,oz=0,district='casino',group=world;
  const windows=[],glows=[];
  const accent=(id,focus,eventId,strength)=>(id===focus ? .27 : 0)+(id===eventId?strength*.66:0);
  // The lit windows share one color buffer. Waves rise across a tower, offset by floor and facade.
  function windowPane(x,y,z,w,h,d,tint,yaw,level,phase){
    const i=box(x,y,z,w,h,d,tint,yaw,true);
    windows.push({i,level,phase,id:district,tint:new T.Color(tint)});
  }
  function animateWindows(mesh){
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    motions.push((t,fraction,focus,eventId,strength)=>{
      for(const w of windows){
        const wave=.5+.5*Math.sin(t*1.55+w.phase*.65-w.level*4.7);
        const intensity=.22+.78*wave*wave+accent(w.id,focus,eventId,strength);
        mesh.setColorAt(w.i,color.copy(w.tint).multiplyScalar(intensity));
      }
      mesh.instanceColor.needsUpdate=true;
    });
  }
  function add(key,shape,tint,glow,x,y,z,sx,sy,sz,yaw=0,pitch=0,roll=0){
    const id=group.id+key+(glow?'lit':'');
    if(!batches.has(id))batches.set(id,{group,geometry:shape(),material:glow?light:key==='dome'?enamel:metal,items:[]});
    dummy.position.set(group===world?ox+x:x,y,group===world?oz+z:z);
    dummy.rotation.set(pitch,yaw,roll,'YXZ');
    dummy.scale.set(sx,sy,sz);
    dummy.updateMatrix();
    const {items}=batches.get(id);
    items.push([dummy.matrix.clone(),tint]);
    return items.length-1;
  }
  const box=(x,y,z,w,h,d,tint,yaw=0,glow=false,pitch=0,roll=0)=>
    add('box',()=>new T.BoxGeometry(),tint,glow,x,y,z,w,h,d,yaw,pitch,roll);
  function disk(x,y,z,r,h,tint,n=16,taper=1,glow=false){
    add('drum'+n+'-'+taper,()=>new T.CylinderGeometry(taper,1,1,n),tint,glow,x,y,z,r,h,r);
  }
  function dome(x,y,z,r,h,tint){
    add('dome',()=>new T.SphereGeometry(1,24,8,0,tau,0,pi/2),tint,false,x,y,z,r,h,r);
  }
  function hoop(x,y,z,r,tint,pitch=pi/2,yaw=0,glow=false,arc=false){
    add(arc?'arc':'hoop',()=>new T.TorusGeometry(1,.035,5,32,arc?pi:tau),tint,glow,x,y,z,r,r,r,yaw,pitch);
  }
  function radial(count,r,fn,phase=0){
    for(let i=0;i<count;i++){
      const a=i*tau/count+phase;
      fn(Math.sin(a)*r,Math.cos(a)*r,a,i);
    }
  }
  // Camera-facing additive pools soften the lights without rendering another scene or a blur pass.
  function spill(x,y,z,size,tint,power){
    glows.push({x:x+ox,y,z:z+oz,size,power,id:district,tint:new T.Color(tint).convertLinearToSRGB()});
  }
  function installSpill(){
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        varying vec2 p;
        varying vec3 tint;
        void main(){
          p=position.xy*2.;
          tint=instanceColor;
          vec4 center=modelViewMatrix*instanceMatrix[3];
          center.xy+=position.xy*instanceMatrix[0][0];
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 p;
        varying vec3 tint;
        void main(){
          float mask=max(0.,1.-length(p));
          gl_FragColor=vec4(tint,mask*mask*mask);
        }`
    });
    const lights=new T.InstancedMesh(new T.PlaneGeometry(),mat,glows.length);
    glows.forEach(({x,y,z,size,tint,power},i)=>{
      dummy.matrix.makeScale(size,size,size).setPosition(x,y,z);
      lights.setMatrixAt(i,dummy.matrix);lights.setColorAt(i,color.copy(tint).multiplyScalar(power));
    });
    lights.instanceColor.setUsage(T.DynamicDrawUsage);
    world.add(lights);
    motions.push((t,fraction,focus,eventId,strength)=>{
      for(let i=0;i<glows.length;i++){
        const g=glows[i];
        const energy=.85+.15*Math.sin(t*2+i*1.7)+accent(g.id,focus,eventId,strength);
        lights.setColorAt(i,color.copy(g.tint).multiplyScalar(g.power*energy));
      }
      lights.instanceColor.needsUpdate=true;
    });
  }
  function crown(x,z,y,r,h,tint,rich=false){
    const n=rich?16:8;
    // Stepped, ribbed octagonal towers taper to hammered gold needles.
    disk(x,y+h*.34,z,r,h*.68,hull,n);
    disk(x,y+h*.10,z,r*1.15,h*.15,brass,n,.82);
    disk(x,y+h*.643,z,r*1.03,h*.075,copper,n,.82);
    disk(x,y+h*.73,z,r*.69,h*.18,bronze,n);
    disk(x,y+h*.80,z,r*.72,h*.085,gold,n,.50);
    disk(x,y+h*.922,z,r*.31,h*.185,gold,n,0);
    disk(x,y+h*.783,z,r*.75,h*.018,lamp,n,1,true);
    if(r>.17){
      disk(x,y+h*.274,z,r*1.09,h*.041,brass,n);
      disk(x,y+h*.582,z,r*1.04,h*.022,gold,n);
      disk(x,y+h*.864,z,r*.243,h*.014,white,n,1,true);
    }
    radial(n,r,(u,v,a,i)=>{
      const rib=i%2===0;
      const top=rib?.714:.61;
      box(x+u,y+h*(top+.06)/2,z+v,r*(rich?.105:.19),h*(top-.06),r*.12,rib?gold:brass,a);
      if(rib&&r>.17){
        box(x+u*.873,y+h*.703,z+v*.873,r*.155,h*.13,r*.14,edge,a,false,-Math.atan(r*2.23/h));
        box(x+u*1.14,y+h*.29,z+v*1.14,r*.235,h*.46,r*.185,copper,a);
        box(x+u*1.24,y+h*.33,z+v*1.24,r*.094,h*.32,r*.048,lamp,a,true);
      }
      const b=a+pi/n;
      const d=r*Math.cos(pi/n);
      const floors=rich?9:r>.17?4:1;
      for(let j=0;j<floors;j++){
        const f=(j+.5)/floors;
        const pane=i%4===0?white:(i+j)%4===2?lamp:tint;
        windowPane(x+Math.sin(b)*d,y+h*(.17+.42*f),z+Math.cos(b)*d,r*(rich ? .20 : .32),h*.356/floors,r*.056,pane,b,f,i*2.3+x+z);
      }
      if(rich){
        box(x+u*.72,y+h*.75,z+v*.72,r*.08,h*.085,r*.04,white,a,true);
        box(x+u*1.1,y+h*.26,z+v*1.1,r*.13,h*.33,r*.16,brass,a);
      }
    });
  }
  function drum(x,z,r,h,tint){
    disk(x,h*.5,z,r,h,steel);
    disk(x,h,z,r*1.07,h*.10,gold);
    disk(x,h*.31,z,r*1.04,h*.08,brass);
    radial(16,r,(u,v,a,i)=>{
      windowPane(x+u,h*.63,z+v,r*.21,h*.47,.028,i%4?tint:white,a,0,i*.5+x+z);
      const b=a+pi/16;
      box(x+Math.sin(b)*r,h*.58,z+Math.cos(b)*r,r*.10,h*.86,r*.11,gold,b);
    });
    const roof=district==='agents'?0x057572:district==='products'?0x64249e:tint===lamp?0x4c236d:glass;
    dome(x,h*1.03,z,r*.92,r*.5,roof);
    if(r>.25)spill(x,h*1.07+r*.5,z,r*2.8,tint,.28);
    if(r>.25){
      radial(12,r,(u,v,a)=>{
        box(x+u*.818,h*1.03+r*.2,z+v*.818,.022,r*.48,.028,edge,a,false,-.61);
        box(x+u*.48,h*1.03+r*.425,z+v*.48,.023,r*.55,.025,gold,a,false,-1.22);
      });
      disk(x,h*.16,z,r*1.08,h*.088,tint,16,1,true);
    }
    disk(x,h*1.03+r*.47,z,r*.26,.08,gold);
    disk(x,h*1.03+r*.57,z,r*.074,.15,white,8,1,true);
  }
  function pad(r,tint,main=false,axis=0){
    const sectors=main?72:36;
    const h=main?1.15:.72;
    // Structural skirt and the recessed, lit turbine below each island.
    disk(0,-h*.10,0,r,h*.20,floor,48);
    disk(0,-h*.025,0,r*1.01,h*.045,gold,48);
    disk(0,-h*.29,0,r*.84,h*.27,hull,48,1.18);
    disk(0,-h*.48,0,r*.81,h*.19,steel,48);
    disk(0,-h*.56,0,r*.82,h*.038,tint,48,1,true);
    disk(0,-h*.73,0,r*.47,h*.30,bronze,48,1.65);
    disk(0,-h*.92,0,r*.46,h*.11,gold,48);
    disk(0,-h*1.06,0,r*.32,h*.23,hull,48);
    disk(0,-h*1.17,0,r*.31,h*.045,tint,48,1,true);
    disk(0,-h*1.39,0,r*.07,h*.40,brass,16,3.5);
    radial(sectors,r,(u,v,a,i)=>{
      if(district!=='money'||v<0)box(u,-h*.123,v,r*.052,h*.085,.03,i%4?lamp:tint,a,true);
      box(u*.88,-h*.33,v*.88,r*.047,h*.35,r*.096,i%2?brass:steel,a,false,.40);
      if(i%2)return;
      box(u*.65,-h*.72,v*.65,r*.046,h*.33,r*.086,gold,a,false,.66);
      // Small glazed storefronts around the promenade, clear of the radial bridges.
      if(main?(i+6)%12===0:Math.abs(Math.sin(a-axis))<.33)return;
      if(district==='money'&&v>0)return;
      const roof=.093+(i%5)*.027;
      box(u*.894,roof/2,v*.894,r*.087,roof,r*.114,bronze,a);
      box(u*.951,roof*.54,v*.951,r*.069,.052,.02,i%4?tint:white,a,true);
      box(u*.894,roof,v*.894,r*.097,.023,r*.135,brass,a);
      box(u*.894,roof+.028,v*.894,r*.061,.037,r*.083,steel,a);
      box(u*.894,roof+.051,v*.894,r*.038,.01,r*.054,i%4?tint:lamp,a,true);
    });
    // Gilded rings and segmented lights follow the shape of each landing.
    disk(0,.01,0,r*.75,.038,steel,48);
    disk(0,.028,0,r*.7,.023,brass,48);
    disk(0,.046,0,r*.668,.024,hull,48);
    radial(48,r*.776,(u,v,a,i)=>{
      box(u,.02,v,r*.089,.028,r*.015,i%3?tint:edge,a,true);
    });
    // Running lights travel around the equator on an independent bearing.
    const count=main?24:12;
    const bulbs=new T.InstancedMesh(new T.BoxGeometry(),light,count);
    radial(count,r*.829,(u,v,a,i)=>{
      dummy.position.set(u,0,v);dummy.rotation.set(0,a,0);
      dummy.scale.set(r*.078,.043,.04);dummy.updateMatrix();
      bulbs.setMatrixAt(i,dummy.matrix);bulbs.setColorAt(i,color.set(i%3?white:tint));
    });
    bulbs.position.set(ox,-h*.473,oz);world.add(bulbs);
    motions.push(t=>{bulbs.rotation.y=t*(main?.17:-.32);});
  }
  function fountains(){
    const streams=[],steps=16;
    // Twin jets fall from each glass pavilion to the reflecting pools at the edge of the casino.
    radial(6,2.26,(x,z,a,i)=>{
      const s=Math.sin(a),c=Math.cos(a);
      for(const side of [-1,1]){
        const dx=s*.40+c*side*.47,dz=c*.40-s*side*.47;
        disk(x+dx,.195,z+dz,.16,.08,gold,16);
        disk(x+dx,.239,z+dz,.138,.024,0x167597,16,1,true);
        streams.push({x,z,dx,dz,phase:i*1.4});
      }
    });
    const water=new T.InstancedMesh(new T.OctahedronGeometry(),light,steps*streams.length);
    water.instanceMatrix.setUsage(T.DynamicDrawUsage);
    water.frustumCulled=false;
    for(let i=0;i<water.count;i++)water.setColorAt(i,color.set(i%5===0?0xc0ffff:0x39dcff));
    world.add(water);
    const tangent=new T.Vector3(),up=new T.Vector3(0,1,0);
    motions.push(t=>{
      let i=0;
      for(const jet of streams){
        const height=.71+.22*Math.cos(t*2.5+jet.phase);
        for(let j=0;j<steps;j++){
          const u=((j+t*20)%steps)/steps;
          dummy.position.set(jet.x+jet.dx*u,.75+4*u*(1-u)*height-.51*u,jet.z+jet.dz*u);
          tangent.set(jet.dx,4*(1-2*u)*height-.51,jet.dz);
          dummy.scale.set(.022,tangent.length()*.63/steps,.022);
          dummy.quaternion.setFromUnitVectors(up,tangent.normalize());
          dummy.updateMatrix();
          water.setMatrixAt(i++,dummy.matrix);
        }
      }
      water.instanceMatrix.needsUpdate=true;
    });
  }
  function palace(){
    pad(3.35,cyan,true);
    disk(0,.076,0,2.69,.16,brass,48,.95);
    disk(0,.17,0,2.46,.063,bronze,48);
    disk(0,.24,0,1.64,.19,steel,48,.95);
    disk(0,.344,0,1.53,.045,gold,48);
    crown(0,0,.35,.61,3.84,lamp,true);
    fountains();
    radial(6,1.37,(x,z,a,i)=>spill(x,1.23,z,2.1,i%2?rose:0x52bfff,.45));
    radial(5,.67,(x,z)=>spill(x,2.57,z,1.8,0xff9833,.51));
    radial(8,.42,(x,z,a)=>{
      box(x*.76,3.61,z*.76,.064,.74,.108,gold,a,false,-.37);
      box(x*.44,3.953,z*.44,.056,.046,.056,white,a,true);
    });
    radial(8,.83,(x,z,a,i)=>{
      const h=[1.23,1.87,2.68,2.04,2.41,2.04,2.68,1.87][i];
      crown(x*1.12,z*1.12,.25,.28,h,i%2?rose:0xffab3a);
    });
    radial(12,1.56,(x,z,a,i)=>{
      const h=i%3===1?1.07:1.42;
      crown(x,z,.18,.207,h,i%2?lamp:cyan);
      if(i%2===0)drum(x*1.45,z*1.45,.37,.48,cyan);
      else{
        for(const side of [-1,1]){
          const dx=x*1.48+side*.46*Math.cos(a),dz=z*1.48-side*.46*Math.sin(a);
          box(dx,.31,dz,.13,.47,.16,gold,a);
          box(dx,.60,dz,.115,.078,.18,white,a,true);
        }
        hoop(x*1.48,.49,z*1.48,.49,gold,0,a,false,true);
        hoop(x*1.48,.49,z*1.48,.423,lamp,0,a,true,true);
        box(x*1.45,.215,z*1.45,.78,.057,.76,hull,a);
        for(const side of [-1,1]){
          const dx=x*1.45+side*.326*Math.cos(a),dz=z*1.45-side*.326*Math.sin(a);
          box(dx,.247,dz,.027,.012,.74,lamp,a,true);
          box(dx,.279,dz,.022,.055,.13,gold,a);
        }
        box(x*1.45,.246,z*1.45,.245,.012,.245,0x854366,a+pi/4);
        box(x*1.45,.254,z*1.45,.172,.01,.172,lamp,a+pi/4,true);
        for(let step=0;step<4;step++){
          const k=1.647+step*.06;
          box(x*k,.186-step*.051,z*k,.68,.057,.1,step%2?brass:copper,a);
        }
        box(x*1.48,.928,z*1.48,.11,.11,.044,i%3?rose:cyan,a,true,0,pi/4);
      }
    });
    radial(48,2.53,(x,z,a,i)=>{
      if((i+4)%8<2||(i+4)%8===7)return;
      box(x,.27,z,.077,.36,.08,brass,a);
      box(x,.468,z,.086,.063,.086,i%3?white:rose,a,true);
    });
    // Crown sculpture, visible above the gilded silhouette.
    hoop(0,3.04,0,.85,gold,0,0);
    hoop(0,3.04,0,.806,lamp,0,0,true);
    disk(0,4.24,0,.037,.098,white,8,1,true);
  }
  // Each district has a kinetic skyline, with its axis independent of the station's orbit.
  function rotor(y,r,tint,tilt,speed,crystal=false){
    const frame=new T.Group(),id=district;
    frame.position.set(ox,y,oz);world.add(frame);
    const band=new T.Mesh(new T.TorusGeometry(r,.025,6,32),new T.MeshBasicMaterial({color:tint,toneMapped:false}));
    band.rotation.x=tilt;frame.add(band);
    const broadcast=id==='marketing';
    if(broadcast){
      band.material.transparent=true;
      band.material.depthWrite=false;
    }
    if(crystal){
      const jewel=new T.Mesh(new T.OctahedronGeometry(r*.65),new T.MeshStandardMaterial({
        color:tint,roughness:.15,metalness:.54,emissive:tint,emissiveIntensity:.17,flatShading:true
      }));
      jewel.scale.y=1.64;
      frame.add(jewel);
      spill(.10,y+.13,.18,1.6,tint,.42);
    }
    motions.push((t,fraction,focus,eventId,strength)=>{
      const power=accent(id,focus,eventId,strength);
      frame.rotation.y=t*speed;
      frame.position.y=y+Math.sin(t*1.62+speed)*(id==='machines' ? .245 : .098);
      if(broadcast){
        const cycle=(t*.49+(speed<0 ? .5 : 0))%1;
        frame.position.y=1.77+.87*cycle;
        band.scale.setScalar((.32+.56*cycle)/r);
        band.material.opacity=Math.min(1,Math.sin(pi*cycle)*1.55);
      }else{
        band.rotation.x=tilt+.21*Math.sin(t*1.5+speed);
        band.scale.setScalar(1+power*.09);
      }
    });
  }
  // The pair of gold lift collars ride up the loading pylons, tracking the suspended cargo.
  function loadingLift(){
    const lift=new T.Group();
    lift.position.set(ox,0,oz);world.add(lift);group=lift;
    for(const side of [-1,1]){
      const x=side*.64;
      box(x,0,.234,.353,.199,.141,gold);
      box(x,0,.312,.248,.137,.026,hull);
      box(x,0,.332,.183,.065,.017,cyan,0,true);
      box(x*.73,0,.246,.143,.079,.138,edge);
      box(x*.59,0,.221,.065,.142,.125,cyan,0,true);
    }
    group=world;
    motions.push(t=>{lift.position.y=.81+.245*Math.sin(1.62*t+1.05);});
  }
  // A curved two-sided display straddles the outside lip of the bank. The green surface
  // ends at the exact fraction, even between divisions, and is invisible until funded.
  function fundingArc(){
    const steps=64,span=2.56;
    function band(name,tint,inner,outer,top,bottom){
      const geometry=new T.BufferGeometry();
      const coords=new T.BufferAttribute(new Float32Array((steps+1)*9),3);
      const indices=[];
      for(let i=0;i<steps;i++){
        const k=i*3;
        indices.push(k,k+1,k+3,k+3,k+1,k+4,k+1,k+2,k+4,k+4,k+2,k+5);
      }
      geometry.setAttribute('position',coords);geometry.setIndex(indices);
      const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:tint,toneMapped:false,side:T.DoubleSide}));
      mesh.name=name;mesh.frustumCulled=false;
      group.add(mesh);
      return value=>{
        mesh.visible=value>0;
        for(let i=0;i<=steps;i++){
          const a=span*(value*i/steps-.5),s=Math.sin(a),c=Math.cos(a);
          coords.setXYZ(3*i,inner*s,top,inner*c);
          coords.setXYZ(3*i+1,outer*s,top,outer*c);
          coords.setXYZ(3*i+2,outer*s,bottom,outer*c);
        }
        coords.needsUpdate=true;
      };
    }
    band('Funding bezel',0xe1a348,1.20,1.525,.106,-.178)(1);
    band('Funding track',0x11223b,1.266,1.533,.113,-.116)(1);
    const fill=band('Funding progress',0x45ff8b,1.266,1.542,.120,-.116);
    for(let i=0;i<=10;i++){
      const a=(i/10-.5)*span;
      box(1.247*Math.sin(a),.128,1.247*Math.cos(a),.024,.046,.041,i%5?gold:white,a,true);
      box(1.533*Math.sin(a),-.137,1.533*Math.cos(a),.027,.076,.031,i%5?gold:white,a,true);
    }
    let value;
    motions.push((t,fraction)=>{
      const next=Number.isFinite(fraction)?T.MathUtils.clamp(fraction,0,1):0;
      if(next!==value){value=next;fill(value);}
    });
    fill(0);
  }
  function bank(tint){
    const bank=new T.Group(),dial=new T.Group();
    bank.name='Reactor';dial.name='Combination dial';
    bank.position.set(ox,0,oz);bank.rotation.y=-.255;
    world.add(bank);group=bank;
    const jade=0x008560,onyx=0x062c36;
    fundingArc();
    for(let i=0;i<4;i++){
      box(0,.055+i*.085,0,1.93-i*.16,.11,1.86-i*.24,i%2?brass:steel);
      box(0,.102+i*.085,0,1.95-i*.16,.032,1.89-i*.24,edge);
    }
    // Fluted portico and a tiered pediment over an emerald glass treasury.
    box(0,1,-.153,1.76,1.42,.94,jade);
    for(const side of [-1,1]){
      const x=side*.97;
      box(x,.89,-.036,.32,1.55,.79,onyx);
      for(const z of [-.408,.36]){
        disk(x,.87,z,.136,1.38,gold);
        disk(x,1.547,z,.183,.135,edge);
        disk(x,.219,z,.191,.182,gold);
        box(x,.91,z+Math.sign(z)*.133,.069,1.15,.04,tint,0,true);
      }
      box(x,1.666,-.019,.33,.17,.88,brass);
      box(x,1.784,-.019,.238,.066,.659,tint,0,true);
      box(x,1.84,-.019,.19,.069,.426,gold);
    }
    for(let i=0;i<5;i++){
      const w=1.98-.32*i;
      box(0,1.716+i*.122,-.11,w,.129,1.024-.099*i,i%2?jade:brass);
      box(0,1.79+i*.122,-.11,w,.025,1.038-.099*i,i%2?tint:gold,0,true);
    }
    box(0,2.176,.16,.232,.232,.117,edge,0,false,0,pi/4);
    box(0,2.176,.232,.164,.164,.046,tint,0,true,0,pi/4);
    const y=1.112;
    const face=(z,r,d,tint,glow=false)=>add('vault',()=>new T.CylinderGeometry(1,1,1,48),tint,glow,
      0,y,z,r,d,r,0,pi/2);
    // Recessed safe door, brass locking lugs and luminous chapter ring.
    for(const side of [-1,1]){
      const z=side>0?.39:-.60;
      face(z,.823,.18,brass);
      face(z+.1*side,.789,.065,edge);
      face(z+.15*side,.725,.061,onyx);
      face(z+.18*side,.611,.034,tint,true);
      face(z+.211*side,.554,.036,jade);
      face(z+.243*side,.412,.045,brass);
      face(z+.271*side,.368,.037,onyx);
      for(let i=0;i<32;i++){
        const a=i*pi/16,bar=i%4===0;
        box(.662*Math.sin(a),y+.662*Math.cos(a),z+.188*side,bar?.081:.025,bar?.11:.063,.04,
          bar?gold:white,0,!bar,0,-a);
      }
      for(const sign of [-1,1]){
        box(sign*.795,y,z+.15*side,.146,.65,.19,brass);
        for(const h of [-.229,.229])box(sign*.775,y+h,z+.22*side,.174,.145,.126,edge);
      }
    }
    for(const z of [.69,-.9]){
      const side=Math.sign(z);
      face(z,.187,.091,gold);
      face(z+.074*side,.136,.068,edge);
      face(z+.127*side,.092,.045,tint,true);
      hoop(0,y,z+.056*side,.315,edge,0);
    }
    dial.position.set(0,y,.71);bank.add(dial);group=dial;
    for(const z of [0,-1.63])for(let i=0;i<5;i++){
      const a=i*tau/5;
      box(.243*Math.sin(a),.243*Math.cos(a),z,.064,.404,.078,edge,0,false,0,-a);
      box(.441*Math.sin(a),.441*Math.cos(a),z,.08,.103,.112,gold,0,false,0,-a);
    }
    group=world;
    spill(-.25,1.127,.88,2.15,tint,.25);
    motions.push((t,fraction,focus,eventId,strength)=>{
      // Mechanical oscillation is independent of the balance.
      dial.rotation.z=.93*Math.sin(t*1.33)+.06*Math.sin(t*6)
        +accent('money',focus,eventId,strength)*.66;
    });
  }
  palace();
  radial(6,8,(x,z,a,bearing)=>{
    // radial() turns from +Z toward +X. The dashboard orders districts from +X toward +Z.
    const index=(6-bearing)%6;
    ox=x;oz=z;
    district=['money','machines','agents','marketing','projects','products'][index];
    const tint=[0x27ff9a,cyan,0x5affce,rose,0x58b3ff,0xc976ff][index];
    pad(1.5,index===0?lamp:tint,false,a);
    radial(4,.88,(x,z)=>spill(x,.48,z,2.3,tint,.47),pi/4);
    radial(12,1.063,(u,v,b,i)=>{
      if(!i||i===6||(index===0&&v>-.10))return;
      if(i%3) crown(u,v,0,.115,.45+.15*(i%4),tint);
      else drum(u,v,.21,.34,lamp);
    },a);
    switch(index){
      case 0: // Bank. The lock moves independently of the reconciled funding meter.
        bank(tint);
        break;
      case 1: // Docks. Twin loading gantries around a magnetic lift.
        for(const side of [-1,1]){
          box(side*.64,.714,0,.21,1.42,.39,steel);
          box(side*.64,.76,.21,.09,1.25,.06,tint,0,true);
          box(side*.55,1.43,0,.51,.11,.45,brass);
          box(side*.65,1.53,0,.21,.09,.32,steel);
          box(side*.65,1.59,0,.10,.048,.23,tint,0,true);
          box(side*.60,1.12,0,.14,.8,.16,brass,0,false,0,side*.49);
          for(let j=0;j<5;j++){
            box(side*.64,.23+j*.24,0,.27,.063,.48,copper);
            box(side*.64,.23+j*.24,.24,.135,.025,.03,white,0,true);
          }
        }
        disk(0,.084,0,.55,.17,hull);disk(0,.18,0,.49,.03,tint,16,1,true);
        loadingLift();
        rotor(.81,.435,tint,1.27,1.05,true);
        break;
      case 2: // Command. Observatory and the crossed meridian rings.
        drum(0,0,.80,.54,tint);
        hoop(0,1.06,0,.67,gold,0,.62);
        hoop(0,1.06,0,.67,gold,0,-.62);
        crown(0,0,.88,.18,1.17,white);
        rotor(1.49,.612,tint,.78,.89);
        rotor(1.51,.535,0x77abff,-.89,-.65);
        break;
      case 3: // Broadcast. Trellis mast and carrier waves.
        crown(0,0,0,.40,2.34,rose);
        for(const s of [-1,1]){
          crown(.58*s,.22,0,.185,1.6,rose);
          hoop(.58*s,1.45,.22,.32,gold,0,s*.27);
        }
        rotor(1.97,.58,tint,1.2,-1.2);
        rotor(2.19,.37,white,1.26,1);
        break;
      case 4: // Shipyard. Twin glass launch hangars.
        for(const s of [-1,1]){
          drum(.431*s,.17,.408,.56,tint);
          hoop(.43*s,.56,.17,.435,gold,0,0,false,true);
          crown(.44*s,-.49,0,.22,1.63,tint);
        }
        rotor(1.26,.44,tint,.78,.84);
        rotor(1.26,.33,white,-.65,-1.22);
        break;
      case 5: // Exchange. Violet crystal suspended above the rotunda.
        drum(0,0,.56,.48,tint);
        for(const s of [-1,1])crown(.72*s,0,0,.18,1.80,white);
        hoop(0,.29,0,.86,gold,0,0,false,true);
        rotor(1.52,.57,tint,.52,-.85,true);
        break;
    }
  },pi/2);
  motions.push(buildExterior(T,world));
  installSpill();
  for(const [key,{group,items,geometry,material}] of batches){
    const mesh=new T.InstancedMesh(geometry,material,items.length);
    items.forEach(([matrix,tint],i)=>{
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(tint));
    });
    group.add(mesh);
    if(key===world.id+'boxlit')animateWindows(mesh);
  }
  return {update(seconds,fraction=0,focus=null,eventId=null,eventStrength=0){
    for(const move of motions)move(seconds,fraction,focus,eventId,eventStrength);
  }};
}
