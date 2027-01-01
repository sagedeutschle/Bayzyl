// Isolated loopback origin for the overhaul worktree. Never uses 49714.
//   node harness/local.mjs --serve                       # stay up, print ARC_BASE
//   node harness/local.mjs launch.test.mjs web           # run a test file against it, then exit
// Serves prismet-site/pages (arcade.html, /arcade/*, /art, /prismet-mark.svg), prismet-site/src (site.js/css) and
// showcase/assets/fonts. Sends the production CSP (script-src 'self') except frame-ancestors 'self' so the embedded Library check can run.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {catalog} from '../../../prismet-site/pages/arcade/catalog.js';
const here=import.meta.dirname,site=resolve(here,'../../../prismet-site'),pages=site+'/pages',assets=resolve(here,'../../..');
const games=catalog.filter(g=>g.category!=='Lenses');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
const csp="default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data: https:; connect-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none';";
const server=createServer(async(req,res)=>{
  try{
    let path=new URL(req.url,'http://127.0.0.1/').pathname;
    if(path==='/arcade'||path==='/arcade/')path='/arcade.html';
    if(games.some(g=>g.href===path))path='/arcade/game.html';
    if(path==='/api/arcade/config'){res.writeHead(200,{'content-type':'application/json'});res.end('{"syncAvailable":false}');return}
    if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
    let folder=pages;
    if(path==='/site.js'||path==='/site.css')folder=site+'/src';
    else if(path.startsWith('/assets/fonts/'))folder=assets;
    else if(!(path==='/arcade.html'||path.startsWith('/arcade/')||path.startsWith('/art/')||path==='/prismet-mark.svg'))throw Error(path);
    const type=mime[extname(path)];
    if(!type||path.includes('..'))throw Error(path);
    const bytes=await readFile(folder+path);
    res.writeHead(200,{'content-type':type,'cache-control':'no-cache','content-security-policy':csp,'x-content-type-options':'nosniff'});res.end(bytes);
  }catch{console.error('missing',req.url.slice(0,90));res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1',()=>{
  const {port}=server.address();
  if(port===49714)throw Error('refusing 49714');
  const base='http://127.0.0.1:'+port+'/arcade';
  console.log('ARC_BASE='+base);
  if(process.argv[2]==='--serve')return;
  const env={...process.env,ARC_BASE:base,ARC_QA:process.env.ARC_QA||resolve(here,'launch')};
  const run=spawn(process.execPath,[resolve(here,'..',process.argv[2]),...process.argv.slice(3)],{env,stdio:'inherit',cwd:resolve(here,'..')});
  run.on('exit',n=>{process.exitCode=n;server.close()});
});
