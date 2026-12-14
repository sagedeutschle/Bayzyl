// One source of truth for the six local trains, their stops and the moving camera.
export const stops=['money','machines','agents','marketing','projects','products'];
const sector=2*Math.PI/stops.length;
export function localService(t,car=0){
  const leg=t/6+.12,station=Math.floor(leg),phase=leg-station;
  const stopped=phase>=.8-1e-10||phase<1e-10;
  const u=Math.min(1,phase/.8),distance=u*u*(3-2*u);
  return {angle:sector*(station+distance+car),at:stopped,
    stop:stops[(station+car+(phase<1e-10?0:1))%stops.length]};
}

// Follow from outside the train. Keep the track in the lower third and the
// skyline above it as the line curves. Orbit controls swivel around the car.
export function railPose(t,car,ratio,turn=0,tilt=0,zoom=1){
  const {angle:a,at,stop}=localService(t,car);
  const c=Math.cos(a),s=Math.sin(a);
  return {x:10.64*c,y:.49,z:10.64*s,az:Math.PI/2-a+.70+turn,
    el:Math.max(.13,Math.min(.84,.34+tilt)),span:Math.max(2.9,3.55/ratio)/zoom,
    at,stop};
}

// Maintain a continuous bearing as an animated target crosses the angle seam.
export function unwrapAzimuth(previous,angle){
  const diff=angle-previous;
  return previous+Math.atan2(Math.sin(diff),Math.cos(diff));
}
