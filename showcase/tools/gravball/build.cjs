// Rebuild from the station toolchain. Production only serves these static files.
const {readFileSync,writeFileSync,copyFileSync}=require('node:fs');
const {resolve}=require('node:path');
const esbuild=require('node:module').createRequire(resolve(__dirname,'../station/package.json'))('esbuild');
process.chdir(__dirname);
const read=p=>readFileSync(p,'utf8'),media='../station/media/',out='../../prismet-site/pages/arcade/';
const target=['safari16.4','chrome110','firefox117'];
const generated=esbuild.buildSync({
  absWorkingDir:__dirname,entryPoints:['app/main.js'],bundle:true,minify:true,format:'iife',write:false,target,
  nodePaths:[resolve('../station/node_modules'),...(process.env.NODE_PATH||'').split(':').filter(Boolean)],
  mangleProps:/^local$/,mangleCache:{local:'localMatrix'}
});
// As in the station build, use scientific notation for long JS decimals so
// the site's identifier check can distinguish them from private account IDs.
const js=generated.outputFiles[0].text.replace(/\b(?:10000000000000001e-(?:32|36)|0\.\d{17})\b/g,value=>{
  const short=Number(value).toExponential();
  if(Number(value)!==Number(short))throw Error('Precision loss');
  return short;
});
const rules=['style','garage','stadium'].map(f=>read('app/'+f+'.css')).join('\n').replace('ORBIT_ART','gravball-sky.webp');
const css=esbuild.transformSync(rules,{loader:'css',minify:true,target}).code;
const notices=['THREE-LICENSE.txt','OFL.txt'].map(n=>read(media+n)).join('\n').replaceAll('--','- -');
writeFileSync(out+'gravball.html',(read('app/index.html')+'<!--\n'+notices+'\n-->\n').replace(/[ \t]+$/gm,''));
writeFileSync(out+'gravball.js',js.replace(/[ \t]+$/gm,'').replace(/^ +\t/gm,'\t'));
writeFileSync(out+'gravball.css',css);
copyFileSync(media+'orbit.webp',out+'gravball-sky.webp');
