// Offline scene contract. Reads the selected checkout, writes only ./walk-arcade/.
// Run with node walk.test.mjs [--standalone] or node walk.test.mjs --web.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const esbuild=require('esbuild');
const {chromium}=require('playwright');
const web=process.argv.includes('--web');
const station=import.meta.dirname,output=join(station,'qa',web?'walk-web':'walk-arcade');
const standalone=process.argv.includes('--standalone');
await mkdir(output,{recursive:true});
const source=file=>readFile(join(station,file),'utf8');
const casino=await source('casino.js'),floor=await source('scene/floor.js');
const positions=JSON.parse(casino.match(/export const casinoPlan\s*=\s*(\[[\s\S]*?\]);/)[1]).flat();
const casinoIds=Array.from(casino.match(/const games\s*=\s*\[([\s\S]*?)\]\s*\.map/)[1].matchAll(/^\s*\['([^']+)'/gm),m=>m[1]);
const tableCode=floor.match(/centers=\[\{x:[\s\S]*?tables=controls\.map[\s\S]*?\n\s*\}\);/)[0];
const startCode=floor.match(/const starts=\{atrium:[\s\S]*?\};/)[0];
const entryCode=`
import * as T from 'three';
import {street} from './scene/street';
import {globalXZ,inside,local,entry,gate,lane} from './scene/street-map';
import {planFloor} from './scene/salon';
import {pedestrianDeck} from './scene/mezzanine';
import {areaAt,travel} from './scene/roam';
import {games,gamesAt,bays,bayFor,sectors,arrival,resumeKey} from './directory';
// The casino's data-game controls normally provide the plan in percentages.
const ids=${JSON.stringify(casinoIds)},positions=${JSON.stringify(positions)},walking=true;
const controls=ids.map((game,i)=>({dataset:{game},style:{getPropertyValue:k=>positions[i][k==='--x'?0:1]+'%'}}));
let centers,tables;
${tableCode}
${startCode}
const {landmarks}=planFloor(tables,centers,-22,30,18,true);
const parent=new T.Group(), deck=pedestrianDeck();
const city=street(parent,bays,tables,landmarks,deck);
const room=document.getElementById('hud');
const camera=new T.PerspectiveCamera(72,1.78,.04,480);
function see(p){
 camera.position.set(...p.slice(0,3));
 camera.rotation.set(-p[3],p[4],0,'YXZ');
 camera.updateMatrixWorld();
 city.draw(1,camera);city.locate(room,p);parent.updateMatrixWorld();
 return {place:room.dataset.location,link:room.querySelector('.sv-open')};
}
window.api={T,resumeKey,city,parent,room,camera,see,games,gamesAt,bays,bayFor,sectors,arrival,starts,deck,areaAt,travel,globalXZ,inside,local,entry,gate,lane,tables,landmarks};
`;
await writeFile(join(output,'entry.js'),entryCode);
const bundle=join(output,'probe.js');
await esbuild.build({stdin:{contents:entryCode,resolveDir:station,sourcefile:'qa-entry.js'},platform:'browser',bundle:true,
  nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),outfile:bundle,plugins:[{name:'offline-probes',setup(build){
    build.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'qa'}));
    build.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const art={};',loader:'js'}));
    build.onLoad({filter:/\/scene\/street\.js$/},async ({path})=>{
      const original=await readFile(path,'utf8');
      // Expose actual collision lists without changing construction or movement.
      const contents=original.replace('return {draw,locate,','return {plots,bounds,draw,locate,');
      if(contents===original)throw Error('street inspection hook is stale');
      return {contents,loader:'js'};
    });
  }}]});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--mute-audio'],executablePath:process.env.CHROMIUM,headless:true});
