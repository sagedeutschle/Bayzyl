import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {wheelSet} from './wheels.js';

// Four tyre contacts at local y=0. Positive travel advances the chassis along -Z.
const V=(...a)=>new T.Vector3(...a),clamp=(n,l,h)=>Math.min(h,Math.max(l,n)),pi=Math.PI;
let ao;
function footprint(){
  if(ao)return ao;
  const size=128,bytes=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const x=Math.abs((i%size+.5)/size-.5)*4.6,z=Math.abs((Math.floor(i/size)+.5)/size-.5)*6;
    const under=Math.exp(-((x/1.11)**4+(z/1.94)**6)),tire=Math.exp(-(((x-1.085)/.3)**4+((z-1.26)/.39)**2));
    bytes[4*i+3]=Math.min(249,Math.round((under*.84+tire*.69)*255));
  }
  ao=new T.DataTexture(bytes,size,size);ao.magFilter=ao.minFilter=T.LinearFilter;ao.needsUpdate=true;
  return ao;
}
// Static pieces share buffers within each moving subassembly.
function batch(parent){
  const parts=new Map();
  function put(m,g){
    if(!parts.has(m))parts.set(m,[]);
    if(g.index)g=g.toNonIndexed();
    if(!g.attributes.normal)g.computeVertexNormals();
    for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
    parts.get(m).push(g);
  }
  const box=(m,x,y,z,w,h,l,rx=0,ry=0,rz=0)=>put(m,new T.BoxGeometry(w,h,l).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z));
  function rod(m,a,b,r,r2=r,segments=8){
    const p=V(...a),q=V(...b),axis=q.clone().sub(p);
    const geo=new T.CylinderGeometry(r2,r,axis.length(),segments);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()));
    const mid=p.lerp(q,.5);put(m,geo.translate(mid.x,mid.y,mid.z));
  }
  function panel(m,...points){
    const verts=[];
    for(let k=1;k<points.length-1;k++)verts.push(...points[0],...points[k],...points[k+1]);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));put(m,g);
  }
  // Nose to tail stations describe a chamfered monocoque.
  function shell(m,sections){
    const paths=sections.map(([z,x,w,b,t,a=.17,c=.18])=>{
      const side=w*(1-a),b0=b+(t-b)*c,t0=t-(t-b)*c;
      return [[x-side,b,z],[x+side,b,z],[x+w,b0,z],[x+w,t0,z],[x+side,t,z],[x-side,t,z],[x-w,t0,z],[x-w,b0,z]];
    });
    panel(m,...paths[0].slice().reverse());panel(m,...paths.at(-1));
    for(let i=1;i<paths.length;i++)for(let j=0;j<8;j++){
      const a=paths[i-1],b=paths[i],n=(j+1)%8;
      panel(m,a[j],a[n],b[n],b[j]);
    }
  }
  function done(){
    for(const [m,geos] of parts){
      const g=geos.length>1?mergeGeometries(geos):geos[0];
      const mesh=new T.Mesh(g,m);mesh.name=m.name;parent.add(mesh);
      if(geos.length>1)geos.forEach(g=>g.dispose());
    }
    parts.clear();
  }
  return {box,rod,shell,panel,put,done};
}

