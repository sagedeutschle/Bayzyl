// A tapered lock pointing from a solid part of the coat toward its silhouette.
// The base is sunk into the coat to avoid a visible ring at its root.
function lock(layer,from,to,width,ink,tip=.003){
  const [a,b,c]=to.map((v,i)=>v-from[i]);
  layer.tube(from[0]+a*.5,from[1]+b*.5,from[2]+c*.5,
    tip,width,Math.hypot(a,b,c),ink,Math.atan2(c,b),0,-Math.atan2(a,Math.hypot(b,c)));
}

// Each ear lives on its own pivot layer so it can flick (H10).
export const earRig=(k,s,x,y,z)=>k.rig(s<0?'earL':'earR',[s*x,y-.09,z],'head');

// Orient each ear along its own axis. The conical tips sit on broad, soft
// bases and the pink inset follows the slope of the front of the shell.
function ear(h,side,x,y,z,rise,spread,radius,tip,fur,lining,cap){
  const angle=Math.atan2(spread,rise),length=Math.hypot(spread,rise);
  const segment=(a,b,color)=>{
    const u=(a+b)/2;
    h.tube(side*(x+spread*u),y+rise*u,z,
      radius+(tip-radius)*b,radius+(tip-radius)*a,(b-a)*length,color,0,0,-side*angle);
  };
  if(cap){
    segment(0,.724,fur);
    segment(.722,1,cap);
  }else segment(0,1,fur);
  h.oval(side*(x+spread),y+rise,z,tip,tip,tip,cap||fur);
  h.oval(side*x,y,z,radius,radius*.81,radius,fur,0,0,-side*angle);
  // Long tapered inner cartilage with a darker outer border.
  const inner=(u,lift)=>[side*(x+spread*u),y+rise*u,z+(radius+(tip-radius)*u)*.79+lift];
  lock(h,inner(.08,-.019),inner(.814,.001),radius*.57,cap?0xb94735:0x913e61,.011);
  lock(h,inner(.108,.001),inner(.754,.012),radius*.45,lining,.006);
  h.oval(...inner(.134,.002),radius*.434,.047,.045,lining,0,0,-side*angle);
  const base=inner(.12,.021);
  for(const shift of [-1,1]){
    lock(h,base,[base[0]+shift*.042,base[1]+.075,base[2]-.013],.023,cap?0xffcb89:0xb187ad);
  }
}

// Successive locks sweep down from the temple toward the white bib.
function ruff(h,s,white,fur){
  h.pelt(s*.332,1.121,.042,.198,.155,.255,fur,0,0,.24*s);
  lock(h,[s*.39,1.162,.108],[s*.603,1.228,.076],.103,fur);
  lock(h,[s*.399,1.115,.136],[s*.587,1.133,.145],.103,fur);
  h.pelt(s*.241,1.012,.219,.233,.147,.17,white,0,0,.32*s);
  lock(h,[s*.318,1.053,.257],[s*.559,1.107,.206],.106,white);
  lock(h,[s*.301,1.006,.242],[s*.523,1.018,.191],.108,white);
  lock(h,[s*.262,.972,.227],[s*.436,.911,.197],.087,white);
}

