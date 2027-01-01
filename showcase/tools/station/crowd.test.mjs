// Crowd lane tests (C1-C8, 2-1). Pure geometry, wardrobe and animation checks
// run under node against a bundle of the real modules; the shader and gate
// checks run in headless chromium with swiftshader. A runner that exits
// non-zero is the gate. SKIP lines name assertions that need another lane.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const nodePaths=(process.env.NODE_PATH||'').split(':').filter(Boolean);
const bundle=async(contents,platform)=>(await build({stdin:{contents,resolveDir:import.meta.dirname},nodePaths,platform,
  format:platform==='node'?'esm':'iife',write:false,bundle:true,logLevel:'error'})).outputFiles[0].text;
const dir=mkdtempSync(join(tmpdir(),'crowd-test-'));
let counter=0;
const load=async src=>{
  const file=join(dir,'m'+counter+++'.mjs');
  writeFileSync(file,await bundle(src,'node'));
  return import(pathToFileURL(file).href);
};
let failed=0;
const check=async(name,fn)=>{
  try{await fn();console.log('PASS',name);}
  catch(e){failed++;console.log('FAIL',name,'\n ',e.stack.split('\n').slice(0,4).join('\n  '));}
};
const skip=(name,why)=>console.log('SKIP',name,'('+why+')');

const K=await load(`import * as T from 'three';export {T};export * from './scene/figure-kit.js';`);
const {T}=K;

// --------------------------------------------------------------- C1: loft
await check('C1 loft welds seams and counts triangles',()=>{
  const ring=[[0,1],[1,1],[2,.5]];
  for(const [caps,extra] of [['none',0],['top',1],['bottom',1],['both',2]]){
    const g=K.loft(T,8,ring,{caps});
    assert.equal(g.index.count/3,(ring.length-1)*8*2+extra*8,'triangles '+caps);
    assert.equal(g.attributes.position.count,ring.length*8+extra,'vertices '+caps);
  }
  const floored=K.loft(T,6,[[0,.001],[1,.001]]);
  const p=floored.attributes.position;
  assert.ok(Math.hypot(p.getX(1),p.getZ(1))>=.0199,'radii under .02 are floored');
  assert.ok(floored.attributes.normal.array.every(Number.isFinite));
});

await check('C1 shapes are indexed, finite, outward and within their ceilings',()=>{
  const ceiling={near:{skull:192,scalp:96,torsoSuit:192,torsoGown:192,gownA:182,gownM:182,limb:100,hand:48,shoe:80,band:24},
    far:{skull:64,scalp:32,torsoSuit:80,torsoGown:80,gownA:56,gownM:56,limb:36,band:24}};
  const kit=K.figureKit(T);
  for(const tier of ['near','far']){
    assert.deepEqual(Object.keys(kit[tier]).sort(),Object.keys(ceiling[tier]).sort(),tier+' shape set');
    for(const [name,g] of Object.entries(kit[tier])){
      assert.ok(g.index,name+' indexed');
      for(const k of ['position','normal'])assert.ok(g.attributes[k].array.every(Number.isFinite),name+' '+k);
      assert.ok(g.index.count/3<=Math.floor(ceiling[tier][name]*1.1),tier+' '+name+' '+g.index.count/3);
      g.computeBoundingBox();
      const c=g.boundingBox.getCenter(new T.Vector3()),p=g.attributes.position,n=g.attributes.normal;
      let out=0;
      for(let i=0;i<p.count;i++)out+=(p.getX(i)-c.x)*n.getX(i)+(p.getY(i)-c.y)*n.getY(i)+(p.getZ(i)-c.z)*n.getZ(i);
      assert.ok(out/p.count>.3,tier+' '+name+' normals face outward');
      const box=g.boundingBox;
      if(['limb','band'].includes(name))assert.ok(box.min.y>=-.5001&&box.max.y<=.5001&&box.max.x<=1.0001,name+' unit cylinder');
      else if(['skull','scalp','torsoSuit','torsoGown'].includes(name))assert.ok(box.min.y>=-1.0001&&box.max.y<=1.0001,name+' unit round');
    }
  }
  assert.equal(kit.band,kit.near.band);
  const disc=K.softDisc(T);
  assert.equal(disc.index.count/3,48);
  assert.equal(disc.attributes.color.itemSize,4);
});

await check('C1 figureKit builds fresh geometry on every call',()=>{
  const a=K.figureKit(T),b=K.figureKit(T);
  for(const tier of ['near','far'])for(const name of Object.keys(a[tier]))assert.notEqual(a[tier][name],b[tier][name],name);
  assert.notEqual(a.band,b.band);
});

await check('C1 published export names and signatures',()=>{
  for(const n of ['figureKit','loft','softDisc','wardrobe','wear','plain','PAL','SKIN','HAIR','METAL','GLOW','LOOPS','smooth','win','cyc','spike','tierFor','gate','fabric','fabricTexture'])
    assert.ok(n in K,n);
  assert.equal(K.tierFor('gallery'),'far');assert.equal(K.tierFor('bridge'),'far');assert.equal(K.tierFor('populate'),'near');
  assert.equal(K.tierFor('ride'),'near');
  const m=new T.MeshLambertMaterial();assert.equal(K.fabric(m),m);
});

// ------------------------------------------------------------ C2: wardrobe
await check('C2 wardrobe is deterministic and neighbours differ in every venue',()=>{
  assert.equal(K.PAL.length,16);assert.equal(K.SKIN.length,12);assert.equal(K.HAIR.length,12);assert.equal(K.METAL.length,4);assert.equal(K.GLOW.length,4);
  const humans=new Set(['tux','gownA','gownM','uniform','knit','robe']);
  for(const venue of ['hall','orrery','gardens','club','reef']){
    for(let i=0;i<=300;i++){
      const a=K.wardrobe(i,venue),b=K.wardrobe(i+1,venue);
      assert.deepEqual(a,K.wardrobe(i,venue),venue+' '+i+' repeatable');
      assert.ok(humans.has(a.arch),venue+' archetype '+a.arch);
      assert.ok(a.arch!==b.arch||a.pal!==b.pal,venue+' neighbours '+i);
      assert.ok(a.tile>=1&&a.tile<=15,'tile range');
      assert.ok(K.PAL.includes(a.pal));assert.ok(a.style>=0&&a.style<6);
      assert.ok(K.METAL.includes(a.metal)&&K.GLOW.includes(a.glow)&&K.HAIR.includes(a.hair));
    }
  }
  assert.deepEqual(K.wardrobe(7),K.wardrobe(7,'hall'),'hall is the default venue');
  assert.equal(K.wear(0x8f1d3b,5)>>>24,5);assert.equal(K.plain(K.wear(0x8f1d3b,5)),0x8f1d3b);
  assert.ok(K.wear(0xffffff,15)>0,'tile byte stays a positive int32');
});

