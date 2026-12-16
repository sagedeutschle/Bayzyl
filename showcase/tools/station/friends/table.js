import * as T from 'three';
import {baize,dispose,colors,seats,stack,mesh,placeMark,tableCache} from './baize.js';
import {die,card} from './pieces.js';

const clamp=T.MathUtils.clamp;
const reduced=()=>document.body.classList.contains('station-paused')||matchMedia('(prefers-reduced-motion:reduce)').matches;
const diceMove=s=>s.players[s.turn].hand.length?'reroll':'roll';
const cardsMove=s=>s.players[s.turn].hand.length?'hit':'deal';
export function score(p,game){
  if(p.bust)return 'Bust';
  if(!p.hand.length)return p.done?'Out':'';
  if(game==='duel'&&p.hand[0]===p.hand[1])return 'Pair of '+p.hand[0]+'s';
  return String(p.score);
}

// The lease pauses walking and lends the live scene, not a snapshot or a second canvas.
export function tabletop(lease,surface,act,onView,onFailure){
  const {scene,mainHall,tables,gpu,canvas}=lease;
  if(!mainHall||!scene||!canvas||!gpu||!Array.isArray(tables))throw Error('No table scene');
  const visible=mainHall.visible;
  const cache=tableCache();
  const camera=new T.PerspectiveCamera(43,1,.03,110);
  let game,root,items,state,start,motions=[],closed=false,setup=false,drag;
  let yaw=0,tilt=.86,zoom=1;
  const refresh=()=>lease.repaint(t=>{
    try{return paint(t);}
    catch{onFailure();return false;}
  });
  const setView=pitch=>{yaw=0;tilt=pitch;zoom=1;onView(tilt>1.4);refresh();};
  function paint(t){
    if(closed||!root)return false;
    const w=surface.clientWidth,h=surface.clientHeight;
    if(!w||!h)return false;
    const scale=Math.min(devicePixelRatio||1,1.6,Math.sqrt(1510000/(w*h)));
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale))
      gpu.setSize(Math.round(w*scale),Math.round(h*scale),false);
    camera.aspect=w/h;
    const d=Math.max(3.78,4.42/camera.aspect)*zoom*(game==='duel'?.88:1);
    // Rise above the seated guest as the end hand moves behind their head.
    const clearance=game==='blackjack' ? .40*T.MathUtils.smoothstep(-yaw,.14,.59) : 0;
    const pitch=setup?.62:Math.max(tilt,.48+clearance);
    camera.position.set(d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch)).add(root.position);
    camera.lookAt(root.position);camera.clearViewOffset();
    if(setup&&w>760)camera.setViewOffset(w,h,Math.min(w*.19,186),0,w,h);
    camera.updateProjectionMatrix();
    start??=t;
    const elapsed=reduced()?10:t-start;
    for(const motion of motions)motion(elapsed);
    const moving=motions.length>0&&elapsed<.78;
    if(!moving)motions=[];
    gpu.render(scene,camera);
    canvas.dataset.view=setup?'friends-setup':'friends-'+game;
    return moving;
  }
  function update(next,preview=false,action=''){
    if(closed)return;
    const prev=state;
    state=next;setup=preview;
    if(game!==state.game){
      game=state.game;
      const pos=tables.find(place=>place.id===game);
      if(!pos)throw Error('No modeled seat');
      if(root){dispose(root);items=root=null;}
      root=baize(game);root.position.set(pos.x,game==='duel'?1.215:.995,pos.z);
      scene.add(root);
    }
    if(items)dispose(items);
    items=new T.Group();root.add(items);
    start=undefined;motions=[];
    if(preview){cache.sweep();refresh();return;}
    const dice=game==='duel';
    const places=seats[state.players.length];
    const ended=state.phase!=='turn';
    function shadow(x,z,r){
      const shade=mesh(items,new T.CircleGeometry(1,32),new T.MeshBasicMaterial({
        color:0x030b15,transparent:true,opacity:.38,depthWrite:false
      }),x+.009,.002,z+.017);
      shade.rotation.x=-Math.PI/2;shade.scale.set(r,r*.79,1);
    }
    state.players.forEach((p,i)=>{
      const [x,z]=places[i],tint=colors[i];
      const active=state.turn===i&&!ended;
      const winner=state.winners.includes(i);
      const playing=active||winner;
      placeMark(items,x,z,p,i,playing,p.chips+' chips'+(p.hand.length?'   ·   '+score(p,game):''),cache);
      if(p.chips){
        shadow(x,z-.239,.084);
        stack(items,x,z-.239,p.chips/10,tint,undefined,cache);
      }
      // The unclaimed dice and face-down deck can be picked directly on the felt.
      const waiting=!p.hand.length&&active;
      const hand=waiting?(dice?[1,1]:[0,0]):p.hand;
      hand.forEach((value,j)=>{
        const piece=dice?die(value,tint,cache):card(value,cache);
        const dx=(j-(hand.length-1)/2)*(dice?.20:Math.min(.158,.346/(hand.length-1)));
        const y=dice?.083:.007+j*.006;
        const spin=dx*(dice?1.28:-.88);
        const back=waiting&&!dice?Math.PI:0;
        piece.position.set(x+dx,y,z);piece.rotation.set(0,spin,back,'YXZ');
        items.add(piece);shadow(x+dx,z,dice?.11:.119);
        if(!waiting&&prev?.turn===i&&['deal','hit','roll','reroll'].includes(action)&&
            (action!=='hit'||j===hand.length-1)){
          motions.push(elapsed=>{
            const f=clamp((elapsed-(action==='deal'?j*.13:0))/(dice?.68:.45),0,1);
            const rest=(1-f)**2;
            // Three diminishing parabolic hops settle the exact rolled faces.
            const bounce=f<.59?f*(.59-f)*5.1:f<.86?(f-.59)*(.86-f)*4:(f-.86)*(1-f)*3;
            piece.position.set(x+dx-(dice?.30:x+dx)*rest,y+(dice?bounce:.18*Math.sin(f*Math.PI)),z-(dice?.21:z+.42)*rest);
            piece.rotation.set(dice?rest*Math.PI*4:0,spin+rest*(j?1:-1),back+Math.PI*rest*(dice?2:1),'YXZ');
          });
        }
      });
    });
    if(state.pot){
      const paid=places.filter((_,i)=>!state.players[i].done||state.players[i].hand.length);
      for(const [i,[fromX,fromZ]] of paid.entries()){
        const x=(i-(paid.length-1)/2)*.127;
        shadow(x,-.41,.073);
        const pile=stack(items,x,-.41,state.ante/5,'#ffd072',.058,cache);
        if(action==='next'||action==='start')motions.push(elapsed=>{
          const q=(1-clamp(elapsed/.39,0,1))**2;
          pile.position.x=x+(fromX-x)*q;pile.position.z=-.41+(fromZ+.41)*q;
        });
      }
    }else if(action){
      for(const i of state.winners){
        const pile=stack(items,0,-.41,state.ante/5,'#ffd072',.058,cache);
        motions.push(elapsed=>{
          const q=clamp((elapsed-.38)/.36,0,1);
          pile.position.x=places[i][0]*q;pile.position.z=-.41+(places[i][1]+.171)*q;
          pile.visible=q<1;
        });
      }
    }
    cache.sweep();
    refresh();
  }
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0));
  function hit(e){
    if(setup||!state||state.phase!=='turn')return false;
    const box=surface.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera);
    plane.constant=-root.position.y-(game==='duel'?.10:.01)*root.scale.y;
    const v=ray.ray.intersectPlane(plane,new T.Vector3());
    if(!v)return false;
    root.worldToLocal(v);
    const [x,z]=seats[state.players.length][state.turn];
    return Math.abs(x-v.x)<.255&&Math.abs(z-v.z)<.164;
  }
  surface.onpointerdown=e=>{
    if(setup||!e.isPrimary||e.button!==0)return;
    surface.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,pick:hit(e),state};
  };
  surface.onpointermove=e=>{
    if(!drag){surface.style.cursor=hit(e)?'pointer':'grab';return;}
    if(e.pointerId!==drag.id)return;
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>8)drag.pick=false;
    if(drag.pick)return;
    yaw=clamp(drag.yaw+(drag.x-e.clientX)*.006,-.72,.72);
    tilt=clamp(drag.tilt+(drag.y-e.clientY)*.005,.48,1.51);
    onView(tilt>1.4);
    refresh();
  };
  surface.onpointercancel=surface.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  surface.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const pick=drag.pick&&drag.state===state&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<=8;
    drag=null;
    if(pick&&hit(e))act(game==='duel'?diceMove(state):cardsMove(state));
  };
  surface.onwheel=e=>{e.preventDefault();zoom=clamp(zoom+e.deltaY*.001,.79,1.16);refresh();};
  const resize=new ResizeObserver(refresh);resize.observe(surface);
  document.addEventListener('stationmotion',refresh);
  document.addEventListener('visibilitychange',refresh);
  mainHall.visible=true;
  return {update,reset:()=>setView(.86),overhead:()=>setView(tilt>1.4?.86:1.5),
    close(){
      if(closed)return;
      closed=true;resize.disconnect();
      document.removeEventListener('stationmotion',refresh);
      document.removeEventListener('visibilitychange',refresh);
      surface.onpointerdown=surface.onpointermove=surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=surface.onwheel=null;
      try{if(root)dispose(root);cache.close();}
      finally{mainHall.visible=visible;}
    }};
}
