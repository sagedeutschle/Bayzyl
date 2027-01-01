// Optional private preview only. Never imported by the station bundle.
import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {isIPv4} from 'node:net';
import {networkInterfaces} from 'node:os';
import {extname,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {catalog} from '../../../prismet-site/pages/arcade/catalog.js';
import {createTable,moves,play} from './rules.js';

const seatTimeout=120000,maxRooms=64,maxBody=2048;
const secret=size=>randomBytes(size).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const nameKey=name=>name.normalize('NFC').toLowerCase();
class RequestError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
function requireThat(condition,status,message){
  if(!condition)throw new RequestError(status,message);
}

// Apply a request synchronously. Neither the claimed seat nor a client-side
// hand, stack or die value is an input to a game decision.
function apply(rooms,body){
  const {op,name,token,version,action,admission}=body;
  let id=body.room,room=rooms.get(id),seat,retry;
  const entering=op==='create'||op==='join';
  if(entering&&admission!==undefined){
    requireThat(typeof admission==='string'&&/^[0-9a-f]{48}$/.test(admission),400,'Invalid admission key.');
    retry={key:digest(admission),request:digest(JSON.stringify({op,name,room:id,game:body.game,ante:body.ante}))};
    // At most 64 × 4 live seats. Storing the proof on the seat handles
    // reindexing, leave and expiry without a second lifetime or lookup map.
    for(const [roomID,table] of rooms){
      const i=table.seats.findIndex(p=>p.retry?.key===retry.key);
      if(i<0)continue;
      requireThat(table.seats[i].retry.request===retry.request,409,'Admission details changed. Try again.');
      return snapshot(roomID,table,i,true);
    }
  }
  if(op==='create'){
    requireThat(rooms.size<maxRooms,503,'No free tables. Try again later.');
    do { id=secret(12); } while(rooms.has(id));
    room={game:body.game,ante:body.ante??5,seats:[],state:null,version:0};
  }
  requireThat(room,404,'Room closed or expired.');
  if(entering){
    requireThat(!room.state,409,'This game has started.');
    requireThat(room.seats.length<4,409,'This table is full.');
    // Validate lobby settings with the same rules as a local table. The
    // empty second seat is a placeholder, never an actual player.
    let player;
    try { player=createTable(room.game,[name,'Seat'],room.ante).players[0]; }
    catch(err){throw new RequestError(400,err.message);}
    requireThat(!room.seats.some(p=>nameKey(p.name)===nameKey(player.name)),409,'That name is taken. Choose another.');
    seat=room.seats.length;
    room.seats.push({name:player.name,token:secret(24),retry});
    rooms.set(id,room);
  }else{
    seat=room.seats.findIndex(p=>p.token===token);
    requireThat(seat>=0,403,'This seat is no longer connected.');
    if(op==='leave'){
      if(seat===0){rooms.delete(id);room.seats=[];}
      else room.seats.splice(seat,1);
      room.state=null;
      seat=-1;
    }else if(op!=='poll'){
      requireThat(['move','start','rematch'].includes(op),400,'Unknown room action.');
      requireThat(room.version===version,409,'The table changed. Refresh your turn.');
      if(op==='move'){
        const state=room.state;
        requireThat(state&&moves(state).includes(action),409,'That move is unavailable.');
        if(action==='next')requireThat(seat===0,403,'Only the host can start the next round.');
        else requireThat(seat===state.turn,403,'Wait for your turn.');
        room.state=play(state,action);
      }else{
        requireThat(seat===0,403,'Only the host can start a game.');
        requireThat(room.seats.length>=2,409,'Wait for another player.');
        requireThat(op==='start'?!room.state:room.state?.phase==='over',409,'This game is still in progress.');
        room.state=createTable(room.game,room.seats.map(p=>p.name),room.ante);
      }
    }
  }
  if(op!=='poll'){
    room.version++;
    room.lastAction=room.state?(op==='move'?action:op):null;
  }
  return snapshot(id,room,seat,entering);
}

function snapshot(id,room,seat,entering){
  if(seat>=0)room.seats[seat].expires=Date.now()+seatTimeout;
  return {room:id,...(entering?{token:room.seats[seat].token}:{}),version:room.version,
    seat,host:seat===0,game:room.game,ante:room.ante,names:room.seats.map(p=>p.name),
    state:room.state,lastAction:room.lastAction};
}

async function parseBody(req){
  requireThat(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||''),415,'Expected JSON.');
  requireThat(Number(req.headers['content-length']||0)<=maxBody,413,'Request too large.');
  const chunks=[];
  let size=0;
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    requireThat(size<=maxBody,413,'Request too large.');
    chunks.push(chunk);
  }
  let body;
  try { body=JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new RequestError(400,'Invalid JSON.'); }
  requireThat(body&&typeof body==='object'&&!Array.isArray(body),400,'Expected a room request.');
  return body;
}