function reynard(k){
  const {head:h,body:b,tail:t,armL,eyes,nose,black,white,fur,gold}=k;
  const espresso=0x321a29,lining=0xff907a,crimson=k.satin(0xc50f43);
  // Upright ears with ink-dipped tips and a swept cowlick.
  for(const s of [-1,1])ear(earRig(k,s,.259,1.447,-.074),s,.259,1.447,-.074,.48,.147,.224,.026,fur,lining,espresso);
  h.pelt(0,1.211,0,.485,.438,.414,fur);
  lock(h,[-.042,1.583,.074],[.141,1.733,.035],.096,fur);
  lock(h,[-.094,1.591,.017],[.025,1.733,.031],.069,fur);
  for(const s of [-1,1]){
    ruff(h,s,white,fur);
    h.oval(s*.158,.986,.308,.193,.128,.125,white,0,0,.12*s);
    h.oval(s*.328,1.097,.382,.069,.029,.017,lining,0,.38*s,.115*s);
    h.oval(s*.212,1.374,.338,.067,.027,.025,0xffcf8a,0,.38*s,-.18*s);
  }
  eyes(.202,1.227,.379,.085);
  // Long, downward sloping bridge and pointed black nose in profile.
  lock(h,[0,1.154,.325],[0,1.101,.578],.143,fur,.063);
  h.oval(0,1.013,.424,.144,.084,.138,white);
  for(const s of [-1,1]){
    h.oval(s*.066,1.049,.445,.109,.088,.141,white,0,-s*.221);
    for(const [x,y,z] of [[.123,1.066,.547],[.145,1.038,.523],[.151,1.076,.51]])
      h.oval(s*x,y,z,.007,.007,.008,0x8e5a45);
  }
  h.line([[-.082,1.026,.582],[-.047,1.003,.573],[.015,.995,.558],[.08,1.012,.573],[.095,1.036,.578]],.011,espresso);
  nose(1.116,.58,.08,black);
  // Cream dress shirt, peaked lapels and folded silk bow tie.
  b.oval(0,.636,.258,.122,.209,.032,white);
  for(const s of [-1,1]){
    b.oval(s*.119,.662,.268,.064,.193,.028,espresso,0,0,s*-.439);
    b.line([[s*.187,.79,.25],[s*.103,.684,.296],[s*.038,.506,.289]],.009,gold);
    b.oval(s*.104,.775,.332,.101,.077,.052,crimson,0,0,.18*s);
    b.oval(s*.086,.766,.377,.041,.014,.01,k.satin(0x831334),0,0,.12*s);
  }
  b.oval(0,.773,.375,.055,.058,.049,gold);
  b.box(0,.775,.421,.037,.037,.011,0xe5353f,0,0,Math.PI/4);
  // A pair of playing cards held in the paw opposite the waving arm.
  for(const [x,y,z,a] of [[-.501,.583,.231,.28],[-.418,.592,.247,-.112]]){
    armL.box(x,y,z,.138,.196,.014,white,0,0,a);
    armL.box(x,y+.021,z+.009,.064,.064,.008,a>0?black:crimson,0,0,a+Math.PI/4);
  }
  armL.oval(-.419,.498,.25,.068,.053,.033,fur);
  // Broad curved brush, bright cuff and a rounded ivory tip.
  t.line([[0,.36,-.2],[-.252,.272,-.303],[-.51,.341,-.314]],.121,0xd64620);
  t.pelt(-.595,.55,-.307,.216,.389,.225,fur,0,0,.54);
  lock(t,[-.693,.577,-.301],[-.902,.75,-.3],.122,fur);
  lock(t,[-.672,.556,-.199],[-.789,.854,-.169],.112,fur);
  lock(t,[-.592,.586,-.214],[-.628,.828,-.154],.099,fur);
  t.pelt(-.724,.867,-.307,.168,.24,.177,white,0,0,.045);
  lock(t,[-.73,.93,-.316],[-.657,1.144,-.271],.135,white);
  lock(t,[-.789,.906,-.3],[-.849,1.062,-.296],.094,white);
  lock(t,[-.659,.892,-.263],[-.561,1.013,-.25],.078,white);
}

