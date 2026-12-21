// Strange Talk — anonymous random stranger text chat
// One tap -> matched with a random stranger. No names, no sign-up.
// Messages are relayed in memory only and never stored.
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const INDEX = path.join(__dirname, 'index.html');

// Invite tiers: inviter uid -> set of invitee uids who actually entered a chat.
// Persisted to refs.json so counts survive a server restart (not a redeploy).
const REFS_FILE = path.join(__dirname, 'refs.json');
let refs = {}, credited = {};
try { const j = JSON.parse(fs.readFileSync(REFS_FILE, 'utf8')) || {};
  if (j.refs) { refs = j.refs; credited = j.credited || {}; } else refs = j;
} catch {}
const KV='https://twostrangers-invites.cazacaza656.workers.dev';
const kvCounts={};
function refCount(id){ return Math.max(Array.isArray(refs[id])?refs[id].length:0, kvCounts[id]||0); }
function kvFetch(id){ if(!id)return; https.get(KV+'/count?id='+encodeURIComponent(id),r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{kvCounts[id]=JSON.parse(d).count||0;}catch{}});}).on('error',()=>{}); }
function kvAdd(to,from){ const body=JSON.stringify({to,from,key:'ts-inv-2026-x7k9'}); const rq=https.request(KV+'/add',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{kvCounts[to]=JSON.parse(d).count||kvCounts[to];}catch{}});}); rq.on('error',()=>{}); rq.end(body); }
const EVENT_KV=process.env.EVENT_KV_URL||'https://twostrangers-event.cazacaza656.workers.dev';
const eventHttp=EVENT_KV.startsWith('http://')?http:https;
const eventVipUntil={};
function eventVipFetch(id){ if(!id)return; eventHttp.get(EVENT_KV+'/vip?uid='+encodeURIComponent(id),r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{const j=JSON.parse(d);eventVipUntil[id]=j.vip?j.until:0;}catch{}});}).on('error',()=>{}); }
function eventVip(id){ return !!(id && eventVipUntil[id] && eventVipUntil[id]>Date.now()); }
function eventTalk(a,b){ const body=JSON.stringify({a,b,key:'ts-inv-2026-x7k9'}); const rq=eventHttp.request(EVENT_KV+'/talk',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},r=>{r.resume();}); rq.on('error',()=>{}); rq.end(body); }
function markTalked(ws){
  try{
    if(!ws.partnerId||ws.room)return;
    const partner=clients.get(ws.partnerId);
    if(!partner||partner.room)return;
    ws.talkedPartnerId=partner.id;
    if(partner.talkedPartnerId===ws.id && !ws.talkCounted && ws.uid && partner.uid && ws.uid!==partner.uid){
      ws.talkCounted=true; partner.talkCounted=true;
      eventTalk(ws.uid,partner.uid);
    }
  }catch(e){}
}
function vipTier(id){ const n = refCount(id); return n>=10 ? 'gold' : n>=5 ? 'silver' : n>=3 ? 'bronze' : null; }
function saveRefs(){ try { fs.writeFileSync(REFS_FILE, JSON.stringify({refs, credited})); } catch {} }
// An invite counts ONLY from a live socket that is actually matched in a chat,
// once per invitee ever, never for oneself. Direct hits on /ref count nothing,
// so gold cannot be minted by scripting the link with made-up ids.
function creditRef(ws, to){
  const from = ws.uid;
  if (!to || !from || to === from || !ws.partnerId) return false;
  if (credited[from]) return false;
  if (!Array.isArray(refs[to])) refs[to] = [];
  if (refs[to].includes(from)) return false;
  refs[to].push(from); credited[from] = to; saveRefs(); kvAdd(to,from); return true;
}
const server = http.createServer((req, res) => {
  if(req.url.startsWith('/ref?')){res.setHeader('Access-Control-Allow-Origin','*');return res.end('ok');} // legacy endpoint: counts nothing
  if(req.url.startsWith('/refcount')){const id=new URL(req.url,'http://x').searchParams.get('id');res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({count:refCount(id)}));}
  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile(INDEX, (err, data) => {
      if (err) { res.writeHead(500); return res.end('error'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  } else if (req.url.startsWith('/ytsearch')) {
    const q = new URL(req.url, 'http://x').searchParams.get('q') || '';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    if (!q) return res.end('[]');
    https.get('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ar,en' } }, (r) => {
      let d = ''; r.on('data', (c) => d += c); r.on('end', () => {
        const out = []; const seen = new Set();
        const re = /"videoId":"([A-Za-z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"/g; let m;
        while ((m = re.exec(d)) && out.length < 12) { if (!seen.has(m[1])) { seen.add(m[1]); out.push({ id: m[1], title: m[2] }); } }
        res.end(JSON.stringify(out));
      });
    }).on('error', () => res.end('[]'));
  } else if (req.url.startsWith('/storysearch')) {
    const u = new URL(req.url, 'http://x'); const q = u.searchParams.get('q') || ''; const lang = u.searchParams.get('lang') || '';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    const query = (lang==='ara' ? 'mediatype:audio AND language:ara AND (title:(قصص) OR title:(قصة) OR title:(حكايات))' : 'collection:librivoxaudio' + (lang ? ' AND language:' + lang : '')) + (q ? ' AND (' + q.replace(/[^\w\s\u0600-\u06FF]/g,'') + ')' : '');
    https.get('https://archive.org/advancedsearch.php?q=' + encodeURIComponent(query) + '&fl[]=identifier&fl[]=title&rows=12&output=json', { headers: { 'User-Agent': 'Mozilla/5.0' } }, (r) => {
      let d=''; r.on('data',c=>d+=c); r.on('end',()=>{ try{ res.end(JSON.stringify(JSON.parse(d).response.docs)); }catch(e){ res.end('[]'); } });
    }).on('error', () => res.end('[]'));
  } else if (req.url.startsWith('/storyfiles')) {
    const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    if (!/^[A-Za-z0-9_.-]{3,100}$/.test(id)) return res.end('[]');
    https.get('https://archive.org/metadata/' + id, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (r) => {
      let d=''; r.on('data',c=>d+=c); r.on('end',()=>{ try{ const files=JSON.parse(d).files.filter(f=>/\.mp3$/i.test(f.name)).slice(0,30).map(f=>({name:f.name,url:'https://archive.org/download/'+id+'/'+encodeURIComponent(f.name)})); res.end(JSON.stringify(files)); }catch(e){ res.end('[]'); } });
    }).on('error', () => res.end('[]'));
  } else if (req.url.startsWith('/websearch')) {
    const q = (new URL(req.url, 'http://x').searchParams.get('q') || '').trim();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    if (!q) return res.end('[]');
    // Bing RSS is flaky for Arabic (often [] or junk) -> retry, filter junk,
    // cache hits, and fall back to Wikipedia so search is never empty.
    global.__wsCache = global.__wsCache || new Map();
    const hit = global.__wsCache.get(q.toLowerCase());
    if (hit && Date.now() - hit.t < 600000) return res.end(JSON.stringify(hit.v));
    const dec = (x) => x.replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
    const get = (url, lang) => new Promise((resolve) => {
      const rq = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': lang } }, (r) => {
        let d=''; r.on('data',c=>d+=c); r.on('end',()=>resolve(d));
      });
      rq.on('error', () => resolve('')); rq.setTimeout(8000, () => { rq.destroy(); resolve(''); });
    });
    (async () => {
      const arabic = /[\u0600-\u06FF]/.test(q);
      let out = [];
      try {
        const bd = await get('https://www.bing.com/search?q=' + encodeURIComponent(q) + '&setlang=ar', 'ar-EG,ar;q=0.9');
        const bre = /<h2><a[^>]+href="https:\/\/www\.bing\.com\/ck\/a\?[^"]*?&amp;u=a1([A-Za-z0-9+/=_-]+)[^"]*"[^>]*>(.*?)<\/a><\/h2>(?:[\s\S]{0,300}?<p[^>]*>([\s\S]*?)<\/p>)?/g; let bm;
        while ((bm = bre.exec(bd)) && out.length < 10) {
          try { const url = Buffer.from(bm[1].replace(/-/g,'+').replace(/_/g,'/'), 'base64').toString('utf8');
            const title = dec(bm[2].replace(/<[^>]+>/g,'')).trim();
            if (/^https?:\/\//.test(url) && title && !out.some(o=>o.url===url)) out.push({url,title,desc:dec((bm[3]||'').replace(/<[^>]+>/g,'')).replace(/قراءة المزيد\s*$/,'').trim().slice(0,220)});
          } catch(e) {}
        }
      } catch(e) {}
      for (const lang of (out.length>=5?[]:['ar,en','ar-EG,ar;q=0.9,en;q=0.8','en-US,en;q=0.9'])) {
        const d = await get('https://www.bing.com/search?format=rss&q=' + encodeURIComponent(q), lang);
        const re=/<item><title>(.*?)<\/title><link>(https?:.*?)<\/link>/g; let m; const found=[];
        while((m=re.exec(d))&&found.length<10){
          const title=dec(m[1]).trim(), url=dec(m[2]).trim();
          if (/^(Bing|Search - Microsoft Bing)$/i.test(title)) continue;
          if (arabic && !/[\u0600-\u06FF]/.test(title) && !url.toLowerCase().includes(encodeURIComponent(q).toLowerCase())) continue;
          found.push({url,title});
        }
        if (found.length) {
          const norm=(x)=>x.toLowerCase().replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/(.)\1+/g,'$1');
          const toks=q.split(/\s+/).filter(t=>t.length>=3).map(norm);
          const rel=found.filter(f=>toks.some(t=>norm(f.title+' '+decodeURIComponent(f.url)).includes(t)));
          out = rel.length ? rel : found;
          if (out.length) break;
        }
      }
      if (out.length < 3) {
        for (const wiki of ['ar','en']) {
          try {
            const d = await get('https://'+wiki+'.wikipedia.org/w/api.php?action=opensearch&limit=8&namespace=0&format=json&search='+encodeURIComponent(q.replace(/فيلم|مشاهدة|اون لاين/g,'').trim()||q), 'ar,en');
            const j = JSON.parse(d);
            (j[1]||[]).forEach((t,i)=>{ if(j[3]&&j[3][i]&&!out.some(o=>o.url===j[3][i])) out.push({url:j[3][i],title:t+' - Wikipedia'}); });
          } catch(e) {}
          if (out.length >= 5) break;
        }
      }
      out = out.slice(0,10);
      if (out.length) global.__wsCache.set(q.toLowerCase(), {t:Date.now(), v:out});
      res.end(JSON.stringify(out));
    })();
  } else if (req.url.startsWith('/proxy')) {
    const target = new URL(req.url, 'http://x').searchParams.get('url') || '';
    if (!/^https:\/\//.test(target)) { res.writeHead(400); return res.end('bad'); }
    if (/google\.[a-z.]+\/search/.test(target)) {
      const q = new URL(target).searchParams.get('q') || '';
      https.get('https://www.bing.com/search?format=rss&q=' + encodeURIComponent(q), { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ar,en' } }, (r) => {
        let d=''; r.on('data',c=>d+=c); r.on('end',()=>{
          const out=[]; const re=/<item><title>(.*?)<\/title><link>(https?:.*?)<\/link><description>(.*?)<\/description>/g; let m;
          while((m=re.exec(d))&&out.length<10) out.push(m);
          const esc=x=>String(x).replace(/</g,'&lt;');
          const html='<!doctype html><html dir="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(q)+'</title><style>body{font-family:sans-serif;padding:16px}a{color:#1a0dab;font-size:18px;text-decoration:none}.r{margin:18px 0}.d{color:#444;font-size:14px}</style></head><body><h3>نتائج: '+esc(q)+'</h3>'+out.map(m=>'<div class="r"><a href="/proxy?url='+encodeURIComponent(m[2])+'">'+esc(m[1])+'</a><div class="d">'+esc(m[3])+'</div></div>').join('')+'</body></html>';
          res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Access-Control-Allow-Origin':'*'}); res.end(html);
        });
      }).on('error',()=>{res.writeHead(502);res.end('تعذر البحث');});
      return;
    }
    https.get(target, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ar,en' } }, (r) => {
      if (r.statusCode>=300 && r.statusCode<400 && r.headers.location) { res.writeHead(302,{Location:'/proxy?url='+encodeURIComponent(new URL(r.headers.location,target).href),'Access-Control-Allow-Origin':'*'}); return res.end(); }
      let d=''; r.on('data',c=>d+=c); r.on('end',()=>{
        const base=new URL(target).origin;
        d=d.replace(/(href|src)="\/(?!\/)/g,'$1="'+base+'/');
        const inj='<script>(function(){var T='+JSON.stringify(target)+';function P(u){try{return "/proxy?url="+encodeURIComponent(new URL(u,T).href)}catch(e){return u}}document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(a&&!/^(javascript:|#|mailto:|tel:)/.test(a.getAttribute("href"))){e.preventDefault();parent.postMessage({t:"webnav",url:new URL(a.href,T).href},"*");location.href=P(a.href)}},true);document.addEventListener("submit",function(e){e.preventDefault();var f=e.target;var u=new URL(f.getAttribute("action")||T,T);new FormData(f).forEach(function(v,k){u.searchParams.set(k,v)});parent.postMessage({t:"webnav",url:u.href},"*");location.href=P(u.href)},true)})()<\/script>';
        d=d.includes('</body>')?d.replace('</body>',inj+'</body>'):d+inj;
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Access-Control-Allow-Origin':'*'}); res.end(d.slice(0,500000));
      });
    }).on('error',()=>{res.writeHead(502);res.end('تعذر فتح الموقع');});
  } else if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  } else if (req.url.startsWith('/search')) {
    res.writeHead(302,{Location:'/proxy?url='+encodeURIComponent('https://www.google.com'+req.url)}); res.end();
  } else {
    res.writeHead(404); res.end('not found');
  }
});

