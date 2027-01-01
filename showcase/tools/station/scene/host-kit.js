import * as T from 'three';
import {QUALITY,q,sm,spike,sweep,loft} from './host-parts.js';
import {species as SPECIES,defaults as DEFAULTS} from './host-species.js';
import * as S from './surface.js';

// Sculpt in a common metre grid, then pack each moving part into one mesh.
// Keep the paws, head, eyelids and tail separately articulated.
const sphere=a=>new T.SphereGeometry(1,a[0],a[1]);
const dot=sphere(QUALITY.dot),nub=sphere(QUALITY.nub),ball=sphere(QUALITY.ball),big=sphere([22,16]),round=sphere([26,18]);
const cube=new T.BoxGeometry(),skin=new T.SphereGeometry(1,25,18),tuft=new T.SphereGeometry(1,17,12);
const bigSkin=sphere(QUALITY.bigSkin),woolSkin=new T.SphereGeometry(1,16,12);
const lidCap=new T.SphereGeometry(1,12,5,0,2*Math.PI,0,Math.PI/2),pi=Math.PI;
const clamp=T.MathUtils.clamp;
// The size ladder: tiny ovals get fewer segments, big smooth ones more.
const shapeFor=(a,b,c)=>{
  const m=Math.max(a,b,c),d=a+b+c-m-Math.min(a,b,c);
  return m<.03?dot:m<.075?nub:m>=.34?round:d>.14?big:ball;
};
const skinFor=([,,,a,b,c])=>{
  const m=Math.max(a,b,c),d=a+b+c-m-Math.min(a,b,c);
  return m<.18?tuft:d>.28?bigSkin:skin;
};
const black=0x171427,white=0xfff6df,rose=0xff8493;
// Finish codes ride in the top byte of an ink value (see H5).
export const FIN={enamel:1,glass:2,brass:3,steel:4,pearl:5,wet:6,satin:7,horn:8};
export const finish=(hex,code)=>(hex&0xffffff)|(code<<24);
const gold=finish(0xffbc41,FIN.brass);
const glass=hex=>finish(hex,FIN.glass),brass=hex=>finish(hex,FIN.brass),enamel=hex=>finish(hex,FIN.enamel),steel=hex=>finish(hex,FIN.steel),
  pearl=hex=>finish(hex,FIN.pearl),wet=hex=>finish(hex,FIN.wet),satin=hex=>finish(hex,FIN.satin),horn=hex=>finish(hex,FIN.horn);
const mul=(hex,k)=>{const f=i=>Math.min(255,Math.round((hex>>i&255)*k));return f(16)<<16|f(8)<<8|f(0)|(hex&0xff000000);};
const mix=(a,b,t)=>{const f=i=>Math.round((a>>i&255)*(1-t)+(b>>i&255)*t);return f(16)<<16|f(8)<<8|f(0);};
// [roughness, metalness] x255 per finish code (0 is matte).
const SPEC=[[.9,0],[.36,0],[.06,0],[.3,.55],[.34,.7],[.2,.05],[.14,0],[.52,0],[.42,0]].map(([r,m])=>[Math.round(r*255),Math.round(m*255)]);
const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color(),matrix=new T.Matrix3();
const joint=new T.Object3D();
let lastInk=-1;// cache for the shared colour scratch
// Open-ended cylinders that taper to a point get one fan cap on the wide end.
function cylinderGeo(a,b,h,radial){
  if(Math.min(a,b)>=.012)return new T.CylinderGeometry(a,b,h,radial);
  const side=new T.CylinderGeometry(a,b,h,radial,1,true),wide=a>=b;
  const cap=new T.CircleGeometry(Math.max(a,b),radial);
  cap.rotateX(wide?-Math.PI/2:Math.PI/2);cap.translate(0,wide?h/2:-h/2,0);
  const g=new T.BufferGeometry(),n0=side.attributes.position.count;
  for(const key of ['position','normal']){
    const u=side.attributes[key].array,v=cap.attributes[key].array,w=new Float32Array(u.length+v.length);
    w.set(u);w.set(v,u.length);g.setAttribute(key,new T.BufferAttribute(w,3));
  }
  g.setIndex([...side.index.array,...cap.index.array].map((x,i)=>i<side.index.count?x:x+n0));
  return g;
}

