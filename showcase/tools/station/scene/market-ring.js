import {buildStorefront} from './storefronts.js';
import {buildEmporium} from './emporia.js';
import {buildMarketPiers} from './market-piers.js';

// Each shop is fixed to a frame on the wheel. Side entrances face along the
// shopping concourse, end entrances open onto the inner walk or outer gallery.
export const marketRadius=13.54;
export function ringPlots(shops){
  return shops.map(({id,accent},index)=>{
    const angle=(index-.5)*2*Math.PI/shops.length;
    const frontage=angle-Math.round(angle/(Math.PI*.5))*(Math.PI*.5);
    return {id,accent,angle,frontage,x:marketRadius*Math.sin(angle),
      z:marketRadius*Math.cos(angle),y:-.235,scale:.94};
  });
}

// Reserve a strip on each flank for the six district readings. Narrow displays
// instead put these above and below the station. Move the lens up a little to
// make room for near-side buildings, which appear larger in perspective.
export function ringLens(w,h,tilt,zoom){
  const side=w>=1100, phone=w<650;
  const available=side?w-2*Math.min(198,Math.max(144,w*.117)):w-12;
  const aspect=available/h;
  const e=phone?1.01:w<1100?.68:Math.min(.65,.80/aspect);
  const el=Math.max(.33,Math.min(1.18,e+tilt));
  const edge=side?141:w<650?258:260;
  const span=Math.max(33.65/aspect,(32.2*Math.sin(el)+4.65)/Math.max(.4,1-edge/h))/zoom;
  return {el,span,y:-1.55};
}

export function buildMarketRing(T,upper,shops){
  const district=new T.Group();district.name='Arcade promenade';upper.add(district);
  const plots=ringPlots(shops);
  const tick=buildMarketPiers(T,district,plots);
  const front=new Set(['disc','isles','glyph','weave','shift']);
  const stores=plots.map(p=>{
    const tower=new T.Group();
    tower.name='Game bay '+p.id;tower.position.set(p.x,p.y,p.z);
    tower.rotation.y=p.frontage;
    tower.scale.setScalar(p.scale);
    district.add(tower);
    const build=front.has(p.id)?buildStorefront:buildEmporium;
    return {p,tower,animate:build(T,tower,p.id,p.accent)};
  });
  const point=new T.Vector3(),direction=new T.Vector3();
  return function update(show,time,hot,camera,w,h,yaw,project,aim){
    // The hull travels with the upper storey. In a cutaway keep the distant
    // facades, hiding only the ones between the viewer and their destination.
    if(!upper.visible)return;
    const cutaway=!show&&aim;
    const distanceToAim=cutaway?direction.subVectors(aim,camera.position).length():0;
    if(cutaway)direction.normalize();
    tick(time,hot);
    for(const {p,tower,animate} of stores){
      tower.visible=true;
      if(cutaway){
        point.copy(tower.position).add(upper.position);
        point.y+=1.1;
        const along=point.sub(camera.position).dot(direction);
        if(along<distanceToAim&&point.addScaledVector(direction,-along).lengthSq()<14){
          tower.visible=false;
          continue;
        }
      }
      animate(time);
      if(!show)continue;
      const {x,y,z}=p;
      point.set(x,y+1.04,z).project(camera);
      const u=(point.x+1)*w*.5,v=(1-point.y)*h*.5;
      const facing=z*Math.cos(yaw)+x*Math.sin(yaw);
      const distance=camera.position.distanceTo(tower.position);
      const scale=h*camera.projectionMatrix.elements[5]/(2*distance);
      project(p.id,u,v,scale,facing,w);
    }
  };
}
