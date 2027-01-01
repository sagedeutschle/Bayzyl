import {chromium} from 'playwright';
import {strict as assert} from 'node:assert';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import {startServer} from './room-server.mjs';

const out=resolve(process.env.ARC_QA||resolve(import.meta.dirname,'../qa/friends'));
mkdirSync(out,{recursive:true});
const base=pathToFileURL(resolve(import.meta.dirname,'../PrismetStation.html')).href;
const args=process.platform==='darwin'&&!process.env.ARC_SWIFT?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:[...args,'--mute-audio']});
const errors=[];
const page=async(url=base,width=1280,height=800,motion='reduce',flat=false,touch=false)=>{
  const p=await browser.newPage({viewport:{width,height},reducedMotion:motion,deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{
    if(m.type()!=='error'||m.text().includes('WebGL 2 unavailable'))return;
    // The next poll after the host leaves intentionally receives room-not-found.
    if(m.location().url.endsWith('/friends')&&m.text().includes('404'))return;
    errors.push(m.text().slice(0,190));
  });
  if(flat)await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){return k.includes('webgl')?null:get.call(this,k,...args);};
  });
  await p.goto(url);return p;
};
const key=(p,name)=>p.getByRole('button',{name,exact:true});
const take=async(p,name)=>{
  await p.waitForTimeout(360);
  await p.screenshot({path:join(out,name+'.jpg'),quality:91,type:'jpeg'});
};
const click=(p,name)=>key(p,name).click();
const enter=async(p,id)=>{
  await p.locator('.wing.central').click();
  if(id){
    await p.locator('.sv-fly').click();
    await p.locator('#choices [data-table="'+id+'"]').click();
    await p.locator('.cs-at-table').waitFor();
  }
  await click(p,'Play with friends');
  await p.locator('.ft-panel').waitFor();
};
const leave=async p=>{
  await p.keyboard.press('Escape');
  await p.locator('.ft-help[open]').getByRole('button',{name:'Leave table'}).click();
  await p.locator('.ft').waitFor({state:'detached'});
};
const title=p=>p.locator('.ft-top strong');
const save=p=>p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes('play-chips')||k.includes('cabinet')));
async function shared(){
  const p=await page();
  const before=await save(p);
  await enter(p);await take(p,'setup');
  await p.getByLabel('Players').selectOption('4');
  await p.getByLabel('Ante').selectOption('10');
  await click(p,'Start game');
  await p.waitForSelector('canvas[data-view=friends-duel]');
  assert.equal(await p.locator('.ft-seat').count(),4);
  for(let i=0;i<4;i++){
    await click(p,'Roll dice');
    if(i===2)await take(p,'duel');
    await click(p,i%2?'Keep roll':'Reroll both');
  }
  await key(p,'Next round').waitFor();
  await click(p,'Top view');await take(p,'overhead');
  await click(p,'Next round');
  assert.match(await title(p).innerText(),/round 2/i);
  await click(p,'Rules');await click(p,'Close');
  await p.keyboard.press('Escape');await click(p,'Stay');
  await leave(p);await p.waitForSelector('.cs-world[data-view=atrium]');
  assert.deepEqual(await save(p),before);
  await p.close();
  console.log('PASS four seats, both dice actions, payout, next, leave, solo storage');
}
async function cards(){
  const p=await page(base,1280,800,'no-preference');
  await enter(p,'blackjack');
  await click(p,'Start game');
  for(let i=0;i<2;i++){
    await click(p,'Deal cards');
    if(await key(p,'Stand').isVisible())await click(p,'Stand');
  }
  await key(p,'Next round').waitFor();
  await p.waitForTimeout(800);await take(p,'blackjack');
  await p.setViewportSize({width:390,height:844});await take(p,'portrait');
  await p.setViewportSize({width:844,height:390});await take(p,'landscape');
  await click(p,'Next round');await click(p,'Deal cards');
  await p.locator('.cs-world').evaluate(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.locator('.ft-flat').waitFor();
  await take(p,'lost');await leave(p);
  await p.locator('.cs-at-table .cs-table[data-table=blackjack]').waitFor();
  await p.close();
  console.log('PASS Open 21 from a modeled seat, resize, graphics loss, return');
}
async function fallback(){
  const p=await page(base,390,844,'reduce',true);
  await enter(p);await click(p,'Start game');
  await click(p,'Roll dice');await click(p,'Keep roll');
  await p.locator('.ft-flat').waitFor();
  await take(p,'webgl-off');await leave(p);
  assert.equal(await p.locator('.cs-floor button:visible').count(),22);
  await p.close();console.log('PASS WebGL off');
}
async function multiplayer(){
  const server=await startServer();
  try{
    const url='http://127.0.0.1:'+server.address().port+'/arcade';
    const a=await page(url),name='Juniper';
    await enter(a);await click(a,'Private room');
    await a.getByLabel('Your name').fill(name);await click(a,'Create room');
    const link=await a.getByLabel('Invite link').inputValue();
    const b=await page(link,390,844);
    await b.getByLabel('Your name').fill('Pip');await click(b,'Join table');
    await click(a,'Start game');
    await b.locator('.ft-moves').waitFor();
    assert.equal(await key(b,'Roll dice').count(),0);
    await click(a,'Roll dice');await click(a,'Keep roll');
    await click(b,'Roll dice');
    await take(b,'guest');
    await click(b,'Reroll both');await key(a,'Next round').waitFor();
    assert.deepEqual(await a.locator('.ft-seat span').allTextContents(),await b.locator('.ft-seat span').allTextContents());
    assert.equal(await a.locator('.ft-moves strong').textContent(),await b.locator('.ft-moves strong').textContent());
    await take(a,'host');await click(a,'Next round');
    await key(b,'Roll dice').waitFor();
    await leave(b);await a.getByLabel('Invite link').waitFor();
    assert.equal(await a.locator('.ft-flat,.ft-seats,.ft-moves').evaluateAll(els=>els.every(el=>!el.textContent)),true);
    await leave(a);await b.close();await a.close();
    console.log('PASS private room in two isolated browser contexts, invite, turn enforcement, shared results, leave');
  }finally{server.closeAllConnections();server.close();}
}
async function direct(){
  const p=await page();
  await p.locator('.wing.central').click();await take(p,'casino');
  await click(p,'Play with friends');await click(p,'Start game');
  await p.waitForSelector('.cs-world[data-view=friends-duel]');
  // At the default 1280 by 800 seat camera, the left pair sits near (500,390).
  await p.mouse.move(500,390);
  await p.waitForFunction(()=>document.querySelector('.ft-surface').style.cursor==='pointer');
  await p.mouse.click(500,390);await key(p,'Keep roll').waitFor();
  await p.mouse.move(500,390);await p.mouse.down();
  await p.mouse.move(668,401,{steps:8});await p.mouse.up();
  await key(p,'Keep roll').waitFor();await click(p,'Reset view');
  await p.waitForTimeout(180);await p.mouse.click(500,390);
  await key(p,'Roll dice').waitFor();await leave(p);
  await click(p,'Play with friends');await click(p,'Open 21');await click(p,'Start game');
  await p.waitForSelector('.cs-world[data-view=friends-blackjack]');
  await p.mouse.move(480,401);await p.mouse.click(480,401);
  await p.waitForFunction(()=>document.querySelector('.ft-seat span')?.textContent.includes('='));
  await leave(p);
  // Drag to the low end of the camera arc. The first hand must remain
  // visible above the seated guest, as well as selectable through the ray.
  await click(p,'Play with friends');await click(p,'Open 21');
  await p.getByLabel('Players').selectOption('4');await click(p,'Start game');
  await p.waitForSelector('.cs-world[data-view=friends-blackjack]');
  await p.mouse.move(640,325);await p.mouse.down();
  await p.mouse.move(865,512,{steps:5});await p.mouse.up();
  await p.waitForTimeout(180);await p.mouse.click(400,514);
  await p.waitForFunction(()=>document.querySelector('.ft-seat span')?.textContent.includes('='));
  await take(p,'open-21-side');
  const hand=await p.screenshot({clip:{x:335,y:458,width:135,height:112}});
  const paper=await p.evaluate(async bytes=>{
    const image=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/png'}));
    const canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;
    const g=canvas.getContext('2d');g.drawImage(image,0,0);image.close();
    const pixels=g.getImageData(0,0,canvas.width,canvas.height).data;
    const halves=[0,0];
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>208&&pixels[i+1]>205&&pixels[i+2]>185)
        halves[(i/4)%canvas.width<canvas.width/2?0:1]++;
    }
    return halves;
  },Array.from(hand));
  assert.ok(paper.every(n=>n>1400),'First hand obscured at the low side angle: '+paper);
  await leave(p);await p.close();
  console.log('PASS physical dice and deck taps, drag without reroll, release and re-entry');
}
async function roomCards(){
  const server=await startServer();
  try{
    const url='http://127.0.0.1:'+server.address().port+'/arcade';
    const host=await page(url,390,844);
    await host.locator('.wing.central').click();await take(host,'phone-casino');
    await click(host,'Play with friends');await click(host,'Private room');
    await host.getByLabel('Your name').fill('Lynx');
    await host.getByLabel('Ante').selectOption('20');await click(host,'Open 21');
    assert.equal(await host.getByLabel('Your name').inputValue(),'Lynx');
    await click(host,'Create room');
    const guest=await page(await host.getByLabel('Invite link').inputValue());
    await guest.getByLabel('Your name').fill('Rook');await click(guest,'Join table');
    await click(host,'Start game');
    for(const p of [host,guest]){
      await click(p,'Deal cards');
      await p.waitForFunction(()=>!document.querySelector('.ft-moves button')||
        !document.querySelector('.ft-moves').textContent.includes('Deal cards'));
      if(await key(p,'Stand').isVisible())await click(p,'Stand');
    }
    await key(host,'Next round').waitFor();
    assert.deepEqual(await host.locator('.ft-seat span').allTextContents(),await guest.locator('.ft-seat span').allTextContents());
    await take(host,'private-cards');await leave(host);
    await key(guest,'Return to casino').waitFor();
    assert.equal(await guest.locator('.ft-flat,.ft-seats,.ft-moves').evaluateAll(els=>els.every(el=>!el.textContent)),true);
    await click(guest,'Return to casino');await guest.locator('.ft').waitFor({state:'detached'});
    await guest.close();await host.close();
    console.log('PASS Open 21 in two isolated contexts, host closure and return');
  }finally{server.closeAllConnections();server.close();}
}
async function fourPhones(){
  const server=await startServer(),players=[];
  const tap=(p,name)=>key(p,name).tap();
  try{
    const url='http://127.0.0.1:'+server.address().port+'/arcade';
    const names=['Juniper Blue','WideWillowWoods','Navy Cardinal','Kestrel'];
    const sizes=[[320,568],[375,667],[568,320],[852,393]];
    for(const [i,[w,h]] of sizes.entries()){
      const p=await page(url,w,h,'reduce',i===2,true);
      players.push(p);
      if(!i){
        await p.locator('.wing.central').tap();
        await tap(p,'Play with friends');await tap(p,'Private room');
      }else{
        // The link can open in a tab which is already at /arcade.
        if(i===1){
          await p.locator('.wing.central').tap();await p.locator('.sv-fly').tap();
          await p.locator('#choices [data-table="blackjack"]').tap();
          await p.locator('.cs-at-table .cs-head a[href="#station"]').tap();
          await p.locator('#station').waitFor();
        }
        const link=await players[0].getByLabel('Invite link').inputValue();
        await p.evaluate(href=>{location.href=href;},link);
      }
      if(i===3){
        // Lose a successful fourth admission between the server and the browser.
        await p.evaluate(()=>{
          const original=window.fetch;
          window.fetch=async(...args)=>{
            const response=await original(...args);
            if(args[0]==='/friends'&&JSON.parse(args[1].body).op==='join'&&response.ok){
              window.fetch=original;window.lostReply=true;
              throw new TypeError('Lost reply');
            }
            return response;
          };
        });
      }
      await p.getByLabel('Your name').fill(names[i]);
      assert.equal(await p.evaluate(()=>location.hash),'');
      await tap(p,i?'Join table':'Create room');
      await p.locator('.ft-panel b').first().waitFor();
      if(i===3)assert.equal(await p.evaluate(()=>window.lostReply),true);
    }
    const host=players[0];
    await host.getByText(/4 of 4 seated/).waitFor();
    const link=await host.getByLabel('Invite link').inputValue();
    await tap(host,'Start game');
    await tap(players[3],'Seats');
    for(const p of players){
      if(p===players[3]){
        await p.locator('.ft-help p').filter({hasText:/Juniper Blue.*=/}).waitFor();
        await tap(p,'Close');
      }
      await tap(p,'Roll dice');await key(p,'Keep roll').waitFor();
      if(p===host){
        await p.evaluate(href=>{location.href=href;},link);
        await p.waitForFunction(()=>!location.hash);
        await p.locator('.ft-seat').nth(1).tap();
        await p.getByRole('dialog',{name:names[1]}).waitFor();
        await tap(p,'Close');
      }
      await tap(p,'Keep roll');
    }
    await key(host,'Next round').waitFor();
    for(const p of players){
      await p.waitForFunction(()=>!document.querySelector('.ft-top strong').textContent.includes('Pot'));
      const stacks=await p.locator('.ft-seat small').allTextContents();
      assert.equal(stacks.reduce((total,x)=>total+parseInt(x,10),0),400);
      assert.deepEqual(stacks,await host.locator('.ft-seat small').allTextContents());
      assert.deepEqual(await p.locator('.ft-seat span').allTextContents(),await host.locator('.ft-seat span').allTextContents());
      if(p.viewportSize().height>530){
        assert.equal(await p.locator('.ft-seat small:visible,.ft-seat span:visible')
          .evaluateAll(els=>els.length===8&&els.every(el=>el.scrollWidth<=el.clientWidth+1)),true);
      }else{
        await tap(p,'Seats');
        const details=await p.locator('.ft-help p').innerText();
        names.forEach((name,i)=>assert.ok(details.includes(name)&&details.includes(stacks[i])));
        await tap(p,'Close');
      }
    }
    await take(host,'four-phones');
    await tap(host,'Next round');await key(players[1],'Roll dice').waitFor();
    // Miss the entire lobby revision with the departing player's details open.
    const watcher=players[1];
    await watcher.locator('.ft-seat').last().tap();
    await watcher.getByRole('dialog',{name:names[3]}).waitFor();
    await watcher.evaluate(()=>{
      const fetchNow=window.fetch;
      window.fetch=async(...args)=>{
        if(args[0]==='/friends'){
          window.fetch=fetchNow;
          await new Promise(resolve=>window.resumePoll=resolve);
        }
        return fetchNow(...args);
      };
    });
    await watcher.waitForFunction(()=>!!window.resumePoll);
    await tap(players[3],'Leave table');await players[3].locator('dialog[open] button').last().tap();
    await host.getByText(/3 of 4 seated/).waitFor();
    await tap(host,'Start game');await key(host,'Roll dice').waitFor();
    await watcher.evaluate(()=>window.resumePoll());
    await watcher.waitForFunction(()=>document.querySelectorAll('.ft-seat').length===3&&!document.querySelector('.ft-help[open]'));
    await tap(host,'Leave table');await host.locator('dialog[open] button').last().tap();
    for(const p of players.slice(1,3))await key(p,'Return to casino').waitFor();
    console.log('PASS four touch clients, lost join reply, same-tab invites, payout, rotation, restart and close');
  }finally{
    for(const p of players)await p.close();
    server.closeAllConnections();server.close();
  }
}
async function tableControls(){
  const p=await page(base,1280,800,'no-preference');
  await p.locator('.wing.central').click();
  await p.evaluate(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    window.draws=[];
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='2d'&&document.querySelector('.ft'))window.draws.push([this.width,this.height]);
      return get.call(this,type,...args);
    };
  });
  await click(p,'Play with friends');
  await p.waitForSelector('canvas[data-view=friends-setup]');
  const prints=()=>p.evaluate(()=>window.draws.filter(([w,h])=>w===384&&h===132).length);
  assert.equal(await prints(),0); // No imaginary name plates in setup.
  await click(p,'Start game');
  await p.waitForSelector('canvas[data-view=friends-duel]');
  assert.equal(await prints(),2);
  await click(p,'Roll dice');
  assert.equal(await prints(),3); // Only the changed seat is repainted.
  await click(p,'Pause motion');
  await key(p,'Resume motion').waitFor();
  assert.ok(await p.locator('body.station-paused').count());
  await p.mouse.move(690,460);await p.mouse.down();
  await p.mouse.move(690,240,{steps:5});await p.mouse.up();
  await click(p,'Seat view');await key(p,'Top view').waitFor();
  await click(p,'Resume motion');
  for(const [width,height] of [[320,568],[568,320],[852,393]]){
    await p.setViewportSize({width,height});
    await take(p,'controls-'+width);
    assert.ok(await p.locator('.ft-top button:visible').evaluateAll(buttons=>buttons.every(el=>{
      const box=el.getBoundingClientRect();
      return box.x>=0&&box.right<=innerWidth&&el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    })));
  }
  await p.evaluate(()=>document.activeElement.blur());
  await leave(p);await p.close();
  console.log('PASS empty felt, cached seat prints, station pause, camera drag, controls and Escape after blur');
}
async function tableFailure(){
  const p=await page(base,1024,720,'no-preference');
  await p.locator('.wing.central').click();
  await p.waitForSelector('.cs-world[data-view=atrium]');
  await p.evaluate(()=>{
    const gl=document.querySelector('.cs-world').getContext('webgl2');
    const draw=gl.drawElements.bind(gl);
    window.stationDraws=0;
    gl.drawElements=(...args)=>{window.stationDraws++;return draw(...args);};
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='2d'&&this.width===1536&&this.height===1024&&document.querySelector('.ft')){
        HTMLCanvasElement.prototype.getContext=get;
        window.interrupted=true;
        throw new Error('Table canvas unavailable');
      }
      return get.call(this,type,...args);
    };
  });
  await click(p,'Play with friends');await click(p,'Start game');
  await p.locator('.ft-flat').waitFor();
  assert.equal(await p.evaluate(()=>window.interrupted),true);
  assert.equal(await p.locator('.ft-seats:visible').count(),0);
  // The surface click drops button focus. Walking still belongs to the suspended floor.
  await p.mouse.click(512,360);
  await p.evaluate(()=>{
    window.stationDraws=0;
    window.addEventListener('keydown',e=>{window.walked=e.defaultPrevented;},{once:true});
  });
  await p.keyboard.press('w');
  await p.waitForTimeout(180);
  assert.deepEqual(await p.evaluate(()=>[window.walked,window.stationDraws]),[false,0]);
  await click(p,'Roll dice');await click(p,'Keep roll');
  await leave(p);await p.waitForSelector('.cs-world[data-view=atrium]');
  await p.waitForFunction(()=>window.stationDraws>0);
  await click(p,'Play with friends');await click(p,'Start game');
  await p.waitForSelector('.cs-world[data-view=friends-duel]');
  await leave(p);await p.close();
  console.log('PASS table creation failure, playable flat turn, floor release, 3D re-entry');
}
try{
  for(const test of [shared,cards,fallback,multiplayer,direct,roomCards,fourPhones,tableControls,tableFailure]){
    if(!process.argv[2]||process.argv[2].includes(test.name))await test();
  }
  assert.deepEqual(errors,[]);
}catch(e){
  console.error(errors);
  for(const [i,c] of browser.contexts().entries())for(const p of c.pages())await take(p,'failure-'+i).catch(()=>{});
  throw e;
}finally{await browser.close();}