const wss = new WebSocketServer({ server });

// Country lookup by IP (shown to the partner on match: flag + country name).
// Only the country is kept in memory for the session; IPs are never stored or shown.
const geoCache = new Map();
function lookupCountry(ip) {
  if (!ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|::ffff:127\.)/.test(ip)) {
    return Promise.resolve(null);
  }
  if (geoCache.has(ip)) return Promise.resolve(geoCache.get(ip));
  return new Promise((resolve) => {
    const req = http.get(
      'http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=status,country,countryCode',
      { timeout: 3000 },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          let out = null;
          try {
            const j = JSON.parse(data);
            if (j.status === 'success' && j.country && j.countryCode) {
              out = { name: j.country, code: j.countryCode };
            }
          } catch {}
          geoCache.set(ip, out);
          resolve(out);
        });
      }
    );
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.on('error', () => resolve(null));
  });
}

let nextId = 1;
const clients = new Map();
const sessions = new Map(); // token -> {wsId, partnerToken, timer} // id -> ws
const queue = [];          // ids waiting for a match

function send(ws, obj) {
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
}

function broadcastOnline() {
  const n = clients.size;
  for (const ws of clients.values()) send(ws, { t: 'online', n });
}

function unpair(ws, notifyPartner, allowRematch=true) {
  const partnerId = ws.partnerId;
  ws.partnerId = null; ws.rematchVote=false; ws.rematchAsk=false; ws.talkedPartnerId=null; ws.talkCounted=false;
  if (partnerId && clients.has(partnerId)) {
    const partner = clients.get(partnerId);
    partner.partnerId = null; partner.rematchVote=false; partner.rematchAsk=false; partner.talkedPartnerId=null; partner.talkCounted=false;
    if (allowRematch) {
      ws.rematchWith = partnerId; partner.rematchWith = ws.id;
      ws.rematchUntil = partner.rematchUntil = Date.now()+60000;
    } else {
      ws.rematchWith = partner.rematchWith = null;
      ws.rematchUntil = partner.rematchUntil = 0;
    }
    if (notifyPartner) send(partner, { t: 'partner_left' });
  }
}
function pairUp(a,b){
  removeFromQueue(a.id); removeFromQueue(b.id);
  a.partnerId=b.id; b.partnerId=a.id; a.lastPartnerId=b.id; b.lastPartnerId=a.id; a.talkedPartnerId=b.talkedPartnerId=null; a.talkCounted=b.talkCounted=false;
  a.rematchWith=b.rematchWith=null; a.rematchAsk=b.rematchAsk=false; a.rematchUntil=b.rematchUntil=0;
  if (a.sessionToken) { const x=sessions.get(a.sessionToken); if(x) x.partnerId=b.id; }
  if (b.sessionToken) { const x=sessions.get(b.sessionToken); if(x) x.partnerId=a.id; }
  send(a,{t:'matched',country:b.country||null,rematch:true});
  send(b,{t:'matched',country:a.country||null,rematch:true});
}

