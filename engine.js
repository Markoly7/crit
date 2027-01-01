/* ===================================================================
   كريت — محرك اللعبة (٠٫٩٫١٣، مقسوم من الصفحة)
   القواعد هنا منقولة من crit-stable-0.9.13.html زي ما هي بالحرف: نفس الجداول،
   نفس الأرقام، نفس ترتيب الدور، نفس شروط الفوز.
   المحرك مابيلمسش الـDOM، مابينديش أي دالة رسم، مابيقراش window،
   ومفيش فيه setTimeout. كل الكلام مع الطاولة بيمر من تلات قنوات بس:

     ask(seat, q)   سؤال لكرسي واحد — بيرجع الإجابة
     waitTurn(seat) استنى حركة الكرسي ده — بترجع {kind,arg}
     moment(ev)     حدث على الطاولة — نار وانسى

   ومعاهم تلات حاجات توصيل مش عرض:
     changed()      الحالة اتغيرت (الطاولة تعيد رسم نفسها)
     beat(name)     إيقاع الدور (المدة عند العرض، مش هنا)
     stopped()      اللعبة اتلغت من بره
   =================================================================== */
(function(root){
'use strict';

/* ---------- الكروت والقواعد ---------- */
const COL={b:{n:'برونزي',v:2,q:10,img:8,key:4,need:2,pick:1},s:{n:'فضي',v:4,q:8,img:7,key:3,need:1,pick:1},g:{n:'دهبي',v:6,q:6,img:6,key:2,need:1,pick:2},d:{n:'ألماس',v:8,q:4,img:5,key:1,need:1,pick:3}};
const HELP={double:['دابل',15],risk:['ريسك',16],freeze:['فريز',17],pressure:['بريشر',18],pick:['نشال',19],snatch:['انتش واجري',20],ankh:['عنخ',21]};
const EV=[{img:22,p:4,t:'أكتر واحد فتح mystery',f:p=>p.st.my,show:p=>p.st.my},
{img:23,p:2,t:'أعلى نقط',f:p=>p.st.pts,show:p=>p.st.pts},
{img:24,p:2,t:'أقل نقط',f:p=>-p.st.pts,show:p=>p.st.pts},
{img:25,p:2,t:'أكتر كروت مساعدة',f:p=>p.st.help,show:p=>p.st.help},
{img:26,p:2,t:'أول واحد يجمع ٢ دهب و٢ فضي',ok:p=>p.st.g>=2&&p.st.s>=2,dist:p=>Math.max(0,2-(p.st.g||0))+Math.max(0,2-(p.st.s||0)),show:p=>'دهب '+p.st.g+' · فضي '+p.st.s},
{img:27,p:4,t:'أول واحد يجمع ألماس و٢ دهب',ok:p=>p.st.d>=1&&p.st.g>=2,dist:p=>Math.max(0,1-(p.st.d||0))+Math.max(0,2-(p.st.g||0)),show:p=>'ألماس '+p.st.d+' · دهب '+p.st.g}];
const MYSTERY_DECK=[{v:4,img:40,n:2},{v:8,img:41,n:2},{v:10,img:42,n:1},
               {v:-2,img:43,n:2},{v:-4,img:44,n:2},{v:-6,img:45,n:2}];
const SET_LEN=4, MAX_ROUNDS=SET_LEN*3;

/* ---------- العشوائية: نفس R بالحرف، بس مصدرها قابل للحقن ---------- */
let RNG=(root.Math&&root.Math.random)?root.Math.random.bind(root.Math):Math.random;
const R=()=>RNG();
function setRng(fn){RNG=fn||Math.random}

const shuf=a=>{for(let i=a.length-1;i>0;i--){let j=R()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- الحالة ---------- */
let uid=0,G=null;
let P=null;            /* المنفذ — بيتحط من العرض */
let TOK=0;             /* جيل اللعبة: أي جيم جديد بيوقف اللي قبله */
function mk(o){o.id=++uid;return o}
/* كل لحظة بتترمي بتتسجل هنا — عشان نقدر نقارنها باللي العرض عرضه */
const EMITTED=[];
function emit(ev){EMITTED.push(ev.t);P.moment(ev)}
function state(){return G}
function now(){return (P&&P.now)?P.now():Date.now()}

/* ---------- سجل الماتش: بيانات منظمة من أول دور، مش كلام بيتقرأ في الآخر ---------- */
function ml(o){if(!G.ml)G.ml={ev:[],start:now()};o.r=G.round;o.tn=G.turn;G.ml.ev.push(o);return o}
function evOf(p){return p.ev||0}
function clOf(p){return p.cl||0}
/* القاعدة الواحدة: مين أحسن من مين. موجبة = y أحسن من x. المتعادلين = صفر */
function better(x,y){return ((y.ev||0)-(x.ev||0))||((y.cl||0)-(x.cl||0))}
function leadOf(){let best=null;G.P.forEach(p=>{if(!best||evOf(p)>evOf(best)||(evOf(p)===evOf(best)&&clOf(p)>clOf(best)))best=p});return best?best.i:-1}
function score(p,d,rec){
  const before=leadOf();
  const kind=(rec&&rec.t==='award')?'ev':'cl';   /* نقط الإيفنت لوحدها، والمجموع اللي بيتجمع في اللعب لوحده */
  p[kind]=(p[kind]||0)+d;
  p.score=(p.ev||0)+(p.cl||0);                    /* الإجمالي للعرض بس، مفيش حكم بيتقرأ منه */
  ml(Object.assign({t:'score',p:p.i,v:d,kind},rec||{}));
  const after=leadOf();
  if(after!==before&&after>=0){ml({t:'lead',from:before,to:after});emit({t:'say',group:'core',key:'العرش اتهز!',tier:'mid'})}
}

/* ---------- الكروت ---------- */
function use(p,c){if(!c)return;const i=p.hand.indexOf(c);if(i<0)return;p.hand.splice(i,1);if(G)G.dc.unshift(c)}
function deal(p,n){while(n--&&G&&G.dc.length)p.hand.push(G.dc.pop())}
function crate(){if(!G.cr.length)G.cr=shuf(G.used.splice(0));return G.cr.pop()}

async function take(p,g){
 const d=G.dbl?2:1;G.dbl=0;const v=COL[g.c].v*d;p.st.pts+=v;p.st[g.c]++;score(p,v,{t:'crate',c:g.c,dbl:d>1});
 const i=G.ground.indexOf(g);delete g.fz;G.used.push({id:++uid,c:g.c});const n=crate();if(n)G.ground[i]=n;else G.ground.splice(i,1);
 /* أول ألماس في الجيم للإنسان بيديه نظرة واحدة على الإيفنت المخفي */
 const firstDia=(g.c==='d'&&!p.ai&&!p.dia);if(g.c==='d'&&!p.ai)p.dia=1;
 G.log=`${p.n} فتح كريت ${COL[g.c].n} +${v}`;
 emit({t:'sound',name:'play'});
 if(!p.ai&&g.c==='d')emit({t:'say',group:'extra',key:d>1?'ألماظ دبل!':'يا ألماظ!',tier:'mid'});
 emit({t:'pop',text:'+'+v,cls:'pos',seat:p.i});
 P.changed(snapshot());
 P.beat('take',{ai:!!p.ai});
 if(firstDia&&G.hidden&&!p.pk){
  p.pk=1;
  const k=await P.ask(p.i,{kind:'peekOffer',title:'قفلت ألماس! تشوف الإيفنت المخفي؟',opts:[{l:'بص على الإيفنت'},{l:'بعدين'}]});
  if(k===0){p.pk=0;emit({t:'peek',seat:p.i})}
  P.changed(snapshot())}}

async function openCrate(p,g,k){use(p,k);await take(p,g)}

function myPop(){if(!G.my.length)G.my=shuf(G.myUsed.splice(0));return G.my.pop()}

/* اتاخد منك كارت تاني في نفس الإيفنت؟ */
function snatchHit(v){v.st.sn=(v.st.sn||0)+1;return v.st.sn>=2}

/* ---------- المستري: القيمة والرسم والعدد في مكان واحد ----------
   +4 و+8 و+10 بونص، و−2 و−4 و−6 ألغام. الرسم مربوط بالقيمة. */
async function mystery(p,n,how,by){
 const opts=[];while(n--&&(G.my.length||G.myUsed.length))opts.push(myPop());
 if(!opts.length)return;let i=0;
 if(opts.length>1){
  if(!p.ai)i=await P.ask(p.i,{kind:'mysteryPick',opts:opts.map(m=>({img:m.img,v:m.v}))});
  else{const low=G.ev&&G.ev.img==24;opts.forEach((m,j)=>{if(low?m.v<opts[i].v:m.v>opts[i].v)i=j})}}
 const m=opts.splice(i,1)[0];G.my.unshift(...opts);let owner=p;const risk=G.rsk?2:1;G.rsk=0;
 for(let j=1;j<G.P.length;j++){const q=G.P[(p.i+j)%G.P.length],s=q.hand.find(c=>c.h=='snatch');if(!s)continue;
  const yes=q.ai?R()<.5:!(await P.ask(q.i,{kind:'snatch',drawer:p.n,img:29,title:`${p.n} سحب مستري. تنتش وتجري؟`,opts:[{l:'انتش!'},{l:'سيبه'}]}));
  if(yes){use(q,s);q.st.help++;owner=q;break}}
 const v=m.v*risk;owner.st.pts+=v;owner.st.my++;G.myUsed.push(m);
 if(owner!==p&&!p.ai)emit({t:'say',group:'core',key:snatchHit(p)?'اتنتشت تاني!':'اتنتشت!',tier:'big'});
 else if(owner!==p&&!owner.ai)emit({t:'say',group:'core',key:'خدها وطار!',tier:'big'});
 if(owner===p&&!owner.ai){
  if(v>=10)emit({t:'say',group:'core',key:'كنز المقبرة!',tier:'big'});
  else if(v<=-5)emit({t:'say',group:'core',key:'لعنة الفرعون!',tier:'big'});
  else if(v<0&&v>-5)emit({t:'say',group:'extra',key:'سيبها على الله!',tier:'small'});
  else if(v>0)emit({t:'say',group:'extra',key:'قلبها!',tier:'small'})}
 ml({t:'mystery',p:owner.i,drawer:p.i,by:(by==null?null:by),v,m:m.v,risk,how:how||''});
 if(owner!==p)ml({t:'snatch',from:p.i,to:owner.i,v});
 G.log=owner!=p?`${owner.n} نتش مستري من ${p.n}`:`${owner.n} فتح مستري${how?' '+how:''}`;
 if(!owner.ai){
  emit({t:'handoff',seat:owner.i});
  P.changed(snapshot());
  emit({t:'mystery',seat:owner.i,img:m.img,value:v});
  if(v<0)emit({t:'mine'});
 }else{
  emit({t:'pop',text:'؟',cls:'info',seat:owner.i});
  emit({t:'pulse'})}
 if(!G.P[G.cur].ai)emit({t:'handoff',seat:G.P[G.cur].i});
 P.changed(snapshot());
 P.beat('afterMystery',{ai:!!owner.ai})}

async function buy(p,k){
 const need=COL[k].need;
 if(p.hand.filter(c=>c.k==k).length<need){G.log=p.n+' محتاج '+need+' '+COL[k].n+' عشان يفتح مستري';P.changed(snapshot());return false}
 for(let n=need;n--;)use(p,p.hand.find(c=>c.k==k));
 P.changed(snapshot());
 await mystery(p,COL[k].pick,'بـ'+need+' '+COL[k].n)}

async function target(p,l){
 const o=G.P.filter(q=>q!=p&&(l!='pick'||q.hand.length));if(!o.length)return;
 if(p.ai)return o.sort((a,b)=>b.score-a.score||R()-.5)[0];
 const i=await P.ask(p.i,{kind:'target',title:'تختار مين؟',opts:[...o.map(q=>({l:q.n})),{l:'إلغاء'}]});
 return o[i]}

/* الكارت بيتلعب بس لو هيفرق في الدور ده: دابل محتاج كريت تقدر تفتحه بمفتاح معاك، وريسك محتاج مستري هتفتحه */
function canDouble(p){return p.hand.some(k=>k.k&&G.ground.some(g=>(g.fz==null||g.fz==p.i)&&g.c===k.k))}
function canRisk(p){const canBuy=Object.keys(COL).some(k=>p.hand.filter(c=>c.k==k).length>=COL[k].need);return canBuy||p.hand.some(c=>c.h=='ankh')}
/* هل مع اللاعب حركة قانونية دلوقتي؟ (بتُسأل وقت «عدّي الدور» تحت إيفنت أقل نقط) */
function canAct(p){
 if(!p)return false;
 const opens=G.ground.some(g=>(g.fz==null||g.fz==p.i)&&p.hand.some(k=>k.k==g.c));
 if(opens)return true;
 if(Object.keys(COL).some(k=>p.hand.filter(c=>c.k==k).length>=COL[k].need))return true;
 return p.hand.some(c=>{
  if(!c.h)return false;
  if(c.h=='double')return !G.dbl&&canDouble(p);
  if(c.h=='risk')return !G.rsk&&canRisk(p);
  if(c.h=='freeze')return G.ground.some(g=>g.fz==null);
  if(c.h=='pick')return G.P.some(q=>q!==p&&q.hand.length);
  if(c.h=='pressure')return G.P.some(q=>q!==p);
  if(c.h=='ankh')return true;
  return false})}

async function help(p,c){
 const h=c.h,done=async()=>{use(p,c);p.st.help++;emit({t:'sound',name:'play'});G.log=`${p.n} لعب ${HELP[h][0]}`;P.changed(snapshot())};
 if(h=='double'||h=='risk'){
  if(h=='double'?G.dbl:G.rsk)return false;
  if(!(h=='double'?canDouble(p):canRisk(p))){
   if(!p.ai)await P.ask(p.i,{kind:'notice',title:h=='double'?'مينفعش تلعبه غير لو معاك مفتاح عشان تضاعف نتيجة الكريت':'مينفعش تلعبه غير لو هتفتح مستري في الدور ده: يا معاك مفاتيح تشتري بيها، يا معاك العنخ',opts:[{l:'تمام'}]});
   return false}
  await done();h=='double'?G.dbl=1:G.rsk=1;
  /* العلم ده بيتقرأ في الحركة اللي بعده: لازم يتدفع في صورة حالة،
     وإلا اللي بيلعب من صورة قديمة (على السلك) بيعيد نفس الكارت بلا نهاية */
  P.changed(snapshot());
  if(!p.ai)emit({t:'say',group:'extra',key:h=='double'?'دبل يا معلم!':'يا صابت يا خابت!',tier:h=='double'?'small':'must'});
  return'free'}
 if(h=='snatch'){
  if(!p.ai)await P.ask(p.i,{kind:'notice',title:'الكارت ده بيتلعب لوحده أول ما حد يسحب مستري',opts:[{l:'تمام'}]});
  return false}
 if(h=='pick'||h=='pressure'){
  const q=await target(p,h);if(!q)return false;await done();
  if(h=='pick'){
   const got=q.hand.splice(R()*q.hand.length|0,1)[0];p.hand.push(got);ml({t:'pick',from:p.i,to:q.i,card:got.k||got.h||'?'});
   if(!p.ai)emit({t:'say',group:'extra',key:'إيدك خفيفة!',tier:'small'});
   else if(!q.ai)emit({t:'say',group:'core',key:snatchHit(q)?'اتنتشت تاني!':'اتنتشت!',tier:'big'});
   G.log+=` على ${q.n}`;P.changed(snapshot())}
  else{
   if(!p.ai)emit({t:'say',group:'extra',key:'اشرب!',tier:'must'});
   await mystery(q,1,null,p.i)}
  return}
 if(h=='freeze'){
  const free=G.ground.filter(g=>g.fz==null);let i;
  if(p.ai)i=free.findIndex(g=>p.hand.some(k=>k.k==g.c));
  else i=await P.ask(p.i,{kind:'freezeTarget',title:'تجمد أنهي كريت؟',opts:[...free.map(g=>({img:COL[g.c].img,l:COL[g.c].n})),{l:'إلغاء'}]});
  if(!free[i])return false;
  await done();free[i].fz=p.i;free[i].turn=G.turn;ml({t:'freeze',from:p.i,c:free[i].c});
  /* نفس الحكاية: التجديد على الأرض بيتقرأ في الحركة اللي بعده */
  P.changed(snapshot());
  if(!p.ai)emit({t:'say',group:'extra',key:'محلك سر!',tier:'small'});return}
 let i;const gr=G.ground.filter(g=>g.fz==null||g.fz==p.i),best=[...gr].sort((a,b)=>COL[b.c].v-COL[a.c].v)[0];
 if(p.ai)i=G.ev&&(G.ev.img==22||G.ev.img==24)?gr.length:gr.indexOf(best);
 else i=await P.ask(p.i,{kind:'ankhTarget',title:'العنخ يفتح إيه؟',opts:[...gr.map(g=>({img:COL[g.c].img,l:COL[g.c].n})),{img:29,l:'٤ مستري'},{l:'إلغاء'}]});
 if(i>gr.length||i<0)return false;
 await done();
 if(!p.ai)emit({t:'say',group:'extra',key:'مفتاح الحياة!',tier:'mid'});
 if(gr[i])await take(p,gr[i]);else await mystery(p,4)}

async function ai(p){
 P.beat('aiThink');
 const low=G.ev&&G.ev.img==24,my=G.ev&&G.ev.img==22;
 let armed=0;
 const opensNow=G.ground.filter(g=>(g.fz==null||g.fz==p.i)&&p.hand.some(k=>k.k==g.c)),buyNow=Object.keys(COL).find(k=>p.hand.filter(c=>c.k==k).length>=COL[k].need);
 for(const h of['double','risk']){
  const c=p.hand.find(c=>c.h==h);if(!c||low)continue;
  if(h=='double'&&!(opensNow.length&&!low))continue;                                  /* مفيش كريت هيفتحه: مش بيضاعف حاجة */
  if(h=='risk'&&!(buyNow||p.hand.some(x=>x.h=='ankh')))continue;                      /* مفيش مستري في الدور: مش بيغيّر حاجة */
  if(R()<.4&&await help(p,c))armed=1}
 if(armed){P.changed(snapshot());P.beat('aiArmed')}
 const opens=G.ground.filter(g=>(g.fz==null||g.fz==p.i)&&p.hand.some(k=>k.k==g.c)).sort((a,b)=>COL[b.c].v-COL[a.c].v),buyK=Object.keys(COL).find(k=>p.hand.filter(c=>c.k==k).length>=COL[k].need),hc=p.hand.filter(c=>c.h&&!['snatch','double','risk'].includes(c.h));
 if(hc.length&&((G.ev&&G.ev.img==25)||(!opens.length&&!buyK))&&await help(p,hc[0])!==false)return;
 if(buyK&&(my||low||!opens.length))return buy(p,buyK);
 if(opens.length&&!low)return openCrate(p,opens[0],p.hand.find(k=>k.k==opens[0].c));
 G.log=`${p.n} عدّى دوره`}

/* وضع المعمل (LAB=false في ٠٫٩٫١٣): عقوبة آخر الجولة. سايبها زي ما هي، ومش شغالة. */
const LAB=false;
async function setPenalty(){
 if(!LAB)return;
 const order=G.P.slice().sort((a,b)=>(b.ev||0)-(a.ev||0)||(b.cl||0)-(a.cl||0));
 const loser=order[order.length-1];if(!loser||!loser.hand.length)return;
 const keys=loser.hand.filter(c=>c.k),card=keys.length?keys[0]:loser.hand[0];
 loser.hand.splice(loser.hand.indexOf(card),1);
 ml({t:'penalty',p:loser.i,card:card.k||card.h||'?'});
 G.log=`${loser.n} خسر ${card.k?COL[card.k].n:HELP[card.h][0]}`;
 P.changed(snapshot());emit({t:'penalty',seat:loser.i,card:{k:card.k,h:card.h}});P.beat('penalty')}

/* ---------- وضع الإقصاء: آخر واحد في كل مجموعة بيخرج، واللي يفضل يكسب ---------- */
function elimOn(){return !!G&&G.mode==='elim'}
/* قد إيه اللاعب بعيد عن شرط الإيفنت: ٠ خلص، ١ خطوة واحدة، ٩٩ مفيش شكل قابل للعد */
function evStep(ev,p){
 if(!ev||!ev.dist)return 99;
 try{const d=ev.dist(p);return d>0?d:0}catch(e){return 99}}
/* للإيفنتات اللي مالهاش شرط بعدد: مين بقى متصدر المقياس بتاعها */
function evLead(ev,p){
 if(!ev||!ev.f)return false;
 try{const mine=ev.f(p);const best=Math.max(...G.P.filter(q=>!q.out).map(q=>ev.f(q)));return mine===best}catch(e){return false}}

async function setElim(){
 const alive=G.P.filter(p=>!p.out);if(alive.length<=1)return;
 const order=alive.slice().sort((a,b)=>(b.ev||0)-(a.ev||0)||(b.cl||0)-(a.cl||0));
 const loser=order[order.length-1];
 loser.out=1;
 ml({t:'elim',p:loser.i});
 G.log=`${loser.n} خرج من اللعبة`;
 P.changed(snapshot());emit({t:'elim',seat:loser.i});P.beat('elim')}

async function award(w){
 emit({t:'sound',name:'score'});
 if(w.some(p=>!p.ai))emit({t:'buzz',kind:'event'});
 const pts=G.ev.p/w.length;w.forEach(p=>score(p,pts,{t:'award'}));
 /* سطر الكسب بينزل بعد التسجيل عشان سطر تغيّر الصدارة ما يغطيهوش */
 if(w.length>1)emit({t:'say',group:'core',key:'قسمة العدل!',tier:'big'});
 else if(w.some(p=>!p.ai))emit({t:'say',group:'core',key:'فرعون الكريت!',tier:'must'});
 ml({t:'award',w:w.map(p=>p.i),pts,ev:G.ev.t});
 P.changed(snapshot());
 emit({t:'win',winners:w.map(p=>p.i),pts});
 w.forEach(p=>p.wins++);
 P.changed(snapshot());   /* الفوز اتسجل — الصورة اللي بعدها فيها العدّ */
 return true}

/* ---------- المستري بأي مفتاح ---------- */
function payFor(p){
  const have=c=>p.hand.filter(k=>k.k==c).length;
  return ['d','g','s','b'].filter(c=>have(c)>=COL[c].need)}

/* ---------- نقطة تفتيش الحلقة ---------- */
function stopped(tok){return tok!==TOK||!!(P.stopped&&P.stopped())}

/* ---------- الدور: استنى حركة الكرسي، وبعدين نفّذها ---------- */
async function perform(p,a){
 if(!a)return false;
 if(a.kind==='pass'){
  /* إيفنت «أقل نقط» مكشوف: مينفعش تعدّي وإنت معاك حاجة تلعبها */
  if(G.ev&&G.ev.img===24&&canAct(p)){
   await P.ask(p.i,{kind:'notice',title:'معاك حاجة تلعبها',opts:[{l:'تمام'}]});
   return false}
  G.log='عدّيت دورك'}
 else if(a.kind==='open'&&a.arg){
  /* الحركة بتيجي بالمعرّف، لأن اللي بيبعت ممكن يكون شايف صورة حالة مش الكائن الحي */
  const g=a.arg.id!=null?G.ground.find(x=>x.id===a.arg.id):a.arg;
  const k=g&&p.hand.find(k=>k.k==g.c);
  if(g&&k)return openCrate(p,g,k);G.log='مفيش مفتاح'}
 else if(a.kind==='buy'){
  const pay=payFor(p);if(!pay.length)return false;
  let k=a.arg;
  if(!k){
   if(pay.length===1)k=pay[0];
   else{
    const i=await P.ask(p.i,{kind:'price',opts:pay.map(c=>({key:c,l:COL[c].need+' '+COL[c].n+' — '+(COL[c].pick>1?'اختار من '+COL[c].pick+' كروت':'كارت واحد')})).concat([{l:'إلغاء',ghost:true}])});
    k=(i!=null&&pay[i])||null}}
  if(!k)return false;
  return buy(p,k)}
 else if(a.kind==='play'&&a.arg){
  const c=a.arg.id!=null?p.hand.find(x=>x.id===a.arg.id):a.arg;
  if(c)return help(p,c);
  return true}
 P.changed(snapshot());
 return true}

async function turnLoop(p,tok){
 while(true){
  const a=await P.waitTurn(p.i);
  if(stopped(tok))return;
  const r=await perform(p,a);
  if(stopped(tok))return;
  if(r===false||r==='free')continue;
  return}}

/* ---------- الحلقة ---------- */
function defaultName(i,humans){
  return i>=humans?'كمبيوتر '+(i-humans+1):humans>1?'لاعب '+(i+1):'إنت'}

async function run(cfg){
 cfg=cfg||{};
 const tok=++TOK;EMITTED.length=0;
 const n=cfg.players||4, humans=cfg.humans==null?1:cfg.humans;
 const seats=cfg.seats||null, mode=cfg.mode||'normal';
 const events=(cfg.events&&cfg.events.length?cfg.events:EV);
 G={P:[...Array(n)].map((_,i)=>({i,ai:i>=humans,ctl:i>=humans?'ai':'human',n:defaultName(i,humans),pf:(seats&&seats[i]&&seats[i].pf)||null,hand:[],ev:0,cl:0,score:0,wins:0,out:0,st:{}})),
    cr:[],used:[],my:[],myUsed:[],dc:[],log:'',ml:{ev:[],start:now()},cur:-1,humans,mode,turn:0,round:1,dbl:0,rsk:0};
 if(seats)G.P.forEach((p,i)=>{if(!p.ai&&seats[i]&&seats[i].n)p.n=seats[i].n});
 for(const c in COL){for(let i=COL[c].q;i--;){G.cr.push(mk({c}));G.dc.push(mk({k:c}))}}for(const h in HELP)G.dc.push(mk({h}),mk({h}));
 for(const m of MYSTERY_DECK)for(let i=m.n;i--;)G.my.push({v:m.v,img:m.img});shuf(G.cr);shuf(G.my);shuf(G.dc);
 G.ground=[crate(),crate(),crate(),crate()];
 let start=R()*n|0,evs=shuf(events.slice()),first=true;
 const reset=()=>G.P.forEach(p=>p.st={pts:0,my:0,help:0,b:0,s:0,g:0,d:0});
 reset();G.log=`${G.P[start].n} هيبدأ`;
 P.changed(snapshot());
 for(const p of G.P){if(stopped(tok))return null;deal(p,2);emit({t:'deal',seat:p.i});P.changed(snapshot());P.beat('deal')}
 let hitRound=false;
 while(true){
  if(stopped(tok))return null;
  if(!evs.length)evs=shuf(events.slice());
  const next=evs.pop();G.hidden=next;
  if(!first){G.ev=null;G.round=1;G.log='';P.changed(snapshot());emit({t:'setEnd'});P.beat('betweenSets')}   /* فسحة بين آخر لعب والإيفنت الجديد */
  G.ev=null;G.round=1;reset();let won=false;
  while(!won){
   if(stopped(tok))return null;
   hitRound=false;   /* «ودّي!» بقت على خطوة الإيفنت بس، مش أول كل جولة */
   if(G.round==3){emit({t:'eventReveal',ev:next});P.changed(snapshot());G.ev=next;G.hidden=null;P.changed(snapshot())}
   for(let j=0;j<n&&!won;j++){
    const p=G.P[(start+j)%n];if(p.out)continue;
    G.cur=p.i;G.turn++;G.dbl=G.rsk=0;
    if(!(first&&G.round==1))deal(p,1);
    P.changed(snapshot());
    const st0=evStep(G.ev,p),ld0=evLead(G.ev,p);
    if(p.ai)await ai(p);else await turnLoop(p,tok);
    if(stopped(tok))return null;
    G.ground.forEach(g=>{if(g.fz==p.i&&g.turn<G.turn)delete g.fz});
    P.changed(snapshot());
    if(!p.ai&&!hitRound&&G.ev){
      const st1=evStep(G.ev,p),ld1=evLead(G.ev,p);
      if((st1===1&&st0!==1)||(st1===99&&ld1&&!ld0)){emit({t:'say',group:'extra',key:'ودّي!',tier:'must'});hitRound=true}}
    P.beat('afterTurn');
    if(G.ev&&G.ev.ok){const w=G.P.filter(p=>G.ev.ok(p)&&!p.out);if(w.length)won=await award(w)}}
   if(!won&&G.round>=MAX_ROUNDS){G.log='مفيش حد حقق شرط الإيفنت — بيقفل';won=true;P.changed(snapshot());emit({t:'roundClose'});P.beat('roundClose')}
   if(!won&&G.ev&&G.ev.f&&G.round>=SET_LEN){
     const pool=G.P.filter(p=>!p.out);const m=Math.max(...pool.map(G.ev.f));const w=pool.filter(p=>G.ev.f(p)==m);
     if(w.length)won=await award(w)}
   G.round=Math.min(G.round+(won?0:1),MAX_ROUNDS)}
  first=false;
  if(elimOn()){
   await setElim();
   const alive=G.P.filter(p=>!p.out);
   if(alive.length<=1){
     const w0=alive[0]||G.P[0];G.cur=-1;
     emit({t:'story'});emit({t:'stamp',line:'فرعون الكريت!',name:w0.n});
     return {lead:[w0.i],top:evOf(w0)}}
   continue}
  const topEv=Math.max(...G.P.map(evOf));
  let lead=G.P.filter(p=>evOf(p)===topEv);
  if(lead.length>1){const mt=Math.max(...lead.map(clOf));lead=lead.filter(p=>clOf(p)===mt)}
  if(lead.length==1&&(!evs.length||lead[0].wins>=4)){
   G.cur=-1;
   emit({t:'story'});
   emit({t:'stamp',line:'فرعون الكريت!',name:lead.map(p=>p.n).join(' و')});
   return {lead:lead.map(p=>p.i),top:topEv}}}}

/* ---------- لوحة الكرسي: مين بيلعب الكرسي ده دلوقتي ---------- */
function setController(i,ctl){
  const p=G&&G.P[i];if(!p)return false;
  p.ctl=(ctl==='ai')?'ai':'human';p.ai=p.ctl==='ai'?1:0;return true}

/* ---------- صورة الحالة: نسخة تتبعت لكرسي وتترسم من الأول ---------- */
function snapshot(){
  if(!G)return null;
  return {P:G.P.map(p=>Object.assign({},p,{hand:p.hand.slice(),st:Object.assign({},p.st)})),
    cr:G.cr.slice(),used:G.used.slice(),my:G.my.slice(),myUsed:G.myUsed.slice(),dc:G.dc.slice(),
    ground:G.ground.map(g=>Object.assign({},g)),log:G.log,ml:{ev:G.ml.ev.slice(),start:G.ml.start},
    cur:G.cur,humans:G.humans,mode:G.mode,turn:G.turn,round:G.round,dbl:G.dbl,rsk:G.rsk,
    ev:G.ev,hidden:G.hidden}}

/* ---------- المرحلة ٤: كرسي اتساب خالص ----------
   كروته بترجع للكومة اللي جات منها (المفاتيح بترجع كريت بلونها، وكروت
   المساعدة بترجع لكومة القرار)، ونقطه بتفضل زي ما هي، والكرسي بيكمل
   كمبيوتر. مفيش قاعدة لعبة بتتغير هنا — دي حالة انسحاب بس. */
function abandonSeat(i){
  if(!G) return false;
  const p=G.P[i]; if(!p||p.left) return false;
  const hand=(p.hand||[]).slice(), n=hand.length;
  for(const c of hand){
    if(c.k) G.cr.unshift({id:++uid,c:c.k});
    else G.dc.unshift(c);
  }
  p.hand=[];
  p.left=1; p.ai=1; p.ctl='ai'; p.pk=0;
  G.log=`${p.n} ساب اللعبة — ${n} كارت رجعوا الكومة`;
  ml({t:'left',p:i,n});
  P.changed(snapshot());
  return true;
}

/* ---------- اللي بره بيشوفه ---------- */
root.CritEngine={
  start:async function(cfg,port){
    if(!port)throw new Error('CritEngine.start: port مطلوب');
    P=port;
    try{return await run(cfg)}
    catch(e){if(e&&e.critStop)return null;throw e}},
  stop:function(){TOK++},
  state:state,
  snapshot:snapshot,
  setRng:setRng,
  emitted:()=>EMITTED.slice(),
  setController:setController,
  payFor:payFor,
  better:better,
  elimOn:elimOn,
  canAct:canAct,
  abandonSeat:abandonSeat,
  canDouble:canDouble,
  canRisk:canRisk,
  COL:COL,HELP:HELP,EV:EV,MYSTERY_DECK:MYSTERY_DECK,SET_LEN:SET_LEN,MAX_ROUNDS:MAX_ROUNDS
};
})(typeof globalThis!=='undefined'?globalThis:this);