const site=resolve(import.meta.dirname,'../../../prismet-site');
const games=new Set(catalog.filter(g=>g.category!=='Lenses').map(g=>g.href));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css',
  '.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2'};
function asset(path){
  if(path==='/friends-client.js')return resolve(import.meta.dirname,'room-client.js');
  if(['/','/arcade','/arcade/'].includes(path))return site+'/pages/arcade.html';
  if(games.has(path))return site+'/pages/arcade/game.html';
  if(/^\/arcade\/(?:[\w-]+\.(?:js|css)|(?:library|gravball|prism-shift)\.html|BarlowCondensed-ExtraBold\.ttf|gravball-sky\.webp|games\/[\w-]+\.js|art\/[\w-]+\.svg)$/.test(path))return site+'/pages'+path;
  if(/^\/art\/(?:castle-[\w-]+|folio-spine|public-pages)\.(?:css|webp)$/.test(path)||path==='/prismet-mark.svg')return site+'/pages'+path;
  if(/^\/assets\/fonts\/[\w-]+\.woff2$/.test(path))return site+'/..'+path;
  if(path==='/site.css'||path==='/site.js')return site+'/src'+path;
  throw new RequestError(404,'Not found.');
}
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

export async function startServer({host='127.0.0.1',port=0}={}){
  const privateIP=isIPv4(host)&&/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
  if(host!=='127.0.0.1'&&!(privateIP&&Object.values(networkInterfaces()).flat().some(i=>i.address===host&&!i.internal)))
    throw Error('Use 127.0.0.1 or a private IPv4 address assigned to this computer.');
  if(!Number.isInteger(port)||port<0||port>65535||port===49714)throw Error('Invalid or reserved port.');
  const rooms=new Map();
  // One active tab cannot keep a disconnected player in the game. Sweep
  // before dispatch so a late move cannot use an expired seat or revision.
  function expire(){
    const now=Date.now();
    for(const [id,room] of rooms){
      if(room.seats[0].expires<=now){rooms.delete(id);continue;}
      if(room.seats.some(p=>p.expires<=now)){
        room.seats=room.seats.filter(p=>p.expires>now);
        room.state=null;
        room.lastAction=null;
        room.version++;
      }
    }
  }
  const server=createServer({requestTimeout:10000,headersTimeout:8000},async(req,res)=>{
    const send=(status,data,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','Content-Security-Policy':csp,
        'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
      res.end(type==='application/json'?JSON.stringify(data):data);
    };
    try {
      const origin=new URL('http://'+host+':'+server.address().port);
      requireThat(req.headers.host===origin.host,403,'Wrong preview address.');
      if(req.headers.origin!==undefined||req.method==='POST')
        requireThat(req.headers.origin===origin.origin,403,'Use the preview address.');
      if(req.url==='/friends'){
        requireThat(req.method==='POST',405,'Use POST.');
        const body=await parseBody(req);
        expire();
        return send(200,apply(rooms,body));
      }
      requireThat(req.method==='GET'||req.method==='HEAD',405,'Use GET.');
      const path=req.url.split('?')[0];
      if(path==='/api/arcade/config')return send(200,{syncAvailable:false});
      if(path==='/favicon.ico')return send(204,'','image/x-icon');
      const file=asset(path);
      let data=await readFile(file);
      if(file.endsWith('/arcade.html')){
        const station='<script src="/arcade/station.js"></script>';
        data=data.toString('utf8').replace(station,'<script src="/friends-client.js"></script>'+station);
      }
      send(200,data,mime[extname(file)]);
    }catch(err){
      if(!req.complete){req.resume();res.setHeader('Connection','close');}
      if(err instanceof RequestError)return send(err.status,{error:err.message});
      if(err.code==='ENOENT')return send(404,{error:'Not found.'});
      send(500,{error:'Preview unavailable.'});
    }
  });
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,host,()=>{server.off('error',reject);resolve();});
  });
  const sweep=setInterval(expire,60000).unref();
  server.once('close',()=>{clearInterval(sweep);rooms.clear();});
  return server;
}

if(import.meta.main){
  const {values:{host,port}}=parseArgs({options:{host:{type:'string'},port:{type:'string',default:'0'}}});
  const server=await startServer({host,port:Number(port)});
  const address=server.address();
  console.log('http://'+address.address+':'+address.port+'/arcade');
}