function layer(opts={},cylinders=new Map()){
  const xyz=[],normals=[],rgb=[],fin=[],cod=[],index={base:[],keep:[],rest:[],fine:[]};
  // The sink is what sweep() and loft() write into: positions are in rig space.
  const put=(x,y,z,nx,ny,nz,code,k)=>{
    const len=Math.hypot(nx,ny,nz)||1,i=xyz.length/3;
    if(code===3||code===4)k*=.52+.48*sm(-.25,.25,ny/len)+.30*sm(.55,.95,ny/len);
    xyz.push(x,y,z);normals.push(nx/len,ny/len,nz/len);
    rgb.push(color.r*k,color.g*k,color.b*k);fin.push(...SPEC[code]);cod.push(code);
    return i;
  };
  const sink={
    vert(x,y,z,nx,ny,nz,ink,mottle=false){
      const code=(ink>>>24)&15;
      if(ink!==lastInk){color.setHex(ink&0xffffff);lastInk=ink}
      let k=1;
      if(mottle&&code!==2){const n=Math.sin(x*12.99+y*78.23+z*37.72)*43758.5;k=1+.05*((n-Math.floor(n))*2-1);}
      return put(x,y,z,nx,ny,nz,code,k);
    },
    raw(x,y,z,nx,ny,nz,r,g,b){
      const i=xyz.length/3;
      xyz.push(x,y,z);normals.push(nx,ny,nz);rgb.push(r,g,b);fin.push(...SPEC[0]);cod.push(0);
      return i;
    },
    tri(a,b,c,bucket='base'){index[bucket].push(a,b,c)},
    pos(i,out){return out.set(xyz[i*3],xyz[i*3+1],xyz[i*3+2])},
    nor(i,out){return out.set(normals[i*3],normals[i*3+1],normals[i*3+2])}
  };
  // paint(c,nx,ny,nz) recolours a vertex from its unit rig-space normal (ramp, blush).
  function stamp(g,x,y,z,a,b,c,ink,rx=0,ry=0,rz=0,paint=null){
    joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.set(a,b,c);joint.updateMatrix();
    matrix.getNormalMatrix(joint.matrix);
    const offset=xyz.length/3,src=g.attributes,mot=Math.max(a,b,c)>=.03;
    for(let n=0;n<src.position.count;n++){
      point.fromBufferAttribute(src.position,n).applyMatrix4(joint.matrix);
      normal.fromBufferAttribute(src.normal,n).applyNormalMatrix(matrix);
      if(paint){
        const l=normal.length()||1;lastInk=-1;
        paint(color,normal.x/l,normal.y/l,normal.z/l);
        put(point.x,point.y,point.z,normal.x,normal.y,normal.z,(ink>>>24)&15,1);
      }else sink.vert(point.x,point.y,point.z,normal.x,normal.y,normal.z,ink,mot);
    }
    for(let i=0;i<g.index.count;i++)index.base.push(offset+g.index.getX(i));
  }
  // Meridian-aligned tufts, shingled scales and layered vanes. The local
  // tangent frame wraps each ellipsoid, including rotated ears and tails.
  // Kind 0 is fur, 1 scales, 2 feathers and 3 curled wool (fan tufts).
  function surface(kind,x,y,z,a,b,c,ink,rx=0,ry=0,rz=0){
    ink&=0xffffff;
    const wool=kind===3,fur=kind===0||wool,scales=kind===1;
    const extent=Math.max(a,b,c),rows=Math.max(4,Math.round(Math.sqrt(extent/.45)*(wool?14.8:fur?29:scales?13:10)));
    const density=wool?1.9:fur?2.12:scales?1.91:1.86;
    joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.set(a,b,c);joint.updateMatrix();
    matrix.getNormalMatrix(joint.matrix);color.setHex(ink);lastInk=-1;
    const thin=opts.head&&fur&&extent>.3,nrm=new T.Vector3();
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
        let width=PI*h/n*(fur?.61+rand()*.42:1.04);
        const length=PI/rows*(fur?.94+rand()*.57:1);
        let rise=(face?.43:1)*(fur?.027+.035*rand():scales?.031:.048);
        const sweep=fur?.56*(rand()-.5)-dx*.47:0;
        const value=fur?.81+.37*rand():.84+.25*rand();
        // All seven draws are spent: dropping a tuft never moves another's seed.
        if(wool){rise=(face?.43:1)*.075;width*=1.25}
        if(thin){
          nrm.set(dx*h,v,dz*h).applyNormalMatrix(matrix);
          if(nrm.y<-.78)continue;
          if(nrm.z<-.35){
            const keepRear=q(opts.id,'furKeepRear');
            if(keepRear>.5?(i+row)%3===0:(i+row)&1)continue;
            width*=1.3;rise*=1.12;
          }
          if(face&&(i%2)&&q(opts.id,'faceKeep')<1)continue;
        }
        const keep=!fur||face||(((Math.imul(row*131+i,2654435761)>>>24)&255)<Math.round(255*q(opts.id,'lodKeep')));
        const bucket=keep?'keep':'rest';
        const start=xyz.length/3;
        function vertex(u,w,l,shade){
          const du=width*(u+w*sweep),dv=length*w,r=1+l*rise-.45*(du*du+dv*dv);
          point.set(dx*(h*r+v*dv)-du*dz,v*r-h*dv,dz*(h*r+v*dv)+du*dx).applyMatrix4(joint.matrix);
          const skew=u*(fur?.085:.17);
          normal.set(dx*h-skew*dz,v+.13*(1-w),dz*h+skew*dx).applyNormalMatrix(matrix);
          // Cool at the root, warm at the tip, with a slow clump field.
          const t=clamp((shade-.7)/.49,0,1),cool=Math.max(0,1-2.1*t),warm=Math.max(0,2*t-1);
          const clump=.95+.10*sin(7.3*point.x+2.1*point.y)*sin(5.9*point.z-3.3*point.y+1.3),k=shade*value*clump;
          sink.raw(point.x,point.y,point.z,normal.x,normal.y,normal.z,
            color.r*k*(1-.12*cool)+.05*warm,color.g*k*(1-.06*cool)+.032*warm,color.b*k*(1+.07*cool)+.012*warm);
        }
        if(fur&&!wool){
          vertex(-.83,-.38,-.38,.7);vertex(.81,-.42,-.31,.77);
          vertex(0,.92,1,1.19);vertex(.02,.035,.53,1);
          const f=start;
          for(const t of [[f,f+1,f+3],[f+1,f+2,f+3],[f+2,f,f+3]])sink.tri(...t,bucket);
        }else{
          vertex(0,-.54,-.28,.72);vertex(.99,-.13,.21,.74);vertex(.77,.38,.65,.9);
          vertex(0,wool?1.1:scales?.69:1.22,1,1.28);vertex(-.77,.38,.65,1.01);
          vertex(-.99,-.13,.21,.82);vertex(0,.13,1.04,1.08);
          for(let j=0;j<6;j++)sink.tri(start+j,start+(j+1)%6,start+6,bucket);
        }
      }
    }
  }
  function coatShape(id,ink,hooks={}){
    // Fitted waistcoat, long tunic, sailor suit or bell hem.
    const cut=['agents','club','atrium','deck','machines','barkeep'].includes(id)?0:
      ['gardens','marketing','weave','street','reef','skybridge'].includes(id)?1:
      ['products','glyph','orrery','spark','sum'].includes(id)?2:3;
    const [hem,waist,shoulder,y]=[
      [.363,.314,.383,.262],[.312,.279,.321,.278],[.382,.333,.314,.224],[.354,.34,.346,.293]
    ][cut];
    const shape=[[.001,y],[hem*.91,y],[hem,y+.032],[hem,.38],[waist,.53],
      [shoulder,.698],[shoulder*.87,.765],[.225,.833],[0,.86]];
    const profile=[.01,.211,.239,.263,.271,.247,.223,.17,0];
    // Resample to 13 rings: Catmull-Rom midpoints between indices 3-4, 4-5, 5-6 and 6-7.
    const mid=(arr,k,f)=>{
      const p0=arr[Math.max(0,k-1)],p1=arr[k],p2=arr[k+1],p3=arr[Math.min(arr.length-1,k+2)];
      return f(p0,p1,p2,p3);
    };
    const cr=(a,b,c,d)=>(-a+9*b+9*c-d)/16;
    const rings=[],zs=[];
    for(let j=0;j<shape.length;j++){
      rings.push(shape[j]);zs.push(profile[j]);
      if(j>=3&&j<=6){
        rings.push([mid(shape,j,(a,b,c,d)=>cr(a[0],b[0],c[0],d[0])),mid(shape,j,(a,b,c,d)=>cr(a[1],b[1],c[1],d[1]))]);
        zs.push(mid(profile,j,cr));
      }
    }
    // Species hooks (|v|<=.06): belly rings 3-5, chest 7-9, waist ring 5, shoulder ring 8, hem ring 1.
    const hk=k=>clamp(hooks[k]??0,-.06,.06),grow=(from,to,v)=>{for(let j=from;j<=to;j++){rings[j]=[rings[j][0]*(1+v),rings[j][1]];zs[j]*=1+v}};
    grow(3,5,hk('belly'));grow(7,9,hk('chest'));grow(5,5,hk('waist'));grow(8,8,hk('shoulder'));grow(1,1,hk('hem'));
    const cloth=new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),QUALITY.coat);
    const attr=cloth.getAttribute('position');
    for(let i=0;i<attr.count;i++){
      const j=i%rings.length;
      attr.setZ(i,attr.getZ(i)*zs[j]/(rings[j][0]||1));
    }
    cloth.computeVertexNormals();
    stamp(cloth,0,0,0,1,1,1,ink);
    const trim=new T.Color(ink).multiplyScalar(.54).getHex();
    stamp(new T.CylinderGeometry(hem+.002,hem*.98,.033,QUALITY.coat),0,y+.042,0,1,1,.247/hem,trim);
    stamp(new T.CylinderGeometry(hem+.003,hem+.002,.009,QUALITY.coat),0,y+.062,0,1,1,.25/hem,finish(0xffcd71,FIN.brass));
  }
  // Fur ink under the tufts, a little cooler and darker so gaps never glare.
  const underfur=ink=>{
    const c=ink&0xffffff;
    return (((c>>16&255)*.90)<<16|((c>>8&255)*.87)<<8|((c&255)*.94))|(ink&0xff000000);
  };
  // Deterministic vertex grading (H6): baked occlusion and creases, a warm rim on
  // crowns and tips, cool shadows. Pivots live in one table so later parts can follow.
  const PIVOT={paw:[.3,.76,0],tail:[0,.36,-.2],head:[0,1.2,0]};
  const tint=new T.Color();
  function grade(role,ctx){
    const sp=ctx.sp,eye=ctx.eye,n=xyz.length/3;
    const belly=sp.belly!=null&&(role==='coat'||role==='head')?tint.setHex(sp.belly):null;
    for(let i=0;i<n;i++){
      if(cod[i]===2)continue;
      const px=xyz[i*3],py=xyz[i*3+1],pz=xyz[i*3+2],ny=normals[i*3+1]/(Math.hypot(normals[i*3],normals[i*3+1],normals[i*3+2])||1);
      let r=rgb[i*3],g=rgb[i*3+1],b=rgb[i*3+2];
      if(belly){
        const u=clamp(-ny*.8,0,1)*.35;
        r+=(belly.r-r)*u;g+=(belly.g-g)*u;b+=(belly.b-b)*u;
      }
      let m=(.82+.18*sm(-.9,.4,ny))*(1+.06*sm(.5,1,ny)),warm=0;
      if(role==='head'){
        m*=1-.30*sm(1.03,.86,py)*(1-sm(.18,.40,pz));
        if(eye)for(const s of [-1,1]){
          const d=Math.hypot(px-s*eye.dx,py-eye.y,pz-eye.z);
          m*=1-.14*(1-sm(1.35*eye.r,2.3*eye.r,d));
        }
        m+=.11*sm(.30,.45,pz)*sm(1.16,1.02,py);
        const e=sm(.55,.95,Math.hypot(px-PIVOT.head[0],py-PIVOT.head[1],pz-PIVOT.head[2]));
        m*=1+.10*e;warm=.03*e;
      }else if(role==='coat'){
        m*=.86+.14*sm(.18,.75,py);
        m*=1-.28*sm(.22,.32,Math.abs(px))*sm(.05,-.35,ny);
      }else if(role==='paw'||role==='armL'){
        const sx=role==='paw'?1:-1;
        m*=.70+.30*sm(.02,.17,Math.hypot(px-sx*PIVOT.paw[0],py-PIVOT.paw[1],pz-PIVOT.paw[2]));
      }else if(role==='tail'){
        const d=Math.hypot(px-PIVOT.tail[0],py-PIVOT.tail[1],pz-PIVOT.tail[2]),e=sm(.35,.8,d);
        m*=(.62+.38*sm(0,.2,d))*(1+.15*e);warm=.04*e;
      }else if(role==='feet'){
        m*=(1-.42*sm(.17,.31,py))*(1-.35*sm(-.5,-1,ny));
      }
      rgb[i*3]=Math.min(1.35,r*m**1.12+warm);
      rgb[i*3+1]=Math.min(1.35,g*m**1.04+.65*warm);
      rgb[i*3+2]=Math.min(1.35,b*m**.92+.3*warm);
    }
  }
  const self={
    sink,
    pelt(...args){stamp(skinFor(args),...args.slice(0,6),underfur(args[6]),...args.slice(7));surface(0,...args)},
    curl(...args){stamp(woolSkin,...args.slice(0,6),underfur(args[6]),...args.slice(7));surface(3,...args)},
    fuzz(...args){surface(0,...args)},
    scales(...args){stamp(skinFor(args),...args);surface(1,...args)},
    feathers(...args){stamp(skinFor(args),...args);surface(2,...args)},
    coatShape,
    oval:(...args)=>stamp(shapeFor(args[3],args[4],args[5]),...args),box:(...args)=>stamp(cube,...args),
    cap:(...args)=>stamp(lidCap,...args),
    // Open cone with no cap: 16 triangles at radial 8 (fangs).
    cone(x,y,z,a,b,h,ink,rx,ry,rz){
      stamp(new T.CylinderGeometry(a,b,h,8,1,true),x,y,z,1,1,1,ink,rx,ry,rz);
    },
    tube(x,y,z,a,b,h,ink,rx,ry,rz){
      const radial=clamp(Math.round(6+60*Math.max(a,b)),8,QUALITY.radialMax),key=`${a}|${b}|${h}|${radial}`;
      let g=cylinders.get(key);
      if(!g)cylinders.set(key,g=cylinderGeo(a,b,h,radial));
      stamp(g,x,y,z,1,1,1,ink,rx,ry,rz);
    },
    line(path,r,ink,o={}){sweep(sink,path,r,ink,o)},
    loft(...a){loft(sink,...a)},
    // Colour by the vertical normal: bottom at -1, top at +1.
    ramp(x,y,z,a,b,c,[bottom,top],rx,ry,rz,code=0){
      const lo=new T.Color(bottom),hi=new T.Color(top);
      stamp(shapeFor(a,b,c),x,y,z,a,b,c,code<<24,rx,ry,rz,(col,nx,ny)=>col.copy(lo).lerp(hi,sm(-.8,.8,ny)));
    },
    // Blend from the base colour toward ink on the faces that look forward.
    blush(x,y,z,a,b,c,ink,base=opts.fur??ink,rx,ry,rz){
      const lo=new T.Color(base),hi=new T.Color(ink);
      stamp(shapeFor(a,b,c),x,y,z,a,b,c,0,rx,ry,rz,(col,nx,ny,nz)=>col.copy(lo).lerp(hi,sm(.15,.75,nz)));
    },
    stamp,
    get count(){return xyz.length/3},
    bind(parent,material,name,x=0,y=0,z=0,role=name,ctx=null){
      if(ctx&&xyz.length)grade(role,ctx);
      const geometry=new T.BufferGeometry();
      for(const [key,values] of [['position',xyz],['normal',normals],['color',rgb]])
        geometry.setAttribute(key,new T.Float32BufferAttribute(values,3));
      geometry.setAttribute('finish',new T.Uint8BufferAttribute(fin,2,true));
      const order=[...index.base,...index.keep,...index.rest,...index.fine];
      geometry.setIndex(order);
      geometry.translate(-x,-y,-z);
      const node=xyz.length?new T.Mesh(geometry,material):new T.Group();
      node.name=name;node.position.set(x,y,z);parent.add(node);
      node.userData.lod={near:order.length,far:index.base.length+index.keep.length};
      return node;
    }
  };
  return self;
}

