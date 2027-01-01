// Room coordinates are also used by the camera, the walking limits and the shops.
import {sampleTrain,shuttleZ,ringRadius} from './tracks.js';
const {PI:pi,sin,cos,abs,hypot}=Math;
export const frames={
  atrium:[0,0,0],orrery:[0,46,0],gardens:[32,46,-pi/2],reef:[0,78,pi],club:[-32,46,pi/2]
};
const shop=(type,x,z,yaw)=>({type,x,z,yaw});
export const markets={
  atrium:[shop('hats',-9.7,24.3,1.29),shop('watches',9.7,24.3,-1.29)],
  orrery:[shop('books',10.72,10.72,-3*pi/4),shop('pastry',-10.72,10.72,3*pi/4),
          shop('perfume',10.72,-10.72,-pi/4),shop('spark',-10.72,-10.72,pi/4)],
  gardens:[shop('flowers',-6.65,5.3,1.16),shop('tea',6.65,5.3,-1.16)],
  reef:[shop('pearls',-7.84,1.45,.85),shop('boats',7.84,1.45,-.85),
        shop('souvenirs',10.62,12.45,-2.45),shop('spark',-10.62,12.45,2.45)],
  club:[shop('records',-12.78,-4.56,1.43),shop('perfume',12.78,-4.56,-1.43)]
};
// Wing-local solids for the walker: ['c',x,z,r] circles and ['r',x,z,hx,hz,yaw] rectangles.
// clearPath pads each by .29 m. Lane 5 props that stand in wings are mirrored here.
export const fixtures={
  orrery:[['c',3.05,1.91,.5],['c',2.55,2.55,.5],['c',1.91,3.05,.5],['c',-1.91,3.05,.5],['c',-2.55,2.55,.5],['c',-3.05,1.91,.5],
          ['c',-3.05,-1.91,.5],['c',-2.55,-2.55,.5],['c',-1.91,-3.05,.5],['c',1.91,-3.05,.5],['c',2.55,-2.55,.5],['c',3.05,-1.91,.5],
          ['r',-4.0,6.4,.26,.21]],
  gardens:[['r',6.0,-7.07,2.9,.07],['r',6.0,-4.93,2.9,.07],['r',-6.0,-7.07,2.9,.07],['r',-6.0,-4.93,2.9,.07]],
  reef:[['r',6.9,-7.9,1.6,.35],['r',-6.9,-7.9,1.6,.35]],
  club:[['r',-13.3,7.3,2.0,3.2],['r',-2.45,7.5,.3,.46]]
};
export function worldPose(id,[x,y,z,pitch,yaw,fov]){
  const [cx,cz,a]=frames[id];
  return [cx+x*cos(a)+z*sin(a),y,cz+z*cos(a)-x*sin(a),pitch,yaw+a,fov];
}
export function localXZ(id,x,z){
  const [cx,cz,a]=frames[id];
  return [(x-cx)*cos(a)-(z-cz)*sin(a),(z-cz)*cos(a)+(x-cx)*sin(a)];
}
export function shopView(id,index){
  const {x,z,yaw}=markets[id][index%markets[id].length];
  const d=id==='club'?6.02:id==='gardens'?5.8:6.35;
  return worldPose(id,[x+d*sin(yaw),2.4,z+d*cos(yaw)+(id==='club'?.63:0),.055,yaw,60]);
}
export function walkView(id){
  return worldPose(id,id==='orrery'?[4.3,8.4,-10.6,.073,-2.80,77]:
    [-.45,8.48,13.65,.24,-.025,71]);
}
export function trainView(id,t){
  const {x,y,z}=sampleTrain(id,t);
  // View out of the side window, towards the centrepiece, clear of the roof.
  if(id==='orrery')return worldPose(id,[x*.893,y,z*.893,.227,Math.atan2(x,z)-.31,72]);
  return worldPose(id,[x,y,z-1,.5,Math.atan2(x,9),72]);
}
export function clearPath(id,wx,y,wz){
  const [x,z]=localXZ(id,wx,wz);
  if(y<4.63)for(const s of markets[id]){
    const u=x-s.x,v=z-s.z;
    if(abs(u*cos(s.yaw)-v*sin(s.yaw))<3.02&&abs(v*cos(s.yaw)+u*sin(s.yaw))<1.72)return false;
  }
  if(y<4.63)for(const f of fixtures[id]||[]){const dx=x-f[1],dz=z-f[2];const a=f[5]||0;const hit=f[0]==='c'?dx*dx+dz*dz<(f[3]+.29)**2:abs(dx*cos(a)-dz*sin(a))<f[3]+.29&&abs(dz*cos(a)+dx*sin(a))<f[4]+.29;if(hit)return false;}
  if(id==='atrium'){
    const walk=6.65+Math.min(1,Math.max(0,(abs(x)-10.4)/5.6))*2.55;
    return abs(z-28.76)>1.57||y<walk-.62||y>walk+1.4;
  }
  const ax=abs(x),az=abs(z);
  if(id==='orrery'){
    if(y>10.57&&y<14.25&&abs(hypot(x,z)-ringRadius)<1.25)return false;
    if(hypot(ax-5.5,az-9.5)<.56)return false;
    const apothem=Math.max(ax,az,(ax+az)*Math.SQRT1_2);
    const deck=abs(apothem-10.6)<1.2||Math.min(ax,az)<1.1&&apothem>10;
    if(deck&&y>5.62&&y<7.11)return false;
  }else{
    if(y>10.5&&y<14.04&&abs(z-shuttleZ)<1.24)return false;
    const split=id==='club'?12.6:id==='gardens'?12.15:9.6;
    const fork=ax<1.25&&z>=split-.3;
    const crossing=abs(ax*(split+1)/10.5+z-split)<1.91&&z<=split+.95;
    const platform=ax>10.45&&abs(z+3)<2.02;
    const level=6.65+(id==='club'?Math.min(1,ax/10.5)*1.16:0);
    if((crossing||platform||fork)&&y>level-1.03&&y<level+.46)return false;
  }
  return true;
}
