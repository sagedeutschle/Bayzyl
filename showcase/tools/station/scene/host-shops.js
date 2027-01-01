// Name, species, fur, coat. The shared host rig uses these swatches for
// limbs, the back of the head and the shop's portrait.
export const shopCast={
  disc:['Mochi','Panda',0x302938,0x127e68],
  isles:['Cove','Turtle',0x73c7a3,0x277c84],
  glyph:['Inky','Penguin',0x233265,0x5076bf],
  weave:['Brie','Mouse',0xb9a3d8,0x633975],
  shift:['Nib','Hamster',0xe69b49,0x24758b],
  cube:['Hue','Chameleon',0x7ac540,0x5945ad],
  deck:['Biscuit','Corgi',0xe38b3d,0xa82d53],
  suit:['Dot','Jumping spider',0x443365,0xa973d9],
  coil:['Slinky','Snake',0x57be74,0x217d69],
  spark:['Lumi','Axolotl',0xffb7ba,0x3568a7],
  sum:['Puff','Sheep',0x684653,0xc76338]
};

const sides=[-1,1],pi=Math.PI;
// Ears sit on their own pivot layers so they can flick (H10).
const earRig=(k,s,x,y,z)=>k.rig(s<0?'earL':'earR',[s*x,y-.09,z],'head');
const berry=0xce3857,peach=0xff9b84,milk=0xfff2d4,ice=0xc0f7ff,leaf=0x339364;
function loop(rig,x,y,z,r,weight,c){
  rig.line(Array.from({length:17},(_,j)=>{
    const a=j*pi/8;
    return [x+r*Math.cos(a),y+r*Math.sin(a),z];
  }),weight,c);
}
function bow(rig,x,y,z,c,knot){
  for(const s of sides)rig.oval(x+s*.071,y,z,.091,.065,.041,c,0,0,s*.33);
  rig.oval(x,y,z+.03,.052,.049,.035,knot);
}
function cheeks(head,x,y,z,c,base){
  for(const s of sides)head.blush(s*x,y,z,.062,.033,.021,c,base,0,s*.5);
}
// Short overlapping locks with a tufted outline, swept away from the eyes.
function ruff(h,s,x,y,z,r,color){
  for(const [drop,lean,reach] of [[.23,1.24,1.04],[-.33,1.83,.86]]){
    h.tube(x*s,y+drop*r,z,.045*r,r*.54,reach*r*1.62,color,0,0,-s*lean);
  }
}
// A whisker pad with three tapered sweeps per side.
function whiskers(k,x,y,z,c,tint=k.white){
  for(const s of sides){
    k.pad(s,x+.02,y-.004,z-.012,.052,tint);
    for(const t of [-1,0,1])
      k.head.line([[s*x,y+t*.018,z],[s*(x+.125),y+t*.035,z-.018],[s*(x+.217),y+t*.057,z-.074]],.0075,c);
  }
}

