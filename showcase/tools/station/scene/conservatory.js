import * as T from 'three';

// A winter garden built around a moon gate. Keep all growth deterministic
// when the casino recreates the floor after a directory visit.
export function conservatory(group){
  let seed=571;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tau=Math.PI*2,gold=0xc08c45,light=0xffdb86,iron=0x10303c,stone=0x255364;
  const batch=new Map(),tmp=new T.Object3D(),up=new T.Vector3(0,1,0);
  const vec=(...v)=>new T.Vector3(...v);
  const pearl=new T.MeshBasicMaterial(),lit=new T.MeshStandardMaterial({roughness:.71});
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
      box(iron,8*s,.12,z,13,.24,2.2);
      for(let i=0;i<8;i++)box(stone,(2.4+i*1.56)*s,.24,z,1.51,.05,1.92);
      for(const k of [-1,1])box(light,8*s,.22,z+k,13,.045,.04,pearl);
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
  for(const {type,mat,items} of batch.values()){
    const mesh=new T.InstancedMesh(shapes[type](),mat,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
    group.add(mesh);
  }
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
  return t=>{pool.uniforms.clock.value=t*.69;};
}
