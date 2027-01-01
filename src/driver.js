/* ===================================================================
   كريت — العرض المحلي (السائق): نفس الشكل بالحرف، بس بياخد الحالة من المحرك
   وبيوصل تلات قنوات: سؤال، استنى الدور، لحظة على الطاولة.
   =================================================================== */
const $=s=>document.querySelector(s);
const {COL,HELP,EV,SET_LEN,MAX_ROUNDS,canAct,canDouble,canRisk,better}=CritEngine;
/* ---------- الوصلة: محلي زي ما هو، أو المحرك على السلك (مرحلة ٢) ----------
   الشكل واحد في الحالتين: نفس العرض، نفس الطابور، نفس الشيتات.
   اللي بيتغير بس هو مين بيحمل المحرك: هنا، ولا على ١٢٧.٠.٠.١. */
/* المحرك بيتختار وقت اللعب: محلي (المحرك اللي في الصفحة) أو الشبكة.
   قبل كده كان الاختيار وقت البناء — ده اللي كان هيخلي أونلاين يكسر عادي. */
function ENG(){ return (ONLINE&&typeof window!=='undefined'&&window.CritNet&&window.CritNet.engine)?window.CritNet.engine:CritEngine }
const sleep=t=>new Promise(r=>setTimeout(r,t));
const PACE=1.8;
const T=ms=>Math.round(ms*PACE);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function fmt(n){const r=Math.round(n*100)/100;return String(r)}
/* مين بيبص على الطاولة دلوقتي — ده بقى بتاع العرض، مش المحرك */
let VIEW=-1,waiting=null;
function me(){return G?G.P[VIEW]:null}
const LAB=false;
/* ---------- الصوت: نفس محرك الأساسية (عيّنات حقيقية) ---------- */
let mute=0,VOL=.8,VIB=1;
function snd(n){try{SFX.play(n)}catch(e){}}
function buzz(kind){
  if(!VIB)return;
  try{if(navigator.vibrate)navigator.vibrate(kind==='mine'?180:[40,70,40])}catch(e){}
}
function applySnd(){try{SFX.setVolume(VOL);SFX.setMuted(!!mute)}catch(e){}}
/* ---------- كلام الطاولة: مولّده الخاص، عشان ما يلمسش عشوائية اللعبة ---------- */
const R2=(function(){let __sr=0x2f6e2b1;return()=>{__sr=(__sr*1664525+1013904223)>>>0;return __sr/4294967296}})();
const SAY={
  gap:15000,
  mustGap:1500,
  perRound:1,
  chance:{big:1,mid:.35,small:.12,must:1}
};
const PHRASES={core:['اتنتشت!','اتنتشت تاني!','العرش اتهز!','لعنة الفرعون!','فرعون الكريت!','كنز المقبرة!','خدها وطار!','قسمة العدل!','الفرمان نزل!'],extra:['ودّي!','قلبها!','سيبها على الله!','يا ألماظ!','ألماظ دبل!','دبل يا معلم!','يا صابت يا خابت!','محلك سر!','اشرب!','إيدك خفيفة!','مفتاح الحياة!']};
let lastPhrase='',lastPhraseAt=0,sayRound=-1,sayRoundCount=0,sayTotal=0;
function say(group,key,tier){
 const list=PHRASES[group];if(!list)return false;
 const now=Date.now();
 if(G&&G.round!==sayRound){sayRound=G.round;sayRoundCount=0}
 const lv=tier||(group==='core'?'big':'small');
 const must=lv==='must';
 if(!must&&now-lastPhraseAt<SAY.gap)return false;
 if(!must&&sayRoundCount>=SAY.perRound)return false;
 const ch=SAY.chance[lv]==null?SAY.chance.small:SAY.chance[lv];
 if(ch<1&&R2()>ch)return false;
 let t=key||list[Math.floor(R2()*list.length)];
 if(t===lastPhrase&&!must){if(key)return false;const alt=list.filter(x=>x!==t);if(!alt.length)return false;t=alt[Math.floor(R2()*alt.length)]}
 lastPhrase=t;lastPhraseAt=now;sayRoundCount++;sayTotal++;phraseFX(t);return true}
let G=null,sel=null;
var CART={};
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
const COLKEY={b:'bronze',s:'silver',g:'gold',d:'diamond'};
const COLHEX={b:'var(--bronze)',s:'var(--silver)',g:'var(--gold)',d:'var(--diamond)'};

const APP=$('#app'), OV=$('#ov');
/* أيقونات زرار الخروج والجيم الجديد — نفس طريقة باقي أيقونات اللعبة */
const ICON_EXIT='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>';
const ICON_NEW='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
let SCREEN='setup', NAMES=null, seenCards=new Set(), prevNums={};

function art(id){return CART[String(id)]||ART[String(id)]||''}
/* تسخين الرسم: بنفك ضغط كل الكروت مرة واحدة وإحنا لسه في الإعدادات، فأول طاولة تظهر من غير تعطّل */
function warmArt(){
 try{Object.keys(ART).forEach(k=>{const im=new Image();im.src=art(k);if(im.decode)im.decode().catch(()=>{})})}catch(e){}
}
function card(id,cls,attrs,key,kind,bright){
  const k=String(key==null?id:key);
  return '<div class="card '+(cls||'')+(bright?' bloom':'')+'" '+(attrs||'')+(kind?' data-key="'+k+'" data-kind="'+kind+'"':'')+'>'
    +(bright?'<img class="glow" src="'+art(id)+'" alt="" aria-hidden="true">':'')
    +'<img src="'+art(id)+'" alt=""></div>';
}

/* ---------- الهيدر ---------- */
function topbar(){
  return '<div class="topbar" id="sec-top"><img class="wm wmw-table" src="'+LOGO+'" alt="كريت">'
   + '<span class="pill turn">'+(G.round<=SET_LEN?'جولة '+G.round+' من 4':'جولة إضافية')+(G.cur>=0?' · '+esc(G.P[G.cur].n):'')+'</span>'
   + '<span class="spacer"></span>'
   + '<button class="iconbtn" data-a="settings" aria-label="الإعدادات"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg></button>'
   + '<button class="iconbtn" data-a="rules" aria-label="القواعد"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/></svg></button></div>';
}

/* ---------- شيبس اللاعبين ---------- */
function chipHTML(p){
  const cur=G.cur===p.i, view=VIEW===p.i;
  let danger=false;
  if(LAB&&G.round>=3&&G.P.length>1&&!p.out&&!(typeof elimOn==='function'&&elimOn())){const o=G.P.slice().sort((a,b)=>(b.ev||0)-(a.ev||0)||(b.cl||0)-(a.cl||0));danger=o[o.length-1]===p}
  let wins='';for(let w=0;w<4;w++)wins+='<i class="'+(w<p.wins?'on':'')+'"></i>';
  const cr=p.st?('كريت '+((p.st.b||0)+(p.st.s||0)+(p.st.g||0)+(p.st.d||0))):'';
  const pf=p.pf||null;
  return '<div class="chip '+(cur?'me':'')+(view&&!cur?' view':'')+(pf?' pf':'')+(danger?' risk':'')+(p.out?' out':'')+'" data-chip="'+p.i+'"'
   +(pf?' style="--pc:'+pcHex(pf)+'"':'')+'>'
   +(pf?'<img class="pmark" src="'+markSrc(pf.m)+'" alt="">':'')
   + '<div class="nm">'+esc(p.n)+'</div>'
   + '<div class="pt'+(p.ev?'':' z')+'"><span class="num" data-num="e:'+p.i+'">'+fmt(p.ev||0)+'</span><small>إيفنت</small></div>'
   + '<div class="wins">'+wins+'<span class="cl"><small>مجموع</small><b data-num="c:'+p.i+'">'+fmt(p.cl||0)+'</b></span></div>'
   + (cr?'<div class="crate">'+cr+'</div>':'')
   + (p.out?'<div class="outtag">خرج</div>':'')
   + (p.left?'<div class="outtag gone">ساب اللعبة</div>':(p.away?'<div class="outtag away">بعيد — الكمبيوتر بيلعب</div>':''))
   + '<i class="presence'+(p.left?' gone':(p.away?' away':''))+'"></i>'
  + '</div>';
}

/* ---------- صندوق الإيفنت ---------- */
function evProgress(){
  const ev=G.ev;if(!ev)return '';
  /* على السلك الدوال مش بتيجي: السيرفر بيبعت النص جاهز واللي متصدر */
  const show=p=>{try{return ev.vals?String(ev.vals[p.i]==null?'':ev.vals[p.i]):(ev.show?ev.show(p):(ev.f?ev.f(p):''))}catch(e){return ''}};
  const mx=ev.f?Math.max.apply(null,G.P.map(p=>{try{return ev.f(p)}catch(e){return -1e9}})):null;
  return '<div class="prog">'+G.P.map(p=>{
    const t=show(p);
    const lead=ev.lead?(!!ev.lead[p.i]):(ev.f?ev.f(p)===mx:(ev.ok?!!ev.ok(p):false));
    return '<span class="'+(lead?'lead':'')+'">'+esc(p.n)+': '+esc(String(t))+'</span>';
  }).join('')+'</div>';
}
function eventHTML(){
  const ev=G.ev;
  if(!ev){
    return '<div class="eventbox" id="sec-ev">'+card(30,'','style="width:34px"','evback')
     + '<div class="et"><div class="ttl">الإيفنت مخفي <span class="muted">بيتقلب الجولة ٣</span></div>'
     + '<div class="txt">مفيش نقط إيفنت قبل الكشف.</div></div></div>';
  }
  return '<div class="eventbox live" id="sec-ev">'+card(ev.img,'','style="width:44px"','ev'+ev.img)
   + '<div class="et"><div class="ttl">'+esc(ev.t)+' <span class="evpt">+'+ev.p+'</span></div>'
   + '<div class="txt">'+(ev.sub?esc(ev.sub)+' · ':'')+(ev.ok?'أول واحد يوصل للشرط من الجولة ٣ ياخده.':'بيتحسب آخر الجولة ٤.')+'</div>'
   + evProgress()+'</div></div>';
}

/* ---------- الأرض ---------- */
function groundHTML(){
  const p=me(),h=p?p.hand:[],mine=G.cur==VIEW&&!!waiting;
  if(!G.ground.length)return '<div class="empty">الأرض فاضية</div>';
  return G.ground.map((g,i)=>{
    const fz=g.fz!=null;
    const can=mine&&h.some(k=>k.k==g.c)&&!(fz&&g.fz!=VIEW);
    return '<div class="slot" data-cslot="g'+g.id+'" data-kind="ground" data-a="crate" data-i="'+i+'" data-img="'+COL[g.c].img+'" data-c="'+g.c+'" data-bright="'+(g.c==='g'?1:0)+'" data-cls="'+(can?'can':'')+(fz?' froz':'')+'" data-label="كريت '+COL[g.c].n+'"></div>';
  }).join('');
}

/* ---------- الكومات على حرف الطاولة ---------- */
function pilesHTML(){
  return deckHTML()+mysteryPileHTML();
}

/* ---------- مفاتيحك ونقطك: جنب إيدك، مش في الرِيل ---------- */
function keysHTML(){
  const p=me();
  if(!p)return '<div class="keyrow"><span class="rkl">مفاتيحك</span><span class="knone">—</span></div>';
  let keys='';
  for(const c of['d','g','s','b']){const n=p.hand.filter(k=>k.k==c).length;
    if(n)keys+='<span class="kchip" dir="ltr"><i class="kdot" style="background:'+COLHEX[c]+'"></i>'+n+'</span>'}
  if(!keys)keys='<span class="knone">مفيش</span>';
  const st=p.st||{};
  return '<div class="keyrow"><span class="rkl">مفاتيحك</span>'+keys
   +'<span class="kst">'
   +  '<span>نقطة <b data-num="p:'+p.i+'">'+fmt(st.pts||0)+'</b></span>'
   +  '<span>مستري <b data-num="m:'+p.i+'">'+(st.my||0)+'</b></span>'
   +  '<span>مساعدة <b data-num="h:'+p.i+'">'+(st.help||0)+'</b></span>'
   +'</span></div>';
}

/* ---------- كومة المستري: كارت مقلوب على الطاولة، وسعره مكتوب تحته ---------- */
function payFor(p){
  const have=c=>p.hand.filter(k=>k.k==c).length;
  return ['d','g','s','b'].filter(c=>have(c)>=COL[c].need);
}
function mysteryPileHTML(){
  const p=me();
  if(!p){
    /* مفيش حد بيبص على إيده: الكومة موجودة بسعرها الأساسي، من غير أي زر */
    return '<div class="mpile">'
      +'<span class="mstack" data-anchor="mpile"><i></i><i></i><i></i><img src="'+art(29)+'" alt=""></span>'
      +'<span class="mlb">مستري</span>'
      +'<span class="mprice"><span class="mpk off"><i class="kdot" style="background:'+COLHEX.b+'"></i>'+COL.b.need+' برونزي</span></span>'
    +'</div>';
  }
  const pay=payFor(p);
  const mine=G.cur==VIEW&&!!waiting;
  const on=mine&&pay.length>0;
  let price;
  if(!pay.length){
    price='<span class="mpk off"><i class="kdot" style="background:'+COLHEX.b+'"></i>'+COL.b.need+' برونزي</span>';
  }else if(pay.length===1){
    const c=pay[0];
    price='<span class="mpk go"><i class="kdot" style="background:'+COLHEX[c]+'"></i>'+COL[c].need+' '+COL[c].n+'</span>';
  }else{
    price=pay.map(c=>'<button class="mpk go" data-a="mpk" data-k="'+c+'"><i class="kdot" style="background:'+COLHEX[c]+'"></i>'+COL[c].need+' '+COL[c].n+'</button>').join('');
  }
  return '<div class="mpile'+(on?' on':'')+'"'+(on?' data-a="mpile" role="button" aria-label="اشتري مستري"':'')+'>'
    +'<span class="mstack" data-anchor="mpile"><i></i><i></i><i></i><img src="'+art(29)+'" alt=""></span>'
    +'<span class="mlb">مستري</span>'
    +'<span class="mprice">'+price+'</span>'
  +'</div>';
}

/* ---------- سطر تحت الأرض: بيقولك تعمل إيه دلوقتي ---------- */
function groundHint(){
  if(G.cur!=VIEW||!waiting)return '';
  const p=me();if(!p)return '';
  const open=G.ground.filter(g=>(g.fz==null||g.fz==VIEW)&&p.hand.some(k=>k.k==g.c));
  if(open.length)return 'دوس على الكريت المضوّي';
  if(payFor(p).length)return 'معاك مفاتيح مستري — دوس على الكومة';
  if(p.hand.some(c=>c.h))return 'العب كارت مساعدة من إيدك، أو عدّي الدور';
  return 'مفيش حركة — عدّي الدور';
}

/* ---------- بيوت الكروت (الباقي) ---------- */
function deckHTML(){
  const d=[['cr',28,'كريت'],['dc',31,'قرار']];
  return '<div class="decks">'+d.map((x,ix)=>'<div class="deck"'+(ix===0?' data-anchor="deck"':' data-anchor="deck2"')+'>'
    +'<span class="dstack"><i></i><i></i><i></i><img src="'+art(x[1])+'" alt=""></span>'
    +'<div class="lb"><b>'+G[x[0]].length+'</b><span>'+x[2]+'</span></div></div>').join('')+'</div>';
}

/* ---------- الإيد ---------- */
/* المفاتيح: مكان واحد لكل لون في المروحة، والكارت مرسوم بطبقات بعدد
   المفاتيح الحقيقي (لحد ٤) والرقم الأبيض عليه. دوسة عليه بتفرده
   (نفس ارتفاع الصف) عشان تختار مفتاح بعينه. */
let STACK='';
function handSlots(p){
  const out=[];
  if(STACK&&!p.hand.some(c=>c.k===STACK))STACK='';
  for(const col of['d','g','s','b']){
    const list=p.hand.filter(c=>c.k===col);if(!list.length)continue;
    if(STACK===col||list.length===1)list.forEach(c=>out.push({c,col}));
    else out.push({col,list});
  }
  p.hand.filter(c=>c.h).forEach(c=>out.push({c}));
  return out;
}
function keyStackHTML(col,list,idx,mine){
  return '<div class="slot" data-cslot="k'+col+'" data-kind="hand" data-a="stack" data-k="'+col+'" data-i="'+idx+'" data-img="'+COL[col].key+'" data-c="'+col+'" data-count="'+list.length+'" data-bright="'+(col==='g'?1:0)+'" data-cls="'+(mine?'':'dim')+'" data-label="كومة مفاتيح '+COL[col].n+'، '+list.length+'"></div>';
}
function handHTML(){
  const p=me();
  if(!p){
    if(displayMode()) return '';   /* وضع متعدد الأجهزة: مفيش تسليم موبايل */
    /* تمرير الموبايل: شريط في مكان الإيد بنفس ارتفاعها، دوسة واحدة تفتح الإيد */
    if(LAB&&G.humans>1&&G.cur>=0&&G.P[G.cur]){
      const t=G.P[G.cur];
      return '<button class="handoff" data-a="handoff">'
        +'<span class="ho-i">'+'</span>'
        +'<span class="ho-t"><b>'+esc(t.n)+'</b><small>إيدك مخبية — دوس تفتحها</small></span>'
        +'<span class="ho-go">افتح</span></button>';
    }
    return '<div class="none">سلّم الموبايل…</div>';
  }
  const mine=G.cur==VIEW&&!!waiting;
  const out=handSlots(p).map((s,idx)=>{
    if(s.col&&!s.c)return keyStackHTML(s.col,s.list,idx,mine);
    const c=s.c,id=c.k?COL[c.k].key:HELP[c.h][1];
    const play=mine&&!!c.h;
    return '<div class="slot" data-cslot="h'+c.id+'" data-kind="hand" data-a="card" data-id="'+c.id+'" data-i="'+idx+'" data-img="'+id+'" data-c="'+(c.k||'')+'" data-bright="'+(c.k==='g'?1:0)+'" data-cls="'+(play?'can':'')+(mine?'':' dim')+'" data-label="'+(c.k?'مفتاح '+COL[c.k].n:HELP[c.h][0])+'"></div>';
  }).join('');
  return out||'<div class="none">إيدك فاضية — هتسحب كارت في دورك الجاي.</div>';
}

function armedHTML(){
  /* الحاوية موجودة دايمًا بنفس الارتفاع: ظهور الشيبس ما بيزحّش الطاولة */
  if(G.cur!=VIEW)return '<div class="armed"></div>';
  const a=[];
  if(G.dbl)a.push('<span>دابل مشتغل ×2</span>');
  if(G.rsk)a.push('<span>ريسك مشتغل ×2</span>');
  return '<div class="armed">'+a.join('')+'</div>';
}

/* ---------- شريط الحركة ---------- */
function barHTML(){
  /* نفس الحكاية: شريط الدور بارتفاع ثابت، الزر بس هو اللي بيظهر ويختفي */
  if(G.cur!=VIEW||!waiting)return '';
  const p=me();
  /* نظرة الألماس: بتظهر لصاحبها بس، وفي دوره بس */
  const peek=(p&&p.pk&&G.hidden)?'<button class="btn ghost peek" data-a="peek">بص على الإيفنت</button>':'';
  return peek+'<button class="btn ghost pass" data-a="pass">عدّي الدور</button>';
}

/* ---------- الطاولة ---------- */
/* الطاولة بتتحدث قسم قسم: اللي ما اتغيرش ما بيتمسش،
   فمفيش عنصر بيتمسح ويتبني من جديد لمجرد تغير حالة. */
let secCache={};
function tableParts(){
  const p=me();
  return {
    top:topbar(),
    scores:G.P.map(chipHTML).join(''),
    ev:eventHTML(),
    ground:'<div class="ground">'+groundHTML()+'</div>'
      +'<div class="ghint">'+esc(groundHint())+'</div>',
    piles:pilesHTML(),
    armed:armedHTML(),
    keys:keysHTML(),
    act:barHTML(),
    handCls:'handwrap'+(p&&p.pf?' pf':''),
    handStyle:(p&&p.pf)?('--pc:'+pcHex(p.pf)+';'+(backSrc(p.pf.b)?'--pfb:url('+backSrc(p.pf.b)+')':'')):'',
    hand:'<div class="secttl">إيدك <b>'+(p?p.hand.length:0)+'</b>'
      +(p&&p.pf?'<span class="pfwho"><i style="background:'+pcHex(p.pf)+'"></i>'+esc(p.n)+'</span>':'')+'</div>'
      +'<div class="hand">'+handHTML()+'</div>'
  };
}
/* بصمة الحالة: لو مفيش حاجة اتغيرت مش بنعيد بناء الطاولة كلها — نفس الشكل بالظبط، شغل أقل */
let __sig='';
function stateSig(){
  const p=me();
  return [G.cur,G.round,G.turn,VIEW,G.log,G.ev?G.ev.t:'-',waiting?1:0,G.dbl,G.rsk,
    G.ground.map(g=>g?(g.c+(g.fz==null?'':'f'+g.fz)):'x').join(','),
    G.P.map(q=>q.hand.map(c=>c.id).join('.')).join('|'),
    G.P.map(q=>(q.ev||0)+':'+(q.cl||0)+':'+(q.wins||0)+':'+(q.out?1:0)+':'+JSON.stringify(q.st||0)).join('|'),
    G.P.map(q=>q.pk?1:0).join(''),G.cr.length,G.dc.length,G.my.length,G.myUsed.length,STACK].join('~');
}
/* وضع العرض بيتظبط في مكان واحد — شاشة البداية والطاولة الاتنين */
/* مقياس شاشة البداية: بيتحسب من الطول (والعرض لو الشاشة ضيقة) عشان
   الشاشة كلها تدخل من غير قص ومن غير سكرول على أي مقاس. */
