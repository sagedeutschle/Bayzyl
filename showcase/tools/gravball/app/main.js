import {matchPicker} from './fixtures.js';
let teamSize=1;
import {changeField,toggleCam,sizeField,renderField,fieldStats,drawModeHints} from './sports.js';
import {validate} from './replay.js';
import {exportReplay,chooseReplay} from './sharing.js';
let friend=null;
import * as T from 'three';
import * as gravball from '../games/gravball.js';
import * as race from '../games/race.js';
import {createGarage} from './garage.js';
import {cards,icon} from './catalog.js';

const games={gravball,race},ids=Object.keys(games);
const $=id=>document.getElementById(id),body=document.body,modal=$('modal');
const touch=matchMedia('(any-pointer:coarse)');
const views=new Map(),keys=new Set(),stick={x:0,y:0,a:false,brake:false,drift:false};
const queued=[0,0];
let r,view,s,id='gravball',mode='menu',side=0,ready=0,kind='solo';
let last=performance.now(),lag=0,pausedFrom='',mute=true,audio;
let garage,chosenPaint=0x00bfb4;
const inGarage=()=>mode==='menu';
const keyGhost='prismet.orbital.race.v1',ghost=()=>{try{return validate(JSON.parse(localStorage.getItem(keyGhost)))}catch{return null}};
const clock=f=>(f/60).toFixed(2)+' s';
const svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';
const speaker=()=>{$('audio').setAttribute('aria-label',mute?'Unmute':'Mute');$('audio').innerHTML=svg('<path d="M3 9h4l6-5v16l-6-5H3z"/>'+(mute?'<path d="M17 9l5 6m0-6-5 6"/>':'<path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>'))};
function beep(name){
  if(mute||!audio||document.hidden)return;
  const freqs={jump:[221,542],land:[108,45],bounce:[156,74],boost:[112,365],pickup:[744,1210],full:[412,1250],hit:[170,52],score:[512,784],finish:[330,990],count:[415,455],go:[556,875]};
  const pair=freqs[name];if(!pair)return;
  const t=audio.currentTime,d=name==='finish'?.48:name==='score'?.19:.105;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type=name==='hit'?'triangle':'sine';osc.frequency.setValueAtTime(pair[0],t);osc.frequency.exponentialRampToValueAtTime(pair[1],t+d);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.07,t+.005);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+d+.01);
}
$('audio').onclick=()=>{mute=!mute;if(!mute){audio??=new AudioContext();audio.resume();beep('pickup')}speaker()};
speaker();
function resize(){
  if(!r||!view)return;
  if(mode==='menu')body.style.setProperty('--preview-height',Math.max(105,$('pitch').getBoundingClientRect().top-44)+'px');
  const w=Math.max(1,$('stage').clientWidth),h=Math.max(1,$('stage').clientHeight);
  r.setPixelRatio(Math.min(devicePixelRatio||1,1.8,Math.sqrt(2600000/(w*h))||1));
  r.setSize(w,h);if(inGarage())garage.resize(w,h);else if(id==='gravball')sizeField(w,h,view);else view.resize(w,h);draw();
}
function draw(){
  if(!view)return;
  if(inGarage())r.render(garage.scene,garage.camera);
  else if(id==='gravball')renderField(r,view,s,side);
  else {view.draw(s,side);r.render(view.scene,view.camera)}
}
function setGame(next){
  id=next;body.dataset.game=id;document.title=cards[id].title+' · Prismet Overdrive';
  if(!views.has(id))views.set(id,games[id].createView());
  view=views.get(id);view.setPaint?.(chosenPaint);
}
function change(m){
  mode=m;body.dataset.mode=m;
  const menu=m==='menu';
  r.shadowMap.enabled=inGarage();r.toneMappingExposure=inGarage()?.91:id==='gravball'?1.10:1.16;
  $('garage').hidden=!inGarage();
  $('logoName').textContent='Overdrive';
  $('select').hidden=$('station').hidden=!menu;
  $('meters').hidden=$('playbar').hidden=$('pause').hidden=menu;
  if(!menu)$('pause').setAttribute('aria-label','Pause');
  $('pause').textContent='Ⅱ';
  $('touch').hidden=m!=='play'||!touch.matches||kind==='couch';
  changeField(m,id,kind);
  $('call').hidden=true;last=performance.now();lag=0;
}
function clear(){
  queued.fill(0);keys.clear();Object.assign(stick,{x:0,y:0,a:false,brake:false,drift:false});$('pad').firstElementChild.style.transform='';
}
function select(next){
  modal.close();clear();side=0;kind='solo';friend=null;setGame(next);change('menu');
  const c=cards[id];s=games[id].initial(132,false,null);
  $('place').textContent=c.wing;$('title').textContent=c.title;$('rule').textContent=c.rule;
  $('wing').setAttribute('aria-label','Return to Prismet Arcade');
  $('duo').hidden=false;
  $('duo').textContent=id==='gravball'?'Matches':'Replays';
  const best=id==='race'?ghost():null;
  $('controls').innerHTML=id==='gravball'?key('WASD','Drive')+key('Shift','Boost')+key('Space','Jump') : key(id==='race'?'← →':'WASD','Steer')+key('Space',c.hint)+(best?.[0]?'<span>Best '+clock(best[0])+'</span>':'');
  $('solo').firstChild.nodeValue=id==='gravball'?'Quick duel ':best?.[0]?'Race ghost ':'Play solo ';
  for(const b of $('cards').children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
  if(location.hash!=='#'+id)try{history.replaceState(null,'','#'+id)}catch{}
  resize();
}
const key=(k,d)=>'<span><kbd>'+k+'</kbd> '+d+'</span>';
for(const [i,k] of ids.entries()){
  const b=document.createElement('button');b.dataset.id=k;
  b.innerHTML=icon(k)+'<span>'+cards[k].title+'<small>'+({gravball:'Arena soccer',race:'Circuit racing'})[k]+'</small></span><b>0'+(k==='race'?2:k==='shift'?3:1)+'</b>';
  b.onclick=()=>select(k);$('cards').append(b);
}
function launch(type,seed=crypto.getRandomValues(new Uint32Array(1))[0]||1,seat=0){
  modal.close();document.activeElement?.blur();clear();kind=type;side=seat;ready=90;
  if(id==='gravball'){
    s=gravball.initial(seed,type==='couch',type==='practice'?1:teamSize);
    s.humans=[0,...(type==='couch'?[1]:[])];
  }else s=games[id].initial(seed,kind==='couch',kind==='solo'&&id==='race'?(friend||ghost()):null);
  if(type==='practice'){s.practice=true;s.energy.fill(1);ready=0}
  if(id==='gravball')try{history.replaceState(null,'',type==='practice'?'#field':'#gravball')}catch{}
  change('play');
  const c=cards[id],couch=kind==='couch';
  $('who0').textContent=couch?'Mint':side%2?'Mint':'You';
  $('who1').textContent=couch?'Pink':side%2?'You':kind==='solo'?(s.best?'Ghost':'CPU'):id==='gravball'?'Pink':'Rival';
  if(id==='gravball'&&s.size>1){
    $('who0').textContent='Mint';$('who1').textContent='Pink';
  }
  $('act').textContent=c.action;$('brake').hidden=id!=='race'&&id!=='gravball';
  $('act').style.color=side%2?'var(--pink)':'var(--mint)';
  $('hints').innerHTML=id==='gravball'?drawModeHints(key,couch):couch?key('WASD + F','Mint')+key('Arrows + Space','Pink'):key(id==='race'?'← →':'WASD / ↑←↓→','Steer')+key('Space',c.hint)+(id==='race'?key('↓','Brake'):'');
  $('hints').hidden=touch.matches&&!couch;
  $('hints').classList.toggle('splitKeys',couch);
  hud();resize();beep('count');
}
function hud(){
  const racing=id==='race',c=cards[id],t=Math.max(0,Math.ceil(s.left));
  for(let i=0;i<2;i++){
    $('score'+i).textContent=racing?s.score[i]+'/16':s.score[i];
    const charge=id==='gravball'&&s.size>1?s.energy.reduce((e,v,k)=>k%2===i?e+v/s.size:e,0):s.energy[i];
    $('fuel'+i).style.transform='scaleX('+charge+')';
  }
  $('clock').textContent=racing?(s.t/60).toFixed(1):Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  $('stat').hidden=false;
  $('stat').textContent=racing?'Lap '+(s.score[side]<8?1:2)+' / 2   ·   '+Math.round(s.cars[side].v*3.6)+' km/h   ·   '+Math.ceil(s.energy[side]*100)+'% boost':
    '';
  if(id==='gravball')fieldStats(s,side);
  const word=ready>0?Math.ceil(ready/60):s.t<21&&!s.practice?'GO':id==='gravball'&&s.pause>18?(s.scored?'PINK':'MINT')+' +1':'';
  $('call').hidden=!word;$('call').textContent=word;
}
function dialog(title,message,actions){
  modal.classList.remove('fixtures');$('heading').textContent=title;
  const area=$('inside');area.replaceChildren();
  if(message){const p=document.createElement('p');p.textContent=message;area.append(p)}
  actions.forEach(([text,fn],i)=>{
    const b=document.createElement('button');b.className=i?'glass':'cta';b.textContent=text;b.onclick=fn;area.append(b);
  });
  if(!modal.open)modal.showModal();
  area.querySelector('button')?.focus();
  return area;
}
function results(){
  change('result');hud();$('call').hidden=true;draw();
  let title=s.winner===-1?'Draw':kind==='couch'?(s.winner===0?'Mint wins':'Pink wins'):s.winner===side%2?'You win':s.best?'Ghost wins':'Rival wins';
  let detail=cards[id].title+'   ·   '+s.score.join('  –  ');
  if(id==='race'){
    const t=s.cars[side].finish,other=s.cars[1-side].finish;
    detail=(t?'Your time  '+clock(t):'You reached '+s.score[side]+' of 16 gates')+(other?'\n'+(s.best?'Ghost':'Rival')+'  '+clock(other):'');
    const best=ghost();
    const record=kind==='solo'&&t&&(!best||t<best[0])?[t,...s.record]:null;
    if(record)try{localStorage.setItem(keyGhost,JSON.stringify(record));detail+='\nPersonal best saved'}catch{detail+='\nReplay storage unavailable'}
  }
  const more=['Play again',()=>launch(kind)];
  const actions=[more];
  if(id==='race'&&kind==='solo'&&s.cars[0].finish)actions.push(['Save replay file',()=>exportReplay([s.cars[0].finish,...s.record])]);
  actions.push(['Choose game',()=>select(id)]);dialog(title,detail,actions);
}
function pause(){
  if(mode!=='play')return;
  pausedFrom=mode;change('paused');clear();
  dialog('Paused',cards[id].title,[['Resume',resume],['Restart',()=>launch(kind)],['Choose game',()=>select(id)],['Return to Arcade',station]]);
}
function resume(){modal.close();change(pausedFrom||'play');hud()}
modal.addEventListener('cancel',e=>{e.preventDefault();if(mode==='paused')resume();else select(id)});
$('pause').onclick=pause;
$('solo').onclick=()=>{if(id==='gravball')teamSize=1;launch('solo')};
$('free').onclick=()=>launch('practice');
$('matchNow').onclick=()=>{pausedFrom='play';change('paused');clear();roomMenu()};
$('garageBack').onclick=()=>select('gravball');
function roomMenu(){
  if(id==='gravball'){
    const area=dialog('Choose a match','',[]);modal.classList.add('fixtures');
    matchPicker(area,teamSize,n=>teamSize=n,()=>launch('solo'),()=>launch('couch'),
      ()=>{if(mode==='paused')resume();else select(id)});
    return;
  }
  const opts=[];
  if(id==='race'){
    const best=ghost();
    if(best)opts.push(['Save best replay',()=>exportReplay(best)]);
    opts.push(['Race a replay',()=>chooseReplay(tape=>{
      if(!modal.open||mode!=='menu'||id!=='race')return;
      dialog('Ghost race','Time to beat  '+clock(tape[0]),[['Start race',()=>{friend=tape;launch('solo')}],['Back',roomMenu]]);
    },()=>dialog('Invalid replay','Choose a Slipstream replay file saved after a full race.',[['Back',roomMenu]]))]);
  }
  opts.push(['Back',()=>select(id)]);
  dialog('Race a replay','Load a Slipstream replay to race another driver’s best time.',opts);
}
$('duo').onclick=roomMenu;
function unpack(v){return{x:((v>>1)&1)-(v&1),y:((v>>3)&1)-((v>>2)&1),a:!!(v&16),j:!!(v&32),d:!!(v&64)}}
function mask(i=0){
  const has=k=>keys.has(k);
  const wasd=kind!=='couch'||!i,arrows=kind!=='couch'||i;
  const left=(wasd&&has('KeyA'))||(arrows&&has('ArrowLeft'))||stick.x<0,right=(wasd&&has('KeyD'))||(arrows&&has('ArrowRight'))||stick.x>0;
  const up=(wasd&&has('KeyW'))||(arrows&&has('ArrowUp'))||stick.y<0,down=(wasd&&has('KeyS'))||(arrows&&has('ArrowDown'))||stick.y>0||(id!=='gravball'&&stick.brake);
  const foot=id==='gravball',couch=kind==='couch';
  const a=couch?has(i?'Space':'KeyF'):stick.a||(!foot&&has('Space'))||has('ShiftLeft')||has('ShiftRight');
  const jump=foot&&(couch?has(i?'Enter':'KeyG'):has('Space')||stick.brake);
  const drift=foot&&(has(couch&&i?'Slash':'KeyE')||stick.drift);
  return (left?1:0)|(right?2:0)|(up?4:0)|(down?8:0)|(a?16:0)|(jump?32:0)|(drift?64:0);
}
function queueAction(i=0,bit=16){
  if(mode==='play'&&!ready)queued[i]|=bit;
}
function nextKeys(i=0){
  const v=mask(i)|queued[i];queued[i]=0;
  return unpack(v);
}
window.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(mode==='menu'){
    const delta=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;
    if(delta){e.preventDefault();select(id==='gravball'?'race':'gravball')}
    if(e.code==='Enter'&&!e.repeat&&!e.target.closest('button'))$('solo').click();
    return;
  }
  if(mode!=='play')return;
  if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause();e.preventDefault();return}
  if(id==='gravball'&&['KeyC','Period','KeyR'].includes(e.code)){
    e.preventDefault();
    if(!e.repeat){
      if(e.code==='KeyR'&&s.practice)gravball.kickoff(s);
      else if(e.code==='KeyC'||kind==='couch'&&e.code==='Period')toggleCam(e.code==='Period'?1:0);
    }
    return;
  }
  if(!/^(Key[WASDFGE]|Arrow(Left|Up|Down|Right)|Space|Enter|Slash|Shift(Left|Right))$/.test(e.code))return;
  e.preventDefault();
  if(!e.repeat){
    if(kind==='couch'){
      if(e.code==='KeyF')queueAction(0);
      if(e.code==='Space')queueAction(1);
      if(id==='gravball'&&e.code==='KeyG')queueAction(0,32);
      if(id==='gravball'&&e.code==='Enter')queueAction(1,32);
    }else if(e.code==='Space')queueAction(0,id==='gravball'?32:16);
    else if(e.code.startsWith('Shift'))queueAction();
  }
  keys.add(e.code);
});
window.addEventListener('keyup',e=>{keys.delete(e.code);});
window.addEventListener('blur',clear);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(mode==='play')pause()}last=performance.now()});
const pad=$('pad');
function move(e){
  if(!pad.hasPointerCapture(e.pointerId))return;
  const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
  const length=Math.hypot(x,y),k=Math.min(1,b.width*.29/Math.max(length,1));
  stick.x=Math.abs(x)>Math.max(6,length*.36)?Math.sign(x):0;stick.y=Math.abs(y)>Math.max(6,length*.36)?Math.sign(y):0;
  pad.firstElementChild.style.transform=`translate(${x*k}px,${y*k}px)`;
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);move(e)};pad.onpointermove=move;
pad.onlostpointercapture=()=>{stick.x=stick.y=0;pad.firstElementChild.style.transform='';};
for(const [name,button] of [['a','act'],['brake','brake'],['drift','drift']]){
  const el=$(button);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);stick[name]=true;if(name==='a')queueAction();if(name==='brake'&&id==='gravball')queueAction(0,32);};el.onlostpointercapture=()=>{stick[name]=false;};
}
function advance(input){
  games[id].step(s,input);
  if(id==='gravball'&&s.p[side].juice===s.t)beep(s.p[side].full?'full':'pickup');
  else if(s.event&&s.event!=='pickup')beep(s.event);
  else if(s.event&&id!=='gravball')beep(s.event);
  if(s.over)results();
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.2,Math.max(0,(now-last)/1000));last=now;
  if(document.hidden)return;
  if(mode==='menu'){
    if(!modal.open&&garage.update(dt))draw();
    return;
  }
  if(mode!=='play')return;
  lag+=dt*60;
  while(lag>=1&&mode==='play'){
    lag--;
    if(ready){if(--ready===60)beep('count');if(!ready)beep('go');continue}
    advance([nextKeys(),kind==='couch'?nextKeys(1):null]);
  }
  if(mode==='play'){hud();draw()}
}
function station(){location.assign('/arcade')}
$('station').onclick=station;
$('wing').onclick=station;
window.addEventListener('resize',resize);
try{
  r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.16;
  $('stage').append(r.domElement);
  r.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();if(mode==='play')pause();
    $('error').textContent='Graphics interrupted. Waiting for WebGL to restart.';$('error').hidden=false;
  });
  r.domElement.addEventListener('webglcontextrestored',()=>{$('error').hidden=true;resize()});
  r.shadowMap.type=T.PCFShadowMap;
  garage=createGarage(r,hex=>{chosenPaint=hex;for(const v of views.values())v.setPaint?.(hex)},beep);
  const hash=location.hash.slice(1);
  select(ids.includes(hash)?hash:'gravball');
  if(hash==='field'||!hash)launch('practice');
  if(hash==='match')launch('solo');
  if(hash==='play')roomMenu();
  if(/^([123])v\1$/.test(hash)){teamSize=Number(hash[0]);launch('solo')}
  document.fonts.ready.then(resize);
  requestAnimationFrame(frame);
}catch(e){$('error').hidden=false;console.error(e)}
