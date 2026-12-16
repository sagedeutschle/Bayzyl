import * as T from 'three';
import * as S from './surface.js';
import {liftLandings} from './landings.js';
import {hooks} from './hooks.js';
import {revelers} from './revelers.js';

const {PI:pi,sin,cos,hypot}=Math,tau=pi*2;
const navy=0x10223b,teal=0x126063,copper=0xb96640,bronze=0xe9ab62,cream=0xffedc2;
const steel=0x415978,ink=0x101320,ice=0x72fff1,amber=0xffbe62,red=0xcb3734;

function glowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const g=canvas.getContext('2d'),light=g.createRadialGradient(32,32,0,32,32,32);
  for(const [p,a] of [[0,1],[.35,.45],[1,0]])light.addColorStop(p,'rgba(255,255,255,'+a+')');
  g.fillStyle=light;g.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// A coach is a loft of rounded rectangular sections. The outer two vehicles
// taper smoothly into their windscreens instead of ending in a flat panel.
function carriage(end){
  const vertices=[],indices=[],sides=16;
  const sections=[[-4.23,.91,.88],[-4.06,1,1],[3.32,1,1]];
  sections.push(...(end?[[3.86,.96,.96],[4.31,.82,.84],[4.57,.55,.61],[4.65,.38,.41]]:[[4.06,1,1],[4.23,.91,.88]]));
  for(const [i,[x,w,h]] of sections.entries()){
    for(let j=0;j<sides;j++){
      const a=tau*(j+.5)/sides,c=cos(a),s=sin(a);
      vertices.push(x,h*Math.sign(c)*Math.abs(c)**.42*1.50,w*Math.sign(s)*Math.abs(s)**.46*1.47);
      if(i===0)continue;
      const u=i*sides+j,v=i*sides+(j+1)%sides;
      indices.push(u-sides,v-sides,v,u-sides,v,u);
    }
  }
  const k=vertices.length/3-sides;
  for(let j=1;j<sides-1;j++)indices.push(0,j+1,j,k,k+j,k+j+1);
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
  return g;
}