function fitSetupScale(){
  try{
    const root=document.documentElement;
    const vh=window.innerHeight||800, vw=window.innerWidth||1280;
    const base=(vw<620)?1280:820;
    let s=Math.max(0.4,Math.min(1, vh/base, (vw<620?1:vw/1100)));
    root.style.setProperty('--s', String(Math.round(s*1000)/1000));
    /* بنقيس المحتوى الحقيقي ونظبط --s عليه: نصغّر لو زاد، ونكبّر لو فيه
       مساحة فاضلة (بس مش أكبر من ١ — يعني مش أكبر من المقاس الأصلي). */
    const el=document.getElementById('setup');
    if(el){
      for(let i=0;i<8;i++){
        const box=el.getBoundingClientRect();
        let h=0, t=vh;
        for(const c of el.children){
          const r=c.getBoundingClientRect();
          if(r.height){ h=Math.max(h, r.bottom-box.top); t=Math.min(t, r.top-box.top) }
        }
        if(!h) break;
        let ns=s;
        if(h>vh-4||t<2) ns=Math.max(0.4, s*((vh-10)/h)*0.995);
        else if(h<vh-24 && t>6 && s<1) ns=Math.min(s*1.08, 1);
        else break;
        if(Math.abs(ns-s)<0.004) break;
        s=ns;
        root.style.setProperty('--s', String(Math.round(s*1000)/1000));
      }
    }
  }catch(e){}
}
function applyDisplayMode(force){
  const wantDisp=(force||displayMode())?'display':'';
  if(document.documentElement.getAttribute('data-mode')===wantDisp) return false;
  document.documentElement.setAttribute('data-mode',wantDisp);
  if(wantDisp){ ensureDisplayCss(); fitSetupScale() }
  return true;
}
function render(){
  if(SCREEN!=='table'||!G)return;
  /* وضع العرض (طاولة من غير إيد) ليه تخطيطه: بيتبني من الأول لما يتغيّر */
  if(applyDisplayMode()){
    const t=document.getElementById('table'); if(t) t.remove();
    __sig=''; secCache={};
    /* الكروت مرسومة على لاير بالإحداثيات: بعد ما التخطيط يتغيّر لازم
       تتقاس من جديد، وإلا تفضل في مكانها القديم */
    requestAnimationFrame(()=>{ try{ layout(); syncCards() }catch(e){} });
  }
  if(!waiting||G.cur!=VIEW)sel=null;
  const sig=stateSig();
  if(sig===__sig&&document.getElementById('table'))return;
  __sig=sig;
  window.__RENDERS=(window.__RENDERS||0)+1;
  const P=tableParts();
  if(!document.getElementById('table')){
    APP.innerHTML='<div id="table">'+P.top
     +'<div class="tbl"><div class="scores" id="sec-scores">'+P.scores+'</div>'+P.ev
     +'<div class="stage"><div class="groundwrap" id="sec-ground">'+P.ground+'</div>'
     +'<div class="piles" id="sec-piles">'+P.piles+'</div></div></div>'
     +'<div class="side"><div id="sec-armed">'+P.armed+'</div>'
     +'<div id="sec-keys">'+P.keys+'</div>'
     +'<div class="'+P.handCls+'" id="sec-hand"'+(P.handStyle?' style="'+P.handStyle+'"':'')+'>'+P.hand+'</div>'
     +'<div class="actbar" id="sec-act">'+P.act+'</div>'
     +'<div class="exitrow"><button class="navpill exit" data-a="exit">'+ICON_EXIT+'خروج</button>'
     +'<button class="navpill" data-a="newgame">'+ICON_NEW+'جيم جديد</button></div>'
     +'</div></div>';
    secCache=P;
  }else{
    const patch=(key,html,outer)=>{
      if(secCache[key]===html)return;
      const el=document.getElementById('sec-'+key);if(!el)return;
      if(outer)el.outerHTML=html;else el.innerHTML=html;
      secCache[key]=html;
    };
    patch('top',P.top,true);
    patch('scores',P.scores);
    patch('ev',P.ev,true);
    patch('ground',P.ground);
    patch('piles',P.piles);
    patch('armed',P.armed);
    patch('keys',P.keys);
    patch('act',P.act);
    patch('hand',P.hand);
    const hw=document.getElementById('sec-hand');
    if(hw){
      if(secCache.handCls!==P.handCls){hw.className=P.handCls;secCache.handCls=P.handCls;}
      if(secCache.handStyle!==P.handStyle){hw.style.cssText=P.handStyle;secCache.handStyle=P.handStyle;}
    }
  }
  layout();
  fitHand();
  animateNumbers();
  syncCards();
}

/* ===================================================================
   حركة الكروت — طبقة ثابتة ومحرك springs بروح Balatro Mobile
   كل كارت عنصر DOM واحد بهوية ثابتة طول ما هو موجود، بيتنقل بين
   الأماكن بنفس العنصر. الحركة transform وopacity بس، ولو الحالة
   اتحدثت في نص الحركة الكارت بيكمل من مكانه وسرعته الحاليين.
   =================================================================== */
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const BW=120,BH=BW*688/480;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const layer=document.createElement('div');layer.id='cardlayer';
document.body.appendChild(layer);
const PC=new Map();
let rafId=0,lastT=0,hoverKey=null,dragC=null,suppressClick=0;

function centerOf(el){const r=el.getBoundingClientRect();
  return{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width};}
function anchorPt(name){const e=document.querySelector('[data-anchor="'+name+'"]');
  return e?centerOf(e):null;}
function spawnPt(kind){
  return anchorPt(kind==='hand'?'deck2':'deck')||anchorPt('deck')
    ||{x:innerWidth/2,y:innerHeight*0.4,w:40};
}
function makeCard(key,kind,img,back,bright){
  const el=document.createElement('div');
  el.className='pcard'+(bright?' bright':'');
  el.dataset.key=key;el.dataset.kind=kind;el.setAttribute('role','button');
  el.innerHTML='<div class="pwob"><div class="klayers">'
    +'<i><img alt="" draggable="false"></i><i><img alt="" draggable="false"></i><i><img alt="" draggable="false"></i></div>'
    +'<div class="pinner">'
    +'<div class="pface back"><img alt="" draggable="false" src="'+art(back)+'"></div>'
    +'<div class="pface front"><img alt="" draggable="false" src="'+art(img)+'"></div>'
    +'<div class="pglare"></div></div><div class="pbadge">مجمّد</div><span class="kcount" style="display:none"></span></div>';
  layer.appendChild(el);
  const a=spawnPt(kind);
  const c={key,kind,el,inner:el.querySelector('.pinner'),
    imgF:el.querySelector('.front img'),badge:el.querySelector('.pbadge'),kcount:el.querySelector('.kcount'),
    kl:el.querySelector('.klayers'),klIs:[...el.querySelectorAll('.klayers i')],
    klImgs:[...el.querySelectorAll('.klayers img')],cnt:0,klImg:-1,klOp:1,
    x:a.x,y:a.y,vx:0,vy:0,rot:-7,vrot:0,
    sc:Math.max(.3,(a.w||40)/BW),vsc:0,
    tx:a.x,ty:a.y,trot:0,tsc:1,baseX:a.x,baseY:a.y,baseRot:0,baseSc:1,
    rx:0,ry:0,vrx:0,vry:0,trx:0,try_:0,
    flip:180,vflip:0,tflip:0,op:1,top:1,
    delay:0,dead:false,deadAt:0,arc:0,arcD:0,slot:null,z:1,
    img,press:0,pd:null,drag:null,col:''};
  PC.set(key,c);
  return c;
}
function clearCards(){
  PC.forEach(c=>{clearLp(c);c.el.remove()});PC.clear();
  hoverKey=null;dragC=null;
}
/* أهداف كل كارت: مكانه في المروحة/الأرض + رفع الاختيار والهوفر والسحب */
function applyTargets(){
  const hand=[...PC.values()].filter(c=>c.kind==='hand'&&!c.dead&&c.slot)
    .sort((a,b)=>a.slot.i-b.slot.i);
  const n=hand.length,mid=(n-1)/2;
  hand.forEach((c,i)=>{
    const d=i-mid;
    c.baseX=c.slot.x;
    c.baseY=c.slot.y+Math.abs(d)*Math.abs(d)*2.4;
    c.baseRot=d*Math.min(6.5,30/Math.max(1,n));
    c.baseSc=c.slot.w/BW;c.z=10+i;
  });
  PC.forEach(c=>{
    if(c.dead||!c.slot)return;
    if(c.kind==='ground'){
      c.baseX=c.slot.x;c.baseY=c.slot.y;c.baseRot=0;
      c.baseSc=c.slot.w/BW;c.z=5+c.slot.i;
    }
    let tx=c.baseX,ty=c.baseY,trot=c.baseRot,tsc=c.baseSc;
    if(hoverKey&&c.kind==='hand'&&c.key!==hoverKey){
      const h=PC.get(hoverKey);
      if(h&&h.kind==='hand'&&h.slot){
        const dd=c.slot.i-h.slot.i;
        if(Math.abs(dd)===1){tx+=Math.sign(dd)*8;trot+=Math.sign(dd)*1.4;}
      }
    }
    const isSel=sel!=null&&c.kind==='hand'&&c.slot.id===sel;
    /* رفع الهوفر والضغط للإيد بس — كريت الأرض ما بيتحركش من مكانه أبدًا */
    if(c.key===hoverKey&&c.kind==='hand'&&!c.drag){ty-=10;tsc*=1.045;trot*=.45;}
    if(isSel){ty-=18;tsc*=1.07;trot*=.35;}
    if(c.press&&c.kind==='hand'&&!c.drag)tsc*=.97;
    if(c.drag){tx=c.drag.x;ty=c.drag.y;trot=clamp(c.vx*.014,-16,16);tsc=c.baseSc*1.08;}
    c.tx=tx;c.ty=ty;c.trot=trot;c.tsc=tsc;
    c.el.style.zIndex=c.drag?95:(c.key===hoverKey||isSel)?80:c.z;
  });
  kick();
}
/* مزامنة الكروت مع أماكن الطاولة بعد كل render */
function syncCards(){
  const slots=document.querySelectorAll('#table [data-cslot]');
  const seen=new Set();let spawnIdx=0,selCol='';
  slots.forEach(s=>{
    if(sel!=null&&s.dataset.kind==='hand'&&+s.dataset.id===sel)selCol=s.dataset.c||'';
  });
  slots.forEach(s=>{
    const key=s.dataset.cslot;seen.add(key);
    const r=s.getBoundingClientRect();if(!r.width)return;
    let c=PC.get(key);
    const img=+s.dataset.img;
    if(c&&c.dead){c.el.remove();PC.delete(key);c=null;}
    if(!c){
      c=makeCard(key,s.dataset.kind,img,s.dataset.kind==='hand'?31:28,s.dataset.bright==='1');
      c.delay=performance.now()+(RM.matches?0:spawnIdx*60);spawnIdx++;
      c.arc=RM.matches?0:34;
      c.arcD=Math.hypot(r.left+r.width/2-c.x,r.top+r.height/2-c.y)||1;
    }
    if(c.img!==img){c.img=img;c.imgF.src=art(img);}
    c.col=s.dataset.c||'';
    c.slot={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,
      i:+s.dataset.i||0,id:s.dataset.id!=null?+s.dataset.id:null};
    c.el.dataset.a=s.dataset.a;
    if(s.dataset.id!=null)c.el.dataset.id=s.dataset.id;else delete c.el.dataset.id;
    c.el.dataset.i=s.dataset.i;
    if(s.dataset.k)c.el.dataset.k=s.dataset.k;else delete c.el.dataset.k;
    const cnt=s.dataset.count?+s.dataset.count:0;
    if(cnt!==c.cnt||c.klImg!==img){
      /* الطبقات الباينة = عدد المفاتيح الحقيقي لحد ٤، والرقم الأبيض يقول الكلي */
      c.cnt=cnt;c.klImg=img;
      const backs=Math.min(cnt,4)-1;
      c.klIs.forEach((li,j)=>{
        li.style.display=j<backs?'block':'none';
        if(j<backs)c.klImgs[j].src=art(img);
      });
      c.el.classList.toggle('stack',cnt>1);
      c.kcount.style.display=cnt>1?'':'none';
      if(cnt>1)c.kcount.textContent=cnt;
    }
    if(s.dataset.label)c.el.setAttribute('aria-label',s.dataset.label);
    const cls=s.dataset.cls||'';
    c.el.classList.toggle('can',cls.indexOf('can')>=0);
    c.el.classList.toggle('dim',cls.indexOf('dim')>=0);
    c.el.classList.toggle('froz',cls.indexOf('froz')>=0);
    c.badge.style.display=cls.indexOf('froz')>=0?'':'none';
    c.el.classList.toggle('sel',sel!=null&&c.kind==='hand'&&c.slot.id===sel);
    c.el.classList.toggle('aim',!!selCol&&c.kind==='ground'&&c.col===selCol);
  });
  PC.forEach(c=>{if(!seen.has(c.key)&&!c.dead)flyOut(c);});
  applyTargets();
}
/* كارت خارج اللعب: بيطير لهدفه — الكريت لصاحبه، وكارت الإيد للكومة */
function flyOut(c){
  c.dead=true;c.slot=null;c.drag=null;c.pd=null;c.press=0;clearLp(c);
  if(hoverKey===c.key)hoverKey=null;
  if(dragC===c)dragC=null;
  let dest;
  if(c.kind==='ground'){
    const cur=G?G.cur:-1,view=G?VIEW:-1;
    if(cur===view&&cur>=0){
      const h=document.querySelector('.handwrap');
      dest=h?centerOf(h):{x:innerWidth/2,y:innerHeight*.85};
    }else{
      const chip=document.querySelector('[data-chip="'+cur+'"]');
      dest=chip?centerOf(chip):{x:innerWidth/2,y:64};
    }
  }else{
    dest=anchorPt('deck2')||anchorPt('deck')||{x:44,y:innerHeight*.8};
    c.tflip=180;
  }
  c.tx=dest.x;c.ty=dest.y;
  c.trot=c.rot+(c.x<dest.x?14:-14);
  c.tsc=.32;c.top=0;
  c.arc=RM.matches?0:42;
  c.arcD=Math.hypot(dest.x-c.x,dest.y-c.y)||1;
  c.el.style.zIndex=70;c.el.style.pointerEvents='none';
  c.el.classList.remove('hv','act','sel','aim','can');
  c.deadAt=performance.now();
  kick();
}
function spring(c,p,v,tp,k,d,dt){
  c[v]+=((tp-c[p])*k-c[v]*d)*dt;c[p]+=c[v]*dt;
}
function kick(){
  if(!rafId){lastT=performance.now();rafId=requestAnimationFrame(cardLoop);}
}
function cardLoop(t){
  rafId=0;
  const dt=clamp((t-lastT)/1000,.001,.033);lastT=t;
  let active=false;
  PC.forEach(c=>{
    const delayed=t<c.delay;
    if(!delayed){
      if(RM.matches){
        c.x=c.tx;c.y=c.ty;c.rot=c.trot;c.sc=c.tsc;
        c.flip=c.tflip;c.rx=c.trx;c.ry=c.try_;c.op=c.top;
        c.vx=c.vy=c.vrot=c.vsc=c.vflip=c.vrx=c.vry=0;
      }else{
        const kp=c.drag?340:170,dp=c.drag?32:20,sdt=dt/2;
        for(let i=0;i<2;i++){
          spring(c,'x','vx',c.tx,kp,dp,sdt);
          spring(c,'y','vy',c.ty,kp,dp,sdt);
          const bank=c.drag?0:clamp(c.vx*.010,-12,12);
          spring(c,'rot','vrot',c.trot+bank,150,17,sdt);
          spring(c,'sc','vsc',c.tsc,210,20,sdt);
          spring(c,'flip','vflip',c.tflip,95,15,sdt);
          spring(c,'rx','vrx',c.trx,260,24,sdt);
          spring(c,'ry','vry',c.try_,260,24,sdt);
        }
        c.op+=(c.top-c.op)*Math.min(1,dt*7);
      }
    }
    let ay=0;
    if(c.arc>0){
      const d=Math.hypot(c.tx-c.x,c.ty-c.y);
      const r=clamp(d/(c.arcD||1),0,1);
      ay=-c.arc*Math.sin(Math.PI*(1-r));
      if(d<4){c.arc=0;c.arcD=0;}
    }
    const settled=!delayed
      &&Math.abs(c.tx-c.x)<.4&&Math.abs(c.ty-c.y)<.4
      &&Math.abs(c.vx)<6&&Math.abs(c.vy)<6
      &&Math.abs(c.trot-c.rot)<.15&&Math.abs(c.tsc-c.sc)<.004
      &&Math.abs(c.tflip-c.flip)<.4
      &&Math.abs(c.trx-c.rx)<.15&&Math.abs(c.try_-c.ry)<.15
      &&Math.abs(c.top-c.op)<.02;
    if(settled&&!c.dead){c.x=c.tx;c.y=c.ty;c.rot=c.trot;c.sc=c.tsc;ay=0;}
    c.el.style.transform='translate3d('+(c.x-BW/2).toFixed(1)+'px,'
      +(c.y-BH/2+ay).toFixed(1)+'px,0) rotate('+c.rot.toFixed(2)
      +'deg) scale('+c.sc.toFixed(3)+')';
    c.el.style.opacity=c.op.toFixed(3);
    if(Math.abs(c.rx)>.01||Math.abs(c.ry)>.01||Math.abs(c.flip)>.01)
      c.inner.style.transform='perspective(720px) rotateX('+c.rx.toFixed(2)
        +'deg) rotateY('+(c.ry+c.flip).toFixed(2)+'deg)';
    else if(c.inner.style.transform)c.inner.style.transform='';
    /* طبقات المفاتيح بتظهر مع وش الكارت بس: لا تبان وهو مقلوب في التوزيع أو الطيران */
    if(c.cnt>1){
      const ko=clamp(1-Math.abs(c.flip)/90,0,1);
      if(Math.abs(ko-c.klOp)>.01){c.klOp=ko;c.kl.style.opacity=ko.toFixed(2);}
    }
    c.el.classList.toggle('mv',!settled);
    if(c.dead&&(c.op<.04||t-c.deadAt>950)){c.el.remove();PC.delete(c.key);return;}
    if(!settled)active=true;
  });
  if(active||dragC)rafId=requestAnimationFrame(cardLoop);
}
/* هزة طاولة قصيرة محسوبة */
function shake(p){
  if(RM.matches)return;
  const h=document.documentElement;
  h.style.setProperty('--sh',(4*p).toFixed(1)+'px');
  h.classList.remove('shake');void h.offsetWidth;h.classList.add('shake');
  setTimeout(()=>h.classList.remove('shake'),430);
}
/* الميلان 3D واللمعة بيتبعوا الصباع/المؤشر */
function setTilt(c,e){
  if(c.kind==='ground')return; /* كريت الأرض ثابت: لا ميلان ولا لمعة تحت الصباع */
  const w=c.slot?c.slot.w:90,h=w*688/480;
  const px=(e.clientX-c.x)/w,py=(e.clientY-c.y)/h;
  c.try_=clamp(px*22,-14,14);
  c.trx=clamp(-py*18,-11,11);
  c.el.style.setProperty('--gx',clamp((px+.5)*100,0,100)+'%');
  c.el.style.setProperty('--gy',clamp((py+.5)*100,0,100)+'%');
  kick();
}
function clearHover(){
  if(hoverKey&&PC.get(hoverKey)){
    const o=PC.get(hoverKey);
    if(!o.drag&&!o.press){o.trx=o.try_=0;o.el.classList.remove('hv','act');}
  }
  hoverKey=null;applyTargets();
}
/* شرح الدوسة الطويلة على كروت الإيد: بيطلع بعد ثبات الصباع، وبيختفي
   أول ما الصباع يتشال. ما بيلعبش الكارت ولا بيستهلك الدور، ولو السحب
   بدأ قبله الشرح ما بيطلعش، ولو طلع اللمسة دي للفرجة بس. */