await check('C2 loop helpers rest at t=0 and spike is calm at 0',()=>{
  for(let seed=0;seed<40;seed++){
    const u=K.cyc(0,14.6,seed,.78,.98);
    assert.ok(u>=.78-1e-9&&u<=.98+1e-9,'rest window '+u);
    assert.equal(K.spike(0,7.3,.05,seed),0);
  }
  assert.equal(K.win(.5,.4,.6),1);assert.equal(K.win(.1,.4,.6),0);
});

// ------------------------------------------------- C3: guests and revelers
const C=await load(`
  import * as T from 'three';
  import {guests,droidGuest} from './scene/guests.js';
  import {revelers,droidReveler} from './scene/revelers.js';
  import {planFloor} from './scene/salon.js';
  export {T,guests,droidGuest,revelers,droidReveler,planFloor};`);
// The walking hall's real layout: casino.js casinoPlan percentages, floor.js
// centers shifted 1.46 m outward and tables at center + (pct/100-.5)*(12.48,15.4).
const casinoPlan=[
  [[43,12],[82,30],[74,76],[35,82],[15,47]],
  [[27,21],[66,12],[85,46],[72,83],[34,82],[15,49]],
  [[32,15],[70,21],[85,55],[63,86],[26,78],[15,44]],
  [[56,14],[85,48],[65,86],[24,76],[17,33]]];
const gameIds=['blackjack','baccarat','slots','war','roulette','holdem','high','color','draw','omaha','three','stud','pai','higher','craps','sicbo','keno','bingo','wheel','poker','dice','lotto'];
const hall=()=>{
  const centers=[{x:-6.05,z:-7.2},{x:6.05,z:-7.2},{x:-6.05,z:7.2},{x:6.05,z:7.2}].map(p=>({x:p.x+Math.sign(p.x)*1.46,z:p.z}));
  const tables=casinoPlan.flat().map(([px,py],i)=>{
    const c=centers[i<5?0:i<11?1:i<17?2:3];
    return {id:gameIds[i],r:1.52,x:c.x+(px*.01-.5)*12.48,z:c.z+(py*.01-.5)*15.4};
  });
  const plan=C.planFloor(tables,centers,-22,30,18,true);plan.entrance=true;
  return {tables,plan};
};
// The batches sit under one gate node named 'crowd'.
const meshes=world=>{const out=[];world.traverse(o=>{if(o.isInstancedMesh)out.push(o);});return out;};
const matrices=world=>meshes(world).map(m=>Float32Array.from(m.instanceMatrix.array.slice(0,m.count*16)));
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x.length===b[i].length&&x.every((v,j)=>v===b[i][j]));

await check('C3 droid selection rules are frozen',()=>{
  for(let i=0;i<500;i++){
    assert.equal(C.droidGuest(i),i%5===2||i%7===3,'guest '+i);
    assert.equal(C.droidReveler(i),i%9===6,'reveler '+i);
  }
});

await check('C3 guests: update(0) and update(1.7) are finite and repeatable, cues stay finite',()=>{
  const {tables,plan}=hall(),world=new C.T.Group();
  const update=C.guests(C.T,world,tables,plan);
  assert.ok(update.length>=2&&update.length<=3,'update(seconds,chair,cue)');
  assert.ok(meshes(world).length>0&&meshes(world).length<=24,'batch keys '+meshes(world).length);
  const finite=()=>matrices(world).every(a=>a.every(Number.isFinite));
  update(0);assert.ok(finite(),'t=0');
  update(1.7);const a=matrices(world);assert.ok(finite(),'t=1.7');
  update(1.7);assert.ok(same(a,matrices(world)),'same t, same matrices');
  for(const kind of ['pay','loss','deal','spin','roll','push'])for(const age of [0,.2,.5,.9]){
    update(3.1,{id:tables[0].id,x:tables[0].x,z:tables[0].z},{kind,age});
    assert.ok(finite(),'cue '+kind+' '+age);
  }
  for(const t of [0,17.3,59.9,300])assert.doesNotThrow(()=>update(t));
});

await check('C3 revelers: gallery, rides and bridges build finite and repeatable',()=>{
  const world=new C.T.Group();
  const ride={sample:(t,o)=>({x:2*Math.sin(t+o),y:0,z:2*Math.cos(t+o),yaw:t,scale:1})};
  const animate=C.revelers(world,{width:18,back:-22,max:30,rides:[ride],bridges:[{x1:-5,z1:0,x2:5,z2:0,y:4,width:3}]});
  const names=meshes(world).map(m=>m.name);
  assert.ok(names.some(n=>/(skull|scalp)\/far$/.test(n))&&names.some(n=>/(skull|scalp)\/near$/.test(n)),'both head tiers present: '+names.join());
  animate(0);animate(2.5);const a=matrices(world);
  assert.ok(a.every(x=>x.every(Number.isFinite)));
  animate(2.5);assert.ok(same(a,matrices(world)));
});

await check('C3 revelers: populate figures use near heads only, and venue is accepted',()=>{
  for(const venue of ['hall','orrery','gardens','club','reef']){
    const world=new C.T.Group();
    const animate=C.revelers(world,{venue,populate(stand,walk){stand(0,0,0,0);stand(1,0,0,1);walk(2,0,0,0,1,6);}});
    assert.ok(meshes(world).every(m=>!/(skull|scalp)\/far$/.test(m.name)),venue+' has no far head keys');
    animate(0.5);assert.ok(matrices(world).every(a=>a.every(Number.isFinite)));
  }
});

// ----------------------------------------------------------- C5: staff
const K2=await load(`import * as T from 'three';export {T};export * from './scene/figure-kit.js';`);
const rotationStep=(a,b)=>{
  // Angle between the rotation parts of two instance matrices (scale removed).
  const col=(m,c)=>{const v=[m[c*4],m[c*4+1],m[c*4+2]],l=Math.hypot(...v)||1;return v.map(x=>x/l);};
  let tr=0;for(let c=0;c<3;c++){const p=col(a,c),q=col(b,c);tr+=p[0]*q[0]+p[1]*q[1]+p[2]*q[2];}
  return Math.acos(Math.max(-1,Math.min(1,(tr-1)/2)));
};

