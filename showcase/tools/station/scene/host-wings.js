import {FIN,finish} from './host-kit.js';

// Each head, outfit and silhouette lives in its own district's local rig.
export const wingCast={
  projects:['Rivet','Beaver',0xa55430,0x155872],
  products:['Quill','Owl',0x69415e,0x24797b],
  marketing:['Pip','Rabbit',0xfff0d9,0xd64968],
  money:['Watt','Raccoon',0x8993ad,0xf18723],
  agents:['Rory','Lion cub',0xffbf55,0x3541a0],
  machines:['Buoy','Harbor seal',0xaccbd7,0x20416e],
  orrery:['Nova','Star bat',0x6343a1,0x262969],
  gardens:['Clover','Fawn',0xc77840,0x4b9470],
  club:['Brio','Bear',0x74402f,0x902942],
  reef:['Ripple','Otter',0x8e4932,0x148ba5],
  skybridge:['Maple','Red panda',0xdd5122,0x176358]
};

const sides=[-1,1],cream=0xffdeb1,ink=0x391e2a,brass=finish(0xc3722d,FIN.brass);
// Ears sit on their own pivot layers so they can flick (H10).
const earRig=(k,s,x,y,z)=>k.rig(s<0?'earL':'earR',[s*x,y-.09,z],'head');
function star(part,x,y,z,r,c){
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5;
    part.oval(x-r*.42*Math.sin(a),y+r*.42*Math.cos(a),z,r*.24,r*.62,r*.23,c,0,0,a);
  }
}
function nose(k,y,z,w=.071,tint=k.black){
  k.nose(y,z,w,tint);
}
// Tapered locks and feather tips can grow in any direction on the rig.
function lock(part,[x,y,z],[u,v,w],width,color,tip=.009){
  const a=u-x,b=v-y,c=w-z,d=Math.hypot(a,b,c);
  part.tube(x+a*.5,y+b*.5,z+c*.5,tip,width,d,color,
    Math.atan2(c,b),0,-Math.asin(a/d));
}
function plushTail(tail,colors,thick){
  // Overlapping stripes follow the same arc on the independent tail pivot.
  const arc=[[-.1,.36,-.23],[-.29,.32,-.33],[-.449,.338,-.373],
    [-.573,.414,-.379],[-.632,.534,-.372],[-.633,.676,-.355],[-.573,.808,-.323]];
  for(let i=0;i<arc.length;i++){
    const [x,y,z]=arc[i],r=thick*(i===6?.86:i<2?.77:1);
    const angle=[1.36,1.48,1.07,.78,.29,-.18,-.48][i];
    tail.pelt(x,y,z,r,r*1.16,r,colors[i%2],0,0,angle);
    if(i>=2){
      for(const side of sides){
        const dx=Math.cos(angle)*r*.77*side,dy=Math.sin(angle)*r*.77*side;
        lock(tail,[x+dx,y+dy,z+.021],
          [x+dx*1.29-Math.sin(angle)*r,y+dy*1.29+Math.cos(angle)*r,z+.048],r*.29,colors[i%2]);
      }
    }
  }
}

