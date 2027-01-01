/* ===================================================================
   كريت — المرحلة ٤: الكمبيوتر بيلعب الكرسي الغايب
   لما الموبايل يقطع أو ينام، السيرفر بيجاوب مكانه بدل ما الجيم يتجمد.
   القرار هنا بياخد نفس صور الحركة اللي الموبايل بيبعتها:
   {kind:'open'|'buy'|'play'|'pass', arg} — والسؤال بيرجع برقم الاختيار.
   مفيش قاعدة لعبة جديدة: كل حركة بتتحقق تاني في المحرك (perform).
   =================================================================== */

const VAL={b:2,s:4,g:6,d:8};
const NEED={b:2,s:1,g:1,d:1};

/* الحركة: بنفضّل نفس اللي بيعمله كمبيوتر المحرك (ai في engine.js):
   دابل/ريسك قبل الفتح لو ليهم معنى، وبعدها أعلى كريت، وبعدها المستري،
   وبعدها كارت مساعدة، وأخيرًا عدّي. */
export function autoMove(legal, seat, snap, avoid){
  const p = snap.P[seat];
  if(!p) return {kind:'pass'};
  const hand = p.hand || [];
  const L = legal || {};
  const plays = L.plays || [];
  const has = h => hand.some(c => c.h === h && plays.indexOf(c.id) >= 0);

  if(has('double')) return {kind:'play', arg:{id:hand.find(c=>c.h==='double'&&plays.indexOf(c.id)>=0).id}};
  if(has('risk') && (L.buys||[]).length) return {kind:'play', arg:{id:hand.find(c=>c.h==='risk'&&plays.indexOf(c.id)>=0).id}};

  const opens = L.opens || [];
  if(opens.length){
    const best = opens.map(id => (snap.ground||[]).find(g=>g.id===id)).filter(Boolean)
      .sort((a,b)=>VAL[b.c]-VAL[a.c])[0];
    if(best) return {kind:'open', arg:{id:best.id}};
  }
  const buys = L.buys || [];
  if(buys.length) return {kind:'buy', arg:buys[0]};

  for(const h of ['freeze','pick','pressure','ankh']){
    const c=hand.find(c=>c.h===h&&plays.indexOf(c.id)>=0&&c.id!==avoid);
    if(c) return {kind:'play', arg:{id:c.id}};
  }
  return {kind:'pass'};
}

/* السؤال: كل نوع واختياراته. الافتراضي أول اختيار، والغرض إن الجيم ما يعلّقش. */
export function autoAnswer(q, seat, snap){
  const opts = (q && q.opts) || [];
  const last = Math.max(0, opts.length - 1);
  const p = snap && snap.P ? snap.P[seat] : null;
  const hand = (p && p.hand) || [];
  const ground = (snap && snap.ground) || [];
  const kind = q && q.kind;

  if(kind === 'peekOffer') return last;                    /* «بعدين» — مش بنفتح شيت للغايب */
  if(kind === 'freezeTarget' || kind === 'ankhTarget'){
    /* قايمة الاختيارات في المحرك:
       فريز  = [الأرض اللي مش متجمدة …, إلغاء]        → الصح 0..list.length-1، والإلغاء = list.length
       عنخ   = [الأرض المتاحة …, «٤ مستري», إلغاء]     → الصح 0..list.length (بعد الأرض بيجي المستري)
       أي رقم بره المدى المحرك بيرفضه ويرجع يسأل تاني = لفّة مالهاش آخر. */
    const list = kind === 'freezeTarget'
      ? ground.filter(g => g.fz == null)
      : ground.filter(g => g.fz == null || g.fz === seat);
    const usable = list.filter(g => hand.some(k => k.k === g.c));
    const best = usable.sort((a,b)=>VAL[b.c]-VAL[a.c])[0];
    if(best){
      const i = list.indexOf(best);
      if(i >= 0 && i < opts.length) return i;
    }
    /* مفيش كريت ينفع: الفريز يلغي، والعنخ ياخد «٤ مستري» */
    const fallback = kind === 'freezeTarget' ? list.length : Math.min(list.length, opts.length - 2);
    return Math.max(0, Math.min(opts.length - 1, fallback));
  }
  if(kind === 'price'){
    /* opts بتيجي بنفس ترتيب payFor: ['d','g','s','b'] */
    const pay = ['d','g','s','b'].filter(c => hand.filter(k=>k.k===c).length >= NEED[c]);
    const i = pay.length ? 0 : last;
    return Math.min(i, last);
  }
  return 0;
}
