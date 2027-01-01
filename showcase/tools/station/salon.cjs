// Build the same cabinet controllers for both the station and its private
// dashboard host. Only game rules, the board renderers and local art travel.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const dir=path.resolve(__dirname,'../../prismet-site/pages/arcade');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
function cut(s,from,to){
  const a=s.indexOf(from),b=s.indexOf(to,a+1);
  if(a===-1||b===-1)throw new Error('Missing Arcade source boundary '+from);
  return s.slice(a,b);
}
function cabinetPlugin(games){
  const extended=read('extended.js');
  const renderers=cut(extended,'function bindAction(','const flatCells=');
  const constants=cut(extended,'const KEYED =','let storage;');
  const bindings=[];
  for(const g of games){
    if(g.category==='Lenses')continue;
    if(!g.portable)bindings.push(g.id);
  }
  const sources={
    'play-set':bindings.map((id,i)=>'import g'+i+' from "./games/'+id+'.js";').join('\n')+
      '\nexport const rules={'+bindings.map((id,i)=>JSON.stringify(id)+':g'+i).join(',')+'};',
    'play-board':read('../../../tools/station/board.js').replace('/* SHARED_RENDERERS */',()=>constants+renderers)
      .replace('repeat(${view.columns},minmax(40px,1fr))','repeat(${view.columns},minmax(0,1fr))')
  };
  return {name:'prismet-cabinets',setup(build){
    build.onResolve({filter:/^play-(set|board)$/},a=>({path:a.path,namespace:'cabinets'}));
    build.onLoad({filter:/.*/,namespace:'cabinets'},a=>({contents:sources[a.path],resolveDir:dir}));
  }};
}
function cabinetCSS(){
  const rules=read('arcade.css');
  const board=cut(rules,'.game-board {','@keyframes won-glow')+
    cut(rules,'@keyframes won-glow','@keyframes sheen').trim()+'\n'+rules.match(/@keyframes sheen .+/)[0]+
    cut(rules,'/* ── the three portable boards','/* ── widths');
  // Prefix both selectors and animation names. Avoid leaking the game's
  // playing-card, button or tile rules onto the host's own controls.
  const frames=[];
  let scoped=board.replace(/@keyframes ([\w-]+) .+/g,(rule,name)=>{frames.push([name,rule]);return '';});
  let result='.pa-frame{'+scoped+'}\n'+frames.map(f=>f[1]).join('\n');
  for(const [name]of frames) result=result.replaceAll('animation:'+name+' ','animation:pa-'+name+' ').replaceAll('@keyframes '+name+' ','@keyframes pa-'+name+' ');
  return esbuild.transformSync(result,{loader:'css',minify:true,supported:{nesting:false}}).code+read('../../../tools/station/salon.css');
}
module.exports={cabinetPlugin,cabinetCSS};
if(require.main===module)(async()=>{
  const {catalog}=await import(path.join(dir,'catalog.js'));
  const output=path.resolve(process.argv[2]);
  const result=await esbuild.build({entryPoints:[path.join(__dirname,'salon.js')],plugins:[cabinetPlugin(catalog)],bundle:true,
    write:false,minify:true,target:['safari16.4','chrome110','firefox117'],format:'esm',external:['three']});
  const js=result.outputFiles[0].text;
  if(/\b(?:fetch|WebSocket|eval)\(/.test(js))throw Error('Unexpected network or evaluation');
  fs.writeFileSync(path.join(output,'scene/game-floor.js'),js);
  fs.writeFileSync(path.join(output,'arcade.css'),cabinetCSS());
})().catch(e=>{console.error(e);process.exitCode=1});
