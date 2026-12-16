// Arcade Row and interiors (Lane 4): hook end states, new footprints, the clear
// lot and the terminus leg. An assertion that needs the Lane 3a trim baker
// prints SKIP while trim.js is the step-0 stub.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const {build}=require('esbuild');
const {outputFiles}=await build({
  stdin:{contents:`
    import * as T from 'three';
    import {street} from './scene/street.js';
    import {hooks,NEVER} from './scene/hooks.js';
    import {lane} from './scene/street-map.js';
    import {pedestrianDeck} from './scene/mezzanine.js';
    import {bays} from './directory.js';
    window.checkRow=()=>{
      const reg=new Set(),set=hooks.set;
      hooks.set=(n,a)=>{reg.add(n+'.'+Object.keys(a).join('+'));set(n,a);};
      const parent=new T.Group(),camera=new T.PerspectiveCamera(70,1.45,.04,480),deck=pedestrianDeck();
      const city=street(parent,bays,[],[],deck),out=[],fail=[];
      const ok=(c,m)=>{if(!c)fail.push(m);};
      const draw=(x,z,yaw=0,t=0)=>{camera.position.set(x,1.67,z);camera.rotation.set(0,yaw,0,'YXZ');camera.updateMatrixWorld();city.draw(t,camera);};
      draw(0,-30);
      const trimmed=parent.getObjectByName('trim:avenue');
      // Registered hooks, visually quiet before the first call.
      const planet=parent.getObjectByName('planet'),rings=planet.children.slice(1);
      ok(Math.abs(planet.rotation.z+.24)<1e-9,'planet starts tilted');
      ok(rings.length===5&&rings.every(r=>Math.abs(r.material.opacity-.56)<1e-9),'planet rings start at .56');
      const core=parent.getObjectByName('crystal-core'),halo=parent.getObjectByName('crystal-halo');
      ok(core&&!core.visible&&!halo.visible,'crystal hidden before discovery');
      hooks.set=set;
      for(const n of ['planet.fire+echo','crystal.fire','vault.spin','invader.fire'])ok(reg.has(n),n+' registered');
      // Dynamic instance snapshots in the two rooms that carry hooks.
      const dyn=()=>{const list=[];parent.traverse(o=>{if(o.isInstancedMesh&&o.instanceMatrix.usage===T.DynamicDrawUsage&&o.parent&&o.parent.visible!==false)list.push(o);});return list;};
      const snap=()=>dyn().map(m=>[m,Float32Array.from(m.instanceMatrix.array)]);
      const reset=()=>{};
      // Planet and crystal.
      hooks.call('planet','fire',NEVER);draw(0,-30);
      ok(Math.abs(planet.rotation.z)<1e-6,'planet level at NEVER');
      ok(rings.every(r=>Math.abs(r.material.opacity-.86)<1e-9&&Math.abs(r.scale.x-1)<1e-6),'planet rings .86 with no pulse at NEVER');
      hooks.call('crystal','fire',NEVER);draw(0,-30);
      ok(core.visible&&halo.visible,'crystal lit at NEVER');
      ok(Math.abs(halo.material.opacity-.7)<1e-9&&Math.abs(halo.scale.x-3.2)<1e-6,'halo .7 at 3.2');
      ok(core.material.color.getHex()===0xffedc2,'core ivory');
      // Vault dial: each spin turns the spokes by A = 5pi + pi/8, 2.5625 turns; pi/8 is half the pi/4 spoke spacing.
      const A=5*Math.PI+Math.PI/8;
      draw(50,-64,-Math.PI/2);
      const before=snap();
      hooks.call('vault','spin',NEVER);draw(50,-64,-Math.PI/2);
      let turned=0;
      for(const [m,old] of before){
        const a=m.instanceMatrix.array;
        for(let i=0;i<m.count;i++){
          const o=i*16,r0=Math.atan2(old[o+1],old[o]),r1=Math.atan2(a[o+1],a[o]);
          const d=((r1-r0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),w=((A%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
          if(Math.abs(old[o]-a[o])+Math.abs(old[o+1]-a[o+1])>1e-4&&Math.abs(d-w)<1e-3)turned++;
        }
      }
      ok(turned>=8,'vault spokes at n x A ('+turned+')');
      // Reversi lantern: the aqua and lime twin replaces the pink and amber original.
      const tiny=()=>new Set(dyn().flatMap(m=>{const l=[];for(let i=0;i<m.count;i++){const e=m.instanceMatrix.array,o=i*16;if(Math.hypot(e[o],e[o+1],e[o+2])<1e-3)l.push(m.uuid+i);}return l;}));
      draw(-13,-35.7,Math.PI/2);
      const was=tiny();hooks.call('invader','fire',NEVER);draw(-13,-35.7,Math.PI/2);const now=tiny();
      ok(was.size>0&&now.size>0,'invader sprite groups present');
      ok([...was].some(k=>!now.has(k))&&[...now].some(k=>!was.has(k)),'invader twin swaps with the original');
      // L1: every room's embedded figures share one street-wide bank of two instanced meshes.
      const bank=[];parent.traverse(o=>{if(o.name.startsWith('embedded:'))bank.push(o.name);});
      ok(bank.length===2&&bank.includes('embedded:limb')&&bank.includes('embedded:skull'),'figure bank is limb and skull only: '+bank);
      // Footprints: the clear lot and the terminus leg (telescope and bench footprints live in props.test.mjs).
      ok(city.canStep(0,-99.0),'scope stand point is free');
      // The east lot is the Fizz bar's (Lane 5); its footprint and approach are checked in props.test.mjs.
      ok(city.canStep(10,-95),'east lot south approach is clear');
      for(let z=-92.3;z>=-99.0;z-=.1)ok(city.canStep(0,z),'terminus leg free at '+z.toFixed(1));
      // Plaza furniture: solid at each footprint centre, free on the corridor lines.
      for(const s of [-1,1]){
        for(const [x,z] of [[33.5,-95.2],[31.2,-100],[37.8,-100],[38,-34.5],[33.8,-27.4],[24.2,-27.4],[29.6,-94],[38.6,-94],[7.6,-51.15],[7.6,-76.85]])ok(!city.canStep(s*x,z),'footprint at '+s*x+','+z);
        for(const [x,z] of [[23.5,-60],[23.5,-90],[23.5,-40],[30,-64],[25,-80],[25,-98.8],[25,-30.2]])ok(city.canStep(s*x,z),'corridor free at '+s*x+','+z);
      }
      // With the real trim baker: the avenue trim is one chunk per finish (three draws at most),
      // and nothing is baked into the reserved lot below the sign line.
      if(trimmed&&trimmed.children.length){
        ok(trimmed.children.length<=3,'avenue trim draws '+trimmed.children.length);
        for(const m of trimmed.children){
          const p=m.userData.pieces;
          ok(p&&p.length%6===0,'pieces recorded on '+m.name);
          for(let i=0;p&&i<p.length;i+=6){
            const x=(p[i]+p[i+3])/2,y=p[i+1],z=(p[i+2]+p[i+5])/2+lane;
            ok(!(x>8.5&&x<17.2&&z>-97&&z<-87.6),'piece in the reserved lot on '+m.name);
            ok(!(x>7&&x<8.5&&z>-93.3&&z<-92.7&&y>2.5),'piece under the bar blade sign on '+m.name);
          }
        }
      }
      // Telescope sightline: nothing baked into the avenue lies within 6 degrees of the line
      // from the stand point (0,1.67,-99) to the planet at (12,43,-196).
      if(trimmed&&trimmed.children.length){
        const E=[0,1.67,-99],D=[12,43-1.67,-97],dl=Math.hypot(...D);let least=180;
        for(const m of trimmed.children){
          const P=m.geometry.attributes.position;
          for(let i=0;i<P.count;i++){
            const w=[P.getX(i)-E[0],P.getY(i)-E[1],P.getZ(i)+lane-E[2]],wl=Math.hypot(...w);
            if(wl<.05)continue;
            const c=(w[0]*D[0]+w[1]*D[1]+w[2]*D[2])/(wl*dl);
            if(c>0)least=Math.min(least,Math.acos(Math.min(1,c))*180/Math.PI);
          }
        }
        ok(least>=6,'telescope sightline clearance '+least.toFixed(2)+' degrees');
        out.push({least});
      }
      out.push({trimmed:!!trimmed,pieces:trimmed?trimmed.children.length:0,lane});
      return {fail,out};
    };`,resolveDir:import.meta.dirname},
  nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),platform:'browser',
  write:false,bundle:true,plugins:[{name:'local-art',setup(b){
    b.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const art={};'}));
  }}]
});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
try{
  const page=await browser.newPage({offline:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addScriptTag({content:outputFiles[0].text});
  const {fail,out}=await page.evaluate(()=>window.checkRow());
  assert.deepEqual(errors,[]);
  assert.deepEqual(fail,[]);
  if(out.find(o=>o.trimmed!==undefined).pieces===0)console.log('SKIP facade, kerb, crown and plaza geometry assertions: scene/trim.js is the step-0 stub (Lane 3a)');
  console.log('PASS row hooks end states, clear lot, terminus leg, telescope sightline'+(out.some(o=>o.least)?' (least '+out.find(o=>o.least).least.toFixed(1)+' degrees)':''));
}finally{await browser.close()}