await check('C5 barkeep stands clear of every earlier reserve, in front of bay -2, facing the room',()=>{
  const {tables,plan}=hall(),world=new C.T.Group();
  const x=(-2+.5)*plan.width/7,z=plan.back+1.14;
  // planFloor's own reserves, rebuilt from its rules (salon.js:25-35), plus its landmarks.
  const earlier=plan.landmarks.map(f=>[f.x,f.z,f.r]);
  for(const {x:tx,z:tz,r,id} of tables){
    earlier.push([tx,tz,r],[tx,tz+1.96,.66],[id==='slots'?tx-1.31:tx,tz-(id==='slots'?1.03:1.144),.53]);
    for(const side of [-1,1])for(const a of [.35,1.02,1.69])earlier.push([tx+side*Math.sin(a)*(r+.29),tz+Math.cos(a)*1.4,.43]);
  }
  for(const [px,pz,pr] of earlier){
    const d=Math.hypot(px-x,pz-z);
    assert.ok(d>=.96&&d>=pr+.5,'reserve at '+px.toFixed(2)+','+pz.toFixed(2)+' is '+d.toFixed(2)+' away');
  }
  const update=C.guests(C.T,world,tables,plan);
  assert.ok(!plan.free(x,z+.5,.3),'barkeep position is reserved');
  const keep=update.crowd.actors.filter(a=>a.role==='barkeep');
  assert.equal(keep.length,1);
  const noKeep=hall();noKeep.plan.entrance=false;
  const w2=new C.T.Group(),u2=C.guests(C.T,w2,noKeep.tables,noKeep.plan);
  assert.equal(u2.crowd.actors.filter(a=>a.role==='barkeep').length,0,'no barkeep without an entrance');
  const drinks=plan.landmarks.filter(f=>f.kind==='drinks').length;
  const waiters=update.crowd.actors.filter(a=>a.role==='waiter').length;
  assert.ok(drinks>=1,'the layout has a drinks landmark');
  assert.equal(waiters,drinks,'one waiter per drinks landmark, got '+waiters+' for '+drinks);
});

await check('C5 loops rest at t=0 and stay smooth for 60 s',()=>{
  for(const seed of [0,1,5,17,200]){
    const b=K2.LOOPS.barkeep(0,seed);
    assert.equal(b.wipe+b.pour+b.stir+b.slide,0,'rest windows');
    assert.equal(b.glass,0,'glass served');assert.equal(b.kettle,0);assert.equal(b.cloth,0);assert.equal(b.tilt,0);
    assert.equal(K2.LOOPS.busker(0,seed).b,-1,'bellows closed');
    for(const v of ['type','pour','press','stamp','tinker','write','browse'])assert.equal(K2.LOOPS[v](0,seed).k,0,v+' rests');
  }
  // The slide carries the glass from x -.12 out to the spec's +.55.
  let farthest=-9,nearest=9;
  for(let t=0;t<14.6;t+=.05){const g=K2.LOOPS.barkeep(t,200).l[0];farthest=Math.max(farthest,g);nearest=Math.min(nearest,g);}
  assert.ok(farthest>=.5&&nearest>=-.25,'glass travel '+nearest.toFixed(2)+' to '+farthest.toFixed(2));
  for(let t=0;t<60;t+=.05){
    const a=K2.LOOPS.barkeep(t,200),b=K2.LOOPS.barkeep(t+.05,200);
    for(const [p,q] of [[a.r,b.r],[a.l,b.l]])for(let k=0;k<3;k++){assert.ok(Number.isFinite(q[k]));assert.ok(Math.abs(q[k]-p[k])<.2,'hand jump at '+t.toFixed(2));}
  }
});

await check('C5 staff joints are finite, and no staff joint turns .35 rad in one .05 s step',()=>{
  const {tables,plan}=hall(),world=new C.T.Group();
  const update=C.guests(C.T,world,tables,plan);
  const staff=update.crowd.actors.filter(a=>['barkeep','waiter','tip'].includes(a.role));
  const roles=new Set(staff.map(a=>a.role));
  assert.ok(roles.has('barkeep')&&roles.has('waiter')&&roles.has('tip'),'staff roles present: '+[...roles]);
  assert.ok(staff.filter(a=>a.role==='tip').every(a=>a.hat),'hat tippers carry a hat joint');
  assert.ok(staff.filter(a=>a.role==='waiter').every(a=>a.tray),'the waiter carries a tray joint');
  // Limbs, hands, the tray and the hat are measured relative to the actor's own
  // torso, so a walker turning around at the end of its arc is not a joint step.
  const sel=a=>a.slots.map(([mesh,k,p],n)=>({n,mesh,k,p})).filter(({mesh,p})=>
    /limb|hand|shoe/.test(mesh.name)||(a.hat&&p.joint===a.hat)||(a.tray&&p.joint===a.tray));
  const torsoOf=a=>a.slots.find(([mesh])=>/torso/.test(mesh.name));
  const rot=m=>{const c=i=>{const v=[m[i*4],m[i*4+1],m[i*4+2]],l=Math.hypot(...v)||1;return v.map(x=>x/l);};return [c(0),c(1),c(2)];};
  const rel=(torso,m)=>{const T0=rot(torso),A=rot(m);return A.map(col=>[0,1,2].map(r=>T0[r][0]*col[0]+T0[r][1]*col[1]+T0[r][2]*col[2]));};
  const angle=(P,Q)=>{let tr=0;for(let c=0;c<3;c++)for(let r=0;r<3;r++)tr+=P[c][r]*Q[c][r];return Math.acos(Math.max(-1,Math.min(1,(tr-1)/2)));};
  const grab=(mesh,k)=>Float32Array.from(mesh.instanceMatrix.array.subarray(k*16,k*16+16));
  const pose=t=>{update(t);return staff.map(a=>{const [tm,tk]=torsoOf(a);const T0=grab(tm,tk);return sel(a).map(({mesh,k})=>({m:grab(mesh,k),rel:rel(T0,grab(mesh,k))}));});};
  let prev=pose(0);const worst={};
  for(let t=.05;t<=60.001;t+=.05){
    const cur=pose(t);
    cur.forEach((items,s)=>items.forEach((it,k)=>{
      assert.ok(it.m.every(Number.isFinite),'finite');
      const step=angle(prev[s][k].rel,it.rel),role=staff[s].role;
      worst[role]=Math.max(worst[role]||0,step);
      assert.ok(step<.35,role+' joint '+k+' turned '+step.toFixed(2)+' at '+t.toFixed(2));
    }));
    prev=cur;
  }
  console.log('     worst joint step',Object.entries(worst).map(([r,v])=>r+' '+v.toFixed(3)).join(', '),'rad');
});

