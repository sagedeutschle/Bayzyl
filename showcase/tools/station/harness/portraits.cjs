// Host portraits, headless, GPU (ANGLE/Metal). Run from tools/station:
//   CHROMIUM=... node harness/portraits.cjs            # contact sheet + 24 solos at 1280x800 -> qa/portraits/
//   CHROMIUM=... node harness/portraits.cjs sheet      # sheet only (6x4 cells of 286 px)
//   CHROMIUM=... node harness/portraits.cjs solo fox,street,cube    # chosen ids only (ids are keys of scene/hosts.js cast)
const pw=require('playwright'),esbuild=require('esbuild'),fs=require('fs');
const mode=process.argv[2]||'all',only=(process.argv[3]||'').split(',').filter(Boolean);
fs.mkdirSync('qa/portraits',{recursive:true});
(async()=>{
const code=`
import * as T from 'three';
import {plush} from './scene/host-kit';
import {stars} from './scene/host-stars';
import {wingCast,wings} from './scene/host-wings';
import {shopCast,shops} from './scene/host-shops';
const cast={street:['Mookie','Cat',0x25233a,0x267491],atrium:['Reynard','Fox',0xf57029,0x782044],...wingCast,...shopCast};
const design=id=>wingCast[id]?wings:shopCast[id]?shops:stars;
const ONLY=${JSON.stringify(only)},MODE=${JSON.stringify(mode)};
const ids=Object.keys(cast).filter(id=>!ONLY.length||ONLY.includes(id));
function rig(w,h){
  const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});gl.setSize(w,h);gl.setPixelRatio(1);gl.setClearColor(0x0c192f);
  const scene=new T.Scene();scene.add(new T.HemisphereLight(0xffedec,0x8245b8,2.05));
  for(const [c,p,x,y,z] of [[0xffdda0,2.38,-4,8,2],[0x998bff,1.8,2,4,-6]]){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
  return {gl,scene};
}
window.names=ids.map(id=>[cast[id][0],id]);
if(MODE==='all'||MODE==='sheet'){
  const cols=6,rows=Math.ceil(ids.length/cols),s=286,{gl,scene}=rig(cols*s,rows*s);
  const camera=new T.OrthographicCamera(0,cols*2.53,0,-rows*2.53,.1,50);camera.position.z=8;
  ids.forEach((id,i)=>{const {root,tick}=plush(id,cast[id],design(id));scene.add(root);
    root.position.set((i%cols+.5)*2.53,-Math.floor(i/cols)*2.53-2.205,0);tick(.9,.055,0,.13);root.rotation.y=.16});
  gl.render(scene,camera);
  const panel=document.createElement('canvas');panel.width=cols*s;panel.height=rows*s;const ctx=panel.getContext('2d');ctx.drawImage(gl.domElement,0,0);
  ctx.fillStyle='#fff6d9';ctx.font='bold '+Math.floor(s*.054)+'px sans-serif';ctx.textAlign='center';
  ids.forEach((id,i)=>ctx.fillText(cast[id][0],(i%cols+.5)*s,(Math.floor(i/cols)+.965)*s));
  window.sheet=panel.toDataURL('image/png').split(',')[1];
}
window.solo=id=>{
  const {gl,scene}=rig(1280,800),{root,tick}=plush(id,cast[id],design(id));scene.add(root);tick(.9,.055,0,.13);root.rotation.y=.35;
  const box=new T.Box3().setFromObject(root),c=box.getCenter(new T.Vector3()),h=box.max.y-box.min.y;
  const cam=new T.PerspectiveCamera(28,1.6,.1,50),d=h*.5/Math.tan(cam.fov*Math.PI/360)*1.18;
  cam.position.set(c.x,c.y+h*.04,c.z+d);cam.lookAt(c);gl.render(scene,cam);
  const out=gl.domElement.toDataURL('image/png').split(',')[1];scene.remove(root);gl.dispose();return out;
};
window.ids=ids;
`;
const {outputFiles}=await esbuild.build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,platform:'browser',write:false});
const b=await pw.chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:800}});
 p.on('pageerror',e=>console.error(e.message,e.stack?.slice(0,320)));
 await p.addScriptTag({content:outputFiles[0].text});
 const ids=await p.evaluate(()=>window.ids);
 if(mode==='all'||mode==='sheet'){fs.writeFileSync('qa/portraits/sheet.png',Buffer.from(await p.evaluate(()=>window.sheet),'base64'));}
 if(mode==='all'||mode==='solo')for(const id of ids)fs.writeFileSync('qa/portraits/'+id+'.png',Buffer.from(await p.evaluate(i=>window.solo(i),id),'base64'));
 console.log(ids.length,'hosts');
}finally{await b.close()}
})();
