import {localService} from './journey.js';
import {buildHarbor} from './harbor.js';
import * as T from 'three';
import {buildRail} from './rail.js';
import {buildTraffic} from './traffic.js';
const turn=Math.PI*2,sector=turn/6;
const districts=['money','machines','agents','marketing','projects','products'];
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// Each ring describes the centre and radii of one cross-section from tail to nose.
// Loft all components into one indexed geometry per finish and instance the fleet.
function hullGeometry(sections){
  const pos=[],indices=[],color=[];
  const shade=new T.Color();
  for(const [tint,rings] of sections){
    const start=pos.length/3,n=6;
    shade.set(tint);
    rings.forEach(([x,y,z,w,h],j)=>{
      for(let k=0;k<n;k++){
        const a=k*turn/n;
        pos.push(x+Math.cos(a)*w,y+Math.sin(a)*h,z);
        color.push(shade.r,shade.g,shade.b);
        if(j===0)continue;
        const b=start+(j-1)*n,p=b+k,q=b+(k+1)%n;
        indices.push(p,q,p+n,p+n,q,q+n);
      }
    });
    const end=start+(rings.length-1)*n;
    for(let k=1;k<n-1;k++)indices.push(start,start+k+1,start+k,end,end+k,end+k+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function shuttle(){
  const gold=0xf39929,pearl=0x93b2c9,navy=0x172543;
  const metal=[
    [pearl,[[0,0,-.41,.09,.075],[0,0,-.16,.19,.123],[0,0,.21,.137,.11],[0,-.012,.48,.026,.035]]],
    [navy,[[0,.033,-.39,.063,.048],[0,.112,-.20,.065,.07],[0,.111,.13,.05,.058]]],
    [navy,[[0,-.05,-.43,.16,.04],[0,-.06,-.2,.17,.104],[0,-.07,.34,.064,.023]]]
  ];
  const lamps=[[0xffffff,[[0,.09,-.064,.093,.038],[0,.121,.117,.093,.088],[0,.055,.326,.049,.026]]]];
  const jet=[];
  for(const s of [-1,1]){
    // Swept delta plane, pod with recessed thruster and a low stabilizer.
    metal.push(
      [gold,[[.36*s,.05,-.397,.055,.033],[.248*s,.022,-.18,.166,.045],[.132*s,0,.24,.052,.019]]],
      [pearl,[[.265*s,.005,-.424,.082,.072],[.265*s,.025,-.2,.088,.106],[.26*s,.02,.094,.043,.026]]],
      [navy,[[.27*s,.07,-.394,.035,.15],[.263*s,.05,-.11,.023,.035]]]);
    lamps.push(
      [0xffffff,[[.266*s,.003,-.457,.068,.067],[.266*s,0,-.42,.071,.057]]],
      [0xffffff,[[.382*s,.062,-.387,.034,.025],[.342*s,.056,-.175,.028,.025]]]);
    jet.push([0xffffff,[[.266*s,0,-1,.002,.002],[.266*s,0,-.22,.043,.042],[.266*s,0,0,.066,.061]]]);
  }
  return [metal,lamps,jet].map(hullGeometry);
}

// Slower passenger liners share a high approach above the nearest courier lane.
// Forward observation glass, a belt of cabin windows and paired engine nacelles.
function buildLiners(fleet,plating,luminous){
  const bone=0xc2d3ea,dark=0x203452,brass=0xdd8a32;
  const shell=[
    [dark,[[0,0,-.85,.215,.126],[0,-.02,.46,.267,.154],[0,.03,.97,.061,.078]]],
    [bone,[[0,.086,-.82,.19,.064],[0,.108,-.54,.28,.114],[0,.112,.52,.26,.145],[0,.059,1.03,.042,.052]]],
    [brass,[[0,.24,-.48,.09,.043],[0,.285,-.08,.119,.083],[0,.20,.42,.122,.045]]],
    [dark,[[0,.314,-.22,.031,.146],[0,.282,-.065,.04,.043]]]
  ];
  const glass=[
    [0xa5edff,[[0,.185,.36,.212,.099],[0,.193,.62,.19,.07],[0,.088,.89,.099,.03]]],
    [0xff5477,[[0,.433,-.245,.038,.035],[0,.434,-.178,.029,.024]]]
  ];
  for(const side of [-1,1]){
    shell.push(
      [brass,[[side*.30,.081,-.77,.18,.052],[side*.28,0,.21,.121,.048],[side*.17,-.036,.62,.061,.038]]],
      [bone,[[side*.377,.093,-.906,.117,.115],[side*.369,.104,-.62,.116,.137],[side*.319,.087,.131,.052,.059]]],
      [dark,[[side*.405,.157,-.833,.031,.191],[side*.377,.119,-.36,.042,.047]]]);
    glass.push([0x7beeff,[[side*.377,.093,-.982,.105,.107],[side*.377,.094,-.826,.094,.093]]],
      [0xffba55,[[side*.377,.093,-1.29,.012,.012],[side*.377,.093,-.975,.068,.054]]]);
    for(let j=0;j<7;j++){
      const z=-.565+.143*j;
      glass.push([0xffecae,[[side*.24,.159,z,.029,.034],[side*.24,.159,z+.088,.028,.034]]]);
    }
  }
  const count=3,craft=fleet(hullGeometry(shell),plating,count),lights=fleet(hullGeometry(glass),luminous,count);
  const pose=new T.Object3D(),tint=new T.Color();
  craft.name='Orbital liners';
  for(const [i,paint] of [0xffdd94,0xf796bb,0x89dbff].entries())craft.setColorAt(i,tint.set(paint));
  return (t,ride)=>{
    craft.visible=lights.visible=!ride;
    if(ride)return;
    for(let i=0;i<count;i++){
      const a=1.51+i*turn/count+.111*t,r=11.2;
      pose.position.set(r*Math.cos(a),1.85+.20*Math.cos(2*a),r*Math.sin(a));
      pose.rotation.set(Math.atan2(.40*Math.sin(2*a),r),-a,.16,'YXZ');
      pose.updateMatrix();
      craft.setMatrixAt(i,pose.matrix);lights.setMatrixAt(i,pose.matrix);
    }
  };
}

// A bearing separates the slowly rotating residential belt from the city piers.
// The express and local lines, city traffic and skiffs share the station clock.
export function buildTransit(world) {
  const fixed=new T.Group(), belt=new T.Group(), express=new T.Group(), local=new T.Group();
  world.add(fixed,belt,express,local);
  const steel=new T.MeshStandardMaterial({color:0x223556,metalness:.82,roughness:.33});
  const vitreous=new T.MeshStandardMaterial({color:0x0a2336,metalness:.55,roughness:.24,emissive:0x021922});
  const gold=new T.MeshStandardMaterial({color:0xffb747,metalness:.79,roughness:.28,emissive:0x5c2404});
  const brass=new T.MeshStandardMaterial({color:0xb56937,metalness:.84,roughness:.4});
  const lit=hex=>new T.MeshBasicMaterial({color:hex,toneMapped:false});
  const teal=lit(0x179ab7),wine=lit(0xa6386e);
  const white=lit(0xfff9b5),aqua=lit(0x68ffff),rose=lit(0xff5788),blue=lit(0x1296f2);
  const cube=new T.BoxGeometry(1,1,1);
  const batches=new Map(),transform=new T.Object3D();
  function box(parent,mat,pos,size,angle=0,bank=0) {
    const key=parent.id+':'+mat.id;
    if(!batches.has(key))batches.set(key,{parent,mat,list:[]});
    transform.position.set(...pos);
    transform.rotation.set(0,angle,bank,'YXZ');
    transform.scale.set(...size);
    transform.updateMatrix();
    batches.get(key).list.push(transform.matrix.clone());
  }
  function radial(parent,mat,r,y,a,depth,height,span,offset=0) {
    const c=Math.cos(a),s=Math.sin(a);
    box(parent,mat,[r*c-offset*s,y,r*s+offset*c],[depth,height,span],-a);
  }
  function torus(parent,mat,r,y,tube){
    const ring=new T.Mesh(new T.TorusGeometry(r,tube,6,152),mat);
    ring.rotation.x=Math.PI/2;
    ring.position.y=y;
    parent.add(ring);
  }
  // Bridges, translucent transit tubes, support trusses and inset light strips.
  for(let i=0;i<6;i++){
    const a=i*turn/6;
    radial(fixed,steel,6.7,-.28,a,6.95,.33,.83);
    radial(fixed,vitreous,6.6,-.05,a,6.85,.125,.59);
    radial(fixed,brass,6.7,-.44,a,6.9,.12,.52);
    for(const side of [-1,1]){
      radial(fixed,gold,6.7,-.12,a,6.9,.24,.11,side*.37);
      radial(fixed,white,6.7,.016,a,6.9,.035,.039,side*.37);
      radial(fixed,aqua,6.7,-.015,a,6.95,.05,.037,side*.14);
      radial(fixed,aqua,6.7,.022,a,6.95,.018,.016,side*.235);
      radial(fixed,brass,6.7,.022,a,6.95,.018,.045,side*.078);
      for(let j=0;j<20;j++){
        const dx=3.38+j*.157;
        radial(fixed,j%3?steel:brass,dx,.024,a,.036,.016,.148,side*.17);
        if(j%4===0)radial(fixed,white,dx,.085,a,.092,.096,.061,side*.39);
      }
      for(let j=0;j<17;j++)radial(fixed,j%3?brass:gold,3.14+j*.422,-.255,a,.077,.42,.13,side*.42);
    }
    // Cantilever landing decks on the two flanks, outside the towers and rails.
    for(const side of [-1,1]){
      // Offset the bank's forward berth to keep the visible dial clear.
      const bank=i===0&&side===1;
      const r=bank?6.65:8,z=bank?1.82:side*2.02;
      if(bank){
        radial(fixed,steel,7.26,-.192,a,1.67,.23,.45,1.48);
        radial(fixed,gold,7.26,-.065,a,1.67,.046,.12,1.48);
      }else radial(fixed,steel,8,-.192,a,.49,.23,1.08,side*1.7);
      radial(fixed,gold,r,-.092,a,.94,.076,.88,z);
      radial(fixed,steel,r,-.04,a,.87,.072,.84,z);
      for(const edge of [-1,1]){
        radial(fixed,teal,r+edge*.38,.014,a,.034,.029,.69,z);
        radial(fixed,white,r+edge*.38,.035,a,.067,.066,.062,z+side*.35);
      }
      radial(fixed,white,r,.011,a,.42,.025,.04,z);
    }
    for(const r of [3.4,6.48,9.58]){
      radial(fixed,steel,r,-.36,a,.38,.61,1.15);
      for(const s of [-1,1])radial(fixed,gold,r,-.09,a,.32,.33,.16,s*.53);
      radial(fixed,white,r,-.008,a,.05,.038,1.08);
    }
  }
  torus(fixed,steel,9.98,-.3,.28);torus(fixed,gold,9.84,-.13,.086);
  torus(fixed,teal,9.99,-.026,.036);torus(fixed,gold,10.16,-.085,.062);
  torus(fixed,steel,10.52,-.35,.34);torus(fixed,brass,10.8,-.24,.14);
  torus(fixed,wine,10.64,-.01,.035);torus(fixed,white,10.84,-.125,.023);
  torus(belt,gold,10.83,-.53,.073);torus(belt,steel,10.6,-.75,.20);
  torus(belt,aqua,10.75,-.735,.046);torus(belt,gold,10.6,-.92,.034);
  for(let i=0;i<144;i++){
    const a=turn*i/144;
    radial(belt,i%4?steel:brass,10.56,-.596,a,.62,.5,.436);
    radial(belt,i%6?gold:steel,10.85,-.6,a,.12,.39,.068);
    radial(belt,i%8<2?blue:white,10.89,-.613,a,.03,.065,.23,.154);
    radial(belt,steel,10.36,-.923,a,.42,.145,.38);
    if(i%6===0){
      radial(belt,gold,10.67,-.80,a,.49,.66,.24);
      radial(belt,steel,10.96,-.87,a,.13,.43,.21);
      radial(belt,aqua,11.035,-.86,a,.024,.27,.06);
    }
  }
  // Instanced hulls, glass and plumes keep the traffic at a fixed draw cost.
  const plating=new T.MeshStandardMaterial({metalness:.48,roughness:.28,vertexColors:true});
  const luminous=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true});
  const flame=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false});
  const moving=[];
  function fleet(geo,mat,n){
    const mesh=new T.InstancedMesh(geo,mat,n);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Each craft's position changes on every draw. All orbits cross the frustum.
    mesh.frustumCulled=false;world.add(mesh);moving.push(mesh);
    return mesh;
  }
  const kit={fixed,radial,box,steel,gold,brass,white,aqua,rose,blue,teal,wine,vitreous,lit};
  const sail=buildLiners(fleet,plating,luminous);
  const unload=buildHarbor(kit);
  buildRail({...kit,local,express,hullGeometry});
  const drive=buildTraffic({...kit,T,hullGeometry,fleet,plating,luminous});
  for(const {parent,mat,list} of batches.values()){
    const mesh=new T.InstancedMesh(cube,mat,list.length);
    list.forEach((m,i)=>mesh.setMatrixAt(i,m));
    parent.add(mesh);
  }

  const [shell,lenses,jet]=shuttle();
  const colors=[0x73ffff,0xff8aff,0xffcb70,0x76baff,0xff7189,0x62ffac,0xb595ff,0x69fdff,0xff7849];
  const hulls=fleet(shell,plating,colors.length),lights=fleet(lenses,luminous,colors.length);
  const jets=fleet(jet,flame,colors.length);
  const tramShell=[
    [0x685451,[[0,0,-.337,.082,.073],[0,0,-.197,.167,.142],[0,0,.197,.167,.142],[0,0,.337,.082,.073]]],
    [0xf19431,[[0,.119,-.245,.1,.019],[0,.126,-.192,.15,.023],[0,.126,.192,.15,.023],[0,.119,.245,.1,.019]]],
    [0x1e2c52,[[0,.148,-.17,.091,.012],[0,.148,.17,.091,.012]]]
  ];
  for(const side of [-1,1])for(const x of [-.116,0,.116]){
    tramShell.push([0x1e2c52,[[side*.168,.035,x-.012,.012,.098],[side*.168,.035,x+.012,.012,.098]]]);
  }
  const tram=fleet(hullGeometry(tramShell),plating,6);
  const panels=fleet(hullGeometry([
    [0xffffff,[[0,.032,-.291,.121,.079],[0,.038,-.148,.179,.092],[0,.038,.148,.179,.092],[0,.032,.291,.121,.079]]]
  ]),luminous,6);
  const color=new T.Color();
  for(let i=0;i<colors.length;i++){
    color.set(colors[i]);lights.setColorAt(i,color);jets.setColorAt(i,color);
    if(i<6)panels.setColorAt(i,color);
  }

  // Soft engine exhaust and the station's navigation lights use a single small mask.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [stop,alpha] of [[0,1],[.09,.7],[.28,.28],[.6,.073],[1,0]])gradient.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const flare=new T.CanvasTexture(canvas);
  function glow(parent,color,x,y,z,size,power){
    const sprite=new T.Sprite(new T.SpriteMaterial({color,map:flare,opacity:power,blending:T.AdditiveBlending,
      transparent:true,depthWrite:false,toneMapped:false}));
    sprite.position.set(x,y,z);sprite.scale.setScalar(size);
    parent.add(sprite);return sprite;
  }
  const engine=colors.map(c=>glow(fixed,c,0,0,0,1,.92));
  const stops=districts.map((id,i)=>glow(fixed,colors[i],0,0,0,1.5,.6));
  const beacon=glow(fixed,0xffcd4a,0,4.22,0,2.25,.9);
  const focus=glow(fixed,0x6ce9ff,0,0,0,4.2,1);
  const pulse=glow(fixed,0x9affeb,0,0,0,1.6,1);
  focus.visible=pulse.visible=false;
  const offset=new T.Vector3(),deckRadius=Math.hypot(8,2.02),padAngle=Math.atan2(2.02,8);
  const bankRadius=Math.hypot(6.65,1.82),bankAngle=Math.atan2(1.82,6.65);
  function fly(i,angle,r,y,yaw,pitch,roll,size,throttle){
    transform.position.set(Math.cos(angle)*r,y,Math.sin(angle)*r);
    transform.rotation.set(pitch,yaw,roll,'YXZ');
    transform.scale.setScalar(size);transform.updateMatrix();
    hulls.setMatrixAt(i,transform.matrix);lights.setMatrixAt(i,transform.matrix);
    offset.set(0,0,-.443*size).applyQuaternion(transform.quaternion);
    transform.position.add(offset);
    transform.scale.z*=.056+throttle*.63;
    transform.updateMatrix();jets.setMatrixAt(i,transform.matrix);
    engine[i].position.copy(transform.position).addScaledVector(offset,.32);
    engine[i].scale.setScalar(size*(.39+.89*throttle));
    engine[i].material.opacity=.22+.62*throttle;
  }
  return (t,target,eventId,eventStrength=0,ride=false)=>{
    // Keep long-haul flights clear of the camera just outside the rail.
    drive(t);unload(t);sail(t,ride);
    hulls.count=lights.count=jets.count=ride?6:colors.length;
    for(let i=6;i<engine.length;i++)engine[i].visible=!ride;
    belt.rotation.y=t*.052;
    express.rotation.y=t*.247;
    local.rotation.y=-localService(t).angle;
    beacon.material.opacity=.7+.24*Math.sin(3.6*t);
    focus.visible=!!target;
    if(target)focus.position.copy(target);
    const destination=districts.indexOf(eventId);
    pulse.visible=destination>=0&&eventStrength>0;
    if(pulse.visible){
      const r=3.2+(1-eventStrength)*4.8;
      pulse.position.set(r*Math.cos(destination*sector),.27,r*Math.sin(destination*sector));
      pulse.material.opacity=Math.sin(Math.PI*eventStrength);
    }

    for(let i=0;i<6;i++){
      // Radial trams alternate between the island and the foot of the palace.
      const a=i*sector;
      const u=(t/3.14+i*.61)%2;
      const d=3.87+2.17*smooth((u<1?u:2-u)*1.29-.15);
      transform.position.set(Math.cos(a)*d,.158,Math.sin(a)*d);
      transform.rotation.set(0,turn/4-a,0);transform.scale.setScalar(1);
      transform.updateMatrix();
      tram.setMatrixAt(i,transform.matrix);panels.setMatrixAt(i,transform.matrix);

      // Each skiff has a dedicated lane between adjacent islands. It rises, banks
      // into the turn, settles on the next pad and slews before the return leg.
      const leg=t/5.6+i*.414+.17,dir=Math.floor(leg)%2?-1:1;
      const x=leg%1,phase=smooth(x/.73),lift=Math.sin(Math.PI*phase)**2;
      const progress=dir===1?phase:1-phase;
      const span=sector-padAngle-(i===0?bankAngle:padAngle);
      const angle=a+sector-padAngle-span*(1-progress);
      const approach=i===0?bankRadius-deckRadius:0;
      const r=deckRadius+approach*(1-smooth(progress))-1.26*lift;
      const slope=Math.PI*Math.sin(turn*phase);
      const radialSlope=-1.26*slope*dir-approach*6*progress*(1-progress);
      const h=1.04+(i%3)*.20;
      const y=.215+h*lift+.018*Math.sin(t*3+i);
      const yaw=-angle+(dir<0?Math.PI:0)+Math.atan2(radialSlope,r*span)+Math.PI*smooth((x-.77)/.21);
      const pitch=-Math.atan2(h*slope,Math.hypot(radialSlope,r*span))*.69;
      fly(i,angle,r,y,yaw,pitch,dir*lift*.45,.86,.07+.93*Math.sin(Math.PI*phase));
      // Light the departure deck only during takeoff, then the approach deck.
      const dock=a+sector-padAngle-(progress<.5?span:0);
      const berth=progress<.5?deckRadius+approach:deckRadius;
      stops[i].position.set(berth*Math.cos(dock),.028,berth*Math.sin(dock));
      stops[i].material.opacity=.77*(1-lift)**2;
    }
    // Long-haul traffic circles the market roofs. Liners use the lane over the inner bearings.
    for(let i=6;i<colors.length;i++){
      const dir=i%2?1:-1,r=17.1+(i-6)*1.25;
      const a=t*dir*(.166+(i-6)*.03)+i*2.22;
      // The lowest skiffs stay outside the market landing pads through the entire wave.
      const wave=i===6 ? .83 : 2.04;
      const y=Math.sin(a+i*.4)*wave+(i===6 ? -.12 : (i%3-1)*2.48);
      fly(i,a,r,y,-a+(dir<0?Math.PI:0),-dir*Math.atan2(wave*Math.cos(a+i*.4),r),.4*dir,
        i===7?1.14:.87,.81+Math.sin(i+t*8)*.11);
    }
    for(const mesh of moving)mesh.instanceMatrix.needsUpdate=true;
  };
}