export function viaduct(group){
  const frames=new Map(),o=new T.Object3D(),tint=new T.Color();
  const shapes={box:new T.BoxGeometry(),bolt:new T.CylinderGeometry(1,1,1,10),
    stone:new T.OctahedronGeometry(),oval:new T.IcosahedronGeometry(),cab:carriage(true),body:carriage(false)};
  const metal=S.family(new T.MeshStandardMaterial({metalness:.31,roughness:.395}),'hull');
  const lit=new T.MeshBasicMaterial({toneMapped:false});
  const glass=new T.MeshBasicMaterial({transparent:true,opacity:.17,depthWrite:false});
  const train=new T.Group(),shift={value:0};group.add(train);
  // Trim the moving train to the two dark tunnel mouths. Local coordinates
  // are intentional: the parent translates the entire street in world space.
  const trainSurfaces=[metal,lit].map(surface=>{
    const mat=surface.clone();
    const own=program=>{
      program.uniforms.travel=shift;
      program.vertexShader='uniform float travel; varying float crossingX;\n'+program.vertexShader.replace(
        '#include <project_vertex>','#include <project_vertex>\n crossingX = travel + (instanceMatrix * vec4(transformed,1.)).x;');
      program.fragmentShader='varying float crossingX;\n'+program.fragmentShader.replace(
        '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(abs(crossingX)>41.6) discard;');
    };
    mat.onBeforeCompile=own;
    // The tunnel cut runs first; the surface detail chains after it (clone() drops patches).
    return S.redetail(mat);
  });
  let coach=false,offset=null;
  function part(shape,c,x,y,z,w,h,d,mat=metal,rz=0,rx=0,ry=0){
    if(coach)mat=trainSurfaces[mat===lit?1:0];
    const key=shape+mat.id;
    if(!frames.has(key))frames.set(key,{shape,mat,parent:coach?train:group,items:[]});
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz,'YXZ');o.updateMatrix();
    frames.get(key).items.push([o.matrix.clone(),c,offset]);
  }
  const box=(...p)=>part('box',...p);
  const gem=(c,x,y,z,w,h,m=lit)=>part('stone',c,x,y,z,w,h,w,m);
  const bolt=(c,x,y,z,r,d,m=metal)=>part('bolt',c,x,y,z,r,d,r,m,0,pi/2);
  const brace=(c,x,y,a,b,z,w,d,m=metal)=>box(c,(x+a)/2,(y+b)/2,z,hypot(a-x,b-y)+.032,w,d,m,Math.atan2(b-y,a-x));
  // The inner piers land on the shop roofs. The walkway ends at lift sills,
  // while the independent train line terminates in its enclosed tunnels.
  for(const [z,y,w] of [[-10,8,3.68],[-16,9.5,3.52]]){
    const span=z===-10?84:74.5;
    box(navy,0,y+.264,z,span,.528,w);
    for(const s of [-1,1]){
      const v=z+(w/2-.031)*s;
      for(const [h,b,c,m] of [[.07,.121,copper],[.146,.042,ice,lit],[.41,.129,teal],[.482,.056,amber,lit]]){
        box(c,0,y+h,v,span,b,.175,m);
      }
      for(let n=-20;n<=20;n++){
        const x=2*n;
        if(Math.abs(x)>=span/2)continue;
        box(bronze,x,y+.271,v+s*.093,.134,.49,.094);
        box(n%3?amber:cream,x,y+.268,v+s*.15,.086,.174,.054,lit);
        if(n%2===0)box(amber,x,y+.004,z+s*.881,1.55,.032,.118,lit);
      }
    }
    for(const x of [-38,-13,13,38]){
      if(z===-16&&Math.abs(x)===38)continue;
      const h=y-6;
      if(Math.abs(x)===38){
        box(navy,x,3,z,1.397,6,1.397);
        for(const [u,a,b] of [[.183,2.1,.366],[.489,1.829,.246],[.733,1.61,.248],
          [5.42,1.622,.296],[5.711,1.967,.288],[5.928,2.104,.144]]){
          box(u===.489||u===5.711?copper:teal,x,u,z,a,b,u>5?a*1.49:a);
        }
        for(const s of [-1,1]){
          for(let i=-2;i<=2;i++){
            const y=4.3-.55*Math.abs(i),c=i%2?ice:bronze,m=i%2?lit:metal;
            box(c,x+.259*i,3.016,z+s*.721,.126,y,.08,m);
            box(c,x+.721*s,3.016,z+.259*i,.08,y,.126,m);
          }
          gem(amber,x,3.02,z+s*.816,.154,.388);
          gem(amber,x+s*.816,3.02,z,.154,.388);
        }
      }
      box(teal,x,6+h/2,z,1.298,h,w-.21);
      for(const i of [-1,1]){
        const v=z+i*(w/2-.108);
        for(let k=-2;k<=2;k++)box(k%2?bronze:teal,x+.258*k,6+h/2,v,.13,h,.121);
        for(const a of [-1,1]){
          brace(copper,x,6.22,x+a*3.16,y-.061,v,.25,.305);
          brace(amber,x,6.35,x+a*3.04,y-.031,v+i*.174,.052,.058,lit);
          for(let j=0;j<3;j++){
            const dx=1.03+.699*j,span=h*(1-dx/3.2);
            box(j%2?bronze:teal,x+a*dx,y-span/2,v,.11,span,.144);
          }
        }
        box(amber,x,y-.335,v+i*.124,1.43,.08,.07,lit);
      }
      for(const [offset,width] of [[.122,2.043],[.371,1.647]])box(copper,x,y-offset,z,width,.206,w+.183);
    }
  }
  // Riveted through arches. The lower and upper chords follow separate
  // parabolas with triangulated webs and a luminous continuous edge.
  const floor=10.028;
  for(const s of [-1,1]){
    box(copper,0,floor+.004,-16+s*1.16,74.5,.008,.121);
    box(amber,0,floor+.008,-16+s*1.04,74.5,.014,.025,lit);
  }
  for(let j=-12;j<=12;j++){
    const x=j*3;
    box(steel,x,floor+.007,-16,.051,.014,2.21);
    box(bronze,x,floor+.017,-16,.382,.021,.382,metal,0,0,pi/4);
    box(teal,x,floor+.031,-16,.254,.013,.254,metal,0,0,pi/4);
    box(ice,x,floor+.042,-16,.096,.012,.096,lit,0,0,pi/4);
  }
  for(const x of [-38,-13,13,38]){
    if(Math.abs(x)===38)continue;
    for(const sign of [-1,1]){
      const z=-16+1.748*sign;
      const h=5.38;
      box(navy,x,floor+h/2,z,.887,h,.566);
      for(let j=-2;j<=2;j++){
        const H=h-.32*Math.abs(j);
        box(j%2?bronze:teal,x+.169*j,floor+H/2,z+sign*.261,.142,H,.171);
      }
      for(const k of [0,.28,h-.46,h-.12])box(bronze,x,floor+k,z,1.005,.161,.824);
      gem(ice,x,floor+h+.471,z,.311,.682);
      box(amber,x,floor+h*.54,z+sign*.372,.065,h*.763,.051,lit);
    }
  }
  for(const [a,b,H] of [[-37.25,-13,5.81],[-13,13,9.47],[13,37.25,5.81]]){
    const n=20,xAt=i=>a+(b-a)*i/n,yAt=i=>floor+.51+H*(1-(2*i/n-1)**2);
    for(let j=0;j<n;j++){
      const x=xAt(j),u=xAt(j+1),y=yAt(j),v=yAt(j+1);
      for(const side of [-1,1]){
        const z=-16+side*1.548;
        brace(teal,x,y,u,v,z,.286,.337);
        brace(copper,x,y+.89,u,v+.89,z,.266,.338);
        brace(amber,x,y+.902,u,v+.902,z+side*.183,.077,.046,lit);
        brace(ice,x,y-.14,u,v-.14,z+side*.173,.049,.05,lit);
        brace(bronze,x,y+(j%2?.9:0),u,v+(j%2?0:.9),z,.093,.139);
        if(j%2)continue;
        box(copper,x,y+.45,z,.157,1.04,.243);
        if(j!==0){
          box(steel,x,(floor+y)/2,z,.103,y-floor,.14);
          box(bronze,x,floor+1.147,z,.232,.136,.235);
          gem(cream,x,y-.387,z,.126,.256);
        }
      }
      if(j%2===0&&j>0)box(teal,x,y+.827,-16,.132,.213,3.15);
    }
  }
  for(const sign of [-1,1]){
    const z=-16+sign*1.497;
    box(0x6fffe4,0,floor+.464,z,74.5,.82,.057,glass);
    box(amber,0,floor+1.054,z,74.5,.062,.107,lit);
    box(bronze,0,floor+.958,z,74.5,.113,.102);
    box(copper,0,floor+.191,z,74.5,.072,.09);
    for(let i=-27;i<=27;i++){
      const x=i*1.376;
      box(bronze,x,floor+.55,z,.087,1.102,.091);
      if(i%3===0){
        gem(cream,x,floor+1.331,z,.154,.329);
        box(copper,x,floor+1.564,z,.203,.064,.203);
      }
    }
  }
  // At the apex, fine brass rays around a suspended turquoise crystal.
  const cy=floor+8.24;
  bolt(navy,0,cy,-16,1.36,.17);
  box(copper,0,cy+1.81,-16,.181,1.81,.184);
  box(bronze,0,cy-1.95,-16,.061,1.191,.073);
  gem(cream,0,cy-2.82,-16,.216,.564);
  for(const s of [-1,1]){
    const z=-16;
    for(let j=0;j<28;j++){
      const a=j*tau/28;
      box(j%2?bronze:cream,1.37*sin(a),cy+1.37*cos(a),z+.135*s,.108,j%2?.457:1.034,.163,j%2?metal:lit,-a);
    }
    for(const w of [.971,.78])box(w>.8?bronze:teal,0,cy,z+s*(w>.8?.18:.298),w*1.53,w*1.53,.14,metal,pi/4);
    gem(ice,0,cy,z+.445*s,.366,.703);
  }
  // The apex crystal stays dark until the discovery hook lights it: a turquoise
  // core that warms to ivory inside a soft halo. NEVER shows the lit state.
  const core=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:ice,toneMapped:false}));
  core.name='crystal-core';core.scale.set(.385,.73,.385);core.position.set(0,cy,-16);
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),color:0xffd27a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  halo.name='crystal-halo';halo.scale.setScalar(3.2);halo.position.copy(core.position);
  core.visible=halo.visible=false;group.add(core,halo);
  let f0=null;
  hooks.set('crystal',{fire:t0=>{f0=t0;}});
  const unit=x=>Math.min(1,Math.max(0,x)),lit0=new T.Color(0xffedc2),dark0=new T.Color(ice);
  function crystal(t){
    if(f0===null)return;
    const u=t-f0,l=unit(u/1.2);
    core.visible=halo.visible=true;
    core.material.color.copy(dark0).lerp(lit0,l);
    halo.material.opacity=.7*l;halo.scale.setScalar(3.2+2.4*sin(pi*unit(u/1.6)));
  }
  // Rail pads, transverse sleepers, guard rails and dark covered portals.
  for(let j=-45;j<=45;j++)box(steel,.919*j,8.57,-10,.171,.092,3.174);
  for(const side of [-1,1]){
    box(bronze,0,8.666,-10+.926*side,84,.125,.167);
    box(ice,0,8.583,-10+1.642*side,84,.062,.072,lit);
    {
      const z=-10,bottom=8.53,h=4.275;
      const x=side*39.857;
      box(navy,x,bottom+h,z,4.251,.415,4.881);
      box(navy,side*41.831,bottom+h*.5,z,.277,h,4.68);
      for(const s of [-1,1]){
        box(teal,x,bottom+h/2,z+2.287*s,4.225,h,.304);
        for(let n=-3;n<=3;n++){
          const bar=h-1.2-.322*Math.abs(n);
          box(n%2?bronze:ice,x+.48*n,bottom+h/2,z+2.462*s,.154,bar,.068,n%2?metal:lit);
        }
        for(const v of [-1,1])box(copper,x+v*1.99,bottom+h/2,z+2.309*s,.214,h,.455);
        box(amber,x,bottom+h-.193,z+s*2.441,4.219,.098,.079,lit);
      }
    }
  }

  const liftsAt=liftLandings({box,gem,metal,lit,glass,high:floor,
    moving(shift,draw){offset=shift;draw();offset=null;}
  });

  // Four cream-and-scarlet coaches. The moving meshes have static local
  // matrices; only their parent and the tunnel cut plane move each frame.
  coach=true;
  for(let j=0;j<4;j++){
    const x=(j-1.5)*8.91,lead=j===3,last=j===0,end=lead||last;
    part(end?'cab':'body',red,x,10.746,-10,1,1,1,metal,0,0,last?pi:0);
    box(ink,x,9.275,-10,7.49,.39,2.325);
    box(cream,x,12.137,-10,7.583,.221,1.57);
    for(const p of [-1,1]){
      box(steel,x+p*2.039,12.348,-10,1.923,.263,1.14);
      for(let k=-3;k<=3;k++)box(navy,x+p*2.039+k*.219,12.474,-10,.086,.056,1.036);
    }
    if(j<3){
      box(ink,x+4.455,10.696,-10,.662,2.51,2.257);
      for(const a of [-1,0,1])box(steel,x+4.455+.154*a,10.696,-10,.064,2.543,2.377);
    }
    for(const s of [-1,1]){
      const z=-10+1.448*s;
      box(cream,x,11.003,z,7.655,1.481,.104,lit);
      box(navy,x,11.046,z+s*.063,7.58,1.102,.048);
      box(amber,x,10.183,z,7.722,.069,.087,lit);
      box(cream,x,9.892,z-.054*s,7.548,.096,.132);
      for(let k=-3;k<=3;k++){
        const u=x+1.065*k;
        if(Math.abs(k)===2){
          box(red,u,10.681,z+.101*s,.956,2.094,.052);
          for(const r of [-1,1])box(ink,u+r*.203,11.034,z+.138*s,.353,.91,.035);
          box(copper,u,10.679,z+.153*s,.034,2.067,.024);
        }else{
          box((k+j)%3?0xffd596:0xffb883,u,11.034,z+.107*s,.884,.884,.048,lit);
          if((j+k)%3!==0){
            part('oval',nightTint(j),u+.055,10.908,z+.144*s,.148,.192,.038);
            part('oval',nightTint(j),u,10.702,z+.146*s,.284,.14,.039);
          }
          box(cream,u,11.439,z+.157*s,.884,.052,.022,lit);
        }
      }
      for(const a of [-1,1]){
        const u=x+a*2.67;
        box(steel,u,9.21,-10+s*1.092,1.864,.278,.285);
        for(const k of [-1,1]){
          bolt(ink,u+k*.53,9.068,-10+1.201*s,.343,.264);
          bolt(copper,u+k*.53,9.068,-10+1.341*s,.175,.061);
          bolt(steel,u+k*.53,9.068,-10+1.388*s,.097,.038);
        }
      }
      if(end){
        const a=lead?1:-1;
        box(ink,x+a*4.516,11.073,-10+.417*s,.108,.844,.812,metal,.19*a,0,.224*s*a);
        part('oval',lead?cream:0xff374e,x+a*4.53,10.28,-10+s*.567,.161,.124,.172,lit);
        box(bronze,x+a*4.287,9.883,-10+s*.46,.183,.095,.991);
      }
    }
  }
  function nightTint(n){return n%2?0x693138:0x343051;}
  const dynamic=[],tmp=new T.Matrix4();
  for(const {shape,mat,parent,items} of frames.values()){
    const mesh=new T.InstancedMesh(shapes[shape],mat,items.length);
    const moving=[];
    items.forEach(([m,c,shift],i)=>{
      if(shift)moving.push({m,i,shift});else mesh.setMatrixAt(i,m);
      mesh.setColorAt(i,tint.set(c));
    });
    if(moving.length){
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
      dynamic.push({mesh,moving});
    }
    parent.add(mesh);
  }
  const crowd=revelers(group,{populate(patron,walk){
    for(const s of [-1,1]){
      for(let j=0;j<5;j++)walk((j-2)*14.83,floor,-16+s*.54,s,0,13.31);
    }
  }});
  function tick(t,lifts){
    liftsAt(lifts);
    for(const {mesh,moving} of dynamic){
      for(const {m,i,shift} of moving){
        tmp.copy(m);tmp.elements[13]+=shift.y;tmp.elements[14]+=shift.z;
        mesh.setMatrixAt(i,tmp);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    train.position.x=shift.value=(t*7.92+61)%122-61;
    crystal(t);crowd(t);
  }
  tick(0);return tick;
}