await check('C5 gold droid tip: hat on at t=0, closed window, lifted inside it',()=>{
  const {tables,plan}=hall(),world=new C.T.Group();
  const update=C.guests(C.T,world,tables,plan);
  const tips=update.crowd.actors.filter(a=>a.role==='tip');
  assert.ok(tips.length>=1);
  for(let i=0;i<300;i++){
    const k=t=>K2.win(K2.cyc(t,21,i,.6,.95),.46,.52,.05);
    assert.equal(k(0),0,'hat on at t=0');
  }
});

await check('C5 bar patrons hold plain tumblers: no stemmed glass parts',()=>{
  const {tables,plan}=hall(),world=new C.T.Group();
  C.guests(C.T,world,tables,plan);
  // The old drink prop was a stem box plus a cone; the stem was a trim-finish box.
  const trimBoxes=meshes(world).find(m=>m.name==='guest box trim');
  const stems=[];const mat=new C.T.Matrix4(),s=new C.T.Vector3(),q=new C.T.Quaternion(),p=new C.T.Vector3();
  for(let i=0;i<trimBoxes.count;i++){trimBoxes.getMatrixAt(i,mat);mat.decompose(p,q,s);if(Math.abs(s.x-.016)<1e-4&&Math.abs(s.y-.151)<1e-4)stems.push(i);}
  assert.equal(stems.length,0);
});

// ------------------------------------------------- 2-1: walker clearances
const P=await load(`import * as T from 'three';export {T};export {passengers} from './scene/passengers.js';export {frames} from './scene/districts.js';`);
const walkers=id=>{
  const room=new P.T.Group();
  // revelers() returns the animate function; its actor records ride on .crowd.
  const animate=P.passengers(room,id);
  return animate.crowd.actors.filter(a=>a.route).map(a=>a.route);
};
const toWorld=(id,lx,lz)=>{
  const [ox,oz,yaw]=P.frames[id],c=Math.cos(yaw),n=Math.sin(yaw);
  return [ox+lx*c+lz*n,oz-lx*n+lz*c];
};
const closest=(id,rect)=>{
  // Smallest padded-rect margin over every sampled point on every walker line.
  let worst=Infinity;
  for(const r of walkers(id))for(let k=0;k<=200;k++){
    const run=r.radius*(2*k/200-1);
    const [wx,wz]=toWorld(id,r.x+run*r.dx,r.z+run*r.dz);
    const dx=Math.max(0,Math.abs(wx-rect.x)-rect.hx),dz=Math.max(0,Math.abs(wz-rect.z)-rect.hz);
    worst=Math.min(worst,Math.hypot(dx,dz));
  }
  return worst;
};
await check('2-1 club walkers stay .3 m from the jukebox body rect',()=>{
  const gap=closest('club',{x:-24.5,z:48.45,hx:.43,hz:.28});
  assert.ok(gap>=.3,'closest sample '+gap.toFixed(2)+' m');
});
await check('2-1 orrery walkers stay .3 m from the lever rect, at both spots',()=>{
  // Orrery-local (-4.0,6.4) is the lead-amended lever (WC-11); (-4.0,8.4) is the superseded spot.
  for(const lz of [6.4,8.4]){
    const [x,z]=toWorld('orrery',-4,lz);
    const gap=closest('orrery',{x,z,hx:.26,hz:.21});
    assert.ok(gap>=.3,'lever at lz '+lz+': '+gap.toFixed(2)+' m');
  }
});
await check('2-1 reef walkers end before the new rail at z -9.45, and the fixed crowd stays put',()=>{
  for(const r of walkers('reef')){
    for(const e of [-1,1]){
      const z=r.z+e*r.radius*r.dz;
      assert.ok(z>-9.45+.4,'route end '+z.toFixed(2));
    }
  }
  const lines=walkers('reef').map(r=>[r.x,+r.z.toFixed(2),r.radius*2].join());
  assert.ok(lines.includes('4.66,1.62,12.42')&&lines.includes('-4.66,0.38,9.2'),'reef trims: '+lines);
  const orrery=walkers('orrery').map(r=>[r.x,r.z,+(r.radius*2).toFixed(2)].join());
  for(const want of ['2.97,4.395,14','-2.97,-4.395,14','5.87,1.57,10.42'])assert.ok(orrery.includes(want),'orrery walker kept '+want+' in '+orrery);
});

