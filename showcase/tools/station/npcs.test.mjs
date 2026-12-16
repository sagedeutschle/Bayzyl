// Lane 5 npcs test: the Fizz bar, Mallow, the order flow, reachability and the four Review Focus checks.
//   CHROMIUM=... node npcs.test.mjs   (run node build.cjs first: the app and fallback checks load ./PrismetStation.html)
// Assertions that depend on another lane's merge print SKIP with the reason.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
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
window.api={T,build,hooks,NEVER,plots,globalXZ,local,gate,lane,addresses,bays};
`;
const {outputFiles}=await esbuild.build({stdin:{contents:entry,resolveDir:station,sourcefile:'props-entry.js'},platform:'browser',bundle:true,write:false,
  nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'qa'}));
    b.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const art={};',loader:'js'}));
  }}]});
const bundle=outputFiles[0].text;
const barSource=read('scene/bar.js'),npcsSource=read('scene/npcs.js'),minimap=read('scene/minimap.js');
const failures=[];
const say=(ok,msg)=>{if(!ok){failures.push(msg);console.log('FAIL',msg);}};
const launchArgs=['--mute-audio'];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader',...launchArgs]});
const gpu=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-angle=metal',...launchArgs]});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>say(false,'pageerror '+(e.stack||e)));
  await page.setContent('<body></body>');
  await page.addScriptTag({content:bundle});
  const calm=await browser.newPage({reducedMotion:'reduce'});
  calm.on('pageerror',e=>say(false,'reduced pageerror '+(e.stack||e)));
  await calm.setContent('<body></body>');await calm.addScriptTag({content:bundle});
  for(const m of await calm.evaluate(runReduced))say(false,m);
  await calm.close();
  const report=await page.evaluate(runChecks,{forbidden:forbidden.map(r=>[r.source,r.flags])});
  for(const m of report.issues)say(false,m);
  for(const m of report.log)console.log(m);
  for(const m of report.skips)console.log('SKIP',m);
  console.log('npcs:',report.checks,'in-page checks');

  // Source greps: no alcohol words or shapes, no taps, no private text.
  const alcohol=/bottle|wine|beer|cork|cocktail|whisk|vodka|liquor|martini|champagne/i;
  say(!alcohol.test(barSource),'bar.js contains an alcohol word');
  say(!alcohol.test(npcsSource),'npcs.js contains an alcohol word');
  say(!/\btap\b|spigot|keg/i.test(barSource),'bar.js builds taps or kegs');
  for(const [name,src] of [['bar.js',barSource],['npcs.js',npcsSource],['props.js',read('scene/props.js')],['secrets.js',read('scene/secrets.js')]]){
    for(const r of forbidden)say(!r.test(src),name+' matches the private pattern '+r);
    say(!/Mookie|YGGDRASIL|Bayzyl/i.test(src),name+' names another product');
    say(!/\blocal\s*:/.test(src),name+' has a property named local');
    say(!/localStorage|sessionStorage|fetch\(|new Worker|TextureLoader|data:image|new T\.(Point|Spot|Directional|Ambient)Light/.test(src),name+' uses forbidden browser state or lights');
  }
  say(!/fizz|mallow/i.test(minimap.replace(/'Fizz bar'/g,'')+'')||/'Fizz bar'/.test(minimap),'minimap Fizz copy');
  say(/'Fizz bar'/.test(minimap)&&/bar:'M-10 -9H10L7 15H-7ZM-8\.5 1H8\.5M3 -9L9 -18'/.test(minimap),'minimap.js lacks the Fizz bar glyph or label');
  say(!/secret|hooks/.test(minimap),'minimap.js must not mention eggs or hooks');

  // Real app: RF1 fallback, RF3 narrow touch, tap flow.
  const html=pathToFileURL(join(station,'PrismetStation.html')).href;
  const resume=[['prismet.arcade.station.resume.v1',[13,1.67,-88.8,0,0,72]]];
  async function open(ctx){
    const app=await gpu.newPage(ctx);
    app.on('pageerror',e=>say(false,'app pageerror '+e.message));
    await app.addInitScript(([k,pose])=>sessionStorage.setItem(k,JSON.stringify(pose)),resume[0]);
    await app.goto(html);
    await app.waitForSelector('.sv-talk:not([hidden])',{timeout:15000});
    return app;
  }
  try{
    const app=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const heard=[];await app.exposeFunction('heard',n=>heard.push(n));
    await app.evaluate(()=>document.addEventListener('station-talk',()=>window.heard('talk')));
    const box=await app.locator('.sv-talk').boundingBox();
    await app.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    await app.waitForSelector('#menu[open]',{timeout:4000});
    say(heard.length===1,'a tap on .sv-talk must dispatch station-talk once ('+heard.length+')');
    const lime=app.locator('#menu button',{hasText:'Lime fizz'});
    await lime.first().click();
    await app.waitForSelector('.sv-held:not([hidden])',{timeout:4000});
    // The open and ride buttons are hidden here; lay them out too so the check covers every pill.
    const hit=await app.evaluate(()=>{
      const q=s=>document.querySelector(s);
      for(const s of ['.sv-open','.sv-ride'])q(s).hidden=false;
      const r=s=>{const b=q(s).getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
      const note=q('.sv-note');note.textContent='Rings aligned · 1 of 6\nJump under the crystal on the Skybridge.';
      const inter=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
      const own=['.sv-held','.sv-note','.sv-talk'],other=['.sv-ride','.sv-open','.sv-plan'],out=[];
      for(const a of own)for(const b of other){if(inter(r(a),r(b)))out.push(a+' x '+b);}
      const sizes=Object.fromEntries([...own,...other].map(s=>[s,r(s)]));
      return {out,sizes,width:innerWidth};
    });
    say(hit.out.length===0,'narrow touch overlaps: '+hit.out.join(', ')+' '+JSON.stringify(hit.sizes));
    for(const s of ['.sv-held','.sv-note','.sv-talk'])say(hit.sizes[s].x>=0&&hit.sizes[s].x+hit.sizes[s].w<=hit.width,s+' leaves the 390 px viewport');
    console.log('npcs: RF3 390x844 touch: no overlap, tap opens the dialog, glass shows');
    await app.close();
  }catch(e){say(false,'RF3 app check: '+e.message.slice(0,300));}
  try{
    const app=await open({viewport:{width:1280,height:800},reducedMotion:'reduce'});
    // RF4 in the real app: a pause-mode order shows the glass on the same frame, warms nothing and cues nothing.
    const cues=await app.evaluate(()=>{window.__cues=0;document.addEventListener('station-cue',()=>window.__cues++);return 0;});
    void cues;
    await app.locator('.sv-talk').click();
    await app.waitForSelector('#menu[open]');
    const before=await app.evaluate(()=>window.__cues);
    await app.locator('#menu button',{hasText:'Ember tea'}).first().click();
    await app.waitForSelector('.sv-held:not([hidden])',{timeout:4000});
    const after=await app.evaluate(()=>window.__cues);
    say(after===before,'RF4: reduced motion order fired '+(after-before)+' station-cue event(s)');
    console.log('npcs: RF4 real app: Ember tea under reduced motion shows the glass with no cue');
    await app.close();
  }catch(e){say(false,'RF4 app check: '+e.message.slice(0,300));}

  // Ember tea then leaving (arcade, or pausing mid-pour): no delayed cue may fire afterwards.
  for(const leave of ['arcade','pause']){
    try{
      const app=await gpu.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
      app.on('pageerror',e=>say(false,'ember pageerror '+e.message));
      await app.addInitScript(([k,pose])=>{
        sessionStorage.setItem(k,JSON.stringify(pose));
        window.__src=[];const S=AudioBufferSourceNode.prototype,start=S.start,stop=S.stop;
        S.start=function(t){this.__t=t;window.__src.push(this);return start.apply(this,arguments);};
        S.stop=function(){this.__stopped=true;return stop.apply(this,arguments);};
      },resume[0]);
      await app.goto(html);
      await app.waitForSelector('.sv-talk:not([hidden])',{timeout:15000});
      await app.click('.sv-talk');await app.waitForSelector('#menu[open]');
      await app.locator('#menu button',{hasText:'Ember tea'}).first().click();
      await app.waitForTimeout(250);
      const pending=await app.evaluate(()=>window.__src.filter(s=>s.__t>s.context.currentTime).length);
      if(pending<4)say(false,'Ember tea scheduled '+pending+' delayed sounds, expected 4');
      if(leave==='arcade'){
        await app.getByRole('button',{name:'Arcade'}).first().click();
        await app.waitForSelector('.cs-room.pa-active',{timeout:6000});
      }else{
        await app.getByRole('button',{name:'Pause motion'}).first().click();
        await app.waitForSelector('body.station-paused',{timeout:3000});
      }
      const live=await app.evaluate(()=>window.__src.filter(s=>s.__t>s.context.currentTime&&!s.__stopped).length);
      say(live===0,leave+': '+live+' delayed sound(s) still pending');
      console.log('npcs: Ember tea then '+leave+': '+pending+' delayed sounds scheduled, '+live+' left pending');
      await app.close();
    }catch(e){say(false,leave+' check: '+e.message.slice(0,300));}
  }

  // RF1: the baseline fallback harness must pass all six cases.
  const fallback=join(station,'harness','fallback.mjs');
  const r=spawnSync(process.execPath,[fallback,join(station,'PrismetStation.html'),'npcs'],{encoding:'utf8',timeout:240000});
  if(r.error)throw r.error;
  if(r.status!==0)console.error(r.stderr);
  const lines=r.stdout.split('\n').filter(l=>/^(PASS|FAIL) /.test(l));
  for(const l of lines)console.log('npcs: fallback',l.slice(0,60));
  say(r.status===0&&lines.length===6&&lines.every(l=>l.startsWith('PASS')),'RF1 fallback.mjs failed ('+r.status+'): '+lines.filter(l=>l.startsWith('FAIL')).map(l=>l.slice(0,40)).join('; '));
}finally{await browser.close();await gpu.close();}
if(failures.length){console.log(failures.length,'failure(s)');process.exitCode=1;}else console.log('npcs.test: PASS');

// ---- in-page checks ----
function runChecks({forbidden:pats}){
  const {T,build,hooks,NEVER,plots,globalXZ,lane}=window.api;
  const forbidden=pats.map(([s,f])=>new RegExp(s,f));
  const issues=[],skips=[],log=[];let checks=0;
  const test=(ok,msg)=>{checks++;if(!ok)issues.push(msg);return !!ok;};
  const skip=m=>skips.push(m);
  const paused=on=>document.body.classList.toggle('station-paused',on);
  const tri=o=>{let t=0;o.traverse(m=>{if(m.isMesh||m.isInstancedMesh){const g=m.geometry;t+=(g.index?g.index.count:g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);}});return t;};
  const draws=o=>{let n=0;o.traverse(m=>{if((m.isMesh||m.isInstancedMesh)&&m.visible)n++;});return n;};
  const finite=(o,name)=>o.traverse(m=>{if(!m.geometry)return;for(const [k,a] of Object.entries(m.geometry.attributes))if(!a.array.every(Number.isFinite)){test(false,name+' '+m.name+' '+k+' has a non-finite value');return;}});
  const BAR=[13,1.67,-88.8,0,0,72];
  const talks=w=>{const got=[];w.room.addEventListener('station-talk',e=>got.push(e.detail));return got;};
  const cuesOf=w=>{const got=[];w.room.addEventListener('station-cue',e=>got.push(...e.detail.seq));return got;};
  const hemi=w=>{let h;w.parent.traverse(o=>{if(o.isHemisphereLight)h=o;});return h;};
  const voices=['back','bite','brick','build','burst','capture','card','coin','cube','deal','dice','draw','drop','erase','flag','flip','hit','key','lose','merge','pencil','reveal','select','slide','splash','stone','submit','switch','turn','win','wood'];

  // The Fizz bar.
  {
    const w=build();w.see(BAR,1);
    const root=w.parent.getObjectByName('fizz-bar');
    if(test(!!root,'fizz-bar not found under the street group')){
      const t=tri(root),d=draws(root);log.push('fizz-bar triangles '+t+', draws '+d);
      test(t<=12000,'bar over 12,000 triangles: '+t);test(d<=8,'bar over 8 draws: '+d);
      finite(root,'bar');
    }
    // The footprint blocks the counter, four stools, two palms and the pole; the aisle and the front stay open.
    const cs=w.city.canStep;
    for(const [x,z] of [[13,-92.5],[11.1,-89.8],[14.9,-89.8],[16.75,-88.45],[9.2,-96.25],[9.2,-93]])test(!cs(x,z),'solid missing at ('+x+','+z+')');
    for(const [x,z] of [[13,-88.8],[7.9,-91],[7.9,-95],[18.3,-91],[13,-88.2],[10,-88.4]])test(cs(x,z),'should be steppable at ('+x+','+z+')');
    // RF2: .5 m outside each face of every solid, unless that point sits inside another solid.
    const solids=[[13,-92.525,3.39,2.415],[11.1,-89.8,.55,.55],[12.3,-89.8,.55,.55],[13.7,-89.8,.55,.55],[14.9,-89.8,.55,.55],[16.75,-88.45,.67,.67],[9.2,-96.25,.67,.67],[9.2,-93,.35,.35]];
    const inside=(x,z,skipI)=>solids.some(([cx,cz,hw,hd],i)=>i!==skipI&&Math.abs(x-cx)<hw&&Math.abs(z-cz)<hd);
    solids.forEach(([cx,cz,hw,hd],i)=>{
      for(const [x,z] of [[cx+hw+.5,cz],[cx-hw-.5,cz],[cx,cz+hd+.5],[cx,cz-hd-.5]]){
        if(inside(x,z,i))continue;
        test(cs(x,z),'RF2: bar solid '+i+': ('+x.toFixed(2)+','+z.toFixed(2)+') .5 m outside a face is not steppable');
      }
      // A resumed pose inside the solid is trapped unless the first locate moves it out.
      for(const [x,z] of [[cx,cz],[cx+hw*.8,cz+hd*.8],[cx-hw*.8,cz-hd*.8]]){
        if(inside(x,z,i))continue;
        const t=build(),p=[x,1.67,z,0,0,72];t.see(p,1);
        test(Math.abs(p[0]-13)<1e-9&&Math.abs(p[2]+88.8)<1e-9&&t.city.canStep(p[0],p[2]),'RF2: a pose inside solid '+i+' at ('+x.toFixed(2)+','+z.toFixed(2)+') is trapped: '+p.slice(0,3).map(v=>+v.toFixed(2)));
      }
    });
    {const t=build(),p=[13,1.67,-88.8,0,0,72],c=[...p];t.see(p,1);test(p[0]===c[0]&&p[2]===c[2],'a pose in front of the bar is moved');}
    // z sweep at x 7.9 (the west aisle) and the travel leg to the counter front.
    let sweep=0;for(let z=-84;z>=-98;z-=.2)if(!cs(7.9,z))sweep++;
    test(sweep===0,'x 7.9 is blocked at '+sweep+' points of the z sweep');
    // The avenue's own pedestrian mask closes x 13 above the bar, so the route is the west aisle, then east along the front.
    const p=[7.9,1.67,-84,0,0,72];w.see(p,1);
    test(!w.leg(p,7.9,-88.8),'the west aisle leg is blocked');
    test(!w.leg(p,13,-88.8),'the leg east along the counter front is blocked');
    // Mallow's own ring is solid.
    test(!cs(13,-91.85)&&!cs(13.3,-91.6),'Mallow stands on a solid');
  }

  // Mallow.
  {
    const w=build();w.see(BAR,1);
    const m=w.parent.getObjectByName('npc-barkeep');
    if(test(!!m,'npc-barkeep missing after a draw near the bar')){
      test(m.userData.name==='Mallow'&&m.userData.species==='Capybara','Mallow userData '+JSON.stringify(m.userData));
      test(!w.parent.getObjectByName('host-barkeep'),'a host-barkeep exists; Mallow is not a host');
      const t=tri(m);log.push('Mallow triangles '+t);test(t<=40000,'Mallow over 40,000 triangles: '+t);
      finite(m,'Mallow');
      let plate=null;m.traverse(o=>{if(o.isSprite||(o.name&&/badge|plate/i.test(o.name)))plate=o;});
      if(plate){w.see(BAR,1);test(plate.visible,'nameplate hidden at 3.3 m');}
      else test(false,'Mallow nameplate sprite not found under the root');
      const far=[13,1.67,-65,0,0,72];w.see(far,1);test(!m.visible,'Mallow is visible from 25 m');
      w.see(BAR,1);test(m.visible,'Mallow does not return');
      // Fix 4: a sight line through the sum shop (x 8.6..17.2, z -86.7..-77.3) hides him; the avenue beside it does not.
      w.see([13,1.67,-80,0,0,72],1);test(!m.visible,'Mallow shows through the sum shop');
      w.see([7.9,1.67,-88.2,0,-.95,72],1);test(m.visible,'Mallow hides from the west aisle below the shop');
      w.see(BAR,1);
      // Far idle: yaw .42 sin(.37 t + 1.3) when the player is beyond 7.5 m, a pure function of t.
      const east=[21,1.67,-90,0,1.34,72];
      for(const t of [3,9]){w.see(east,t);test(Math.abs(m.rotation.y-.42*Math.sin(.37*t+1.3))<1e-6,'far idle yaw at t '+t+' is '+m.rotation.y);}
    }
    // Paused: two draws at different times give the same right-arm pose.
    paused(true);const g=build();g.see(BAR,1);const paw=()=>{let n;g.parent.getObjectByName('npc-barkeep').traverse(o=>{if(o.name==='paw')n=o;});return n;};
    const a=paw()?.quaternion.clone();g.see(BAR,7.3);const b=paw()?.quaternion.clone();
    if(a&&b)test(a.angleTo(b)<1e-6,'paw quaternion moves under pause ('+a.angleTo(b)+')');else test(false,'paw child not found under the Mallow root');
    paused(false);
  }
  // The pour timeline, with t0 = 2.
  {
    const w=build(),got=talks(w);w.see(BAR,2);
    const item=w.city.crowd.items[0];item.use(BAR,2);
    const detail=got.at(-1);
    if(test(detail&&detail.options.map(o=>o.id).join()==='lime,ember,berry','dialog options: '+detail?.options.map(o=>o.id)))
      detail.choose('lime');
    const find=n=>w.parent.getObjectByName(n);
    w.see(BAR,3.0);
    const stream=find('fizz-stream'),fill=find('fizz-fill'),glass=find('fizz-glass');
    test(stream?.visible,'stream is not visible at t=3.0');test(fill&&fill.scale.y>.5,'fill is not above half at t=3.0 ('+fill?.scale.y+')');
    w.see(BAR,4.4);const z44=glass?.position.z;
    test(glass?.visible&&z44>-91.29+.2,'glass has not left the counter at t=4.4 ('+z44+')');
    w.see(BAR,5.0);test(!glass.visible||glass.scale.x<=.001,'glass is still shown at t=5.0');
    test(!stream.visible,'stream remains at t=5.0');
    w.see(BAR,5.1);test(!w.room.querySelector('.sv-held').hidden&&w.room.querySelector('.sv-held').dataset.drink==='lime','the held glass does not reach the HUD');
    const hw=build(),hg=talks(hw);hw.see(BAR,2);hw.city.crowd.items[0].use(BAR,2);hg.at(-1).choose('lime');
    hw.see(BAR,3.2);test(hw.room.querySelector('.sv-held').hidden,'held glass appears before the take');
  }
  // E: dialog, labels, gold, cues, copy.
  {
    const w=build(),got=talks(w);const cues=cuesOf(w);
    w.see(BAR,1);const sv=w.room.querySelector('.sv-talk');
    test(!sv.hidden&&sv.textContent==='Order a drink','bar pill: '+sv.textContent);
    w.see([13,1.67,-88.8,0,Math.PI,72],1);test(sv.hidden,'pill shows with the player turned away');
    w.see([13,11.698,-88.8,0,0,72],1);test(sv.hidden,'pill shows from the upper deck');
    w.see([13,1.67,-84.2,0,0,72],1);test(sv.hidden,'pill shows from 6.4 m');
    w.see(BAR,1);sv.click();
    const d=got.at(-1);
    test(d&&d.title==='Fizz bar'&&d.say==='Drinks · free','dialog header '+JSON.stringify(d&&[d.title,d.say]));
    test(JSON.stringify(d.options.map(o=>o.label))===JSON.stringify(['Lime fizz · glass','Ember tea · warm lights','Berry float · hint']),'labels '+JSON.stringify(d.options.map(o=>o.label)));
    test(cues.at(-1).kind==='select','opening the dialog plays select');
    w.city.eggs._force();
    w.see(BAR,1);sv.click();
    const g2=got.at(-1);
    test(g2.options.map(o=>o.label).join('|')==='Lime fizz · glass|Ember tea · warm lights|Berry float · glass|Gold fizz · glass','after six eggs: '+g2.options.map(o=>o.label));
    g2.choose('gold');w.see(BAR,4.2);
    test(w.room.querySelector('.sv-held').dataset.drink==='gold','gold glass does not reach the HUD after the pour');
    const strings=[...g2.options.map(o=>o.label),g2.title,g2.say,'Put glass down','Order a drink'];
    for(const s of strings)for(const r of forbidden)test(!r.test(s),'copy "'+s+'" matches '+r);
    for(const c of cues)test(voices.includes(c.kind),'cue kind '+c.kind+' is not in voices.js');
    // Held: Put glass down appears, and clears the HUD.
    const x=build(),xg=talks(x);x.see(BAR,1);x.city.crowd.items[0].use(BAR,1);xg.at(-1).choose('lime');
    x.see(BAR,1);x.see(BAR,5);x.city.crowd.items[0].use(BAR,5);
    test(xg.at(-1).options.some(o=>o.label==='Put glass down'),'Put glass down missing while holding');
    xg.at(-1).choose('return');test(x.room.querySelector('.sv-held').hidden,'held glass remains after Put glass down');
    // The tip: Berry float prints the hint of the next unfound egg.
    const y=build(),yg=talks(y);y.see(BAR,1);y.city.crowd.items[0].use(BAR,1);yg.at(-1).choose('berry');
    test(/Face the planet from the end of the row\./.test(y.room.querySelector('.sv-note').textContent),'berry tip: '+y.room.querySelector('.sv-note').textContent);
  }
  // Ember tea (normal motion): warmth rises after the pour and is gone by 12.2 s; the cue list matches the spec.
  {
    const w=build(),got=talks(w),cues=cuesOf(w);w.see(BAR,2);w.city.crowd.items[0].use(BAR,2);got.at(-1).choose('ember');
    const h=hemi(w);w.see(BAR,2.2);const base=h.color.getHex();
    w.see(BAR,6);test(h.color.getHex()!==base,'Ember tea does not warm the hemisphere light at t=6');
    w.see(BAR,15);test(h.color.getHex()===base&&h.groundColor.getHex()===0x94d9ff,'the light has not returned by t=15');
    const kinds=cues.filter(c=>c.delay!==undefined).map(c=>c.kind).join();
    test(kinds==='splash,slide,wood,switch','ember cue order '+kinds);
  }
  // Leaving the street mid-sequence: the light is back at baseline once the clock passes the sequence.
  {
    const w=build(),got=talks(w);w.see(BAR,2);w.city.crowd.items[0].use(BAR,2);got.at(-1).choose('ember');
    const h=hemi(w);w.see(BAR,2.2);const base=h.color.getHex();
    w.see(BAR,5);w.room.dispatchEvent(new Event('station-release'));
    w.see(BAR,30);test(h.color.getHex()===base&&h.groundColor.getHex()===0x94d9ff,'light is not back at baseline after the sequence');
  }
  // RF4: order while paused.
  {
    paused(true);
    const w=build(),got=talks(w),cues=cuesOf(w);w.see(BAR,1);
    const h=hemi(w),base=h.color.getHex(),baseG=h.groundColor.getHex(),baseI=h.intensity;
    w.city.crowd.items[0].use(BAR,1);
    const n=cues.length;
    got.at(-1).choose('ember');
    w.see(BAR,1);
    test(!w.room.querySelector('.sv-held').hidden,'RF4: held glass is not visible on the same frame under pause');
    test(h.color.getHex()===base&&h.groundColor.getHex()===baseG&&h.intensity===baseI,'RF4: hemisphere light changed under pause');
    test(cues.length===n,'RF4: choose() emitted '+(cues.length-n)+' cue(s) under pause');
    // Pose is the pause pose: no mid-pour state.
    const glass=w.parent.getObjectByName('fizz-glass'),stream=w.parent.getObjectByName('fizz-stream');
    test(!glass.visible&&!stream.visible,'RF4: pour props show under pause');
    paused(false);
  }
  // RF1: a rebuilt HUD redraws the held glass and leaves the eggs alone.
  {
    const w=build(),got=talks(w);w.city.eggs._force('planet');
    w.see(BAR,1);w.city.crowd.items[0].use(BAR,1);got.at(-1).choose('lime');w.see(BAR,1);w.see(BAR,5);
    test(!w.room.querySelector('.sv-held').hidden,'glass not held before the loss');
    const count=w.city.eggs.count();
    // What a context loss does to the page: the HUD is rebuilt from the template and the street is redrawn.
    const fresh=document.createElement('div');fresh.innerHTML=w.room.innerHTML;
    fresh.querySelector('.sv-held').hidden=true;document.body.append(fresh);
    w.city.locate(fresh,BAR);
    const held=fresh.querySelector('.sv-held');
    test(!held.hidden&&held.dataset.drink==='lime','RF1: a rebuilt HUD does not redraw the held glass');
    test(w.city.eggs.count()===count,'RF1: eggs changed across the rebuild');
  }
  // RF1 and item 8: a street rebuild (walk and overview switch) keeps eggs, the held glass and the lever state.
  {
    const w=build(),got=talks(w);w.city.eggs._force('planet');w.city.eggs._force('crystal');
    w.see(BAR,1);w.city.crowd.items[0].use(BAR,1);got.at(-1).choose('berry');w.see(BAR,1);w.see(BAR,5);
    const lever=w.city.stuff.items.find(i=>i.id==='lever'),lp=[-4.0,1.67,49.6,0,Math.PI,72];
    w.see(lp,10);lever.use(lp,10);
    const seen=[];
    const spy=(name)=>hooks.set(name,{fire:(...a)=>seen.push(name+'.fire:'+(a[0]===NEVER?'end':'live')),tempo:(...a)=>seen.push('tempo:'+a.slice(0,3).map(v=>v===NEVER?'end':v).join())});
    // The rebuilt street re-registers the real planet and crystal hooks, so the spies go in after the build and before the first draw, which is where the replay fires.
    const r=build(undefined,true);
    for(const n of ['planet','crystal','orrery'])spy(n);
    r.see(BAR,1);
    test(r.city.eggs.count()===2,'RF1: the rebuilt street lost the found eggs ('+r.city.eggs.count()+')');
    test(r.room.querySelector('.sv-held').dataset.drink==='berry'&&!r.room.querySelector('.sv-held').hidden,'RF1: the rebuilt street lost the held glass');
    r.see(lp,10);
    test(r.city.stuff.items.find(i=>i.id==='lever').label()==='Slow orrery','RF1: the rebuilt street lost the lever state');
    test(seen.includes('planet.fire:end')&&seen.includes('crystal.fire:end'),'RF1: found eggs are not replayed to their end state: '+seen.join(' '));
    test(seen.some(s=>s.startsWith('tempo:end,true,true')),'RF1: the lever tempo is not restored: '+seen.join(' '));
    test(r.city.eggs.hint()?.id!=='planet','RF1: hint chain restarted at the found planet');
  }
  // Env 5-4 items: egg spots, legs, skybridge.
  {
    const w=build();
    const spots={planet:[0,-99.0],manta:[0,78],grotto:[45.2,41.0]};
    for(const [id,[x,z]] of Object.entries(spots))test(w.city.canStep(x,z),'egg spot '+id+' is not steppable');
    const disc=plots.find(b=>b.id==='disc'),[ix,iz]=globalXZ(disc,0,-7.4);test(w.city.canStep(ix,iz),'invader spot is not steppable');
    const legs=[[7.9,-84,7.9,-88.8],[7.9,-88.8,13,-88.8],[18.1,46,36,46],[0,33.4,12.6,46],[12.6,46,0,58.6],[0,58.6,-12.6,46]];
    for(const [x0,z0,x1,z1] of legs){const p=[x0,1.67,z0,0,0,72];w.see(p,1);const b=w.leg(p,x1,z1);test(!b,'leg ('+x0+','+z0+') to ('+x1+','+z1+') blocked at '+b);}
    const up=build(),p=[39,1.67,lane-16];up.deck.ride(p,0);up.deck.update(3000,p,false);
    const open=()=>true;
    if(test(up.deck.above(),'the deck did not lift for the skybridge check'))
      for(const x of [-22,22])for(const s of [-1,1]){
        test(up.deck.canStep(open,x,lane-16+s*1.1),'skybridge |dz| 1.1 at x '+x);
        test(!up.deck.canStep(open,x,lane-16+s*1.2),'skybridge |dz| 1.2 is open at x '+x);
      }
    // Cells beside and behind the bar, and the Orrery and club stops next to the new solids.
    test(w.city.canStep(14,-96),'canStep(14,-96) is blocked');
    test(w.city.canStep(0,-92.3),'canStep(0,-92.3) is blocked');
    test(!w.city.canStep(9.2,-96.25),'the west palm is not solid');
    for(const [x,z] of [[-28,46],[-24.5,45.5],[-21,46],[-4,49.6],[-1.6,52.4],[-6.4,52.4],[0,46],[0,63]])test(w.city.canStep(x,z),'new solids block the stop ('+x+','+z+')');
  }
  return {issues,skips,log,checks};
}

// Reduced motion: the Ember tea tint applies at once while the glass is held and is gone when it is put down.
function runReduced(){
  const {build}=window.api,issues=[];
  const BAR=[13,1.67,-88.8,0,0,72],test=(ok,m)=>{if(!ok)issues.push(m);};
  const w=build(),got=[],cues=[];
  w.room.addEventListener('station-talk',e=>got.push(e.detail));w.room.addEventListener('station-cue',e=>cues.push(...e.detail.seq));
  let h;w.parent.traverse(o=>{if(o.isHemisphereLight)h=o;});
  w.see(BAR,1);const base=h.color.getHex(),baseG=h.groundColor.getHex();
  w.city.crowd.items[0].use(BAR,1);
  got.at(-1).choose('lime');w.see(BAR,1);
  test(h.color.getHex()===base,'a Lime fizz glass changes the light under reduced motion');
  got.at(-1).choose('return');w.see(BAR,1);
  w.city.crowd.items[0].use(BAR,1);const m=cues.length;got.at(-1).choose('ember');w.see(BAR,1);
  test(!w.room.querySelector('.sv-held').hidden,'the Ember glass is not held at once');
  test(h.color.getHex()!==base&&h.groundColor.getHex()!==baseG,'Ember tea does not warm the light under reduced motion');
  test(cues.length===m,'reduced motion queued '+(cues.length-m)+' cue(s)');
  w.see(BAR,40);test(h.color.getHex()!==base,'the tint fades by itself while the glass is held');
  w.city.crowd.items[0].use(BAR,40);got.at(-1).choose('return');w.see(BAR,40);
  test(h.color.getHex()===base&&h.groundColor.getHex()===baseG,'the tint stays after the glass is put down');
  // Pause still means no warmth.
  document.body.classList.add('station-paused');
  w.city.crowd.items[0].use(BAR,40);got.at(-1).choose('ember');w.see(BAR,40);
  test(h.color.getHex()===base,'pause warms the light');
  document.body.classList.remove('station-paused');
  return issues;
}