function foundry(k){
  const {head:h,body:b,tail,fur,white,gold,eyes,smile}=k;
  tail.oval(-.395,.408,-.364,.372,.169,.089,0x683328,0,0,-.278);
  for(let i=0;i<4;i++)tail.oval(-.497+i*.094,.453-i*.026,-.283,.021,.133,.012,0x8b4631,0,0,.42);
  // Broad, cross-hatched paddle and heavy jowls.
  for(let j=0;j<5;j++){
    const x=-.569+.081*j,y=.441-.023*j;
    tail.oval(x,y,-.274,.012,.114,.009,0x522126,0,0,-.825);
  }
  h.pelt(0,1.247,-.016,.464,.416,.426,fur);
  h.pelt(0,1.026,.123,.446,.233,.262,0x8c4027);
  for(let i=-1;i<2;i++)lock(h,[i*.063,1.588,.059],[.1+i*.09,1.759-i*.019,-.032],.082,i?fur:0xc87441);
  for(const s of sides){
    const e=earRig(k,s,.379,1.507,-.033);
    e.oval(s*.379,1.507,-.033,.133,.142,.075,fur);
    e.oval(s*.391,1.524,.012,.084,.092,.051,0x652d21);
    h.pelt(s*.306,1.049,.181,.226,.185,.184,fur,0,0,-.067*s);
    for(const j of [0,1,2]){
      const y=1.134-j*.064;
      lock(h,[s*(.417-j*.011),y,.184],[s*(.583-j*.032),y-.058-j*.032,.134],.079,j===1?0xb86032:fur);
    }
    for(const j of [-1,1])h.line([[s*.196,1.069+j*.036,.454],[s*.314,1.07+j*.064,.393],[s*.364,1.065+j*.081,.366]],.006,0xf9d495);
    e.line([[s*.419,1.439,.036],[s*.467,1.491,.038],[s*.444,1.564,.044]],.018,0xd98859);
    h.oval(s*.101,1.072,.39,.169,.135,.096,0xf4b478);
    k.pad(s,.19,1.07,.474,.062,0xf4b478);
    k.tooth(s*.049,.939,.459,.087,.123,-.13);
  }
  eyes(.205,1.248,.366,.078);
  smile(1.042,.489,.118,ink);nose(k,1.146,.484,.09);
  // A pair of copper goggles, with the strap catching just behind both ears.
  h.oval(0,1.485,.001,.451,.084,.364,ink);
  h.box(0,1.52,.343,.139,.05,.065,brass);
  for(const s of sides){
    h.oval(.183*s,1.514,.299,.171,.159,.085,brass,-.37,.23*s);
    h.oval(.183*s,1.533,.336,.144,.131,.078,gold,-.37,.23*s);
    h.oval(.183*s,1.545,.357,.123,.115,.074,k.glass(0x154e60),-.37,.23*s);
    h.oval(.183*s-.032,1.58,.417,.058,.017,.013,k.glass(0x96fff7),0,0,.63);
    b.box(s*.156,.586,.237,.074,.37,.04,0xb67137,0,.415*s,-s*.093);
    b.oval(s*.151,.628,.265,.031,.031,.02,gold);
  }
  b.box(0,.426,.276,.34,.148,.055,0x203954);
  b.box(0,.499,.31,.344,.027,.017,0x77bec7);
  b.box(-.096,.559,.295,.036,.142,.031,gold,0,0,.18);
  b.tube(-.113,.651,.295,.002,.023,.048,cream,0,0,.18);
}

function archive(k){
  const {head:h,body:b,tail,armL,fur,white,gold,eyes}=k;
  h.feathers(0,1.252,-.015,.51,.422,.414,fur);
  // The facial disc narrows into overlapping buff, rust and plum bib feathers.
  for(let j=-3;j<=3;j++){
    const x=j*.089,y=.882+Math.abs(j)*.029;
    h.oval(x,y+.085,.233,.081,.143,.062,Math.abs(j)%2?0xe89d73:cream,-.39,0,-x*1.4);
    lock(h,[x,y+.033,.247],[x*.83,y-.074,.197],.061,Math.abs(j)%2?0xe89d73:cream);
  }
  for(const s of sides){
    tail.feathers(s*.14,.347,-.289,.111,.224,.08,0x523353,0,0,s*.37);
    for(let j=0;j<4;j++){
      const x=.4-j*.03,y=1.348-j*.088;
      const tint=[0x996078,0x783f5b,0x8d506a,0x562e54][j];
      h.oval(s*x,y,.093,.114,.169,.143,tint,0,0,.594*s);
      lock(h,[s*x,y,.102],[s*(x+.199),y-.133,.043],.11,tint);
    }
    const tuft=earRig(k,s,.35,1.554,-.03);
    for(const j of [0,1,2]){
      const x=.33+j*.046,y=1.61-j*.057;
      lock(tuft,[s*x,y-.093,.006],[s*(x+.134),y+.204-j*.042,-.038],.086,[0xcd7960,0xb15f62,fur][j]);
    }
    tuft.oval(s*.348,1.554,-.034,.123,.23,.117,fur,0,0,-s*.64);
    tuft.oval(s*.35,1.57,.015,.068,.152,.096,0xec9659,0,0,-s*.64);
    h.feathers(s*.201,1.204,.267,.265,.29,.153,cream,0,s*.136,-s*.29);
    for(let j=0;j<3;j++)h.oval(s*(.179+j*.095),1.46+j*.017,.34,.091,.034,.038,j===1?white:cream,0,0,.254*s);
    // Deep circular spectacles share a little saddle over the beak.
    h.oval(.206*s,1.227,.411,.211,.215,.048,k.enamel(0x402139),0,.16*s);
    h.oval(.206*s,1.227,.431,.186,.189,.044,gold,0,.16*s);
    h.oval(.206*s,1.227,.45,.155,.159,.034,k.glass(0xfff0d8),0,.16*s);
    h.oval(s*.113,1.543,.291,.049,.107,.035,0xca7683,-.32,0,-s*.63);
  }
  h.oval(0,1.604,.263,.048,.088,.042,cream,-.44);
  h.box(0,1.232,.483,.092,.036,.025,gold);
  eyes(.204,1.217,.482,.105,{turret:true});
  h.oval(0,1.117,.461,.075,.061,.08,k.horn(0xff9a24));
  h.tube(0,1.069,.465,.071,.014,.106,gold);
  // Cloth-bound pocket atlas, gilded spine and a ribbon peeking out.
  armL.box(-.341,.446,.265,.253,.316,.071,0x5d243e,0,0,.19);
  armL.box(-.336,.446,.292,.227,.285,.042,cream,0,0,.19);
  armL.box(-.34,.446,.329,.252,.31,.031,0xb44748,0,0,.19);
  armL.box(-.45,.424,.348,.026,.31,.024,gold,0,0,.19);
  armL.box(-.275,.282,.295,.035,.081,.024,0x29bbbe,0,0,.19);
  star(armL,-.32,.45,.35,.066,gold);
  for(const s of sides){
    b.oval(s*.102,.717,.242,.13,.063,.047,white,0,s*.376,s*.447);
  }
  b.oval(0,.653,.288,.055,.075,.03,0xae3447);
}

