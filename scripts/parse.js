// Разбирает HTML-экспорт чата Telegram Desktop в data/messages.json (без повторов, по времени).
// node parse.js ПАПКА_ДАННЫХ ПАПКА_ЭКСПОРТА [ещё папки экспорта...]
// Имена и год берёт из ПАПКА_ДАННЫХ/config.json. Если файла нет, печатает авторов и годы и выходит.
const fs=require('fs'),path=require('path');
const [,,outDir,...dirs0]=process.argv;const dirs=dirs0.map(d=>path.resolve(d)); // полные пути: скрипты потом запускают из других папок
if(!outDir||!dirs.length){console.log('node parse.js ПАПКА_ДАННЫХ ПАПКА_ЭКСПОРТА [...]');process.exit(1)}
const cfgFile=path.join(outDir,'config.json');const C=fs.existsSync(cfgFile)?JSON.parse(fs.readFileSync(cfgFile,'utf8')):null;
const num=f=>+((f.match(/\d+/)||[1])[0]);
const dec=s=>s.replace(/\r?\n/g,'').replace(/<br\s*\/?>/g,'\n').replace(/<[^>]+>/g,'').replace(/&#(\d+);/g,(_,c)=>String.fromCodePoint(+c)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
const low=s=>String(s||'').toLowerCase();
const whoOf=from=>{if(!C)return from;for(const k of ['A','B']){const ms=[].concat(C[k].match||C[k].name);if(ms.some(x=>low(from).includes(low(x))))return k}return from};
const seen=new Set(),out=[],authors={},years={};
for(const dir of dirs){let from=null;
 const files=fs.readdirSync(dir).filter(f=>/^messages\d*\.html$/.test(f)).sort((a,b)=>num(a)-num(b));
 if(!files.length)console.log('нет messages*.html в',dir,'— нужен экспорт в формате HTML');
 for(const f of files){
  const h=fs.readFileSync(path.join(dir,f),'utf8');
  for(const p of h.split(/<div class="message /).slice(1)){
   if(p.startsWith('service'))continue;
   const id=+(p.match(/id="message(-?\d+)"/)||[])[1];
   const joined=p.startsWith('default clearfix joined');
   const fr=p.match(/<div class="from_name">\s*([\s\S]*?)<\/div>/); if(fr&&!joined)from=dec(fr[1].split('<span class="date')[0]);
   const d=p.match(/class="pull_right date details" title="(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d:\d\d)/);
   if(!d||seen.has(id))continue; seen.add(id);
   authors[from]=(authors[from]||0)+1;years[d[3]]=(years[d[3]]||0)+1;
   const m={id,t:`${d[3]}-${d[2]}-${d[1]}T${d[4]}`,who:whoOf(from)};
   const body=p.split('<span class="reactions">')[0];
   const text=[...body.matchAll(/<div class="text">([\s\S]*?)<\/div>/g)].map(x=>dec(x[1])).join('\n'); if(text)m.text=text;
   const fw=body.match(/<div class="forwarded body">[\s\S]*?<div class="from_name">\s*([\s\S]*?)(?:<span|<\/div>)/); if(body.includes('forwarded body'))m.fwd=fw?dec(fw[1]):'?';
   const rp=body.match(/go_to_message(\d+)/); if(rp)m.reply=+rp[1];
   const st=(body.match(/<div class="status details">\s*([\s\S]*?)<\/div>/)||[])[1]; const s=st&&dec(st).match(/(?:(\d+):)?(\d+):(\d+)/);
   const vd=(body.match(/<div class="video_duration">\s*(?:<span>)?\s*([\d:]+)/)||[])[1]; const s2=vd&&vd.match(/(?:(\d+):)?(\d+):(\d+)/);
   const ss=s||s2; const sec=ss?(+ss[1]||0)*3600+ +ss[2]*60+ +ss[3]:0;
   const title=dec((body.match(/<div class="title bold">\s*([\s\S]*?)<\/div>/)||[,''])[1]);
   const href=(body.match(/class="(?:media clearfix|photo_wrap|video_file_wrap|sticker_wrap|animated_wrap)[^"]*" href="([^"]+)"/)||[])[1];
   const file=href&&!/^https?:/.test(href)?path.join(dir,decodeURIComponent(href)):undefined;
   let k; if(/media_voice_message/.test(body))k='voice'; else if(title==='Video message')k='round'; else if(/photo_wrap/.test(body)||title==='Photo')k='photo'; else if(/video_file_wrap/.test(body)||title==='Video file')k='video'; else if(title==='Sticker'||/sticker_wrap/.test(body))k='sticker'; else if(title==='Animation'||/animated_wrap/.test(body))k='gif'; else if(/media_call/.test(body))k='call'; else if(/media_audio_file/.test(body))k='audio'; else if(/media_file/.test(body))k='file';
   if(k){m.kind=k; if(sec)m.sec=sec; if(file&&fs.existsSync(file))m.file=file; if(k==='file'||k==='audio')m.name=title; if(k==='call')m.call=dec(st||'')}
   const rs=[...p.matchAll(/<span class="reaction[^"]*">\s*<span class="emoji">\s*([\s\S]*?)<\/span>([\s\S]*?)(?=<span class="reaction[ "]|$)/g)].map(x=>({e:dec(x[1]),by:[...x[2].matchAll(/title="([^"]+)"/g)].map(y=>whoOf(y[1]))})); if(rs.length)m.react=rs;
   out.push(m);
 }}}
if(!C){console.log('Авторы:',authors,'\nГоды:',years,'\nСоздайте',cfgFile,'(формат в references/data-formats.md) и запустите снова.');process.exit(0)}
const year=String(C.year||'');const res=out.filter(m=>!year||m.t.startsWith(year)).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:a.id-b.id);
if(!res.length){console.log('За',year,'сообщений нет. Годы в экспорте:',years);process.exit(1)}
fs.writeFileSync(path.join(outDir,'messages.json'),JSON.stringify(res));
const strange=[...new Set(res.filter(m=>m.who!=='A'&&m.who!=='B').map(m=>m.who))];
const c={};for(const m of res){c[m.who]??={};c[m.who].all=(c[m.who].all||0)+1;const k=(m.fwd?'fwd ':'')+(m.kind||(m.text?'text':'пусто'));c[m.who][k]=(c[m.who][k]||0)+1}
console.log('сообщений',res.length,'с',res[0].t,'по',res.at(-1).t);console.table(c);
const v=res.filter(m=>['voice','round','video'].includes(m.kind));
console.log('голосовые, кружки и видео:',v.length,'; файлы есть у',v.filter(m=>m.file).length,'; минут с файлами',Math.round(v.filter(m=>m.file).reduce((a,m)=>a+(m.sec||0),0)/60));
const noFile={};for(const m of res)if(m.kind&&!m.file&&['photo','voice','round','video'].includes(m.kind)){const k=m.t.slice(0,7)+' '+m.kind;noFile[k]=(noFile[k]||0)+1}
if(Object.keys(noFile).length)console.log('нет файла (экспорт без медиа или ограничение размера):',noFile);
if(strange.length)console.log('ВНИМАНИЕ: авторы не опознаны, поправьте match в config.json:',strange);
