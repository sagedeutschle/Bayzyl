import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {request} from 'node:http';
import {startServer} from './room-server.mjs';

async function preview(t){
  const server=await startServer();
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const {address,port}=server.address();
  assert.equal(address,'127.0.0.1');
  const origin='http://'+address+':'+port;
  function send(path,body,headers={}){
    return new Promise((resolve,reject)=>{
      const method=body===undefined?'GET':'POST';
      const req=request(origin+path,{method,headers},res=>{
        const data=[];
        res.on('data',chunk=>data.push(chunk));
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,data:Buffer.concat(data)}));
        res.on('error',reject);
      });
      req.on('error',reject);
      req.end(body);
    });
  }
  async function post(input,status=200){
    const res=await send('/friends',JSON.stringify(input),{origin,'Content-Type':'application/json'});
    assert.equal(res.status,status);
    assert.equal(res.headers['cache-control'],'no-store');
    assert.equal(res.headers['access-control-allow-origin'],undefined);
    const value=JSON.parse(res.data);
    if(status!==200)assert.deepEqual(Object.keys(value),['error']);
    return value;
  }
  return {origin,send,post};
}
const hostBody={op:'create',name:'Host',game:'duel',ante:20};
const admissionKey=()=>randomBytes(24).toString('hex');
const credentials=({room,token})=>({room,token});

test('preview serves only station assets, client and playable catalog routes',async t=>{
  const {send}=await preview(t);
  const home=await send('/arcade');
  assert.equal(home.status,200);
  assert.match(home.data.toString(),/<script src="\/friends-client.js"><\/script><script src="\/arcade\/station.js">/);
  assert.match(home.headers['content-security-policy'],/script-src 'self';/);
  assert.match(home.headers['content-security-policy'],/frame-ancestors 'none'/);
  for(const [path,file,mime] of [
    ['/friends-client.js','./room-client.js','text/javascript'],
    ['/arcade/station.js','../../../prismet-site/pages/arcade/station.js','text/javascript'],
    ['/arcade/station.css','../../../prismet-site/pages/arcade/station.css','text/css']
  ]){
    const res=await send(path);
    assert.equal(res.status,200,path);
    assert.equal(res.headers['content-type'].split(';')[0],mime);
    assert.ok(res.data.equals(await readFile(new URL(file,import.meta.url))),path);
  }
  for(const path of ['/arcade/BarlowCondensed-ExtraBold.ttf',
      '/arcade/library.html','/arcade/chess','/arcade/games/chess.js','/arcade/art/chess.svg',
      '/arcade/gravball.html','/arcade/prism-shift.html','/site.css','/assets/fonts/HankenGrotesk.woff2']){
    const res=await send(path);
    assert.equal(res.status,200,path);
    assert.ok(res.data.length>0,path);
  }
  for(const path of ['/arcade/CONTRACT.md','/arcade/README','/friends/room-server.mjs',
      '/arcade/%2e%2e%2fpackage.json','/package.json','/arcade/station.js.map','/art/unknown.svg'])
    assert.equal((await send(path)).status,404,path);
  assert.equal((await send('/friends')).status,405);
});

test('blocks nonlocal binds, wrong origins and hosts, malformed or oversized requests',async t=>{
  for(const host of ['0.0.0.0','::','localhost','192.0.2.1','172.32.0.1','10.0.0.1.example'])
    await assert.rejects(startServer({host}),/private IPv4/);
  const {origin,send,post}=await preview(t);
  const good={origin,'Content-Type':'application/json'};
  for(const [headers,data,status] of [
    [{origin},'{}',415],[{'Content-Type':'application/json'},'{}',403],
    [{...good,origin:'https://example.org'},'{}',403],[{...good,host:'example.org'},'{}',403],
    [good,'{',400],[good,'[]',400],[good,'null',400],[good,'x'.repeat(2050),413],
    [{...good,'Transfer-Encoding':'chunked'},'x'.repeat(2050),413]
  ])assert.equal((await send('/friends',data,headers)).status,status);
  assert.equal((await send('/arcade',undefined,{host:'example.org'})).status,403);
  for(const bad of [{name:'<b>'},{name:''},{game:'other'},{ante:42}])await post({...hostBody,...bad},400);
});

