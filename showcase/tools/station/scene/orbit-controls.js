import {bays,gamesAt,sectors as wings} from '../directory.js';

const clamp=(n,low,high)=>Math.max(low,Math.min(n,high));
const select=(root,key)=>root.querySelector('[data-camera="'+key+'"]');
const rename=(b,text)=>{
  b.title=text;b.setAttribute('aria-label',text);
  const label=b.querySelector('span');if(label)label.textContent=text;
};

export function controls(canvas,api,labels,sound){
  const root=canvas.closest('#station'),pointers=new Map();
  const deck=select(root,'deck'),ride=select(root,'ride'),expand=select(root,'labels');
  const arrival=root.querySelector('#arrival');
  let lastStop=null,returnTo='overview',focus=false;
  const available=()=>!root.hidden&&!canvas.hidden&&!document.querySelector('dialog[open]');
  function update(){
    const view=api.view(),lower=view==='lower',train=view==='train';
    root.dataset.deck=view;
    root.classList.toggle('clear-view',focus);
    rename(deck,lower?'Upper deck':'Lower deck');
    rename(ride,train?'Exit train':'Ride train');
    rename(expand,focus?'Show labels':'Hide labels');
    for(const [b,value] of [[deck,lower],[ride,train],[expand,focus]])b.setAttribute('aria-pressed',String(value));
    arrival.hidden=!train||!lastStop;
    if(available())sound?.visit(train?'train':lower?'lower':'station');
  }
  function change(next){
    if(next==='train'){returnTo=api.view();lastStop=null;}
    api.change(next);update();
  }
  function stop(id,at){
    if(lastStop===id&&arrival.dataset.at===String(at))return;
    arrival.dataset.at=String(at);lastStop=id;
    const wing=labels.get(id);
    arrival.querySelector('span').textContent=at?'At':'Next';
    arrival.querySelector('strong').textContent=wing.querySelector('strong').textContent;
    arrival.style.setProperty('--stop',wing.style.getPropertyValue('--t'));
    arrival.hidden=false;
    sound?.arrival(at);
  }
  function toggle(){
    focus=!focus;update();api.repaint();
  }
  function reset(){
    if(api.view()==='train')change(returnTo);
    api.reset();
  }
  arrival.onclick=()=>{
    const target=labels.get(lastStop);focus=false;change(returnTo);
    target?.click();
  };
  ride.onclick=()=>change(api.view()==='train'?returnTo:'train');
  deck.onclick=()=>change(api.view()==='lower'?'overview':'lower');
  expand.onclick=toggle;select(root,'home').onclick=reset;
  for(const dir of [-1,1])select(root,dir===1?'plus':'minus').onclick=()=>api.zoom(dir*.19);
  function release(){
    pointers.clear();root.classList.remove('orbiting');api.pointer(0,0);
  }
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    if(!pointers.size)release();
  }
  const distance=()=>{
    const [a,b]=pointers.values();
    return Math.max(20,Math.hypot(b.x-a.x,b.y-a.y));
  };
  // A drag can begin over a destination. Keep a tap as a normal click
  // until the pointer crosses the movement threshold.
  let suppressUntil=0;
  root.addEventListener('pointerdown',e=>{
    if(!available()||e.button!==0||pointers.size>1)return;
    if(e.target!==canvas&&!e.target.closest('.wing,.bay-tag'))return;
    const free=e.target===canvas;
    if(free){e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,captured:free});
    api.pointer(0,0);
  });
  root.addEventListener('pointermove',e=>{
    if(!available())return;
    const p=pointers.get(e.pointerId);
    if(!p){
      if(!pointers.size&&e.pointerType==='mouse'){
        const r=canvas.getBoundingClientRect();
        api.pointer(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1);
      }
      return;
    }
    if(!p.captured){
      if(pointers.size===1&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)return;
      if(!e.buttons)return;
      canvas.setPointerCapture(e.pointerId);p.captured=true;
    }
    root.classList.add('orbiting');
    suppressUntil=performance.now()+90;
    const pinch=pointers.size===2,before=pinch?distance():1;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(pinch)api.zoom(Math.log(distance()/before));
    else{
      const gain=clamp(6/canvas.clientWidth,.005,.0105);
      api.orbit(-dx*gain,dy*clamp(3.4/canvas.clientHeight,.0038,.008));
    }
  });
  root.addEventListener('click',e=>{
    if(e.detail&&performance.now()<suppressUntil&&e.target.closest('.wing,.bay-tag')){
      e.preventDefault();e.stopPropagation();
    }
  },true);
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,end);
  canvas.addEventListener('lostpointercapture',end);
  root.addEventListener('pointerleave',()=>{if(!pointers.size)api.pointer(0,0)});
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  root.addEventListener('wheel',e=>{
    if(!available()||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const unit=e.deltaMode===1?17:e.deltaMode===2?350:1;
    api.zoom(clamp(-e.deltaY*unit*.0019,-.35,.35));
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!available()||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    const keys={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.115],ArrowDown:[0,-.115]};
    if(Object.hasOwn(keys,e.key))api.orbit(...keys[e.key]);
    else if(e.key==='+'||e.key==='='||e.key==='-')api.zoom(e.key==='-'?-.12:.12);
    else if(e.code==='KeyR'||e.key==='Home')reset();
    else if(e.key==='Escape'&&!e.repeat){
      if(api.view()==='train')change(returnTo);
      else if(focus)toggle();
      else if(api.view()==='lower')change('overview');
      else reset();
    }else return;
    e.preventDefault();
  });
  const flip=select(root,'flip');
  flip.onclick=()=>{api.flip();update()};
  function side(below){
    rename(flip,below?'Top view':'Underside');
    flip.setAttribute('aria-pressed',String(below));
  }
  update();
  return {stop,side,release,update,showLabels:()=>!focus&&api.view()!=='train'};
}

