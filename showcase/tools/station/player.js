// Adapter for the existing board engine and SVG renderer. The overlay owns all
// its controls. No listener, timer or game state outlives its root element.
const key='prismet.station.settler-scramble.v1',gameID='catan';
let previousView,previousGame,focusID,act;
function element(tag,css='',text=''){
 const n=document.createElement(tag);n.className=css;n.textContent=text;return n;
}
function button(label,run){
 const b=element('button','',label);b.type='button';b.onclick=run;return b;
}
function bindAction(node,action,id){
 // A horizontal or vertical road has a zero-size SVG bounding box. Add
 // a real circular handle so touch and keyboard focus share the same target.
 if(id.startsWith('edge-')){
   const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
   const line=node.querySelector('line');
   const mid=k=>(Number(line.getAttribute(k+'1'))+Number(line.getAttribute(k+'2')))*.5;
   for(const [k,v] of Object.entries({cx:mid('x'),cy:mid('y'),r:17,fill:'#ffe099'}))dot.setAttribute(k,String(v));
   node.append(dot);
 }
 node.dataset.cell=id;node.addEventListener('click',()=>{focusID=id;act(action)});
}
function create(){
 return engine.initial(String(Date.now()*1000+Math.floor(Math.random()*1000)));
}
function valid(state){
 return engine.validate(state)&&state.players.every((p,i)=>p.isBot===(i>0))&&
   (state.phase==='gameOver'||state.currentPlayer===0);
}
window.playSettlers=function playSettlers(container,exit){
 const root=element('section','island'),title=element('header'),layout=element('div','play-area');
 const board=element('div','board'),aside=element('div','console'),prompt=element('p','prompt');
 const back=button('‹ Station',leave),restart=button('New match',()=>confirm.hidden=false);
 const confirm=element('div','confirm','Replace this local match? ');
 confirm.hidden=true;confirm.append(button('Keep playing',()=>{confirm.hidden=true;restart.focus()}),
    button('Replace',()=>{state=create();previousView=null;confirm.hidden=true;history.length=0;malformed=false;persist();draw()}));
 const undo=button('Undo',()=>{if(history.length){state=history.pop();persist();draw()}});
 const status=element('small','warning');
 const history=[];
 let state,malformed=false;
 previousView=previousGame=focusID=null;
 title.append(back,element('h1','','Settler Scramble'),undo,restart);
 root.append(title,confirm,status,layout);layout.append(board,aside);prompt.setAttribute('aria-live','polite');
 root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){
      if(!confirm.hidden)confirm.hidden=true;
      else leave();
    }
 });
 container.replaceChildren(root);
 function leave(){
   if(!root.isConnected)return;
   previousView=previousGame=focusID=act=null;
   root.remove();exit();
 }
 try{
   const saved=localStorage.getItem(key);
   if(saved!==null){
     try {const prior=JSON.parse(saved);if(valid(prior))state=prior;else malformed=true;}
     catch{malformed=true;}
   }
 }catch{status.textContent='Storage unavailable. This match lasts until you leave.'}
 if(malformed)status.textContent='Saved match could not load. Choose New match to replace it or play without saving.';
 if(!state)state=create();
 function persist(){
   if(malformed)return;
   try{localStorage.setItem(key,JSON.stringify(state));status.textContent=''}
   catch{status.textContent='Storage unavailable. This match lasts until you leave.'}
 }
 if(!malformed)persist();
 act=action=>{
   const next=engine.apply(state,action);
   if(next===state)return;
   if(!valid(next)){status.textContent='That turn could not finish. Try another move.';return;}
   history.push(state);if(history.length>32)history.shift();
   state=next;persist();draw();
 };
 function draw(){
   const view=engine.view(state),details=board.querySelector('details')?.open;
   board.replaceChildren();renderHex(view,board);
   const accessible=board.querySelector('details');
   if(!accessible.querySelector('button'))accessible.hidden=true;
   else if(details)accessible.open=true;
   previousGame=gameID;previousView=view;
   undo.disabled=!history.length;
   prompt.textContent=view.message;
   const players=element('div','players'),stock=element('div','supplies');
   view.stats.forEach(({label,value},i)=>{
     const item=element('span');item.append(element('strong','',String(value)),element('small','',label));
     (i<3?players:stock).append(item);
   });
   const actions=element('div','options'),bots=element('div','bots');
   for(const c of view.controls){
     const bot=c.action.type==='difficulty';
     const b=button(bot?c.label.replace(/^Bots:\s*/, ''):c.label,()=>act(c.action));b.disabled=!!c.disabled;
     if(bot)b.setAttribute('aria-pressed',String(state.difficulty===c.action.value));
     if(!b.disabled&&['roll','end'].includes(c.action.type))b.className='primary';
     (bot?bots:actions).append(b);
   }
   const log=element('ol','recent');
   view.log.slice(-3).forEach(line=>log.append(element('li','',line)));
   aside.replaceChildren(players,prompt,stock,actions,element('h2','','Bot difficulty'),bots,log);
   const target=focusID&&board.querySelector('[data-cell="'+focusID+'"]');
   if(target)target.focus({preventScroll:true});
   else if(!root.contains(document.activeElement))back.focus({preventScroll:true});
   focusID=null;
 }
 draw();back.focus({preventScroll:true});
};