// Place a local point in a part's frame: at(x,y,z,[rx,ry,rz])(lx,ly,lz) gives rig coordinates.
function at(x,y,z,[rx,ry,rz]){
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
  return (lx,ly,lz)=>new T.Vector3(lx,ly,lz).applyMatrix4(m).toArray();
}
// A ring of three-triangle flaps hanging from a cuff or ankle (n=14 gives 42 triangles).
function fringe(L,x,y,z,r,n,len,rise,ink,rx=0,ry=0,rz=0){
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
  const nm=new T.Matrix3().getNormalMatrix(m);
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,w=Math.PI/n*.85;
    const pts=[[r*Math.cos(a-w),0,r*Math.sin(a-w)],[r*Math.cos(a+w),0,r*Math.sin(a+w)],[(r+rise)*Math.cos(a),-len,(r+rise)*Math.sin(a)]]
      .map(p=>new T.Vector3(...p).applyMatrix4(m));
    const nrm=new T.Vector3(Math.cos(a),.35,Math.sin(a)).applyMatrix3(nm).normalize();
    const ids=pts.map(p=>L.sink.vert(p.x,p.y,p.z,nrm.x,nrm.y,nrm.z,ink));
    const e1=pts[1].clone().sub(pts[0]),e2=pts[2].clone().sub(pts[0]);
    if(e1.cross(e2).dot(nrm)>=0)L.sink.tri(ids[0],ids[1],ids[2]);else L.sink.tri(ids[0],ids[2],ids[1]);
  }
}

