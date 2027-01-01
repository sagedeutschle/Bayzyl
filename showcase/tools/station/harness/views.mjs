// Named in-world viewpoints at 1280x800, headless GPU (ANGLE/Metal), ground deck only (resume poses need eye height 1.67).
//   CHROMIUM=... node harness/views.mjs                       # every viewpoint -> qa/views/<name>.jpg from ./PrismetStation.html
//   CHROMIUM=... node harness/views.mjs street,atrium,suit-inside
//   ARC_BASE=http://127.0.0.1:PORT/arcade node harness/views.mjs ...   # web build via harness/local.mjs --serve
//   MOTION=1 allows animation (default reducedMotion=reduce, as the earlier lane). EXTRA='name=x,z,yaw,pitch[,fov]' adds a pose.
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import {addresses,globalXZ,entry} from '../scene/street-map.js';
process.chdir(import.meta.dirname+'/..');mkdirSync('qa/views',{recursive:true});
const PI=Math.PI,key='prismet.arcade.station.resume.v1';
const poses={street:[...entry],atrium:[0,1.67,18,-.095,0,72],orrery:[0,1.67,33,-.16,PI,72],reef:[0,1.67,63,-.08,PI,75],
  gardens:[18.1,1.67,46,-.07,-PI/2,72],club:[-18.1,1.67,46,-.10,PI/2,72],
  plaza:[0,1.67,-12,-.05,0,72],lane:[0,1.67,-64,-.05,0,72]};
const ids=['disc','isles','glyph','weave','shift','cube','deck','suit','coil','spark','sum'];
for(const b of addresses([...ids.map(id=>({id,accent:0}))])){
  const [x,z]=globalXZ(b,0,b.shop?3.8:5.2),[ix,iz]=globalXZ(b,0,-b.depth*.4);
  poses[b.id+'-door']=[x,1.67,z,-.074,b.yaw,72];
  poses[b.id+'-inside']=[ix,1.67,iz,-.06,b.yaw,72];
}
for(const e of (process.env.EXTRA||'').split(';').filter(Boolean)){const [n,v]=e.split('=');const [x,z,yaw,pitch,fov=72]=v.split(',').map(Number);poses[n]=[x,1.67,z,pitch,yaw,fov]}
const want=(process.argv[2]||'').split(',').filter(Boolean),names=want.length?want:Object.keys(poses);
const base=process.env.ARC_BASE||pathToFileURL(process.cwd()+'/PrismetStation.html').href;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-angle=metal','--mute-audio']});
const errors=[];
try{
  for(const name of names){
    if(!poses[name]){console.log('unknown viewpoint',name);continue}
    const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:process.env.MOTION?'no-preference':'reduce'});
    p.on('pageerror',e=>errors.push(name+': '+e.message));p.setDefaultTimeout(12000);
    await p.addInitScript(([k,pose])=>sessionStorage.setItem(k,JSON.stringify(pose)),[key,poses[name]]);
    await p.goto(base);
    await p.waitForFunction(()=>{const c=document.querySelector('canvas.cs-world');return c&&Number(c.dataset.draws)>0});
    await p.waitForTimeout(900);
    const hud=await p.evaluate(()=>({view:document.querySelector('canvas.cs-world').dataset.view,draws:document.querySelector('canvas.cs-world').dataset.draws,faces:document.querySelector('canvas.cs-world').dataset.faces}));
    await p.screenshot({path:'qa/views/'+name+'.jpg',type:'jpeg',quality:90});
    console.log(name,JSON.stringify(hud));
    await p.close();
  }
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1}
}finally{await browser.close()}
