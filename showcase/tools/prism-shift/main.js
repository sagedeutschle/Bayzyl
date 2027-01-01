import * as T from 'three';
import {initial,step,createView} from './shift.js';

const $=id=>document.getElementById(id);
const modal=$('modal'),stage=$('stage'),pad=$('pad'),mode=document.body.dataset;
const touch=matchMedia('(any-pointer:coarse)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const pressed=new Set(),pulses=[false,false],stick={x:0,y:0};
let state,view,renderer,ready=0,last=0,accumulator=0,stickPointer=null;
let audio,sound=false,interrupted=false;

const tones={boost:[112,365],pickup:[744,1210],score:[512,784],finish:[330,990],count:[415,455],go:[556,875]};
function beep(name){
  if(!sound||document.hidden||!tones[name])return;
  const [from,to]=tones[name],t=audio.currentTime,d=name==='finish'?.48:.11;
  const voice=audio.createOscillator(),gain=audio.createGain();
  voice.frequency.setValueAtTime(from,t);voice.frequency.exponentialRampToValueAtTime(to,t+d);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.06,t+.005);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
  voice.connect(gain);gain.connect(audio.destination);voice.start(t);voice.stop(t+d+.01);
}
$('audio').onclick=async()=>{
  if(mode.mode==='play')$('audio').blur();
  try{
    audio??=new AudioContext();await audio.resume();sound=!sound;
    $('audio').setAttribute('aria-pressed',String(sound));
    $('audio').title=sound?'Mute':'Turn sound on';
    $('waves').setAttribute('d',sound?'M17 8q4 4 0 8m3-11q7 7 0 14':'m17 9 5 6m0-6-5 6');
    beep('pickup');
  }catch{$('audio').hidden=true;}
};
function draw(){
  if(interrupted)return;
  view.draw(state);renderer.render(view.scene,view.camera);
}
function resize(){
  if(interrupted||!view)return;
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2,Math.sqrt(2600000/(w*h))));
  renderer.setSize(w,h,false);view.resize(w,h);draw();
}
function center(){
  stickPointer=null;stick.x=stick.y=0;pad.firstElementChild.style.transform='';
}
function clear(){pressed.clear();pulses.fill(false);center();}
function screen(next){
  clear();mode.mode=next;
  const selecting=next==='menu';
  $('station').hidden=$('menu').hidden=!selecting;
  $('meters').hidden=$('hud').hidden=selecting;
  $('pause').hidden=next!=='play';
  $('touch').hidden=next!=='play'||!touch.matches||state.duel;
  $('hints').hidden=touch.matches&&!state.duel;
  $('count').hidden=true;
  last=performance.now();accumulator=0;
}
function dialog(heading,description,choices){
  $('heading').textContent=heading;$('description').textContent=description;
  const area=$('options');area.replaceChildren();
  for(const [label,action] of choices){
    const btn=document.createElement('button');
    btn.textContent=label;btn.onclick=action;area.append(btn);
  }
  area.firstChild.className='primary';
  modal.showModal();area.firstChild.focus();
}
function demoTick(){
  if(state.t>=580)state=initial(132,false);
  const t=state.t,dir=Math.floor(t/47)%4;
  step(state,[{x:[1,0,-1,0][dir],y:[0,-1,0,1][dir],a:t%264===18}]);
}
function menu(){
  modal.close();state=initial(132,false);
  for(let i=0;i<176;i++)demoTick();
  screen('menu');resize();
}
function launch(duel){
  modal.close();document.activeElement?.blur();
  state=initial(crypto.getRandomValues(new Uint32Array(1))[0],duel);ready=90;
  $('first').textContent=duel?'Mint':'You';
  $('second').textContent=duel?'Pink':'CPU';
  $('hints').textContent=duel?'Mint · WASD + F      Pink · Arrows + Space':'WASD / Arrows · Move     Space · Pulse';
  screen('play');hud();resize();beep('count');
}
$('solo').onclick=()=>launch(false);
$('duo').onclick=()=>dialog('Two players','One shared keyboard required.\nMint moves with WASD and pulses with F.\nPink uses the arrows and Space.',[
  ['Start duel',()=>launch(true)],['Back',()=>modal.close()]
]);
const restart=()=>launch(state.duel);
const exit=['Return to Arcade',()=>location.assign('/arcade')];
function pause(){
  if(mode.mode!=='play')return;
  screen('paused');dialog('Paused',state.duel?'Two players':'Solo vs CPU',[
    ['Resume',resume],['Restart',restart],['Choose mode',menu],exit
  ]);
}
function resume(){
  if(interrupted)return;
  modal.close();document.activeElement?.blur();screen('play');hud();
}
$('pause').onclick=pause;
modal.oncancel=e=>{
  e.preventDefault();
  if(mode.mode==='paused')resume();
  else if(mode.mode==='result')menu();
  else modal.close();
};
function result(){
  screen('result');
  const title=state.winner===-1?'Draw':state.duel?(state.winner?'Pink wins':'Mint wins'):(state.winner?'CPU wins':'You win');
  dialog(title,state.score.join('   –   '),[['Play again',restart],['Choose mode',menu],exit]);
}
function hud(){
  const t=Math.ceil(state.left);
  for(let i=0;i<2;i++){
    $('score'+i).textContent=state.score[i];
    $('fuel'+i).style.transform='scaleX('+state.energy[i]+')';
  }
  $('clock').textContent='0:'+String(t).padStart(2,'0');
  $('gold').textContent=t>9?'Gold shifts in '+((t-1)%9+1)+'s':'Final gold';
  const charged=state.energy[0]===1;
  $('act').classList.toggle('charging',!charged);
  $('act').textContent=charged?'Pulse':Math.ceil(4*(1-state.energy[0]))+'s';
  $('count').textContent=ready?Math.ceil(ready/60):'GO';
  $('count').hidden=state.t>=21;
}
function pulse(side){
  if(mode.mode==='play'&&!ready&&state.energy[side]===1)pulses[side]=true;
}
function controls(side){
  const wasd=!side,arrows=state.duel?side:true;
  const has=(w,a)=>(wasd&&pressed.has(w))||(arrows&&pressed.has(a));
  const input={x:Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft')),
    y:Number(has('KeyS','ArrowDown'))-Number(has('KeyW','ArrowUp')),a:pulses[side]};
  if(!state.duel&&stickPointer!==null)Object.assign(input,stick);
  pulses[side]=false;return input;
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||modal.open)return;
  if(mode.mode==='menu'&&e.code==='Enter'&&!e.repeat&&!e.target.closest('button,a'))$('solo').click();
  if(mode.mode!=='play')return;
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)pause();return;}
  if(e.target.closest('button')&&e.code==='Space'&&e.target.matches(':focus-visible'))return;
  if(!/^(Key[WASDF]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code))return;
  e.preventDefault();pressed.add(e.code);
  if(!e.repeat){
    if(e.code==='Space')pulse(state.duel?1:0);
    if(state.duel?e.code==='KeyF':e.code.startsWith('Shift'))pulse(0);
  }
});
window.addEventListener('keyup',e=>pressed.delete(e.code));
function steer(e){
  if(stickPointer!==e.pointerId)return;
  const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const dist=Math.hypot(x,y),k=Math.min(1,r.width*.28/Math.max(1,dist));
  stick.x=Math.abs(x)>Math.max(6,dist*.36)?Math.sign(x):0;
  stick.y=Math.abs(y)>Math.max(6,dist*.36)?Math.sign(y):0;
  pad.firstElementChild.style.transform='translate('+x*k+'px,'+y*k+'px)';
}
pad.onpointerdown=e=>{
  if(stickPointer!==null)return;
  stickPointer=e.pointerId;pad.setPointerCapture(e.pointerId);steer(e);
};
pad.onpointermove=steer;
pad.onlostpointercapture=e=>{if(e.pointerId===stickPointer)center();};
$('act').onpointerdown=()=>pulse(0);
$('act').onclick=e=>{if(!e.detail)pulse(0);};
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();last=performance.now();});
function frame(now){
  requestAnimationFrame(frame);
  const elapsed=Math.min(.2,Math.max(0,(now-last)/1000));last=now;
  if(interrupted||document.hidden||modal.open)return;
  const demo=mode.mode==='menu';
  if(demo&&reduced.matches)return;
  accumulator+=elapsed*60;
  if(accumulator<(demo?3:1))return;
  while(accumulator>=1){
    accumulator--;
    if(demo){demoTick();continue;}
    if(ready){if(--ready===60)beep('count');if(!ready)beep('go');continue;}
    step(state,[controls(0),state.duel?controls(1):null]);
    if(state.event)beep(state.event);
    if(state.over)break;
  }
  if(!demo)hud();
  draw();
  if(state.over)result();
}
$('error').oncancel=e=>e.preventDefault();
try{
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
  stage.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();interrupted=true;pause();
    $('failure').textContent='Graphics interrupted. Waiting for WebGL to restart.';
    $('error').showModal();
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    interrupted=false;$('error').close();resize();
  });
  view=createView();menu();
  $('duo').disabled=$('solo').disabled=false;
  new ResizeObserver(resize).observe(stage);
  requestAnimationFrame(frame);
}catch(error){
  $('error').showModal();console.error(error);
}