function signal(k){
  const {head:h,body:b,tail,fur,rose,eyes,black,white,gold}=k;
  tail.pelt(-.332,.319,-.236,.195,.181,.174,fur);
  for(const [x,y] of [[-.472,.337],[-.415,.452],[-.417,.181]])
    tail.pelt(x,y,-.186,.086,.074,.088,white);
  h.pelt(0,1.251,0,.424,.397,.401,fur);
  h.pelt(0,1.044,.206,.416,.224,.216,fur);
  // Soft inner velvet and fine raised edging on the upturned ear.
  const up=earRig(k,-1,.25,1.6,-.02),floppy=earRig(k,1,.22,1.6,-.05);
  up.line([[-.267,1.539,.093],[-.351,1.817,.096],[-.295,1.97,.079],[-.194,1.819,.085]],.013,0xf9bdb0);
  for(let j=0;j<3;j++)lock(h,[-.068+j*.069,1.561,.174],[.061+j*.054,1.709-j*.037,.135],.071,j===1?white:fur);
  up.pelt(-.234,1.689,-.028,.147,.353,.118,fur,0,0,.218);
  up.oval(-.237,1.705,.04,.096,.271,.071,0xff9caa,0,0,.218);
  floppy.oval(.208,1.67,-.098,.139,.28,.119,fur,0,0,-.306);
  floppy.oval(.278,1.816,.015,.148,.159,.14,fur);
  floppy.pelt(.358,1.747,.135,.131,.231,.111,fur,0,0,.515);
  floppy.oval(.376,1.731,.21,.074,.161,.047,0xffacac,0,0,.515);
  for(const s of sides){
    h.pelt(.241*s,1.041,.252,.202,.151,.144,fur);
    lock(h,[s*.318,1.017,.23],[s*.463,.914,.171],.078,fur);
    h.oval(.056*s,1.084,.404,.071,.059,.036,white);
    h.line([[.214*s,1.024,.403],[.343*s,1.028,.375],[.406*s,1.054,.358]],.005,0xce9382);
    h.blush(.274*s,1.078,.39,.073,.036,.015,rose,fur,0,.27*s);
    k.pad(s,.19,1.03,.385,.046,fur);
    h.line([[s*.011,1.102,.441],[s*.043,1.063,.438],[s*.093,1.078,.431]],.013,ink);
  }
  eyes(.173,1.223,.398,.074);nose(k,1.132,.436,.053,0xd86573);
  // Broadcast headset and a dispatch satchel.
  h.line([[-.462,1.181,0],[-.416,1.448,0],[-.22,1.601,0],[0,1.652,0],[.235,1.586,0],[.424,1.4,0],[.459,1.165,0]],.033,black);
  for(const s of sides){
    h.oval(.473*s,1.216,.012,.091,.158,.153,0x154773);
    h.oval(.532*s,1.217,.035,.055,.111,.122,0x35cbbf);
  }
  h.line([[-.495,1.172,.08],[-.492,.983,.244],[-.29,.98,.427]],.019,black);
  h.oval(-.239,.982,.431,.073,.04,.043,black);
  b.box(-.267,.444,.251,.294,.194,.054,white);
  b.line([[-.408,.529,.286],[-.266,.45,.286],[-.131,.529,.286]],.012,0xd34e62);
  b.oval(-.265,.451,.308,.029,.029,.013,gold);
}