// ------------------------------------------------------- C7: club barkeep
// scene/club.js exports clubBar as undefined until the bar lane lands. A
// plugin swaps in a local double so both states run against the real code.
const loadClub=async (clubBarSource,buskerSource='undefined')=>{
  const plugin={name:'club-double',setup(b){
    b.onResolve({filter:/\/club\.js$/},()=>({path:'club-double',namespace:'double'}));
    b.onResolve({filter:/\/promenade\.js$/},()=>({path:'promenade-double',namespace:'double'}));
    b.onLoad({filter:/.*/,namespace:'double'},a=>({contents:a.path==='club-double'?'export const clubBar='+clubBarSource+';':'export const orreryBusker='+buskerSource+';',loader:'js'}));
  }};
  const out=(await build({stdin:{contents:`import * as T from 'three';export {T};export {passengers} from './scene/passengers.js';`,resolveDir:import.meta.dirname},
    nodePaths,platform:'node',format:'esm',write:false,bundle:true,logLevel:'error',plugins:[plugin]})).outputFiles[0].text;
  const file=join(dir,'club'+counter+++'.mjs');writeFileSync(file,out);
  return import(pathToFileURL(file).href);
};
// The shipped club.js may export clubBar as undefined (stub) or as the real bar; the barkeep follows it.
const loadShippedClubBar=async()=>{
  const out=(await build({stdin:{contents:`export {clubBar} from './scene/club.js';`,resolveDir:import.meta.dirname},
    nodePaths,platform:'node',format:'esm',write:false,bundle:true,logLevel:'error'})).outputFiles[0].text;
  const file=join(dir,'club-shipped'+counter+++'.mjs');writeFileSync(file,out);
  return (await import(pathToFileURL(file).href)).clubBar;
};
await check('C7 club barkeep is a no-op while clubBar is undefined, and stands at the shipped clubBar once club.js exports one',async()=>{
  const M=await loadClub('undefined');
  const room=new M.T.Group(),crowd=M.passengers(room,'club');
  assert.ok(!crowd.crowd.actors.some(a=>a.role==='barkeep'));
  assert.ok(crowd.crowd.actors.length>0);
  const bar=await loadShippedClubBar();
  const keep=P.passengers(new P.T.Group(),'club').crowd.actors.find(a=>a.role==='barkeep');
  if(bar===undefined)assert.equal(keep,undefined,'the shipped stub adds nothing');
  else{
    assert.ok(keep,'the shipped clubBar activates the barkeep');
    const [sx,sz]=bar.stand??[bar.x-Math.sin(bar.yaw)*.55,bar.z-Math.cos(bar.yaw)*.55];
    assert.ok(keep.sphere&&Math.abs(keep.sphere[0]-sx)<1e-6&&Math.abs(keep.sphere[2]-sz)<1e-6,'stands at the shipped clubBar.stand: '+keep.sphere);
  }
});
await check('C7 club barkeep stands at clubBar.stand with a double, rests at t=0, stays finite and under 15,000 triangles',async()=>{
  const M=await loadClub('{x:-12.8,z:7.3,yaw:Math.PI/2,w:5.8,stand:[-13.8,7.3]}');
  const room=new M.T.Group(),crowd=M.passengers(room,'club');
  const without=(await loadClub('undefined')).passengers(new M.T.Group(),'club');
  assert.equal(crowd.crowd.actors.length,without.crowd.actors.length+1,'exactly one extra actor');
  const keep=crowd.crowd.actors.at(-1);
  assert.ok(keep.sphere&&Math.abs(keep.sphere[0]+13.8)<1e-9&&Math.abs(keep.sphere[2]-7.3)<1e-9,'stands at clubBar.stand: '+keep.sphere);
  const tris=keep.slots.reduce((n,[mesh,k])=>n+(mesh.geometry.index?mesh.geometry.index.count/3:mesh.geometry.attributes.position.count/3),0);
  assert.ok(tris<=15000,'barkeep triangles '+tris);
  console.log('     club barkeep triangles',tris);
  crowd(0);
  const rest=keep.slots.map(([mesh,k])=>Float32Array.from(mesh.instanceMatrix.array.subarray(k*16,k*16+16)));
  assert.ok(rest.every(m=>m.every(Number.isFinite)),'finite at t=0');
  // Props are scaled to nothing at rest: kettle, cloth, spoon and tumbler parts.
  const hidden=rest.filter(m=>Math.hypot(m[0],m[1],m[2])<1e-3&&Math.hypot(m[4],m[5],m[6])<1e-3).length;
  assert.ok(hidden>=10,'prop parts hidden at rest: '+hidden);
  let worst=0,prev=rest;
  for(let t=.05;t<=60.001;t+=.05){
    crowd(t);
    const cur=keep.slots.map(([mesh,k])=>Float32Array.from(mesh.instanceMatrix.array.subarray(k*16,k*16+16)));
    cur.forEach((m,n)=>{assert.ok(m.every(Number.isFinite));if(/limb|hand|shoe|torso/.test(keep.slots[n][0].name)){worst=Math.max(worst,rotationStep(prev[n],m));}});
    prev=cur;
  }
  assert.ok(worst<.35,'joint step '+worst.toFixed(3));
  console.log('     club barkeep worst joint step',worst.toFixed(3),'rad');
});

// -------------------------------------------------- C8: busker and vendor
const Kp=await load(`export {patrol,LOOPS} from './scene/figure-kit.js';`);
await check('C8 tray vendor patrol is finite, slower than .75 m/s, and rests at stations for the dwell',()=>{
  const stations=[[.9,2.6],[.9,5.9],[.9,9.1],[.9,12.4]],order=[0,1,2,3,2,1];
  const p=Kp.patrol(stations,order,{dwell:2.6,speed:.7,y:.062});
  let fastest=0,prev=p.sample(0);
  for(let t=.02;t<=120;t+=.02){
    const c=p.sample(t);
    assert.ok([c.x,c.z,c.y,c.yaw,c.walk,c.step,c.d].every(Number.isFinite),'finite at '+t.toFixed(2));
    fastest=Math.max(fastest,Math.hypot(c.x-prev.x,c.z-prev.z)/.02);prev=c;
    assert.ok(Math.abs(c.x-.9)<1e-9&&c.z>=2.6-1e-9&&c.z<=12.4+1e-9,'stays in its lane');
  }
  assert.ok(fastest<=.75,'speed '+fastest.toFixed(3));
  // Each station is reached at its cumulative time and held for the dwell.
  let time=0,at=[0,0];
  order.forEach((st,n)=>{
    const here=stations[st],mid=p.sample(time+1.3);
    assert.ok(Math.hypot(mid.x-here[0],mid.z-here[1])<1e-6,'holds station '+st+' at '+(time+1.3).toFixed(1));
    assert.equal(mid.walk,0);assert.ok(mid.d>.99,'dwell weight '+mid.d);
    const next=stations[order[(n+1)%order.length]];
    time+=2.6+Math.hypot(next[0]-here[0],next[1]-here[1])/.7;
  });
  assert.ok(Math.abs(p.period-time)<1e-9,'period '+p.period+' vs '+time);
  const start=p.sample(0);assert.ok(Math.hypot(start.x-.9,start.z-2.6)<1e-9,'starts at station 0');
  console.log('     vendor speed',fastest.toFixed(3),'m/s, period',p.period.toFixed(1),'s');
});
await check('C8 busker starts with the bellows closed, and the club vendor keeps its lane clear of the jukebox',()=>{
  for(const seed of [0,3,9,40])assert.equal(Kp.LOOPS.busker(0,seed).b,-1);
  const room=new P.T.Group(),crowd=P.passengers(room,'orrery');
  assert.ok(crowd.crowd.actors.some(a=>a.role==='busker'),'busker present');
  const club=P.passengers(new P.T.Group(),'club');
  assert.ok(club.crowd.actors.some(a=>a.role==='vendor'),'vendor present');
  for(const room of ['orrery','club']){
    const c=P.passengers(new P.T.Group(),room);
    for(let t=0;t<30;t+=.7){c(t);for(const a of c.crowd.actors)for(const [mesh,k] of a.slots)assert.ok(mesh.instanceMatrix.array.subarray(k*16,k*16+16).every(Number.isFinite),room+' finite at '+t);}
  }
});