const tipEl=document.createElement('div');tipEl.id='cardtip';
tipEl.setAttribute('role','tooltip');document.body.appendChild(tipEl);
function cardInfo(c){
  const p=me();if(!p||!c.slot)return null;
  if(c.el.dataset.a==='stack'){
    const col=c.el.dataset.k;if(!COL[col])return null;
    return{t:'مفتاح '+COL[col].n,
      d:KEYDESC[col]+(c.cnt>1?' معاك '+c.cnt+' منه — دوسة تفرده وتختار واحد.':'')};
  }
  const card=p.hand.find(x=>x.id===c.slot.id);if(!card)return null;
  if(card.k)return{t:'مفتاح '+COL[card.k].n,d:KEYDESC[card.k]};
  return{t:HELP[card.h][0],d:HELPDESC[card.h]};
}
function showTip(c){
  if(c.dead||c.drag||!c.pd||!c.slot)return;
  const info=cardInfo(c);if(!info)return;
  c.lpShown=1;
  tipEl.innerHTML='<b>'+esc(info.t)+'</b><span>'+esc(info.d)+'</span>';
  const half=(c.slot.w*688/480)/2;
  tipEl.style.left=clamp(c.x,92,Math.max(92,innerWidth-92))+'px';
  tipEl.style.top=(c.y-half)+'px';
  tipEl.classList.add('show');
}
function hideTip(){tipEl.classList.remove('show');}
function clearLp(c){
  if(c.lpT){clearTimeout(c.lpT);c.lpT=0;}
  if(c.lpShown){c.lpShown=0;hideTip();}
}
layer.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerdown',e=>{
  if(tipEl.classList.contains('show')
    &&!(e.target.closest&&e.target.closest('.pcard')))hideTip();
});
layer.addEventListener('pointerdown',e=>{
  const el=e.target.closest&&e.target.closest('.pcard');if(!el)return;
  const c=PC.get(el.dataset.key);if(!c||c.dead)return;
  c.pd={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId};
  try{el.setPointerCapture(e.pointerId);}catch(_){}
  /* كريت الأرض ثابت تمامًا: بنسجّل الدوسة بس عشان نفرّقها عن محاولة سحب،
     من غير ضغط ولا ميلان ولا رفع — والدوسة نفسها بتفتحه زي ما هي */
  if(c.kind==='ground')return;
  c.press=1;
  el.classList.add('act');
  setTilt(c,e);
  clearLp(c);
  c.lpT=setTimeout(()=>showTip(c),450);
  applyTargets();
});
layer.addEventListener('pointermove',e=>{
  const el=e.target.closest&&e.target.closest('.pcard');
  const over=el?PC.get(el.dataset.key):null;
  if(e.pointerType==='mouse'&&!dragC&&!(over&&over.press)){
    /* الهوفر للإيد بس — كريت الأرض ما بيترفعش ولا يميل تحت المؤشر */
    const k=over&&!over.dead&&over.kind==='hand'?over.key:null;
    if(k!==hoverKey){
      if(hoverKey&&PC.get(hoverKey)){
        const o=PC.get(hoverKey);o.trx=o.try_=0;o.el.classList.remove('hv','act');
      }
      hoverKey=k;
      if(k)PC.get(k).el.classList.add('hv','act');
      applyTargets();
    }
    if(k)setTilt(PC.get(k),e);
    return;
  }
  let c=null;PC.forEach(o=>{if(o.pd&&o.pd.id===e.pointerId)c=o;});
  if(!c||c.kind==='ground')return; /* كريت الأرض ما بيتسحبش حتى لو للفضول */
  const dx=e.clientX-c.pd.x,dy=e.clientY-c.pd.y;
  /* السحب بيكنسل شرح الدوسة الطويلة، ولو الشرح طلع خلاص اللمسة دي ما تسحبش */
  if(!c.drag&&!c.lpShown&&Math.hypot(dx,dy)>9){
    if(c.lpT){clearTimeout(c.lpT);c.lpT=0;}
    c.drag={x:c.x,y:c.y,ox:c.x-e.clientX,oy:c.y-e.clientY};
    dragC=c;hoverKey=c.key;c.el.classList.add('hv');
  }
  if(c.drag){
    c.drag.x=e.clientX+c.drag.ox;c.drag.y=e.clientY+c.drag.oy;
    c.try_=clamp(c.vx*.02,-18,18);
    c.trx=clamp(-c.vy*.014,-12,12);
    c.el.style.setProperty('--gx','50%');
    c.el.style.setProperty('--gy','30%');
    applyTargets();
  }
});
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||dragC||!hoverKey)return;
  const el=e.target.closest&&e.target.closest('.pcard');
  if(!el||el.dataset.key!==hoverKey)clearHover();
});
function endPointer(e,cancel){
  let c=null;PC.forEach(o=>{if(o.pd&&o.pd.id===e.pointerId)c=o;});
  if(!c)return;
  const dy=e.clientY-c.pd.y,wasDrag=!!c.drag,wasTip=!!c.lpShown;
  const moved=Math.hypot(e.clientX-c.pd.x,dy)>9;
  clearLp(c); /* الشرح بيختفي أول ما الصباع يتشال */
  c.drag=null;if(dragC===c)dragC=null;
  c.press=0;c.pd=null;c.trx=c.try_=0;
  c.el.classList.remove('hv','act');
  if(hoverKey===c.key)hoverKey=null;
  if(wasDrag&&!cancel){
    suppressClick=performance.now()+350;
    if(c.kind==='hand'&&c.slot){
      const p=me(),card=p&&p.hand.find(x=>x.id===c.slot.id);
      if(card&&card.h&&dy<-54)tapCard(card.id);
      else if(card&&card.k){
        let g=null;
        PC.forEach(o=>{
          if(o.kind==='ground'&&!o.dead&&o.slot
            &&Math.abs(o.x-c.x)<o.slot.w*.62&&Math.abs(o.y-c.y)<o.slot.w*.85)g=o;
        });
        if(g&&G.ground[g.slot.i]&&G.ground[g.slot.i].c===card.k)tapCrate(G.ground[g.slot.i]);
      }
    }
  }else if(c.kind==='ground'&&moved&&!cancel){
    /* محاولة سحب كريت الأرض ما تتحولش لدوسة فتح لما الصباع يتشال فوقه */
    suppressClick=performance.now()+350;
  }
  /* دوسة طويلة طلّعت الشرح: ما تتحسبش اختيار ولا لعب ولا فرد كومة */
  if(wasTip&&!cancel)suppressClick=performance.now()+350;
  applyTargets();kick();
}
layer.addEventListener('pointerup',e=>endPointer(e,false));
layer.addEventListener('pointercancel',e=>endPointer(e,true));

function layout(){
  const g=document.querySelector('.ground');if(!g)return;
  /* المقاس من الحاوية نفسها اللي مش بتتغير بارتفاع الكروت، مش من الأرضية — عشان الحساب ما يلفّش على نفسه */
  const gw=g.parentElement||g, st=document.querySelector('.stage');
  const hint=document.querySelector('.ghint'), piles=document.querySelector('.piles');
  const w=g.clientWidth||gw.clientWidth;
  /* الارتفاع من المسرح ناقص الحاجات الثابتة تحته — مش من الأرضية نفسها */
  const h=st?Math.max(90,st.clientHeight-(hint?hint.offsetHeight:0)-((typeof displayMode==='function'&&displayMode())?2:8))
            :(gw.clientHeight||g.clientHeight);
  if(!w||!h)return;
  const n=Math.max(1,Math.min(4,G.ground.length)),gap=10,ratio=480/688;

  const fit=(cols,rows)=>Math.floor(Math.min((w-gap*(cols-1))/cols,((h-gap*(rows-1))/rows)*ratio));
  const row={cols:n,rows:1,s:fit(n,1),mode:'row'};
  const sq=n===2?{cols:2,rows:1,s:fit(2,1),mode:'row'}
    :n>=3?{cols:2,rows:Math.ceil(n/2),s:fit(2,Math.ceil(n/2)),mode:(n===3?'tri':'square')}:row;
  /* المربع الأول: ٢×٢ لأربعة، و٢+١ لثلاثة — والصف بس لو المربع بقى صغير مش مقروء */
  const READMIN=64;
  /* طاولة العرض: الشاشة عريضة، فالأرض بتتفرش صف واحد بعرض المسرح
     (طول الكارت هو السقف)، وبس لو الصف بقى مش مقروء بنرجع ٢×٢. */
  const wide=(typeof displayMode==='function')&&displayMode();
  const pick=wide?((row.s>=READMIN)?row:(sq.s>=READMIN?sq:row)):((n>=3&&sq.s>=READMIN)?sq:row);
  /* طاولة العرض: من غير تصغير ٠٫٩٤ — الكروت تاخد أقصى اللي المسرح يديه
     (عرض الأرض أو طول المسرح، الأصغر هو السقف) */
  const best={cols:pick.cols,rows:pick.rows,mode:pick.mode,s:Math.floor(pick.s*(wide?1:0.94))};
  g.classList.toggle('tri',best.mode==='tri');
  g.style.gridTemplateColumns='repeat('+best.cols+',max-content)';
  g.style.gridTemplateRows='repeat('+best.rows+','+Math.round(best.s/(480/688))+'px)';
  g.style.alignContent='center';
  g.style.justifyContent='center';
  document.documentElement.style.setProperty('--gw',Math.floor(best.s)+'px');
}
addEventListener('resize',()=>{ fitSetupScale(); if(SCREEN==='table'){layout();fitHand();syncCards()} });

/* كارت الإيد بيقيس نفسه على عرض الشاشة — مفيش كارت بيتقطع في الطرف */
function fitHand(){
  const p=me();
  const row=document.querySelector('.hand');
  const n=Math.max(1,p?handSlots(p).length:1);
  const avail=((row?row.clientWidth:innerWidth-24)||innerWidth-24)-6;
  const land=innerHeight<560&&innerWidth>innerHeight;
  const cap=land?78:(innerWidth>=520?96:84);
  /* الكارت بيحتفظ بحجمه، والزحمة بتتحل بالتراكب زي مروحة الكروت الحقيقية */
  let w=Math.min(cap,Math.max(52,Math.floor(avail/Math.min(n,5.2))));
  if(n===1)w=Math.min(cap,avail);
  document.documentElement.style.setProperty('--hand-w',w+'px');
  if(!row)return;
  const slots=row.querySelectorAll('.slot');
  const total=w*n,over=Math.max(0,total-avail);
  const ov=n>1?Math.min(w*0.52,over/(n-1)+2):0;
  slots.forEach((c,i)=>{c.style.marginInlineStart=i?(-ov)+'px':'0';});
  row.classList.toggle('fan',n>1);
}

function animateNumbers(){
  document.querySelectorAll('[data-num]').forEach(el=>{
    const k=el.dataset.num,v=parseFloat(el.textContent)||0,prev=prevNums[k];
    if(prev!==undefined&&Math.abs(prev-v)>1e-9){
      if(v!==Math.round(v))el.textContent=fmt(v);else countUp(el,prev,v);
      const host=el.closest('.chip,.keyrow');
      if(host){host.classList.remove('pulse');void host.offsetWidth;host.classList.add('pulse');}
    }
    prevNums[k]=v;
  });
}

function countUp(el,from,to){
  const t0=performance.now(),d=380;
  (function step(t){
    const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3),v=from+(to-from)*e;
    el.textContent=Number.isInteger(to)?String(Math.round(v)):fmt(v);
    if(k<1)requestAnimationFrame(step);
  })(t0);
}

/* ---------- الرقم الطاير ---------- */
function pop(t,cls,p){
  if(!p)return;
  const chip=document.querySelector('[data-chip="'+p.i+'"]');
  if(!chip)return;
  const r=chip.getBoundingClientRect();
  const tb=document.querySelector('.topbar');
  const hdrB=tb?tb.getBoundingClientRect().bottom:0;
  const e=document.createElement('div');
  e.className='fxpop '+(cls||'info');e.textContent=t;
  e.style.visibility='hidden';e.style.left=(r.left+r.width/2)+'px';e.style.top='0px';
  document.body.appendChild(e);
  /* الرقم بيطفو على الجلد وسط الطاولة: مش فوق شيبس اللاعب ولا فوق الهيدر */
  const h=e.offsetHeight||24;
  const chips=document.querySelector('.chipsrow')||document.querySelector('[data-chip="0"]');
  const chipsB=chips?chips.getBoundingClientRect().bottom:hdrB+96;
  e.style.top=Math.max(Math.round(chipsB+34),Math.round(window.innerHeight*0.44))+'px';
  e.style.visibility='';
  document.body.appendChild(e);
  setTimeout(()=>e.remove(),1150);
}


/* ---------- المستري بيتفتح في مكانه على الطاولة ---------- */
function pulsePile(){
  const a=document.querySelector('[data-anchor="mpile"]');
  if(a){a.classList.add('hit');setTimeout(()=>a.classList.remove('hit'),340)}
  return sleep(T(240));
}
function mysteryFlip(m,v,owner){
  return new Promise(res=>{
    const a=document.querySelector('[data-anchor="mpile"]');
    if(!a){pop(v>0?'+'+v:String(v),v>0?'pos':'neg',owner);res();return}
    const r=a.getBoundingClientRect();
    const w=Math.max(68,Math.min(122,r.width*1.6));
    const el=document.createElement('div');
    el.className='mflip';
    const hh=Math.round(w*688/480);
    el.style.left=(r.left+r.width/2)+'px';
    /* الكارت بيطلع من الكومة لفوق، وقاعدته عند قاعدتها — السعر بيفضل ظاهر */
    el.style.top=(r.top+r.height-hh/2)+'px';
    el.innerHTML='<div class="flip big" style="width:'+Math.round(w)+'px"><div class="inner">'
      +'<div class="face"><img src="'+art(29)+'" alt=""></div>'
      +'<div class="face front"><img src="'+art(m.img)+'" alt=""></div></div></div>'
      +'<span class="mval '+(v>0?'pos':'neg')+'">'+(v>0?'+'+v:String(v))+'</span>';
    document.body.appendChild(el);
    const fl=el.querySelector('.flip');
    setTimeout(()=>{fl.classList.add('on');snd('mystery')},T(40));
    setTimeout(()=>{const q=el.querySelector('.mval');if(q)q.classList.add('land');snd('score');
      if(v<0)shake(v<=-5?1:.6);else if(v>=8)shake(.45);},T(470));
    setTimeout(()=>{el.style.transition='opacity .24s ease,transform .24s ease';el.style.opacity='0';el.style.transform='translate(-50%,-50%) scale(.84)'},T(780));
    setTimeout(()=>{el.remove();pop(v>0?'+'+v:String(v),v>0?'pos':'neg',owner);res()},T(1000));
  });
}

/* المحرك بينادي draw() — هنا بس بنعيد رسم الطاولة */
function draw(){render()}

/* ===================================================================
   كريت — الشيتات، الشاشات، الإعدادات
   =================================================================== */
function ovOpen(html){OV.innerHTML=html;
  const ob=OV.querySelector('.overbody'),sh=OV.querySelector('.sheet.over');
  if(ob&&sh&&ob.scrollHeight-ob.clientHeight>4)sh.classList.add('more')}
function ovClose(){OV.innerHTML=''}

/* ---------- شيت عام بيرجّع رقم الاختيار ---------- */
function show(title,opts,imgs){
  return new Promise(res=>{
    const imgOpts=[],txtOpts=[];
    opts.forEach((o,i)=>{(o.img?imgOpts:txtOpts).push({o,i})});
    let body='<h3>'+title+'</h3>';
    if(imgs&&imgs.length)body+='<div class="picker">'+imgs.map(i=>'<div class="card">'+'<img src="'+art(i)+'" alt=""></div>').join('')+'</div>';
    if(imgOpts.length){
      body+='<div class="picker">'+imgOpts.map(x=>{
        const lab=x.o.l;
        const cls=(typeof lab==='number')?(lab>0?'pos':'neg'):'';
        const cap=(typeof lab==='number')?(lab>0?'+'+lab:String(lab)):esc(lab||'');
        return '<div class="optcard" data-opt="'+x.i+'"><div class="card tap"><img src="'+art(x.o.img)+'" alt="'+esc(String(lab))+'"></div>'
          +(cap?'<div class="cap '+cls+'">'+cap+'</div>':'')+'</div>';
      }).join('')+'</div>';
    }
    if(txtOpts.length)body+=txtOpts.map(x=>'<button class="opt'+(x.o.ghost?' ghost':'')+'" data-opt="'+x.i+'">'+x.o.l+'</button>').join('');
    ovOpen('<div class="scrim"><div class="sheet">'+body+'</div></div>');
    OV.onclick=e=>{const b=e.target.closest('[data-opt]');if(!b)return;ovClose();OV.onclick=null;res(+b.dataset.opt)};
  });
}

/* اختيار كارت mystery بالصور (زي الأصل، بس بالاسم والقيمة تحت الكارت) */
function pickMystery(opts){
  return new Promise(res=>{
    ovOpen('<div class="scrim"><div class="sheet"><h3>اختار كارت واحد</h3><div class="picker">'
      +opts.map((m,i)=>'<div class="optcard" data-opt="'+i+'"><div class="card tap"><img src="'+art(m.img)+'" alt=""></div>'
      +'<div class="cap '+(m.v>0?'pos':'neg')+'" dir="ltr">'+(m.v>0?'+'+m.v:m.v)+'</div></div>').join('')
      +'</div><div class="tiny muted">واحد بس اللي هيفضل معاك، والباقي بيرجع للمستري.</div></div></div>');
    OV.onclick=e=>{const b=e.target.closest('[data-opt]');if(!b)return;ovClose();OV.onclick=null;res(+b.dataset.opt)};
  });
}

/* ---------- بوابة تسليم الموبايل ---------- */
function gate(name){
  return new Promise(res=>{
    /* على الطاولة مفيش تسليم موبايل خالص — البوابة بتتخطى */
    if(displayMode()){res();return}
    /* على طاولة العرض مفيش موبايل بيتسلّم: البوابة بتقول استنى دور اللاعب */
    const disp=displayMode();
    ovOpen('<div class="gate"><img class="wm wmw-gate" src="'+LOGO+'" alt="كريت">'
     +(disp?'<div class="tiny muted">الطاولة</div>':'<div class="tiny muted">سلّم الموبايل</div>')
     +'<div class="who">دور '+esc(name)+'</div>'
     +'<div class="hint">'+(disp?'اللاعب بيلعب من موبايله — الكروت هتظهر هنا أول ما يبدأ.'
       :'خد الموبايل في إيدك واتأكد إن محدش بيبص على إيدك. دوس لما تكون جاهز.')+'</div>'
     +(disp?'':'<button class="btn primary" data-go style="padding:14px 30px;font-size:16px">أنا '+esc(name)+' — يلا</button>')+'</div>');
    OV.onclick=()=>{ovClose();OV.onclick=null;res()};
    if(displayMode()){OV.onclick=null}
  });
}
/* تمرير الموبايل: مفيش شاشة بتغطي الطاولة. الإيد بتتقفل، وشريط في مكانها بيقول دور مين،
   ودوسة واحدة على الشريط بتفتح الإيد. الطاولة كلها فضلت في مكانها. */
let HANDOFF=null;
function waitHandoff(){return new Promise(res=>{HANDOFF=res})}
function revealHand(){const r=HANDOFF;HANDOFF=null;if(r)r()}
async function handoff(p){
 if(!p||p.ai||G.humans<2||VIEW==p.i)return;
 VIEW=-1;sel=null;render();
 await gate(p.n);VIEW=p.i;render()}

function peekSheet(){
  const p=me();if(!p)return;
  const ev=G.hidden;if(!ev)return;
  p.pk=0;
  ovOpen('<div class="scrim"><div class="sheet"><h3>بص على الإيفنت</h3>'
   +'<div class="evpeek">'+card(ev.img,'','style="width:88px"')
   +'<div class="et"><b>'+esc(ev.t)+'</b>'
   +'<div class="tiny muted">'+(ev.sub?esc(ev.sub)+' · ':'')+'<span class="evpt">+'+ev.p+' نقط</span></div>'
   +'<div class="tiny muted">'+(ev.ok?'أول واحد يوصل للشرط من الجولة ٣ ياخده.':'بيتحسب آخر الجولة ٤.')+'</div>'
   +'</div></div>'
   +'<div class="tiny muted" style="margin-top:10px">مرة واحدة بس — بعد ما تقفلها مش هترجع تاني.</div>'
   +'<button class="btn primary" data-a="peekclose" style="width:100%;margin-top:12px">قفل</button>'
   +'</div></div>');
  snd('flip');
}
/* ---------- كشف الإيفنت: أهم ثانية في الجولة ---------- */
function evRevealHTML(ev){
  const cond=ev.ok?'أول واحد يوصل للشرط من الجولة ٣ ياخده.':'بيتحسب آخر الجولة ٤.';
  return '<div class="evgate reveal">'
     +'<div class="kicker">الإيفنت اتكشف</div>'
     +'<div class="evcard"><div class="flip big" id="evf"><div class="inner">'
     +  '<div class="face"><img src="'+art(30)+'" alt=""></div>'
     +  '<div class="face front"><img src="'+art(ev.img)+'" alt=""></div>'
     +'</div></div></div>'
     +'<div class="evttl" id="evt">'+esc(ev.t)+(ev.sub?'<small>'+esc(ev.sub)+'</small>':'')+'</div>'
     +'<div class="evpts" id="evp">+'+ev.p+' <small>نقط</small></div>'
     +'<div class="evhint" id="evh">'+cond+'</div>'
     +'<button class="btn primary" data-go id="evb">نلعب عليه</button></div>';
}
function evRevealPlay(html){
  say('core','الفرمان نزل!','must');
  return new Promise(res=>{
    ovOpen(html);
    const timers=[];
    const TT=(ms,fn)=>timers.push(setTimeout(fn,T(ms)));
    TT(70,()=>{const e=document.getElementById('evf');if(e)e.classList.add('on');snd('reveal')});
    TT(560,()=>{const e=document.getElementById('evt');if(e)e.classList.add('on')});
    /* سكتة قصيرة قبل الرقم */
    TT(1220,()=>{const e=document.getElementById('evp');if(!e)return;e.classList.add('land');snd('score')});
    TT(1560,()=>{['evh','evb'].forEach(id=>{const e=document.getElementById(id);if(e)e.classList.add('on')})});
    OV.onclick=()=>{timers.forEach(clearTimeout);ovClose();OV.onclick=null;res()};
  });
}

/* ---------- لحظة الكسب: الصفوف بتنزل واحدة واحدة ---------- */
function awardHTML(w,pts){
const row=(p,win,i)=>'<div class="settlerow'+(win?' win':'')+' land" style="animation-delay:'+T(i*110)+'ms">'
      +'<span class="sn">'+esc(p.n)+'</span>'
      +'<span class="sv evpt">'+(win?'+'+fmt(pts):fmt(p.ev||0))+'</span><span class="sl">إيفنت</span>'
      +'<span class="sv2">'+fmt(p.cl||0)+'</span><span class="sl2">مجموع</span></div>';
    const rows=w.map((p,i)=>row(p,true,i)).join('');
    const others=G.P.filter(p=>w.indexOf(p)<0).map((p,i)=>row(p,false,w.length+i)).join('');
      return '<div class="scrim"><div class="sheet"><div class="settlebox">'
     +'<div class="kicker">الإيفنت خلص</div>'
     +'<div class="settletitle">'+esc(G.ev.t)+'</div>'
     +'<div class="settlerows">'+rows+others+'</div>'
     +'</div><button class="btn primary" data-go style="width:100%;margin-top:14px">كمّل</button></div></div>';
}
function awardPlay(html){
  return new Promise(res=>{
    ovOpen(html);
    OV.onclick=()=>{ovClose();OV.onclick=null;res()};
    if(displayMode()){OV.onclick=null}
  });
}

/* ===================================================================
   آخر اللعبة: بيتقرأ من سجل الماتش، مش من كلام
   =================================================================== */
/* ---------- لقب الفايز: بيتقرأ من اللي عمله فعلاً في اللعبة ---------- */
const mlCount=(i,t)=>((G.ml&&G.ml.ev)||[]).filter(e=>e.t===t&&e.p===i).length;
const mlHit=i=>{const v=((G.ml&&G.ml.ev)||[]).filter(e=>(e.t==='crate'||e.t==='mystery')&&e.p===i&&e.v>0).map(e=>e.v);return v.length?Math.max(...v):0};
function topIn(w,f){const v=f(w);if(!(v>0))return false;return G.P.every(p=>p===w||f(p)<v)}
const TITLES=[
 {t:'الفايز بالقليل',need:w=>w.cl<Math.min(...G.P.filter(p=>p!==w).map(p=>p.cl||0))},
 {t:'جامع الإيفنتات',need:w=>w.wins>Math.max(...G.P.filter(p=>p!==w).map(p=>p.wins||0))},
 {t:'فتّاح المستري',need:w=>topIn(w,p=>mlCount(p.i,'mystery'))},
 {t:'أبو الكريت',need:w=>topIn(w,p=>mlCount(p.i,'crate'))},
 {t:'صاحب الضربة',need:w=>topIn(w,p=>mlHit(p.i))},
 {t:'معلّم الكروت',need:w=>topIn(w,p=>p.st?p.st.help:0)}];