// One Standard material for every host: roughness, metalness and a metal glow floor
// come from a per-vertex finish attribute, so gloss costs no extra draws (H5).
// Flip HOST_FINISH to fall back to the old matte Lambert.
const HOST_FINISH=true;
let shared=null;
// Under the Lane 3a floor (Neutral tone map, lifted lights, PMREM) the Lambert-era albedo reads about 10% bright and the
// darkest furs read too dark. This albedo curve (gain .35 rising to 1 with luma, dark lift .03) keeps every host
// crop within +-6% of the baseline sheet again. Retune it only against the floor lighting.
const TRIM='float L=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),0.,1.);diffuseColor.rgb=diffuseColor.rgb*(.35+.65*L)+.03*pow(1.0-L,2.);';
// The family env is a per-renderer PMREM that S.release() disposes on context loss, and a rebuilt floor attaches a new one.
// The material is a module singleton, so every call re-points it at the live env (or none) before any host is built.
function syncEnv(m){
  const probe=S.hasEnv()?S.family(new T.MeshStandardMaterial(),'host'):null,env=probe?probe.envMap:null;
  if(m.envMap!==env){m.envMap=env;m.envMapIntensity=probe?probe.envMapIntensity:m.envMapIntensity;m.needsUpdate=true;}
  probe?.dispose();
  return m;
}
function hostMaterial(){
  if(shared)return HOST_FINISH?syncEnv(shared):shared;
  if(!HOST_FINISH)return shared=new T.MeshLambertMaterial({vertexColors:true,emissive:0x090510});
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,emissive:0x090510,envMapIntensity:.5});
  m.customProgramCacheKey=()=>'host-finish';
  m.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec2 finish;\nvarying vec2 vFinish;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;');
    sh.fragmentShader='varying vec2 vFinish;\n'+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+TRIM)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vFinish.x;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vFinish.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFinish.y*.14;')
      .replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(.92,.96,1.14)*pow(1.0-saturate(dot(normalize(normal),normalize(vViewPosition))),2.6)*.18*step(.6,vFinish.x);\n#include <opaque_fragment>');
  };
  return shared=S.family(m,'host');
}

