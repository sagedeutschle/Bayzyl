import * as T from 'three';
import * as S from './surface.js';

// Miniature concessions, purely scenic. A single atlas and geometry batches
// cover every storefront in this room, including ones facing different ways.
const styles={
  records:  ['Moonwax Records',0x172445,0x3376ab,0x73ecff,2],
  spark:   ['Orion Coffee',0x441e1a,0x904125,0xffb762,0],
  flowers:  ['Lumen Florist',0x174333,0x53915c,0xffadc1,1],
  tea:      ['Jade Tea',0x12302e,0x29857b,0xaefcbd,3],
  pearls:   ['Pearl Tide',0x152754,0x34559a,0xaceaff,1],
  souvenirs:['Orbit Gifts',0x6c1931,0xb52f40,0xffc459,2],
  books:    ['Atlas Books',0x2e1d1b,0x90322d,0xffd083,3],
  pastry:   ['Rose Pastry',0x611c3c,0xcb5774,0xffc0b2,0],
  watches:  ['Aster Watches',0x0d1729,0x305368,0xffda8f,2],
  hats:     ['Halo Hats',0x351d48,0x8f4588,0xffb485,0],
  perfume:  ['Lyra Perfume',0x392043,0x803e67,0xffb9df,1],
  boats:    ['Model Boats',0x122b47,0x1d7690,0x78faff,3]
};
export function shops(group,specs){
  if(!specs.length)return ()=>{};
  const {PI:pi,sin,cos}=Math,ink=0x10111e,gold=0xd89b44,silk=0xffeac5,bulb=0xffda89;
  const temp=new T.Object3D(),base=new T.Matrix4(),color=new T.Color();
  const batches=new Map(),signs=[],motions=[],atlas=document.createElement('canvas');
  atlas.width=1024;atlas.height=160*specs.length;
  const g=atlas.getContext('2d');
  const forms={
    box:()=>new T.BoxGeometry(),round:()=>new T.CylinderGeometry(1,1,1,8),
    globe:()=>new T.SphereGeometry(1,6,3),flare:()=>new T.CylinderGeometry(1,.56,1,6),
    disc:()=>new T.CylinderGeometry(1,1,1,12),
    window:()=>new T.BoxGeometry()
  };
  const paint=S.family(new T.MeshStandardMaterial({roughness:.39,metalness:.22}),'arch',{finish:false});
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const glass=new T.MeshBasicMaterial({color:0x88edff,transparent:true,opacity:.105,depthWrite:false});
  let nod=null;
  function piece(type,c,x,y,z,w,h,d,glow=false,rx=0,rz=0,ry=0){
    const key=type+(glow?'Light':'')+(nod?'Head':'');
    if(!batches.has(key))batches.set(key,{type,material:type==='window'?glass:glow?light:paint,items:[]});
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz,'YXZ');
    temp.updateMatrix();
    batches.get(key).items.push([new T.Matrix4().multiplyMatrices(base,temp.matrix),c,nod]);
  }
  const box=(...p)=>piece('box',...p);
  const round=(c,x,y,z,r,h,on=false)=>piece('round',c,x,y,z,r,h,r,on);
  const gem=(c,x,y,z,r,on=false)=>piece('globe',c,x,y,z,r,r,r,on);
  const face=(c,x,y,z,r,d,on=false)=>piece(on?'round':'disc',c,x,y,z,r,d,r,on,pi/2);

  specs.forEach(({x,z,yaw=0,type},i)=>{
    const [name,body,accent,neon,shape]=styles[type];
    const key=Object.keys(styles).indexOf(type);
    base.makeRotationY(yaw).setPosition(x,0,z);
    const atlasY=i*160;
    g.fillStyle='#'+body.toString(16).padStart(6,'0');g.fillRect(0,atlasY,1024,160);
    g.font=shape===2?'bold 84px "Avenir Next", sans-serif':'bold 88px Georgia, serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff4cb';
    g.fillText(name.toUpperCase(),512,atlasY+82,835);
    g.fillStyle='#'+neon.toString(16).padStart(6,'0');
    for(const u of [55,969]){
      g.save();g.translate(u,atlasY+80);g.rotate(pi/4);g.fillRect(-14,-14,28,28);g.restore();
    }
    const sign=new T.PlaneGeometry(4.55,.57);
    sign.translate(0,3.46,.909);
    const uv=sign.attributes.uv;
    for(let n=0;n<4;n++)uv.setY(n,1-(i+.1+.8*(1-uv.getY(n)))/specs.length);
    const rear=sign.clone().rotateY(pi).translate(0,0,-.43);
    signs.push(sign.applyMatrix4(base),rear.applyMatrix4(base));
    // A solid back, fluted corner posts and deep display cases. Counter
    // lamps illuminate merchandise without adding WebGL lights per room.
    box(body,0,.1,0,5.49,.2,2.8);
    box(gold,0,.16,0,5.55,.049,2.84);
    box(body,0,1.597,-1.31,5.46,2.914,.16);
    box(accent,0,1.94,-1.196,5.22,2.29,.061);
    // The rear often faces a second promenade. Repeat the shop sign and
    // carry the fluted motif around so it reads cleanly from the train.
    box(gold,0,3.46,-1.297,4.655,.633,.038);
    box(gold,0,3.071,-1.317,5.48,.085,.158);
    for(const side of [-1,1]){
      box(gold,side*2.47,1.57,-1.398,.067,2.67,.032);
      box(neon,side*2.35,1.57,-1.398,.045,2.67,.032,true);
    }
    for(let j=-6;j<=6;j++){
      const h=.28+2.05*[1-Math.abs(j)/7,.55+.43*cos(j*.812),1-Math.floor(Math.abs(j)/2)*.25,.16+Math.abs(j)/7][shape];
      box(accent,j*.32,1.609,-1.395,.238,h,.052);
      box(gold,j*.32,1.609,-1.427,.044,h,.018);
    }
    box(body,0,.55,.96,5.41,.77,.8);
    box(gold,0,.939,.96,5.48,.067,.858);
    box(ink,0,.99,.96,5.46,.061,.845);
    for(const j of [-2,-1,0,1,2]){
      box(accent,j*1.04,.55,1.365,.949,.55,.025);
      box(gold,j*1.04,.55,1.39,.237,.237,.022,false,0,pi/4);
      box(body,j*1.04,.55,1.41,.158,.158,.018,false,0,pi/4);
    }
    for(const s of [-1,1]){
      box(body,s*2.59,.57,0,.218,.85,2.66);
      piece('window',0xffffff,s*2.61,1.93,-.01,.016,1.94,2.26);
      box(gold,s*2.63,.991,0,.227,.064,2.4);
      for(const v of [-1,1]){
        const u=s*2.565,w=v*1.17;
        box(body,u,1.67,w,.32,3,.325);
        box(gold,u+s*.164,1.71,w,.04,2.88,.142);
        box(gold,u,1.71,w+.171*v,.127,2.89,.044);
        box(neon,u,1.87,w+.2*v,.034,1.69,.027,true);
        box(gold,u,2.77,w,.38,.126,.38);
      }
      const lampX=s*1.49;
      round(gold,lampX,2.752,-.02,.019,.62);
      round(bulb,lampX,2.453,-.02,.16,.188,true);
      round(gold,lampX,2.367,-.02,.176,.041);
      gem(silk,lampX,2.36,-.02,.084,true);
      box(body,s*1.42,1.77,-.983,1.97,1.98,.15);
      for(let j=0;j<3;j++){
        const y=.988+j*.59;
        box(gold,s*1.42,y,-.72,1.94,.082,.48);
        box(bulb,s*1.42,y+.021,-.466,1.9,.028,.02,true);
      }
      box(body,s*1.503,1.076,.975,1.655,.11,.62);
      box(gold,s*1.503,1.112,.975,1.68,.022,.624);
      piece('window',0xffffff,s*1.503,1.37,1.305,1.666,.518,.017);
      box(gold,s*1.503,1.627,1.303,1.693,.026,.03);
      for(const dx of [-.824,.824])box(gold,s*1.503+dx,1.377,1.301,.026,.5,.027);
    }
    // Individual rooflines: striped fabric, scalloped fans, a stepped
    // marquee and a shallow lantern roof with upturned ends.
    box(body,0,3.061,-.22,5.47,.256,2.34);
    box(bulb,0,2.919,-.46,4.69,.027,.18,true);
    box(body,0,3.457,-.193,5.46,.721,2.156);
    box(gold,0,3.46,.886,4.655,.633,.038);
    for(const y of [3.103,3.812])box(gold,0,y,-.145,5.529,.065,2.356);
    if(shape===0){
      for(let j=-7;j<=7;j++){
        const c=j%2?accent:silk,u=j*.352;
        box(c,u,2.946,1.011,.352,.093,.909,false,.44);
        piece('globe',c,u,2.765,1.369,.176,.169,.072);
      }
      for(const s of [-1,1])box(accent,0,4.025,-.162+s*.44,5.1,.12,1.1,false,s*.479);
    }else if(shape===1){
      for(let j=-6;j<=6;j++){
        const h=.276+.21*cos(j*.492);
        box(accent,j*.374,3.819+h/2,-.56,.374,h,1.481);
        box(gold,j*.374,3.829+h,-.56,.383,.033,1.505);
      }
      box(accent,0,2.957,.93,5.102,.159,.667);
      for(let j=-4;j<=4;j++){
        piece('globe',accent,j*.553,2.882,1.185,.298,.211,.11);
        face(neon,j*.553,2.816,1.288,.064,.045,true);
      }
    }else if(shape===2){
      for(let j=0;j<3;j++){
        box(body,0,3.927+j*.14,-.239,4.43-j*1.15,.166,1.968-j*.14);
        box(neon,0,3.918+j*.14,-.239,4.47-j*1.15,.043,2-j*.14,true);
      }
      for(let j=0;j<3;j++)box(j===1?neon:accent,0,2.859+j*.079,.987,5.46,.082,.818,j===1);
    }else{
      for(let j=0;j<4;j++){
        box(j%2?body:accent,0,3.881+j*.108,-.188,5.16-j*.708,.124,2.28-j*.453);
      }
      for(const s of [-1,1]){
        box(gold,s*2.262,3.955,-.193,.94,.08,2.1,false,0,s*.249);
        for(let j=0;j<3;j++){
          const u=s*(1.67+j*.31);
          round(neon,u,2.849,1.079,.124,.313,true);
          round(gold,u,2.677,1.079,.09,.049);
        }
      }
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){
      box(neon,s*(2.37+j*.116),3.46,.896,.058,.51-j*.115,.06,true);
    }
    // Small, distinct stock silhouettes. Each shelf and the foreground case
    // share this coordinate frame, including the angled stations.
    const colors=[0xdb6244,0x4bccc9,0xffbd5a,0xfd9ab0,0x8e8aea,0x62a375];
    function stock(u,y,w,k){
      const c=colors[k%6],other=colors[(k+3)%6];
      switch(type){
        case 'records':
          box(c,u,y+.219,w,.433,.432,.064);
          face(ink,u+.053,y+.218,w+.047,.201,.029);
          face(other,u+.053,y+.218,w+.067,.071,.016,true);
          break;
        case 'spark':
          round(silk,u,y+.025,w,.211,.044);
          piece('flare',k%2?c:silk,u,y+.171,w,.161,.25,.161);
          round(0x381805,u,y+.299,w,.134,.015);
          face(silk,u+.173,y+.182,w,.079,.026,true);
          face(ink,u+.185,y+.182,w+.023,.048,.025);
          break;
        case 'flowers':
          piece('flare',gold,u,y+.089,w,.135,.178,.135);
          for(let j=-1;j<=1;j++){
            box(0x278c48,u+j*.052,y+.271,w,.028,.239,.04,false,0,-j*.5);
            gem(j?c:other,u+j*.116,y+.412-.062*Math.abs(j),w,.097);
          }
          break;
        case 'tea':
          piece('globe',k%2?silk:c,u,y+.172,w,.166,.164,.147);
          piece('flare',gold,u-.155,y+.205,w,.034,.18,.034,false,0,.9);
          round(gold,u,y+.34,w,.086,.042);
          break;
        case 'pearls':
          piece('flare',ink,u,y+.201,w,.211,.4,.139);
          for(let j=-2;j<=2;j++)box(silk,u+j*.07,y+.19+j*j*.045,w+.12,.069,.069,.063,true,0,pi/4);
          break;
        case 'souvenirs':
          box(c,u,y+.151,w,.384,.302,.304);
          box(gold,u,y+.151,w,.059,.309,.315);
          box(other,u,y+.311,w,.399,.071,.316);
          for(const j of [-1,1])box(silk,u+j*.052,y+.392,w,.108,.056,.063,false,0,j*.52);
          break;
        case 'books':
          for(let j=-1;j<=1;j++){
            const h=.355+((k+j)%3)*.046;
            box(colors[(k+j+6)%6],u+j*.133,y+h/2,w,.129,h,.25);
            box(silk,u+j*.133,y+.113,w+.126,.119,.03,.011);
          }
          break;
        case 'pastry':
          round(c,u,y+.093,w,.196,.174);
          round(silk,u,y+.211,w,.2,.067);
          gem(0xb42a3f,u,y+.291,w,.058);
          break;
        case 'watches':
          box(k%2?ink:body,u,y+.238,w,.148,.46,.104);
          face(gold,u,y+.228,w+.044,.146,.073);
          face(silk,u,y+.228,w+.092,.121,.025,true);
          box(ink,u+.031,y+.26,w+.114,.022,.107,.018,false,0,-.74);
          box(ink,u-.021,y+.245,w+.114,.023,.079,.018,false,0,.91);
          break;
        case 'hats':
          round(c,u,y+.063,w,.223,.056);
          round(c,u,y+.186,w,.141,.201);
          round(silk,u,y+.149,w,.145,.047);
          break;
        case 'perfume':
          box(c,u,y+.143,w,.231,.269,.178);
          box(silk,u,y+.151,w+.098,.129,.113,.024);
          round(gold,u,y+.309,w,.064,.075);
          gem(other,u,y+.393,w,.062,true);
          break;
        case 'boats':
          piece('flare',c,u,y+.064,w,.222,.127,.092);
          box(gold,u,y+.277,w,.023,.377,.022);
          box(silk,u+.053,y+.278,w,.073,.23,.025,false,0,.24);
          box(silk,u+.088,y+.229,w,.121,.133,.026,false,0,.41);
          box(other,u-.061,y+.247,w,.088,.154,.025,false,0,-.32);
          break;
      }
    }
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const count=type==='flowers'||type==='spark'?2:3;
        for(let n=0;n<count;n++)
          stock(s*1.418+(n-(count-1)/2)*.593,1.03+j*.59,-.684,3+j*4+n+s);
      }
      for(let j=-1;j<=1;j++)stock(s*1.502+j*.551,1.133,.935,5+j+s);
    }
    // One attendant per counter, with a small, staggered glance.
    const skin=[0xdf9661,0xa8654d,0xf3c694,0x91553d][key%4];
    box(accent,0,1.286,.206,.478,.702,.306);
    box(silk,0,1.403,.366,.211,.449,.036);
    box(gold,0,1.557,.394,.165,.087,.037);
    box(body,0,1.184,.388,.469,.07,.046);
    for(let j=0;j<2;j++)box(gold,0,1.347+j*.079,.391,.032,.036,.019);
    for(const s of [-1,1]){
      box(body,s*.262,1.362,.34,.123,.458,.149,false,-.41);
      box(accent,s*.234,1.17,.562,.129,.138,.425,false,.134);
      gem(skin,s*.231,1.146,.774,.087);
    }
    round(skin,0,1.665,.215,.086,.167);
    nod={phase:key*.561+i,axis:new T.Vector3(0,1.708,.203).applyMatrix4(base),pivot:new T.Matrix4()};
    piece('globe',skin,0,1.88,.215,.218,.225,.218);
    box(skin,0,1.858,.411,.052,.052,.048);
    for(const s of [-1,1])gem(skin,s*.201,1.883,.222,.054);
    piece('globe',ink,0,1.97,.177,.225,.184,.217);
    for(const s of [-1,1]){
      box(ink,s*.069,1.891,.391,.031,.044,.038);
      if(key%3===1)gem(ink,s*.171,1.83,.152,.118);
    }
    box(0x682934,0,1.81,.403,.063,.016,.018);
    round(body,0,2.068,.202,key%3===1?.305:.228,.05);
    round(accent,0,2.142,.202,.212,.131);
    round(neon,0,2.104,.202,.216,.032);
    nod=null;
  });
  const joints=new Set();
  for(const {type,material,items} of batches.values()){
    const mesh=new T.InstancedMesh(forms[type](),material,items.length);
    items.forEach(([matrix,c,joint],i)=>{
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(c));
      if(joint){joints.add(joint);motions.push({mesh,i,matrix,joint});}
    });
    group.add(mesh);
  }
  const labels=new T.BufferGeometry(),tex=new T.CanvasTexture(atlas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  for(const a of ['position','uv']){
    const data=signs.flatMap(s=>Array.from(s.attributes[a].array));
    labels.setAttribute(a,new T.Float32BufferAttribute(data,signs[0].attributes[a].itemSize));
  }
  labels.setIndex(signs.flatMap((s,i)=>Array.from(s.index.array,n=>n+4*i)));
  group.add(new T.Mesh(labels,new T.MeshBasicMaterial({map:tex})));
  const out=new T.Matrix4();
  function tick(t){
    for(const {phase,axis,pivot} of joints){
      const yaw=.29*sin(t*.73+phase),c=cos(yaw),s=sin(yaw);
      pivot.makeRotationY(yaw);
      pivot.setPosition(axis.x*(1-c)-axis.z*s,0,axis.z*(1-c)+axis.x*s);
    }
    for(const {mesh,i,matrix,joint} of motions){
      mesh.setMatrixAt(i,out.multiplyMatrices(joint.pivot,matrix));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0);
  return tick;
}
