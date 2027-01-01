/* ===================================================================
   نواة اللعب: البروتوكول كله (دخول الكراسي، اللوبي، صور الحالة المفلترة،
   الحركات، الأسئلة، الجريس، الانسحاب) من غير أي نقل خالص.
   مفيش http ولا ws ولا fs هنا — اللي بيشغّلها بيدّيها الدوال بتاعتها:
     E            المحرك
     PAGES        {table,local,ctl,ctlJs}
     ASSETS/THEME من صفحة اللعبة
     joinUrl()    العنوان اللي الموبايلات تفتحه
     qrSvg(t)     مولّد الـQR
     randomBytes(n)
     dumpLine(o)  (اختياري) تسجيل الفريمات
   نفس الملف بيشتغل على Node (src/net/server.mjs) وجوه الـWebView
   (src/net/bridge-host.js) — عشان القواعد تفضل ملف واحد.
   =================================================================== */
export function createCore(env){
  const E=env.E, PAGES=env.PAGES||{}, ASSETS=env.ASSETS||'', THEME=env.THEME||'';
  const qrSvg=env.qrSvg, randomBytes=env.randomBytes;
  const joinUrl=env.joinUrl;
  const dumpStream=!!env.dumpLine, dumpLine=env.dumpLine||function(){};
  const GRACE_MS=env.GRACE_MS||60000;
  /* مهلة الكرسي في اللوبي: الموبايل يقفل الصفحة أو يقطع، الكرسي بيفضل
     محجوز شوية (عشان الريلود ما يضيّعش المقعد)، وبعدها بيتشال خالص. */
  const LOBBY_GRACE=env.LOBBY_GRACE||45000;
  const AUTO_DELAY=env.AUTO_DELAY||650;
  const SLEEP_MS=env.SLEEP_MS||15000;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- الإيفنت على السلك: الدوال بتتحسب هنا، والعرض بياخد نص جاهز ---------- */
function evWire(ev){
  if(!ev) return null;
  const G = E.state();
  const out = {img:ev.img, p:ev.p, t:ev.t, sub:ev.sub||null, ok:!!ev.ok, vals:{}, lead:{}};
  if(!G) return out;
  G.P.forEach(p=>{ try{ out.vals[p.i] = ev.show ? ev.show(p) : (ev.f ? ev.f(p) : '') }catch(e){ out.vals[p.i]='' } });
  if(ev.f){
    let mx=-1e9;
    G.P.forEach(p=>{try{const v=ev.f(p);if(v>mx)mx=v}catch(e){}});
    G.P.forEach(p=>{try{out.lead[p.i]= ev.f(p)===mx?1:0}catch(e){out.lead[p.i]=0}});
  }else if(ev.ok){
    G.P.forEach(p=>{try{out.lead[p.i]= ev.ok(p)?1:0}catch(e){out.lead[p.i]=0}});
  }
  return out;
}

/* ---------- الفلترة: اللي كل كرسي بيشوفه ----------
   الكرسي بياخد إيده هو (بالمعرّفات)، ومفاتيحه ونقطه هو، وحركاته القانونية هو.
   والباقي عام: الأرض، والكريت المتجمد ومين جمّده، والإيفنت بعد ما يتكشف،
   والشيبس (نقط ومجموع وفوز وخروج)، وعدد كروت كل إيد كرقم، والدور.
   مش بيروح للموبايل: كروت حد تاني، ولا ترتيب أي كومة، ولا الإيفنت المخفي
   قبل كشفه، ولا نظرة كرسي تاني. */
const NEED={b:2,s:1,g:1,d:1};
function legalFor(s,seat){
  const p=s.P[seat]; if(!p) return null;
  const hand=p.hand||[], ground=s.ground||[];
  const count=q=>q.i===seat?(hand.length||0):(q.handCount||0);
  const have=c=>hand.filter(k=>k.k===c).length;
  const canDouble=hand.some(k=>k.k&&ground.some(g=>(g.fz==null||g.fz===seat)&&g.c===k.k));
  const buys=['d','g','s','b'].filter(c=>have(c)>=NEED[c]);
  const canRisk=buys.length>0||hand.some(c=>c.h==='ankh');
  const opens=ground.filter(g=>(g.fz==null||g.fz===seat)&&hand.some(k=>k.k===g.c)).map(g=>g.id);
  const plays=hand.filter(c=>{
    if(!c.h) return false;
    if(c.h==='double') return !s.dbl&&canDouble;
    if(c.h==='risk') return !s.rsk&&canRisk;
    if(c.h==='freeze') return ground.some(g=>g.fz==null);
    if(c.h==='pick') return s.P.some(q=>q.i!==seat&&count(q)>0);
    if(c.h==='pressure') return s.P.some(q=>q.i!==seat);
    if(c.h==='ankh') return true;
    return false;
  }).map(c=>c.id);
  const canAct=opens.length>0||buys.length>0||plays.length>0;
  return {turn:s.cur===seat, opens, buys, plays, pass:true, mustPlay:!!(s.ev&&s.ev.img===24&&canAct)};
}
function fullSeat(p){
  return {i:p.i, n:p.n, pf:p.pf||null, hand:(p.hand||[]).map(c=>{
      const o={id:c.id}; if(c.k)o.k=c.k; if(c.h)o.h=c.h; return o;
    }),
    st:{b:(p.st&&p.st.b)||0,s:(p.st&&p.st.s)||0,g:(p.st&&p.st.g)||0,d:(p.st&&p.st.d)||0,
        pts:(p.st&&p.st.pts)||0,my:(p.st&&p.st.my)||0,help:(p.st&&p.st.help)||0,sn:(p.st&&p.st.sn)||0},
    ev:p.ev||0, cl:p.cl||0, score:p.score||0, wins:p.wins||0, out:p.out||0,
    ctl:p.ctl||'human', ai:p.ai?1:0, pk:p.pk?1:0, handCount:(p.hand||[]).length,
    away:seatFlags(p.i).away, left:(p.left?1:0)||seatFlags(p.i).left};
}
function pubSeat(p){
  const st=p.st||{};
  return {i:p.i, n:p.n, pf:p.pf||null, ev:p.ev||0, cl:p.cl||0, score:p.score||0,
    wins:p.wins||0, out:p.out||0, ctl:p.ctl||'human', ai:p.ai?1:0,
    away:seatFlags(p.i).away, left:(p.left?1:0)||seatFlags(p.i).left,
    handCount:(p.hand||[]).length,
    crates:(st.b||0)+(st.s||0)+(st.g||0)+(st.d||0)};
}
const conns = new Set();
let rid = 0;
const pending = new Map();
let match = null, lastDone = null;

/* ---------- المرحلة ٤: الغياب والمهلة ----------
   الموبايل بيقطع أو ينام → الكرسي بيتعلّم «غايب» والكمبيوتر بيلعب مكانه
   على طول (الجيم ما بيتجمدش لباقي اللاعبين). المهلة ٦٠ ثانية: لو صاحبه
   رجع بالتوكن قبلها، بيرجع له كرسيه وإيده. بعد المهلة الكرسي بيتساب خالص:
   كروته ترجع الكومة ونقطه تفضل، ويفضل بيلعب كمبيوتر لحد آخر الماتش. */

const seatState = new Map();
function st(seat){
  let s=seatState.get(seat);
  if(!s){ s={away:false,left:false,awaySince:0,lastSeen:Date.now(),grace:null,autoT:null}; seatState.set(seat,s) }
  return s;
}
function seatFlags(seat){
  const s=st(seat);
  return {away:s.away?1:0, left:s.left?1:0};
}
function matchRunning(){ return !!(match && !match.done) }
const wire = {msgs:0, state:0, beat:0, moment:0, ask:0, turn:0, bytes:0, frames:0};
let seq = 0;

/* ---------- الكراسي والتوكنات ---------- */
const reg = new Map();          /* seat -> {seat, token, name, connected, conn} */
const byToken = new Map();      /* token -> seat */
const lobbyGrace = new Map();   /* seat -> مؤقت تحرير الكرسي في اللوبي */
let playersWanted = 4;
function seatInfo(){
  const out=[];
  for(let i=0;i<playersWanted;i++){
    const r=reg.get(i);
    const f=seatFlags(i);
    out.push({seat:i, filled:!!r, name:r?r.name:null, connected:!!(r&&r.connected),
      away:f.away, left:f.left, auto:!!(f.away||f.left)});
  }
  return out;
}
/* العنوان جاي من اللي بيشغّل النواة (Node: من كروت الشبكة، التطبيق: من أندرويد) */
function lobbyMsg(){
  const url=joinUrl();
  return {t:'lobby', players:playersWanted, seats:seatInfo(), running:!!(match&&!match.done),
    join:{url, svg:qrSvg(url), host:url.replace(/^https?:\/\//,'')}};
}
function broadcastLobby(){ for(const c of conns) if(c.role==='table') c.send(lobbyMsg()) }

function seatConn(seat){
  for(const c of conns) if(c.open&&c.role==='controller'&&c.seat===seat) return c;
  for(const c of conns) if(c.open&&c.role==='table'&&c.claim&&c.claim.indexOf(seat)>=0) return c;
  return null;
}
function seatLive(seat){ const c=seatConn(seat); return !!c }

/* ---------- تحرير الكرسي ----------
   الكرسي بيتشال لما صاحبه يمشي خالص (مش وقت الريلود)، ولما الطاولة
   تمسحه بإيدها، ولما الماتش يبدأ من غير ما يكون معاه موبايل. */
function cancelLobbyGrace(seat){
  const g=lobbyGrace.get(seat);
  if(g){ clearTimeout(g); lobbyGrace.delete(seat) }
}
function freeSeat(seat,why){
  const r=reg.get(seat);
  if(!r) return false;
  reg.delete(seat);
  if(byToken.get(r.token)===seat) byToken.delete(r.token);
  cancelLobbyGrace(seat);
  for(const c of conns){
    if(c.role==='controller'&&c.seat===seat){ c.seat=null; send(c,{t:'kicked', why:why||''}) }
    else if(c.role==='table'&&Array.isArray(c.claim)) c.claim=c.claim.filter(s=>s!==seat);
  }
  seatState.delete(seat);
  if(dumpStream) dumpLine({ts:Date.now(), t:'seat', seat, ev:'freed', why:why||''});
  broadcastLobby();
  return true;
}
function scheduleLobbyFree(seat,why){
  if(matchRunning()) return;
  cancelLobbyGrace(seat);
  const t=setTimeout(()=>{
    lobbyGrace.delete(seat);
    const r=reg.get(seat);
    if(r&&!r.connected&&!matchRunning()) freeSeat(seat,why||'lobby-timeout');
  },LOBBY_GRACE);
  if(t.unref) t.unref();
  lobbyGrace.set(seat,t);
}

/* ---------- البث ---------- */
function send(conn,obj){
  const s=JSON.stringify(obj);
  wire.msgs++; wire.bytes+=s.length;
  return conn.send(s);
}
function broadcast(obj){
  for(const c of conns) send(c,obj);
}
/* كل صورة حالة بتتبني لكل كرسي على حدة */
function broadcastState(snap){
  seq++;
  const ev=evWire(snap.ev);
  for(const c of conns){
    const seat = c.role==='controller' ? c.seat : (c.role==='table' ? (c.claim&&c.claim.length?c.claim[0]:null) : null);
    const filtered = (c.role==='table' && (!c.claim||!c.claim.length)) ? wireSnapFull(snap,ev) : wireSnapSeat(snap,seat,ev);
    wire.state++; wire.frames++;
    if(dumpStream){
      dumpLine({seq, ts:Date.now(), t:'frame', role:c.role||'?', seat:(c.role==='controller'?c.seat:null), claim:c.claim||null, snap:filtered});
    }
    send(c,{t:'state', seq, snap:filtered});
  }
  if(dumpStream) dumpLine({seq, ts:Date.now(), t:'truth', snap:wireSnapFull(snap,ev)});
}
function wireSnapFull(s,ev){
  const o=Object.assign({},s);
  o.ev=ev;
  /* حالة الكراسي (غايب/سايب) لازم تبان على الطاولة كمان */
  o.P=(s.P||[]).map(p=>Object.assign({},p,{away:seatFlags(p.i).away,left:(p.left?1:0)||seatFlags(p.i).left}));
  o.hidden=s.hidden?{img:s.hidden.img,p:s.hidden.p,t:s.hidden.t,sub:s.hidden.sub||null,ok:!!s.hidden.ok}:null;
  return o;
}
function wireSnapSeat(s,seat,ev){
  const own=s.P[seat]||null;
  const P=s.P.map(p=>p.i===seat?fullSeat(p):pubSeat(p));
  return {
    you:seat,
    P,
    ground:(s.ground||[]).map(g=>({id:g.id,c:g.c,fz:g.fz==null?null:g.fz})),
    decks:{cr:(s.cr||[]).length, dc:(s.dc||[]).length, my:(s.my||[]).length},
    log:s.log||'', cur:s.cur, humans:s.humans, mode:s.mode, turn:s.turn, round:s.round,
    dbl:s.dbl?1:0, rsk:s.rsk?1:0, ev:ev||null,
    hidden:(own&&own.pk&&s.hidden)?{img:s.hidden.img,p:s.hidden.p,t:s.hidden.t,sub:s.hidden.sub||null,ok:!!s.hidden.ok}:null,
    legal:legalFor({P,ground:s.ground||[],ev:s.ev,dbl:s.dbl,rsk:s.rsk,cur:s.cur},seat)
  };
}

/* ---------- السؤال والدور: مربوطين بالكرسي مش بالكونكشن ---------- */
function askSeat(seat,msg){
  return new Promise((res,rej)=>{
    const id=++rid;
    const rec={id,seat,msg,res,rej,sentTo:null,
      timer:setTimeout(()=>{pending.delete(id);rej(new Error('ask timeout'))},120000)};
    pending.set(id,rec);
    deliver(rec);
  });
}
/* ---------- مين بيلعب الكرسي دلوقتي: صاحبه ولا الكمبيوتر ---------- */
function isAuto(seat){
  const s=st(seat);
  if(s.left) return true;
  if(s.away) return true;
  if(!seatLive(seat)) return true;          /* مفيش كونكشن خالص = الكمبيوتر بيلعب */
  return false;
}
const autoStreak = new Map();   /* حرس ضد اللف: نفس الحركة ٤ مرات = بنمنعها */
function autoAnswerFor(rec){
  const snap=E.snapshot();
  if(!snap) return null;
  if(rec.msg && rec.msg.t==='turn'){
    const legal=legalFor(snap,rec.seat);
    const k=autoStreak.get(rec.seat)||{sig:'',n:0,avoid:null};
    const v=autoMove(legal,rec.seat,snap,k.avoid);
    const sig=JSON.stringify(v);
    if(sig===k.sig){ k.n++; if(k.n>=3&&v.kind==='play') k.avoid=v.arg&&v.arg.id }
    else { k.sig=sig; k.n=1; k.avoid=null }
    autoStreak.set(rec.seat,k);
    if(k.n>=5){ k.n=0; k.avoid=null; if(!(legal&&legal.mustPlay)) return {kind:'pass'} }
    return v;
  }
  return autoAnswer(rec.msg&&rec.msg.q,rec.seat,snap);
}
/* إيقاع: بنستنى شوية قبل حركة الكمبيوتر عشان الطاولة تعرض الحركة اللي قبلها */
function scheduleAuto(rec){
  const s=st(rec.seat);
  if(s.autoT) return;
  /* إيقاع: الرقم الافتراضي ٦٥٠، بس عشوائي شويّة عشان يبان «بيفكر» مش ستروب،
     ولما يبقى فيه أكتر من كرسي كمبيوتر بنقص الوقت عشان الطاولة ما تبطّأش. */
  const autos=[...seatState.values()].filter(v=>v.away||v.left).length;
  const jitter=Math.round(AUTO_DELAY*(autos>1?0.55:1)*(0.75+Math.random()*0.5));
  s.autoT=setTimeout(()=>{
    s.autoT=null;
    if(pending.get(rec.id)!==rec) return;
    let v=null;
    try{ v=autoAnswerFor(rec) }catch(e){ v=null }
    if(v==null) v=(rec.msg&&rec.msg.t==='turn')?{kind:'pass'}:0;
    if(env.AUTO_LOG) console.error('[auto]',rec.seat,JSON.stringify(rec.msg&&rec.msg.t==='turn'?'turn':(rec.msg&&rec.msg.q&&rec.msg.q.kind)),JSON.stringify(v));
    settle(rec.id,v,null);
  },jitter);
}
function deliver(rec){
  /* الكرسي الغايب: مفيش بعت للموبايل — الكمبيوتر بيجاوب مكانه */
  if(isAuto(rec.seat)){ scheduleAuto(rec); return false }
  const c=seatConn(rec.seat);
  if(!c){ scheduleAuto(rec); return false }
  if(dumpStream) dumpLine({ts:Date.now(), t:'askframe', id:rec.id, seat:rec.seat, msg:rec.msg});
  rec.sentTo=c;
  return send(c,Object.assign({id:rec.id},rec.msg));
}

/* ---------- الغياب والرجوع ---------- */
function seatBroadcastStatus(){
  broadcastLobby();
  const snap=E.snapshot();
  if(snap && matchRunning()) broadcastState(snap);
}
function markAway(seat,why){
  if(!matchRunning()) return;
  const s=st(seat);
  if(s.left||s.away) return;
  s.away=true; s.awaySince=Date.now();
  if(s.grace) clearTimeout(s.grace);
  s.grace=setTimeout(()=>markLeft(seat),GRACE_MS);
  if(dumpStream) dumpLine({ts:Date.now(), t:'seat', seat, ev:'away', why:why||''});
  /* الدور اللي مستني عليه: الكمبيوتر بيلعبه */
  for(const rec of pending.values()) if(rec.seat===seat && !rec.auto) { rec.auto=1; deliver(rec) }
  seatBroadcastStatus();
}
function markBack(seat){
  const s=st(seat);
  if(s.left) return false;
  const was=s.away;
  s.away=false; s.awaySince=0;
  if(s.grace){ clearTimeout(s.grace); s.grace=null }
  if(s.autoT){ clearTimeout(s.autoT); s.autoT=null }
  s.lastSeen=Date.now();
  if(was){
    if(dumpStream) dumpLine({ts:Date.now(), t:'seat', seat, ev:'back'});
    resendFor(seat);
    seatBroadcastStatus();
  }
  return was;
}
function markLeft(seat){
  /* الكرسي ممكن يكون اتشال قبل ما المهلة تخلص (الماتش خلص أو الطاولة مسحته):
     من غير الحرس ده بنعلّم «سايب» على كرسي مش موجود، واللي يقعد فيه بعد كده
     بيتلعب مكانه بالكمبيوتر. */
  if(!reg.has(seat)) return;
  const s=st(seat);
  if(s.left) return;
  s.left=true; s.away=false;
  if(s.grace){ clearTimeout(s.grace); s.grace=null }
  try{ E.abandonSeat(seat) }catch(e){}
  if(dumpStream) dumpLine({ts:Date.now(), t:'seat', seat, ev:'left'});
  for(const rec of pending.values()) if(rec.seat===seat && !rec.auto){ rec.auto=1; deliver(rec) }
  seatBroadcastStatus();
}
/* نبضة الحياة: مفيش رسالة من الموبايل لفترة = نايم */
setInterval(()=>{
  if(!matchRunning()) return;
  const now=Date.now();
  for(const [seat,s] of seatState){
    if(s.left||s.away) continue;
    const c=seatConn(seat);
    if(!c) continue;
    if(now-s.lastSeen>SLEEP_MS) markAway(seat,'sleep');
  }
},2000).unref?.();
function resendFor(seat){
  for(const rec of pending.values()) if(rec.seat===seat) deliver(rec);
}
function settle(id,v,conn){
  const p=pending.get(id);
  if(!p) return false;
  if(conn&&conn.role==='controller'&&conn.seat!==p.seat) return false;
  pending.delete(id); clearTimeout(p.timer); p.res(v); return true;
}

/* ---------- المنفذ اللي المحرك بيشوفه ---------- */
const port = {
  now: () => Date.now(),
  changed: snap => { broadcastState(snap) },
  beat: (name,info) => { wire.beat++; broadcast({t:'beat', name, info}) },
  moment: ev => { if(ev){ wire.moment++; broadcast({t:'moment', ev}) } },
  ask: (seat,q) => { wire.ask++; return askSeat(seat,{t:'ask', seat, q}) },
  waitTurn: (seat) => { wire.turn++; return askSeat(seat,{t:'turn', seat}) },
  stopped: () => !!(match && match.stopped)
};

function seatsFree(n){ for(let i=0;i<n;i++) if(!seatLive(i)) return false; return true }
async function startMatch(cfg){
  if(match && !match.done) return {error:'match already running'};
  const players = (cfg.players|0) || 4;
  playersWanted = players;

  /* البشر = الكراسي اللي عليها موبايل متوصل دلوقتي، مش اللي اتسجل وخلاص.
     الكرسي اللي موبايله مشي مبيتحسبش ومبيوقفش البداية (كان بيوقفها
     للأبد لما كرسي قديم يفضل في اللوبي). */
  const t0 = Date.now();
  let live = [];
  while(Date.now()-t0 < (cfg.seatWaitMs||2500)){
    live = [];
    for(let i=0;i<players;i++){ const r=reg.get(i); if(r&&r.connected&&seatLive(i)) live.push(i) }
    if(live.length) break;
    await new Promise(r=>setTimeout(r,50));
  }
  if(!live.length){
    match = {cfg, done:true, stopped:true, t0:Date.now(), res:null, err:'no players', humans:0, ms:0};
    lastDone = match;
    return {error:'مفيش موبايل متوصل بالطاولة'};
  }

  /* الكراسي بتتقفل من غير فجوات: المحرك بيلعب 0..humans-1، والموبايل
     بياخد رقمه من نفس الترتيب. أي كرسي برّه المجموعة بيتشال من اللوبي
     عشان ما يفضلش شبح قاعد في نص الطاولة. */
  const humans = live.length;
  const oldReg = [...reg.entries()];
  const dropped = oldReg.filter(([seat])=>live.indexOf(seat)<0);
  reg.clear(); byToken.clear(); seatState.clear();
  live.forEach((from,k)=>{
    const r=oldReg.find(e=>e[0]===from)[1];
    reg.set(k, Object.assign({}, r, {seat:k}));
    byToken.set(r.token, k);
    seatState.set(k, {away:false,left:false,awaySince:0,lastSeen:Date.now(),grace:null,autoT:null});
  });
  for(const [seat,r] of dropped){
    cancelLobbyGrace(seat);
    if(r.conn){ r.conn=null; send(r.conn,{t:'kicked', why:'not-in-match'}) }
    if(dumpStream) dumpLine({ts:Date.now(), t:'seat', seat, ev:'freed', why:'not-in-match'});
  }
  for(const c of conns){
    if(c.role==='controller'){
      const k=(c.seat==null)?-1:live.indexOf(c.seat);
      if(k<0){ if(c.seat!=null){ c.seat=null; send(c,{t:'kicked', why:'not-in-match'}) } continue }
      c.seat=k;
      const r=reg.get(k);
      if(r){ r.conn=c; r.connected=true }
      send(c,{t:'hello-ok', role:'controller', seat:k, name:(r&&r.name)||'', players:playersWanted, moved:1});
    }else if(c.role==='table'&&Array.isArray(c.claim)&&c.claim.length){
      c.claim=c.claim.map(s=>live.indexOf(s)).filter(k=>k>=0);
    }
  }
  for(const g of lobbyGrace.values()) clearTimeout(g);
  lobbyGrace.clear();

  match = {cfg, done:false, stopped:false, t0:Date.now(), res:null, log:null, scores:null, humans};
  /* الأسماء جاية من الانضمام: الموبايل هو اللي كتبها */
  const seats=[];
  for(let i=0;i<players;i++){
    const r=reg.get(i);
    const fromCfg=(cfg.seats||[])[i]||null;
    seats.push({n:(r&&r.name)||(fromCfg&&fromCfg.n)||('لاعب '+(i+1)), pf:(fromCfg&&fromCfg.pf)||null});
  }
  E.setRng(mulberry32(cfg.seed==null?1:cfg.seed));
  let res=null, err=null;
  try{ res = await E.start({players, humans, mode:cfg.mode||'normal', seats}, port) }
  catch(e){ err = String((e && e.message) || e) }
  const G = E.state();
  match.res = res; match.err = err; match.done = true;
  match.ms = Date.now()-match.t0;
  match.log = G ? G.ml.ev : null;
  match.scores = G ? G.P.map(p=>({i:p.i,n:p.n,ev:p.ev||0,cl:p.cl||0,wins:p.wins||0,out:p.out||0})) : null;
  match.wire = Object.assign({}, wire);
  lastDone = match;
  broadcast({t:'end', res, err, ms:match.ms, scores:match.scores, log:match.log});
  /* اللي قفل موبايله في نص الماتش: كرسيه بيتشال بعد ما الجيم يخلص */
  for(const [seat,r] of reg) if(!r.connected) scheduleLobbyFree(seat,'after-match');
  return {ok:!err};
}

/* ---------- صفحات وملفات ---------- */

  /* ---------- HTTP: بترجع الرد بدل ما تكتبه ----------
     نفس المسارات اللي كانت على السلك بالحرف. */
  function httpRequest(method,pathname,search,bodyText){
    const q=new URLSearchParams(search||'');
    const html=(body)=>({status:200,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'},body});
    const js=(body,ct)=>({status:200,headers:{'content-type':(ct||'application/javascript')+'; charset=utf-8','cache-control':'no-store'},body});
    const jout=(obj,code)=>({status:code||200,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'},body:JSON.stringify(obj)});
    if(pathname==='/') return html(PAGES.table);
    if(pathname==='/local') return html(PAGES.local);
    if(pathname==='/c'||pathname==='/controller') return html(PAGES.ctl);
    if(pathname==='/ctl.js') return js(PAGES.ctlJs);
    if(pathname==='/assets.js') return js(ASSETS);
    if(pathname==='/theme.css') return {status:200,headers:{'content-type':'text/css; charset=utf-8','cache-control':'no-store'},body:THEME};
    if(pathname==='/health') return jout({ok:true,now:Date.now(),
      match:match?{done:match.done,ms:match.ms,turn:(E.state()||{}).turn}:null,
      seats:seatInfo(),join:joinUrl()});
    if(pathname==='/log'){const m=(match&&match.done)?match:(lastDone||match);
      return jout({res:m&&m.res,err:m&&m.err,ms:m&&m.ms,log:m&&m.log,scores:m&&m.scores,wire:m&&m.wire,seats:seatInfo()})}
    if(pathname==='/seats') return jout({players:playersWanted, seats:seatInfo(), join:joinUrl()});
    /* الطاولة بتشيل كرسي قديم بإيدها من غير ما تعيد تشغيل السيرفر */
    if(pathname==='/seat/clear'&&method==='POST'){
      let b={};try{b=JSON.parse(bodyText||'{}')}catch(e){}
      if(matchRunning()) return jout({error:'match running'},409);
      const ok=freeSeat(b.seat|0,'table-clear');
      return jout({ok, seats:seatInfo()});
    }
    if(pathname==='/reset'&&method==='POST'){
      if(matchRunning()) return jout({error:'match running'},409);
      const n=reg.size;
      for(const seat of [...reg.keys()]) freeSeat(seat,'reset');
      return jout({ok:true, cleared:n, seats:seatInfo()});
    }
    if(pathname==='/join'&&method==='POST'){
      let b={};try{b=JSON.parse(bodyText||'{}')}catch(e){}
      const name=String(b.name||'').trim().slice(0,14);
      let token=String(b.token||'');
      if(token&&byToken.has(token)){
        const seat=byToken.get(token), r=reg.get(seat);
        if(name&&r) r.name=name;
        if(r) broadcastLobby();
        return jout({seat, token, name:r?r.name:name, players:playersWanted});
      }
      let seat=-1;
      for(let i=0;i<playersWanted;i++) if(!reg.has(i)){seat=i;break}
      if(seat<0) return jout({error:'full',players:playersWanted},409);
      if(!name) return jout({error:'name'},400);
      /* الجيم شغال: اللي جوه بيدخل بتوكنه، لكن لاعب جديد بيستنى الجولة الجاية */
      if(matchRunning()) return jout({error:'running',players:playersWanted},409);
      token=randomBytes(16).toString('hex');
      reg.set(seat,{seat,token,name,connected:false,conn:null});
      byToken.set(token,seat);
      broadcastLobby();
      return jout({seat, token, name, players:playersWanted});
    }
    if(pathname==='/qr.svg'){
      const t=q.get('text')||joinUrl();
      return {status:200,headers:{'content-type':'image/svg+xml; charset=utf-8','cache-control':'no-store'},body:qrSvg(t)};
    }
    return {status:404,headers:{'content-type':'text/plain'},body:'no'};
  }

function attachConn(conn){
  conn.role='watch'; conn.seat=null; conn.claim=[];
  conns.add(conn);
  send(conn,{t:'welcome', tables:{COL:E.COL,HELP:E.HELP,SET_LEN:E.SET_LEN,MAX_ROUNDS:E.MAX_ROUNDS,
    EV:E.EV.map(e=>({img:e.img,p:e.p,t:e.t,sub:e.sub||null,ok:!!e.ok}))},
    join:{url:joinUrl()}, players:playersWanted});

  conn.onmessage = txt=>{
    let m;try{m=JSON.parse(txt)}catch(e){return}
    if(conn.role==='controller'&&conn.seat!=null){ const s2=st(conn.seat); s2.lastSeen=Date.now() }
    if(m.t==='hello'){
      conn.role=m.role||'watch';
      conn.claim=Array.isArray(m.seats)?m.seats.filter(s=>Number.isInteger(s)):[];
      if(conn.role==='controller'){
        const token=String(m.token||'');
        const seat=byToken.has(token)?byToken.get(token):-1;
        if(seat<0){ conn.seat=null; send(conn,{t:'need-join', players:playersWanted, seats:seatInfo()}); return }
        const r=reg.get(seat);
        /* الكرسي بيرجع لصاحبه: نفس التوكن = نفس الكرسي */
        for(const c of conns){ if(c!==conn&&c.role==='controller'&&c.seat===seat){ c.seat=null; send(c,{t:'evicted'}) } }
        conn.seat=seat; r.conn=conn; r.connected=true;
        cancelLobbyGrace(seat);
        const wasAway=markBack(seat);
        send(conn,{t:'hello-ok', role:'controller', seat, name:r.name, players:playersWanted, back:wasAway?1:0});
        send(conn,{t:'seats', players:playersWanted, seats:seatInfo()});
        const G=E.state();
        if(G&&match&&!match.done){
          /* رجع في نص الماتش: صورته الحالية على طول، والسؤال/الدور اللي مستنيينه عليه */
          const s=E.snapshot();
          if(s) send(conn,{t:'state', seq, snap:wireSnapSeat(s,seat,evWire(s.ev)), resume:true});
          resendFor(seat);
        }
        broadcastLobby();
        return;
      }
      if(conn.role==='table'){
        for(const c of conns){ if(c===conn||c.role!=='table'||!c.claim) continue; c.claim=c.claim.filter(s=>conn.claim.indexOf(s)<0) }
        const running=matchRunning();
        send(conn,{t:'hello-ok', role:'table', seats:conn.claim,
          lobby:(conn.claim.length||running)?null:lobbyMsg(), resume:running?1:0});
        if(conn.claim.length||running){
          const G=E.state();
          if(G){ const s=E.snapshot(); if(s) send(conn,{t:'state', seq, snap:wireSnapFull(s,evWire(s.ev)), resume:true}) }
        }
        if(!conn.claim.length&&!running) send(conn,lobbyMsg());
        return;
      }
      send(conn,{t:'hello-ok', role:conn.role, seats:conn.claim});
      return;
    }
    if(m.t==='lobby'){
      playersWanted=Math.max(2,Math.min(6,(m.players|0)||playersWanted));
      /* قلّلنا عدد الكراسي: اللي برّه العدد بيتشال */
      if(!matchRunning()) for(const seat of [...reg.keys()]) if(seat>=playersWanted) freeSeat(seat,'players');
      broadcastLobby(); return }
    if(m.t==='start'){ startMatch(m.cfg||{}).then(r=>send(conn,{t:'start-ok', r})); return }
    if(m.t==='act'){ settle(m.id,{kind:m.kind,arg:m.arg},conn); return }
    if(m.t==='ans'){ settle(m.id,m.v,conn); return }
    if(m.t==='stop'){ if(match) match.stopped=true; E.stop(); return }
    if(m.t==='ping'){
      if(conn.role==='controller'&&conn.seat!=null){
        const s2=st(conn.seat);
        s2.lastSeen=Date.now();
        if(s2.away&&!s2.left) markBack(conn.seat);
      }
      send(conn,{t:'pong', id:m.id, now:Date.now()}); return }
  };
  conn.onclose = ()=>{
    conns.delete(conn);
    if(conn.role==='controller'&&conn.seat!=null){
      const r=reg.get(conn.seat);
      if(r&&r.conn===conn){ r.conn=null; r.connected=false }
      /* مش بنوقف الماتش: الكرسي بيعلّم غايب، والكمبيوتر بيلعبه لحد ما يرجع */
      markAway(conn.seat,'close');
      /* بره الماتش مفيش كمبيوتر يكمّل: الكرسي بيتشال بعد مهلة قصيرة */
      if(!matchRunning()) scheduleLobbyFree(conn.seat,'lobby-close');
      broadcastLobby();
    }
  };
}

  return {httpRequest, attachConn, joinUrl,
    info:()=>({players:playersWanted,seats:seatInfo(),match:match?{done:match.done}:null,wire})};
}
