import {gamesAt,bays} from '../directory.js';
import {cabinet} from '../cabinet.js';
import * as T from 'three';
import {addresses,blocker,pedestrian,local,inside,gate,lane} from './street-map.js';
import {areaAt,accessible} from './roam.js';
import {commerce} from './commerce.js';
import {crew} from './crew.js';
import {workshops} from './workshops.js';
import {shops} from './shops.js';
import {venues} from './venues.js';
import {boulevard} from './boulevard.js';

const halls={projects:workshops,machines:workshops,money:commerce,products:commerce,agents:crew,marketing:crew};
const rooms={skybridge:'Skybridge',atrium:'Casino',orrery:'Orrery',club:'Jazz club',reef:'Aquarium',gardens:'Gardens'};
const color=t=>'#'+t.toString(16).padStart(6,'0');
export function street(parent,stores,tables,landmarks,deck){
  const group=new T.Group();group.name='street';parent.add(group);
  const plots=addresses(bays),bounds=[];
  const outside=boulevard(group,plots,blocker(bounds));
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
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  function draw(t,camera){
    const {x,z}=camera.position;
    group.visible=z<29;
    if(!group.visible)return;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    plazaLight.intensity=.62*Math.min(1,Math.max(0,(gate+4-z)/9));
    outside(t,deck.lifts);
    for(const {b,box,interior,tick} of buildings){
      const [u,v]=local(b,x,z);
      const nearby=Math.abs(u)<b.width*.5+1&&v>-b.depth-1;
      interior.visible=(v>0||nearby)&&frustum.intersectsBox(box);
      if(interior.visible)tick?.(t);
    }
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
  let hud,label,link,map,oldX,oldZ,oldYaw,oldZoom,place;
  function locate(room,p){
    if(room!==hud){
      hud=room;label=room.querySelector('.sv-place');link=room.querySelector('.sv-open');
      map=room.querySelector('.sv-plan canvas');place=oldZoom=null;
    }
    const [x,,z,,yaw]=p,zoom=map.parentNode.getAttribute('aria-expanded')==='true';
    deck.prompt(p,room.querySelector('.sv-ride'));
    const up=deck.above(),hall=!up&&inside(plots,x,z),casino=!hall&&z>gate;
    const id=up?'skybridge':hall?.id||(casino?areaAt(x,z):'street');
    const area=hall?.shop?'products':hall?.id||(casino?id:'station');
    if(place!==id){
      place=id;room.dataset.location=id;room.dataset.vista=area;
      label.textContent=hall?.name||rooms[id]||'Arcade Row';
      label.style.setProperty('--accent',color(hall?.accent||(casino?0xffbe78:0x73ffe4)));
      link.hidden=!hall;
      if(hall){
        const games=gamesAt(hall.id);
        link.textContent=games.length===1?'Play '+games[0].title:'Choose game';
        link.dataset.bay=hall.id;
      }
    }
    if(oldX===x&&oldZ===z&&oldYaw===yaw&&zoom===oldZoom)return;
    oldX=x;oldZ=z;oldYaw=yaw;oldZoom=zoom;
    const zone=casino&&z>gate+2,scale=zone?3.99:3.36;
    const g=map.getContext('2d');g.resetTransform();g.clearRect(0,0,512,512);
    g.translate(256,256);g.scale(scale,scale);g.translate(0,zone?-34:-lane);
    function rect(x,z,w,h,tint,text,active){
      g.fillStyle=active?tint:tint+'39';g.strokeStyle=tint;g.lineWidth=.59;
      g.fillRect(x-w/2,z-h/2,w,h);g.strokeRect(x-w/2,z-h/2,w,h);
      if(!zoom||!text)return;
      g.fillStyle=active?'#071125':'#fffbec';g.font='800 4.1px Barlow, sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.fillText(text,x,z,w-1.2);
    }
    if(zone){
      rect(0,-25,18,4,'#71efd8','Street');
      rect(0,4,34,51,'#fbb977','Casino',id==='atrium');
      for(const [u,v,k,t] of [[0,46,'orrery','#fcce82'],[-32,46,'club','#f46da3'],[32,46,'gardens','#99ffca'],[0,78,'reef','#6fb6ff']]){
        rect(u,v,30.6,30.6,t,rooms[k],k===id);
      }
    }else{
      rect(0,lane,84,80,'#354765');
      for(const b of plots){
        g.save();g.translate(b.x,b.z);g.rotate(-b.yaw);
        rect(0,-b.depth*.5,b.width,b.depth,color(b.accent),'',b===hall);
        if(zoom&&!b.shop){
          g.save();g.translate(0,-b.depth*.5);g.rotate(b.yaw);
          g.fillStyle=b===hall?'#051423':'#fff6df';g.font='800 4.8px Barlow,sans-serif';
          g.textAlign='center';g.textBaseline='middle';g.fillText(b.name,0,0,(b.s?b.depth:b.width)-1);g.restore();
        }
        g.fillStyle='#fff';g.fillRect(-b.door,-.32,b.door*2,1.3);
        g.restore();
        if(zoom&&b.shop){
          const s=Math.sign(b.x);
          g.fillStyle='#fff3db';g.textAlign=s>0?'left':'right';g.font='800 3.72px Barlow,sans-serif';
          g.fillText(b.name,s*18.4,b.z+.81,19);
        }
      }
      rect(0,lane-16,76,1.26,'#81ffff','',up);
      for(const end of [-39,39]){
        rect(end,lane-16,4,4,'#ffd174','',true);
        if(zoom){g.textAlign='center';g.fillStyle='#ffe9a7';g.fillText('Lift',end,lane-20);}
      }
      rect(0,gate+10,31,20,'#ffbb81','Casino',casino);
    }
    g.translate(x,z);g.rotate(-yaw);g.scale(zoom?.68:1.35,zoom?.68:1.35);
    g.fillStyle='#fff8';g.beginPath();g.moveTo(0,0);g.arc(0,0,14,-2.22,-.92);g.fill();
    g.lineWidth=1.4;g.strokeStyle='#041226';g.fillStyle='#fff';g.beginPath();
    g.moveTo(0,-5.6);g.lineTo(3.9,4.4);g.lineTo(0,2.4);g.lineTo(-3.9,4.4);g.closePath();g.stroke();g.fill();
  }
  return {draw,locate,canStep:(x,z)=>deck.canStep(ground,x,z),jump:deck.jump,ride:deck.ride};
}
