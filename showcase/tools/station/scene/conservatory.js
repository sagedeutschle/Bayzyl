import * as T from 'three';
import * as S from './surface.js';
import {baker} from './trim.js';
import {lures} from './lures.js';
import {hooks} from './hooks.js';

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));

// A winter garden built around a moon gate. Keep all growth deterministic
// when the casino recreates the floor after a directory visit.
export function conservatory(group){
  let seed=571;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tau=Math.PI*2,gold=0xc08c45,light=0xffdb86,iron=0x10303c,stone=0x255364;
  const batch=new Map(),tmp=new T.Object3D(),up=new T.Vector3(0,1,0);
  const vec=(...v)=>new T.Vector3(...v);
  // Paw trail toward the grotto, north flank (local x,z): the south flank mirrors x.
  const trail=[[38.86,45.11],[39.09,44.26],[39.46,43.45],[39.97,42.72],[40.60,42.09],[41.33,41.58],[42.14,41.21],[42.99,40.98],[43.88,40.90],[44.77,40.98]]
    .map(([wx,wz])=>[wz-46,32-wx]);
  // env .2: the arch family's full reflection brightened the room past the +-6% luminance band under Lane 3a's tone mapping.
  const pearl=new T.MeshBasicMaterial(),lit=S.family(new T.MeshStandardMaterial({roughness:.71}),'arch',{finish:false,env:.2});
  // Let the camera travel through a tree at any height. Only the immediately
  // adjacent branches and flowers ease out of the way as their centers approach.
  const leaves=lit.clone();
  leaves.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float reach=length((modelViewMatrix*instanceMatrix[3]).xyz);
      transformed*=smoothstep(3.3,6.65,reach);
    `);
  };
  // Clone() drops patches, so chain the shared detail after the leaves patch.
  S.redetail(leaves);
  const shapes={
    box:()=>new T.BoxGeometry(),branch:()=>new T.CylinderGeometry(.67,1,1,6),
    disc:()=>new T.CylinderGeometry(1,1,1,28),bud:()=>new T.IcosahedronGeometry(),petal:()=>new T.OctahedronGeometry(),
    coin:()=>new T.CylinderGeometry(1,1,1,8),
    ring:()=>new T.TorusGeometry(1,.013,5,54),moon:()=>new T.SphereGeometry(1,36,24)
  };
  function place(type,c,x,y,z,w,h,d,mat=lit,yaw=0,pitch=0,roll=0){
    const key=type+mat.id;
    if(!batch.has(key))batch.set(key,{type,mat,items:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);
    if(yaw?.isQuaternion)tmp.quaternion.copy(yaw);
    else tmp.rotation.set(pitch,yaw,roll,'YXZ');
    tmp.updateMatrix();
    batch.get(key).items.push([tmp.matrix.clone(),c]);
  }
  const box=(c,x,y,z,w,h,d,mat=lit,a=0)=>place('box',c,x,y,z,w,h,d,mat,a);
  const disc=(c,x,y,z,r,h,mat=lit)=>place(r<1?'coin':'disc',c,x,y,z,r,h,r,mat);
  function span(a,b,w,c,mat=lit,type='box'){
    const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const q=new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize());
    place(type,c,mid.x,mid.y,mid.z,w,delta.length()+w*.25,w,mat,q);
  }
  function lamp(x,y,z,r){
    place('bud',0xffbc52,x,y,z,r,r*1.55,r,pearl);
    disc(gold,x,y+r*1.16,z,r*.72,.11);
    disc(gold,x,y-r*1.16,z,r*.72,.11);
    box(light,x,y-r*1.86,z,.036,r,.036,pearl);
  }
  // Violet sky and star points beyond the barrel vault, in one shared map.
  const sky=document.createElement('canvas');sky.width=sky.height=512;
  const g=sky.getContext('2d'),grad=g.createLinearGradient(0,0,0,512);
  for(const [t,c] of [[0,'#051128'],[.36,'#143366'],[.7,'#86669e'],[1,'#17495b']])grad.addColorStop(t,c);
  g.fillStyle=grad;g.fillRect(0,0,512,512);
  for(let i=0;i<470;i++){
    g.fillStyle='rgba(216,244,255,'+(.2+rand()*.8)+')';
    const r=rand()*1.8;g.fillRect(rand()*512,rand()*512,r,r);
  }
  const map=new T.CanvasTexture(sky);map.colorSpace=T.SRGBColorSpace;
  const glass=new T.MeshBasicMaterial({map});
  box(0xffffff,0,10.9,-16,32,21.8,.07,glass);
  box(0x546c99,0,21.8,0,32,.06,32,glass);
  box(iron,0,18.9,16,32,5.8,.1);
  for(const s of [-1,1]){
    box(0xffffff,16*s,10.9,0,.07,21.8,32,glass);
    box(0xffffff,11.5*s,8,16,9,16,.07,glass);
    box(iron,7*s,8,15.9,.24,16,.26);
    box(light,7*s,8,15.75,.045,16,.05,pearl);
    for(let i=0;i<9;i++){
      const z=i*4-16;
      box(iron,15.8*s,6,z,.3,12,.35);
      box(gold,15.62*s,6,z,.09,12,.12);
      if(i||s>0)box(iron,2*i*s,10.7,-15.9,.14,21.4,.15);
      for(let j=0;j<8;j++){
        const v=k=>vec(15.8*s*Math.cos(k*tau/32),12+9.6*Math.sin(k*tau/32),z);
        span(v(j),v(j+1),.23,iron);
        span(v(j).add(vec(0,-.12,0)),v(j+1).add(vec(0,-.12,0)),.063,gold);
        if(i===0)box(iron,v(j).x,v(j).y,0,.11,.11,32);
      }
    }
    for(const h of [1,3,7,11.8,12.1,15.9]){
      box(gold,15.7*s,h,0,.12,.12,32);
      box(gold,8*s,h,-15.7,16,.12,.12);
      box(gold,11.5*s,h,15.8,9,.12,.12);
    }
  }
  // Shallow ornamental pools. Animated cyan caustics over the dark basin.
  const pool=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv*32.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec2 v;
      void main(){
        float a=v.x+sin(v.y*3.+clock)*.22,b=v.y+sin(v.x*.65-clock)*.34;
        float wave=sin(1.87*a+b)*sin(4.*b+clock)+cos(2.4*a-3.*b+clock*.62);
        float rim=smoothstep(1.19,1.75,wave);
        vec3 rgb=vec3(.004,.085,.11)+vec3(.012,.21,.215)*(.4+.24*wave+rim);
        vec2 p=abs(v-16.);
        vec2 island=vec2(p.x-(p.y<5.?8.7:10.2),mod(v.y-1.+sign(v.x-16.)*.78,10.)-5.);
        float penumbra=smoothstep(3.5,5.95,length(island));
        float edge=smoothstep(1.86,3.78,p.x)*smoothstep(.94,1.83,abs(p.y-6.));
        gl_FragColor=vec4(rgb*mix(.38,1.,penumbra*edge),1.);
        #include <colorspace_fragment>
      }`
  });
  const lake=new T.Mesh(new T.PlaneGeometry(32,32),pool);
  lake.rotation.x=-tau/4;lake.position.y=.02;group.add(lake);
  // Gilded stepping stones, a fan at the entrance, and two cross paths.
  for(const s of [-1,1]){
    box(iron,15*s,.14,0,2,.28,32);box(gold,14*s,.23,0,.13,.18,32);
    for(const z of [-6,6]){
      // At z -6 the causeway opens between |x| 3.2 and 8.9 for the moon bridge.
      const runs=z===-6?[[1.5,3.2],[8.9,14.5]]:[[1.5,14.5]];
      for(const [a,b] of runs){
        box(iron,(a+b)/2*s,.12,z,b-a,.24,2.2);
        for(const k of [-1,1])box(light,(a+b)/2*s,.22,z+k,b-a,.045,.04,pearl);
      }
      for(let i=0;i<8;i++)if(z!==-6||i<1||i>4)box(stone,(2.4+i*1.56)*s,.24,z,1.51,.05,1.92);
    }
  }
  box(iron,0,.11,14.93,14,.22,2.14);
  box(gold,0,.226,13.9,14,.045,.09);
  box(iron,0,.12,3.7,4.1,.24,24.6);
  for(let i=0;i<17;i++){
    const z=15.25-i*1.45;
    box(i%2?0x376978:0x2a5368,0,.25,z,3.84,.04,1.41);
    box(gold,0,.278,z,.49,.02,.49,lit,tau/8);
    box(iron,0,.29,z,.32,.02,.32,lit,tau/8);
    for(const s of [-1,1])box(gold,s*1.63,.276,z,.038,.02,1.45);
  }
  for(const s of [-1,1])box(light,s*1.97,.23,3.7,.055,.085,24.6,pearl);
  for(const z of [-5.74,6,14]){
    disc(gold,0,.26,z,z!==6?2:2.42,.1);
    disc(iron,0,.32,z,z!==6?1.88:2.3,.06);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      place('bud',i%2?0x4fa9a4:gold,Math.sin(a)*.98,.35,z+Math.cos(a)*.98,.19,.055,.84,lit,a);
    }
    disc(light,0,.37,z,.27,.04,pearl);
  }
  // Moon gate and tiered cascade. Every tier shares a single time uniform.
  const falls=new T.ShaderMaterial({
    uniforms:pool.uniforms,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;
      void main(){
        float a=v.x*27.+sin(v.y*5.+clock*.75)*.58;
        float flow=sin(a*.13+v.y*9.+clock*13.)*.39+sin(a+v.y+clock*.66);
        float foam=pow(1.-v.y,5.)+.23*max(0.,flow);
        vec3 c=mix(vec3(.009,.26,.29),vec3(.2,.86,.75),abs(v.x-.5)+.31*flow+.18);
        gl_FragColor=vec4(c+vec3(.52,.83,.76)*foam,1.);
        #include <colorspace_fragment>
      }`
  });
  // A halo gently fades into the star map behind the brass armillary.
  const halo=new T.Mesh(new T.PlaneGeometry(14,14),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){
      float d=distance(v,vec2(.5));
      gl_FragColor=vec4(1.,.65,.26,.54*(1.-smoothstep(.19,.49,d)));
    }`
  }));
  halo.position.set(0,8.18,-14.7);group.add(halo);
  for(const [r,c] of [[4.47,gold],[4.23,light],[3.48,gold],[3.38,light]])
    place('ring',c,0,8.18,-14,r,r,r,c===light?pearl:lit);
  place('moon',0xffe5b2,0,8.18,-14.4,3.14,3.14,1.28,pearl);
  for(let i=0;i<40;i++){
    const a=tau*i/40;
    place('box',light,3.82*Math.sin(a),8.18+3.82*Math.cos(a),-13.96,.06,i%5?.21:.6,.06,pearl,0,0,-a);
  }
  for(let i=0;i<4;i++){
    const r=3.94-.86*i,h=1.03*i+.87;
    disc(iron,0,h-.46,-11.88,r,.95);
    disc(gold,0,h,-11.88,r+.07,.14);
    disc(0x42e1cf,0,h+.11,-11.88,r,.11,pearl);
    const count=25-i*5;
    for(let j=0;j<count;j++){
      const a=tau*j/count,u=r+.095;
      box(0xffffff,Math.sin(a)*u,h-.46,-11.88+Math.cos(a)*u,.41,1.18,.13,falls,a);
    }
  }
  // Asymmetric tree crowns with twisting boughs and pendant lights.
  const hues=[0xbf2069,0xff6e99,0xfeafae,0xe24979,0xffbbc3];
  // Train the boughs beneath the two observation ramps. Compress growth
  // above the trunk, preserving the branching pattern and the random stream.
  const slope=13.15/10.5,norm=Math.hypot(1,slope);
  function canopy(x,y,z){
    const gap=Math.abs(z+slope*Math.abs(x)-12.15)/norm;
    const opening=1-T.MathUtils.smoothstep(gap,3.47,5.62);
    return y-opening*Math.max(0,y-3.61)*.87;
  }
  const branch=p=>vec(p.x,canopy(p.x,p.y,p.z),p.z);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const x=(j===1?8.7:10.2)*s,z=(j-1)*10+.78*s,h=(j===1?4.96:6.4)+rand()*2.1;
    disc(iron,x,.28,z,3.88,.58);disc(gold,x,.54,z,3.92,.11);disc(0x0e5146,x,.65,z,3.74,.22);
    let tip=vec(x,.62,z);
    for(let k=1;k<=4;k++){
      const next=vec(x+s*Math.sin(k*1.24)*.86,h*k/4,z+.64*Math.sin(k*1.65));
      span(branch(tip),branch(next),.91-k*.14,0x442535,leaves,'branch');
      tip=next;
      for(let l=0;l<3;l++){
        const a=(k*2.16+l*tau/3),r=4.05-k*.27+rand()*.53;
        const bend=tip.clone().add(vec(Math.sin(a)*1.54,1.08,Math.cos(a)*1.54));
        const end=tip.clone().add(vec(Math.sin(a)*r,2.52+rand()*.87,Math.cos(a)*r));
        end.clampScalar(-13.95,13.95);
        span(branch(tip),branch(bend),.28,0x592939,leaves,'branch');
        span(branch(bend),branch(end),.19,0x6f3c48,leaves,'branch');
        for(let n=0;n<8;n++){
          const dx=(rand()-.5)*2.86,dz=(rand()-.5)*2.64,dy=rand()*1.44;
          const cx=T.MathUtils.clamp(end.x+dx,-14.24,14.24),cz=T.MathUtils.clamp(end.z+dz,-14.24,14.24);
          const blossom=canopy(cx,Math.abs(cz+2.3)<3?Math.min(9.24,end.y+dy):end.y+dy,cz);
          place('bud',hues[Math.floor(dy*3.4)],cx,blossom,cz,1+rand()*.55,.57+rand()*.5,1.32,leaves,rand()*tau,.29);
          const sy=blossom-.28;
          if(n%2===0)for(let f=0;f<2;f++)
            place('petal',f?0xffb4a0:0xffdee0,cx-.94*s,sy+f*.27,cz+f*.31,.24,.12,.31,leaves,a,dy);
        }
        if(k<3){
          const mount=branch(end);
          span(mount,mount.clone().add(vec(0,-1.52,0)),.035,gold);
          lamp(mount.x,mount.y-1.67,mount.z,.29);
        }
      }
    }
    for(let k=0;k<11;k++){
      const a=tau*k/11,bx=x+Math.sin(a)*2.58,bz=z+Math.cos(a)*2.58;
      for(let l=0;l<6;l++){
        const tilt=.32+rand()*.85,theta=l*tau/6,size=.77+rand()*.62;
        place('bud',[0x146251,0x329a71,0x66ae74][l%3],bx+Math.sin(theta)*.61,1.08,bz+Math.cos(theta)*.61,.25,size,.094,leaves,theta,tilt);
      }
    }
  }
  for(const s of [-1,1])for(const z of [-4,0,4,8,12]){
    const x=s*2.53;
    disc(iron,x,.55,z,.22,1.12);disc(gold,x,1.09,z,.29,.09);lamp(x,1.5,z,.36);
  }
  for(let i=0;i<53;i++){
    const x=(3+rand()*2.82)*(i%2?1:-1),z=rand()*24-8.5;
    if(z>13.28||Math.abs(Math.abs(z)-6)<1.5||Math.hypot(x,z+11.88)<5.3)continue;
    const r=.21+rand()*.37;
    disc(0x237564,x,.08,z,r,.05);
    if(i%3===1)continue;
    for(let j=0;j<6;j++)place('bud',0xff7ea1,x,.21,z,.09,.13,r*.73,pearl,tau*j/6,.42);
    disc(light,x,.31,z,.09,.12,pearl);
  }
  // Wisteria arbour and moon bridges bake into one metal output; wisteria and lanterns go through
  // the existing place() batches, so none of this adds a draw. Local LCG keeps rand() order intact.
  const pi=Math.PI,bake=baker('gardens'),X='metal',lcg=(s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296))(577);
  for(const z of [-4,0,4,8,12]){
    for(let m=0;m<16;m++){
      const a=(m+.5)*pi/16;
      bake.box(gold,X,3.05*Math.cos(a),.25+3.05*Math.sin(a),z,.6,.09,.09,0,0,a+pi/2);
    }
    bake.box(iron,X,0,3.3,z,6.1,.06,.06);
    for(let k=0;k<4;k++){const a=(.18+.64*lcg())*pi;place('petal',0x318a73,2.9*Math.cos(a),.25+2.9*Math.sin(a)-.12,z+(lcg()-.5)*.3,.16,.2,.1,leaves,a);}
  }
  bake.box(iron,X,0,3.3,4,.08,.08,16.4);
  // Racemes sit a step darker than the original lilac so the arbour does not lift the room's luminance.
  for(let i=0;i<28;i++){
    const j=i%5,a=(.12+.76*lcg())*pi,px=3.05*Math.cos(a)*.97,py=.25+3.05*Math.sin(a)-.1,pz=[-4,0,4,8,12][j]+(lcg()-.5)*.5;
    const c=[0x8f6ed4,0xa88ed0,0x6c4fb4][Math.floor(lcg()*3)];
    for(let k=0;k<7;k++){const r=.22-.16*k/6;place('petal',c,px+(lcg()-.5)*.05,py-k*.16,pz,r,r*1.5,r,leaves,lcg()*tau);}
  }
  for(const z of [-2,2,6,10]){
    span(vec(0,3.3,z),vec(0,2.62,z),.03,gold);
    lamp(0,2.2,z,.3);
  }
  // Moon bridges: the iron causeway at z -6 opens between |x| 3.2 and 8.9 and a chamfer-free deck rises over it.
  // The walked deck is nearly flat (top at most .15 m over the .24 causeway) so a level walker does not clip;
  // rails and the underside arc keep the arched silhouette.
  const hump=x=>.06+.55*(1-((x-6)/2.8)**2),deck=x=>.25+.1*(1-((x-6)/2.8)**2),strut=(c,ax,ay,bx,by,z,w,h)=>{
    const [x0,y0,x1,y1]=ax<bx?[ax,ay,bx,by]:[bx,by,ax,ay];
    bake.box(c,X,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),w,h,0,0,Math.atan2(y1-y0,x1-x0));
  };
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const x=3.2+.31+.62*i,slope=Math.atan(-.1*2*(x-6)/7.84);
      bake.box(iron,X,s*x,deck(x),-6,.64,.07,2.2,0,0,s*slope);
    }
    for(const side of [-1,1]){
      const z=-6+side*1.07;
      for(let i=0;i<5;i++){const x=3.3+1.4*i,base=deck(x)+.035,top=hump(x)+.035+.95;bake.chamfer(gold,X,s*x,(base+top)/2,z,.1,top-base,.1,.02);}
      for(let i=0;i<4;i++){const x0=3.3+1.4*i,x1=x0+1.4;strut(gold,s*x0,hump(x0)+.035+.9,s*x1,hump(x1)+.035+.9,z,.06,.06);}
    }
    for(let k=0;k<6;k++){
      const p=k=>[s*(6+3.3*Math.sin(-.5+k/6)),.2-3.3+3.3*Math.cos(-.5+k/6)],[ax,ay]=p(k),[bx,by]=p(k+1);
      strut(iron,ax,ay,bx,by,-6,.16,.16);
    }
  }
  // Koi swim in the gap under each bridge, tangent-aligned, from the passed time only.
  const fin=[[0,0,.32],[-.1,0,.1],[.1,0,.1],[-.07,0,-.12],[.07,0,-.12],[0,0,-.2],[0,0,-.2],[-.09,0,-.38],[.09,0,-.38],[0,0,-.3],
    [-.1,0,.05],[-.2,0,-.02],[-.1,0,-.03],[.1,0,.05],[.2,0,-.02],[.1,0,-.03]];
  const finTri=[[0,1,2],[1,3,2],[2,3,4],[3,5,4],[6,7,9],[6,9,8],[10,11,12],[13,14,15]];
  const white=new T.Color(0xffffff),orange=new T.Color(0xff8a3d),black=new T.Color(0x16100e);
  const finTint=[white,white,white,orange,orange,orange,orange,orange,orange,orange,orange,orange,orange,orange,orange,orange];
  finTint[3]=black;finTint[4]=orange;
  const koiGeo=new T.BufferGeometry();
  koiGeo.setAttribute('position',new T.Float32BufferAttribute(fin.flat(),3));
  koiGeo.setAttribute('color',new T.Float32BufferAttribute(finTint.flatMap(c=>c.toArray()),3));
  koiGeo.setIndex(finTri.flat());
  const koi=new T.InstancedMesh(koiGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),8);
  koi.boundingSphere=new T.Sphere(new T.Vector3(0,.05,-6),8);group.add(koi);
  // Cascade grotto: four stone lanterns beyond the walk limit, two ledges with paper boats. The lamps
  // and boats (a squashed ellipsoid, so no extra draw) join the pearl bud batch; the lamps are
  // recoloured through setColorAt when the egg fires.
  const lampKey='bud'+pearl.id,lampIdx=[];
  for(const [x,z] of [[-5.7,-14.3],[-4.1,-14.3],[4.1,-14.3],[5.7,-14.3]]){
    // The body stops short so the lamp bulb shows between body and roof.
    disc(stone,x,.11,z,.13,.22);disc(stone,x,.33,z,.09,.22);
    disc(stone,x,.58,z,.2,.06);disc(stone,x,.63,z,.13,.06);disc(stone,x,.68,z,.06,.06);
    lampIdx.push(batch.get(lampKey)?.items.length||0);
    place('bud',0x3a3a2a,x,.5,z,.095,.075,.095,pearl);
  }
  for(const x of [-4.7,4.7]){
    box(stone,x,.11,-14.4,.3,.22,.5);
    place('bud',0xfff0d0,x,.26,-14.4,.05,.04,.09,pearl);
  }
  const made=new Map();
  for(const [key,{type,mat,items}] of batch.entries()){
    const mesh=new T.InstancedMesh(shapes[type](),mat,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
    group.add(mesh);made.set(key,mesh);
  }
  bake.build(group);
  const dust=new Float32Array(220*3);
  for(let i=0;i<dust.length;i+=3){
    dust[i]=rand()*26-13;dust[i+1]=1+rand()*11;dust[i+2]=rand()*26-13;
  }
  const pollen=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dust,3)),
    new T.PointsMaterial({color:0xffdf8e,size:.084}));
  pollen.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=pool.uniforms.clock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      transformed.x+=.43*sin(1.4*clock+position.y);
      transformed.y+=.48*sin(clock+position.x);
      #include <project_vertex>
      if(mvPosition.z> -2.1)gl_Position=vec4(2.,2.,2.,1.);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(distance(gl_PointCoord,vec2(.5))>.495)discard;
      #include <opaque_fragment>
    `);
  };
  group.add(pollen);
  // Fireflies by the grotto and petals under the blossom trees share one Points draw: aKind 0 is a
  // firefly, 1 a petal. Both read the pool clock, so they freeze under pause, and both clip near the
  // camera like the pollen.
  const flies=[],flySeeds=[],flyKinds=[],flyColors=[],push=(x,y,z,seed,kind,hex)=>{
    flies.push(x,y,z);flySeeds.push(seed);flyKinds.push(kind);flyColors.push(...new T.Color(hex).toArray());
  };
  for(const s of [-1,1]){
    for(let k=0;k<12;k++){
      const a=tau*k/12+lcg(),r=1+2.2*lcg();
      push(s*5+r*Math.cos(a),.5+1.8*lcg(),-13+r*Math.sin(a),lcg(),0,0xd8ff7a);
    }
    for(let k=0;k<6;k++){
      const [x,z]=trail[Math.floor(k*10/6)];
      push(s*x,.5+1.2*lcg(),z,lcg(),0,0xd8ff7a);
    }
  }
  // The 96 petals draw from rand() after every existing call, so earlier growth is unchanged.
  for(let i=0;i<96;i++){
    const tree=Math.floor(rand()*6),s=tree%2?1:-1,j=Math.floor(tree/2);
    const x=(j===1?8.7:10.2)*s+(rand()-.5)*6.4,y=2.5+rand()*6.5,z=(j-1)*10+.78*s+(rand()-.5)*6.4;
    push(x,y,z,rand(),1,0xffb4c4);
  }
  const sparks=new T.BufferGeometry()
    .setAttribute('position',new T.Float32BufferAttribute(flies,3))
    .setAttribute('color',new T.Float32BufferAttribute(flyColors,3))
    .setAttribute('aSeed',new T.Float32BufferAttribute(flySeeds,1))
    .setAttribute('aKind',new T.Float32BufferAttribute(flyKinds,1));
  // One soft round sprite (32 px radial alpha) shared through the surface module's once(), so it is created
  // once and tracked for context loss.
  const makeSprite=()=>{
    const c=document.createElement('canvas');c.width=c.height=32;
    const g=c.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);
    r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=r;g.fillRect(0,0,32,32);
    const t=new T.CanvasTexture(c);t.userData.shared=true;return t;
  };
  const sprite=S.once('garden.sparkSprite',makeSprite);
  // Size is the petal's; fireflies take a factor in the vertex shader (about 5 px at the grotto pose).
  const sparkMat=new T.PointsMaterial({vertexColors:true,map:sprite,size:.09,sizeAttenuation:true,alphaTest:.2,transparent:true,depthWrite:false,toneMapped:false});
  sparkMat.onBeforeCompile=shader=>{
    shader.uniforms.clock=pool.uniforms.clock;
    shader.vertexShader='uniform float clock;attribute float aSeed;attribute float aKind;varying float vSeed;varying float vKind;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`vSeed=aSeed;vKind=aKind;
      if(aKind<.5)transformed+=vec3(.5*sin(clock*.8+aSeed*6.28),.25*sin(clock*1.3+aSeed*12.5),.5*cos(clock*.7+aSeed*6.28));
      else{transformed.y=mod(position.y-clock*(.38+.2*fract(aSeed*7.)),8.)+.1;transformed.x+=.45*sin(clock*.9+aSeed*6.28);}
      #include <project_vertex>
      if(mvPosition.z> -2.1)gl_Position=vec4(2.,2.,2.,1.);`)
      .replace('gl_PointSize = size;','gl_PointSize = size*(aKind>.5?1.:.55);');
    shader.fragmentShader='uniform float clock;varying float vSeed;varying float vKind;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=vKind<.5?smoothstep(.15,.85,.5+.5*sin(clock*1.7+vSeed*25.)):.85;\n#include <opaque_fragment>');
  };
  sparkMat.customProgramCacheKey=()=>'garden-sparks-soft';
  group.add(new T.Points(sparks,sparkMat));
  // Discovery tells for the grotto: two amber points and two paw trails; hooks 'grotto' lights the lanterns.
  const lu=lures(group);
  // One id per flank: lures.add ignores a repeated id and trail overwrites the id's run.
  lu.add('grotto-n',-5.6,1.3,-13);lu.add('grotto-s',5.6,1.3,-13);
  lu.trail('grotto-n',trail);lu.trail('grotto-s',trail.map(([x,z])=>[-x,z]));
  const dark=new T.Color(0x3a3a2a),warm=new T.Color(0xffc866),mix=new T.Color(),lamps=made.get(lampKey);
  lamps.name='gardens:lamps';
  let g0=null;
  hooks.set('grotto',{fire(t0){g0=t0;lu.found('grotto-n');lu.found('grotto-s');}});
  const koiPose=new T.Object3D();
  const update=t=>{
    pool.uniforms.clock.value=t*.69;
    for(let i=0;i<8;i++){
      const s=i<4?-1:1,a=.31*t+(i%4)*tau/4+(s>0?.7:0);
      koiPose.position.set(s*5.3+1.9*Math.cos(a),.046+.004*Math.sin(t*1.3+i),-6+.8*Math.sin(a));
      koiPose.rotation.set(0,Math.atan2(-1.9*Math.sin(a),.8*Math.cos(a)),0);koiPose.updateMatrix();
      koi.setMatrixAt(i,koiPose.matrix);
    }
    koi.instanceMatrix.needsUpdate=true;
    lu.draw(t);
    if(g0!==null){
      mix.copy(dark).lerp(warm,clamp((t-g0)/.8));
      for(const i of lampIdx)lamps.setColorAt(i,mix);
      lamps.instanceColor.needsUpdate=true;
    }
  };
  update(0);
  return update;
}
