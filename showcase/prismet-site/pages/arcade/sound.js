import {arcadeScore,arcadeAmbience} from './score.js';
import {arcadeEffects} from './effects.js';
// One listener for the whole station. The score, environment and short
// effects have independent buses. Nothing constructs a device on page load.
export function stationLevels(value){
  const settings={music:57,ambience:68,effects:82};
  for(const name of Object.keys(settings)){
    const level=value?.[name];
    if(Number.isFinite(level))settings[name]=Math.round(Math.max(0,Math.min(100,level)));
  }
  return settings;
}
export function stationRoom(vista,atTable){
  if(atTable)return 'table';
  if(['station','projects','products','marketing','money','agents','machines'].includes(vista))return vista;
  if(vista==='reef')return 'aquarium';
  return ['atrium','bridge','penthouse','orrery','gardens','club','aquarium'].includes(vista)?vista:'directory';
}

// Train rides and the shopping promenade change what surrounds the listener
// without restarting the band in the room they are still travelling through.
export function stationSurroundings(room,trip){
  if(room==='table')return room;
  if(trip==='ride')return 'train';
  if(trip==='walk')return 'bridge';
  if(trip==='shops')return 'products';
  return room;
}

export function createStationSound(stationRoot,casinoRoot,stationScore,stationAcoustics){
  // Reuse the existing opt-out, including tabs still running the older casino.
  const muteKey='prismet.arcade.station.casino-muted.v1',mixKey='prismet.arcade.station.mix.v1';
  let muted=false,levels=stationLevels(),ctx,master,buses,page='',wanted='',surroundings='';
  const layers=new Map(),cues=new Set();
  let arcadeDock;
  let stopFoley,blocked=false,parked=false,unlocked=false,atStop=false,switchTimer,sleepTimer;
  try{muted=localStorage.getItem(muteKey)==='1';levels=stationLevels(JSON.parse(localStorage.getItem(mixKey)));}catch{}
  const controls=document.createElement('div'),panel=document.createElement('div');
  controls.className='st-audio';
  controls.innerHTML='<button type="button" data-act="sound" aria-label="Station sound">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path class="sa-state"/></svg><span>Sound</span></button>'+
    '<button type="button" data-act="mixer" aria-label="Sound levels" title="Sound levels" aria-controls="station-levels" aria-expanded="false">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/></svg></button>';
  const [power,mixer]=controls.children;
  panel.id='station-levels';panel.hidden=true;
  panel.setAttribute('role','group');panel.setAttribute('aria-label','Sound levels');
  for(const [key,name] of Object.entries({music:'Music',ambience:'Ambience',effects:'Effects'})){
    const label=document.createElement('label');
    label.innerHTML=name+'<input type="range" min="0" max="100" data-channel="'+key+'" aria-label="'+name+' volume"><output></output>';
    panel.append(label);
  }
  const inputs=panel.querySelectorAll('input');
  function refresh(){
    const playing=ready();
    power.setAttribute('aria-pressed',String(playing));
    power.title=blocked?'Sound unavailable. Try again':playing?'Mute sound':'Play sound';
    power.setAttribute('aria-label',power.title);
    power.querySelector('.sa-state').setAttribute('d',playing?'M16 8q4 4 0 8M19 5q7 7 0 14':muted||blocked?'M16 9l6 6m0-6-6 6':'M16 8l6 4-6 4z');
    for(const input of inputs){
      const n=levels[input.dataset.channel];
      input.value=n;
      input.setAttribute('aria-valuetext',n+'%');
      input.nextElementSibling.textContent=n+'%';
    }
  }
  function mix(open){
    panel.hidden=!open;
    mixer.setAttribute('aria-expanded',String(open));
    if(open){
      if(panel.getBoundingClientRect().top<0)panel.scrollIntoView({block:'center'});
      inputs[0].focus({preventScroll:true});
    }
  }
  mixer.onclick=()=>mix(panel.hidden);
  panel.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();mix(false);mixer.focus();}
  };
  function apply(){
    if(buses)for(const key of Object.keys(levels))buses[key].gain.setTargetAtTime(levels[key]/100,ctx.currentTime,.016);
    refresh();
  }
  panel.oninput=e=>{
    const key=e.target.dataset.channel;
    if(!Object.hasOwn(levels,key))return;
    levels[key]=+e.target.value;
    if(!muted&&!ready())unlock();
    apply();
    try{localStorage.setItem(mixKey,JSON.stringify(levels));}catch{}
  };
  panel.onchange=e=>{if(e.target.dataset.channel==='effects')bell([74,81],.09);};
  controls.addEventListener('click',e=>e.stopPropagation());
  power.onclick=()=>{
    muted=ready();
    try{localStorage.setItem(muteKey,muted?'1':'0');}catch{}
    if(muted)rest();
    else{unlock();bell([62,69,76],.10);}
    refresh();
  };
  window.addEventListener('storage',e=>{
    if(e.key===muteKey||e.key===null){
      muted=e.newValue==='1';
      if(muted)rest();
      else resume();
    }
    if(e.key===mixKey||e.key===null){
      try{levels=stationLevels(JSON.parse(e.newValue));}catch{return;}
      apply();
    }
    refresh();
  });

  function ready(){return !!(ctx&&unlocked&&!muted&&!blocked&&!parked&&page&&!document.hidden);}
  function connect(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    const device=new Audio({latencyHint:'interactive'});
    try{
      const output=device.createGain(),channels={};
      // A gentle peak ceiling for overlapping room tails, card deals and chimes.
      const ceiling=device.createWaveShaper();
      ceiling.curve=Float32Array.from({length:2049},(_,i)=>.9*Math.tanh((i-1024)/922));
      output.gain.value=0;
      output.connect(ceiling);ceiling.connect(device.destination);
      for(const key of Object.keys(levels)){
        const node=device.createGain();node.gain.value=levels[key]/100;
        node.connect(output);channels[key]=node;
      }
      ctx=device;master=output;buses=channels;
    }catch(e){device.close().catch(()=>{});throw e;}
  }
  function failed(){
    blocked=true;unlocked=false;rest();refresh();
  }
  function resume(){
    if(!unlocked||!page||document.hidden||document.body.hidden||muted||blocked)return;
    clearTimeout(sleepTimer);
    parked=false;
    try{
      if(ctx.state!=='running')ctx.resume().catch(failed);
      master.gain.setTargetAtTime(.80,ctx.currentTime,.026);
      change();
    }catch{failed();}
    refresh();
  }
  function unlock(){
    if(!page||muted||document.hidden)return;
    if(ready()&&ctx.state==='running')return;
    try{
      if(!ctx)connect();
      blocked=false;unlocked=true;
      resume();
    }catch{failed();}
  }
  function finish(channel,fade){
    const old=layers.get(channel);
    if(!old)return;
    layers.delete(channel);
    const t=ctx.currentTime,end=t+fade,param=old.bus.gain;
    const value=param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(value,t);param.linearRampToValueAtTime(0,end);
    try{old.source.stop(end);}catch{}
    setTimeout(()=>old.bus.disconnect(),fade*1000+100);
  }
  function rest(){
    clearTimeout(switchTimer);clearTimeout(sleepTimer);
    parked=true;stopFoley?.();arcadeDock?.cancel();
    if(ctx){
      master.gain.setTargetAtTime(0,ctx.currentTime,.007);
      for(const channel of layers.keys())finish(channel,.04);
      for(const osc of cues)osc.stop(ctx.currentTime+.04);
      cues.clear();
      sleepTimer=setTimeout(()=>{if(parked&&ctx.state==='running')ctx.suspend().catch(()=>{});},85);
    }
    refresh();
  }
  function change(){
    clearTimeout(switchTimer);
    if(!ready()||!wanted)return;
    const t=ctx.currentTime+.025;
    for(const [name,scene,create] of [['music',wanted,stationScore],['ambience',surroundings,stationAcoustics]]){
      if(layers.get(name)?.scene===scene)continue;
      const fading=layers.has(name);
      finish(name,1.2);
      const bus=ctx.createGain();
      bus.gain.setValueAtTime(0,ctx.currentTime);
      bus.gain.linearRampToValueAtTime(1,t+(fading ? .9 : .32));
      bus.connect(buses[name]);
      try{
        const arcade=scene==='arcade'||scene.startsWith('arcade-');
        const synth=arcade?(name==='music'?arcadeScore:arcadeAmbience):create;
        const source=synth(ctx,bus,scene,t);
        layers.set(name,{scene,source,bus});
        if(scene==='train')source.arrival?.(atStop);
      }catch{bus.disconnect();}
    }
    if(!layers.size)failed();
  }
  function visit(next,background=next){
    if(arcadeDock&&next!=='arcade'&&!next?.startsWith('arcade-'))return;
    if(!page||!next||(next===wanted&&background===surroundings))return;
    if(background==='train')atStop=false;
    wanted=next;surroundings=background;
    // Ignore transient camera positions during a rebuild or fast transfer.
    clearTimeout(switchTimer);
    switchTimer=setTimeout(change,page==='casino'?150:55);
  }
  function arrival(at){
    if(wanted!=='train'||atStop===at)return;
    atStop=at;
    const current=layers.get('ambience');
    if(!ready()||current?.scene!=='train')return;
    current.source.arrival(at);
    if(at)bell([74,69],.14);
  }

  // Tuned ceramic transients with a faint inharmonic rim. Keep them separate
  // from card voices so a casino redraw never cancels the station's score.
  let lastCue=-1;
  function bell(notes,gap){
    if(!ready()||!levels.effects||ctx.currentTime-lastCue<.22)return;
    lastCue=ctx.currentTime;
    notes.forEach((note,i)=>{
      const t=ctx.currentTime+.018+i*gap;
      for(const [ratio,amp,decay] of [[1,.068,.65],[2.008,.017,.36],[3.95,.007,.12]]){
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.frequency.value=440*2**((note-69)/12)*ratio;
        gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(amp,t+.009);
        gain.gain.exponentialRampToValueAtTime(.00001,t+decay);
        osc.connect(gain);gain.connect(buses.effects);
        cues.add(osc);
        osc.onended=()=>{cues.delete(osc);osc.disconnect();gain.disconnect();};
        osc.start(t);osc.stop(t+decay+.01);
      }
    });
  }
  function interact(e){
    if(!e.isTrusted||!page||!e.target?.closest||e.target.closest('input,select,textarea,[role=dialog],.st-audio,#station-levels,[data-act=motion],[data-camera=pause]'))return;
    if(e.type==='keydown'&&!stationRoot.contains(e.target)&&!casinoRoot.contains(e.target)&&
      (page!=='casino'||e.target!==document.body||!casinoRoot.querySelector('.cs-grand:not(.cs-at-table)')))return;
    if(e.type==='keydown'&&(e.repeat||e.metaKey||e.altKey||e.ctrlKey||!['w','a','s','d','q','e','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key)))return;
    unlock();
    if(e.type==='click'){
      const target=e.target.closest('button,a,[data-pin]');
      if(!target)return;
      if(target.matches('[data-camera=deck]'))bell(wanted==='lower'?[62,69]:[69,62],.115);
      else if(target.matches('[data-camera=ride],[data-trip-choice=ride]'))bell([62,65,69],.09);
      else if(target.matches('[data-trip-choice=shops],[data-trip-choice=next]'))bell([76,81],.07);
      else if(target.matches('[data-wing],#walk,[data-deck],[data-pin],[data-vista-choice],.st-disembark,.st-casino,[data-game]'))bell([69,76],.073);
    }
  }
  for(const root of new Set([stationRoot,casinoRoot])){
    root.addEventListener('click',interact,true);
    root.addEventListener('pointerup',e=>{
      if(e.target.closest('.cs-glass,.cs-stick,.st-space'))interact(e);
    },true);
  }
  document.addEventListener('keydown',interact,true);
  document.addEventListener('visibilitychange',()=>document.hidden?rest():resume());
  window.addEventListener('pagehide',rest);
  window.addEventListener('pageshow',resume);
  const observer=new MutationObserver(()=>readRoom());
  function readRoom(){
    const room=casinoRoot.querySelector('.cs-room');
    if(page!=='casino'||!room)return;
    const area=stationRoom(room.dataset.vista,room.classList.contains('cs-at-table'));
    visit(area,stationSurroundings(area,room.dataset.trip));
  }
  function casino(room,stop){
    stopFoley=stop;
    room.querySelector('.cs-head>div').append(controls);
    observer.disconnect();observer.observe(room,{attributes:true,attributeFilter:['data-vista','data-trip']});
    readRoom();
  }
  function show(next){
    if(next===page)return;
    observer.disconnect();stopFoley=null;
    page=next;mix(false);controls.remove();panel.remove();
    if(!page){wanted='';rest();return;}
    stationRoot.before(panel);
    if(next==='station')document.getElementById('audioDock').after(controls);
    visit(page.startsWith('arcade-')?page:page==='station'?'station':'atrium');
    if(parked)resume();
    refresh();
  }
  // Keep one audio clock and the player's existing mix while a cabinet
  // takes focus. The physical room continues to animate behind the glass.
  function dock(host,cancel){
    const slot=controls.parentNode, previous=[wanted,surroundings];
    const docked=arcadeDock={cancel};
    mix(false);
    host.append(controls,panel);
    return ()=>{
      if(arcadeDock!==docked)return;
      arcadeDock=null;
      cancel();mix(false);
      if(slot?.isConnected)slot.append(controls);
      else controls.remove();
      stationRoot.before(panel);
      if(page==='casino')readRoom();
      else if(page)visit(...previous);
    };
  }
  return {show,casino,visit,arrival,unlock,ready,dock,
    effects:()=>ready()?{ctx,output:buses.effects}:null};
}

// Direct web game URLs get the same controls, mute preference and sound
// engine as a physical cabinet. Loading a saved game never starts audio.
let player;
export function playArcade(kind,options){player?.play(kind,options);}
export function cancelArcade(){player?.cancel();}
if(typeof document!=='undefined'){
  const game=document.querySelector('.game-page'), actions=game?.querySelector('.game-actions');
  if(actions){
    const anchor=document.createElement('div');
    anchor.className='pa-audio';
    actions.after(anchor);
    const id=location.pathname.split('/').filter(Boolean).pop();
    const sound=createStationSound(game,game);
    player=arcadeEffects(sound);
    sound.show('arcade-'+(id==='game.html'?'2048':id));
    sound.dock(anchor,player.cancel);
    const board=game.querySelector('#board');
    if(board)new MutationObserver(()=>{
      if(board.dataset.game)sound.visit('arcade-'+board.dataset.game);
    }).observe(board,{attributes:true,attributeFilter:['data-game']});
    for(const type of ['pointerdown','keydown']){
      game.addEventListener(type,e=>{
        if(e.isTrusted&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&!e.target.closest('.pa-audio,input[type=file]')&&
          e.target.closest('.play-panel'))sound.unlock();
      },true);
    }
  }
}
