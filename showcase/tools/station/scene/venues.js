import * as T from 'three';
import * as S from './surface.js';
import {shell as room} from './shell.js';
import {shopLife} from './shops.js';
import {embodied} from './embedded.js';

const {PI,sin,cos}=Math,tau=2*PI,sides=[-1,1],lambert={kind:'grain',bump:.4,tone:.08,ao:.25,jitter:.05};
const charcoal=0x1b2036,ink=0x0c0e1e,alloy=0x74829f,linen=0xffedc5,
  brass=0xe6ae59,coral=0xf35550,blue=0x408aca,mint=0x46ecd6,violet=0x92388c;
const hex=c=>'#'+c.toString(16).padStart(6,'0');

function painting(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}

// One illustration on the rear wall of each store. No remote images or store data.
function mural(id,tint){
  return painting(1024,512,(g,w,h)=>{
    const stroke=hex(tint);
    function line(points,c,width=2,fill=false){
      g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
      if(fill){g.fillStyle=c;g.fill();}
      else{g.strokeStyle=c;g.lineWidth=width;g.stroke();}
    }
    function circle(x,y,r,c,solid=true,line=3){
      g.beginPath();g.arc(x,y,r,0,tau);
      if(solid){g.fillStyle=c;g.fill();}else{g.strokeStyle=c;g.lineWidth=line;g.stroke();}
    }
    const grad=g.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#141b39');grad.addColorStop(1,stroke+'b5');
    g.fillStyle='#130d2e';g.fillRect(0,0,w,h);g.fillStyle=grad;g.fillRect(0,0,w,h);
    if(id==='deck'){
      for(let i=0;i<34;i++){
        line([[i*32,0],[i*32,h]],'#bff2ff2a',1);line([[0,i*32],[w,i*32]],'#bff2ff2a',1);
      }
      for(const x of [265,751]){
        for(const r of [49,67,76,96])circle(x,309,r,'#e5fcff',false,2);
        for(let i=0;i<8;i++){
          const a=i*PI/4;line([[x,309],[x+49*cos(a),309+49*sin(a)]],stroke,6);
        }
        line([[x,131],[x,431]],stroke,2);
      }
      line([[97,293],[156,239],[388,195],[487,126],[640,127],[747,181],[881,182],
        [921,230],[873,327],[831,327],[804,237],[701,238],[659,341],[354,341],
        [318,226],[218,226],[177,318],[97,318],[97,293]],'#ffffff',5);
      line([[416,196],[501,143],[624,143],[695,196],[416,196]],stroke,4);
      line([[196,400],[196,420],[819,420],[819,400]],stroke,3);
    }else if(id==='suit'){
      for(let i=0;i<8;i++)circle(512,256,370-i*33,i%2?'#ffa768':stroke,false,3);
      for(let i=0;i<26;i++){
        const x=i*41,y=242+sin(i*.79)*84;
        circle(x,y,12+(i%4)*3,i%2?stroke:'#fff1d1');
      }
      circle(512,256,138,'#1b122e');
      for(const s of sides){
        line([[512+s*78,225],[512+s*102,114],[512+s*6,188]],'#fff1d1',2,true);
      }
      circle(512,253,96,'#fff1d1');circle(512,252,69,'#311b49');
      for(const s of sides)circle(512+s*34,240,10,stroke);
      line([[501,272],[512,279],[523,272]],'#ffd375',5);
    }else if(id==='coil'){
      circle(512,183,120,'#ffe59d');
      for(let i=0;i<4;i++){
        const peaks=Array.from({length:25},(_,j)=>[46*j,258+57*i+sin(j*.77+i*2)*56+cos(j*.38+i)*29]);
        line([[0,h],...peaks,[w,h]],['#c06475','#7c3965','#392a5c','#151936'][i],1,true);
      }
      for(let j=0;j<6;j++){
        const x=212+j*48,y=112+22*sin(j);
        line([[x-13,y-6],[x,y],[x+13,y-6]],'#ffefcc',3);
      }
    }else if(id==='spark'){
      g.fillStyle='#412235';g.fillRect(0,0,w,h);
      for(let j=0;j<7;j++)circle(512,256,146+j*13,j%2?'#ffb567':'#d98b51',false,2);
      for(const s of sides)for(let j=0;j<8;j++){
        g.save();g.translate(512+s*(274+23*j),130+39*j);g.rotate(j*.99);
        g.beginPath();g.ellipse(0,0,21,33,0,0,tau);g.fillStyle='#ee9c60';g.fill();
        line([[0,-33],[-4,-8],[4,8],[0,33]],'#412235',4);g.restore();
      }
      circle(592,260,46,'#ffebc7',false,17);
      line([[404,211],[598,211],[577,320],[550,351],[456,351],[429,320]],'#ffebc7',1,true);
      line([[381,370],[624,370]],'#eaa961',10);
      for(let i=0;i<3;i++){
        const x=463+i*40;
        line([[x,187],[x-9,154],[x+6,124],[x,96]],'#ffe2b6',8);
      }
    }else{
      for(const s of sides)for(let j=0;j<11;j++){
        const x=512+s*(176+j*25),y=233+sin(j*7)*190;
        line([[512,245],[x,245],[x,y],[x+s*92,y]],j%2?stroke:'#c3f5f5',4);
        circle(x+s*92,y,8,'#e5ffff');
      }
      circle(512,256,173,'#1a1938');circle(512,256,166,stroke,false,4);
      line([[512,125],[512,297]],'#faf3cf',29);line([[432,223],[512,308],[592,223]],'#faf3cf',28);
      line([[416,312],[416,353],[608,353],[608,312]],stroke,18);
    }
  });
}