function pickTitle(w){
 const ok=TITLES.filter(T=>{try{return T.need(w)}catch(e){return false}});
 let last='';try{last=localStorage.getItem('crit2.lastTitle')||''}catch(e){}
 const pick=(ok.filter(T=>T.t!==last)[0]||ok[0]||{t:'فرعون الكريت'}).t;
 try{localStorage.setItem('crit2.lastTitle',pick)}catch(e){}
 return pick}
function matchStats(){
  const ev=(G.ml&&G.ml.ev)||[];
  const name=i=>(G.P[i]?G.P[i].n:'—');
  const hits=[];
  ev.forEach(e=>{
    if(e.t==='snatch')hits.push({kind:'snatch',from:e.from,to:e.to,v:e.v,r:e.r});
    else if(e.t==='pick')hits.push({kind:'pick',from:e.from,to:e.to,card:e.card,r:e.r});
    else if(e.t==='mystery'&&e.by!=null&&e.by!==e.p)hits.push({kind:'pressure',from:e.by,to:e.p,v:e.v,r:e.r});
  });
  const pairs={};
  hits.forEach(h=>{const k=h.from+'|'+h.to;if(!pairs[k])pairs[k]={from:h.from,to:h.to,n:0,worst:0,kinds:{}};
    const p=pairs[k];p.n++;p.kinds[h.kind]=1;if(h.v!=null&&h.v<p.worst)p.worst=h.v});
  const pairList=Object.keys(pairs).map(k=>pairs[k]).sort((a,b)=>b.n-a.n||a.worst-b.worst);
  const curses=ev.filter(e=>e.t==='mystery'&&e.v<0).sort((a,b)=>a.v-b.v);
  const best=ev.filter(e=>e.v>0&&e.p!=null&&(e.t==='crate'||e.t==='mystery')).sort((a,b)=>b.v-a.v);
  const delivered=hits.filter(h=>h.v!=null&&h.v<0).sort((a,b)=>a.v-b.v)[0]||null;
  const mostHit={};
  hits.forEach(h=>mostHit[h.to]=(mostHit[h.to]||0)+1);
  const victim=Object.keys(mostHit).sort((a,b)=>mostHit[b]-mostHit[a])[0];
  const flips=ev.filter(e=>e.t==='lead');
  const crates={},mys={};
  ev.forEach(e=>{if(e.t==='crate')crates[e.p]=(crates[e.p]||0)+1;if(e.t==='mystery')mys[e.p]=(mys[e.p]||0)+1});
  return {
    ev, hits, pairList, crates, mys,
    curse:curses[0]||null,
    best:best[0]||null,
    delivered,
    victim:victim==null?null:{i:+victim,n:mostHit[victim]},
    flips,
    n:name,
    title:''
  };
}

function pairRows(st){
  if(!st.pairList.length)return '<div class="fempty">مفيش نتش في اللعبة دي — كل واحد فتح لنفسه.</div>';
  const top=st.pairList.slice(0,4),mx=Math.max(...top.map(p=>p.n));
  return top.map(p=>{
    const w=Math.round(p.n/mx*100);
    return '<div class="frow"><span class="fn">'+esc(st.n(p.from))+'</span>'
      +'<span class="far">خد من</span><span class="fn">'+esc(st.n(p.to))+'</span>'
      +'<span class="fbar"><i style="width:'+w+'%"></i></span>'
      +'<b class="fc">'+p.n+'×</b></div>';
  }).join('');
}

function endGame(lead,top){
  snd('win');
  return new Promise(res=>{
    const st=matchStats();
    const order=G.P.slice().sort((a,b)=>(b.ev||0)-(a.ev||0)||(b.cl||0)-(a.cl||0));
    const rankOf=p=>1+order.filter(q=>better(p,q)>0).length;   /* عدد اللي أحسن منه + ١، فالمتعادلين بياخدوا نفس الرقم */
    const rows=order.map((p,i)=>'<div class="rankrow'+(lead.indexOf(p)>=0?' win':'')+(p.pf?' pf':'')+'"'
      +(p.pf?' style="--pc:'+pcHex(p.pf)+'"':'')+'>'
      +'<span class="rk">'+rankOf(p)+'</span>'
      +'<span class="rn">'+(p.pf?'<img class="rmark" src="'+markSrc(p.pf.m)+'" alt="">':'')
      +esc(p.n)+(lead.indexOf(p)>=0?' <span class="star">★</span>':'')+'<small class="rcl">+'+fmt(p.cl||0)+'</small></span>'
      +'<span class="rv">'+fmt(p.ev||0)+'</span>'
      +'<span class="rw">'+p.wins+'</span></div>').join('');
    const curse=st.curse?('<div class="fbox curse"><span>أكبر لعنة</span><b dir="ltr">'+st.curse.v+'</b>'
      +'<small>'+esc(st.n(st.curse.p))+' · جولة '+Math.min(st.curse.r,SET_LEN)+'</small></div>'):'';
    const best=st.best?('<div class="fbox best"><span>أحلى ضربة</span><b>+'+fmt(st.best.v)+'</b>'
      +'<small>'+esc(st.n(st.best.p))+' · جولة '+Math.min(st.best.r,SET_LEN)+'</small></div>'):'';
    const winner=lead[0];
    st.title=G.title||(G.title=pickTitle(winner));
    ovOpen('<div class="scrim over"><div class="sheet over" data-stop="1">'
     +'<div class="overbody"><img class="wm wmw-over" src="'+LOGO+'" alt="كريت">'
     +'<div class="winblock">'
     +  '<div class="wtitle'+(winner.pf?' pc':'')+'" data-slot="1"'+(winner.pf?' style="--pc:'+pcHex(winner.pf)+'"':'')+'>'+esc(st.title)+'</div>'
     +  '<div class="wname">'+(winner.pf?'<img class="wmark" style="--pc:'+pcHex(winner.pf)+'" src="'+markSrc(winner.pf.m)+'" alt="">':'')
     +    esc(lead.length>1?lead.map(p=>p.n).join(' و '):winner.n)+'</div>'
     +  '<div class="wline">'+fmt(winner.ev||0)+' نقطة إيفنت · '+fmt(winner.cl||0)+' نقطة مجموعة · '+winner.wins+' فوز · '
     +    (st.crates[winner.i]||0)+' كريت · '+(st.mys[winner.i]||0)+' مستري</div>'
     +'</div>'
     +'<div class="fsec"><h4>مين نتش مين</h4>'+pairRows(st)
     +  (st.victim?'<div class="fnote">أكتر واحد اتنتش: '+esc(st.n(st.victim.i))+' ('+st.victim.n+'×)</div>':'')
     +  (st.flips.length?'<div class="fnote">العرش اتهز '+st.flips.length+' مرة</div>':'')+'</div>'
     +((curse||best)?'<div class="fgrid">'+curse+best+'</div>':'')
     +'<div class="fsec"><h4>الترتيب</h4><div class="ranklist">'
     +'<div class="rankrow head"><span class="rk"></span><span class="rn"></span><span class="rv">إيفنت</span><span class="rw">فوز</span></div>'+rows+'</div></div>'
     +'</div><div class="overbtns">'
     +'<button class="btn primary" data-a="share" style="padding:15px">شارك الصورة</button>'
     +'<button class="btn ghost" data-go="0">العب تاني بنفس الناس</button>'
     +'<button class="btn ghost" data-go="1">شاشة البداية</button></div>'
     +'</div></div>');
    OV.onclick=e=>{
      const sh=e.target.closest('[data-a="share"]');
      if(sh){shareCard();return}
      const b=e.target.closest('[data-go]');if(!b)return;
      const v=+b.dataset.go;ovClose();OV.onclick=null;res(v);
    };
  });
}

/* ---------- حكاية الجيم: الحكاية قبل النتيجة ---------- */
function storyRows(){
  const st=matchStats(),rows=[];
  const add=(a,b)=>rows.push({a,b});
  const topObj=o=>{const e=Object.entries(o||{}).sort((a,b)=>b[1]-a[1])[0];return e?{i:+e[0],n:e[1]}:null};
  const sn=st.pairList&&st.pairList[0];
  if(sn&&sn.n)add('اتنتشت',st.n(sn.from)+' نتش من '+st.n(sn.to)+(sn.n>1?' · '+sn.n+' مرات':''));
  if(st.curse)add('أكبر لعنة',st.n(st.curse.p)+' · '+st.curse.v);
  if(st.best)add('أحلى ضربة',st.n(st.best.p)+' · +'+st.best.v);
  const cr=topObj(st.crates);if(cr&&cr.n>0)add('أكتر كريت',st.n(cr.i)+' · '+cr.n);
  const my=topObj(st.mys);if(my&&my.n>0)add('أكتر مستري',st.n(my.i)+' · '+my.n);
  if(st.victim)add('أكتر واحد اتنتش',st.n(st.victim.i)+' · '+st.victim.n+(st.victim.n>1?' مرات':' مرة'));
  return rows}
function storyHTML(rows){
  return '<div class="scrim"><div class="sheet storysheet"><h3>حكاية الجيم</h3>'
      +'<div class="settlerows">'+rows.map(r=>'<div class="settlerow"><span class="sn">'+esc(r.a)+'</span><span class="sl">'+esc(r.b)+'</span></div>').join('')+'</div>'
      +'<button class="btn primary" data-go style="width:100%;margin-top:14px">النتيجة</button></div></div>';
}
function storyPlay(html){
  return new Promise(res=>{
    ovOpen(html);
    OV.onclick=e=>{if(!e.target.closest('[data-go]'))return;ovClose();OV.onclick=null;res()}
  });
}
/* ---------- الطابع: الكلمة والاسم بيتختموا على الشاشة (ساكت، مفيش كلام) ---------- */
function stampHTML(line,name){
  return '<div class="stline">'+esc(line)+'</div><div class="stname">'+esc(name)+'</div>';
}
function stampPlay(html){
  return new Promise(res=>{
    const e=document.createElement('div');e.className='stampwrap';
    e.innerHTML=html;
    document.body.appendChild(e);
    try{snd('score')}catch(_){}
    setTimeout(()=>e.classList.add('out'),T(1150));
    setTimeout(()=>{e.remove();res()},T(1600))});
}

/* ---------- كارت الحكاية: صورة واحدة تتشير ---------- */
function shareCard(){
  const st=matchStats();
  const order=G.P.slice().sort((a,b)=>(b.ev||0)-(a.ev||0)||(b.cl||0)-(a.cl||0));
  const top0=order[0]||G.P[0];
  const lead=G.P.filter(p=>(p.ev||0)===(top0.ev||0)&&(p.cl||0)===(top0.cl||0));
  const w=lead[0]||G.P[0];
  st.title=G.title||(G.title=pickTitle(w));   /* نفس اللقب اللي في شاشة النهاية، بيتحسب مرة واحدة */
  const C=document.createElement('canvas');C.width=1080;C.height=1350;
  const x=C.getContext('2d');
  x.direction='rtl';x.textAlign='center';
  const F=(sz,wt)=>wt+' '+sz+'px -apple-system,"SF Arabic","Segoe UI",Tahoma,sans-serif';
  /* الخلفية */
  let g=x.createLinearGradient(0,0,0,1350);
  g.addColorStop(0,'#164a34');g.addColorStop(.45,'#0d2c1e');g.addColorStop(1,'#050f0a');
  x.fillStyle=g;x.fillRect(0,0,1080,1350);
  const rg=x.createRadialGradient(540,300,40,540,300,760);
  rg.addColorStop(0,'rgba(232,196,137,.20)');rg.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=rg;x.fillRect(0,0,1080,1350);
  /* الإطار */
  x.strokeStyle='rgba(232,196,137,.30)';x.lineWidth=4;
  x.strokeRect(30,30,1020,1290);
  /* الشعار */
  const logo=new Image();
  let pend=1;
  const imgs={};
  const ready=()=>{if(--pend<=0)drawRest()};
  logo.onload=()=>{x.drawImage(logo,540-logo.width*0.5*(112/logo.height),52,logo.width*(112/logo.height),112);ready()};
  logo.onerror=()=>ready();
  logo.src=LOGO;
  [...new Set(order.concat([w]).filter(p=>p&&p.pf).map(p=>p.pf.m))].forEach(m=>{
    pend++;const im=new Image();
    im.onload=()=>{imgs[m]=im;ready()};
    im.onerror=()=>ready();
    im.src=markSrc(m);
  });
  function hline(y){
    x.strokeStyle='rgba(255,255,255,.13)';x.lineWidth=2;
    x.beginPath();x.moveTo(120,y);x.lineTo(960,y);x.stroke();
  }
  function drawRest(){
    /* شكل الفايز كعلامة ماية كبيرة ورا الكلام */
    const wm=w.pf?imgs[w.pf.m]:null;
    if(wm){x.save();x.globalAlpha=.07;x.drawImage(wm,190,120,700,700);x.restore()}
    /* اللقب (سلوت فاضي لحد ما الكلام يجي) */
    x.textAlign='center';
    x.fillStyle='#e8c489';x.font=F(46,800);
    x.fillText(st.title,540,212);
    x.strokeStyle='rgba(232,196,137,.45)';x.lineWidth=3;x.setLineDash([10,8]);
    const tw=x.measureText(st.title).width;
    x.beginPath();x.moveTo(540-tw/2,234);x.lineTo(540+tw/2,234);x.stroke();x.setLineDash([]);
    /* شكل اللاعب */
    if(wm){
      const R=34;
      x.save();x.beginPath();x.arc(540,272,R,0,Math.PI*2);x.closePath();x.clip();
      x.drawImage(wm,540-R,272-R,R*2,R*2);x.restore();
      x.strokeStyle=pcHex(w.pf);x.lineWidth=3;
      x.beginPath();x.arc(540,272,R,0,Math.PI*2);x.stroke();
    }
    /* الاسم */
    const dy=wm?0:-30;
    x.fillStyle='#f7f2e4';x.font=F(88,800);
    x.fillText(w.n,540,372+dy,860);
    x.fillStyle='#bcd9c8';x.font=F(33,600);
    x.fillText(fmt(w.ev||0)+' نقطة إيفنت · '+fmt(w.cl||0)+' نقطة مجموعة · '+w.wins+' فوز',540,418+dy);
    hline(452+dy);
    /* مين نتش مين */
    x.textAlign='right';
    x.fillStyle='#9fb6a8';x.font=F(32,700);
    x.fillText('مين نتش مين',938,504+dy);
    const rows=st.pairList.slice(0,3);
    if(!rows.length){
      x.textAlign='center';x.fillStyle='#f7f2e4';x.font=F(40,700);
      x.fillText('مفيش نتش في اللعبة دي',540,574+dy);
    }else{
      rows.forEach((p,i)=>{
        const y=560+i*62+dy;
        const main=st.n(p.from)+'  خد من  '+st.n(p.to);
        x.font=F(38,700);
        const mw=x.measureText(main).width;
        x.font=F(28,800);
        const cw=x.measureText(p.n+'×').width+34;
        const left=540-(mw+18+cw)/2;
        x.textAlign='right';x.fillStyle='#f7f2e4';x.font=F(38,700);
        x.fillText(main,left+mw,y);
        const cx=left+mw+18;
        x.fillStyle='rgba(232,196,137,.16)';
        roundRect(x,cx,y-31,cw,44,22);x.fill();
        x.textAlign='center';x.fillStyle='#e8c489';x.font=F(28,800);
        x.fillText(p.n+'×',cx+cw/2,y);
      });
    }
    hline(714+dy);
    /* الصناديق */
    const by=736+dy,bh=146,bw=350;
    const boxes=[];
    if(st.curse)boxes.push({t:'أكبر لعنة',v:'\u200E'+String(st.curse.v),s:st.n(st.curse.p)+' · جولة '+Math.min(st.curse.r,SET_LEN),c:'#ff9c8c'});
    if(st.best)boxes.push({t:'أحلى ضربة',v:'+'+fmt(st.best.v),s:st.n(st.best.p)+' · جولة '+Math.min(st.best.r,SET_LEN),c:'#9be08a'});
    boxes.slice(0,2).forEach((b,i)=>{
      const X=boxes.length<2?365:(i===0?550:180);
      x.fillStyle='rgba(6,24,16,.55)';x.strokeStyle='rgba(255,255,255,.14)';x.lineWidth=2;
      roundRect(x,X,by,bw,bh,24);x.fill();x.stroke();
      x.textAlign='center';
      x.fillStyle='#9fb6a8';x.font=F(27,700);x.fillText(b.t,X+bw/2,by+48);
      x.fillStyle=b.c;x.font=F(62,800);x.fillText(b.v,X+bw/2,by+114);
      x.fillStyle='#f7f2e4';x.font=F(24,600);x.fillText(b.s,X+bw/2,by+140,320);
    });
    /* الترتيب */
    x.textAlign='right';
    x.fillStyle='#9fb6a8';x.font=F(32,700);
    x.fillText('الترتيب',938,918+dy);
    x.fillStyle='rgba(159,182,168,.6)';x.font=F(21,600);
    x.textAlign='center';
    x.fillText('إيفنت',430,916+dy);
    x.fillText('مجموع',268,916+dy);
    x.fillText('فوز',132,916+dy);
    const top=934+dy, n=order.length, region=1206-top, gap=8;
    let rh=Math.min(72,Math.max(34,(region-(n+1)*gap)/n));
    const totalH=n*rh+(n-1)*gap;
    let y=top+Math.max(0,(region-totalH)/2);
    order.forEach((p,i)=>{
      const win=lead.indexOf(p)>=0;
      x.fillStyle=win?'rgba(232,196,137,.13)':'rgba(6,24,16,.55)';
      x.strokeStyle=win?'rgba(232,196,137,.85)':'rgba(255,255,255,.12)';
      x.lineWidth=win?3:2;
      roundRect(x,120,y,840,rh,14);x.fill();x.stroke();
      if(p.pf){x.fillStyle=pcHex(p.pf);roundRect(x,952,y+5,7,rh-10,3);x.fill()}
      const base=y+rh/2+10;
      x.textAlign='right';
      x.fillStyle=win?'#e8c489':'#9fb6a8';x.font=F(rh>52?28:24,700);
      x.fillText(String(1+order.filter(q=>better(p,q)>0).length),938,base);
      x.fillStyle=win?'#fff4dd':'#f7f2e4';x.font=F(rh>52?34:28,800);
      x.fillText(p.n,902,base,400);
      x.textAlign='center';
      x.fillStyle=win?'#e8c489':'#f7f2e4';x.font=F(rh>52?32:27,800);
      x.fillText(fmt(p.ev||0),430,base);
      x.fillStyle='#bcd9c8';x.font=F(rh>52?28:24,700);
      x.fillText(fmt(p.cl||0),268,base);
      x.fillStyle='#bcd9c8';x.font=F(rh>52?28:24,700);
      x.fillText(String(p.wins),132,base);
      y+=rh+gap;
    });
    /* التوقيع */
    x.textAlign='center';
    x.fillStyle='rgba(232,196,137,.8)';x.font=F(44,800);
    x.fillText('كريت',540,1262);
    x.fillStyle='rgba(188,217,200,.45)';x.font=F(24,600);
    x.fillText('لعبة كروت · من ٣ لـ ٦ لاعبين',540,1298);
    C.toBlob(b=>openShare(URL.createObjectURL(b)),'image/png');
  }
}
function roundRect(x,l,t,w,h,r){
  x.beginPath();x.moveTo(l+r,t);x.arcTo(l+w,t,l+w,t+h,r);x.arcTo(l+w,t+h,l,t+h,r);
  x.arcTo(l,t+h,l,t,r);x.arcTo(l,t,l+w,t,r);x.closePath();
}
function openShare(url){
  const d=document.createElement('div');
  d.className='sharewrap';
  d.innerHTML='<div class="sharebox"><img src="'+url+'" alt="كارت الحكاية">'
   +'<div class="sharebtns"><a class="btn primary" download="crit2-story.png" href="'+url+'">نزّل الصورة</a>'
   +'<button class="btn ghost" data-x>قفل</button></div></div>';
  d.addEventListener('click',e=>{if(e.target.closest('[data-x]')){d.remove()}});
  document.body.appendChild(d);
}