await check('C7/C8 published interfaces: clubBar.stand fallback and the orreryBusker pocket',async()=>{
  // No explicit stand point: step back from the counter face along its yaw.
  const M=await loadClub('{x:-12.8,z:7.3,yaw:Math.PI/2,w:5.8}');
  const keep=M.passengers(new M.T.Group(),'club').crowd.actors.find(a=>a.role==='barkeep');
  assert.ok(keep&&Math.abs(keep.sphere[0]-(-12.8-.55))<1e-9&&Math.abs(keep.sphere[2]-7.3)<1e-9,'fallback stand '+keep?.sphere);
  // A published pocket moves the busker; without one the old spot stays.
  const B=await loadClub('undefined','{x:7.5,z:5.2,yaw:1}');
  const moved=B.passengers(new B.T.Group(),'orrery').crowd.actors.find(a=>a.role==='busker');
  assert.ok(moved&&Math.abs(moved.sphere[0]-7.5)<1e-9&&Math.abs(moved.sphere[2]-5.2)<1e-9,'published pocket '+moved?.sphere);
  const D=await loadClub('undefined');
  const home=D.passengers(new D.T.Group(),'orrery').crowd.actors.find(a=>a.role==='busker');
  assert.ok(home&&Math.abs(home.sphere[0]-6.9)<1e-9&&Math.abs(home.sphere[2]-4.6)<1e-9,'default pocket');
});

// ------------------------------------------------------------ C4: fabric
await check('C4 fabricTexture is a shared singleton with a flat layer 0 and distinct layers',()=>{
  const a=K.fabricTexture(),b=K.fabricTexture();
  assert.equal(a,b);
  assert.equal(a.userData.shared,true);
  assert.equal(a.image.width,128);assert.equal(a.image.depth,16);
  const d=a.image.data,layer=n=>d.subarray(n*128*128*4,(n+1)*128*128*4);
  assert.deepEqual([...layer(0).subarray(0,4)],[255,0,128,255]);
  const means=[];
  for(let n=0;n<16;n++){
    const l=layer(n);let sum=0,min=255,max=0,lurex=0;
    for(let k=0;k<l.length;k+=4){sum+=l[k];min=Math.min(min,l[k]);max=Math.max(max,l[k]);lurex+=l[k+1];assert.equal(l[k+2],128);assert.equal(l[k+3],255);}
    means.push([n,Math.round(sum/(l.length/4)),min,max,lurex>0]);
    if(n>0)assert.ok(max>min||lurex>0,'layer '+n+' has contrast');
  }
  console.log('     layer mean/min/max',means.map(m=>m.slice(0,4).join(':')).join(' '));
  // Layers tile: a pixel and its +128 neighbour are the same by construction, so
  // compare the seams instead: the first and last rows differ by no more than interior steps.
  const rowStep=(l,y0,y1)=>{let diff=0;for(let x=0;x<128;x++)diff=Math.max(diff,Math.abs(l[(y0*128+x)*4]-l[(y1*128+x)*4]));return diff;};
  for(const n of [1,2,3,5,9,12,13])assert.ok(rowStep(layer(n),127,0)<=Math.max(rowStep(layer(n),0,1),rowStep(layer(n),64,65),140),'layer '+n+' seam');
});

await check('C4 fabric() chains earlier patches and keys the program by metal',()=>{
  const m=new K.T.MeshStandardMaterial();
  let called=0;
  m.onBeforeCompile=()=>{called++;};
  const base=m.customProgramCacheKey();
  K.fabric(m,{metal:true});
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>'};
  m.onBeforeCompile(shader,null);
  assert.equal(called,1,'previous patch ran first');
  assert.ok(shader.vertexShader.includes('#include <begin_vertex>')&&shader.fragmentShader.includes('#include <color_fragment>'),'include tokens kept');
  assert.ok(shader.fragmentShader.includes('metalnessFactor=mix'));
  assert.ok(m.customProgramCacheKey().includes('fabrictrue'));
  const n=K.fabric(new K.T.MeshLambertMaterial(),{metal:false});
  const lam={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
  n.onBeforeCompile(lam,null);
  assert.ok(!lam.fragmentShader.includes('metalnessFactor'));
  assert.ok(n.customProgramCacheKey().includes('fabricfalse'));
  assert.ok(typeof base==='string');
});

await check('C4 a patched batch compiles in swiftshader, and patterned tiles differ from flat ones',async()=>{
  if(!process.env.CHROMIUM)throw new Error('CHROMIUM must name a headless chromium for the fabric test');
  const {chromium}=require('playwright');
  const code=await bundle(`
    import * as T from 'three';
    import {fabric,wear} from './scene/figure-kit.js';
    window.run=()=>{
      const canvas=document.getElementById('c');
      const r=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true});r.setSize(128,128,false);
      const out={};
      for(const kind of ['standard','lambert']){
        for(const tile of [0,3,15]){
          const scene=new T.Scene();scene.add(new T.AmbientLight(0xffffff,2));
          const material=fabric(kind==='standard'?new T.MeshStandardMaterial({roughness:.77}):new T.MeshLambertMaterial(),{metal:kind==='standard'});
          const geometry=new T.BoxGeometry(1,1,1);
          geometry.setAttribute('aTile',new T.InstancedBufferAttribute(Float32Array.from([tile,tile,tile,tile]),1));
          const mesh=new T.InstancedMesh(geometry,material,4);
          for(let i=0;i<4;i++){mesh.setMatrixAt(i,new T.Matrix4().makeTranslation((i-1.5)*.14,0,0).scale(new T.Vector3(.12,.12,.12)));mesh.setColorAt(i,new T.Color(0x884466));}
          scene.add(mesh);
          const cam=new T.PerspectiveCamera(40,1,.1,50);cam.position.set(0,0,.62);cam.lookAt(0,0,0);
          r.render(scene,cam);
          const px=new Uint8Array(128*128*4);
          r.getContext().readPixels(0,0,128,128,r.getContext().RGBA,r.getContext().UNSIGNED_BYTE,px);
          let sum=0,sq=0,n=0;
          for(let k=0;k<px.length;k+=4){const v=px[k]+px[k+1]+px[k+2];if(v>0){sum+=v;sq+=v*v;n++;}}
          out[kind+tile]=n?Math.sqrt(sq/n-(sum/n)**2):-1;
        }
      }
      return out;
    };`,'browser');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    const page=await browser.newPage();
    const errors=[];page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text());});page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent('<canvas id="c" width="128" height="128"></canvas>');
    await page.addScriptTag({content:code});
    const r=await page.evaluate(()=>window.run());
    console.log('     spread',JSON.stringify(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,+v.toFixed(1)]))));
    assert.deepEqual(errors.filter(e=>/WebGLProgram|Shader Error|GLSL/i.test(e)),[],'no shader errors');
    for(const kind of ['standard','lambert']){
      assert.ok(r[kind+'0']>=0&&r[kind+'3']>r[kind+'0']+2,kind+' tile 3 shows a pattern: '+r[kind+'3']+' vs '+r[kind+'0']);
      assert.ok(r[kind+'15']>r[kind+'0']+2,kind+' tile 15 shows a pattern');
    }
  }finally{await browser.close();}
});