function reactor(k){
  const {head:h,body:b,tail,fur,white,gold,eyes,smile}=k;
  const graphite=0x30314d;
  plushTail(tail,[fur,graphite],.136);
  h.pelt(0,1.26,0,.451,.4,.412,fur);
  h.pelt(0,1.111,.095,.493,.237,.266,0x6e738e);
  for(const s of sides){
    const e=earRig(k,s,.34,1.55,0);
    e.pelt(.344*s,1.55,0,.153,.22,.134,fur,0,0,-s*.51);
    lock(e,[.343*s,1.557,-.012],[.508*s,1.79,-.025],.13,fur,.024);
    lock(e,[.353*s,1.585,.085],[.484*s,1.745,.048],.074,graphite);
    for(let j=0;j<4;j++){
      const x=.409-.027*j,y=1.244-.079*j;
      lock(h,[s*x,y,.172],[s*(x+.204-.006*j),y-.036*j,.109],.084,[graphite,fur,white,white][j]);
    }
    e.oval(.362*s,1.567,.068,.105,.161,.086,graphite,0,0,-s*.51);
    e.oval(.357*s,1.562,.112,.069,.112,.06,0xf1998d,0,0,-s*.51);
    h.oval(.214*s,1.108,.237,.269,.188,.156,white,0,s*.28);
    h.oval(.234*s,1.222,.325,.225,.146,.112,0x434161,0,s*.358,-s*.22);
    h.oval(.215*s,1.396,.329,.085,.032,.029,white,0,s*.245,s*.244);
    h.oval(.454*s,1.144,.103,.119,.081,.083,fur,0,0,-s*.35);
  }
  h.pelt(0,1.074,.397,.181,.126,.108,white);
  lock(h,[0,1.165,.354],[0,1.126,.487],.105,white,.062);
  h.oval(0,1.287,.401,.058,.134,.028,white,.173);
  eyes(.204,1.225,.439,.077);nose(k,1.126,.511,.071);smile(1.062,.512,.069);
  h.oval(.021,1.618,.155,.078,.145,.084,graphite,0,0,-.68);
  h.oval(-.086,1.606,.16,.054,.119,.059,white,0,0,.44);
  // Bolt badge on a quilted vest.
  for(const s of sides)b.box(.178*s,.56,.231,.047,.373,.042,cream,0,s*.48);
  b.oval(0,.563,.294,.139,.141,.044,graphite);
  b.line([[.041,.667,.346],[-.051,.556,.343],[.052,.564,.343],[-.035,.46,.346]],.026,gold);
}

function citadel(k){
  const {head:h,body:b,tail,fur,white,gold,eyes}=k;
  tail.line([[-.103,.36,-.206],[-.399,.325,-.29],[-.604,.392,-.289],[-.672,.619,-.271]],.041,fur);
  tail.pelt(-.686,.658,-.283,.093,.132,.08,0xb44020,0,0,-.294);
  for(let j=-1;j<=1;j++)lock(tail,[-.686+j*.04,.705,-.267],[-.658+j*.071,.846-j*.032,-.271],.045,j?0xd75a23:0xb44020);
  // Sweep a double layer of tapered, uneven locks clockwise around the head.
  // Keep the upper center free for the coronet and the lower edge clear of the sash.
  h.pelt(0,1.205,-.065,.551,.513,.35,0x9d371e);
  const mane=[0xb7421d,0xe35e21,0xc54c1e,0xf27a24,0xbf3b1f];
  for(let j=1;j<22;j++){
    const a=j*Math.PI/11,si=Math.sin(a),co=Math.cos(a);
    const reach=.663+.047*Math.sin(j*1.97),lift=co<0?.811:.892;
    const c=mane[j%5];
    h.oval(.444*si,1.201+.392*co,-.044,.124,.176,.239,c,0,0,-a+.409);
    lock(h,[.466*si,1.201+.41*co,-.021],
      [reach*si+.105*co,1.201+lift*reach*co-.106*si,-.081],.12,c,.017);
    if(Math.abs(si)>.54){
      lock(h,[.397*si,1.191+.364*co,.142],
        [.564*si+.113*co,1.192+.463*co-.113*si,.109],.083,mane[(j+2)%5]);
    }
  }
  h.pelt(0,1.241,.093,.426,.369,.354,fur);
  h.pelt(0,1.021,.179,.326,.202,.245,0xf39b37);
  for(const s of sides){
    const e=earRig(k,s,.38,1.507,.15);
    e.pelt(.374*s,1.507,.133,.156,.161,.109,fur);
    lock(h,[.291*s,1.109,.238],[.443*s,1.002,.229],.095,fur);
    e.oval(.391*s,1.522,.194,.102,.104,.07,0x982f20);
    h.oval(.095*s,1.074,.393,.142,.126,.105,cream);
    h.oval(.091*s,1.503,.343,.026,.069,.019,0xcd6e24,-.45,0,.19*s);
    h.oval(.146*s,1.496,.321,.019,.053,.018,0xcd6e24,-.45,0,.254*s);
    h.oval(.171*s,1.382,.389,.072,.027,.026,brass,0,.343*s,-.16*s);
    h.line([[0,1.099,.506],[.043*s,1.041,.493],[.113*s,1.059,.495]],.012,ink);
    for(const [x,y] of [[.128,1.095],[.16,1.058]])h.oval(s*x,y,.497,.011,.011,.011,brass);
    b.oval(s*.307,.722,.089,.149,.058,.151,gold);
    for(let j=0;j<3;j++)b.oval(s*(.26+.053*j),.677,.205,.019,.059,.028,0xf4a026);
  }
  eyes(.18,1.236,.421,.078);nose(k,1.129,.502,.075,0x672834);
  // A three-point coronet sits in the mane.
  h.tube(0,1.668,.085,.218,.181,.132,gold);
  for(const i of [-1,0,1]){
    h.tube(.154*i,1.771,.117,.029,.083,i?.138:.212,gold,0,0,-.2*i);
    h.oval(.169*i,i?1.835:1.878,.117,.044,.044,.044,white);
  }
  h.box(0,1.681,.299,.082,.082,.042,k.glass(0x10b8b0),0,0,.785);
  b.line([[-.276,.69,.22],[-.132,.563,.283],[.068,.534,.297],[.251,.66,.23]],.018,gold);
}

