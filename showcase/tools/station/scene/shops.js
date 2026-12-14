import * as T from 'three';

const {PI:pi,sin,cos}=Math,tau=2*pi;
const ink=0x111329,navy=0x273953,steel=0x57677f,cream=0xffeec6,pearl=0xfffbf2,
  pink=0xff407b,lime=0xb0ee4f,aqua=0x5febed,iris=0x8348c8,blue=0x115cca,red=0xde3941,
  gold=0xd79546,amber=0xffb345,oak=0xbd7740,walnut=0x562a25,green=0x167266;
const schemes={
  disc:[0x191439,0x201541,0x160c2b,pink],
  isles:[0x55342c,0x154642,0x37232b,amber],
  glyph:[0xf6c7c9,0xffe9cb,0xffb3c6,pink],
  weave:[0x925836,0x186456,0x573427,cream],
  shift:[0x283b51,0x12253b,0x081926,aqua],
  cube:[0xc6cbd0,0xe8ece9,0xd7e0ea,pearl]
};

// All coordinates are relative to the threshold. Each bay has one permanent
// route through its centre, with a second route around the back of the islands.
export function shops(group,id,{width,depth,height,accent},block){
  if(!Object.hasOwn(schemes,id))return null;
  const [floor,wall,roof,edge]=schemes[id],W=width/2,H=height,Z=-depth;
  const lit=new T.MeshBasicMaterial({toneMapped:false}),matte=new T.MeshStandardMaterial({roughness:.64,metalness:.08});
  const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,12),ball=new T.IcosahedronGeometry(1);
  const parts=new Map(),anims=[],mobile=[];
  const tmp=new T.Object3D(),pose=new T.Object3D(),shade=new T.Color(),world=new T.Matrix4();
  let joint=null;
  function moving(fn,build){
    joint={fn,m:new T.Matrix4()};anims.push(joint);build();joint=null;
  }
  function place(shape,c,x,y,z,w,h,d,glow=false,roll=0,pitch=0,yaw=0){
    const key=shape.id*4+(glow?2:0)+(joint?1:0);
    if(!parts.has(key))parts.set(key,{shape,mat:glow?lit:matte,items:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(pitch,yaw,roll,'YXZ');tmp.updateMatrix();
    parts.get(key).items.push({c,joint,m:tmp.matrix.clone()});
  }
  const box=(...args)=>place(cube,...args);
  const cyl=(c,x,y,z,r,h,glow=false,pitch=0,roll=0)=>place(drum,c,x,y,z,r,h,r,glow,roll,pitch);
  const dot=(c,x,y,z,r,glow=false)=>place(ball,c,x,y,z,r,r,r,glow);
  function ring(c,x,y,z,r,b,glow,n=32){
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      box(c,x+cos(a)*r,y+sin(a)*r,z,b,tau*r/n+.012,b,glow,a);
    }
  }
  function pendant(x,z,y,c){
    cyl(ink,x,(H+y)/2,z,.022,H-y);cyl(gold,x,y+.23,z,.116,.23);
    dot(c,x,y,z,.254,true);
  }
  function table(x,z,w,d,c,h=.86){
    block(x,z,w,d);
    box(c,x,h,z,w,.133,d);
    const shade=new T.Color(floor).multiplyScalar(.59).getHex();
    box(shade,x,.013,z,w+.058,.019,d+.059);
    for(const s of [-1,1])box(c,x+(w/2-.109)*s,h/2,z,.127,h,d-.16);
  }
  function plant(x,y,z,r){
    cyl(walnut,x,y+r*.4,z,r*.63,r*.83);
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      place(ball,j%2?0x55a047:green,x+r*.69*cos(a),y+1.46*r,z+r*.69*sin(a),r*.35,r*1.09,r*.332,false,-.69,0,-a);
    }
  }
  box(floor,0,-.07,Z/2,width,.14,depth);
  box(roof,0,H+.057,Z/2,width,.114,depth);
  box(wall,0,H/2,Z-.05,width,H,.104);
  const warm=id==='isles'||id==='weave',grid=id==='disc'||id==='shift';
  for(const s of [-1,1]){
    box(wall,s*(W+.048),H/2,Z/2,.1,H,depth);
    box(roof,s*(W-.058),.133,Z/2,.109,.266,depth);
    box(accent||edge,s*(W-.122),.237,Z/2,.04,.045,depth,true);
    for(let i=0;i<5;i++){
      const z=-.96-i*1.66;
      box(roof,s*(W-.077),H/2,z,.157,H,.13);
      box(warm?oak:cream,s*2.24,H-.039,z,3.35,.063,warm?.077:.25,!warm);
    }
    if(warm){
      box(walnut,2.8*s,H-.18,Z/2,.29,.34,depth);
      for(let k=0;k<3;k++)pendant(s*(2.21+.27*k),-1.61-k*2.61,3.66+(k%2)*.43,cream);
    }
  }
  if(grid)for(let i=-5;i<=5;i++){
    box(steel,i*.89,.008,Z/2,.018,.013,depth);
    if(i>=-4&&i<=4)box(steel,0,.008,Z/2+i*.92,width,.013,.021);
    if(i!==0&&Math.abs(i)<4)box(edge,i*1.48,H-.08,Z/2,.047,.057,depth,true);
  }
  if(warm)for(let k=1;k<29;k++)box(walnut,0,.005,k*Z/29,width,.01,.019);
  if(id==='disc'){
    // A pixel lantern in a neon halo, framed by short banks of jam cabinets.
    for(const [r,c] of [[1.98,iris],[2.14,aqua],[2.24,pink]])ring(c,0,2.9,Z+.076,r,.055,true,40);
    moving((o,t)=>o.position.set(0,2.84+.125*sin(2*t),Z+.176),()=>{
      const sprite=['40000000004','04000000040','00222222200','02212221220','22212221222','22222222222','02221112220','00222222200','00330003300'];
      sprite.forEach((row,j)=>[...row].forEach((v,i)=>{
        if(v!=='0')box([0,ink,pink,amber,aqua][v],(i-5)*.251,(4-j)*.251,0,.247,.247,.158,true);
      }));
    });
    for(const s of [-1,1]){
      for(let j=0;j<11;j++){
        const x=s*(1.566+j*.256),y=2.748+.77*(j/11);
        box(ink,x,y,-5.932,.203,.673,.163);
        moving((o,t)=>{o.position.set(x,y,-5.826);o.scale.y=.54+.43*sin(3.62*t+j*.63+s);},
          ()=>box(j%3?pink:aqua,0,0,0,.164,.57,.079,true));
      }
      for(let k=0;k<8;k++)box(k%2?pink:aqua,3.46*s,.55+k*.561,Z+.067,1.36,.041,.055,true,k%2?.14:-.14);
      for(let j=0;j<3;j++){
        const x=(1.98+1.01*j)*s,z=-5.47-.31*j,c=[pink,lime,iris,aqua,amber,red][j+(s<0?3:0)];
        block(x,z,.95,1.14);
        box(ink,x,1.19,z,.91,2.38,.79);
        box(c,x,2.162,z,.947,.39,.944);
        box(ink,x,2.16,z+.489,.81,.271,.048);
        for(let i=-2;i<=2;i++)box(c,x+i*.132,2.16,z+.52,.083,.17-.032*Math.abs(i),.044,true);
        for(const d of [-1,1])box(c,x+d*.434,1.04,z+.41,.047,2.08,.044,true);
        box(0x0a2454,x,1.54,z+.407,.742,.67,.049,true);
        for(let n=0;n<16;n++){
          const u=n%4,v=Math.floor(n/4);
          box(v===j?pearl:c,x+(u-1.5)*.159,1.786-v*.065,z+.447,.137,.047,.046,true);
        }
        moving((o,t)=>o.position.set(x+.244*sin(2.17*t+j),1.339+.163*Math.abs(sin(t*3.1+s+j)),z+.462),
          ()=>box(cream,0,0,0,.062,.062,.035,true));
        moving((o,t)=>o.position.set(x+.198*sin(2.14*t+j+.14),1.282,z+.452),
          ()=>box(c,0,0,0,.22,.035,.034,true));
        box(steel,x,1.053,z+.479,.899,.177,.365,false,0,.176);
        cyl(ink,x-.216,1.218,z+.55,.022,.154);dot(red,x-.216,1.306,z+.55,.071);
        for(let k=0;k<3;k++)cyl([aqua,amber,red][k],x+.08+.113*k,1.142,z+.55,.048,.062,true);
        box(c,x,.389,z+.412,.29,.189,.033);
        box(ink,x,.41,z+.441,.161,.061,.024);
      }
      block(s*3.7,-1.95,1.61,1.44);
      box(iris,s*3.7,.36,-1.95,1.61,.71,1.44);
      box(navy,s*4.28,.816,-1.95,.41,.58,1.42);
      box(pink,s*2.88,.224,-1.95,.053,.082,1.42,true);
    }
  }
  if(id==='isles'){
    const cloth=[0xd17144,0x297572,0x6d3051,0x395783,0xf8d295];
    for(const s of [-1,1]){
      const x=s*3.14;
      block(x,Z+.38,2.71,.76);
      box(walnut,x,2.39,Z+.353,2.71,4.78,.67);
      for(let j=0;j<6;j++){
        const y=.24+j*.724;
        box(oak,x,y,Z+.45,2.69,.108,.76);
        for(let k=0;k<12;k++){
          const u=x+(k-5.5)*.211,h=.392+.19*(.5+.5*cos(j*8.19+k*4.7));
          box(cloth[(j*4+k)%5],u,y+.06+h/2,Z+.63,.189,h,.361);
          box(gold,u,y+.149,Z+.817,.162,.029,.025,true);
        }
      }
      table(s*2.81,-4.34,2.24,1.53,oak);
      for(const y of [.255,.658])box(gold,s*2.81,y,-4.35,2.241,.032,.128);
      for(const k of [-1,1])box(gold,s*2.81+k*.839,.863,-3.56,.211,.151,.052);
      box(oak,s*3.05,4.76,Z+.424,2.905,.145,.94);
      if(s<0){
        // Brass screw press and moving platen over a stack of signatures.
        for(const k of [-1,1]){
          cyl(gold,x+k*.6,1.789,-4.41,.079,1.691);
          dot(amber,x+k*.6,2.693,-4.41,.123);
        }
        box(walnut,x,2.51,-4.41,1.61,.32,.56);
        box(cream,x,1.079,-4.41,1.1,.309,.894);
        moving((o,t)=>o.position.set(x,1.37+.28*(1+sin(1.3*t)),-4.41),()=>{
          box(walnut,0,0,0,1.368,.179,.997);
          cyl(gold,0,.901,0,.105,1.823);
          box(oak,0,1.66,0,1.26,.095,.095);
          for(const s of [-1,1])dot(gold,.649*s,1.66,0,.089);
          for(let j=0;j<10;j++)cyl(walnut,0,.228+j*.126,0,.13,.046);
        });
      }else{
        for(let k=0;k<6;k++)box(cloth[k%5],x-.501,1.011+k*.119,-4.34,.819,.115,1.09,false,0,0,.195*sin(k));
        for(let j=0;j<6;j++)box(cream,x-.5,1.009+.119*j,-3.782,.638,.061,.046,false,0,0,.195*sin(j));
        plant(x+.39,.925,-4.52,.39);
      }
    }
    ring(amber,0,3.13,Z+.098,1.507,.064,true);
    for(const s of [-1,1])for(let k=0;k<4;k++){
      box(oak,s*.591,3.056-.128*k,Z+.258,1.012,.031,.018,true,s*.292);
    }
    for(const x of [-1.4,1.4])box(gold,x,.019,Z/2,.031,.018,depth-.095,true);
    for(let i=0;i<9;i++)box(0x86322d,0,.014,-.536-.91*i,2.68,.01,.871);
    for(const s of [-1,1])for(let k=0;k<6;k++){
      const a=.072*k;
      box(k===0?gold:cream,s*.632*cos(a),2.85+.632*sin(a)+k*.045,Z+.106+k*.018,1.271,.829,.025,true,s*a);
    }
  }
  if(id==='glyph'){
    const palette=[pink,iris,blue,0xff953a,lime];
    for(let j=0;j<9;j++){
      const z=-.79-j*.827;
      box(cream,0,.014,z,2.62,.019,.764);
      box(palette[j%5],j%2?.36:-.36,.03,z,1.31,.016,.283,false,0,0,j%2?.29:-.29);
      box(ink,j%2?-.8:.8,.03,z,.261,.019,.261,false,0,0,.785);
    }
    // The oversized pencil tray is arranged by colour, like a swatch fan.
    for(let i=-2;i<=2;i++){
      const c=palette[i+2],x=i*1.694;
      box(c,x,2.16,Z+.053,1.555,4.32,.085,true);
      cyl(c,x,4.31,Z+.053,.778,.092,true,pi/2);
      for(let k=0;k<6;k++)box(cream,x,.46+k*.427,Z+.115,1.19,.092,.053,true,.23);
    }
    for(const s of [-1,1]){
      table(s*2.97,-5.34,2.733,1.686,pink);
      if(s<0){
        for(let i=-2;i<=2;i++){
          const c=palette[i+2],x=-2.96+i*.411;
          moving((o,t)=>{o.position.set(x,1.216+.113*sin(t*2+i),-5.31);o.rotation.z=-i*.087;},()=>{
            box(c,0,.94,0,.33,2.15,.33);
            box(ink,0,1.732,0,.339,.12,.339);
            box(cream,0,1.916,0,.341,.088,.341);
            for(let j=0;j<4;j++)box(j===3?ink:oak,0,2.073+j*.106,0,.305-.069*j,.123,.305-.069*j);
          });
        }
        box(iris,-2.96,1.26,-5.31,2.274,.66,.793);
        for(let j=0;j<5;j++)dot(palette[j],-3.776+j*.403,1.26,-4.915,.112,true);
      }else{
        box(ink,2.93,2.237,-5.41,1.957,2.493,.158);
        box(cream,2.93,2.237,-5.318,1.79,2.343,.05,true);
        cyl(pink,2.702,2.73,-5.267,.611,.042,true,pi/2);
        for(let i=-3;i<=3;i++)box(blue,3+i*.199,1.879,-5.205,.126,1.058,.061,true,-.491);
        for(let i=0;i<5;i++){
          cyl(palette[i],2.081+i*.422,1.06,-4.76,.147,.284,true);
          cyl(ink,2.081+i*.422,1.217,-4.76,.153,.039);
          cyl(cream,2.081+i*.422,1.061,-4.76,.152,.103,true);
        }
      }
      for(let k=0;k<6;k++)box(palette[k%5],s*(W-.094),H/2,-1.2-k*1.225,.136,H,.55);
    }
    cyl(iris,0,3.027,Z+.233,1.307,.19,true,pi/2);
    moving((o,t)=>{o.position.set(0,3.027,Z+.39);o.rotation.z=.36*t;},()=>{
      for(let i=0;i<9;i++)box(cream,.61*cos(i*tau/9),.61*sin(i*tau/9),0,.723,.214,.112,true,i*tau/9);
    });
  }
  if(id==='weave'){
    for(const x of [-2.678,-2.291]){
      for(let j=0;j<3;j++){
        const z=-3.88-.312*j;
        box(cream,x,1.159,z,.368,.039,.297);
        for(const k of [-1,1])dot(j===1?walnut:oak,x+k*.081,1.246,z,.091);
      }
    }
    // Fluted counter, lever espresso machine, porcelain and rising steam.
    block(-2.98,-4.62,3.01,1.98);
    box(walnut,-2.98,.526,-4.62,2.88,1.052,1.75);
    box(cream,-2.98,1.074,-4.62,3.01,.138,1.98);
    for(let i=0;i<19;i++)box(oak,-4.313+.148*i,.522,-3.731,.106,.994,.082);
    box(red,-3.39,1.71,-4.86,1.547,1.152,.786);
    box(steel,-3.39,1.606,-4.449,1.394,.711,.195);
    box(ink,-3.39,1.252,-4.171,1.522,.159,.74);
    for(const x of [-3.82,-3.19]){
      cyl(gold,x,1.89,-4.162,.144,.255);
      cyl(cream,x,1.523,-4.143,.166,.317);
      cyl(walnut,x,1.682,-4.143,.141,.017);
      cyl(cream,x,2.116,-4.456,.129,.084,true,pi/2);
      box(ink,x,2.135,-4.403,.028,.165,.046,false,.57);
      for(let i=0;i<4;i++)moving((o,t)=>{
        const v=(t*.52+i*.25)%1;
        o.position.set(x+.089*sin(v*8),1.716+.899*v,-4.1);o.scale.setScalar(.97-.76*v);
      },()=>dot(cream,0,0,0,.052,true));
    }
    for(const x of [-3.82,-3.19]){
      ring(cream,x+.206,1.513,-4.134,.077,.037,false,10);
      box(walnut,x+.148,1.827,-4.037,.296,.046,.06);
    }
    for(let i=0;i<3;i++)cyl(cream,-2.014,1.29+.28*i,-4.45,.22,.264);
    for(const z of [-2.76,-5.849]){
      block(2.92,z,2.706,2.19);
      cyl(walnut,2.92,.461,z,.141,.912);
      cyl(oak,2.92,.927,z,.71,.103);
      cyl(cream,2.65,1.035,z,.231,.051);
      dot(amber,2.65,1.117,z,.159);
      plant(3.218,.986,z-.119,.222);
      for(const s of [-1,1]){
        cyl(walnut,2.92,.337,z+s*.873,.108,.676);
        cyl(red,2.92,.645,z+s*.873,.353,.149);
        box(walnut,2.92,1.051,z+s*1.153,.665,.693,.112);
      }
    }
    for(let i=-8;i<=8;i++){
      box(i%2?cream:red,.546*i,4.767,Z+.659,.55,.114,1.374,false,0,.37);
      box(i%2?cream:red,.546*i,4.306,Z+1.296,.55,.341,.133);
    }
    for(const x of [-3.28,3.28]){
      block(x,Z+.41,2.374,.82);
      box(walnut,x,1.182,Z+.396,2.374,2.364,.756);
      for(let k=-1;k<=1;k++)plant(x+.619*k,2.36,Z+.412,.421);
      for(let k=-6;k<=6;k++)box(oak,x+.17*k,1.187,Z+.785,.092,2.217,.039);
      for(const y of [.171,2.19])box(gold,x,y,Z+.815,2.374,.072,.076);
    }
    ring(cream,0,2.646,Z+.11,1.424,.051,true);
    box(cream,0,2.422,Z+.183,1.229,.733,.116,true);
    ring(cream,.698,2.458,Z+.18,.265,.094,true,16);
    box(gold,0,1.89,Z+.17,1.67,.112,.123,true);
    for(let j=-1;j<=1;j++)box(cream,j*.304,3.273,Z+.18,.082,.551,.138,true,-.246);
  }
  if(id==='shift'){
    // A rotating terrain study with stacked cliff strata, a lookout and pines.
    for(const s of [-1,1]){
      block(s*2.951,-4.86,2.83,2.83);
      cyl(navy,s*2.951,.563,-4.86,1.387,1.126);
      for(const y of [.143,.264,1.115])cyl(aqua,s*2.951,y,-4.86,1.414,.053,true);
      for(let j=0;j<6;j++)box(steel,s*(W-.1),2.919,-.674-1.331*j,.15,5.364,.059);
      moving((o,t)=>{o.position.set(s*2.951,1.706+.092*sin(1.2*t),-4.86);o.rotation.y=t*.327*s;},()=>{
        if(s<0){
          cyl(oak,0,0,0,1.196,.442);cyl(lime,0,.226,0,1.21,.134);
          box(steel,0,.912,0,.884,1.261,.867);
          box(cream,0,1.526,0,1.088,.257,1.041);
          for(const a of [-1,1])for(const b of [-1,1]){
            box(cream,a*.436,1.74,b*.404,.212,.274,.221);
            box(amber,a*.444,.963,b*.174,.037,.359,.182,true);
          }
          for(let k=0;k<7;k++){
            const a=tau*k/7,x=.842*cos(a),z=.842*sin(a);
            cyl(walnut,x,.524,z,.061,.413);
            for(let j=0;j<3;j++)cyl(j===2?lime:green,x,.717+.19*j,z,.254-j*.07,.226);
          }
        }else{
          for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=0;k<3;k++){
            if(!(i||j||k===1))continue;
            box([0x1f65a2,0x2195b0,0x75d1e0][k],i*.671,k*.649,j*.671,.544,.544,.544);
            box(aqua,i*.671,k*.649+.275,j*.671,.411,.031,.058,true);
          }
        }
      });
    }
    // A scanner climbs each kit while the turntable rotates.
    for(const s of [-1,1]){
      for(const i of [-1,1]){
        box(steel,s*2.951+i*1.19,2.262,-5.962,.093,4.502,.086);
        box(amber,s*2.951+i*1.19,4.517,-5.962,.147,.162,.147,true);
      }
      moving((o,t)=>o.position.set(s*2.951,2.623+1.161*cos(t*1.561+s),-5.891),()=>{
        box(amber,0,0,0,2.49,.036,.046,true);
        for(const i of [-1,1])box(ink,i*1.19,0,0,.16,.251,.141);
      });
    }
    for(let j=0;j<4;j++)ring(j===3?amber:aqua,0,2.804,Z+.111,.63+.479*j,.056,true,6);
    for(const s of [-1,1])for(let i=0;i<9;i++)box(i%3?steel:blue,s*3.162,.609+i*.569,Z+.089,1.674,.411,.149);
  }
  if(id==='cube'){
    for(const s of [-1,1]){
      if(s>0)for(let i=0;i<6;i++)box(0xb4bdc7,0,.004,-1.4*i,width,.008,.015);
      for(let i=1;i<4;i++)box(0xb4bdc7,1.347*i*s,.004,Z/2,.017,.008,depth);
      box(pearl,2.821*s,H-.031,Z/2,2.15,.063,depth,true);
    }
    // Natural wood trestles, small aluminium devices and an exploded display.
    for(const s of [-1,1]){
      for(const z of [-2.74,-5.867]){
        const x=s*2.843;
        table(x,z,2.361,1.373,0xcfa270,.844);
        for(const k of [-1,1]){
          const u=x+k*.536;
          if(s===1){
            box(steel,u,.956,z,.939,.082,.624);
            box(ink,u,1.281,z-.39,.937,.667,.047,false,0,-.196);
            box(k<0?blue:iris,u,1.281,z-.351,.881,.611,.016,true,0,-.196);
            for(let j=0;j<4;j++)box(j%2?ink:steel,u,1.003,z-.198+j*.052,.781,.016,.028);
            box(navy,u,1.006,z+.166,.299,.016,.156);
            for(let l=0;l<4;l++){
              const v=l*.061;
              box(k<0?0x4fbeca:0xe276c4,u,1.072+v,z-.286-v*.195,.862,.046,.023,true,0,-.196);
            }
            cyl(cream,u-.164,1.402,z-.347,.107,.04,true,pi/2);
          }else{
            box(pearl,u,1.07,z,.163,.349,.111);
            box(ink,u,1.394,z,.585,.789,.061,false,0,-.286);
            box(k<0?pink:aqua,u,1.391,z+.039,.53,.723,.018,true,0,-.286);
            cyl(pearl,u,1.415,z+.084,.145,.031,true,pi/2-.286);
            for(let j=0;j<4;j++)box(cream,u-.186+j*.124,1.116,z+.136,.081,.065,.021,true,0,-.286);
          }
        }
      }
      block(3.061*s,Z+.558,1.638,1.112);
      box(0xe0b988,s*3.061,1,Z+.558,1.638,2,1.095);
      plant(s*3.061,2,Z+.529,.793);
      for(let i=0;i<9;i++)box(0xe0b988,s*(W-.055),2.886,-.662-.911*i,.111,5.628,.171);
    }
    for(const s of [-1,1]){
      for(let j=0;j<8;j++){
        const x=3.131*s+(j-3.5)*.267;
        box(steel,x,2.486,Z+.771,.093,.98,.1);
        box([aqua,iris,pink,cream][j%4],x,2.871,Z+.846,.196,.316,.092,true);
      }
    }
    for(let i=0;i<4;i++)moving((o,t)=>{
      o.position.set((i-1.5)*(.61+.21*sin(t*.84)),3.478,Z+1.163);o.rotation.y=.86;
    },()=>{
      box([ink,green,steel,navy][i],0,0,0,1.687,2.528,.105);
      if(i===0)for(const x of [-.51,.51])cyl(steel,x,.933,.058,.168,.071,false,pi/2);
      if(i===2)for(let j=0;j<9;j++)box(ink,-.644+.162*j,.853,.058,.105,.513,.042);
      if(i===1)for(let j=0;j<4;j++)box(gold,-.471+.312*j,0,.061,.207,2.258,.069,true);
      if(i===3){
        for(let j=0;j<15;j++)box(new T.Color(blue).lerp(new T.Color(pink),j/14).getHex(),0,-1.089+.156*j,.077,1.542,.162,.033,true);
        cyl(cream,0,0,.114,.385,.018,true,pi/2);
      }
    });
  }

  shopLife(id,accent||edge,{block,box,animate:moving,
    oval:(c,x,y,z,w,h,d)=>place(ball,c,x,y,z,w,h,d)});
  for(const {shape,mat,items} of parts.values()){
    const mesh=new T.InstancedMesh(shape,mat,items.length);
    items.forEach(({m,c},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,shade.set(c));});
    if(items[0].joint){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,H/2,Z/2),Math.hypot(W,H/2,Z/2));
      mobile.push({mesh,items});
    }
    group.add(mesh);
  }
  function tick(t){
    for(const j of anims){
      pose.position.set(0,0,0);pose.rotation.set(0,0,0);pose.scale.setScalar(1);
      j.fn(pose,t);pose.updateMatrix();j.m.copy(pose.matrix);
    }
    for(const {mesh,items} of mobile){
      items.forEach(({joint,m},i)=>mesh.setMatrixAt(i,world.multiplyMatrices(joint.m,m)));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);return tick;
}