test('seat tokens stay private, join cap is four and guests can leave',async t=>{
  const {post}=await preview(t);
  const host=await post(hostBody);
  assert.equal(host.lastAction,null);
  assert.match(host.room,/^[\w-]{16}$/);
  assert.match(host.token,/^[\w-]{32}$/);
  const key=credentials(host),join={op:'join',room:key.room};
  await post({...key,op:'start',version:1},409);
  await post({...join,name:'   hOsT  '},409);
  const a=await post({...join,name:'A'});
  await post({...join,name:'a'},409);
  const b=await post({...join,name:'B'});
  const c=await post({...join,name:'C'});
  assert.deepEqual(c.names,['Host','A','B','C']);
  assert.equal(c.seat,3);
  assert.equal(c.version,4);
  assert.equal(c.host,false);
  assert.equal(new Set([a.token,b.token,c.token,host.token]).size,4);
  await post({...join,name:'D'},409);
  await post({op:'poll',room:key.room},403);
  await post({op:'poll',room:key.room,token:(await post(hostBody)).token},403);
  const poll=await post({...key,op:'poll'});
  assert.equal(poll.token,undefined);
  for(const session of [host,a,b,c])assert.ok(!JSON.stringify(poll).includes(session.token));
  await post({...key,op:'start',version:1},409);
  await post({...credentials(a),op:'start',version:4},403);
  const started=await post({...key,op:'start',version:4});
  assert.equal(started.lastAction,'start');
  assert.equal(started.state.pot,80);
  await post({...join,name:'D'},409);
  assert.equal((await post({...credentials(a),op:'leave'})).seat,-1);
  await post({...credentials(a),op:'poll'},403);
  const updated=await post({...credentials(c),op:'poll'});
  assert.equal(updated.state,null);
  assert.equal(updated.lastAction,null);
  assert.equal(updated.seat,2);
  assert.deepEqual(updated.names,['Host','B','C']);
  await post({...key,op:'leave'});
  await post({...credentials(b),op:'poll'},404);
  await post({...join,name:'D'},404);
});

test('concurrent admission retries recover the same seats and latest match without replaying',async t=>{
  const {post}=await preview(t);
  const create={...hostBody,admission:admissionKey()};
  const [host,again]=await Promise.all([post(create),post(create)]);
  assert.ok(host.room===again.room&&host.token===again.token);
  assert.equal(again.version,1);
  const join={op:'join',name:'Sam',room:host.room,admission:admissionKey()};
  const [guest,recovered]=await Promise.all([post(join),post(join)]);
  assert.ok(guest.token===recovered.token);
  assert.equal(recovered.version,2);
  for(const name of ['Bo','Alex'])await post({op:'join',room:host.room,name});
  await post({...credentials(host),op:'start',version:4});
  const moved=await post({...credentials(host),op:'move',version:5,action:'roll'});
  for(const [input,initial] of [[create,host],[join,guest]]){
    const resumed=await post(input);
    assert.ok(resumed.token===initial.token);
    assert.equal(resumed.seat,initial.seat);
    assert.equal(resumed.version,moved.version);
    assert.equal(resumed.lastAction,'roll');
    assert.deepEqual(resumed.state,moved.state);
    assert.ok(!JSON.stringify(resumed).includes(input.admission));
  }
  await post({room:host.room,op:'move',version:6,token:create.admission,action:'hold'},403);
  await post({room:host.room,op:'poll',admission:join.admission},403);
});

test('invalid and mismatched admission keys cannot claim a seat or change a room',async t=>{
  const {post}=await preview(t);
  for(const admission of [null,0,[],{},'A'.repeat(48),'a'.repeat(47),'0'.repeat(49)])
    await post({...hostBody,admission},400);
  const create={...hostBody,admission:admissionKey()};
  const host=await post(create);
  for(const change of [{name:'Other'},{game:'blackjack'},{ante:5},{op:'join',room:host.room}])
    await post({...create,...change},409);
  const join={op:'join',room:host.room,name:'Guest',admission:admissionKey()};
  await post(join);
  await post({...join,name:'Another'},409);
  await post({...join,room:(await post(hostBody)).room},409);
  const current=await post({...credentials(host),op:'poll'});
  assert.equal(current.version,2);
  assert.deepEqual(current.names,['Host','Guest']);
  assert.ok(!JSON.stringify(current).includes(join.admission));
});