function harbor(k){
  const {head:h,body:b,tail,fur,white,gold,eyes,smile,rose}=k;
  tail.oval(-.325,.326,-.295,.26,.125,.12,fur);
  for(const s of sides)tail.oval(-.568,.342+s*.073,-.307,.176,.079,.066,0x6c95b6,0,0,-s*.5);
  // Smooth double-layer coat, flattened skull and flecked whisker pads.
  h.oval(0,1.236,-.046,.476,.36,.449,fur);
  h.oval(0,1.096,.022,.552,.294,.38,fur);
  for(const s of sides){
    for(let i=0;i<3;i++){
      tail.oval(-.559-i*.039,.321+s*(.065+.033*i),-.268,.169-i*.019,.033,.037,
        i===1?0x729fbe:0x89b1c8,0,0,-s*(.204+i*.167));
    }
    for(const [x,y,z] of [[.296,1.431,.22],[.328,1.398,.23],[.407,1.308,.223],[.482,1.171,.184]]){
      h.oval(s*x,y,z,.025,.018,.022,0x5880a5,0,0,-s*.34);
    }
  }
  h.oval(0,1.041,.218,.423,.25,.208,white);
  for(const s of sides){
    h.oval(.11*s,1.09,.398,.157,.123,.095,white);
    h.oval(.049*s,1.172,.418,.048,.084,.034,white,.376,0,s*.368);
    h.blush(.338*s,1.098,.351,.074,.034,.023,rose,white,0,.41*s);
    k.pad(s,.17,1.064,.47,.058,white);
    for(let i=0;i<3;i++){
      const y=1.064+(i-1)*.043;
      h.line([[.19*s,y,.472],[.33*s,y-.012,.454],[.488*s,y+(i-1)*.054-.032,.412]],.0075,0x514155);
    }
    for(const [x,y,z,r] of [[.435,1.305,.201,.044],[.378,1.374,.209,.029],[.474,1.224,.166,.032]])
      h.oval(x*s,y,z,r,r,r,0x6c95b6);
  }
  eyes(.222,1.236,.38,.087);nose(k,1.149,.482,.076);smile(1.048,.483,.083);
  h.tube(-.062,1.574,-.01,.283,.193,.166,white,.065,0,.143);
  h.tube(-.057,1.536,-.01,.258,.238,.059,0x20416e,.065,0,.143);
  h.oval(-.066,1.658,-.005,.282,.06,.285,white,0,0,.143);
  star(h,-.083,1.567,.253,.067,gold);
  b.line([[-.247,.745,.153],[0,.623,.28],[.247,.745,.153]],.042,0xf6483f);
  b.oval(0,.619,.315,.061,.055,.052,0xff7347);
  for(const s of sides)b.oval(s*.053,.519,.3,.039,.108,.025,0xe63538,0,0,.44*s);
}

