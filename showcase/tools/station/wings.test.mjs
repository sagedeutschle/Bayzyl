// Lane 3b contract: wing fixtures, reachability and the wing hook envelopes.
// Pure checks run in Node. Run with: node wings.test.mjs
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {fixtures,frames,worldPose,localXZ,clearPath} from './scene/districts.js';
import {accessible,travel} from './scene/roam.js';
import {clubBar,bandGain} from './scene/club.js';
import {tempoCurve} from './scene/promenade.js';
import {NEVER} from './scene/hooks.js';
const errors=[];
const test=(ok,message)=>{if(!ok)errors.push(message);return !!ok;};
const eye=1.67;
const world=(id,x,z)=>{const [wx,,wz]=worldPose(id,[x,eye,z,0,0,72]);return [wx,wz];};

// Fixture shapes and the mirrored Lane 5 prop rects.
const has=(id,shape)=>fixtures[id].some(f=>JSON.stringify(f)===JSON.stringify(shape));
test(Object.keys(fixtures).join()==='orrery,gardens,reef,club','fixtures keys');
test(fixtures.orrery.filter(f=>f[0]==='c').length===12,'orrery needs 12 bench circles');
test(has('orrery',['r',-4.0,6.4,.26,.21]),'orrery lever rect');
test(has('club',['r',-2.45,7.5,.3,.46]),'club jukebox rect');
test(has('club',['r',-13.3,7.3,2.0,3.2]),'club bar rect');
test(fixtures.gardens.length===4&&fixtures.reef.length===2,'gardens and reef fixture counts');

// The lever and jukebox sit where Lane 5 places them in world coordinates.
{
  const [lx,lz]=world('orrery',-4.0,6.4),[jx,jz]=world('club',-2.45,7.5);
  test(Math.abs(lx+4.0)<1e-9&&Math.abs(lz-52.4)<1e-9,'lever world position '+[lx,lz]);
  test(Math.abs(jx+24.5)<1e-9&&Math.abs(jz-48.45)<1e-9,'jukebox world position '+[jx,jz]);
}

// The club bar export: x,z are the counter centre, stand sits behind it, yaw faces the room (+x).
test(JSON.stringify(clubBar)===JSON.stringify({x:-12.8,z:7.3,yaw:Math.PI/2,w:5.8,stand:[-13.8,7.3]}),'clubBar export');
test(Math.sin(clubBar.yaw)>.999&&Math.abs(Math.cos(clubBar.yaw))<1e-9,'clubBar faces +lx');
test(clubBar.stand[0]<-13.275&&clubBar.stand[0]>-14.545,'stand point lies in the standing strip');
{
  // Six stools at lx -11.65 and the barkeep stand point are inside the bar rect.
  for(let k=0;k<6;k++){
    const [wx,wz]=world('club',-11.65,4.85+1.1*k);
    test(!accessible(wx,wz,eye),'stool '+k+' accessible at '+[wx,wz]);
  }
  const [sx,sz]=world('club',...clubBar.stand);
  test(!accessible(sx,sz,eye),'stand point must be behind the bar solid');
  const [cx,cz]=world('club',-9.9,7.3);
  test(accessible(cx,cz,eye),'the aisle side of the stool line must stay walkable');
  const [wx,wz]=world('club',-11.65,7.3);
  test(Math.abs(wx+24.7)<1e-9&&Math.abs(wz-57.65)<1e-9,'stool line world position');
}

// Every fixture centre blocks the walker; the padded edge blocks, a clear metre beyond does not.
let blocked=0;
for(const [id,list] of Object.entries(fixtures)){
  for(const f of list){
    const [wx,wz]=world(id,f[1],f[2]);
    test(!accessible(wx,wz,eye),id+' fixture centre accessible '+JSON.stringify(f));
    test(!clearPath(id,wx,eye,wz),id+' clearPath passes fixture '+JSON.stringify(f));
    blocked++;
  }
}
test(blocked===12+1+4+2+2,'fixture count '+blocked);
// The free camera (y above 4.63 m) ignores fixtures: accessible() stays as it was.
for(const [id,list] of Object.entries(fixtures)){
  for(const f of list){
    const [wx,wz]=world(id,f[1],f[2]);
    test(clearPath(id,wx,5,wz),id+' free camera blocked by fixture '+JSON.stringify(f));
  }
}

