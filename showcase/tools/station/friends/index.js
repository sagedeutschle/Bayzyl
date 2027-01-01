import {createTable,moves,play} from './rules.js';
import {tabletop,score} from './table.js';
import {colors} from './baize.js';
import {style} from './style.js';

const titles={duel:'Dice Duel',blackjack:'Open 21'};
const rules={
  duel:'Roll two dice. Keep your roll or reroll both once. A pair beats any mixed roll. Highest total wins.',
  blackjack:'Play against each other with open hands. Get closest to 21 without going over. Aces count as 1 or 11.'
};
const labels={roll:'Roll dice',hold:'Keep roll',reroll:'Reroll both',deal:'Deal cards',hit:'Hit',stand:'Stand',next:'Next round'};
function element(parent,tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  parent.append(el);return el;
}
function button(parent,text,fn,primary=false){
  const el=element(parent,'button','ft-key'+(primary?' ft-primary':''),text);
  el.type='button';el.onclick=fn;return el;
}
function hand(p,game){
  if(game==='duel')return p.hand.join(' + ');
  return p.hand.map(v=>'23456789TJQKA'[v%13].replace('T','10')+'♥♦♣♠'[Math.floor(v/13)]).join(' ');
}
function seatDetails(p,game){
  const faces=hand(p,game),result=score(p,game);
  return p.chips+' chips · '+(faces?faces+' = '+result:result||'—');
}
export function tableButton(id){
  if(id&&!Object.hasOwn(titles,id))return '';
  return '<style>@media(max-width:1150px){'+
    '#casino .sv-walking:not(.cs-at-table) .cs-head [data-act=friends]{position:absolute;left:0;top:calc(100% + 8px)}'+
    '}@media(max-width:700px){#casino .cs-head [data-act=friends] span{display:none}'+
    '#casino .cs-head [data-act=friends]{text-transform:capitalize}}</style>'+
    '<button type="button" data-act="friends" aria-label="Play with friends"><span>Play with&nbsp;</span>friends</button>';
}

