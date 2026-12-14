import * as T from 'three';

const {PI,sin,cos}=Math, tau=PI*2;
const dark=0x10172a,black=0x070c19,alloy=0x526581,gold=0xd69b57,
      amber=0xffbf63,pearl=0xffefd0,ice=0x6effdb,pink=0xff4c86;
const sides=[-1,1];

// All equipment is modelled in metres. Local +Z is the operator's side of a desk.
export function crew(group,id,{width,depth,height},block){
  const studio=id==='marketing',tint=studio?pink:ice,edge=studio?amber:0x49bfee,
    lining=studio?0x4e1b39:0x103849,trim=studio?gold:0x61a3b1;
  const half=width/2,back=-depth,mid=back/2;
  const shell=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial({toneMapped:false});
  const batches=[],animation=[],contacts=[];
  const tmp=new T.Object3D(),local=new T.Matrix4(),matrix=new T.Matrix4(),colour=new T.Color();
  const batch=(geometry,material=shell)=>{
    const parts=[];
    batches.push({geometry,material,parts});
    return (x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>{
      tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);
      tmp.updateMatrix();parts.push([new T.Matrix4().multiplyMatrices(local,tmp.matrix),c,drive]);
    };
  };
  const cube=new T.BoxGeometry(),tubing=new T.CylinderGeometry(1,1,1,12);
  const box=batch(cube),led=batch(cube,lit),tube=batch(tubing),bulb=batch(tubing,lit),
    globe=batch(new T.SphereGeometry(1,8,6)),ring=batch(new T.TorusGeometry(1,.012,5,44),lit);
  function at(x,z,yaw,draw){
    const parent=local.clone();
    matrix.makeRotationY(yaw).setPosition(x,0,z);local.multiply(matrix);
    draw();local.copy(parent);
  }
  function obstacle(x,z,w,d,angle=0){
    const a=Math.abs(cos(angle)),b=Math.abs(sin(angle));
    block(x,z,w*a+d*b,w*b+d*a);
    contacts.push([x,z,w,d,angle]);
  }
  // An animated joint keeps a local pivot, even for a head on an angled console.
  // Each original instance batch still uses a single draw.
  let drive=null;
  function act(update,build){
    const base=local.clone(),transform=new T.Matrix4();
    drive=transform;local.identity();build();local.copy(base);drive=null;
    const node=new T.Object3D();
    animation.push(t=>{update(node,t);node.updateMatrix();transform.multiplyMatrices(base,node.matrix);});
  }
  function roadCase(x,z,a,high){
    obstacle(x,z,1.23,.858,a);
    at(x,z,a,()=>{
      for(const d of sides)for(const s of sides)globe(d*.473,.091,s*.284,.069,.093,.084,black);
      for(let j=0;j<(high?2:1);j++){
        const h=.439+.604*j;
        box(0,h,0,1.18,.597,.831,j?dark:lining);
        for(const s of sides){
          box(0,h+s*.249,0,1.22,.061,.847,trim);
          box(s*.536,h,0,.033,.598,.856,alloy);
          box(s*.363,h+.076,.427,.131,.165,.022,black);
          box(s*.363,h+.092,.444,.068,.088,.016,trim);
        }
        box(0,h,.42,.339,.097,.033,black);
        led(0,h-.177,.42,.251,.028,.023,j?tint:edge);
      }
      const h=high?1.381:.779;
      for(let j=0;j<5;j++)box(0,h+j*.017,0,.461,.017,.417,j%2?pearl:alloy,0,.18*sin(j+x));
      tube(.416,h+.108,.136,.086,.24,.086,pearl);tube(.416,h+.224,.136,.089,.027,.089,lining);
    });
  }
  function assistant(x,z,a,n){
    obstacle(x,z,.751,.861,a);
    operator(x,z,a,n);
    at(x,z,a,()=>{
      box(0,1.036,.375,.451,.026,.276,black,.245);
      led(0,1.057,.375,.398,.016,.219,tint,.245);
    });
  }
  function workbay(s){
    const x=(s<0?3.231:3.574)*s,z=s<0?-9.36:-10.376;
    obstacle(x,z,1.913,1.328);
    at(x,z,-s*.124,()=>{
      box(0,.533,0,1.527,1.036,.841,lining);
      box(0,1.034,0,1.737,.104,1.059,alloy);
      for(let j=-3;j<=3;j++){
        box(j*.181,.663,.429,.097,.613,.037,dark);
        led(j*.181,.513,.452,.052,.259+.184*sin(j),.014,j%3?edge:tint);
      }
      for(const a of sides){
        tube(a*.701,1.56,-.236,.047,1.101,.047,trim);
        led(a*.701,2.117,-.236,.108,.143,.113,tint);
      }
      box(0,1.596,-.221,1.374,.839,.086,black);
      led(0,1.596,-.174,1.23,.759,.029,0x0f3859);
      for(let j=-7;j<=7;j++){
        const dy=.224*sin(j*.539+s);
        led(j*.071,1.596+dy,-.151,.068,.041,.017,j%2?edge:amber);
      }
      act((o,t)=>{o.position.x=.544*sin(t*2.081+s);},()=>{
        led(0,1.596,-.124,.017,.653,.017,tint);
      });
      for(let j=0;j<9;j++)box((j-4)*.153,1.101,.283,.116,.047,.172,j%3?dark:pearl);
    });
    assistant(x-s*.177,z+.901,PI+s*.121,s+2);
  }
  function production(){
    // A suspended rail camera traverses the mixing room between takes.
    const z=-7.283;
    for(const s of sides){
      box(0,4.388,z+s*.202,13.28,.105,.12,trim);
      for(const u of [-5.18,0,5.18])tube(u,6.142,z+s*.202,.044,3.503,.044,black);
      roadCase(2.583*s,s<0?-6.965:-6.375,s*.16,s<0);
      roadCase(5.53*s,-13.825,-s*.18,s>0);
      roadCase(s*8.878,-4.374,s*.31,s>0);
      assistant(2.374*s,s<0?-8.413:-7.712,-s*1.227,3+s);
      assistant(4.233*s,-13.781,s*.804+PI,s+4);
      // Cables fan out between mixer and camera dolly, flush with the floor.
      for(let k=0;k<3;k++){
        const start=3.629+.136*k;
        for(let j=0;j<26;j++){
          const f=i=>start+.289*sin(i*.394+k*.3)+.153*sin(i*.638);
          const dx=f(j+1)-f(j);
          box(s*(f(j)+dx/2),.019,-4-(j+.5)*.239,.031,.025,Math.hypot(dx,.239)+.013,k===1?gold:black,0,-s*Math.atan2(dx,.239));
        }
      }
      // The lights sweep the performers without changing the room's real lighting.
      for(let j=0;j<2;j++){
        const u=s*(1.47+3.79*j);
        tube(u,5.591,-14.763,.036,4.68,.036,black);
        act((o,t)=>{
          o.position.set(u,3.288,-14.763);
          o.rotation.set(-.603,-s*.137+.456*sin(1.58*t+j*2+s),0,'YXZ');
        },()=>{
          tube(0,0,0,.221,.637,.221,black,PI/2);
          bulb(0,0,-.327,.197,.039,.197,j?amber:pink,PI/2);
        });
      }
    }
    act((o,t)=>{
      o.position.set(4.82*sin(t*.534),3.69,z);
      o.rotation.y=.407*sin(t*.534);
    },()=>{
      box(0,.633,0,.639,.183,.587,alloy);
      tube(0,.412,0,.076,.346,.076,gold);
      box(0,.003,0,.629,.513,.728,black);
      led(0,0,.376,.493,.311,.016,0x8e255a);
      led(0,0,.389,.321,.029,.016,amber);
      bulb(.19,.32,0,.046,.125,.046,pink);
      tube(0,-.034,-.418,.192,.294,.192,dark,PI/2);
    });
  }
  function dispatch(){
    for(const s of sides){
      workbay(s);
      roadCase(s*2.703,-6.281,s*.24,s>0);
      roadCase(s*8.292,s>0?-5.329:-4.571,s*.362,s<0);
      assistant(s*2.56,s<0?-12.869:-13.475,-s*.771,s+4);
      desk(s*4.96,-19.937,-s*.254,s>0?4:3);
      // Suspended vertical plotters follow the outbound flights.
      const u=s*3.854,v=-7.513;
      for(const a of sides)tube(u+a*1.244,6.216,v,.038,5.568,.038,alloy);
      box(u,3.968,v,2.712,1.261,.111,black);
      for(const a of sides)led(u,3.968+a*.531,v,2.58,.036,.158,tint);
      for(let j=-2;j<=2;j++){
        const y=3.968+j*.169;
        led(u,y,v+.082,2.31,.023,.019,0x165383);
        act((o,t)=>{o.position.x=.97*sin(t*(.71+j*.102)+j+s);},()=>{
          led(u,y,v+.092,.166,.072,.029,j%2?amber:ice,0,0,.193*j);
        });
      }
    }
  }

  // The deck lighting, backdrop and instrument maps are baked once per room.
  function paint(w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map,toneMapped:false});
  }
  function panel(mat,x,y,z,w,h,pitch=0,yaw=0){
    const surface=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    surface.rotation.set(pitch,yaw,0,'YXZ');surface.position.set(x,y,z);group.add(surface);
    return surface;
  }
  function halo(g,x,y,r,c){
    const glow=g.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,c);glow.addColorStop(1,'#00000000');g.fillStyle=glow;
    g.fillRect(x-r,y-r,r*2,r*2);
  }
  function arc(g,x,y,r,c,line=1,a=0,b=tau){
    g.strokeStyle=c;g.lineWidth=line;g.beginPath();g.arc(x,y,r,a,b);g.stroke();
  }
  let seed=21;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function deck(g,w,h){
    g.scale(w/width,h/depth);g.translate(half,depth);
    g.fillStyle=studio?'#31182a':'#112338';g.fillRect(-half,back,width,depth);
    for(let i=-half;i<half;i++)for(let j=back;j<0;j++){
      g.fillStyle=rand()>.5?'#a9ceff09':'#08061b0e';g.fillRect(i,j,1,1);
      g.strokeStyle='#080a2099';g.lineWidth=.018;g.strokeRect(i,j,1,1);
      g.fillStyle='#b0ceee3a';g.fillRect(i+.06,j+.06,.035,.035);
    }
    const hue=studio?'#fe4066':'#47e5dd',spot=studio?'#ffb86b':'#75cffe';
    const focus=studio?back+3:back+7;
    for(const side of sides){
      for(let z=-2;z>back;z-=4){
        halo(g,side*6,z,4.5,hue+'44');halo(g,side*1.9,z,3,spot+'20');
      }
      g.fillStyle=hue+'99';g.fillRect(side*1.65,back,.04,depth);
      for(let i=0;i<depth;i++){
        g.fillStyle=spot+'ab';g.fillRect(side*1.81-.03,-i-.43,.06,i%3?.16:.42);
      }
    }
    halo(g,0,focus,6.4,hue+'72');
    for(const r of [1.65,2.15,3.4,3.54,4.35])arc(g,0,focus,r,hue+'84',.035);
    for(let i=0;i<72;i++){
      const a=i*tau/72;
      arc(g,0,focus,3.24,i%3?hue:spot,i%3?.047:.19,a,a+.016);
    }
    for(const [x,z,w,d,angle] of contacts){
      g.save();g.translate(x,z);g.rotate(-angle);g.scale(w*.65,d*.65);
      halo(g,0,0,1.4,'#020311ff');g.restore();
    }
  }
  // Crew in work uniforms with ear defenders, headsets and articulated arms.
  function operator(x,z,yaw,index,host=false){
    const presenter=host&&index!==2;
    const skin=[0xa96245,0xf0b583,0x7e402b,0xda8c63][index%4],suit=host?0xb42650:studio?0x4d345e:0x165576;
    at(x,z,yaw,()=>{
      for(const s of sides){
        box(s*.107,.056,0,.137,.11,.27,black);
        tube(s*.107,.48,-.04,.084,.83,.096,dark);
        tube(s*.219,1.19,0,.076,.34,.076,suit,-.31);
        if(presenter){
          tube(s*.204,.915,.12,.058,.287,.058,suit,-.43);
          globe(s*.19,.767,.187,.062,.079,.066,skin);
        }else{
          tube(s*.212,1.04,.204,.059,.33,.059,suit,1.39);
          globe(s*.21,1.01,.385,.061,.053,.084,skin);
        }
        box(s*.221,1.25,.018,.15,.038,.163,trim,.28);
      }
      tube(0,.852,-.02,.185,.16,.143,black);tube(0,1.115,-.02,.204,.478,.139,suit);
      globe(0,1.304,-.02,.231,.09,.137,suit);
      led(-.084,1.244,.112,.069,.022,.01,tint);
      tube(0,1.417,-.026,.086,.12,.087,skin);
      const phase=index*1.618+x+z;
      act((node,t)=>{
        node.rotation.y=.269*sin(t*(.734+index*.08)+phase)+.081*sin(2.055*t+index);
      },()=>{
        for(const s of sides){
          globe(s*.146,1.566,-.02,.049,.09,.083,black);
          led(s*.195,1.57,-.023,.008,.05,.056,tint);
        }
        globe(0,1.56,-.014,.135,.17,.142,skin);
        const hair=index%2?0x372030:0x1c1627;
        globe(0,1.656,-.04,.151,.11,.159,hair);
        if(index%3===1)globe(0,1.66,-.174,.094,.107,.104,hair);
        box(0,1.736,-.014,.284,.034,.069,black);
        for(const s of sides){
          box(s*.055,1.556,.117,.035,.015,.012,pearl);
          box(s*.055,1.556,.124,.015,.016,.012,black);
          box(s*.142,1.675,-.014,.028,.13,.061,black);
        }
        globe(0,1.521,.123,.021,.028,.024,skin);
        box(0,1.483,.109,.043,.01,.014,0x612e30);
        tube(.135,1.521,.115,.008,.18,.008,black,-1.27);
        box(.089,1.484,.2,.104,.024,.02,dark);
      });
    });
  }
  function desk(x,z,angle,i){
    const occupied=i%3!==2;
    at(x,z,angle,()=>{
      box(0,.925,0,3.53,.145,1.04,trim);
      box(0,.945,0,3.57,.078,1.08,dark);
      led(0,.887,.5,3.23,.017,.04,tint);
      for(const s of sides){
        box(s*1.26,.463,0,.65,.86,.73,lining);
        box(s*1.26,.063,0,.8,.11,.91,black);
        for(let j=0;j<4;j++)box(s*1.26,.35+j*.11,.37,.49,.047,.015,dark);
        led(s*1.26,.717,.393,.435,.021,.017,edge);
      }
      for(let j=0;j<3;j++){
        const u=(j-1)*1.08;
        box(u,1.186,-.361,.13,.412,.09,dark);
        box(u,1.55,-.32,1.043,.652,.106,black,-.14);
        led(u,1.555,-.26,.958,.545,.008,studio?0x47132e:0x0d334d,-.14);
        for(let k=0;k<14;k++){
          const h=.06+rand()*.285;
          if(studio){
            led(u-.405+k*.062,1.55-(j===1?h/2:0),-.245+(j===1?h*.07:0),
              .035,h,.009,k%4?tint:edge,-.14);
          }else if(j===1){
            const dy=.148*sin(k*.41+i);
            led(u-.405+k*.062,1.527+dy,-.245-dy*.14,.059,.016,.014,k%3?edge:amber,-.14);
          }else if(k<7){
            const dy=.135-k*.055;
            led(u-.381+h,1.55+dy,-.245-dy*.14,h*2,.018,.014,k%3?tint:edge,-.14);
          }
        }
        led(u,1.766,-.273,.84,.02,.012,pearl,-.14);
        box(u,1.015,.18,.968,.04,.46,black);
        for(let k=0;k<9;k++){
          const v=u-.406+k*.101;
          if(studio){
            box(v,1.041,.16,.022,.01,.29,alloy);box(v,1.058,.07+rand()*.21,.069,.03,.06,pearl);
          }else box(v,1.043,.17,.081,.024,.165,alloy);
          led(v,1.045,.349,.072,.017,.044,k%3?tint:amber);
        }
      }
      const end=i%2?-1:1;
      if(i%3){
        tube(end*1.661,1.12,.242,.078,.225,.078,pearl);
        tube(end*1.661,1.239,.242,.084,.021,.084,lining);
        for(let j=0;j<3;j++){
          box(end*1.673,1.007+.018*j,-.311,.183,.016,.313,j===1?trim:pearl,0,j*.102);
        }
      }
      if(occupied)operator(i%2?.63:-.63,.85,PI,i);
    });
    const offset=occupied?.236:0;
    obstacle(x+sin(angle)*offset,z+cos(angle)*offset,3.57,occupied?1.59:1.09,angle);
  }

  // Rear screen wraps the stage or charts a deep-space flight corridor.
  function screen(g,w,h){
    const bg=g.createLinearGradient(0,0,0,h);
    const palette=studio?['#361231','#a72752','#ffa058']:['#050819','#12345f','#0a6177'];
    palette.forEach((c,i)=>bg.addColorStop(i*.5,c));
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    for(let i=0;i<580;i++){
      const x=rand()*w,y=rand()*h,r=.35+rand()**6*1.9;
      g.fillStyle=i%3?'#ffffffba':'#ffe0aaba';g.fillRect(x,y,r,r);
      if(r>1.8)halo(g,x,y,r*6,'#ffefc488');
    }
    if(studio){
      halo(g,w/2,245,370,'#ffbb4599');
      g.save();g.beginPath();g.arc(w/2,236,181,0,tau);g.clip();
      g.fillStyle='#fff9d3';g.fillRect(0,0,w,194);
      for(let y=194;y<h;y+=16)g.fillRect(0,y,w,14-(y-194)*.05);g.restore();
      for(let i=0;i<2;i++){
        g.fillStyle=i?'#301032':'#7c174b';
        for(let x=0;x<w;x+=16){
          const y=290+71*i-65*cos(tau*x/w)-rand()*78;
          g.fillRect(x,y,16,h);g.fillRect(x+7,y-25,1,32);
        }
      }
    }else{
      for(let x=0;x<w;x+=32){g.fillStyle='#82fff627';g.fillRect(x,0,1,h);}
      for(let y=0;y<h;y+=32)g.fillRect(0,y,w,1);
      for(const s of sides){
        const x=512+s*325,y=248;
        halo(g,x,y,178,'#6bffe968');
        for(let i=1;i<6;i++)arc(g,x,y,34*i,'#68edeaba',1);
        for(let i=0;i<66;i++)arc(g,x,y,187,'#f8edbf',i%6?5:15,i*tau/66,i*tau/66+.009);
        for(let i=0;i<12;i++){
          const a=rand()*tau,r=rand()*158;
          arc(g,x+r*cos(a),y+r*sin(a),rand()*5+2,i%2?'#ffc875':'#c6fff6',4);
        }
      }
    }
  }
  box(0,height+.1,mid,width,.2,depth,black);
  box(0,height/2,back-.1,width,height,.2,lining);
  box(0,4.12,back+.045,14.8,6.8,.09,dark);
  panel(paint(1024,512,screen),0,4.12,back+.104,14.42,6.4);
  for(const s of sides){
    box(0,4.12+s*3.27,back+.119,14.5,.058,.05,trim);
    box(s*(half+.1),height/2,mid,.2,height,depth,lining);
    box(s*(half-.09),.21,mid,.18,.42,depth,black);
    led(s*(half-.195),.39,mid,.025,.03,depth,edge);
    for(let i=0;i<9;i++){
      const x=s*(7.57+i*(half-7.58)/9);
      box(x,height/2,back+.062,.278,height,.128,i%2?lining:trim);
      led(x,3.83,back+.14,.072,2.6+sin(i*.82)*2,.023,i%2?tint:edge);
    }
    for(let j=1;j<depth;j++){
      box(s*(half-.056),height/2,-j,.13,height,.113,studio?gold:alloy);
      if(j%3===1)led(s*(half-.127),height*.5,-j,.027,height*.72,.051,tint);
    }
    for(let j=0;j<6;j++){
      const z=-(j+.5)*depth/6;
      // Laminated roof ribs over the instrument bays.
      box(s*(half-1.51),height-1.375,z,.47,4.18,.43,trim,0,0,-s*.78);
      box(s*(half-1.67),height-1.541,z,.091,3.96,.46,lining,0,0,-s*.78);
      box(s*half*.47,height-.36,z,half*.94,.54,.39,studio?0x863949:alloy);
      led(s*half*.47,height-.649,z,half*.88,.038,.14,pearl);
      if(studio){
        for(let k=0;k<7;k++){
          const h=.75+.39*cos((k+j)*.7),x=s*(1.03+k*1.13);
          box(x,height-h/2,z-.8,.23,h,1.2,k%2?0x8b2855:0x5a2646);
          led(x,height-h-.018,z-.8,.054,.023,1.15,k%2?tint:edge);
        }
      }else{
        box(s*half*.53,height-.71,z-.83,.23,.342,depth/6,lining);
        led(s*half*.53,height-.884,z-.83,.077,.022,depth/6,tint);
      }
    }
  }
  if(studio){broadcast();production();}
  else{command();dispatch();}
  panel(paint(1024,1024,deck),0,0,mid,width,depth,-PI/2);
  for(const {geometry,material,parts} of batches){
    if(!parts.length)continue;
    const mesh=new T.InstancedMesh(geometry,material,parts.length);
    const moving=[];
    parts.forEach(([m,c,joint],i)=>{
      mesh.setMatrixAt(i,m);mesh.setColorAt(i,colour.setHex(c));
      if(joint)moving.push({m,joint,i});
    });
    if(moving.length){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,height/2,mid),Math.hypot(half,height/2,mid));
      animation.push(()=>{
        for(const {m,joint,i} of moving)mesh.setMatrixAt(i,matrix.multiplyMatrices(joint,m));
        mesh.instanceMatrix.needsUpdate=true;
      });
    }
    group.add(mesh);
  }
  function tick(t){for(const update of animation)update(t);}
  tick(0);return tick;

  function command(){
    const z=back+7,y=4.83;
    for(const s of sides){
      desk(s*3.908,-3.789+s*.278,s*.346,s===1?1:0);
      desk(s*6.82,-9.66,s*.75,s===1?3:2);
      desk(s*7.34,-15.6,s*1.43,s===1?4:5);
      // Remote pilot plinths project the station's six-part layout and its approach paths.
      const x=s*3.611;
      at(x,z,0,()=>{
        tube(0,.075,0,.87,.15,.87,black);
        tube(0,.49,0,.56,.89,.56,lining);
        tube(0,.92,0,.868,.148,.868,alloy);
        bulb(0,1.005,0,.831,.036,.831,s===1?edge:ice);
        tube(0,1.033,0,.805,.028,.805,dark);
        for(let i=0;i<6;i++){
          const a=tau*i/6,u=cos(a)*.473,v=sin(a)*.473,h=.13+.19*(i%3);
          bulb(u,1.056+h/2,v,.061,h,.061,i===2?amber:edge);
          ring(u,1.071,v,.143,.143,.143,tint,PI/2);
          led(u/2,1.062,v/2,.399,.012,.014,tint,0,-a);
        }
        bulb(0,1.223,0,.083,.34,.083,amber);
        ring(0,1.23,0,.677,.677,.677,ice,PI/2);
      });
      obstacle(x,z,1.74,1.74);
      operator(x,z+1.218,PI,s===1?3:0);
      obstacle(x,z+1.218,.67,.54);
      for(let i=0;i<4;i++){
        const u=s*(half-.77),v=-4.25-i*4.8;
        box(u,1.96,v,1.25,3.92,2.66,black);
        obstacle(u,v,1.25,2.66);
        for(let k=0;k<12;k++){
          const h=.275+k*.291;
          box(u,h,v,1.32,.232,2.5,alloy);
          led(u-s*.668,h,v+.41,.023,.059,1.59,k%5?tint:edge);
          led(u-s*.668,h,v-.932,.023,.092,.29,k%3?edge:amber);
        }
      }
    }
    // The projector is suspended. Its lowest orbit clears the walkway by 2.4 m.
    const rig=new T.Group();rig.position.set(0,y,z);group.add(rig);
    const map=paint(1024,512,(g,w,h)=>{
      g.fillStyle='#0b426c';g.fillRect(0,0,w,h);
      for(let i=0;i<204;i++)for(let j=0;j<100;j++){
        const a=i*tau/204,b=j*PI/100;
        const k=sin(3*a+b)+cos(7*b+sin(a*2))+sin(5*a-5*b)+sin(14*b+3*a)*.45+rand()*.69;
        if(k<.76)continue;
        g.fillStyle=k<1.1?'#9bffda':k>1.9?'#22abcd':'#53dad6';g.fillRect(i*5,j*5,4,4);
      }
      for(let i=0;i<=24;i++){
        g.fillStyle='#affeff6b';g.fillRect(i*w/24,0,2,h);g.fillRect(0,i*h/12,w,2);
      }
      for(let j=0;j<9;j++){
        const x=rand()*w,v=rand()*h*.68+h*.15;
        halo(g,x,v,44,'#ffe75ac7');arc(g,x,v,10,'#fffab8',3);
      }
    });
    const world=new T.Mesh(new T.SphereGeometry(1.89,48,28),map);
    world.rotation.z=-.26;rig.add(world);
    for(let i=0;i<3;i++){
      const r=2.27+i*.42;
      const orbit=new T.Mesh(new T.TorusGeometry(r,.019,6,84),new T.MeshBasicMaterial({color:[ice,edge,amber][i]}));
      orbit.rotation.set(PI*.5+(i-1)*.52,0,.2*i);rig.add(orbit);
      const moon=new T.Mesh(new T.SphereGeometry(.083+i*.045,10,7),new T.MeshBasicMaterial({color:pearl}));
      moon.position.x=r;orbit.add(moon);
      animation.push(t=>{orbit.rotation.z=t*(.63-i*.11)+i*3;});
      ring(0,7.88+i*.25,z,r,r,r,i%2?edge:tint,PI/2);
    }
    tube(0,8.62,z,2.042,.54,2.042,dark);bulb(0,8.33,z,1.76,.074,1.76,tint);
    for(let i=0;i<14;i++){
      const a=i*tau/14;
      led(cos(a)*1.45,7.36,z+sin(a)*1.45,.022,1.86,.022,i%2?edge:tint);
    }
    animation.push(t=>{rig.position.y=y+.105*sin(t*.66);world.rotation.y=t*.178;});
  }

  function broadcast(){
    const pane=batch(cube,new T.MeshBasicMaterial({transparent:true,opacity:.15,depthWrite:false}));
    const live=paint(512,128,(g,w,h)=>{
      g.fillStyle='#b61746';g.fillRect(0,0,w,h);
      g.strokeStyle='#ff9a85';g.lineWidth=6;g.strokeRect(5,5,w-10,h-10);
      g.font='bold 94px sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.fillStyle='#fff7e2';g.fillText('ON AIR',w/2,h*.53);
    });
    function mic(x,z){
      tube(x,.78,z,.022,1.56,.022,gold);tube(x,.041,z,.17,.08,.17,dark);
      tube(x,1.568,z,.07,.146,.07,black);
      globe(x,1.648,z,.087,.082,.087,alloy);
      bulb(x,1.509,z,.074,.021,.074,pink);
    }
    for(const s of sides){
      desk(s*3.881,-3.87-s*.352,s*.212,s===1?3:1);
      // Enter each sound booth from backstage. The engineer and singer can see each other.
      const wall=s*7.17,z=-10.49;
      box(wall,3.88,z,.218,.5,6.12,gold);box(wall,.416,z,.218,.832,6.12,lining);
      pane(wall,2.247,z,.072,2.842,6.08,0x69d7ff);
      obstacle(wall,z,.238,6.12);
      for(let j=-1;j<=1;j++)box(wall,2.035,z+3*j,.24,4.07,.116,black);
      for(const y of [.83,3.61])led(wall-s*.127,y,z,.043,.041,6.12,tint);
      const bx=s*9.08;
      box(bx,2.07,z+3,3.82,4.14,.208,lining);obstacle(bx,z+3,3.82,.208);
      box(bx,4.17,z,3.82,.18,6.23,lining);
      led(bx,4.065,z,2.42,.025,.19,pearl);
      panel(live,bx,2.65,z+3.118,2.03,.515);
      for(let j=0;j<13;j++){
        const d=.125+.125*sin(j*.86);
        box(bx-1.685+.28*j,1.3,z+3.15,.154,.8+2*d,.198,j%2?gold:0x9b4161);
      }
      mic(s*8.78,z);
      operator(s*9.22,z,-s*PI/2,s===1?0:3,true);
      obstacle(s*9,z,.932,.59);
      // Tripod-mounted studio cameras on wheeled dollies with a monitor and tally lamp.
      const cx=s*3.526,cz=-10.82+s*.257;
      at(cx,cz,s*.49,()=>{
        for(let i=0;i<3;i++)at(0,0,i*tau/3,()=>{
          tube(0,.763,.301,.046,1.324,.046,trim,-.387);
          tube(0,.14,.61,.041,1.19,.041,black,PI/2);
          tube(0,.108,.605,.103,.104,.103,black,0,0,PI/2);
        });
        tube(0,1.365,0,.143,.194,.143,dark);
        // Each camera cuts between the hosts on its own timing.
        act((o,t)=>{o.rotation.y=.157*sin(t*(s===1?.71:1.258)+s);},()=>{
          box(0,1.606,0,.54,.42,.812,alloy);
          box(0,1.604,-.417,.431,.401,.23,dark);
          tube(0,1.604,-.665,.186,.376,.186,black,PI/2);
          bulb(0,1.604,-.855,.149,.012,.149,edge,PI/2);
          bulb(0,1.604,-.862,.117,.008,.117,0x391b3a,PI/2);
          box(0,1.678,.432,.462,.29,.102,dark);
          led(0,1.678,.49,.387,.212,.012,0x97375b);
          led(0,1.663,.501,.349,.027,.009,amber);
          bulb(0,1.861,0,.053,.069,.053,pink);
        });
        for(const a of sides){
          tube(a*.217,1.262,.481,.031,.548,.031,black,-.565);
          tube(a*.217,1.035,.618,.041,.176,.041,trim,PI/2);
        }
      });
      obstacle(cx,cz,1.48,1.65,s*.49);
      operator(cx+sin(s*.49)*.979,cz+cos(s*.49)*.979,PI+s*.49,s===1?1:2);
      obstacle(cx+sin(s*.49)*.979,cz+cos(s*.49)*.979,.61,.51,s*.49);
      // Side fill speakers and suspended barn-door spotlights flank the hosts.
      for(let i=0;i<2;i++){
        const u=s*(6+i*1.64),v=-17.95;
        box(u,1.97,v,1.456,3.94,1.17,black);obstacle(u,v,1.46,1.22);
        for(let j=0;j<3;j++){
          const h=.8+1.17*j;
          tube(u,h,v+.593,.5,.085,.5,alloy,PI/2);
          tube(u,h,v+.65,.45,.06,.45,black,PI/2);
          ring(u,h,v+.687,.423,.423,.423,j===2?tint:edge);
          globe(u,h,v+.666,.18,.18,.135,lining);
        }
      }
      for(let j=0;j<3;j++){
        const u=s*(2+j*2),v=-13.35;
        tube(u,6.811,v,.058,2.37,.058,gold);
        tube(u,5.673,v,.345,1.004,.345,black,.64);
        bulb(u,5.25,v-.316,.308,.074,.308,pearl,.64);
      }
      mic(s*2.55,-16.52);operator(s*2.55,-16.98,0,s===1?3:0,true);
      obstacle(s*2.55,-16.81,.64,1.1);
    }
    const bars=new T.InstancedMesh(cube,lit,76);
    for(let j=0;j<bars.count;j++)bars.setColorAt(j,colour.setHex(j%4?pink:amber));
    bars.boundingSphere=new T.Sphere(new T.Vector3(0,2.62,back+.163),8);
    group.add(bars);
    animation.push(t=>{
      for(let j=0;j<bars.count;j++){
        const h=.16+1.55*Math.abs(sin(j*.23+t*1.62)*cos(j*.71-t*2.61));
        bars.setMatrixAt(j,matrix.makeScale(.125,h,.093).setPosition((j-37.5)*.172,2.62,back+.163));
      }
      bars.instanceMatrix.needsUpdate=true;
    });
  }
}