const errors=[];
try{
  const context=await browser.newContext({offline:true,serviceWorkers:'block'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  await page.route('**/*',r=>r.abort());
  await page.setContent('<div id="hud"><strong class="sv-place"></strong><button class="sv-open"></button><button class="sv-ride"></button><button class="sv-plan"><canvas width="512" height="512"></canvas></button></div>');
  if(web)await page.evaluate(()=>{document.body.id='station';document.body.dataset.stadium='';});
  await page.addScriptTag({path:bundle});
  if(!await page.evaluate(()=>!!window.api))throw Error(errors.join('\n')||'Failed to construct street');
  const report=await page.evaluate(checkStation,web);
  if(standalone&&report.errors.length===0){
    await page.close();
    const html=await readFile(join(output,'../../PrismetStation.html'));
    report.standalone={sha256:createHash('sha256').update(html).digest('hex'),visits:[]};
    for(const key of ['suit','marketing','atrium']){
      const pose=key==='atrium'?report.casino.start:report.rooms.find(r=>r.id===key).games[0].approach.pose;
      const view=await context.newPage();
      view.on('pageerror',e=>errors.push(String(e.stack||e)));
      view.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
      await view.setViewportSize({width:930,height:585});
      await view.emulateMedia({reducedMotion:'reduce'});
      // Fulfil one synthetic main-frame request in memory. No HTTP server,
      // external resources, saved account, live service or WebKit bridge.
      const url='http://station.invalid/index.html';
      await view.route('**/*',r=>r.request().url()===url?r.fulfill({status:200,contentType:'text/html',body:html}):r.abort());
      await view.addInitScript(({key,pose})=>sessionStorage.setItem(key,JSON.stringify(pose)),{key:report.resumeKey,pose});
      await view.goto(url);
      try{
        await view.waitForFunction(key=>document.querySelector('canvas.cs-world')?.dataset.view===key,key,{timeout:9000});
        const hud=await view.evaluate(()=>{
          const c=document.querySelector('canvas.cs-world'),b=document.querySelector('.sv-open');
          return {key:c.dataset.view,draws:Number(c.dataset.draws),tables:Number(c.dataset.tables),bay:b.hidden?null:b.dataset.bay,text:b.hidden?null:b.textContent};
        });
        if(!hud.draws||hud.tables!==22||hud.bay!==(key==='atrium'?null:key))errors.push(key+' standalone HUD mismatch');
        report.standalone.visits.push(hud);
      }catch(e){
        errors.push(key+' standalone '+String(e));
      }
      await view.screenshot({path:join(output,key+'.jpg'),type:'jpeg',quality:86});
      await view.close();
    }
    console.log(report.standalone);
  }
  report.errors.push(...errors);
  await writeFile(join(output,'results.json'),JSON.stringify(report,null,2)+'\n');
  console.table(report.rooms.map(b=>({id:b.id,doors:b.door,walk:b.walk,nearRear:b.nearRear,return:b.return,games:b.games.map(g=>g.id).join(', ')})));
  console.log(JSON.stringify({summary:report.summary,casino:report.casino,issues:report.errors},null,2));
  if(report.errors.length)process.exitCode=1;
}catch(e){
  await writeFile(join(output,'results.json'),JSON.stringify({errors:[String(e.stack||e),...errors]},null,2)+'\n');
  throw e;
}finally{await browser.close();}

function checkStation(web){
  const {T,resumeKey,city,parent,room,camera,see,games,gamesAt,bays,bayFor,sectors,arrival,starts,deck,areaAt,travel,globalXZ,inside,local,entry,gate,lane,tables,landmarks}=window.api;
  const {plots,canStep}=city,rooms=[],errors=[],summary={},casino={};
  const test=(ok,message)=>{if(!ok)errors.push(message);return !!ok;};
  const close=(a,b)=>Math.abs(a-b)<1e-5;
  const rnd=x=>Number(x.toFixed(4)),pair=(...a)=>a.map(rnd);
  const uniq=a=>new Set(a).size;
  const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
  const allIds=games.map(g=>g.id),cabinetIds=[];
  const closeXZ=(p,x,z)=>close(p[0],x)&&close(p[2],z);
  let steps=0;
  function leg(p,x,z){
    const x0=p[0],z0=p[2],n=Math.ceil(Math.hypot(x-x0,z-z0)/.055);
    const c=Math.cos(p[4]),s=Math.sin(p[4]);
    for(let j=1;j<=n;j++){
      const a=x0+(x-x0)*j/n,b=z0+(z-z0)*j/n,dx=a-p[0],dz=b-p[2];
      steps++;
      travel(p,dx*c-dz*s,-dx*s-dz*c,0,canStep);
      if(!closeXZ(p,a,b))return pair(a,b);
    }
    return null;
  }
  test(plots.length===17&&uniq(plots.map(b=>b.id))===17,'Need 17 distinct hall IDs');
  const expected=web?23:20;
  test(uniq(allIds)===expected&&games.length===expected,'Need '+expected+' distinct games');
  for(const [id,wing] of [['gravball','projects'],['slipstream','products'],['prism-shift','money']]){
    test(bayFor(id)===(web?wing:undefined),id+' platform or location mismatch');
  }
  test(bayFor('sliding-15')==='shift','Sliding-15 bay must keep its own ID');
  test(same(sectors.flatMap(s=>s.games.map(g=>g.id)),allIds),'Directory sectors disagree with catalog');
  test(tables.length===22,'Expected 22 casino tables');
  test(canStep(entry[0],entry[2]),'Street entry blocked');
  function path(p,points,label){
    for(const [x,z] of points){
      const stop=leg(p,x,z);
      if(stop)return test(false,label+' blocked at world '+stop.join(','));
    }
    return true;
  }
  function targetClear(machine,p,screen){
    const eye=new T.Vector3(p[0],p[1],p[2]);
    const dir=screen.getWorldPosition(new T.Vector3()).sub(eye);
    const ray=new T.Raycaster(eye,dir.clone().normalize(),0,dir.length()+1e-4);
    const hits=ray.intersectObject(machine.parent,true);
    return hits[0]?.object===screen;
  }
  const centerline=[entry[0],entry[2]];
  for(const b of plots){
    const planned=gamesAt(b.id),ids=planned.map(g=>g.id),p=[...arrival(b.id,starts,entry)],start=p.slice();
    const result={id:b.id,arrival:pair(p[0],p[2]),games:[]};
    rooms.push(result);
    test(canStep(p[0],p[2]),b.id+' arrival blocked');
    test(see(p).place==='street',b.id+' should arrive outside');
    const roads=b.shop?[centerline,[0,p[2]],[p[0],p[2]]]:b.s?[centerline,[0,lane],[p[0],p[2]]]:
      [centerline,[0,lane],[Math.sign(p[0])*23.5,lane],[Math.sign(p[0])*23.5,p[2]],[p[0],p[2]]];
    const fromPlaza=[...entry];
    result.fromPlaza=path(fromPlaza,roads,b.id+' street approach')&&path(fromPlaza,[...roads].reverse(),b.id+' street return');
    const world=(u,v)=>globalXZ(b,u,v);
    const check=(u,v)=>canStep(...world(u,v));
    result.door=[-.75,0,.75].every(u=>check(u,0));
    test(result.door,b.id+' entrance narrower than 1.5 m');
    for(const s of [-1,1])test(!check(s*(b.door+.3),0),b.id+' facade not solid');
    const rear=.95-b.depth;
    test(close(b.yaw,start[4]),b.id+' facing wrong direction');
    test(!check(0,-b.depth+.25),b.id+' rear wall not solid');
    const fail=leg(p,...world(0,rear));
    result.walk=!fail;
    result.nearRear=rnd(-local(b,p[0],p[2])[1]);
    if(fail)errors.push(b.id+' blocked local '+pair(...local(b,...fail))+' on route to '+rear);
    const hud=see(p);
    test(hud.place===b.id&&!hud.link.hidden&&hud.link.dataset.bay===b.id,b.id+' location/Play mismatch');
    test(hud.link.textContent===(ids.length===1?'Play '+planned[0].title:'Choose game'),b.id+' prompt text mismatch');
    const back=leg(p,start[0],start[2]);
    result.return=!back&&closeXZ(p,start[0],start[2])&&see(p).link.hidden;
    test(result.return,b.id+' failed to return to arrival');
    for(const id of ids){
      cabinetIds.push(id);
      const machine=parent.getObjectByName('cabinet:'+id);
      if(!test(machine&&bayFor(id)===b.id,b.id+' missing or misassigned '+id))continue;
      const {x,z}=machine.position;
      const item={id,x,z};
      result.games.push(item);
      const worldPos=machine.getWorldPosition(new T.Vector3());
      const pos=world(x,z);
      test(close(worldPos.x,pos[0])&&close(worldPos.z,pos[1]),id+' rendered in wrong room');
      const own=b.solids.find(([u,v])=>close(x,u)&&close(z,v));
      test(own&&!check(x,z),b.id+' cabinet lacks a blocker '+id);
      const model=machine.children.find(child=>child.isInstancedMesh);
      const screen=machine.children.find(child=>child.geometry?.type==='PlaneGeometry'&&child.position.y<2);
      if(!test(model&&screen,id+' lacks a cabinet or screen'))continue;
      const extent=new T.Box3(),mx=new T.Matrix4();
      for(const obj of machine.children){
        if(!obj.geometry)continue;
        obj.geometry.computeBoundingBox();
        for(let i=0;i<(obj.count??1);i++){
          if(obj.isInstancedMesh)obj.getMatrixAt(i,mx);else mx.identity();
          extent.union(obj.geometry.boundingBox.clone().applyMatrix4(mx.premultiply(obj.matrix).premultiply(machine.matrix)));
        }
      }
      const margin=Math.min(own[2]-(extent.max.x-x),own[3]-(extent.max.z-z),own[2]+extent.min.x-x,own[3]+extent.min.z-z);
      item.margin=rnd(margin);
      test(margin>=0,id+' rotated footprint exceeds collision bounds');
      test(extent.min.z>-b.depth&&extent.max.z<0&&Math.max(-extent.min.x,extent.max.x)<b.width/2,id+' outside building');
      // Solids include a .29m player buffer. Compare occupied floor area
      // without counting the player allowance as part of the furniture.
      for(const other of b.solids){
        if(other===own)continue;
        const [a,c,w,h]=other;
        const dx=Math.min(a+w-.29,extent.max.x)-Math.max(a-w+.29,extent.min.x);
        const dz=Math.min(c+h-.29,extent.max.z)-Math.max(c-h+.29,extent.min.z);
        if(dx>.001&&dz>.001){
          (item.nearby??=[]).push({blocker:other,overlap:pair(dx,dz)});
        }
      }
      // Walk from this room's own arrival to a clear point facing the
      // screen. Confirm the console is loaded, reachable and unoccluded.
      const yaw=machine.rotation.y;
      const normal=new T.Vector3(0,0,1).applyQuaternion(machine.quaternion);
      for(const turn of [0,.09,-.09,.18,-.18,.27,-.27,.36,-.36,.45,-.45,.54,-.54]){
        if(item.approach)break;
        const angle=yaw+Math.sign(yaw)*turn;
        for(const dist of [1.36,1.44,1.26,1.54,1.16,1.64,1.74]){
          const u=x+Math.sin(angle)*dist,v=z+Math.cos(angle)*dist;
          if(v>-.12||!check(u,v))continue;
          const walk=[...start];
          if(leg(walk,...world(0,v))||leg(walk,...world(u,v)))continue;
          const view=screen.getWorldPosition(new T.Vector3());
          walk[4]=Math.atan2(walk[0]-view.x,walk[2]-view.z);
          walk[3]=Math.atan2(walk[1]-view.y,Math.hypot(walk[0]-view.x,walk[2]-view.z));
          const state=see(walk);
          if(state.place!==b.id||state.link.hidden||!machine.parent.visible||!targetClear(machine,walk,screen))continue;
          const ndc=view.clone().project(camera);
          if(Math.abs(ndc.x)>.01||Math.abs(ndc.y)>.01||ndc.z>1)continue;
          const pose=walk.slice();
          if(leg(walk,...world(0,v))||leg(walk,start[0],start[2]))continue;
          item.approach={pose,u:rnd(u),v:rnd(v),distance:rnd(dist),angle:rnd(turn)};
          break;
        }
      }
      test(item.approach,id+' lacks a clear center-to-screen walk and return');
      test(normal.z>.35&&normal.x*x<0,id+' facing away from aisle');
    }
  }
  test(same(cabinetIds,allIds),'Catalog and cabinet IDs differ');
  let present=[];
  parent.traverse(node=>{if(node.name.startsWith('cabinet:'))present.push(node.name.slice(8));});
  test(same(present,allIds),'Rendered cabinets do not match the game list');
  const route=[...entry],stops=[
    [0,gate-1,'street'],[0,gate+1,'atrium'],[0,18,'atrium'],[0,33,'orrery'],[0,46,'orrery'],
    [-18.1,46,'club'],[-31,46,'club'],[0,46,'orrery'],[18.1,46,'gardens'],[33,46,'gardens'],
    [0,46,'orrery'],[0,63,'reef'],[0,82,'reef']
  ];
  casino.start=starts.atrium;
  casino.tables=tables.length;casino.landmarks=landmarks.length;casino.stops=[];
  for(const [x,z,key] of [...stops,...stops.slice(0,-1).reverse(),[...centerline,'street']]){
    if(!path(route,[[x,z]],'casino '+key))break;
    const s=see(route);
    test(s.place===key&&s.link.hidden,'Casino HUD mismatch at '+pair(x,z));
    casino.stops.push(s.place);
  }
  casino.return=closeXZ(route,...centerline);
  test(casino.return,'Casino failed to return to street');
  for(const key of Object.keys(starts)){
    const p=arrival(key,starts,entry);
    test(canStep(p[0],p[2])&&see(p).place===key,key+' invalid casino arrival');
  }
  for(const t of tables)test(!canStep(t.x,t.z),t.id+' casino table not solid');
  for(const t of landmarks)test(!canStep(t.x,t.z),'casino '+t.kind+' not solid');
  // Use the production deck and the same canStep callback as street controls.
  const lifts=[];
  for(const sign of [-1,1]){
    deck.reset();
    const p=[...entry],z=lane-16,via=s=>[centerline,[0,lane],[s*23.5,lane],[s*23.5,z],[s*39,z]];
    if(!path(p,via(sign),'outbound lift '+sign))continue;
    for(const [start,key,side] of [[0,'skybridge',sign],[4000,'street',-sign]]){
      const prompt=room.querySelector('.sv-ride');
      see(p);test(!prompt.hidden,'Lift prompt not present');
      city.ride(p,start);deck.update(start+1300,p,false);
      test(deck.moving()&&!canStep(p[0],p[2])&&deck.lifts[side].open===0,'Lift move not isolated');
      deck.update(start+2800,p,false);
      const up=key==='skybridge';
      test(close(p[1],1.67+(up?10.028:0))&&see(p).place===key&&!deck.moving(),'Lift arrival '+key);
      if(up){
        test(!canStep(0,z+1.25)&&!canStep(0,z-1.25),'Walkable bridge extends through rail');
        if(!path(p,[[-sign*39,z]],'upper bridge '+sign))break;
      }
    }
    if(path(p,via(-sign).reverse(),'return lift '+sign))lifts.push(sign);
  }
  const records=rooms.flatMap(r=>r.games);
  Object.assign(summary,{rooms:rooms.length,cabinets:present.length,clearScreens:records.filter(r=>r.approach).length,
    streetReturns:rooms.filter(r=>r.fromPlaza).length,lifts,steps,minCornerMargin:Math.min(...records.map(r=>r.margin)),closeCabinetBounds:records.filter(r=>r.nearby).map(r=>r.id)});
  if(summary.closeCabinetBounds.length)errors.push('Cabinet model intersects a recorded obstacle');
  return {summary,rooms,casino,errors,resumeKey};
}
