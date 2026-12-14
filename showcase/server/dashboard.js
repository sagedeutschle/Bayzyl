// The production server knows the connector's public key only. Pairing, sessions,
// the workspace and all private files belong to the origin behind the connector.
import {createPublicKey, randomBytes, verify} from 'node:crypto';
import {WebSocketServer} from 'ws';

const key = createPublicKey({
  format: 'der', type: 'spki',
  key: Buffer.from('MCowBQYDK2VwAyEAXC3LTJr04rFnoHNLUWJZ6Fd2k+WqnLTwxOPRLzG8Kyw=', 'base64'),
});
const prefix = '/dashboard/';
const cookieName = '__Secure-prismet-dashboard';
const tokenFormat = /^[A-Za-z0-9_-]{43}$/;
const cookie = (token = '') =>
  `${cookieName}=${token}; Path=${prefix}; HttpOnly; Secure; SameSite=Lax; Max-Age=${token ? 2592000 : 0}`;
const types = new Map([
  ['/', 'text/html; charset=utf-8'], ['/app.js', 'text/javascript; charset=utf-8'],
  ['/data.js', 'text/javascript; charset=utf-8'], ['/style.css', 'text/css; charset=utf-8'],
  ['/taxi.png', 'image/png'], ['/mark.svg', 'image/svg+xml'],
  ['/BarlowCondensed-ExtraBold.ttf', 'font/ttf'], ['/LICENSE.txt', 'text/plain'], ['/OFL.txt', 'text/plain'],
  ['/api/state', 'application/json'], ['/api/reports', 'application/json'], ['/api/change', 'application/json'],
]);
const postPaths = new Set(['/request-code','/login','/logout','/api/change']);
const headers = {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function send(req, res, status, body = '', extra = {}) {
  if (res.destroyed || res.headersSent) return;
  res.writeHead(status, {...headers, 'Content-Type':'text/plain; charset=utf-8', ...extra});
  res.end(req.method === 'HEAD' ? undefined : body);
}

function signIn(req, res, status = 200, message = '') {
  const nonce = randomBytes(18).toString('base64');
  const sent = status === 200 && req.url === prefix+'request-code';
  return send(req, res, status, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dashboard sign in · Prismet</title>
<link rel="icon" href="/prismet-mark.svg" type="image/svg+xml">
<style nonce="${nonce}">
@font-face{font-family:Marcellus;src:url('/assets/fonts/Marcellus.woff2') format('woff2');font-display:swap}
@font-face{font-family:Hanken;src:url('/assets/fonts/HankenGrotesk.woff2') format('woff2');font-weight:100 900;font-display:swap}
:root{color-scheme:dark;--accent:#cbc4e5;--ink:#f2f0f5;--rule:#55555f;--hall:url('/art/castle-hall.webp')}
*{box-sizing:border-box}
body{margin:0;background:#19191c;color:var(--ink);font:400 16px/1.5 Hanken,system-ui,sans-serif;display:flex;flex-direction:column;min-height:100vh;min-height:100svh}
header{border-bottom:1px solid var(--rule)}
.bar{width:min(1230px,calc(100% - clamp(38px,8vw,126px)));margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px}
.brand,.privacy{display:inline-flex;gap:10px;align-items:center}
.brand{font:400 1.6rem Marcellus,Georgia,serif;color:inherit;text-decoration:none}
.brand img{width:39px;height:auto}
.privacy{font-weight:600;font-size:.9375rem;gap:7px;color:var(--accent)}
main{flex:1;display:grid;place-items:center;padding:clamp(28px,7vh,80px) 16px;background:linear-gradient(180deg,#14112030,#110e1e66),var(--hall) center/cover no-repeat}
.panel{width:min(100%,29rem);min-width:0;padding:clamp(22px,4vw,44px);background:#19191cf7;border:1px solid #797389;box-shadow:0 16px 56px #09091570}
h1{font:400 clamp(1.85rem,6.6vw,2.7rem)/1.1 Marcellus,Georgia,serif;letter-spacing:-.05em;margin:0 0 28px}
.request{padding-bottom:24px;margin-bottom:22px;border-bottom:1px solid var(--rule)}
label{font-weight:600}
input,button{display:block;width:100%;min-height:50px;font:inherit;border:1px solid #928ca4;border-radius:0;padding:11px 14px;color:inherit}
input{background:#101014;margin:8px 0 18px;letter-spacing:.14em;font-size:1.125rem;font-weight:500;font-variant-numeric:tabular-nums}
button{cursor:pointer;background:#232327;color:var(--accent);font-weight:720}
button:hover{background:#363442;border-color:var(--ink)}
.request button,.panel:has([role=status]) button[type=submit]{background:var(--accent);border-color:var(--accent);color:#19191c}
.request button:hover,.panel:has([role=status]) button[type=submit]:hover{background:#e2dbf9;border-color:#e2dbf9}
.request:has([role=status]) button{background:transparent;color:var(--accent)}
.request:has([role=status]) button:hover{background:#363442}
:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
small{display:block;color:#ffc9ae;margin-top:14px;font-size:.9375rem}
small[role=status]{color:#c2ebd9}
@media(max-width:650px){:root{--hall:url('/art/castle-hall-mobile.webp')}.bar{min-height:60px}.brand img{width:34px}.brand{font-size:1.4rem}}
</style></head><body>
<header><div class="bar">
<a class="brand" href="/"><img src="/prismet-mark.svg" width="39" height="39" alt="">Prismet</a>
<span class="privacy"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>Not public</span>
</div></header>
<main><div class="panel"><h1>Dashboard sign in</h1>
<form class="request" method="post" action="/dashboard/request-code"><button>Send code via iMessage</button>
${message ? `<small role="${sent ? 'status' : 'alert'}">${message}</small>` : ''}</form>
<form method="post" action="/dashboard/login" autocomplete="off">
<label>One-time code<input name="code" type="text" maxlength="32" autocomplete="one-time-code" autocapitalize="none" autocorrect="off" spellcheck="false"${sent ? ' inputmode="numeric"' : ''} required></label>
<button type="submit">Sign in</button></form></div></main></body></html>`, {
    'Content-Type':types.get('/'),
    'Content-Security-Policy': headers['Content-Security-Policy'].replace("style-src 'self'", `style-src 'nonce-${nonce}'`),
    ...(status === 200 && req.url === prefix && req.headers.cookie?.includes(cookieName+'=') ? {'Set-Cookie':cookie()} : {}),
  });
}

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 4096) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

export function createDashboard({publicKey = key, rateLimited, primary = process.env.DASHBOARD_MACHINE,
  machine = process.env.FLY_MACHINE_ID} = {}) {
  const replay = primary && machine && machine !== primary ? 'instance='+primary : '';
  const wss = new WebSocketServer({noServer:true, maxPayload:6*1024*1024, perMessageDeflate:false, autoPong:false});
  const accepted = new Map();
  const pending = new Map();
  let link;
  const hostOK = req => req.headers.host === 'prismet.xyz' &&
    (!req.headers['x-forwarded-proto'] || req.headers['x-forwarded-proto'] === 'https');

  function request(path, token, body) {
    if (!link || link.readyState !== 1 || pending.size >= 24) return null;
    const id = randomBytes(15).toString('base64url');
    return new Promise(resolve => {
      const timer = setTimeout(() => finish(null), 8000);
      function finish(result) {
        clearTimeout(timer);
        pending.delete(id);
        resolve(result);
      }
      pending.set(id,finish);
      try { link.send(JSON.stringify({id,path,token,body}), error => { if (error) finish(null); }); }
      catch { finish(null); }
    });
  }

  function upgrade(req,socket,head) {
    const reject = (status,extra='') => {
      socket.once('finish',()=>socket.destroy());
      socket.end(`HTTP/1.1 ${status}\r\n${extra}Connection: close\r\nContent-Length: 0\r\n\r\n`);
    };
    if (!hostOK(req) || req.url !== prefix+'link' || req.headers.origin || req.headers.cookie)
      return reject('403 Forbidden');
    if (wss.clients.size >= 12 || rateLimited('dashboardLink',req)) return reject('429 Too Many Requests');
    // Require a fresh, signed protocol offer before allocating a WebSocket.
    // The subsequent challenge binds the connector to this specific connection.
    const offer = /^(prismet-v1\.(\d{13})\.[A-Za-z0-9_-]{24})\.([A-Za-z0-9_-]{86})$/.exec(
      req.headers['sec-websocket-protocol'] || '');
    const now = Date.now();
    for (const [name,expires] of accepted) if (expires < now) accepted.delete(name);
    if (!offer || Math.abs(now-Number(offer[2])) > 90000 || accepted.has(offer[1]) ||
        !verify(null,Buffer.from(offer[1]),publicKey,Buffer.from(offer[3],'base64url')))
      return reject('403 Forbidden');
    if (replay) return reject('307 Temporary Redirect','Fly-Replay: '+replay+'\r\n');
    accepted.set(offer[1],now+180000);
    wss.handleUpgrade(req,socket,head,peer=>{
      const challenge = 'prismet-dashboard-v1.'+randomBytes(32).toString('base64url');
      let alive = true;
      const deadline = setTimeout(()=>peer.terminate(),5000);
      peer.on('error',()=>peer.terminate());
      peer.on('pong',()=>{ alive = true; });
      const heartbeat = setInterval(()=>{
        if (!alive) return peer.terminate();
        alive = false;
        peer.ping();
        if (peer === link) peer.send('{"ping":true}');
      },20000);
      peer.once('close',()=>{
        clearTimeout(deadline);
        clearInterval(heartbeat);
        if (link !== peer) return;
        link = undefined;
        for (const finish of pending.values()) finish(null);
      });
      peer.on('message',(raw,binary)=>{
        try {
          if (binary || (link !== peer && raw.length > 256)) return peer.terminate();
          const data = JSON.parse(raw.toString());
          if (link !== peer) {
            if (typeof data.proof !== 'string' ||
                !verify(null,Buffer.from(challenge),publicKey,Buffer.from(data.proof,'base64url')))
              return peer.terminate();
            clearTimeout(deadline);
            if (link) {
              link.terminate();
              for (const finish of pending.values()) finish(null);
            }
            link = peer;
            peer.send('{"ready":true}');
            return;
          }
          pending.get(data.id)?.(data);
        } catch { peer.terminate(); }
      });
      peer.send(JSON.stringify({challenge}));
    });
  }

  async function handle(req,res) {
    const reply = (...args)=>send(req,res,...args);
    const root = req.url === prefix;
    const unavailable = ()=> {
      if (root || req.url === prefix+'login' || req.url === prefix+'request-code')
        return signIn(req,res,503,'Dashboard offline. Please try again shortly.');
      return reply(503,'{"error":"Dashboard offline. Try again shortly."}',{'Content-Type':'application/json'});
    };
    try {
      if (!hostOK(req)) return reply(404);
      const post = req.method === 'POST';
      const origin = req.headers.origin;
      if ((post || origin) && origin !== 'https://prismet.xyz') return reply(403);
      if (!post && req.method !== 'GET' && req.method !== 'HEAD') return reply(405);
      if (!post && req.url === '/dashboard') return reply(308,'',{Location:prefix});
      if (!req.url.startsWith(prefix)) return reply(404);
      const path = req.url.slice(prefix.length-1);
      if (!types.has(path) && !postPaths.has(path)) return reply(404);
      if (post !== postPaths.has(path)) return reply(405);
      if (rateLimited('dashboard',req,res)) return reply(429,'Too many requests.',{'Retry-After':'60'});
      const raw = (req.headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='));
      const token = raw?.slice(cookieName.length+1) || '';
      const denied = ()=> root ? signIn(req,res) :
        reply(401,'{"error":"Sign in required."}',{'Content-Type':'application/json'});
      const signingIn = path === '/login' || path === '/request-code';
      if (!signingIn && !tokenFormat.test(token)) return denied();
      if (replay) return reply(307,'',{'Fly-Replay':replay});
      if (path === '/login' && rateLimited('dashboardLogin',req,res))
        return signIn(req,res,429,'Too many attempts. Try again in a minute.');
      if (path === '/request-code' && rateLimited('dashboardCode',req,res))
        return signIn(req,res,429,'Too many requests. Try again in a minute.');
      let body = '';
      if (post) {
        const type = req.headers['content-type']?.split(';')[0];
        if (signingIn && type !== 'application/x-www-form-urlencoded') return reply(415);
        if (path === '/api/change' && type !== 'application/json') return reply(415);
        if (Number(req.headers['content-length']) > 4096) return reply(413);
        body = await readBody(req);
        if (body === null) return reply(413);
        // The Mac alone selects the recipient. No form fields, cookies or headers cross the link.
        if (path === '/request-code' && body !== '') return reply(400);
        if (path === '/login') {
          const fields = new URLSearchParams(body);
          if (fields.size !== 1 || !fields.has('code')) return reply(400);
          body = fields.get('code').toLowerCase().replace(/[\s-]/g,'');
          // Only the origin can decide when local enrollment has ended.
          if (!/^(?:[0-9]{8}|[a-f0-9]{16})$/.test(body)) return signIn(req,res,400,'Enter the complete code.');
        }
      }
      const result = await request(path,signingIn ? '' : token,body);
      if (!result) return unavailable();
      if (path === '/request-code') {
        if (result.status === 204) return signIn(req,res,200,'Check Messages for your 8-digit code. It expires in 5 minutes.');
        if (result.status === 409) return signIn(req,res,409,'Until iMessage setup is complete, choose Get code on your local dashboard.');
        if (result.status === 429) return signIn(req,res,429,'Please wait before requesting another code.');
        return signIn(req,res,503,'iMessage unavailable. Check that your Mac is awake and signed in to Messages.');
      }
      if (path === '/login') {
        if (result.status === 401) return signIn(req,res,401,'Invalid or expired code. Get a new code and try again.');
        if (result.status === 429) return signIn(req,res,429,'Too many attempts. Try again later.');
        if (result.status !== 200 || !tokenFormat.test(result.token)) return unavailable();
        return reply(303,'',{Location:prefix,'Set-Cookie':cookie(result.token)});
      }
      if (path === '/logout' && [204,401].includes(result.status))
        return reply(204,'',{'Set-Cookie':cookie()});
      if (result.status === 401) return denied();
      if (![200,400,404,409,413,422].includes(result.status) || !types.has(path)) return unavailable();
      return reply(result.status,Buffer.from(result.body,'base64'),{'Content-Type':types.get(path)});
    } catch { return unavailable(); }
  }
  return {handle,upgrade,close(){
    for (const peer of wss.clients) peer.terminate();
    wss.close();
  }};
}