function removeFromQueue(id) {
  const i = queue.indexOf(id);
  if (i !== -1) queue.splice(i, 1);
}

function tryMatch(ws) {
  if (ws.reportedUntil && ws.reportedUntil > Date.now()) {
    send(ws, { t: 'searching' });
    setTimeout(() => { if (!ws.partnerId && clients.has(ws.id)) tryMatch(ws); }, ws.reportedUntil - Date.now() + 100);
    return;
  }
  // Find the first waiting stranger who is not this client. Inside the
  // 60s rematch window the previous partner is never auto-matched again:
  // getting back together then needs both sides to press rematch.
  for (let i=0;i<queue.length;i++) {
    const candId = queue[i];
    if (candId === ws.id) continue;
    const cand = clients.get(candId);
    if (!cand || cand.readyState !== cand.OPEN || cand.partnerId) continue;
    if (candId === ws.lastPartnerId && ws.rematchWith === candId && ws.rematchUntil > Date.now()) {
      const wait = ws.rematchUntil - Date.now() + 100;
      setTimeout(() => { if (!ws.partnerId && clients.has(ws.id) && queue.includes(ws.id)) tryMatch(ws); }, wait);
      continue;
    }
    queue.splice(i,1);
    ws.partnerId = candId;
    cand.partnerId = ws.id;
    ws.talkedPartnerId=cand.talkedPartnerId=null; ws.talkCounted=cand.talkCounted=false;
    ws.lastPartnerId = candId;
    cand.lastPartnerId = ws.id;
    ws.rematchWith=cand.rematchWith=null; ws.rematchAsk=cand.rematchAsk=false; ws.rematchUntil=cand.rematchUntil=0;
    if (ws.sessionToken) { const a=sessions.get(ws.sessionToken); if(a) a.partnerId=candId; }
    if (cand.sessionToken) { const b=sessions.get(cand.sessionToken); if(b) b.partnerId=ws.id; }
    send(ws, { t: 'matched', country: cand.country || null });
    send(cand, { t: 'matched', country: ws.country || null });
    const tierWs = ws.owner ? 'owner' : (vipTier(ws.uid) || (eventVip(ws.uid)?'event':null)), tierCand = cand.owner ? 'owner' : (vipTier(cand.uid) || (eventVip(cand.uid)?'event':null));
    if (tierWs) { send(ws, { t: 'vip', tier: tierWs, country: ws.country || null }); send(cand, { t: 'vip', tier: tierWs, country: ws.country || null }); }
    if (tierCand) { send(cand, { t: 'vip', tier: tierCand, country: cand.country || null }); send(ws, { t: 'vip', tier: tierCand, country: cand.country || null }); }
    return;
  }
  if (!queue.includes(ws.id)) queue.push(ws.id);
  send(ws, { t: 'searching' });
}