function mookie(k){
  const {head:h,body:b,tail:t,armL,eyes,nose,pad,black,white,fur,rose,gold}=k;
  const shell=0x394065,teal=0x57f4ed,pink=0xff427c,ink=0x16162a;
  const gShell=k.enamel(shell),gTeal=k.enamel(teal),gPink=k.enamel(pink),gInk=k.enamel(ink);
  // Short triangular ears, satin crown band and oversized cushioned headphones.
  for(const s of [-1,1])ear(earRig(k,s,.297,1.45,-.06),s,.297,1.45,-.06,.391,.108,.218,.024,fur,0xf48699);
  h.pelt(0,1.207,0,.503,.443,.424,fur);
  h.line([[-.489,1.236,-.145],[-.405,1.495,-.184],[-.221,1.647,-.177],[0,1.686,-.166],[.221,1.647,-.177],[.405,1.495,-.184],[.489,1.236,-.145]],.043,gShell);
  for(const s of [-1,1]){
    h.oval(s*.473,1.224,-.059,.099,.184,.163,gInk);
    h.oval(s*.526,1.224,-.056,.086,.156,.142,gTeal);
    h.oval(s*.562,1.224,-.057,.068,.132,.117,gShell);
    h.oval(s*.616,1.224,-.057,.024,.074,.074,gPink);
    h.line([[s*.6,1.331,-.064],[s*.622,1.293,-.134],[s*.62,1.224,-.155]],.009,gold);
  }
  // White blaze opening into a tuxedo mask and a round chin.
  h.oval(0,1.185,.416,.068,.164,.047,white,-.053,0,-.035);
  h.oval(0,.97,.266,.272,.159,.14,white);
  for(const s of [-1,1]){
    // Cheek ruffs curve away from the lower edge of the headphones.
    h.pelt(s*.326,1.071,.111,.176,.158,.222,fur,0,0,.19*s);
    lock(h,[s*.396,1.088,.169],[s*.578,1.079,.193],.104,fur);
    lock(h,[s*.348,1.026,.163],[s*.536,.966,.157],.107,fur);
    lock(h,[s*.326,1.003,.122],[s*.443,.9,.126],.082,fur);
    h.oval(s*.119,1.042,.361,.157,.113,.107,white,0,0,-.059*s);
    pad(s,.19,1.044,.446,.058,white);
    h.oval(s*.213,1.372,.352,.055,.018,.019,0xa6bfd4,0,.44*s,-s*.18);
    // Silvery guard hairs along the brow and at the inner base of each ear.
    lock(h,[s*.209,1.378,.367],[s*.261,1.397,.328],.009,0xd2f0ff,.001);
    lock(h,[s*.307,1.526,.136],[s*.323,1.611,.106],.016,0xc5dff2,.001);
    lock(h,[s*.304,1.526,.133],[s*.366,1.586,.116],.014,0xe5f7ff,.001);
    h.blush(s*.301,1.096,.332,.059,.031,.017,rose,fur,0,.52*s);
    for(const n of [-1,0,1]){
      h.line([[s*.22,1.042+n*.018,.435],[s*.372,1.059+n*.046,.409],[s*(.538+.024*n),1.037+n*.087,.311]],.0065,white);
    }
  }
  // A honey-coloured socket separates the moving eyes from the dark mask.
  eyes(.195,1.224,.397,.09,{pad:0xffbe65});
  // Pink nose and tiny tongue under two curled lips.
  h.oval(0,1.001,.447,.041,.038,.018,rose);
  h.line([[-.093,1.033,.465],[-.055,1.012,.466],[0,1.041,.463],[.055,1.012,.466],[.093,1.033,.465]],.01,black);
  h.line([[0,1.04,.463],[0,1.087,.467]],.009,black);
  h.oval(0,1.107,.455,.052,.036,.033,rose);
  h.oval(-.012,1.121,.484,.013,.007,.005,white);
  // Arcade varsity jacket with striped trim, a chest patch and white mittens.
  b.oval(0,.685,.255,.122,.162,.039,white);
  for(const s of [-1,1]){
    b.line([[s*.148,.771,.23],[s*.083,.65,.294],[s*.018,.541,.293]],.022,ink);
    b.line([[s*.145,.764,.251],[s*.083,.65,.314],[s*.018,.541,.31]],.009,teal);
    k.feet.pelt(s*.195,.254,-.061,.156,.202,.186,fur,.23,0,-s*.11);
  }
  b.box(.172,.59,.25,.088,.088,.018,gold,0,.39,.785);
  b.box(.172,.59,.264,.047,.047,.012,pink,0,.39,.785);
  // Handheld controller with a proper cross pad and contrasting action buttons.
  const x=-.408,y=.517;
  armL.box(x,y,.267,.282,.132,.078,shell);
  for(const s of [-1,1])armL.oval(x+.133*s,y-.021,.271,.085,.098,.065,shell,0,0,.32*s);
  armL.box(x,y+.031,.309,.058,.014,.013,teal);
  armL.box(x-.117,y,.33,.09,.029,.032,teal);
  armL.box(x-.117,y,.33,.029,.09,.033,teal);
  armL.oval(x+.092,y-.017,.333,.023,.023,.014,gold);
  armL.oval(x+.15,y+.021,.332,.024,.024,.014,pink);
  // A question-mark tail, finished with a white tip.
  t.pelt(-.589,.93,-.31,.101,.087,.089,white,0,0,-.43);
  t.line([[0,.36,-.2],[-.229,.26,-.303],[-.526,.241,-.315],[-.704,.345,-.31],[-.753,.62,-.31],[-.732,.842,-.31]],.074,fur);
  t.line([[-.732,.842,-.31],[-.694,.922,-.31],[-.622,.941,-.31],[-.566,.907,-.31]],.085,white);
}

export function stars(id,k){
  if(id==='atrium')reynard(k);
  if(id==='street')mookie(k);
}
