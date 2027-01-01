// Lane 5 props test: focus(), the egg engine, the toys, hook sweeps and, with OUT=<dir>, the end-state PNGs.
//   CHROMIUM=... node props.test.mjs            run the checks (needs node build.cjs first for the app check)
//   OUT=<dir> CHROMIUM=... node props.test.mjs  also write one PNG per hook end state
// Assertions that depend on another lane's merge print SKIP with the reason.
import {mkdirSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const esbuild=require('esbuild');
const {chromium}=require('playwright');
const station=import.meta.dirname;
const read=f=>readFileSync(join(station,f),'utf8');
const casino=read('casino.js'),floor=read('scene/floor.js');
const positions=JSON.parse(casino.match(/export const casinoPlan\s*=\s*(\[[\s\S]*?\]);/)[1]).flat();
const casinoIds=Array.from(casino.match(/const games\s*=\s*\[([\s\S]*?)\]\s*\.map/)[1].matchAll(/^\s*\['([^']+)'/gm),m=>m[1]);
const tableCode=floor.match(/centers=\[\{x:[\s\S]*?tables=controls\.map[\s\S]*?\n\s*\}\);/)[0];
const verify=readFileSync(join(station,'../../prismet-site/verify.mjs'),'utf8');
// The privacy patterns come from the site verifier so the two never drift.
const forbidden=[...verify.slice(verify.indexOf('const PRIVATE'),verify.indexOf('function privateWords')).matchAll(/\[(\/.+\/[a-z]*),\s*'/g)].map(m=>{
  const i=m[1].lastIndexOf('/');return new RegExp(m[1].slice(1,i),m[1].slice(i+1));
});
if(forbidden.length<5)throw Error('verify.mjs patterns not found');
const entry=`
import * as T from 'three';
import {street} from './scene/street';
import {addresses,globalXZ,local,gate,lane} from './scene/street-map';
import {planFloor} from './scene/salon';
import {pedestrianDeck} from './scene/mezzanine';
import {travel} from './scene/roam';
import {bays} from './directory';
import {hooks,NEVER} from './scene/hooks';
import {focus,still,pan} from './scene/interact';
import {resetSession} from './scene/session';
const ids=${JSON.stringify(casinoIds)},positions=${JSON.stringify(positions)},walking=true;
const controls=ids.map((game,i)=>({dataset:{game},style:{getPropertyValue:k=>positions[i][k==='--x'?0:1]+'%'}}));
let centers,tables;
${tableCode}
const {landmarks}=planFloor(tables,centers,-22,30,18,true);
const plots=addresses(bays);
const hudHTML='<strong class="sv-place"></strong><button class="sv-open" hidden></button><button class="sv-talk" hidden></button><button class="sv-ride" hidden></button><p class="sv-note"></p><button class="sv-plan" aria-expanded="false"><canvas width="512" height="512"></canvas></button><div class="sv-held" hidden></div>';
// A fresh street with its own deck and HUD; see() draws at time t and runs the locator.
function build(html=hudHTML,keep=false){
  if(!keep)resetSession();
  const parent=new T.Group(),deck=pedestrianDeck(),city=street(parent,bays,tables,landmarks,deck);
  const room=document.createElement('div');room.innerHTML=html;document.body.append(room);
  const camera=new T.PerspectiveCamera(72,1.6,.04,480);
  const see=(p,t=1)=>{
    camera.position.set(p[0],p[1],p[2]);camera.rotation.set(-p[3],p[4],0,'YXZ');camera.updateMatrixWorld();
    city.draw(t,camera);city.locate(room,p);parent.updateMatrixWorld();
  };
  // Walk to (x,z) in .055 m steps through canStep like the player; returns the blocked point or null.
  const leg=(p,x,z,t=1)=>{
    const n=Math.ceil(Math.hypot(x-p[0],z-p[2])/.055),x0=p[0],z0=p[2],c=Math.cos(p[4]),s=Math.sin(p[4]);
    for(let j=1;j<=n;j++){
      const a=x0+(x-x0)*j/n,b=z0+(z-z0)*j/n,dx=a-p[0],dz=b-p[2];
      travel(p,dx*c-dz*s,-dx*s-dz*c,0,city.canStep);
      if(Math.abs(p[0]-a)>1e-5||Math.abs(p[2]-b)>1e-5)return [a,b];
      city.locate(room,p);
    }
    return null;
  };
  return {parent,deck,city,room,camera,see,leg};
}
window.api={T,build,hooks,NEVER,focus,still,pan,plots,globalXZ,local,gate,lane,addresses,bays};
`;
const {outputFiles}=await esbuild.build({stdin:{contents:entry,resolveDir:station,sourcefile:'props-entry.js'},platform:'browser',bundle:true,write:false,
  nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'qa'}));
    b.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const art={};',loader:'js'}));
  }}]});