export function venues(group,id,{width,depth,height,accent},block){
  const tint=new T.Color(accent).getHex(),half=width/2,z0=-depth/2,back=-depth;
  const cafe=id==='spark',cloth=id==='coil',warm=cafe||cloth;
  const wall=cafe?0x643239:cloth?0x392140:id==='suit'?0x262049:0x102942;
  const trim=warm?brass:alloy;
  const shell=S.detail(new T.MeshLambertMaterial(),lambert),light=new T.MeshBasicMaterial({toneMapped:false});
  const batches=[],shadows=[],pose=new T.Object3D(),local=new T.Matrix4(),tintColor=new T.Color();
  // Only the moving parts are uploaded again during a walk.
  let path;
  function batch(shape,material=shell){
    const parts=[];
    batches.push({shape,material,parts});
    return (x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>{
      pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
      parts.push({m:new T.Matrix4().multiplyMatrices(local,pose.matrix),c,path});
    };
  }
  const cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,12);
  const box=batch(cube),led=batch(cube,light),disk=batch(drum),glow=batch(drum,light),
    oval=batch(new T.SphereGeometry(1,9,5)),hoop=batch(new T.TorusGeometry(1,.041,4,24),light);
  function move(x,z,angle,build,animate){
    local.makeRotationY(angle).setPosition(x,0,z);path=animate;
    build();path=null;local.identity();
  }
  function panel(mat,x,y,z,w,h,pitch=0){
    const p=new T.Mesh(new T.PlaneGeometry(w,h),mat);p.position.set(x,y,z);p.rotation.x=pitch;group.add(p);
  }
  function obstacle(x,z,w,d){
    block(x,z,w,d);shadows.push([x,z,w,d]);
  }
  box(0,height+.07,z0,width,.14,depth,wall);
  // The service spine extends 19.5 cm inside the back plane.
  box(0,height/2,back+.179,width,height,.074,wall);
  box(0,2.85,back+.253,6.95,3.69,.1,ink);
  panel(mural(id,tint),0,2.85,back+.32,6.67,3.4);
  for(const s of sides){
    led(0,2.85+s*1.75,back+.325,6.83,.036,.024,tint);
    box(s*(half+.067),height/2,z0,.134,height,depth,wall);
    box(s*(half-.09),.17,z0,.18,.34,depth,trim);
    led(s*(half-.21),.369,z0,.026,.053,depth,tint);
    for(let j=0;j<6;j++){
      const z=-(j+.5)*depth/6;
      box(s*(half-.084),height/2,z,.17,height,.13,trim);
      box(s*(half-.62),height-.53,z,.24,1.51,.135,trim,0,0,-s*.78);
      box(s*1.95,height-.116,z,3.93,.21,.153,warm?0x7e4253:charcoal);
      led(s*1.95,height-.233,z,3.57,.026,.055,warm?linen:tint);
      if(warm&&j%2===1){
        const h=1.06+j*.15;
        disk(s*2.73,height-h/2,z,.019,h,.019,ink);
        disk(s*2.73,height-h,z,.299,.28,.299,brass);
        glow(s*2.73,height-h-.154,z,.248,.035,.248,linen);
      }
    }
    for(let j=0;j<4;j++)box(s*(3.6+j*.288),height/2,back+.271,.122,height,.17,trim);
  }
  function plinth(x,z,r,h){
    disk(x,h*.49,z,r*.86,h*.98,r*.86,charcoal);
    disk(x,.075,z,r,.15,r,trim);disk(x,h-.064,z,r,.127,r,ink);
    glow(x,h-.062,z,r+.014,.046,r+.014,tint);obstacle(x,z,2*r,2*r);
  }
  function spin(x,z,s,speed){
    const m=new T.Matrix4();
    return t=>m.makeRotationY(s*(t*speed-.65)).setPosition(x,0,z);
  }

  function garage(){
    // A pit rail, chequerboard marshalling panels and a rolling tool chest.
    for(const s of sides){
      for(let j=0;j<9;j++)for(let k=0;k<3;k++){
        box(s*(1.55+j*.335),3.584+k*.325,-5.202,.334,.324,.082,(j+k)%2?ink:linen);
      }
      for(const x of [1.52,4.32])disk(x*s,4.809,-5.202,.031,1.795,.031,alloy);
      led(s*2.898,3.356,-5.19,3.037,.091,.121,tint);
      const chest=s*3.731;
      obstacle(chest,-2.015,1.134,.829);
      box(chest,.639,-2.015,1.115,.929,.786,s<0?blue:coral);
      for(let j=0;j<4;j++){
        box(chest,.335+j*.214,-1.603,1.027,.183,.056,ink);
        box(chest,.387+j*.214,-1.563,.745,.028,.042,alloy);
      }
      for(const q of sides){
        disk(chest+q*.424,.162,-1.81,.131,.079,.131,ink,PI/2);
        disk(chest+q*.424,.162,-2.19,.131,.079,.131,ink,PI/2);
      }
      box(chest,1.126,-2.015,1.167,.091,.851,alloy);
      for(let j=0;j<4;j++){
        disk(chest-.391+j*.245,1.254,-2.168,.049,.197,.049,ink);
        disk(chest-.391+j*.245,1.41,-2.168,.078,.171,.078,[brass,coral,blue,mint][j]);
      }
      const x=s*2.73,v=-4.69,c=s===1?coral:blue;
      plinth(x,v,1.27,.49);
      move(0,0,0,()=>{
        box(0,.83,0,1.08,.283,1.93,c);box(0,1.001,-.086,.893,.203,1.15,c);
        box(0,1.18,-.095,.827,.318,.808,ink);box(0,1.356,-.103,.813,.071,.869,c);
        box(0,1.157,.407,.756,.41,.085,0x378eae,-.523);
        box(0,.754,1.015,1.19,.089,.091,alloy);
        box(0,.858,1,.51,.125,.064,charcoal);box(0,1.208,-.954,1.282,.069,.223,ink);
        for(const a of sides){
          led(a*.396,.924,.982,.19,.065,.038,linen);
          led(a*.371,.841,-.972,.25,.072,.028,coral);
          box(a*.368,1.059,-.965,.044,.273,.062,trim);
          box(a*.42,1.193,-.067,.047,.34,.033,c);
          box(a*.556,.829,.01,.07,.075,.74,linen);
          for(const b of sides){
            disk(a*.545,.735,b*.599,.247,.207,.247,ink,0,0,PI/2);
            disk(a*.657,.735,b*.599,.172,.033,.172,trim,0,0,PI/2);
            glow(a*.679,.735,b*.599,.088,.017,.088,tint,0,0,PI/2);
          }
        }
      },spin(x,v,s,.47));
      for(let i=0;i<3;i++){
        const z=-2.1-i*.968;
        disk(s*4.483,1.96,z,.43,.304,.43,ink,0,0,PI/2);
        disk(s*4.293,1.96,z,.29,.116,.29,[coral,alloy,brass][i],0,0,PI/2);
        glow(s*4.226,1.96,z,.099,.023,.099,tint,0,0,PI/2);
      }
    }
  }
  function lightbox(){
    for(const s of sides){
      const x=s*2.66,z=-4.895;
      plinth(x,z,1.105,.57);
      move(0,0,0,()=>{
        const coat=s===1?brass:linen;
        oval(0,1.33,0,.413,.544,.345,coat);
        oval(0,1.253,.263,.287,.305,.119,ink);
        oval(0,2.188,.015,.647,.608,.558,coat);
        oval(0,2.159,.369,.529,.37,.236,charcoal);
        for(const a of sides){
          oval(a*.202,.769,.065,.19,.184,.259,coat);
          oval(a*.435,1.431,.013,.144,.268,.178,coat,0,0,a*.37);
          glow(a*.208,2.197,.554,.055,.137,.055,tint);
          if(s<0){
            oval(a*.423,2.667,0,.165,.295,.145,coat,0,0,-a*.495);
            oval(a*.423,2.66,.084,.107,.219,.095,coral,0,0,-a*.495);
          }else{
            disk(a*.584,2.169,0,.179,.167,.179,alloy,0,0,PI/2);
            disk(a*.262,2.733,0,.029,.414,.029,ink);
            oval(a*.262,2.952,0,.082,.082,.082,coral);
          }
        }
        led(0,2.042,.595,.144,.026,.021,tint);
        led(0,1.33,.391,.194,.19,.022,tint,0,0,PI/4);
      },spin(x,z,s,.348));
      // Capture rig with a moving frame and two spot meters.
      for(const q of sides){
        const u=s*2.66+q*1.068;
        box(u,1.889,-5.596,.117,2.986,.104,trim);
        box(u,.339,-5.596,.287,.678,.187,charcoal);
        obstacle(u,-5.596,.287,.187);
      }
      const scan=new T.Matrix4();
      move(0,0,0,()=>{
        led(0,0,0,2.11,.032,.034,tint);
        for(const q of sides){
          box(q*1.069,0,0,.23,.287,.19,ink);
          led(q*1.069,0,.107,.079,.083,.043,linen);
        }
      },t=>scan.makeTranslation(x,1.962+1.206*sin(t*1.58+s),-5.589));
      box(s*2.65,.705,-1.74,2.03,.142,.59,alloy);
      for(const a of sides)box(s*2.65+a*.81,.32,-1.74,.095,.64,.477,ink);
      for(let j=0;j<4;j++)oval(s*2.65-.732+.488*j,.987,-1.74,.208,.208,.208,[alloy,coral,violet,brass][j]);
      obstacle(s*2.65,-1.74,2.03,.59);
      for(const a of sides){
        const u=s*2.65+a*.96;
        disk(u,4.715,-3.55,.032,1.83,.032,ink);
        box(u,3.87,-3.55,.948,.727,.169,charcoal,-.524);
        led(u,3.824,-3.633,.861,.657,.028,linen,-.524);
      }
    }
  }
  function apparel(){
    const cloths=[blue,coral,linen,mint,violet,brass];
    // Flat-fold display, hanging totes and a return bin at the end of each rack.
    for(const s of sides){
      const x=s*2.373;
      obstacle(x,-7.344,1.629,.794);
      box(x,.477,-7.344,1.609,.913,.779,0x84503e);
      box(x,.937,-7.344,1.668,.074,.829,brass);
      for(let k=0;k<2;k++)for(let j=0;j<5-k;j++){
        const u=x+(k-.5)*.738,y=1.013+j*.091;
        box(u,y,-7.288,.611,.084,.529,cloths[(j+3*k)%6]);
        box(u,y,-7.014,.105,.032,.027,linen);
      }
      for(const q of sides){
        const z=-3.91+q*.245;
        box(s*3.795,.41,z,.452,.81,.392,q>0?violet:linen);
        hoop(s*3.795,.861,z,.121,.153,.134,brass,0,PI/2);
      }
      obstacle(s*3.795,-3.91,.453,.883);
    }
    function shirt(y,c){
      box(0,y,0,.53,.676,.21,c);
      disk(0,y+.331,0,.149,.058,.117,ink);
      box(0,y+.007,.113,.195,.195,.015,ink,0,0,PI/4);
      led(0,y+.01,.124,.119,.119,.012,tint,0,0,PI/4);
      for(const s of sides){
        box(s*.331,y+.186,0,.226,.254,.204,c,0,0,s*.489);
        box(s*.386,y+.078,0,.231,.032,.209,linen,0,0,s*.489);
      }
    }
    for(const s of sides){
      const x=s*2.38;
      plinth(x,-3.198,.702,.171);
      move(0,0,0,()=>{
        disk(0,.678,0,.031,1.06,.031,brass);
        shirt(1.316,s<0?coral:blue);
        disk(0,1.729,0,.081,.154,.083,trim);
        oval(0,1.902,0,.147,.187,.152,trim);
        oval(0,2.014,0,.181,.121,.186,ink);
        box(0,1.982,.174,.313,.038,.181,ink);
        led(0,2.049,.179,.055,.05,.009,tint);
      },spin(x,-3.198,s,.295));
      const u=s*3.473;
      disk(u,1.863,-5.841,.037,2.82,.037,brass,PI/2);
      for(const a of sides){
        disk(u,.941,-5.841+a*1.397,.044,1.882,.044,alloy);
        box(u,.064,-5.841+a*1.397,.887,.127,.192,ink);
      }
      for(let i=0;i<6;i++){
        const v=-4.811-.414*i;
        move(u,v,-s*.635,()=>{
          disk(0,1.695,0,.02,.335,.02,trim);
          shirt(1.209,cloths[i]);
        });
      }
      obstacle(u,-5.841,1.05,2.88);
      for(let j=0;j<3;j++){
        const v=-3.06-j*1.316;
        box(s*4.51,2.757,v,.104,.83,.656,cloths[j+1]);
        hoop(s*4.494,3.193,v,.251,.251,.251,linen,0,PI/2);
        led(s*4.446,2.743,v,.029,.256,.256,tint,PI/4);
      }
    }
  }
  function lounge(){
    const oak=0x965137,beans=0x412338;
    box(-2.96,.524,-4.76,1.267,1.048,4.72,oak);box(-2.96,1.058,-4.76,1.398,.104,4.82,brass);
    obstacle(-2.96,-4.76,1.43,4.82);
    // Drum roaster, feed hopper, cooling rack and exhaust.
    disk(-2.966,1.661,-5.868,.509,1.545,.509,charcoal,PI/2);
    disk(-2.966,1.661,-5.078,.427,.121,.427,brass,PI/2);
    disk(-2.966,1.661,-5.006,.292,.031,.292,beans,PI/2);
    for(let i=0;i<21;i++){
      const a=i*2.4,r=.216*Math.sqrt(i/21);
      oval(-2.966+r*cos(a),1.661+r*sin(a),-4.989,.05,.028,.026,i%2?oak:0x98532e,0,0,a);
    }
    for(const s of sides){
      disk(-2.966+s*.375,1.98,-5.06,.096,.175,.096,linen,PI/2);
      box(-2.966+s*.375,1.98,-4.965,.016,.106,.01,ink,0,0,s*.42);
    }
    disk(-2.966,2.311,-5.965,.16,.588,.16,alloy);
    disk(-2.966,2.67,-5.965,.421,.417,.421,brass);
    disk(-2.966,2.886,-5.965,.354,.023,.354,beans);
    disk(-2.966,3.615,-6.561,.118,4.17,.118,charcoal);
    disk(-2.966,1.158,-4.46,.499,.109,.499,alloy);
    disk(-2.966,1.22,-4.46,.464,.054,.464,beans);
    move(0,0,0,()=>{
      box(0,1.298,0,.924,.061,.036,brass);box(0,1.298,0,.036,.061,.924,brass);
    },spin(-2.966,-4.46,1,1.71));
    function cup(x,y,z){
      disk(x,y+.108,z,.11,.208,.11,linen);disk(x,y+.218,z,.092,.009,.092,beans);
      hoop(x+.118,y+.111,z,.06,.065,.066,linen);
    }
    for(let i=0;i<3;i++)cup(-3.371+i*.379,1.11,-2.913);
    // A slow wave rolls across the studio meter while steam rises from the cups.
    for(let j=0;j<25;j++){
      const meter=new T.Matrix4();
      move(0,0,0,()=>{
        led(0,.235,0,.138,.47,.035,j%5?brass:tint);
      },t=>meter.makeScale(1,.376+.62*Math.abs(sin(t*2.487-j*.626)*cos(t*.539+j)),1)
        .setPosition((j-12)*.212,.321,back+.323));
    }
    for(let j=0;j<5;j++){
      const vapor=new T.Matrix4();
      move(0,0,0,()=>oval(0,0,0,.054,.063,.052,linen),t=>{
        const u=(t*.72+j*.2)%1;
        return vapor.makeScale(1-u,1-u,1-u).setPosition(-2.992+.079*sin(7*u),1.39+.481*u,-2.913);
      });
    }
    // A short podcast table with boom microphones and two upholstered seats.
    const x=2.836;
    disk(x,.459,-4.46,.186,.919,.186,brass);
    disk(x,.927,-4.46,.876,.124,.876,oak);
    obstacle(x,-4.46,1.78,1.78);
    for(const s of sides){
      const z=-4.46+s*1.387;
      disk(x,.298,z,.109,.567,.109,brass);disk(x,.098,z,.404,.159,.404,beans);
      oval(x,.586,z,.52,.14,.463,coral);
      oval(x,.931,z+s*.333,.51,.45,.139,coral,-s*.122);
      obstacle(x,z+s*.097,1.054,1.008);
      disk(x-.335,1.195,-4.46+s*.376,.029,.423,.029,ink);
      disk(x-.335,1.441,-4.46+s*.671,.025,.616,.025,alloy,s*1.311);
      oval(x-.335,1.536,-4.46+s*.981,.087,.103,.129,ink);
      cup(x+.345,.989,-4.46+s*.397);
      for(let j=0;j<2;j++){
        const v=-2.233-3.78*j;
        box(s*4.525,2.344,v,.338,.062,2.257,brass);
        for(let i=0;i<5;i++){
          const h=.338+.16*(i%2);
          disk(s*4.49,2.383+h/2,v+(i-2)*.413,.155,h,.155,i%2?linen:oak);
          disk(s*4.49,2.387+h,v+(i-2)*.413,.166,.06,.166,brass);
        }
      }
    }
  }
  function sorting(){
    for(const s of sides){
      const x=s*2.819;
      // A moving chase of pick lights under the conveyor and a stack of returns.
      const runner=new T.Matrix4();
      move(0,0,0,()=>{
        for(let k=0;k<3;k++)led(0,0,.174*k,.057,.066,.117,k===0?tint:linen);
      },t=>runner.makeTranslation(x-s*.766,.571,-4.98+((t*.71)%1.3)));
      box(x-s*.731,.572,-4.254,.096,.145,2.724,charcoal);
      for(let j=0;j<8;j++)led(x-s*.762,.637,-3.284-j*.274,.067,.032,.118,j%3?alloy:tint);
      for(let j=0;j<6;j++){
        const u=s*(2.154+j*.287);
        box(u,2.409,-2.526,.126,1.167,.158,charcoal);
        led(u,2.71,-2.423,.099,.373,.083,j%3?mint:tint);
      }
      box(x,3.058,-2.529,1.95,.142,.546,alloy);
      led(x,3.062,-2.25,1.853,.069,.053,tint);
      box(x,1.477,-7.139,1.725,2.952,.93,charcoal);
      obstacle(x,-7.139,1.725,1.092);
      for(let j=0;j<8;j++){
        const h=.957+j*.241;
        box(x,h,-6.661,1.522,.198,.148,alloy);
        led(x-.202,h,-6.581,1.01,.053,.021,j%3?tint:mint);
        led(x+.564,h,-6.581,.147,.06,.021,j%3?mint:coral);
      }
      // Equal-speed parcels follow the belt through opaque scanner cowls at both ends.
      for(const a of sides){
        const z=-4.247+a*1.729;
        box(x,.334,z,1.539,.668,1.242,charcoal);
        box(x,1.683,z,1.539,.423,1.242,charcoal);
        box(x,1.079,z+a*.523,1.539,.836,.211,ink);
        led(x,1.693,z+.634,1.284,.057,.021,tint);
        led(x,1.433,z-a*.463,1.251,.053,.078,mint);
        for(const b of sides){
          box(x+b*.693,1.038,z,.152,.953,1.242,ink);
          led(x+b*.784,1.077,z,.027,1.345,.095,mint);
          box(x+b*.682,.699,-4.247,.085,.29,3.46,alloy);
        }
      }
      for(let j=0;j<19;j++)disk(x,.675,-2.627-.181*j,.089,1.343,.089,ink,0,0,PI/2);
      obstacle(x,-4.247,1.612,4.731);
      for(let j=0;j<3;j++){
        const m=new T.Matrix4();
        move(0,0,0,()=>{
          box(0,1.029,0,.683,.531,.631,j%2?blue:brass);
          box(0,1.033,0,.695,.536,.128,linen);
          box(0,1.308,.072,.259,.016,.15,linen);
        },t=>m.makeTranslation(x,0,-5.976+((t*.73+j*1.153)%3.458)));
      }
      for(let i=0;i<3;i++){
        box(s*(2.66+i*.28),3.809,-6.956,.116,1.791,.112,alloy);
        led(s*(2.66+i*.28),4.707,-4.764,.079,.079,4.526,tint);
        box(s*(2.66+i*.28),3.31,-2.514,.117,2.821,.112,alloy);
      }
    }
  }

  ({deck:garage,suit:lightbox,coil:apparel,spark:lounge,sum:sorting})[id]();
  // Share the existing instance batches. Evaluate each gesture only once
  // per frame even when a figure spans both flat and rounded geometry.
  const rounded=batch(new T.IcosahedronGeometry(1));
  const people=embodied(group);
  shopLife(id,tint,{
    block:obstacle,
    box:(c,x,y,z,w,h,d,on=false,roll=0,pitch=0,yaw=0)=>(on?led:box)(x,y,z,w,h,d,c,pitch,yaw,roll),
    oval:(c,x,y,z,w,h,d)=>rounded(x,y,z,w,h,d,c),
    people,
    animate(fn,build){
      const p=new T.Object3D();let stamp;
      move(0,0,0,build,t=>{
        if(t!==stamp){
          p.rotation.set(0,0,0);fn(p,t);p.updateMatrix();stamp=t;
        }
        return p.matrix;
      });
    }
  });
  panel(painting(512,512,(g,w,h)=>{
    g.scale(w/width,h/depth);g.translate(half,depth);
    g.fillStyle=warm?'#462334':'#11263d';g.fillRect(-half,back,width,depth);
    g.strokeStyle=warm?'#170b1b77':'#7293b133';g.lineWidth=.018;
    for(let i=0;i<12;i++)for(let j=0;j<11;j++)g.strokeRect(-half+i*.784,-j*.785-.785,.784,.785);
    for(const s of sides){
      g.fillStyle=hex(tint)+'77';g.fillRect(s*1.186,back,.033,depth);
      const glow=g.createRadialGradient(s*2.73,z0,0,s*2.73,z0,4);
      glow.addColorStop(0,hex(tint)+'66');glow.addColorStop(1,'#00000000');
      g.fillStyle=glow;g.fillRect(-half,back,width,depth);
    }
    for(const [x,z,w,d] of shadows){
      g.save();g.translate(x,z);g.scale(w,d);
      const shadow=g.createRadialGradient(0,0,0,0,0,.912);
      shadow.addColorStop(0,'#030315fa');shadow.addColorStop(1,'#00000000');
      g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
    }
  }),0,0,z0,width,depth,-PI/2);

  const updates=[],temp=new T.Matrix4();
  for(const {shape,material,parts} of batches){
    if(!parts.length)continue;
    const mesh=new T.InstancedMesh(shape,material,parts.length),moving=[];
    parts.forEach(({m,c,path},i)=>{
      mesh.setColorAt(i,tintColor.setHex(c));mesh.setMatrixAt(i,m);
      if(path)moving.push({m,i,path});
    });
    if(moving.length){
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,height/2,z0),Math.hypot(half,height/2,z0));
      updates.push(t=>{
        for(const {m,i,path} of moving)mesh.setMatrixAt(i,temp.multiplyMatrices(path(t),m));
        mesh.instanceMatrix.needsUpdate=true;
      });
    }
    group.add(mesh);
  }
  const tick=t=>{people.update(t);for(const update of updates)update(t);};
  tick(0);
  room(group,{width,depth,height,accent:tint,id},{trim,pale:linen,piers:[0,1,2,3,4,5].map(j=>-(j+.5)*depth/6),pierW:.17,back:.22,skip:{back:[[-3.5,3.5]]}});
  return tick;
}
