import {arrival} from '../directory.js';
import * as T from 'three';
import {pedestrianDeck} from './mezzanine.js';
import {street} from './street.js';
import {entry,gate} from './street-map.js';
import {hall} from './hall.js';
import {areaAt,roam,wings,wrap} from './roam.js';
import {promenade} from './promenade.js';
import {markets,shopView,walkView,trainView} from './districts.js';
import * as S from './surface.js';

// The overhead floor and the view from each chair are one scene. Intersecting
// each sign's camera ray with the baize places all tables on the same plane.
export function casino(root,getArt,stores){
  let walking='',city,mainHall;
  const path=pedestrianDeck();
  function resetWalk(){
    path.reset();
    const starts={atrium:[0,1.67,18,-.095,0,72],orrery:[0,1.67,33,-.16,Math.PI,72],
      reef:[0,1.67,63,-.08,Math.PI,75],gardens:[18.1,1.67,46,-.07,-Math.PI/2,72],club:[-18.1,1.67,46,-.10,Math.PI/2,72]};
    const initial=arrival(walking,starts,entry);
    current.splice(0,6,...initial);
    dirty=true;start();
  }
  const canvas=document.createElement('canvas');
  canvas.className='cs-world';
  canvas.setAttribute('aria-hidden','true');
  const options={antialias:true,alpha:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',options);
  if(!context)throw Error('WebGL 2 unavailable');
  const gpu=new T.WebGLRenderer({...options,canvas,context});
  gpu.outputColorSpace=T.SRGBColorSpace;
  gpu.toneMapping=T.NeutralToneMapping;gpu.toneMappingExposure=1.1;S.attach(gpu);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.04,480);
  // Neutral tone mapping lowers the darks; S.LIFT holds mean luminance within a few percent (one edit reverts it).
  const lift=S.LIFT.light;scene.add(new T.HemisphereLight(0xffedec,S.LIFT.ground,2.05*lift));
  function lamp(col,power,x,y,z){
    const l=new T.DirectionalLight(col,power);l.position.set(x,y,z);scene.add(l);
  }
  lamp(0xffdda0,2.38*lift,-4,8,2);lamp(0x998bff,1.8*lift,2,4,-6);
  scene.fog=new T.FogExp2(0x401139,.009);
  // A fixed architectural footprint keeps the terraces and stair landings
  // connected at every screen width. The overhead directory still fits the DOM.
  let cue=null,deck='atrium',tour=null,controls=[],dirty=true;
  const poses={...wings,
    atrium:[0,8.2,26.7,.096,0,61],
    bridge:[-8.9,11.08,-11.03,.24,-1.788,60],
    penthouse:[13.57,15.96,5.69,.419,1.05,79]
  };
  const portal=new T.Box3(new T.Vector3(-18,0,gate-3),new T.Vector3(18,21,gate+3));
  const visible=new T.Frustum(),matrix=new T.Matrix4();
  const current=[...poses.atrium],projected=new T.Vector3();
  let detached=false,activeArea='',annex;
  function refreshArea(){
    if(walking){
      if(!seat)city?.locate(room,current);
      if(trip)room.dataset.vista=trip.id;
      return;
    }
    const area=areaAt(current[0],current[2]);
    const vista=area==='atrium'?(deck in wings?'atrium':deck):area;
    if(vista!==activeArea){
      activeArea=vista;
      room.dataset.vista=vista;
      room.querySelectorAll('[data-vista-choice]').forEach(b=>b.setAttribute('aria-pressed',String(vista===b.dataset.vistaChoice)));
    }
  }
  let trip=null;
  function showTrip(){
    room.dataset.trip=trip?.kind||'';
    const next=room.querySelector('[data-trip-choice=next]');
    if(next&&trip?.kind==='shops')next.textContent='Next '+(trip.index+1)+'/'+markets[trip.id].length;
    const exit=room.querySelector('[data-trip-choice=exit]');
    if(exit&&trip)exit.textContent=trip.kind==='shops'?'Exit':trip.kind==='ride'?'Exit train':'Exit skywalk';
  }
  function excursion(kind){
    if(!active||seat||lost||flight||tour||deck==='directory')return;
    if(kind==='exit'){
      if(trip){
        const home=trip.from;
        trip=null;drive.stop();current.splice(0,6,...home);
        applyView();refreshArea();start();
      }
      return;
    }
    if(kind==='next'){
      if(trip?.kind!=='shops')return;
      trip.index=(trip.index+1)%markets[trip.id].length;
    }else{
      if(!['ride','shops','walk'].includes(kind))return;
      const here=areaAt(current[0],current[2]);
      const id=kind!=='shops'&&here==='atrium'?'orrery':here;
      trip={kind,id,index:0,returnTo:activeArea||deck,from:current.slice()};
    }
    drive.stop();
    const {id,index}=trip;
    deck=id;detached=true;
    const p=trip.kind==='ride'?trainView(id,t):trip.kind==='walk'?walkView(id):shopView(id,index);
    trip.bearing=p[4];current.splice(0,6,...p);
    applyView();refreshArea();start();
    if(!paused)canvas.animate([{opacity:.36},{opacity:1}],{duration:240});
  }
  window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||!active||seat||lost||e.key!=='Escape'||e.repeat)return;
    if(walking){
      if(document.pointerLockElement||drive.captured())return;
      if(trip){excursion('exit');e.preventDefault();return;}
      const map=room.querySelector('.sv-plan');
      if(map?.getAttribute('aria-expanded')==='true')map.click();
      else location.hash='station';
      e.preventDefault();return;
    }
    const guide=room.querySelector('.cs-guide');
    if(guide?.open){e.preventDefault();guide.open=false;guide.querySelector('summary').focus({preventScroll:true});}
    else if(trip){e.preventDefault();excursion('exit');}
  });
  const applyView=()=>{
    showTrip();
    const grand=deck!=='directory'&&!lost;
    room.classList.toggle('cs-grand',grand);
    room.classList.toggle('sv-walking',!!walking&&grand);
    activeArea='';room.dataset.vista=lost?'directory':deck;
    room.querySelectorAll('[data-vista-choice]').forEach(b=>b.setAttribute('aria-pressed',String(deck===b.dataset.vistaChoice)));
    room.querySelectorAll('.cs-floor [data-game]').forEach(b=>{b.hidden=false;});
    room.querySelector('.cs-floor')?.toggleAttribute('inert',grand);
    dirty=true;
  };
  function hubView(now){
    const target=poses[deck];
    if(!tour){
      if(walking&&!trip&&path.update(now,current,paused))dirty=true;
      if(drive.step(now))dirty=true;
      if(trip?.kind==='ride'){
        // Inherit train motion while allowing the passenger to pan and zoom.
        const p=trainView(trip.id,t);
        current[4]=wrap(current[4]+p[4]-trip.bearing);trip.bearing=p[4];
        for(let i=0;i<3;i++)current[i]=p[i];
      }else if(trip&&areaAt(current[0],current[2])!==trip.id){
        trip=null;showTrip();
      }
      refreshArea();
      return;
    }
    const u=paused?1:Math.min(1,(now-tour.start)/tour.duration);
    const f=u*u*(3-2*u);
    for(let i=0;i<6;i++)current[i]=T.MathUtils.lerp(tour.from[i],target[i],f);
    current[4]=wrap(tour.from[4]+wrap(target[4]-tour.from[4])*f);
    // Bow the path towards the open center so it clears the hanging crystals.
    current[0]-=Math.sin(Math.PI*f)*(deck==='penthouse'||tour.from[0]>12?4.8:0);
    if((tour.from[2]>20&&deck==='penthouse')||(tour.from[0]>12&&deck==='atrium'))
      current[1]-=2.17*Math.sin(Math.PI*f);
    if(u===1){tour=null;room.classList.remove('cs-touring');dirty=true;}
  }
  function pinGames(){
    const occupied=[];
    const compact=h<355&&w>470;
    const narrow=matchMedia('(max-width:1060px)').matches;
    const mobile=matchMedia('(max-width:660px)').matches;
    const bottom=compact?68:narrow?126:84;
    if(current[2]>30||walking&&(current[2]<-17||Math.abs(current[0])>=16)||trip?.kind==='shops'){
      for(const b of controls)if(!b.hidden)b.hidden=true;
      dirty=false;
      return;
    }
    for(let i=0;i<controls.length;i++){
      const p=tables[i],b=controls[i];
      projected.set(p.x,1.35,p.z).project(camera);
      let x=(1+projected.x)*w/2,y=(1-projected.y)*h/2;
      const inFrame=projected.z<1&&projected.z>0;
      const r=T.MathUtils.clamp(1.16*h/Math.max(1,camera.position.distanceTo(projected.set(p.x,.84,p.z))),26,48);
      const size=w<650?36:Math.round(r);
      // Only place emblems over the visible part of the floor. The nearer
      // games fall behind the suite floor or the bridge's carpeted deck.
      const occluded=walking?Math.hypot(p.x-current[0],p.z-current[2])>10.4:!detached&&(deck==='bridge'&&p.z<camera.position.z+5||
        deck==='penthouse'&&p.x>camera.position.x-11.8);
      const free=(u,v)=>u>=24&&u<=w-24&&v>=77&&v<=h-bottom&&
        !(v>h-(compact?165:narrow?216:125)&&(u<108||u>w-80))&&
        !(mobile&&!compact&&v>h-164&&Math.abs(u-w/2)<63)&&
        !occupied.some(a=>Math.hypot(a.x-u,a.y-v)<(size+a.size)*.53);
      // Give a distant sign a few pixels of breathing room in perspective.
      // The overhead view keeps the full directory on narrow screens.
      if(!occluded&&inFrame&&!free(x,y)){
        for(const [dx,dy] of [[0,-.26],[.28,0],[-.28,0],[0,.26],[.22,-.22],[-.22,-.22]]){
          if(!free(x+dx*size,y+dy*size))continue;
          x+=dx*size;y+=dy*size;break;
        }
      }
      b.hidden=occluded||!inFrame||!free(x,y);
      if(b.hidden)continue;
      occupied.push({x,y,size});
      b.style.setProperty('--pin-x',x+'px');b.style.setProperty('--pin-y',y+'px');
      b.style.setProperty('--pin-size',size+'px');
      b.classList.toggle('cs-edge-left',x<105);b.classList.toggle('cs-edge-right',x>w-105);
    }
    room.querySelector('.cs-floor')?.removeAttribute('inert');
    dirty=false;
  }
  let room,group,animate,tables=[],centers=[],backdrop,hover,seat='',active=false,paused=false;
  let key='',raf=0,previous=0,t=0,flight,lost=false,intersecting=true;
  const home=new T.Vector3(),eye=new T.Vector3();
  let fov=30,pitch=1,w=0,h=0,pixelWidth=0,pixelHeight=0;
  const start=()=>{if(active&&!lost&&!raf&&intersecting&&!document.hidden)raf=requestAnimationFrame(draw);};
  const guided={canStep:()=>false,jump(){},ride(){}};
  const drive=roam(root,current,
    ()=>active&&!document.querySelector('dialog[open]')&&intersecting&&!lost&&!flight&&!tour&&!seat&&deck!=='directory'&&!document.hidden,
    ()=>{detached=true;dirty=true;start();},
    ()=>trip?excursion("exit"):resetWalk(),()=>trip?guided:city);
  const reduce=()=>document.body.classList.contains('station-paused');
  const resize=new ResizeObserver(fit);
  new IntersectionObserver(([entry])=>{intersecting=entry.isIntersecting;if(!intersecting)drive.stop();previous=0;start();}).observe(root);
  function clear(){
    if(!group)return;
    const resources=new Set();
    group.traverse(item=>{
      if(item.isInstancedMesh)resources.add(item);
      if(item.geometry)resources.add(item.geometry);
      if(item.material)for(const m of [item.material].flat()){
        for(const slot of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','emissiveMap','aoMap','envMap']){
          const tex=m[slot];if(tex&&tex!==backdrop&&!S.isShared(tex))resources.add(tex);
        }
        if(!S.isShared(m))resources.add(m);
      }
    });
    scene.remove(group);
    for(const r of resources)r.dispose();
    group=annex=city=mainHall=null;
  }
  function build(){
    clear();group=new T.Group();scene.add(group);
    const main=new T.Group();group.add(main);
    mainHall=main;
    const walkway=walking?[]:null;
    animate=hall(main,tables,backdrop,centers,deck!=='directory',walkway);
    if(walking)city=street(group,stores,tables,walkway,path);
    if(deck!=='directory')annex=promenade(group,main);
    S.settle(group);gpu.compileAsync?.(scene,camera).catch(()=>{});
  }
  getArt().then(bitmap=>{
    if(lost)return;
    backdrop=new T.Texture(bitmap);
    backdrop.colorSpace=T.SRGBColorSpace;
    backdrop.repeat.y=-1;backdrop.offset.y=1;backdrop.needsUpdate=true;
    if(group){
      const wall=group.getObjectByName('panorama');
      if(wall){wall.material.map=backdrop;wall.material.color.set(0xffd9fa);wall.material.needsUpdate=true;}
    }
    start();
  }).catch(()=>{});
  function pose(chair,amount){
    const target=chair||tables[0];if(!target)return;
    const isGrand=deck!=='directory';
    if(isGrand){
      home.set(...current.slice(0,3));
      // Tilt down slightly on short portrait screens to clear the thumb controls.
      const lift=Math.max(0,Math.min(.20,(690-h)*.00085))*Math.max(0,Math.min(1,(1.12-camera.aspect)*3));
      pitch=current[3]+(!walking&&current[2]<30?lift:0);fov=current[5]+Math.max(0,1.35-camera.aspect)*27;
    }
    eye.set(target.x,1.60,target.z+1.96);
    camera.position.lerpVectors(home,eye,amount);
    // Arc over the last row of chairs, then tilt up towards the croupier.
    camera.position.z+=Math.sin(amount*Math.PI)*1.7;
    if(!walking&&(deck==='penthouse'||deck==='bridge'))
      camera.position.y+=Math.sin(amount*Math.PI)*1.92;
    const yaw0=isGrand?current[4]:0;
    const yaw=yaw0+wrap(Math.atan(.24*camera.aspect*.554)-yaw0)*amount;
    camera.rotation.set(-T.MathUtils.lerp(pitch,.33,amount),yaw,0,'YXZ');
    // Keep the entire modeled rail intact on approach and departure.
    camera.near=!flight&&seat?2.48:.04;
    camera.fov=T.MathUtils.lerp(fov,58,amount);
    scene.fog.density=T.MathUtils.lerp(isGrand?.009:.0026,.016,amount);
    // On a tall phone floor the selected row can be far below the fold.
    // Land on the visible part of the canvas before switching to the table.
    camera.clearViewOffset();
    if(flight&&amount>0&&h>innerHeight){
      const box=room.getBoundingClientRect();
      const top=Math.max(0,-box.top),bottom=Math.min(h,innerHeight-box.top);
      const y=((top+bottom)/2-h/2)*amount;
      camera.setViewOffset(w,h,0,-y,w,h);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function fit(){
    if(!active||lost||!room)return;
    const width=room.clientWidth,height=room.clientHeight;
    // During an orientation change the layout can briefly collapse to a
    // scrollbar. Preserve the last valid frame until the room has settled.
    if(width<120||height<120)return;
    if(w!==width||h!==height){
      w=width;h=height;
      const scale=Math.min(devicePixelRatio||1,1.6,Math.sqrt(1510000/(w*h)));
      pixelWidth=Math.round(w*scale);pixelHeight=Math.round(h*scale);
    }
    camera.aspect=w/h;
    dirty=true;
    const next=deck==='directory'?w+'-'+h:walking?'street':'atrium';
    if(!seat&&key!==next&&deck!=='directory'){
      if(!controls.length)return;
      key=next;
      centers=[{x:-6.05,z:-7.2},{x:6.05,z:-7.2},{x:-6.05,z:7.2},{x:6.05,z:7.2}];
      // Keep a chair-free central aisle between the stairs and the Orrery.
      if(walking)for(const p of centers)p.x+=Math.sign(p.x)*1.46;
      tables=controls.map((el,i)=>{
        const center=centers[i<5?0:i<11?1:i<17?2:3];
        const coord=k=>parseFloat(el.style.getPropertyValue(k))*.01-.5;
        return {id:el.dataset.game,r:1.52,x:center.x+coord('--x')*12.48,z:center.z+coord('--y')*15.4};
      });
      build();
    }
    if(!seat&&key!==next&&deck==='directory'){
      const tall=matchMedia('(max-width:940px)').matches;
      const signs=Array.from(room.querySelectorAll('.cs-floor [data-game]'));
      const lounges=Array.from(room.querySelectorAll('.cs-floor h3'));
      if(!signs.length||!lounges.length)return;
      key=next;fov=tall?22:27;pitch=tall?1.07:.90;
      const span=Math.max(tall?48:31,(tall?12.5:30)/camera.aspect);
      let distance=span/(2*Math.tan(fov*Math.PI/360));
      const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.84);
      const frame=room.getBoundingClientRect();
      const project=el=>{
        const b=el.getBoundingClientRect();
        const px=b.left+b.width/2-frame.left-room.clientLeft,py=b.top+b.height/2-frame.top-room.clientTop;
        ray.setFromCamera({x:px/w*2-1,y:1-py/h*2},camera);
        const {x,z}=ray.ray.intersectPlane(plane,new T.Vector3());
        return {x,z};
      };
      function layout(){
        home.set(0,.84+distance*Math.sin(pitch),distance*Math.cos(pitch));
        pose({x:0,z:0},0);
        tables=signs.map(el=>({id:el.dataset.game,...project(el),r:1.52}));
        centers=lounges.map(project);
      }
      layout();
      // Keep chairs, dealers and each central landmark apart even when the
      // browser is unusually tall. Changing distance preserves screen positions.
      let scale=1;
      const fixtures=[...tables,...centers];
      for(const [i,a] of fixtures.entries()){
        for(const b of fixtures.slice(i+1)){
          const d=Math.hypot((a.x-b.x)/4.7,(a.z-b.z)/4.25);
          if(d>0)scale=Math.max(scale,1/d);
        }
      }
      if(scale>1){distance*=scale;layout();}
      build();
    }
    start();
  }
  function finish(){
    if(!flight)return;
    const done=flight.done;
    flight=null;
    room.classList.remove('cs-flying');
    done?.();
  }
  function draw(now){
    raf=0;
    if(document.hidden||!active||!intersecting||lost||!group)return;
    if(w!==room.clientWidth||h!==room.clientHeight)fit();
    if(!paused&&!flight&&!tour&&!dirty&&!(walking&&drive.moving())&&previous&&now-previous<(seat?49:32)){start();return;}
    if(!paused&&previous)t+=Math.min(.1,(now-previous)/1000);
    previous=now;
    let amount=seat?1:0,complete=false;
    if(flight){
      const u=paused?1:Math.min(1,(now-flight.start)/flight.duration);
      const f=1-Math.pow(1-u,2.6);
      amount=flight.back?1-u*u*(3-2*u):f;
      complete=u>=1;
    }
    if(deck!=='directory')hubView(now);
    pose(tables.find(a=>a.id===(flight?.id||seat)),amount);
    if(cue&&now-cue.start>1650)cue=null;
    const plaza=walking&&(current[2]<=gate||Math.abs(current[0])>=16&&current[2]<2);
    if(city){
      city.draw(t,camera);
      scene.fog.density=plaza?.006:.009;
    }
    const seeHall=!city||current[2]>gate||visible.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsBox(portal);
    const nearHall=!city||current[2]>gate-1&&Math.abs(current[0])<16||current[2]>2;
    // The inner wings have no exterior faces visible from across the boulevard.
    if(annex&&!nearHall){
      for(const child of group.children)if(child!==mainHall&&child.name!=='street')child.visible=false;
      mainHall.visible=seeHall&&current[2]<gate;
    }
    if(!annex||(!nearHall?mainHall.visible:annex(t,camera)))animate(t,flight||seat?null:tables.find(a=>a.id===hover),
      amount>.60?tables.find(a=>a.id===(flight?.id||seat)):null,
      cue&&seat&&!paused?{kind:cue.kind,age:Math.max(0,now-cue.start)/1000}:null);
    // Resizing clears the WebGL buffer. Do it in the same frame as the
    // replacement draw, including when the user has turned off motion.
    if(canvas.width!==pixelWidth||canvas.height!==pixelHeight)
      gpu.setSize(pixelWidth,pixelHeight,false);
    gpu.render(scene,camera);
    if(!seat&&!flight&&!tour&&dirty&&deck!=='directory')pinGames();
    if(seat||deck==='directory')dirty=false;
    if(!canvas.dataset.tables){
      canvas.dataset.tables=String(tables.length);
      canvas.dataset.faces=String(gpu.info.render.triangles);
      canvas.dataset.draws=String(gpu.info.render.calls);
    }
    if(flight||tour||seat||deck==='directory')canvas.dataset.view=flight||tour?'moving':seat||'balcony';
    if(complete){finish();dirty=true;}
    if(!seat&&deck!=='directory'&&!flight&&!tour){
      const view=walking?room.dataset.location:activeArea||deck;
      if(canvas.dataset.view!==view)canvas.dataset.view=view;
    }
    if(!paused||flight||tour||drive.moving()||(walking&&!seat&&path.moving())||(!seat&&dirty))start();
  }
  const track=event=>{
    const id=event.target.closest('[data-game]')?.dataset.game;
    if(hover!==id){hover=id;start();}
  };
  root.addEventListener('pointerover',track);root.addEventListener('focusin',track);
  root.addEventListener('pointerleave',()=>{hover=null;start();});
  document.addEventListener('stationmotion',()=>{paused=reduce();previous=0;start();});
  window.addEventListener('resize',start);
  document.addEventListener('visibilitychange',()=>{previous=0;start();});
  canvas.addEventListener('webglcontextlost',ev=>{
    ev.preventDefault();drive.stop();lost=true;tour=null;finish();clear();canvas.remove();applyView();
    room?.classList.remove('cs-modeled','cs-touring','cs-flying');resize.disconnect();backdrop?.dispose();S.release(gpu);gpu.dispose();
  });
  function go(choice){
    if(!active||seat||lost||flight||!(choice==='directory'||Object.hasOwn(poses,choice)))return;
    if(choice===deck&&!detached&&!tour&&!trip)return;
    trip=null;
    drive.stop();
    const directory=choice==='directory'||deck==='directory';
    // A short dissolve avoids flying through the walls between wings.
    const cut=directory||detached||choice in wings||deck in wings||tour;
    tour=paused||cut?null:{from:current.slice(),start:performance.now(),duration:1250};
    detached=false;deck=choice;
    if(!tour&&poses[choice])current.splice(0,6,...poses[choice]);
    room.classList.toggle('cs-touring',!!tour);
    applyView();fit();
    if(directory)room.scrollIntoView({block:'start',behavior:'instant'});
    if(cut&&!paused)canvas.animate([{opacity:.38},{opacity:1}],{duration:270});
    start();
  }
  return {
    arcade(fromSeat){
      if(!active||flight||tour||(seat&&seat!==fromSeat)||lost)return null;
      drive.stop();active=false;resize.disconnect();previous=0;
      cancelAnimationFrame(raf);raf=0;
      // A borrowed table submits frames only while pieces are moving or the
      // camera changes. Walking and the gallery never draw during this lease.
      let released=false;
      function repaint(paint){
        if(raf||lost||released||document.hidden)return;
        raf=requestAnimationFrame(now=>{
          raf=0;
          if(lost||released||document.hidden)return;
          if(!paused&&previous)t+=Math.min(.1,(now-previous)/1000);
          previous=now;
          if(paint(t))repaint(paint);
          else previous=0;
        });
      }
      return {gpu,canvas,scene,mainHall,tables,repaint,release(){
        if(released)return;
        released=true;cancelAnimationFrame(raf);raf=0;
        if(lost||!room?.isConnected)return;
        active=true;dirty=true;previous=0;resize.observe(room);fit();start();
      }};
    },
    rideLift(){if(walking&&!seat){path.ride(current);start();}},
    refresh(){dirty=true;start();},
    sync(id,mode=''){
      drive.stop();
      if(lost)return;
      if(walking!==mode||!active){

        walking=mode;
        deck=activeArea in wings?activeArea:'atrium';
        tour=trip=null;detached=!!walking;
        if(walking){
          resetWalk();
        }else current.splice(0,6,...poses[deck]);
      }
      room=root.querySelector('.cs-room');
      const mouse=room.querySelector('.sv-mouse');
      if(mouse)mouse.hidden=!room.querySelector('.cs-glass')?.requestPointerLock;
      room.querySelector('.cs-scene').after(canvas);
      room.classList.add('cs-modeled');
      controls=Array.from(room.querySelectorAll('.cs-floor [data-game]'));
      applyView();
      room.classList.toggle('cs-flying',!!flight);
      resize.disconnect();resize.observe(room);
      seat=id||'';active=true;paused=reduce();
      fit();
    },
    cue(kind){
      cue=kind&&!paused&&seat?{kind,start:performance.now()}:null;
      if(cue)start();
    },
    position(){return trip?trip.from.slice():current.slice();},
    excursion,
    fly(id,done){
      if(flight||tour)return;
      drive.stop();
      if(!active||paused||lost||!tables.length||current[2]<gate||current[2]>30){done();return;}
      const back=!id;
      flight={start:performance.now(),id:id||seat,back,duration:back?660:940,done:back?null:done};
      if(back)done();
      room.classList.add('cs-flying');
      start();
    },
    stop(){
      if(trip){current.splice(0,6,...trip.from);trip=null;}
      if(tour)current.splice(0,6,...poses[deck]);
      drive.stop();
      cue=null;active=false;previous=0;resize.disconnect();flight=tour=null;
      cancelAnimationFrame(raf);raf=0;
    }
  };
}
