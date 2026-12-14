// Use station's pinned Three.js and esbuild. No runtime module fetching.
const {readFileSync,writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const esbuild=require('node:module').createRequire(resolve(__dirname,'../station/package.json'))('esbuild');
process.chdir(__dirname);
const read=p=>readFileSync(p,'utf8');
const out='../../prismet-site/pages/arcade/prism-shift';
const target=['safari16.4','chrome110','firefox117'];
const [bundle]=esbuild.buildSync({
  absWorkingDir:__dirname,entryPoints:['main.js'],bundle:true,minify:true,format:'iife',write:false,target,
  nodePaths:[resolve('../station/node_modules'),...(process.env.NODE_PATH||'').split(':').filter(Boolean)],
  mangleProps:/^local$/,mangleCache:{local:'localMatrix'}
}).outputFiles;
// Match station's handling of GLSL and long decimals for the public identifier check.
const js=bundle.text.replace(/\b(?:10000000000000001e-(?:32|36)|0\.\d{17})\b/g,value=>{
  const short=Number(value).toExponential();
  if(Number(value)!==Number(short))throw Error('Precision loss');
  return short;
});
const css=esbuild.transformSync(read('style.css'),{loader:'css',minify:true,target}).code;
const notices=['THREE-LICENSE.txt','OFL.txt'].map(n=>read('../station/media/'+n)).join('\n').replaceAll('--','- -');
writeFileSync(out+'.html',(read('index.html')+'<!--\n'+notices+'\n-->\n').replace(/[ \t]+$/gm,''));
writeFileSync(out+'.js',js.replace(/[ \t]+$/gm,'').replace(/^ +\t/gm,'\t'));
writeFileSync(out+'.css',css);
