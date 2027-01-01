import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';
import { createDashboard } from '../dashboard.js';

const origin = 'https://prismet.xyz';
const form = { origin, 'content-type': 'application/x-www-form-urlencoded' };
const newCode = () => 'code=' + randomBytes(8).toString('hex');
const waitFor = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(3000) });

// All connections stay on loopback. Each test owns its listener and signing identity.
async function fixture(t, rateLimited = () => false) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const dashboard = createDashboard({ publicKey, rateLimited, primary: '', machine: '' });
  const server = createServer((req, res) => dashboard.handle(req, res));
  server.on('upgrade', dashboard.upgrade);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  t.after(async () => {
    dashboard.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });

  function send(path, method = 'GET', headers = {}, body = '') {
    return new Promise((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port, method, path: '/dashboard' + path,
        headers: { host: 'prismet.xyz', ...headers }, signal: AbortSignal.timeout(4000),
      }, res => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
        res.on('error', reject);
      });
      req.on('error', reject);
      req.end(body);
    });
  }

  async function connect(key = privateKey, offset = 0) {
    const offer = 'prismet-v1.'+(Date.now()+offset)+'.'+randomBytes(18).toString('base64url');
    const protocol = offer+'.'+sign(null, Buffer.from(offer), privateKey).toString('base64url');
    const ws = new WebSocket('ws://127.0.0.1:' + port + '/dashboard/link', protocol, {
      headers: { host: 'prismet.xyz' }, handshakeTimeout: 3000,
    });
    const { challenge } = JSON.parse((await waitFor(ws, 'message'))[0]);
    assert.ok(typeof challenge === 'string' && challenge.length >= 32);
    const proof = sign(null, Buffer.from(challenge), key).toString('base64url');
    ws.send(JSON.stringify({ proof }));
    return ws;
  }
  return { send, connect };
}

test('Prismet sign-in uses only local art and a fresh style nonce', async t => {
  const { send } = await fixture(t);
  const page = await send('/');
  const nonce = page.body.match(/<style nonce="([^"]+)">/)?.[1];
  assert.ok(nonce);
  assert.ok(page.headers['content-security-policy'].includes("style-src 'nonce-" + nonce + "'"));
  assert.ok(!(await send('/')).body.includes(nonce));
  assert.match(page.body, /Not public/);
  for (const asset of ['/prismet-mark.svg', '/art/castle-hall.webp', '/art/castle-hall-mobile.webp',
    '/assets/fonts/Marcellus.woff2', '/assets/fonts/HankenGrotesk.woff2']) {
    assert.ok(page.body.includes(asset), asset);
  }
  assert.doesNotMatch(page.body, /<script|https?:|unsafe-inline/i);
});

test('only the sign-in form is available anonymously', async t => {
  const { send } = await fixture(t);
  const page = await send('/');
  assert.equal(page.status, 200);
  assert.match(page.body, /<form [^>]*method="post" action="\/dashboard\/request-code"><button>Send code via iMessage<\/button>\s*<\/form>/i);
  assert.equal(page.body.match(/<input\b/gi).length, 1);
  assert.match(page.body, /name="code"[^>]*autocomplete="one-time-code"/i);
  assert.match(page.headers['cache-control'], /no-store/);
  assert.equal(page.headers['x-frame-options'], 'DENY');
  assert.ok(!page.headers['set-cookie']);
  for (const path of ['/api/state', '/api/reports', '/app.js']) {
    const result = await send(path);
    assert.equal(result.status, 401, path);
    assert.match(result.headers['cache-control'], /no-store/);
  }
  const offline = await send('/login', 'POST', form, newCode());
  assert.equal(offline.status, 503);
  assert.ok(!offline.headers['set-cookie']);
  assert.equal((await send('/request-code', 'POST', form)).status, 503);
});

test('a code request passes only an empty command, never a recipient, session or response details', async t => {
  const { send, connect } = await fixture(t);
  const ws = await connect();
  await waitFor(ws, 'message');
  const calls = [];
  const hidden = randomBytes(32).toString('base64url');
  let status;
  ws.on('message', raw => {
    const { id, ...command } = JSON.parse(raw);
    calls.push(command);
    ws.send(JSON.stringify({ id, status, token:hidden, body:Buffer.from(hidden).toString('base64') }));
  });
  for (const [path,method,headers,body] of [
    ['/request-code','GET',{}],
    ['/request-code','POST',{}],
    ['/request-code','POST',{ ...form, origin:'https://example.invalid' }],
    ['/request-code','POST',{ ...form, 'content-type':'application/json' },'{}'],
    ['/request-code','POST',form,'to=unexpected'],
    ['/request-code','POST',form,' '],
    ['/request-code?phone=unexpected','POST',form],
    ['/login','POST',form,newCode()+'&phone=unexpected'],
  ]) {
    const rejected = await send(path, method, headers, body);
    assert.ok(rejected.status >= 400 && rejected.status < 500);
    assert.ok(!rejected.headers['set-cookie']);
  }
  assert.equal(calls.length,0);
  for (const [upstream, expected, text] of [
    [204,200,/Check Messages/], [409,409,/Get code/],
    [429,429,/Please wait/], [503,503,/iMessage unavailable/], [200,503,/iMessage unavailable/],
  ]) {
    status = upstream;
    const result = await send('/request-code','POST',{...form, cookie:'__Secure-prismet-dashboard='+hidden});
    assert.equal(result.status,expected);
    assert.match(result.body,text);
    assert.match(result.headers['cache-control'],/no-store/);
    assert.ok(!result.headers['set-cookie']);
    assert.ok(!result.body.includes(hidden));
    assert.deepEqual(calls.pop(), {path:'/request-code',token:'',body:''});
  }
});

