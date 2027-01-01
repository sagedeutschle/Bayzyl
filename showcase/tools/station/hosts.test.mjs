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
    import * as S from './scene/surface.js';
    import {street} from './scene/street.js';
    import {cast,greeter} from './scene/hosts.js';
    import {species as idles} from './scene/host-species.js';
    import {spike} from './scene/host-parts.js';
    import {addresses,lane} from './scene/street-map.js';
    import {pedestrianDeck} from './scene/mezzanine.js';
    import {bays} from './directory.js';
    // Half-extents (x,z) of each host's meshes in the shipped baseline; the body kit may not grow them by more than 8%.
    const footprint={street:[0.732,0.467],atrium:[0.754,0.59],projects:[0.67,0.501],products:[0.604,0.503],marketing:[0.587,0.448],money:[0.712,0.539],agents:[0.74,0.492],machines:[0.651,0.506],orrery:[0.802,0.454],gardens:[0.755,0.506],club:[0.637,0.554],reef:[0.665,0.507],skybridge:[0.715,0.547],disc:[0.562,0.486],isles:[0.538,0.497],glyph:[0.551,0.494],weave:[0.697,0.481],shift:[0.564,0.483],cube:[0.673,0.529],deck:[0.57,0.511],suit:[0.814,0.615],coil:[0.672,0.53],spark:[0.768,0.425],sum:[0.686,0.493]};
    // Integration watch: the shared host material must follow the floor's env across a context loss, never keeping a disposed envMap.
    window.checkContextLoss=()=>{
      const issues=[],check=(ok,msg)=>{if(!ok)issues.push(msg)};
      const scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x8245b8,2));
      const camera=new T.PerspectiveCamera(30,1,.1,50);camera.position.set(0,1,6);camera.lookAt(0,1,0);
      const open=()=>{const gl=new T.WebGLRenderer({antialias:false});gl.setSize(96,96);gl.toneMapping=T.NeutralToneMapping;S.attach(gl);return gl};
      const hostMesh=g=>{let m=null;g.root.traverse(o=>{if(!m&&o.isMesh&&o.name==='head')m=o});return m};
      const first=open();
      check(S.hasEnv(),'the renderer built no PMREM env, so the watch cannot run');
      const one=greeter('street','#ffffff');scene.add(one.root);first.render(scene,camera);
      const envA=hostMesh(one).material.envMap;
      check(!!envA,'host material took no env from S.family');
      // The floor's handler: preventDefault, release, dispose. The next floor attaches to a new renderer.
      first.domElement.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
      S.release(first);first.dispose();scene.remove(one.root);
      first.domElement.dispatchEvent(new Event('webglcontextrestored'));
      const second=open();
      check(S.hasEnv(),'the second renderer built no PMREM env');
      const two=greeter('sum','#ffffff');scene.add(two.root);second.render(scene,camera);
      const mat=hostMesh(two).material,envB=mat.envMap;
      check(!!envB&&envB!==envA,'host material still references the released env');
      check(mat===hostMesh(one).material,'the host material is no longer shared');
      // After a release with no new attach, a built host must drop the env rather than keep a dead one.
      S.release(second);second.dispose();
      const bare=greeter('cube','#ffffff');
      check(hostMesh(bare).material.envMap===null,'host material kept an env after S.release');
      return issues;
    };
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
      const names=[],issues=[],perHost={};let triangles=0,lodHosts=0;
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
        // H8: far hosts draw fewer head indices; near hosts draw them all again.
        draw(x,z+11,y+1.67,.3);
        if(face.geometry.drawRange.count<face.geometry.index.count)lodHosts++;
        draw(x,z+3.1,y+1.67,.3);
        check(face.geometry.drawRange.count>=face.geometry.index.count,name+' lod restore');
        // H9: a soft contact shadow, indexed, sized to the footprint.
        const shadow=host.getObjectByName('shadow');
        check(!!shadow&&!!shadow.geometry.index&&shadow.scale.x>=.45&&shadow.scale.x<=.95,name+' shadow');
        // H10: at t=0 every spike is zero, so the joints sit on their sinusoid-only values.
        draw(x,z+3.1,y+1.67,0);
        {
          const phase=Array.from(name).reduce((sum,ch)=>sum+ch.charCodeAt(0),0),beat=phase;
          const o={eLx:0,eLz:0,eRx:0,eRz:0,aLx:0,aLz:0,tx:0,ty:0,tz:0,hx:0,hy:0,pz:0,bz:0};
          idles[id]?.idle?.({t:0,beat,phase,yaw:face.rotation.y,hello:0,wag:Math.sin(beat*3.1+.7),swish:Math.sin(beat*2.05),sp:()=>0},o);
          for(const [part,keys] of [['earL',['eLx','eLz']],['earR',['eRx','eRz']],['armL',['aLx','aLz']]]){
            const j=host.getObjectByName(part);
            if(!j||!j.isMesh)continue;
            check(Math.abs(j.rotation.x-o[keys[0]])<.03&&Math.abs(j.rotation.z-o[keys[1]])<.03,name+' '+part+' rest pose');
          }
          for(const t of [60]){
            draw(x,z+3.1,y+1.67,t);
            for(const part of ['earL','earR','armL','tail']){
              const j=host.getObjectByName(part);
              if(!j||!j.isMesh)continue;
              for(const a of [j.rotation.x,j.rotation.y,j.rotation.z])check(Number.isFinite(a)&&Math.abs(a)<=(part==='tail'?.9:.6),name+' '+part+' range at t=60');
            }
          }
        }
        let mine=0;
        host.traverse(o=>{
          if(!o.isMesh)return;
          const g=o.geometry;
          for(const k of ['position','normal','color']){
            if(g.attributes[k])check(g.attributes[k].array.every(Number.isFinite),name+' '+k);
          }
          if(g.attributes.finish)check(g.attributes.finish.itemSize===2,name+' finish');
          const n=(g.index?.count||0)/3;triangles+=n;mine+=n;
          check(!!g.index,name+' non-indexed '+o.name);
        });
        perHost[name]=mine;
        check(!!host.getObjectByName('blink'),name+' blink');
        // H7: the root's x/z footprint stays inside the clear() disc, or inside baseline + 8% for hosts whose baseline already was wider.
        {
          const rest=greeter(id,'#ffffff').root;
          rest.updateMatrixWorld(true);
          const box=new T.Box3(),part=new T.Box3();
          rest.traverse(o=>{
            if(!o.isMesh||o.name==='shadow')return;
            o.geometry.computeBoundingBox();
            box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
          });
          const hx=(box.max.x-box.min.x)/2,hz=(box.max.z-box.min.z)/2,sc=host.scale.x,lim=.5+.26/sc,[bx,bz]=footprint[id];
          check(hx<=Math.max(lim,bx*1.08)+.01&&hz<=Math.max(lim,bz*1.08)+.01,name+' footprint '+hx.toFixed(3)+' '+hz.toFixed(3));
        }
        draw(x,z+25,y+1.67,1.3);
        check(!host.visible,name+' distance culling');
        names.push(name);
      }
      // Determinism (H6): two builds of the same host hash to the same positions and colours.
      const hash=g=>{
        let h=2166136261;
        for(const k of ['position','color']){
          const a=g.attributes[k].array,u=new Uint32Array(a.buffer,a.byteOffset,a.length);
          for(let i=0;i<u.length;i++)h=Math.imul(h^u[i],16777619)>>>0;
        }
        return h;
      };
      const sig=id=>{
        let h=0;
        greeter(id,'#ffffff').root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.color)h=(Math.imul(h,31)+hash(o.geometry))>>>0});
        return h;
      };
      for(const id of ['street','sum'])check(sig(id)===sig(id),id+' build is not deterministic');
      for(const P of [4.6,5.2,7,9.1,11,17])for(const w of [.04,.1,.38])for(let seed=0;seed<40;seed++)
        check(spike(0,P,w,seed)===0,'spike is not zero at t=0');
      check(lodHosts>=20,'only '+lodHosts+' hosts drop fur indices when far');
      return {issues,names,triangles,perHost,lodHosts};
    };`,resolveDir:import.meta.dirname},
  nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),platform:'browser',
  write:false,bundle:true,plugins:[{name:'local-art',setup(b){
    b.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const art={};'}));
  }}]
});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
try{
  const page=await browser.newPage({offline:true}),glNoise=[];
  page.on('console',m=>{if(m.type()==='error'||/WebGL|THREE\./.test(m.text()))glNoise.push(m.type()+': '+m.text().slice(0,200))});
  page.on('pageerror',e=>glNoise.push('pageerror: '+e.message));
  await page.addScriptTag({content:outputFiles[0].text});
  const {names,issues,triangles,perHost,lodHosts}=await page.evaluate(()=>window.checkCast());
  const loss=await page.evaluate(()=>window.checkContextLoss());
  assert.deepEqual(loss,[]);
  assert.deepEqual(glNoise.filter(l=>!/Too many active WebGL contexts|WebGLRenderer: Context (Lost|Restored)/.test(l)),[],'console errors during the context-loss case');
  assert.deepEqual(issues,[]);
  assert.equal(new Set(names).size,24);
  for(const name of ['Reynard','Mookie'])assert.ok(names.includes(name));
  console.table(Object.entries(perHost).sort((a,b)=>b[1]-a[1]));
  assert.ok(triangles<=982148,'host total '+triangles);
  for(const [n,c] of Object.entries(perHost))assert.ok(c<=60000,n+' '+c);
  console.log('PASS',names.length,'distinct hosts, motion, collision, geometry, labels, culling;',triangles,'triangles across both decks;',lodHosts,'of 24 hosts drop fur indices when far');
}finally{await browser.close()}
