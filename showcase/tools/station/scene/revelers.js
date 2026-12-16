import * as T from 'three';
import * as S from './surface.js';
import {gate,fabric,figureKit,loft,pick,RINGS,softDisc,wardrobe as dressing,wear,shade as tone,tierFor,solveArm,LOOPS,METAL,PAL,mix} from './figure-kit.js';

// The droid rule is frozen: robots are chosen by index alone.
export const droidReveler=i=>i%9===6;

// The promenades, escalators and bridges use the same articulated models.
// Each cut of cloth, face and accessory shares its geometry across all floors.
export function revelers(world,{width,back,max,rides=[],bridges=[],populate,wardrobe=0,venue='hall'}){
  const {sin,cos,PI}=Math;
  const ink=0x17142c,ivory=0xfff3d3,gold=0xffbf58;
  const cloth=fabric(new T.MeshLambertMaterial(),{metal:false});
  const glow=new T.MeshBasicMaterial({toneMapped:false});
  const kit=figureKit(T);
  // Near and far tiers share one batch per shape and tier. The tier is known
  // when a patron is created, so a wing that only builds near figures never
  // pays for the far keys.
  const groups=[],registry=new Map();
  // Hands and shoes use the full ring tables with eight sides, bands twelve.
  // Limbs stay six-sided and far heads stay lighter: wings hold many patrons.
  const light={
    hand:()=>loft(T,8,RINGS.hand),
    shoe:()=>loft(T,8,RINGS.shoe,{axis:'z'}),
    band:()=>new T.CylinderGeometry(1,1,1,12,1,true),
    // Open six-sided limbs (the ends sit under shoulders, cuffs and shoes) and
    // a twelve-sided head for the figures that stand within a few metres.
    limb:()=>loft(T,6,pick(RINGS.limb,[0,2,4])),
    skull:()=>loft(T,12,pick(RINGS.skull,[0,1,2,3,4,5,6,7,8]))
  };
  const get=(name,tier='near',shape=null,material=cloth)=>{
    const key=name+'/'+tier;
    if(!registry.has(key)){
      const make=name==='skull'&&tier==='far'?null:light[name];
      const g={shape:shape||make?.()||kit[tier][name]||kit.near[name],material,items:[],name:key};
      registry.set(key,g);groups.push(g);
    }
    return registry.get(key);
  };
  const box=get('box','near',new T.BoxGeometry());
  const bead=get('bead','near',new T.OctahedronGeometry());
  const oval=get('oval','near',new T.SphereGeometry(1,7,4));
  const sparkle=get('sparkle','near',new T.OctahedronGeometry(),glow);
  const shade=get('shade','near',softDisc(T),new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
  const actors=[];
  const temp=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color();
  function joint(parent){
    const pose=new T.Matrix4();
    return {pose,set(x,y,z,pitch=0,yaw=0,roll=0,size=1,stretch=1){
      temp.position.set(x,y,z);temp.rotation.set(pitch,yaw,roll,'YXZ');temp.scale.set(size,size*stretch,size);
      temp.updateMatrix();
      if(parent)pose.multiplyMatrices(parent.pose,temp.matrix);
      else pose.copy(temp.matrix);
    }};
  }
  let owner=-1;
  function part(mesh,bone,tint,x,y,z,w,h,d,rx=0,rz=0,ry=0){
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(w,h,d);
    temp.updateMatrix();
    mesh.items.push({pose:bone.pose,tint,localMatrix:temp.matrix.clone(),owner});
  }
  function patron(x,y,z,yaw,route=null,ride=null,offset=0,prop=null,tier='near'){
    const i=actors.length+wardrobe,phase=i*2.39996,wd=dressing(i,venue);
    // The club barkeep is always a human in an apron.
    const keeper=prop==='barkeep',busker=prop==='busker',vendor=prop==='vendor',role=keeper||busker||vendor;
    const robot=!role&&droidReveler(i),arch=keeper?'apron':busker?'tux':vendor?'uniform':wd.arch;
    const dress=!robot&&(arch==='gownA'||arch==='gownM'||arch==='robe'),hat=!dress&&!robot&&(wd.flags&3)===0&&arch==='tux';
    const [cloth0,under0,trim0]=busker?PAL[11]:vendor?PAL[0]:wd.pal,tile=keeper?0:wd.tile;
    const skin=robot?gold:wd.skin,coif=wd.hair,suit=keeper?tone(under0,i,6,.12):wear(tone(cloth0,i,5,.12),tile);
    const gem=wd.glow,drink=!ride&&!route&&!prop&&i%3!==0;
    const tall=.914+.026*(i%6),broad=(dress ? .165:.187)+.009*(i%4);
    const trim=wd.metal,style=wd.style,cutaway=!dress&&!robot&&i%3===2&&arch==='tux';
    const tier3=i%3,drop=[.519,.695,.837][tier3],flare=[.233,.294,.257][tier3];
    const dancing=ride?.partner,bag=route&&!robot&&i%3===0;
    const feet=joint(),root=joint(feet),chest=joint(root),head=joint(chest),eyes=joint(head);
    const hem=dress?joint(root):null;
    owner=actors.length;
    const near=tier==='near';
    // Only the head changes with the tier. Bodies use the compact eight-sided
    // lofts in both, which keeps a wing's patrons near their old triangle count.
    const torso=get('torsoSuit','far'),limb=get('limb','far'),gownB=get('gownA','far'),band=get('band','far');
    const skull=near?get('skull','near'):get('skull','far'),scalp=get('scalp',tier);
    const small=bead;
    const hand=near?get('hand','near'):bead,shoe=near?get('shoe','near'):oval;
    part(shade,feet,0x140924,0,.012,0,.372,.262,1,-PI/2);
    // Lofted jacket with a fitted waist, silk lapels and a jewelled clasp.
    part(torso,chest,suit,0,.31,0,broad,.24,.135);
    if(!dress)part(oval,root,ink,0,.895,0,broad*.993,.148,.121);
    part(band,chest,skin,0,.584,0,.058,.175,.058);
    if(keeper){
      // Cream bib and apron, a leather neck strap and a towel over one shoulder.
      part(box,chest,0xf3e8cf,0,.445,.142,.2,.26,.02);
      part(box,chest,0xf3e8cf,0,-.08,.145,.3,.5,.02);
      part(band,chest,0x6b4a2d,0,.6,0,.078,.022,.082);
      part(box,chest,0xf3e8cf,-.15,.6,0,.075,.12,.1,0,.55);
    }
    part(band,chest,dress?trim:ink,0,.139,0,broad*.995,.047,.148);
    if(near)part(box,chest,trim,0,.116,.143,.051,.043,.018,0,.785);
    part(oval,chest,dress?skin:ivory,0,.413,.078,.086,.214,.069,.117);
    for(const s of [-1,1]){
      part(box,chest,dress&&tier3!==2?trim:ink,s*.071,.398,.118,dress?.029:.049,.246,.027,.025,-s*.397);
      if(near)part(box,chest,trim,s*.101,.42,.134,.008,.182,.013,.025,-s*.397);
      if(!dress&&!cutaway)part(bead,chest,ink,s*.032,.493,.159,.047,.028,.023,0,s*.29);
      if(cutaway){
        part(box,chest,ink,s*.083,-.025,-.104,.145,.298,.034,.113,s*.132);
        part(box,chest,ivory,s*.068,.223,.121,.062,.009,.018,0,s*.159);
      }
      // Piped yoke and collar remain visible when guests turn away.
      if(near)part(box,chest,trim,s*.078,.421,-.122,.163,.013,.018,0,s*.33,s*.22);
      if(robot||i%4===1||arch==='uniform')part(oval,chest,trim,s*(broad-.012),.508,0,.092,.041,.101);
      if(dress&&tier3===1)part(oval,chest,ink,s*.113,.475,.022,.143,.062,.112,0,-s*.259);
    }
    if(near){
      part(sparkle,chest,gem,0,dress ? .377:.493,.165,.021,.032,.018);
      part(sparkle,chest,gem,0,.401,-.133,.022,.039,.018);
    }
    if(arch==='knit'){
      part(band,chest,suit,0,.575,0,.07,.04,.07);
      part(band,chest,suit,0,.548,0,.075,.035,.077);
    }
    if(!dress){
      if(cutaway)part(bead,chest,suit,0,.431,.15,.035,.091,.019);
      if(near){
        for(const h of [.204,.262,.319])part(bead,chest,gold,0,h,.121,.012,.012,.012);
        part(box,chest,ivory,-.139,.401,.098,.047,.029,.019,0,.24,-.63);
      }
    }else{
      const hake=arch==='robe'?.78:1;
      part(gownB,hem,suit,0,-drop/2,0,flare*hake,drop,.22*hake);
      part(band,hem,trim,0,-drop+.013,0,(flare+.01)*hake,.044,.229*hake);
      if(tier3!==0){
        part(gownB,hem,suit,0,-drop*.283,0,flare*.878*hake,drop*.585,.198*hake,0,.079);
        part(band,hem,tier3===1?ink:trim,0,-drop*.573,0,flare*.905*hake,.047,.206*hake,0,.079);
      }
      if(near)part(bead,chest,gem,.097,.134,.094,.041,.041,.035);
      part(band,chest,arch==='robe'?under0:ink,0,arch==='robe'?.14:.559,0,arch==='robe'?.17:.072,arch==='robe'?.09:.03,arch==='robe'?.13:.072);
    }
    if(bag){
      part(box,chest,0x492336,.022,.31,.146,.04,.624,.023,0,.662);
      part(box,chest,0x492336,.022,.31,-.139,.039,.624,.019,0,.662);
      part(box,root,0x4f2132,.179,.852,.117,.181,.168,.088,0,.065,.44);
      part(box,root,0x984331,.19,.884,.159,.18,.084,.023,0,.065,.44);
      part(box,root,gold,.198,.85,.175,.036,.037,.015,0,.065,.44);
    }

    // Eyes have an independent blink joint. Eyelids, brows and sculpted cheeks
    // stay attached to the head as it follows conversation and passing traffic.
    part(skull,head,skin,0,0,0,.121,.157,.119);
    if(robot){
      part(oval,head,ink,0,.006,.061,.13,.086,.085);
      part(box,head,ink,0,-.073,.096,.065,.012,.017);
      part(box,head,gold,-.058,.163,0,.014,.126,.015,0,.27);
      part(sparkle,head,gem,-.073,.222,0,.024,.033,.024);
      for(const s of [-1,1]){
        part(sparkle,eyes,gem,.046*s,0,.145,.021,.032,.013);
        part(small,head,ivory,.123*s,.004,0,.034,.064,.068);
        part(sparkle,head,gem,.15*s,.004,0,.018,.039,.037);
      }
    }else{
      const sweep=style%2===0?1:-1;
      if(arch==='uniform'){
        part(band,head,trim0,0,.1,0,.122,.09,.122);
        part(oval,head,trim0,0,.146,0,.12,.016,.122);
        part(box,head,ink,0,.075,.118,.1,.01,.07,.3);
        part(oval,head,coif,0,-.005,-.09,.117,.099,.045);
      }else if(arch==='knit'||busker){
        part(scalp,head,trim0,0,.05,-.01,.15,.135,.145,-.12);
        part(bead,head,ivory,0,.2,-.01,.036,.036,.036);
        part(oval,head,coif,0,-.005,-.09,.117,.099,.045);
      }else{
        part(scalp,head,coif,0,.078,-.036,.139,.12,.13,-.28);
        part(oval,head,coif,0,.003,-.08,.122,.122,.075);
        part(oval,head,coif,sweep*.052,.113,.068,.093,.056,.057,.07,-sweep*.34);
      }
      for(const s of [-1,1]){
        if(!near)break;
        part(small,head,skin,.114*s,-.019,.001,.027,.045,.024);
        part(oval,head,coif,.105*s,.054,.012,.031,.078,.053,0,.14*s);
        part(small,eyes,ivory,s*.047,0,.108,.03,.017,.012,0,.04*s,s*.38);
        part(small,eyes,ink,s*.044,.001,.119,.015,.017,.01);
        part(sparkle,eyes,ivory,s*.044-.004,.007,.127,.005,.005,.004);
        part(box,head,ink,s*.048,.044+(s>0&&i%3===1 ? .006:0),.106,.056,.01,.01,0,(.074-.051*(i%4))*s,s*.41);
        part(box,head,mix(skin,dress?0xb4283f:0x8a2f2f,.45),s*.016,-.067,.115,.035,.009,.01,0,s*.184,s*.28);
        if(i%6===3){
          part(small,head,trim,s*.049,.004,.119,.049,.042,.015,0,0,s*.294);
          part(small,head,ink,s*.049,.004,.126,.043,.035,.014,0,0,s*.294);
          part(sparkle,head,gem,s*.053-.013,.015,.141,.014,.004,.005,0,.52);
          part(box,head,trim,s*.106,.009,.055,.013,.013,.11,0,0,-s*.23);
        }
        if(dress||wd.flags&16){
          part(bead,head,gold,s*.127,-.048,.016,.015,.019,.017);
          part(sparkle,head,gem,s*.129,-.079,.016,.014,.025,.014);
        }
      }
      if(near){
        part(bead,head,skin,0,-.021,.118,.018,.023,.017);
        if(i%6===3)part(box,head,gold,0,.008,.13,.03,.01,.012);
      }
      if(near&&!dress&&i%3===0&&arch==='tux'){
        for(const s of [-1,1])part(small,head,coif,s*.023,-.049,.114,.03,.011,.011,0,-s*.214,s*.31);
        if(i%2)part(small,head,coif,0,-.108,.069,.073,.059,.052);
      }
      if(hat){
        part(band,head,ink,0,.17,0,.142,.146,.143);
        part(oval,head,ink,0,.242,0,.14,.014,.14);
        part(band,head,ink,0,.117,0,.194,.025,.192);
        part(band,head,gold,0,.143,0,.136,.031,.136);
        part(sparkle,head,gem,-.112,.148,.093,.03,.061,.032);
      }else if(dress&&style===1){
        part(oval,head,coif,.049,.059,-.155,.075,.085,.07);
        for(let n=0;n<4;n++)part(oval,head,coif,.068+.027*sin(n*2),-.009-.057*n,-.166,.052-n*.005,.062,.055);
        part(bead,head,trim,.062,-.194,-.166,.049,.026,.052);
        part(sparkle,head,gem,.102,.071,.093,.036,.033,.033);
      }else if(dress&&style<4){
        part(oval,head,coif,.03,.147,-.109,.096,.095,.095);
        part(bead,head,gold,-.061,.166,-.027,.044,.112,.041,.25,.4);
        part(sparkle,head,gem,-.076,.189,.011,.019,.04,.026);
      }else if(arch==='tux'&&(style===0||style===4)){
        for(let j=-2;j<=2;j++)part(oval,head,coif,.047*j,.152-.013*j*j,.016,.061,.062,.08,0,j*.21);
      }else if(arch==='tux'&&(style===1||style===5)){
        part(oval,head,coif,0,-.067,-.096,.126,.157,.082);
        part(small,head,trim,0,.109,-.116,.113,.021,.071);
      }else if(arch==='tux'){
        part(oval,head,coif,.076,.124,.04,.056,.068,.068,0,-.58);
        part(box,head,gold,.119,.064,.038,.019,.011,.089,-.21);
      }
    }
    const camera=prop==='camera'?joint(chest):null;
    if(camera){
      part(box,camera,ink,0,0,0,.218,.107,.085);
      part(box,camera,trim,0,.045,0,.219,.024,.089);
      part(box,camera,ink,0,.068,0,.082,.033,.072);
      part(box,camera,ivory,-.075,.061,0,.035,.018,.042);
      part(band,camera,trim,0,0,.068,.061,.076,.061,-PI/2);
      part(band,camera,ink,0,0,.108,.055,.044,.055,PI/2);
      part(small,camera,0x166286,0,0,.126,.043,.043,.012);
      part(sparkle,camera,ivory,.014,.013,.134,.006,.007,.005);
    }
    const arms=[];
    for(const s of [-1,1]){
      const upper=joint(chest),elbow=joint(upper),hand_=joint(elbow);
      const leg=joint(root),knee=joint(leg),shoe_=joint(knee);
      if(!dress)part(limb,leg,ink,0,-.205,0,.093,.43,.1);
      if(dress)part(limb,knee,skin,0,-.205,0,.06,.43,.066);
      else part(limb,knee,ink,0,-.205,0,.072,.43,.084);
      if(near){
        part(shoe,shoe_,0x130d22,0,-.006,.05,.052,.08,.21);
      }else{
        part(oval,shoe_,0x130d22,0,-.012,.04,.073,.058,.138);
        part(box,shoe_,ink,0,-.051,.036,.108,.026,.199);
      }
      if(near)part(box,shoe_,trim,0,.025,.066,.076,.013,.037,.223);
      part(limb,upper,suit,0,-.135,0,.078,.315,.078);
      part(oval,upper,suit,0,-.013,0,.087,.086,.088);
      part(limb,elbow,dress?skin:suit,0,-.125,0,.062,.285,.062);
      part(band,elbow,dress?gold:arch==='uniform'?trim:ivory,0,-.23,0,.063,.054,.063);
      if(keeper)part(band,elbow,0xf3e8cf,0,-.07,0,.07,.045,.075);
      if(near)part(sparkle,elbow,gem,s*.048,-.235,0,.012,.019,.018);
      if(near)part(hand,hand_,skin,0,-.06,.011,.05,.125,.05);
      else part(hand,hand_,skin,0,-.024,.011,.047,.069,.049);
      if(near)part(small,hand_,skin,-s*.032,-.015,.042,.02,.037,.02,-.47);
      if(drink&&s===1){
        // A plain tumbler with a straw: no stem, no garnish.
        part(box,hand_,gem,0,.1,.029,.05,.09,.05);
        part(box,hand_,ivory,.012,.17,.029,.005,.08,.005,.12);
      }
      arms.push({s,upper,elbow,hand:hand_,leg,knee,shoe:shoe_});
    }
    // Barkeep props ride on the hand joints and are scaled to nothing when
    // they are not in use, so the loop restarts clean.
    let keep=null;
    if(keeper){
      const copper=METAL[3],handOf=side=>arms.find(a=>a.s===side).hand;
      const kj=joint(handOf(1)),cj=joint(handOf(1)),sj=joint(handOf(1)),tj=joint(handOf(-1)),liq=joint(tj);
      part(oval,kj,copper,0,.055,.07,.07,.06,.07);
      part(band,kj,copper,0,.108,.07,.035,.02,.035);
      part(bead,kj,copper,0,.125,.07,.014,.014,.014);
      part(limb,kj,copper,0,.085,.15,.014,.075,.014,1.0);
      part(box,kj,copper,0,.07,-.005,.012,.07,.02);
      part(box,cj,ivory,0,.01,0,.09,.02,.11);
      part(box,sj,0xe6e2d8,0,0,0,.006,.13,.006);
      part(bead,sj,0xe6e2d8,0,-.065,0,.016,.012,.016);
      part(box,tj,ivory,0,.05,0,.058,.1,.058);
      part(box,liq,gem,0,.05,0,.064,.1,.064);
      part(box,tj,ivory,.014,.1,0,.006,.13,.006,0,.12);
      keep={kj,cj,sj,tj,liq};
    }
    // Orrery busker: a squeezebox on a shoulder strap. The bellows lie along the
    // x axis (a quarter turn about z), so the joint's stretch is their length.
    let box_={};
    if(busker){
      const bj=joint(chest),el=joint(chest),er=joint(chest);
      part(box,bj,ivory,0,0,0,.2,1,.15);
      part(box,bj,trim0,0,.0,0,.215,.2,.13);
      part(box,el,trim,0,0,0,.026,.25,.17);
      part(box,er,trim,0,0,0,.026,.25,.17);
      for(let k=0;k<8;k++)part(sparkle,er,gem,.02,-.095+k*.027,.05,.014,.02,.012);
      for(const s of [-1,1])part(box,chest,0x3a2418,s*.075,.4,.12,.02,.5,.014,0,s*.09);
      box_={bj,el,er};
    }
    // Club tray vendor: a tray on a neck strap at hip height, with a mint tin.
    let trayJ=null;
    if(vendor){
      trayJ=joint(chest);
      part(box,trayJ,0x6a4a2d,0,0,0,.36,.02,.26);
      part(box,trayJ,ivory,-.06,.025,.03,.09,.03,.06);
      part(box,trayJ,trim,.07,.025,-.03,.07,.03,.05);
      for(const s of [-1,1])part(box,chest,0x3a2418,s*.1,.36,.1,.02,.55,.014,0,s*.18);
    }
    const record={animate:null,sphere:ride?null:route?[route.x,y+.92,route.z,route.radius+.6]:[x,y+.92,z,1.12],table:-1,slots:[],route,role:prop||(route?'walker':ride?'ride':'patron')};
    record.animate=t=>{
      let step=0,walk=0,scale=tall,heading=1,beat=0,station=0;
      if(ride){
        const p=ride.sample(t,offset);
        x=p.x;y=p.y;z=p.z;yaw=p.yaw;scale*=Math.max(.0001,p.scale??1);
        if(dancing){beat=p.beat;step=beat*dancing;walk=.57;}
        else if(p.walk!==undefined){walk=p.walk;step=p.step;station=p.d||0;}
      }else if(route){
        const beat=phase+t*route.rate,run=route.radius*sin(beat);
        x=route.x+run*route.dx;z=route.z+run*route.dz;
        const direction=cos(beat);
        heading=Math.tanh(7*direction);
        yaw=route.heading+PI*(.5-.5*heading);
        walk=Math.min(1,Math.abs(direction)*2.4);
        step=run*(dress?7.86:5.63)/tall+phase;
      }
      const sway=sin(t*1.26+phase),nod=sin(t*3.12+phase);
      const cycle=(t/(5.5+i%6*.47)+i*.379)%1;
      const bk=keeper?LOOPS.barkeep(t,i):null;
      const bu=busker?LOOPS.busker(t,i):null;
      const lift=route||ride||keeper||busker?0:Math.max(0,sin((cycle-.15)*PI*2))**(camera?1.5:4);
      const stride=sin(step)*walk*heading,weight=walk*cos(step);
      const bounce=dancing?.044*stride**2:.031*stride**2*(dress ? .51:1);
      feet.set(x,y+.006,z,0,yaw,0,scale);
      const shift=dancing?.061*stride:.016*weight,spine=.891+.005*sway;
      root.set(shift,-bounce,0);
      if(dancing){
        chest.set(0,spine,0);
        head.set(0,.698,.018,.058+.052*cos(beat),.119*sin(beat),.11*stride);
      }else{
        chest.set(.013*weight,spine,0,.042-(camera?.029:.127)*lift+(bk?bk.lean:0),.103*sway+.145*stride,.029*sway+(bu?bu.sway:0));
        head.set(0,.698,.018,camera?.353*(1-lift):.046+.082*nod-.16*lift,
          camera?0:.356*sin(phase+t*.79)-.09*stride+(bk?bk.turn:0),.052*sway);
        if(bu)head.set(0,.698,.018,.046+.082*nod-.25*bu.toss,.356*sin(phase+t*.79)*.4,.052*sway);
      }
      const viewHeight=.302+.376*lift,viewDistance=.334-.145*lift;
      if(camera)camera.set(0,viewHeight,viewDistance,-.22*(1-lift));
      const blink=Math.max(0,1-Math.abs((t*.28+i*.611)%1-.5)*46);
      eyes.set(0,.007,0,0,0,0,1,1-.963*blink);
      if(hem)hem.set(0,.985,0,.071*stride,dancing?.27*weight:0,.049*weight);
      for(const a of arms){
        const {s}=a;
        // Solve a two-link leg to a moving ankle target. During stance
        // the shoe remains flat, and the free foot lifts on the return.
        const swing=Math.max(0,s*weight),ankle=.065+.092*swing*swing;
        const reach=(dress ? .094:.187)*Math.asin(.958*stride*s);
        const down=.893-bounce-ankle;
        const angle=Math.acos(Math.min(1,Math.hypot(down,reach)/.836));
        const hip=-angle-Math.atan2(reach,down);
        a.leg.set(s*.08,.893,0,hip);
        a.knee.set(0,-.418,0,2*angle);
        a.shoe.set(0,-.418,0,-hip-2*angle+.119*swing+(bu&&s===1?bu.tap:0));
        if(dancing||camera){
          // Both partners target the same world-space grip, even at different
          // heights. A photographer uses the same two-link solve to frame a shot.
          const grip=s*dancing;
          const dx=(camera?s*.116:(s*(.298+.042*cos(beat))/scale-shift))-s*broad;
          const dz=camera?viewDistance:.437/scale;
          const dy=camera?.455-viewHeight:.455+spine-bounce-(1.276+grip*(.097+.082*sin(beat)))/scale;
          const reach=Math.hypot(dx,dz),dist=Math.hypot(dy,reach),u=.286,v=.266;
          const elbow=Math.acos(T.MathUtils.clamp((dist**2-u*u-v*v)/(2*u*v),-1,1));
          const shoulder=Math.atan2(v*sin(elbow),u+v*cos(elbow))-Math.atan2(reach,dy);
          a.upper.set(s*broad,.455,0,shoulder,Math.atan2(dx,dz));
          a.elbow.set(0,-u,0,-elbow);
          a.hand.set(0,-v,0,elbow-shoulder-PI/2);
          continue;
        }
        if(bu){
          // Hands hold the two end boards at the bellows' ends, in the chest frame.
          const half=bu.sep,by=.2,bz=.3;
          const sol=solveArm(s*half-s*broad,by-.455,bz,.286,.266);
          a.upper.set(s*broad,.455,0,sol.pitch,sol.yaw);
          a.elbow.set(0,-.286,0,-sol.bend);
          a.hand.set(0,-.266,0,-sol.pitch+sol.bend,0,-s*PI/2);
          continue;
        }
        if(vendor){
          // Both hands steady the tray; at a stop the right arm extends .4 m.
          const reachOut=s===1?.4*station:0;
          const sol=solveArm(s*.16-s*broad,-.12-.455,.3+reachOut,.286,.266);
          a.upper.set(s*broad,.455,0,sol.pitch,sol.yaw);
          a.elbow.set(0,-.286,0,-sol.bend);
          a.hand.set(0,-.266,0,-sol.pitch+sol.bend);
          continue;
        }
        if(bk){
          // Targets are metres from the feet; shoulders sit .455 above the chest joint.
          const p=.042+bk.lean,tgt=s===1?bk.r:bk.l,vy=tgt[1]/scale-spine,c=cos(p),n=sin(p),vz=tgt[2]/scale;
          const sol=solveArm(tgt[0]/scale-s*broad,vy*c+vz*n-.455,-vy*n+vz*c,.286,.266);
          a.upper.set(s*broad,.455,0,sol.pitch,sol.yaw);
          a.elbow.set(0,-.286,0,-sol.bend);
          a.hand.set(0,-.266,0,-(1-.85*bk.wipe)*(sol.pitch-sol.bend+p));
          continue;
        }
        const toast=drink&&s===1,gesture=s===1?lift:.21*lift;
        const shoulder=route ? .389*stride*s-.033:-.15-1.18*gesture+.074*sway*s;
        const bend=route?-.27-.16*Math.max(0,-s*stride):toast?-1.62+.33*gesture:-.56-.68*gesture;
        const roll=s*(.091+.297*gesture);
        a.upper.set(s*broad,.455,0,shoulder,-s*.11,roll);
        a.elbow.set(0,-.286,0,bend);
        a.hand.set(0,-.266,0,toast?-shoulder-bend:.094*sin(t*2+phase),0,-roll);
      }
      if(busker){
        const {bj,el,er}=box_;
        bj.set(0,.2,.3,0,0,PI/2,1,bu.bellows);
        el.set(-bu.sep,.2,.3);er.set(bu.sep,.2,.3);
      }
      if(trayJ)trayJ.set(0,-.12,.3,.03);
      if(keep){
        const off=.0001;
        keep.kj.set(0,.05,.04,bk.tilt,0,0,Math.max(bk.kettle,off));
        keep.cj.set(0,.06,.03,0,0,0,Math.max(bk.cloth,off));
        keep.sj.set(0,.12,.03,.15,0,0,Math.max(bk.spoon,off));
        keep.tj.set(0,.06,.03,0,0,0,Math.max(bk.glass,off));
        keep.liq.set(0,.008,0,0,0,0,1,Math.max(bk.liquid,.001));
      }
    };
    actors.push(record);
    return record;
  }
  function walk(x,y,z,dx,dz,length,tier='near'){
    const radius=length*.5;
    return patron(x,y,z,0,{x,z,dx,dz,heading:Math.atan2(dx,dz),radius,rate:(.98+.075*(actors.length%5))/radius},null,0,null,tier);
  }
  // Partition the U into bounded walking lanes. Conversation pairs stand
  // closer to the rail, leaving a continuous passing lane behind them.
  function gallery(floor,x,z,dx,dz,nx,nz,length,n,parity){
    const pitch=length/n;
    for(let j=0;j<n;j++){
      const cx=x+dx*(j+.5)*pitch,cz=z+dz*(j+.5)*pitch;
      walk(cx+nx*.975,floor,cz+nz*.975,dx,dz,pitch-1.07,tierFor('gallery'));
      if((j+parity)%2)continue;
      for(const side of [-1,1]){
        const yaw=Math.atan2(-side*dx-.39*nx,-side*dz-.39*nz);
        patron(cx+nx*.376+side*dx*.514,floor,cz+nz*.376+side*dz*.514,yaw,null,null,0,null,tierFor('gallery'));
      }
    }
  }
  if(populate)populate(patron,walk);
  else for(let level=1;level<=3;level++){
    const y=4.6*level;
    for(const side of [-1,1]){
      gallery(y,side*(width-2),back+3,0,1,side,0,max-back-4,4,level+(side>0?1:0));
    }
    gallery(y,3-width,back+2,1,0,0,-1,2*(width-3),3,level%2);
  }
  for(const [i,ride] of rides.entries()){
    for(const offset of [.12,.62])patron(0,0,0,0,null,ride,(i*.197+offset)%1);
  }
  const budget=Math.max(0,126-actors.length);
  for(const b of bridges){
    const length=Math.hypot(b.x2-b.x1,b.z2-b.z1);
    if(length<2.5)continue;
    const dx=(b.x2-b.x1)/length,dz=(b.z2-b.z1)/length;
    const perLane=Math.min(Math.max(1,Math.floor(length/7)),Math.floor(budget/(2*bridges.length)));
    if(!perLane)continue;
    for(const side of [-1,1]){
      const gap=(length-1)/perLane;
      for(let j=0;j<perLane;j++){
        const d=.5+gap*(j+.5),lane=side*b.width*.215;
        walk(b.x1+d*dx-lane*dz,b.y,b.z1+d*dz+lane*dx,side*dx,side*dz,gap-.84,tierFor('bridge'));
      }
    }
  }
  for(const b of groups){
    if(!b.items.length)continue;
    let shape=b.shape;
    if(b.material===cloth){
      shape=shape.clone();
      shape.setAttribute('aTile',new T.InstancedBufferAttribute(Float32Array.from(b.items,p=>p.tint>>>24),1));
    }
    const mesh=b.mesh=new T.InstancedMesh(shape,b.material,b.items.length);
    mesh.name='Gallery guests '+b.name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.items.forEach(({tint},index)=>mesh.setColorAt(index,color.set(tint&0xffffff)));
  }
  function everyone(t){
    for(const {animate:move} of actors)move(t);
    for(const {items,mesh} of groups){
      if(!mesh)continue;
      for(let k=0;k<items.length;k++){
        const p=items[k];
        mesh.setMatrixAt(k,matrix.multiplyMatrices(p.pose,p.localMatrix));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  const hook=gate(T,world,groups,actors,everyone);
  function animate(t){hook.request(t);}
  animate(0);
  // Build-time only, after the first pose: a small lightness and hue jitter keyed
  // to each instance's starting position (jitter reads the instance matrices).
  // Only the cloth batches: contact discs and sparkles keep their exact colours.
  for(const g of groups)if(g.mesh&&g.material===cloth)S.jitter(g.mesh,{v:.04,h:.008});
  animate.crowd={actors,gate:hook};
  return animate;
}