const bundle=outputFiles[0].text;
const secretsSource=read('scene/secrets.js'),propsSource=read('scene/props.js');
const failures=[];
const say=(ok,msg)=>{if(!ok){failures.push(msg);console.log('FAIL',msg);}};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--mute-audio']});
const gpu=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-angle=metal','--mute-audio']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>say(false,'pageerror '+(e.stack||e)));
  await page.setContent('<body></body>');
  await page.addScriptTag({content:bundle});
  const report=await page.evaluate(runChecks);
  for(const m of report.issues)say(false,m);
  for(const m of report.log)console.log(m);
  for(const m of report.skips)console.log('SKIP',m);
  console.log('props:',report.checks,'checks');

  // Copy lint over the sources of every egg and toy string.
  const strings=[...secretsSource.matchAll(/(?:note|hint):'([^']+)'/g)].map(m=>m[1]);
  const notes=['Rings aligned','Crystal lit','Star map lit','Pearl on the medallion','Invader hit','Lanterns lit'];
  const hints=['Face the planet from the end of the row.','Jump under the crystal on the Skybridge.','Walk all four Orrery arms in a loop.','Look straight up from the Aquarium medallion.','Jump at the back wall in Reversi.','Walk round behind the Gardens cascade.'];
  say(JSON.stringify(strings.filter(s=>!s.includes('.')||s.endsWith('.')).sort())===JSON.stringify([...notes,...hints].sort()),'egg copy differs from spec 7.3: '+strings.join(' | '));
  const alcohol=/\b(beer|wine|cocktail|whisk(e)?y|vodka|rum|gin|liquor|alcohol|martini|champagne|brew|spirits?|bottle)\b/i;
  const toys=['Look through telescope','Leave telescope','Spin dial','Play record ','Speed up orrery','Slow orrery'];
  for(const s of [...strings,...toys,'Gold fizz is at the bar.']){
    say(!alcohol.test(s),'alcohol word in "'+s+'"');
    say(![...forbidden].some(r=>r.test(s)),'forbidden pattern in "'+s+'"');
    say(!/\b\d+\.\d+\.\d+\b/.test(s)&&!/Mookie|YGGDRASIL|Bayzyl/i.test(s),'banned reference in "'+s+'"');
    say(s.length<=45,'copy longer than 45 characters: '+s);
  }
  for(const t of ['\'Look through telescope\'','\'Leave telescope\'','\'Spin dial\'','\'Play record \'','\'Speed up orrery\'','\'Slow orrery\''])say(propsSource.includes(t),'props.js lacks label '+t);
  say(!/secret|hooks/.test(read('scene/minimap.js')),'minimap.js must not mention secrets or hooks');

  // The talk button never reaches the chip path of casino.js.
  const guard=casino.indexOf(".sv-sprint,.sv-jump,.sv-talk'");
  say(guard>0&&guard<casino.indexOf("Chips changed in another tab"),'casino.js must ignore .sv-talk before the chip read');
  {
    const html=join(station,'PrismetStation.html');
    try{
      const app=await gpu.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
      app.on('pageerror',e=>say(false,'app pageerror '+e.message));
      await app.addInitScript(([k,pose])=>sessionStorage.setItem(k,JSON.stringify(pose)),['prismet.arcade.station.resume.v1',[13,1.67,-88.8,0,0,72]]);
      await app.goto(pathToFileURL(html).href);
      await app.waitForSelector('.sv-talk:not([hidden])',{timeout:12000});
      await app.click('.sv-talk');
      await app.waitForSelector('#menu[open]',{timeout:4000});
      const text=await app.evaluate(()=>[document.querySelector('[role=alert]')?.textContent||'',document.getElementById('where').textContent]);
      say(!/Chips changed/.test(text[0]),'clicking .sv-talk reached the chip path: '+text[0]);
      say(text[1]==='Fizz bar','dialog title is '+text[1]);
      console.log('props: app dialog opens through .sv-talk without the chip path');
      await app.close();
    }catch(e){say(false,'app check: '+e.message.slice(0,300));}
  }

  // The lens mask renders only while the scope is active, and never over the arcade overlay.
  try{
    const app=await gpu.newPage({viewport:{width:1280,height:800}});
    app.on('pageerror',e=>say(false,'mask pageerror '+e.message));
    await app.addInitScript(([k,pose])=>sessionStorage.setItem(k,JSON.stringify(pose)),['prismet.arcade.station.resume.v1',[0,1.67,-99.0,-.1,-.123,72]]);
    await app.goto(pathToFileURL(join(station,'PrismetStation.html')).href);
    await app.waitForSelector('.sv-talk:not([hidden])',{timeout:15000});
    const mask=()=>app.evaluate(()=>{const r=document.querySelector('.cs-room');return {content:getComputedStyle(r,'::after').content,scope:r.dataset.scope||null,arcade:r.classList.contains('pa-active')};});
    let m=await mask();say(m.content==='none'&&m.scope===null,'lens mask renders before the scope is used: '+JSON.stringify(m));
    await app.click('.sv-talk');await app.waitForTimeout(900);
    m=await mask();say(m.content!=='none'&&m.scope==='1','lens mask is missing while the scope is active: '+JSON.stringify(m));
    await app.click('.sv-talk');await app.waitForTimeout(500);
    m=await mask();say(m.content==='none'&&m.scope===null,'lens mask remains after leaving the scope: '+JSON.stringify(m));
    await app.click('.sv-talk');await app.waitForTimeout(900);
    await app.getByRole('button',{name:'Arcade'}).first().click();await app.waitForSelector('.cs-room.pa-active',{timeout:6000});
    m=await mask();say(m.content==='none'&&m.scope===null,'lens mask remains over the arcade: '+JSON.stringify(m));
    await app.evaluate(()=>document.querySelector('.cs-room').classList.remove('pa-active'));
    await app.evaluate(()=>{const r=document.querySelector('.cs-room');r.dataset.scope='1';r.classList.add('cs-flying');});
    m=await mask();say(m.content==='none','lens mask renders while the camera is flying: '+JSON.stringify(m));
    console.log('props: lens mask hidden when the scope is inactive, under the arcade and during a flight');
    await app.close();
  }catch(e){say(false,'lens mask check: '+e.message.slice(0,300));}

  if(process.env.OUT){
    const out=resolve(process.env.OUT);mkdirSync(out,{recursive:true});
    const shots=await gpu.newPage({viewport:{width:1280,height:800}});
    shots.on('pageerror',e=>say(false,'capture pageerror '+e.message));
    await shots.setContent('<body style="margin:0;background:#000"></body>');
    await shots.addScriptTag({content:bundle});
    const names=await shots.evaluate(captureEnds);
    for(const n of names.done){await shots.evaluate(i=>window.__shot(i),n);await shots.locator('canvas.end').first().screenshot({path:join(out,n+'.png')});console.log('wrote',join(out,n+'.png'));}
    for(const s of names.skips)console.log('SKIP',s);
  }
}finally{await browser.close();await gpu.close();}
if(failures.length){console.log(failures.length,'failure(s)');process.exitCode=1;}else console.log('props.test: PASS');

