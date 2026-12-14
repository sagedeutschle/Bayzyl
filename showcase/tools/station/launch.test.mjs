import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {catalog} from '../../prismet-site/pages/arcade/catalog.js';
const pw=createRequire(import.meta.url)('playwright');
process.chdir(import.meta.dirname);
mkdirSync('qa',{recursive:true});
import {pathToFileURL} from 'node:url';
const base='http://127.0.0.1:49714/arcade',errors=[];
const executablePath=process.env.CHROMIUM;
const browser=await pw.chromium.launch({headless:true,executablePath,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']});
const p=await browser.newPage({viewport:{width:1274,height:824},deviceScaleFactor:.75,reducedMotion:'reduce'});
p.setDefaultTimeout(6000);
const wait=n=>p.waitForTimeout(n),shot=async n=>{await wait(320);await p.screenshot({path:'qa/full-'+n+'.jpg',type:'jpeg',quality:92})};
p.on('pageerror',e=>{console.log('error',e.message.slice(0,156),p.url());errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('console',m.text().slice(0,150))});
const q=s=>p.locator(s),click=async s=>q(s).first().click();
async function station(){
 await p.goto(base);await p.waitForSelector('#model[data-view=overview]');
}
const choose=async id=>click('[data-wing="'+id+'"]');
const back=()=>click('.cs-head a[href="#station"]');
try{
if(process.argv.includes('web')){
 await station();
 const wings=await q('.wing:not(.central)').evaluateAll(list=>list.map(x=>x.dataset.wing));
 const seen=[];
 for(const wing of wings){
   await choose(wing);
   const ids=await q('[data-play]').evaluateAll(list=>list.map(x=>x.dataset.play));await click('#close');
   for(const id of ids){
     await choose(wing);await click('[data-play="'+id+'"]');
     await p.waitForURL(base+'/'+id);
     await p.waitForFunction(()=>document.querySelector('#board')?.childElementCount>0);
     const title=await q('#game-title').textContent();
     assert.equal(title,catalog.find(g=>g.id===id).title,id+' '+title);
     console.log('play',id,title);seen.push(id);
     await click('.game-heading [href="/arcade"]');await p.waitForSelector('#model[data-view=overview]');
   }
 }
 assert.equal(seen.length,20);assert.equal(new Set(seen).size,20);
 await click('#library');await q('#facet-search').fill('chess');assert.equal(await q('.facet-card:visible').count(),1);
 await click('.library-heading [href="/arcade"]');await p.waitForSelector('#model[data-view=overview]');
 await choose('agents');await click('[data-walk=chess]');await p.waitForSelector('.cs-room[data-location=street]');
 await p.keyboard.down('w');await p.waitForSelector('.cs-room[data-location=agents]');await p.keyboard.up('w');
 await p.keyboard.press('e');await click('[data-play=chess]');await p.waitForURL(base+'/chess');
 await click('.game-heading [href="/arcade"]');await p.waitForSelector('.cs-room[data-location=agents]');await shot('restored');
 await back();console.log('Web library, on foot launch and resume passed');
}
if(process.argv.includes('casino')){
 await station();await choose('casino');
 const ids=await q('[data-table]').evaluateAll(list=>list.map(x=>x.dataset.table));
 assert.equal(ids.length,22);
 for(const id of ids){
   await click('[data-table="'+id+'"]');await p.waitForSelector('.cs-at-table h2');
   console.log('table',id,await q('.cs-at-table h2').textContent());
   await click('[data-act=lobby]');await p.waitForSelector('.cs-room[data-location=atrium]');await click('.sv-fly');
 }
 await click('#close');await back();await choose('casino');await p.getByRole('button',{name:'Orrery',exact:true}).click();
 await p.waitForSelector('.cs-room[data-location=orrery]');
 for(const [id,n] of [['ride','Ride train'],['walk','Skywalk'],['shops','Shops']]){
   await click('.sv-fly');await p.getByRole('button',{name:n,exact:true}).click();
   await p.waitForSelector('.cs-room[data-trip="'+id+'"]');await shot(id);
   await click('[data-trip-choice=exit]');await p.waitForSelector('.cs-room[data-trip=""]');
 }
 await back();
 console.log('Pass train skywalk shops');
}
if(process.argv.includes('mac')){
 await p.addInitScript(()=>{window.__arcadeMac=true;window.webkit={messageHandlers:{arcade:{postMessage:id=>window.started=id}}}});
 await p.goto(pathToFileURL(process.cwd()+'/PrismetStation.html').href);await choose('agents');
 await click('[data-play=catan]');await p.waitForSelector('#settlers .island svg');
 await shot('settlers');await p.getByRole('button',{name:'‹ Station'}).click();
 await p.waitForSelector('#model[data-view=overview]');console.log('Mac fallback pass');
}
assert.deepEqual(errors,[]);console.log('PASS');
} catch(e){await shot('issue-'+process.argv[2]);throw e}finally{await browser.close()}
