/* ===================================================================
   كريت — ريموت الموبايل (مرحلة ٣)
   ده عالم الكرسي كله: إيده، وزراره، ودور مين، والترتيب.
   مش نسخة مصغّرة من الطاولة: مفيش أرض بترسم الطاولة، ومفيش كروت حد تاني.
   اللي بيوصل من السلك صورة مفلترة للكرسي ده بس (server.mjs: wireSnapSeat).
   =================================================================== */
(function(){
  'use strict';
  const $=s=>document.querySelector(s);
  const app=$('#app'), sheetEl=$('#sheet');
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const art=id=>(typeof ART!=='undefined'&&ART[String(id)])||'';
  const LS={
    get(k){try{return localStorage.getItem(k)}catch(e){return null}},
    set(k,v){try{localStorage.setItem(k,v)}catch(e){}},
    del(k){try{localStorage.removeItem(k)}catch(e){}}
  };
  const COLHEX={b:'var(--bronze)',s:'var(--silver)',g:'var(--gold)',d:'var(--diamond)'};
  const COLORNAME={b:'برونزي',s:'فضي',g:'دهبي',d:'ألماس'};
  /* نصوص الشرح: منقولة من ٠٫٩٫١٣ بالحرف — الدوسة الطويلة بتقول نفس الكلام */
  const HELPDESC={
    double:'العبها قبل ما تفتح كريت في الدور ده: نقط الكريت اللي هتفتحه تتضاعف ×2.',
    risk:'المستري اللي هتفتحه في الدور ده قيمته تتضاعف ×2 — البونص يكبر، واللغم يكبر معاه.',
    freeze:'جمّد كريت على الأرض: محدش يقدر يفتحه غيرك لحد ما دورك الجاي يخلص.',
    pressure:'اختار لاعب واجبره يسحب مستري: بونصه ليه، ولغمه عليه.',
    pick:'اسرق كارت عشوائي من إيد لاعب تختاره.',
    snatch:'بيتلعب لوحده: أول ما حد يسحب مستري، تقدر تنتشه ويبقى ليك — بونصه أو لغمه.',
    ankh:'افتح أي كريت على الأرض من غير مفتاح، أو اسحب ٤ مستري واختار واحد منهم.'};
  const KEYDESC={
    b:'بيفتح كريت برونزي (نقطتين). واتنين منه يشتروا مستري.',
    s:'بيفتح كريت فضي (٤ نقط). وواحد منه يشتري مستري.',
    g:'بيفتح كريت دهبي (٦ نقط). وواحد منه يشتري مستري وتختار من كارتين.',
    d:'بيفتح كريت ألماس (٨ نقط). وواحد منه يشتري مستري وتختار من ٣ كروت.'};

  let TBL=null,S=null,ME=null,SEATS=[],PLAYERS=4,JOINURL='';
  /* جداول اللعبة (ألوان الكروت وأرقام رسمها) بتيجي من السيرفر مع الترحيب */
  let COL={},HELP={};
  let turnId=null, askReq=null, screen='boot', endInfo=null, peek=null, note='', noteBad=false;
  /* التفاعل زي المستقرة: كومة المفاتيح بتتفرد بدوسة، والمفتاح بيتختار
     (sel) والكريت اللي بلونه بينوّر (aim)، والدوسة الطويلة بتشرح. */
  let STACK='', SEL=null, press=null, suppressClick=0, tipEl=null;
  let justBack=0;
  let NAME=LS.get('crit3.name')||'';
  let ws=null, isOpen=false, tries=0, dead=false, lastSeen=0;

  function send(o){ try{ if(ws&&ws.readyState===1){ ws.send(JSON.stringify(o)); return true } }catch(e){} return false }
  const colOf=c=>c.k||null, helpOf=c=>c.h||null;

  /* ---------- التوصيل ---------- */
  function connect(){
    if(dead) return;
    const proto=location.protocol==='https:'?'wss':'ws';
    try{ ws=new WebSocket(proto+'://'+location.host+'/ws') }catch(e){ setTimeout(connect,400); return }
    ws.onopen=()=>{ isOpen=true; tries=0; render(); send({t:'hello',role:'controller',token:LS.get('crit3.token')||''}) };
    ws.onclose=()=>{ isOpen=false; render(); if(!dead){ tries++; setTimeout(connect,Math.min(4000,300+tries*350)) } };
    ws.onerror=()=>{};
    ws.onmessage=e=>{ let m;try{m=JSON.parse(e.data)}catch(_){return} handle(m) };
  }
  /* نبضة حياة: السيرفر بيعرف منها إن الموبايل صاحي (مش نايم) */
  setInterval(()=>{ if(isOpen) send({t:'ping'}) },5000);

  function handle(m){
    lastSeen=Date.now();
    switch(m.t){
      case 'welcome':
        TBL=m.tables; COL=(TBL&&TBL.COL)||{}; HELP=(TBL&&TBL.HELP)||{}; PLAYERS=m.players||PLAYERS;
        if(m.join)JOINURL=m.join.url;
        render(); break;
      case 'hello-ok':
        ME={seat:m.seat,name:m.name}; PLAYERS=m.players||PLAYERS;
        LS.set('crit3.seat',String(m.seat));
        note='';
        /* رجع في المهلة: الكمبيوتر كان بيلعب مكانه، ودلوقتي رجع له كرسيه */
        if(m.back){ justBack=Date.now(); setTimeout(()=>{ if(Date.now()-justBack>=3800){ justBack=0; render() } },4000) }
        if(screen==='boot'||screen==='join') screen=S?'play':'wait';
        render(); break;
      case 'need-join':
        ME=null; PLAYERS=m.players||PLAYERS; SEATS=m.seats||[];
        /* كان معاه توكن والكرسي اتشال (طاولة مسحته أو المهلة خلصت) */
        if(LS.get('crit3.token')){ LS.del('crit3.token'); note='الكرسي اتقفل — ادخل تاني'; noteBad=true }
        screen='join'; render(); break;
      case 'seats':
        SEATS=m.seats||[]; PLAYERS=m.players||PLAYERS;
        if(screen==='wait'||screen==='join') render(); break;
      case 'state':
        S=m.snap; if(screen!=='end') screen='play';
        render(); break;
      case 'turn':
        turnId=m.id; render(); break;
      case 'ask':
        askReq={id:m.id,q:m.q}; render(); break;
      case 'moment':
        if(m.ev&&m.ev.t==='peek'&&S&&S.hidden){ peek=S.hidden; render() }
        break;
      case 'end':
        endInfo=m; turnId=null; askReq=null; peek=null; screen='end'; render(); break;
      case 'evicted':
        ME=null; LS.del('crit3.token'); screen='join'; note='الكرسي اتفتح من جهاز تاني'; noteBad=true; render(); break;
      case 'kicked':
        ME=null; LS.del('crit3.token'); S=null; screen='join';
        note=(m.why==='not-in-match')?'الجيم بدأ من غيرك — استنى الجولة تخلص':'الكرسي اتشال من الطاولة — ادخل تاني';
        noteBad=true; render(); break;
      case 'start-ok': break;
      case 'pong': break;
    }
  }

  /* ---------- الانضمام ---------- */
  async function doJoin(){
    const name=(NAME||'').trim();
    if(!name){ note='اكتب اسمك الأول'; noteBad=true; render(); return }
    note='';
    let j=null;
    try{
      const r=await fetch('/join',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({name,token:LS.get('crit3.token')||''})});
      j=await r.json();
    }catch(e){ note='مش قادر أوصل للطاولة'; noteBad=true; render(); return }
    if(!j||j.error){
      note=(j&&j.error==='full')?'الطاولة كاملة':(j&&j.error==='running')?'الجيم شغال — استنى الجولة تخلص':'مش قادر أدخل';
      noteBad=true;
      if(j&&j.error==='full')LS.del('crit3.token');
      render(); return;
    }
    LS.set('crit3.token',j.token); LS.set('crit3.name',j.name); LS.set('crit3.seat',String(j.seat));
    ME={seat:j.seat,name:j.name}; PLAYERS=j.players||PLAYERS;
    screen='wait';
    if(isOpen) send({t:'hello',role:'controller',token:j.token});
    else connect();
    render();
  }

  /* ---------- الحركات ---------- */
  function act(kind,arg){
    if(!turnId) return false;
    const id=turnId; turnId=null;
    send({t:'act',id,kind,arg:arg==null?null:arg});
    render();
    return true;
  }
  function ans(v){
    if(!askReq) return false;
    const id=askReq.id; askReq=null;
    send({t:'ans',id,v});
    render();
    return true;
  }

  /* ---------- المقاسات ----------
     الإيد زي المستقرة بالحرف: كارت ٨٤ في صف واحد وارتفاع ١٢٢.
     الأرض هي اللي بتاخد الباقي: ٤ كروت ٢×٢ + لوحة المستري، وبحجم
     أكبر ما تديه المساحة (العرض سقف، والطول سقف تاني). */
  let CWSIZE=84, GW=110, MPW=108;
  /* ارتفاع صف الإيد = ١١ فوق + الكارت + ٤ تحت + ٦ فاصل الزراير.
     على شاشة قصيرة (≤٧٠٠) الكارت بينزل لـ٧٢ عشان الأرض تفضل الأكبر. */
  let HAND_H=141;
  /* الحركة زي المستقرة بالحرف: كارت بيدخل (cardin)، هزة (nokey)،
     خبطة الكومة (pilehit)، نبضة الشيب (chippulse). بنعلّم الجديد بس. */
  let seenHand=Object.create(null), seenGround=Object.create(null);
  let prevCl={}, hitAt=0, nokeyAt={};
  function resetMotion(){ seenHand=Object.create(null); seenGround=Object.create(null); prevCl={} }
  function handCards(){
    const p=S&&S.P?S.P[S.you]:null;
    return (p&&p.hand)?p.hand.length:0;
  }
  function applySize(){
    document.documentElement.style.setProperty('--cw',CWSIZE+'px');
    document.documentElement.style.setProperty('--cr',Math.max(3,Math.min(7,Math.round(CWSIZE*0.032)))+'px');
    document.documentElement.style.setProperty('--gw',GW+'px');
    document.documentElement.style.setProperty('--mpw',MPW+'px');
  }
  function fit(){
    const app=document.getElementById('app');
    const W=Math.min(window.innerWidth||390,520)-32;
    const H=app&&app.clientHeight?app.clientHeight:(window.innerHeight||844);
    CWSIZE=(H<=700?72:84);
    HAND_H=11+Math.round(CWSIZE*688/480)+4+6;
    MPW=Math.max(80,Math.min(116,Math.round(W*0.27)));
    /* المساحة اللي فاضلة للأرض = الشاشة − الرأس والدور والترتيب والزراير والتذييل − الإيد */
    const acts=document.querySelector('.ct-acts'), hint=document.querySelector('.ct-hint');
    const chromeH=(document.querySelector('.ct-top')||{getBoundingClientRect:()=>({height:30})}).getBoundingClientRect().height
      +(document.querySelector('.ct-turn')||{getBoundingClientRect:()=>({height:52})}).getBoundingClientRect().height
      +(document.querySelector('.ct-scores')||{getBoundingClientRect:()=>({height:58})}).getBoundingClientRect().height
      +(document.querySelector('.ct-foot')||{getBoundingClientRect:()=>({height:32})}).getBoundingClientRect().height
      +(acts?acts.getBoundingClientRect().height:0)+(hint?hint.getBoundingClientRect().height:0)
      +(parseFloat(getComputedStyle(app).rowGap)||8)*7+12;
    const availFloor=Math.max(140,H-chromeH-HAND_H-6);
    /* كارت الأرض: العمود بيحدد العرض، والمساحة الفاضلة بتحدد الطول */
    const colW=Math.floor((W-MPW-8-8)/2);
    let gw=colW;
    const maxH=Math.floor((availFloor-8)/2);
    if(gw*688/480>maxH) gw=Math.floor(maxH*480/688);
    GW=Math.max(46,gw);
    applySize();
    return {cw:CWSIZE,gw:GW,mpw:MPW,availFloor:Math.round(availFloor)};
  }
  function refit(){ /* المقاسات بقت محسوبة مش بالقياس — مفيش حلقة */ }

  /* ---------- الرسم ---------- */
  function cardImg(id,w){ return '<img src="'+art(id)+'" alt="">' }
  function topBar(){
    const on=isOpen;
    return '<div class="ct-top">'
      +'<img src="'+art('logo')+'" alt="كريت">'
      +'<span class="ct-dot'+(on?'':' off')+'" title="'+(on?'متصل':'مقطوع')+'"></span>'
      +'<span class="ct-who">'+(ME?esc(ME.name):'—')+'</span>'
      +(ME?'<span class="ct-seat">كرسي '+(ME.seat+1)+'</span>':'')
    +'</div>';
  }
  function renderBoot(){
    app.innerHTML=topBar()+'<div class="ct-center"><img class="logo" src="'+art('logo')+'" alt="">'
      +'<div class="ct-sub">بيدور على الطاولة…</div></div>';
  }
  function seatsHTML(seats){
    return seats.map(s=>
      '<div class="ct-seatrow'+(ME&&ME.seat===s.seat?' me':'')+'">'
      +'<span class="num">'+(s.seat+1)+'</span>'
      +'<span class="nm">'+(s.name?esc(s.name):'فاضي')+'</span>'
      +'<span class="st">'+(s.filled?(s.connected?'<span class="ok">متصل</span>':'<span class="no">مقطوع</span>'):'مستني لاعب')+'</span>'
      +'</div>').join('');
  }
  /* شاشة الدخول: الحقل بيفضل هو هو — مفيش إعادة بناء بتمسّه.
     كل اللي بيتغيّر هو الكراسي والملاحظة، وده اللي بيمنع الكيبورد إنه يقفل. */
  function renderJoin(){
    const seats=SEATS||[];
    let inp=document.getElementById('nm');
    if(!inp){
      app.innerHTML=topBar()
        +'<div class="ct-center" id="ct-join">'
        +'<img class="logo" src="'+art('logo')+'" alt="">'
        +'<div class="ct-title">اقعد على الطاولة</div>'
        +'<div class="ct-sub">اكتب اسمك، وخد أول كرسي فاضي. الاسم بيتفتكر على الجهاز ده.</div>'
        +'<input class="ct-name" id="nm" maxlength="14" placeholder="اسمك" autocomplete="nickname" inputmode="text" enterkeyhint="done">'
        +'<button class="ct-go" data-join>ادخل</button>'
        +'<div class="ct-note" id="ct-note" style="display:none"></div>'
        +'<div class="ct-seatlist" id="ct-seats"></div>'
        +'</div>';
      inp=document.getElementById('nm');
      inp.value=NAME;
    }
    if(document.activeElement!==inp && inp.value!==NAME) inp.value=NAME;
    const noteEl=document.getElementById('ct-note');
    if(note){ noteEl.style.display=''; noteEl.className='ct-note'+(noteBad?' bad':''); noteEl.textContent=note; }
    else if(noteEl){ noteEl.style.display='none'; noteEl.textContent=''; }
    const sl=document.getElementById('ct-seats');
    if(sl) sl.innerHTML=seats.length?seatsHTML(seats):'';
  }
  function renderWait(){
    const seats=SEATS||[];
    app.innerHTML=topBar()
      +'<div class="ct-center">'
      +'<img class="logo" src="'+art('logo')+'" alt="">'
      +'<div class="ct-title">قاعد على كرسي '+(ME?ME.seat+1:'')+'</div>'
      +'<div class="ct-sub">مستني الطاولة تبدأ الجيم. سيب الصفحة مفتوحة.</div>'
      +(seats.length?'<div class="ct-seatlist">'+seats.map(s=>
          '<div class="ct-seatrow'+(ME&&ME.seat===s.seat?' me':'')+'">'
          +'<span class="num">'+(s.seat+1)+'</span>'
          +'<span class="nm">'+(s.name?esc(s.name):'فاضي')+'</span>'
          +'<span class="st">'+(s.filled?(s.connected?'<span class="ok">متصل</span>':'<span class="no">مقطوع</span>'):'مستني لاعب')+'</span>'
          +'</div>').join('')+'</div>':'')
      +(note?'<div class="ct-note'+(noteBad?' bad':'')+'">'+esc(note)+'</div>':'')
      +'</div>';
  }
  function renderEnd(){
    const sc=(endInfo&&endInfo.scores)||[];
    const rows=sc.slice().sort((a,b)=>(b.ev-a.ev)||(b.cl-a.cl));
    const lead=(endInfo&&endInfo.res&&endInfo.res.lead)||[];
    app.innerHTML=topBar()
      +'<div class="ct-center" style="justify-content:flex-start;padding-top:18px">'
      +'<div class="ct-title">خلص الجيم</div>'
      +'<div class="ct-seatlist">'+rows.map(p=>
          '<div class="ct-seatrow'+(lead.indexOf(p.i)>=0?' me':'')+'">'
          +'<span class="num">'+(p.i+1)+'</span>'
          +'<span class="nm">'+esc(p.n)+(p.i===(ME&&ME.seat)?' (إنت)':'')+'</span>'
          +'<span class="st" style="direction:ltr">'+p.ev+' · '+p.cl+'</span>'
          +'</div>').join('')+'</div>'
      +'<div class="ct-sub">'+(lead.length?'فرعون الكريت: '+lead.map(i=>esc((sc.find(p=>p.i===i)||{}).n||'')).join(' و '):'')+'</div>'
      +'<div class="ct-note">استنى الطاولة تبدأ جيم جديد.</div>'
      +'</div>';
  }
  function scoresBar(){
    if(!S) return '';
    return '<div class="ct-scores">'+S.P.map(p=>{
      const me=p.i===S.you, cur=p.i===S.cur;
      const pulse=prevCl[p.i]!=null&&prevCl[p.i]!==p.cl;
      return '<div class="ct-chip'+(me?' me':'')+(cur?' cur':'')+(p.out?' out':'')+(pulse?' pulse':'')+'">'
        +'<span class="n">'+esc(p.n)
          +(p.left?'<i class="tag">كمبيوتر</i>':(p.away?'<i class="tag">بعيد</i>':(p.out?'<i class="tag">خرج</i>':(p.i===S.cur?'<i class="tag">دوره</i>':''))))+'</span>'
        +'<span class="v">'+fmt(p.cl)+'</span>'
        +'<span class="e">إيفنت '+fmt(p.ev)+'</span>'
      +'</div>';
    }).join('')+'</div>';
  }
  function rememberCl(){ if(S&&S.P){ const m={}; S.P.forEach(p=>{m[p.i]=p.cl}); prevCl=m } }
  function fmt(n){const r=Math.round((n||0)*100)/100;return String(r)}
  function groundRow(){
    if(!S) return '';
    const mine=S.cur===S.you&&!!turnId;
    const legal=(S.legal&&S.legal.opens)||[];
    const crates='<div class="ct-crates">'+S.ground.map(g=>{
      const can=mine&&legal.indexOf(g.id)>=0;
      const fz=g.fz!=null;
      const who=fz&&S.P[g.fz]?esc(S.P[g.fz].n):'متجمد';
      const fresh=!seenGround[g.id]; seenGround[g.id]=1;
      const nk=nokeyAt['g'+g.id]&&Date.now()-nokeyAt['g'+g.id]<420;
      const aim=SEL!=null&&selCol()===g.c;
      return '<div class="ct-crate'+(can?' can':'')+(aim?' aim':'')+(fz?' froz':'')+(fresh?' in':'')+(nk?' nokey':'')+'"'
        +' data-tap-crate="'+g.id+'"'+(can?' data-crate="'+g.id+'"':'')+'>'
        +cardImg(COL[g.c].img)
        +(fz?'<span class="fz">'+who+'</span>':'')
      +'</div>';
    }).join('')+'</div>';
    /* السعر زي المستقرة: شيبس لكل لون تقدر تدفع بيه تحت الكومة،
       ولون واحد بس = الكومة نفسها هي الزرار */
    const buys=(S.legal&&S.legal.buys)||[];
    const on=mine&&buys.length>0;
    let price;
    if(!buys.length){
      price='<span class="mpk off"><i class="kdot" style="background:'+COLHEX.b+'"></i>'+COL.b.need+' '+COLORNAME.b+'</span>';
    }else if(buys.length===1){
      price='<span class="mpk go"><i class="kdot" style="background:'+COLHEX[buys[0]]+'"></i>'+COL[buys[0]].need+' '+COLORNAME[buys[0]]+'</span>';
    }else{
      price=buys.map(c=>'<button class="mpk go" data-buy="'+c+'"><i class="kdot" style="background:'+COLHEX[c]+'"></i>'+COL[c].need+' '+COLORNAME[c]+'</button>').join('');
    }
    const hit=Date.now()-hitAt<340;
    const mp='<div class="ct-mpile'+(on?' on':'')+(hit?' hit':'')+'"'+(on&&buys.length===1?' data-buy="'+buys[0]+'"':'')+'>'
      +'<img src="'+art(29)+'" alt=""><span class="mlb">مستري</span><span class="mprice">'+price+'</span></div>';
    const compact=handCards()>=6;
    const ev=(S.ev&&!compact)?('<div class="ct-lbl" style="justify-content:center">'+esc(S.ev.t)+' <b>+'+S.ev.p+'</b></div>'):'';
    return ev+'<div class="ct-ground">'+mp+crates+'</div>';
  }
  function selCol(){
    const p=S&&S.P?S.P[S.you]:null;
    if(SEL==null||!p) return '';
    const c=(p.hand||[]).find(x=>x.id===SEL);
    return c&&c.k?c.k:'';
  }
  function handRow(){
    if(!S) return '';
    const you=S.P[S.you];
    if(!you) return '';
    const mine=S.cur===S.you&&!!turnId;
    const plays=(S.legal&&S.legal.plays)||[];
    if(!you.hand.length) return '<div class="ct-empty">إيدك فاضية — هتسحب كارت في دورك الجاي.</div>';
    if(STACK&&!you.hand.some(c=>c.k===STACK)) STACK='';
    if(SEL!=null&&!you.hand.some(c=>c.id===SEL)) SEL=null;
    const out=[];
    /* المفاتيح: مكان واحد لكل لون — كومة بعددها، ودوسة بتفردها تختار منها */
    for(const col of ['d','g','s','b']){
      const list=you.hand.filter(c=>c.k===col);
      if(!list.length) continue;
      if(STACK===col||list.length===1) list.forEach(c=>out.push(keyCard(c,mine)));
      else out.push(stackCard(col,list,mine));
    }
    you.hand.filter(c=>c.h).forEach(c=>out.push(helpCard(c,mine,plays)));
    return out.join('');
  }
  function keyCard(c,mine){
    const fresh=!seenHand[c.id]; seenHand[c.id]=1;
    const nk=nokeyAt['h'+c.id]&&Date.now()-nokeyAt['h'+c.id]<420;
    const sel=SEL===c.id;
    return '<div class="ct-card'+(sel?' sel':'')+(mine?'':' dim')+(fresh?' in':'')+(nk?' nokey':'')+'"'
      +' data-tap-card="'+c.id+'" data-key-card="'+c.k+'">'+cardImg(COL[c.k].key)+'</div>';
  }
  function stackCard(col,list,mine){
    const key='stack-'+col;
    const fresh=!seenHand[key]; seenHand[key]=1;
    return '<div class="ct-card'+(mine?'':' dim')+(fresh?' in':'')+'" data-tap-stack="'+col+'">'
      +cardImg(COL[col].key)+'<span class="cnt">'+list.length+'</span></div>';
  }
  function helpCard(c,mine,plays){
    const can=mine&&plays.indexOf(c.id)>=0;
    const fresh=!seenHand[c.id]; seenHand[c.id]=1;
    const nk=nokeyAt['h'+c.id]&&Date.now()-nokeyAt['h'+c.id]<420;
    return '<div class="ct-card'+(can?' can':'')+(mine?'':' dim')+(fresh?' in':'')+(nk?' nokey':'')+'"'
      +' data-tap-card="'+c.id+'"'+(can?' data-card="'+c.id+'"':'')+'>'
      +cardImg(HELP[c.h][1])+'</div>';
  }
  function keyRow(){
    const you=S&&S.P[S.you];
    const st=(you&&you.st)||{};
    const keys=['d','g','s','b'].map(c=>{
      const n=(you?you.hand:[]).filter(k=>k.k===c).length;
      if(!n) return '';
      return '<span class="ct-key"><i style="background:'+COLHEX[c]+'"></i>'+n+'</span>';
    }).join('');
    return '<div class="ct-foot">'
      +'<span>مفاتيحك</span><span class="ct-keys">'+(keys||'<span class="ct-key">—</span>')+'</span>'
      +'<span class="ct-stats">'
      +'<span>نقط <b>'+fmt(st.pts||0)+'</b></span>'
      +'<span>مستري <b>'+(st.my||0)+'</b></span>'
      +'<span>مساعدة <b>'+(st.help||0)+'</b></span>'
      +'</span></div>';
  }
  function renderPlay(){
    if(!S||!TBL){ return renderWait() }
    fit();
    const cur=S.P[S.cur];
    const mine=S.cur===S.you&&!!turnId;
    const banner=mine
      ? '<div class="ct-turn mine"><span>دورك</span><span class="sm">اختار من إيدك أو من الأرض</span></div>'
      : '<div class="ct-turn wait"><span>'+(cur?('دور '+esc(cur.n)):'مستني…')+'</span><span class="sm">'+(cur?'استنى دورك':'')+'</span></div>';
    const acts=mine?actsRow():'';
    /* وهو مش دوره: سطر الطاولة الأخير بدل الفراغ — اللي قاعد بيستنى يقرا اللي بيحصل */
    const compact=handCards()>=6;
    const hint=compact?'':(mine
      ? '<div class="ct-hint">'+esc(hintFor())+'</div>'
      : '<div class="ct-hint">'+esc(S.log||'')+'</div>');
    if(!S||!S.P){ resetMotion() }
    app.innerHTML=topBar()+banner+scoresBar()+awayRow()+armedRow()+groundRow()
      +'<div class="ct-handwrap"><div class="ct-hand">'+handRow()+'</div>'+acts+hint+'</div>'
      +keyRow();
    rememberCl();
  }
  function actsRow(){
    const legal=S.legal||{};
    const you=S.P[S.you];
    /* زي المستقرة: شريط الحركة فيه زرار النظرة (لو معاك ألماس) وزرار العدّي بس */
    const pk=(you&&you.pk&&S.hidden)?'<button class="ct-btn" data-peek>بص على الإيفنت</button>':'';
    return '<div class="ct-acts">'+pk
      +'<button class="ct-btn" data-pass'+(legal.mustPlay?' disabled':'')+'>عدّي الدور</button></div>';
  }
  /* الكرسي الغايب أو المسيب: سطر واحد بيقول اللي بيحصل، من غير أي حركة */
  function awayRow(){
    if(!S) return '';
    const you=S.P[S.you]; if(!you) return '';
    if(you.left) return '<div class="ct-away">الكرسي ده اتساب — الكمبيوتر بيكمل مكانك، ونقطك زي ما هي</div>';
    if(justBack&&Date.now()-justBack<3800) return '<div class="ct-away ok">رجعت — إيدك وكرسيك زي ما هما</div>';
    if(you.away) return '<div class="ct-away">جهازك بعيد — الكمبيوتر بيلعب مكانك لحد ما ترجع</div>';
    return '';
  }
  function armedRow(){
    if(!S) return '';
    const a=[];
    if(S.dbl)a.push('<span>دابل مشتغل ×2</span>');
    if(S.rsk)a.push('<span>ريسك مشتغل ×2</span>');
    return a.length?'<div class="ct-armed">'+a.join('')+'</div>':'';
  }
  function hintFor(){
    const legal=S.legal||{};
    if((legal.opens||[]).length) return 'دوس على الكريت المضوّي';
    if((legal.buys||[]).length) return 'معاك مفاتيح مستري — دوس على الكومة';
    if((legal.plays||[]).length) return 'العب كارت مساعدة من إيدك';
    return 'مفيش حركة — عدّي الدور';
  }
  function renderSheet(){
    if(peek){
      sheetEl.className='on';
      sheetEl.innerHTML='<div class="ct-sheet"><div class="ct-peek">'
        +'<div class="ttl">'+esc(peek.t||'الإيفنت المخفي')+' <span class="ct-note">+'+((peek.p!=null)?peek.p:'')+'</span></div>'
        +'<img src="'+art(peek.img)+'" alt="">'
        +(peek.sub?'<div class="ct-note">'+esc(peek.sub)+'</div>':'')
        +'<button class="ct-btn pri" data-peekclose style="width:100%">تمام</button>'
      +'</div></div>';
      return;
    }
    if(!askReq){ sheetEl.className=''; sheetEl.innerHTML=''; return }
    const q=askReq.q||{};
    const opts=q.opts||[];
    sheetEl.className='on';
    sheetEl.innerHTML='<div class="ct-sheet">'
      +(q.img?'<div style="display:flex;justify-content:center"><img src="'+art(q.img)+'" style="width:74px;border-radius:9px"></div>':'')
      +'<div class="ttl">'+esc(q.title||q.kind||'')+'</div>'
      +'<div class="ct-optrow">'+opts.map((o,i)=>
          '<button class="ct-opt" data-opt="'+i+'">'
          +(o.img?'<img src="'+art(o.img)+'" alt="">':'')
          +(o.key?'<span class="kdot" style="background:'+(COLHEX[o.key]||'var(--accent)')+'"></span>':'')
          +'<span>'+esc(o.l||('اختيار '+(i+1)))+'</span></button>').join('')
      +'</div></div>';
  }
  /* بصمة اللي الشاشة بيعرضه فعلاً — عشان ما نعيدش البناء من غير سبب */
  function screenSig(){
    if(screen==='boot') return 'boot';
    if(screen==='join') return 'join|'+(note||'')+'|'+(noteBad?1:0)+'|'+JSON.stringify(SEATS||[]);
    if(screen==='wait') return 'wait|'+(note||'')+'|'+JSON.stringify(SEATS||[])+'|'+(ME?ME.seat:'');
    if(screen==='end') return 'end|'+JSON.stringify(endInfo||null);
    return 'play|'+(S?S.turn:'')+'|'+SEL+'|'+STACK+'|'+(peek?1:0)+'|'+(askReq?askReq.q&&askReq.q.kind:'')
      +'|'+JSON.stringify(S&&S.P?S.P.map(p=>[p.i,p.ev,p.cl,(p.hand||[]).length,(p.st&&p.st.pts)||0]):null);
  }
  let lastSig='', pressing=false, pendingRender=false;
  function render(force){
    fit();
    const sig=screenSig();
    /* إيد اللاعب على الشاشة: بنأجّل الرسم لحد ما يشيلها */
    if(!force&&screen==='play'&&pressing){ pendingRender=true; return }
    /* شاشة اللعب بتترسم زي الأول (اللعبة كلها بتتغيّر معاها)؛ التخطي
       بس لشاشات الدخول/الانتظار اللي مفيهاش حاجة بتتحرك */
    if(!force&&screen!=='play'&&sig===lastSig) return;
    lastSig=sig;
    if(screen==='boot') renderBoot();
    else if(screen==='join') renderJoin();
    else if(screen==='wait') renderWait();
    else if(screen==='end') renderEnd();
    else{ renderPlay(); refit(); }
    renderSheet();
  }

  /* ---------- الأحداث ----------
     نفس منطق اللمس بتاع المستقرة (driver.js): دوسة على مفتاح = اختيار،
     دوسة على كارت مساعدة = لعب، كومة المفاتيح بتتفرد، والدوسة الطويلة
     بتشرح الكارت من غير ما تلعبه. */
  function tipInfo(el){
    const p=S&&S.P?S.P[S.you]:null; if(!p) return null;
    if(el.hasAttribute('data-tap-stack')){
      const col=el.getAttribute('data-tap-stack');
      if(!COL[col]) return null;
      const n=(p.hand||[]).filter(c=>c.k===col).length;
      return {t:'مفتاح '+COL[col].n, d:KEYDESC[col]+(n>1?' معاك '+n+' منه — دوسة تفرده وتختار واحد.':'')};
    }
    const id=el.getAttribute('data-tap-card'); if(id==null) return null;
    const card=(p.hand||[]).find(x=>String(x.id)===String(id)); if(!card) return null;
    if(card.k) return {t:'مفتاح '+COL[card.k].n, d:KEYDESC[card.k]};
    return {t:HELP[card.h][0], d:HELPDESC[card.h]};
  }
  function showTip(el){
    if(!tipEl){ tipEl=document.getElementById('ct-tip'); if(!tipEl) return }
    const info=tipInfo(el); if(!info) return;
    tipEl.innerHTML='<b>'+esc(info.t)+'</b><span>'+esc(info.d)+'</span>';
    const r=el.getBoundingClientRect();
    tipEl.style.left=Math.max(92,Math.min(window.innerWidth-92,r.left+r.width/2))+'px';
    tipEl.style.top=(r.top+r.height/2)+'px';
    tipEl.classList.add('show');
  }
  function hideTip(){ if(tipEl) tipEl.classList.remove('show') }

  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest&&e.target.closest('[data-tap-card],[data-tap-stack],[data-tap-crate]');
    if(!el){ hideTip(); return }
    press={el,x:e.clientX,y:e.clientY,id:e.pointerId,shown:0,tipT:0};
    press.tipT=setTimeout(()=>{
      if(press&&press.el===el){ press.shown=1; showTip(el) }
    },450);
  });
  document.addEventListener('pointermove',e=>{
    if(!press||e.pointerId!==press.id) return;
    const dx=e.clientX-press.x, dy=e.clientY-press.y;
    if(press.shown&&Math.hypot(dx,dy)>9){ hideTip(); press.shown=0 }
    else if(!press.shown&&Math.hypot(dx,dy)>9){ clearTimeout(press.tipT) }
  });
  document.addEventListener('pointerup',e=>{
    if(!press||e.pointerId!==press.id) return;
    const p=press; press=null; clearTimeout(p.tipT); hideTip();
    const dx=e.clientX-p.x, dy=e.clientY-p.y;
    const el=p.el;
    /* دوسة طويلة طلّعت الشرح: ما تتحسبش لعب ولا اختيار */
    if(p.shown){ suppressClick=performance.now()+350; return }
    const vertical=Math.abs(dy)>Math.abs(dx);
    if(vertical&&Math.hypot(dx,dy)>9&&el.hasAttribute('data-tap-card')){
      const id=+el.getAttribute('data-tap-card');
      const you=S&&S.P?S.P[S.you]:null;
      const card=you&&(you.hand||[]).find(x=>x.id===id);
      /* كارت مساعدة بيتسحب لفوق = بيتلعب (زي المستقرة) */
      if(card&&card.h&&dy<-54&&el.hasAttribute('data-card')){
        suppressClick=performance.now()+350; return act('play',{id});
      }
      /* مفتاح بيتسحب على كريت من نفس لونه = بيفتحه (زي المستقرة) */
      if(card&&card.k){
        const t=document.elementFromPoint(e.clientX,e.clientY);
        const cr=t&&t.closest&&t.closest('[data-crate]');
        if(cr){ suppressClick=performance.now()+350; return act('open',{id:+cr.getAttribute('data-crate')}) }
      }
      suppressClick=performance.now()+350;
      return;
    }
  });
  document.addEventListener('pointercancel',()=>{ if(press){clearTimeout(press.tipT);press=null} hideTip() });

  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-join],[data-card],[data-crate],[data-tap-card],[data-tap-stack],[data-tap-crate],[data-buy],[data-pass],[data-peek],[data-opt],[data-peekclose]');
    if(!el) return;
    if(performance.now()<suppressClick) return;
    if(el.hasAttribute('data-join')) return doJoin();
    if(el.hasAttribute('data-peekclose')){ peek=null; return render() }
    if(el.hasAttribute('data-opt')) return ans(+el.getAttribute('data-opt'));
    if(el.hasAttribute('data-peek')){ if(S&&S.hidden){ peek=S.hidden; render() } return }
    /* كومة مفاتيح: دوسة تفردها، ودوسة تانية تقفلها */
    if(el.hasAttribute('data-tap-stack')){
      const col=el.getAttribute('data-tap-stack');
      STACK=(STACK===col)?'':col; SEL=null; return render();
    }
    /* مفتاح: دوسة = اختيار (مش لعب)، والكريت اللي بلونه بينوّر */
    if(el.hasAttribute('data-key-card')){
      const id=+el.getAttribute('data-tap-card');
      SEL=(SEL===id)?null:id; return render();
    }
    /* كارت مساعدة مش مسموح = هزة زي المستقرة (nokey) */
    if(el.hasAttribute('data-tap-card')&&!el.hasAttribute('data-card')){
      nokeyAt['h'+el.getAttribute('data-tap-card')]=Date.now(); return render();
    }
    if(el.hasAttribute('data-tap-crate')&&!el.hasAttribute('data-crate')){
      nokeyAt['g'+el.getAttribute('data-tap-crate')]=Date.now(); return render();
    }
    if(el.hasAttribute('data-card')){ SEL=null; return act('play',{id:+el.getAttribute('data-card')}) }
    if(el.hasAttribute('data-crate')){ SEL=null; return act('open',{id:+el.getAttribute('data-crate')}) }
    if(el.hasAttribute('data-buy')){ hitAt=Date.now(); const c=el.getAttribute('data-buy'); return act('buy',c||null) }
    if(el.hasAttribute('data-pass')) return act('pass',null);
  });
  document.addEventListener('input',e=>{
    if(e.target&&e.target.id==='nm'){ NAME=e.target.value; LS.set('crit3.name',NAME) }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target&&e.target.id==='nm'){ e.preventDefault(); doJoin() }
  });

  let rt=null;
  /* الكيبورد بيفتح = الـviewport بيتغيّر = resize. لازم الحقل ما يتلمسش:
     بنعيد الرسم بس لو مفيش حقل شغّال، وإلا بنظبط المقاس بس. */
  const onViewport=()=>{
    clearTimeout(rt);
    rt=setTimeout(()=>{
      const a=document.activeElement;
      if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')){ fit(); return }
      render();
    },120);
  };
  window.addEventListener('resize',onViewport);
  if(window.visualViewport) window.visualViewport.addEventListener('resize',onViewport);
  /* إيد اللاعب: بنوقف الرسم طول ما هو داس، وبنرسم بعد ما يشيل */
  document.addEventListener('pointerdown',e=>{
    if(screen!=='play') return;
    pressing=true;
  },true);
  const release=()=>{
    if(!pressing) return;
    pressing=false;
    /* الرسم بعد ما الدوسة تخلص خالص — لو رسمنا في pointerup نفسه
       العنصر بيتشال قبل ما الـclick يوصل له والدوسة تضيع */
    if(pendingRender){ pendingRender=false; setTimeout(()=>render(true),0) }
  };
  document.addEventListener('pointerup',release,true);
  document.addEventListener('pointercancel',release,true);

  /* ---------- الباب للاختبار ---------- */
  window.CTL={
    seat:()=>ME?ME.seat:null,
    name:()=>ME?ME.name:null,
    screen:()=>screen,
    state:()=>S,
    myTurn:()=>!!turnId,
    ask:()=>askReq?askReq.q:null,
    seats:()=>SEATS,
    connected:()=>isOpen,
    note:()=>note,
    token:()=>LS.get('crit3.token'),
    act:(k,a)=>act(k,a),
    ans:v=>ans(v),
    join:()=>doJoin(),
    setName:n=>{NAME=n;LS.set('crit3.name',n)},
    peekShown:()=>!!peek,
    /* للاختبار بس: نحط صورة حالة من بره عشان نقيس الشكل بإيد كبيرة */
    preview:snap=>{S=snap;screen='play';turnId=snap&&snap.legal&&snap.legal.turn?1:null;peek=null;askReq=null;render();return fit()},
    fit:()=>fit(),
    tables:()=>TBL
  };

  /* ---------- الإقلاع ---------- */
  NAME=LS.get('crit3.name')||'';
  screen=LS.get('crit3.token')?'boot':'join';
  render();
  connect();
})();
