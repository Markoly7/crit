/* ===================================================================
   كريت — كلاينت السلك: نفس العرض، بس المحرك على الطرف التاني.
   بيحوّل رسايل السلك لنفس الطابور اللي العرض بيعرض منه، وبيرجّع
   السؤال والدور من نفس الجسم (serveAsk / serveTurn) بتاع العرض المحلي.
   الحركة بتسافر بالمعرّف بس — اللي بيبعت شايف نسخة من الحالة، مش الكائن الحي.
   مرحلة ٣: الطاولة بقت شاشة عرض من غير كرسي (إلا لو ?seat= اتحدد)،
   وبقت بتستقبل حالة الكراسي (lobby) عشان تعرض QR واللي قاعد ومين متصل.
   =================================================================== */
(function(){
  if(window.CritNet) return;
  const stats={msgs:0,state:0,beat:0,moment:0,ask:0,turn:0,end:0,lobby:0,connected:false,opened:0,reconnects:0};
  const Q=(function(){
    try{const q=new URLSearchParams(location.search);const s=q.get('seat');return s==null?null:(+s)}catch(e){return null}
  })();
  /* العنوان: لو الصفحة متقدّمة من سيرفر (ويب) بنستخدم نفس الهوست.
     لو الصفحة مفتوحة من ملف أو من 127.0.0.1 (التطبيق) بنستخدم العنوان
     اللي البيلد حاططه في window.CRIT_SERVER. */
  function wsUrl(){
    const fixed=(window.CRIT_SERVER||'').replace(/\/+$/,'');
    /* الصفحة جاية من سيرفر: نفس الهوست (سواء ويب أو 127.0.0.1 على الكمبيوتر) */
    if(location.protocol!=='file:'&&location.host) return (location.protocol==='https:'?'wss':'ws')+'://'+location.host+'/ws';
    /* الصفحة مفتوحة من ملف (التطبيق): العنوان اللي البيلد حاططه */
    return fixed?fixed.replace(/^http/,'ws')+'/ws':'';
  }
  let url=wsUrl();
  let ws=null,startRes=null,startRej=null,helloOk=false,waits=[],retry=0,lastState=null,dead=false,lobby=null;

  const V=()=>window.__VIEW;
  function send(o){try{if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));return true}}catch(e){}return false}
  function whenOpen(fn){ if(ws&&ws.readyState===1) fn(); else waits.push(fn) }
  function open(){
    if(!url) url=wsUrl();
    if(!url){ stats.noServer=true; return }
    try{ws=new WebSocket(url)}catch(e){setTimeout(open,250);return}
    ws.onopen=()=>{
      stats.connected=true;stats.opened++;
      send(Q==null?{t:'hello',role:'table'}:{t:'hello',role:'table',seats:[Q]});
      const w=waits;waits=[];w.forEach(f=>{try{f()}catch(e){}});
    };
    /* المرحلة ٤: الطاولة بترجع تاني بعد ما الصفحة تتعمل ريلود أو التاب يتفتح —
       مش بنبطّل المحاولة بعد ما الجيم يبدأ، الجيم على السيرفر. */
    ws.onclose=()=>{ stats.connected=false; if(!dead){stats.reconnects++;setTimeout(open,250+Math.min(2000,stats.reconnects*150))} };
    ws.onerror=()=>{};
    ws.onmessage=m=>{ let d;try{d=JSON.parse(m.data)}catch(e){return} handle(d) };
  }
  function handle(m){
    stats.msgs++;
    switch(m.t){
      case 'hello-ok':
        helloOk=true;
        if(m.resume){ try{ if(window.__VIEW&&window.__VIEW.enter) window.__VIEW.enter() }catch(e){} }
        if(m.lobby)applyLobby(m.lobby);
        break;
      case 'lobby': stats.lobby++; applyLobby(m); break;
      /* الطاولة شاشة عرض: الحالة بتترسم أول ما توصل (مفيش دور بيحرّكها).
         من غير كده، تاب اتعمله ريلود في نص الماتش بيفضل على شاشة البداية. */
      case 'state': stats.state++; lastState=m.snap; V().push({t:'state',snap:m.snap}); pump(); break;
      case 'beat': stats.beat++; V().push({t:'beat',name:m.name,info:m.info}); pump(); break;
      case 'moment': stats.moment++; if(!V().now(m.ev)) V().push({t:'moment',ev:m.ev}); pump(); break;
      case 'ask':
        stats.ask++;
        V().serveAsk(m.seat,m.q).then(v=>send({t:'ans',id:m.id,v}),e=>console.error('ask',e));
        break;
      case 'turn':
        stats.turn++;
        V().serveTurn(m.seat).then(a=>{
          const arg=(a&&a.arg&&typeof a.arg==='object')?{id:a.arg.id}:(a?a.arg:null);
          send({t:'act',id:m.id,kind:a?a.kind:null,arg});
        },e=>console.error('turn',e));
        break;
      case 'end':
        stats.end++;
        /* آخر صورة حالة وصلت قبل نهاية الماتش — دي اللي الطاولة عرضتها */
        stats.final=lastState;
        stats.finalScores=m.scores||null;
        stats.finalRes=m.res||null;
        stats.finalRenders=window.__RENDERS||0;
        V().drain().then(()=>{const r=startRes;startRes=null;if(r)r(m.res)});
        break;
      case 'error': console.error('server error',m.message); break;
    }
  }
  function pump(){ try{ if(window.__VIEW&&window.__VIEW.drain) window.__VIEW.drain() }catch(e){} }
  function applyLobby(m){
    lobby=m;
    if(window.__VIEW&&window.__VIEW.lobby) window.__VIEW.lobby(m);
  }
  window.CritNet={
    seat:Q,
    lobby:Q==null,
    seats:()=>lobby?lobby.seats:null,
    join:()=>lobby?lobby.join:null,
    stats:()=>Object.assign({},stats),
    ready:()=>helloOk,
    setPlayers:n=>send({t:'lobby',players:n}),
    /* الطاولة بتشيل كرسي قديم (موبايل قفل ومش راجع) من غير ما تعيد تشغيل السيرفر */
    clearSeat:seat=>fetch('/seat/clear',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({seat:seat})}).then(r=>r.json()).catch(()=>null),
    resetTable:()=>fetch('/reset',{method:'POST'}).then(r=>r.json()).catch(()=>null),
    shutdown:()=>{dead=true;try{ws&&ws.close()}catch(e){}},
    engine:{
      start(cfg,port){
        const c={players:cfg.players,humans:cfg.humans,mode:cfg.mode,
          seats:(cfg.seats||[]).map(s=>s?{n:s.n,pf:s.pf||null}:null),
          seed:(window.CRIT_SEED==null?1:+window.CRIT_SEED)};
        return new Promise((res,rej)=>{ startRes=res;startRej=rej; whenOpen(()=>{ if(!send({t:'start',cfg:c})) rej(new Error('no socket')) }) });
      },
      state:()=>window.__VIEW?window.__VIEW.view():null,
      stop:()=>{send({t:'stop'})},
      snapshot:()=>null,
      setController:()=>false,
      emitted:()=>[]
    }
  };
  /* الصفحة اللي بتبدأ أونلاين لوحدها (صفحة الطاولة) بتوصّل فورًا.
     الصفحة المستقرة بتوصّل بس لما اللاعب يختار «أونلاين». */
  window.CritNet.connect=open;
  if(window.CRIT_AUTO_NET) open();
})();