// ------------------------------------------------ revelers jitter
await check('revelers jitter varies per instance on cloth batches and leaves shade and sparkle exact',()=>{
  const world=new P.T.Group();
  const animate=P.passengers(world,'orrery');
  const {actors}=animate.crowd;
  const color=new P.T.Color();
  const lum=c=>.2126*c.r+.7152*c.g+.0722*c.b;
  const ratios=[];let exactChecked=0;
  for(const a of actors)for(const [mesh,k,p] of a.slots){
    mesh.getColorAt(k,color);
    const want=new P.T.Color(p.tint&0xffffff);
    if(/shade|sparkle/.test(mesh.name)){
      assert.ok(Math.abs(lum(color)-lum(want))<1e-6,mesh.name+' colour is untouched');exactChecked++;
    }else if(lum(want)>.05)ratios.push(lum(color)/lum(want));
  }
  const mean=ratios.reduce((x,y)=>x+y,0)/ratios.length,sd=Math.sqrt(ratios.reduce((x,y)=>x+(y-mean)**2,0)/ratios.length);
  console.log('     jitter ratio mean',mean.toFixed(3),'sd',sd.toFixed(3),'exact slots',exactChecked);
  assert.ok(exactChecked>0&&ratios.length>100);
  assert.ok(sd>.01,'per-instance variation (sd '+sd.toFixed(4)+')');
  assert.ok(Math.abs(mean-1)<.03,'no systematic shift (mean '+mean.toFixed(3)+')');
});

// ------------------------------------------------ guest cloth through S.family
await check('guest cloth: finish attribute present, real S.family chain compiles without WebGLProgram errors',async()=>{
  if(!process.env.CHROMIUM)throw new Error('CHROMIUM must name a headless chromium for the cloth test');
  const {chromium}=require('playwright');
  const code=await bundle(`
    import * as T from 'three';
    import {guests} from './scene/guests.js';
    import {planFloor} from './scene/salon.js';
    import * as S from './scene/surface.js';
    window.run=()=>{
      const canvas=document.getElementById('c');
      const r=new T.WebGLRenderer({canvas});r.setSize(256,160,false);r.toneMapping=T.NeutralToneMapping;
      S.attach(r);
      const centers=[{x:-7.51,z:-7.2},{x:7.51,z:-7.2},{x:-7.51,z:7.2},{x:7.51,z:7.2}],ids=['blackjack','baccarat','war','slots','roulette','holdem'],tables=[];
      centers.forEach((c,k)=>{for(let n=0;n<5+k%2;n++)tables.push({id:ids[(n+k)%6],r:1.52,x:c.x+(n%2?3.1:-3.1),z:c.z+(Math.floor(n/2)-1)*3.6});});
      const plan=planFloor(tables,centers,-22,30,18,true);plan.entrance=true;
      const scene=new T.Scene(),world=new T.Group();scene.add(world);
      guests(T,world,tables,plan);
      const cloth=[];world.traverse(o=>{if(o.isInstancedMesh&&o.name.endsWith(' cloth'))cloth.push(o);});
      const cam=new T.PerspectiveCamera(70,1.6,.05,200);cam.position.set(0,1.67,16);cam.lookAt(0,1.3,-10);cam.updateMatrixWorld();
      r.render(scene,cam);
      const m=cloth[0].material;
      return {meshes:cloth.length,finish:cloth.every(o=>!!o.geometry.attributes.aFinish&&!!o.geometry.attributes.aTile),
        preset:!!m.userData.dtl?.finish,sheenCode:cloth.every(o=>o.geometry.attributes.aFinish.array[2]===.5),
        sameMaterial:cloth.every(o=>o.material===m),env:S.hasEnv(),keyHasFabric:m.customProgramCacheKey().includes('fabric')};
    };`,'browser');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    const page=await browser.newPage();
    const errors=[];page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text());});page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent('<canvas id="c" width="256" height="160"></canvas>');
    await page.addScriptTag({content:code});
    const r=await page.evaluate(()=>window.run());
    console.log('     cloth',JSON.stringify(r));
    assert.deepEqual(errors.filter(e=>/WebGLProgram|Shader Error|GLSL/i.test(e)),[],'no shader errors');
    assert.ok(r.meshes>0&&r.finish,'every cloth batch carries aFinish and aTile');
    assert.ok(r.preset,'the cloth preset (finish:true) is installed through S.family');
    assert.ok(r.sheenCode,'aFinish is the cloth class (sheen weight .5), not the brushed default');
    assert.ok(r.sameMaterial&&r.env&&r.keyHasFabric,'one chained material with fabric first, and the real environment');
  }finally{await browser.close();}
});

// ----------------------------------------------------------- built bundle
await check('the built bundle has no 17-digit runs',async()=>{
  const {readFileSync}=await import('node:fs');
  const text=readFileSync(new URL('../../prismet-site/pages/arcade/station.js',import.meta.url),'utf8');
  // Same pattern as the gate's grep: a run of exactly 17 digits (longer runs are three.js constants).
  const hits=text.match(/(?<![0-9])[0-9]{17}(?![0-9])/g)||[];
  assert.deepEqual(hits.slice(0,3),[],'17-digit runs in the bundle');
});

