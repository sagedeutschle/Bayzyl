import * as T from 'three';

// Sculpt in a common metre grid, then pack each moving part into one mesh.
// Keep the paws, head, eyelids and tail separately articulated.
const ball=new T.SphereGeometry(1,14,10),cube=new T.BoxGeometry();
const skin=new T.SphereGeometry(1,25,18),tuft=new T.SphereGeometry(1,17,12);
const skinFor=([,,,a,b,c])=>Math.max(a,b,c)<.18?tuft:skin;
const black=0x171427,white=0xfff6df,rose=0xff8493,gold=0xffbc41;
const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color(),matrix=new T.Matrix3();
const joint=new T.Object3D();
function layer(){
  const xyz=[],rgb=[],normals=[],index=[];
  function stamp(g,x,y,z,a,b,c,ink,rx=0,ry=0,rz=0){
    joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.set(a,b,c);joint.updateMatrix();
    matrix.getNormalMatrix(joint.matrix);color.setHex(ink);
    const offset=xyz.length/3,src=g.attributes;
    for(let n=0;n<src.position.count;n++){
      point.fromBufferAttribute(src.position,n).applyMatrix4(joint.matrix);
      normal.fromBufferAttribute(src.normal,n).applyNormalMatrix(matrix);
      xyz.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
      rgb.push(color.r,color.g,color.b);
    }
    for(let i=0;i<g.index.count;i++)index.push(offset+g.index.getX(i));
  }
  // Meridian-aligned tufts, shingled scales and layered vanes. The local
  // tangent frame wraps each ellipsoid, including rotated ears and tails.
  function surface(kind,x,y,z,a,b,c,ink,rx=0,ry=0,rz=0){
    const fur=kind===0,scales=kind===1;
    const extent=Math.max(a,b,c),rows=Math.max(4,Math.round(Math.sqrt(extent/.45)*(fur?29:scales?13:10)));
    const density=fur?2.12:scales?1.91:1.86;
    joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.set(a,b,c);joint.updateMatrix();
    matrix.getNormalMatrix(joint.matrix);color.setHex(ink);
    let seed=((ink+Math.round(x*23+y*91+z*17))|1)>>>0;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const {sin,cos,PI}=Math;
    for(let row=0;row<rows;row++){
      const n=Math.max(4,Math.round(rows*density*sin((row+.5)*PI/rows)));
      for(let i=0;i<n;i++){
        const phi=(row+.5+(fur?(rand()-.5)*.79:0))*PI/rows;
        const theta=(i+(row%2)*.5+(fur?(rand()-.5)*.66:0))*2*PI/n;
        const dx=cos(theta),dz=sin(theta),h=sin(phi),v=cos(phi);
        const face=extent>.3&&dz*h>.71&&v>-.64&&v<.45;
        const width=PI*h/n*(fur?.61+rand()*.42:1.04),length=PI/rows*(fur?.94+rand()*.57:1);
        const rise=(face?.43:1)*(fur?.027+.035*rand():scales?.031:.048);
        const sweep=fur?.56*(rand()-.5)-dx*.47:0;
        const value=fur?.81+.37*rand():.84+.25*rand();
        const start=xyz.length/3;
        function vertex(u,w,l,shade){
          const du=width*(u+w*sweep),dv=length*w,r=1+l*rise-.45*(du*du+dv*dv);
          point.set(dx*(h*r+v*dv)-du*dz,v*r-h*dv,dz*(h*r+v*dv)+du*dx).applyMatrix4(joint.matrix);
          const skew=u*(fur?.085:.17);
          normal.set(dx*h-skew*dz,v+.13*(1-w),dz*h+skew*dx).applyNormalMatrix(matrix);
          xyz.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
          const k=shade*value;
          rgb.push(color.r*k,color.g*k,color.b*k);
        }
        if(fur){
          vertex(-.83,-.38,-.38,.7);vertex(.81,-.42,-.31,.77);
          vertex(0,.92,1,1.19);vertex(.02,.035,.53,1);
          index.push(start,start+1,start+3,start+1,start+2,start+3,start+2,start,start+3);
        }else{
          vertex(0,-.54,-.28,.72);vertex(.99,-.13,.21,.74);vertex(.77,.38,.65,.9);
          vertex(0,scales?.69:1.22,1,1.28);vertex(-.77,.38,.65,1.01);
          vertex(-.99,-.13,.21,.82);vertex(0,.13,1.04,1.08);
          for(let j=0;j<6;j++)index.push(start+j,start+(j+1)%6,start+6);
        }
      }
    }
  }
  function coatShape(id,ink){
    // Fitted waistcoat, long tunic, sailor suit or bell hem.
    const cut=['agents','club','atrium','deck','machines'].includes(id)?0:
      ['gardens','marketing','weave','street','reef','skybridge'].includes(id)?1:
      ['products','glyph','orrery','spark','sum'].includes(id)?2:3;
    const [hem,waist,shoulder,y]=[
      [.363,.314,.383,.262],[.312,.279,.321,.278],[.382,.333,.314,.224],[.354,.34,.346,.293]
    ][cut];
    const shape=[[.001,y],[hem*.91,y],[hem,y+.032],[hem,.38],[waist,.53],
      [shoulder,.698],[shoulder*.87,.765],[.225,.833],[0,.86]];
    const cloth=new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),24);
    const profile=[.01,.211,.239,.263,.271,.247,.223,.17,0];
    const attr=cloth.getAttribute('position');
    for(let i=0;i<attr.count;i++){
      const j=i%shape.length;
      attr.setZ(i,attr.getZ(i)*profile[j]/(shape[j][0]||1));
    }
    cloth.computeVertexNormals();
    stamp(cloth,0,0,0,1,1,1,ink);
    const trim=new T.Color(ink).multiplyScalar(.54).getHex();
    stamp(new T.CylinderGeometry(hem+.002,hem*.98,.033,24),0,y+.042,0,1,1,.247/hem,trim);
    stamp(new T.CylinderGeometry(hem+.003,hem+.002,.009,24),0,y+.062,0,1,1,.25/hem,0xffcd71);
  }
  return {
    pelt(...args){stamp(skinFor(args),...args);surface(0,...args)},
    fuzz(...args){surface(0,...args)},
    scales(...args){stamp(skinFor(args),...args);surface(1,...args)},
    feathers(...args){stamp(skinFor(args),...args);surface(2,...args)},
    coatShape,
    oval:(...args)=>stamp(ball,...args),box:(...args)=>stamp(cube,...args),
    tube(x,y,z,a,b,h,ink,rx,ry,rz){
      stamp(new T.CylinderGeometry(a,b,h,20),x,y,z,1,1,1,ink,rx,ry,rz);
    },
    line(path,r,ink){
      const pts=path.map(([x,y,z])=>new T.Vector3(x,y,z));
      const curve=pts.length===2?new T.LineCurve3(...pts):new T.CatmullRomCurve3(pts);
      stamp(new T.TubeGeometry(curve,Math.max(4,3*pts.length),r,7,false),0,0,0,1,1,1,ink);
      for(const p of [pts[0],pts.at(-1)])stamp(ball,p.x,p.y,p.z,r,r,r,ink);
    },
    bind(parent,material,name,x=0,y=0,z=0){
      const geometry=new T.BufferGeometry();
      for(const [key,values] of [['position',xyz],['normal',normals],['color',rgb]])
        geometry.setAttribute(key,new T.Float32BufferAttribute(values,3));
      geometry.setIndex(index);geometry.translate(-x,-y,-z);
      const node=xyz.length?new T.Mesh(geometry,material):new T.Group();
      node.name=name;node.position.set(x,y,z);parent.add(node);
      return node;
    }
  };
}

