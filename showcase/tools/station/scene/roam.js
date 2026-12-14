import {clearPath} from './districts.js';
// World coordinates in metres. The existing atrium opens onto the south end
// of a crossing. The three new rooms share real doorways with that crossing.
const pi=Math.PI,limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const wings={
  orrery:[0,8.06,31.55,-.045,pi,76],
  gardens:[18.3,3.4,46,-.038,-pi/2,80],
  reef:[0,9.92,64.55,.245,pi,76],
  club:[-18.28,3.28,46,-.083,pi/2,72]
};
export const areaAt=(x,z)=>z<30?'atrium':z>62?'reef':x>16?'gardens':x< -16?'club':'orrery';
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function accessible(x,z,y=5){
  if(!clearPath(areaAt(x,z),x,y,z))return false;
  const ax=Math.abs(x),az=Math.abs(z-46);
  if(z<=28.9){
    // Leave room for the decks, both bridge spans and the pendant lights.
    if(ax>14.5||z< -17.6)return false;
    if(ax>11.5||z< -15.5){
      for(const h of [4.6,9.2,13.8])if(y>h-.94&&y<h+.48)return false;
    }
    if(y>8.24&&y<9.62&&Math.abs(z+11.25-x*.078)<1.55)return false;
    if(y>12.85&&y<14.23&&Math.abs(z-13.12-x*.01)<1.61)return false;
    if(y>10.42&&Math.hypot(ax-8.9,z+1)<1.94)return false;
    if(y>7.25&&y<12&&Math.hypot(ax-10.9,z+8)<1.45)return false;
    if(y>12.1&&Math.hypot(ax-10,z-18.7)<1.55)return false;
    return true;
  }
  if(ax<6.3&&(Math.abs(z-30)<1.6||Math.abs(z-62)<1.6))return y<15.1;
  if(az<6.3&&Math.abs(ax-16)<1.6)return y<15.1;
  if(z>=63.2)return y<5.5?z<=87&&ax<=9:z<=90.3&&ax<=11.8;
  if(x>=17.2){
    if(Math.hypot(x-43.88,z-46)<4.7)return false;
    if(y<10&&az>5.6){
      for(let j=-1;j<=1;j++){
        if(Math.hypot(az-(j===0?8.7:10.2),x-32-j*10-Math.sign(z-46)*.78)<(y>4?3.6:1.4))return false;
      }
    }
    return x<=45.5&&az<=13.6;
  }
  if(x<=-17.2)return x>=(y<4.5?-35.6:-43)&&az<=(y>=5.5&&y<9?9.8:12.6);
  if(Math.hypot(x,z-46,y-11.42)<3.2)return false;
  return ax<=14.4&&az<=14.4;
}
// Resolve axes separately to slide along the wall and subdivide fast gestures
// so a dropped frame or wide drag can never skip a wall.
export function travel(p,side,forward,rise,pass=accessible){
  const s=Math.sin(p[4]),c=Math.cos(p[4]);
  const steps=Math.max(1,Math.ceil(Math.hypot(side,forward,rise)*3));
  const dx=(side*c-forward*s)/steps,dz=(-side*s-forward*c)/steps;
  for(let i=0;i<steps;i++){
    if(pass(p[0]+dx,p[2],p[1]))p[0]+=dx;
    if(pass(p[0],p[2]+dz,p[1]))p[2]+=dz;
    if(pass!==accessible)continue;
    const y=limit(p[1]+rise/steps,1.85,16.25);
    if(pass(p[0],p[2],y))p[1]=y;
  }
}
// Dragging remains available on touch. A free mouse now steers directly;
// at the side edges keep turning to allow a full circle on a short screen.
export function cursorTurn(dx,dy,width,height,fov){
  const gain=fov*Math.PI/180*1.57/Math.max(340,height);
  return [-limit(dx,-width*.24,width*.24)*gain,-limit(dy,-height*.21,height*.21)*gain];
}
export function edgeTurn(x,y){
  if(y<.18||y>.75)return 0;
  const distance=Math.min(x,1-x),r=limit(1-distance/.052,0,1);
  return r?(x<.5?1:-1)*r*r*1.86:0;
}
export function roam(root,p,enabled,redraw,reset,walking=()=>null){
  function move(x,z,y){
    const street=walking();
    travel(p,x,z,street?0:y,street?.canStep);
  }
  const held=new Set(),touches=new Map();
  const binds=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Equal','Minus','Home','KeyR'];
  let stick,vertical,stamp=0,fast=false,sprint=false;
  const look=(x,y)=>{p[4]=wrap(p[4]+x);p[3]=limit(p[3]-y,-1.26,1.38);};
  const zoom=factor=>{p[5]=limit(p[5]*factor,24,90);};
  let lastMouse=null,edge=0;
  function leaveView(){lastMouse=null;edge=0;}
  const moving=()=>!!(held.size||stick||vertical||edge);
  const locked=()=>document.pointerLockElement?.classList.contains('cs-glass')&&root.contains(document.pointerLockElement);
  let released=-Infinity;
  function stop(){
    leaveView();
    if(locked())document.exitPointerLock();
    if(stick)stick.pad.removeAttribute('style');
    sprint=false;
    root.querySelector('.sv-sprint')?.setAttribute('aria-pressed','false');
    held.clear();touches.clear();stick=vertical=null;stamp=0;fast=false;
    root.querySelector('.cs-dragging')?.classList.remove('cs-dragging');
  }
  function step(now){
    if(!moving()||!enabled()){stamp=0;return;}
    const dt=stamp?limit((now-stamp)/1000,0,.075):1/60;stamp=now;
    const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
    const x=axis('KeyD','KeyA')+(stick?.x||0),z=axis('KeyW','KeyS')-(stick?.y||0);
    const d=dt*(walking()?(fast||sprint?10.4:4.6):(fast?17:8))/Math.max(1,Math.hypot(x,z));
    move(x*d,z*d,dt*6*(axis('KeyE','KeyQ')+(vertical?.v||0)));
    look(dt*(edge+1.85*axis('ArrowLeft','ArrowRight')),dt*1.32*axis('ArrowUp','ArrowDown'));
    zoom(Math.exp(dt*axis('Minus','Equal')));
    return true;
  }
  const editable=target=>target.closest?.('input,select,textarea,[contenteditable=true],[role=dialog]');
  window.addEventListener('keydown',e=>{
    if(e.key==='Shift'&&enabled())fast=true;
    if(e.defaultPrevented||!enabled()||e.metaKey||e.ctrlKey||e.altKey||editable(e.target))return;
    if(walking()&&e.code==='Space'){
      if(e.target.closest?.('button,a,summary')&&e.target.matches(':focus-visible'))return;
      e.preventDefault();
      if(!e.repeat){walking().jump(p);redraw();}
      return;
    }
    if(!binds.includes(e.code))return;
    e.preventDefault();
    if(e.code==='Home'||e.code==='KeyR'){if(!e.repeat){leaveView();reset();}return;}
    if(walking()&&e.code==='KeyE'){
      if(!e.repeat)walking().ride?.(p);
      redraw();return;
    }
    if(!held.has(e.code)){held.add(e.code);fast=e.shiftKey;redraw();}
  });
  window.addEventListener('keyup',e=>{
    fast=e.shiftKey;
    if(held.delete(e.code)&&!moving()){if(!stamp&&enabled())stepTap(e.code);stamp=0;}
  });
  // A quick tap can start and finish before a slow GPU paints its next frame.
  function stepTap(code){
    held.add(code);step(performance.now());held.delete(code);redraw();
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  function steer(e){
    const box=stick.pad.getBoundingClientRect(),x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    const r=box.width*.32,d=Math.max(r,Math.hypot(x,y));
    stick.x=x/d;stick.y=y/d;
    stick.pad.style.setProperty('--sx',stick.x*r+'px');
    stick.pad.style.setProperty('--sy',stick.y*r+'px');
  }
  root.addEventListener('pointerdown',e=>{
    leaveView();
    if(!enabled()||locked()||e.button>2)return;
    const pad=e.target.closest('.cs-stick,.cs-glass,[data-rise]');
    if(!pad)return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    if(pad.matches('.cs-stick')){
      stick={id:e.pointerId,pad};steer(e);
    }else if(pad.dataset.rise){
      vertical={id:e.pointerId,v:Number(pad.dataset.rise)};
      move(0,0,vertical.v*.23);
    }else{
      pad.classList.add('cs-dragging');
      touches.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button!==0||(!walking()&&e.shiftKey)});
    }
    redraw();
  });
  // Mouse capture is optional and only starts from the explicit button.
  // Losing focus, leaving the scene or Escape returns the system cursor.
  function releaseMouse(){
    leaveView();
    const b=root.querySelector('.sv-mouse');
    if(!b)return;
    if(b.getAttribute('aria-pressed')==='true'&&!locked())released=performance.now();
    b.setAttribute('aria-pressed',String(!!locked()));
    b.textContent=locked()?'Esc to release':'Lock cursor';
  }
  function noCapture(){
    const b=root.querySelector('.sv-mouse');
    if(b)b.hidden=true;
  }
  document.addEventListener('pointerlockchange',releaseMouse);
  document.addEventListener('pointerlockerror',noCapture);
  document.addEventListener('mousemove',e=>{
    if(!locked()||!enabled()||!walking())return;
    const speed=p[5]*.000042;
    look(-e.movementX*speed,-e.movementY*speed);redraw();
  });
  root.addEventListener('click',e=>{
    if(walking()&&e.detail)e.target.closest('button')?.blur();
    const action=e.target.closest('.sv-jump,.sv-sprint');
    if(action&&enabled()&&walking()){
      if(action.matches('.sv-jump'))walking().jump(p);
      else {sprint=!sprint;action.setAttribute('aria-pressed',String(sprint));}
      if(e.detail)action.blur();
      redraw();return;
    }
    if(e.target.closest('.sv-mouse')&&enabled()&&walking()){
      try{root.querySelector('.cs-glass').requestPointerLock()?.catch(noCapture);}
      catch{noCapture();}
      return;
    }
    const lift=e.target.closest('[data-rise]');
    if(lift&&e.detail===0&&enabled()){move(0,0,Number(lift.dataset.rise));redraw();}
  });
  root.addEventListener('pointerout',e=>{
    if(e.pointerType==='mouse'&&e.target.matches('.cs-glass'))leaveView();
  });
  root.addEventListener('pointermove',e=>{
    if(!enabled()||locked()){leaveView();return;}
    if(e.pointerType==='mouse'&&!e.buttons&&walking()){
      const view=e.target.closest('.cs-glass');
      if(!view||performance.now()-released<225||root.querySelector('.sv-plan[aria-expanded=true]')){
        leaveView();return;
      }
      const {left,top,width,height}=view.getBoundingClientRect();
      const x=e.clientX-left,y=e.clientY-top;
      if(lastMouse){
        const dx=x-lastMouse.x,dy=y-lastMouse.y;
        look(...cursorTurn(dx,dy,width,height,p[5]));
        edge=edgeTurn(x/width,y/height);
        if(dx||dy||edge)redraw();
      }
      lastMouse={x,y};return;
    }
    if(stick?.id===e.pointerId){steer(e);return;}
    const pt=touches.get(e.pointerId);
    if(!pt)return;
    const dx=e.clientX-pt.x,dy=e.clientY-pt.y;
    const other=[...touches.values()].find(o=>o!==pt);
    if(other){
      const dist=(x,y)=>Math.max(12,Math.hypot(other.x-x,other.y-y));
      zoom(dist(pt.x,pt.y)/dist(e.clientX,e.clientY));
    }
    const gain=other ? .009 : .018;
    if(other||pt.pan)move(-dx*gain,walking()?dy*gain:0,dy*gain);
    else{
      const speed=p[5]*.045/Math.max(360,e.target.clientHeight);
      if(walking()&&e.pointerType==='mouse')look(...cursorTurn(dx,dy,e.target.clientWidth,e.target.clientHeight,p[5]));
      else if(walking())look(-dx*speed,-dy*speed);else look(dx*speed,dy*speed);
    }
    pt.x=e.clientX;pt.y=e.clientY;redraw();
  });
  function end(e){
    if(stick?.id===e.pointerId){stick.pad.removeAttribute('style');stick=null;}
    if(vertical?.id===e.pointerId)vertical=null;
    if(touches.delete(e.pointerId)&&!touches.size)e.target.classList.remove('cs-dragging');
    if(!moving())stamp=0;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,end);
  root.addEventListener('contextmenu',e=>{if(enabled()&&e.target.closest('.cs-glass'))e.preventDefault();});
  root.addEventListener('wheel',e=>{
    if(!enabled()||e.ctrlKey||e.metaKey||!e.target.closest('.cs-glass,.cs-floor'))return;
    e.preventDefault();
    zoom(Math.exp(limit(e.deltaY*(e.deltaMode ? .04 : .0016),-.45,.45)));redraw();
  },{passive:false});
  return {stop,step,moving,captured:()=>locked()||performance.now()-released<225};
}
