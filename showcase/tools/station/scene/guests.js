// Art Deco visitors and table hosts. The active host mirrors brief visual cues.
// No connection to the player's hand, play chips, accounts or studio activity.
export function guests(T,world,tables,plan){
  const pi=Math.PI,cos=Math.cos,sin=Math.sin;
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const gold=0xffbe57,ink=0x141327,pearl=0xfff5dc,scarlet=0xba1539,ice=0x77fbff;
  const jacquard=[0x263e89,0xbe195a,0x11757a,0x61318b,0xb52636,0x21649a,0x80125c];
  const tones=[0xc68660,0x8f4f38,0xf5c092,0xa55938,0xe1a175,0x653830,0xe0ac8c];
  const hair=[0x281421,0x491635,0xa44422,0x251327,0x522c21,0x171732,0xe2c5bc];
  const contact=new T.CircleGeometry(1,12);
  const fade=new Float32Array(contact.getAttribute('position').count*4);
  // Feather the ellipse from its centre. One instanced pass grounds the
  // walkers without running a full shadow map on the entire hall.
  fade.set([1,1,1,.63]);
  contact.setAttribute('color',new T.BufferAttribute(fade,4));
  const shapes={
    contact,
    mask:new T.LatheGeometry([[.13,-1],[.65,-.78],[.96,-.27],[1,.28],[.83,.77],[.06,1]].map(([r,y])=>new T.Vector2(r,y)),10),
    oval:new T.SphereGeometry(1,8,4),
    bead:new T.SphereGeometry(1,4,3),
    tube:new T.CylinderGeometry(.76,1,1,7),
    box:new T.BoxGeometry(),
    cone:new T.CylinderGeometry(.99,.52,1,7)
  };
  const mat={
    shade:new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}),
    cloth:new T.MeshStandardMaterial({roughness:.77}),
    trim:new T.MeshStandardMaterial({roughness:.32,metalness:.58}),
    lit:new T.MeshBasicMaterial({toneMapped:false})
  };
  const batches=new Map(),actors=[];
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
  function part(joint,type,tint,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,finish='cloth'){
    if(type==='round')type='oval';
    else if(type==='oval'&&w<.08)type='bead';
    const key=type+finish;
    if(!batches.has(key))batches.set(key,{type,finish,items:[]});
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(pitch,yaw,roll,'YXZ');
    temp.updateMatrix();
    batches.get(key).items.push({joint,tint,localMatrix:temp.matrix.clone()});
  }
  // The same visors, profiles and eye rigs appear at the tables and in the
  // crowd. Fine details are saved for the characters that face the camera.
  function portrait(head,i,droid,robe,skin,hairTone,accent,close){
    const lids=pivot(head),voice=pivot(head);
    const glow=[ice,0xff8ecd,0xffc85e,0x91ffd8][i%4],style=Math.floor(i/2)%4;
    if(droid){
      const shell=[pearl,gold,0x72cce9,0xed8e87][i%4];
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
      const lip=robe?0xac1741:0x803b32,detail=close?'round':'bead';
      part(head,'mask',skin,0,.003,0,.12,.143,.116);
      part(head,detail,skin,0,-.024,.113,.019,.032,.021);
      part(voice,detail,lip,0,0,.098,.034,.01,.011);
      if(close)part(voice,'box',pearl,0,.002,.109,.043,.005,.003);
      // The back of the coiffure is visible to players at adjacent tables.
      part(head,'oval',hairTone,0,.076,-.038,.134,.11,.125);
      part(head,'bead',hairTone,0,.001,-.079,.145,.143,.086);
      const flow=style%2?1:-1;
      part(head,detail,hairTone,flow*.04,.105,.064,.093,.06,.064,.17,0,flow*.32);
      if(close&&style!==2){
        part(head,'round',hairTone,-flow*.072,.103,.039,.068,.064,.071,.13,0,flow*.46);
        if(i%3===1)part(head,'round',gold,flow*.085,.091,.102,.036,.009,.01,0,flow*.46,-flow*.42);
      }
      if(robe&&style===0){
        part(head,'oval',hairTone,0,.176,-.062,.09,.093,.09);
        part(head,'bead',gold,0,.144,-.051,.091,.022,.092);
        part(head,'bead',glow,-.076,.174,.012,.031,.086,.029,.14,0,.59,'lit');
      }else if(robe&&style===1){
        part(head,'oval',hairTone,0,-.036,-.074,.151,.146,.094);
        for(const s of [-1,1])part(head,'bead',hairTone,s*.116,-.019,-.024,.049,.13,.068,0,0,.116*s);
      }else if(style===2){
        for(let j=-2;j<=2;j++)part(head,'bead',hairTone,.05*j,.152-.009*j*j,.022,.071,.077,.089,.09,0,.25*j);
        if(robe)part(head,'tube',gold,0,.088,0,.143,.015,.132,0,0,.127);
      }else if(robe){
        part(head,'oval',hairTone,.045,.035,-.164,.085,.148,.067,-.2);
        part(head,'bead',gold,.02,.099,-.142,.086,.036,.084);
        part(head,'bead',glow,-.099,.081,.084,.021,.039,.023,.112,0,.8,'lit');
      }else if(!robe&&style===3){
        part(head,detail,hairTone,0,-.108,.055,.084,.047,.058);
        for(const s of [-1,1])part(head,'bead',hairTone,s*.019,-.044,.1,.031,.012,.012,0,.26*s,-.206*s);
      }
      if(!close&&!robe&&i%4===0){
        part(head,'tube',accent,0,.195,0,.127,.147,.129);
        part(head,'bead',gold,0,.137,.01,.173,.022,.172);
      }
      for(const s of [-1,1]){
        part(head,'bead',skin,s*.111,-.012,0,.022,.036,.025);
        part(head,'bead',hairTone,s*.106,.048,.004,.023,.069,.06);
        if(robe){
          part(head,'bead',gold,s*.12,-.044,.022,.018,.018,.016);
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
        part(head,'box',hairTone,s*.05,.037,.102,.055,.012,.012,0,s*.4,-s*.045);
      }
    }
    const phase=i*2.397,period=3.04+(i%7)*.37;
    return (t,expression=0)=>{
      const blink=Math.abs((t+phase+.62)%period-.135);
      lids.set(0,(droid?.016:.004)+.003*expression,0,0,0,0,1,.06+.94*smooth(blink/.086));
      const speaking=smooth((sin(.94*t+phase)-.56)/.44)*(.5+.5*sin(17*t+phase));
      voice.set(0,(droid?-.086:-.066)+.005*expression,0,0,0,0,1,.87+.45*expression+.63*speaking);
    };
  }

  function figure(x,z,i,kind,yaw=0,route=null,holdsCard=false){
    const dealer=kind==='dealer',walker=kind==='walker',guest=kind==='guest';
    const droid=i%5===2||i%7===3,gown=!droid&&i%2===1&&(!walker||i%4===1);
    const ivory=!gown&&i%4===0,accent=jacquard[(3*i+2)%7],suit=ivory?pearl:accent;
    const skin=droid?gold:tones[i%7],hairTone=hair[i%7],glove=droid?0x334661:pearl;
    const root=pivot(),body=pivot(root),head=pivot(body);
    const width=(gown?.166:.185)+.008*(i%4);
    const skirt=pivot(root),shadow=pivot();
    part(shadow,'contact',0x0b0819,0,0,0,.427,.316,1,-pi/2,0,0,'shade');
    const limbs=[];
    // Jacket, silk shirtfront, pointed lapels, cummerbund and bow tie.
    part(body,'cone',suit,0,.297,0,width,.49,.137);
    part(body,'tube',suit,0,.095,0,width*.884,.224,.119);
    part(body,'oval',suit,0,.489,0,width*1.103,.089,.12);
    part(body,'tube',skin,0,.583,0,.055,.13,.057);
    part(body,'oval',gown?ink:pearl,0,.424,.093,.08,.129,.029);
    part(body,'tube',ink,0,.19,0,.15,.065,.115);
    part(body,'box',gold,0,.192,.111,.065,.045,.018,0,0,0,'trim');
    for(const side of [-1,1]){
      part(body,'box',gown?gold:ink,side*.067,.417,.111,.035,.25,.02,.09,0,-side*.415);
      part(body,'oval',gown?gold:scarlet,side*.023,.519,.135,.029,.024,.015,0,0,-side*.26);
      part(body,'box',gold,side*.082,.436,-.109,.168,.013,.013,0,side*.24,side*.32);
      if(droid)part(body,'box',ice,side*.121,.344,.093,.021,.102,.016,0,side*.53,side*.08,'lit');
    }
    if(gown){
      part(skirt,'tube',suit,0,-.471,0,.264,.954,.215);
      part(skirt,'tube',gold,0,-.929,0,.268,.035,.217,0,0,0,'trim');
    }
    // Pearl buttons and a narrow medal over the breast pocket.
    for(const y of [.241,.286,.331])part(body,'box',gold,0,y,.114,.019,.019,.012,0,0,0,'trim');
    part(body,'box',gold,-.116,.47,.106,.066,.019,.011,0,0,0,'trim');
    const look=portrait(head,i,droid,gown,skin,hairTone,suit,dealer||guest);
    part(body,'tube',ink,0,.554,0,.085,.042,.089);
    part(body,'box',droid?ice:gold,-.116,.436,.117,.036,.036,.018,0,0,pi/4,'lit');
    for(const side of [-1,1]){
      const upper=pivot(body),fore=pivot(upper),hand=pivot(fore),thigh=pivot(root),shin=pivot(thigh),foot=pivot(shin);
      limbs.push({side,upper,fore,hand,thigh,shin,foot});
      if(!gown){
        part(thigh,'tube',ink,0,-.209,0,.082,.456,.084);
        part(shin,'cone',ink,0,-.192,0,.073,.428,.078);
        part(foot,'oval',ink,0,.001,.043,.078,.061,.143);
        part(foot,'box',ink,0,-.043,.042,.107,.025,.19);
        part(foot,'box',gold,0,.039,.065,.069,.013,.037,.23);
      }else{
        part(foot,'oval',ink,0,0,.056,.066,.052,.14);
      }
      part(upper,'bead',gold,0,.051,0,.076,.025,.087);
      part(upper,'box',droid?ice:gold,side*.052,-.049,0,.017,.022,.051);
      part(upper,'oval',suit,0,0,0,.078,.074,.082);
      part(upper,'cone',suit,0,-.145,0,.067,.31,.071);
      part(fore,'oval',droid?gold:suit,0,0,0,.052,.059,.054);
      part(fore,'cone',gown?ink:suit,0,-.136,0,.059,.28,.063);
      part(fore,'tube',gold,0,-.24,0,.049,.033,.052,0,0,0,'trim');
      part(fore,'tube',glove,0,-.272,0,.047,.044,.049);
      part(fore,'box',droid?ice:accent,0,-.238,.046,.027,.022,.013,0,0,0,'lit');
      part(hand,'oval',glove,0,-.057,0,.048,.08,.029);
      part(hand,'oval',glove,-side*.038,-.046,.015,.021,.045,.021,0,0,-side*.37);
      if(holdsCard&&side===-1){
        part(hand,'box',pearl,0,-.144,-.018,.095,.135,.008);
        part(hand,'box',scarlet,0,-.166,-.011,.04,.04,.005,0,0,.785);
      }
    }
    const phase=i*2.37;
    const scale=.963+(i%4)*.024;
    actors.push((t,chair,cue)=>{
      let walk=0,step=0,direction=1;
      if(route){
        // Constant-radius promenade, with tangent headings and gradual turns.
        const beat=t*route.speed+phase;
        const distance=route.range*sin(beat);
        const angle=route.mid+distance/route.radius;
        x=route.x+route.radius*sin(angle);
        z=route.z+route.radius*cos(angle);
        direction=1-2*smooth(.5-3.5*cos(beat));
        yaw=angle+pi/2+pi*(1-direction)/2;
        walk=Math.min(1,2.9*Math.abs(cos(beat)));
        step=distance*(gown?7.61:5.68)/scale;
      }
      // A guest crossing the next row's aisle can be directly behind the
      // camera. Hide that intersecting body only during the seated view.
      const near=walker&&chair&&Math.abs(z-chair.z-1.96)<.85&&Math.abs(x-chair.x)<1.42;
      shadow.set(x,walker?.008:.043,z,0,yaw,0,near?.00001:scale);
      const stride=walk*direction*sin(step),weight=cos(step)*walk,bob=(gown?.013:.032)*stride**2;
      root.set(x,(walker?.003:.032)-bob*scale,z,0,yaw,0,near?.00001:scale);
      if(gown)skirt.set(0,.976,0,.057*stride,0,.044*weight);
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
      const pitch=.044+.102*deal+.105*bow-.055*welcome+.037*toss;
      const glance=sin(t*.83+phase)*(active?.164:.389);
      body.set(.018*weight,.882+.005*sin(t*2.14+phase),0,pitch,
        .119*sin(t*.78+phase)+.19*sweep+.092*stride,.021*sin(t+phase)+.049*level);
      head.set(0,.755,.012,.065+.188*deal+.155*bow-.079*welcome+.039*sin(t*1.2+phase),
        glance*(1-flourish)+.102*sweep,.042*sin(t*.61+phase)-.129*level);
      look(t,welcome-.61*bow);
      for(const {side,upper,fore,hand,thigh,shin,foot} of limbs){
        // Keep the planted sole level and take the vertical motion in the
        // knee. During a reversal only the foot advancing locally is lifted.
        const liftFoot=Math.max(0,side*weight),reach=(gown?.104:.178)*Math.asin(.959*side*stride);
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
        }else{
          const raise=side===1?gesture*(1-flourish)+spin+toss+welcome:.52*welcome;
          upper.set(side*width,.491,0,.34*side*stride-.055-.18*raise,0,side*(.134+.33*raise));
          fore.set(0,-.31,0,walker?-.21:-.83-.96*raise+.13*sin(t+phase+side));
          hand.set(0,-.28,0,-.14);
        }
      }
    });
  }

  // The gallery's compact figures share the same instance batches as hosts.
  // Seated knees bend under the rail. Their hands arc out over the baize, and
  // glasses counterrotate at the wrist so they stay upright during a toast.
  const silks=[0x39e0df,0x742a9b,0xe73d6a,pearl,0x0a8193,0xd3872d,0x3553b5,0x129469,0xca2647];
  function reveler(x,z,i,yaw,seated=false){
    const jacket=silks[i%silks.length],skin=tones[i%tones.length];
    const drink=i%3!==1,droid=i%6===0,robe=i%3===1;
    const accent=[0xff74ce,0x97fff3,0xffc762,0xb4ff74][i%4];
    const root=pivot(),chest=pivot(root),head=pivot(chest);
    const phase=i*2.39996,height=.94+.024*(i%6);
    const width=(robe?.173:.192)+.008*(i%4);
    root.set(x,seated?.623:.032,z,0,yaw);
    // The seat cushion ends at .585 m. Stop the shin short of the pedestal
    // and tuck one foot back a little under the chair.
    part(root,'contact',0x0b0819,0,seated?-.587:-.024,seated?.214:0,.398,.292,1,-pi/2,0,0,'shade');
    if(seated&&robe){
      part(root,'oval',jacket,0,.016,.126,.193,.101,.238,.247);
      part(root,'tube',jacket,0,-.155,.244,.19,.297,.112,.157);
      part(root,'tube',gold,0,-.292,.222,.202,.022,.114,.157);
    }else if(!seated&&robe){
      part(root,'tube',jacket,0,.47,0,.236,.805,.187);
      part(root,'tube',gold,0,.082,0,.241,.031,.191);
    }
    for(const side of [-1,1]){
      const leg=side*(robe?.066:.087),tuck=side*(i%2?1:-1);
      const ankle=seated?.206+.032*tuck:0;
      if(seated){
        if(!robe){
          part(root,'cone',ink,leg,.001,.121,.088,.35,.096,-1.198);
          part(root,'bead',ink,leg,-.059,.272,.079,.084,.082);
        }
        part(root,'cone',robe?skin:ink,leg,-.29,(.269+ankle)/2,robe?.055:.071,.478,.069,
          Math.atan2(.269-ankle,.465));
      }else if(!robe){
        part(root,'cone',ink,leg,.256,0,.07,.429,.076);
        part(root,'tube',ink,leg,.658,0,.08,.436,.086);
      }
      const sole=seated?-.589:0;
      part(root,'bead',ink,leg,sole+.056,ankle+.042,.079,.069,.149,0,.116*side);
      part(root,'box',ink,leg,sole+.012,ankle+.042,.113,.024,.207,0,.116*side);
      part(root,'box',gold,leg,sole+.091,ankle+.067,.058,.014,.036,.217);
    }
    part(chest,'cone',jacket,0,.258,0,width,.553,.142);
    part(chest,'oval',jacket,0,.481,0,width*1.098,.08,.139);
    part(chest,'tube',robe?gold:ink,0,.055,0,width*.842,.105,.116);
    part(chest,'bead',robe?skin:pearl,0,.41,.112,.092,.147,.047,.136);
    if(!robe)part(chest,'bead',ink,0,.487,.148,.063,.035,.018);
    part(chest,'tube',droid?gold:skin,0,.573,0,.059,.136,.061);
    const look=portrait(head,i,droid,robe,skin,hair[i%7],jacket,false);
    for(const side of [-1,1]){
      part(chest,'box',robe?gold:ink,side*.068,.411,.126,robe?.024:.047,.247,.021,.08,0,-side*.42);
      part(chest,'box',gold,side*.081,.445,-.119,.167,.013,.018,0,.231*side,side*.33);
      if(!robe)part(chest,'bead',scarlet,side*.028,.488,.153,.039,.023,.017,0,0,.24*side);
    }
    part(chest,'box',accent,0,robe?.369:.491,.166,.031,.031,.012,0,0,pi/4,'lit');
    part(chest,'bead',accent,0,.417,-.137,.021,.037,.015,0,0,0,'lit');
    const arms=[];
    for(const s of [-1,1]){
      const upper=pivot(chest),elbow=pivot(upper),wrist=pivot(elbow);
      part(upper,'bead',jacket,0,-.009,0,.089,.088,.085);
      part(upper,'cone',jacket,0,-.132,0,.071,.315,.071);
      part(elbow,'bead',robe?skin:jacket,0,0,0,.056,.058,.062);
      part(elbow,'cone',robe?skin:jacket,0,-.13,0,.059,.284,.065);
      part(elbow,'tube',gold,0,-.232,0,.056,.029,.059);
      part(elbow,'box',accent,s*.049,-.234,.013,.015,.022,.029,0,0,0,'lit');
      part(wrist,'bead',droid?gold:skin,0,0,.012,.052,.062,.058);
      part(wrist,'bead',droid?gold:skin,-s*.036,-.003,.039,.021,.034,.023,-.314);
      if(s===1&&drink){
        part(wrist,'box',gold,0,.059,.037,.016,.151,.016);
        part(wrist,'cone',accent,0,.136,.037,.062,.086,.062,0,0,0,'lit');
        part(wrist,'bead',gold,.052,.174,.044,.033,.031,.013);
      }
      arms.push({s,upper,elbow,wrist});
    }
    actors.push(t=>{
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
    });
  }

  const {back,width,centers,landmarks,free,reserve}=plan;
  const wide=centers.length>1?Math.abs(centers[0].x-centers[1].x)>6:width>14;
  const cardTables=new Set(['blackjack','baccarat','war','high','higher','color','draw','holdem','omaha','three','stud','pai']);
  let visitor=59;
  tables.forEach(({x,z,r,id},i)=>{
    if(id==='slots')figure(x-1.31,z-1.03,i,'guest',.68);
    else figure(x,z-1.144,i,'dealer',0,null,cardTables.has(id));
    if(i%3===1){
      const side=i%2?1:-1,px=x+side*(r+.01),pz=z-1.26;
      if(free(px,pz,.42)){
        reserve(px,pz,.42);
        figure(px,pz,i+30,'patron',-side*.95);
      }
    }
    // Match the actual six chair arcs and leave the player's approach open.
    const base=i%2?-1:1;
    const occupied=wide?[base*1.02,-base*1.69]:[base*1.02];
    if((wide&&i%3===0)||(!wide&&i%5===0))occupied.push(-base*1.02);
    for(const a of occupied)reveler(x+sin(a)*(r+.19),z+cos(a)*1.27,visitor++,a+pi,true);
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
    for(const side of [-1,1])patron(x+side*.59,back+1.68+.12*cos(i+side),-side*1.9);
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
  function promenade(anchor,radius,start){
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
      figure(anchor.x,anchor.z,visitor++,'walker',0,{x:anchor.x,z:anchor.z,mid,radius,range,speed});
      return true;
    }
    return false;
  }
  let walkersLeft=wide?22:14;
  for(const f of landmarks)if(promenade(f,f.r+1.44,f.i*1.61))walkersLeft--;
  // Spread the walkers among all salons even on a phone with a long floor.
  const order=tables.map((p,i)=>({p,i})).sort((a,b)=>a.i%5-b.i%5);
  for(const {p,i} of order){
    if(!walkersLeft)break;
    if(promenade(p,3.22,(i+.5)*2.399963))walkersLeft--;
  }
  for(const group of batches.values()){
    const {items,type,finish}=group;
    const mesh=new T.InstancedMesh(shapes[type],mat[finish],items.length);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    items.forEach(({tint},i)=>mesh.setColorAt(i,color.set(tint)));
    world.add(mesh);
    group.mesh=mesh;
  }
  function update(seconds,chair,cue=null){
    for(const animate of actors)animate(seconds,chair,cue);
    for(const {items,mesh} of batches.values()){
      for(let i=0;i<items.length;i++){
        const p=items[i];
        mesh.setMatrixAt(i,out.multiplyMatrices(p.joint.world,p.localMatrix));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(0);
  return update;
}