wss.on('connection', (ws, req) => {
  ws.id = nextId++;
  ws.country = null;
  const fwd = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || (req.socket && req.socket.remoteAddress) || '';
  lookupCountry(ip.replace(/^::ffff:/, '')).then((c) => { ws.country = c; if (c && c.code) send(ws, { t: 'selfcountry', code: c.code }); });
  ws.partnerId = null;
  ws.lastPartnerId = null;
  ws.isAlive = true;
  ws.msgTimes = [];
  clients.set(ws.id, ws);
  broadcastOnline();
  send(ws, { t: 'online', n: clients.size });

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'uid' && m.uid) {
      ws.uid = String(m.uid).slice(0, 32); kvFetch(ws.uid); eventVipFetch(ws.uid); ws.owner = !!m.owner && require('crypto').createHash('sha256').update(String(m.owner)).digest('hex') === 'df83376b496a88a82b253766479e69705e57e2a2ad4d59f754da3e73e1ff183f';
    } else if (m.t === 'ref' && m.to) {
      creditRef(ws, String(m.to).slice(0, 32));
    } else if (m.t === 'session' && m.token) {
      ws.sessionToken = String(m.token).slice(0,64);
      let sess = sessions.get(ws.sessionToken);
      if (!sess) { sess = {wsId: ws.id}; sessions.set(ws.sessionToken, sess); }
      else {
        if (sess.timer) { clearTimeout(sess.timer); sess.timer = null; }
        const oldPartnerId = sess.partnerId;
        sess.wsId = ws.id;
        if (oldPartnerId && clients.has(oldPartnerId)) {
          ws.partnerId = oldPartnerId;
          const p = clients.get(oldPartnerId); p.partnerId = ws.id;
          if (p.sessionToken) { const ps = sessions.get(p.sessionToken); if (ps) ps.partnerId = ws.id; }
          send(ws, {t:'resumed', country: p.country||null}); send(p, {t:'resumed', country: ws.country||null});
        }
      }
    } else if (m.t === 'room' && m.code) {
      ws.room=String(m.code).slice(0,64);
      let other=null; for(const c of clients.values()){if(c!==ws&&c.room===ws.room){other=c;break;}} if(other&&other.partnerId&&other.partnerId!==ws.id)unpair(other,true); if(ws.partnerId)unpair(ws,true);
      if(other){pairUp(ws,other); const t=ws.owner?'owner':other.owner?'owner':null; if(t){send(ws,{t:'vip',tier:t,country:ws.country||null});send(other,{t:'vip',tier:t,country:ws.country||null});}}
      else send(ws,{t:'searching'});
    } else if (m.t === 'find') {
      ws.rematchAsk=false;
      if (ws.partnerId) unpair(ws, true);
      removeFromQueue(ws.id);
      tryMatch(ws);
    } else if (m.t === 'cancel') {
      removeFromQueue(ws.id);
    } else if (m.t === 'ping') {
      send(ws, { t: 'pong' });
    } else if (m.t === 'msg') {
      const text = String(m.text || '').slice(0, 1000).trim();
      if (!text) return;
      if (!ws.partnerId) { send(ws, { t: 'no_partner' }); return; }
      if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|me|co|dev|app|site|online|xyz|info|biz|tv|gg|link|page|pages\.dev)\b|t\.me\/|wa\.me\/|bit\.ly|tinyurl)/i.test(text)) { send(ws, { t: 'link_blocked' }); return; }
      const now = Date.now();
      ws.msgTimes = ws.msgTimes.filter((x) => now - x < 5000);
      if (ws.msgTimes.length >= 60) { send(ws, { t: 'slow_down' }); return; }
      ws.msgTimes.push(now);
      send(clients.get(ws.partnerId), { t: 'msg', text, id: String(m.id||'').slice(0,40), reply: m.reply ? { id:String(m.reply.id||'').slice(0,40), text:String(m.reply.text||'').slice(0,200) } : null }); markTalked(ws);
    } else if (m.t === 'voice') {
      const data = String(m.data || '');
      if (ws.partnerId && data.startsWith('data:audio/') && data.length < 6000000) {
        send(clients.get(ws.partnerId), { t: 'voice', data, id: String(m.id||'').slice(0,40) });
      }
    } else if (m.t === 'yt') {
      const id = String(m.id || '');
      if (ws.partnerId && /^[A-Za-z0-9_-]{11}$/.test(id)) send(clients.get(ws.partnerId), { t: 'yt', id });
    } else if (m.t === 'ytsearch') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t:'ytsearch', q:String(m.q||'').slice(0,200), results:Array.isArray(m.results)?m.results.slice(0,12).filter(v=>v&&/^[A-Za-z0-9_-]{11}$/.test(v.id)).map(v=>({id:v.id,title:String(v.title||'').slice(0,200)})):null });
    } else if (m.t === 'karaokeclose') { if (ws.partnerId) send(clients.get(ws.partnerId), {t:'karaokeclose'}); } else if (m.t === 'karaoke') { if (ws.partnerId && /^[A-Za-z0-9_-]{11}$/.test(m.id||'')) send(clients.get(ws.partnerId), {t:'karaoke',id:m.id,lyrics:String(m.lyrics||'').slice(0,20000),title:String(m.title||'').slice(0,200)}); } else if (['rtc','draw','gift','story'].includes(m.t)) { if(ws.partnerId) send(clients.get(ws.partnerId),m); } else if (m.t === 'ytmove') { if(ws.partnerId) send(clients.get(ws.partnerId),{t:'ytmove',x:+m.x||0,y:+m.y||0,w:+m.w||0}); } else if (m.t === 'ytstate') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t: 'ytstate', state: m.state===1?1:2 });
    } else if (m.t === 'story') {
      const id = String(m.id || '');
      if (ws.partnerId && /^[A-Za-z0-9_.-]{3,100}$/.test(id)) send(clients.get(ws.partnerId), { t: 'story', id, title: String(m.title||'').slice(0,200) });
    } else if (m.t === 'storyctl') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t: 'storyctl', action: m.action==='pause'?'pause':'play', time: Number(m.time)||0 });
    } else if (m.t === 'web') {
      const url = String(m.url || '');
      if (ws.partnerId && /^https:\/\//.test(url)) send(clients.get(ws.partnerId), { t: 'web', url: url.slice(0,500), title: String(m.title||'').slice(0,200) });
    } else if (m.t === 'websearch') {
      // Shared Google-style search: same query + same result list on both sides,
      // so either partner can pick a result and control the same search.
      if (ws.partnerId) {
        const results = Array.isArray(m.results) ? m.results.slice(0,10)
          .filter((v) => v && /^https:\/\//.test(String(v.url||'')))
          .map((v) => ({ url: String(v.url).slice(0,500), title: String(v.title||'').slice(0,200), desc: String(v.desc||'').slice(0,220) })) : null;
        send(clients.get(ws.partnerId), { t: 'websearch', q: String(m.q||'').slice(0,200), results });
      }
    } else if (m.t === 'webopen' || m.t === 'webclose') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t: m.t });
    } else if (m.t === 'guess' || m.t === 'guessq') {
      if (ws.partnerId) send(clients.get(ws.partnerId), m);
    } else if (m.t === 'react') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t: 'react', id: String(m.id||'').slice(0,40), emoji: String(m.emoji||'').slice(0,16) });
    } else if (m.t === 'game') {
      if (ws.partnerId) send(clients.get(ws.partnerId), m.game ? { t:'game', game:m.game, data:m.data, from:String(m.from||'').slice(0,32) } : { t:'game', text:String(m.text||'').slice(0,500) });
    } else if (m.t === 'typing') {
      if (ws.partnerId) send(clients.get(ws.partnerId), { t: 'typing' });
    } else if (m.t === 'rematch') {
      if (ws.partnerId) { ws.rematchVote=true; const p=clients.get(ws.partnerId); send(p,{t:'rematch_vote'});
        if (p && p.rematchVote) { send(ws,{t:'rematch_confirmed'}); send(p,{t:'rematch_confirmed'}); }
      } else if (ws.rematchWith && ws.rematchUntil>Date.now()) {
        const p=clients.get(ws.rematchWith);
        if (!p || p.partnerId || p.rematchWith!==ws.id) { ws.rematchAsk=false; send(ws,{t:'rematch_expired'}); }
        else {
          ws.rematchAsk=true;
          if (p.rematchAsk) pairUp(ws,p);
          else { send(ws,{t:'rematch_waiting'}); send(p,{t:'rematch_request'}); }
        }
      } else { ws.rematchAsk=false; send(ws,{t:'rematch_expired'}); }
    } else if (m.t === 'leave') {
      unpair(ws, true);
      removeFromQueue(ws.id);
    } else if (m.t === 'report') {
      // No message content is stored. A report just ends this pairing
      // and flags the session so it waits before matching again.
      const partner = ws.partnerId ? clients.get(ws.partnerId) : null;
      unpair(ws, true, false);
      removeFromQueue(ws.id);
      if (partner) partner.reportedUntil = Date.now() + 60 * 1000;
      send(ws, { t: 'reported' });
    }
  });

  ws.on('close', () => {
    removeFromQueue(ws.id);
    clients.delete(ws.id);
    broadcastOnline();
    if (ws.sessionToken && ws.partnerId) {
      const sess = sessions.get(ws.sessionToken);
      if (sess) { sess.wsId = null; sess.timer = setTimeout(() => { const p = clients.get(ws.partnerId); if (p) unpair(p, true); sessions.delete(ws.sessionToken); }, 10*60*1000); }
    } else unpair(ws, true);
  });
});

// heartbeat: drop dead connections
setInterval(() => {
  for (const ws of clients.values()) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch {}
  }
}, 30000);

server.listen(PORT, () => {
  console.log('Stranger chat listening on port ' + PORT);
});
