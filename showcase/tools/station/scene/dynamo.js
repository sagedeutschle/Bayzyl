// The six bridge landings are level with the outer promenade. Build in deck coordinates.
export function buildDynamo(T,world){
  const tau=Math.PI*2, {sin,cos}=Math;
  const root=new T.Group();
  root.name='Dynamo';
  root.position.y=-4.4;
  world.add(root);
  const steel=0x19254f,navy=0x10132e,lapis=0x204180,bronze=0x944031;
  const brass=0xe98939,gold=0xffbc47,ivory=0xffec99,aqua=0x64ffff,ice=0xdcfdff,pink=0xff73c7;
  const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:.57,roughness:.31});
  const neon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const pose=new T.Object3D(),v=new T.Vector3(),shade=new T.Color();
  const cube=new T.BoxGeometry();
  const time={value:0};

  // Combine repeated fittings by pivot and finish. Tick only changes group transforms.
  function fittings(parent){
    const batches=new Map();
    function stamp(g,color,lit,x=0,y=0,z=0,angle=0,sx=1,sy=1,sz=1,tilt=0){
      const m=lit?neon:alloy;
      if(!batches.has(m))batches.set(m,{xyz:[],rgb:[],indices:[]});
      const {xyz,rgb,indices}=batches.get(m),offset=xyz.length/3;
      pose.position.set(x,y,z);
      pose.rotation.set(tilt,angle,0,'YXZ');
      pose.scale.set(sx,sy,sz);
      pose.updateMatrix();
      shade.setHex(color);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(pose.matrix);
        xyz.push(v.x,v.y,v.z);
        rgb.push(shade.r,shade.g,shade.b);
      }
      if(g.index)for(const i of g.index.array)indices.push(i+offset);
      else for(let i=0;i<g.attributes.position.count;i++)indices.push(i+offset);
    }
    const blade=(a,r,y,w,h,d,c,lit=false,lean=0)=>stamp(cube,c,lit,r*sin(a),y,r*cos(a),a,w,h,d,lean);
    const rim=(r,y,d,c,lit=false,n=64)=>stamp(new T.TorusGeometry(r,d,5,n),c,lit,0,y,0,0,1,1,1,Math.PI/2);
    const band=(lower,upper,y0,y1,c,lit=false,n=64)=>{
      stamp(new T.CylinderGeometry(upper,lower,y1-y0,n,1,true),c,lit,0,(y0+y1)*.5);
    };
    const plate=(inner,outer,y,c,lit=false,down=false)=>{
      stamp(new T.RingGeometry(inner,outer,64),c,lit,0,y,0,0,1,1,1,(down?1:-1)*Math.PI/2);
    };
    function finish(){
      for(const [material,{xyz,rgb,indices}] of batches){
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        parent.add(new T.Mesh(geometry,material));
      }
    }
    return {stamp,blade,rim,band,plate,finish};
  }

  const {stamp,blade,rim,band,plate,finish}=fittings(root);
  // Keel, luminous observation windows and segmented gold armour.
  band(.16,.5,-1.36,-1.17,gold);
  plate(0,.16,-1.36,aqua,true,true);
  band(.5,.54,-1.17,-1.09,aqua,true);
  band(.54,1.72,-1.09,-.74,navy);
  band(1.72,2.47,-.74,-.61,bronze);
  band(2.47,2.69,-.61,-.51,gold);
  band(2.69,2.72,-.51,-.44,steel);
  band(2.72,2.72,-.44,-.27,navy);
  band(2.72,2.77,-.27,-.23,ivory,true);
  band(2.77,2.8,-.23,-.13,bronze);
  band(2.8,2.8,-.13,-.045,lapis);
  band(2.8,2.76,-.045,0,gold);
  plate(1.64,2.76,0,steel);
  plate(2.68,2.73,.003,brass);
  plate(2.08,2.14,.003,brass);
  plate(1.93,1.99,.003,aqua,true);
  for(let i=0;i<60;i++){
    const a=tau*i/60, landing=i%10===5;
    blade(a,2.723,-.349,.21,.082,.016,i%5===0?pink:aqua,true);
    blade(a+.05236,2.737,-.35,.057,.26,.081,brass);
    if(i%5===0)blade(a,2.779,-.34,.36,.52,.112,steel);
    if(i%5===0)blade(a,2.842,-.32,.205,.3,.022,brass);
    if(!landing)blade(a,2.39,.006,.035,.011,i%2?.18:.31,i%2?brass:ivory);
    if(i%2===0)blade(a,1.175,-.914,.066,.062,1.31,gold,false,-.286);
  }
  // Raised basin around the generator, with narrow, lit sluices between the teeth.
  band(1.87,1.8,0,.082,bronze);
  band(1.8,1.8,.082,.184,navy);
  band(1.8,1.69,.184,.25,gold);
  plate(1.51,1.69,.25,lapis);
  rim(1.56,.248,.026,aqua,true);
  for(let i=0;i<48;i++)blade(tau*i/48,1.797,.14,.112,.111,.05,i%2?gold:aqua,i%2===0);
  // Six tapered, stepped conductors. Footings stay between the six spokes.
  const spindle=new T.CylinderGeometry(.058,.137,.75,8);
  const lens=new T.OctahedronGeometry(.12);
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    const at=(g,r,y,c,lit=false,sy=1)=>stamp(g,c,lit,sin(a)*r,y,cos(a)*r,a,1,sy);
    blade(a,2.385,.09,.72,.18,.54,bronze);
    blade(a,2.385,.21,.60,.095,.46,gold);
    blade(a,2.385,.48,.425,.506,.39,steel);
    blade(a,2.385,.73,.42,.05,.42,ivory,true);
    at(spindle,2.385,1.117,brass);
    at(lens,2.385,1.45,aqua,true,1.83);
    for(const side of [-1,1]){
      blade(a+side*.077,2.39,.596,.07,.733,.454,gold);
      blade(a+side*.078,2.35,1.075,.055,.33,.095,brass,false,-.25);
      blade(a+side*.147,2.394,.31,.08,.52,.35,brass);
      blade(a+side*.207,2.405,.135,.135,.253,.29,lapis);
      blade(a+side*.207,2.405,.267,.144,.023,.30,ivory,true);
    }
    blade(a,2.59,.49,.085,.356,.029,aqua,true);
  }
  finish();

  // Two inclined, precessing ecliptics, each carrying two moons on opposite bearings.
  function orbit(radius,inclination,period,phase,tint){
    const node=new T.Group(),tilt=new T.Group(),wheel=new T.Group();
    root.add(node);node.add(tilt);tilt.add(wheel);
    node.position.y=1.39;tilt.rotation.x=inclination;
    const {stamp,rim,blade,finish}=fittings(wheel);
    rim(radius,0,.041,gold);
    rim(radius+.044,0,.012,ivory,true);
    const moon=new T.IcosahedronGeometry(1,1);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      if(i%12)blade(a,radius,0,i%3?.034:.08,.083,i%3?.113:.17,i%3?brass:tint,i%3===0);
      else {
        const s=i?.11:.165;
        stamp(moon,i?ivory:tint,true,0,0,radius*cos(a),0,s,s,s);
        stamp(new T.TorusGeometry(s*1.35,.018,4,20),brass,false,0,0,radius*cos(a),0,1,1,1,1.22);
      }
    }
    finish();
    return t=>{node.rotation.y=phase+t*.093;wheel.rotation.y=t*tau/period+phase;};
  }
  const outer=orbit(1.83,.478,15.83,.52,pink);
  const inner=orbit(1.31,-.826,-11.72,.08,0x62fff9);

  // An animated pool feeds the prism. Spiral ripples travel inwards at different speeds.
  const pool=new T.Mesh(new T.CircleGeometry(1.55,64),new T.ShaderMaterial({
    uniforms:{time},toneMapped:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time;varying vec2 p;
      void main(){
        float r=length(p),a=atan(p.y,p.x),t=time;
        float eddy=cos(a*6.+r*8.+t*1.4)*cos(a*2.-r*9.-t*.9);
        float ring=.5+.5*cos(r*26.+2.*sin(a*3.+t)+t*2.7+eddy);
        float spark=pow(ring,6.);
        vec3 water=mix(vec3(.08,.035,.36),vec3(.03,.56,.94),ring*.54+.4+eddy*.24);
        water+=vec3(.42,.8,.96)*(spark*.8+.45*eddy*eddy+1.25*exp(-r*r*8.));
        gl_FragColor=vec4(water,1.);
      }`
  }));
  pool.rotation.x=-Math.PI/2;pool.position.y=.223;root.add(pool);

  // Alternately cut shoulders split the long crystal into kite and triangle facets.
  const stone=new T.Group(),vertices=[],colours=[];
  const facets=[0x2baaff,0x1ff8ff,0x8a70ff,0x416aff,0x9cffff,0xa995ff,0x35ffdd,0x517afa];
  function facet(a,b,c,top,side,end){
    vertices.push(...a,...b,...c);
    for(const color of [top,side,end]){
      shade.setHex(color);
      colours.push(shade.r,shade.g,shade.b);
    }
  }
  const cut=(i,r,y)=>[sin(tau*i/8)*r,y,cos(tau*i/8)*r];
  for(let i=0;i<8;i++){
    const a=cut(i,.668,.208),b=cut(i+1,.668,.208);
    const l=cut(i-.5,.59,-.287),r=cut(i+.5,.59,-.287);
    const mid=facets[i],pale=facets[(i+4)%8];
    facet(a,b,[0,1.04,0],pale,mid,ice);
    facet(b,a,r,mid,ice,pale);
    facet(a,l,r,aqua,pale,mid);
    facet(r,l,[0,-.953,0],pale,mid,i%2?0x854dff:0xcf95ff);
  }
  const prism=new T.BufferGeometry();
  prism.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  prism.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  prism.computeVertexNormals();
  stone.add(new T.Mesh(prism,neon));
  stone.add(new T.LineSegments(new T.EdgesGeometry(prism,1),new T.LineBasicMaterial({
    color:ice,toneMapped:false,transparent:true,opacity:.66
  })));
  root.add(stone);

  // Soft additive corona around the crystal and a tapering jet rising out of the pool.
  const corona=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{time},toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy*2.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=p*vec2(1.37,1.14);gl_Position=projectionMatrix*center;}`,
    fragmentShader:`uniform float time; varying vec2 p;
      void main(){
        float r=length(p);
        float beam=exp(-p.x*p.x*54.);
        float light=(.85+.12*sin(time*2.))*pow(max(0.,1.-r),1.65);
        gl_FragColor=vec4(.16,.78,1.,light+beam*.58*smoothstep(.28,.77,-p.y));
      }`
  }));
  corona.position.y=1.34;root.add(corona);
  const dust=new T.BufferGeometry(),motes=[];
  for(let i=0;i<98;i++){
    const a=i*2.39996323,r=.18+1.225*((i*79)%97)/97;
    motes.push(r*sin(a),.24+2.18*((i*29)%101)/101,r*cos(a));
  }
  dust.setAttribute('position',new T.Float32BufferAttribute(motes,3));
  const sparks=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{time},toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time; varying float intensity;
      void main(){
        float progress=fract(position.y+.14*time);
        vec3 pt=vec3(position.x,.25+progress*2.12,position.z);
        intensity=sin(progress*3.14159)*(.64+.35*sin(time*3.+position.x*57.));
        vec4 center=modelViewMatrix*vec4(pt,1.);
        gl_Position=projectionMatrix*center;
        gl_PointSize=clamp(70./max(.01,-center.z),2.,7.);
      }`,
    fragmentShader:`varying float intensity;
      void main(){vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(.63,.98,1.,intensity*max(0.,1.-dot(p,p)));}`
  }));
  root.add(sparks);
  function tick(t){
    time.value=t;
    stone.rotation.y=t*.423;stone.position.y=1.377+.064*sin(t*1.95);
    sparks.rotation.y=-t*.32;
    inner(t);outer(t);
  }
  tick(0);
  return tick;
}
