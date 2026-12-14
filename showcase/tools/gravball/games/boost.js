import * as T from 'three';

// Build the two routes in pairs, so kickoff and recovery runs are symmetric.
export const pads=[];
for(const end of [1,-1]){
  pads.push([0,25*end,false],[0,62*end,false]);
  for(const side of [1,-1]){
    for(const [x,z] of [[14,13],[32,7],[43,24],[23,34],[36,46],[21,64]])
      pads.push([side*x,end*z,false]);
  }
}
for(const side of [1,-1])pads.push([55*side,0,true],[46*side,63,true],[46*side,-63,true]);
const cooldown=full=>full?600:240;

// Called once per contact substep, also when a second car contests a pickup.
// Practice keeps unlimited fuel but still lets a driver rehearse the routes.
export function collect(s,i){
  const car=s.p[i];
  if(!car||car.y>2.65||(!s.practice&&s.energy[i]>=1))return -1;
  for(let k=0;k<pads.length;k++){
    if(s.pads[k])continue;
    const [x,z,full]=pads[k];
    if(!full&&car.y>1.7)continue;
    const dx=x-car.x,dz=z-car.z;
    if(dx*dx+dz*dz>(full?3.25**2:2.25**2))continue;
    s.energy[i]=s.practice||full?1:Math.min(1,s.energy[i]+.12);
    s.pads[k]=cooldown(full);
    return k;
  }
  return -1;
}

const baseVS=`
  attribute float remaining;
  varying vec2 site;
  varying float size,wait;
  void main(){
    site=uv*2.-1.;
    size=instanceMatrix[0].x;
    wait=remaining;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }
`;
const baseFS=`
  varying vec2 site;
  varying float size,wait;
  uniform float time;
  float ring(float d,float r,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d-r));}
  void main(){
    float big=step(3.,size),r=length(site),aa=max(.004,fwidth(r)*.76);
    if(r>1.)discard;
    float theta=atan(site.y,site.x+.00001),arc=.5+theta/6.2831853;
    float activeNow=1.-step(.00001,wait);
    float blink=.5+.5*cos(4.*theta+time*3.);
    float fill=step(wait,arc)*(1.-activeNow);
    float ticks=smoothstep(-.6,.0,cos(theta*mix(6.,12.,big)));
    float strip=ring(r,.623,.035,aa);
    float rail=ring(r,.512,.018,aa);
    float discs=ring(r,.385,.011,aa)+rail+strip;
    float lit=strip*ticks*(.58+.42*blink)+rail*(.60+.4*blink);
    float beacon=ring(r,.53,.04,aa)*fill;
    float flash=max(0.,1.-(1.-wait)*mix(10.,25.,big));
    float pulse=ring(r,.45+.46*(1.-flash),.022,aa)*flash;
    vec3 light=mix(vec3(1.,.53,.055),vec3(1.,.27,.013),big);
    vec3 col=vec3(.011,.028,.059)+vec3(.060,.091,.140)*discs;
    col+=activeNow*(light*(lit+.4*pow(1.-r,3.))+.56*vec3(1.,.82,.39)*rail);
    col+=(1.-activeNow)*(vec3(.94,.5,.16)*beacon+vec3(1.,.78,.24)*pulse);
    float alpha=.79*(1.-smoothstep(.67,.70+aa,r))+.49*lit*activeNow+.2*beacon+pulse;
    gl_FragColor=vec4(col,min(1.,alpha));
    #include <colorspace_fragment>
  }
`;