export function openTable(room,lease,id,audio,exit,sound){
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event('blur'));
  const client=document.querySelector('script[data-table-options]')?.tableOptions;
  const invitation=client?.invite;
  if(invitation)client.invite=null;
  let game=id||'duel',mode=invitation?'join':'pass',count=2,ante=5;
  let state,remote,closed=false,busy=false,world;
  const names=['Player 1','Player 2','Player 3','Player 4'];
  let roomName='';
  const app=element(room,'section','ft pa-place');
  app.setAttribute('aria-label','Friends table');
  element(app,'style','',style);
  room.classList.add('ft-open','pa-active');
  app.addEventListener('click',e=>e.stopPropagation());
  app.addEventListener('keydown',e=>e.stopPropagation());
  function escape(e){
    if(e.key!=='Escape'||e.repeat||document.querySelector('dialog[open]'))return;
    e.stopPropagation();e.preventDefault();leave();
  }
  document.addEventListener('keydown',escape,true);
  const flat=element(app,'div','ft-flat');
  const surface=element(app,'div','ft-surface');
  const top=element(app,'div','ft-top');
  const back=button(top,'‹ Casino',leave);
  const title=element(top,'strong');
  const tools=element(top,'div','ft-tools');
  const view=button(tools,'Top view',()=>world?.overhead());
  const reset=button(tools,'Reset view',()=>world?.reset());
  const roster=button(tools,'Seats',()=>ask('Seats',()=>Array.from(flat.children,el=>el.textContent).join('\n')));
  roster.classList.add('ft-roster');
  const help=button(tools,'Rules',()=>ask(titles[game],rules[game]+
    ' Ties split the pot in turn order.'+(game==='blackjack'?' If everyone busts, all antes return.':'')+
    ' A seat below the ante sits out. Last funded seat wins.'+
    (world?' Drag the felt to look around. '+(game==='duel'?'Tap your dice to roll or reroll both.':'Tap your cards to deal or hit.') :'')));
  // Delegate to the station's one pause setting, including reduced motion.
  const motion=room.querySelector('.cs-head [data-act="motion"]');
  const toggle=button(tools,'',()=>motion?.click());
  function syncMotion(){
    toggle.hidden=!motion||motion.hidden;
    if(!motion)return;
    toggle.textContent=motion.textContent;
    toggle.title=motion.getAttribute('aria-label');
    toggle.setAttribute('aria-label',toggle.title);
  }
  const observer=new MutationObserver(syncMotion);
  if(motion)observer.observe(motion,{attributes:true,childList:true});
  syncMotion();
  const undock=sound.dock(element(tools,'div'),audio.stop);
  const panel=element(app,'form','ft-panel');
  const bar=element(app,'div','ft-bar');
  const seats=element(bar,'div','ft-seats');
  const actions=element(bar,'div','ft-moves');
  const alert=element(app,'div','ft-alert');alert.hidden=true;alert.setAttribute('role','alert');
  const dialog=element(app,'dialog','ft-help');
  dialog.setAttribute('aria-labelledby','ft-question');
  actions.setAttribute('aria-live','polite');
  function notice(text){alert.textContent=text;alert.hidden=!text;}
  const channel=client?.connect(sync,notice,()=>{
    state=remote=null;
    if(dialog.open)dialog.close();
    panel.hidden=false;
    panel.replaceChildren();panel.onsubmit=e=>e.preventDefault();
    client.closed(panel,element);
    button(panel,'Return to casino',close,true).focus({preventScroll:true});
    bar.hidden=true;title.hidden=view.hidden=reset.hidden=help.hidden=true;
    back.textContent='‹ Casino';notice('');preview();
  });
  let liveDetails;
  function ask(heading,description,confirm){
    dialog.replaceChildren();
    element(dialog,'h2','',heading).id='ft-question';
    liveDetails=typeof description==='function'?description:null;
    element(dialog,'p','',liveDetails?liveDetails():description);
    const row=element(dialog,'div','ft-choice');
    button(row,confirm?'Stay':'Close',()=>dialog.close(),true);
    if(confirm)button(row,'Leave table',close);
    dialog.showModal();
  }
  function close(){
    if(closed)return;
    closed=true;
    if(dialog.open)dialog.close();
    channel?.close();
    observer.disconnect();
    document.removeEventListener('keydown',escape,true);
    lease?.canvas?.removeEventListener('webglcontextlost',loss);
    // Keep the floor suspended through flat play, even if only the table lost its textures.
    try{world?.close();}finally{lease?.release();}
    undock();
    app.remove();room.classList.remove('ft-open','pa-active');
    exit();
    room.querySelector('[data-act="friends"]')?.focus({preventScroll:true});
  }
  function leave(){
    if(!state&&!remote){close();return;}
    ask('Leave table?',remote?client.leaveMessage(remote.host):'This ends the game and clears the table chips.',true);
  }
  function loss(){
    if(closed)return;
    lease?.canvas?.removeEventListener('webglcontextlost',loss);
    world?.close();
    world=null;
    flat.hidden=false;view.hidden=reset.hidden=true;
    if(state){
      paint();
      if(!dialog.open)back.focus({preventScroll:true});
    }
  }
  if(lease)try{
    world=tabletop(lease,surface,act,overhead=>{
      view.textContent=overhead?'Seat view':'Top view';
    },loss);
    lease.canvas.addEventListener('webglcontextlost',loss);
  }catch{loss();}
  function draw(next,preview,action){
    try{world?.update(next,preview,action);}
    catch{loss();}
  }
  flat.hidden=!!world;
  function submit(text,fn){
    const control=button(panel,text,null,true);control.type='submit';
    panel.onsubmit=async e=>{
      e.preventDefault();if(busy)return;
      audio.unlock();notice('');
      busy=true;control.disabled=true;
      try{await fn();}catch(e){notice(e.message);}
      finally{busy=false;control.disabled=false;}
    };
    return control;
  }
  function choices(options,selected,change){
    const row=element(panel,'div','ft-choice');
    for(const [value,label] of Object.entries(options)){
      const b=button(row,label,()=>{if(!busy){change(value);setup();}});
      b.setAttribute('aria-pressed',String(value===selected));
    }
  }
  function select(row,title,values,current,change){
    const label=element(row,'label','',title);
    const input=element(label,'select');
    for(const v of values)input.add(new Option(String(v),String(v),false,v===current));
    input.onchange=()=>{if(busy){input.value=current;return;}change(Number(input.value));setup();};
  }
  function setup(){
    state=null;panel.hidden=false;bar.hidden=true;
    title.hidden=view.hidden=reset.hidden=help.hidden=true;
    panel.replaceChildren();notice('');
    element(panel,'h2','',mode==='join'?client.joinTitle:'Play with friends');
    if(client&&!invitation)choices(client.modes,mode,value=>mode=value);
    const join=mode==='join',shared=mode==='pass';
    if(!shared)element(panel,'p','',client.hint);
    if(!join){
      choices(titles,game,value=>game=value);
      element(panel,'p','',rules[game]);
      const row=element(panel,'div','ft-number');
      if(shared)select(row,'Players',[2,3,4],count,value=>count=value);
      select(row,'Ante',[5,10,20],ante,value=>ante=value);
    }
    const fields=element(panel,'div','ft-names');
    for(let i=0;i<(shared?count:1);i++){
      const label=element(fields,'label','',shared?'Seat '+(i+1):'Your name');
      const input=element(label,'input');
      input.maxLength=16;input.value=shared?names[i]:roomName;input.required=true;input.autocomplete='off';
      input.placeholder='Name';input.onfocus=()=>input.select();
      if(shared)input.oninput=()=>names[i]=input.value;
      else input.oninput=()=>roomName=input.value;
    }
    element(panel,'p','','100 play chips each · No cash value');
    submit(shared?'Start game':client.submit[mode],async()=>{
      const roster=Array.from(fields.querySelectorAll('input'),input=>input.value.trim());
      if(shared){
        if(new Set(roster.map(n=>n.normalize('NFC').toLowerCase())).size!==count)throw Error('Give each seat a different name.');
        state=createTable(game,roster,ante);paint('start');
      }else await channel.send(join?'join':'create',join?{room:invitation,name:roster[0]}:{game,name:roster[0],ante});
    });
    preview();
  }
  function preview(){
    flat.replaceChildren();seats.replaceChildren();actions.replaceChildren();
    draw({game},true);
  }
  function lobby(){
    if(dialog.open&&liveDetails)dialog.close();
    panel.hidden=false;bar.hidden=true;title.hidden=view.hidden=reset.hidden=help.hidden=true;
    panel.replaceChildren();panel.onsubmit=e=>e.preventDefault();
    element(panel,'h2','',titles[game]);
    client.lobby(panel,remote,rules[game],{element,button,colors,submit},()=>channel.send('start'));
    preview();
  }
  function sync(data){
    const consecutive=remote&&remote.version+1===data.version;
    // A missed lobby revision can remove or reindex the seat being inspected.
    if(dialog.open&&liveDetails&&remote&&
      (remote.names.length!==data.names.length||remote.names.some((name,i)=>name!==data.names[i])))dialog.close();
    remote=data;state=data.state;game=data.game;ante=data.ante;
    if(!state){lobby();return;}
    paint(consecutive?data.lastAction:'sync');
  }
  function allowed(){
    return !remote||(state.phase==='turn'?state.turn===remote.seat:remote.host);
  }
  async function act(action){
    if(closed||busy||!state||!allowed()||dialog.open||!moves(state).includes(action))return;
    audio.unlock();notice('');
    if(remote){
      busy=true;
      try{await channel.send('move',{action});}finally{busy=false;}
    }else{state=play(state,action);paint(action);}
  }
  function paint(action){
    panel.hidden=true;bar.hidden=title.hidden=help.hidden=false;
    back.textContent='Leave table';
    view.hidden=reset.hidden=!world;
    const {players,turn,round,phase,pot,winners}=state;
    const ended=phase!=='turn';
    const payout=ante*players.filter(p=>p.hand.length).length;
    title.textContent=titles[game]+' · Round '+round+(ended?'':' · Pot '+pot);
    seats.replaceChildren();flat.replaceChildren();actions.replaceChildren();
    for(const [i,p] of players.entries()){
      const seat=element(seats,'button','ft-seat');seat.type='button';
      seat.style.setProperty('--seat',colors[i]);
      seat.dataset.lit=String(ended?winners.includes(i):i===turn);
      const name=p.name+(remote?.seat===i?' (you)':'');
      element(seat,'b','',remote?.seat===i?'You':p.name);
      element(seat,'small','',p.chips+' chips');
      const result=score(p,game);
      const faces=hand(p,game);
      const summary=element(seat,'span');
      if(faces&&!result.startsWith('Pair'))element(summary,'em',game==='blackjack'?'ft-cards':'',faces+' = ');
      summary.append(result||'—');
      const details=seatDetails(p,game);
      seat.setAttribute('aria-label',name+' · '+details);
      seat.setAttribute('aria-haspopup','dialog');
      seat.onclick=()=>ask(name,()=>seatDetails(state.players[i],game));
      element(flat,'div','',name+' · '+details);
    }
    if(dialog.open&&liveDetails)dialog.querySelector('p').textContent=liveDetails();
    let status=players[turn].name+' to play';
    if(ended){
      const who=winners.map(i=>players[i].name).join(' & ');
      status=winners.every(i=>players[i].bust)?'All bust · Antes returned':
        who+(winners.length>1?' split ':' won ')+payout+' chips';
      if(phase==='over')status=players[turn].name+' wins the table';
    }
    element(actions,'strong','',status);
    if(allowed()){
      if(phase==='over')button(actions,'Play again',()=>{
        if(remote)channel.send('rematch');
        else{state=createTable(game,players.map(p=>p.name),ante);paint('start');}
      },true);
      moves(state).forEach((move,i)=>button(actions,labels[move],()=>act(move),i===0));
    }else if(ended)element(actions,'span','','Waiting for host');
    draw(state,false,action);
    if(action){
      audio.play(['roll','reroll'].includes(action)?'dice':['deal','hit'].includes(action)?'flip':'chip');
      if(ended)audio.play('pay',.43);
      if(!dialog.open)(actions.querySelector('button')||back).focus({preventScroll:true});
    }
  }
  setup();
  room.scrollIntoView({block:'start',behavior:'instant'});
  panel.querySelector('input')?.focus({preventScroll:true});
  return {close,friends:true};
}
