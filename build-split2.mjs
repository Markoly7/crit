/* يعيد بناء الصفحة المقسمة من نسخة المرحلة ١: نفس التبويبات، محتوى جديد
   للمحرك والسائق (الاتنين اتلمسوا في المرحلة ٢: المحرك دفع صورتين، والسائق بقى يشوف السلك). */
import fs from 'fs';
import path from 'path';
const ROOT = path.dirname(new URL(import.meta.url).pathname);
let page = fs.readFileSync(path.join(ROOT,'crit-0.9.13-split-phase1.html'),'utf8');
const put = (id, code) => {
  const at = page.indexOf('<script id="'+id+'">');
  if(at<0) throw new Error('no '+id+' tag');
  const end = page.indexOf('</script>',at) + '</script>'.length;
  page = page.slice(0,at) + '<script id="'+id+'">\n' + code + '\n</script>' + page.slice(end);
};
put('engine', fs.readFileSync(path.join(ROOT,'src/engine.js'),'utf8'));
put('driver', fs.readFileSync(path.join(ROOT,'src/driver.js'),'utf8'));
/* عميل الشبكة بيتحط في الصفحة المستقرة كمان، بس نايم: بيوصّل بس لما
   اللاعب يختار «أونلاين». مفيش أي اتصال وقت التحميل. */
const client=fs.readFileSync(path.join(ROOT,'src/net/client.js'),'utf8');
page=page.replace('<script id="driver">',
  '<script id="netclient">\n'+client+'\n</script>\n<script>window.CRIT_SERVER=window.CRIT_SERVER||"";</script>\n<script id="driver">');
fs.writeFileSync(path.join(ROOT,'crit-0.9.13-split.html'),page);
console.log('split rebuilt', page.length);
