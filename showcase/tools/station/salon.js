import {webCabinets} from './stadium.js';
import {catalog} from '../../prismet-site/pages/arcade/catalog.js';
import {arcadeEffects} from '../../prismet-site/pages/arcade/effects.js';
import {playBoard} from 'play-board';
import {gallery} from './gallery.js';
export {arcadeScore,arcadeAmbience} from '../../prismet-site/pages/arcade/score.js';

const lineup=['chess','checkers','go','gomoku','reversi','minesweeper','sea-battle','catan','brick-bench','rubiks-cube','snake','2048','lights-out','connect-four','wordle','nonogram','sudoku','sliding-15','solitaire','spider','crazy-8'];
const games=lineup.map(id=>id==='go'?{id,title:'Go',accent:'#6edcbb'}:catalog.find(g=>g.id===id));
function element(name,cls,label){
  const n=document.createElement(name);n.className=cls;
  if(label)n.textContent=label;
  return n;
}
function control(css,label,act){
  const b=element('button',css,label);b.type='button';b.onclick=act;return b;
}
export function open(room,lease,sound,exit,which,seat=false){
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event('blur'));
  const fx=arcadeEffects(sound),place=element('section','pa-place');
  place.setAttribute('aria-label','Prismet Arcade');
  const hud=element('div','pa-top'),nav=element('div','pa-lane'),rail=element('div','pa-rail');
  const audio=element('div','pa-audio'),label=element('strong','pa-title');
  const target=control('pa-scene','');target.tabIndex=-1;target.setAttribute('aria-hidden','true');
  const host=element('div','pa-frame');
  const marker=control('pa-marker','',()=>enter(current));
  let current=Math.max(0,lineup.indexOf(which)),dispose,playing=false,closed=false,world;
  const back=control('pa-key pa-back','‹ Casino',()=>playing?browse(current):close());
  const previous=control('pa-key pa-prev','‹',()=>step(-1)),next=control('pa-key pa-next','›',()=>step(1));
  previous.setAttribute('aria-label','Previous game');next.setAttribute('aria-label','Next game');
  const buttons=games.map(({title,id,accent},i)=>{
    const b=control('pa-key pa-choice',title,()=>enter(i));b.dataset.play=id;
    b.style.setProperty('--light',accent);rail.append(b);
    // Keep the cabinet indexes aligned with the 3D gallery meshes.
    const extra=webCabinets.find(g=>g.beside===id);
    if(extra){
      const arena=control('pa-key',extra.title,()=>location.assign(extra.href));
      arena.dataset.launch=extra.id;rail.append(arena);
    }
    return b;
  });
  nav.append(previous,rail,next);hud.append(back,label,audio);
  place.append(target,hud,marker,host,nav);
  room.classList.add('pa-active');room.append(place);
  room.scrollIntoView({block:'nearest',behavior:'instant'});
  const undock=sound.dock(audio,fx.cancel);
  sound.unlock();
  const stop=()=>{dispose?.();dispose=null;fx.cancel();host.replaceChildren();delete host.dataset.id;delete place.dataset.playing;};
  function close(){
    if(closed)return;
    closed=true;stop();world?.close();undock();
    lease?.canvas.removeEventListener('webglcontextlost',loss);
    place.remove();room.classList.remove('pa-active');exit();
    room.querySelector('.pa-entry')?.focus({preventScroll:true});
  }
  function select(i,mode){
    stop();current=i;playing=mode;
    const game=games[i];
    label.textContent=mode?game.title:'Prismet Arcade';
    marker.textContent='▶  '+game.title;marker.hidden=nav.hidden=mode;
    place.dataset.mode=mode?'play':'browse';
    back.textContent=mode?'‹ Arcade':'‹ Casino';
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.play===game.id));
    if(!mode){
      const b=buttons[i];rail.scrollLeft=b.offsetLeft-rail.clientWidth/2+b.offsetWidth/2;
      b.focus({preventScroll:true});
    }else back.focus({preventScroll:true});
    const scene=mode?'arcade-'+game.id:'arcade';
    sound.visit(scene);
    function ready(){
      if(closed||!mode||!playing||current!==i)return;
      if(!world)place.dataset.playing=game.id;
      dispose=playBoard(host,game.id,fx,world);
      fx.play('select',{strength:.55});
    }
    if(world)world.choose(i,mode,ready);
    else ready();
  }
  function enter(i){select(i,true);fx.play('coin');}
  function browse(i){select(i,false);fx.play('back');}
  function step(d){
    select((current+d+games.length)%games.length,false);
    fx.play('select',{pan:Math.sign(d)*.56,pitch:d>0?1.15:.93});
  }
  function loss(){
    const wasPlaying=playing;
    world?.close();world=null;place.classList.add('pa-flat');
    select(current,wasPlaying);
  }
  if(lease){
    world=gallery(lease,place,games,enter,step);
    lease.canvas.addEventListener('webglcontextlost',loss);
  }else place.classList.add('pa-flat');
  place.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.defaultPrevented||e.target.closest('.pa-audio,input,select'))return;
    if(e.key==='Escape'){e.preventDefault();back.click();}
    else if(!playing&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      if(['a','ArrowLeft','d','ArrowRight'].includes(e.key)){
        e.preventDefault();step(['a','ArrowLeft'].includes(e.key)?-1:1);
      }
    }
  });
  place.addEventListener('click',e=>e.stopPropagation());
  place.addEventListener('pointerdown',e=>{if(!e.target.closest('.pa-audio'))sound.unlock();},true);
  select(current,seat);
  fx.play('coin',{strength:.85});
  return {close};
}
