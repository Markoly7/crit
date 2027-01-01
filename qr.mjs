/* ===================================================================
   QR — مولّد كود QR صغير بالإيد (مفيش مكتبات).
   بايت واحد (byte mode)، تصحيح الأخطاء M، من الإصدار ١ لـ ١٠.
   بيرجّع مصفوفة مربّعة 0/1، ومنها SVG.
   الغرض: عنوان الانضمام اللي الموبايل بيقراه من على الطاولة.
   =================================================================== */

/* ---------- GF(256) ---------- */
const EXP=new Uint8Array(512), LOG=new Uint8Array(256);
(function(){let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d}for(let i=255;i<512;i++)EXP[i]=EXP[i-255]})();
const mul=(a,b)=>(a===0||b===0)?0:EXP[LOG[a]+LOG[b]];

function genPoly(n){
  let g=[1];
  for(let i=0;i<n;i++){
    const ng=new Array(g.length+1).fill(0);
    for(let j=0;j<g.length;j++){ng[j]^=mul(g[j],EXP[i]);ng[j+1]^=g[j]}
    g=ng;
  }
  return g;
}
function rsEncode(data,ecLen){
  const gen=genPoly(ecLen).slice().reverse();   /* من الأعلى للأدنى: معامل x^n هو ١ */
  const res=new Uint8Array(data.length+ecLen);
  res.set(data);
  for(let i=0;i<data.length;i++){
    const f=res[i];if(!f)continue;
    for(let j=0;j<gen.length;j++)res[i+j]^=mul(gen[j],f);
  }
  return res.slice(data.length);
}

/* ---------- جداول الإصدارات (M) ----------
   [عدد كتل المجموعة الأولى، بيانات كل كتلة، عدد كتل المجموعة التانية، بيانات كل كتلة، ECC لكل كتلة] */
const BLOCKS={
  1:[1,16,0,0,10],
  2:[1,28,0,0,16],
  3:[1,44,0,0,26],
  4:[2,32,0,0,18],
  5:[2,43,0,0,24],
  6:[4,27,0,0,16],
  7:[4,31,0,0,18],
  8:[2,38,2,39,22],
  9:[3,36,2,37,22],
  10:[4,43,1,44,26]
};
const ALIGN={
  1:[],2:[6,18],3:[6,22],4:[6,26],5:[6,30],6:[6,34],
  7:[6,22,38],8:[6,24,42],9:[6,26,46],10:[6,28,50]
};
function dataCodewords(v){const b=BLOCKS[v];return b[0]*b[1]+b[2]*b[3]}
function totalCodewords(v){const b=BLOCKS[v];return dataCodewords(v)+(b[0]+b[2])*b[4]}

/* ---------- البتات ---------- */
function bitStream(bytes,v){
  const bits=[];
  const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>i)&1)};
  push(4,4);                                   /* byte mode */
  push(bytes.length, v<10?8:16);               /* عدد البايتات */
  bytes.forEach(b=>push(b,8));
  const cap=dataCodewords(v)*8;
  if(bits.length>cap)throw new Error('qr: too long');
  push(0,Math.min(4,cap-bits.length));         /* terminator */
  while(bits.length%8)bits.push(0);
  const out=[];
  for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];out.push(b)}
  const pads=[0xEC,0x11];
  for(let i=0;out.length<dataCodewords(v);i++)out.push(pads[i%2]);
  return out;
}

/* ---------- الكتل والتبديل ---------- */
function interleave(data,v){
  const [n1,d1,n2,d2,ec]=BLOCKS[v];
  const blocks=[];
  let at=0;
  for(let i=0;i<n1;i++){blocks.push(data.slice(at,at+d1));at+=d1}
  for(let i=0;i<n2;i++){blocks.push(data.slice(at,at+d2));at+=d2}
  const eccs=blocks.map(b=>rsEncode(b,ec));
  const out=[];
  const maxLen=Math.max(d1,d2||0);
  for(let i=0;i<maxLen;i++)for(const b of blocks)if(i<b.length)out.push(b[i]);
  for(let i=0;i<ec;i++)for(const e of eccs)out.push(e[i]);
  return out;
}

