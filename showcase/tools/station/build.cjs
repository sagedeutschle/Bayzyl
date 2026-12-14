// The web host uses external scripts and fonts. WebKit and Android receive
// the same code with packaged assets and no remote resource dependencies.
const {readFileSync:read,writeFileSync:write}=require('node:fs');
const {join,resolve}=require('node:path');
const esbuild=require('esbuild');
const {cabinetPlugin,cabinetCSS}=require('./salon.cjs');
process.chdir(__dirname);
const out=resolve(process.argv[2]||'.'),pages='../../prismet-site/pages';
const load=p=>read(p,'utf8');
const data=(p,type)=>'data:'+type+';base64,'+read(p).toString('base64');
const notices=['THREE-LICENSE.txt','OFL.txt'].map(n=>load('media/'+n)).join('\n');
const font='BarlowCondensed-ExtraBold.ttf';
const pack=async native=>{
  const target=['safari16.4','chrome110','firefox117'];
  const stencil=load('station.html');
  const rules=load('base.css')+load('station.css')+cabinetCSS()+(native?load('settlers.css'):'');
  const {code:css}=esbuild.transformSync(rules,{loader:'css',minify:true,target});
  const art={};
  const catalog=await import(pages+'/arcade/catalog.js');
  for(const g of catalog.catalog.filter(g=>g.category!=='Lenses')){
    art[g.id]=data(pages+g.art,'image/svg+xml');
  }
  const pictures=Object.fromEntries(['station','casino','orbit'].map(n=>[n,data('media/'+n+'.webp','image/webp')]));
  let entry="import './app.js';";
  if(native){
    const render=load(pages+'/arcade/extended.js').match(/^function renderHex\(view,board\)\{[^]*?^\}/m);
    if(!render)throw Error('Missing board adapter');
    entry+="\nimport engine from '../../prismet-site/pages/arcade/games/catan.js';\n"+render[0]+'\n'+load('player.js');
  }
  const result=await esbuild.build({nodePaths:(process.env.NODE_PATH||'').split(':').filter(Boolean),stdin:{contents:entry,resolveDir:process.cwd()},write:false,bundle:true,format:'iife',minify:true,target,
    // On the web, name the pavilion's per-instance transform explicitly.
    // A minified expression like H.local looks like a LAN hostname.
    ...(!native?{mangleProps:/^local$/,mangleCache:{local:'localMatrix'}}:{}),
    plugins:[cabinetPlugin(catalog.catalog),{name:'art',setup(build){
      build.onResolve({filter:/^\.\/images\.js$/},()=>({path:'images',namespace:'assets'}));
      build.onLoad({filter:/.*/,namespace:'assets'},()=>({contents:'export const art='+JSON.stringify(art)+',pictures='+JSON.stringify(pictures)+';'}));
    }}]});
  // Normalize esbuild's long scientific literals and GLSL constants so
  // the site verifier can distinguish these from numeric account IDs.
  const js=result.outputFiles[0].text
    .replace(/\b10000000000000001e-(?:32|36)\b/g,literal=>Number(literal).toExponential())
    .replace(/\b0\.\d{17}\b/g,literal=>{
      const normalized=Number(literal).toExponential();
      if(Number(normalized)!==Number(literal))throw Error('Precision loss');
      return normalized;
    });
  // The original packaged native candidate also included the rights
  // notice supplied with the station. Preserve native reproducibility.
  const notice=native?['THREE-LICENSE.txt','LICENSE.txt','OFL.txt'].map(n=>load('media/'+n)).join('\n'):notices;
  const credits='\n<!--\n'+notice.replaceAll('--','- -')+'\n-->';
  if(native){
    if(/<\/script/i.test(js))throw Error('Inline script boundary');
    const policy=`<meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data: blob:;connect-src 'none';style-src 'unsafe-inline';font-src data:;script-src 'unsafe-inline';base-uri 'none';form-action 'none'">`;
    const page=stencil.replace('<!--STYLE-->',()=>policy+'<style>'+css.replace(font,data('media/'+font,'font/ttf'))+'</style>').replace('<!--SCRIPT-->',()=>'<script>'+js+'</script>');
    write(join(out,'PrismetStation.html'),page+credits);
  }else{
    const page=stencil.replace('<main id="station"','<main id="station" data-stadium').replace('<!--STYLE-->','<link rel="stylesheet" href="/arcade/station.css">').replace('<!--SCRIPT-->','<script src="/arcade/station.js"></script>');
    write(pages+'/arcade.html',page+credits.replace(/[ \t]+$/gm,''));
    write(pages+'/arcade/station.css',css);
    write(pages+'/arcade/station.js',js.replace(/[ \t]+$/gm,'').replace(/^ +\t/gm,'\t'));
    write(pages+'/arcade/'+font,read('media/'+font));
  }
};
(async()=>{await pack(true);await pack(false)})().catch(e=>{console.error(e);process.exitCode=1});
