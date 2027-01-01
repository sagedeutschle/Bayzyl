const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ballLock=[false,false],supportsTouch=matchMedia('(any-pointer:coarse)');
let screens=[],split=false,training=false,labels=[];
export function changeField(mode,id,kind){
  const game=id==='gravball'&&['play','paused','result'].includes(mode);
  split=game&&kind==='couch';training=game&&kind==='practice';
  document.body.classList.toggle('stadium',game);
  document.body.classList.toggle('training',training);
  $('free').hidden=mode!=='menu'||id!=='gravball';
  $('matchNow').hidden=!training;
  $('garageBack').hidden=!training;
  $('football').hidden=!game;
  $('camToggle').hidden=!game||split;
  $('drift').hidden=!game;
  $('meters').hidden=training||mode==='menu'||mode==='station';
  $('brake').textContent=game?'Jump':'Brake';
  if(!game)ballLock.fill(false);
  $('camToggle').setAttribute('aria-pressed',String(ballLock[0]));
  if(!game||!split)$('edge1').hidden=true;
}
export function toggleCam(i=0){
  ballLock[i]=!ballLock[i];if(!i)$('camToggle').setAttribute('aria-pressed',String(ballLock[i]));
}
$('camToggle').onclick=()=>{toggleCam();$('camToggle').blur()};
export function sizeField(w,h,view){
  const row=w>h*1.26;
  const sw=split&&row?Math.floor(w/2):w,sh=split&&!row?Math.floor(h/2):h;
  screens=split?(row?[[0,0,sw,sh],[sw,0,sw,sh]]:[[0,sh,sw,sh],[0,0,sw,sh]]):[[0,0,w,h]];
  $('divider').hidden=!split;$('divider').className=row?'row':'column';
  view.resize(sw,sh);
  labels=[...$('hints').children];
}
function arrow(marker,index,rect,total){
  const el=$('edge'+index);
  if(marker.hidden||!Number.isFinite(marker.x+marker.y)){el.hidden=true;return}
  const [x,y,w,h]=rect;
  const angle=Math.atan2(-marker.y*h,marker.x*w),c=Math.cos(angle),s=Math.sin(angle);
  const radius=Math.min((w*.5-33)/(Math.abs(c)||1e-5),(h*.5-(h<360?42:74))/(Math.abs(s)||1e-5));
  el.style.left=(x+w*.5+c*radius)+'px';el.style.top=(total-y-h*.5+s*radius)+'px';
  el.style.setProperty('--direction',angle+'rad');el.hidden=false;
}
export function renderField(r,view,s,side){
  const w=r.domElement.clientWidth,h=r.domElement.clientHeight;
  r.setScissorTest(split);
  for(let k=0;k<screens.length;k++){
    const rect=screens[k],player=split?k:side;
    const {camera,marker}=view.draw(s,player,ballLock[k],split);
    if(split){r.setViewport(...rect);r.setScissor(...rect)}
    r.render(view.scene,camera);
    if(s.pause>0)$('edge'+k).hidden=true;
    else arrow(marker,k,rect,h);
  }
  if(split){r.setScissorTest(false);r.setViewport(0,0,w,h)}
}
export function fieldStats(s,i){
  const p=s.p[i];
  const energy=Math.round(s.energy[i]*100),speed=Math.round(Math.hypot(p.vx,p.vy,p.vz)*3.6);
  miniMap(s,i);
  $('gameType').hidden=training;
  const team=split?'':(i%2?'Pink':'Mint');
  $('gameType').textContent=s.extra?'Overtime':s.size+'v'+s.size+(team?' · '+team:'');
  $('gameType').style.color=split?'white':ink[i%2];
  $('topup').hidden=s.t-p.juice>=48;
  $('topup').textContent=p.full?'Full boost':training?'Small boost':'+12';
  $('dial').hidden=split;
  $('charge').style.setProperty('--amount',energy*2.72+'deg');
  $('charge').style.setProperty('--color',i%2?'var(--pink)':'var(--mint)');
  $('amount').textContent=training?'∞':energy;
  $('speed').textContent=speed+' km/h';
  $('stat').textContent=s.t-s.takeover<135?'Bot joined':split?'':(p.ground?(p.ny<.4?'Wall ride':''):(p.jumps<2&&p.air<1.65?'Jump again':'Airborne'));
  $('stat').hidden=!$('stat').textContent;
  if(training)$('trainingScore').textContent=s.score[0]+(s.score[0]===1?' goal':' goals');
}
export function drawModeHints(key,couch){
  if(couch)return key('WASD · F · G','Mint')+key('Arrows · Space · Enter','Pink');
  return key('WASD','Drive')+key('Shift','Boost')+key('Space','Jump ×2')+key('E','Drift')+key('C','Ball cam')+(training?key('R','Reset'):'');
}

// Keep north pointed at the opposing goal. A white edge identifies the driver.
const radar=$('radar'),ctx=radar.getContext('2d'),ink=['#62f9e4','#ff7192'];
function miniMap(s,i){
  radar.hidden=split||s.practice;
  if(radar.hidden||radar.clientWidth===0)return;
  ctx.setTransform(2,0,0,2,136,172);
  ctx.clearRect(-68,-86,136,172);
  ctx.lineWidth=1.15;ctx.strokeStyle='#b1d1fa7a';ctx.fillStyle='#050f23be';
  ctx.beginPath();ctx.roundRect(-64,-80,128,160,16);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-64,0);ctx.lineTo(64,0);ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.stroke();
  const sign=i%2?-1:1;
  for(const team of [0,1]){
    ctx.fillStyle=ink[team];ctx.fillRect(-14,(team?-1:1)*sign*80-2.4,28,4.8);
  }
  for(let k=0;k<s.locations.length;k++){
    const [x,z,full]=s.locations[k];
    if(full&&!s.pads[k]){ctx.fillStyle='#ffc46d';ctx.fillRect(x*sign-1.7,z*sign-1.7,3.4,3.4)}
  }
  for(const p of s.p){
    ctx.save();ctx.translate(p.x*sign,clamp(p.z,-80,80)*sign);
    ctx.rotate(p.yaw+(sign<0?Math.PI:0));
    ctx.fillStyle=ink[p.side];ctx.strokeStyle=p.seat===i?'white':'#020517';
    ctx.lineWidth=1.5;
    if(p.seat===i)ctx.scale(1.38,1.38);
    ctx.beginPath();ctx.moveTo(0,-6.5);ctx.lineTo(4.8,4.6);ctx.lineTo(0,3);ctx.lineTo(-4.8,4.6);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle='#0c0e22';ctx.fillStyle='#ffda81';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.arc(s.ball.x*sign,s.ball.z*sign,4.65,0,Math.PI*2);ctx.fill();ctx.stroke();
}