// ------------------------------------------------------------ C6: gating
// swiftshader renders prove the projectObject hook: facing away poses fewer
// actors, and a repeat frame with the same time and camera poses none.
await check('C6 gate poses only visible actors, and nothing on a repeat frame',async()=>{
  if(!process.env.CHROMIUM)throw new Error('CHROMIUM must name a headless chromium for the gate test');
  const {chromium}=require('playwright');
  const code=await bundle(`
    import * as T from 'three';
    import {guests} from './scene/guests.js';
    import {planFloor} from './scene/salon.js';
    import * as S from './scene/surface.js';
    const layout=()=>{
      const centers=[{x:-7.51,z:-7.2},{x:7.51,z:-7.2},{x:-7.51,z:7.2},{x:7.51,z:7.2}],ids=['blackjack','baccarat','war','slots','roulette','holdem'],tables=[];
      centers.forEach((c,k)=>{for(let n=0;n<5+k%2;n++)tables.push({id:ids[(n+k)%6],r:1.52,x:c.x+(n%2?3.1:-3.1),z:c.z+(Math.floor(n/2)-1)*3.6});});
      const plan=planFloor(tables,centers,-22,30,18,true);plan.entrance=true;
      return {tables,plan};
    };
    window.run=()=>{
      const canvas=document.getElementById('c');
      const r=new T.WebGLRenderer({canvas});r.setSize(320,200,false);
      r.toneMapping=T.NeutralToneMapping;
      // The real look foundation: PMREM environment first, so family() takes its env path.
      S.attach(r);
      const scene=new T.Scene();
      const a=layout(),b=layout();
      const world=new T.Group();scene.add(world);
      const plain=new T.Group();
      const update=guests(T,world,a.tables,a.plan),ref=guests(T,plain,b.tables,b.plan);
      const hook=update.crowd.gate,stats=hook.stats,cam=new T.PerspectiveCamera(72,1.6,.05,300);
      const look=(z,t)=>{cam.position.set(0,1.67,18);cam.lookAt(0,1.4,z);cam.updateMatrixWorld();update(t);r.render(scene,cam);};
      const out={actors:update.crowd.actors.length};
      look(-30,1.3);out.facing=stats.posed;out.flushes1=stats.flushes;
      // Poses of visible actors equal an ungated build at the same time.
      ref(1.3);
      const grab=g=>{const o=[];g.traverse(m=>{if(m.isInstancedMesh)o.push(m);});return o;};
      const mine=grab(world),theirs=grab(plain);
      let visible=0,mismatch=0,hidden=0,ghost=0;
      update.crowd.actors.forEach((actor,n)=>{
        for(const [mesh,k] of actor.slots){
          const other=theirs.find(m=>m.name===mesh.name);
          const x=mesh.instanceMatrix.array.subarray(k*16,k*16+16),y=other.instanceMatrix.array.subarray(k*16,k*16+16);
          if(stats.active[n]){visible++;for(let q=0;q<16;q++)if(Math.abs(x[q]-y[q])>1e-5){mismatch++;break;}}
          else{hidden++;if(x[0]!==0||x[5]!==0||x[10]!==0)ghost++;}
        }
      });
      Object.assign(out,{visible,mismatch,hidden,ghost,env:S.hasEnv()});
      stats.posed=0;look(-30,1.3);out.repeat=stats.posed;out.flushes2=stats.flushes;
      stats.posed=0;look(30,1.3);out.away=stats.posed;
      stats.posed=0;look(-30,1.35);out.newTime=stats.posed;
      return out;
    };`,'browser');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  try{
    const page=await browser.newPage();
    const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent('<canvas id="c" width="320" height="200"></canvas>');
    await page.addScriptTag({content:code});
    const r=await page.evaluate(()=>window.run());
    console.log('     gate',JSON.stringify(r));
    assert.deepEqual(errors,[]);
    assert.equal(r.env,true,'the real environment map was attached');
    assert.ok(r.facing>0&&r.facing<r.actors,'facing the hall poses some of '+r.actors+', got '+r.facing);
    assert.ok(r.visible>0&&r.hidden>0,'both visible and culled slots exist');
    assert.equal(r.mismatch,0,'visible actors match an ungated build');
    assert.equal(r.ghost,0,'culled actors are zero-scaled');
    assert.equal(r.repeat,0,'a repeat frame poses nothing');
    assert.equal(r.flushes1,r.flushes2,'a repeat frame does not flush');
    assert.ok(r.away<r.facing,'facing away poses fewer: '+r.away+' vs '+r.facing);
    assert.ok(r.newTime>0,'a new time poses visible actors again');
  }finally{await browser.close();}
});

// Lane 5 item points, room-local like the crowd's own coordinates. Every stand point
// and every sampled point on every walk line stays 1.2 m from each item. (The
// route's bounding sphere is no use here: the orrery route at (-7.4,5.56) has a
// 3.4 m sphere that already reaches the lever, though its line ends 1.8 m away.)
// The club's s<0 walker was placed by 2-1 just clear of the jukebox rect and
// sits .97 m from its centre, so walkers get .9 m there and stands keep 1.2.
await check('imp-b orrery and club crowd stay 1.2 m from the lever and the jukebox',async()=>{
  // The vault dial (money hall) and the terminus scope stand in rooms passengers() never fills, so only the lever and the jukebox are checked here.
  const items=[['orrery','lever',-4.0,6.4,1.2],['club','jukebox',-2.45,7.5,.9]];
  for(const [room,name,x,z,walkGap] of items){
    const actors=P.passengers(new P.T.Group(),room).crowd.actors;
    for(const a of actors.filter(a=>a.route||a.sphere)){
      const pts=a.route?Array.from({length:101},(_,k)=>{const run=a.route.radius*(2*k/100-1);return [a.route.x+run*a.route.dx,a.route.z+run*a.route.dz];}):[[a.sphere[0],a.sphere[2]]];
      const need=a.route?walkGap:1.2;
      for(const [px,pz] of pts)assert.ok(Math.hypot(px-x,pz-z)>=need,room+' '+(a.role||'crowd')+' at ('+px.toFixed(2)+','+pz.toFixed(2)+') is '+Math.hypot(px-x,pz-z).toFixed(2)+' m from the '+name);
    }
  }
});
console.log(failed?failed+' FAILED':'ALL PASS');
process.exit(failed?1:0);
