import {buildArcade} from './market-arcade.js';

// Sweep a solid cross section around the existing rail foundation. Only the
// outer edge changes depth. The concourse and the pressure hull never break.
export const crown=-.23;
export const sill=10.86;
export const ribsPerBay=24;
export function shellRadius(fraction){
  const u=Math.abs(fraction);
  return 15.59-.13*Math.min(1,u/.19)-1.05*Math.max(0,Math.min(1,(u-.19)/.15));
}
export function shellSection(u){
  const r=shellRadius(u);
  // The first two tenths overlap the fixed guideway above its spinning belt.
  return [[sill,-.082],[11.15,-.082],[11.45,crown],[11.74,crown],
    [r-.27,crown],[r-.22,-.16],[r-.06,-.16],[r,-.26],[r,-.37],
    [r-.094,-.43],[r-.094,-.78],[r-.024,-.805],[r-.024,-.89],
    [r-.29,-1.16],[r-.39,-1.20],[r-.51,-1.20],[r-.56,-1.13],
    [12.03,-1.13],[11.17,-.58],[11.13,-.30],[sill,-.30]];
}

export function buildMarketPiers(T,root,plots){
  const dark=0x101832,hull=0x233759,slate=0x405878,edge=0x7589a3;
  const copper=0xb56537,gold=0xedaa54,night=0x071029,ice=0x68e6f8,pearl=0xffebad;
  const width=2*Math.PI/plots.length;
  const plating=new T.MeshStandardMaterial({metalness:.50,roughness:.39,vertexColors:true});
  const lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const c=new T.Color(),pose=new T.Object3D();
  const sheet=()=>({xyz:[],rgb:[],ix:[]});
  const hullSkin=sheet(),glass=sheet(),fittings=[],lights=[],signals=[];
  function face(target,a,b,d,e,tint){
    const i=target.xyz.length/3;
    target.xyz.push(...a,...b,...d,...e);
    c.set(tint);
    for(let j=0;j<4;j++)target.rgb.push(c.r,c.g,c.b);
    target.ix.push(i,i+1,i+2,i,i+2,i+3);
  }
  const point=(a,[r,y])=>[r*Math.sin(a),y,r*Math.cos(a)];
  const meridian=(a,u)=>shellSection(u).map(coord=>point(a,coord));
  // Local Y is up. The long axis of a rib points directly away from the hub.
  function block(a,x,y,r,w,h,d,col,lit=false,roll=0,pitch=0){
    pose.position.set(x*Math.cos(a)+r*Math.sin(a),y,r*Math.cos(a)-x*Math.sin(a));
    pose.rotation.set(pitch,a,roll,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
    (lit?lights:fittings).push({matrix:pose.matrix.clone(),col});
  }

  // The back walls are visible on orbit. Fold the service side of each shop
  // into the deck with a cargo shutter, illuminated reveals and paired ducts.
  function service(p){
    const {frontage:a,x,z,scale:s,y,accent,id}=p;
    const profile={
      disc:[1.14,1.35],cube:[.95,1.41],coil:[.98,1.84],
      glyph:[.98,.96],sum:[.94,1.33],shift:[.92,.97]
    }[id];
    const c=Math.cos(a),sn=Math.sin(a);
    function unit(dx,h,d,w,t,l,tint,lit=false){
      block(a,x*c-z*sn+dx*s,y+h*s,x*sn+z*c-d*s,w*s,t*s,l*s,tint,lit);
    }
    if(profile){
      const [wall,h]=profile;
      unit(0,h*.5,wall-.026,1.94,h,.192,hull);
      unit(0,h*.51,wall+.083,1.76,h*.92,.088,copper);
      unit(0,h*.51,wall+.135,1.646,h*.78,.055,night);
      const rows=h>1.5?6:4;
      for(let j=0;j<rows;j++){
        const y=h*(.51+(.335-(j+.5)*.67/rows));
        unit(0,y,wall+.182,1.477,h*.48/rows,.068,j===0?accent:slate,j===0);
      }
      for(const sign of [-1,1]){
        unit(sign*.932,h*.5,wall+.103,.144,h,.235,dark);
        unit(sign*.932,h*.55,wall+.239,.069,h*.78,.059,gold);
        unit(sign*.60,h*.54,wall+.227,.07,h*.71,.038,edge);
        unit(sign*.90,.135,wall+.10,.35,.264,.38,slate);
      }
      unit(0,h+.022,wall+.045,2.08,.121,.28,edge);
      unit(0,h+.03,wall+.193,.711,.052,.03,pearl,true);
      if(id==='sum'){
        for(let i=-3;i<=3;i++)unit(.118+i*.248,1.86,.667,.202,.289,.069,i%2?accent:ice,true);
      }
    }
    // The round shops use narrower utility trunks, leaving their windows open.
    else for(const sign of [-1,1]){
      unit(sign*.39,.345,1.078,.305,.705,.374,slate);
      unit(sign*.39,.43,1.27,.14,.805,.105,copper);
      unit(sign*.39,.67,1.273,.239,.084,.143,pearl,true);
      unit(sign*.39,.14,1.236,.359,.257,.306,dark);
    }
  }
  // Tie the inner edge to each of the six transfer stations. Taper into the
  // sill without entering the track, rotating belt or train platform roofs.
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    block(a,0,.004,11.294,1.59,.21,.871,hull);
    block(a,0,.132,11.245,1.28,.086,.746,edge);
    for(let j=-2;j<=2;j++)block(a,j*.229,.176,11.256,.132,.029,.46,j%2?dark:ice,j%2===0);
    for(const sign of [-1,1]){
      block(a,.744*sign,.047,11.327,.232,.422,.94,slate);
      block(a,.744*sign,.286,11.327,.182,.062,.90,gold);
      block(a,.744*sign,.337,11.583,.117,.052,.217,pearl,true);
    }
  }

  for(const [index,p] of plots.entries()){
    service(p);
    const {id,angle:a,accent}=p;
    let last=meridian(a-width/2,-.5);
    for(let i=0;i<ribsPerBay;i++){
      const u0=i/ribsPerBay-.5,u1=(i+1)/ribsPerBay-.5;
      const left=a+u0*width,right=a+u1*width;
      const next=meridian(right,u1);
      const deck=[0x162340,0x223052,0x223451,0x192d4b][Math.floor(i/3)%4];
      const enamel=i%6<3?slate:0x506483;
      const tones=[i%3?0x8e5038:slate,hull,dark,deck,copper,gold,edge,hull,copper,night,gold,
        dark,enamel,copper,gold,hull,dark,hull,slate,night,night];
      for(let k=0;k<last.length;k++){
        const j=(k+1)%last.length;
        face(hullSkin,last[k],last[j],next[j],next[k],tones[k]);
      }
      // Recessed cabin windows and an unbroken cyan guidance line on the
      // underside. At this scale glazing is part of the loft, not decals.
      const r0=shellRadius(u0),r1=shellRadius(u1);
      function strip(r,y0,y1,trim,tint){
        const f=(t,y)=>point(left+(right-left)*t,[r0+(r1-r0)*t+r,y]);
        face(glass,f(trim,y0),f(trim,y1),f(1-trim,y1),f(1-trim,y0),tint);
      }
      if(i%6===0){
        const theta=left+.5*width/ribsPerBay;
        block(theta,0,-.133,11.322,.094,.083,.71,edge,false,0,.25);
        block(theta,0,-.147,11.672,.158,.143,.15,gold);
      }
      if(i%6!==0){
        const tint=(index*17+i*3)%11<4?pearl:0x88d2f1;
        strip(-.084,-.49,-.64,.091,tint);
        if(i%4)strip(-.083,-.69,-.733,.17,0x347cb5);
      }
      strip(-.018,-.824,-.867,.01,ice);
      last=next;
    }

    // Inboard trim continues above the train footing. Bay dividers are
    // double-skinned buttresses, buried in the deck, rising beside the shop.
    for(let j=0;j<8;j++){
      const theta=a+(j-3.5)*width/8;
      block(theta,0,-.187,11.57,.85,.085,.19,slate);
      block(theta,0,-.137,11.57,.833,.026,.065,j%4?ice:pearl,true);
    }
    for(const sign of [-1,1]){
      const x=sign*1.644;
      // Armoured spandrels share a frame with the adjacent skylight.
      block(a,x,.288,13.374,.288,.274,1.883,hull);
      block(a,x,.443,13.373,.232,.051,1.843,edge);
      block(a,x+.15*sign,.289,13.374,.034,.085,1.739,0x6cc6e4,true);
      for(let k=-2;k<=2;k++)block(a,x,.497,13.384+.34*k,.204,.066,.139,copper);
      block(a,x,.626,14.23,.319,.203,.212,edge);
      block(a,x,.419,14.23,.23,.504,.154,slate);
      block(a,x,.741,14.23,.271,.061,.204,accent,true);
      block(a,x,-.136,13.42,.47,.226,2.84,dark);
      block(a,x,.016,13.42,.382,.234,2.75,slate);
      block(a,x,.122,13.44,.302,.077,2.64,copper);
      block(a,x,.178,13.44,.116,.057,2.57,gold);
      block(a,x,.089,14.51,.44,.624,.70,hull);
      block(a,x,.42,14.52,.453,.089,.73,edge);
      block(a,x,.491,14.52,.337,.08,.54,copper);
      block(a,x,.546,14.52,.232,.052,.432,accent,true);
      block(a,x,.165,14.879,.27,.188,.024,ice,true);
      block(a,x,.06,12.31,.41,.51,.53,hull);
      block(a,x,.337,12.31,.426,.066,.55,copper);
      block(a,x,.385,12.31,.299,.035,.44,pearl,true);
      // Exposed load straps descend from the roof to the bottom chine.
      const theta=a+sign*width*.167,base=shellRadius(.167);
      block(theta,0,-.147,base-.51,.344,.174,.98,slate);
      block(theta,0,-.034,base-.49,.211,.072,.89,gold);
      block(theta,0,-.533,base,.349,.94,.16,hull);
      block(theta,0,-.524,base+.091,.132,.881,.052,copper);
      block(theta,0,-1.035,base-.155,.271,.39,.132,edge,false,0,.81);
      block(theta,0,-.435,base+.128,.14,.173,.04,pearl,true);
    }
    // An inset service lock in each outer wall, with approach lamps matching
    // the shop above. The hover state travels along that shop's own fascia.
    block(a,0,-.661,15.588,1.67,.818,.169,hull);
    block(a,0,-.688,15.681,1.443,.601,.076,copper);
    block(a,0,-.702,15.733,1.32,.562,.046,night);
    for(const sign of [-1,1]){
      block(a,sign*.30,-.729,15.765,.557,.466,.041,slate);
      block(a,sign*.32,-.66,15.791,.384,.111,.016,0x6aa7c9,true);
      block(a,sign*.753,-.689,15.725,.056,.466,.06,accent,true);
    }
    for(let j=-3;j<=3;j++){
      const theta=a+j*.019;
      block(theta,0,-.115,shellRadius(j*.019/width)-.14,.258,.063,.116,accent,true);
      signals.push({i:lights.length-1,id,accent:new T.Color(accent),phase:j*.65+index});
    }
  }

  for(const [name,batch,material] of [['Arcade hull',hullSkin,plating],['Gallery windows',glass,lamps]]){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.rgb,3));
    geometry.setIndex(batch.ix);
    if(material===plating)geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.name=name;root.add(mesh);
  }
  const box=new T.BoxGeometry();
  function instances(name,batch,material){
    const finish=material.clone();finish.vertexColors=false;
    const mesh=new T.InstancedMesh(box,finish,batch.length);mesh.name=name;
    batch.forEach(({matrix,col},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c.set(col));});
    root.add(mesh);return mesh;
  }
  instances('Hull ribs',fittings,plating);
  const indicators=instances('Bay lights',lights,lamps);
  indicators.instanceColor.setUsage(T.DynamicDrawUsage);
  buildArcade(T,root,plots);
  return (t,hot)=>{
    for(const {i,id,accent,phase} of signals){
      const wave=.5+.5*Math.sin(phase+t*2.3);
      const strength=hot===id?1.55:.42+.4*wave;
      indicators.setColorAt(i,c.copy(accent).multiplyScalar(strength));
    }
    indicators.instanceColor.needsUpdate=true;
  };
}