function observatory(k){
  const {head:h,body:b,armL,fur,white,gold,rose,eyes,smile}=k;
  const velvet=0x372058,violet=0x9d77dc;
  h.pelt(0,1.244,0,.452,.359,.407,fur);
  h.pelt(0,1.072,.073,.29,.237,.295,velvet);
  for(const j of [-1,0,1])lock(h,[j*.061,1.531,.071],[j*.115-.036,j?1.687:1.745,.01],.072,j?fur:0x8760c1);
  for(const s of sides){
    // The outer ear tapers above the corrugated lining.
    const e=earRig(k,s,.33,1.575,-.01);
    e.pelt(s*.333,1.575,-.017,.171,.347,.108,velvet,0,0,-.493*s);
    lock(e,[s*.408,1.698,-.048],[s*.555,1.98,-.095],.145,velvet,.023);
    lock(e,[s*.427,1.708,.059],[s*.53,1.92,-.032],.086,0xdd79a1,.013);
    for(let j=0;j<3;j++)
      e.oval(s*(.341+.03*j),1.59+.067*j,.115-.008*j,.079-.012*j,.012,.012,0xf8abbb,0,0,s*.512);
    e.oval(s*.345,1.587,.037,.121,.294,.084,0xdd79a1,0,0,-.493*s);
    h.oval(s*.173,1.18,.259,.233,.263,.159,violet,0,.221*s,-s*.336);
    for(let j=0;j<2;j++)lock(h,[s*(.354-j*.035),1.148-j*.068,.103],[s*(.527-j*.07),1.118-j*.143,.054],.074,fur);
    h.oval(s*.278,1.099,.393,.055,.025,.019,rose,0,s*.273);
    h.cone(.073*s,1.038,.444,.029,.003,.063,white,0,0,-s*.113);
    // Folded, scalloped wings just behind the moving arms.
    const w=s<0?armL:b;
    for(let j=0;j<3;j++){
      const x=s*(.388+j*.135),y=.576+j*.088;
      w.oval(x,y,-.142,.14,.212-.025*j,.051,fur,0,0,-.467*s);
      w.oval(x+.027*s,y-.025,-.105,.024,.179-.025*j,.029,velvet,0,0,-.467*s);
    }
    w.line([[s*.21,.65,-.12],[s*.49,.895,-.127],[s*.62,.827,-.129],[s*.761,.901,-.146]],.035,velvet);
    w.oval(.758*s,.901,-.144,.043,.043,.043,gold);
  }
  eyes(.179,1.245,.415,.088);
  nose(k,1.144,.428,.053,0x5b2858);smile(1.084,.431,.099);
  h.oval(0,1.076,.337,.173,.123,.091,violet);
  star(h,-.341,1.578,.15,.102,gold);
  for(const [x,y,r] of [[.082,1.493,.027],[-.019,1.461,.016],[-.118,1.433,.028]])
    h.oval(x,y,.29,r,r,r,white);
  b.oval(0,.643,.291,.116,.116,.029,velvet);
  star(b,0,.65,.32,.097,gold);
}

function gardens(k){
  const {head:h,body:b,tail,fur,white,gold,rose,eyes,smile}=k;
  tail.pelt(-.338,.4,-.212,.109,.168,.117,cream,0,0,.728);
  lock(tail,[-.404,.46,-.224],[-.503,.594,-.257],.079,cream);
  h.pelt(0,1.294,-.02,.442,.368,.415,fur);
  h.pelt(0,1.123,.156,.334,.302,.281,fur);
  // The fawn's narrower wedge keeps the cream stripe running to the nose.
  lock(h,[0,1.247,.257],[0,1.061,.426],.183,0xd57f4c,.098);
  for(const j of [-1,0,1])h.oval(.044*j+.033,1.61,.165,.041,.113,.05,j?fur:0xe78c51,-.122,0,-.622);
  for(const s of sides){
    // Rounded twig antlers with tiny buds at the tips.
    h.line([[s*.198,1.504,0],[s*.155,1.723,-.043],[s*.241,1.876,-.07]],.039,0x75402d);
    h.line([[s*.171,1.719,-.044],[s*.295,1.769,-.055],[s*.322,1.83,-.059]],.032,0x75402d);
    h.oval(.258*s,1.894,-.072,.045,.079,.037,0x92cf4d,0,0,-.641*s);
    const e=earRig(k,s,.43,1.47,0);
    e.pelt(.476*s,1.47,-.04,.256,.126,.094,fur,0,0,.475*s);
    lock(e,[.532*s,1.499,-.039],[.748*s,1.676,-.084],.095,fur,.011);
    e.oval(.545*s,1.475,.073,.103,.019,.017,cream,0,0,s*.537);
    e.oval(.496*s,1.48,.009,.194,.077,.068,0xffbb98,0,0,.475*s);
    h.oval(.19*s,1.079,.225,.176,.208,.14,cream,0,.247*s,-s*.35);
    h.blush(.251*s,1.087,.355,.061,.03,.02,rose,cream,0,.352*s);
    for(const [x,y,z,r] of [[.133,1.492,.294,.036],[.225,1.414,.306,.028],[.291,1.365,.279,.023]])
      h.oval(x*s,y,z,r,r,r,cream);
  }
  h.pelt(0,1.052,.405,.164,.139,.123,cream);
  h.oval(0,1.254,.386,.049,.179,.039,cream,-.152);
  eyes(.182,1.23,.386,.086);nose(k,1.131,.515,.071,ink);smile(1.043,.534,.061);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    h.oval(.37+.081*Math.sin(a),1.528+.081*Math.cos(a),.175,.042,.069,.026,white,0,0,-a);
  }
  h.oval(.37,1.528,.206,.061,.061,.047,gold);
  for(const s of sides)b.oval(.082*s,.676,.271,.107,.056,.029,0xb4df74,0,0,.398*s);
  b.oval(0,.665,.313,.052,.052,.029,0xf9bd3d);
}