// Model the meniscus in local space so it remains horizontal as the camera
// climbs a bank. Specular stripes and rim light follow the actual sphere.
const bubbleVS=`
  varying vec3 local,viewN,toEye;
  varying float phase,radius;
  void main(){
    float f=instanceMatrix[0].x;
    vec4 center=modelViewMatrix*instanceMatrix[3];
    float clip=smoothstep(f+.1,f+2.,length(center.xyz));
    vec4 eye=modelViewMatrix*instanceMatrix*vec4(position*clip,1.);
    phase=instanceMatrix[3].x*.45+instanceMatrix[3].z*.21;
    local=position;viewN=normalMatrix*normal;toEye=-eye.xyz;radius=f;
    gl_Position=projectionMatrix*eye;
  }
`;
const bubbleFS=`
  varying vec3 local,viewN,toEye;
  varying float phase,radius;
  uniform float time;
  void main(){
    vec3 n=normalize(viewN),v=normalize(toEye);
    float rim=pow(max(0.,1.-dot(n,v)),2.45);
    float tank=step(.79,radius);
    float ripple=.054*sin(phase+time*3.1+local.x*4.)+.046*cos(local.z*6.+time*2.);
    float line=local.y-ripple-mix(.20,.47,tank);
    float aa=max(.016,fwidth(line));
    float fill=1.-smoothstep(-aa,aa,line);
    float foam=1.-smoothstep(.012,.044+aa,abs(line));
    float blend=clamp(local.y+.445+.066*sin(time*4.+phase+local.z*6.),0.,1.);
    vec3 juice=mix(vec3(1.,.107,.001),vec3(1.,.87,.034),blend);
    juice+=vec3(.81,.23,.01)*pow(max(0.,-n.y),3.);
    vec3 glass=mix(vec3(.016,.041,.070),vec3(.12,.3,.32),.5+.5*local.y);
    vec3 col=mix(glass,juice,fill)+vec3(1.,.87,.40)*foam;
    vec3 h=normalize(v+vec3(-.63,.75,.17));
    vec3 h2=normalize(v+vec3(.65,.5,-.52));
    float gleam=pow(max(0.,dot(h,n)),128.)+pow(max(0.,dot(h2,n)),155.);
    float curl=pow(max(0.,dot(n,normalize(vec3(-.55,.36,.71)))),14.);
    col+=vec3(1.3,1.45,1.62)*(gleam*1.85+.072*curl);
    col+=rim*vec3(.93,1.28,1.31);
    // Let rising beads catch the light and vanish into the meniscus.
    for(int j=0;j<6;j++){
      float id=float(j)+phase;
      float rise=fract(time*(.38+.078*sin(id))+id*.386);
      float x=.64*sin(id*8.22+.159*cos(rise*10.));
      vec2 dp=n.xy-vec2(x,-.89+rise*1.6);
      float bead=.039+.023*sin(id*5.78);
      float edge=1.-smoothstep(.002,.009+aa*.66,abs(length(dp)-bead));
      col+=vec3(.54,.722,.6)*edge*fill*smoothstep(.0,.25,rise)*(1.-smoothstep(.054,.20,aa));
    }
    float pearl=1.-smoothstep(.11,.28,radius);
    col+=pearl*vec3(.68,.54,.16);
    gl_FragColor=vec4(col,clamp(.69+.31*fill+rim+foam+gleam+pearl,.0,1.));
    #include <colorspace_fragment>
  }
`;
const haloVS=`
  varying vec2 site;
  void main(){
    vec4 eye=modelViewMatrix*instanceMatrix[3];
    eye.xy+=position.xy*instanceMatrix[0].x;
    site=uv*2.-1.;
    gl_Position=projectionMatrix*eye;
  }
`;
const haloFS=`
  varying vec2 site;
  void main(){
    float r2=dot(site,site);
    gl_FragColor=vec4(1.,.44,.04,.269*pow(max(0.,1.-r2),5.));
  }
`;

export function pickups(scene){
  const time={value:0},matrix=new T.Matrix4();
  function batch(name,geometry,vertexShader,fragmentShader,num,order,options={}){
    const mat=new T.ShaderMaterial({uniforms:{time},vertexShader,fragmentShader,
      transparent:true,toneMapped:false,depthWrite:false,...options});
    const mesh=new T.InstancedMesh(geometry,mat,num);
    mesh.name='Boost '+name;mesh.frustumCulled=false;mesh.renderOrder=order;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);return mesh;
  }
  const track=new T.InstancedBufferAttribute(new Float32Array(pads.length),1);
  track.setUsage(T.DynamicDrawUsage);
  const ring=new T.PlaneGeometry(2,2).rotateX(-Math.PI*.5);
  ring.setAttribute('remaining',track);
  const bases=batch('charge rings',ring,baseVS,baseFS,pads.length,-1);
  const juice=batch('gold capsules',new T.SphereGeometry(1,16,12),bubbleVS,bubbleFS,pads.length*12,1,{depthWrite:true});
  const halos=batch('glow',new T.PlaneGeometry(2,2),haloVS,haloFS,pads.length,2,{blending:T.AdditiveBlending});
  function put(mesh,x,y,z,r){
    matrix.makeScale(r,r,r).setPosition(x,y,z);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  bases.count=0;
  for(const [x,z,big] of pads)put(bases,x,.043,z,big?3.32:2.22);
  return s=>{
    const t=time.value=s.t/60;
    juice.count=halos.count=0;
    for(let k=0;k<pads.length;k++){
      const [x,z,big]=pads[k],wait=s.pads[k],period=cooldown(big);
      track.setX(k,wait/period);
      const r=big?1.07:.574,y=(big?1.55:.91)+r*.126*Math.sin(2.8*t+k);
      if(wait){
        // Deduce burst age from shared simulation state. Skipped render frames
        // or two simultaneous chase views cannot advance the effect twice.
        const age=(period-wait)/26;
        if(age>=1)continue;
        for(let j=0;j<(big?12:7);j++){
          const a=k+2.399963*j,d=r*(.46+age*3.2),h=(1+.6*Math.cos(3.8*j))*age;
          put(juice,x+d*Math.cos(a),Math.max(.13,y+r*(4.3*h-3.7*age*age)),z+d*Math.sin(a),r*.174*(1.-age));
        }
        put(halos,x,y,z,r*(1.-age)*5);
        continue;
      }
      put(juice,x,y,z,r);
      put(halos,x,y,z,r*3.6);
      for(let j=0;j<(big?3:1);j++){
        const a=t*1.67+k+j*2.094,p=(k*.469+j/3+t*.75)%1;
        const d=r*(1.12+.13*p);
        put(juice,x+Math.cos(a)*d,y+r*(2.1*p-.53),z+Math.sin(a)*d,r*.174*Math.sin(Math.PI*p));
      }
    }
    track.needsUpdate=true;
    juice.instanceMatrix.needsUpdate=halos.instanceMatrix.needsUpdate=true;
  };
}
