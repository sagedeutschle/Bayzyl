import {leaves,foil,ornament,cableRun,cableHeight,cablePose} from './ornament.js';

// Six fan-shaped solar arrays fold under the rails. The two bevels of each
// cell catch different light. No alpha sorting or texture upload per frame.
export function solarWings(T,world,group){
  const pi=Math.PI,coating=[],tints=[],col=new T.Color();
  const brass=0xbd7247,steel=0x1f324d,gold=0xf1ad4b,light=0x85fbff;
  const matrices=[],bulbs=[],points=[],tracks=[];
  for(let bay=0;bay<6;bay++){
    const a=(bay+.5)*pi/3,c=Math.cos(a),s=Math.sin(a);
    const transform=([x,y,z])=>[x*c-z*s,y,z*c+x*s];
    const {rod,box}=group(a);
    const tint=[0x65ddff,0x98e0ff,0xff8ebc,0x899fff,0xbc89ff,0x62fff6][bay];
    // Tie into the fixed quays, beneath the turning residential ring.
    for(const side of [-1,1]){
      rod(steel,[9.58,-.5,.68*side],[10.05,-1.48,.6*side],.136);
      rod(gold,[9.75,-1.48,.6*side],[10.91,-1.72,.6*side],.092);
      rod(brass,[9.7,-.7,.68*side],[10.05,-1.48,-.6*side],.055);
      box(steel,10.76,-1.64,.574*side,.25,.17,.23);
      box(tint,10.8,-1.68,.60*side,.245,.043,.235,true);
    }
    box(steel,10.14,-1.52,0,.96,.115,1.35,false,-.19);
    box(brass,10.77,-1.68,0,.24,.16,1.69);
    for(let j=-2;j<=2;j++){
      box(j%2?light:tint,10.62,-1.556,.232*j,.089,.104,.117,true);
      box(gold,10.59,-1.553,.232*j,.139,.14,.157);
    }
    box(light,10.91,-1.68,0,.029,.034,.56,true);
    for(const k of leaves){
      const color=bay%2?0x365cd9:0x007bc4;
      for(let j=0;j<7;j++){
        const start=j/7,end=(j+1)/7;
        for(const v of [-1,1]){
          const p=foil(k,start,v),q=foil(k,end,v);
          rod(v===1?gold:brass,p,q,.028);
          const corners=[foil(k,start+.003,.06*v),foil(k,end-.003,.06*v),
            foil(k,end-.003,.94*v),foil(k,start+.003,.94*v)];
          col.set(color).lerp(new T.Color(tint),.22*(v===-1)+.074*((k+j+3)%3));
          for(const index of [0,1,2,0,2,3]){
            coating.push(...transform(corners[index]));
            const f=index===0||index===1?1:.39;
            tints.push(col.r*f,col.g*f,col.b*f);
          }
        }
        rod(j%3?steel:gold,foil(k,end,-1),foil(k,end,1),.026);
      }
      rod(brass,foil(k,0,0),foil(k,1,0),.027);
      const tip=foil(k,1,0);
      box(gold,...tip,.117,.079,.132);
      const pin=transform(tip);
      points.push(...pin);
      bulbs.push(tint);
      tracks.push(bay*.61+k*.38);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(coating,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const glass=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}));
  glass.name='Photovoltaic glass';world.add(glass);
  const beacon=new T.InstancedMesh(new T.OctahedronGeometry(.068),new T.MeshBasicMaterial({toneMapped:false}),bulbs.length);
  const matrix=new T.Matrix4();
  bulbs.forEach((tint,i)=>{
    matrices.push(new T.Vector3().fromArray(points,i*3));
    beacon.setColorAt(i,col.set(tint));
  });
  beacon.frustumCulled=false;world.add(beacon);
  return t=>{
    for(let i=0;i<tracks.length;i++){
      const w=.56+.44*Math.cos(1.55*t+tracks[i]);
      matrix.makeScale(1.64,.8+w,.65+w*.82).setPosition(matrices[i]);
      beacon.setMatrixAt(i,matrix);
    }
    beacon.instanceMatrix.needsUpdate=true;
  };
}

// The hanging tramway skirts the outside of the lower deck. The only
// connections to the district lifts are the small cantilevered landings.
export function buildAerials(T,world){
  const {group,finish}=ornament(T,world),moving=[];
  const {x,end,track}=cableRun;
  const gold=0xdda046,brass=0x9e4630,hull=0x172346,blue=0x305574,pearl=0xffefb3;
  const colors=[0x5dffcf,0x4bdfff,0xffb95d,0xff7294,0x99ccff,0xddadff];
  for(let i=0;i<6;i++){
    const angle=(i+.5)*Math.PI/3;
    const {box,rod}=group(angle,x);
    for(const side of [-1,1]){
      const tint=colors[(i+(side===1?1:0))%6];
      const z=side*end;
      // The corner struts rest on the district's round landing platform.
      box(hull,0,-4.39,z,.997,.18,1.13);
      box(gold,0,-4.285,z,.963,.046,1.08);
      box(tint,0,-4.41,z,1,.066,.85,true);
      box(blue,0,-3.76,z,.178,1.14,.158);
      box(tint,0,-3.75,z,.19,.871,.056,true);
      box(brass,0,-3.113,z,.335,.178,.306);
      box(hull,0,-2.893,z,.24,.456,.205);
      box(gold,0,-2.656,z,.955,.147,.189);
      box(tint,0,-2.548,z,.724,.049,.112,true);
      box(gold,0,-2.473,z,.194,.154,.207);
      box(pearl,0,-2.334,z,.099,.143,.111,true);
      for(const d of [-1,1]){
        rod(brass,[.38*d,-4.59,z+.263*side],[.38*d,-4.42,z-.452*side],.075);
        rod(gold,[0,-3.25,z],[.416*d,-2.692,z],.063);
        rod(gold,[0,-2.44,z],[.39*d,-2.647,z],.044);
        box(blue,.357*d,-4.236,z,.142,.054,.785);
        box(pearl,.366*d,-4.181,z-.265*side,.082,.08,.094,true);
      }
      for(let j=0;j<14;j++){
        const a=(j/7-1)*end,b=a+end/7;
        rod(gold,[side*track,cableHeight(a),a],[side*track,cableHeight(b),b],.039);
        if(j%2)box(tint,side*track,cableHeight(a)+.027,a,.055,.041,.092,true);
      }
      const car=group(angle,x,0,0,true);
      car.box(hull,0,.015,0,.144,.106,.213);
      car.box(gold,0,-.127,0,.076,.242,.062);
      car.box(gold,0,-.222,0,.385,.053,.438);
      car.box(hull,0,-.383,0,.35,.285,.399);
      car.box(tint,0,-.325,0,.362,.126,.407,true);
      car.box(blue,0,-.531,0,.314,.068,.355);
      car.box(pearl,0,-.575,0,.132,.041,.255,true);
      for(const d of [-1,1])car.box(brass,0,-.334,d*.117,.368,.172,.032);
      moving.push({car,i,side});
    }
  }
  const commit=finish();
  return t=>{
    for(const {car,i,side} of moving){
      car.pivot.position.fromArray(cablePose(t,i,side));
      car.base.updateMatrixWorld();
    }
    commit();
  };
}