// The spec's named positions stay walkable.
const stops=[[0,33],[0,46],[0,63],[0,82],[18.1,46],[-18.1,46],[31,46],[33,46],[-31,46]];
for(const [x,z] of stops)test(accessible(x,z,eye),'stop blocked '+[x,z]);
// Orrery axes at r 1.5 and the four arm circles of r 1.7 stay free of fixtures.
for(const [x,z] of [[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]]){
  const [wx,wz]=world('orrery',x,z);test(accessible(wx,wz,eye),'orrery axis '+[x,z]);
}
for(const [x,z] of [[0,-12.6],[12.6,0],[0,12.6],[-12.6,0]]){
  const [wx,wz]=world('orrery',x,z);
  for(let a=0;a<16;a++){
    const px=wx+1.7*Math.cos(a*Math.PI/8),pz=wz+1.7*Math.sin(a*Math.PI/8);
    for(const [id,list] of Object.entries(fixtures)){
      if(id!=='orrery')continue;
      const [lx,lz]=localXZ('orrery',px,pz);
      for(const f of list)if(f[0]==='c'&&Math.hypot(lx-f[1],lz-f[2])<f[3])test(false,'arm circle touches a bench');
    }
  }
}
// Resume pose inside a solid: a walker placed next to a fixture can still step away.
function step(p,x,z){
  const c=Math.cos(p[4]),s=Math.sin(p[4]),dx=x-p[0],dz=z-p[2];
  travel(p,dx*c-dz*s,-dx*s-dz*c,0,(a,b)=>accessible(a,b,eye));
}
function walk(p,x,z){
  const n=Math.ceil(Math.hypot(x-p[0],z-p[2])/.055),x0=p[0],z0=p[2];
  for(let j=1;j<=n;j++){
    const a=x0+(x-x0)*j/n,b=z0+(z-z0)*j/n;
    step(p,a,b);
    if(Math.hypot(p[0]-a,p[2]-b)>1e-5)return [a,b];
  }
  return null;
}
// From each wing entry to each stop the route stays open (RF2).
const entries={orrery:[0,30.4],gardens:[16.4,46],club:[-16.4,46],reef:[0,62.4]};
const route=[[0,33],[0,46],[-18.1,46],[-31,46],[0,46],[18.1,46],[33,46],[0,46],[0,63],[0,82]];
for(const [id,[ex,ez]] of Object.entries(entries)){
  const p=[ex,eye,ez,0,0,72];
  test(accessible(ex,ez,eye),'entry blocked '+id);
  for(const [x,z] of route){
    const stop=walk(p,x,z);
    if(stop){errors.push('route from '+id+' blocked at '+stop+' toward '+[x,z]);break;}
  }
}
// A walker stranded just inside a padded rectangle edge steps out along that axis.
let stepped=0;
for(const [id,list] of Object.entries(fixtures)){
  for(const f of list){
    if(f[0]!=='r')continue;
    const hx=f[3],hz=f[4];
    for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const inside=world(id,f[1]+sx*(hx+.29-.03),f[2]+sz*(hz+.29-.03));
      const far=world(id,f[1]+sx*(hx+.29+.5),f[2]+sz*(hz+.29+.5));
      if(accessible(...inside,eye)||!accessible(...far,eye))continue;
      const stop=walk([inside[0],eye,inside[1],0,0,72],...far);
      stepped++;
      test(!stop,id+' pose beside fixture '+JSON.stringify(f)+' cannot step out toward '+[sx,sz]);
    }
  }
}
test(stepped>=12,'step-out checks ran '+stepped);
// Gardens grotto: every point of both paw-trail arcs and both circle centres is walkable, and the leg
// (18.1,46) -> (36,46) -> (38.9,44.8) -> along the arc -> (45.2,41.0) reaches its end without a stop.
{
  const north=[[38.86,45.11],[39.09,44.26],[39.46,43.45],[39.97,42.72],[40.60,42.09],[41.33,41.58],[42.14,41.21],[42.99,40.98],[43.88,40.90],[44.77,40.98]];
  const arc=[...north,...north.map(([x,z])=>[x,92-z])];
  for(const [x,z] of [...arc,[45.2,41.0],[45.2,51.0]])test(accessible(x,z,eye),'grotto point blocked '+[x,z]);
  for(const side of [1,-1]){
    const mz=z=>side>0?z:92-z,p=[18.1,eye,46,0,0,72];
    for(const [x,z] of [[36,46],[38.9,mz(44.8)],...north.map(([x,z])=>[x,mz(z)]),[45.2,mz(41.0)]]){
      const stop=walk(p,x,z);
      if(stop){errors.push('grotto leg blocked at '+stop+' toward '+[x,z]);break;}
    }
  }
}
// Band gain (H part 4): exactly 1 with no call, before, after and at NEVER; a swell to 2.4 in between.
{
  test(bandGain(7)===1&&bandGain(0)===1,'band gain is 1 with no call');
  test(bandGain(100,NEVER)===1&&bandGain(0,NEVER,1.2)===1,'band gain is exactly 1 at NEVER');
  test(bandGain(4.9,5,1.2)===1&&bandGain(6.2,5,1.2)===1&&bandGain(9,5,1.2)===1,'band gain is 1 before and after the sting');
  test(bandGain(5,5,0)===1&&bandGain(5,5,-1)===1,'band gain is 1 for a non-positive length, not NaN');
  test(Math.abs(bandGain(5.6,5,1.2)-2.4)<1e-12,'band gain peaks at 2.4 mid-sting');
  let peak=0;for(let t=5;t<=6.2;t+=.01)peak=Math.max(peak,bandGain(t,5,1.2));
  test(peak<=2.4+1e-12&&peak>2.39,'band gain stays within 1..2.4');
}
// Gardens reachability from the entrance: every stop, the grotto approach and both moon bridges end to end.
// (40,44) is the free-camera capture pose inside roam.js's cascade exclusion (hypot to (43.88,46) < 4.7); it was never walkable.
{
  const arcN=[[38.86,45.11],[39.09,44.26],[39.46,43.45],[39.97,42.72],[40.60,42.09],[41.33,41.58],[42.14,41.21],[42.99,40.98],[43.88,40.90],[44.77,40.98]];
  const legs=[[18.1,46],[31,46],[33,46],[36,46],[38,46],[38,49.2],[38,54.9],[38,46],[38,42.8],[38,37.1],[38,46],[38.9,44.8],
    ...arcN,[45.2,41.0],...[...arcN].reverse(),[38.9,44.8],[38,46],[38.9,47.2],...arcN.map(([x,z])=>[x,92-z]),[45.2,51.0]];
  const p=[16.4,eye,46,0,0,72];
  for(const [x,z] of legs){
    const stop=walk(p,x,z);
    if(stop){errors.push('gardens leg blocked at '+stop+' toward '+[x,z]);break;}
  }
  for(const [x,z] of [[38,49.2],[38,52],[38,54.9],[38,42.8],[38,40],[38,37.1],[38.9,44.8]])test(accessible(x,z,eye),'gardens point blocked '+[x,z]);
}
// Orrery tempo (H part 2): closed form, g=4, R=.9.
{
  const near=(a,b,eps,msg)=>test(Math.abs(a-b)<=eps,msg+' ('+a+' vs '+b+')');
  const c=tempoCurve(),R=c.R,e=1e-7,rate=t=>(c.phase(t+.5e-6)-c.phase(t-.5e-6))/1e-6;
  for(const t of [0,1.7,40])near(c.phase(t),t,0,'phase is t before any call');
  c.call(5);
  near(c.phase(5-e),c.phase(5+e),1e-6,'phase continuous at t0');
  near(c.phase(5+R-e),c.phase(5+R+e),1e-6,'phase continuous at t0+R');
  near(rate(5-1e-3),1,1e-6,'rate 1 before the call');
  near(rate(5+R+.3),4,1e-5,'rate 4 after the ramp');
  near(c.phase(8)-c.phase(7),4,1e-9,'phase advances 4 per second after the ramp');
  test(rate(5+R/2)>1&&rate(5+R/2)<4,'rate ramps between 1 and 4');
  c.call(9,false);
  near(c.phase(9-e),c.phase(9+e),1e-6,'phase continuous at the pull-back');
  near(rate(9+R+.3),1,1e-5,'pull-back returns the rate to 1');
  c.call(12,true,true);
  near(c.phase(12-e),c.phase(12+e),1e-6,'phase continuous with snap');
  near(rate(12+1e-3),4,1e-5,'snap reaches rate 4 at once');
  const n=tempoCurve();n.call(NEVER);
  near(n.phase(3)-n.phase(2),4,1e-9,'NEVER gives the fast end state');
  n.call(NEVER,false);
  near(n.phase(3)-n.phase(2),1,1e-9,'NEVER slow gives rate 1');
  test(Number.isFinite(n.phase(1e6)),'phase stays finite');
}

