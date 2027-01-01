import {webCabinets} from './stadium.js';
import {mount} from './scene/overview.js';
import {games,sectors,gamesAt,resumeKey} from './directory.js';
import {createStationSound,casinoPlay,createCasino,connect} from './casino.js';
import {pictures} from './images.js';

const el=id=>document.getElementById(id);
const root=el('station'),lobby=el('casino'),map=el('model'),menu=el('menu');
const link=window.webkit?.messageHandlers?.arcade,embedded=window.parent!==window;
const store=new Map(),labels=new Map();
const getArt=key=>{
  if(!store.has(key)){
    const img=new Image();img.src=pictures[key];
    store.set(key,img.decode().then(()=>createImageBitmap(img)));
  }
  return store.get(key);
};
const sound=createStationSound(root,lobby);
let route='',gl=true;
const motion=matchMedia('(prefers-reduced-motion:reduce)');
function pause(value){
  document.body.classList.toggle('station-paused',value);
  el('pause').textContent=value?'▶':'Ⅱ';
  el('pause').setAttribute('aria-label',value?'Resume motion':'Pause motion');
  overview?.motion(!value);
  document.dispatchEvent(new Event('stationmotion'));
}
connect(sound,()=>route,pause);
const casino=createCasino(lobby,getArt);
const node=(tag,cls,text)=>{
  const n=document.createElement(tag);n.className=cls;
  if(text)n.textContent=text;
  return n;
};
function button(text,click,cls=''){
  const b=node('button',cls,text);b.type='button';
  b.addEventListener('click',click);return b;
}
function art(g){
  const img=node('img','tile');img.src=g.image;img.alt='';return img;
}
function open(title,color){
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event('blur'));
  el('where').textContent=title;
  menu.style.setProperty('--t',color||'#ffd685');
  const contents=el('choices');contents.replaceChildren();
  if(!menu.open)menu.showModal();
  menu.scrollTop=0;el('close').focus();return contents;
}
el('close').onclick=()=>menu.close();
menu.addEventListener('click',e=>{
  if(e.target!==menu)return;
  const b=menu.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)menu.close();
});
function saveLocation(){
  try{
    sessionStorage.removeItem(resumeKey);
    if(!lobby.hidden){
      const pose=casino.position();
      if(pose&&Math.abs(pose[1]-1.67)<.001)sessionStorage.setItem(resumeKey,JSON.stringify(pose));
    }
  }catch{}
}
function launch(id){
  const game=games.find(g=>g.id===id);
  if(!game&&id!=='library'&&id!=='casino')return;
  menu.close();
  if(window.__arcadeMac&&id==='catan'&&window.playSettlers){
    const old=route;
    saveLocation();hide();el('settlers').hidden=false;
    window.playSettlers(el('settlers'),()=>{
      el('settlers').hidden=true;
      if(old)walk('resume');else home();
    });return;
  }
  saveLocation();
  if(link)link.postMessage(id);
  else if(embedded)window.parent.postMessage({type:'prismet-arcade',id},location.origin);
  else location.assign(game?.href||'/arcade/library.html');
}
if(location.protocol==='file:'&&!link&&!embedded){
  el('library').textContent='Arcade';
  el('library').onclick=()=>{walk('atrium');casino.openArcade()};
}else el('library').onclick=()=>launch('library');
function hide(){
  menu.close();overview?.live(false);casino.close();root.hidden=lobby.hidden=true;
  sound.show('');
}
function home(){
  hide();route='';root.hidden=false;
  sound.show('station');
  // After a context loss the overview is gone; reviving it would restore its camera state over the district buttons.
  if(gl)overview?.live(true);
}
function walk(id,table){
  hide();route=id;lobby.hidden=false;
  sound.show('casino');casino.open();
  if(table)casino.table(table);
  scrollTo(0,0);
}
const names={atrium:'Casino floor',orrery:'Orrery',gardens:'Gardens',reef:'Aquarium',club:'Jazz club'};
function explore(){
  const list=open('Casino');
  const direct=node('div','direct');
  if(gl)for(const [k,title] of Object.entries(names)){
    direct.append(button(title,()=>walk(k)));
  }
  direct.prepend(button('Prismet Arcade',()=>{
    menu.close();
    if(lobby.hidden)walk('atrium');
    casino.openArcade();
  }));
  if(link)direct.append(button('Practice tables',()=>launch('casino')));
  list.append(direct);
  if(gl&&!lobby.hidden){
    const loc=lobby.querySelector('.cs-room')?.dataset.location;
    if(Object.hasOwn(names,loc)){
      const tour=node('div','direct');
      for(const [key,name] of [['ride','Ride train'],['walk','Skywalk'],['shops','Shops']]){
        tour.append(button(name,()=>{menu.close();casino.tour(key)}));
      }
      list.append(tour);
    }
  }
  list.append(node('h3','','Tables · Play chips only'));
  const tables=node('div','tables');
  for(const g of casinoPlay.games){
    const btn=button(g.title,()=>{
      if(lobby.hidden||lobby.querySelector('.cs-room')?.dataset.location!=='atrium')walk('atrium',g.id);
      else {menu.close();casino.table(g.id)}
    });
    btn.dataset.table=g.id;tables.append(btn);
  }
  list.append(tables);
}
function chooseCabinet(wing,items){
  const list=open(wing.name,wing.color);
  const choices=node('div','direct');
  for(const game of items){
    if(webCabinets.includes(game))choices.prepend(button(game.title,()=>launch(game.id)));
    else choices.append(button(game.title,()=>{
      menu.close();
      if(lobby.hidden)walk('atrium');
      casino.openArcade(game.id,true);
    }));
  }
  list.append(choices);
}
lobby.addEventListener('click',e=>{
  const a=e.target.closest('a,[data-bay]');
  if(!a)return;
  e.preventDefault();
  if(a.matches('[data-bay]')){
    const {bay}=a.dataset,items=gamesAt(bay);
    if(items.some(g=>webCabinets.includes(g))){
      chooseCabinet(sectors.find(d=>d.id===bay),items);
    }else if(items.length===1)casino.openArcade(items[0].id,true);
    else casino.openArcade(items[0].id);
  }else if(a.matches('.sv-fly'))explore();
  else if(a.getAttribute('href')==='#station')home();
},true);
window.addEventListener('hashchange',()=>{if(location.hash==='#station'){home();history.replaceState(null,'',location.pathname+location.search)}});
window.addEventListener('keydown',e=>{
  if(!document.querySelector('dialog[open]')&&e.code==='KeyE'&&!e.repeat&&!lobby.hidden&&!lobby.querySelector('.cs-at-table,.pa-active')){
    // A lost WebGL context hides the HUD without hiding its buttons, so only a button that is on screen answers.
    const btn=['.sv-talk','[data-bay]'].map(q=>lobby.querySelector(q+':not([hidden])')).find(n=>n?.getClientRects().length);
    if(btn){e.preventDefault();btn.click()}
  }
},true);
lobby.addEventListener('station-talk',e=>{
  const {title,accent,say,options,choose}=e.detail;
  const list=open(title,accent);
  list.append(node('h3','',say));
  const row=node('div','direct');
  for(const o of options)row.append(button(o.label,()=>{menu.close();choose(o.id);}));
  list.append(row);
});
function addWing(d,i){
  const central=d.id==='casino';
  const extra=d.games?.find(g=>webCabinets.includes(g));
  const b=button('',event=>{
    if(extra&&event.target.closest('[data-launch]'))return launch(extra.id);
    const seat=event.target.closest('[data-seat]');
    if(extra&&!seat)return chooseCabinet(d,d.games);
    walk('atrium');
    if(!central)casino.openArcade(seat?.dataset.seat||d.games[0].id,!!seat);
  },'wing');
  b.dataset.wing=d.id;b.style.setProperty('--t',d.color);
  b.style.setProperty('--i',i%3);b.classList.add(central?'central':i>2?'right':'left');
  const title=node('strong','',d.name);
  if(!central){
    const group=node('span','thumbs');d.games.forEach(g=>{
      if(g===extra)return;
      const tile=art(g);tile.dataset.seat=g.id;tile.title=g.title;group.append(tile);
    });
    const kind=node('span','kind',d.kind);
    if(extra){
      b.setAttribute('aria-label',d.name+' · Choose '+extra.title+' or another game');
      b.setAttribute('aria-haspopup','dialog');
      const tile=art(extra);
      tile.alt=tile.title=extra.title;tile.dataset.launch=extra.id;group.prepend(tile);
      kind.textContent='Play '+extra.title;kind.dataset.launch=extra.id;
    }
    b.append(kind,title,group);
  }else b.append(node('span','suit','♠'),title);
  b.onpointerenter=()=>overview?.hover(d.id);b.onpointerleave=()=>overview?.hover(null);
  labels.set(d.id,b);el('wings').append(b);
}
sectors.forEach(addWing);
addWing({name:'Casino',id:'casino',color:'#ffd38c'},6);
function flat(){
  gl=false;map.hidden=true;el('compat').hidden=false;el('walk').hidden=true;
  el('pause').hidden=true;el('lines').setAttribute('hidden','');root.style.backgroundImage='url('+pictures.station+')';
  // A lost context can leave the 3D camera state on the root; the district buttons are the map now.
  delete root.dataset.deck;root.classList.remove('clear-view','orbiting');
  for(const b of labels.values())b.style.left=b.style.top='';
}
let overview;
try{overview=mount(map,{labels,sound,backdrop:()=>getArt('orbit'),onLoss:flat})}
catch(e){console.error('Overview unavailable',e)}
if(!overview)flat();
el('pause').onclick=()=>pause(!document.body.classList.contains('station-paused'));
motion.addEventListener('change',()=>pause(motion.matches));pause(motion.matches);
el('walk').onclick=()=>walk('street');
let resume=false;
try{resume=!!sessionStorage.getItem(resumeKey)}catch{}
if(resume&&gl)walk('resume');else home();
try{sessionStorage.removeItem(resumeKey)}catch{}
window.addEventListener('pageshow',()=>{try{sessionStorage.removeItem(resumeKey)}catch{}});