export function shops(id,k){
  const {head:h,body:b,tail,feet,arm,armL,eyes,smile,black,white,rose,gold,fur,coat}=k;

  if(id==='disc'){
    // The referee carries both sides of a Reversi counter.
    h.pelt(0,1.213,0,.501,.46,.447,white);
    for(const s of sides){
      h.pelt(.293*s,1.094,.094,.236,.219,.24,white);
      ruff(h,s,.468,1.102,.103,.112,white);
      h.oval(.049*s,1.645,.019,.057,.109,.076,white,0,0,-.54*s);
    }
    for(const s of sides){
      const e=earRig(k,s,.364,1.537,-.038);
      e.pelt(s*.364,1.537,-.038,.188,.189,.118,fur);
      e.oval(s*.397,1.569,.049,.103,.098,.05,0x725069);
      h.oval(s*.218,1.213,.357,.151,.179,.076,fur,0,s*.43,s*.54);
      h.oval(s*.061,1.058,.42,.093,.073,.051,milk);
      h.line([[s*.114,1.433,.338],[s*.15,1.449,.328],[s*.189,1.447,.316]],.014,fur);
    }
    eyes(.193,1.234,.438,.077);
    cheeks(h,.312,1.095,.353,rose,white);
    k.nose(1.116,.468,.053,black);
    h.line([[0,1.099,.474],[0,1.07,.475]],.009,black);
    smile(1.074,.473,.066);
    h.oval(.273,1.567,.263,.057,.146,.036,leaf,0,0,.35);
    h.oval(.365,1.54,.239,.102,.047,.037,0x95c541,0,0,.54);
    h.oval(.318,1.481,.278,.05,.05,.04,gold);
    bow(b,0,.749,.253,black,gold);
    armL.tube(-.42,.517,.24,.131,.131,.049,gold,pi/2);
    for(const s of sides)armL.tube(-.42,.517,.268+s*.01,.112,.112,.022,s>0?black:white,pi/2);
    armL.oval(-.449,.558,.299,.024,.032,.008,white,0,0,-.7);
    arm.oval(.433,.479,.245,.077,.079,.021,white);
    tail.pelt(-.135,.363,-.261,.149,.145,.143,white);
  }

  if(id==='isles'){
    // A little sea surveyor in a straw hat, with a rolled chart and shell.
    b.oval(0,.57,-.21,.439,.465,.263,0xb36e39);
    b.oval(0,.579,-.174,.453,.478,.113,0xffdb7d);
    b.oval(0,.568,-.305,.377,.388,.188,0x885332);
    for(let j=0;j<6;j++){
      const a=j*pi/3;
      b.oval(.249*Math.sin(a),.575+.254*Math.cos(a),-.394,.11,.131,.049,0xc48649,0,0,-a);
    }
    // Rounded hexagonal shell centre and lighter marginal scutes.
    for(let j=0;j<10;j++){
      const a=j*pi/5;
      b.oval(.411*Math.sin(a),.573+.427*Math.cos(a),-.189,.116,.064,.084,j%2?0xe59542:0xf3b655,0,0,-a);
    }
    b.line(Array.from({length:7},(_,i)=>[.168*Math.sin(i*pi/3),.573+.172*Math.cos(i*pi/3),-.476]),.016,0xf0bc6b);
    h.scales(0,1.194,0,.486,.387,.431,fur);
    for(const s of sides){
      h.oval(s*.218,1.256,.299,.151,.158,.103,0x91ddab);
      h.oval(s*.218,1.35,.343,.086,.032,.038,0x409978,0,s*.34,s*.14);
      h.oval(s*.275,1.046,.224,.15,.118,.162,0xffebb8);
    }
    h.oval(0,1.047,.133,.435,.239,.352,0xffebb8);
    h.scales(0,1.117,.301,.308,.142,.192,fur);
    eyes(.218,1.237,.404,.083);
    for(const s of sides){
      h.oval(s*.049,1.137,.487,.012,.018,.011,0x287461);
      for(const [x,y,z] of [[.362,1.237,.293],[.39,1.19,.268],[.374,1.284,.263]]){
        h.oval(s*x,y,z,.027,.022,.022,0x329974);
      }
    }
    smile(1.063,.484,.124);
    cheeks(h,.287,1.112,.39,peach,fur);
    h.oval(0,1.508,-.028,.493,.063,.447,0xefac4c,0,0,.052);
    h.tube(-.013,1.599,-.025,.236,.296,.193,0xffd477,0,0,.052);
    h.tube(-.011,1.567,-.024,.291,.299,.054,coat,0,0,.052);
    h.box(-.015,1.572,.274,.065,.065,.015,gold,0,0,pi/4);
    b.line([[-.194,.785,.192],[0,.718,.283],[.194,.785,.192]],.042,berry);
    b.oval(.119,.651,.27,.044,.111,.039,berry,0,0,.61);
    armL.tube(-.424,.56,.239,.066,.066,.407,milk,0,0,.196);
    armL.tube(-.424,.56,.239,.071,.071,.065,berry,0,0,.196);
    tail.scales(-.049,.294,-.299,.091,.073,.144,fur);
  }

  if(id==='glyph'){
    // A mittened puzzle fan with a checkerboard pocket and bobble cap.
    h.feathers(0,1.238,0,.446,.481,.421,fur);
    for(const s of sides){
      h.oval(s*.248,1.137,.018,.231,.245,.273,fur);
      ruff(h,s,.422,1.084,.062,.119,fur);
      h.oval(.17*s,1.382,.352,.091,.031,.023,fur,0,s*.25,-s*.25);
    }
    for(const s of sides){
      h.pelt(s*.151,1.163,.208,.244,.309,.236,white,0,s*.205,-s*.16);
      h.oval(s*.311,1.097,.38,.048,.028,.018,peach,0,s*.52);
    }
    eyes(.179,1.221,.445,.075);
    h.oval(0,1.034,.44,.092,.045,.07,0xee7029);
    h.oval(0,1.087,.445,.127,.057,.104,gold);
    h.oval(-.043,1.557,-.029,.388,.241,.37,0x40b7bf,0,0,.17);
    h.oval(-.02,1.513,-.012,.443,.089,.393,ice,0,0,.105);
    h.pelt(-.136,1.798,-.014,.108,.103,.108,white);
    for(let i=-2;i<=2;i++)h.oval(-.053+i*.084,1.661+i*.009,.285-.017*i*i,.014,.071,.014,ice,0,0,.14-i*.22);
    b.oval(0,.475,.203,.202,.234,.092,white);
    b.box(0,.47,.294,.239,.164,.029,fur);
    for(let i=0;i<3;i++)for(let j=0;j<2;j++)if(i%2===j)b.box((i-1)*.072,.432+j*.072,.314,.064,.064,.016,ice);
    tail.oval(0,.297,-.291,.135,.065,.157,fur,.21);
  }

  if(id==='weave'){
    // Brie's notebook, wire frames and pencil tucked behind one ear.
    h.pelt(0,1.224,0,.439,.432,.411,fur);
    for(const s of sides){
      h.pelt(s*.244,1.081,.144,.194,.17,.162,fur);
      ruff(h,s,.386,1.095,.138,.107,fur);
      h.line([[.531*s,1.469,.082],[.52*s,1.567,.087],[.439*s,1.598,.093]],.018,0xffb5c5);
    }
    h.oval(0,1.083,.231,.206,.201,.202,fur);
    for(const s of sides){
      const e=earRig(k,s,.42,1.503,-.06);
      e.pelt(s*.415,1.503,-.067,.239,.24,.134,fur);
      e.oval(s*.434,1.512,.026,.177,.18,.067,0xf293ac);
      e.oval(s*.434,1.5,.086,.098,.106,.024,0xf6afbf);
      h.pelt(s*.078,1.082,.37,.121,.109,.122,white);
      loop(h,s*.184,1.235,.46,.126,.013,coat);
      h.line([[s*.303,1.251,.458],[s*.39,1.295,.29],[s*.462,1.351,.085]],.012,coat);
    }
    eyes(.182,1.232,.388,.073);
    h.line([[-.058,1.242,.46],[0,1.267,.462],[.058,1.242,.46]],.012,coat);
    h.oval(0,1.119,.489,.057,.043,.043,rose);
    k.tooth(0,1.007,.475,.054,.064);
    smile(1.07,.497,.058);
    whiskers(k,.145,1.059,.437,coat,white);
    h.oval(-.074,1.594,-.012,.313,.125,.313,coat,0,0,.237);
    h.oval(-.117,1.727,-.026,.04,.045,.037,rose);
    h.tube(.398,1.478,.229,.031,.031,.445,gold,0,0,-.325);
    h.tube(.482,1.727,.229,.004,.032,.103,milk,0,0,-.325);
    h.oval(.498,1.776,.229,.013,.022,.013,black,0,0,-.325);
    armL.box(-.361,.505,.249,.25,.302,.087,0x23868d,0,.24,-.141);
    armL.box(-.371,.52,.293,.228,.254,.026,milk,0,.24,-.141);
    armL.box(-.346,.506,.317,.247,.291,.023,0x349db0,0,.24,-.141);
    armL.box(-.343,.524,.337,.065,.065,.021,gold,0,.24,.645);
    tail.line([[0,.36,-.2],[-.314,.19,-.32],[-.602,.271,-.283],[-.694,.524,-.293],[-.607,.647,-.267],[-.553,.563,-.25]],.033,0xee94ad);
  }

  if(id==='shift'){
    h.pelt(0,1.228,0,.469,.444,.438,fur);
    for(const s of sides){
      ruff(h,s,.464,1.034,.156,.123,milk);
      h.oval(.048*s,1.627,.096,.041,.105,.051,fur,0,0,-s*.55);
      for(let i=0;i<3;i++)h.oval(s*(.167+.029*i),1.05+.025*(i%2),.462-i*.018,.009,.009,.01,0xbc6038);
    }
    whiskers(k,.18,1.045,.445,0x8a4334,milk);
    h.oval(0,1.325,.351,.098,.258,.092,white);
    for(const s of sides){
      const e=earRig(k,s,.36,1.547,-.03);
      e.pelt(.359*s,1.547,-.034,.15,.146,.086,fur);
      e.oval(.378*s,1.561,.035,.089,.089,.054,0xf29386);
      h.pelt(.271*s,1.026,.183,.262,.205,.217,milk);
      h.oval(.302*s,1.067,.381,.081,.054,.027,peach,0,s*.31);
      h.oval(.071*s,1.072,.382,.142,.11,.098,milk);
      k.tooth(.023*s,.983,.469,.041,.061);
    }
    eyes(.184,1.245,.402,.078);
    h.oval(0,1.129,.476,.045,.03,.032,0xaa434b);
    for(const s of sides)h.line([[0,1.107,.486],[.032*s,1.055,.486],[.09*s,1.073,.48]],.011,black);
    h.oval(0,1.492,0,.461,.073,.393,berry);
    h.oval(0,1.496,0,.465,.017,.397,white);
    // Eight sliding tiles with one free corner.
    armL.box(-.365,.526,.253,.272,.272,.063,0x113354);
    for(let i=0;i<8;i++)armL.box(-.449+(i%3)*.084,.61-Math.floor(i/3)*.084,.301,.074,.074,.053,[white,gold,rose,0x72e8ce][i%4]);
    tail.pelt(-.164,.315,-.247,.115,.103,.114,milk);
  }

  if(id==='cube'){
    // Forward-looking turret eyes and a tapered spiral tail.
    h.scales(0,1.222,-.057,.442,.413,.414,fur);
    h.scales(0,1.487,-.112,.26,.268,.256,0x63b843,-.37);
    for(const s of sides)h.oval(.082*s,1.125,.469,.015,.019,.014,leaf);
    for(let i=0;i<5;i++)h.oval(0,1.682-.019*i*i,.098-.132*i,.079,.154-i*.012,.104,i%2?0x138271:0x46b49d);
    for(const s of sides){
      h.scales(.229*s,1.289,.24,.227,.226,.194,0xbddf4a);
      h.oval(.241*s,1.292,.308,.183,.175,.152,milk);
      for(let i=0;i<3;i++)h.oval(.403*s,1.166-i*.062,.19-i*.028,.055-i*.007,.035,.031,0x249871,0,s*.7);
    }
    eyes(.223,1.277,.455,.103,{turret:true});
    h.scales(0,1.049,.176,.405,.172,.309,0xbce968);
    smile(1.077,.487,.132);
    h.line([[-.024,1.031,.484],[.047,.978,.499],[.15,1.007,.495],[.14,1.029,.493]],.022,rose);
    const curl=[[0,.368,-.213],[-.332,.263,-.288],[-.59,.281,-.262],[-.715,.456,-.241],[-.657,.646,-.222],[-.513,.683,-.236],[-.424,.578,-.239]];
    tail.line(curl,.081,fur);
    for(const [i,turn] of [[2,.99],[3,.22],[4,-.8],[5,-1.7]]){
      tail.scales(...curl[i],.092,.102,.089,i%2?0x3ca674:0x94d63e,0,0,turn);
    }
    tail.line([curl.at(-1),[-.48,.477,-.214],[-.554,.515,-.177]],.059,0xbce968);
    for(let i=0;i<4;i++)armL.box(-.424+.115*(i%2),.466+.115*Math.floor(i/2),.247,.108,.108,.122,[gold,ice,berry,0x39c997][i]);
    armL.box(-.366,.523,.199,.245,.245,.058,black);
  }

  if(id==='deck'){
    // Biscuit's tall ears, warm blaze and pocket aces.
    for(const s of sides){
      const lean=s*(s<0?.45:.32);
      const e=earRig(k,s,.36,1.595,-.054);
      e.pelt(s*.36,1.595,-.054,.16,.271,.113,fur,0,0,-lean);
      e.tube(s*(.36+.158*Math.sin(Math.abs(lean))),1.726,-.056,.018,.148,.325,fur,0,0,-lean);
      ruff(h,s,.439,1.103,.116,.151,fur);
      ruff(h,s,.363,1.011,.215,.139,milk);
      e.oval(s*.377,1.639,.017,.095,.195,.072,peach,0,0,-lean);
    }
    h.pelt(0,1.21,0,.482,.449,.432,fur);
    h.oval(0,1.365,.359,.076,.264,.086,milk);
    h.pelt(0,1.037,.219,.364,.223,.241,milk);
    for(const s of sides){
      h.oval(s*.18,1.379,.371,.07,.043,.029,milk,0,s*.42,s*.19);
      h.oval(s*.103,1.063,.405,.16,.123,.115,milk);
      k.pad(s,.2,1.075,.484,.05,milk);
    }
    eyes(.207,1.23,.394,.078);
    k.nose(1.125,.515,.076,black);
    h.oval(0,.974,.47,.068,.088,.037,rose);
    h.line([[0,.989,.509],[0,.953,.506]],.006,berry);
    for(const s of sides)h.line([[0,1.082,.529],[.045*s,1.016,.525],[.125*s,1.046,.52]],.011,black);
    bow(b,0,.75,.261,black,gold);
    for(let i=-1;i<=1;i++){
      const x=-.414+i*.065,y=.574-.014*i*i,z=.246+.023*i,c=i===0?black:berry;
      armL.box(x,y,z,.137,.202,.021,white,0,0,-.3*i);
      armL.box(x+i*.01,y+.038,z+.015,.047,.047,.011,c,0,0,.784-.3*i);
    }
    tail.pelt(-.309,.373,-.218,.123,.236,.127,fur,0,0,.91);
    tail.pelt(-.447,.493,-.201,.118,.132,.107,white,0,0,.91);
  }

  if(id==='suit'){
    // Four pairs of legs. The front right leg meets the shared wave joint.
    const velvet=0x7a4e9f,lavender=0xd6b4ff;
    b.pelt(0,.514,-.235,.358,.367,.403,coat);
    for(const s of sides){
      for(let j=0;j<3;j++)b.oval(s*(.09+j*.069),.588-.08*j,-.612+.052*j,.04,.068,.023,lavender,0,-s*.4,-s*.49);
      ruff(h,s,.451,1.087,.15,.132,fur);
      h.oval(s*.184,1.414,.323,.089,.027,.029,lavender,0,s*.26,-s*.29);
    }
    b.pelt(0,.559,.025,.336,.345,.328,fur);
    b.oval(0,.54,.177,.259,.231,.214,velvet);
    for(const s of sides){
      for(let j=0;j<3;j++){
        const x=[.537,.674,.611][j],y=.515-j*.052,z=-.319+j*.288;
        b.line([[s*.202,.548,z*.613],[s*(x-.067),y+.088,z],[s*x,y,z],[s*(x+.033),.138,z+.07]],.071,fur);
        b.oval(s*x,y,z,.085,.096,.089,coat);
        feet.oval(s*(x+.033),.103,z+.089,.107,.102,.135,lavender);
      }
      const front=s===1?arm:b;
      front.line([[s*.297,.726,.047],[s*.403,.561,.276],[s*.37,.421,.431]],.079,fur);
      front.oval(s*.37,.421,.431,.105,.115,.102,lavender);
      front.oval(s*.37,.398,.523,.046,.048,.016,rose);
    }
    b.box(0,.522,.393,.114,.114,.025,gold,0,0,pi/4);
    h.pelt(0,1.16,0,.53,.436,.439,fur);
    h.pelt(0,1.078,.217,.44,.287,.269,velvet);
    for(const s of sides){
      h.oval(.177*s,1.206,.356,.168,.185,.124,lavender);
      h.oval(.35*s,1.066,.367,.069,.033,.025,rose,0,s*.58);
      h.oval(.102*s,.933,.422,.102,.097,.081,lavender);
      // The little lateral eyes sit in two rows behind the principal pair.
      for(const [x,y,z,r] of [[.379,1.283,.298,.062],[.44,1.343,.208,.047],[.437,1.356,.082,.037]]){
        h.oval(s*x,y,z,r,r,r,black);
        h.oval(s*x-.008,y+.014,z+r*.935,r*.27,r*.27,r*.17,white);
      }
      h.oval(s*.129,1.489,.255,.03,.057,.032,coat,0,s*.21,-s*.41);
    }
    eyes(.171,1.201,.477,.13,{turret:true});
    smile(1.05,.498,.069);
    bow(h,-.295,1.518,.208,0xef5766,gold);
  }

  if(id==='coil'){
    const lime=0xcedf68,cream=0xffedb6;
    // Stacked coils shoulder the long curved neck. The taper at the end
    // of the top coil is on the tail joint, clear of both grounded loops.
    feet.scales(0,.17,0,.544,.17,.421,coat);
    feet.scales(.027,.234,.014,.5,.132,.396,fur);
    b.scales(.017,.356,-.021,.421,.139,.342,0x37a067);
    b.scales(-.014,.429,.028,.373,.138,.316,fur);
    b.line([[.034,.455,.042],[.138,.585,.009],[.131,.796,-.026],[.019,.949,.014]],.203,fur);
    b.line([[.049,.461,.146],[.128,.596,.124],[.128,.759,.093],[.049,.891,.12]],.132,cream);
    for(const [x,y,z] of [[.046,.28,.403],[-.198,.278,.37],[.292,.263,.354],[-.211,.444,.276],[-.025,.429,.34]]){
      b.oval(x,y,z,.057,.033,.016,coat,0,x*1.6,.159);
    }
    tail.line([[-.268,.349,-.112],[-.517,.262,-.105],[-.68,.446,-.084],[-.661,.633,-.069]],.088,fur);
    tail.oval(-.653,.651,-.069,.089,.065,.089,gold);
    tail.oval(-.631,.728,-.062,.068,.082,.07,lime,0,0,-.34);
    tail.oval(-.597,.808,-.055,.054,.061,.055,gold);
    // The wide jaw narrows to a flatter crown. Raised eye hoods and
    // pale transverse ventral shields distinguish the head and neck.
    h.scales(0,1.223,0,.487,.36,.444,fur);
    for(const s of sides){
      h.scales(s*.265,1.27,.258,.202,.196,.181,fur);
      h.oval(s*.265,1.371,.374,.109,.039,.037,0x369969,0,s*.27,s*.14);
      h.oval(s*.407,1.138,.072,.133,.148,.229,fur);
    }
    for(let j=0;j<3;j++)b.oval(.09+.018*j,.488+j*.065,.244-j*.009,.104,.041,.034,cream,0,0,-.13);
    tail.scales(-.686,.525,-.081,.094,.117,.091,0x31a16d,0,0,-.17);
    h.oval(0,1.077,.133,.463,.236,.386,cream);
    h.scales(0,1.163,.173,.483,.218,.359,fur);
    eyes(.264,1.25,.448,.084);
    for(const s of sides){
      h.oval(.067*s,1.159,.527,.015,.024,.012,coat,0,0,.21*s);
      h.oval(.185*s,1.474,.258,.061,.044,.045,coat,.281,s*.264);
      h.oval(.333*s,1.122,.426,.058,.035,.019,peach,0,s*.59);
    }
    h.oval(0,1.497,.283,.054,.04,.038,lime);
    smile(1.08,.515,.173);
    h.line([[0,1.036,.521],[.003,.972,.564],[.059,.921,.579]],.023,berry);
    for(const s of sides)h.line([[.046,.932,.578],[.099+s*.048,.878+s*.026,.589]],.014,berry);
    bow(b,.077,.72,.25,0x6153ae,gold);
  }

  if(id==='spark'){
    // Six fluffy external gills with lighter tips and a miner's lamp.
    for(const s of sides){
    const h=earRig(k,s,.397,1.233,-.018);
    for(let j=-1;j<=1;j++){
      const x=.397*s,y=1.233+.111*j;
      const a=.298*Math.cos(j*.691),d=.336*Math.sin(j*.774);
      const angle=Math.atan2(-s*a,d);
      h.tube(x+s*a*.5,y+d*.5,-.018,.024,.053,Math.hypot(a,d),0xda3961,0,0,angle);
      for(const q of sides)for(let n=0;n<3;n++){
        const t=.425+n*.204,r=.19-.022*n;
        const u=x+s*a*t+q*d*r,v=y+d*t-q*s*a*r;
        h.oval(u,v,.01,.028,.106-.011*n,.032,[0xef476d,0xff6a88,0xff91a5][n],0,0,angle-q*(1.05-.15*n));
      }
      h.oval(x+s*a,y+d,.018,.041,.073,.046,rose,0,0,angle);
    }
    }
    h.oval(0,1.212,0,.477,.368,.406,fur);
    for(const s of sides){
      h.oval(s*.317,1.132,.065,.174,.191,.213,fur);
      h.oval(s*.235,1.206,.286,.112,.114,.082,0xffcbba);
    }
    h.oval(0,1.051,.193,.374,.214,.244,0xffdbce);
    eyes(.235,1.205,.359,.079);
    cheeks(h,.294,1.094,.325,0xf16178,fur);
    for(const s of sides)for(let j=0;j<2;j++)h.oval(s*(.086+.049*j),1.239+.019*j,.397-.009*j,.012,.01,.009,0xde6e69);
    smile(1.095,.436,.117);
    h.oval(0,1.481,0,.391,.045,.324,coat);
    h.tube(0,1.481,.344,.101,.101,.117,gold,pi/2);
    h.tube(0,1.481,.409,.079,.079,.027,k.glass(ice),pi/2);
    h.oval(-.021,1.508,.426,.032,.036,.012,k.glass(white));
    b.line([[.051,.747,.274],[-.041,.617,.314],[.054,.608,.309],[-.036,.466,.3]],.023,gold);
    tail.oval(-.358,.379,-.267,.31,.153,.072,rose,0,0,-.062);
    tail.oval(-.33,.369,-.209,.281,.081,.061,fur,0,0,-.112);
  }

  if(id==='sum'){
    // Puff keeps a little brass bell under a ruff of thick wool.
    for(const s of sides){
      const e=earRig(k,s,.488,1.367,-.035);
      e.pelt(s*.488,1.367,-.035,.202,.105,.111,fur,0,0,-s*.41);
      e.oval(s*.523,1.351,.039,.141,.059,.052,0xc87979,0,0,-s*.41);
    }
    h.curl(0,1.243,-.053,.512,.45,.429,milk);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      h.curl(Math.cos(a)*.397,1.245+Math.sin(a)*.342,-.034,.165,.164,.214,white);
    }
    h.pelt(0,1.193,.16,.343,.359,.289,fur);
    for(const s of sides){
      h.curl(s*.384,1.044,.146,.116,.129,.137,milk);
      h.oval(s*.148,1.371,.386,.057,.024,.019,milk,0,s*.36,-s*.22);
      for(let i=0;i<3;i++)h.oval(s*(.085+.023*i),1.047+.013*(i%2),.448-.009*i,.008,.008,.008,fur);
    }
    h.oval(0,1.045,.329,.211,.159,.129,0xb97b70);
    for(let i=-2;i<=2;i++)h.curl(i*.148,1.565-.027*i*i,.227,.142,.145,.142,white,0,0,.2*i);
    h.curl(-.03,1.659,.039,.173,.185,.166,white);
    h.line([[-.056,1.605,.369],[.024,1.565,.387],[.071,1.63,.358],[.024,1.654,.354],[.012,1.623,.38]],.014,0xe4b574);
    eyes(.165,1.221,.422,.074);
    cheeks(h,.238,1.118,.379,rose,fur);
    k.nose(1.112,.449,.044,black);
    smile(1.074,.463,.069);
    b.oval(0,.766,0,.333,.086,.304,0x279d89);
    b.oval(.161,.589,.259,.059,.186,.05,0x279d89,0,0,.27);
    b.tube(-.042,.656,.292,.053,.099,.13,gold);
    b.oval(-.042,.598,.294,.103,.02,.101,gold);
    b.oval(-.042,.578,.295,.036,.037,.038,black);
    tail.pelt(-.117,.37,-.265,.164,.144,.159,white);
  }
}
