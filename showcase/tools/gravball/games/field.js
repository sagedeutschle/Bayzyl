import * as T from 'three';

// All measurements are in world units, Y up. Walk the rim clockwise, putting the
// flat court and its transition on exactly the same set of seam vertices.
const pi=Math.PI, paint=[0xff557f,0x42f5db];
function surface(){
  const xyz=[],path=[],indices=[];
  function point(x,y,z,kind,u,v){
    xyz.push(x,y,z);path.push(kind,u,v);return xyz.length/3-1;
  }
  // A reduced pipe transitions to a vertical wall beside the goal. Taper
  // the shared edge into a fan wherever one side of that strip closes.
  function quad(a,b,c,d){
    if(b!==c)indices.push(a,b,c);
    if(a!==d)indices.push(a,c,d);
  }
  const rim=[];
  function sample(x,z,nx,nz,gate=false){
    const t=Math.min(1,Math.max(0,(Math.abs(x)-14)/6));
    const radius=gate?6*t*t*(3-2*t):6;
    rim.push({x,z,nx,nz,radius});
  }
  for(const s of [1,-1]){
    // Reserve the short segments for the taper at each post.
    for(let j=-48;j<=48;){
      sample(s*j,-80*s,0,-s,true);
      j+=(j>=-20&&j< -14)||(j>=14&&j<20)?.25:2;
    }
    for(let j=1;j<48;j++){
      const a=pi*j/96,x=s*Math.sin(a),z=-s*Math.cos(a);
      sample(48*s+16*x,-64*s+16*z,x,z);
    }
    for(let j=0;j<=64;j++)sample(64*s,s*(-64+j*2),s,0);
    for(let j=1;j<48;j++){
      const a=pi*j/96,x=s*Math.cos(a),z=s*Math.sin(a);
      sample(48*s+16*x,64*s+16*z,x,z);
    }
  }
  const center=point(0,0,0,0,0,0);
  let prev,along=0;
  const divisions=26;
  for(let j=0;j<=rim.length;j++){
    const {x,z,nx,nz,radius:R}=rim[j%rim.length];
    if(j)along+=Math.hypot(x-rim[j-1].x,z-rim[j-1].z);
    const floor=point(x-R*nx,0,z-R*nz,0,0,0);
    const segment=prev&&(R>0||rim[j-1].radius>0);
    if(prev)indices.push(center,floor,prev.floor);
    const row=[];
    if(R>0||Math.abs(x)===14){
      for(let k=0;k<=divisions;k++){
        const a=pi*.5*k/divisions,d=R*(1-Math.sin(a));
        row.push(!R&&k?row[0]:point(x-d*nx,R*(1-Math.cos(a)),z-d*nz,1,along,R*a));
      }
      row.push(R===6?row[divisions]:point(x,6,z,1,along,R*pi*.5+6-R));
      if(segment)for(let k=0;k<=divisions;k++)quad(prev.row[k],row[k],row[k+1],prev.row[k+1]);
    }
    prev={floor,row};
  }
  // Recessed detector, two side nets, roof and floor of each tunnel.
  function panel(kind,origin,u,v){
    const push=(a,b)=>point(...origin.map((t,i)=>t+a*u[i]+b*v[i]),kind,a,b);
    quad(push(0,0),push(1,0),push(1,1),push(0,1));
  }
  for(const s of [-1,1]){
    panel(2,[14*s,0,94*s],[-28*s,0,0],[0,10,0]);
    for(const d of [-1,1])panel(3,[14*d,0,s*87-7*d],[0,0,d*14],[0,10,0]);
    panel(4,[-14*s,10,80*s],[28*s,0,0],[0,0,14*s]);
    panel(5,[14*s,0,80*s],[-28*s,0,0],[0,0,14*s]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('course',new T.Float32BufferAttribute(path,3));
  g.setIndex(indices);
  // A translucent shell above the banks makes wall and ceiling contacts
  // legible. Leave a cutout over each lower portal until crossbar height.
  const shield=new T.BufferGeometry(),wall=[],index=[];

  for(let j=0;j<rim.length;j++){
    const a=rim[j],b=rim[(j+1)%rim.length],k=wall.length/3;
    const gate=Math.abs(a.z)===80&&Math.abs(a.x+b.x)<28,y=gate?10:6;
    wall.push(a.x,y,a.z,b.x,y,b.z,b.x,32,b.z,a.x,32,a.z,0,32,0);
    index.push(k,k+1,k+2,k,k+2,k+3,k+3,k+2,k+4);
  }
  shield.setAttribute('position',new T.Float32BufferAttribute(wall,3));
  shield.setIndex(index);
  return {g,shield};
}

const vertex=`
attribute vec3 course;
varying vec3 p,params;
void main(){
  p=position;params=course;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
varying vec3 p,params;
uniform float clock,hitSide,flash;
uniform vec3 core;
const vec3 mint=vec3(.043,.921,.734),pink=vec3(1.,.067,.247);
const vec3 ice=vec3(.525,.846,.979),gold=vec3(1.,.568,.164),cream=vec3(1.,.88,.619);
float band(float d,float w){
  float a=max(.002,fwidth(d)*.62);
  return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,w*2./a);
}
float wrap(float u,float spacing){return (fract(u/spacing+.5)-.5)*spacing;}
float ridges(vec2 uv){
  vec2 span=vec2(1.,1.7320508);
  vec2 a=mod(uv,span)-span*.5,b=mod(uv+span*.5,span)-span*.5;
  vec2 c=abs(dot(a,a)<dot(b,b)?a:b);
  return .5-max(c.x,dot(c,vec2(.5,.8660254)));
}
vec3 pitch(vec2 q,vec3 team){
  float r=length(q);
  vec2 edge=q-vec2(48.,64.);
  float d=10.-length(max(edge,0.))-min(max(edge.x,edge.y),0.);
  float defense=length(vec2(max(0.,q.x-11.6),80.-q.y));
  float over=1.-smoothstep(18.5,18.86,defense);
  float lane=1.-smoothstep(42.,42.4,q.x);
  vec3 col=mix(vec3(.009,.023,.056),vec3(.014,.042,.085),lane);
  float major=mod(floor(q.y/6.),2.);
  col*=.86+.14*major;
  col+=team*(.009+.012*smoothstep(18.,65.,q.y)+.047*over+.047*exp(-abs(d)*.55));
  // Fine composite weave and recessed seams fade out at grazing angles.
  float pixel=length(fwidth(p.xz));
  float fade=1.-smoothstep(.10,.6,pixel);
  float lattice=band(ridges(p.xz*1.22),.017);
  float groove=band(wrap(p.x,3.),.019)+band(wrap(p.z,6.),.019);
  col*=1.-.35*groove*fade-.16*lattice*(1.-smoothstep(.035,.14,pixel));
  float bolts=band(wrap(p.x,3.),.046)*band(wrap(p.z,6.),.046);
  col+=ice*.081*bolts*fade;
  // Soft banks of reflected light running the length of the court.
  vec3 eye=normalize(cameraPosition-p);
  float glint=pow(max(0.,1.-eye.y),3.);
  float rails=exp(-abs(q.x-48.)*.37);
  float streak=pow(max(0.,cos(q.y*1.05)),4.);
  col+=ice*(.056*rails*(.48+streak)+.014*glint);
  col+=team*(.19*exp(-abs(q.x-14.3)*.7)+.22*exp(-abs(q.x-11.)*.48))*pow(q.y/80.,6.);
  // Reflect a rough projection of the two end portals and the overhead
  // light banks. No mirror camera or second render pass is required.
  vec2 slope=eye.xz/max(.028,eye.y);
  vec2 lights=abs(p.xz-27.6*slope);
  float gleam=exp(-abs(lights.x-68.)*.084)*exp(-abs(wrap(lights.y-8.,16.))*.38)*(1.-smoothstep(54.,66.,lights.y));
  gleam+=exp(-abs(lights.y-84.)*.08)*exp(-abs(wrap(lights.x-7.,16.))*.36)*(1.-smoothstep(41.,49.,lights.x));
  col+=ice*.087*gleam;
  vec2 arch=p.xz-7.*slope;
  vec3 reflected=mix(pink,mint,step(0.,arch.y));
  float ends=exp(-abs(abs(arch.y)-80.)*.08)*exp(-abs(abs(arch.x)-14.)*.71);
  col+=reflected*.175*ends;
  float center=1.-smoothstep(13.92,14.04,r);
  col+=ice*(.57*band(r-14.05,.153)+.105*band(r-13.57,.065));
  col+=ice*(.33*band(p.z,.078)*(1.-center)+.041*center);
  float a=atan(p.z,p.x+.00001);
  float teeth=step(.49,cos(a*48.));
  col+=team*.49*teeth*band(r-14.68,.218);
  col+=gold*(.74*band(r-2.17,.066)+.11*band(r-3.56,.042));
  col+=gold*.53*band(r-12.91,.32)*step(.975,cos(a*8.));
  float box=band(defense-18.66,.14)+.28*band(defense-19.23,.059);
  col+=team*(.68*box+.51*band(defense-9.89,.079)*step(.28,cos(q.x*3.)));
  col+=cream*.59*band(q.y-56.,.145)*(1.-smoothstep(1.8,1.98,q.x));
  float hashmark=band(wrap(q.y,3.),.083);
  col+=ice*hashmark*.26*band(q.x-39.4,.57)*smoothstep(2.,3.,q.y)*step(q.y,56.);
  float noGate=smoothstep(14.5,20.3,q.x);
  col+=team*(.52*band(d-.19,.064)+.2*band(d-.64,.037))*noGate;
  col+=ice*(.19*band(q.x-42.26,.073)+.11*band(q.x-41.62,.062))*step(q.y,63.7);
  // Directional running lamps on the two outside lines.
  float arrow=abs(wrap(q.y+.91*abs(q.x-47.96),5.7));
  float rail=1.-smoothstep(1.17,1.27,abs(q.x-47.96));
  col+=team*rail*step(q.y,63.)*(.41*band(arrow,.125)+.11*band(arrow-.43,.05));
  col+=team*.28*band(q.y-79.77,.19)*step(q.x,14.);
  // Crossing indicators and home-side arcs, visible from a wall ride.
  float lateral=length(vec2(q.x-58.,q.y));
  col+=ice*(.19*band(lateral-10.2,.085)+.26*band(lateral-9.8,.145)*step(.42,cos(q.y*2.2)));
  float spoke=abs(q.x-.84*(q.y-16.5));
  col+=team*(.059*band(spoke-1.7,.115)+.108*band(spoke-2.4,.069))*smoothstep(17.,26.,q.y)*(1.-smoothstep(54.,61.,q.y));
  col+=ice*.11*band(q.y-40.,.068)*step(.43,cos(q.x*1.15));
  return col;
}
vec3 wall(vec2 q,vec3 team){
  float z=params.y,t=params.z*.833333;
  float crest=step(4.42,p.y);
  float chevron=wrap(z+abs(t-3.76)*.46,3.82);
  float vent=band(wrap(z+.48*t,.4),.085);
  float left=1.-smoothstep(.31,.56,abs(wrap(z,7.64)));
  vec3 col=vec3(.011,.032,.066)+team*(.041+.025*cos(t*1.2));
  col+=team*(.19*band(t-.89,.058)+.6*band(t-1.41,.117));
  col+=team*(.38*band(chevron,.104)+.17*band(chevron-.28,.045))*smoothstep(1.65,2.54,t)*(1.-crest);
  col+=ice*(.075*band(wrap(z,3.82),.021)+.019*vent);
  col+=team*.23*band(t-5.45,.052);
  col+=gold*(.57*band(p.y-4.77,.075)+.29*band(p.y-5.32,.032));
  col+=ice*(.041*left+.023*vent)*crest;
  col+=team*(.32*exp(-abs(p.y-5.78)*3.)+1.08*band(p.y-5.78,.094));
  col+=cream*.78*band(p.y-5.78,.067)*step(.68,cos(z*3.29));
  col+=team*.087*exp(-abs(wrap(z-clock*8.,22.))*.67)*crest;
  return col;
}
vec3 gate(vec2 q,vec3 team,float score){
  vec2 st=params.yz;
  float net=step(params.x,2.5);
  vec2 uv=mix(vec2(q.y,p.y),vec2(p.x,p.y),net);
  float mesh=band(ridges(uv*1.54),.02);
  float border=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
  float r=length(vec2(p.x,p.y-5.));
  float scan=.5+.5*cos(clock*1.64);
  vec3 col=vec3(.004,.009,.035)+team*(.045+.29*mesh+.28*exp(-22.*border));
  if(params.x>3.5){
    float runner=band(wrap(q.y+1.2*abs(p.x),1.9),.065);
    float striping=band(wrap(p.x,1.2),.026);
    col=vec3(.005,.019,.051)+team*(.032+striping*.11+runner*.28+.89*band(q.y-80.3,.081));
  }else{
    col+=team*.19*exp(-abs(st.y-scan)*15.);
    col+=team*(.28*exp(-abs(r-3.56)*3.)+.81*band(r-4.13,.115)*step(.69,cos(atan(p.y-5.,p.x+.00001)*16.)))*net;
    col+=cream*.91*band(r-3.56,.064)*net;
  }
  col+=team*(.62*exp(-abs(q.y-80.)*2.4)+score*(.52+1.29*band(r-19.*(1.-score),.83)));
  return col;
}
void main(){
  vec2 q=abs(p.xz);
  vec3 team=mix(pink,mint,smoothstep(-6.,6.,p.z));
  float score=step(.01,hitSide*p.z)*flash;
  vec3 col;
  if(params.x<.5)col=pitch(q,team);
  else if(params.x<1.5){
    col=wall(q,team);
  }
  else col=gate(q,team,score);
  col+=team*score*.52*exp(-abs(q.y-80.)*.092);
  vec3 delta=p-core;
  col+=gold*.32/(1.+dot(delta,delta)*.46);
  vec3 ray=p-cameraPosition;
  col=mix(vec3(.0097,.0222,.0823),col,exp(-.000013*dot(ray,ray)));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

// Layered portal beams sit wholly outside the 28 × 10 opening. The innermost
// strip is the scoring plane. Return rails reveal the depth of the tunnel.
function portals(scene){
  const batches=[[],[]],pose=new T.Object3D();
  // Original 18 × 7 tooling profile. Scale the stamped metal in the gate
  // frame, preserving bevels and illumination across the larger opening.
  const frame=new T.Matrix4().makeScale(14/9,10/7,14/5);
  const brass=0xe7ab58,navy=0x11203b,black=0x070d24,ivory=0xfff1c4,steel=0x667f97;
  for(const s of [-1,1]){
    const team=paint[s<0?0:1];
    function box(c,x,y,z,w,h,d,lit=false,angle=0){
      // The layered metal fascia is inset into the wall thickness.
      const front=z<48.1;
      pose.position.set(x,y,(front?(z-47.46)*.42:z-48)*s);
      pose.scale.set(w,h,front?d*.42:d);pose.rotation.z=angle;pose.updateMatrix();
      const matrix=pose.matrix.clone().premultiply(frame);
      matrix.elements[14]+=80*s;
      batches[lit?1:0].push([matrix,c]);
    }
    for(const d of [-1,1]){
      box(navy,9.501*d,4,51.12,.998,8,5.76);
      box(black,9.5*d,3.88,48.021,.97,7.76,.042);
      box(brass,9.51*d,3.93,47.966,.842,7.86,.09);
      box(navy,9.503*d,3.87,47.89,.55,7.74,.12);
      box(team,9.16*d,3.63,47.817,.293,7.26,.12,true);
      box(ivory,9.075*d,3.5,47.744,.082,7,.033,true);
      box(team,9.866*d,3.94,47.847,.068,7.88,.085,true);
      box(brass,9.5*d,.49,47.719,.97,.98,.154);
      box(navy,9.57*d,.49,47.618,.78,.82,.083);
      box(ivory,9.53*d,.75,47.562,.69,.064,.052,true);
      for(let j=0;j<3;j++)box(team,9.54*d,.222+.143*j,47.563,.55,.066,.047,true);
      for(let j=0;j<17;j++){
        const y=1.26+j*.334;
        box(j%3?steel:brass,9.547*d,y,47.805,.305,.19,.078,false,.37*d);
        if(!(j%3))box(ivory,9.552*d,y,47.733,.19,.04,.1,true,.37*d);
      }
      for(let j=0;j<5;j++){
        box(team,9.034*d,3.51,48.54+j,.055,7,.071,true);
        box(team,8.955*d,7.057,48.54+j,.09,.104,.12,true);
      }
      box(brass,9.56*d,7.42,47.806,.84,.74,.215);
      box(navy,9.56*d,7.42,47.657,.64,.58,.15);
      box(ivory,9.56*d,7.42,47.53,.328,.328,.122,true,pi/4);
    }
    box(navy,0,7.513,51.12,18.12,.971,5.76);
    box(brass,0,7.482,47.946,18.49,.841,.169);
    box(black,0,7.498,47.809,18.26,.594,.148);
    box(team,0,7.176,47.68,18.5,.336,.14,true);
    box(ivory,0,7.064,47.592,18.024,.077,.045,true);
    box(team,0,7.882,47.81,18.73,.081,.092,true);
    for(let j=-22;j<=22;j++){
      box(Math.abs(j)<3?ivory:team,j*.393,7.558,47.713,.265,.162,.081,true);
      box(steel,j*.393,7.565,47.776,.326,.31,.071);
    }
    for(let j=0;j<4;j++)box(team,0,7.018,48.77+j,17.94,.03,.067,true);
  }
  const geometry=new T.BoxGeometry(),color=new T.Color();
  for(let i=0;i<batches.length;i++){
    const m=i?new T.MeshBasicMaterial({toneMapped:false}):
      new T.MeshStandardMaterial({roughness:.34,metalness:.51});
    const beam=new T.InstancedMesh(geometry,m,batches[i].length);
    beam.name=i?'Goal sensors':'Goal arches';
    batches[i].forEach(([matrix,c],j)=>{beam.setMatrixAt(j,matrix);beam.setColorAt(j,color.set(c));});
    scene.add(beam);
  }
}
export function buildField(scene){
  const uniforms={clock:{value:0},core:{value:new T.Vector3(0,1.52,0)},hitSide:{value:0},flash:{value:0}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.FrontSide});
  const {g,shield}=surface();
  const grid=new T.Mesh(shield,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
    vertexShader:`
      varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 world;
      uniform vec3 core;
      void main(){
        float ceiling=step(31.999,world.y);
        float nearView=1.-smoothstep(8.,27.,distance(world,cameraPosition));
        float pulse=1.-smoothstep(2.,10.,distance(world,core));
        vec2 uv=mix(vec2(dot(world.xz,vec2(1.,1.)),world.y),world.xz,ceiling);
        vec2 st=vec2(uv.x+.62*uv.y,uv.x-.62*uv.y)/3.9;
        vec2 phase=abs(fract(st+.5)-.5);
        vec2 slope=max(fwidth(st),vec2(.002));
        vec2 line=1.-smoothstep(vec2(.002),vec2(.009)+slope*.63,phase);
        float hatch=max(line.x,line.y);
        float band=1.-smoothstep(.04,.14,abs(world.y-31.43));
        vec3 color=mix(vec3(1.,.39,.57),vec3(.35,1.,.92),smoothstep(-8.,8.,world.z));
        float intensity=hatch*(.012+nearView*.109+pulse*.396)+band*.29+nearView*.024;
        gl_FragColor=vec4(color,intensity);
      }
    `
  }));
  grid.name='Bank glass and pressure dome';scene.add(grid);
  const deck=new T.Mesh(g,material);deck.name='Gravball pitch and banks';scene.add(deck);
  portals(scene);
  return s=>{
    uniforms.clock.value=s.t/60;
    uniforms.core.value.set(s.ball.x,s.ball.y,s.ball.z);
    uniforms.hitSide.value=s.scored===1?1:s.scored===0?-1:0;
    uniforms.flash.value=Math.min(1,Math.max(0,s.pause/60));
  };
}
