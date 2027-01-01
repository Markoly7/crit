/* ===================================================================
   السيرفر على Node: نقل بس (http + ws + ملفات). البروتوكول كله في
   core.mjs — نفس الملف اللي بيشتغل جوه الـWebView على التابلت.
   =================================================================== */
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { attach } from './ws.mjs';
import { qrSvg } from './qr.mjs';
import { createCore } from './core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const require = createRequire(import.meta.url);
require(path.join(ROOT, 'src/engine.js'));
const E = globalThis.CritEngine;

/* الترتيب: البورت من الأمر، وبعده PORT بتاع الهوستات (Render/Railway/Fly)، وبعده CRIT_PORT */
const PORT_NUM = +(process.argv[2] || process.env.PORT || process.env.CRIT_PORT || 8790);
const HOST = process.env.CRIT_HOST || '0.0.0.0';
const pick=(...names)=>{for(const n of names){const p=path.join(ROOT,n);if(fs.existsSync(p))return p}return path.join(ROOT,names[0])};
const NET_PAGE = pick('crit.html','crit-0.9.13-net.html');
const LOCAL_PAGE = pick('crit-local.html','crit-0.9.13-split.html');
const CTL_PAGE = pick('crit-phone.html','crit-0.9.13-controller.html');
const CTL_JS = path.join(ROOT, 'src/controller.js');
const DUMP = process.env.CRIT_DUMP || '';
const dumpStream = DUMP ? fs.createWriteStream(DUMP, {flags:'w'}) : null;
function dumpLine(o){ if(!dumpStream) return; try{ dumpStream.write(JSON.stringify(o)+'\n') }catch(e){} }

const rd=f=>{try{return fs.readFileSync(f,'utf8')}catch(e){return ''}};
const table=rd(NET_PAGE);
let ASSETS='', THEME='';
try{
  const m=table.match(/<script>var ART=[\s\S]*?<\/script>/);
  if(m) ASSETS=m[0].replace(/^<script>/,'').replace(/<\/script>$/,'');
  const st=table.indexOf('<style>');
  if(st>=0){ const en=table.indexOf('</style>',st); THEME=table.slice(st+7,en); }
}catch(e){ console.error('[assets]',e.message) }

function joinUrl(){
  if(process.env.CRIT_URL) return process.env.CRIT_URL.replace(/\/+$/,'').replace(/\/c$/,'')+'/c';
  const ifs=os.networkInterfaces();
  let ip='127.0.0.1';
  for(const k of Object.keys(ifs)) for(const a of ifs[k]||[]){
    if(a.family==='IPv4'&&!a.internal&&!ip.startsWith('192.')&&!ip.startsWith('10.')&&!ip.startsWith('172.')){ip=a.address}
  }
  for(const k of Object.keys(ifs)) for(const a of ifs[k]||[]){
    if(a.family==='IPv4'&&!a.internal){ if(ip==='127.0.0.1'||ip.startsWith('172.')) ip=a.address; }
  }
  return 'http://'+ip+':'+PORT_NUM+'/c';
}

const core = createCore({
  E, qrSvg, joinUrl,
  PAGES:{table, local:rd(LOCAL_PAGE), ctl:rd(CTL_PAGE), ctlJs:rd(CTL_JS)},
  ASSETS, THEME,
  randomBytes:n=>crypto.randomBytes(n),
  dumpLine: DUMP?dumpLine:null,
  GRACE_MS:+(process.env.CRIT_GRACE||60000),
  LOBBY_GRACE:+(process.env.CRIT_LOBBY_GRACE||45000),
  AUTO_DELAY:+(process.env.CRIT_AUTO_DELAY||650),
  SLEEP_MS:+(process.env.CRIT_SLEEP||15000),
  AUTO_LOG:!!process.env.CRIT_AUTO_LOG
});

const server = http.createServer((req,res)=>{
  const u = new URL(req.url,'http://127.0.0.1');
  let body='';
  req.on('data',d=>body+=d);
  req.on('end',()=>{
    let r;
    try{ r=core.httpRequest(req.method,u.pathname,u.search,body); }
    catch(e){ r={status:500,headers:{'content-type':'text/plain'},body:'err '+e.message} }
    res.writeHead(r.status,r.headers);
    res.end(r.body);
  });
});

attach(server, conn=>core.attachConn(conn));

server.listen(PORT_NUM,HOST,()=>{
  console.log('crit-phase3 server http://'+HOST+':'+PORT_NUM+'  join '+joinUrl());
  if(DUMP) console.log('frames dump -> '+DUMP);
});
