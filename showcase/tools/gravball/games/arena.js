import * as T from 'three';

// Celestial coordinates are world directions, independent of the chase camera.
// The colour ramps are in display space. The atmosphere and the ring shadows
// use the same intersection with the sunlit sphere.
function sky(parent){
  const mesh=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,toneMapped:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      float hash(vec3 v){
        v=fract(v*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yxz+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec3 p){
        vec3 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
        return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
          mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
      }
      vec3 world(vec3 rgb,vec3 d,vec3 c,float r,vec3 axis,vec3 sun,vec3 deep,vec3 high){
        float f=dot(d,c);
        if(f<.58)return rgb;
        vec3 closest=d*f-c;
        float ratio=length(closest)/r;
        float limb=1.-ratio*ratio;
        float depth=f-r*sqrt(max(0.,limb));
        // The ring intersects the equatorial plane before or behind the limb.
        float t=dot(c,axis)/dot(d,axis);
        vec3 ring=d*t-c;
        float k=length(ring)/r;
        float shadow=step(0.,-dot(ring,sun))*(1.-smoothstep(.9,1.,length(cross(ring,sun))/r));
        if(ratio<1.7){
          rgb+=high*.26*exp(-6.*abs(1.-ratio));
          rgb+=vec3(.24,.43,.59)*.8*exp(-52.*abs(1.-ratio));
        }
        if(limb>=0.){
          vec3 n=normalize(d*depth-c);
          float illumination=dot(n,sun);
          float latitude=dot(n,axis);
          vec3 p=n*4.2;
          float swirl=noise(p*1.9)+.49*noise(p*4.6)+.15*noise(p*14.5);
          float angle=(latitude+.064*swirl)*53.;
          float band=.44+.21*sin(angle)+.085*sin(angle*3.1)+.13*cos(angle*1.72)+.07*sin(angle*6.);
          vec3 gas=mix(deep,high,band)+.15*swirl;
          gas+=vec3(.24,.21,.15)*smoothstep(.67,.85,band);
          vec3 night=vec3(.033,.069,.168)+deep*.17;
          float lit=smoothstep(-.16,.88,illumination);
          float haze=pow(max(0.,1.+dot(n,d)),3.);
          vec3 planet=mix(night+band*.041,gas,lit)+haze*vec3(.44,.77,1.);
          rgb=mix(planet,rgb,1.-smoothstep(0.,.026,limb));
        }
        if(t>0.&&k>1.19&&k<1.92&&(t<depth||limb<0.)){
          float bands=.64+.12*sin(63.*k)+.08*cos(184.*k)+.05*sin(548.*k);
          float density=smoothstep(1.19,1.41,k)*(1.-smoothstep(1.73,1.92,k));
          density*=1.-.95*(1.-smoothstep(.008,.022,abs(k-1.717)));
          density*=1.-.62*(1.-smoothstep(.004,.01,abs(k-1.493)));
          rgb=mix(rgb,mix(high,vec3(.97,.81,.64),.53)*(1.-.82*shadow),density*bands);
        }
        return rgb;
      }
      void main(){
        vec3 d=normalize(ray);
        float n=noise(d*4.)+.45*noise(d*11.)+.29*noise(d*23.)+.18*noise(d*54.);
        float arc=abs(dot(d,normalize(vec3(.23,.87,.21)))-.49+n*.117);
        vec3 rgb=mix(vec3(.031,.045,.112),vec3(.11,.22,.35),exp(-4.1*abs(d.y)));
        rgb+=mix(vec3(.179,.091,.275),vec3(.02,.20,.29),.5+.5*d.x)*exp(-6.8*arc)*pow(n,2.);
        // Sparse stars in a cubic shell, before the planets occlude them.
        for(int k=0;k<2;k++){
          vec3 p=d*(k==0?132.:292.);
          vec3 cell=floor(p);
          float m=hash(cell);
          float dist=length(fract(p)-.5);
          float sparkle=(1.-smoothstep(.024,k==0?.168:.296,dist))*step(.912,m);
          rgb+=sparkle*mix(vec3(.273,.537,.87),vec3(.962,.901,.799),hash(cell+1.));
        }
        rgb=world(rgb,d,normalize(vec3(.318,.439,-1.)),.215,normalize(vec3(-.259,.88,.682)),
          normalize(vec3(-.8,.27,.58)),vec3(.117,.188,.557),vec3(.17,.816,1.));
        rgb=world(rgb,d,normalize(vec3(-.482,.415,1.)),.151,normalize(vec3(.375,.887,-.16)),
          normalize(vec3(.72,.29,-.49)),vec3(.50,.185,.27),vec3(1.,.683,.364));
        gl_FragColor=vec4(rgb,1.);
      }
    `
  }));
  mesh.renderOrder=-10;mesh.frustumCulled=false;mesh.name='Planetary sky';parent.add(mesh);
}
const tau=Math.PI*2;
const petrol=0x112644,ink=0x080f23,blue=0x304970,steel=0x506787;
const bronze=0x774537,brass=0xc47836,gold=0xffbb56,ivory=0xffedc2,ice=0xbbf6ff;
const mint=0x42f5db,coral=0xff557f;
const tint=z=>z>0?mint:coral;

// All world geometry shares three static finishes. Split at the material
// boundaries, rather than making a draw call for each rib or spectator.
function panels(parent,name,material){
  const position=[],rgb=[],indices=[],c=new T.Color();
  function polygon(color,...pts){
    const i=position.length/3;
    c.set(color);
    for(const point of pts){
      position.push(...point);rgb.push(c.r,c.g,c.b);
    }
    for(let k=2;k<pts.length;k++)indices.push(i,i+k-1,i+k);
  }
  function install(){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);
    if(material.isMeshStandardMaterial)geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.name=name;parent.add(mesh);
    position.length=rgb.length=indices.length=0;
    return mesh;
  }
  return {polygon,install};
}

// Tangent, wall depth and height follow a rounded sector continuously.
function outline(){
  const spans=[];
  // The first rail meets the glass exactly at the sixth unit. Put seats
  // farther back than the portal walls even at the deepest point.
  const height=y=>6+(y-5)*1.56;
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      spans.push({len:32.4,team:tint(sign),pos:(u,y,d)=>
        [side*(15.6+32.4*u),height(y),sign*(80+1.36*d)]});
      spans.push({corner:true,team:tint(sign),pos:(u,y,d)=>{
        const angle=u*Math.PI/2;
        return [side*(48+Math.sin(angle)*(16+1.36*d)),height(y),sign*(64+Math.cos(angle)*(16+1.36*d))];
      }});
      spans.push({len:64,team:tint(sign),pos:(u,y,d)=>[side*(64+1.36*d),height(y),64*sign*u]});
    }
    spans.push({len:31.2,team:tint(sign),goal:true,pos:(u,y,d)=>
      [31.2*u-15.6,height(y)+5.48,sign*(95.6+1.36*d)]});
  }
  return spans;
}

export function buildArena(scene){
  let seed=76563;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  if(scene.fog?.isFogExp2)scene.fog.density=.0036;
  const shell=new T.Group();shell.name='Stadium';scene.add(shell);sky(shell);
  const metal=panels(shell,'Champagne frame',new T.MeshStandardMaterial({
    vertexColors:true,metalness:.43,roughness:.352,side:T.DoubleSide}));
  const enamel=panels(shell,'Tiered seating',new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  const signs=panels(shell,'Fascia and lamps',new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  // Each fan carries one phase. Their feet stay fixed as the wave travels
  // around the bowl, and the hand lights move with the same vertex function.
  const uniforms={sec:{value:0},cheer:{value:0}};
  const crowdMotion=`
    uniform float sec,cheer;
    attribute vec2 motion;
    float sway(){
      float chant=sin(motion.x+sec*4.16);
      float ripple=.5+.5*sin(atan(position.z,position.x)*5.-sec*4.14);
      return motion.y*(.047*chant+(.099+.315*cheer)*ripple*ripple*ripple);
    }`;
  const motion=[];
  const people=panels(shell,'Spectators',new T.ShaderMaterial({
    uniforms,vertexColors:true,side:T.DoubleSide,toneMapped:false,
    vertexShader: crowdMotion+`
      varying vec3 shade;
      void main(){
        float lift=sway();
        vec3 p=position;
        p.y+=lift;
        shade=color*(.91+.91*lift);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main(){
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`
  }));
  const base=metal.polygon,paint=enamel.polygon,lit=signs.polygon;
  const speaker=[],emissions=[],wave=[];
  const box=new T.BoxGeometry(),batches=[[],[]],pose=new T.Object3D();
  function block(x,y,z,w,h,d,c,lit=false,a=0,pitch=0,roll=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(pitch,a,roll,'YXZ');pose.updateMatrix();
    batches[lit?1:0].push([pose.matrix.clone(),c]);
  }
  const aim=new T.Vector3(),up=new T.Vector3(0,1,0);
  function beam(a,b,r,col,light=false){
    aim.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    pose.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    pose.scale.set(r,aim.length()+r*.064,r);pose.quaternion.setFromUnitVectors(up,aim.normalize());
    pose.updateMatrix();batches[light?1:0].push([pose.matrix.clone(),col]);
  }
  function glow(p,c,size,strength){emissions.push({p,c,size,strength});}
  const dark=new T.Color();
  function fan(center,head,side,inward,team,cheer){
    const [x,y,z]=center;
    const cloth=random(),bright=cloth<.139,skin=random(),phase=skin*tau;
    const jacket=bright?team:cloth<.265?0x4383b2:cloth<.56?0x203858:cloth<.865?0x101937:0x8c78b6;
    const helmet=skin<.3?0x7b5871:skin<.51?0x638bb4:skin<.88?0x34406b:0xd9b191;
    const [dx,dz]=side,[nx,nz]=inward;
    const pt=(u,v,d)=>[x+u*dx+nx*d,y+v*1.46,z+u*dz+nz*d];
    function facet(c,...points){
      people.polygon(c,...points);
      for(const p of points)motion.push(phase,Math.min(1.2,Math.max(0,(p[1]-y)*1.46)));
    }
    // Sloped shoulders and faceted helmets prevent edge-on spectators
    // vanishing on the sight line down the length of the touchline.
    const l=pt(-.60,-.052,.57),r=pt(.60,-.052,.57);
    const a=pt(-.928,.369,.526),b=pt(.928,.369,.526);
    const c=pt(-.755,.424,-.689),d=pt(.755,.424,-.689);
    facet(jacket,l,r,b,a);
    facet(dark.set(jacket).multiplyScalar(.51),a,c,l);
    facet(dark.set(jacket).multiplyScalar(.63),b,r,d);
    facet(dark.set(jacket).multiplyScalar(1.26),a,b,d,c);
    const h=(head[1]-y)/1.46-.018;
    const left=pt(-.509,h,.095),right=pt(.509,h,.095);
    const crown=pt(0,h+.18,-.055),chin=pt(0,.383,.138),front=pt(0,h,.819);
    const back=pt(0,h,-.726);
    facet(helmet,left,front,crown);
    facet(dark.set(helmet).multiplyScalar(.81),front,right,crown);
    facet(dark.set(helmet).multiplyScalar(.53),left,chin,front);
    facet(dark.set(helmet).multiplyScalar(.45),right,front,chin);
    facet(dark.set(helmet).multiplyScalar(.62),right,back,crown);
    facet(dark.set(helmet).multiplyScalar(.69),left,crown,back);
    facet(0x192a51,pt(-.434,h-.024,.428),pt(.434,h-.024,.428),
      pt(.405,h+.041,.428),pt(-.405,h+.041,.428));
    if(bright||cheer){
      const k=cheer?1.55:1.19;
      facet(team,b,pt(.52,.366,.59),pt(k-.26,.781,.37),pt(k,.781,.37));
      if(cheer)speaker.push({p:pt(k,.811,.37),team,phase});
    }
  }
  function terraces({len,pos:P,corner,team,goal}){
    const cuts=corner?13:Math.round(len/3.08),w=1/cuts;
    function face(fn,c,a,b,y,h,d,e=d){
      fn(c,P(a,y,d),P(b,y,d),P(b,h,e),P(a,h,e));
    }
    for(let i=0;i<cuts;i++){
      const a=i*w,b=(i+1)*w;
      // Inner pressure rail, service passage and the two spectator decks.
      face(base,blue,a,b,5,5.095,0,1.13);
      face(lit,team,a,b,5.1,5.174,.074,.49);
      face(paint,ink,a,b,5.086,5.91,1.07);
      face(base,brass,a,b,5.91,6.053,1.074,1.257);
      face(lit,ivory,a,b,5.785,5.839,1.027);
      face(lit,i%5?team:ivory,a+.085*w,b-.085*w,5.284,5.486,1.018);
      face(paint,ink,a,b,6,8.92,1.237,5.404);
      face(base,steel,a,b,8.92,9.07,5.404,5.27);
      face(paint,blackBlue,a,b,9.07,10,5.27);
      face(lit,team,a,b,9.093,9.201,5.204);
      face(base,brass,a,b,10,10.23,5.27,5.7);
      face(paint,ink,a,b,10.23,13.429,5.7,10.066);
      face(base,blue,a,b,13.429,14,10.066,10.07);
      face(lit,team,a,b,13.81,13.952,10.039);
      // Mirrored inward arrows guide players to the far goal.
      const direction=i%2;
      for(let k=0;k<2;k++){
        const u=a+w*(.09+k*.399);
        const point=(f,y)=>P(direction?u+f*w:b-(u-a)-f*w,y,5.229);
        lit(i%4>1?team:steel,point(0,9.32),point(.13,9.32),point(.278,9.606),point(.141,9.606));
        lit(i%4>1?team:steel,point(.141,9.606),point(.278,9.606),point(.13,9.89),point(0,9.89));
      }
      for(const row of [0,1]){
        for(let j=0;j<4;j++){
          const d=(row?5.895:1.423)+j*1.026,y=(row?10.242:6.04)+j*.796;
          face(paint,(i+j)%3?0x1a2a47:0x273858,a,b,y,y+.177,d);
          face(paint,0x0c1934,a,b,y+.177,y+.234,d,d+.846);
        }
      }
    }
    for(let row=0;row<8;row++){
      const upper=row>=4,j=row%4;
      const d=(upper?5.895:1.423)+j*1.026,y=(upper?10.242:6.04)+j*.796;
      const width=corner?(16+1.36*d)*Math.PI/2:len;
      const count=Math.floor(width/1.077);
      for(let i=0;i<count;i++){
        const u=(i+.48+random()*.189)/count;
        if((i%13)===0||random()>.952)continue;
        const center=P(u,y+.165,d+.185),head=P(u,y+.721+random()*.091,d+.177);
        const end=P(u+.428/width,y+.165,d+.185);
        const front=P(u,y+.165,d-.027);
        fan(center,head,[end[0]-center[0],end[2]-center[2]],
          [front[0]-center[0],front[2]-center[2]],team,random()<.154);
      }
    }
    const bays=corner?3:goal?2:len>40?4:2;
    for(let i=0;i<bays;i++){
      const u=(i+.5)/bays,a=i/bays,b=(i+1)/bays;
      const width=corner?34:len;
      const frame=(x,y,d)=>P(u+x*1.56/width,y,d);
      // Flying buttresses and the raised cantilever leave a clear opening
      // beyond the seats. The top ring does not cover the field of play.
      beam(P(a,9.944,10.41),P(a,21.519,11.747),.569,steel);
      beam(P(a,13.761,9.881),P(a,21.468,11.326),.175,brass);
      beam(P(a,15.572,10.84),P(a,19.306,4.15),.277,brass);
      beam(P(a,19.272,4.21),P(a,21.601,11.31),.334,blue);
      beam(P(a,21.47,11.364),P(b,21.47,11.364),.479,brass);
      beam(P(a,21.753,11.348),P(b,21.753,11.348),.082,team,true);
      beam(P(a,19.295,4.12),P(b,19.295,4.12),.246,navy);
      beam(P(a,19.075,4.087),P(b,19.075,4.087),.109,team,true);
      beam(P(a,19.317,4.152),P(b,21.449,11.37),.142,steel);
      beam(P(a,21.449,11.37),P(b,19.317,4.152),.142,steel);
      for(const sign of [-1,1]){
        beam(frame(sign*2.681,19.494,4.653),frame(sign*2.681,18.388,3.83),.142,brass);
      }
      // Shuttered banks of cool floodlights. A single additive pass supplies
      // the lens scatter for all lights in the stadium.
      beam(frame(-2.857,18.624,4.127),frame(2.857,18.624,4.127),1.072,petrol);
      beam(frame(-2.895,19.186,3.69),frame(2.895,19.186,3.69),.117,gold);
      for(let j=-3;j<=3;j++){
        const l=frame(j*.777-.308,18.584,3.528),r=frame(j*.777+.308,18.584,3.528);
        beam(l,r,.572,j%2?ice:0xf8ffff,true);
      }
      glow(frame(0,18.42,3.03),0xa9d6ff,16.5,.28);
      for(const j of [-2,0,2])glow(frame(j,18.33,3.045),0xe8faff,5.6,.51);
      const center=P(u,9.604,5.136);
      wave.push({p:center,team,phase:Math.atan2(center[0],center[2])});
    }
  }
  const navy=0x142643,blackBlue=0x050d1c;
  for(const span of outline())terraces(span);
  // Acoustic walls finish the sides of the recessed goal grandstands.
  for(const z of [-1,1])for(const x of [-1,1]){
    const p=(h,r)=>[x*15.595,h,z*r];
    base(blue,p(6.02,80.01),p(11.49,95.68),p(25.54,109.32),p(19.55,93.7));
    base(petrol,p(11.49,95.68),p(11.51,97.07),p(25.54,109.32));
    beam(p(6.105,80.14),p(19.58,93.72),.229,brass);
    beam(p(11.53,95.69),p(25.5,109.32),.196,gold);
    beam(p(11.59,95.63),p(8.26,86.1),.207,tint(z),true);
  }
  // Skyline beyond the pressure dome. Tiered towers recede into the same
  // atmosphere as the bowl. Maintain broad, unobstructed planetary sightlines.
  for(let i=0;i<66;i++){
    const a=tau*(i+random()*.835)/66,sn=Math.sin(a),cs=Math.cos(a);
    const radius=132+random()*67,w=4.68+random()*6.84;
    const distant=(r,y,x,width,height,depth,c,lit=false)=>block(
      r*sn+x*cs,y,r*cs-x*sn,width,height,depth,c,lit,a);
    const h=(.167+random()*.133)*radius;
    distant(radius,h*.5,0,w,h,w,navy);
    distant(radius,h+.346,0,w*.79,1.528,w*.77,blue);
    distant(radius,h+1.123,0,w*.706,.237,w*.65,i%3?0x86bcee:0xffb573,true);
    for(let j=0;j<5;j++)distant(radius-w*.51,h-1.811-j*1.924,0,w*.81,.34,.08,j%2?0x355393:0x366084,true);
    if(i%3===0){
      distant(radius,h+3.813,0,.223,6.297,.24,steel);
      distant(radius,h+7.08,0,.443,.494,.441,0xff7253,true);
    }
  }
  // Two flanking pylons carry the light bridge behind each goal.
  for(const z of [-1,1]){
    for(const sign of [-1,1]){
      const team=tint(z),x=sign*18.88;
      block(x,19.35,z*99.62,3.53,19.42,3.7,petrol);
      block(x,29.42,z*99.62,4.24,.55,4.19,gold);
      block(x,31.09,z*99.62,2.73,2.97,2.97,blue);
      block(x,32.86,z*99.62,1.06,.984,1.39,team,true);
      for(let i=-1;i<=1;i++){
        block(x+i*.99,22.31,z*97.644,.35,11.78,.163,i?brass:team,!i);
      }
      beam([x,28.05,z*98.25],[x*.656,33.72,z*100.88],.264,brass);
      glow([x,32.91,z*99.62],team,8.88,.537);
    }
  }
  const teamPulse=[];
  function fixture(mesh,name){mesh.name=name;shell.add(mesh);return mesh;}
  const lamp=new T.MeshBasicMaterial({toneMapped:false});
  const steelwork=new T.MeshStandardMaterial({roughness:.32,metalness:.55});
  const c=new T.Color();
  for(let i=0;i<2;i++){
    const batch=batches[i],mesh=new T.InstancedMesh(box,i?lamp:steelwork,batch.length);
    batch.forEach(([matrix,value],j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,c.set(value));});
    fixture(mesh,i?'Floodlights':'Stadium trusses');
  }
  metal.install();enamel.install();signs.install();
  people.install().geometry.setAttribute('motion',new T.Float32BufferAttribute(motion,2));
  for(const spec of wave){
    glow(spec.p,spec.team,9.6,.257);
    teamPulse.push({i:emissions.length-1,phase:spec.phase});
  }
  const bloom=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      varying vec2 q;
      varying vec3 tint;
      void main(){
        q=2.*position.xy;
        tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*instanceMatrix[0][0];
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 q;
      varying vec3 tint;
      void main(){
        float f=max(0.,1.-length(q));
        gl_FragColor=vec4(tint,f*f*f);
      }`
  });
  const glass=fixture(new T.InstancedMesh(new T.PlaneGeometry(),bloom,emissions.length),'Lamp spill');
  const model=new T.Matrix4();
  for(let j=0;j<emissions.length;j++){
    const {p,c:color,size,strength}=emissions[j];
    glass.setMatrixAt(j,model.makeScale(size,size,size).setPosition(...p));
    glass.setColorAt(j,c.set(color).convertLinearToSRGB().multiplyScalar(strength));
  }
  glass.instanceColor.setUsage(T.DynamicDrawUsage);
  const points=[],colors=[],phase=[];
  for(const {p,team,phase:offset} of speaker){
    points.push(...p);phase.push(offset,1.184);
    c.set(random()<.35?ivory:team).convertLinearToSRGB();colors.push(...c.toArray());
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setAttribute('motion',new T.Float32BufferAttribute(phase,2));
  const chant=new T.ShaderMaterial({
    uniforms,vertexColors:true,depthWrite:false,transparent:true,toneMapped:false,
    vertexShader:crowdMotion+`
      varying vec3 shade;
      void main(){
        float wave=sin(motion.x+sec*4.16);
        vec3 p=position;
        p.y+=sway();
        vec4 mv=modelViewMatrix*vec4(p,1.);
        shade=color*(.58+.38*wave+.515*cheer);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((134.+83.*cheer)/-mv.z,1.,8.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main(){
        float a=1.-smoothstep(.22,.51,length(gl_PointCoord-.5));
        gl_FragColor=vec4(shade,a);
      }`
  });
  fixture(new T.Points(geom,chant),'Crowd beacons');
  const win=[new T.Color(mint).convertLinearToSRGB(),new T.Color(coral).convertLinearToSRGB()];
  return function update(s){
    const t=s.t/60,cheer=s.pause>0&&s.scored>=0?Math.min(1,s.pause/51):0;
    uniforms.sec.value=t;uniforms.cheer.value=cheer;
    for(const {i,phase} of teamPulse){
      const f=.5+.5*Math.sin(t*2.74+phase*4);
      c.set(emissions[i].c).convertLinearToSRGB();
      if(cheer)c.lerp(win[s.scored],cheer);
      glass.setColorAt(i,c.multiplyScalar(.087+.28*f*f+cheer*.683));
    }
    glass.instanceColor.needsUpdate=true;
  };
}