/* ---------- القواعد ---------- */
function rulesSheet(){
  const row=(a,b)=>'<div class="rulecard"><b>'+a+'</b><span>'+b+'</span></div>';
  ovOpen('<div class="scrim"><div class="sheet"><h3>القواعد بسرعة</h3>'
   +'<div class="tiny muted" style="line-height:1.6;margin-bottom:10px">من ٣ لـ ٦ لاعبين. كل واحد بيبدأ بكارتين، وكل دور بيسحب كارت واحد.</div>'
   +row('الكريت على الأرض','٤ كروت مفتوحة. تاخد واحد بمفتاح من نفس لونه، والكريت بيدي نقط على طول.')
   +row('اللي في إيدك','مفاتيح بأربع ألوان وكروت مساعدة. المفتاح بيتاكل لما تفتح بيه.')
   +row('اشتري مستري','مفاتيح من نفس اللون = مستري. البرونزي محتاج ٢ والباقي ١. المستري بونص أو لغم.')
   +row('الإيفنت','مخفي أول جولتين، وبيتقلب في الجولة ٣، وبيقفل آخر الجولة ٤. إيفنتات «أول واحد يجمع...» بتقفل أول ما حد يوصلها من الجولة ٣.')
   +(SET.mode==='elim'
      ?row('إقصاء','آخر واحد في كل مجموعة بيخرج من اللعبة، ومش بياخد دوره تاني. اللي يفضل آخر واحد يكسب.')
       +row('الفوز','آخر واحد فاضل في اللعبة يكسب.')
      :row('الفوز','اللي يجمع ٤ إيفينتات ويبقى متصدر بالنقط يكسب اللعبة.'))
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:4px">تمام</button></div></div>');
}

/* ---------- بداية جيم جديد ---------- */
let PENDING_NEW=false;
function newGameSheet(){
  ovOpen('<div class="scrim"><div class="sheet"><h3>بداية جيم جديد</h3>'
   +'<div class="tiny muted" style="margin:2px 0 12px">اللعبة اللي شغالة هتتلغي، والكروت هتتوزع من الأول بنفس اللاعبين.</div>'
   +'<button class="btn primary" data-a="ngyes" style="width:100%">ابدأ من جديد</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">رجوع</button></div></div>');
}
function restartGame(){
  if(!G)return;
  ovClose();
  prevNums={};seenCards=new Set();STACK='';sel=null;__sig='';
  startMatch();
}
/* الحلقة بتوقف نفسها عند أول نقطة تفتيش وتقوم من الأول —
   عشان مايبقاش فيه حلقتين شغالين على نفس الطاولة. */
function newGameNow(){
  ovClose();haltMatch();
}

/* ---------- الخروج من نص اللعب ---------- */
/* المحرك بيقف من نفسه لما الجيل يتغير؛ هنا بنفك اللي كان مستني دور أو سؤال */
let pendingAsk=null;
function haltMatch(){
  ENG().stop();
  if(pendingAsk){const j=pendingAsk;pendingAsk=null;try{j(STOPPED)}catch(e){}}
  if(typeof waiting==='function'){const w=waiting;waiting=null;try{w(null)}catch(e){}}
}
const STOPPED=(function(){const e=new Error('crit:stopped');e.critStop=true;return e})();
function exitSheet(){
  ovOpen('<div class="scrim"><div class="sheet"><h3>تخرج من الجيم؟</h3>'
   +'<div class="tiny muted" style="margin:2px 0 12px">هترجع لشاشة البداية، والجولة اللي شغالة هتتلغي.</div>'
   +'<button class="btn danger" data-a="exitgo" style="width:100%">اخرج للبداية</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">كمل اللعب</button></div></div>');
}
function exitToStart(){
  ovClose();
  const dead=G;
  haltMatch();
  STACK='';sel=null;prevNums={};seenCards=new Set();
  if(dead)dead.cur=-1;
  /* الحلقة بترجع الشاشة بنفسها عند أول نقطة تفتيش؛
     لو كانت واقفة في حاجة تانية (شيت مفتوح مثلاً) بنرجعها من هنا بدل ما تفضل معلقة */
  setTimeout(function(){
    if(SCREEN!=='table')return;
    setupScreen();
  },400);
}

/* ---------- الإعدادات ---------- */
const XBG_NAMES={1:'زي ما هي',2:'أخضر هادي',3:'فحمي هادي',4:'سادة'};
let BLOOM=1,GRADE=1;
function setFX(){
  const h=document.documentElement;
  if(BLOOM)h.setAttribute('data-bloom','1');else h.removeAttribute('data-bloom');
  if(GRADE)h.setAttribute('data-grade','1');else h.removeAttribute('data-grade');
}
const THEMES=[{id:'sand',name:'أزرق',sw:'linear-gradient(160deg,#CFC2A5 0%,#3E6FB8 12%,#1B3A6E 70%,#122952 100%)'},{id:'felt',name:'أخضر',sw:'radial-gradient(120% 90% at 50% 30%,#4a9d75,#2b6c4d 40%,#0d2c1c)'},{id:'night',name:'ليلي',sw:'radial-gradient(120% 90% at 50% 30%,#17253F,#0D162B 45%,#04070E)'}];
function settingsSheet(){
  const themes=THEMES.map(t=>{const on=(THEME||'felt')===t.id;
    return '<button class="themebtn '+(on?'on':'')+'" data-a="theme" data-v="'+t.id+'" aria-pressed="'+(on?'true':'false')+'">'
      +'<span class="tsw" style="background:'+t.sw+'"></span><span class="tn">'+t.name+'</span>'+(on?'<span class="tick">✓</span>':'')+'</button>'}).join('');
  const bgs=[1,2,3,4].map(n=>{const on=XBG===n;
    return '<button class="xbgbtn '+(on?'on':'')+'" data-a="xbg" data-v="'+n+'" aria-pressed="'+(on?'true':'false')+'">'+XBG_NAMES[n]+'</button>'}).join('');
  ovOpen('<div class="scrim"><div class="sheet"><h3>الإعدادات</h3>'
   +'<div class="secttl" style="margin-bottom:8px">الصوت</div>'
   +'<div class="switchrow"><span class="sicon">'+(mute?SOUND_OFF:SOUND_ON)+'</span><div class="t">الصوت شغال</div>'
   +'<button class="sw '+(mute?'':'on')+'" data-a="mute" aria-label="تشغيل الصوت"><i></i></button></div>'
   +'<div class="volrow"><div class="vl">المستوى</div>'
   +'<input class="vol" data-a="vol" type="range" min="0" max="100" step="5" value="'+Math.round(VOL*100)+'"'+(mute?' disabled':'')+' aria-label="مستوى الصوت">'
   +'<span class="vn">'+Math.round(VOL*100)+'</span></div>'
   +'<div class="switchrow"><span class="sicon">'+(VIB?VIB_ON:VIB_OFF)+'</span><div class="t">الاهتزاز — مع اللغم وكسب الإيفينت</div>'
   +'<button class="sw '+(VIB?'on':'')+'" data-a="vib" aria-label="تشغيل الاهتزاز"><i></i></button></div>'
   +'<div class="secttl" style="margin:15px 0 0">معالجة الصورة</div>'
   +'<div class="switchrow"><span class="sicon">'+(BLOOM?GLOW_ON:GLOW_OFF)+'</span><div class="t">بلوم — ضوء ناعم على الكروت والنقط</div>'
   +'<button class="sw '+(BLOOM?'on':'')+'" data-a="bloom" aria-label="البلوم"><i></i></button></div>'
   +'<div class="switchrow"><span class="sicon">'+(GRADE?GRADE_ON:GRADE_OFF)+'</span><div class="t">تدريج ألوان سينمائي</div>'
   +'<button class="sw '+(GRADE?'on':'')+'" data-a="grade" aria-label="تدريج الألوان"><i></i></button></div>'
   +'<div class="secttl" style="margin:15px 0 0">شكل الطاولة</div>'
   +'<div class="themerow">'+themes+'</div>'
   +'<div class="secttl" style="margin:15px 0 0">خلفية الطاولة</div>'
   +'<div class="xbgs">'+bgs+'</div>'
   +'<div class="tiny muted" style="margin-top:6px">الخلفيات الهادية أقل لمعان وأقل تفاصيل عشان الكروت تفضل هي الواضحة.</div>'
   +'<div class="secttl" style="margin:15px 0 0">إيفنتاتك</div>'
   +'<button class="pfrowbtn" data-a="evlist" style="--pc:#d8a94a"><span class="evic">★</span>'
   +'<b>إيفنتاتك</b><small>'+(CUST.length?CUST.length+' إيفنت':'اعمل إيفنت من عندك')+'</small></button>'
   +'<div class="secttl" style="margin:15px 0 0">بروفايلك</div>'
   +'<button class="pfrowbtn" data-a="myprof" style="--pc:'+pcHex(PROFILES[ME])+'">'
   +'<span class="pfav sm"><img src="'+(PROFILES[ME]?markSrc(PROFILES[ME].m):'')+'" alt=""></span>'
   +'<b>'+esc(PROFILES[ME]?pfName(PROFILES[ME]):'بروفايلك')+'</b><small>الاسم واللون والشكل</small></button>'
   +'<button class="btn ghost" data-a="rules2" style="width:100%;margin-top:14px">القواعد بسرعة</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">قفل</button>'
   +'</div></div>');
}
const VIB_ON='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M3 8v8"/><path d="M21 8v8"/></svg>';
const VIB_OFF='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M3 8v8" opacity=".35"/><path d="M21 8v8" opacity=".35"/><path d="M4 4l16 16" opacity=".55"/></svg>';
const GLOW_ON='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
const GLOW_OFF='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/><path d="M4 4l16 16" opacity=".55"/></svg>';
const GRADE_ON='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12z"/></svg>';
const GRADE_OFF='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12z"/><path d="M4 4l16 16" opacity=".55"/></svg>';
const SOUND_ON='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>';
const SOUND_OFF='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/></svg>';



/* ===================================================================
   إيفنتات اللاعب — منقولة من الأساسية (crit.events) على شكل كريت
   نفس الفكرة: مسودة، تحقق، تسجيل في نفس كتالوج الإيفنتات، ورسم كارت
   =================================================================== */
const EVKEY='crit2.events';
const CNTS=[{k:'my',n:'مستري'},{k:'pts',n:'نقط'},{k:'help',n:'كروت مساعدة'},
            {k:'b',n:'كريت برونزي'},{k:'s',n:'كريت فضي'},{k:'g',n:'كريت دهبي'},{k:'d',n:'كريت ألماس'}];
const CNAME={b:'برونزي',s:'فضي',g:'دهبي',d:'ألماس'};
let CUST=[],CUSTEV=[],EVD=null;
function evDraftFresh(){return {id:'ev'+Math.random().toString(36).slice(2,7),name:'',mode:'most',counter:'my',pts:2,conds:[{c:'g',n:2}]}}
function condOf(d,c){const x=(d.conds||[]).find(z=>z.c===c);return x?x.n:0}
function evKindTxt(d){
  if(d.mode==='collect')return (d.conds||[]).filter(c=>c.n>0).map(c=>c.n+' '+CNAME[c.c]).join(' + ')||'—';
  const cn=(CNTS.find(c=>c.k===d.counter)||{}).n||'نقط';
  return (d.mode==='fewest'?'أقل ':'أكتر ')+cn;
}
function evFromDraft(d){
  const pts=Math.min(10,Math.max(1,+d.pts||2)),name=String(d.name||'').trim();
  if(name.length<2)return null;
  const base={id:d.id,img:'c_'+d.id,p:pts,t:name,custom:true};
  if(d.mode==='collect'){
    const conds=(d.conds||[]).filter(c=>c&&c.n>0&&CNAME[c.c]);
    if(!conds.length)return null;
    base.pill='';
    base.line='أول واحد يوصلها من الجولة ٣';
    return Object.assign(base,{sub:conds.map(c=>c.n+' '+CNAME[c.c]).join(' + '),
      ok:p=>conds.every(c=>((p.st&&p.st[c.c])||0)>=c.n),
      show:p=>conds.map(c=>CNAME[c.c]+' '+(((p.st&&p.st[c.c])||0))).join(' · ')});
  }
  const k=d.counter||'pts',few=d.mode==='fewest';
  base.pill=(k==='my')?'MYSTERY':(k==='help')?'HELP':'';
  base.line='بيتحسب آخر الجولة ٤';
  return Object.assign(base,{sub:(few?'أقل ':'أكتر ')+((CNTS.find(c=>c.k===k)||{}).n||'نقط'),
    f:few?(p=>-((p.st&&p.st[k])||0)):(p=>(p.st&&p.st[k])||0),
    show:p=>((p.st&&p.st[k])||0)});
}
function saveCust(){try{localStorage.setItem(EVKEY,JSON.stringify(CUST))}catch(e){}}
function loadCust(){
  let list=[];try{list=JSON.parse(localStorage.getItem(EVKEY)||'[]')||[]}catch(e){list=[]}
  if(!Array.isArray(list))list=[];
  CUST=list.filter(d=>d&&d.id&&d.name).map(d=>({id:String(d.id),
    name:String(d.name).slice(0,20),
    mode:(d.mode==='collect'||d.mode==='fewest')?d.mode:'most',
    counter:CNTS.some(c=>c.k===d.counter)?d.counter:'my',
    pts:Math.min(10,Math.max(1,parseInt(d.pts,10)||2)),
    conds:(Array.isArray(d.conds)&&d.conds.length?d.conds:[{c:'g',n:2}])
      .filter(c=>c&&CNAME[c.c]).map(c=>({c:c.c,n:Math.min(6,Math.max(0,parseInt(c.n,10)||0))}))}));
  CUSTEV=[];
  CUST.forEach(d=>{const ev=evFromDraft(d);if(ev){CUSTEV.push(ev);CART['c_'+d.id]=eventArtSVG(evArtSpec(ev))}});
}
function eventPool(){return EV.concat(CUSTEV)}
function evError(d){
  const name=String(d.name||'').trim();
  if(name.length<2)return 'اكتب اسم للإيفنت (حرفين على الأقل).';
  if(name.length>20)return 'الاسم طويل — ٢٠ حرف بالكتير.';
  const pts=Number(d.pts);
  if(!isFinite(pts)||pts!==Math.round(pts)||pts<1||pts>10)return 'النقط لازم رقم صحيح من ١ لـ ١٠.';
  if(d.mode==='collect'){
    const cs=(d.conds||[]).filter(c=>c.n>0);
    if(!cs.length)return 'اختار لون وكام كارت على الأقل.';
    if(cs.some(c=>c.n<1||c.n>6))return 'عدد الكروت من ١ لـ ٦.';
  }
  return '';
}
function escXML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))}
function eventArtSVG(d){
  const words=String(d.name||'إيفنت').trim().split(/\s+/);const lines=[];let line='';
  words.forEach(w=>{if(line&&(line+' '+w).length>11){lines.push(line);line=w}else line=line?line+' '+w:w});
  if(line)lines.push(line);
  const L=lines.slice(0,3);
  const y0=L.length>=3?268:(L.length===2?296:320);
  let t='';
  L.forEach((l,i)=>{t+='<text x="240" y="'+(y0+i*58)+'" text-anchor="middle" font-size="46" font-weight="800" fill="#ffffff" font-family="system-ui,Segoe UI,Tahoma,sans-serif">'+escXML(l)+'</text>'});
  let pill='';
  if(d.pill){
    const pw=Math.max(150,30+String(d.pill).length*26);
    pill='<rect x="'+(240-pw/2)+'" y="384" width="'+pw+'" height="52" rx="9" fill="#2e7d78"/>'
      +'<text x="240" y="421" text-anchor="middle" font-size="30" font-weight="800" fill="#ffffff" letter-spacing="3" font-family="system-ui,Tahoma,sans-serif">'+escXML(d.pill)+'</text>';
  }
  const ln=d.line?('<text x="240" y="'+(d.pill?486:466)+'" text-anchor="middle" font-size="29" font-weight="800" fill="#89cc2a" font-family="system-ui,Segoe UI,Tahoma,sans-serif">'+escXML(d.line)+'</text>'):'';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 688">'
   +'<defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1">'
   +'<stop offset="0" stop-color="#5d4257"/><stop offset="1" stop-color="#3f2e3d"/></linearGradient></defs>'
   +'<rect width="480" height="688" rx="30" fill="#f7f2e4"/>'
   +'<rect x="8" y="8" width="464" height="672" rx="24" fill="url(#eg)"/>'
   +'<text x="240" y="104" text-anchor="middle" font-size="50" font-weight="900" fill="#ffffff" letter-spacing="2" font-family="system-ui,Tahoma,sans-serif">EVENT</text>'
   +'<line x1="92" y1="140" x2="388" y2="140" stroke="#ffffff" stroke-opacity=".16" stroke-width="4"/>'
   +t+pill+ln
   +'<text x="240" y="600" text-anchor="middle" font-size="74" font-weight="900" fill="#89cc2a" font-family="system-ui,Tahoma,sans-serif">+'+escXML(d.pts)+'</text>'
   +'</svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
/* الإيفنتات الستة بتترسم بنفس وصفة إيفنتات اللاعب: نفس الإطار والخط، وبيتغيّر الاسم والنقط والأيقونة بس */
const BUILTIN_ART=[
 {img:22,name:'اللي فتح اكتر كريت',pts:4,pill:'MYSTERY',line:'بيتحسب آخر الجولة ٤'},
 {img:23,name:'أعلى نقط خلال الإيفنت ياخده',pts:2,line:'بيتحسب آخر الجولة ٤'},
 {img:24,name:'الاعب الأقل نقاطا',pts:2,line:'بيتحسب آخر الجولة ٤'},
 {img:25,name:'اكتر حد لعب كروت مساعدة',pts:2,pill:'HELP',line:'بيتحسب آخر الجولة ٤'},
 {img:26,name:'اول حد يجمع دهب واثنين فضة',pts:2,line:'أول واحد يوصلها من الجولة ٣'},
 {img:27,name:'اول حد يجمع الماس واثنين دهب',pts:4,line:'أول واحد يوصلها من الجولة ٣'}];
function evArtSpec(ev){return {name:ev.t,pts:ev.p,pill:ev.pill,line:ev.line}}
function builtinArt(){BUILTIN_ART.forEach(b=>{CART[String(b.img)]=eventArtSVG(b)})}
/* ---------- شيت الإيفنتات ---------- */
function evListSheet(){
  const rows=CUST.length?CUST.map((d,i)=>'<div class="evrow">'
    +'<img class="evthumb" src="'+(CART['c_'+d.id]||'')+'" alt="">'
    +'<div class="evmeta"><b>'+esc(d.name)+'</b><small>'+esc(evKindTxt(d))+' · <span class="evpt">+'+d.pts+' نقط</span></small></div>'
    +'<button class="evdel" data-a="evdel" data-v="'+i+'" aria-label="امسح">✕</button></div>').join('')
    :'<div class="tiny muted" style="padding:4px 2px">لسه مفيش إيفنتات من عندك.</div>';
  ovOpen('<div class="scrim"><div class="sheet"><h3>إيفنتاتك</h3>'
   +'<div class="tiny muted" style="line-height:1.6;margin-bottom:10px">إيفنتك بيدخل مع الإيفنتات الأصلية في نفس السحب، وبيتحسب بنفس كود الإيفنتات.</div>'
   +'<div class="evlist">'+rows+'</div>'
   +'<button class="btn primary" data-a="evnew" style="width:100%;margin-top:12px">إيفنت جديد</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">قفل</button>'
   +'</div></div>');
}
function evBuilderSheet(){
  const d=EVD;if(!d)return;
  const modes=[['most','أكتر حد'],['fewest','أقل حد'],['collect','أول واحد يجمع']]
    .map(m=>'<button class="evtab '+(d.mode===m[0]?'on':'')+'" data-a="evmode" data-v="'+m[0]+'">'+m[1]+'</button>').join('');
  const cnts=CNTS.map(c=>'<button class="evcnt '+(d.counter===c.k?'on':'')+'" data-a="evcnt" data-v="'+c.k+'">'+c.n+'</button>').join('');
  const conds=['g','s','b','d'].map(c=>'<div class="evcond"><span>'+CNAME[c]+'</span>'
    +'<button class="stp" data-a="evcond" data-v="'+c+'" data-d="-1">−</button>'
    +'<b>'+condOf(d,c)+'</b>'
    +'<button class="stp" data-a="evcond" data-v="'+c+'" data-d="1">+</button></div>').join('');
  const err=evError(d);
  ovOpen('<div class="scrim"><div class="sheet pf"><h3>إيفنت من عندك</h3>'
   +'<div class="evprevwrap"><img class="evprev" src="'+eventArtSVG(evFromDraft(d)?evArtSpec(evFromDraft(d)):d)+'" alt=""></div>'
   +'<div class="secttl">الاسم</div>'
   +'<input class="pfin" data-evname="1" value="'+esc(d.name)+'" placeholder="اسم الإيفنت" maxlength="20">'
   +'<div class="secttl">نوعه</div><div class="evtabs">'+modes+'</div>'
   +(d.mode==='collect'
     ?'<div class="secttl">لازم يجمع</div><div class="evconds">'+conds+'</div>'
     :'<div class="secttl">بيتحسب على</div><div class="evcnts">'+cnts+'</div>')
   +'<div class="secttl">النقط</div><div class="evpts">'
   +'<button class="stp" data-a="evpts" data-d="-1">−</button><b class="evpt">'+d.pts+'</b>'
   +'<button class="stp" data-a="evpts" data-d="1">+</button></div>'
   +(err?'<div class="everr">'+esc(err)+'</div>':'')
   +'<button class="btn primary" data-a="evsave" style="width:100%;margin-top:12px'+(err?';opacity:.55':'')+'">احفظ الإيفنت</button>'
   +'<button class="btn ghost" data-a="evback" style="width:100%;margin-top:8px">رجوع</button>'
   +'</div></div>');
}

/* ===================================================================
   البروفايل: اسم ولون وشكل، متخزنين على الجهاز، وبيتنقلوا بكود
   =================================================================== */
const PCOL=[{n:'نحاسي',h:'#d8a94a'},{n:'ياقوت',h:'#e0664f'},{n:'زمرد',h:'#4fbf8f'},{n:'سماوي',h:'#5aa8d8'},
            {n:'بنفسجي',h:'#9a7ee0'},{n:'رملي',h:'#c9b48a'},{n:'ليموني',h:'#9be08a'},{n:'وردي',h:'#e08ab0'}];
const PBACK=[{n:'بدون',a:0},{n:'كريت',a:28},{n:'قرار',a:31},{n:'مستري',a:29}];
const PBKEY='crit2.profiles',PMKEY='crit2.me';
let PROFILES=[],ME=0,EDITPF=null;
function profId(){return 'p'+Math.random().toString(36).slice(2,7)+Date.now().toString(36).slice(-3)}
function profNew(n){return {id:profId(),n:n||'',c:PROFILES.length%PCOL.length,m:PROFILES.length%8,b:0}}
function profSave(){
  try{localStorage.setItem(PBKEY,JSON.stringify(PROFILES));
    localStorage.setItem(PMKEY,(PROFILES[ME]&&PROFILES[ME].id)||'')}catch(e){}
}
function profLoad(){
  try{const raw=localStorage.getItem(PBKEY);if(raw)PROFILES=JSON.parse(raw)||[]}catch(e){PROFILES=[]}
  if(!Array.isArray(PROFILES))PROFILES=[];
  PROFILES=PROFILES.filter(p=>p&&typeof p.n==='string').map(p=>({id:p.id||profId(),
    n:String(p.n).slice(0,14),c:Math.abs(+p.c|0)%PCOL.length,m:Math.abs(+p.m|0)%MARKS.length,b:Math.abs(+p.b|0)%PBACK.length}));
  let me=null;try{me=localStorage.getItem(PMKEY)}catch(e){}
  const ix=PROFILES.findIndex(p=>p.id===me);
  if(!PROFILES.length){PROFILES=[profNew('إنت')];ME=0;profSave()}
  else ME=ix>=0?ix:0;
}
function profBy(id){return PROFILES.find(p=>p.id===id)||null}
function profOf(i){return (SET&&SET.seats)?profBy(SET.seats[i]):null}
function pcHex(p){return p?PCOL[Math.abs(p.c|0)%PCOL.length].h:PCOL[0].h}
function markSrc(m){const k=MARKS[Math.abs(m|0)%MARKS.length];return k?k.src:''}
function backSrc(b){const k=PBACK[Math.abs(b|0)%PBACK.length];return k.a?art(k.a):''}
function ensureSeats(){
  SET.seats=SET.seats||[];
  while(SET.seats.length<SET.h){
    const i=SET.seats.length;
    if(i===0&&PROFILES[ME]){SET.seats.push(PROFILES[ME].id);continue}
    const np=profNew('لاعب '+(i+1));PROFILES.push(np);SET.seats.push(np.id);
  }
  if(SET.seats.length>SET.h)SET.seats.length=SET.h;
  profSave();
}
function profCode(p){
  try{
    const s=JSON.stringify({n:p.n,c:p.c,m:p.m,b:p.b});
    const b=btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    return 'CRIT2-'+b;
  }catch(e){return ''}
}
function profDecode(txt){
  const m=String(txt||'').match(/CRIT2-([A-Za-z0-9_\-]+)/);
  if(!m)return null;
  try{
    const s=decodeURIComponent(escape(atob(m[1].replace(/-/g,'+').replace(/_/g,'/'))));
    const o=JSON.parse(s);
    if(!o||typeof o.n!=='string')return null;
    return {id:profId(),n:String(o.n).slice(0,14),c:Math.abs(+o.c|0)%PCOL.length,
      m:Math.abs(+o.m|0)%MARKS.length,b:Math.abs(+o.b|0)%PBACK.length};
  }catch(e){return null}
}
function pfName(p){return (p&&p.n)||'لاعب'}

/* ---------- ورقة تعديل البروفايل ---------- */
function profSheet(p){
  if(!p)return;
  EDITPF=p;
  const cols=PCOL.map((c,i)=>'<button class="swc '+(p.c===i?'on':'')+'" data-a="pfc" data-v="'+i+'" style="--pc:'+c.h+'" aria-label="'+c.n+'"></button>').join('');
  const marks=MARKS.map((m,i)=>'<button class="swm '+(p.m===i?'on':'')+'" data-a="pfm" data-v="'+i+'" aria-label="'+esc(m.n)+'"><img src="'+m.src+'" alt=""></button>').join('');
  const baks=PBACK.map((b,i)=>'<button class="swb '+(p.b===i?'on':'')+'" data-a="pfb" data-v="'+i+'">'
    +(b.a?'<img src="'+art(b.a)+'" alt="">':'<span class="no">✕</span>')+'<span class="bn">'+b.n+'</span></button>').join('');
  ovOpen('<div class="scrim"><div class="sheet pf"><h3>البروفايل</h3>'
   +'<div class="pfprev" style="--pc:'+pcHex(p)+'">'
   +  '<span class="pfav"><img src="'+markSrc(p.m)+'" alt=""></span>'
   +  '<div class="pfi"><b>'+esc(pfName(p))+'</b><small>ده اللي بيشوفوه اللاعبين على الطاولة</small></div>'
   +'</div>'
   +'<div class="secttl">الاسم</div>'
   +'<input class="pfin" data-pfname="1" value="'+esc(p.n)+'" placeholder="اسمك" maxlength="14">'
   +'<div class="secttl">اللون</div><div class="pfcols">'+cols+'</div>'
   +'<div class="secttl">الشكل</div><div class="pfmarks">'+marks+'</div>'
   +'<div class="secttl">لمسة الطاولة</div><div class="pfbaks">'+baks+'</div>'
   +'<div class="tiny muted" style="margin-top:6px">اللمسة بتظهر تحت إيدك في الدور بتاعك.</div>'
   +'<button class="btn ghost" data-a="pcode" style="width:100%;margin-top:12px">كود البروفايل — تنقله لجهاز تاني</button>'
   +'<button class="btn ghost" data-a="pall" style="width:100%;margin-top:8px">كل البروفايلات</button>'
   +'<button class="btn primary" data-a="close" style="width:100%;margin-top:8px">تم</button>'
   +'</div></div>');
}

/* ---------- الكود: تصدير واستيراد ---------- */
function codeSheet(p){
  if(!p)return;
  ovOpen('<div class="scrim"><div class="sheet"><h3>كود البروفايل</h3>'
   +'<div class="tiny muted" style="line-height:1.6">الكود ده فيه اسمك ولونك وشكلك. انسخه وحطه على أي جهاز تاني عشان تاخد نفس البروفايل.</div>'
   +'<div class="secttl" style="margin-top:10px">الكود بتاعك</div>'
   +'<textarea class="pfcode" data-exp readonly rows="3">'+esc(profCode(p))+'</textarea>'
   +'<button class="btn primary" data-a="pcopy" style="width:100%;margin-top:8px">انسخ الكود</button>'
   +'<div class="secttl" style="margin-top:14px">أو حط كود هنا</div>'
   +'<textarea class="pfcode" data-impin rows="3" placeholder="CRIT2-…"></textarea>'
   +'<button class="btn ghost" data-a="pimp" style="width:100%;margin-top:8px">حمّل البروفايل</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">قفل</button>'
   +'</div></div>');
}

/* ---------- كل البروفايلات على الجهاز ---------- */
function allProfsSheet(){
  const rows=PROFILES.map((p,i)=>'<button class="pfrowbtn '+(EDITPF&&p.id===EDITPF.id?'on':'')+'" data-a="pfpick" data-v="'+i+'" style="--pc:'+pcHex(p)+'">'
    +'<span class="pfav sm"><img src="'+markSrc(p.m)+'" alt=""></span>'
    +'<b>'+esc(pfName(p))+'</b>'
    +((PROFILES[ME]&&PROFILES[ME].id===p.id)?'<small>ده بروفايلك</small>':'')
    +'</button>').join('');
  ovOpen('<div class="scrim"><div class="sheet"><h3>البروفايلات</h3>'
   +'<div class="tiny muted" style="line-height:1.6;margin-bottom:8px">كل البروفايلات محفوظة على الجهاز ده. اختار واحد تعدله، أو اعمل واحد جديد.</div>'
   +'<div class="pflist">'+(rows||'')+'</div>'
   +'<button class="btn ghost" data-a="pnew" style="width:100%;margin-top:10px">بروفايل جديد</button>'
   +'<button class="btn ghost" data-a="close" style="width:100%;margin-top:8px">قفل</button>'
   +'</div></div>');
}


/* ===================================================================
   لوبي المرحلة ٣: الطاولة بتعرض QR والعنوان والكراسي.
   دي الحاجة الوحيدة اللي بتتضاف على شاشة البداية — الطاولة نفسها ما اتلمستش.
   =================================================================== */
let LOBBY=null, PREVIEW_LOBBY=false;
/* أونلاين = طريقة لعب، مش نوع لعبة: بتتفتح لوحدها ونوع اللعبة (عادي/إقصاء)
   بيفضل زي ما هو. الوضع المحلي ما بيعرفش حاجة عن الشبكة خالص. */
/* صفحة الطاولة (المبنية للشبكة) بتبدأ أونلاين لوحدها؛ الصفحة المستقرة لأ. */
let ONLINE=!!(typeof window!=='undefined'&&window.CRIT_AUTO_NET);
function lobbyMode(){return ONLINE}
/* وضع العرض: طاولة مشتركة من غير إيد — الشاشة اللي الكل بيبص عليها.
   PREVIEW باب للتجربة بس (?disp=1): بيدخل وضع العرض بحالة تركيبية من غير
   سلك ولا ماتش — للقطات واختبار الشكل. مش بيتفعّل في اللعب العادي. */
let PREVIEW=false;
function displayMode(){ return lobbyMode() || PREVIEW }
function fixtureSnap(){
  const mk=(i,n,o)=>Object.assign({i,n,pf:null,hand:[],ev:0,cl:0,score:0,wins:0,out:0,
    ctl:'human',ai:0,away:0,left:0,st:{b:0,s:0,g:0,d:0,pts:0,my:0,help:0,sn:0}},o||{});
  return {
    P:[
      mk(0,'سارة',{ev:4.33,cl:58,score:62.33,wins:2,st:{b:1,s:1,g:0,d:0,pts:14,my:2,help:1,sn:0},hand:[{id:1,k:'d'},{id:2,h:'freeze'}]}),
      mk(1,'أحمد',{ev:6,cl:41,score:47,wins:1,st:{b:0,s:2,g:1,d:0,pts:9,my:0,help:0,sn:0},hand:[{id:3,k:'s'}]}),
      mk(2,'منة',{ev:1,cl:66,score:67,wins:3,away:1,st:{b:2,s:0,g:0,d:0,pts:6,my:1,help:2,sn:0},hand:[{id:4,h:'pick'},{id:5,k:'b'}]}),
      mk(3,'خالد',{ev:2,cl:52,score:54,wins:1,left:1,st:{b:0,s:0,g:2,d:0,pts:12,my:0,help:1,sn:0},hand:[]})
    ],
    cr:[{id:91,c:'s'},{id:92,c:'g'},{id:93,c:'d'},{id:94,c:'b'},{id:95,c:'s'},{id:96,c:'g'}],
    used:[],my:[{img:26},{img:27}],myUsed:[{img:25}],
    dc:[{id:11,h:'double'},{id:12,h:'risk'},{id:13,h:'pick'}],
    ground:[{id:71,c:'g',fz:null},{id:72,c:'d',fz:null},{id:73,c:'s',fz:2},{id:74,c:'b',fz:null}],
    log:'سارة فتحت كريت دهبي +6',ml:{ev:[],start:Date.now()},
    cur:0,humans:3,mode:'normal',turn:22,round:3,dbl:0,rsk:0,
    ev:{img:23,p:2,t:'أعلى نقط',sub:null,ok:false,vals:{0:'14',1:'6',2:'1',3:'2'},lead:{0:1,1:0,2:0,3:0}},
    hidden:null
  };
}
function maybePreview(){
  try{
    const q=new URLSearchParams(location.search);
    if(!q.get('disp')&&!q.get('setup')) return;
    PREVIEW=true; NAMES=NAMES||{}; ovClose();
    /* ?lobby=N — لوبي بN لاعبين داخلين، للمعاينة واللقطات بس */
    if(q.get('setup')){
      PREVIEW=!!q.get('disp'); NAMES=NAMES||{}; ovClose();
      /* ?setup=1&online=1 أو &offline=1 — تثبيت الطريقة للقطات بس */
      if(q.get('online')){ ONLINE=true; try{window.CritNet&&window.CritNet.connect&&window.CritNet.connect()}catch(e){} }
      if(q.get('offline')){ ONLINE=false; try{window.CritNet&&window.CritNet.shutdown&&window.CritNet.shutdown()}catch(e){} }
      SET.n=4;SET.h=1;SET.mode='normal';SCREEN='setup';
      ensureLobbyCSS(); applyDisplayMode(); setupScreen(); return;
    }
    const lb=q.get('lobby');
    if(lb!=null){
      const n=Math.max(0,Math.min(4,+lb||0));
      const nm=['سارة','أحمد','منة','خالد'];
      const host=(location.host||'127.0.0.1:8080')+'/c';
      LOBBY={players:4,seats:Array.from({length:4},(_,i)=>({seat:i,filled:i<n,name:i<n?nm[i]:null,connected:i<n})),
        join:{url:'http://'+host,host:host,svg:''}};
      PREVIEW_LOBBY=true;
      SET.n=4;SET.h=4;SCREEN='setup';ensureLobbyCSS();applyDisplayMode();setupScreen();
      fetch('/qr.svg?text='+encodeURIComponent('http://'+host)).then(r=>r.text()).then(sv=>{
        if(sv&&sv.slice(0,4)==='<svg'){LOBBY.join.svg=sv;setupScreen()}
      }).catch(()=>{});
      return;
    }
    SCREEN='table'; G=fixtureSnap(); render();
  }catch(e){ console.error('preview',e) }
}
/* ستايل وضع العرض: بيتحط مرة واحدة، ومحدود بـ html[data-mode="display"]
   عشان الصفحة المحلية (وضع المستقرة) ما تتأثرش بيه خالص. */
const DISPLAY_CSS = `
/* ===== طاولة العرض = نسخة المستقرة نفسها، مكبّرة =====
   نفس عناصر ٠٫٩٫١٣ وترتيبها ونسبها: الطوب/الكراسي فوق، صندوق الإيفنت،
   الأرض في المسرح، الكومات والمستري على الحرف. التغيير الوحيد: عمود الإيد
   اتشال (مفيش إيد على الطاولة) وسطر «سلّم الموبايل» اتشال. مفيش أي حركة
   أو أنيميشن هنا — كلها من المستقرة زي ما هي. */
html[data-mode="display"] #app{max-width:none;height:100dvh;margin:0;padding:0}
/* الطاولة عمود واحد: الشريط، الكراسي، الإيفنت، المسرح (بياخد الباقي)، شريط الأزرار.
   .tbl و.side في الطولي display:contents — فبنستخدم أولادهم كعناصر مباشرة. */
html[data-mode="display"] #table{display:flex;flex-direction:column;height:100dvh;max-width:none;
  gap:8px;padding:10px 14px calc(8px + env(safe-area-inset-bottom));box-sizing:border-box}
html[data-mode="display"] .topbar{flex:none}
/* شريط الأزرار: آخر سطر في العمود، مش فوق الكروت */
html[data-mode="display"] .side{display:flex;flex:none;justify-content:flex-start;align-items:center;
  height:34px;background:none;border:0;padding:0;min-height:0;width:auto;gap:8px}
html[data-mode="display"] .side>*:not(.exitrow){display:none}
html[data-mode="display"] .exitrow{gap:8px;opacity:.8}
html[data-mode="display"] .exitrow:hover{opacity:1}
html[data-mode="display"] .exitrow>*{font-size:12.5px}
/* الكراسي: نفس شيبس المستقرة، بس بتاخد عرض الطاولة (مفيش سقف ١٠٤) */
html[data-mode="display"] .scores{display:flex;gap:10px;justify-content:stretch;height:96px;flex:none;overflow:visible}
html[data-mode="display"] .scores .chip{flex:1 1 0;max-width:none;height:96px;padding:7px 14px 6px;
  display:grid;grid-template-columns:minmax(0,1fr) auto;
  grid-template-areas:"nm crate" "pt wins" "tag tag";
  align-content:center;column-gap:10px;row-gap:2px;padding-inline-start:26px}
html[data-mode="display"] .scores .chip .nm{grid-area:nm;font-size:15px;line-height:1.3}
html[data-mode="display"] .scores .chip .crate{grid-area:crate;justify-self:end;font-size:12px;align-self:center}
html[data-mode="display"] .scores .chip .pt{grid-area:pt;font-size:24px;line-height:1.1}
html[data-mode="display"] .scores .chip .pt small{font-size:11px}
html[data-mode="display"] .scores .chip .wins{grid-area:wins;justify-self:end;margin-top:0;align-self:center;align-items:center}
html[data-mode="display"] .scores .chip .wins .cl b{font-size:15px}
html[data-mode="display"] .scores .chip .wins .cl small{font-size:11px}
html[data-mode="display"] .scores .chip .outtag{grid-area:tag;justify-self:stretch;width:auto;
  min-width:0;height:19px;font-weight:800;line-height:17px;display:flex;align-items:center;justify-content:center;
  font-size:11px;padding:0 9px;margin-top:2px;border-radius:20px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-mode="display"] .scores .chip{overflow:hidden}
html[data-mode="display"] .scores .chip .presence{top:11px;inset-inline-start:11px;width:9px;height:9px}
html[data-mode="display"] .eventbox{padding:9px 14px;width:fit-content;max-width:100%;
  align-self:center;margin-inline:auto;box-sizing:border-box}
html[data-mode="display"] .eventbox .ttl{font-size:14px}
html[data-mode="display"] .eventbox .txt{font-size:12px}
/* المسرح: بياخد كل الطول الباقي، والكومات على الحرف زي المستقرة */
html[data-mode="display"] .stage{flex:1 1 auto;min-height:0;overflow:hidden}
html[data-mode="display"] .piles{width:clamp(96px,12vw,150px)}
/* كومات الطاولة بتكبر مع الطاولة — نفس كروت المستقرة بس مقاس أكبر */
html[data-mode="display"]{--coll-w:clamp(46px,4.6vw,64px)}
html[data-mode="display"] .rcards{gap:8px}
/* كومات الديك والمستري بنفس شكل المستقرة، مكبّرة مع الطاولة */
html[data-mode="display"] .dstack{width:44px}
html[data-mode="display"] .dstack i{border-radius:4px}
html[data-mode="display"] .decks{gap:14px}
html[data-mode="display"] .deck{gap:9px}
html[data-mode="display"] .deck .lb b{font-size:15px}
html[data-mode="display"] .deck .lb span{font-size:11.5px}
html[data-mode="display"] .mlb{font-size:13px}
html[data-mode="display"] .mprice .mpk{font-size:12px;padding:3px 9px}
html[data-mode="display"] .mstack{width:clamp(60px,8.5vw,96px)}
/* الكروت الطايرة ما تعديش فوق شريط الكراسي */
html[data-mode="display"] #cardlayer{z-index:2}
html[data-mode="display"] .topbar{position:relative;z-index:9}
html[data-mode="display"] .scores{position:relative;z-index:9}
html[data-mode="display"] .eventbox{position:relative;z-index:9}
/* ===== كل حاجة بتتقاس على طول الشاشة — مفيش قص على ٥٧٧ بكسل ===== */
@media (max-height:780px){
  html[data-mode="display"] #setup .shead .wm{height:clamp(84px,18.5vh,170px)}
}

@media (max-height:700px){
  html[data-mode="display"] #setup{padding:2px 12px 6px;gap:2px}
  html[data-mode="display"] #setup .shead .wm{height:clamp(40px,10vh,84px)}
  html[data-mode="display"] #setup .versub{font-size:11px}
  html[data-mode="display"] .dband{padding:4px 12px 4px 8px;gap:12px}
  html[data-mode="display"] .dqr{width:clamp(56px,13vh,96px);height:clamp(56px,13vh,96px);padding:4px}
  html[data-mode="display"] .durl{font-size:clamp(15px,2.4vh,20px)}
  html[data-mode="display"] .djoin{font-size:11px;margin-top:2px}
  html[data-mode="display"] .dseats{height:clamp(70px,11vh,104px);gap:8px}
  html[data-mode="display"] .dseat{padding:6px 4px;gap:3px}
  html[data-mode="display"] .dseat .ddot{width:16px;height:16px}
  html[data-mode="display"] .dseat b{font-size:clamp(13px,2vh,17px)}
  html[data-mode="display"] .dseat .dnum,html[data-mode="display"] .dseat .dst{font-size:10.5px}
  html[data-mode="display"] .dhint{font-size:13px;padding:4px 14px}
  html[data-mode="display"] #setup .sgrid{gap:10px}
  html[data-mode="display"] #setup .secttl{font-size:11px}
  html[data-mode="display"] #setup .pick button{padding:7px 4px;font-size:14px}
  html[data-mode="display"] #setup .sactions .btn{padding:8px 6px;font-size:14px}
}
/* شاشة ضيقة (موبايل طولي): كل حاجة تصغر أكتر */
@media (max-width:620px){
  html[data-mode="display"] #setup{padding:4px 8px 8px;gap:4px}
  html[data-mode="display"] #setup .shead .wm{height:clamp(44px,10vh,84px)}
  html[data-mode="display"] #setup .versub{font-size:10.5px}
  html[data-mode="display"] .dband{padding:6px 8px;gap:6px}
  html[data-mode="display"] .dqr{width:clamp(56px,9vh,96px);height:clamp(56px,9vh,96px);padding:3px}
  html[data-mode="display"] .durl{font-size:clamp(13px,1.8vh,17px)}
  html[data-mode="display"] .djoin{font-size:10px;margin-top:1px}
  html[data-mode="display"] .dseat{min-height:clamp(58px,9vh,92px);padding:4px 3px;gap:2px}
  html[data-mode="display"] .dseat .ddot{width:13px;height:13px}
  html[data-mode="display"] .dseat b{font-size:clamp(12px,1.6vh,15px)}
  html[data-mode="display"] .dseat .dnum,html[data-mode="display"] .dseat .dst{font-size:9.5px}
  html[data-mode="display"] .dhint{font-size:12px;padding:4px 10px}
  html[data-mode="display"] #setup .secttl{font-size:10.5px}
  html[data-mode="display"] #setup .pick button{padding:6px 3px;font-size:12.5px}
  html[data-mode="display"] #setup .sactions{flex-wrap:nowrap}
  html[data-mode="display"] #setup .sactions .btn{padding:7px 3px;font-size:12px;flex:1 1 0}
  html[data-mode="display"] #setup .sactions .btn.primary{flex:1.4 1 0}
}
/* الشاشة المحلية: نفس المقياس، من غير بانر ولا كراسي */
html[data-mode="display"] #setup > .sblock{order:4;flex:none;width:100%;
  max-width:calc(760px * var(--s));margin-inline:auto}
html[data-mode="display"] #setup > .sblock .secttl{font-size:calc(13px * var(--s));margin:0 0 calc(5px * var(--s))}
html[data-mode="display"] #setup > .sblock .pick button{padding:calc(12px * var(--s)) calc(8px * var(--s));font-size:calc(16px * var(--s))}
html[data-mode="display"] #setup > .sblock .hint{font-size:calc(12.5px * var(--s));margin-top:calc(4px * var(--s))}
html[data-mode="display"] #setup .names{gap:calc(8px * var(--s))}
html[data-mode="display"] #setup .names .pav{width:calc(44px * var(--s));height:calc(44px * var(--s))}
html[data-mode="display"] #setup .names input{height:calc(50px * var(--s));font-size:calc(16px * var(--s));border-radius:calc(12px * var(--s))}
/* طولي: الكراسي ٢×٢ والبلوكات تحت بعض */
@media (max-aspect-ratio: 1/1){
  html[data-mode="display"] .dband{flex-direction:column;align-self:stretch;gap:8px;padding:10px 12px}
  html[data-mode="display"] .dqr{width:clamp(84px,14vh,150px);height:clamp(84px,14vh,150px)}
  html[data-mode="display"] .durl{font-size:clamp(15px,2.2vh,22px);text-align:center;width:100%}
  html[data-mode="display"] .djoin{text-align:center}
  html[data-mode="display"] .dseats{flex-wrap:wrap;height:auto;gap:8px}
  html[data-mode="display"] .dseat{flex:1 1 calc(50% - 4px);min-height:clamp(76px,12vh,120px)}
  html[data-mode="display"] #setup .sgrid{flex-direction:column;gap:8px;max-width:100%}
  html[data-mode="display"] #setup .sactions{flex-wrap:wrap;gap:8px}
  html[data-mode="display"] #setup .sactions .btn{flex:1 1 46%}
  html[data-mode="display"] #setup .sactions .btn.primary{flex:1 1 100%}
}
html{--s:1}
/* ===== لوبي الطاولة =====
   كل المقاسات مضروبة في --s، و--s بيتحسب من طول الشاشة (وعرضها لو ضيقة)
   في fitSetupScale(). كده الشاشة بتتظبط كوحدة واحدة ومفيش قص على أي طول. */
html[data-mode="display"] #setup{display:flex;flex-direction:column;height:100dvh;
  padding:calc(6px * var(--s)) calc(16px * var(--s)) calc(16px * var(--s));
  gap:calc(4px * var(--s));box-sizing:border-box;overflow:hidden;max-width:none;justify-content:center}
html[data-mode="display"] #setup .fan{display:none}
html[data-mode="display"] #setup .shead{display:flex;align-items:center;justify-content:center;gap:16px;flex:none;order:0}
html[data-mode="display"] #setup .shead .wm{width:auto;height:calc(168px * var(--s));max-width:44vw;object-fit:contain}
html[data-mode="display"] #setup .versub{font-size:calc(13px * var(--s));margin:0;opacity:.85}
html[data-mode="display"] .dband{display:flex;align-items:center;gap:calc(18px * var(--s));background:var(--panel-bg);
  border:1px solid var(--panel-stroke);border-radius:14px;padding:calc(6px * var(--s)) calc(16px * var(--s)) calc(6px * var(--s)) calc(10px * var(--s));
  flex:none;align-self:center;max-width:100%;order:1}
html[data-mode="display"] .dqr{width:calc(164px * var(--s));height:calc(164px * var(--s));flex:none;
  background:#fff;border-radius:12px;padding:calc(7px * var(--s))}
html[data-mode="display"] .dqr svg{display:block;width:100%;height:100%}
html[data-mode="display"] .durl{font-size:calc(26px * var(--s));font-weight:800;direction:ltr;text-align:left;letter-spacing:.3px;color:var(--ink)}
html[data-mode="display"] .djoin{font-size:calc(13px * var(--s));opacity:.8;margin-top:calc(5px * var(--s));color:var(--ink)}
html[data-mode="display"] .dseats{display:flex;gap:calc(12px * var(--s));flex:0 0 auto;height:calc(192px * var(--s));order:2}
html[data-mode="display"] .dseat{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:calc(6px * var(--s));background:var(--panel-bg);border:1px solid var(--panel-stroke);border-radius:16px;padding:calc(10px * var(--s)) calc(8px * var(--s))}
html[data-mode="display"] .dseat .dnum{font-size:calc(12.5px * var(--s));font-weight:700;color:var(--ink);opacity:.55;letter-spacing:.3px}
html[data-mode="display"] .dseat .ddot{width:calc(22px * var(--s));height:calc(22px * var(--s));border-radius:50%;
  background:rgba(255,255,255,.10);box-shadow:inset 0 0 0 2px rgba(255,255,255,.12);margin-top:calc(2px * var(--s))}
html[data-mode="display"] .dseat.on .ddot{background:#59d68b;box-shadow:0 0 16px rgba(89,214,139,.45)}
html[data-mode="display"] .dseat.off .ddot{background:#ffb3a6;box-shadow:0 0 16px rgba(255,179,166,.35)}
html[data-mode="display"] .dseat b{font-size:calc(24px * var(--s));font-weight:800;color:var(--ink);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
html[data-mode="display"] .dseat:not(.on) b{opacity:.45;font-weight:600}
html[data-mode="display"] .dseat .dst{font-size:calc(12px * var(--s));font-weight:700;color:var(--ink);opacity:.6}
html[data-mode="display"] .dseat.on .dst{color:#7bf0a8;opacity:1}
html[data-mode="display"] .dseat.off .dst{color:#ffb3a6;opacity:1}
html[data-mode="display"] .dseat.stale{cursor:pointer;border-style:dashed}
html[data-mode="display"] .dseat.stale:active{transform:scale(.985)}
html[data-mode="display"] .dseat.stale .dst{text-decoration:underline;text-underline-offset:2px}
html[data-mode="display"] .dhint{flex:none;align-self:center;font-size:calc(17px * var(--s));font-weight:800;color:#fff;
  background:rgba(11,20,28,.82);border:1px solid rgba(255,255,255,.14);border-radius:999px;
  padding:calc(7px * var(--s)) calc(20px * var(--s));box-shadow:0 4px 14px rgba(0,0,0,.25);order:3}
html[data-mode="display"] .dhint.wait{background:rgba(232,196,137,.92);color:#20160a;border-color:rgba(0,0,0,.15)}
html[data-mode="display"] #setup .sgrid{order:4;display:flex;gap:calc(18px * var(--s));flex:none;align-items:stretch;
  max-width:calc(760px * var(--s));margin-inline:auto;width:100%}
html[data-mode="display"] #setup .sgrid .sblock{flex:1 1 0;min-width:0}
html[data-mode="display"] #setup .sgrid .hint{display:none}
html[data-mode="display"] #setup .sgrid .secttl{font-size:calc(13px * var(--s))}
html[data-mode="display"] #setup .sgrid .pick button{padding:calc(12px * var(--s)) calc(8px * var(--s));font-size:calc(16px * var(--s))}
html[data-mode="display"] #setup .sactions{order:5;display:flex;gap:calc(10px * var(--s));flex:none;
  max-width:calc(760px * var(--s));margin-inline:auto;width:100%}
html[data-mode="display"] #setup .sactions .btn{flex:1 1 0;padding:calc(13px * var(--s)) calc(8px * var(--s));font-size:calc(16px * var(--s))}
/* طولي: الكراسي ٢×٢ والبلوكات تحت بعض */
@media (max-aspect-ratio: 1/1){
  html[data-mode="display"] .dband{flex-direction:column;align-self:stretch;gap:calc(8px * var(--s))}
  html[data-mode="display"] .durl{text-align:center;width:100%}
  html[data-mode="display"] .djoin{text-align:center}
  html[data-mode="display"] .dseats{flex-wrap:wrap;height:auto}
  html[data-mode="display"] .dseat{flex:1 1 calc(50% - 4px);height:calc(96px * var(--s))}
  html[data-mode="display"] #setup .sgrid{flex-direction:column;gap:calc(8px * var(--s));max-width:100%}
  html[data-mode="display"] #setup .sactions{flex-wrap:wrap;gap:calc(8px * var(--s))}
  html[data-mode="display"] #setup .sactions .btn{flex:1 1 46%}
  html[data-mode="display"] #setup .sactions .btn.primary{flex:1 1 100%}
}
/* حالة الكرسي: نقطة حضور + تاج «بعيد» / «ساب اللعبة» جوه شيبس المستقرة */
.chip{position:relative}
.presence{position:absolute;top:8px;inset-inline-start:9px;width:8px;height:8px;border-radius:50%;
  background:#59d68b;box-shadow:0 0 0 3px rgba(89,214,139,.16)}
.presence.away{background:var(--accent);box-shadow:0 0 0 3px rgba(232,196,137,.18)}
.presence.gone{background:#ff9c8c;box-shadow:0 0 0 3px rgba(255,156,140,.18)}
.outtag.away{background:rgba(240,205,144,.24);color:#f7d9a4;border:1px solid rgba(240,205,144,.5);font-weight:800}
.outtag.gone{background:rgba(255,156,140,.22);color:#ffb9ac;border:1px solid rgba(255,156,140,.48);font-weight:800}
`;
let dispCssDone=false;
function ensureDisplayCss(){
  if(dispCssDone) return;
  dispCssDone=true;
  try{
    const st=document.createElement('style');
    st.id='display-mode-css';
    st.textContent=DISPLAY_CSS;
    document.head.appendChild(st);
  }catch(e){}
}
const LOBBYCSS=`
/* البانل غامق بنفس لغة بانلات اللعبة: يبان في أي ثيم (جوخ غامق أو رمل فاتح) */
.lobbycard{background:var(--panel-bg);border:1px solid var(--panel-stroke);border-radius:16px;padding:12px 14px;
  box-shadow:var(--panel-shadow);display:flex;flex-direction:column;gap:10px}
.lobbyblk .lobby{display:flex;gap:14px;align-items:center}
.lobbyqr{flex:none;width:168px;height:168px;background:#fff;border-radius:12px;padding:7px;box-shadow:var(--shadow)}
.lobbyqr svg{display:block;width:100%;height:100%}
.lobbyinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}
.lobbyurl{font-size:24px;font-weight:800;letter-spacing:.2px;direction:ltr;text-align:left;
  color:var(--ink);word-break:break-all;line-height:1.2}
.lobbyjoin{font-size:13px;color:var(--ink);opacity:.78;line-height:1.6}
.seatlist{display:flex;flex-direction:column;gap:6px}
.seatrow{display:flex;align-items:center;gap:9px;background:rgba(255,255,255,.07);border:1px solid var(--hair);
  border-radius:12px;padding:9px 11px;font-size:14px;color:var(--ink)}
.seatrow .sn{width:24px;height:24px;border-radius:50%;background:rgba(255,255,255,.10);border:1px solid var(--panel-stroke);
  display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex:none}
.seatrow .snm{flex:1;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.seatrow .sst{font-size:12px;opacity:.72;flex:none}
.seatrow .sst.on{color:#7bf0a8;font-weight:700;opacity:1}
.seatrow .sst.off{color:#ffb3a6;font-weight:700;opacity:1}
.seatrow.waiting{border-style:dashed;opacity:.7}
.lobbyhint{font-size:12.5px;color:var(--ink);opacity:.8;text-align:center}
`;
function ensureLobbyCSS(){
  if(document.getElementById('lobbycss'))return;
  const st=document.createElement('style');st.id='lobbycss';st.textContent=LOBBYCSS;
  document.head.appendChild(st);
}
function lobbyAllIn(){
  const seats=(LOBBY&&LOBBY.seats)||[];
  return seats.length>0&&seats.every(s=>s.filled&&s.connected);
}
/* لوبي الطاولة: شريط رفيع للعنوان والكود فوق، والكراسي نقط كبيرة
   وسط الشاشة — كل الكراسي ظاهرة مرة واحدة، ومفيش حاجة فوق حاجة. */
function lobbyHTMLDisplay(){
  const L=LOBBY||{};
  const seats=L.seats||[];
  const join=L.join||{};
  const svg=(join.svg&&String(join.svg).slice(0,4)==='<svg')?join.svg:'';
  const need=seats.filter(s=>s.filled&&s.connected).length;
  return '<div class="dband"><div class="dqr">'+svg+'</div>'
    +'<div class="dinfo"><div class="durl">'+esc(join.host||join.url||'')+'</div>'
    +'<div class="djoin">افتح العنوان ده في متصفح الموبايل، أو صوّر الكود بكاميرا الموبايل.</div></div></div>'
    +'<div class="dseats">'+seats.map(s=>{
        const stale=!!(s.filled&&!s.connected);
        return '<div class="dseat'+(s.filled?' on':'')+(stale?' off':'')+(stale?' stale':'')+'"'
          +(stale?' data-a="clearseat" data-v="'+s.seat+'" role="button"':'')+'>'
        +'<span class="dnum">كرسي '+(s.seat+1)+'</span>'
        +'<i class="ddot"></i><b>'+(s.filled?esc(s.name||'لاعب'):'فاضي')+'</b>'
        +'<span class="dst">'+(s.filled?(s.connected?'متصل':(stale?'مقطوع · دوس تشيله':'مقطوع')):'مستني')+'</span>'
      +'</div>'}).join('')+'</div>'
    +'<div class="dhint'+(need?'':' wait')+'">'+(need
        ?('داخل: '+need+' من '+seats.length+' — لو بدأت دلوقتي الباقي بيكمّل كمبيوتر.')
        :'مستني أول موبايل يدخل.')+'</div>';
}
function lobbyHTML(){
  if(typeof displayMode==='function'&&displayMode()) return lobbyHTMLDisplay();
  const L=LOBBY||{};
  const seats=L.seats||[];
  const join=L.join||{};
  const svg=(join.svg&&String(join.svg).slice(0,4)==='<svg')?join.svg:'';
  const rows=seats.map(s=>{
    const stale=!!(s.filled&&!s.connected);
    return '<div class="seatrow'+(s.filled?'':' waiting')+'"'
      +(stale?' data-a="clearseat" data-v="'+s.seat+'" role="button"':'')+'>'
      +'<span class="sn">'+(s.seat+1)+'</span>'
      +'<span class="snm">'+(s.name?esc(s.name):'مستني لاعب')+'</span>'
      +'<span class="sst '+(s.filled?(s.connected?'on':'off'):'')+'">'
      +(s.filled?(s.connected?'متصل':(stale?'مقطوع · دوس تشيله':'مقطوع')):'فاضي')+'</span></div>'}).join('');
  const need=seats.filter(s=>s.filled&&s.connected).length;
  return '<div class="sblock lobbyblk"><div class="secttl">الموبايلات</div>'
    +'<div class="lobbycard"><div class="lobby"><div class="lobbyqr">'+svg+'</div>'
    +'<div class="lobbyinfo"><div class="lobbyurl">'+esc(join.host||join.url||'')+'</div>'
    +'<div class="lobbyjoin">صوّر الكود بكاميرا الموبايل، أو اكتب العنوان ده في المتصفح. كل واحد بيدخل باسمه وبيمسك كرسي.</div>'
    +'</div></div>'
    +'<div class="seatlist">'+rows+'</div>'
    +'<div class="lobbyhint">'+(need>=seats.length&&seats.length?'كل الكراسي قعدت — ابدأ.':'مستني '+(seats.length-need)+' موبايل.')+'</div>'
  +'</div></div>';
}

/* ---------- شاشة البداية ---------- */
const VER='0.9.13';
let SET={n:4,h:1,mode:'normal',names:{}};
function setupScreen(){
  /* شاشة البداية بتتظبط بنفس المقياس في الحالتين: على الجهاز وأونلاين */
  applyDisplayMode(true);
  clearCards();secCache={};__sig='';
  SCREEN='setup';if(G)G.cur=-1;sel=null;waiting=null;ovClose();
  ensureSeats();
  /* على السلك: كل كرسي موبايل، فمفيش «كام واحد بيلعب؟» ولا أسماء من الطاولة */
  if(lobbyMode()){SET.h=SET.n;ensureLobbyCSS();
    if(!LOBBY||LOBBY.players!==SET.n){try{window.CritNet.setPlayers(SET.n)}catch(e){}}}
  APP.innerHTML='<div id="setup">'
   +'<div class="shead"><img class="wm wmw-setup" src="'+LOGO+'" alt="كريت">'
   +'<div class="versub">لعبة كروت · من ٣ لـ ٦ لاعبين · v'+VER+'</div></div>'
   +'<div class="fan">'+card(8,'','style="width:50px"')+card(4,'','style="width:50px"')+card(12,'','style="width:50px"')+'</div>'
   +'<div class="sgrid">'
     +'<div class="sblock"><div class="secttl">كام لاعب؟</div><div class="pick">'
       +[3,4,5,6].map(n=>'<button data-a="n" data-v="'+n+'" class="'+(SET.n===n?'on':'')+'">'+n+'</button>').join('')+'</div></div>'
     +'<div class="sblock"><div class="secttl">نوع اللعبة</div><div class="pick wide">'
       +[['normal','عادي'],['elim','إقصاء']].map(([k,l])=>'<button data-a="mode" data-v="'+k+'" class="'+(SET.mode===k?'on':'')+'">'+l+'</button>').join('')+'</div>'
       +'<div class="hint">'+(SET.mode==='elim'
          ?'آخر واحد في كل مجموعة بيخرج.'
          :'محدش بيخرج، زي الأساسية.')+'</div></div>'
     +'<div class="sblock"><div class="secttl">طريقة اللعب</div><div class="pick wide">'
       +[['local','على الجهاز'],['online','أونلاين']].map(([k,l])=>
          '<button data-a="way" data-v="'+k+'" class="'+((ONLINE?'online':'local')===k?'on':'')+'">'+l+'</button>').join('')
       +'</div><div class="hint">'+(ONLINE
          ?'كل واحد بيلعب من موبايله — محتاج نت.'
          :'الموبايل بيلف بين اللاعبين — مش محتاج نت.')+'</div></div>'
   +'</div>'
   +(lobbyMode()
      ? lobbyHTML()
      : '<div class="sblock"><div class="secttl">كام واحد بيلعب؟</div><div class="pick">'
        +[1,2,3,4,5,6].slice(0,SET.n).map(h=>'<button data-a="h" data-v="'+h+'" class="'+(SET.h===h?'on':'')+'">'+h+'</button>').join('')
        +'</div><div class="hint">'+(SET.h===1?'إنت لوحدك ضد الكمبيوتر.':'الباقي كمبيوتر، والموبايل بيلف بين اللاعبين.')+'</div></div>'
        +'<div class="sblock namesblk"><div class="secttl">اللاعبين</div>'
        +'<div class="names">'+Array.from({length:SET.h},(_,i)=>{const pf=profOf(i);
            return '<div class="ptile" style="--pc:'+pcHex(pf)+'">'
              +'<button class="pav" data-a="pedit" data-i="'+i+'" aria-label="شكل اللاعب">'
              +(pf?'<img src="'+markSrc(pf.m)+'" alt="">':'')+'</button>'
              +'<input data-name="'+i+'" value="'+esc(pf?pf.n:'')+'" placeholder="اسم اللاعب '+(i+1)+'" maxlength="14">'
              +'</div>'}).join('')+'</div></div>')
   +'<div class="sactions">'
   +'<button class="btn primary" data-a="start"'+((lobbyMode()&&!((LOBBY&&LOBBY.seats)||[]).some(s=>s.filled&&s.connected))?' disabled':'')+'>ابدأ اللعبة</button>'
   +'<button class="btn ghost" data-a="rules">القواعد</button>'
   +'<button class="btn ghost" data-a="settings">الإعدادات</button>'
   +'</div>'
  +'</div>';
  seenCards=new Set();prevNums={};
  /* بعد ما الشاشة تترسم: نظبط المقياس على المقاس الحقيقي */
  requestAnimationFrame(()=>fitSetupScale());
}

/* ---------- التوجيه ---------- */
document.addEventListener('input',e=>{
  const inp=e.target.closest('[data-name]');
  if(inp){const pf=profOf(+inp.dataset.name);if(pf){pf.n=inp.value.slice(0,14);profSave()}return}
  const en=e.target.closest('[data-evname]');
  if(en&&EVD){EVD.name=en.value.slice(0,20);
    const im=document.querySelector('.evprev');if(im)im.src=eventArtSVG(evFromDraft(EVD)?evArtSpec(evFromDraft(EVD)):EVD);
    const eb=document.querySelector('.everr');if(eb)eb.textContent=evError(EVD);
    const sb=document.querySelector('[data-a="evsave"]');if(sb)sb.style.opacity=evError(EVD)?'.55':'1';
    return}
  const pn=e.target.closest('[data-pfname]');
  if(pn&&EDITPF){EDITPF.n=pn.value.slice(0,14);profSave();
    const bb=document.querySelector('.pfprev .pfi b');if(bb)bb.textContent=pfName(EDITPF);return}
  if(e.target.matches('[data-a="vol"]')){
    VOL=+e.target.value/100;applySnd();save();const vn=document.querySelector('.vn');if(vn)vn.textContent=Math.round(VOL*100);
    snd('btn');
  }
});
function appClick(e){
  if(performance.now()<suppressClick)return;
  const el=e.target.closest('[data-a]');if(!el)return;
  try{SFX.unlock();SFX.play('btn')}catch(_){}
  const a=el.dataset.a;
  if(a==='pedit'){profSheet(profOf(+el.dataset.i));return}
  if(a==='n'){SET.n=+el.dataset.v;if(SET.h>SET.n)SET.h=SET.n;
    if(lobbyMode()){SET.h=SET.n;try{window.CritNet.setPlayers(SET.n)}catch(e){}}
    setupScreen();return}
  if(a==='h'){SET.h=+el.dataset.v;setupScreen();return}
  if(a==='mode'){SET.mode=el.dataset.v;setupScreen();return}
  if(a==='way'){
    const on=el.dataset.v==='online';
    if(on===ONLINE){setupScreen();return}
    ONLINE=on;
    try{
      if(ONLINE&&window.CritNet&&window.CritNet.connect) window.CritNet.connect();
      if(!ONLINE&&window.CritNet&&window.CritNet.shutdown) window.CritNet.shutdown();
    }catch(e){}
    if(ONLINE){
      /* لو النسخة دي مش متظبط فيها عنوان سيرفر، نقولها بدل ما يفضل مستني */
      setTimeout(()=>{
        try{
          if(ONLINE&&window.CritNet&&window.CritNet.stats().noServer){
            note='أونلاين مش متظبط في النسخة دي — محتاج عنوان السيرفر.';
            noteBad=true; setupScreen();
          }
        }catch(e){}
      },700);
    }else{ note=''; noteBad=false }
    setupScreen();return;
  }
  if(a==='start'){startGame();return}
  if(a==='clearseat'){try{window.CritNet&&window.CritNet.clearSeat&&window.CritNet.clearSeat(+el.dataset.v)}catch(_){};return}
  if(a==='rules'){rulesSheet();return}
  if(a==='settings'){settingsSheet();return}
  if(a==='newgame'){newGameSheet();return}
  if(a==='exit'){exitSheet();return}
  if(a==='handoff'){revealHand();return}
  if(a==='stack'){STACK=(STACK===el.dataset.k?'':el.dataset.k);snd('flip');render();return}
  if(a==='card'){tapCard(+el.dataset.id);return}
  if(a==='crate'){tapCrate(G.ground[+el.dataset.i]);return}
  if(a==='mpile'){const p=me();if(!p)return;const pay=payFor(p);
    submit('buy');return}
  if(a==='mpk'){submit('buy',el.dataset.k);return}
  if(a==='peek'){peekSheet();return}
  if(a==='pass'){submit('pass');return}
}
APP.addEventListener('click',appClick);
layer.addEventListener('click',appClick);
OV.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]');if(!a)return;
  try{SFX.unlock();SFX.play('btn')}catch(_){}
  const v=a.dataset.a;
  if(v==='close'){ovClose();if(SCREEN==='setup')setupScreen();return}
  if(v==='peekclose'){ovClose();__sig='';render();return}
  if(v==='ngyes'){newGameNow();return}
  if(v==='exitgo'){exitToStart();return}
  if(v==='pfc'&&EDITPF){EDITPF.c=+a.dataset.v;profSave();profSheet(EDITPF);return}
  if(v==='pfm'&&EDITPF){EDITPF.m=+a.dataset.v;profSave();profSheet(EDITPF);return}
  if(v==='pfb'&&EDITPF){EDITPF.b=+a.dataset.v;profSave();profSheet(EDITPF);return}
  if(v==='pcode'&&EDITPF){codeSheet(EDITPF);return}
  if(v==='pall'){allProfsSheet();return}
  if(v==='pfpick'){const pp=PROFILES[+a.dataset.v];if(pp){EDITPF=pp;profSheet(pp)}return}
  if(v==='pnew'){const np=profNew('لاعب');PROFILES.push(np);profSave();EDITPF=np;profSheet(np);return}
  if(v==='pcopy'){const t=document.querySelector('[data-exp]');if(t){t.focus();t.select();
      try{document.execCommand('copy')}catch(e){}
      try{if(navigator.clipboard)navigator.clipboard.writeText(t.value)}catch(e){}}
    const bb=document.querySelector('[data-a="pcopy"]');if(bb)bb.textContent='اتنسخ ✓';return}
  if(v==='pimp'){const t=document.querySelector('[data-impin]');const np=t?profDecode(t.value):null;
    if(!np){if(t){t.classList.add('bad');t.placeholder='الكود مش مفهوم — جرّب تاني'}return}
    PROFILES.push(np);profSave();EDITPF=np;profSheet(np);return}
  if(v==='myprof'){profSheet(PROFILES[ME]);return}
  if(v==='evlist'){evListSheet();return}
  if(v==='evnew'){EVD=evDraftFresh();evBuilderSheet();return}
  if(v==='evback'){evListSheet();return}
  if(v==='evmode'&&EVD){EVD.mode=a.dataset.v;evBuilderSheet();return}
  if(v==='evcnt'&&EVD){EVD.counter=a.dataset.v;evBuilderSheet();return}
  if(v==='evpts'&&EVD){EVD.pts=Math.min(10,Math.max(1,EVD.pts+(+a.dataset.d)));evBuilderSheet();return}
  if(v==='evcond'&&EVD){const c=a.dataset.v,d=+a.dataset.d;
    let row=EVD.conds.find(z=>z.c===c);if(!row){row={c:c,n:0};EVD.conds.push(row)}
    row.n=Math.min(6,Math.max(0,row.n+d));evBuilderSheet();return}
  if(v==='evsave'&&EVD){
    const er=evError(EVD);
    if(er){evBuilderSheet();return}
    const i=CUST.findIndex(z=>z.id===EVD.id);
    if(i>=0)CUST[i]=EVD;else CUST.push(EVD);
    saveCust();loadCust();EVD=null;evListSheet();return}
  if(v==='evdel'){const i=+a.dataset.v;if(CUST[i]){CUST.splice(i,1);saveCust();loadCust()}evListSheet();return}
  if(v==='rules2'){rulesSheet();return}
  if(v==='mute'){mute^=1;applySnd();save();settingsSheet();return}
  if(v==='vib'){VIB^=1;save();settingsSheet();if(VIB)buzz('event');return}
  if(v==='bloom'){BLOOM^=1;setFX();save();settingsSheet();return}
  if(v==='grade'){GRADE^=1;setFX();save();settingsSheet();return}
  if(v==='theme'){setTheme(a.dataset.v);settingsSheet();return}
  if(v==='xbg'){setXBG(+a.dataset.v);settingsSheet();return}
});