/* ---------- المصفوفة ---------- */
function newMatrix(v){
  const n=17+4*v;
  const m=[],fn=[];
  for(let r=0;r<n;r++){m.push(new Array(n).fill(null));fn.push(new Array(n).fill(false))}
  const set=(r,c,dark)=>{m[r][c]=dark?1:0;fn[r][c]=true};
  /* أنماط الإيجاد */
  const finder=(r0,c0)=>{
    for(let dr=-1;dr<=7;dr++)for(let dc=-1;dc<=7;dc++){
      const r=r0+dr,c=c0+dc;
      if(r<0||c<0||r>=n||c>=n)continue;
      const dark=(dr>=0&&dr<=6&&dc>=0&&dc<=6)&&((dr===0||dr===6||dc===0||dc===6)||(dr>=2&&dr<=4&&dc>=2&&dc<=4));
      set(r,c,dark);
    }
  };
  finder(0,0);finder(0,n-7);finder(n-7,0);
  /* التوقيت */
  for(let i=8;i<n-8;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  /* المحاذاة */
  const al=ALIGN[v];
  for(const r of al)for(const c of al){
    if((r<9&&c<9)||(r<9&&c>n-10)||(r>n-10&&c<9))continue;
    for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)
      set(r+dr,c+dc,(Math.abs(dr)===2||Math.abs(dc)===2||(dr===0&&dc===0))?1:0);
  }
  /* المربع الغامق الثابت */
  set(n-8,8,true);
  return {n,m,fn,set};
}
function reserveFormat(mx,v){
  const n=mx.n,{set}=mx;
  for(let i=0;i<9;i++){if(!mx.fn[8][i])set(8,i,false);if(!mx.fn[i][8])set(i,8,false)}
  for(let i=0;i<8;i++){if(!mx.fn[8][n-1-i])set(8,n-1-i,false);if(!mx.fn[n-1-i][8])set(n-1-i,8,false)}
  if(v>=7){
    for(let i=0;i<18;i++){
      if(!mx.fn[Math.floor(i/3)][i%3+n-11])set(Math.floor(i/3),i%3+n-11,false);
      if(!mx.fn[i%3+n-11][Math.floor(i/3)])set(i%3+n-11,Math.floor(i/3),false);
    }
  }
}
const bchDigit=d=>{let n=0;while(d){n++;d>>>=1}return n};
function bchVersion(v){
  const G=0x1f25;let d=v<<12;
  while(bchDigit(d)-bchDigit(G)>=0)d^=G<<(bchDigit(d)-bchDigit(G));
  return (v<<12)|d;
}
function bchFormat(f){
  const G=0x537;let d=f<<10;
  while(bchDigit(d)-bchDigit(G)>=0)d^=G<<(bchDigit(d)-bchDigit(G));
  return ((f<<10)|d)^0x5412;
}
const MASKS=[
  (r,c)=>(r+c)%2===0,
  (r,c)=>r%2===0,
  (r,c)=>c%3===0,
  (r,c)=>(r+c)%3===0,
  (r,c)=>(Math.floor(r/2)+Math.floor(c/3))%2===0,
  (r,c)=>((r*c)%2+(r*c)%3)===0,
  (r,c)=>(((r*c)%2+(r*c)%3)%2)===0,
  (r,c)=>(((r+c)%2+(r*c)%3)%2)===0
];
function placeData(mx,data,mask){
  const n=mx.n,m=mx.m,fn=mx.fn;
  let inc=-1,row=n-1,bitIndex=7,byteIndex=0;
  for(let col=n-1;col>0;col-=2){
    if(col===6)col--;
    for(;;){
      for(let c=0;c<2;c++){
        const cc=col-c;
        if(!fn[row][cc]){
          let dark=false;
          if(byteIndex<data.length)dark=((data[byteIndex]>>>bitIndex)&1)===1;
          if(MASKS[mask](row,cc))dark=!dark;
          m[row][cc]=dark?1:0;
          bitIndex--;
          if(bitIndex===-1){byteIndex++;bitIndex=7}
        }
      }
      row+=inc;
      if(row<0||row>=n){row-=inc;inc=-inc;break}
    }
  }
}
function putFormat(mx,mask){
  const n=mx.n,m=mx.m;
  const bits=bchFormat((0<<3)|mask);   /* M = 00 */
  for(let i=0;i<15;i++){
    const dark=((bits>>i)&1)===1;
    if(i<6)m[i][8]=dark?1:0;
    else if(i<8)m[i+1][8]=dark?1:0;
    else m[n-15+i][8]=dark?1:0;
  }
  for(let i=0;i<15;i++){
    const dark=((bits>>i)&1)===1;
    if(i<8)m[8][n-i-1]=dark?1:0;
    else if(i<9)m[8][15-i-1+1]=dark?1:0;
    else m[8][15-i-1]=dark?1:0;
  }
  m[n-8][8]=1;
}
function penalty(m,n){
  let p=0;
  /* ٥ وحدات متتالية بنفس اللون في صف أو عمود */
  for(let r=0;r<n;r++){
    let run=1;
    for(let c=1;c<n;c++){
      if(m[r][c]===m[r][c-1])run++;else{if(run>=5)p+=3+run-5;run=1}
    }
    if(run>=5)p+=3+run-5;
  }
  for(let c=0;c<n;c++){
    let run=1;
    for(let r=1;r<n;r++){
      if(m[r][c]===m[r-1][c])run++;else{if(run>=5)p+=3+run-5;run=1}
    }
    if(run>=5)p+=3+run-5;
  }
  /* مربعات ٢×٢ */
  for(let r=0;r<n-1;r++)for(let c=0;c<n-1;c++){
    const v=m[r][c];
    if(v===m[r][c+1]&&v===m[r+1][c]&&v===m[r+1][c+1])p+=3;
  }
  /* نمط ١:١:٣:١:١ */
  const pat=[1,0,1,1,1,0,1];
  const check=(get)=>{
    for(let i=0;i+6<n;i++){
      let ok=true;
      for(let j=0;j<7;j++)if(get(i+j)!==pat[j]){ok=false;break}
      if(ok){
        let before=true,after=true;
        for(let j=1;j<=4;j++){if(i-j<0)break;if(get(i-j)!==0){before=false;break}}
        for(let j=7;j<=10;j++){if(i+j>=n)break;if(get(i+j)!==0){after=false;break}}
        if(before||after)p+=40;
      }
    }
  };
  for(let r=0;r<n;r++)check(i=>m[r][i]);
  for(let c=0;c<n;c++)check(i=>m[i][c]);
  /* نسبة الغامق */
  let dark=0;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)dark+=m[r][c]?1:0;
  const ratio=Math.abs(dark*100/(n*n)-50);
  p+=Math.floor(ratio/5)*10;
  return p;
}

