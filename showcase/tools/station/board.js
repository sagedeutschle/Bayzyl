// Compiled with the web game's renderers. Each seat owns its input, game
// clock and disposable sounds. Never read a web save or a casino wager.
import {rules} from 'play-set';
import go from '../../../tools/station/go.js';
import {engines,adjacent} from './engines.js';
import {mountCube} from './cube3d.js';
import {soundMove} from './move-sound.js';
import {needsBot,pauseRestored} from './controller-policy.js';
import {cellChanges,flyMoved,snapshotKeys,slides2048} from './motion.js';

const element=(tag,css,text)=>{
  const n=document.createElement(tag);n.className=css||'';
  if(text!==undefined)n.textContent=text;
  return n;
};
function button(text,click){
  const b=element('button','pa-key',text);b.type='button';b.onclick=click;return b;
}
function seed(){return crypto.getRandomValues(new BigUint64Array(1))[0].toString();}
const directions={ArrowUp:'up',ArrowRight:'right',ArrowDown:'down',ArrowLeft:'left',w:'up',d:'right',s:'down',a:'left'};
const titles={up:'↑',right:'→',down:'↓',left:'←'};
export function playBoard(host,gameID,fx,world){
  const engine=gameID==='go'?go:engines[gameID]||rules[gameID];
  const botPending=()=>gameID==='go'?save.state.mode==='bot'&&save.state.currentPlayer==='white'&&save.state.passes<2:needsBot(gameID,save.state,engine);
  const slot='prismet.arcade.cabinet.v1.'+gameID;
  let previousGame,previousView,cube,focusID,timer,closed=false,flag=false;
  const fresh=()=>engine.initial(seed(),['chess','gomoku','checkers','reversi','connect-four'].includes(gameID)?{mode:'bot',difficulty:'easy'}:undefined);
  let save={state:fresh()};
  const history=[];
  /* SHARED_RENDERERS */
  const layout=element('div','pa-layout'),wrap=element('div','pa-glass'),board=element('div','game-board');
  const strip=element('div','pa-console'),message=element('div','pa-message'),commands=element('div','pa-keys');
  const foot=element('div','pa-utilities'),status=element('small','pa-status');
  const undo=button('Undo',()=>{
    if(!history.length)return;
    clearTimeout(timer);fx.cancel();save.state=history.pop();commit();render();fx.play('back');
  });
  const reset=button('New game',()=>{
    if(!replace.hidden)return;
    // Freeze the clock and pending bot turn without changing the saved board.
    clearTimeout(timer);wrap.inert=true;replace.hidden=false;keep.focus();
  });
  const replace=element('div','pa-confirm'),keep=button('Keep playing',()=>{
    replace.hidden=true;wrap.inert=false;reset.focus();schedule();
  });
  replace.hidden=true;replace.append('Replace this board?',keep,button('Replace',()=>{
    clearTimeout(timer);fx.cancel();replace.hidden=true;wrap.inert=false;save.state=fresh();
    flag=false;history.length=0;previousView=null;commit();render();fx.play('coin');board.focus({preventScroll:true});
  }));
  undo.hidden=['snake','minesweeper'].includes(gameID);
  board.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight Enter');
  board.tabIndex=0;board.dataset.game=gameID;board.setAttribute('aria-label',gameID+' board');board.setAttribute('role','group');
  message.setAttribute('role','status');
  foot.append(undo,reset);strip.append(message,commands,foot,replace,status);
  wrap.append(board);layout.append(wrap,strip);host.replaceChildren(layout);
  try{
    const raw=localStorage.getItem(slot);
    if(raw&&raw.length<=262144){
      const value=JSON.parse(raw);
      if(engine.validate(value))save.state=pauseRestored(gameID,value,engine);
    }
  }catch{status.textContent='Using a temporary board.';}
  function commit(){
    try{localStorage.setItem(slot,JSON.stringify(save.state));status.textContent='';}
    catch{status.textContent='This board lasts until you leave.';}
  }
  function schedule(){
    clearTimeout(timer);
    if(document.hidden||closed||!replace.hidden)return;
    if(botPending())timer=setTimeout(()=>act({type:'bot'},true),360);
    else if(engine.tickMs&&engine.status(save.state)==='playing'){
      const interval=engine.tickMs(save.state);
      if(interval>0)timer=setTimeout(()=>act({type:'tick'},true),interval);
    }
  }
  function act(action,automatic=false){
    if(closed||!replace.hidden||(!automatic&&botPending()&&!['mode','difficulty'].includes(action.type)))return;
    const before=save.state;
    if(gameID!=='2048'&&engine.status(before)!=='playing'&&!['mode','difficulty'].includes(action.type))return;
    const after=engine.apply(before,action);
    if(before===after||JSON.stringify(after)===JSON.stringify(before)||!engine.validate(after))return;
    if(!undo.hidden&&!automatic){
      history.push(before);if(history.length>48)history.shift();
    }
    save.state=after;commit();render(before,action);
    soundMove(gameID,before,after,action,engine.status(after),fx.play);
  }
  function changeFlag(){flag=!flag;render();fx.play('select');}
  function portable(s,before,action){
    const result=engine.status(s);
    const tip=result==='lost'?'Game over':result==='won'?'Solved':'';
    if(gameID==='2048'){
      board.style.gridTemplateColumns='repeat('+s.size+',1fr)';
      const slide=before&&action.direction?slides2048(before.grid,action.direction,s.size):null;
      for(const [i,n] of s.grid.entries()){
        const tile=element('span','tile'+(n>=128?' high':''),n||'');tile.dataset.value=n;
        if(slide&&n)tile.classList.add(!slide.grid[i]?'spawn':slide.moves.filter(x=>x.to===i).length>1?'merged':'still');
        board.append(tile);
      }
      for(const [direction,icon]of Object.entries(titles)){
        const btn=button(icon,()=>act({direction}));btn.setAttribute('aria-label','Slide '+direction);
        commands.append(btn);
      }
      message.textContent=(tip?tip+' · ':'')+'Score '+s.score;
      if(slide&&board.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&!document.body.classList.contains('station-paused')){
        for(const {from,to} of slide.moves){
          if(from===to)continue;
          const el=board.children[to],a=board.children[from];
          el.animate([{transform:'translate('+(a.offsetLeft-el.offsetLeft)+'px,'+(a.offsetTop-el.offsetTop)+'px)'},{transform:'none'}],{duration:145,easing:'ease-out'});
        }
      }
      return;
    }
    const mines=gameID==='minesweeper';
    if(mines){
      board.style.gridTemplateColumns='repeat('+s.width+',1fr)';
      const mode=button('Flag mode',changeFlag);mode.setAttribute('aria-pressed',String(flag));commands.append(mode);
    }
    for(let i=0;i<(mines?s.width*s.height:s.grid.length);i++){
      const cell=element('button','tile');cell.type='button';cell.dataset.cell=i;
      const width=mines?s.width:5,where='Row '+(Math.floor(i/width)+1)+', column '+(i%width+1);
      if(mines){
        const seen=s.revealed.includes(i),marked=s.flagged.includes(i),bomb=!!tip&&s.mines.includes(i);
        cell.className+=' mine-cell'+(seen?' revealed':'')+(marked?' flagged':'')+(bomb?' mine':'');
        cell.textContent=bomb?'✳':marked?'⚑':seen?(adjacent(s,i)||''):'';
        cell.dataset.count=cell.textContent;
        cell.setAttribute('aria-label',where+', '+(marked?'flagged':bomb?'mine':seen?cell.textContent||'clear':'covered'));
        cell.onclick=()=>act({type:flag?'flag':'reveal',index:i});
        cell.oncontextmenu=e=>{e.preventDefault();act({type:'flag',index:i});};
        if(seen&&before&&!before.revealed.includes(i))cell.classList.add('revealing');
      }else{
        cell.className+=' light-cell'+(s.grid[i]?' lit':'')+(before&&before.grid[i]!==s.grid[i]?' flip':'');
        cell.setAttribute('aria-pressed',String(s.grid[i]));cell.setAttribute('aria-label',where);
        cell.onclick=()=>act({type:'press',index:i});
      }
      board.append(cell);
    }
    message.textContent=tip||(mines?s.flagged.length+' / '+s.mineCount+' flagged':s.grid.filter(Boolean).length+' lights left');
  }
  function render(before,action={}){
    const selected=document.activeElement;
    const selectedID=selected?.dataset.actionId,index=selected?.dataset.cell;
    const held=board.contains(selected)||commands.contains(selected);
    const s=save.state,view=engine.view?.(s);
    const moved=previousView&&['grid','cards'].includes(view.kind)?snapshotKeys(board,'[data-key]'):null;
    if(view?.kind!=='cube')board.replaceChildren();
    commands.replaceChildren();undo.disabled=!history.length;
    board.className='game-board';
    if(!view)portable(s,before,action);
    else{
      board.className+=' extended-board kind-'+view.kind;
      const cells=v=>v?.kind==='cards'?v.piles.flatMap(p=>p.cards||[]):v?.cells;
      const old=cells(previousView),changed=new Set(cellChanges(old,cells(view))||[]);
      if(view.kind==='cards'){
        renderCards(view,board,changed);
        for(const card of board.querySelectorAll('.playing-card')){
          const pip=card.textContent.match(/[♠♥♦♣]/)?.[0];
          if(pip)card.dataset.pip=pip;
        }
      }
      else if(view.kind==='cube')renderCube(view,board);
      else if(view.kind==='hex')renderHex(view,board);
      else renderGrid(view,board,changed,old);
      if(moved&&!document.body.classList.contains('station-paused'))flyMoved(board,'[data-key]',moved);
      message.textContent=botPending()?'Bot is thinking…':view.message||engine.status(s);
      if(gameID==='wordle'&&!s.message&&engine.status(s)==='playing')message.textContent='Guess a five-letter word · '+s.rows.length+'/6';
      if(gameID==='chess'&&engine.status(s)==='playing')message.textContent=(s.currentPlayer==='black'?'Black':'White')+' to move'+(view.message.includes('in check')?' · Check':'');
      if(gameID==='crazy-8'&&s.declaredSuit&&engine.status(s)==='playing')message.textContent='Current suit · '+s.declaredSuit;
      if(view.input){
        const form=element('form','pa-word'),input=element('input');
        input.type='text';input.maxLength=view.input.maxLength||80;input.required=true;input.autocomplete='off';
        input.setAttribute('aria-label',view.input.label);input.placeholder=view.input.placeholder||view.input.label;
        const submit=button('Submit');submit.type='submit';
        form.onsubmit=e=>{e.preventDefault();act({type:view.input.actionType,value:input.value});commands.querySelector('input')?.focus();};
        form.append(input,submit);commands.append(form);
      }
      for(const [i,item]of (view.controls||[]).entries()){
        if(item.action?.type==='promotion'&&!s.board.some((p,n)=>p==='P'&&n>=48||p==='p'&&n<16))continue;
        if(item.action?.type==='bot'&&s.mode==='bot')continue;
        const b=button(item.label);b.disabled=!!item.disabled;bindAction(b,item.action,'choice-'+i);commands.append(b);
      }
      previousView=view;previousGame=gameID;
    }
    if(held&&!selected?.isConnected){
      const match=Array.from(layout.querySelectorAll('[data-action-id],[data-cell]')).find(n=>selectedID?n.dataset.actionId===selectedID:index!=null&&n.dataset.cell===index);
      (match&&!match.disabled?match:board).focus({preventScroll:true});
    }
    world?.update(view||{cells:[...board.children].map(c=>({text:c.textContent,tone:c.className}))},!before,action,s.lastShot);
    schedule();
  }
  function keydown(e){
    if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,textarea,select')||e.defaultPrevented)return;
    if(e.key==='Escape'&&!replace.hidden){e.preventDefault();keep.click();return;}
    if(!replace.hidden)return;
    if(e.key==='Enter'&&e.target.closest('button,summary,[role=button]'))return;
    if(world&&e.target===board&&world.key?.(e))return;
    const direction=Object.hasOwn(directions,e.key)?directions[e.key]:null;
    const action=gameID==='2048'&&direction?{direction}:engine.keymap?.(e.key);
    if(action){e.preventDefault();act(action);}
  }
  host.addEventListener('keydown',keydown);
  host.dataset.id=gameID;
  if(['2048','snake'].includes(gameID)){
    let down;
    board.onpointerdown=e=>{down=[e.clientX,e.clientY,e.pointerId];board.setPointerCapture(e.pointerId);};
    board.onpointerup=e=>{
      if(!down||e.pointerId!==down[2])return;
      const x=e.clientX-down[0],y=e.clientY-down[1];down=null;
      if(Math.max(Math.abs(x),Math.abs(y))<16)return;
      const direction=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up';
      act(gameID==='snake'?{type:'turn',direction}:{direction});
    };
  }
  function visibility(){
    if(!document.hidden){schedule();return;}
    clearTimeout(timer);
    if(gameID==='snake'&&save.state.running){save.state=pauseRestored(gameID,save.state,engine);commit();render();}
  }
  document.addEventListener('visibilitychange',visibility);
  world?.surface(wrap, (index,right)=>{
    if(!replace.hidden)return;
    const el=board.querySelector('[data-grid-index="'+index+'"],[data-cell="'+index+'"]');
    if(!el||el.disabled)return;
    if(right&&gameID==='minesweeper')act({type:'flag',index});
    else el.click();
  });
  render();board.focus({preventScroll:true});
  return ()=>{closed=true;host.removeEventListener('keydown',keydown);clearTimeout(timer);cube?.destroy();document.removeEventListener('visibilitychange',visibility);};
}