function jazz(k){
  const {head:h,body:b,tail,fur,white,black,gold,eyes,smile}=k;
  tail.pelt(-.271,.383,-.268,.124,.117,.121,fur);
  // Square jaw, broad ears, sideburns and a high-backed muzzle.
  h.pelt(0,1.249,-.041,.477,.401,.443,fur);
  h.pelt(0,1.076,.058,.477,.295,.322,fur);
  h.oval(0,1.195,.384,.149,.147,.076,0xcc905d);
  for(const s of sides){
    const e=earRig(k,s,.42,1.503,-.03);
    e.pelt(.425*s,1.503,-.031,.175,.164,.123,fur);
    e.line([[.394*s,1.548,.089],[.46*s,1.565,.104],[.492*s,1.49,.099]],.021,0x9f5638);
    for(let j=0;j<3;j++){
      const y=1.27-j*.089;
      lock(h,[.392*s,y,.141],[s*(.525-.011*j),y-.15,.098],.092,j===1?0x854531:fur,.018);
    }
    e.oval(.443*s,1.512,.032,.109,.103,.071,0xd68b65);
    h.oval(.183*s,1.369,.371,.064,.027,.03,0xc07550,0,.32*s,s*.18);
    b.oval(.091*s,.682,.309,.105,.066,.048,black,0,.197*s,.193*s);
  }
  h.pelt(0,1.063,.391,.247,.162,.144,0xf1bc89);
  eyes(.213,1.235,.367,.075);nose(k,1.135,.541,.099);smile(1.044,.539,.092);
  // Cocked porkpie hat with a mulberry ribbon.
  h.oval(-.059,1.588,.004,.39,.05,.346,0x1e1c32,0,0,.126);
  h.tube(-.074,1.674,.002,.244,.26,.203,0x1e1c32,0,0,.126);
  h.tube(-.068,1.646,.002,.269,.268,.058,0xc83451,0,0,.126);
  h.oval(-.086,1.774,0,.245,.031,.246,0x383045,0,0,.126);
  h.oval(-.237,1.631,.19,.047,.047,.024,gold);
  b.oval(0,.681,.356,.049,.049,.033,gold);
  // A small brass saxophone tucked under the resting paw.
  b.line([[-.045,.601,.327],[-.139,.614,.345],[-.184,.53,.342],[-.272,.306,.345],[-.427,.263,.34],[-.501,.398,.343]],.041,gold);
  b.tube(-.524,.441,.354,.107,.04,.167,gold,.511,0,.37);
  b.tube(-.554,.514,.396,.115,.114,.03,k.brass(0xffdc68),.511,0,.37);
  b.oval(-.56,.525,.402,.088,.014,.088,ink,.511,0,.37);
  for(let i=0;i<3;i++)b.oval(-.166-i*.024,.516-i*.068,.382,.026,.026,.018,white);
  b.oval(-.049,.602,.331,.057,.029,.042,black);
}

function aquarium(k){
  const {head:h,body:b,tail,fur,white,gold,eyes,rose}=k;
  const sand=0xffcc91,blue=0x114669;
  tail.pelt(-.317,.316,-.334,.305,.106,.135,fur,0,0,.051);
  lock(tail,[-.477,.337,-.335],[-.744,.488,-.38],.104,fur,.032);
  h.pelt(0,1.252,-.024,.476,.379,.436,fur);
  // A tousled forelock and low rounded ears frame a tapering river-otter jaw.
  for(const j of [-1,0,1]){
    h.oval(-.061+j*.092,1.565,.15,.081,.137,.069,j===0?0xab5834:fur,0,0,-.632);
    lock(h,[-.04+.096*j,1.579,.162],[.058+j*.126,1.704-.037*j,.117],.061,j===0?0xab5834:fur);
  }
  h.pelt(0,1.032,.157,.43,.243,.252,sand);
  for(const s of sides){
    const e=earRig(k,s,.46,1.339,.003);
    e.pelt(.459*s,1.339,.003,.106,.122,.093,fur);
    for(const j of [-1,0,1]){
      lock(h,[.332*s,1.065+.064*j,.179],[s*(.489+.015*j),1.082+.094*j,.126],.06,sand);
    }
    e.oval(.482*s,1.344,.065,.061,.077,.052,0xd37f64);
    h.oval(.107*s,1.07,.397,.154,.131,.099,cream);
    h.blush(.277*s,1.105,.36,.045,.024,.017,rose,cream,0,.43*s);
    k.pad(s,.14,1.086,.482,.05,cream);
    h.line([[0,1.104,.503],[.04*s,1.048,.493],[.088*s,1.061,.499]],.011,ink);
    for(const j of [-1,1]){
      const y=1.077+.028*j;
      h.line([[.182*s,y,.483],[.321*s,y+.02*j,.431],[.428*s,y+.045*j,.377]],.007,cream);
    }
  }
  eyes(.211,1.238,.386,.077);nose(k,1.146,.484,.079,0x341b29);
  star(h,.259,1.489,.286,.15,0xff6445);
  for(const [x,y] of [[.228,1.501],[.297,1.499],[.26,1.461]])h.oval(x,y,.321,.014,.014,.011,white);
  h.line([[-.442,1.065,.014],[-.569,1.099,.015],[-.596,1.333,.018],[-.609,1.596,-.026]],.045,blue);
  h.tube(-.607,1.596,-.024,.061,.061,.133,gold);
  h.tube(-.607,1.638,-.024,.063,.063,.044,0xff5b41);
  h.oval(-.607,1.664,-.024,.046,.008,.046,blue);
  // Coral shell-shaped bag with a row of pearl studs.
  b.line([[-.282,.724,.151],[-.211,.584,.244],[0,.474,.282],[.212,.584,.244],[.282,.724,.151]],.014,gold);
  for(let i=-2;i<=2;i++){
    const a=.407*i,x=.127*Math.sin(a),y=.396+.127*Math.cos(a);
    b.oval(x,y,.298,.056,.131,.038,i%2?0xff7b69:0xffab84,0,0,-a);
    b.oval(x*1.54,y+.074*Math.cos(a),.331,.017,.017,.016,white);
  }
  b.oval(0,.394,.337,.072,.041,.031,0xff725f);
}