export function createCar({detail=true,paint=0x24e4cb,team=0x42f5db}={}){
  const group=new T.Group(),body=new T.Group(),wing=new T.Group(),wheels=wheelSet({detail});
  group.name='Overdrive 07';body.name='Suspended chassis';wing.name='Active rear wing';
  group.add(wheels.group,body);body.add(wing);
  function std(name,color,metalness=.32,roughness=.36){
    const m=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
    m.name=name;return m;
  }
  function lit(name,color){const m=new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide});m.name=name;return m}
  const color=std('Enamel',paint,.33,.26),black=std('Graphite',0x192034,.48,.32),dark=std('Carbon',0x090e1b,.18,.53);
  const gold=std('Anodized brass',0xf3ad52,.58,.31),silver=std('Titanium',0xa8bfd4,.68,.28);
  const white=std('Ivory stripe',0xfff3d5,.15,.34),glass=std('Solar glass',0x17344e,.66,.13);
  glass.emissive.set(0x061120);color.emissive.set(paint).multiplyScalar(detail?.042:.16);
  const light=lit('Headlamps',0xfffbd9),rear=lit('Tail lights',0xff3745),neon=lit('Team lights',team);
  const {box,rod,shell,panel,done}=batch(body);
  // Composite floor, recessed central tub and side impact beams.
  shell(black,[[-2.085,0,.68,.23,.38],[-1.68,0,.61,.18,.47],[-.71,0,.67,.17,.5],[-.44,0,1.01,.16,.37],[.57,0,1.06,.16,.39],[.91,0,.715,.17,.56],[1.7,0,.69,.18,.5],[2.11,0,.88,.21,.36]]);
  shell(color,[[-2.055,0,.63,.34,.63],[-1.86,0,.69,.27,.725],[-1.33,0,.645,.29,.85],[-.72,0,.708,.26,.953],[-.36,0,.805,.24,.98],[.5,0,.855,.24,1.025],[.94,0,.745,.27,1.025],[1.58,0,.75,.31,.91],[1.974,0,.79,.308,.844]]);
  shell(black,[[-.89,0,.6,.8,.938],[-.59,0,.706,.817,1.14],[.47,0,.736,.8,1.238],[1.116,0,.65,.81,1.09],[1.48,0,.62,.8,.993]]);
  // Swept panoramic canopy with a painted roof and a high dorsal inlet.
  shell(glass,[[-.846,0,.6,.906,.962,.11,.12],[-.683,0,.684,.938,1.08,.18,.19],[-.132,0,.692,.965,1.464,.26,.25],[.096,0,.709,.962,1.526,.29,.28],[.554,0,.69,.99,1.49,.29,.29],[.914,0,.674,1.028,1.23,.25,.27],[1.121,0,.565,1.023,1.103]]);
  shell(color,[[-.21,0,.515,1.385,1.451],[-.1,0,.556,1.424,1.509],[.128,0,.565,1.473,1.566],[.57,0,.554,1.451,1.53],[.976,0,.58,1.126,1.226]]);
  shell(black,[[.114,0,.228,1.54,1.647],[.28,0,.259,1.511,1.66],[.652,0,.203,1.42,1.501]]);
  box(dark,0,1.595,.109,.37,.058,.017);
  // Layered nose scoop and protective wraparound splitter.
  shell(black,[[-2.17,0,.763,.191,.257],[-2.077,0,1.056,.163,.29],[-1.884,0,1.039,.156,.277],[-1.705,0,.67,.175,.29]]);
  shell(color,[[-2.11,0,.818,.27,.543],[-2.018,0,1.015,.225,.646],[-1.876,0,.996,.235,.692],[-1.76,0,.649,.3,.65]]);
  shell(dark,[[-2.144,0,.438,.284,.523,.24],[-2.102,0,.5,.267,.551,.2]]);
  box(gold,0,.25,-2.172,1.504,.029,.016);
  box(black,0,.345,-2.145,.816,.048,.025);
  box(neon,0,.477,-2.147,.41,.027,.016);
  if(detail)for(let i=-6;i<=6;i++)box(black,i*.059,.41,-2.153,.017,.16,.016,0,0,-.22);
  const aero=[],stays=[],jets=[];
  // A hot core, colour falloff and a faint additive plume share one draw per nozzle.
  const flare=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(team)},power:{value:0},clock:{value:0},opacity:{value:1}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying float u; varying float v;
      void main(){
        u=position.z;
        v=abs(dot(normalize(normalMatrix*normal),normalize(-(modelViewMatrix*vec4(position,1.)).xyz)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform vec3 tint; uniform float power,opacity,clock; varying float u; varying float v;
      void main(){
        float heat=(1.-smoothstep(.06,1.,u))*(.5+.5*v);
        float wave=.82+.18*sin(u*27.-clock*22.);
        vec3 ink=mix(sqrt(tint),vec3(1.),smoothstep(.32,.95,heat));
        gl_FragColor=vec4(ink,power*opacity*heat*wave);
      }`
  });
  flare.name='Turbine plume';
  for(const d of [-1,1]){
    // Thick headlamp housings above a pair of double running lights.
    shell(dark,[[-2.13,d*.704,.238,.405,.655,.22],[-2.016,d*.743,.26,.396,.685],[-1.831,d*.735,.194,.415,.715]]);
    box(light,d*.702,.574,-2.137,.375,.068,.023,0,0,.085*d);
    box(light,d*.771,.481,-2.137,.206,.034,.023,0,0,.085*d);
    box(gold,d*.955,.478,-2.053,.08,.061,.074,0,d*.48);
    // Hood pinstripes and contrasting rails follow the body loft.
    const hood=[[-2.056,.636,.067],[-1.86,.733,.085],[-1.33,.858,.103],[-.72,.962,.128]];
    for(let i=1;i<hood.length;i++){
      const [a,y,w]=hood[i-1],[b,h,q]=hood[i];
      panel(white,[d*.026,y,a],[d*(w+.026),y,a],[d*(q+.026),h,b],[d*.026,h,b]);
      if(detail)panel(gold,[d*(w+.064),y,a],[d*(w+.086),y,a],[d*(q+.086),h,b],[d*(q+.064),h,b]);
    }
    if(detail){
      for(let i=0;i<4;i++)box(black,d*(.358+.019*i),.807+i*.027,-1.481+i*.137,.231,.046,.071,-.182,d*.27);
      rod(silver,[d*.509,.99,-.722],[d*.473,1.435,-.162],.02);
    }
    rod(black,[d*.611,.947,-.788],[d*.52,1.466,-.115],.047,.035);
    rod(color,[d*.599,1.006,-.724],[d*.517,1.477,-.114],.028,.029);
    rod(color,[d*.538,1.482,.515],[d*.685,.988,.805],.067,.09);
    rod(black,[d*.68,1.012,.19],[d*.56,1.454,.206],.023);
    rod(gold,[d*.687,1.007,-.655],[d*.73,1.081,.681],.019);
    // The sidepod hides the suspension roots but leaves both tyres exposed.
    shell(black,[[-.776,d*.72,.107,.31,.842],[-.536,d*.86,.182,.234,.897],[.49,d*.889,.225,.239,1.042],[.719,d*.83,.124,.279,.947]]);
    shell(color,[[-.68,d*.778,.115,.374,.74],[-.55,d*.912,.138,.304,.82],[.342,d*.944,.158,.339,.928],[.49,d*.94,.109,.376,.96]]);
    box(black,d*1.054,.576,.148,.135,.408,.488,-.205,-.037*d);
    box(gold,d*1.099,.338,-.048,.046,.051,1.153,-.018);
    box(neon,d*1.081,.246,-.022,.042,.038,1.018);
    for(let j=0;j<3;j++)box(silver,d*1.122,.572,.005+j*.131,.044,.332,.043,-.21);
    if(detail){
      box(dark,d*.854,.987,-.302,.064,.041,.366,.09,d*.53);
      box(color,d*.958,1.059,-.426,.205,.124,.138,0,d*.22);
      box(silver,d*.958,1.062,-.352,.16,.082,.018,0,d*.22);
      // Geometric racing chevrons on the shoulder.
      for(let j=0;j<2;j++)box(white,d*1.058,.575,-.4+j*.134,.039,.387,.073,.28);
    }
    // Double wishbones, coilover shafts and top-mounted fender brows.
    for(const z of [-1.26,1.26]){
      for(const y of [.337,.578]){
        rod(black,[d*.492,y,z-.375],[d*.972,y+.015,z],.048);
        rod(silver,[d*.492,y,z+.356],[d*.972,y+.015,z],.038);
      }
      rod(gold,[d*.51,.826,z],[d*.932,.349,z],.065,.045);
      if(detail)for(let i=0;i<5;i++){
        const sx=.618+i*.045,sy=.694-i*.051;
        rod(black,[d*sx,sy,z],[d*(sx+.018),sy-.021,z],.086);
      }
      const f=z<0;
      shell(color,[[z-.465,d*.775,.077,.853,.919],[z-.248,d*.846,.161,.973,1.047],[z+.012,d*.877,.184,1.012,1.106],[z+.258,d*.862,.158,.952,1.06],[z+.462,d*.787,.114,.869,.966]]);
      rod(black,[d*.576,.687,z-.21],[d*.823,1.018,z-.06],.051);
      rod(black,[d*.587,.691,z+.205],[d*.82,1.006,z+.101],.05);
      box(f?light:rear,d*.79,.908,z+(f?-.458:.46),.126,.052,.036);
    }
    // Two hinged vanes are mechanically separate from the wheels.
    const flap=new T.Group();flap.name='Intake vane';body.add(flap);flap.position.set(d*.794,.928,.55);
    const vane=batch(flap);
    vane.shell(color,[[-1.143,d*.008,.025,-.167,-.103],[-.867,d*.103,.131,-.124,-.026],[-.024,d*.168,.183,.038,.171],[.149,d*.211,.128,.087,.188]]);
    vane.box(gold,d*.264,.024,-.373,.032,.036,.961,-.236,-.087*d);
    vane.box(black,d*.119,.089,.13,.226,.054,.044);
    vane.box(neon,d*.118,.12,.162,.208,.04,.021);
    vane.done();aero.push({flap,d});
    // Dual armored turbine outlets, stepped exhaust petals, diffuser and tail lamps.
    rod(black,[d*.50,.53,1.84],[d*.50,.53,2.056],.251,.222,detail?20:10);
    rod(gold,[d*.50,.53,2.05],[d*.50,.53,2.087],.227,.222,detail?20:10);
    rod(dark,[d*.50,.53,2.079],[d*.50,.53,2.093],.192,.185,detail?20:10);
    rod(neon,[d*.50,.53,2.09],[d*.50,.53,2.096],.125,.111,detail?16:8);
    box(black,d*.5,.823,1.965,.679,.155,.103);
    box(rear,d*.5,.84,2.028,.612,.068,.03);
    if(detail)for(let k=0;k<3;k++)box(black,d*(.254+.116*k),.838,2.046,.029,.084,.016,0,0,.22*d);
    const mount=new T.Group();body.add(mount);mount.position.set(d*.495,.86,1.548);
    const leg=batch(mount);leg.box(black,0,.5,0,.087,1,.126);leg.box(gold,d*.047,.51,0,.017,.94,.073);leg.done();stays.push(mount);
    const fire=new T.Group();body.add(fire);fire.position.set(d*.5,.53,2.097);
    const plume=new T.Mesh(new T.CylinderGeometry(.034,.173,1,14,1,true).rotateX(pi/2).translate(0,0,.5),flare);
    fire.add(plume);
    const inner=new T.Mesh(new T.ConeGeometry(.097,.53,10).rotateX(pi/2).translate(0,0,.268),flare);
    fire.add(inner);
    jets.push(fire);
  }
  for(let i=-3;i<=3;i++)box(dark,i*.251,.256,1.918,.043,.209,.427,.16);
  box(neon,0,.468,1.998,.311,.078,.055);
  for(let i=0;i<5;i++)box(black,0,1.145-i*.051,1.055+i*.145,.938,.083,.085,.12);
  const w=batch(wing);
  w.shell(black,[[-.213,0,.916,-.032,.034],[-.089,0,1.047,-.064,.065],[.161,0,1.124,-.034,.079],[.181,0,1.116,.01,.082]]);
  w.box(color,0,.074,.053,2.111,.045,.20,-.041);
  w.box(neon,0,.046,.182,2.117,.033,.018);
  for(const d of [-1,1]){
    w.box(color,d*1.075,.014,.004,.074,.238,.472,-.16);
    w.box(gold,d*1.076,.138,.004,.086,.026,.463,-.16);
    w.box(white,d*.784,.103,.055,.104,.02,.204,-.041);
  }
  w.done();done();
  const shade=new T.Mesh(new T.PlaneGeometry(4.6,6).rotateX(-pi/2),new T.MeshBasicMaterial({map:footprint(),transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}));
  shade.position.y=.012;shade.renderOrder=-3;group.add(shade);
  const mats=new Set();group.traverse(o=>{if(o.isMesh&&o!==shade)mats.add(o.material)});
  const materialProps=[...mats].map(m=>[m,m.opacity,m.transparent,m.depthWrite]);
  let oldAlpha=1;
  function pose({distance=0,steer=0,boost=0,brake=0,lean=0,time=0,alpha=1}={}){
    const b=clamp(boost,0,1),open=b*b*(3-2*b);
    wheels.pose(-distance/.49,clamp(steer,-.39,.39));
    body.rotation.z=clamp(lean,-.049,.049);body.rotation.x=clamp(.022*b-.039*brake,-.04,.032);
    body.position.y=.018*open;
    wing.position.set(0,1.226+.475*open,1.675+.199*open);
    wing.rotation.x=-.031-.195*open;
    for(const shaft of stays){
      const y=wing.position.y-.86,z=wing.position.z-1.548;
      shaft.scale.y=Math.hypot(y,z);shaft.rotation.x=Math.atan2(z,y);
    }
    for(const {flap,d} of aero){
      flap.rotation.z=d*open*.87;flap.rotation.y=-d*open*.56;
    }
    flare.uniforms.power.value=b;flare.uniforms.clock.value=time;flare.uniforms.opacity.value=alpha;
    for(const jet of jets){jet.visible=b>.015;jet.scale.z=.025+b*(1.01+.12*Math.sin(time*43));}
    rear.color.set(brake>.1?0xff9980:0xff3046);
    if(oldAlpha!==alpha){
      for(const [m,opacity,transparent,depthWrite] of materialProps){
        m.opacity=alpha*opacity;m.transparent=alpha<1||transparent;m.depthWrite=alpha===1&&depthWrite;
      }
      shade.material.opacity=alpha;oldAlpha=alpha;
    }
  }
  function setPaint(hex){color.color.set(hex);color.emissive.set(hex).multiplyScalar(detail?.042:.16)}
  pose();return {group,pose,setPaint,axles:wheels.group.children};
}
