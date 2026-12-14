import * as T from 'three';
import {buildArchitecture} from './architecture.js';
import {buildTransit} from './transit.js';

const anchor={
  projects:[-4,.55,-6.928],products:[4,.55,-6.928],marketing:[-8,.55,0],
  money:[8,.18,.5],agents:[-4,.55,6.928],machines:[4,.55,6.928],casino:[0,2.4,0]
};
const sectors=Object.fromEntries(Object.entries(anchor).map(([id,p])=>[id,new T.Vector3(...p)]));
const clamp=T.MathUtils.clamp;

export function mount(canvas,{project,placeReadings,onLoss,backdrop}){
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
  world.add(upper);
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
  // Fixed overview. The only camera controls in the player are on foot.
  function draw(now){
    raf=0;
    if(!width||!height||!active||!inView||document.hidden)return;
    if(!dirty&&now-prev<32){schedule();return;}
    if(!paused&&prev)elapsed+=clamp((now-prev)/1000,0,.1);
    prev=now;
    const a=width/height,narrow=a<1.05;
    const elevation=narrow?.84:.615;
    const span=Math.max((narrow?25:30)/a,narrow?26:17);
    const d=span/(2*Math.tan(camera.fov*Math.PI/360));
    aim.set(0,-.6,0);
    camera.position.set(0,Math.sin(elevation)*d,Math.cos(elevation)*d).add(aim);
    camera.far=Math.max(140,d+60);camera.lookAt(aim);camera.updateMatrixWorld();
    if(dirty){
      for(const [id,loc] of Object.entries(sectors)){
        point.copy(loc).project(camera);project(id,(point.x+1)*width/2,(1-point.y)*height/2);
      }
      placeReadings();
    }
    city.update(elapsed,0,hot,null,0);
    transit(elapsed,sectors[hot],null,0,false);
    dust.rotation.y=elapsed*.0022;
    if(canvas.width!==pixelsX||canvas.height!==pixelsY)renderer.setSize(pixelsX,pixelsY,false);
    renderer.render(world,camera);canvas.dataset.view='overview';dirty=false;
    if(!paused)schedule();
  }
  new ResizeObserver(fit).observe(canvas);
  document.addEventListener('visibilitychange',()=>{prev=0;dirty=true;schedule()});
  canvas.addEventListener('webglcontextlost',onLoss);
  return {
    live(value){active=value;prev=0;dirty=true;if(active)fit();else{cancelAnimationFrame(raf);raf=0}},
    motion(value){paused=!value;prev=0;dirty=true;schedule()},
    hover(id){hot=id;dirty=true;schedule()}
  };
}