export function qrMatrix(text){
  const bytes=Array.from(Buffer.from(String(text),'utf8'));
  let v=0;
  for(let i=1;i<=10;i++){if(8+((i<10)?8:16)+bytes.length*8<=dataCodewords(i)*8){v=i;break}}
  if(!v)throw new Error('qr: text too long');
  const data=interleave(bitStream(bytes,v),v);
  let best=null,bestP=Infinity;
  for(let mask=0;mask<8;mask++){
    const mx=newMatrix(v);
    reserveFormat(mx,v);
    placeData(mx,data,mask);
    putFormat(mx,mask);
    if(v>=7){
      const vb=bchVersion(v);
      for(let i=0;i<18;i++){
        const dark=((vb>>i)&1)===1;
        mx.m[Math.floor(i/3)][i%3+mx.n-11]=dark?1:0;
        mx.m[i%3+mx.n-11][Math.floor(i/3)]=dark?1:0;
      }
    }
    const p=penalty(mx.m,mx.n);
    if(p<bestP){bestP=p;best={m:mx.m,n:mx.n,v,mask}}
  }
  return best;
}

/* SVG: وحدات غامقة بس، مع الهامش الأبيض (٤ وحدات) اللي القارئ بيحتاجه */
export function qrSvg(text,{margin=4,dark='#0d2b1c',light='#ffffff'}={}){
  const {m,n}=qrMatrix(text);
  const size=n+margin*2;
  let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(m[r][c])d+='M'+(c+margin)+' '+(r+margin)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges" role="img" aria-label="QR">'
    +'<rect width="'+size+'" height="'+size+'" fill="'+light+'"/>'
    +'<path fill="'+dark+'" d="'+d+'"/></svg>';
}