// ---- in-page checks ----
function runChecks(){
  const {T,build,hooks,NEVER,focus,pan,plots,globalXZ,gate,lane}=window.api;
  const issues=[],skips=[],log=[];let checks=0;
  const test=(ok,msg)=>{checks++;if(!ok)issues.push(msg);return !!ok;};
  const skip=m=>skips.push(m);
  const regs=new Set(),setHook=hooks.set;
  hooks.set=(n,a)=>{regs.add(n);setHook(n,a);};
  const calls={};
  const spy=(name,verb)=>(...a)=>{(calls[name+'.'+verb]??=[]).push(a);};
  const spyAll=()=>{for(const k of Object.keys(calls))delete calls[k];for(const [n,vs] of Object.entries({planet:['fire','echo'],crystal:['fire'],vault:['spin'],invader:['fire'],starmap:['fire'],orrery:['tempo'],manta:['fire'],band:['sting'],grotto:['fire']}))setHook(n,Object.fromEntries(vs.map(v=>[v,spy(n,v)])));};
  const n=k=>calls[k]?.length||0;
  const paused=on=>document.body.classList.toggle('station-paused',on);

  // focus(): the six units from item A.
  const P=(x,z,yaw,y=1.67)=>[x,y,z,0,yaw,72];
  const it=(id,x,z,over={})=>({id,x,z,reach:5,cone:1.5,label:()=>id,...over});
  test(focus([it('far',0,-3.5),it('near',0,-2)],P(0,0,0),false)?.id==='near','nearest should win');
  const off=Math.PI*80/180;
  test(focus([it('side',-Math.sin(off)*2,-Math.cos(off)*2),it('ahead',0,-3)],P(0,0,0),false)?.id==='ahead','3.0 m dead ahead must beat 2 m at 80 degrees');
  test(focus([it('b',-1,-2),it('a',1,-2)],P(0,0,0),false)?.id==='a','id breaks an exact tie');
  const a=it('a',0,-2.0),b=it('b',0,-1.7),c=it('c',0,-1.6);
  test(focus([a,b],P(0,0,0),false,a)?.id==='a','sticky bonus holds across a .3 m difference');
  test(focus([a,c],P(0,0,0),false,a)?.id==='c','sticky bonus (.35) is lost across .4 m');
  test(focus([it('up',0,-2,{deck:true})],P(0,0,0),false)===null&&focus([it('down',0,-2)],[0,11.698,0,0,0,72],true)===null,'deck mismatch is excluded');
  test(focus([it('x',0,-2)],P(0,0,0,2.8),false)===null,'|py-ey| > .9 returns null');
  test(focus([it('held',3,3,{held:()=>true})],P(0,0,0),false)?.id==='held','a held item is focused from any bearing inside reach');

  // Eggs.
  {
    const w=build();spyAll();
    test(w.city.canStep(0,-99.0)&&w.city.canStep(8,-100)&&w.city.canStep(-8,-100),'planet stand points must be steppable');
    if(w.city.canStep(0,-100.6))skip('planet: telescope block at (0,-100.6) lands with the belvedere (Lane 4)');
    else test(true,'');
    const p=[0,1.67,-99.0,-.400,-.123,72];
    w.see(p,1.0);test(n('planet.fire')===0,'planet must wait out its 2 s hold');
    w.see(p,3.2);test(n('planet.fire')===1,'planet fires after 2 s of looking ('+n('planet.fire')+')');
    w.see(p,5);test(n('planet.fire')===1,'planet fires once');
    test(/^Rings aligned · 1 of 6\nJump under the crystal on the Skybridge\.$/.test(w.room.querySelector('.sv-note').textContent),'planet note: '+w.room.querySelector('.sv-note').textContent);
    test(w.room.dataset.secret==='planet','secret marker');
  }
  {
    const w=build();spyAll();const q=[0,1.67,-99.0,-.400,-.123+.5,72];
    w.see(q,1);w.see(q,9);test(n('planet.fire')===0,'planet must not fire with yaw off by .5');
  }
  {
    paused(true);const w=build();spyAll();
    w.see([0,1.67,-99.0,-.400,-.123,72],1);
    test(n('planet.fire')===1&&calls['planet.fire'][0][0]===NEVER,'planet under pause fires at once with NEVER');
    paused(false);
  }
  {
    const w=build();spyAll();const p=[39,1.67,lane-16];
    w.deck.ride(p,0);w.deck.update(3000,p,false);
    const q=[0,p[1],-80,0,0,72];
    w.see(q,1);test(n('crystal.fire')===0,'crystal: y 11.7 must not fire');
    q[1]=p[1]+1.2;w.see(q,1);
    test(n('crystal.fire')===1&&n('planet.echo')===1,'crystal fires once and echoes to the planet');
    q[1]=p[1];w.see(q,1);q[1]=p[1]+1.2;w.see(q,1);test(n('crystal.fire')===1,'a second hop does not refire');
    const g=build();spyAll();const h=[0,1.67,-80,0,0,72];g.see(h,1);h[1]=2.9;g.see(h,1);
    test(n('crystal.fire')===0,'(0,-80) at street level must not fire');
  }
  {
    const w=build();spyAll();
    const arms=[[0,33.4],[12.6,46],[0,58.6],[-12.6,46]];
    test(arms.every(([x,z])=>w.city.canStep(x,z)),'the four Orrery arm centres must be steppable');
    const order=(ids,label)=>{
      const g=build();spyAll();const p=[arms[ids[0]][0],1.67,arms[ids[0]][1],0,0,72];g.see(p,1);
      let blocked=null;
      for(const i of ids.slice(1)){blocked=g.leg(p,arms[i][0],arms[i][1]);if(blocked){test(false,label+' leg blocked at '+blocked);break;}}
      return n('starmap.fire');
    };
    test(order([0,1,2,3],'N-E-S-W')===1,'N,E,S,W fires once');
    test(order([0,3,1],'N-W-E')===0,'N,W,E does not fire');
    test(order([0,2],'N-S')===0,'N,S does not fire');
    test(order([0,3,2,1],'N-W-S-E')===1,'N,W,S,E fires');
    test(w.city.canStep(0,46)&&w.city.canStep(0,63),'the axis stops (0,46) and (0,63) stay steppable');
    for(const [a1,a2] of [[2,3],[3,0]]){
      const g=build(),p=[arms[a1][0],1.67,arms[a1][1],0,0,72];
      test(!g.leg(p,arms[a2][0],arms[a2][1]),'lap leg '+a1+'-'+a2+' is clear of the lever');
    }
  }
  {
    const w=build();spyAll();test(w.city.canStep(0,78),'the medallion must be steppable');
    const p=[0,1.67,78,-1.1,Math.PI,75];w.see(p,1);test(n('manta.fire')===0,'manta waits out 1.5 s');w.see(p,2.6);test(n('manta.fire')===1,'manta fires after 1.5 s');
    const lo=build();spyAll();const q=[0,1.67,78,-.5,Math.PI,75];lo.see(q,1);lo.see(q,9);test(n('manta.fire')===0,'pitch -.5 never fires');
    const yw=build();spyAll();const r=[0,1.67,78,-1.1,0,75];yw.see(r,1);yw.see(r,9);test(n('manta.fire')===0,'yaw 0 never fires');
  }
  {
    const disc=plots.find(b=>b.id==='disc'),w=build();spyAll();
    const [ix,iz]=globalXZ(disc,0,-7.4),[ox,oz]=globalXZ(disc,0,-8.3),[nx,nz]=globalXZ(disc,0,-3);
    test(w.city.canStep(ix,iz)&&!w.city.canStep(ox,oz),'invader: v -7.4 steppable and v -8.3 solid');
    const p=[ix,1.67,iz,0,disc.yaw,72];w.see(p,1);p[1]=2.9;w.see(p,1);test(n('invader.fire')===1,'invader fires on a hop at the back wall');
    const g=build();spyAll();const q=[nx,1.67,nz,0,disc.yaw,72];g.see(q,1);q[1]=2.9;g.see(q,1);test(n('invader.fire')===0,'a hop at v -3 does nothing');
  }
  {
    const w=build();spyAll();
    test(w.city.canStep(45.2,41.0)&&w.city.canStep(45.2,51.0),'grotto circle centres must be steppable');
    const p=[18.1,1.67,46,0,-Math.PI/2,72];w.see(p,1);
    const stop=w.leg(p,36,46)||w.leg(p,38.9,44.8);
    test(!stop,'gardens approach leg blocked at '+stop);
    test(n('grotto.fire')===0,'the approach alone does not fire');
    const q=[45.2,1.67,41.0,0,0,72];w.see(q,1);
    test(n('grotto.fire')===1,'entering the grotto circle fires once ('+n('grotto.fire')+')');
    q[2]=51.0;w.see(q,1);q[2]=41.0;w.see(q,1);test(n('grotto.fire')===1,'a second entry does not refire');
    skip('grotto: the leg from (38.9,44.8) to (45.2,41.0) crosses the baseline cascade; its arc points are Lane 3b geometry');
    paused(true);const g=build();spyAll();g.see([45.2,1.67,41.0,0,0,72],1);
    test(n('grotto.fire')===1&&calls['grotto.fire'][0][0]===NEVER,'grotto under pause fires with NEVER');paused(false);
  }
  {
    const w=build(),e=w.city.eggs;
    test(e.total===6&&e.count()===0,'six eggs, none found');
    const seen=[];for(let i=0;i<4;i++)seen.push(e.hint().id);
    test(seen.join()==='planet,manta,grotto,planet','hint round-robin skips locked eggs: '+seen);
    e._force('planet');
    const next=[];for(let i=0;i<5;i++)next.push(e.hint().id);
    test(next.includes('crystal')&&!next.includes('starmap')&&!next.includes('invader'),'crystal follows planet only: '+next);
    e._force();test(e.hint()===null&&e.count()===6,'hint() is null once every egg is found');
  }
  // Hook sweep: every verb of every name runs registered or not, always to its end state.
  for(const registered of [false,true]){
    if(registered)spyAll();
    for(const [name,verbs] of Object.entries({planet:['fire','echo'],crystal:['fire'],vault:['spin'],invader:['fire'],starmap:['fire'],orrery:['tempo'],manta:['fire'],band:['sting'],grotto:['fire']}))
      for(const verb of verbs){let ok=true;try{hooks.call(name,verb,NEVER);}catch(e){ok=false;}test(ok,name+'.'+verb+' threw '+(registered?'registered':'unregistered'));}
  }
  for(const [name,reason] of [['starmap','Lane 3b'],['manta','Lane 3b'],['grotto','Lane 3b'],['crystal','Lane 4'],['invader','Lane 4'],['planet','Lane 4']])
    if(!regs.has(name))skip('end state of '+name+' is asserted by its owner ('+reason+'); no hook registered yet');

  // Telescope.
  {
    paused(true);const w=build(),sv=w.room.querySelector('.sv-talk');spyAll();
    const stand=[0,1.67,-99.0,0,-.123,72];w.see(stand,1);
    test(!sv.hidden&&sv.textContent==='Look through telescope','telescope label at the stand point: '+sv.textContent);
    const away=[0,1.67,-99.0,0,-.123+Math.PI,72];w.see(away,1);test(sv.hidden,'telescope label hidden with the player turned away');
    const it0=w.city.stuff.items.find(i=>i.id==='scope'),p=[0,1.67,-99.0,0,-.123,72];
    w.see(p,1);it0.use(p,1);w.see(p,1);
    test(Math.abs(p[5]-26)<.01&&Math.abs(p[3]+.4)<.01&&Math.abs(p[4]+.123)<.01,'scope pose '+p.map(v=>+v.toFixed(3)));
    test(w.room.dataset.scope==='1'&&sv.textContent==='Leave telescope','scope state '+w.room.dataset.scope+' '+sv.textContent);
    test(n('planet.fire')===1,'the planet egg fires while scoped under pause');
    it0.use(p,2);w.see(p,2);test(Math.abs(p[5]-72)<.01&&!w.room.dataset.scope,'a second use restores the field of view ('+p[5]+')');
    it0.use(p,3);w.see(p,3);p[0]+=.5;w.see(p,3);test(!w.room.dataset.scope,'moving .5 m releases the scope');
    // A rebuilt HUD (render() recreates the room) keeps the mask in step with a scope that stays on.
    {
      const r=build(),rp=[0,1.67,-99.0,0,-.123,72];r.see(rp,1);r.city.stuff.items.find(i=>i.id==='scope').use(rp,1);r.see(rp,1);
      test(r.room.dataset.scope==='1','scope mask on before the rebuild');
      const fresh=document.createElement('div');fresh.innerHTML=r.room.innerHTML;delete fresh.dataset.scope;document.body.append(fresh);
      r.city.locate(fresh,rp);test(fresh.dataset.scope==='1','a rebuilt room loses the mask while the scope is on');
      r.city.locate(r.room,rp);
      // Friends keeps the current pose. Explore reuses the same array for the destination.
      const g2=build(),scope=g2.city.stuff.items.find(i=>i.id==='scope');
      for(const exiting of [false,true]){
        paused(!exiting);
        const gp=[0,1.67,-99.0,0,-.123,40];
        g2.see(gp,1);scope.use(gp,1);g2.see(gp,2);
        test(gp[5]===26,'telescope zoom before leaving the street');
        if(exiting){scope.use(gp,2);g2.see(gp,2.1);}
        g2.room.dispatchEvent(new Event('station-release'));
        test(!g2.room.dataset.scope&&gp[5]===40,'station-release restores the old zoom immediately, exiting='+exiting);
        gp.splice(0,6,0,1.67,63,-.08,Math.PI,75);
        g2.see(gp,2.2);g2.see(gp,3);
        test(gp[5]===75,'Aquarium keeps its arrival zoom, exiting='+exiting);
      }
      paused(true);
    }
    // A jump releases the scope as well.
    {
      const j=build(),jp=[0,1.67,-99.0,0,-.123,72];j.see(jp,1);j.city.stuff.items.find(i=>i.id==='scope').use(jp,1);j.see(jp,1);
      test(j.room.dataset.scope==='1','scope on before the jump');
      jp[1]=1.67+1.28;j.see(jp,1.5);test(!j.room.dataset.scope,'a jump does not release the scope');
    }
    const z=build();const q=[0,1.67,-99.0,0,-.123,72];z.see(q,1);const zi=z.city.stuff.items.find(i=>i.id==='scope');zi.use(q,1);z.see(q,1);
    q[5]=40;z.see(q,1);test(!z.room.dataset.scope&&q[5]===40,'zooming releases without restoring');
    paused(false);
    zi.use(q,2);z.see(q,3);zi.use(q,3);z.see(q,3.1);
    q[5]=60;z.see(q,3.2);z.room.dispatchEvent(new Event('station-release'));z.see(q,4);
    test(q[5]===60,'manual zoom during telescope exit takes priority');
    zi.use(q,5);z.see(q,6);q[5]=50;z.room.dispatchEvent(new Event('station-release'));z.see(q,7);
    test(q[5]===50,'manual zoom before the next frame survives release');
  }
  // Dial.
  {
    paused(true);const w=build();spyAll();const sv=w.room.querySelector('.sv-talk');
    const p=[60.5,1.67,-64,0,-Math.PI/2,72];w.see(p,1);
    test(sv.textContent==='Spin dial','dial label: '+sv.textContent);
    w.city.stuff.items.find(i=>i.id==='dial').use(p,1);test(n('vault.spin')===1&&calls['vault.spin'][0][0]===NEVER,'vault.spin gets NEVER under pause');
    paused(false);
    const g=build();spyAll();const cues=[];g.room.addEventListener('station-cue',e=>cues.push(...e.detail.seq));
    const q=[60.5,1.67,-64,0,-Math.PI/2,72];g.see(q,10);const d=g.city.stuff.items.find(i=>i.id==='dial');d.use(q,10);
    test(cues.length===11&&cues.at(-1).kind==='coin'&&cues.slice(1).every((c,i)=>c.delay>cues[i].delay),'dial cue list: '+cues.length);
    g.see(q,11);test(g.room.querySelector('.sv-talk').hidden,'dial is hidden for 2.4 s after a spin');
    g.see(q,12.5);test(g.room.querySelector('.sv-talk').textContent==='Spin dial','dial returns after 2.4 s');
  }
  // Jukebox and lever.
  {
    const w=build(),sv=w.room.querySelector('.sv-talk');spyAll();const cues=[];w.room.addEventListener('station-cue',e=>cues.push(...e.detail.seq));
    const p=[-24.5,1.67,46.6,0,Math.PI,72],kinds=[['win',1],['merge',1],['win',.8409],['build',1],['draw',1.1225]];
    const jk=w.city.stuff.items.find(i=>i.id==='juke');
    for(let r=0;r<6;r++){
      w.see(p,1+r);test(sv.textContent==='Play record '+(r%5+1),'jukebox label '+sv.textContent+' at press '+r);
      jk.use(p,1+r);
      const [kind,pitch]=kinds[r%5],cue=cues.at(-1),len=calls['band.sting'].at(-1)[1];
      test(cue.kind===kind&&Math.abs(cue.pitch-pitch)<1e-4,'jukebox cue '+r+' '+cue.kind+' '+cue.pitch);
      test(len>=.6&&len<=1.6,'band sting length '+len);
    }
    test(!w.city.canStep(-24.5,48.45)&&w.city.canStep(-31,46)&&w.city.canStep(-18.1,46),'jukebox solid and the club aisle stops');
  }
  {
    const w=build(),sv=w.room.querySelector('.sv-talk');spyAll();
    const p=[-4.0,1.67,49.6,0,Math.PI,72],lv=w.city.stuff.items.find(i=>i.id==='lever');
    w.see(p,10);test(sv.textContent==='Speed up orrery','lever label: '+sv.textContent);
    lv.use(p,10);w.see(p,10.3);test(sv.hidden,'lever hides for .9 s after a pull');
    w.see(p,11);test(sv.textContent==='Slow orrery','lever relabels to Slow orrery');
    test(n('orrery.tempo')===1&&calls['orrery.tempo'][0][1]===true&&calls['orrery.tempo'][0][2]===false,'tempo(t0,true,false) in normal mode');
    paused(true);const g=build();spyAll();const q=[-4.0,1.67,49.6,0,Math.PI,72];g.see(q,1);
    g.city.stuff.items.find(i=>i.id==='lever').use(q,1);
    test(calls['orrery.tempo'][0][0]===NEVER&&calls['orrery.tempo'][0][2]===true,'tempo snaps under pause');paused(false);
    test(w.city.canStep(0,46)&&w.city.canStep(0,63)&&!w.city.canStep(-4.0,52.4),'lever solid with the axis stops free');
  }
  {
    const w=build();w.see([-24.5,1.67,46.6,0,Math.PI,72],1);w.see([-4.0,1.67,49.6,0,Math.PI,72],1);
    const tri=o=>{let t=0;o.traverse(m=>{if(m.isMesh||m.isInstancedMesh){const g=m.geometry;t+=(g.index?g.index.count:g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);}});return t;};
    for(const name of ['jukebox','orrery-lever']){
      const o=w.parent.getObjectByName(name);
      if(!test(!!o,name+' was not built near the camera'))continue;
      const t=tri(o);log.push(name+' triangles '+t);test(t<=4500,name+' over 4,500 triangles: '+t);
      o.traverse(m=>{if(m.geometry)for(const k of ['position','normal'])if(m.geometry.attributes[k])test(m.geometry.attributes[k].array.every(Number.isFinite),name+' '+k+' finite');});
    }
  }
  return {issues,skips,log,checks};
}

