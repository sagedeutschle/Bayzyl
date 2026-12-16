// Art Deco visitors and table hosts. The active host mirrors brief visual cues.
// No connection to the player's hand, play chips, accounts or studio activity.
import * as S from './surface.js';
import {gate,fabric,figureKit,loft,pick,RINGS,softDisc,wardrobe,wear,shade,mix,solveArm,win,cyc,spike,LOOPS,METAL,GLOW,PAL,smooth} from './figure-kit.js';

// The droid rule is frozen: gold droid guests are chosen by index alone.
export const droidGuest=i=>i%5===2||i%7===3;

export function guests(T,world,tables,plan){
  const pi=Math.PI,cos=Math.cos,sin=Math.sin;
  const gold=0xffbe57,ink=0x141327,pearl=0xfff5dc,scarlet=0xba1539,ice=0x77fbff;
  // Limbs are open six-sided lofts (24 triangles): a hundred-triangle limb
  // times eight per guest would exceed the atrium face budget.
  const kit=figureKit(T).near;
  const shapes={
    contact:softDisc(T),
    skull:kit.skull,scalp:kit.scalp,torsoSuit:kit.torsoSuit,torsoGown:kit.torsoGown,gownA:kit.gownA,gownM:kit.gownM,
    // Hand, shoe and band drop a ring or two against the shared kit shapes
    // (24, 36 and 16 triangles) so a full hall of guests stays in budget.
    limb:loft(T,6,pick(RINGS.limb,[0,2,4])),
    hand:loft(T,8,[[.5,.6,.5],[-.1,1,.6],[-.5,.08,.06]]),
    shoe:loft(T,8,[[-.5,.5,.42],[0,1,.62],[.3,.9,.5,.04],[.5,.1,.08,.08]],{axis:'z'}),
    band:new T.CylinderGeometry(1,1,1,12,1,true),
    oval:new T.SphereGeometry(1,8,4),
    bead:new T.SphereGeometry(1,4,3),
    box:new T.BoxGeometry()
  };
  const mat={
    shade:new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}),
    // fabric() patches first and S.family chains after it (WC-16). The velvet
    // family keeps no map and the cloth preset, so instance tints stay as dyed.
    cloth:S.family(fabric(new T.MeshStandardMaterial({roughness:.77}),{metal:false}),'wall.velvet',{map:false,detail:'cloth'}),
    trim:S.family(new T.MeshStandardMaterial({roughness:.32,metalness:.58}),'brass'),
    lit:new T.MeshBasicMaterial({toneMapped:false})
  };
  const batches=new Map(),actors=[];
  // Build-time counter: the first non-dealer droids wear the gold shell and
  // can tip a hat. It restarts with every build, so rebuilds are identical.
  let goldLeft=1;
  const temp=new T.Object3D(),out=new T.Matrix4(),color=new T.Color();
  // Each joint directly owns its children's matrices. Geometry with the same
  // finish shares one draw call even when attached to different characters.
  function pivot(parent=null){
    const joint={parent,world:new T.Matrix4()};
    joint.set=(x,y,z,pitch=0,yaw=0,roll=0,scale=1,stretch=1)=>{
      temp.position.set(x,y,z);temp.rotation.set(pitch,yaw,roll,'YXZ');temp.scale.set(scale,scale*stretch,scale);
      temp.updateMatrix();
      if(parent)joint.world.multiplyMatrices(parent.world,temp.matrix);
      else joint.world.copy(temp.matrix);
    };
    return joint;
  }
  let owner=-1;
  function part(joint,type,tint,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,finish='cloth'){
    if(type==='round')type='oval';
    else if(type==='oval'&&w<.08)type='bead';
    const key=type+finish;
    if(!batches.has(key))batches.set(key,{type,finish,items:[]});
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(pitch,yaw,roll,'YXZ');
    temp.updateMatrix();
    batches.get(key).items.push({joint,tint,localMatrix:temp.matrix.clone(),owner});
  }
  // The same visors, profiles and eye rigs appear at the tables and in the
  // crowd. Fine details are saved for the characters that face the camera.
  function portrait(head,i,droid,robe,skin,wd,accent,close,goldShell=false){
    const lids=pivot(head),voice=pivot(head);
    const glow=[ice,0xff8ecd,0xffc85e,0x91ffd8][i%4],hairTone=wd.hair;
    let tail=null;
    if(droid){
      const shell=goldShell?gold:[pearl,gold,0x72cce9,0xed8e87][i%4];
      part(head,'oval',shell,0,.007,0,.14,.155,.126,0,0,0,'trim');
      part(head,'oval',0x0b0b21,0,.014,.056,.135,.099,.099);
      part(head,'bead',ink,0,-.089,.066,.075,.044,.044);
      for(const s of [-1,1]){
        part(head,'bead',shell,s*.129,.004,0,.032,.073,.074);
        part(head,'bead',ink,s*.151,.004,0,.017,.058,.059);
        part(head,'bead',glow,s*.164,.006,0,.008,.037,.038,0,0,0,'lit');
        if(i%2)part(lids,'box',glow,s*.052,0,.147,.055,.019,.012,0,s*.28,s*.17,'lit');
        else part(lids,'bead',glow,s*.052,0,.147,.022,.036,.015,0,s*.28,s*.12,'lit');
        if(close)part(head,'box',shell,s*.051,.062,.132,.069,.009,.014,0,s*.26,-s*.15);
        if(i%2===1||s===1){
          part(head,'box',shell,s*.13,.1,0,.016,.18,.019,0,0,-s*.2);
          part(head,'bead',glow,s*.149,.192,0,.02,.02,.02,0,0,0,'lit');
        }
      }
      part(head,'box',gold,0,.122,.082,.038,.038,.024,0,0,pi/4);
      for(let j=-2;j<=2;j++)part(voice,'box',glow,j*.016,0,.111,.008,.028-.006*Math.abs(j),.008,0,0,0,'lit');
    }else{
      const iris=[0x184052,0x2c1b24,0x443124,0x11665a][i%4];
      const lip=mix(skin,robe?0xb4283f:0x8a2f2f,.45),detail=close?'round':'bead';
      const {style,flags,arch}=wd,hat=(flags&3)===0&&arch!=='knit'&&arch!=='uniform'&&arch!=='apron';
      part(head,'skull',skin,0,.003,0,.12,.143,.116);
      part(head,detail,skin,0,-.024,.113,.019,.032,.021);
      part(voice,detail,lip,0,0,.098,.034,.01,.011);
      if(close)part(voice,'box',pearl,0,.002,.109,.043,.005,.003);
      // The scalp is the hair cap; each style adds what is visible from the
      // sides and back. A hat or cap replaces the cap with a band crown.
      if(arch==='uniform'){
        part(head,'band',accent,0,.1,0,.114,.09,.117,-.04);
        part(head,'oval',accent,0,.146,0,.112,.014,.114,-.04);
        part(head,'box',ink,0,.062,.117,.1,.01,.07,.3);
        part(head,'bead',gold,0,.108,.116,.02,.02,.012,0,0,0,'trim');
        part(head,'oval',hairTone,0,0,-.088,.1104,.092,.046);
      }else if(arch==='knit'){
        part(head,'scalp',accent,0,.058,-.01,.145,.125,.138,-.12);
        part(head,'band',accent,0,.052,0,.135,.03,.131);
        part(head,'bead',pearl,0,.205,-.01,.034,.034,.034);
        part(head,'oval',hairTone,0,-.005,-.08,.1196,.1104,.0552);
      }else if(hat){
        part(head,'band',accent,0,.176,0,.085,.07,.085);
        part(head,'oval',accent,0,.211,0,.083,.01,.083);
        part(head,'band',accent,0,.142,0,.132,.008,.132);
        part(head,'oval',hairTone,0,.001,-.079,.1334,.1316,.0791);
      }else{
        part(head,'scalp',hairTone,0,style===4?.062:.076,-.038,.134,style===4?.088:.11,.125,-.28);
        if(style===0)part(head,'oval',hairTone,0,.001,-.079,.1334,.1316,.0791);
        else if(style===1){
          part(head,'oval',hairTone,0,-.02,-.08,.1288,.138,.0736);
          for(const s of [-1,1])part(head,'bead',hairTone,s*.112,-.026,-.02,.044,.12,.07,0,0,.12*s);
        }else if(style===2){
          part(head,'bead',hairTone,0,.17,-.08,.07,.07,.07);
          part(head,'band',accent,0,.134,-.07,.05,.03,.05,.5);
          part(head,'oval',hairTone,0,.001,-.079,.1288,.1288,.0736);
        }else if(style===3){
          part(head,'bead',hairTone,0,.14,.07,.09,.05,.06);
          part(head,'oval',hairTone,0,.001,-.079,.1288,.1288,.0736);
        }else if(style===4){
          part(head,'oval',hairTone,0,.001,-.08,.1242,.1104,.0644);
        }else{
          part(head,'oval',hairTone,0,.001,-.079,.1242,.1242,.0736);
          tail=pivot(head);
          part(tail,'limb',hairTone,0,-.09,-.01,.044,.19,.05);
        }
      }
      for(const s of [-1,1]){
        part(head,'bead',skin,s*.111,-.012,0,.022,.036,.025);
        if(flags&16){
          part(head,'bead',wd.metal,s*.12,-.044,.022,.018,.018,.016,0,0,0,'trim');
          part(head,'bead',glow,s*.12,-.077,.022,.012,.026,.011,0,0,0,'lit');
        }
        part(lids,detail,pearl,s*.048,0,.105,.031,.018,.013,0,s*.39,0);
        part(lids,detail,iris,s*.045,0,.115,.015,.017,.009,0,s*.3);
        if(close){
          part(lids,'round',0x110e21,s*.044,.001,.123,.01,.012,.006);
          part(lids,'box',ink,s*.05,.014,.109,.056,.005,.009,0,s*.4,s*.09);
        }
        part(lids,'bead',0xffffff,s*.044-.005,.006,close?.129:.123,.005,.005,.004,0,0,0,'lit');
        part(voice,'bead',lip,s*.028,.004,.099,.011,.005,.008,0,0,s*.43);
        if(close)part(head,'bead',hairTone,s*.05,.037,.102,.056,.008,.009,0,s*.4,-s*.045);
        else part(head,'box',hairTone,s*.05,.037,.102,.055,.012,.012,0,s*.4,-s*.045);
      }
    }
    const phase=i*2.397,period=3.04+(i%7)*.37;
    return (t,expression=0)=>{
      const blink=Math.abs((t+phase+.62)%period-.135);
      lids.set(0,(droid?.016:.004)+.003*expression,0,0,0,0,1,.06+.94*smooth(blink/.086));
      const speaking=smooth((sin(.94*t+phase)-.56)/.44)*(.5+.5*sin(17*t+phase));
      voice.set(0,(droid?-.086:-.066)+.005*expression,0,0,0,0,1,.87+.45*expression+.63*speaking);
      if(tail)tail.set(0,.06,-.13,.35*sin(1.9*t+phase));
    };
  }

  function figure(x,z,i,kind,yaw=0,route=null,holdsCard=false,role=null){
    const dealer=kind==='dealer',walker=kind==='walker',guest=kind==='guest',barkeep=kind==='barkeep',waiter=role==='waiter';
    const droid=droidGuest(i),wd=wardrobe(i,'hall'),arch=barkeep?'apron':waiter?'uniform':droid?'tux':wd.arch;
    const goldTip=droid&&!dealer&&(i%4===1||goldLeft-->0);
    const plainTop=arch==='knit'||arch==='apron';
    const gown=arch==='gownA'||arch==='gownM',robe=arch==='robe',skirted=gown||robe;
    const [cloth0,under0,trim0]=wd.pal,ivory=wd.pal===PAL[7];
    const tile=droid||barkeep?0:dealer?[2,6,5][i%3]:wd.tile;
    const suitTint=shade(cloth0,i,5,.12),under=shade(under0,i,6,.12),suit=wear(barkeep?under:suitTint,tile);
    const accent=suitTint,metal=droid?gold:wd.metal;
    const skin=droid?gold:wd.skin,glove=droid?0x334661:pearl;
    owner=actors.length;
    const root=pivot(),body=pivot(root),head=pivot(body);
    const width=(skirted?.166:.185)+.008*(i%4);
    const skirt=pivot(root),shadow=pivot();
    part(shadow,'contact',0x0b0819,0,0,0,.427,.316,1,-pi/2,0,0,'shade');
    const limbs=[];
    // Lofted jacket with a cummerbund, collar, silk shirtfront and bow tie.
    part(body,gown?'torsoGown':'torsoSuit',suit,0,.27,0,width,.29,.135);
    part(body,'band',under,0,.19,0,.152,.065,.116);
    part(body,'band',skin,0,.583,0,.055,.13,.057);
    if(plainTop){
      if(arch==='knit'){
        part(body,'band',suit,0,.575,0,.07,.04,.072);
        part(body,'band',suit,0,.548,0,.075,.035,.077);
      }
    }else{
      part(body,'oval',gown?ink:robe?under:pearl,0,.424,.093,.08,.129,.029);
      part(body,'band',ink,0,.554,0,.085,.042,.089);
    }
    if(!plainTop)for(const side of [-1,1]){
      part(body,'box',gown?metal:robe?under:ink,side*.067,.417,.111,.035,.25,.02,.09,0,-side*.415);
      if(!robe)part(body,'oval',gown?metal:scarlet,side*.023,.519,.135,.029,.024,.015,0,0,-side*.26);
      part(body,'box',metal,side*.082,.436,-.109,.168,.013,.013,0,side*.24,side*.32,'trim');
      if(droid)part(body,'box',ice,side*.121,.344,.093,.021,.102,.016,0,side*.53,side*.08,'lit');
    }
    if(robe)part(body,'band',trim0,0,.17,0,.168,.09,.128);
    if(skirted){
      const hake=robe?.78:1;
      part(skirt,arch==='gownM'?'gownM':'gownA',suit,0,-.477,0,.29*hake,.954,.235*hake);
      part(skirt,'band',metal,0,-.935,0,.287*hake,.035,.225*hake,0,0,0,'trim');
    }
    // Studs, buttons and a narrow medal over the breast pocket.
    if(arch==='uniform'){
      for(const y of [.25,.33,.41])for(const s of [-1,1])part(body,'bead',metal,s*.045,y,.12,.014,.014,.01,0,0,0,'trim');
    }else if(!plainTop&&!robe)for(const y of [.241,.286,.331])part(body,'box',metal,0,y,.114,.019,.019,.012,0,0,0,'trim');
    if(arch==='tux'||gown)part(body,'box',metal,-.116,.47,.106,.066,.019,.011,0,0,0,'trim');
    if(arch==='uniform')for(const s of [-1,1])part(body,'band',metal,s*(width+.004),.5,0,.07,.025,.07,0,0,s*.4,'trim');
    const look=portrait(head,i,droid,skirted,skin,{...wd,arch},suit&0xffffff,dealer||guest||barkeep,goldTip);
    if(arch==='apron'){
      // Cream bib and apron, a leather neck strap and a towel over one shoulder.
      part(body,'box',0xf3e8cf,0,.405,.118,.2,.26,.02);
      part(body,'box',0xf3e8cf,0,.0,.12,.3,.5,.02);
      part(body,'band',0x6b4a2d,0,.56,0,.078,.022,.082);
      part(body,'box',0xf3e8cf,-.15,.55,0,.075,.12,.1,0,0,.55);
    }
    if(!plainTop){
      if(wd.flags&32&&!gown)part(body,'band',accent,0,.53,0,.1,.05,.095);
      part(body,'box',droid?ice:metal,-.116,.436,.117,.036,.036,.018,0,0,pi/4,'lit');
    }
    const wide=robe?1.8:1;
    for(const side of [-1,1]){
      const upper=pivot(body),fore=pivot(upper),hand=pivot(fore),thigh=pivot(root),shin=pivot(thigh),foot=pivot(shin);
      limbs.push({side,upper,fore,hand,thigh,shin,foot});
      const lf=droid?'trim':'cloth';
      if(!skirted){
        part(thigh,'limb',droid?gold:ink,0,-.209,0,.088,.456,.09,0,0,0,lf);
        part(shin,'limb',droid?gold:ink,0,-.192,0,.077,.428,.082,0,0,0,lf);
        if(droid)for(const dy of [-.07,-.31]){
          part(thigh,'band',0xe6e2d8,0,dy,0,.09,.018,.092,0,0,0,'trim');
          part(shin,'band',0xe6e2d8,0,dy,0,.079,.018,.084,0,0,0,'trim');
        }
        part(foot,'shoe',ink,0,-.006,.05,.052,.08,.21);
        part(foot,'box',metal,0,.039,.066,.069,.013,.037,.23,0,0,'trim');
      }else{
        part(foot,'shoe',ink,0,-.004,.056,.046,.07,.18);
      }
      part(upper,'band',metal,0,.051,0,.077,.026,.088,0,0,0,'trim');
      part(upper,'box',droid?ice:metal,side*.052,-.049,0,.017,.022,.051,0,0,0,droid?'lit':'trim');
      part(upper,'limb',droid?gold:suit,0,-.145,0,.078*wide,.31,.082*wide,0,0,0,lf);
      part(fore,'limb',droid?gold:gown?ink:suit,0,-.136,0,.066*wide,.28,.07*wide,0,0,0,lf);
      if(droid)for(const [part_,dy] of [[upper,-.06],[upper,-.24],[fore,-.06],[fore,-.2]])part(part_,'band',0xe6e2d8,0,dy,0,.074,.016,.078,0,0,0,'trim');
      part(fore,'band',metal,0,-.24,0,.052,.033,.055,0,0,0,'trim');
      if(arch==='apron')part(fore,'band',0xf3e8cf,0,-.07,0,.07,.045,.075);
      part(fore,'box',droid?ice:accent,0,-.238,.046,.027,.022,.013,0,0,0,'lit');
      part(hand,'hand',glove,0,-.075,0,.05,.145,.045);
      part(hand,'oval',glove,-side*.038,-.046,.015,.021,.045,.021,0,0,-side*.37);
      if(holdsCard&&side===-1){
        part(hand,'box',pearl,0,-.144,-.018,.095,.135,.008);
        part(hand,'box',scarlet,0,-.166,-.011,.04,.04,.005,0,0,.785);
      }
    }
    const handOf=s=>limbs.find(l=>l.side===s).hand;
    // Barkeep props ride on the hand joints. Each prop pivot is scaled to
    // nothing when it is not in use, so the loop restarts clean.
    let keep=null;
    if(barkeep){
      const copper=METAL[3],kj=pivot(handOf(1)),cj=pivot(handOf(1)),sj=pivot(handOf(1)),tj=pivot(handOf(-1)),liq=pivot(tj);
      part(kj,'round',copper,0,.055,0,.07,.06,.07,0,0,0,'trim');
      part(kj,'band',copper,0,.108,0,.035,.02,.035,0,0,0,'trim');
      part(kj,'bead',copper,0,.125,0,.014,.014,.014,0,0,0,'trim');
      part(kj,'limb',copper,0,.085,.08,.014,.075,.014,1.0,0,0,'trim');
      part(kj,'box',copper,0,.07,-.075,.012,.07,.02,0,0,0,'trim');
      part(cj,'box',pearl,0,.01,0,.09,.02,.11);
      part(sj,'box',0xe6e2d8,0,0,0,.006,.13,.006,0,0,0,'trim');
      part(sj,'bead',0xe6e2d8,0,-.065,0,.016,.012,.016,0,0,0,'trim');
      // A pale glass body from the moment the tumbler appears; the lit drink
      // rises around it from the base, and the straw stands in the body.
      part(tj,'box',pearl,0,.05,0,.058,.1,.058);
      part(liq,'box',wd.glow,0,.05,0,.064,.1,.064,0,0,0,'lit');
      part(tj,'box',pearl,.014,.1,0,.006,.13,.006,.12);
      keep={kj,cj,sj,tj,liq};
    }
    // Waiter: a round tray on the left hand with three tumblers; the third is
    // lifted off when the waiter faces the carousel.
    let tray=null;
    if(waiter){
      const tj=pivot(handOf(-1)),third=pivot(tj);
      part(tj,'band',METAL[1],0,0,0,.17,.012,.17,0,0,0,'trim');
      for(const [dx,dz] of [[.07,.03],[-.07,.03]])part(tj,'box',GLOW[i%4],dx,.045,dz,.04,.07,.04,0,0,0,'lit');
      part(third,'box',GLOW[(i+1)%4],0,.045,-.08,.04,.07,.04,0,0,0,'lit');
      tray={tj,third};
    }
    // The gold droid's bowler. The tip is a window of a 21 s loop that is
    // closed at t=0, so reduced motion and pause show the hat on.
    let hatJ=null;
    if(goldTip){
      hatJ=pivot(head);
      part(hatJ,'band',0x1b1a26,0,.045,0,.085,.07,.085,0,0,0,'trim');
      part(hatJ,'round',0x1b1a26,0,.08,0,.085,.014,.085,0,0,0,'trim');
      part(hatJ,'band',0x1b1a26,0,0,0,.13,.008,.13,0,0,0,'trim');
    }
    const phase=i*2.37;
    const scale=.963+(i%4)*.024;
    const record={animate:null,sphere:walker&&route?[route.x,.92,route.z,route.radius+.6]:[x,.92*scale,z,1.12*scale],table:-1,role:barkeep?'barkeep':waiter?'waiter':goldTip?'tip':kind,slots:[]};
    const off4=.0001;
    // Shoulder-relative arm solve in the body frame (the torso leans by p).
    const reachTo=(side,tx,ty,tz,p)=>{
      const vy=ty-.882,c=cos(p),sn=sin(p);
      return solveArm(tx-side*width,vy*c+tz*sn-.491,-vy*sn+tz*c,.311,.281);
    };
    record.animate=(t,chair,cue)=>{
      let walk=0,step=0,direction=1,station=0;
      if(route){
        // Constant-radius promenade, with tangent headings and gradual turns.
        const beat=t*route.speed+phase;
        const distance=route.range*sin(beat);
        const angle=route.mid+distance/route.radius;
        x=route.x+route.radius*sin(angle);
        z=route.z+route.radius*cos(angle);
        direction=1-2*smooth(.5-3.5*cos(beat));
        if(waiter)station=smooth((Math.abs(sin(beat))-.9)/.1);
        yaw=angle+pi/2+pi*(1-direction)/2;
        walk=Math.min(1,2.9*Math.abs(cos(beat)));
        step=distance*(skirted?7.61:5.68)/scale;
      }
      // A guest crossing the next row's aisle can be directly behind the
      // camera. Hide that intersecting body only during the seated view.
      const near=walker&&chair&&Math.abs(z-chair.z-1.96)<.85&&Math.abs(x-chair.x)<1.42;
      shadow.set(x,walker?.008:.043,z,0,yaw,0,near?.00001:scale);
      const stride=walk*direction*sin(step),weight=cos(step)*walk,bob=(skirted?.013:.032)*stride**2;
      root.set(x,(walker?.003:.032)-bob*scale,z,0,yaw,0,near?.00001:scale);
      if(skirted)skirt.set(0,.976,0,.057*stride,0,.044*weight);
      const cycle=(t/(4.2+(i%5)*.37)+i*.618)%1;
      const active=(dealer||guest)&&chair&&tables[i].id===chair.id;
      const age=active&&cue?cue.age:-1;
      const action=age>=0?cue.kind:'';
      // Cue age belongs to the table, independent of the hall's animation
      // clock. Each flourish returns to the same underlying idle motion.
      const flourish=age>=0?smooth(age/.21)*(1-smooth((age-.35)/.55)):0;
      const toss=action==='roll'?flourish:0,spin=action==='spin'?flourish:0;
      const welcome=action==='pay'?flourish:0,level=action==='push'?flourish:0;
      const bow=action==='loss'?flourish:0;
      const slide=action==='deal'?smooth(age/.26)*(1-smooth((age-.32)/.47)):0;
      const idle=smooth((cycle-.08)/.28)*(1-smooth((cycle-.45)/.32));
      const deal=dealer?(active?.28:1)*idle*(1-flourish)+slide:0;
      const gesture=guest?smooth((cycle-.26)/.21)*(1-smooth((cycle-.64)/.24)):0;
      const sweep=spin*(smooth(age/.52)*2-1);
      const bk=barkeep?LOOPS.barkeep(t,i):null;
      const tip=goldTip?win(cyc(t,21,i,.6,.95),.46,.52,.05):0;
      const pitch=.044+.102*deal+.105*bow-.055*welcome+.037*toss+(bk?bk.lean:0);
      const glance=sin(t*.83+phase)*(active?.164:.389);
      body.set(.018*weight,.882+.005*sin(t*2.14+phase),0,pitch,
        .119*sin(t*.78+phase)+.19*sweep+.092*stride,.021*sin(t+phase)+.049*level);
      head.set(0,.755,.012,.065+.188*deal+.155*bow-.079*welcome+.039*sin(t*1.2+phase)+.12*tip,
        glance*(1-flourish)+.102*sweep+(bk?bk.turn:0),.042*sin(t*.61+phase)-.129*level);
      look(t,welcome-.61*bow);
      if(hatJ)hatJ.set(0,.13+.09*tip,-.01,-.5*tip);
      for(const {side,upper,fore,hand,thigh,shin,foot} of limbs){
        // Keep the planted sole level and take the vertical motion in the
        // knee. During a reversal only the foot advancing locally is lifted.
        const liftFoot=Math.max(0,side*weight),reach=(skirted?.104:.178)*Math.asin(.959*side*stride);
        const down=.895-bob-.056-.083*liftFoot**2;
        const bend=Math.acos(Math.min(1,Math.hypot(reach,down)/.842));
        const hip=-bend-Math.atan2(reach,down);
        thigh.set(side*.084,.895,0,hip);
        shin.set(0,-.421,0,2*bend);
        foot.set(0,-.421,0,-hip-2*bend+.134*liftFoot);
        if(dealer){
          // Two-link shoulder/elbow solve keeps the wrist over the felt as
          // the dealer presents the card. Tiny changes in yaw fan it outward.
          const left=side===-1;
          const lift=left?deal:spin+toss;
          const open=welcome+.44*level;
          const reach=.286+.174*lift+.066*open;
          const drop=.303+.014*lift+.016*sin(t*1.6+phase+side)-.26*open-
            (left?0:.12*spin+.21*toss*(1-smooth((age-.17)/.23)));
          const dist=Math.hypot(reach,drop),a=.311,b=.281;
          const alpha=Math.acos(T.MathUtils.clamp((a*a+dist*dist-b*b)/(2*a*dist),-1,1));
          const beta=Math.acos(T.MathUtils.clamp((dist*dist-a*a-b*b)/(2*a*b),-1,1));
          const pitch=alpha-Math.atan2(reach,drop);
          const fan=left?.24*slide:-.57*sweep+.21*toss;
          upper.set(side*width,.491,0,pitch,-side*(.37-.24*lift-.87*open)+fan);
          fore.set(0,-a,0,-beta);
          hand.set(0,-b,0,-pi/2-pitch+beta-.042+.22*toss,.14*side+.43*sweep,side*1.31*open);
        }else if(barkeep){
          const sol=side===1?reachTo(1,...bk.r,pitch):reachTo(-1,...bk.l,pitch);
          upper.set(side*width,.491,0,sol.pitch,sol.yaw);
          fore.set(0,-.311,0,-sol.bend);
          // The hand stays level to carry the kettle and glass; while wiping
          // it follows the forearm so the sweep stays smooth.
          hand.set(0,-.281,0,-pi/2-(1-.85*bk.wipe)*(sol.pitch-sol.bend+pitch));
        }else if(waiter&&side===-1){
          const sol=reachTo(-1,-.18,1.12,.32,pitch);
          upper.set(-width,.491,0,sol.pitch,sol.yaw);
          fore.set(0,-.311,0,-sol.bend);
          hand.set(0,-.281,0,-pi/2-sol.pitch+sol.bend-pitch);
        }else{
          const raise=side===1?gesture*(1-flourish)+spin+toss+welcome:.52*welcome;
          const up=side===1?tip:0,swing=.34*side*stride-.055-.18*raise-.9*up;
          const bend=walker?-.21:-.83-.96*raise+.13*sin(t+phase+side);
          if(waiter&&station>0){
            // The right hand reaches inward, toward the carousel, at the stops.
            const sol=reachTo(1,.12,1.1,.52,pitch);
            upper.set(side*width,.491,0,swing+(sol.pitch-swing)*station,sol.yaw*station,side*.134*(1-station));
            fore.set(0,-.311,0,bend*(1-station)-sol.bend*station);
            hand.set(0,-.281,0,-.14+(-pi/2-sol.pitch+sol.bend-pitch+.14)*station);
          }else{
            upper.set(side*width,.491,0,swing,0,side*(.134+.33*raise));
            fore.set(0,-.31,0,bend-.8*up);
            hand.set(0,-.28,0,-.14);
          }
        }
      }
      if(keep){
        const off=.0001,{kj,cj,sj,tj,liq}=keep;
        kj.set(0,-.075,0,pi/2+bk.tilt,0,0,Math.max(bk.kettle,off));
        cj.set(0,-.075,0,pi/2,0,0,Math.max(bk.cloth,off));
        sj.set(0,-.09,0,pi/2+.15,0,0,Math.max(bk.spoon,off));
        tj.set(0,-.075,0,pi/2,0,0,Math.max(bk.glass,off));
        liq.set(0,.008,0,0,0,0,1,Math.max(bk.liquid,.001));
      }
      if(tray){
        tray.tj.set(0,-.06,0,pi/2+.04);
        tray.third.set(0,0,0,0,0,0,Math.max(1-station,off4));
      }
    };
    // Joints the tests sweep: the gold droid's hat and the waiter's tray.
    record.hat=hatJ;record.tray=tray?tray.tj:null;
    actors.push(record);
    return record;
  }

  // The gallery's compact figures share the same instance batches as hosts.
  // Seated knees bend under the rail. Their hands arc out over the baize, and
  // glasses counterrotate at the wrist so they stay upright during a toast.
  function reveler(x,z,i,yaw,seated=false,table=-1){
    const wd=wardrobe(i,'hall'),[cloth0,under0]=wd.pal;
    const jacket=wear(shade(cloth0,i,5,.12),wd.tile),skin=wd.skin;
    const droid=i%6===0,robe=wd.arch==='robe'||wd.arch==='gownA'||wd.arch==='gownM',drink=i%3!==1;
    const accent=[0xff74ce,0x97fff3,0xffc762,0xb4ff74][i%4],metal=droid?gold:wd.metal;
    owner=actors.length;
    const root=pivot(),chest=pivot(root),head=pivot(chest);
    const phase=i*2.39996,height=.94+.024*(i%6);
    const width=(robe?.173:.192)+.008*(i%4);
    root.set(x,seated?.623:.032,z,0,yaw);
    // The seat cushion ends at .585 m. Stop the shin short of the pedestal
    // and tuck one foot back a little under the chair.
    part(root,'contact',0x0b0819,0,seated?-.587:-.024,seated?.214:0,.398,.292,1,-pi/2,0,0,'shade');
    if(seated&&robe){
      part(root,'oval',jacket,0,.016,.126,.193,.101,.238,.247);
      part(root,'limb',jacket,0,-.155,.244,.19,.297,.112,.157);
      part(root,'band',metal,0,-.292,.222,.202,.022,.114,.157,0,0,'trim');
    }else if(!seated&&robe){
      part(root,'gownA',jacket,0,.47,0,.236,.805,.187);
      part(root,'band',metal,0,.082,0,.241,.031,.191,0,0,0,'trim');
    }
    for(const side of [-1,1]){
      const leg=side*(robe?.066:.087),tuck=side*(i%2?1:-1);
      const ankle=seated?.206+.032*tuck:0;
      if(seated){
        if(!robe){
          part(root,'limb',ink,leg,.001,.121,.088,.35,.096,-1.198);
          part(root,'bead',ink,leg,-.059,.272,.079,.084,.082);
        }
        part(root,'limb',robe?skin:ink,leg,-.29,(.269+ankle)/2,robe?.055:.071,.478,.069,
          Math.atan2(.269-ankle,.465));
      }else if(!robe){
        part(root,'limb',ink,leg,.256,0,.07,.429,.076);
        part(root,'limb',ink,leg,.658,0,.08,.436,.086);
      }
      const sole=seated?-.589:0;
      part(root,'shoe',ink,leg,sole+.045,ankle+.054,.05,.07,.2,0,.116*side);
      part(root,'box',metal,leg,sole+.091,ankle+.067,.058,.014,.036,.217,0,0,'trim');
    }
    part(chest,'torsoSuit',jacket,0,.258,0,width,.29,.142);
    part(chest,'band',robe?metal:ink,0,.055,0,width*.842,.105,.116,0,0,0,robe?'trim':'cloth');
    part(chest,'bead',robe?skin:pearl,0,.41,.112,.092,.147,.047,.136);
    if(!robe)part(chest,'bead',ink,0,.487,.148,.063,.035,.018);
    part(chest,'band',droid?gold:skin,0,.573,0,.059,.136,.061);
    const look=portrait(head,i,droid,robe,skin,wd,jacket&0xffffff,false);
    for(const side of [-1,1]){
      part(chest,'box',robe?metal:ink,side*.068,.411,.126,robe?.024:.047,.247,.021,.08,0,-side*.42);
      part(chest,'box',metal,side*.081,.445,-.119,.167,.013,.018,0,.231*side,side*.33,'trim');
      if(!robe)part(chest,'bead',scarlet,side*.028,.488,.153,.039,.023,.017,0,0,.24*side);
    }
    part(chest,'box',accent,0,robe?.369:.491,.166,.031,.031,.012,0,0,pi/4,'lit');
    part(chest,'bead',accent,0,.417,-.137,.021,.037,.015,0,0,0,'lit');
    const arms=[];
    for(const s of [-1,1]){
      const upper=pivot(chest),elbow=pivot(upper),wrist=pivot(elbow);
      part(upper,'limb',jacket,0,-.12,0,.08,.3,.08);
      part(elbow,'limb',robe?skin:jacket,0,-.13,0,.062,.284,.066);
      part(elbow,'band',metal,0,-.232,0,.056,.029,.059,0,0,0,'trim');
      part(elbow,'box',accent,s*.049,-.234,.013,.015,.022,.029,0,0,0,'lit');
      part(wrist,'hand',droid?gold:skin,0,-.065,.012,.052,.12,.05);
      part(wrist,'bead',droid?gold:skin,-s*.036,-.003,.039,.021,.034,.023,-.314);
      if(s===1&&drink){
        // A plain tumbler with a straw: no stem, no garnish.
        part(wrist,'box',accent,0,.1,.037,.05,.09,.05,0,0,0,'lit');
        part(wrist,'box',pearl,.012,.17,.037,.005,.08,.005,.12);
      }
      arms.push({s,upper,elbow,wrist});
    }
    const record={animate:null,sphere:[x,seated?.9:.92,z,1.12],table,role:'reveler',slots:[]};
    record.animate=t=>{
      const beat=(t/(5.25+(i%9)*.49)+i*.384)%1;
      const cheer=smooth((beat-.38)/.095)*(1-smooth((beat-.585)/.145));
      const sway=sin(1.22*t+phase),nod=sin(3.4*t+phase)*(.64+.36*sin(t+phase));
      const glance=smooth((sin(t*.68+phase)-.29)/.71)*(1-cheer);
      const lean=(seated?.159:.069)-.159*cheer+.046*sway;
      chest.set(0,(seated?.033:.831)+(!seated?.026:0)*cheer,.015,
        lean,.139*sway,.053*sin(t+phase),height);
      head.set(0,.729,0,.085+.092*nod-.205*cheer-.083*glance,.37*sin(t*.97+phase)+(i%2?.42:-.42)*glance,.07*sway);
      look(t,cheer);
      for(const {s,upper,elbow,wrist} of arms){
        const lift=cheer*(s===1?1:drink?.22:.89)+(s<0?.16:0)*glance*(.69+.31*nod);
        const toast=s===1&&drink;
        const rest=seated?.904:.34;
        const shoulder=-rest-lift*((toast?1.69:2.01)-rest+.135*nod)+.126*sway*s;
        const bend=toast?-1.73+.36*lift:-(seated?1.01:.68)-lift*.5;
        upper.set(width*s,.478,0,shoulder,-s*.143,s*(.13+.41*lift));
        elbow.set(0,-.289,0,bend);
        wrist.set(0,-.266,0,-shoulder-bend-lean,0,-s*.44*lift);
      }
    };
    actors.push(record);
    return record;
  }

  const {back,width,centers,landmarks,free,reserve}=plan;
  const wide=centers.length>1?Math.abs(centers[0].x-centers[1].x)>6:width>14;
  const cardTables=new Set(['blackjack','baccarat','war','high','higher','color','draw','holdem','omaha','three','stud','pai']);
  let visitor=59;
  // One barkeep serves from in front of the back shelf, next to the entrance
  // gap. reserve() rather than free(): free() rejects the strip behind the
  // bar patrons. A service point from the floor plan, if present, wins.
  const service=plan.service?.[0];
  if(plan.entrance&&width>=12){
    const x=service?service.x:(-2+.5)*width/7,z=service?service.z-.38:back+1.14;
    reserve(x,z,.5);figure(x,z,200,'barkeep',0);
  }
  tables.forEach(({x,z,r,id},i)=>{
    if(id==='slots')figure(x-1.31,z-1.03,i,'guest',.68).table=i;
    else figure(x,z-1.144,i,'dealer',0,null,cardTables.has(id)).table=i;
    if(i%3===1){
      const side=i%2?1:-1,px=x+side*(r+.01),pz=z-1.26;
      if(free(px,pz,.42)){
        reserve(px,pz,.42);
        figure(px,pz,i+30,'patron',-side*.95).table=i;
      }
    }
    // Match the actual six chair arcs and leave the player's approach open.
    const base=i%2?-1:1;
    const occupied=wide?[base*1.02,-base*1.69]:[base*1.02];
    if((wide&&i%3===0)||(!wide&&i%5===0))occupied.push(-base*1.02);
    for(const a of occupied)reveler(x+sin(a)*(r+.19),z+cos(a)*1.27,visitor++,a+pi,true,i);
  });
  function patron(x,z,yaw){
    if(!free(x,z,.46))return false;
    reserve(x,z,.46);
    reveler(x,z,visitor++,yaw);
    return true;
  }
  // A pair at the bar, others following the spin of each carousel or reel.
  for(const f of landmarks){
    for(const side of [-1,1]){
      if(f.kind==='machines')patron(f.x+side*.54,f.z+f.r+.52,pi+side*.27);
      else {
        const a=side*1.12+f.i*.82;
        patron(f.x+sin(a)*(f.r+.52),f.z+cos(a)*(f.r+.52),a+pi);
      }
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i===0&&plan.entrance?4:i*(width-3)*.45;
    for(const side of [-1,1])patron(x+side*.59,back+(service?2.0:1.68)+.12*cos(i+side),-side*1.9);
  }
  // Fit visitors beside actual floor machines. Every sixth bay is a column.
  const bays=Math.floor((plan.max-back)/1.2);
  for(const side of [-1,1]){
    const count=wide?8:5;
    for(let i=0;i<count;i++){
      const j=Math.floor(2+(bays-4)*(i+(side>0?.4:0))/count);
      patron(side*(width-2.26),back+(j+(j%6?0:1))*1.2,side*pi/2);
    }
  }
  // Find open stretches of the curved paths once, at room construction. A
  // 0.56 radius with samples <= 0.18 apart leaves at least 0.47 at every
  // point of the arc. Reserve the entire route before choosing another.
  function promenade(anchor,base,start,role=null){
    // The waiter's circuit can be crowded out by the patrons already standing
    // at the carousel, so it may widen the ring; other walkers never do.
    for(const widen of role?[0,.45,.9]:[0]){
      const radius=base+widen;
      for(let attempt=0;attempt<12;attempt++){
        const mid=start+attempt*2.399963;
        const range=attempt<5?2.55:attempt<9?1.84:1.21;
        const n=Math.ceil(2*range/.18);
        const samples=[];
        for(let j=0;j<=n;j++){
          const angle=mid+(2*j/n-1)*range/radius;
          const x=anchor.x+sin(angle)*radius,z=anchor.z+cos(angle)*radius;
          if(!free(x,z,.56))break;
          samples.push({x,z});
        }
        if(samples.length!==n+1)continue;
        for(const p of samples)reserve(p.x,p.z,.56);
        const speed=(.91+.073*(visitor%5))/range;
        figure(anchor.x,anchor.z,visitor++,'walker',0,{x:anchor.x,z:anchor.z,mid,radius,range,speed},false,role);
        return true;
      }
    }
    return false;
  }
  let walkersLeft=wide?22:14;
  for(const f of landmarks)if(promenade(f,f.r+1.44,f.i*1.61,f.kind==='drinks'?'waiter':null))walkersLeft--;
  // Spread the walkers among all salons even on a phone with a long floor.
  const order=tables.map((p,i)=>({p,i})).sort((a,b)=>a.i%5-b.i%5);
  for(const {p,i} of order){
    if(!walkersLeft)break;
    if(promenade(p,3.22,(i+.5)*2.399963))walkersLeft--;
  }
  for(const group of batches.values()){
    const {items,type,finish}=group;
    // Cloth batches get their own geometry copy carrying the per-instance
    // fabric tile (the top byte of each tint); other finishes share shapes.
    let geometry=shapes[type];
    if(finish==='cloth'){
      // The cloth family's preset reads aFinish on every geometry it draws.
      geometry=S.finishAttr(geometry.clone(),'cloth');
      geometry.setAttribute('aTile',new T.InstancedBufferAttribute(Float32Array.from(items,p=>p.tint>>>24),1));
    }
    const mesh=new T.InstancedMesh(geometry,mat[finish],items.length);
    mesh.name='guest '+type+' '+finish;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    items.forEach(({tint},i)=>mesh.setColorAt(i,color.set(tint&0xffffff)));
    group.mesh=mesh;
  }
  function everyone(seconds,chair,cue){
    for(const {animate} of actors)animate(seconds,chair,cue);
    for(const {items,mesh} of batches.values()){
      for(let i=0;i<items.length;i++){
        const p=items[i];
        mesh.setMatrixAt(i,out.multiplyMatrices(p.joint.world,p.localMatrix));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  const hook=gate(T,world,batches.values(),actors,everyone,chair=>tables.findIndex(p=>p.id===chair.id));
  function update(seconds,chair,cue=null){hook.request(seconds,chair,cue);}
  update(0);
  update.crowd={actors,gate:hook};
  return update;
}