test('the delivery rate limit runs before sending a request to the connector', async t => {
  const { send } = await fixture(t, action => action === 'dashboardCode');
  const blocked = await send('/request-code','POST',form);
  assert.equal(blocked.status,429);
  assert.match(blocked.body,/Too many requests/);
  assert.equal((await send('/login','POST',form,newCode())).status,503);
});

test('the origin decides whether to accept numeric codes or earlier local codes', async t => {
  const { send, connect } = await fixture(t);
  const ws = await connect();
  await waitFor(ws, 'message');
  const numeric = '0'+String(randomBytes(4).readUInt32BE()%10000000).padStart(7,'0');
  const local = randomBytes(8).toString('hex');
  let calls = 0;
  ws.on('message', raw => {
    const {id,path,token,body} = JSON.parse(raw);
    calls++;
    assert.equal(path,'/login');
    assert.ok(!token);
    assert.ok(body === numeric || body === local);
    const accepted = body === numeric;
    ws.send(JSON.stringify({id,status:accepted ? 200 : 401,
      ...(accepted ? {token:randomBytes(32).toString('base64url')} : {})}));
  });
  for (const bad of [numeric.slice(1),numeric+'0','abcdefab']) {
    assert.equal((await send('/login','POST',form,'code='+bad)).status,400);
  }
  const rejected = await send('/login','POST',form,'code='+local.toUpperCase().match(/.{4}/g).join('-'));
  assert.equal(rejected.status,401);
  assert.ok(!rejected.body.includes(local));
  const login = await send('/login','POST',form,'code='+numeric);
  assert.equal(login.status,303);
  assert.equal(login.headers.location,'/dashboard/');
  assert.ok(login.headers['set-cookie']?.some(s=>s.includes('HttpOnly') && s.includes('Secure')));
  assert.equal(calls,2);
});

test('expired offers are rejected before upgrade', async t => {
  const { connect } = await fixture(t);
  await assert.rejects(connect(undefined,-180000), /403/);
});

test('a link with a different signing key cannot receive a sign-in request', async t => {
  const { connect, send } = await fixture(t);
  const ws = await connect(generateKeyPairSync('ed25519').privateKey);
  await waitFor(ws, 'close');
  assert.equal((await send('/login', 'POST', form, newCode())).status, 503);
});

test('one-time login, private request and logout use only the authenticated link', async t => {
  const { send, connect } = await fixture(t);
  const ws = await connect();
  assert.equal(JSON.parse((await waitFor(ws, 'message'))[0]).ready, true);
  const token = randomBytes(32).toString('base64url');
  const calls = [];
  ws.on('message', raw => {
    const message = JSON.parse(raw);
    const { id, path } = message;
    const login = path === '/login';
    calls.push({ path, authorized: message.token === token });
    const status = login || message.token === token ? (path === '/logout' ? 204 : 200) : 401;
    const body = Buffer.from(path === '/api/state' && status === 200 ? '{"revision":3}' : '').toString('base64');
    ws.send(JSON.stringify({ id, status, body, ...(login ? { token } : {}) }));
  });

  const foreign = await send('/login', 'POST', { ...form, origin: 'https://example.invalid' }, newCode());
  assert.equal(foreign.status, 403);
  assert.ok(!foreign.headers['access-control-allow-origin']);
  assert.equal((await send('/login', 'GET')).status, 405);
  assert.equal((await send('/api/state')).status, 401);
  assert.equal(calls.length, 0);

  const login = await send('/login', 'POST', form, newCode());
  assert.equal(login.status, 303);
  assert.equal(login.headers.location, '/dashboard/');
  const [setCookie] = login.headers['set-cookie'] || [];
  assert.ok(setCookie && /;\s*HttpOnly\b/i.test(setCookie) && /;\s*Secure\b/i.test(setCookie));
  assert.ok(/;\s*SameSite=(Strict|Lax)\b/i.test(setCookie));
  assert.ok(!login.body.includes(token));
  const cookie = setCookie.split(';')[0];
  const state = await send('/api/state', 'GET', { cookie });
  assert.equal(state.status, 200);
  assert.match(state.headers['cache-control'], /no-store/);
  assert.deepEqual(JSON.parse(state.body), { revision: 3 });

  const json = { origin, cookie, 'content-type': 'application/json' };
  const pair = await send('/api/pair', 'POST', json, '{}');
  assert.ok(pair.status >= 400 && pair.status < 500);
  assert.equal((await send('/api/change', 'POST', { ...json, origin: 'https://example.invalid' }, '{}')).status, 403);
  assert.equal((await send('/logout', 'POST', { cookie })).status, 403);
  const logout = await send('/logout', 'POST', { cookie, origin });
  assert.equal(logout.status, 204);
  assert.ok(logout.headers['set-cookie']?.some(line => /Max-Age=0\b/i.test(line)));
  assert.deepEqual(calls, [
    { path: '/login', authorized: false },
    { path: '/api/state', authorized: true },
    { path: '/logout', authorized: true },
  ]);
});