// Work is staged at the same counter as its props. People turn and reach
// within their own registered footprints; the centre lane stays navigable.
export function shopLife(id,accent,{box,oval,animate,block}){
  const skins=[0xd18756,0xf6be96,0x8e4c32,0xb56e49,0xf2b47e];
  const hairs=[0x2c1820,0x892d29,0x211627,0x191422,0x713627];
  const jackets=[0x148787,0xb24a5f,0xff9541,0x3455a3,0x603d91];
  const sides=[-1,1];
  function shopper(x,z,yaw,n,task){
    const seated=task==='cast'||task==='guest',skin=skins[n],hair=hairs[n],coat=jackets[n];
    const lift=seated?-.125:0;
    if(!seated){
      block(x,z,.656,.68);
      oval(ink,x,.018,z,.391,.015,.318);
    }
    const person=(node,t)=>{
      node.position.set(x,lift,z);node.rotation.y=yaw+.068*sin(t*1.47+n);
    };
    animate(person,()=>{
      for(const s of sides){
        const u=s*.115,k=seated?.34:s*.057;
        if(seated)box(navy,u,.769,.201,.176,.193,.415);
        box(n%2?navy:ink,u,seated?.447:.437,k,.176,seated?.629:.715,.207);
        box(n%2?ink:pearl,u,seated?.214:.082,k+.049,.197,.137,.32);
        box(n%2?pearl:ink,u,seated?.152:.035,k+.06,.207,.05,.332);
        box(coat,s*.227,1.193,.061,.134,.368,.184,false,s*.12,-.31);
      }
      box(coat,0,1.073,0,.404,.601,.265);
      box(ink,0,.831,0,.42,.069,.278);
      box(cream,0,1.287,.134,.057,.174,.014);
      box(skin,0,1.398,0,.15,.163,.151);
      if(task==='serve'||task==='press'){
        box(walnut,0,.973,.151,.305,.55,.036);
        box(cream,0,1.096,.175,.143,.06,.014);
      }else{
        box(ink,0,1.077,-.178,.366,.451,.159);
        box(n%2?gold:green,0,1.038,-.266,.302,.259,.052);
        box(cream,0,1.115,-.298,.106,.042,.017);
        for(const s of sides)box(ink,s*.144,1.232,.135,.048,.277,.034);
      }
    });
    // Independent head, neck and shoulder motion keeps gestures grounded.
    animate((o,t)=>{
      person(o,t);o.position.y+=1.544;
      o.rotation.y+=.29*sin(.98*t+n);o.rotation.x=.12+.139*sin(2.15*t+n);
    },()=>{
      oval(skin,0,0,0,.173,.209,.176);
      oval(hair,0,.122,-.017,.196,.131,.204);
      oval(hair,0,.053,-.102,.181,.163,.129);
      box(skin,0,-.026,.163,.049,.064,.047);
      box(0x64323c,0,-.089,.145,.064,.016,.016);
      if(n===2)oval(hair,.029,.214,-.167,.093,.106,.121);
      for(const s of sides){
        box(ink,.069*s,.013,.14,.031,.047,.036);
        if(task==='cast'||task==='play')oval(ink,.179*s,.012,0,.066,.118,.1);
        else oval(skin,.159*s,-.024,0,.038,.066,.052);
        if(n===1||n===4)box(ink,s*.066,.015,.153,.099,.059,.019);
      }
      if(n===0||n===3){
        oval(coat,0,.173,-.019,.213,.096,.214);
        box(coat,0,.119,.151,.32,.032,.224);
      }else if(n===1)oval(hair,.061,.185,-.136,.125,.138,.126);
    });
    animate((o,t)=>{
      person(o,t);
      const f=sin((task==='play'?5.6:1.91)*t+n);
      o.position.y+=1.051;
      o.rotation.x=task==='cast'?-.32+.34*f:task==='press'?-.18+.21*f:-.14+.13*f;
    },()=>{
      for(const s of sides){
        box(coat,s*.206,.016,.258,.115,.123,.295,false,0,0,-s*.31);
        oval(skin,s*.166,.026,.421,.08,.079,.081);
      }
      if(task==='guest'){
        box(cream,.157,.078,.433,.136,.151,.143);
        box(walnut,.157,.157,.433,.105,.011,.106);
        return;
      }
      if(task==='play'||seated)return;
      if(task==='serve'){
        box(cream,0,.002,.412,.392,.029,.222);
        oval(amber,0,.075,.414,.137,.064,.089);
      }else{
        box(task==='press'?green:ink,0,.042,.428,.312,.24,.057,false,0,-.196);
        box(task==='press'?cream:aqua,0,.043,.391,.273,.192,.014,true,0,-.196);
      }
    });
  }
  const patrons={
    disc:[[-3,-4.78,pi,4,'play'],[2.01,-4.486,pi,2,'play'],[3.56,-3.49,-2.24,0]],
    isles:[[-2.608,-5.666,.09,1,'press'],[2.208,-3.044,2.84,3,'press']],
    glyph:[[-2.31,-3.903,-2.86,2],[1.801,-4.055,2.25,4]],
    weave:[[-1.836,-6.047,.109,0,'serve'],[-2.264,-2.994,-2.62,2,'serve'],[2.922,-3.633,.162,1,'guest']],
    shift:[[-2.43,-2.683,-2.419,3],[2.097,-6.95,.56,1]],
    cube:[[-2.601,-4.126,-2.91,0],[2.341,-4.343,2.82,4],[3.528,-4.166,-.98,1]],
    deck:[[-2.106,-2.56,-2.58,3],[2.531,-6.59,.32,2]],
    suit:[[-2.63,-2.997,-.056,0],[2.891,-3.004,2.931,1]],
    coil:[[-2.282,-5.034,-1.514,1],[2.071,-6.203,1.167,3]],
    spark:[[2.836,-5.847,-.11,2,'cast'],[2.836,-3.073,-3.054,1,'cast'],[-4.102,-3.574,1.558,3,'serve']],
    sum:[[-1.681,-3.658,-1.619,2],[1.705,-4.729,1.673,1]]
  };
  for(const visitor of patrons[id])shopper(...visitor);

  // Short secondary displays leave gaps for the approach and the rear route.
  function shelf(s,z,length,levels,kind){
    const x=s*4.35;
    const colors=kind==='books'?[green,oak,navy,red,gold]:[accent,pearl,red,blue,amber];
    block(x,z,.62,length);
    box(ink,s*4.547,levels*.315+.11,z,.09,levels*.63+.22,length);
    for(let j=0;j<levels;j++){
      const y=.206+j*.614;
      box(kind==='books'?oak:steel,x,y,z,.595,.085,length);
      box(accent,x-s*.302,y+.01,z,.033,.035,length-.021,true);
      const count=Math.floor(length/(kind==='books'?.189:.344));
      for(let i=0;i<count;i++){
        const u=z-length/2+(i+.5)*length/count,c=colors[(i+2*j+(s>0?1:0))%5];
        const h=.277+.155*(.5+.5*cos(i*4+j));
        if(kind==='parts'){
          box(c,x,y+.18,u,.433,.277,.29);
          box(ink,x-s*.221,y+.19,u,.023,.091,.179);
        }else{
          const d=kind==='books'?.17:.286;
          box(c,x,y+.045+h/2,u,.37,h,d);
          box(cream,x-s*.19,y+.151,u,.026,.047,d*.82);
        }
      }
    }
  }
  for(const s of sides){
    if(id==='disc')shelf(s,-3.833,1.672,4,'parts');
    if(id==='isles')for(const z of [-1.932,-6.297])shelf(s,z,2.26,4,'books');
    if(id==='glyph')shelf(s,-2.013,2.448,3,'tins');
    if(id==='shift')shelf(s,-1.828,2.38,3,'parts');
    if(id==='cube')shelf(s,-4.334,1.411,3,'parts');
    if(id==='coil')shelf(s,-1.493,1.986,3,'tins');
    if(id==='suit')shelf(s,-6.814,2.01,3,'parts');
    if(id==='deck')shelf(s,-6.799,2.18,3,'parts');
  }
  if(id==='weave')shelf(-1,-1.927,2.324,3,'tins');

  // Ceiling rails, alternating pennants or caged bulbs lower the apparent
  // ceiling without obstructing the displays at standing eye level.
  const flags=['glyph','coil','weave','disc'].includes(id);
  const bulbs=['isles','spark'].includes(id);
  if(flags||bulbs){
    const palette=id==='weave'?[cream,red,green]:[accent,amber,aqua,pearl,pink];
    const z=id==='glyph'?-3.654:-3.277;
    for(let i=-8;i<=8;i++){
      const x=.549*i,y=3.772+x*x*.054;
      box(ink,x,y,z,.597,.033,.033,false,x*.103);
      if(flags){
        const c=palette[(i+8)%palette.length];
        animate((o,t)=>{
          o.position.set(x,y,z);o.rotation.x=.24*sin(t*2.11-i*.429);
        },()=>{
          box(c,0,-.215,0,.391,.386,.052,true,x*.096);
          box(c,0,-.396,0,.278,.278,.042,true,pi/4);
        });
      }else{
        box(gold,x,y-.078,z,.073,.126,.092);
        oval(cream,x,y-.193,z,.105,.132,.105);
        box(cream,x,y-.202,z+.086,.095,.125,.061,true);
      }
    }
  }
}
