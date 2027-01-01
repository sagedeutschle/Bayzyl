import * as T from 'three';
import {surface,normal,forward} from './match.js';
const V=T.Vector3,clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,Y=new V(0,1,0);
const unit=(v,fallback)=>v.lengthSq()<.0001?v.copy(fallback):v.normalize();
export function chaseRig(){
  const cam=new T.PerspectiveCamera(62,1,.08,1500);
  const back=new V(),axis=new V(),screenUp=new V(),dir=new V();
  const transported=new V(),cross=new V(),swing=new T.Quaternion();
  let round=-1,previous=null,frame=-1,tracking=false;
  function resize(w,h){cam.aspect=Math.max(1,w)/Math.max(1,h);cam.updateProjectionMatrix()}
  function follow(s,i,ballCam=false,reduced=false){
    const c=s.p[i],f=forward(c),n=normal(c),ball=new V(s.ball.x,s.ball.y,s.ball.z);
    const origin=new V(c.x,c.y,c.z).addScaledVector(n,.82);
    origin.y=Math.min(origin.y,31.82);
    const reset=previous!==s||round!==s.round||s.t<frame||s.t-frame>40;
    const dt=reset?60:Math.max(s.t-frame,tracking!==ballCam?1:0);
    const blend=reset||reduced?1:1-Math.exp(-.205*dt);
    previous=s;frame=s.t;round=s.round;tracking=ballCam;
    const phone=clamp((1.32-cam.aspect)/.88,0,1);
    const dist=8.43+phone*4.84+(reduced?0:c.boost*.78);
    const height=3.74+phone*2.59;
    const toBall=ball.clone().sub(origin);
    const range=toBall.length();
    // Scoring freezes play. Cut directly to a stable view of the goal instead
    // of swinging the chase rig across the field while the cars are frozen.
    if(s.pause>0){
      cam.position.set(clamp(ball.x*.5,-7,7),9,Math.sign(ball.z)*49);
      cam.up.copy(Y);cam.fov=60+phone*10;
      cam.lookAt(ball);cam.updateProjectionMatrix();cam.updateMatrixWorld();
      previous=null;
      return {x:0,y:0,hidden:true,distance:range};
    }
    let facing=f.clone(),vertical=n.clone();
    if(!c.ground){
      facing.y*=.37;unit(facing,new V(Math.sin(c.yaw),0,-Math.cos(c.yaw)));vertical.copy(Y);
    }
    if(ballCam&&range>2.3){
      const mix=clamp((range-2.3)/3.3,0,1);
      const aim=toBall.clone().normalize();
      aim.y=clamp(aim.y*.69,-.7,.7);
      facing.lerp(aim,mix);unit(facing,f);
      vertical.lerp(Y,mix*.92).normalize();
    }
    const desired=facing.clone().multiplyScalar(-dist).addScaledVector(vertical,height).addScaledVector(Y,1.12*(1-n.y));
    if(reset){back.copy(desired);axis.copy(vertical)}
    else{
      if(back.dot(desired)<-.4*back.length()*desired.length()&&dt>0&&blend<1){
        const a=new T.Quaternion().setFromUnitVectors(back.clone().normalize(),desired.clone().normalize());
        back.applyQuaternion(new T.Quaternion().slerp(a,blend));
      }else back.lerp(desired,blend);
      axis.lerp(vertical,blend);
    }
    const eye=origin.clone().add(back);
    // The goal tunnel is non-convex. Approach the opening from midfield
    // before the car crosses the back line, keeping both posts clear.
    const tunnel=smooth(Math.abs(c.z),72,79.8)*(1-smooth(Math.abs(c.x),14,18))*(1-smooth(c.y,10,15));
    const post=new V(clamp(c.x,-9,9),5.75,Math.sign(c.z)*(80-dist*.82));
    const away=unit(new V(-c.x/64,0,-c.z/80),new V(0,0,1));
    function contain(){
      eye.z=clamp(eye.z,-79.1,79.1);
      eye.y=clamp(eye.y,1.85,30.02);
      for(let k=0;k<4;k++){
        const h=surface(eye.x,eye.y,eye.z);
        if(h.d>.84)break;
        eye.addScaledVector(h.n,.88-h.d);
      }
    }
    contain();
    eye.lerp(post,tunnel);
    // Move up on low banks and infield on high ones. Use a continuous
    // transition when the car crosses the middle of the wall.
    const min=dist*.79;
    const lift=1-2*smooth(origin.y,6,24);
    for(let j=0;j<3;j++){
      const extra=min-eye.distanceTo(origin);
      if(extra<.04)break;
      eye.y+=extra*lift;
      eye.addScaledVector(away,extra*(1.28-.64*Math.abs(lift)));
      contain();
    }
    // A fast-changing ball bearing can put the desired eye on the opposite
    // side of the car. Orbit onto that bearing rather than passing through it.
    const radius=5.8+phone*2.55;
    const delta=eye.clone().sub(origin),length=delta.length();
    unit(delta,away);
    if(!reset){
      const old=dir.clone().negate(),angle=old.angleTo(delta);
      if(angle>.215*dt){
        swing.setFromUnitVectors(old,delta);
        delta.copy(old).applyQuaternion(new T.Quaternion().slerp(swing,.215*dt/angle));
      }
    }
    eye.copy(origin).addScaledVector(delta,Math.max(length,radius));
    contain();
    // Parallel transport the previous screen vertical through an overhead
    // pass. Close to vertical the world-up projection would reverse its sign.
    cam.position.copy(eye);
    const next=origin.clone().sub(eye).normalize();
    screenUp.copy(axis).projectOnPlane(next);
    if(reset){
      if(screenUp.lengthSq()<.072)screenUp.crossVectors(new V(Math.cos(c.yaw),0,Math.sin(c.yaw)),next);
      unit(screenUp,Y);
    }else{
      swing.setFromUnitVectors(dir,next);
      transported.copy(cam.up).applyQuaternion(swing).projectOnPlane(next).normalize();
      const weight=smooth(screenUp.lengthSq(),.04,.26);
      const angle=Math.atan2(cross.crossVectors(transported,screenUp).dot(next),transported.dot(screenUp));
      const roll=clamp(angle*weight,-.115*dt,.115*dt);
      screenUp.copy(transported).applyAxisAngle(next,roll);
    }
    dir.copy(next);cam.up.copy(screenUp);
    cam.fov=60+phone*10+(reduced?0:clamp(Math.abs(c.speed)/42,0,1)*4+c.boost*2);
    const focalHeight=Math.tan(cam.fov*Math.PI/360)*eye.distanceTo(origin);
    const target=origin.clone().addScaledVector(screenUp,focalHeight*(.435-phone*.16)*smooth(eye.distanceTo(origin),3.2,8.25));
    cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const hit=ball.clone().project(cam),b=ball.clone().applyMatrix4(cam.matrixWorldInverse);
    const depth=-b.z,behind=depth<=.2;
    let gx=hit.x,gy=hit.y;
    if(behind){gx=b.x/Math.max(1,b.z);gy=-1.3}
    return {x:gx,y:gy,hidden:!behind&&Math.abs(gx)<.90&&Math.abs(gy)<.81,distance:range};
  }
  return {camera:cam,resize,follow};
}
