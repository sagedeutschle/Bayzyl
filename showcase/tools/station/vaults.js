import * as T from 'three';

// Cabinet scenery uses the same local coordinates as the play plane. The
// figures and the scenery share batches, even when their joints are moving.
const {sin,cos,PI}=Math;
const ink=0x121728, navy=0x1d3558, gold=0xfdb955, brass=0xa96537, pearl=0xfff1d1;
const red=0xe54649, mint=0x56ffdc, ice=0x89edff, lamp=0xffedac;
const palettes={
  'sea-battle':[0x092c4d,0xb46a3c,ice],
  catan:[0x28593e,0x81412d,0xffdf75],
  'brick-bench':[0x27364f,0xef7427,0x7bfffb],
  'rubiks-cube':[0x272253,0xb543ea,0x98ffff],
  solitaire:[0x0f5140,0x49262a,0x76ffbf],
  spider:[0x361957,0x302049,0xf565ea],
  'crazy-8':[0x802340,0x3b2156,0xffaa4c]
};
export function vault(group,id){
  const [felt,rail,neon]=palettes[id];
  const box=new T.BoxGeometry(), orb=new T.SphereGeometry(.5,10,6);
  const drum=new T.CylinderGeometry(.5,.5,1,12), gem=new T.OctahedronGeometry(.5);
  const bell=new T.CylinderGeometry(.32,.5,1,10), tip=new T.CylinderGeometry(0,.5,1,7);
  const ring=new T.TorusGeometry(.5,.024,5,36);
  const satin=new T.MeshStandardMaterial({metalness:.17,roughness:.47});
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const disk=new T.CircleGeometry(.5,20);
  const alpha=new Float32Array(disk.attributes.position.count*4);
  for(let j=0;j<alpha.length;j+=4)alpha.set([1,1,1,j?0:1],j);
  disk.setAttribute('color',new T.BufferAttribute(alpha,4));
  const shadow=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.74});
  const bloom=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:.307,toneMapped:false});
  const rig=new T.Object3D(), local=new T.Object3D(), matrix=new T.Matrix4(), tint=new T.Color();
  const batches=new Map(), ticks=[];
  // Static parts are baked into their local frame once. Only articulated
  // parts update their instance matrices, with no frame-local objects.
  function joint(base,x,y,z,yaw=0){
    const n=new T.Object3D();
    n.position.set(x,y,z); n.rotation.y=yaw; base.add(n);
    return n;
  }
  function add(parent,shape,c,x,y,z,w,h,d,rz=0,rx=0,ry=0,lit=false){
    const key=shape.id*2+Number(lit);
    let batch=batches.get(key);
    if(!batch){
      batch={shape,material:shape===disk?(lit?bloom:shadow):(lit?light:satin),items:[]};
      batches.set(key,batch);
    }
    local.position.set(x,y,z); local.scale.set(w,h,d);
    local.rotation.set(rx,ry,rz,'YXZ'); local.updateMatrix();
    batch.items.push({parent,c,m:local.matrix.clone()});
  }
  const block=(p,c,...args)=>add(p,box,c,...args);
  const glow=(p,c,x,y,z,w,h,d,rz=0,rx=0,ry=0)=>add(p,box,c,x,y,z,w,h,d,rz,rx,ry,true);
  const cylinder=(p,c,x,y,z,w,h,d=w,rz=0,rx=0,lit=false)=>add(p,drum,c,x,y,z,w,h,d,rz,rx,0,lit);
  const oval=(p,c,x,y,z,w,h=w,d=w,lit=false)=>add(p,orb,c,x,y,z,w,h,d,0,0,0,lit);
  const hoop=(p,c,x,y,z,w,h=w,rx=0,lit=false)=>add(p,ring,c,x,y,z,w,h,w,0,rx,0,lit);
  function beam(p,c,x0,y0,x1,y1,z,w,d=w,lit=false){
    add(p,box,c,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),w,d,
      Math.atan2(y1-y0,x1-x0),0,0,lit);
  }
  const sides=[-1,1];
  const shade=(p,x,y,z,w,d)=>add(p,disk,0x0d0721,x,y,z,w,d,1,0,-PI/2);
  const shine=(p,c,x,y,z,w)=>add(p,disk,c,x,y,z,w,w,1,0,-.412,0,true);
  // The raised surface is flush all the way out to the first brass inlay.
  function table(){
    if(id!=='sea-battle')shade(rig,0,.231,.031,3.874,2.674);
    const path=new T.Shape(), a=1.225, b=.825, r=.102;
    path.moveTo(-a+r,-b); path.lineTo(a-r,-b);
    path.quadraticCurveTo(a,-b,a,-b+r); path.lineTo(a,b-r);
    path.quadraticCurveTo(a,b,a-r,b); path.lineTo(-a+r,b);
    path.quadraticCurveTo(-a,b,-a,b-r); path.lineTo(-a,-b+r);
    path.quadraticCurveTo(-a,-b,-a+r,-b);
    const panel=new T.ExtrudeGeometry(path,{depth:1,bevelEnabled:false,curveSegments:5});
    panel.rotateX(-PI/2);panel.translate(0,-.5,0);
    for(const [c,y,width,thick] of [
      [ink,.04,.8,.08],[gold,.084,.785,.017],[rail,.28,.62,.39],[ink,.46,.74,.065],
      [brass,.52,.93,.105],[neon,.578,.97,.018],[ink,.611,.992,.052],
      [gold,.651,1,.025],[rail,.704,.997,.085],[gold,.749,.968,.011],[felt,.7595,.957,.011]
    ]) add(rig,panel,c,0,y,0,width,thick,width,0,0,0,c===neon);
    for(const side of sides){
      block(rig,gold,0,.766,side*.746,2.229,.002,.007);
      block(rig,gold,side*1.131,.766,0,.006,.002,1.429);
      for(const k of sides)block(rig,lamp,k*1.131,.766,side*.743,.028,.003,.028,0,0,PI/4);
      for(let j=-4;j<=4;j++)block(rig,brass,j*.171,.27,side*.516,.035,.34,.026);
      for(let j=-5;j<=5;j++)block(rig,gold,j*.21,.748,side*.809,.043,.007,.019);
      for(let j=-3;j<=3;j++)block(rig,gold,side*1.202,.748,j*.21,.026,.007,.053);
    }
  }
  // Enamel attendants on gimballed seats. Each has articulated shoulders,
  // fingers, lenses, a hinged jaw display and a face that tracks the board.
  function host(side){
    const marine=id==='sea-battle', builder=id==='brick-bench', magic=id==='spider';
    const coat=side<0?(marine?navy:felt):(builder?0xf58636:pearl);
    const trim=side<0?gold:rail, shell=side<0?pearl:0xdca054;
    const body=joint(rig,side*1.49,0,-.84,-side*.76);
    if(!marine)shade(body,0,.228,0,.844,.73);
    cylinder(body,ink,0,.07,0,.5,.14);
    cylinder(body,brass,0,.29,0,.106,.4);
    cylinder(body,trim,0,.49,0,.44,.12);
    cylinder(body,rail,0,.56,0,.45,.085);
    for(const s of sides){
      block(body,ink,s*.085,.59,.165,.122,.12,.31);
      block(body,navy,s*.085,.457,.264,.104,.257,.105);
      oval(body,ink,s*.085,.323,.307,.148,.124,.227);
    }
    const torso=joint(body,0,.65,0);
    cylinder(torso,gold,0,.04,0,.213,.079);
    add(torso,bell,coat,0,.22,0,.359,.357,.253,PI);
    block(torso,trim,0,.09,.096,.24,.031,.046);
    block(torso,ink,0,.29,.112,.072,.174,.021);
    for(const s of sides){
      block(torso,trim,s*.066,.311,.116,.036,.172,.02,-s*.56);
      block(torso,red,s*.031,.369,.145,.057,.041,.031,-s*.24);
      oval(torso,brass,s*.18,.342,0,.119);
      const arm=joint(torso,s*.19,.342,0);
      cylinder(arm,coat,0,-.094,0,.108,.197);
      cylinder(arm,trim,0,-.174,0,.112,.025);
      oval(arm,ink,0,-.205,0,.093);
      const wrist=joint(arm,0,-.205,0);
      add(wrist,bell,coat,0,-.085,0,.109,.161,.103);
      cylinder(wrist,trim,0,-.153,0,.113,.025);
      oval(wrist,shell,0,-.207,0,.102,.1,.12);
      for(let j=-1;j<=1;j++)oval(wrist,shell,.032*j,-.247,.032,.03,.055,.037);
      oval(wrist,shell,-s*.05,-.214,.042,.045,.064,.047);
      ticks.push(t=>{
        const wave=(.5+.5*sin(t*(s===side?.9:1.24)+side+s))**3;
        arm.rotation.x=-.29-.33*wave; arm.rotation.z=s*(.14+.18*wave);
        wrist.rotation.x=-1.16-.68*wave;
      });
    }
    cylinder(torso,brass,0,.422,0,.116,.1);
    const head=joint(torso,0,.585,0);
    oval(head,shell,0,0,0,.36,.319,.32);
    oval(head,ink,0,0,.075,.334,.224,.238);
    const eyes=joint(head,0,.023,.185);
    for(const s of sides){
      cylinder(head,trim,s*.172,.011,0,.126,.044,.126,PI/2);
      cylinder(head,neon,s*.199,.011,0,.077,.012,.077,PI/2,0,true);
      oval(eyes,neon,s*.064,0,0,.047,.058,.025,true);
    }
    shine(head,neon,0,.029,.211,.263);
    const chat=joint(head,0,-.047,.183);
    for(let i=-2;i<=2;i++)glow(chat,neon,i*.014,0,0,.008,.023-.005*Math.abs(i),.009);
    if(marine||builder||side<0){
      const hat=marine?pearl:builder?gold:magic?0x7b318d:ink;
      cylinder(head,hat,0,.146,0,.375,builder?.063:marine?.083:.16,.348);
      cylinder(head,gold,0,.124,0,.383,.024,.354);
      cylinder(head,builder?gold:ink,0,.104,.05,.433,.028,.414);
      add(head,gem,gold,0,.151,.182,.052,.061,.019);
    }else{
      for(let i=-2;i<=2;i++)add(head,gem,neon,.062*i,.155,0,.087,.165-.035*Math.abs(i),.121,-i*.26);
      cylinder(head,trim,0,.12,0,.332,.042,.311);
    }
    ticks.push(t=>{
      torso.rotation.z=.035*cos(1.41*t+side);
      head.rotation.y=.22*sin(1.07*t+side)+.07*cos(3.4*t+side);
      head.rotation.x=.24+.11*sin(2.58*t+side);
      eyes.scale.y=Math.min(1,.08+Math.abs((t+side*.79+1)%3.43-1.2)*17);
      chat.scale.y=.4+.45*(1+cos(t*15+side));
    });
  }
  function harbor(){
    const water=new T.PlaneGeometry(8.78,7.1,80,51);
    water.rotateX(-PI/2);
    const clock={value:0};
    const ocean=new T.Mesh(water,new T.ShaderMaterial({
      uniforms:{seconds:clock},
      vertexShader:`
        uniform float seconds;
        varying vec2 harborPoint;
        varying float swell;
        void main(){
          vec3 p=position;
          harborPoint=p.xz-vec2(0.,2.08);
          float t=seconds;
          swell=sin(5.*p.x+8.*p.z+t*2.)+.51*sin(18.*p.z-6.*p.x+t*2.9)+.3*cos(p.x*14.-3.*p.z+t*3.);
          p.y+=.022*swell;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform float seconds;
        varying vec2 harborPoint;
        varying float swell;
        void main(){
          vec2 q=harborPoint;
          float w=sin(q.y*77.+seconds*4.+4.*swell)+sin(q.x*29.+q.y*57.-seconds*3.);
          float v=.51+.21*swell+.13*w;
          vec3 color=mix(vec3(.004,.058,.16),vec3(.008,.34,.39),v);
          color+=smoothstep(1.05,1.62,swell)*vec3(.012,.27,.24);
          color+=smoothstep(1.6,2.,w)*vec3(.15,.26,.25);
          vec2 p=q-vec2(.75*sin(seconds*.35),-2.35);
          float foam=abs(length(p*vec2(.48,1.))-.5);
          float spray=1.-smoothstep(.0,.16,foam);
          color+=spray*smoothstep(-1.4,.8,w)*vec3(.51,.62,.54);
          float ray=abs(q.x+1.15+.089*w);
          color+=vec3(.78,.49,.16)*(1.-smoothstep(.0,.19,ray))*smoothstep(-4.05,-3.9,q.y)*max(.0,w);
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    ocean.name='Tidal basin';ocean.position.set(0,.211,-2.08); group.add(ocean);
    ticks.push(t=>{clock.value=t;});
    function ship(x,z,scale,body,phase){
      const boat=joint(rig,x,.25,z);
      boat.scale.setScalar(scale);
      add(boat,bell,body,0,.071,0,2.05,.26,.817,PI);
      cylinder(boat,pearl,0,.204,0,2.055,.044,.815);
      cylinder(boat,brass,0,.235,0,2,.026,.785);
      block(boat,pearl,-.054,.31,0,1.23,.15,.58);
      block(boat,body,-.054,.4,0,1.32,.039,.62);
      block(boat,pearl,.16,.477,0,.75,.128,.465);
      block(boat,body,.16,.558,0,.823,.039,.526);
      block(boat,pearl,.311,.631,0,.39,.134,.375);
      block(boat,ink,.311,.71,0,.43,.035,.437);
      for(const s of sides){
        for(let j=-5;j<=5;j++)glow(boat,lamp,j*.104-.054,.327,s*.293,.071,.057,.016);
        for(let j=-2;j<=2;j++)block(boat,navy,j*.127+.16,.495,s*.239,.098,.06,.018);
        for(let j=-1;j<=1;j++)glow(boat,ice,j*.119+.31,.633,s*.19,.083,.062,.019);
        for(const xx of [-.335,.04])oval(boat,0xff762f,xx,.424,s*.327,.315,.085,.123);
        for(const xx of [-.754,.777])cylinder(boat,ink,xx,.318,0,.026,.14);
      }
      for(let i=0;i<2;i++){
        const a=-.44+.354*i;
        cylinder(boat,red,a,.647,0,.175,.28);
        cylinder(boat,ink,a,.79,0,.19,.065);
        cylinder(boat,pearl,a,.714,0,.181,.039);
      }
      cylinder(boat,gold,.622,.626,0,.019,.657);
      block(boat,pearl,.62,.79,0,.227,.018,.024);
      block(boat,red,.704,.883,0,.16,.088,.02);
      for(let j=0;j<6;j++){
        const puff=joint(boat,0,0,0);
        oval(puff,j%2?0xc0d4de:pearl,0,0,0,.145,.089,.129);
        ticks.push(t=>{
          const f=(t*.63+j/6)%1;
          puff.position.set(-.445-.7*f,.848+.35*f,.034*sin(7*f));
          puff.scale.setScalar(.033+sin(f*PI));
        });
      }
      ticks.push(t=>{
        boat.position.x=x+.75*sin(t*.35+phase);
        boat.position.y=.253+.03*sin(1.97*t+phase);
        boat.rotation.z=.029*sin(1.95*t+phase);boat.rotation.x=.045*sin(t*2.2);
        boat.rotation.y=.133*sin(.846*t+phase)+phase;
      });
    }
    ship(0,-2.35,1,navy,0);ship(1.08,-4.16,.63,red,PI);
    function crane(x,z,s){
      const base=joint(rig,x,.425,z);
      cylinder(base,navy,0,.079,0,.55,.16);
      cylinder(base,gold,0,.185,0,.484,.045);
      const boom=joint(base,0,.213,0);
      for(const k of sides){
        block(boom,gold,k*.143,.341,0,.076,.677,.292,-k*.18);
        block(boom,ink,k*.175,.167,0,.091,.124,.31,-k*.18);
      }
      block(boom,0xf78237,0,.657,0,.515,.27,.423);
      block(boom,ice,0,.694,.219,.361,.104,.02);
      block(boom,ink,0,.824,0,.571,.055,.449);
      block(boom,gold,0,1.015,0,.058,.36,.059);
      block(boom,gold,-s*.51,.869,0,1.979,.068,.152);
      block(boom,gold,-s*.51,.97,0,1.979,.032,.143);
      for(let j=-4;j<=5;j++)block(boom,brass,-s*(.49+j*.18),.925,0,.026,.169,.084,j%2?.96:-.96);
      beam(boom,ink,0,1.182,-s*1.468,.959,0,.022);
      beam(boom,ink,0,1.182,s*.393,.951,0,.019);
      block(boom,navy,s*.352,.773,0,.245,.267,.251);
      const hook=joint(boom,-s*1.307,.84,0);
      const cable=joint(hook,0,0,0);
      block(cable,ink,0,-.5,0,.023,1,.022);
      const load=joint(hook,0,0,0);
      block(load,gold,0,.044,0,.172,.097,.117);
      block(load,s<0?red:0x3ab4bb,0,-.1,0,.401,.222,.251);
      for(let i=-2;i<=2;i++)block(load,brass,i*.081,-.096,.136,.014,.196,.016);
      ticks.push(t=>{
        const u=.443+.202*sin(1.13*t+s);
        boom.rotation.y=.44*sin(.69*t+s);
        cable.scale.y=u; load.position.y=-u;
        load.rotation.z=.06*sin(1.87*t+s);
      });
    }
    for(const s of sides){
      const x=s*3.14;
      block(rig,navy,x,.221,-2.9,1.87,.336,4.8);
      for(let i=0;i<25;i++)block(rig,i%2?0x994e2c:0xb7763b,x,.393,-.58-i*.192,1.867,.064,.186);
      for(let i=0;i<6;i++){
        cylinder(rig,ink,x-s*.886,.396,-.646-i*.871,.138,.276);
        cylinder(rig,lamp,x-s*.886,.543,-.646-i*.871,.137,.046,.137,0,0,true);
      }
      crane(s*2.837,-1.923,s);
      for(let j=0;j<8;j++){
        const xx=x+(j%2 ? .373:-.374), yy=.59+Math.floor(j/4)*.353, zz=-3.39-(j%4>1?.53:0);
        block(rig,[0xcfc8a7,0x227999,red,gold][(j+1+s)%4],xx,yy,zz,.727,.336,.477);
        for(let k=-3;k<=3;k++)block(rig,navy,xx+.098*k,yy,zz+.245,.018,.296,.018);
      }
    }
    const tower=joint(rig,-1.25,.041,-3.638); tower.scale.setScalar(.721);
    add(tower,bell,navy,0,.235,0,1.15,.47,1.05);
    cylinder(tower,pearl,0,.704,0,.372,.63);
    for(let i=0;i<2;i++)cylinder(tower,red,0,.572+.272*i,0,.388,.145);
    cylinder(tower,navy,0,1.02,0,.641,.073);
    cylinder(tower,lamp,0,1.175,0,.291,.25,.291,0,0,true);
    add(tower,tip,red,0,1.39,0,.503,.209,.503);
    const beacon=joint(tower,0,1.175,0);
    for(let j=0;j<3;j++)block(beacon,navy,0,0,(j-1)*.15,.333,.223,.043);
    glow(beacon,lamp,0,0,.204,.24,.15,.041);
    shine(beacon,0xffdd75,0,.014,.259,.717);
    for(let j=0;j<5;j++)shine(beacon,lamp,0,-.037*j,.323+j*.075,.49+.1*j);
    ticks.push(t=>{beacon.rotation.y=1.57*t;});
  }
  function base(color){
    block(rig,ink,0,.065,-2.064,8.81,.13,7.08);
    block(rig,brass,0,.146,-2.064,8.79,.037,7.065);
    block(rig,color,0,.185,-2.064,8.76,.044,7.045);
    for(const s of sides)glow(rig,neon,s*4.31,.209,-2.06,.037,.013,6.98);
    glow(rig,neon,0,.212,1.391,8.655,.013,.03);
  }
  function seaport(){
    block(rig,ink,0,.06,-2.08,8.8,.12,7.15);
    block(rig,brass,0,.136,-2.08,8.82,.032,7.17);
    block(rig,navy,0,.143,1.461,8.82,.231,.062);
    // Pier lights and a skyline across the water.
    for(let i=0;i<21;i++){
      const x=(i-10)*.419, h=.42+((i*17+8)%13)*.107;
      const c=[0x23315d,0x263c5c,0x34426b,0x142349][i%4];
      block(rig,c,x,.19+h*.5,-5.293,.413,h,.449);
      block(rig,ink,x,.19+h,-5.293,.426,.038,.466);
      if(i%3===0){
        cylinder(rig,pearl,x,.31+h,-5.293,.019,.239);
        oval(rig,0xff5b41,x,.433+h,-5.293,.045,.045,.045,true);
      }
      for(let j=0;j<h*5;j++){
        const u=.22+j*.19;
        glow(rig,(j+i)%4?lamp:ice,x,u,-5.061,.33,.044,.017);
        block(rig,c,x+.067,u,-5.048,.035,.061,.013);
      }
    }
    harbor();
  }
  function village(){
    base(0x298da5);
    const tile=new T.CylinderGeometry(.5,.5,1,6);
    function plot(x,z,h,c,w){
      add(rig,tile,0x834d38,x,.19+h*.5,z,w,h,w);
      add(rig,tile,0xb77243,x,.16+h,z,w,.052,w);
      add(rig,tile,c,x,.23+h,z,w*.99,.115,w*.99);
    }
    function cottage(x,y,z,scale,paint,roof,rot){
      const p=joint(rig,x,y,z,rot);
      shade(p,0,.013,0,1.247,1.08);
      p.scale.setScalar(scale);
      block(p,paint,0,.29,0,.74,.58,.55);
      block(p,brass,0,.051,0,.795,.102,.594);
      for(const s of sides){
        block(p,roof,s*.217,.719,0,.566,.092,.711,-s*.638);
        block(p,brass,s*.331,.303,.28,.067,.588,.041);
        block(p,ink,s*.213,.319,.293,.147,.17,.038);
        glow(p,lamp,s*.213,.322,.313,.115,.14,.011);
        block(p,brass,s*.213,.322,.322,.012,.15,.012);
      }
      add(p,tip,paint,0,.713,0,.753,.341,.67);
      block(p,brass,0,.58,.277,.754,.058,.038);
      block(p,0x5b3131,0,.189,.295,.192,.38,.046);
      block(p,brass,.243,.796,-.089,.102,.307,.094);
    }
    for(const s of sides){
      plot(2.96*s,-1.92,.241,0x63a24c,3.18);
      plot(s*2.78,.342,.044,0x6fa54a,2.22);
      for(let j=0;j<8;j++){
        const x=s*(1.489+(j%3)*.309), z=.066+(j%2)*.272+j*.092;
        cylinder(rig,j%2?0x38844a:0x4c9352,x,.237,z,.224,.034);
        if(j%2===0)add(rig,gem,0xffb6dc,x,.281,z,.16,.122,.138);
      }
      plot(2.98*s,-3.928,.54,0x86ae43,3.033);
      plot(1.23*s,-2.574,.129,0x9fbf54,2.22);
      plot(1.35*s,-4.21,.296,0xaecd54,2.52);
      cottage(s*1.09,.412,-2.54,.693,pearl,s<0?0xcb5633:0x347879,-s*.28);
      cottage(s*2.075,.573,-4.012,.833,0xffc865,0xb4432f,s*.27);
      cottage(s*3.08,.822,-4.349,.91,pearl,0x276078,-s*.37);
      for(let i=0;i<7;i++){
        const x=s*(2.29+(i*4%7)*.262), z=i%2?-2.78:-1.48, h=.53+.09*(i%4);
        cylinder(rig,brass,x,.61,z,.107,.262);
        shade(rig,x,.535,z,.971,.862);
        for(let j=0;j<=2;j++)add(rig,tip,[0x124532,0x206b4b,0x509442][j],x,.71+(j+.32)*h*.26,z,.548-j*.104,h*.69,.548-j*.104);
      }
      for(let i=0;i<4;i++)for(let j=0;j<6;j++){
        const x=s*(1.47+i*.122), z=-1.845-j*.151;
        block(rig,0xc2943a,x,.56,z,.022,.276,.024,-s*.11);
        add(rig,gem,j%2?0xf1ac35:0xffdf64,x+s*.014,.739,z,.076,.181,.081,-s*.135);
      }
      for(let j=0;j<3;j++){
        const x=s*(.694+j*.43), z=-1.424-.128*j;
        oval(rig,pearl,x,.485,z,.273,.18,.158);
        oval(rig,ink,x-.128,.532,z+.034,.108,.118,.095);
        for(const k of sides)block(rig,ink,x+k*.074,.391,z,.026,.105,.087);
      }
    }
    // Watermill village on elevated hexagonal pasture.
    plot(0,-3.46,.233,0x84b947,1.92);
    const mill=joint(rig,0,.489,-3.43);mill.scale.setScalar(.78);
    add(mill,bell,pearl,0,.324,0,.615,.732,.596);
    add(mill,tip,0xd63d2f,0,.82,0,.624,.33,.607);
    shade(mill,0,.067,0,1.28,1.16);
    cylinder(mill,brass,0,.689,0,.535,.062);
    block(mill,brass,0,.139,.276,.159,.257,.062);
    const rotor=joint(mill,0,.667,.359);
    for(let j=0;j<4;j++){
      const blade=joint(rotor,0,0,0); blade.rotation.z=j*PI/2;
      block(blade,brass,0,.327,0,.039,.64,.031);
      block(blade,0xffd389,.071,.438,0,.122,.413,.024);
      for(let i=0;i<4;i++)block(blade,0xbe6737,.069,.273+i*.112,.012,.15,.017,.021);
    }
    cylinder(rotor,red,0,0,.035,.156,.082,.156,0,PI/2);
    ticks.push(t=>{rotor.rotation.z=t*.67;});
    for(let i=0;i<9;i++)block(rig,i%2?0xebb261:0x96472e,0,.355,-1.505-i*.138,.545,.082,.125);
    for(const s of sides){
      block(rig,rail,s*.254,.521,-2.07,.042,.039,1.296);
      for(let j=0;j<4;j++)block(rig,brass,s*.254,.415,-1.476-j*.406,.046,.269,.048);
      for(let j=0;j<9;j++)glow(rig,0x8ae2e8,s*(.53+(j%3)*.18),.216,-1.22-.079*j,.175,.011,.013);
    }
  }
  function workshop(){
    base(0x28334d);
    const orange=0xff8525;
    for(let j=0;j<15;j++)block(rig,navy,0,.211,-5.18+j*.432,8.631,.012,.026);
    for(const s of sides){
      for(let j=0;j<8;j++){
        block(rig,j%2?gold:ink,s*2.01,.219,-.952+j*.27,.291,.014,.126,0,0,s*.627);
        cylinder(rig,brass,s*1.594,.22,-.951+j*.27,.059,.018);
      }
    }
    for(let j=0;j<25;j++){
      const x=-3.97+j*.331;
      cylinder(rig,0x53617d,x,.408,-2.47,.283,.88,.283,0,PI/2);
      for(const s of sides)block(rig,j%2?gold:ink,x,.442,-2.47+s*.469,.321,.22,.076);
    }
    for(let j=0;j<8;j++){
      const part=joint(rig,0,.538,-2.47);
      const paint=[0x3189ed,red,0x25c595,gold][j%4];
      block(part,paint,0,.116,0,.611,.238,.423);
      for(let k=-1;k<=1;k++)for(const s of sides)cylinder(part,paint,k*.195,.257,s*.102,.123,.068);
      ticks.push(t=>{
        const x=(j+t*.462)%8-4;
        part.position.x=x;
        part.scale.setScalar(Math.min(1,(4-Math.abs(x))*3));
      });
    }
    for(const s of sides){
      const machine=joint(rig,s*2.118,.218,-2.079);
      shade(machine,0,.008,0,1.64,1.37);
      cylinder(machine,ink,0,.149,0,.767,.293);
      cylinder(machine,orange,0,.297,0,.721,.108);
      cylinder(machine,neon,0,.363,0,.651,.043,.651,0,0,true);
      const upper=joint(machine,0,.467,0);
      const lower=joint(upper,0,.728,0);
      const hand=joint(lower,0,.91,0);
      for(const segment of [upper,lower]){
        const l=segment===upper?.728:.91;
        cylinder(segment,ink,0,0,0,.293,.272,.293,0,PI/2);
        cylinder(segment,orange,0,0,.157,.189,.067,.189,0,PI/2);
        cylinder(segment,neon,0,0,.197,.073,.023,.073,0,PI/2,true);
        block(segment,orange,0,l*.5,0,.172,l-.136,.183);
        block(segment,brass,0,l*.41,.092,.091,l*.27,.021);
        for(const k of sides)cylinder(segment,pearl,.132*k,l*.51,0,.039,l*.79);
      }
      cylinder(hand,navy,0,0,0,.226,.201);
      cylinder(hand,neon,0,-.091,0,.187,.035,.187,0,0,true);
      for(const k of sides){
        const grip=joint(hand,.083*k,-.072,0);
        block(grip,orange,0,-.093,0,.043,.194,.094);
        block(grip,ink,-.031*k,-.175,0,.102,.054,.116);
        ticks.push(t=>{grip.rotation.z=k*(.346+.23*sin(2.31*t+s));});
      }
      ticks.push(t=>{
        const a=s*(.15+.29*sin(1.08*t+s)), b=s*(1.79+.293*cos(1.39*t+s));
        upper.rotation.z=a;lower.rotation.z=b-a;hand.rotation.z=-b;
      });
      for(let i=0;i<4;i++){
        const x=s*(.589+i*.958);
        block(rig,ink,x,1.082,-4.639,.687,1.783,.781);
        block(rig,navy,x,1.12,-4.241,.629,1.288,.057);
        for(let j=0;j<6;j++)glow(rig,j%3?ice:orange,x,.742+j*.166,-4.199,.521,.048,.02);
        cylinder(rig,orange,x,2.046,-4.611,.143,.283);
      }
      for(let j=0;j<3;j++)block(rig,rail,s*3.745,.46+j*.47,-1.155,.749,.44,.671);
      glow(rig,neon,s*3.177,.232,-.893,.041,.014,3.827);
    }
    block(rig,ink,0,.467,-3.54,7.617,.49,.485);
    for(let i=-10;i<=10;i++)glow(rig,i%2?neon:gold,i*.346,.544,-3.294,.143,.065,.026);
  }
  function prism(){
    base(0x1c214d);
    const colors=[0x22d493,0xff333c,0xffbe04,0x1a79fb,0xff6e19,0xfff1d7];
    const sculpture=joint(rig,0,.937,-2.569);sculpture.scale.setScalar(.887);
    sculpture.rotation.order='YXZ';sculpture.rotation.x=.271;
    cylinder(rig,ink,0,.251,-2.684,2.3,.09);
    for(let j=0;j<3;j++)hoop(rig,colors[3-j],0,.318+j*.031,-2.684,1.751+j*.29,1.751+j*.29,PI/2,true);
    for(let i=-1;i<=1;i++){
      const slab=joint(sculpture,0,.305*i,0);
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
        const x=.305*j,z=.305*k;
        block(slab,ink,x,0,z,.299,.299,.299);
        const stripe=(n)=>colors[(9+n+i*2+j*3+k)%6];
        if(k)block(slab,stripe(k+1),x,0,z+.15*k,.274,.274,.016);
        if(j)block(slab,stripe(j+2),x+.15*j,0,z,.016,.274,.274);
        if(i)block(slab,stripe(i+3),x,.15*i,z,.274,.016,.274);
      }
      ticks.push(t=>{
        const phase= Math.max(0,t*.53-i-1)/3, u=Math.min(1,(phase%1)*4);
        slab.rotation.y=(Math.floor(phase)+u*u*(3-2*u))*PI/2;
      });
    }
    ticks.push(t=>{sculpture.rotation.y=.5+t*.42;sculpture.position.y=.937+.047*cos(t*2.4);});
    for(const s of sides){
      for(let i=0;i<6;i++){
        const color=colors[i],x=s*(.8+i*.583),z=-3.803+.25*cos(i),h=1+Math.sin(i*1.273)*.66;
        shine(rig,color,x,.611,z+.536,.876);
        block(rig,ink,x,.214+h/2,z,.556,h,.604);
        glow(rig,color,x,.29+h/2,z+.312,.445,h*.84,.021);
        block(rig,pearl,x,.196+h,z,.513,.051,.548);
        const jewel=joint(rig,x,.615+h,z);
        jewel.rotation.z=.77;
        block(jewel,color,0,0,0,.316,.316,.316);
        ticks.push(t=>{jewel.rotation.y=s*t+i;jewel.position.y=.648+h+.101*sin(t*2.14+i);});
      }
      for(let i=0;i<5;i++){
        const node=joint(rig,s*(1.09+.317*i),.777,-1.705-.131*i);
        node.rotation.x=PI/4;
        block(node,colors[i],0,0,0,.222,.222,.222);
        ticks.push(t=>{node.position.y=.824+.242*sin(t*1.94+i);node.rotation.y=t*s+i;});
      }
      for(let i=0;i<5;i++)glow(rig,colors[i],s*(1.63+i*.536),.217,-2.015,.024,.015,6.5);
    }
    for(let i=0;i<2;i++){
      const halo=joint(rig,0,1.032,-2.569);
      hoop(halo,i?mint:0xff6fbd,0,0,0,1.54+i*.191,1.54+i*.191,0,true);
      ticks.push(t=>{halo.rotation.y=.8*cos(t*.676+i*PI);halo.rotation.x=.832+i*.332+.237*sin(t*.778);});
    }
  }
  function stage(){
    const silk=id==='solitaire',web=id==='spider';
    const carpet=silk?0x092b29:web?0x240f39:0x5d132f;
    const curtain=silk?0x124b41:web?0x451878:0x9f1943;
    base(carpet);
    // Scalloped velvet, a hidden orchestra pit and brass room dividers.
    for(let i=-22;i<=22;i++){
      const x=i*.187;
      const color=Math.abs(i)<7?ink:i%2?curtain:carpet;
      const h=2.731+.425*cos(i*.489);
      cylinder(rig,color,x,.194+h*.5,-5.116,.239,h,.238);
      cylinder(rig,gold,x,.286,-5.111,.251,.062,.257);
      if(i%3===0)glow(rig,lamp,x,.326+h*.5,-4.989,.013,h*.806,.016);
    }
    for(let j=0;j<4;j++){
      const w=3.364-j*.277;
      cylinder(rig,ink,0,.229+j*.069,-2.948,w,.097,w*.668);
      cylinder(rig,brass,0,.277+j*.069,-2.948,w,.018,w*.668);
      for(let k=-6;k<=6;k++){
        const theta=k*.207;
        oval(rig,lamp,w*.5*sin(theta),.229+j*.069,-2.948+w*.335*cos(theta),.026,.026,.026,true);
      }
    }
    for(const s of sides){
      // Marquetry repeats along the edge of the carpet.
      for(let i=0;i<10;i++){
        const z=.924-i*.472;
        for(const k of sides){
          block(rig,brass,s*1.825,.212,z,.339,.011,.02,0,0,k*PI/4);
          block(rig,brass,s*2.061,.212,z,.339,.011,.02,0,0,k*PI/4);
        }
        block(rig,gold,s*1.944,.219,z,.069,.012,.069,0,0,PI/4);
      }
      for(let j=0;j<3;j++){
        const x=s*(1.619+j*1.074),z=-3.952+j*.401,h=2.326+j*.363;
        cylinder(rig,ink,x,.214+h*.5,z,.372,h);
        for(let i=0;i<5;i++){
          const a=(i-2)*.544;
          cylinder(rig,brass,x+.181*sin(a),.211+h*.5,z+.184*cos(a),.024,h-.093);
        }
        for(let i=0;i<3;i++)cylinder(rig,gold,x,.303+.123*i,z,.59-.072*i,.077);
        glow(rig,neon,x,1.285,z+.204,.056,1.214,.026);
        oval(rig,neon,x,2.1,z+.135,.193,.242,.193,true);
      }
      for(let i=0;i<2;i++){
        const sofa=joint(rig,s*(2.647+.327*i),0,-2.637+i*2.1,-s*(.754+i*.449));
        shade(sofa,0,.016,0,2.41,1.192);
        cylinder(sofa,ink,0,.316,0,1.631,.19,.734);
        cylinder(sofa,brass,0,.426,0,1.636,.04,.745);
        oval(sofa,curtain,0,.551,0,1.714,.316,.817);
        oval(sofa,curtain,0,.751,-.254,1.667,.867,.419);
        for(let j=-3;j<=3;j++)oval(sofa,gold,j*.167,.907,-.067-.008*j*j,.042);
        for(const k of sides)oval(sofa,curtain,k*.695,.675,0,.309,.309,.812);
      }
      // A lamp, a coupe and a second small rim on each cocktail table.
      for(let j=0;j<2;j++){
        const x=s*(2.166+j*.137), z=-1.693+j*2.206;
        shade(rig,x,.226,z,1.251,.796);
        shine(rig,0xffcb6d,x,1.16,z+.137,.643);
        cylinder(rig,ink,x,.258,z,.571,.091);
        cylinder(rig,brass,x,.489,z,.087,.448);
        cylinder(rig,gold,x,.733,z,.754,.071);
        cylinder(rig,ink,x,.776,z,.712,.027);
        cylinder(rig,brass,x,.949,z,.057,.32);
        add(rig,bell,lamp,x,1.173,z,.292,.221,.307,0,0,0,true);
        cylinder(rig,gold,x,1.054,z,.304,.038);
        oval(rig,gold,x,1.309,z,.058);
        for(const k of sides){
          cylinder(rig,pearl,x+.204*k,.852,z+.084,.014,.128);
          cylinder(rig,pearl,x+.204*k,.799,z+.084,.071,.012);
          add(rig,tip,pearl,x+.204*k,.941,z+.084,.132,.094,.132,PI);
          cylinder(rig,red,x+.204*k,.995,z+.084,.129,.019);
        }
      }
    }
    if(silk)planetarium();
    else if(web)arachnid();
    else midway();
  }
  function planetarium(){
    // Brass sunburst with two moving, inclined planetary rings.
    for(let i=-13;i<=13;i++){
      const a=.105*i, p=joint(rig,0,.473,-3.955);
      p.rotation.z=a;
      block(p,i%2?0xc27935:gold,0,1.024,0,.08,1.978,.121);
      add(p,gem,i%2?pearl:neon,0,2.074,0,.174,.407,.142);
    }
    const dais=joint(rig,0,.472,-2.588);
    cylinder(dais,brass,0,.091,0,1.209,.192);
    cylinder(dais,ink,0,.222,0,.973,.085);
    cylinder(dais,neon,0,.262,0,.87,.031,.876,0,0,true);
    cylinder(dais,gold,0,.427,0,.183,.352);
    oval(dais,0xffbd3f,0,.613,0,.496);
    shine(dais,gold,0,.661,.217,.726);
    for(const s of sides){
      const orbit=joint(dais,0,.614,0);
      orbit.rotation.x=PI*.366;
      orbit.rotation.y=s*.613;
      orbit.rotation.order='YXZ';
      const r=s<0?.783:.545;
      hoop(orbit,s<0?gold:mint,0,0,0,r*2,r*2,0,s>0);
      oval(orbit,s<0?0x1ead95:0xdf6b3d,r,0,0,.222);
      oval(orbit,pearl,-r,0,0,.117);
      hoop(orbit,gold,r,0,0,.335,.335,PI*.251);
      ticks.push(t=>{orbit.rotation.z=s*t*(s<0?.614:.969);});
    }
    for(const s of sides){
      for(let j=0;j<2;j++){
        const x=s*(1.228+.759*j),z=-2.834+j*1.61;
        cylinder(rig,brass,x,.383,z,.48,.365);
        cylinder(rig,gold,x,.588,z,.528,.075);
        for(let i=-3;i<=3;i++){
          const stem=joint(rig,x,.596,z,(i%2)*.56);
          stem.rotation.z=.339*i;
          add(stem,gem,i%2?0x17a16f:0x2a784d,0,.332,0,.137,.765,.109);
          block(stem,brass,0,.312,.044,.011,.616,.018);
        }
      }
    }
  }
  function arachnid(){
    // Each strand converges on the same suspension point. The jewelled
    // body bobs underneath the lamp while the eight legs curl in pairs.
    function point(i,r){return [sin(i*PI/6)*r,1.271+cos(i*PI/6)*r*.671];}
    for(let i=0;i<12;i++){
      const [x,y]=point(i,1.527);
      beam(rig,0xb397ff,0,1.271,x,y,-3.088,.017,.018,true);
      add(rig,gem,ice,x,y,-3.077,.082,.122,.062,0,0,0,true);
      for(const r of [.482,.852,1.222,1.507]){
        const [a,b]=point(i,r),[c,d]=point(i+1,r);
        beam(rig,i%2?neon:0xbeb0ff,a,b,c,d,-3.085,.013,.015,true);
      }
    }
    shade(rig,0,.503,-2.617,1.877,.997);
    const jewel=joint(rig,0,1.041,-2.512);
    oval(jewel,0x211332,0,.149,0,.635,.635,.536);
    oval(jewel,0x311539,0,-.125,.065,.43,.386,.434);
    add(jewel,gem,neon,0,.169,.247,.241,.382,.127,0,0,0,true);
    for(const s of sides){
      for(let j=0;j<3;j++)oval(jewel,ice,s*(.05+j*.043),-.086+.029*j,.262,.047,.047,.036,true);
      for(let j=0;j<4;j++){
        const leg=joint(jewel,s*.153,.045-j*.038,0);
        const x=s*(.441+.082*j), y=.48-.217*j;
        beam(leg,gold,0,0,x,y,0,.055);
        oval(leg,neon,x,y,0,.084,.084,.084,true);
        beam(leg,0xa47cd5,x,y,x+s*.188,y-.404,0,.043);
        ticks.push(t=>{leg.rotation.z=s*(.073*sin(3.31*t+j));});
      }
    }
    ticks.push(t=>{jewel.position.y=1.051+.066*sin(t*1.893); jewel.rotation.y=.17*sin(t*.901);});
    for(const s of sides){
      for(let j=0;j<3;j++){
        const x=s*(1.126+j*.303),h=.741+.131*j,z=-2.119;
        cylinder(rig,brass,x,h*.5+.202,z,.052,h);
        cylinder(rig,gold,x,h+.2,z,.204,.091);
        cylinder(rig,pearl,x,h+.322,z,.088,.161);
        const flame=joint(rig,x,h+.484,z);
        shine(flame,0xff9254,0,0,.017,.391);
        add(flame,gem,0xff9262,0,0,0,.093,.181,.096,0,0,0,true);
        ticks.push(t=>{flame.scale.y=1+.177*sin(16*t+x)+.079*sin(23*t-x);});
      }
    }
  }
  function midway(){
    const redLamp=0xff526d;
    for(let j=0;j<2;j++){
      const y=.817+j*.467;
      cylinder(rig,ink,0,y,-2.716,.771,.185,.771,0,PI/2);
      hoop(rig,gold,0,y,-2.614,.733);
      const chase=joint(rig,0,y,-2.549);
      shine(rig,red,0,y,-2.52,.721);
      hoop(chase,neon,0,0,0,.487,.487,0,true);
      for(let i=0;i<16;i++){
        const theta=i*PI/8;
        oval(chase,i%4?lamp:redLamp,.313*sin(theta),.313*cos(theta),0,.063,.063,.063,true);
      }
      ticks.push(t=>{chase.rotation.z=t*(j?1.41:-1.41);});
    }
    for(const s of sides){
      for(let j=0;j<4;j++){
        const top=joint(rig,s*(.701+j*.231),.728+j*.066,-2.292-j*.179);
        top.rotation.z=-s*(.328+.221*j);
        if(j===0)shade(rig,s*.77,.507,-2.296,.886,.488);
        block(top,gold,0,0,0,.471,.736,.066);
        block(top,pearl,0,0,.041,.422,.681,.024);
        const color=j%2?red:ink;
        for(const k of sides)block(top,color,k*.139,k*.261,.062,.048,.048,.019,PI/4);
        if(j%2)block(top,color,0,0,.062,.169,.169,.024,PI/4);
        else{
          for(const k of sides)oval(top,color,k*.052,.022,.068,.137,.128,.024);
          oval(top,color,0,-.052,.068,.143,.126,.025);
          block(top,color,0,.101,.064,.04,.085,.024);
        }
        ticks.push(t=>{top.position.y=.823+j*.066+.082*sin(t*1.946+j*.931);});
      }
      for(let i=0;i<6;i++){
        const light=joint(rig,s*(.185+i*.273),.232,-3.639);
        cylinder(light,i%2?ice:redLamp,0,.89,0,.122,1.74,.129,0,0,true);
        ticks.push(t=>{light.scale.y=.623+.351*sin(t*3.03+i*.958);});
      }
    }
  }

  // Frame square playfields with physical trims. All tabletop details are
  // outside the pickable play area and entirely independent of game state.
  function trimTable(){
    const paints=[0xd93a39,0x387ddf,0xffb828,0x17bb8f,0xef792f,pearl];
    for(const side of sides){
      const x=side*.954;
      block(rig,brass,side*.811,.77,0,.009,.01,1.43);
      if(id==='sea-battle'){
        for(let j=0;j<9;j++)block(rig,j%2?0x995737:0xaa6642,x,.771,-.64+j*.16,.315,.012,.15);
        for(const z of [-.474,.474]){
          shade(rig,x,.781,z,.349,.376);
          cylinder(rig,brass,x,.798,z,.266,.041);
          cylinder(rig,ink,x,.819,z,.24,.009);
          for(let j=0;j<12;j++){
            const a=j*PI/6;
            block(rig,lamp,x+.101*sin(a),.826,z+.101*cos(a),.008,.004,j%3?.012:.032,0,a);
          }
          const dial=joint(rig,x,.838,z,side*.26);
          block(dial,red,0,0,-.043,.022,.013,.091);
          block(dial,pearl,0,0,.043,.022,.013,.091);
          cylinder(dial,gold,0,.009,0,.04,.012);
          ticks.push(t=>{dial.rotation.y=.46*side+.14*sin(.83*t+z);});
        }
        for(let j=-1;j<=1;j++){
          const z=j*.188;
          block(rig,navy,x,.792,z,.263,.039,.139);
          block(rig,j?pearl:red,x,.822,z,.205,.036,.101);
          block(rig,j?red:pearl,x,.848,z,.129,.017,.061);
          for(const s of sides)block(rig,gold,x+s*.066,.849,z,.016,.013,.127);
        }
      }else if(id==='catan'){
        for(let j=-2;j<=2;j++){
          const z=.273*j;
          shade(rig,x,.771,z,.317,.292);
          cylinder(rig,brass,x,.789,z,.212,.038);
          cylinder(rig,0xd5af65,x,.815,z,.186,.017);
          if(j%2){
            block(rig,pearl,x,.866,z,.115,.089,.093);
            for(const s of sides)block(rig,side>0?red:navy,x+s*.035,.93,z,.098,.022,.119,-s*.596);
            block(rig,brass,x,.853,z+.047,.032,.056,.012);
          }else{
            for(const s of sides)add(rig,tip,s>0?0x2a8a51:0x145337,x+.034*s,.89,z,.091,s>0?.145:.179,.102);
          }
        }
      }else{
        for(let j=0;j<6;j++){
          const z=-.579+.229*j,color=paints[side===1?j:5-j];
          shade(rig,x,.768,z,.326,.268);
          block(rig,ink,x,.786,z,.246,.027,.205);
          if(id==='brick-bench'){
            block(rig,color,x,.83,z,.194,.072,.127);
            for(let k=-1;k<=1;k++)for(const s of sides)cylinder(rig,color,x+k*.061,.876,z+s*.032,.043,.022);
          }else{
            for(const s of sides)for(const k of sides)
              block(rig,color,x+s*.046,.836,z+k*.046,.085,.089,.085);
          }
        }
      }
    }
  }
  table();
  if(!['solitaire','spider','crazy-8'].includes(id))trimTable();
  if(id==='sea-battle')seaport();
  if(id==='catan')village();
  if(id==='brick-bench')workshop();
  if(id==='rubiks-cube')prism();
  if(id==='solitaire'||id==='spider'||id==='crazy-8')stage();
  for(const side of sides)host(side);
  rig.updateMatrixWorld();
  const moving=[];
  for(const {shape,material,items} of batches.values()){
    const mesh=new T.InstancedMesh(shape,material,items.length);
    mesh.name=id+' venue';
    const dynamic=[];
    for(let i=0;i<items.length;i++){
      const {parent,c,m}=items[i];
      mesh.setColorAt(i,tint.setHex(c));
      mesh.setMatrixAt(i,matrix.multiplyMatrices(parent.matrixWorld,m));
      if(parent!==rig)dynamic.push({index:i,world:parent.matrixWorld,m});
    }
    if(dynamic.length){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Conservative bounds include the whole sweep of the working cranes.
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,-2),6.27);
      moving.push({dynamic,mesh});
    }
    group.add(mesh);
  }
  function tick(t){
    for(let i=0;i<ticks.length;i++)ticks[i](t);
    rig.updateMatrixWorld();
    for(let i=0;i<moving.length;i++){
      const {dynamic,mesh}=moving[i];
      for(let j=0;j<dynamic.length;j++){
        const p=dynamic[j];
        mesh.setMatrixAt(p.index,matrix.multiplyMatrices(p.world,p.m));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);
  return tick;
}