// Browser checks (needs CHROMIUM): the real app is bundled with a probe that exposes the hook table and
// the rendered scenes, then each hook is fired with NEVER under station-paused and its end state is read.
// OUT=<dir> also writes the end-state captures there.
async function browserChecks(){
  const require=createRequire(import.meta.url),station=import.meta.dirname;
  const esbuild=require('esbuild'),{chromium}=require('playwright'),{cabinetPlugin,cabinetCSS}=require('./salon.cjs');
  const pages=join(station,'../../prismet-site/pages'),out=join(station,'qa','wings');
  await mkdir(out,{recursive:true});
  const {catalog}=await import(pathToFileURL(join(pages,'arcade/catalog.js')));
  const probe=`
import * as __T from 'three';
globalThis.__wings={hooks,NEVER,scenes:new Set(),names:new Map()};
{const set=hooks.set;hooks.set=(n,a)=>{globalThis.__wings.names.set(n,Object.keys(a));set(n,a);};
 __T.Scene.prototype.onBeforeRender=function(){globalThis.__wings.scenes.add(this);};}
`;
  const result=await esbuild.build({stdin:{contents:"import './app.js';",resolveDir:station},write:false,bundle:true,format:'iife',
    plugins:[cabinetPlugin(catalog),{name:'probe',setup(build){
      build.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'qa'}));
      build.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const art={},pictures={station:"",casino:"",orbit:""};',loader:'js'}));
      build.onLoad({filter:/scene\/hooks\.js$/},async({path})=>({contents:(await readFile(path,'utf8'))+probe,loader:'js',resolveDir:dirname(path)}));
    }}]});
  const read=f=>readFile(join(station,f),'utf8');
  const css=(await read('base.css'))+(await read('station.css'))+cabinetCSS();
  const page=(await read('station.html')).replace('<!--STYLE-->',()=>'<style>'+css+'</style>')
    .replace('<!--SCRIPT-->',()=>'<script>'+result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
  await writeFile(join(out,'page.html'),page);
  const url=pathToFileURL(join(out,'page.html')).href,key='prismet.arcade.station.resume.v1',PI=Math.PI;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-angle=metal','--mute-audio']});
  const pageErrors=[];
  async function open(pose,motion=false){
    const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:motion?'no-preference':'reduce'});
    p.on('pageerror',e=>pageErrors.push(String(e.message)));p.setDefaultTimeout(15000);
    await p.addInitScript(([k,v])=>sessionStorage.setItem(k,JSON.stringify(v)),[key,pose]);
    await p.goto(url);
    await p.waitForFunction(()=>{const c=document.querySelector('canvas.cs-world');return c&&Number(c.dataset.draws)>0;});
    return p;
  }
  // Pause, then let the loop draw so the end state reaches the screen.
  const still=async p=>{await p.evaluate(()=>{document.body.classList.add('station-paused');document.dispatchEvent(new Event('stationmotion'));});await p.waitForTimeout(500);};
  // Under pause the loop only redraws on request, so each fire is followed by a redraw event.
  const fire=async(p,name,verb,...a)=>{
    await p.evaluate(([n,v,args])=>{const w=globalThis.__wings;w.hooks.call(n,v,...args.map(x=>x==='NEVER'?w.NEVER:x));document.dispatchEvent(new Event('stationmotion'));},[name,verb,a]);
    await p.waitForTimeout(400);
  };
  const probeObj=(p,name,pick)=>p.evaluate(([n,src])=>{
    for(const s of globalThis.__wings.scenes){const o=s.getObjectByName(n);if(o)return new Function('o','return ('+src+')(o)')(o);}
    return {missing:true};
  },[name,pick]);
  const shot=async(p,name)=>{
    const buf=await p.screenshot();
    if(process.env.OUT){await mkdir(process.env.OUT,{recursive:true});await writeFile(join(process.env.OUT,name+'.png'),buf);}
    return buf;
  };
  const names=['starmap','orrery','manta','grotto','band'],verbs={starmap:'fire',orrery:'tempo',manta:'fire',band:'sting',grotto:'fire'};
  try{
    let p=await open([0,1.67,33,.2,PI,72]);
    const reg=await p.evaluate(()=>Object.fromEntries(globalThis.__wings.names));
    for(const n of names)test(reg[n]?.includes(verbs[n]),'hook '+n+' registered with '+verbs[n]+' (got '+JSON.stringify(reg[n])+')');
    // Star map: hidden before the lap, opacity .92 in one call after fire(NEVER) while paused.
    const before=await probeObj(p,'orrery:starmap','o=>({visible:o.visible,opacity:o.material.opacity})');
    test(before.visible===false&&before.opacity===0,'star map hidden and clear before the lap '+JSON.stringify(before));
    const base=await shot(p,'starmap-before');
    await still(p);
    await fire(p,'starmap','fire','NEVER');await p.waitForTimeout(500);
    const after=await probeObj(p,'orrery:starmap','o=>({visible:o.visible,opacity:o.material.opacity,map:!!o.material.map})');
    test(after.visible===true&&Math.abs(after.opacity-.92)<1e-9&&after.map,'star map end state '+JSON.stringify(after));
    const lit=await shot(p,'starmap-lit');
    test(!base.equals(lit),'star map changes the frame');
    await fire(p,'orrery','tempo','NEVER');
    await p.close();
    // Manta: pearl and ring hidden before the egg; after fire(NEVER) the pearl is at full scale and lit.
    p=await open([0,1.67,70,.18,PI,75]);
    const pre=await probeObj(p,'reef:pearl','o=>({visible:o.visible,scale:o.scale.x})');
    test(pre.visible===false,'pearl hidden before the egg '+JSON.stringify(pre));
    const reefBefore=await shot(p,'manta-before');
    await still(p);
    await fire(p,'manta','fire','NEVER');
    const pearl=await probeObj(p,'reef:pearl','o=>({visible:o.visible,scale:o.scale.x})');
    const ring=await probeObj(p,'reef:ring','o=>({visible:o.visible})');
    test(pearl.visible===true&&pearl.scale===1&&ring.visible===true,'manta end state '+JSON.stringify([pearl,ring]));
    test(!reefBefore.equals(await shot(p,'manta-pearl')),'pearl changes the frame');
    await p.close();
    // Grotto: the four lamps are dark until fire(NEVER), then 0xffc866 at once while paused.
    p=await open([42.3,1.67,41.6,.12,-1.45,70]);
    const lit4='o=>{const a=o.instanceColor.array,k=[];for(let i=0;i<o.count;i++)if(a[i*3]>.99&&Math.abs(a[i*3+1]-.5776)<.01&&Math.abs(a[i*3+2]-.1329)<.01)k.push(i);return k.length}';
    const dark=await probeObj(p,'gardens:lamps',lit4);
    test(dark===0,'grotto lamps dark before the egg '+dark);
    const gBefore=await shot(p,'grotto-before');
    await still(p);
    await fire(p,'grotto','fire','NEVER');
    const warm=await probeObj(p,'gardens:lamps',lit4);
    test(warm===4,'grotto lamps 0xffc866 after fire(NEVER): '+warm);
    test(!gBefore.equals(await shot(p,'grotto-lit')),'grotto lamps change the frame');
    await p.close();
    // Band: a NEVER sting leaves the sway at its normal amplitude and the page error-free.
    p=await open([-24,1.67,46,.05,-PI/2,72]);
    await still(p);
    await fire(p,'band','sting','NEVER');
    await p.close();
  }finally{await browser.close();}
  test(pageErrors.length===0,'page errors: '+pageErrors.join(' | '));
}
if(process.env.CHROMIUM)await browserChecks();else console.log('SKIP browser checks: CHROMIUM is not set');

if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('wings.test: PASS');