test('admissions follow seat reindexing and are removed on leave and timeout',async t=>{
  const {post}=await preview(t);
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const create={...hostBody,admission:admissionKey()};
  const host=await post(create);
  const join={op:'join',room:host.room,name:'Sam',admission:admissionKey()};
  const first=await post(join);
  const other={...join,name:'Bo',admission:admissionKey()};
  const second=await post(other);
  await post({...credentials(first),op:'leave'});
  const shifted=await post(other);
  assert.equal(shifted.seat,1);
  assert.ok(shifted.token===second.token);
  assert.ok((await post(join)).token!==first.token);
  t.mock.timers.tick(90000);
  await post(create);
  t.mock.timers.tick(30000);
  assert.ok((await post(other)).token!==second.token);
  t.mock.timers.tick(120000);
  assert.ok((await post(create)).room!==host.room);
  await post(join,404);
});

test('room serializes concurrent moves and checks turn, revision and host privileges',async t=>{
  const {post,send,origin}=await preview(t);
  const host=credentials(await post(hostBody));
  const guest=credentials(await post({op:'join',room:host.room,name:'Guest'}));
  await post({...host,op:'start',version:2});
  const move={...host,op:'move',action:'roll',version:3};
  await post({...move,...guest,seat:0},403);
  await post({...move,action:'reroll'},409);
  await post({...host,op:'rematch',version:3},409);
  // Both requests carry the same revision. Exactly one can advance the table.
  const race=()=>send('/friends',JSON.stringify(move),{origin,'Content-Type':'application/json'});
  const results=await Promise.all([race(),race()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(JSON.parse(results.find(r=>r.status===200).data).version,4);
  assert.equal((await post({...guest,op:'poll'})).lastAction,'roll');
  const held=await post({...move,action:'hold',version:4});
  assert.equal(held.lastAction,'hold');
  assert.equal(held.state.turn,1);
  await post({...move,version:5},403);
  const guestMove={...move,...guest,version:5};
  await post(guestMove);
  const result=await post({...guestMove,action:'hold',version:6});
  assert.equal(result.state.phase,'result');
  assert.equal(result.state.players.reduce((sum,p)=>sum+p.chips,0),200);
  await post({...guestMove,action:'next',version:7},403);
  const next=await post({...move,action:'next',version:7});
  assert.equal(next.lastAction,'next');
  assert.equal(next.state.round,2);
  assert.equal(next.state.turn,1);
  await post({...move,action:'next',version:7},409);
});

test('only the host can rematch after the final payout',async t=>{
  const {post}=await preview(t);
  const host=credentials(await post(hostBody));
  const guest=credentials(await post({op:'join',room:host.room,name:'Guest'}));
  let snapshot=await post({...host,op:'start',version:2});
  let face=0;
  t.mock.method(crypto,'getRandomValues',values=>{values[0]=face;return values;});
  const move=(key,action)=>post({...key,op:'move',action,version:snapshot.version});
  for(let i=0;i<5;i++){
    if(i)snapshot=await move(host,'next');
    for(let j=0;j<2;j++){
      const key=snapshot.state.turn?guest:host;
      face=key===host?5:0;
      snapshot=await move(key,'roll');
      snapshot=await move(key,'hold');
    }
  }
  assert.equal(snapshot.state.phase,'over');
  const rematch={op:'rematch',version:snapshot.version};
  await post({...guest,...rematch},403);
  await post({...host,...rematch,version:snapshot.version-1},409);
  const restarted=await post({...host,...rematch});
  assert.equal(restarted.lastAction,'rematch');
  assert.deepEqual(restarted.state.players.map(p=>p.chips),[80,80]);
  assert.equal(restarted.state.round,1);
});

test('open hands deal from a shared deck and ignore client-provided game state',async t=>{
  const {post}=await preview(t);
  const host=credentials(await post({...hostBody,game:'blackjack'}));
  const guest=credentials(await post({op:'join',room:host.room,name:'Guest'}));
  await post({...host,op:'start',version:2});
  const deal={op:'move',action:'deal',state:{players:[]},hand:[99],chips:300};
  let snapshot=await post({...host,...deal,version:3});
  if(snapshot.state.turn===0)snapshot=await post({...host,op:'move',action:'stand',version:4});
  const other=await post({...guest,...deal,version:snapshot.version});
  const cards=other.state.players.flatMap(p=>p.hand);
  assert.ok(cards.every(id=>id>=0&&id<52));
  assert.equal(new Set(cards).size,4);
  assert.deepEqual((await post({...host,op:'poll'})).state,other.state);
});

test('a reroll of the same dice is distinct from a hold for every participant',async t=>{
  const {post}=await preview(t);
  const host=credentials(await post(hostBody));
  const guest=credentials(await post({op:'join',room:host.room,name:'Guest'}));
  await post({...host,op:'start',version:2});
  t.mock.method(crypto,'getRandomValues',values=>{values[0]=2;return values;});
  const rolled=await post({...host,op:'move',version:3,action:'roll'});
  const reroll=await post({...host,op:'move',version:4,action:'reroll'});
  assert.deepEqual(reroll.state.players[0].hand,rolled.state.players[0].hand);
  assert.equal(reroll.lastAction,'reroll');
  assert.equal((await post({...guest,op:'poll',action:'hold'})).lastAction,'reroll');
});

test('missed guest heartbeats return survivors to the lobby with one revision bump',async t=>{
  const {post}=await preview(t);
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const host=credentials(await post(hostBody));
  const join={op:'join',room:host.room};
  const gone=credentials(await post({...join,name:'Gone'}));
  await post({...join,name:'Away'});
  const here=credentials(await post({...join,name:'Here'}));
  const started=await post({...host,op:'start',version:4});
  t.mock.timers.tick(119999);
  assert.equal((await post({...host,op:'poll'})).version,started.version);
  assert.equal((await post({...here,op:'poll'})).seat,3);
  t.mock.timers.tick(1);
  await post({...host,op:'move',version:started.version,action:'roll'},409);
  const lobby=await post({...here,op:'poll'});
  assert.equal(lobby.state,null);
  assert.equal(lobby.lastAction,null);
  assert.equal(lobby.seat,1);
  assert.deepEqual(lobby.names,['Host','Here']);
  assert.equal(lobby.version,started.version+1);
  await post({...gone,op:'poll'},403);
  const replacement=await post({...join,name:'Gone'});
  assert.equal(replacement.version,lobby.version+1);
  assert.equal((await post({...host,op:'start',version:replacement.version})).state.pot,60);
});

test('host timeout closes a room even while a guest keeps polling',async t=>{
  const {post}=await preview(t);
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const host=credentials(await post(hostBody));
  const guest=credentials(await post({op:'join',room:host.room,name:'Guest'}));
  await post({...host,op:'start',version:2});
  t.mock.timers.tick(90000);
  await post({...guest,op:'poll'});
  t.mock.timers.tick(30000);
  await post({...guest,op:'poll'},404);
  await post({...host,op:'poll'},404);
});

test('room capacity is bounded and a host poll refreshes only its own timer',async t=>{
  const {post}=await preview(t);
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const create={...hostBody,admission:admissionKey()};
  const first=credentials(await post(create));
  const second=credentials(await post(hostBody));
  for(let i=2;i<64;i++)await post(hostBody);
  await post(hostBody,503);
  assert.ok((await post(create)).room===first.room);
  t.mock.timers.tick(90000);
  await post({...first,op:'poll'});
  t.mock.timers.tick(30000);
  await post({...second,op:'poll'},404);
  await post({...first,op:'poll'});
  await post(hostBody);
});
