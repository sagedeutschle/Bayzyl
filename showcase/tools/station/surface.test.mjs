// Look foundation tests (Lane 3a): textures, PMREM, detail() patch, chamfer helpers, trim baker, lures.
// Run from tools/station with CHROMIUM set. Fails on any console error (shader errors included).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const {build}=require('esbuild');
const {outputFiles}=await build({
  stdin:{contents:`
    import * as T from 'three';
    import * as S from './scene/surface.js';
    import {baker,TILE,atlas} from './scene/trim.js';
    import {lures} from './scene/lures.js';
    window.run=async()=>{
      const issues=[],notes=[];
      const check=(ok,msg)=>{if(!ok)issues.push(msg);};
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=160;
      let gpu;try{gpu=new T.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'low-power'});}catch(e){return {noGL:true,issues,notes};}
      gpu.outputColorSpace=T.SRGBColorSpace;gpu.toneMapping=T.NeutralToneMapping;gpu.toneMappingExposure=1.1;
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1.6,.1,100);camera.position.set(0,2,6);camera.lookAt(0,.5,0);
      scene.add(new T.HemisphereLight(0xffedec,0x8245b8,2),new T.DirectionalLight(0xffdda0,2));
      // A derived renderer with small texture caps is a real low-tier device: it builds its own (128 px) PMREM.
      const lowGpu=Object.create(gpu);Object.defineProperty(lowGpu,'capabilities',{value:{maxTextureSize:2048,getMaxAnisotropy:()=>2}});
      const free=g=>{g.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of [o.material].flat()){for(const k of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','envMap']){const t=m[k];if(t&&!S.isShared(t))t.dispose();}m.dispose();}});scene.remove(g);};
      const show=(...objs)=>{const g=new T.Group();g.add(...objs);scene.add(g);gpu.render(scene,camera);free(g);};
      // --- 3a-1: API before attach, cache identity, sizes, edge continuity
      check(typeof S.tex('ashlar')==='object','tex before attach');
      check(S.tex('ashlar')===S.tex('ashlar'),'tex identity');
      check(S.tex('ashlar').rep===8&&S.tex('marble').rep===2.4,'tex rep');
      const ids=['ashlar','basket','marble','parquet','carpet','damask','velvet','enamel'];
      for(const id of ids){
        const n=S.tex(id).normal.image,d=n.data;let a=0,b=0;
        for(let y=0;y<n.height;y++)for(let c=0;c<3;c++){a+=Math.abs(d[(y*n.width)*4+c]-d[(y*n.width+n.width-1)*4+c]);}
        for(let x=0;x<n.width;x++)for(let c=0;c<3;c++){b+=Math.abs(d[x*4+c]-d[((n.height-1)*n.width+x)*4+c]);}
        let ia=0,ib=0;
        for(let x=0;x<n.width-1;x++)for(let y=0;y<n.height;y++)for(let c=0;c<3;c++)ia+=Math.abs(d[(y*n.width+x)*4+c]-d[(y*n.width+x+1)*4+c]);
        for(let y=0;y<n.height-1;y++)for(let x=0;x<n.width;x++)for(let c=0;c<3;c++)ib+=Math.abs(d[(y*n.width+x)*4+c]-d[((y+1)*n.width+x)*4+c]);
        ia/=(n.width-1)*n.height*3;ib/=(n.height-1)*n.width*3;a/=n.height*3;b/=n.width*3;
        notes.push(id+' seam '+a.toFixed(2)+'/'+b.toFixed(2)+' interior '+ia.toFixed(2)+'/'+ib.toFixed(2));
        // The seam must be as smooth as the interior; the stone, basket and parquet seams also stay under 3/255.
        check(a<Math.max(3,2*ia)&&b<Math.max(3,2*ib),id+' normal seam '+a.toFixed(2)+'/'+b.toFixed(2)+' vs interior '+ia.toFixed(2)+'/'+ib.toFixed(2));
        if(['ashlar','basket','parquet'].includes(id))check(a<3&&b<3,id+' seam under 3/255');
      }
      const t1=S.tex('ashlar');
      check(t1.map.colorSpace===T.SRGBColorSpace&&t1.normal.colorSpace===T.NoColorSpace&&t1.orm.colorSpace===T.NoColorSpace,'tex colour spaces');
      check(t1.map.flipY===false&&t1.map.wrapS===T.RepeatWrapping&&S.isShared(t1.map)&&t1.map.anisotropy===8,'tex flags');
      check(S.tex('frosted').map.premultiplyAlpha===false,'frosted premultiply');
      check(S.tex('halo').map.generateMipmaps===false&&S.tex('halo').map.minFilter===T.LinearFilter,'halo mips');
      check(S.tex('atlas').map.image.width===256,'atlas size');
      const sob=S.sobel(new Float32Array(16*16).fill(.5),16,2);
      check(sob.image.data[0]===127||sob.image.data[0]===128,'sobel flat normal');
      const pt=S.paint(8,8,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);},{repeat:3});
      check(pt.colorSpace===T.SRGBColorSpace&&pt.repeat.x===3&&pt.wrapS===T.RepeatWrapping,'paint');
      check(S.neon(0xff0000)===S.neon(0xff0000)&&S.neon(0xff0000).toneMapped===false,'neon cache');
      check(S.isShared(S.neon(0xff0000)),'neon materials are marked shared so rebuilds skip them');
      // --- low tier halves 512 recipes and drops env and detail
      S.attach(lowGpu);
      check(S.lowTier()===true,'low flag');
      check(S.tex('ashlar').map.image.width===256&&S.tex('ashlar').normal.image.width===256,'low 512 -> 256');
      check(S.tex('velvet').map.image.width===128,'low keeps 128');
      const fams=['floor.ashlar','floor.carpet','floor.marble','floor.parquet','floor.basket','arch','wall.damask','wall.velvet','hull','brass','glass','gloss','host'];
      const lowMats=fams.map(f=>S.family(new T.MeshStandardMaterial(),f,{w:8,h:8}));
      check(S.hasEnv(),'low tier builds a PMREM');
      check(lowMats.filter((m,i)=>fams[i]==='hull'||fams[i]==='brass'||fams[i]==='arch').every(m=>!!m.envMap),'low tier keeps envMap on metals');
      check(['hull','brass','arch','wall.velvet','glass'].every(f=>{const m=S.family(new T.MeshStandardMaterial(),f);return m.userData.dtl&&m.userData.dtl.bump===0&&m.userData.dtl.mottle===0;}),'low tier keeps detail with bump and mottle 0');
      // --- real attach: PMREM, then every family compiles
      S.attach(gpu);
      check(S.lowTier()===false,'low flag reset');
      check(S.hasEnv(),'PMREM built');
      const famMats=()=>fams.map(f=>S.family(f==='hull'||f==='arch'?new T.MeshStandardMaterial():new T.MeshStandardMaterial(),f,{w:8,h:8}));
      check(famMats().every((m,i)=>fams[i]==='wall.velvet'||fams[i]==='floor.carpet'?true:!!m.envMap===(fams[i]!=='x')),'envMap on families');
      const plane=()=>{const m=new T.Mesh(new T.PlaneGeometry(2,2));m.rotation.x=-Math.PI/2;return m;};
      const lowAgain=()=>{S.attach(lowGpu);const ms=famMats();S.attach(gpu);return ms;};
      for(const m of lowAgain()){const p=plane();p.material=m;show(p);}
      for(const m of famMats()){const p=plane();p.material=m;show(p);}
      check(S.family(new T.MeshStandardMaterial(),'host').roughness===1,'host row keeps roughness');
      {
        const alias=S.family(new T.MeshStandardMaterial(),'wall.damask',{map:false,detail:'cloth'});
        check(!alias.map&&!alias.normalMap,'family map:false alias skips textures');
        check(alias.userData.dtl&&alias.userData.dtl.kind==='weave'&&alias.userData.dtl.finish===true,'family detail override picks the cloth preset');
        check(!S.family(new T.MeshStandardMaterial(),'arch',{detail:false}).userData.dtl,'family detail:false skips detail');
      {
        // family() installs the ibl-only patch on floor rows; a later detail() must still install the detail patch (spec floorFill)
        for(const fam of ['floor.marble','host','gloss']){
          const m=S.family(new T.MeshStandardMaterial(),fam,{w:4,h:4});
          const before=m.customProgramCacheKey();
          S.detail(m,'floorFill');
          const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
          m.onBeforeCompile(sh,gpu);
          check(m.userData.dtl&&'uDtl' in sh.uniforms&&m.customProgramCacheKey()!==before,fam+' then detail installs the detail patch');
          const cnt=(re)=>(sh.fragmentShader.match(re)||[]).length;
          check(cnt(/iblIrradiance[*]=uDi/g)===1&&cnt(/uDj,uDi/g)+cnt(/uniform float uDi;/g)===1,fam+' ibl scalar is applied once '+cnt(/iblIrradiance[*]=uDi/g)+' '+cnt(/uDj,uDi/g)+' '+cnt(/uniform float uDi;/g));
          const p=new T.Mesh(new T.PlaneGeometry(2,2),m);p.rotation.x=-Math.PI/2;show(p);
        }
        const rev=S.detail(new T.MeshStandardMaterial(),'floorFill');S.family(rev,'floor.marble');
        check(rev.userData.dtl,'detail then family keeps the detail patch');
      }
      }
      // forced PMREM failure leaves envMap null, then the real one is restored
      S.attach({capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>8}});
      check(!S.hasEnv()&&!S.family(new T.MeshStandardMaterial(),'brass').envMap,'PMREM failure fallback');
      S.attach(gpu);check(S.hasEnv(),'PMREM restored');
      const sphere=new T.Mesh(new T.SphereGeometry(1,24,16),S.family(new T.MeshStandardMaterial({color:0xc58b4a}),'brass'));
      show(sphere);
      // --- texture count does not grow across rebuilds
      const counts=[];
      for(let i=0;i<10;i++){
        const g=new T.Group();
        for(const f of ['floor.ashlar','floor.marble','floor.parquet','floor.basket','wall.damask']){const p=plane();p.material=S.family(new T.MeshStandardMaterial(),f,{w:8,h:8});g.add(p);}
        const c=new T.Mesh(new T.PlaneGeometry(2,2),S.family(new T.MeshStandardMaterial({map:S.paint(8,8,x=>{x.fillRect(0,0,8,8);})}),'floor.carpet',{w:8,h:8}));g.add(c);
        scene.add(g);gpu.render(scene,camera);free(g);counts.push(gpu.info.memory.textures);
      }
      check(counts[0]>0&&counts[9]===counts[0],'texture count after 10 cycles '+counts.join());
      // --- 3a-4 detail: every preset compiles on Standard and Lambert, with and without instancing
      const box=S.chamferBox('full');
      for(const name of Object.keys(S.presets)){
        for(const lambert of [false,true]){
          const m=S.detail(lambert?new T.MeshLambertMaterial({vertexColors:false}):new T.MeshStandardMaterial(),name);
          const im=new T.InstancedMesh(box,m,3);
          for(let i=0;i<3;i++)im.setMatrixAt(i,new T.Matrix4().makeTranslation(i-1,0,0));
          im.setColorAt(0,new T.Color(0xc5833b));im.setColorAt(1,new T.Color(0x150f22));im.setColorAt(2,new T.Color(0x650e38));
          if(S.presets[name].finish)S.finishByTint(im,{metal:[0xc5833b],gloss:[0x150f22],cloth:[0x650e38]});
          const flatMesh=new T.Mesh(new T.SphereGeometry(.5,12,8),S.detail(lambert?new T.MeshLambertMaterial():new T.MeshStandardMaterial(),{...S.presets[name],tri:true}));
          flatMesh.position.y=1.5;
          show(im,flatMesh);
        }
      }
      {
        const g=new T.BoxGeometry();
        check(S.finishAttr(g,'metal')===g&&g.attributes.aFinish.count===g.attributes.position.count&&Math.abs(g.attributes.aFinish.getX(0)-.85)<1e-5,'finishAttr writes a constant class');
        S.finishAttr(g,'gloss');check(Math.abs(g.attributes.aFinish.getX(0)-.85)<1e-5,'finishAttr keeps an existing attribute');
        const plain=new T.Mesh(new T.BoxGeometry(),S.family(new T.MeshStandardMaterial({color:0xc5833b}),'arch'));
        S.finishByTint(plain,{metal:[0xc5833b]});
        check(plain.geometry.attributes.aFinish&&Math.abs(plain.geometry.attributes.aFinish.getY(0)-.27)<1e-5,'finishByTint on a plain mesh writes aFinish');
        show(plain);
      }
      const kf=o=>S.detail(new T.MeshStandardMaterial(),o).customProgramCacheKey();
      check(kf({kind:'plate'})===kf({kind:'plate',scale:3,bump:.9}),'equal flags -> equal key');
      check(kf({kind:'plate'})!==kf({kind:'plate',bump:0}),'bump flag changes key');
      check(kf({kind:'plate'})!==kf({kind:'weave'}),'kind changes key');
      check(kf({tri:true})!==kf({tri:false})&&kf({chamfer:.02})!==kf({chamfer:0})&&kf({ao:.3})!==kf({ao:0}),'flags change key');
      // chained patches: viaduct-style replace then detail, a clone with redetail, and a fabric-style patch under cloth
      const via=new T.MeshStandardMaterial();
      const viaPatch=sh=>{sh.vertexShader='varying float crossingX;\\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\\n crossingX=(instanceMatrix*vec4(transformed,1.)).x;');sh.fragmentShader='varying float crossingX;\\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\\n if(abs(crossingX)>41.6) discard;');};
      via.onBeforeCompile=viaPatch;
      const keyBefore=via.customProgramCacheKey();
      S.detail(via,'arch');
      check(via.customProgramCacheKey().startsWith(keyBefore)&&via.customProgramCacheKey()!==keyBefore,'key chains the previous one');
      {
        // a previous patch with its own key function is re-read on every call
        const dyn=new T.MeshStandardMaterial();let ver=1;
        dyn.onBeforeCompile=()=>{};dyn.customProgramCacheKey=()=>'dyn'+ver;
        S.detail(dyn,'arch');const k1=dyn.customProgramCacheKey();ver=2;
        check(k1.startsWith('dyn1')&&dyn.customProgramCacheKey().startsWith('dyn2'),'previous key function is called on every read');
      }
      const copy=via.clone();copy.onBeforeCompile=viaPatch;
      check(!copy.userData.dtl===false,'clone keeps dtl config');
      S.redetail(copy);
      const im2=new T.InstancedMesh(new T.BoxGeometry(),via,2),im3=new T.InstancedMesh(new T.BoxGeometry(),copy,2);
      im2.setMatrixAt(0,new T.Matrix4());im2.setMatrixAt(1,new T.Matrix4().makeTranslation(1.5,0,0));im3.setMatrixAt(0,new T.Matrix4().makeTranslation(0,1.5,0));im3.setMatrixAt(1,new T.Matrix4().makeTranslation(1.5,1.5,0));
      show(im2,im3);
      const fab=new T.MeshStandardMaterial({vertexColors:false});
      fab.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\n transformed.x+=0.;');sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\\n diffuseColor.rgb*=vec3(.99);');};
      S.family(fab,'wall.velvet',{maps:false});
      const fb=new T.Mesh(new T.BoxGeometry(),fab);
      show(fb);
      // glass and frosted glass
      show(new T.Mesh(new T.BoxGeometry(),S.family(new T.MeshStandardMaterial(),'glass')),new T.Mesh(new T.BoxGeometry(),S.family(new T.MeshStandardMaterial(),'glass',{frosted:true})));
      // --- 3a-5 chamfer: counts, unit normals, outward winding, CPU bake
      const full=S.chamferBox('full'),top=S.chamferBox('top');
      check(full.index.count/3===44&&full.attributes.position.count===96,'full chamfer counts');
      check(top.index.count/3===20,'top chamfer count '+top.index.count/3);
      check(S.chamferBox('full')===full&&full.userData.shared===true&&top.userData.shared===true,'chamfer geometry shared');
      const winding=(geo,dk)=>{
        const P=geo.attributes.position,N=geo.attributes.normal,I=geo.attributes.inset,idx=geo.index;let bad=0,badNormal=0;
        const pos=i=>[0,1,2].map(a=>{const v=P.getComponent(i,a);return v-Math.sign(v)*(I?I.getComponent(i,a):0)*dk;});
        for(let i=0;i<N.count;i++)if(Math.abs(Math.hypot(N.getX(i),N.getY(i),N.getZ(i))-1)>1e-5)badNormal++;
        for(let t=0;t<idx.count;t+=3){
          const [a,b,c]=[idx.getX(t),idx.getX(t+1),idx.getX(t+2)].map(pos),u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]);
          const cr=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],n=[N.getX(idx.getX(t)),N.getY(idx.getX(t)),N.getZ(idx.getX(t))];
          const ctr=a.map((v,i)=>(v+b[i]+c[i])/3);
          if(cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]<=0||cr[0]*ctr[0]+cr[1]*ctr[1]+cr[2]*ctr[2]<=0)bad++;
        }
        return {bad,badNormal};
      };
      const wf=winding(full,.1),wt=winding(top,.1);
      check(wf.bad===0&&wf.badNormal===0,'full chamfer winding '+JSON.stringify(wf));
      check(wt.bad===0&&wt.badNormal===0,'top chamfer winding '+JSON.stringify(wt));
      const ext=(geo,nrm,axis)=>{let m=0;const N=geo.attributes.normal,P=geo.attributes.position;for(let i=0;i<N.count;i++)if(Math.abs(N.getX(i)-nrm[0])+Math.abs(N.getY(i)-nrm[1])+Math.abs(N.getZ(i)-nrm[2])<1e-4)m=Math.max(m,Math.abs(P.getComponent(i,axis)));return m;};
      const cb=S.chamferBake(40,.05,.3,.02);
      check(cb.index.count/3===44&&!cb.attributes.inset,'bake 44 triangles');
      check(Math.abs(ext(cb,[0,1,0],2)-.13)<1e-4,'long-edge bevel .02 in z '+ext(cb,[0,1,0],2));
      check(Math.abs(ext(cb,[0,0,1],1)-.005)<1e-4,'long-edge bevel .02 in y '+ext(cb,[0,0,1],1));
      const cb2=S.chamferBake(40,.03,.3,.02);
      check(Math.abs(ext(cb2,[0,0,1],1)-(.015-.42*.03))<1e-4,'thin axis clamps to 42 percent '+ext(cb2,[0,0,1],1));
      // finishByTint and jitter
      const fm=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),3),before=fm.geometry;
      [0xc5833b,0x150f22,0x336699].forEach((c,i)=>{fm.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0));fm.setColorAt(i,new T.Color(c));});
      S.finishByTint(fm,{metal:[0xc5833b],gloss:[0x150f22]});
      const af=fm.geometry.attributes.aFinish.array;
      check(fm.geometry!==before&&af.length===12&&Math.abs(af[0]-.85)<1e-6&&af[3]===1&&Math.abs(af[4]-.1)<1e-6&&af[8]===0&&af[11]===0,'finishByTint '+Array.from(af).join());
      const j1=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),4),j2=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),4);
      for(const j of [j1,j2])for(let i=0;i<4;i++){j.setMatrixAt(i,new T.Matrix4().makeTranslation(i*1.7,i*.3,i*2.1));j.setColorAt(i,new T.Color(0x887766));}
      S.jitter(j1);S.jitter(j2);
      const same=[...j1.instanceColor.array].every((v,i)=>v===j2.instanceColor.array[i]),moved=j1.instanceColor.array[0]!==new T.Color(0x887766).r;
      check(same&&moved,'jitter deterministic and changes colour');
      // --- 3a-2 settle
      const sg=new T.Group();
      const basic=new T.MeshBasicMaterial(),sprite=new T.SpriteMaterial(),pts=new T.PointsMaterial(),line=new T.LineBasicMaterial(),std=new T.MeshStandardMaterial();
      sg.add(new T.Mesh(new T.BoxGeometry(),basic),new T.Sprite(sprite),new T.Points(new T.BufferGeometry(),pts),new T.Line(new T.BufferGeometry(),line),new T.Mesh(new T.BoxGeometry(),std));
      S.settle(sg);S.settle(sg);
      check(!basic.toneMapped&&!sprite.toneMapped&&!pts.toneMapped&&!line.toneMapped&&std.toneMapped,'settle');
      // --- 3a-7 trim baker
      const parts=[
        b=>b.box(0xffffff,'matte',0,.5,0,1,1,1,.3),
        b=>b.chamfer(0xccaa66,'metal',2,.5,0,1,1,2,.05,.4),
        b=>b.cyl(0xffffff,'glow',4,.5,0,.2,1,10,.1),
        b=>b.lathe([[0,0],[.1,0],[.12,.3],[0,.4]],0xffffff,'matte',5,0,0,1,1,1,8),
        b=>b.sweep('cornice',0xffffff,'matte',-5,2,0,3,.6),
        b=>b.arch(0xccaa66,'metal',-3,2,0,3,.6,.2,.3,0,.03),
        b=>b.archPlane('niche',0xffffff,-8,0,0,2,3,.6,0),
        b=>b.quad('flute',0xffeecc,8,1,0,1,2,.5)
      ];
      const all=baker('t');for(const p of parts)p(all);
      const tg=all.build(scene);
      check(tg.children.length===3&&tg.children.map(m=>m.name).sort().join()==='trim:t:glow,trim:t:matte,trim:t:metal','baker emits three meshes '+tg.children.map(m=>m.name));
      let sum=0;for(const p of parts){const one=baker('o');p(one);const g=one.build(null);for(const m of g.children)sum+=m.geometry.index.count;}
      const total=tg.children.reduce((a,m)=>a+m.geometry.index.count,0);
      check(sum===total,'index counts '+sum+' vs '+total);
      let nan=0,pieces=0;
      for(const m of tg.children){for(const k of ['position','normal','uv','color'])for(const v of m.geometry.attributes[k].array)if(!Number.isFinite(v))nan++;pieces+=m.userData.pieces.length/6;check(!!m.geometry.boundingSphere,'bounding sphere');}
      check(nan===0,'trim NaN');
      check(pieces===parts.length,'pieces length '+pieces);
      const bad2=baker('w');parts.forEach(p=>p(bad2));
      const wg=bad2.build(null);let badTri=0;
      for(const m of wg.children){const P=m.geometry.attributes.position,Nn=m.geometry.attributes.normal,I=m.geometry.index;
        for(let t=0;t<I.count;t+=3){const [a,b2,c]=[0,1,2].map(k=>I.getX(t+k)),pa=[0,1,2].map(i=>P.getComponent(a,i)),pb=[0,1,2].map(i=>P.getComponent(b2,i)),pc=[0,1,2].map(i=>P.getComponent(c,i));
          const u=pb.map((v,i)=>v-pa[i]),w=pc.map((v,i)=>v-pa[i]),cr=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
          const n=[0,1,2].map(i=>Nn.getComponent(a,i)+Nn.getComponent(b2,i)+Nn.getComponent(c,i));
          if(cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]<-1e-9)badTri++;}}
      check(badTri===0,'trim triangles wind with their normals: '+badTri);
      const sw=baker('s');for(const k of ['skirting','dado','cornice','cove','rail'])sw.sweep(k,0xffffff,'matte',0,0,0,1,0);
      let sweepBad=0;{const g=sw.build(null).children[0],P=g.geometry.attributes.position,Nn=g.geometry.attributes.normal,I=g.geometry.index;
        for(let t=0;t<I.count;t+=3){const [a,b2,c]=[0,1,2].map(k=>I.getX(t+k)),pa=[0,1,2].map(i=>P.getComponent(a,i)),pb=[0,1,2].map(i=>P.getComponent(b2,i)),pc=[0,1,2].map(i=>P.getComponent(c,i));
          const u=pb.map((v,i)=>v-pa[i]),w=pc.map((v,i)=>v-pa[i]),cr=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],n=[0,1,2].map(i=>Nn.getComponent(a,i));
          if(cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]<0)sweepBad++;}}
      check(sweepBad===0,'sweep profiles face outward '+sweepBad);
      // solid uv samples an opaque tile
      const solidBaker=baker('u');solidBaker.box(0xffffff,'matte',0,0,0,1,1,1);
      const sm=solidBaker.build(null).children[0],uv=sm.geometry.attributes.uv,ac=atlas().image.getContext('2d');
      const px=ac.getImageData(Math.floor(uv.getX(0)*1024),Math.floor(uv.getY(0)*1024),1,1).data;
      check(px[3]===255,'solid tile alpha '+px[3]);
      check(atlas()===atlas()&&S.isShared(atlas())&&atlas().image.width===1024&&TILE.stripe===15,'atlas');
      // region chunks
      const rb=baker('r');rb.box(0xffffff,'matte',-3,0,0,1,1,1);rb.box(0xffffff,'matte',3,0,0,1,1,1);
      const rg=rb.build(null,{region:(x)=>x>0?'e':'w'});
      check(rg.children.filter(m=>m.name==='trim:r:matte').length===2,'region chunks');
      // trim meshes render
      const tg2=all.build(null);show(tg2);
      // --- 3a-8 lures
      {let ok=true;try{lures(new T.Group()).trail('empty',[]);}catch(e){ok=false;}check(ok,'lures trail with zero points does not throw');}
      const lg=new T.Group(),lu=lures(lg);
      lu.add('a',1,.5,2);lu.add('b',-1,.5,2);
      lu.trail('a',Array.from({length:60},(_,i)=>[i*.55,0]));
      const pointsMesh=lg.children.find(o=>o.isPoints),prints=lg.children.find(o=>o.isInstancedMesh);
      check(!!pointsMesh&&!!prints&&prints.count===40&&pointsMesh.geometry.drawRange.count===2,'lures built '+prints?.count);
      const amber=new T.Color(0xffd17b),mint=new T.Color(0x7bffec),col=pointsMesh.geometry.attributes.color;
      check(Math.abs(col.getX(0)-amber.r)<1e-5,'lure amber');
      lu.draw(1);const o1=pointsMesh.material.opacity;lu.draw(2);
      check(o1>=.36&&o1<=.8&&pointsMesh.material.toneMapped===false&&prints.material.toneMapped===false,'lure draw');
      lu.found('a');
      check(Math.abs(col.getX(0)-mint.r)<1e-5&&Math.abs(col.getX(1)-amber.r)<1e-5,'lure found recolours one');
      show(lg);
      return {issues,notes,counts};
    };`,resolveDir:import.meta.dirname},
  platform:'browser',write:false,bundle:true,nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean)
});
const swift=['--enable-unsafe-swiftshader','--use-angle=swiftshader'],metal=['--enable-gpu','--use-angle=metal'];
let result,errors=[];
for(const args of process.env.ARC_SWIFT?[swift]:[metal,swift]){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args});
  try{
    const page=await browser.newPage();errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400));});
    page.on('pageerror',e=>errors.push('pageerror '+e.message));
    await page.addScriptTag({content:outputFiles[0].text});
    result=await page.evaluate(()=>window.run());
  }finally{await browser.close();}
  if(!result.noGL)break;
}
assert.ok(!result.noGL,'WebGL 2 unavailable in the test browser');
assert.deepEqual(errors,[],'console errors');
assert.deepEqual(result.issues,[]);
// Copy lint: the drinks carousel keeps no stemmed-glass vocabulary.
assert.ok(!/bottle|cocktail|cork|goblet|wine|liquor/i.test(readFileSync(new URL('./scene/salon.js',import.meta.url),'utf8')),'salon.js still has bottle or drink vocabulary');
for(const n of result.notes)console.log(n);
console.log('PASS surface:',result.counts.join(','),'textures per rebuild cycle');