// ---- end-state captures (WC-35) ----
function captureEnds(){
  const {T,build,hooks,NEVER,plots,globalXZ}=window.api;
  const regs=new Set(),setHook=hooks.set;hooks.set=(n,a)=>{regs.add(n);setHook(n,a);};
  const canvas=document.createElement('canvas');canvas.className='end';canvas.width=1280;canvas.height=800;document.body.append(canvas);
  const gl=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});gl.outputColorSpace=T.SRGBColorSpace;gl.setSize(1280,800,false);
  const w=build(),scene=new T.Scene();
  scene.add(new T.HemisphereLight(0xffedec,0x8245b8,2.05));
  for(const [c,p,x,y,z] of [[0xffdda0,2.38,-4,8,2],[0x998bff,1.8,2,4,-6]]){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);}
  scene.fog=new T.FogExp2(0x401139,.006);scene.background=new T.Color(0x0a0c1d);scene.add(w.parent);
  const disc=plots.find(b=>b.id==='disc'),[ix,iz]=globalXZ(disc,0,-disc.depth*.4);
  const views={
    planet:{hook:'planet',pose:[0,1.67,-99.0,-.400,-.123,72]},
    crystal:{hook:'crystal',pose:[0,11.698,-88,-.2,0,72]},
    starmap:{hook:'starmap',pose:[0,1.67,33,-.45,Math.PI,72]},
    manta:{hook:'manta',pose:[0,1.67,70,-.35,Math.PI,75]},
    grotto:{hook:'grotto',pose:[40,1.67,44,0,-1.05,72]},
    invader:{hook:'invader',pose:[ix,1.67,iz,-.06,disc.yaw,72]}
  };
  const done=[],skips=[];
  window.__shot=id=>{
    const v=views[id];hooks.call(v.hook,'fire',NEVER);
    const p=[...v.pose];w.see(p,0);w.see(p,0);
    w.camera.fov=p[5];w.camera.updateProjectionMatrix();gl.render(scene,w.camera);
  };
  for(const id of Object.keys(views)){
    if(regs.has(views[id].hook))done.push(id);else{done.push(id);skips.push('capture '+id+': hook "'+views[id].hook+'" is not registered yet, so the PNG shows the baseline scene');}
  }
  return {done,skips};
}
