import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const pw=createRequire(import.meta.url)('playwright');
process.chdir(import.meta.dirname);mkdirSync('qa',{recursive:true});
const browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']});
const errors=[];
try{
for(const phone of [false,true]){
  const p=await browser.newPage({hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1440,height:900},reducedMotion:'reduce',deviceScaleFactor:phone?1:.6});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6500);
  await p.goto(process.argv[2]||pathToFileURL(process.cwd()+'/PrismetStation.html').href);
  const wait=t=>p.waitForTimeout(t),q=s=>p.locator(s),btn=id=>q('[data-camera="'+id+'"]');
  const pose=()=>q('#lines circle').evaluateAll(els=>els.map(el=>['cx','cy'].map(k=>+el.getAttribute(k))));
  const click=async id=>{if(phone)await btn(id).tap();else await btn(id).click();await wait(100)};
  const shoot=async name=>p.screenshot({path:'qa/'+(phone?'phone':'desktop')+'-'+name+'.jpg',quality:90});
  await p.waitForSelector('#model[data-view=overview]');
  await wait(175);const start=await pose();assert.equal(start.length,6);
  await shoot('orbit');
  if(phone){
    const c=await p.context().newCDPSession(p);
    const touch=(type,...xs)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:455,id}))});
    await touch('touchStart',130);await touch('touchMove',205);await touch('touchMove',290);await touch('touchEnd');await wait(100);
    const spun=await pose();assert.notDeepEqual(spun,start);
    await touch('touchStart',145,240);await touch('touchMove',110,277);await touch('touchEnd');await wait(120);
    assert.notDeepEqual(await pose(),spun);console.log('Touch rotation and pinch OK');
  }else{
    const center=await q('.central').boundingBox();
    await p.mouse.move(center.x+center.width/2,center.y+center.height/2);
    await p.mouse.down();await p.mouse.move(1030,618,{steps:10});await p.mouse.up();await wait(150);
    const spun=await pose();assert.notDeepEqual(spun,start);assert.equal(await q('dialog[open]').count(),0);
    await p.mouse.wheel(0,-120);await wait(150);assert.notDeepEqual(await pose(),spun);
    await shoot('drag');console.log('Center drag and wheel OK');
  }
  await click('home');
  await p.keyboard.press('ArrowLeft');await wait(120);assert.notDeepEqual(await pose(),start);
  await click('flip');await q('#model[data-side=below]').waitFor();await shoot('underside');
  await click('deck');await q('#model[data-view=lower]').waitFor();await shoot('cutaway');
  await click('ride');await q('#arrival').waitFor();await shoot('train');
  await p.keyboard.press('Escape');await q('#model[data-view=lower]').waitFor();
  await click('deck');await click('labels');assert.equal(await q('.wing:visible').count(),0);
  await click('labels');assert.equal(await q('.wing:visible').count(),7);
  await q('#walk').click();await q('.cs-room.sv-walking').waitFor();await wait(280);
  await shoot('map');await q('.sv-plan').click();await wait(220);await shoot('expanded');
  await p.keyboard.press('Escape');await wait(100);assert.equal(await q('.sv-plan').getAttribute('aria-expanded'),'false');
  await q('.cs-head a').first().click();await q('#model[data-view=overview]').waitFor();
  if(!phone){
    await btn('home').click();await p.emulateMedia({reducedMotion:'no-preference'});await wait(500);
    const initial=await pose();await wait(600);assert.notDeepEqual(await pose(),initial);
    await click('deck');await wait(1110);await shoot('animated');
    console.log('Motion, reset, lower deck, train and street return OK');
  }
  await p.close();
}
assert.deepEqual(errors,[]);console.log('PASS');
}finally{await browser.close()}
