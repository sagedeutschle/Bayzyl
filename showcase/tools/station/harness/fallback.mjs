// Run node build.cjs first. Optional arguments select a standalone HTML file and output label.
//   node harness/fallback.mjs
//   node harness/fallback.mjs /path/to/PrismetStation.html candidate1
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const station=resolve(import.meta.dirname,'..');
const localRequire=createRequire(join(station,'package.json'));
const {chromium}=localRequire('playwright');
const executablePath=process.env.CHROMIUM;
const html=process.argv[2]?resolve(process.argv[2]):join(station,'PrismetStation.html');
const label=process.argv[3]||'original';
assert(/^[a-zA-Z0-9_-]+$/.test(label));
assert(!process.argv[2]||process.argv[3],'Supply a new output label for candidate HTML');
const out=join(station,'qa','fallback',label);
mkdirSync(out,{recursive:true});
const result={sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),node:process.version,
  playwright:localRequire('playwright/package.json').version,tests:{}};
const url=pathToFileURL(html).href;
const launch=off=>chromium.launch({executablePath,headless:true,args:['--mute-audio',...(off?['--disable-webgl']:['--enable-gpu','--use-angle=metal'])]});
const shot=(page,name)=>page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:72,scale:'device'});
const loc=(p,s)=>p.locator(s);
const count=(p,s)=>loc(p,s).count();
const visible=(p,s)=>loc(p,s).waitFor({state:'visible'});
const click=(p,s)=>loc(p,s).first().click();
async function run(browser,name,test,shop=false){
  const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:.75,reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  const d=result.tests[name]={errors:[],requests:[],checks:{}};
  p.on('pageerror',e=>d.errors.push(e.message.slice(0,200)));
  await p.route(/^https?:/,r=>{d.requests.push(r.request().resourceType());return r.abort()});
  if(shop)await p.addInitScript(()=>sessionStorage.setItem('prismet.arcade.station.resume.v1',JSON.stringify([-12.04,1.67,-35.7,-.06,Math.PI/2,72])));
  try{
    await p.goto(url);
    d.checks.reduced=await count(p,'body.station-paused')===1;
    await test(p,d);
  }catch(e){
    d.errors.push(e.message.slice(0,450));await shot(p,name+'-error').catch(()=>{});
  }finally{
    await p.close();
    d.pass=!d.errors.length&&!d.requests.length&&Object.values(d.checks).every(Boolean);
    console.log(d.pass?'PASS':'FAIL',name,JSON.stringify(d));
    if(!d.pass)process.exitCode=1;
    writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n');
  }
}
async function lose(p,selector){
  await loc(p,selector).evaluate(canvas=>{
    const ext=canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if(!ext)throw Error('Context-loss test unavailable');
    ext.loseContext();
  });
}
const wings=p=>count(p,'#wings .wing:visible');
const reachable=p=>loc(p,'#wings .wing').evaluateAll(nodes=>nodes.filter(b=>{
  const r=b.getBoundingClientRect();
  return r.width>0&&r.height>0&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
}).map(b=>b.dataset.wing));
const gpu=await launch(false);
result.chromium=gpu.version();
try{
  for(const variant of ['ride','labels','overview'])await run(gpu,'loss-'+variant,async(p,d)=>{
    await visible(p,'#model[data-view=overview]');
    assert.equal(await wings(p),7);
    if(variant!=='overview'){
      await click(p,'[data-camera='+variant+']');
      if(variant==='ride')await visible(p,'#model[data-view=train]');
      await loc(p,'#wings').waitFor({state:'hidden'});
    }
    await lose(p,'#model');
    await visible(p,'#compat');
    d.after=await loc(p,'#station').evaluate(root=>({deck:root.dataset.deck,clearView:root.classList.contains('clear-view'),hidden:root.querySelector('#model').hidden}));
    d.visibleLines=await count(p,'#lines:visible path:visible');
    d.checks.noStaleLines=d.visibleLines===0;
    d.visible=await wings(p);
    d.checks.districts=d.visible===7;
    d.checks.no3D=await count(p,'#walk:visible,[data-camera]:visible,#model:visible')===0;
    await shot(p,'loss-'+variant);
    if(d.visible===7){
      await click(p,'[data-wing=casino] strong');
      await visible(p,'.cs-room .cs-head a[href="#station"]');
      await click(p,'.cs-head a[href="#station"]');
      await visible(p,'#compat');
      d.checks.return=await wings(p)===7;
    }
    await p.setViewportSize({width:390,height:844});
    d.portraitReachable=await reachable(p);
    d.checks.portrait=d.portraitReachable.length===7;
    if(variant==='overview')await shot(p,'loss-portrait');
  });
  await run(gpu,'loss-shop',async(p,d)=>{
    await visible(p,'canvas.cs-world[data-view=disc]');
    await visible(p,'.sv-open[data-bay=disc]');
    d.prompt=await loc(p,'.sv-open').textContent();
    await lose(p,'canvas.cs-world');
    await visible(p,'.cs-floor:not([inert])');
    d.tables=await count(p,'.cs-floor [data-game]:visible');
    d.checks.directory=d.tables===22;
    d.checks.noHUD=await count(p,'.sv-hud:visible,.sv-open:visible,.pa-place,#menu[open]')===0;
    await shot(p,'loss-shop-before-e');
    await p.keyboard.press('e');
    await p.waitForTimeout(250);
    d.opened=await loc(p,'.pa-place,#menu[open]').evaluateAll(a=>a.map(e=>e.dataset.playing||e.tagName));
    d.checks.noStaleAction=d.opened.length===0;
    await shot(p,'loss-shop-after-e');
  },true);
  await run(gpu,'motion',async(p,d)=>{
    await visible(p,'#model[data-view=overview]');
    const pose=()=>loc(p,'#lines circle').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('cx'),n.getAttribute('cy')]));
    await p.waitForTimeout(350);
    const start=await pose();
    await p.waitForTimeout(450);
    d.checks.pausedStationary=start.length===6&&JSON.stringify(await pose())===JSON.stringify(start);
    await p.keyboard.press('ArrowLeft');
    await p.waitForTimeout(250);
    const turn=await pose();
    d.checks.orbitResponds=JSON.stringify(turn)!==JSON.stringify(start);
    await p.waitForTimeout(350);
    d.checks.staysStill=JSON.stringify(await pose())===JSON.stringify(turn);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.waitForTimeout(700);
    d.checks.resumes=(await count(p,'body.station-paused'))===0&&JSON.stringify(await pose())!==JSON.stringify(turn);
  });
}finally{await gpu.close()}
const off=await launch(true);
try{
  await run(off,'no-webgl',async(p,d)=>{
    await visible(p,'#compat');
    d.checks.unsupported=await p.evaluate(()=>!document.createElement('canvas').getContext('webgl2'));
    d.checks.districts=await wings(p)===7;
    d.checks.no3D=await count(p,'#model:visible,#walk:visible,[data-camera]:visible')===0;
    await shot(p,'no-webgl-map');
    await click(p,'[data-wing=casino] strong');
    await visible(p,'.cs-floor:not([inert])');
    d.tables=await count(p,'.cs-floor [data-game]:visible');
    d.checks.directory=d.tables===22&&await count(p,'.cs-world,.sv-hud:visible')===0;
    await shot(p,'no-webgl-floor');
    await click(p,'.cs-floor [data-game=blackjack]');
    await visible(p,'.cs-table[data-table=blackjack]');
    await click(p,'[data-act=lobby]');
    await click(p,'.pa-entry');
    await visible(p,'.pa-place.pa-flat');
    d.count=await count(p,'.pa-choice:visible');
    d.checks.cabinets=d.count===21;
    await click(p,'.pa-choice[data-play=reversi]');
    await visible(p,'.pa-place.pa-flat[data-playing=reversi] .game-board[data-game=reversi]');
    await shot(p,'no-webgl-reversi');
    d.checks.board=await count(p,'.game-board[data-game=reversi] > *')>0;
    await click(p,'.pa-back');
    await click(p,'.pa-back');
    await click(p,'.cs-head a[href="#station"]');
    await visible(p,'#compat');
    d.checks.return=await wings(p)===7;
  });
}finally{await off.close()}