// Keep the six groups tied to the nearest screen edge even as the model
// crosses the back of its orbit. Reuse the same buttons and SVG paths.
export function bearings(root,labels){
  const svg=root.querySelector('#lines'),center=labels.get('casino');
  const nodes=[];
  const ns='http://www.w3.org/2000/svg';
  for(const [id,button] of labels){
    if(id==='casino')continue;
    const ring=document.createElementNS(ns,'circle'),line=document.createElementNS(ns,'path');
    ring.setAttribute('r','5');
    for(const el of [line,ring]){el.setAttribute('stroke',button.style.getPropertyValue('--t'));svg.append(el)}
    nodes.push({id,button,ring,line,x:0,y:0});
  }
  const berths=root.querySelector('#berths'),shops=new Map();
  for(const bay of bays){
    const game=gamesAt(bay.id)[0],wing=wings.find(w=>w.games.includes(game));
    const b=document.createElement('button');
    b.type='button';b.className='bay-tag';b.dataset.bay=bay.id;
    const image=document.createElement('img');image.src=game.image;image.alt='';
    b.append(image,document.createTextNode(game.title));
    b.style.setProperty('--bay',game.accent);
    b.onclick=()=>{
      const district=labels.get(wing.id);
      // The cabinet host routes through the individual game thumbnail.
      // Older clients open a district menu and focus the matching game.
      const seat=district?.querySelector('[data-seat="'+game.id+'"]');
      if(seat){seat.click();return}
      district?.click();
      document.querySelector('#choices [data-play="'+game.id+'"]')?.focus({preventScroll:true});
    };
    b.title=game.title+' · '+wing.name;
    berths.append(b);shops.set(bay.id,{b,id:bay.id});
  }
  let zSign=1,sortPhase=0;
  function layout(points,w,h,yaw,elevation,view,moving,show){
    if(!show)return;
    const tall=w/h<=1.05&&h>=525;
    const sector=Math.PI/3;
    // Hysteresis keeps a label in its slot during idle movement.
    if(Math.abs(yaw-sortPhase)>sector*.55)sortPhase=Math.round(yaw/sector)*sector;
    if(Math.abs(elevation)>.08)zSign=elevation<0?-1:1;
    const upperRoom=h>680,mid=Math.min(h*.5,h-155);
    const spread=upperRoom?.275:.26;
    const lo=tall?Math.max(129,h*.195):0,hi=tall?h-Math.max(100,h*.155):0;
    for(const n of nodes){
      const p=points[n.id];n.x=p.x;n.y=p.y;
      const a=p.a+sortPhase+(tall?Math.PI/2:0);
      n.order=Math.cos(a);n.rank=Math.sin(a)*(tall?1:zSign);
    }
    nodes.sort((a,b)=>a.order-b.order);
    const boxes=[];
    // Read box dimensions before writing positions to avoid synchronous
    // layout between each of the 18 labels while dragging.
    for(const n of nodes){n.w=n.button.offsetWidth;n.h=n.button.offsetHeight}
    const cw=center.offsetWidth,ch=center.offsetHeight;
    for(const v of shops.values()){v.w=v.b.offsetWidth;v.h=v.b.offsetHeight}
    for(let side=0;side<2;side++){
      const col=nodes.slice(side*3,side*3+3).sort((a,b)=>a.rank-b.rank);
      for(const [i,n] of col.entries()){
        const {button,ring,line,x,y}=n;
        const cx=tall?w*(.18+i*.32):side?w-n.w/2-w*.018:n.w/2+w*.018;
        const cy=tall?((side===1)===(zSign===1)?lo:hi):mid+h*spread*(i-1);
        button.style.left=cx.toFixed(1)+'px';button.style.top=cy.toFixed(1)+'px';
        boxes.push([cx,cy,n.w/2,n.h/2]);
        line.setAttribute('d','M'+cx.toFixed(1)+' '+cy.toFixed(1)+'L'+x.toFixed(1)+' '+y.toFixed(1));
        ring.setAttribute('cx',x.toFixed(1));ring.setAttribute('cy',y.toFixed(1));
      }
    }
    const {x,y}=points.casino;
    center.style.left=x.toFixed(1)+'px';
    center.style.top=clamp(y,74,h-87).toFixed(1)+'px';
    boxes.push([x,y,cw/2,ch/2]);
    const wide=w>1040&&h>=580;
    for(const v of shops.values()){
      const {b}=v;
      let hide=view!=='overview'||moving||elevation<.28||!wide||!Number.isFinite(v.x);
      if(!hide){
        const x=v.x;
        let y=v.y+(v.front>1?1.38:-1.48)*v.scale;
        const bw=v.w/2,bh=v.h/2;
        if(Math.abs(v.front)<4){
          const gap=boxes.find(([u,t,a,c])=>Math.abs(x-u)<a+bw+8&&Math.abs(y-t)<c+bh+4);
          if(gap)y=gap[1]-gap[3]-bh-11;
        }
        hide=y<68||y>h-90||x<bw+12||x>w-bw-12||boxes.some(([u,v,a,c])=>Math.abs(x-u)<a+bw+5&&Math.abs(y-v)<c+bh+4);
        if(!hide){
          boxes.push([x,y,bw,bh]);b.style.transform='translate('+Math.round(x-bw)+'px,'+Math.round(y-bh)+'px)';
        }
      }
      b.style.visibility=hide?'hidden':'visible';
    }
  }
  function project(id,x,y,scale,front){
    const b=shops.get(id);if(b)Object.assign(b,{x,y,scale,front});
  }
  return {project,layout};
}
