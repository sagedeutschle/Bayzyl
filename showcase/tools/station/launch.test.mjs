import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {catalog} from '../../prismet-site/pages/arcade/catalog.js';

const pw=createRequire(import.meta.url)('playwright');
process.chdir(import.meta.dirname);
const qa=process.env.ARC_QA||'qa';
mkdirSync(qa,{recursive:true});
const base=(process.env.ARC_BASE||'http://127.0.0.1:49714/arcade').replace(/\/$/,'');
const games=catalog.filter(g=>g.category!=='Lenses');
const titles=new Map(games.map(g=>[g.id,g.title]));
titles.set('go','Go');
const args=process.platform==='darwin'&&!process.env.ARC_SWIFT?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
const browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:[...args,'--mute-audio']});
const p=await browser.newPage({viewport:{width:1274,height:824},deviceScaleFactor:.75,reducedMotion:'reduce'});
p.setDefaultTimeout(25000);
const errors=[];
p.on('pageerror',e=>{console.log('error',e.message.slice(0,156),p.url());errors.push(e.message)});
const q=s=>p.locator(s),click=s=>q(s).first().click();
const shot=name=>p.screenshot({path:join(qa,'full-'+name+'.jpg'),type:'jpeg',quality:92});
const overview=()=>p.waitForSelector('#model[data-view=overview]');
async function station(url=base){await p.goto(url,{waitUntil:'domcontentloaded'});await overview();}
const choose=id=>click('[data-wing="'+id+'"] strong');
async function home(){
  await click('.cs-head a[href="#station"]');
  await overview();
}
async function browse(id){
  await p.waitForSelector('.pa-place[data-mode=browse] .pa-choice[data-play="'+id+'"][aria-pressed=true]');
  assert.equal(await q('#menu[open]').count(),0);
}
async function playing(id){
  await p.waitForSelector('.pa-place[data-mode=play][data-playing="'+id+'"]');
  await q('.pa-frame .game-board[data-game="'+id+'"] > *').first().waitFor({state:'attached'});
  assert.equal(await q('.pa-title').textContent(),titles.get(id));
  assert.equal(await q('.pa-place.pa-flat').count(),0);
  assert.equal(await q('canvas[data-view="arcade-'+id+'"]').count(),1);
}
async function snakePrompt(){
  const key='prismet.arcade.cabinet.v1.snake';
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const press=name=>q('.pa-console').getByRole('button',{name,exact:true}).click();
  await press('Start');await press('New game');
  const running=await read();
  assert.equal(running.running,true);
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(2800);
  assert.deepEqual(await read(),running,'time and turns must stop while choosing');
  await press('Keep playing');
  await p.waitForFunction(([k,head])=>JSON.parse(localStorage.getItem(k)).body[0]!==head,[key,running.body[0]]);
  await press('Pause');await press('New game');
  const paused=await read();
  assert.equal(paused.running,false);
  await p.keyboard.press('Escape');
  await q('.pa-confirm').waitFor({state:'hidden'});
  await p.waitForTimeout(470);
  assert.deepEqual(await read(),paused,'cancel must not start a paused game');
  await press('New game');await press('Replace');
  const fresh=await read();
  assert.equal(fresh.running,false);assert.equal(fresh.phase,'playing');
  assert.deepEqual(fresh.body,[104,103,102]);
  console.log('PASS Snake confirmation, resume, paused Escape and replacement');
}
async function arcade(){
  await station();
  const wings=await q('.wing:not(.central)').evaluateAll(list=>list.map(w=>({
    id:w.dataset.wing,seats:[...w.querySelectorAll('[data-seat]')].map(s=>s.dataset.seat)
  })));
  assert.equal(wings.length,6);
  const seats=wings.flatMap(w=>w.seats);
  assert.deepEqual(seats.filter(id=>id!=='go').sort(),games.map(g=>g.id).sort());
  for(const {id,seats:[first]} of wings){
    await choose(id);
    const game={projects:'Gravball',products:'Slipstream',money:'Prism Shift'}[id];
    if(game){
      const chooser=q('#menu[open] #choices');
      await chooser.getByRole('button',{name:game,exact:true}).waitFor();
      assert.equal(await chooser.getByRole('button').count(),wings.find(w=>w.id===id).seats.length+1);
      await chooser.getByRole('button',{name:titles.get(first),exact:true}).click();
      await playing(first);await click('.pa-back');
    }
    await browse(first);
    await click('.pa-back');await home();
  }
  await click('[data-seat=chess]');await playing('chess');await shot('chess');
  await click('.pa-back');await browse('chess');
  const rail=await q('.pa-choice').evaluateAll(list=>list.map(b=>b.dataset.play));
  assert.deepEqual((await q('.pa-rail [data-launch]').allTextContents()).sort(),['Gravball','Prism Shift','Slipstream']);
  assert.deepEqual(rail.slice().sort(),[...titles.keys()].sort());
  for(const id of rail){
    await click('.pa-choice[data-play="'+id+'"]');await playing(id);
    if(id==='snake')await snakePrompt();
    assert.equal(p.url(),base);
    console.log('in-world',id);
    await click('.pa-back');await browse(id);
  }
  await click('.pa-back');await home();
  console.log('PASS six wings, direct seat and 21 games inside the station');
}
async function library(){
  await station();await click('#library');
  await q('#facet-search').fill('chess');
  assert.equal(await q('.facet-card:visible').count(),1);
  await click('#facet-clear');
  assert.equal(games.length,20);
  for(const {id,title} of games){
    await click('.facet-card [data-facet="'+id+'"]');
    await p.waitForURL(base+'/'+id);
    await p.waitForFunction(()=>document.querySelector('#board')?.childElementCount>0);
    assert.equal(await q('#game-title').textContent(),title);
    await click('.game-heading [href="/arcade/library.html"]');
  }
  await click('.library-heading [href="/arcade"]');await overview();
  console.log('PASS library search, all 20 web game routes and return to station');

  // Mirror the same-origin WebView wrapper. A host handles the Library
  // transition, while playing a cabinet must never send a navigation event.
  await p.evaluate(url=>{
    const iframe=document.createElement('iframe');
    iframe.src=url;iframe.width='1200';iframe.height='780';
    window.messages=[];
    window.addEventListener('message',e=>{
      if(e.origin===location.origin&&e.source===iframe.contentWindow)window.messages.push(e.data);
    });
    document.body.replaceChildren(iframe);
  },base);
  const embedded=p.frameLocator('iframe');
  await embedded.locator('#model[data-view=overview]').waitFor();
  assert.equal(await embedded.locator('[data-launch]').count(),0);
  await embedded.locator('#library').click();
  await p.waitForFunction(()=>window.messages.length>0);
  assert.deepEqual(await p.evaluate(()=>window.messages),[{type:'prismet-arcade',id:'library'}]);
  console.log('PASS embedded Library postMessage');
}
async function casino(){
  await station();await choose('casino');
  await p.waitForSelector('.cs-room[data-location=atrium]');
  assert.equal(await q('#menu[open]').count(),0);
  await click('.pa-entry');await browse('chess');await click('.pa-back');
  await click('.sv-fly');
  const ids=await q('#menu [data-table]').evaluateAll(list=>list.map(x=>x.dataset.table));
  assert.equal(ids.length,22);assert.equal(new Set(ids).size,22);
  for(const id of ids){
    await click('[data-table="'+id+'"]');await p.waitForSelector('.cs-at-table h2');
    console.log('table',id,await q('.cs-at-table h2').textContent());
    await click('[data-act=lobby]');await p.waitForSelector('.cs-room[data-location=atrium]');await click('.sv-fly');
  }
  await q('#menu').getByRole('button',{name:'Orrery',exact:true}).click();
  await p.waitForSelector('.cs-room[data-location=orrery]');
  for(const [id,name] of [['ride','Ride train'],['walk','Skywalk'],['shops','Shops']]){
    await click('.sv-fly');await q('#menu').getByRole('button',{name,exact:true}).click();
    await p.waitForSelector('.cs-room[data-trip="'+id+'"]');await shot(id);
    await click('[data-trip-choice=exit]');await p.waitForSelector('.cs-room[data-trip=""]');
  }
  await home();
  console.log('PASS 22 tables, train, skywalk and shops');
}
async function mac(){
  await p.addInitScript(()=>{
    window.__arcadeMac=true;window.started=[];
    window.webkit={messageHandlers:{arcade:{postMessage:id=>window.started.push(id)}}};
  });
  await station(pathToFileURL(join(process.cwd(),'PrismetStation.html')).href);
  await click('[data-seat=catan]');await playing('catan');await shot('settlers');
  await click('.pa-back');await click('.pa-back');await home();
  assert.deepEqual(await p.evaluate(()=>window.started),[]);
  await click('#library');
  assert.deepEqual(await p.evaluate(()=>window.started),['library']);
  console.log('PASS packaged station keeps Settlers in-world and posts Library to host');
}
try{
  if(process.argv.includes('prompt')){
    await station();await click('[data-seat=snake]');await playing('snake');await snakePrompt();
  }
  if(process.argv.includes('web')){await arcade();await library();}
  if(process.argv.includes('casino'))await casino();
  if(process.argv.includes('mac'))await mac();
  assert.deepEqual(errors,[]);console.log('PASS');
} catch(e){
  await shot('issue-'+process.argv[2]);
  throw e;
} finally {await browser.close()}