function bridge(k){
  const {head:h,body:b,tail,fur,white,gold,eyes,smile}=k;
  const russet=0x76251c,teal=0x28c8b2;
  plushTail(tail,[0xff7328,russet],.157);
  h.pelt(0,1.27,-.018,.478,.373,.428,fur);
  h.pelt(0,1.11,.109,.463,.282,.31,fur);
  // Loose guard hairs around a low, white tear-shaped face mask.
  for(const j of [-1,0,1])
    lock(h,[j*.075,1.57,.106],[j*.082-.106,1.688-j*.024,.032],.067,j===0?0xff762c:fur);
  for(const s of sides){
    const e=earRig(k,s,.39,1.558,-.04);
    e.pelt(.387*s,1.558,-.04,.152,.232,.124,cream,0,0,-.493*s);
    lock(e,[.412*s,1.602,-.053],[.572*s,1.792,-.102],.128,cream,.024);
    e.line([[s*.335,1.567,.114],[s*.398,1.658,.08],[s*.467,1.637,.052]],.022,0xffbd89);
    for(let j=0;j<5;j++){
      const x=.402-.022*j,y=1.224-j*.058;
      lock(h,[s*x,y,.196],[s*(x+.187),y-.041-j*.027,.064],.081,j===0?fur:j===4?cream:white,.013);
    }
    e.oval(.398*s,1.563,.021,.106,.175,.098,russet,0,0,-.493*s);
    e.oval(.394*s,1.557,.063,.069,.113,.073,0xf28e71,0,0,-.493*s);
    h.pelt(.278*s,1.095,.217,.239,.187,.148,white,0,.28*s);
    h.oval(.438*s,1.14,.152,.144,.062,.095,cream,0,0,-.369*s);
    h.oval(.388*s,1.024,.16,.145,.073,.1,cream,0,0,-.579*s);
    h.oval(.233*s,1.166,.333,.102,.192,.08,russet,0,.378*s,.498*s);
    h.oval(.211*s,1.41,.349,.102,.046,.044,white,0,s*.355,.448*s);
    h.oval(.141*s,1.054,.346,.144,.113,.088,white);
  }
  h.pelt(0,1.067,.401,.178,.12,.102,white);
  eyes(.218,1.226,.408,.084);nose(k,1.132,.505,.074);smile(1.053,.512,.071);
  // Flight scarf with a pair of wind-swept ends and a compass pin.
  b.oval(0,.766,0,.372,.102,.317,teal);
  b.oval(-.237,.728,.198,.1,.088,.1,0x038d8e);
  b.line([[-.269,.71,.106],[-.446,.733,-.014],[-.564,.67,-.021],[-.705,.72,-.087]],.05,teal);
  b.oval(-.345,.657,.115,.156,.049,.042,0x029ea5,0,0,.5);
  b.oval(0,.657,.296,.088,.088,.031,gold);
  b.oval(0,.657,.32,.064,.064,.019,0x274674);
  b.box(0,.656,.341,.023,.104,.017,white,0,0,-.53);
  for(const s of sides)b.oval(.147*s,.484,.238,.016,.116,.019,brass,0,0,s*.17);
}

const sculpt={
  projects:foundry,products:archive,marketing:signal,money:reactor,
  agents:citadel,machines:harbor,orrery:observatory,gardens,
  club:jazz,reef:aquarium,skybridge:bridge
};
export function wings(id,k){
  sculpt[id](k);
}
