/* يبني صفحة المرحلة ٢: نفس الصفحة المقسمة، بس المحرك بيتشال من جواها
   ويحل محله جدول ثابت + كلاينت السلك. الشكل نفسه ما بيتلمسش. */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const SRC = path.join(ROOT, 'crit-0.9.13-split.html');
const OUT = path.join(ROOT, 'crit-0.9.13-net.html');
require(path.join(ROOT, 'src/engine.js'));
const E = globalThis.CritEngine;

const tables = {COL:E.COL, HELP:E.HELP, SET_LEN:E.SET_LEN, MAX_ROUNDS:E.MAX_ROUNDS,
  EV:E.EV.map(e=>({img:e.img,p:e.p,t:e.t,sub:e.sub||null,ok:!!e.ok}))};

const shim = `
/* الجداول الثابتة بس: المحرك نفسه مش في الصفحة دي — هو على السلك */
window.CritEngine=(function(t){
  const better=(x,y)=>((y.ev||0)-(x.ev||0))||((y.cl||0)-(x.cl||0));
  return {COL:t.COL,HELP:t.HELP,EV:t.EV,SET_LEN:t.SET_LEN,MAX_ROUNDS:t.MAX_ROUNDS,
    better, canAct:()=>false, canDouble:()=>false, canRisk:()=>false,
    state:()=>null, snapshot:()=>null, stop(){}, setController(){return false},
    start(){return Promise.resolve(null)}, emitted:()=>[]};
})(${JSON.stringify(tables)});`;

const client = fs.readFileSync(path.join(ROOT,'src/net/client.js'),'utf8');
let page = fs.readFileSync(SRC,'utf8');

const engOpen = page.indexOf('<script id="engine">');
if(engOpen<0) throw new Error('no engine tag');
const engEnd = page.indexOf('</script>', engOpen) + '</script>'.length;
page = page.slice(0,engOpen) + '<script id="wire">' + shim + '\n</script>' + page.slice(engEnd);

const drvOpen = page.indexOf('<script id="driver">');
if(drvOpen<0) throw new Error('no driver tag');
/* الصفحة المقسمة بقت فيها العميل؛ صفحة الطاولة بتخلّيه يوصّل لوحده.
   العلم لازم يتحط **قبل** سكربت العميل، وإلا العميل بيقراه فاضي. */
if(page.indexOf('CRIT_AUTO_NET=1')<0){
  const at=page.indexOf('<script id="netclient">');
  page = page.slice(0,at) + '<script>window.CRIT_AUTO_NET=1;</script>\n' + page.slice(at);
}
if(page.indexOf('<script id="netclient">')<0){
  page = page.slice(0,drvOpen) + '<script>window.CRIT_AUTO_NET=1;</script>\n<script id="netclient">\n'+client+'\n</script>\n' + page.slice(drvOpen);
}

fs.writeFileSync(OUT,page);
fs.writeFileSync(path.join(ROOT,'crit.html'),page);
console.log(OUT, page.length, 'bytes');
