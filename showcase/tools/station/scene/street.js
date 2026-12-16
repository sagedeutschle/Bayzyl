import {hosts} from './hosts.js';
import {minimap} from './minimap.js';
import {gamesAt,bays} from '../directory.js';
import {cabinet} from '../cabinet.js';
import * as T from 'three';
import {addresses,blocker,pedestrian,local,inside,gate} from './street-map.js';
import {areaAt,accessible} from './roam.js';
import {commerce} from './commerce.js';
import {crew} from './crew.js';
import {workshops} from './workshops.js';
import {shops} from './shops.js';
import {venues} from './venues.js';
import {boulevard} from './boulevard.js';
import {npcs} from './npcs.js';
import {bar} from './bar.js';
import {props} from './props.js';
import {secrets} from './secrets.js';
import {focus} from './interact.js';
import {prime} from './embedded.js';

const halls={projects:workshops,machines:workshops,money:commerce,products:commerce,agents:crew,marketing:crew};
const rooms={skybridge:'Skybridge',atrium:'Casino',orrery:'Orrery',club:'Jazz club',reef:'Aquarium',gardens:'Gardens'};
// Cabinet inks include dark browns. Tint those labels for the navy HUD.
const color=t=>[16,8,0].reduce((hex,bits)=>hex+Math.round(114+((t>>bits)&255)*.55).toString(16),'#');
export function street(parent,stores,tables,landmarks,deck){
  const group=new T.Group();group.name='street';parent.add(group);
  let hud,label,link,map,paint,oldX,oldZ,oldYaw,oldZoom,oldFov,oldPlace,place,talkEl,noteEl,heldEl,pose=null,hit=null,clock=0,placed=false;
  // Interaction output: sound cues, redraw requests, the dialog, the note pill and the held glass.
  const ui={cue:seq=>hud?.dispatchEvent(new CustomEvent('station-cue',{bubbles:true,detail:{seq}})),
    redraw:()=>hud?.dispatchEvent(new Event('station-redraw',{bubbles:true})),
    talk:detail=>hud?.dispatchEvent(new CustomEvent('station-talk',{bubbles:true,detail})),
    note(text){if(!noteEl)return;noteEl.textContent=text;noteEl.style.animation='none';void noteEl.offsetWidth;noteEl.style.animation='';},
    held(id,hex,name){if(!heldEl)return;heldEl.hidden=!id;if(id){heldEl.dataset.drink=id;heldEl.style.setProperty('--drink',hex);heldEl.setAttribute('aria-label',name);}},
    scope(on){if(!hud)return;if(on)hud.dataset.scope='1';else delete hud.dataset.scope;}};
  const plots=addresses(bays),bounds=[];
  const outside=boulevard(group,plots,blocker(bounds));
  const eggs=secrets(plots,ui),fizz=bar(group);
  const plazaLight=new T.HemisphereLight(0xdeeaff,0x94d9ff,.62);group.add(plazaLight);
  const buildings=plots.map(b=>{
    const interior=new T.Group();group.add(interior);
    interior.position.set(b.x,.05,b.z);interior.rotation.y=b.yaw;
    const build=halls[b.id]||(['disc','isles','glyph','weave','shift','cube'].includes(b.id)?shops:venues);
    const tick=build(interior,b.id,b,blocker(b.solids));
    gamesAt(b.id).forEach((game,k)=>cabinet(interior,b,game,k));
    const box=new T.Box3(new T.Vector3(-b.width/2,-1,-b.depth),new T.Vector3(b.width/2,b.height+1,0));
    interior.updateMatrix();box.applyMatrix4(interior.matrix);
    return {b,box,interior,tick};
  });
  const cast=hosts(parent,plots);
  // Mallow, his glass and the stream live in the street group: the floor hides every other child of its group while the player is away from the halls.
  const crowd=npcs(group,{fizz,eggs,ui}),stuff=props(parent,plots,ui),items=[...crowd.items,...stuff.items];
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  function draw(t,camera){
    const {x,z}=camera.position;
    group.visible=z<29;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    cast.draw(t,camera,frustum);
    clock=t;crowd.draw(t,camera,frustum);stuff.draw(t,camera,frustum);
    if(!group.visible)return;
    plazaLight.intensity=.62*Math.min(1,Math.max(0,(gate+4-z)/9));
    crowd.light(plazaLight);
    outside(t,deck.lifts);
    for(const {b,box,interior,tick} of buildings){
      const [u,v]=local(b,x,z);
      const nearby=Math.abs(u)<b.width*.5+1&&v>-b.depth-1;
      interior.visible=(v>0||nearby)&&frustum.intersectsBox(box);
      if(interior.visible)tick?.(t);
    }
    prime(group,camera);
  }
  const ground=pedestrian(plots,bounds,(x,z)=>{
    if(!accessible(x,z,1.67))return false;
    if(z<29){
      for(const p of tables){
        const dx=x-p.x,dz=z-p.z;
        if(Math.hypot(dx,dz)<1.79||Math.hypot(dx,dz-1.96)<.66)return false;
      }
      for(const p of landmarks)if(Math.hypot(x-p.x,z-p.z)<p.r+.26)return false;
    }
    return true;
  });
  // The locator and the movement test use the same metre grid. There are
  // no trigger teleports, even between the casino and the shopfronts.
  function locate(room,p){
    if(room!==hud){
      hud=room;label=room.querySelector('.sv-place');link=room.querySelector('.sv-open');
      map=room.querySelector('.sv-plan canvas');place=oldZoom=null;
      talkEl=room.querySelector('.sv-talk');noteEl=room.querySelector('.sv-note');heldEl=room.querySelector('.sv-held');
      if(talkEl&&!talkEl.dataset.bound){
        talkEl.dataset.bound='1';
        talkEl.addEventListener('click',()=>{const it=pose&&focus(items,pose,deck.above(),hit);if(it)it.use(pose,clock);});
      }
      crowd.reheld();ui.scope(stuff.items[0].held());
      if(!room.dataset.released){room.dataset.released='1';room.addEventListener('station-release',()=>stuff.release(pose));}
      paint=minimap(map,plots,tables);
    }
    // A resumed pose inside the bar block could never step out (travel checks only the destination), so the first locate moves it to the front.
    if(!placed){placed=true;if(fizz.solids.some(([cx,cz,hw,hd])=>Math.abs(p[0]-cx)<hw&&Math.abs(p[2]-cz)<hd)&&p[1]<5){p[0]=13;p[2]=-88.8;}}
    pose=p;stuff.tick(p);
    const [x,,z,,yaw,fov]=p,zoom=map.parentNode.getAttribute('aria-expanded')==='true';
    deck.prompt(p,room.querySelector('.sv-ride'));
    const up=deck.above(),hall=!up&&inside(plots,x,z),casino=!hall&&z>gate;
    const id=up?'skybridge':hall?.id||(casino?areaAt(x,z):'street');
    const area=hall?.shop?'products':hall?.id||(casino?id:'station');
    if(place!==id){
      place=id;room.dataset.location=id;room.dataset.vista=area;
      label.textContent=hall?.name||rooms[id]||'Arcade Row';
      label.style.setProperty('--accent',color(hall?.accent||(casino?0xffbe78:0x73ffe4)));
      if(noteEl)noteEl.textContent='';
      link.hidden=!hall;
      if(hall){
        const games=gamesAt(hall.id);
        link.textContent=games.length===1?'Play '+games[0].title:'Choose game';
        link.dataset.bay=hall.id;
      }
    }
    eggs.update(p,room,up,clock);
    hit=room.dataset.trip?null:focus(items,p,up,hit);
    if(talkEl){
      const text=hit?hit.label():'';
      if(talkEl.hidden!==!hit)talkEl.hidden=!hit;
      if(talkEl.textContent!==text)talkEl.textContent=text;
    }
    if(oldX===x&&oldZ===z&&oldYaw===yaw&&oldFov===fov&&oldPlace===id&&zoom===oldZoom)return;
    oldX=x;oldZ=z;oldYaw=yaw;oldZoom=zoom;oldPlace=id;oldFov=fov;
    paint(x,z,yaw,id,zoom,fov);
  }
  return {draw,locate,canStep:(x,z)=>cast.clear(x,z,deck.above())&&crowd.clear(x,z,deck.above())&&stuff.clear(x,z,deck.above())&&deck.canStep(ground,x,z),jump:deck.jump,ride:deck.ride,eggs,crowd,stuff};
}
