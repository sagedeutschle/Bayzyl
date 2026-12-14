// Exercise the real street layout, including shop furniture and both decks,
// without replacing the player's save or depending on a running site.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const {build}=require('esbuild');
const {outputFiles}=await build({
  stdin:{contents:`
    import * as T from 'three';
    import {street} from './scene/street.js';
    import {cast} from './scene/hosts.js';
    import {addresses,lane} from './scene/street-map.js';
    import {pedestrianDeck} from './scene/mezzanine.js';
    import {bays} from './directory.js';
    window.checkCast=()=>{
      const parent=new T.Group(),camera=new T.PerspectiveCamera(70,1.45,.04,480);
      const deck=pedestrianDeck(),city=street(parent,bays,[],[],deck);
      const key=(id)=>parent.getObjectByName('host-'+id);
      const draw=(x,z,y=1.67,t=0)=>{
        camera.position.set(x,y,z);camera.updateMatrixWorld();city.draw(t,camera);
      };
      // Sweep the venue from the doorways, then take the east car upstairs.
      for(const p of addresses(bays))draw(p.x,p.z+5);
      for(const [x,z] of [[0,-30],[0,18],[0,42],[0,71],[-22,53],[22,53]])draw(x,z);
      const names=[],issues=[];let triangles=0;
      const check=(ok,msg)=>{if(!ok)issues.push(msg)};
      for(const [id,[name,species]] of Object.entries(cast).sort(([a],[b])=>Number(a==='skybridge')-Number(b==='skybridge'))){
        if(id==='skybridge'){
          const p=[39,1.67,lane-16];deck.ride(p,0);deck.update(3000,p,false);
          draw(-8,lane-12,p[1]);
        }
        const host=key(id);
        check(!!host,id+' never appeared');if(!host)continue;
        check(host.userData.name===name&&host.userData.species===species,id+' identity');
        const {x,y,z}=host.position;
        check(!city.canStep(x,z),name+' missing collision');
        draw(x,z+3.1,y+1.67,.3);
        const face=host.getObjectByName('head'),r=face.rotation.x;
        check(host.visible&&host.getObjectByName('nameplate')?.visible,name+' near label');
        draw(x,z+3.1,y+1.67,.91);
        check(face.rotation.x!==r,name+' motion');
        host.traverse(o=>{
          if(!o.isMesh)return;
          const g=o.geometry;
          for(const k of ['position','normal']){
            if(g.attributes[k])check(g.attributes[k].array.every(Number.isFinite),name+' '+k);
          }
          triangles+=(g.index?.count||0)/3;
        });
        draw(x,z+25,y+1.67,1.3);
        check(!host.visible,name+' distance culling');
        names.push(name);
      }
      return {issues,names,triangles};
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
  await page.addScriptTag({content:outputFiles[0].text});
  const {names,issues,triangles}=await page.evaluate(()=>window.checkCast());
  assert.deepEqual(issues,[]);
  assert.equal(new Set(names).size,24);
  for(const name of ['Reynard','Mookie'])assert.ok(names.includes(name));
  console.log('PASS',names.length,'distinct hosts, motion, collision, geometry, labels, culling;',triangles,'triangles across both decks');
}finally{await browser.close()}