/* ---------- المستري بأي مفتاح؟ ---------- */
async function choosePrice(pay){
  const i=await show('المستري بأنهي مفتاح؟',
    pay.map(c=>({l:COL[c].need+' '+COL[c].n+' — '+(COL[c].pick>1?'اختار من '+COL[c].pick+' كروت':'كارت واحد')}))
    .concat([{l:'إلغاء',ghost:true}]));
  return pay[i]||null;
}

/* ---------- الاختيار كله باللمس على الحاجة نفسها ---------- */
function nokey(c){
  const el=document.querySelector('#cardlayer [data-key="g'+c.id+'"]');
  if(el){el.classList.add('nokey');setTimeout(()=>el.classList.remove('nokey'),430)}
}
function tapCrate(c){
  if(!(G.cur==VIEW&&waiting)||!c)return;
  if(c.fz!=null&&c.fz!=VIEW){nokey(c);return}
  const p=me(),k=p.hand.find(k=>k.k==c.c);
  if(!k){nokey(c);return}
  sel=null;snd('flip');submit('open',c);
}
function tapCard(id){
  if(!(G.cur==VIEW&&waiting))return;
  const p=me(),c=p&&p.hand.find(x=>x.id===id);
  if(!c)return;
  if(!c.h){ /* مفتاح: اختيار يرفعه وينوّر الكريت اللي بيفتحه، ودوسة تانية تقفل الكومة */
    if(sel===id&&STACK){STACK='';sel=null;snd('flip');render();return}
    sel=(sel===id?null:id);snd('flip');syncCards();return;
  }
  sel=null;snd('flip');submit('play',c);
}

