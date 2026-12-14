// Metres in the room's local frame. Trains point along local +X; the camera
// looks down -Z. The observation cab stays on the same end on reverse runs.
const {PI:pi,sin,cos}=Math;
export const ringRadius=12.25,shuttleZ=-2.3,spacing=3.66;
const period=(t,p)=>t-p*Math.floor(t/p);
export function carPose(id,t,index=0,train=0){
  if(id==='orrery'){
    // The cars follow independent arc-length samples so the train bends
    // around the planet instead of swinging through it as one rigid body.
    const a=period(t,29)*2*pi/29+1.1+train*pi+(1.5-index)*spacing/ringRadius;
    return {x:ringRadius*sin(a),y:11.55,z:ringRadius*cos(a),angle:a,bank:-.048,direction:1};
  }
  // Each ten-second leg has a two-second terminus stop. Cubic ease-in/out
  // gives zero velocity at both ends, including on the reverse leg.
  const phase=period(t+4,20),direction=phase<10?1:-1;
  const u=Math.min(1,phase%10/8),progress=u*u*(3-2*u);
  return {x:direction*6.85*(2*progress-1)+(1-index)*spacing,y:11.4,z:shuttleZ,
    angle:0,bank:0,direction};
}
// Open only the cab adjacent to a platform, after a complete stop. Both
// leaves shut again before the next run in the opposite direction.
export function doorOpening(t,end){
  const dwell=period(t+4,20)-(end>0?8:18);
  const u=Math.max(0,Math.min(1,(dwell-.12)/.39,(1.88-dwell)/.39));
  return u*u*(3-2*u);
}
export function sampleTrain(id,t){
  const {x,y,z,angle,direction}=carPose(id,t);
  // Place the eye slightly beyond the slanted windscreen, clear of the hull.
  return {x:x+1.94*cos(angle),y:y+1.3,z:z-1.94*sin(angle),
    yaw:Math.atan2(-cos(angle),sin(angle)),direction};
}