export function plush(id,[name,species,fur,coat],design){
  const root=new T.Group();root.name='host-'+id;root.userData={name,species};
  const head=layer(),lids=layer(),arm=layer(),body=layer(),tail=layer(),feet=layer();
  let blinkY=1.22;
  function eyes(dx=.197,y=1.22,z=.399,r=.083){
    blinkY=y;
    for(const s of [-1,1]){
      const x=s*dx;
      lids.oval(x,y,z,r,r*1.21,r*.59,0x1b1424);
      lids.oval(x,y-r*.45,z+r*.437,r*.59,r*.41,r*.12,0x553540);
      lids.oval(x-r*.27,y+r*.37,z+r*.54,r*.316,r*.316,r*.16,0xffffff);
      lids.oval(x+r*.36,y-r*.38,z+r*.516,r*.15,r*.15,r*.105,0xfff4db);
    }
  }
  function smile(y=1.085,z=.466,w=.085,ink=0x422337){
    head.line([[-w,y,z],[0,y-.043,z+.008],[w,y,z]],.011,ink);
  }
  if(id!=='suit'&&id!=='coil'){
    body.coatShape(id,coat);
    for(const y of [.51,.64])body.oval(0,y,.28,.025,.025,.015,gold);
    body.tube(0,.813,0,.235,.265,.076,white);
    // The miniature uniforms have different cuffs, braid and hemlines.
    if(['street','money','shift','spark','weave'].includes(id)){
      for(const s of [-1,1]){
        body.line([[s*.071,.38,.26],[s*.143,.418,.24],[s*.195,.458,.208]],.009,white);
        for(let i=0;i<2;i++)(s===1?arm:body).tube(s*(.371-i*.01),.589+i*.032,.067-i*.015,.135,.134,.014,
          i===0?white:gold,-.47,0,s*.36);
      }
    }
    if(['atrium','club','disc','deck'].includes(id)){
      body.line([[.145,.388,.25],[.246,.345,.192],[.31,.426,.105]],.009,gold);
      body.oval(.148,.398,.249,.039,.039,.012,gold,0,.36);
      body.oval(.149,.398,.259,.028,.028,.01,white,0,.36);
    }
    if(['machines','products','agents','projects'].includes(id)){
      for(const s of [-1,1])for(let i=0;i<3;i++)
        body.oval(s*.129,.424+i*.071,.251,.018,.018,.012,gold);
    }
    for(const s of [-1,1]){
      const hoof=id==='gardens'||id==='sum',wing=id==='products'||id==='glyph'||id==='machines';
      const reptile=id==='cube'||id==='isles',leg=id==='gardens'||id==='marketing'||id==='deck';
      const tips=id==='street'||id==='deck'||id==='marketing'?white:
        id==='atrium'?0x472233:id==='products'||id==='glyph'?0xffb538:hoof?0x402034:fur;
      const piece=s===1?arm:body;
      const x=s*(hoof?.167:leg?.174:.192);
      feet.tube(x,.232,0,hoof?.084:.12,hoof?.071:.104,.234,fur,0,0,-s*.085);
      if(hoof){
        feet.tube(x,.075,.018,.073,.092,.14,tips,-.18,0,0);
        for(const u of [-1,1])feet.oval(x+u*.042,.061,.082,.053,.058,.084,tips);
      }else{
        const r=leg?.129:wing?.131:.153,len=id==='marketing'?.226:wing?.177:.154;
        feet.oval(x,.104,.048,r,.101,len,tips,0,s*.14);
        for(const u of [-1,0,1]){
          const toe=x+r*.58*u;
          feet.oval(toe,.078,.064+len*(u===0?.98:.82),r*.408,wing?.052:.07,wing?.116:.081,tips,0,u*.23);
          if(reptile||id==='projects')feet.tube(toe,.079,.064+len+.048,.003,.024,.096,white,1.65,u*.15);
        }
      }
      piece.oval(s*.357,.599,.04,wing?.104:.115,.218,.136,coat,-.44,0,s*.365);
      piece.tube(s*.39,.536,.103,.119,.122,.045,coat,-.49,0,s*.36);
      piece.tube(s*.395,.517,.115,.121,.117,.013,gold,-.49,0,s*.36);
      if(wing){
        const shape=id==='products'?'feathers':'oval';
        piece[shape](s*.434,.434,.16,.103,.177,.085,id==='glyph'||id==='products'?fur:tips,-.52,0,s*.39);
      }else if(hoof)piece.tube(s*.424,.456,.153,.084,.099,.163,tips,-.58,0,s*.36);
      else{
        piece[reptile?'scales':'oval'](s*.423,.456,.156,.111,.118,.099,tips,-.4,0,s*.39);
        piece.oval(s*.354,.459,.199,.056,.065,.049,tips);
        for(const u of [-1,0,1])
          piece.oval(s*(.436+u*.053),.397+u*.023,.198,.044,.053,.049,tips,-.47,0,s*.28);
      }
    }
  }
  design(id,{head,body,tail,arm,feet,lids,eyes,smile,fur,coat,black,white,gold,rose});
  const material=new T.MeshLambertMaterial({vertexColors:true,emissive:0x090510});
  const torso=new T.Group();root.add(torso);
  feet.bind(root,material,'feet');
  body.bind(torso,material,'coat');
  const face=head.bind(torso,material,'head',0,1.16);
  const eyelids=lids.bind(face,material,'blink',0,blinkY);
  eyelids.position.y-=1.16;
  const paw=arm.bind(torso,material,'paw',.3,.76,0);
  const brush=tail.bind(torso,material,'tail',0,.36,-.2);
  const phase=Array.from(name).reduce((sum,ch)=>sum+ch.charCodeAt(0),0);
  const rate=1+phase%11*.023;
  const bow=['products','sum','gardens','agents','disc'].includes(id);
  const flap=['orrery','machines','glyph','reef'].includes(id);
  function tick(t,yaw=0,tilt=0,hello=0){
    const beat=t*rate+phase,swish=Math.sin(beat*2.05),wag=Math.sin(beat*3.1+.7);
    const pulse=Math.max(0,Math.sin(t*1.68+phase));
    const greeting=hello*(.42+.58*pulse);
    torso.position.y=.01+.014*swish+greeting*.025;
    face.rotation.set(-tilt+.035*swish+(bow?.21*pulse*hello:0),yaw,.06*wag+.08*greeting,'YXZ');
    const cycle=(beat+10)%4.43;
    eyelids.scale.y=Math.max(.055,Math.min(1,Math.abs(cycle-.14)*12));
    paw.rotation.z=.09*wag+greeting*(1.82+.38*Math.sin(beat*8.3));
    if(bow)paw.rotation.z*=.45;
    if(flap)paw.rotation.z+=.32*hello*wag;
    paw.rotation.x=-.16*hello;
    brush.rotation.z=.13*swish+.09*greeting*wag;
    brush.rotation.y=.17*wag;
  }
  return {root,tick};
}