/* الدوسة بترجع للمحرك كحركة؛ المحرك هو اللي ينفّذها، وهو اللي يقرر يفتح الإيد تاني */
function submit(kind,arg){
  if(!waiting)return;
  const w=waiting;waiting=null;
  render();
  w({kind,arg});
}

/* ---------- ثيم وخلفية ---------- */
let THEME='felt',XBG=1;
function setTheme(t){THEME=t;if(t==='felt')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);save()}
function setXBG(n){XBG=n;if(n>1)document.documentElement.setAttribute('data-xbg',String(n));else document.documentElement.removeAttribute('data-xbg');save()}
function save(){try{localStorage.setItem('crit2.bloom',BLOOM?'1':'0');localStorage.setItem('crit2.grade',GRADE?'1':'0');localStorage.setItem('crit2.theme',THEME);localStorage.setItem('crit2.xbg',String(XBG));localStorage.setItem('crit2.mute',mute?'1':'0');localStorage.setItem('crit2.vol',String(VOL));localStorage.setItem('crit2.vib',VIB?'1':'0')}catch(e){}}

/* لو البداية فشلت: نقولها على الشاشة بدل ما الدوسة تبقى من غير أثر */
function startFailed(msg){
  try{
    SCREEN='setup';
    ovOpen('<div class="gate"><img class="wm wmw-gate" src="'+LOGO+'" alt="كريت">'
      +'<div class="who">اللعبة ما بدأتش</div>'
      +'<div class="hint" style="max-width:520px;font-size:15px;line-height:1.7">'+esc(String(msg))+'</div>'
      +'<button class="btn primary" data-go style="padding:12px 26px;font-size:15px">رجّعني للوبي</button></div>');
    OV.onclick=()=>{ ovClose(); OV.onclick=null; try{ setupScreen() }catch(e){} };
  }catch(e){}
}
function startGame(){
  /* على الطاولة: اللي دخل بس هو البشري، والباقي بيكمّله الكمبيوتر */
  if(lobbyMode()){
    const seats=(LOBBY&&LOBBY.seats)||[];
    const humans=seats.filter(s=>s.filled&&s.connected).length;
    if(humans>0) SET.h=Math.min(humans,SET.n);
  }
  const names={};
  for(let i=0;i<SET.h;i++){const pf=profOf(i);names[i]=(pf&&pf.n)||('لاعب '+(i+1))}
  NAMES=names;SCREEN='table';prevNums={};seenCards=new Set();ovClose();
  startMatch();
}
/* الماتش: المحرك بيبني الحالة، والعرض بيرسمها، والنتيجة بترجع هنا */
async function startMatch(){
  PLAYED.length=0;
  clearCards();secCache={};__sig='';
  VIEW=(window.CritNet&&window.CritNet.seat!=null)?window.CritNet.seat:(SET.h>1?-1:0);
  const seats=[];
  for(let i=0;i<SET.n;i++)seats.push(i<SET.h?{n:NAMES[i],pf:profOf(i)}:null);
  const run=ENG().start({players:SET.n,humans:SET.h,mode:SET.mode,seats,events:eventPool()},PORT);
  G=ENG().state();
  let res=null;
  try{ res=await run }catch(e){ startFailed('مش قادر أبدأ: '+(e&&e.message||e)); return }
  if(!res){ startFailed('السيرفر مردّش على طلب البداية.'); return }
  if(res.error){ startFailed('البداية اترفضت: '+res.error); return }
  await drain();
  const lead=res.lead.map(i=>G.P[i]);
  const v=await endGame(lead,res.top);
  if(v===0){prevNums={};seenCards=new Set();startMatch()}
  else{prevNums={};seenCards=new Set();setupScreen()}
}