export function plush(id,[name,species,fur,coat],design){
  const root=new T.Group();root.name='host-'+id;root.userData={name,species};
  const sp=SPECIES[id]??DEFAULTS;
  const cylinders=new Map(),mk=o=>layer({id,fur,...o},cylinders);
  const head=mk({head:true}),lids=mk(),arm=mk(),body=mk(),tail=mk(),feet=mk();
  let blinkY=1.22,eyeCtx=null;
  // Extra pivot layers (ears, left arm): rig(name,[x,y,z],parent) returns the layer.
  const rigs=new Map();
  function rig(rname,pivot,parent='torso'){
    if(!rigs.has(rname))rigs.set(rname,{layer:mk(),pivot,parent});
    return rigs.get(rname).layer;
  }
  // Brio keeps his left side on the body (no armL layer, WC-25).
  const armL=id==='club'?body:rig('armL',[-.3,.76,0]);
  const muzzleM=['Cat','Rabbit','Mouse','Hamster','Corgi'].includes(species);
  const nosePhil=muzzleM;
  // Eyes v2: socket pad, lids and lid line stay on the head; the eyeball and its
  // glow and catchlights live on the blink layer and collapse under the upper lid.
  function eyes(dx=.197,y=1.22,z=.399,r=.083,o={}){
    blinkY=o.turret?y:y+.62*r;eyeCtx={dx,y,z,r};
    const lidTint=mul(fur,.88),sclera=glass(sp.sclera??0xf6efe4);
    for(const s of [-1,1]){
      const x=s*dx;
      if(!o.turret){
        head.oval(x,y-.04*r,z-.12*r,1.38*r,1.5*r,.30*r,o.pad??mul(fur,.80),0,0,-s*.12);
        head.cap(x,y+.78*r,z+.02*r,1.13*r,.52*r,.66*r,lidTint,-.45,0,s*.10);
        head.oval(x,y-1.02*r,z+.10*r,.98*r,.17*r,.40*r,lidTint);
        // Lid line along the front edge of the upper lid.
        joint.position.set(x,y+.78*r,z+.02*r);joint.rotation.set(-.45,0,s*.10);joint.scale.set(1,1,1);joint.updateMatrix();
        const edge=[];
        for(let k=0;k<5;k++){
          const a=Math.PI*k/4;
          edge.push(point.set(1.13*r*Math.cos(a),-.03*r,.66*r*Math.sin(a)+.05*r).applyMatrix4(joint.matrix).toArray());
        }
        head.line(edge,.09*r,0x1b1424,{radial:4});
      }
      lids.oval(x,y,z,r,1.19*r,.58*r,sclera);
      lids.oval(x,y,z+.30*r,.82*r,r,.30*r,glass(0x1b1424));
      lids.oval(x,y,z+.50*r,.46*r,.58*r,.14*r,glass(0x0f0a14));
      lids.ramp(x,y-.40*r,z+.545*r,.60*r,.34*r,.10*r,[0x3a2433,sp.glow??0x8a5a52],0,0,0,FIN.glass);
      lids.oval(x-.27*r,y+.37*r,z+.60*r,.316*r,.316*r,.316*r,glass(0xffffff));
      lids.oval(x+.36*r,y-.38*r,z+.56*r,.15*r,.15*r,.15*r,glass(0xfff4db));
      if(sp.brow){
        const m=clamp(sp.mood??0,-.2*r,.2*r);
        head.line([[s*(dx-.95*r),y+1.55*r+m,z+.05*r],[s*(dx-.35*r),y+1.80*r,z+.10*r],[s*dx,y+1.88*r,z+.10*r],
          [s*(dx+.5*r),y+1.78*r,z+.06*r],[s*(dx+1.05*r),y+1.50*r,z-.02*r]],.10*r,mul(fur,.62),{radial:5});
      }
    }
  }
  // Upper lip is an M-curve with a philtrum notch for the small-faced species.
  function smile(y=1.085,z=.466,w=.085,ink=0x422337){
    if(muzzleM)head.line([[-w,y,z],[-.5*w,y-.043,z+.006],[0,y-.016,z+.008],[.5*w,y-.043,z+.006],[w,y,z]],.011,ink,{radial:4});
    else head.line([[-w,y,z],[0,y-.043,z+.008],[w,y,z]],.011,ink,{radial:4});
    head.line([[-.88*w,y-.022,z],[0,y-.022-.034,z+.006],[.88*w,y-.022,z]],.009,ink,{radial:4});
    for(const s of [-1,1])head.oval(s*w*1.04,y+.003,z,.006,.006,.006,ink);
  }
  function nose(y,z,w,tint=black,o={}){
    head.oval(0,y,z,w,.68*w,.61*w,wet(tint));
    for(const s of [-1,1])head.oval(s*.26*w,y-.06*w,z+.5*w,.16*w,.16*w,.16*w,0x120a14);
    head.oval(-.26*w,y+.23*w,z+.54*w,.16*w,.16*w,.16*w,glass(0xffffff));
    if(nosePhil)head.line([[0,y-.6*w,z+.52*w],[0,y-.85*w,z+.45*w],[0,y-1.2*w,z+.38*w]],.006,0x3a2230,{radial:4});
  }
  // A cheek or whisker pad with three follicle dots.
  function pad(s,x,y,z,r,tint){
    head.oval(s*x,y,z,r,.72*r,.55*r,tint,0,s*.5);
    const c=Math.cos(s*.5),n=Math.sin(s*.5);
    for(const [u,v] of [[-.35,.2],[.1,-.28],[.45,.22]]){
      const lx=u*r,lz=.52*.55*r;
      head.oval(s*x+lx*c+lz*n,y+v*r*.72,z-lx*n+lz*c,.1*r,.1*r,.08*r,mul(tint,.62));
    }
  }
  // Teeth hang from a small loft: 8 segments, 4 rings.
  function tooth(x,y,z,w,h,rx=0){
    head.loft([[.5,.8,.5],[.2,1,.7],[-.4,1,.8],[-.5,.85,.6]],8,x,y,z,w,h,w*.7,enamel(white),rx,0,0);
  }
  if(id!=='suit'&&id!=='coil'){
    body.coatShape(id,coat,sp.hooks);
    for(const y of [.51,.64])body.oval(0,y,.28,.025,.025,.015,gold);
    body.tube(0,.813,0,.235,.265,.076,white);
    // The miniature uniforms have different cuffs, braid and hemlines.
    if(['street','money','shift','spark','weave'].includes(id)){
      for(const s of [-1,1]){
        body.line([[s*.071,.38,.26],[s*.143,.418,.24],[s*.195,.458,.208]],.009,white);
        for(let i=0;i<2;i++)(s===1?arm:armL).tube(s*(.371-i*.01),.589+i*.032,.067-i*.015,.135,.134,.014,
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
      const piece=s===1?arm:armL,kind=sp.feet??'plain',handKind=sp.hands??'finger';
      const fuzzy=!['cube','isles','glyph','products','machines'].includes(id);
      const x=s*(hoof?.167:leg?.174:.192);
      // Legs: plantigrade or digitigrade sweeps; hooves keep their cannon and toes.
      if(hoof){
        feet.line([[x,.33,0],[x,.22,.006],[x,.135,.016]],.062,fur,{radial:8,cap0:false,taper:u=>1-.2*u});
        feet.tube(x,.075,.018,.073,.092,.14,tips,-.18,0,0);
        for(const u of [-1,1])feet.oval(x+u*.042,.061,.082,.053,.058,.084,tips);
      }else{
        if(!sp.feetOwn){
          const digi=kind==='digi',prof=digi?[.1,.092,.082,.07]:[.112,.105,.098,.07];
          const path=digi?[[x,.31,-.02],[x,.22,.045],[x,.15,-.03],[x,.075,.05]]:[[x,.3,-.01],[x*1.03,.185,.028],[x,.085,-.004]];
          const radius=u=>{const f=u*3,i=Math.min(2,Math.floor(f)),k=f-i;return prof[i]+(prof[i+1]-prof[i])*k+.01*Math.exp(-(((u-.5)/.15)**2));};
          feet.line(path,prof[0],fur,{radial:10,cap0:false,taper:u=>radius(u)/prof[0]});
          if(fuzzy)fringe(feet,x,.17,.02,.1,14,.03,.016,fur);
        }
        const r=leg?.129:wing?.131:.153,len=id==='marketing'?.226:wing?.177:.154;
        const pad=['street','deck','marketing'].includes(id)?0xe9a0a8:mix(fur,0x6b3f4d,.6);
        feet.stamp(ball,x,.104,.048,r,.101,len,tips,0,s*.14);
        if(kind==='bird'){
          // Three forward toes and one back toe.
          for(const u of [-1,0,1])feet.line([[x+u*.03,.07,.06],[x+u*.06,.055,.13],[x+u*.09,.05,.19]],.03,tips,{radial:7,cap0:false});
          feet.line([[x,.07,-.02],[x,.055,-.1]],.026,tips,{radial:7,cap0:false});
        }else for(const u of [-1,0,1]){
          const toe=x+r*.58*u,tz=.064+len*(u===0?.98:.82),th=wing?.116:.081;
          feet.stamp(nub,toe,.078,tz,r*.408,wing?.052:.07,th,tips,0,u*.23);
          feet.stamp(dot,toe,.064,tz+th*.8,.014,.014,.012,pad);
          if(sp.claws)feet.line([[toe,.082,.064+len],[toe+u*.008,.074,.064+len+.05],[toe+u*.018,.062,.064+len+.095]],.024,white,
            {radial:6,cap0:false,taper:t=>1-.88*t});
        }
        feet.stamp(nub,x,.04,.048+len*.1,.55*r,.38*r,.5*r,pad);
        if(kind==='webbed'||sp.web){
          // Three scalloped lobes over a rounded base, with one raised vein down the middle.
          const wz=.064+len*.9+.045,lens=[[.5,.3,.3],[.17,1,1],[-.17,1,1],[-.5,.3,.3]];
          feet.loft(lens,14,x,.045,wz-.012,r*1.02,.05,.06,tips,pi/2,0,0);
          for(const u of [-1,0,1])feet.loft(lens,14,x+u*.62*r,.045,wz+(u?.014:.034),r*.5,.085,.06,tips,pi/2,0,0);
          feet.line([[x,.071,wz-.09],[x,.078,wz-.02],[x,.073,wz+.05]],.007,mul(tips,.8),{radial:5,cap0:false});
        }
      }
      // Sleeves: a shoulder puff, a lofted sleeve, a turned cuff and gold piping.
      const sx=wing?.104:.115,rot=[-.44,0,s*.365],sleeve=at(s*.357,.599,.04,rot);
      piece.loft([[.5,.5,.5],[.4,.92,.95],[.15,1,1],[-.2,.93,.94],[-.42,.84,.86],[-.5,.84,.86]],12,s*.357,.599,.04,sx,.436,.136,coat,...rot);
      const top=sleeve(0,.2,0);
      piece.loft([[.5,.74,.74],[-.5,1,1]],14,top[0],top[1],top[2],sx*1.08,.09,.145,coat,...rot);
      piece.loft([[.5,1,1],[-.5,.98,.98]],16,s*.39,.536,.103,.12,.045,.12,coat,-.49,0,s*.36);
      piece.loft([[.5,1,1],[-.5,.97,.97]],16,s*.395,.517,.115,.12,.013,.12,gold,-.49,0,s*.36);
      const cuff=at(s*.39,.536,.103,[-.49,0,s*.36]);
      if(fuzzy&&!hoof){const c=cuff(0,-.03,0);fringe(piece,c[0],c[1],c[2],.12,14,.028,.014,handKind==='mitten'?tips:fur,-.49,0,s*.36);}
      // Hands: the wing branch and the hoof branch stay; everyone else gets a modelled hand.
      if(wing){
        const col=id==='glyph'||id==='products'?fur:tips;
        if(id==='products')piece.feathers(s*.434,.434,.16,.103,.177,.085,col,-.52,0,s*.39);
        else{
          const o=at(s*.434,.434,.16,[-.52,0,s*.39])(0,.177,0);
          // flat flipper with a slightly narrower tip
          const rot=[-.52,0,s*.39],fr=at(s*.434,.434,.16,rot),ys=[0,-.35,-.9,-1.35,-1.7,-1.9,-1.98],ws=[.55,.95,1,.88,.62,.3,.06],ts=[.46,.48,.44,.36,.24,.13,.04];
          piece.loft(ys.map((y,i)=>[y,ws[i],ts[i]]),14,o[0],o[1],o[2],.103,.18,.095,col,...rot,{cap:true});
          // A thicker leading edge and three shallow ribs on the front face.
          const at1=i=>ys[i]*.18+.177;
          piece.line([0,1,2,3,4].map(i=>fr(s*ws[i]*.103*.93,at1(i),0)),.019,col,{radial:6,cap0:false,taper:t=>1-.55*t});
          for(const u of [-.45,0,.45])piece.line([0,1,2,3,4].map(i=>fr(u*ws[i]*.103,at1(i),ts[i]*.095*Math.sqrt(1-u*u)*.98)),.006,mul(col,.88),{radial:4,cap0:false});
        }
      }else if(hoof)piece.tube(s*.424,.456,.153,.084,.099,.163,tips,-.58,0,s*.36);
      else{
        const hand=at(s*.423,.456,.156,[-.4,0,s*.39]),rotH=[-.4,0,s*.39];
        if(handKind==='mitten'){
          const o=hand(0,.11,0);
          piece.loft([[0,.6,.5],[-.3,.95,.8],[-.8,1.1,.9],[-1.3,.95,.8],[-1.7,.6,.55],[-1.95,.1,.1]],12,o[0],o[1],o[2],.105,.12,.1,tips,...rotH);
          const t=hand(-s*.075,-.02,.06);
          piece.stamp(nub,t[0],t[1],t[2],.045,.05,.04,tips,-.47,0,s*.28);
          fringe(piece,o[0],o[1],o[2],.09,14,.03,.02,tips,...rotH);
        }else if(handKind==='claw'){
          const o=hand(0,.06,0);
          if(reptile)piece.scales(s*.423,.456,.156,.111,.118,.099,tips,...rotH);
          else piece.loft([[0,.6,.5],[-.3,.95,.8],[-.9,1,.9],[-1.4,.7,.6],[-1.7,.1,.1]],10,o[0],o[1],o[2],.1,.11,.09,tips,...rotH);
          for(const side of [-1,1])for(const k of [0,1]){
            const bx=side*.045+(k?side*.02:0),pts=[[bx,-.09,.06],[bx*.55,-.15,.095],[bx*.2,-.2,.115]];
            piece.line(pts.map(q=>hand(...q)),.026,white,{radial:6,cap0:false,taper:t=>1-.85*t});
          }
        }else{
          const o=hand(0,.105,0);
          piece.loft([[0,.6,.5],[-.2,.9,.62],[-.6,1,.6],[-1,.7,.45],[-1.05,.05,.05]],10,o[0],o[1],o[2],.11,.118,.1,tips,...rotH);
          // Thumb on the inner side, three fingers fanned across the front.
          piece.line([hand(-s*.075,.03,.05),hand(-s*.105,-.035,.085),hand(-s*.095,-.08,.105)],.036,tips,{radial:7,cap0:false});
          for(const u of [-1,0,1]){
            const ang=u*.3,bx=u*.052;
            piece.line([hand(bx,-.03,.052),hand(bx+Math.sin(ang)*.05,-.085,.062),hand(bx+Math.sin(ang)*.11,-.135,.066)],.04,tips,{radial:9,cap0:false});
          }
          if(fuzzy)fringe(piece,o[0],o[1],o[2],.09,14,.03,.02,tips,...rotH);
        }
      }
    }
  }
  design(id,{head,body,tail,arm,armL,rig,feet,lids,eyes,smile,nose,pad,tooth,fur,coat,black,white,gold,rose,
    brass,glass,enamel,steel,pearl,wet,satin,horn,FIN,finish});
  const ctx={sp,eye:eyeCtx};
  const material=hostMaterial();
  const torso=new T.Group();root.add(torso);
  const lods=[],note=node=>{
    const l=node.userData.lod;
    if(l&&l.far<l.near)lods.push(node);
    return node;
  };
  note(feet.bind(root,material,'feet',0,0,0,'feet',ctx));
  note(body.bind(torso,material,'coat',0,0,0,'coat',ctx));
  const face=note(head.bind(torso,material,'head',0,1.16,0,'head',ctx));
  const eyelids=lids.bind(face,material,'blink',0,blinkY);
  eyelids.position.y-=1.16;
  const paw=note(arm.bind(torso,material,'paw',.3,.76,0,'paw',ctx));
  const brush=note(tail.bind(torso,material,'tail',0,.36,-.2,'tail',ctx));
  const joints={};
  for(const [rname,{layer:L,pivot,parent}] of rigs){
    const node=note(L.bind(parent==='head'?face:torso,material,rname,...pivot,rname.startsWith('ear')?'head':rname,ctx));
    if(parent==='head')node.position.y-=1.16;
    joints[rname]=node;
  }
  const {earL,earR,armL:armLeft}=joints;
  const phase=Array.from(name).reduce((sum,ch)=>sum+ch.charCodeAt(0),0);
  const rate=1+phase%11*.023;
  const bow=['products','sum','gardens','agents','disc'].includes(id);
  const flap=['orrery','machines','glyph','reef'].includes(id);
  // Idle terms: filled by the species table, added to the rest motion.
  const out={eLx:0,eLz:0,eRx:0,eRz:0,aLx:0,aLz:0,tx:0,ty:0,tz:0,hx:0,hy:0,pz:0,bz:0};
  const ctxIdle={t:0,beat:0,phase,yaw:0,hello:0,wag:0,swish:0,sp:(P,w,seed=0)=>spike(ctxIdle.t,P,w,phase+seed)};
  let calm=true;
  function tick(t,yaw=0,tilt=0,hello=0,far=false){
    const beat=t*rate+phase,swish=Math.sin(beat*2.05),wag=Math.sin(beat*3.1+.7);
    const pulse=Math.max(0,Math.sin(t*1.68+phase));
    const greeting=hello*(.42+.58*pulse);
    const live=!far&&sp.idle;
    if(live){
      Object.assign(ctxIdle,{t,beat,yaw,hello,wag,swish});
      for(const k in out)out[k]=0;
      sp.idle(ctxIdle,out);
      calm=false;
    }else if(!calm){for(const k in out)out[k]=0;calm=true;}
    torso.position.y=.01+.014*swish+greeting*.025;
    torso.rotation.z=out.bz;
    face.rotation.set(-tilt+.035*swish+(bow?.21*pulse*hello:0)+out.hx,yaw+out.hy,.06*wag+.08*greeting,'YXZ');
    const cycle=(beat+10)%4.43;
    eyelids.scale.y=Math.max(.055,Math.min(1,Math.abs(cycle-.14)*12));
    paw.rotation.z=.09*wag+greeting*(1.82+.38*Math.sin(beat*8.3));
    if(bow)paw.rotation.z*=.45;
    if(flap)paw.rotation.z+=.32*hello*wag;
    paw.rotation.z+=out.pz;
    paw.rotation.x=-.16*hello;
    brush.rotation.set(out.tx,.17*wag+out.ty,.13*swish+.09*greeting*wag+out.tz);
    if(earL)earL.rotation.set(out.eLx,0,out.eLz);
    if(earR)earR.rotation.set(out.eRx,0,out.eRz);
    if(armLeft)armLeft.rotation.set(out.aLx,0,out.aLz);
  }
  // Far hosts drop the rest and fine index buckets (H8); on restores them.
  let far=null;
  function lod(on){
    if(on===far)return;
    far=on;
    for(const m of lods)m.geometry.setDrawRange(0,on?m.userData.lod.far:Infinity);
  }
  return {root,tick,lod};
}
