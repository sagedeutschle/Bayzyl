// Rooflights and air handlers share a pair of batches across the whole hull.
// Local X runs along the deck. Local Z points away from the station centre.
export function buildArcade(T,group,plots){
  const pi=Math.PI,tau=pi*2,navy=0x142240,ink=0x08152e,steel=0x385371;
  const copper=0xbb643e,bronze=0x884329,gold=0xf4b56a,cream=0xffdc93;
  const pool=0x0d627c,glint=0x69e2ed;
  const paint={points:[],colors:[]},light={points:[],colors:[]};
  const color=new T.Color(),axis=new T.Vector3(),edge=new T.Vector3();
  const unit=new T.BoxGeometry();
  let c,s;
  function put(batch,v){
    const x=v[0],z=v[2]+12.86;
    batch.points.push(x*c+z*s,v[1],z*c-x*s);
    batch.colors.push(color.r,color.g,color.b);
  }
  function face(tint,lit,a,b,d,e,power=1){
    const batch=lit?light:paint;
    color.set(tint).multiplyScalar(power);
    put(batch,a);put(batch,b);put(batch,d);
    if(e){put(batch,a);put(batch,d);put(batch,e);}
  }
  function box(x,y,z,w,h,d,tint,lit=false,turn=0,pitch=0){
    const verts=[];
    const rotation=new T.Euler(pitch,turn,0,'YXZ');
    for(let i=0;i<unit.attributes.position.count;i++){
      edge.fromBufferAttribute(unit.attributes.position,i);
      axis.set(edge.x*w,edge.y*h,edge.z*d).applyEuler(rotation);
      verts.push([x+axis.x,y+axis.y,z+axis.z]);
    }
    const ix=unit.index.array;
    for(let i=0;i<ix.length;i+=3)face(tint,lit,verts[ix[i]],verts[ix[i+1]],verts[ix[i+2]]);
  }
  function sill(y,width,depth,bevel){
    return [[width,depth-bevel],[width-bevel,depth],[-width+bevel,depth],[-width,depth-bevel],
      [-width,-depth+bevel],[-width+bevel,-depth],[width-bevel,-depth],[width,-depth+bevel]]
      .map(([x,z])=>[x,y,z]);
  }
  function curb(){
    const foot=sill(-.26,1.516,.851,.24),trim=sill(-.125,1.446,.77,.19);
    const lip=sill(-.056,1.446,.77,.19),seat=sill(-.034,1.352,.687,.15);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      face(i%2?steel:bronze,false,foot[j],foot[i],trim[i],trim[j]);
      face(copper,false,trim[j],trim[i],lip[i],lip[j]);
      face(gold,false,lip[j],lip[i],seat[i],seat[j]);
      face(ink,false,seat[j],seat[i],[0,-.034,0]);
    }
    for(const dir of [-1,1]){
      box(0,-.14,.781*dir,1.494,.044,.051,cream,true);
      for(const side of [-1,1])box(1.058*side,-.103,.775*dir,.201,.134,.069,steel);
    }
  }
  // Short barrel vaults over the promenade. The outer ribs close both ends.
  function vault(){
    const glass=[0x12314b,0x16516c,0x1a8198,0x74e1f2,0x2a88ac,0x16628b,
      0x16628b,0x2a88ac,0x74e1f2,0x1a8198,0x16516c,0x12314b];
    function section(x,offset){
      return Array.from({length:12},(_,j)=>{
        const a=(j/11-.5)*pi;
        return [x,-.04+(.485+offset)*Math.cos(a),(.626+offset)*Math.sin(a)];
      });
    }
    function strip(left,right,tint,lit){
      for(let j=0;j<11;j++){
        if(tint!==null)face(tint,lit,left[j],left[j+1],right[j+1],right[j]);
        else{
          // A soft reflection crosses the curved panes between brass ribs.
          color.set(glass[j]);put(light,left[j]);
          color.set(glass[j+1]);put(light,left[j+1]);put(light,right[j+1]);
          color.set(glass[j]);put(light,left[j]);
          color.set(glass[j+1]);put(light,right[j+1]);
          color.set(glass[j]);put(light,right[j]);
        }
      }
    }
    for(let i=-2;i<=2;i++){
      const x=i*.622,w=i%2?.036:.057;
      const a=section(x-w,0),b=section(x+w,0),l=section(x-w,.051),r=section(x+w,.051);
      if(i<2)strip(b,section(x+.622-(i%2?.057:.036),0),null,true);
      strip(a,l,bronze,false);strip(l,r,i%2?copper:gold,false);strip(r,b,bronze,false);
      if(Math.abs(i)===2){
        const end=i<0?a:b;
        for(let j=0;j<11;j++)face(i<0?pool:navy,false,end[i<0?j+1:j],end[i<0?j:j+1],[end[0][0],-.04,0]);
      }
    }
    box(0,.457,0,2.624,.066,.124,copper);
    for(const dir of [-1,1]){
      box(0,-.004,.632*dir,2.593,.1,.083,copper);
      box(0,.037,.649*dir,2.372,.036,.075,glint,true);
    }
  }
  // Revolved profiles for both the recessed astrodomes and the ventilation ducts.
  function profile(x,z,rows,steps){
    let last;
    for(const [r,y,tint,lit=false] of rows){
      const loop=Array.from({length:steps},(_,j)=>[x+r*Math.sin(tau*j/steps),y,z+r*Math.cos(tau*j/steps)]);
      if(last)for(let j=0;j<steps;j++){
        const k=(j+1)%steps;
        const power=lit&&y>.25 ? .87+.26*Math.cos(tau*j/steps+.92) : 1;
        face(tint,lit,last[j],last[k],loop[k],r?loop[j]:null,power);
      }
      last=loop;
    }
  }
  function dome(){
    profile(0,0,[[.697,-.049],[.656,.088,steel],[.648,.13,cream,true],[.568,.165,gold],
      [.489,.133,ink],[.424,.283,0x146981,true],[.311,.386,0x238ca8,true],
      [.179,.438,0x58bfc9,true],[0,.459,glint,true]],22);
    for(const dir of [-1,1]){
      const x=.972*dir;
      box(x,.039,0,.499,.16,1.092,steel);
      box(x,.121,0,.391,.055,.937,ink);
      for(let i=-2;i<=2;i++)box(x,.172,.168*i,.446,.059,.105,copper,false,0,-.32);
      box(x,.136,.51,.327,.05,.092,glint,true);
    }
  }
  function fans(){
    for(const dir of [-1,1]){
      const x=.692*dir;
      profile(x,0,[[.615,-.052],[.583,.137,navy],[.56,.194,copper],
        [.482,.197,gold],[.451,.119,steel],[.437,.085,glint,true],[0,.081,ink]],18);
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        box(x+.268*Math.sin(a),.125,.268*Math.cos(a),.115,.046,.309,steel,false,a+.42);
      }
      profile(x,0,[[.143,.077],[.132,.187,bronze],[0,.19,cream,true]],10);
    }
    box(0,.096,0,.115,.269,1.222,bronze);
    box(0,.236,0,.061,.018,.803,cream,true);
  }
  // Put a rooflight over the front gate. Keep service work away from that axis.
  const roofs=[vault,dome,fans,vault,dome,vault,vault,dome,vault,fans,dome];
  for(const [index,p] of plots.entries()){
    const angle=p.angle+pi/plots.length;
    c=Math.cos(angle);s=Math.sin(angle);
    curb();
    roofs[index%roofs.length]();
  }
  unit.dispose();
  for(const batch of [paint,light]){
    if(!batch.points.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(batch.points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    geo.computeVertexNormals();
    const material=batch===light?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
      new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.46});
    const mesh=new T.Mesh(geo,material);
    mesh.name=batch===light?'Promenade glazing':'Promenade roof frames';
    group.add(mesh);
  }
}
