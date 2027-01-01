import * as T from 'three';
import {greeter} from './scene/hosts.js';
import * as S from './scene/surface.js';
import {pieces} from './pieces.js';
import {pavilion} from './pavilion.js';
import {vault} from './vaults.js';
import {machines,kit} from './machines.js';
import {terrain,quarry} from './excavation.js';
import {rules} from 'play-set';
import go from './go.js';

const park=new Set(['go','chess','checkers','reversi','gomoku']);
const tables=new Set(['crazy-8','solitaire','spider','catan','sea-battle','brick-bench','rubiks-cube']);
const {PI,sin,cos}=Math;
const smooth=x=>x*x*(3-2*x);
const clamp=(a,lo,hi)=>Math.max(lo,Math.min(a,hi));
function release(root){
  const assets=new Set();
  root.traverse(o=>{
    if(o.isInstancedMesh)assets.add(o);
    if(o.geometry)assets.add(o.geometry);
    if(o.material)for(const m of [o.material].flat()){
      for(const slot of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','emissiveMap','aoMap','envMap']){
        const tex=m[slot];if(tex&&!S.isShared(tex))assets.add(tex);
      }
      if(!S.isShared(m))assets.add(m);
    }
  });
  for(const item of assets)item.dispose();
}
// A ring promenade, one shared camera and the casino's existing GL context.
// Only the three nearest venues need to be built as the player moves.
export function gallery(lease,place,games,enter,step){
  const {canvas,gpu}=lease;
  S.attach(gpu);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.03,210);
  const width=games.length,arc=2*PI/width,r=4.6/Math.tan(arc/2);
  const wrap=i=>(i%width+width)%width;
  const rooms=new Map(),ray=new T.Raycaster(),point=new T.Vector2();
  const hemisphere=new T.HemisphereLight(0xfff6e9,0x947ed8,1.97*S.LIFT.light);
  scene.add(hemisphere);
  const warm=new T.DirectionalLight(0xffdfac,2.04*S.LIFT.light),rim=new T.DirectionalLight(0x97baff,1.61*S.LIFT.light);
  scene.add(warm,rim);
  scene.background=new T.Color(0x150d32);scene.fog=new T.FogExp2(0x281042,.026);
  const cat=greeter('street','#73ffdf');
  scene.add(cat.root);
  const sky=kit(scene);
  const gold=0xffbc60;
  for(let i=0;i<width;i++){
    const a=i*arc,x=sin(a),z=-cos(a);
    for(let j=0;j<4;j++){
      const rad=r+3+j*1.9;
      sky.b(j%2?0x3c2857:0x18152e,x*rad,5+j*2,z*rad,rad*Math.tan(arc/2)*2.01,.28,.31,0,-a);
      sky.b(j%2?0xe85693:gold,x*rad,4.84+j*2,z*rad,rad*Math.tan(arc/2)*2.01,.048,.31,0,-a,0,true);
    }
    for(let u=0;u<7;u++){
      const t=a+u*arc/7,rad=r+9+(u%2)*1.54,h=2+sin(511*t)*2+u*.58;
      sky.b(0x292648,sin(t)*rad,h/2,-cos(t)*rad,1.34,h,1.39,0,-t);
      for(let w=1;w<h;w+=.535)sky.b(w*4%3<1?gold:0x9268bb,sin(t)*(rad-.7),w,-cos(t)*(rad-.7),1,.095,.082,0,-t,0,true);
    }
    const j=a+arc/2;
    sky.r(0x31233b,sin(j)*r,3,-cos(j)*r,.116,6,.116);
    sky.r(gold,sin(j)*r,2.4,-cos(j)*r,.124,.82,.124,0,0,0,true);
    for(const rad of [r-2.25,r-2.41,r-4.45,r-6.88]){
      sky.b(rad===r-2.25?0x5aeaff:gold,x*rad,.003,z*rad,rad*Math.tan(arc/2)*2.01,.01,.047,0,-a,0,true);
    }
  }
  sky.r(0x271c38,0,-.096,0,r+6,.176,r+6,0,0,0);
  sky.bake();
  const dust=new T.BufferGeometry(),positions=[];
  for(let i=0;i<1500;i++)positions.push(70*sin(i*3.081),3+(i*1.623)%28,70*cos(i*3.081));
  dust.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  scene.add(new T.Points(dust,new T.PointsMaterial({size:.12,color:0xffecdb})));
  S.settle(scene);
  let frame=0,closed=false,moment=0,last=0,turn,tween,selected=0,phase=0,hover=-1;
  let at=0,focus=0,boardEl,press,plan,seat,dirty=true;
  const reduced=()=>document.body.classList.contains('station-paused')||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const chip=place.querySelector('.pa-marker');
  const button=place.querySelector('.pa-scene');
  function mount(i){
    const key=wrap(i);
    if(rooms.has(key))return rooms.get(key);
    const {id,title,accent}=games[key],a=key*arc,group=new T.Group();
    group.position.set(r*sin(a),0,-r*cos(a));group.rotation.y=-a;scene.add(group);
    const seated=park.has(id),mine=id==='minesweeper',cab=!mine&&!seated&&!tables.has(id);
    const tick=seated?pavilion(group,id):mine?quarry(group):cab?machines(group,id,title,parseInt(accent.slice(1),16)):vault(group,id);
    const model=seated?pieces(group,id):mine||id==='sea-battle'?terrain(group,!mine):null;
    if(seated){
      const g=id==='go'?go:rules[id];model.update(g.view(g.initial('41')),true);
    }
    const room={group,key,id,tick,model,cab,seated,mine};
    S.settle(group);
    rooms.set(key,room);return room;
  }
  function neighbors(){
    const index=Math.round(at);
    for(const v of rooms.values())v.group.visible=false;
    for(const i of [index,index-1,index+1])mount(i).group.visible=true;
    if(rooms.size>7)for(const [i,room] of rooms){
      if(!room.group.visible&&i!==selected){room.model?.dispose?.();release(room.group);scene.remove(room.group);rooms.delete(i);}
      if(rooms.size<=6)break;
    }
  }
  const start=()=>{if(!closed&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);};
  const request=()=>{dirty=true;start();};
  function choose(index,play,done){
    if(lease.canvas.isConnected===false)return;
    boardEl=press=null;hover=-1;
    selected=index;seat=mount(index);
    const immediate=at===0&&turn===undefined;
    if(immediate){at=index;turn=index;}
    let shift=wrap(index-wrap(at)+width/2)-width/2;
    if(Math.abs(shift)>2.05){
      at=index-Math.sign(shift)*.96;shift=Math.sign(shift)*.96;
      if(!reduced())canvas.animate([{opacity:.25},{opacity:1}],{duration:480});
    }
    turn=at+shift;
    phase=play?1:0;
    tween={start:performance.now(),a:at,q:focus,ms:play?880:600,done};
    button.disabled=true;
    place.dataset.target=seat.id;
    canvas.dataset.view='moving';request();
  }
  const mat=new T.Matrix4(),plane=new T.Matrix4(),clip=new T.Matrix4();
  const v=new T.Vector3(),origin=new T.Vector3(),target=new T.Vector3();
  // Project the browser's accessible interactive surface onto the physical
  // CRT or baize, including perspective. CSS and WebGL use opposite Y axes.
  function project(w,h){
    const {cab,id}=seat;
    let W=cab?1.32:1.38,H=cab?1.32:1.38,Y=cab?1.61:.785;
    if(id==='catan'){W=1.58;H=1.42;}
    const cards=['solitaire','spider','crazy-8'].includes(id);
    if(cards){W=2.20;H=1.41;}
    const pw=boardEl.offsetWidth,ph=boardEl.offsetHeight;if(!(pw&&ph))return;
    plane.set(W/pw,0,0,-W/2, 0,cab?-H/ph:0,cab?0:1,cab?Y+H/2:Y, 0,cab?0:H/ph,cab?1:0,cab?.115:-H/2, 0,0,0,1);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(seat.group.matrixWorld).multiply(plane);
    mat.set(w/2,0,0,w/2, 0,-h/2,0,h/2, 0,0,1,0, 0,0,0,1).multiply(clip);
    // CSS rejects a singular homography when the point of view is edge-on.
    boardEl.style.transform='matrix3d('+mat.elements.join(',')+')';
  }
  function draw(now){
    frame=0;
    if(closed||document.hidden)return;
    const still=reduced(),w=place.clientWidth,h=place.clientHeight;
    if(!w||!h)return;
    if(!tween&&!dirty&&last&&now-last<31){start();return;}
    if(!still&&last)moment+=Math.min(.09,(now-last)/1000);
    last=now;
    let done;
    if(tween){
      const f=still?1:clamp((now-tween.start)/tween.ms,0,1);
      at=tween.a+(turn-tween.a)*smooth(Math.min(1,f*1.32));
      focus=tween.q+(phase-tween.q)*smooth(f);
      if(f>=1){
        done=tween.done;tween=null;at=selected;button.disabled=false;
        canvas.dataset.view='arcade-'+seat.id;
      }
    }
    neighbors();
    const dpr=Math.min(devicePixelRatio||1,1.55,Math.sqrt(2350000/(w*h)));
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr))gpu.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
    const angle=at*arc,s=sin(angle),c=cos(angle),a=w/h;
    const {id,cab,seated,mine}=seat,water=id==='sea-battle';
    const focusY=cab?1.61:seated?.8:mine?.85:.8;
    const zAim=cab?.08:seated?-.18:mine?-.14:-.18;

    const endZ=cab?2.25:seated?1.48:mine?1.84:1.7;
    const endY=cab?1.76:seated?2.18:mine?2.84:2.48;
    const fov=cab?55:seated?48:mine?56:water?51:54;
    const fit=cab?1.02:seated?1.10:mine?1.10:water?1.03:['solitaire','spider','crazy-8'].includes(id)?1.39:1.04;
    const more=Math.max(0,fit/a-1)*.74+Math.max(0,1.48-a)*.12;
    const z=(1-focus)*(6.1+Math.max(0,1-a)*3.9)+focus*(endZ+(endZ-zAim)*more);
    const y=(1-focus)*(2.98+Math.max(0,1-a)*1.35)+focus*(endY+(endY-focusY)*more);
    const x=(1-focus)*(.48+.14*sin(moment*.42))+focus*(still?0:.017*sin(moment*.58));
    const aim=(1-focus)*-.75+focus*zAim;
    origin.set((r-z)*s+x*c,y,-(r-z)*c+x*s);
    target.set((r-aim)*s,(1-focus)*1.18+focus*focusY,-(r-aim)*c);
    camera.position.copy(origin);camera.aspect=a;camera.fov=(1-focus)*56+focus*fov;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    const dy=focus*(a<.8?-.087:.028);
    camera.projectionMatrix.elements[9]+=dy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
    warm.position.set(-4*c-2*s,8,2*c-4*s);rim.position.set(2*c+6*s,4,-6*c+2*s);
    for(const room of rooms.values())if(room.group.visible){
      room.tick?.(moment);room.model?.tick(moment);
    }
    // Mookie rides the inner promenade with the visitor. Step away from
    // the board for the whole game so even narrow boards stay unobstructed.
    cat.root.visible=focus<.3;
    if(cat.root.visible){
      const left=clamp(2.25*a-.4,.48,2.01)+focus*4;
      const radius=r-1.98;
      cat.root.position.set(radius*s-left*c,.018,-radius*c-left*s);
      cat.root.rotation.y=.48-angle;
      cat.root.scale.setScalar(clamp(.7+a*.15,.72,1));
      cat.badge.scale.set(1.52,.38,1);
      cat.tick(moment,.13,.16,.91);
    }
    gpu.render(scene,camera);
    if(done)done();
    if(boardEl&&!seat.model)project(w,h);
    if(!phase){
      v.set(0,seat.cab?2.95:1.95,0).applyMatrix4(seat.group.matrixWorld).project(camera);
      chip.style.left=clamp((1+v.x)*50,24,76)+'%';chip.style.top=clamp((1-v.y)*50,18,68)+'%';
    }
    dirty=false;
    if(!still||tween)start();
  }
  function indexAt(e){
    const b=canvas.getBoundingClientRect();
    point.set((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height);
    ray.setFromCamera(point,camera);
    return seat.model?.hit(ray)??-1;
  }
  function hoverAt(e){
    if(!phase||!seat.model||tween)return;
    const i=indexAt(e);
    if(i===hover)return;
    hover=i;seat.model.hover(i);button.style.cursor=i>=0?'pointer':'default';request();
  }
  let drag;
  button.onpointerdown=e=>{drag=e.clientX;};
  button.onpointermove=hoverAt;
  button.onpointerleave=()=>{seat.model?.hover(-1);hover=-1;request();};
  button.onclick=e=>{
    if(tween)return;
    if(!phase){
      if(drag!=null&&Math.abs(e.clientX-drag)>45){step(Math.sign(drag-e.clientX));drag=null;return;}
      enter(selected);return;
    }
    const i=indexAt(e);if(i>=0)press?.(i,false);
  };
  button.oncontextmenu=e=>{e.preventDefault();if(phase&&seat.mine)press?.(indexAt(e),true);};
  const resize=new ResizeObserver(request);resize.observe(place);
  document.addEventListener('visibilitychange',request);document.addEventListener('stationmotion',request);
  return {choose,
    key(e){
      if(!seat.model||tween)return false;
      const n=seat.mine||seat.id==='go'?9:seat.id==='sea-battle'?10:seat.id==='gomoku'?15:8;
      const offset={ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1};
      if(Object.hasOwn(offset,e.key)){
        e.preventDefault();
        hover=hover<0?Math.floor((n*n+n)/2):clamp(hover+offset[e.key],0,n*n-1);
        seat.model.hover(hover);request();
        const cell=boardEl.querySelector('[data-grid-index="'+hover+'"],[data-cell="'+hover+'"]');
        if(cell)boardEl.firstChild.setAttribute('aria-label',cell.getAttribute('aria-label'));
        return true;
      }
      if(hover>=0&&['Enter',' ','f'].includes(e.key)){
        e.preventDefault();press?.(hover,e.key==='f');return true;
      }
      return false;
    },
    surface(el,click){
      boardEl=el;press=click;
      place.dataset.playing=seat.id;
      place.dataset.type=seat.model?'solid':seat.cab?'crt':'table';
      if(seat.model)el.classList.add('pa-reader');
      request();
    },
    update(view,instant,action,shot){seat.model?.update(view,instant||reduced(),action,shot);request();},
    close(){
      closed=true;cancelAnimationFrame(frame);resize.disconnect();
      document.removeEventListener('visibilitychange',request);document.removeEventListener('stationmotion',request);
      for(const room of rooms.values())room.model?.dispose?.();release(scene);lease.release();
    }};
}