/* ---------- زر الرجوع في الأندرويد ----------
   الجانب الناتيف بيسأل الصفحة أول: back() بترجع true لو الصفحة اتصرفت
   (قفلت شيت، أو عرضت تأكيد الخروج)، و false لو إحنا في شاشة البداية فيقفل التطبيق. */
window.CritNav={back(){
  if(OV.innerHTML.trim()){
    const c=OV.querySelector('[data-a="close"]')||OV.querySelector('[data-go="1"]');
    if(c){c.click();return true}
    return true;
  }
  if(SCREEN==='table'&&G){exitSheet();return true}
  return false;
}};

/* ---------- الإقلاع ---------- */
(function boot(){
  try{THEME=localStorage.getItem('crit2.theme')||'scroll'}catch(e){THEME='scroll'}
  if(['felt','sand','night'].indexOf(THEME)<0)THEME='sand';
  try{XBG=parseInt(localStorage.getItem('crit2.xbg'),10)||1}catch(e){XBG=1}
  try{mute=localStorage.getItem('crit2.mute')==='1'?1:0}catch(e){mute=0}
  try{const vb=localStorage.getItem('crit2.vib');if(vb!==null)VIB=vb==='1'?1:0}catch(e){}
  try{const v=parseFloat(localStorage.getItem('crit2.vol'));if(!isNaN(v))VOL=v}catch(e){}
  try{const bl=localStorage.getItem('crit2.bloom');if(bl!==null)BLOOM=bl==='1'?1:0}catch(e){}
  try{const gr=localStorage.getItem('crit2.grade');if(gr!==null)GRADE=gr==='1'?1:0}catch(e){}
  setTheme(THEME);setXBG(XBG);setFX();applySnd();
  profLoad();
  loadCust();
  builtinArt();
  setupScreen();
  setTimeout(warmArt,60);   /* نفك ضغط الكروت وإحنا في الإعدادات بدل أول رسمة على الطاولة */
})();

/* وضع الإقصاء: الخروج */
/* وضع الإقصاء: الخروج */
function elimHTML(loser){
  return '<div class="pn">'+esc(loser.n)+' خرج من اللعبة</div>'
    +'<div class="pc">'+card(29,'cur','style="width:64px"','elim'+loser.i)+'</div>'
    +'<div class="pl">مش هياخد دوره تاني</div>';
}
function elimPlay(html){
  return new Promise(res=>{
    const e=document.createElement('div');e.className='penbox elimbox';
    e.innerHTML=html;
    document.body.appendChild(e);setTimeout(()=>{e.remove();res()},T(1800))})}
function phraseFX(t){
 const st=PHSTYLE[t]||{c:'',ms:1600};
 const old=document.querySelector('.phrase');if(old)old.remove();
 const e=document.createElement('div');e.className='phrase'+(st.c?' '+st.c:'');e.textContent=t;
 e.style.animationDuration=(st.ms/1000)+'s';
 document.body.appendChild(e);
 setTimeout(()=>e.remove(),st.ms+80)}
/* نبرة كل سطر على الشاشة: كلاس الحركة ومدة الظهور */
const PHSTYLE={
 'اتنتشت!':{c:'ph-laugh',ms:1500},'اتنتشت تاني!':{c:'ph-laugh2',ms:2100},
 'لعنة الفرعون!':{c:'ph-doom',ms:2400},'كنز المقبرة!':{c:'ph-treasure',ms:1900},
 'يا ألماظ!':{c:'ph-diamond',ms:1700},'ألماظ دبل!':{c:'ph-diamond2',ms:1900},
 'دبل يا معلم!':{c:'ph-swagger',ms:1800},'يا صابت يا خابت!':{c:'ph-tension',ms:1700},
 'محلك سر!':{c:'ph-flat',ms:1400},'اشرب!':{c:'ph-cheeky',ms:1300},
 'إيدك خفيفة!':{c:'ph-whisper',ms:2000},'مفتاح الحياة!':{c:'ph-majesty',ms:2300},
 'خدها وطار!':{c:'ph-hype',ms:1500},'قسمة العدل!':{c:'ph-calm',ms:1900},
 'العرش اتهز!':{c:'ph-drama',ms:2100},'الفرمان نزل!':{c:'ph-herald',ms:2000},
 'فرعون الكريت!':{c:'ph-crown',ms:2400},
 'ودّي!':{c:'ph-plain',ms:1500},'قلبها!':{c:'ph-plain',ms:1500},'سيبها على الله!':{c:'ph-soft',ms:1700}};
/* لحظة الخسارة: الكارت اللي اتاخد بيتعرض على الطاولة */
function penHTML(loser,cd){
  return '<div class="pn">'+esc(loser.n)+' خسر كارت</div><div class="pc">'+card(cd.k?COL[cd.k].key:HELP[cd.h][1],'','style="width:64px"','pen')+'</div>'
    +'<div class="pl">'+(cd.k?COL[cd.k].n:HELP[cd.h][0])+'</div>';
}
function penPlay(html){
  return new Promise(res=>{
    const e=document.createElement('div');e.className='penbox';
    e.innerHTML=html;
    document.body.appendChild(e);setTimeout(()=>{e.remove();res()},T(1700))})}



/* ===================================================================
   الوصلة بين المحرك والطاولة
   المحرك مابيستناش رسم خالص: بيقول الحالة اتغيرت، وبيرمي اللحظة، وبيكمل.
   هنا في طابور مرتّب — صورة حالة، إيقاع، لحظة — بيتعرض بإيقاعه هو.
   الحاجتين الوحيدتين اللي المحرك بيستناهم هما ask() و waitTurn()،
   وهما سؤال ورد، مش رسم.
   =================================================================== */
const Q=[];let draining=null;const PLAYED=[];
const BEAT={deal:300,aiThink:950,aiArmed:560,afterTurn:400,betweenSets:1500,roundClose:650,elim:0,penalty:0};
function beatMs(name,info){
  if(name==='take'||name==='afterMystery')return (info&&info.ai)?620:350;
  const v=BEAT[name];return v==null?0:v}

/* اللي بيتنفّذ في نفس اللحظة: صوت واهتزاز، مالهمش علاقة بالرسم */
const MOM_NOW={
  sound:ev=>snd(ev.name),
  buzz:ev=>buzz(ev.kind)
};
/* اللي بيتعرض في الطابور — بيتبني وقت العرض، والحالة وقتها هي صورة اللحظة */
const MOM_PLAY={
  say:ev=>say(ev.group,ev.key,ev.tier),
  pop:ev=>pop(ev.text,ev.cls,G.P[ev.seat]),
  mine:ev=>{buzz('mine');const a=$('#app');a.classList.add('shake');setTimeout(()=>a.classList.remove('shake'),400)},
  peek:ev=>peekSheet(),
  handoff:ev=>handoff(G.P[ev.seat]),
  pulse:ev=>pulsePile(),
  mystery:ev=>mysteryFlip({img:ev.img},ev.value,G.P[ev.seat]),
  win:ev=>awardPlay(awardHTML(ev.winners.map(i=>G.P[i]),ev.pts)),
  eventReveal:ev=>evRevealPlay(evRevealHTML(ev.ev)),
  story:ev=>{const rows=storyRows();if(!rows.length)return;return storyPlay(storyHTML(rows))},
  stamp:ev=>stampPlay(stampHTML(ev.line,ev.name)),
  elim:ev=>elimPlay(elimHTML(G.P[ev.seat])),
  penalty:ev=>penPlay(penHTML(G.P[ev.seat],ev.card)),
  deal:ev=>{},setEnd:ev=>{},roundClose:ev=>{}
};
let delayRule=null;
async function playItem(it){
  if(it.t==='state'){
    G=it.snap;
    /* طاولة العرض: أول صورة حالة بتحوّلها لشاشة الطاولة، حتى لو الجيم
       بدأ من جهاز تاني وهي مفتوحة على شاشة البداية */
    if(displayMode()&&SCREEN!=='table'){ SCREEN='table'; NAMES=NAMES||{}; prevNums={}; seenCards=new Set(); ovClose() }
    render();return}
  if(it.t==='beat'){const ms=beatMs(it.name,it.info);if(ms)await sleep(T(ms));return}
  const ev=it.ev;PLAYED.push(ev.t);
  if(delayRule&&delayRule.type===ev.t){const ms=delayRule.ms;delayRule=null;window.__delay={turn:G?G.turn:null,at:Date.now()};await sleep(ms)}
  const f=MOM_PLAY[ev.t];if(f)await f(ev);
}
function drain(){
  if(draining)return draining;
  draining=(async()=>{while(Q.length){await playItem(Q.shift())}})()
    .catch(e=>console.error(e)).finally(()=>{draining=null});
  return draining;
}

/* السؤال: الطابور بيفضى الأول (عشان الطاولة تكون وصلت للاعب)، وبعدها الشيت */
function askRender(q){
  switch(q.kind){
    case 'mysteryPick':return pickMystery(q.opts);
    case 'price':return show('المستري بأنهي مفتاح؟',q.opts);
    case 'snatch':return show(q.title,q.opts,[q.img]);
    case 'notice':case 'target':case 'freezeTarget':case 'ankhTarget':case 'peekOffer':
      return show(q.title,q.opts);
    default:return Promise.resolve(0)
  }
}

/* السؤال والدور: نفس الجسم بالحرف في الحالتين — محلي أو على السلك.
   السلك بيوصل السؤال، والجسم ده بيعرضه ويستنى الرد. */
async function serveAsk(seat,q){
  await drain();
  await handoff(G.P[seat]);
  return await new Promise((res,rej)=>{
    pendingAsk=rej;
    askRender(q).then(v=>{if(pendingAsk===rej)pendingAsk=null;res(v)},
                    e=>{if(pendingAsk===rej)pendingAsk=null;rej(e)});
  });
}
async function serveTurn(seat){
  await drain();
  await handoff(G.P[seat]);
  return await new Promise(res=>{waiting=res;render()});
}

const PORT={
  now:()=>Date.now(),
  changed:snap=>{Q.push({t:'state',snap})},
  beat:(name,info)=>{Q.push({t:'beat',name,info})},
  moment:ev=>{if(!ev)return;const n=MOM_NOW[ev.t];if(n){PLAYED.push(ev.t);n(ev);return}Q.push({t:'moment',ev})},
  ask:serveAsk,
  waitTurn:serveTurn,
  stopped:()=>false
};

/* باب اللقطات: ?disp=1 (تجربة بس) */
maybePreview();

/* الباب اللي السلك بيخش منه: نفس الطابور ونفس الشيتات، من غير أي نسخة تانية */
window.__VIEW={
  push:it=>Q.push(it),
  /* الطاولة رجعت بعد ريلود والجيم لسه شغال: نفس شاشة الطاولة، من غير جيم جديد */
  enter:()=>{ if(SCREEN!=='table'){ SCREEN='table'; NAMES=NAMES||{}; prevNums={}; seenCards=new Set(); ovClose(); render() } },
  lobby:m=>{if(PREVIEW_LOBBY)return;LOBBY=m;if(SCREEN==='setup')setupScreen()},
  now:ev=>{const n=ev&&MOM_NOW[ev.t];if(!n)return false;PLAYED.push(ev.t);n(ev);return true},
  drain,serveAsk,serveTurn,
  view:()=>G,
  setView:i=>{VIEW=i;render()},
  queued:()=>Q.length,
  played:()=>PLAYED.slice(),
  renders:()=>window.__RENDERS||0
};

/* واجهة الاختبار: نفس الحاجات اللي بيعملها اللاعب على الشاشة */
window.CritGame={
  state:()=>G,
  awaiting:()=>!!waiting,
  queued:()=>Q.length,
  played:()=>PLAYED.slice(),
  emitted:()=>CritEngine.emitted(),
  engineTurn:()=>{const s=ENG().state();return s?s.turn:null},
  delayNext:(type,ms)=>{delayRule={type,ms}},
  act:(kind,id)=>{
    if(kind==='open'||kind==='play')return submit(kind,{id});
    return submit(kind,id);
  },
  start:startGame
};
