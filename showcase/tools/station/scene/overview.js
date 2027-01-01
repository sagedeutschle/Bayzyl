import {buildMarketRing} from './market-ring.js';
import {buildUnderdeck} from './underdeck.js';
import {localService,railPose,unwrapAzimuth} from './journey.js';
import {controls,bearings} from './orbit-controls.js';
import {bays} from '../directory.js';
import * as T from 'three';
import {buildArchitecture} from './architecture.js';
import {buildTransit} from './transit.js';

const anchor={
  projects:[-4,.55,-6.928],products:[4,.55,-6.928],marketing:[-8,.55,0],
  money:[8,.18,.5],agents:[-4,.55,6.928],machines:[4,.55,6.928],casino:[0,2.4,0]
};
const sectors=Object.fromEntries(Object.entries(anchor).map(([id,p])=>[id,new T.Vector3(...p)]));
const clamp=T.MathUtils.clamp;

export function mount(canvas,{labels,sound,onLoss,backdrop}){
  const options={alpha:true,antialias:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',options);
  if(!context)return null;
  const renderer=new T.WebGLRenderer({...options,canvas,context});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;
  const world=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.4,140);
  world.add(new T.HemisphereLight(0xc5d8ff,0x965d57,2.15));
  const key=new T.DirectionalLight(0xffeed3,3.1);
  key.position.set(-5,8,4);
  const rim=new T.DirectionalLight(0x5ac8ff,3.25);
  rim.position.set(4,3,-7);
  const under=new T.PointLight(0xff7840,90,19);
  under.position.set(0,-5,2);
  const sunset=new T.DirectionalLight(0xff9646,2.65);
  sunset.position.set(6,1.25,4);
  world.add(key,rim,under,sunset);

  const upper=new T.Group();
  const lower=new T.Group();world.add(upper,lower);
  const underdeck=buildUnderdeck(T,lower);
  const ring=buildMarketRing(T,upper,bays);
  const markers=bearings(canvas.closest('#station'),labels);
  const pins=Object.fromEntries(Object.entries(anchor).map(([id,[x,,z]])=>[id,{a:Math.atan2(z,x)}]));
  const city=buildArchitecture(T,upper);
  const transit=buildTransit(upper);

  const stars=new Float32Array(1800);
  for(let i=0;i<stars.length;i+=3){
    const a=i*2.399963;
    stars[i]=Math.cos(a)*34;
    stars[i+1]=(Math.sin(i*83.1)*.66+Math.cos(i*7.54)*.34)*24;
    stars[i+2]=Math.sin(a)*34;
  }
  const field=new T.BufferGeometry();
  field.setAttribute('position',new T.BufferAttribute(stars,3));
  const dust=new T.Points(field,new T.PointsMaterial({color:0x9cc3ff,size:.065,transparent:true,opacity:.78,depthWrite:false}));
  world.add(dust);
  let texture;
  backdrop().then(bitmap=>{
    if(disposed)return;
    texture=new T.Texture(bitmap);
    // ImageBitmap already owns its row order. A texture matrix keeps top and bottom intact.
    texture.colorSpace=T.SRGBColorSpace;
    texture.needsUpdate=true;
    world.background=texture;
    fit();
  }).catch(()=>{}); // Stars and an unobstructed night sky remain if art is offline.

  const point=new T.Vector3(),aim=new T.Vector3();
  let width=0,height=0,pixelsX=0,pixelsY=0,elapsed=0,paused=false,active=false,disposed=false,inView=true;
  let prev=0,raf=0,hot=null,dirty=true;
  function schedule(){
    if(!raf&&active&&inView&&!disposed&&!document.hidden)raf=requestAnimationFrame(draw);
  }
  function fit(){
    if(disposed)return;
    if(canvas.clientWidth<120||canvas.clientHeight<120)return;
    width=canvas.clientWidth;height=canvas.clientHeight;
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const scale=Math.min(devicePixelRatio||1,1.75,Math.sqrt(1800000/(width*height)));
    pixelsX=Math.round(width*scale);pixelsY=Math.round(height*scale);
    if(texture){
      const ratio=camera.aspect/(texture.image.width/texture.image.height);
      const sx=Math.min(1,ratio),sy=Math.min(1,1/ratio);
      texture.repeat.set(sx,-sy);
      texture.offset.set((1-sx)/2,(1+sy)/2);
    }
    dirty=true;schedule();
  }
  // All three overview presets keep a constrained focus. The cutaway lifts
  // the entire upper hull and the rail preset follows a real passenger car.
  let view='overview',car=0,swivel=0,slope=0,lens=1;
  let yaw=0,pitch=0,zoom=1,targetYaw=0,targetTilt=0,targetZoom=1,dx=0,dy=0;
  let pose,transition=null,idle=0;
  const api={
    view:()=>view,
    repaint(){dirty=true;schedule()},
    orbit(x,y){
      if(view==='train'){
        swivel=clamp(swivel+x,-1.55,.65);slope=clamp(slope+y,-.18,.5);
      }else{
        targetYaw+=x;targetTilt=clamp(targetTilt+y,-1.4,1.42);
      }
      idle=0;api.repaint();
    },
    zoom(delta){
      if(view==='train')lens=clamp(lens*Math.exp(delta),.76,1.55);
      else targetZoom=clamp(targetZoom*Math.exp(delta),.69,2.32);
      api.repaint();
    },
    pointer(x,y){dx=x;dy=y},
    reset(){
      targetYaw=unwrapAzimuth(yaw,0);targetTilt=initialTilt(view);
      dx=dy=idle=0;targetZoom=1;api.repaint();
    },
    flip(){
      if(view!=='overview')api.change('overview');
      targetTilt=targetTilt<0?initialTilt('overview'):-.54;
      targetZoom=1;idle=0;api.repaint();
    },
    change(next){
      if(view===next)return;
      if(next==='train'){
        car=Math.round((Math.PI/2-yaw-localService(elapsed).angle)/(Math.PI/3));
        car=(car%6+6)%6;swivel=slope=0;lens=1;
      }else if(view!=='train'){
        targetTilt=pitch=initialTilt(next);targetZoom=zoom=1;
      }
      view=next;
      transition=paused||!pose?null:{from:pose,start:performance.now()};
      api.repaint();
    }
  };
  const input=controls(canvas,api,labels,sound);
  function initialTilt(mode){
    return width/height<1.05?(mode==='lower'?.94:1.01):mode==='lower'?.65:.55;
  }
  function cameraPose(now,dt){
    if(!pose)pitch=targetTilt=initialTilt(view);
    const ratio=width/height,tall=ratio<1.05;
    const ease=paused?1:1-Math.exp(-dt*11);
    if(!paused&&!hot&&!transition)idle=Math.min(1,idle+dt*.32);
    const lean=paused?0:idle;
    yaw+=(targetYaw+lean*(dx*.12+.128*Math.sin(elapsed*.25))-yaw)*ease;
    pitch+=(targetTilt+lean*(dy*.058+.032*Math.sin(elapsed*.44))-pitch)*ease;
    zoom+=(targetZoom-zoom)*ease;
    const cut=view==='lower',train=view==='train';
    const el=clamp(pitch,-1.4,1.42);
    // Fit the wheel between the navigation controls. The side-on view is
    // tall enough for the keel and the high roofs at the same time.
    const clear=canvas.parentElement.classList.contains('clear-view');
    const edge=clear?0:tall?0:Math.min(420,Math.max(200,width*.30));
    const fraction=Math.max(.5,(height-(clear?60:tall?Math.min(340,height*.51):Math.min(157,height*.26)))/height);
    const vertical=cut?Math.max(12.6,21*Math.abs(Math.sin(el))+3.8):
      Math.max(16,31.8*Math.abs(Math.sin(el))+4.5);
    const span=Math.max((cut?23.7:32.8)*height/(width-edge),vertical/fraction)/zoom;
    const p={x:0,y:cut?-4.42:-1.45,z:0,el,az:yaw,span,lift:cut?1:0};
    if(train){
      const seat=railPose(elapsed,car,ratio,swivel,slope,lens);
      Object.assign(p,seat);input.stop(seat.stop,seat.at);
    }
    if(transition){
      const {from,start}=transition;
      const u=paused?1:clamp((now-start)/900,0,1),k=u*u*(3-2*u);
      if(u<1){
        transition.bearing=unwrapAzimuth(transition.bearing??from.az,p.az);
        p.az=transition.bearing;
        for(const id of ['x','y','z','el','az','lift'])p[id]=T.MathUtils.lerp(from[id],p[id],k);
        p.el=clamp(p.el+.13*Math.sin(k*Math.PI),-1.45,1.45);
        p.span=from.span*Math.pow(p.span/from.span,k);
      }else transition=null;
    }
    pose=p;upper.visible=p.lift<1;upper.position.y=p.lift*17;
    aim.set(p.x,p.y,p.z);
    const d=p.span/(2*Math.tan(camera.fov*Math.PI/360));
    camera.position.set(Math.sin(p.az)*Math.cos(p.el)*d,Math.sin(p.el)*d,Math.cos(p.az)*Math.cos(p.el)*d).add(aim);
    camera.far=Math.max(140,d+85);camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(canvas.dataset.view!==view)canvas.dataset.view=view;
    const underside=!train&&p.el<-.02;
    if(canvas.dataset.side!==(underside?'below':'above')){
      canvas.dataset.side=underside?'below':'above';input.side(underside);
    }
  }
  function draw(now){
    raf=0;
    if(!width||!height||!active||!inView||document.hidden||disposed)return;
    if(!dirty&&!transition&&now-prev<31){schedule();return;}
    const dt=prev?clamp((now-prev)/1000,0,.1):1/60;
    prev=now;
    if(!paused)elapsed+=dt;
    cameraPose(now,dt);
    const train=view==='train',cut=view==='lower';
    const show=input.showLabels();
    const shells=view==='overview'&&!transition;
    ring(shells,elapsed,hot,camera,width,height,pose.az,markers.project,aim);
    if(show){
      const below=pose.el<0;
      for(const [id,loc] of Object.entries(sectors)){
        point.copy(loc);
        if(cut||below)point.y=id==='casino'?-4.3:-3.95;
        point.project(camera);
        const pin=pins[id];pin.x=(point.x+1)*width/2;pin.y=(1-point.y)*height/2;
      }
      markers.layout(pins,width,height,pose.az,pose.el,view,!!transition,show);
    }
    underdeck(elapsed);
    if(upper.visible){
      city.update(elapsed,0,hot,null,0);
      transit(elapsed,transition?null:sectors[hot],null,0,train||!!transition);
    }
    dust.rotation.y=elapsed*.0022;
    if(canvas.width!==pixelsX||canvas.height!==pixelsY)renderer.setSize(pixelsX,pixelsY,false);
    renderer.render(world,camera);dirty=false;
    if(!paused||transition)schedule();
  }
  const resize=new ResizeObserver(fit);resize.observe(canvas);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;prev=0;api.repaint()}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{prev=0;api.repaint()});
  canvas.addEventListener('webglcontextlost',()=>{
    disposed=true;input.release();resize.disconnect();onLoss();
  });
  return {
    live(value){
      active=value;prev=0;dirty=true;
      if(active){input.update();fit()}
      else{input.release();cancelAnimationFrame(raf);raf=0}
    },
    motion(value){paused=!value;prev=0;api.repaint()},
    hover(id){hot=id;api.repaint()}
  };
}
