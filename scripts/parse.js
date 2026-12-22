// Разбирает HTML-экспорт чата Telegram Desktop в data/messages.json (без повторов, по времени).
// node parse.js ПАПКА_ДАННЫХ ПАПКА_ЭКСПОРТА [ещё папки экспорта...]
// Имена и год берёт из ПАПКА_ДАННЫХ/config.json. Если файла нет, печатает авторов и годы и выходит.
// Подходит личный чат и группа. Кого нет в config.json, получает букву O и своё имя в поле from.
// Служебные строки (новое название группы, кто пришёл и ушёл) идут в service.json.
const fs=require('fs'),path=require('path');
const [,,outDir,...dirs0]=process.argv;const dirs=dirs0.map(d=>path.resolve(d)); // полные пути: скрипты потом запускают из других папок
if(!outDir||!dirs.length){console.log('node parse.js ПАПКА_ДАННЫХ ПАПКА_ЭКСПОРТА [...]');process.exit(1)}
const cfgFile=path.join(outDir,'config.json');const C=fs.existsSync(cfgFile)?JSON.parse(fs.readFileSync(cfgFile,'utf8')):null;
const num=f=>+((f.match(/\d+/)||[1])[0]);
const dec=s=>s.replace(/\r?\n/g,'').replace(/<br\s*\/?>/g,'\n').replace(/<[^>]+>/g,'').replace(/&#(\d+);/g,(_,c)=>String.fromCodePoint(+c)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
const low=s=>String(s||'').toLowerCase();
const P=C&&require('./people.js')(C);
// сначала точное имя, потом целое слово, чтобы «Аня» не забрала сообщения «Тани»; часть слова — только в чате двоих
const word=(a,b)=>` ${a.replace(/[^\p{L}\p{N}]+/gu,' ').trim()} `.includes(` ${b.replace(/[^\p{L}\p{N}]+/gu,' ').trim()||'?'} `);
const memo={};const whoOf=from=>{if(!C)return from;if(from in memo)return memo[from];const f=low(from);
 for(const ok of [x=>f===x,x=>word(f,x),...(P.duo?[x=>f.includes(x)]:[])])for(const p of P.people)if([].concat(p.match||p.name).some(x=>ok(low(x))))return memo[from]=p.key;
 return memo[from]='O'};
const seen=new Set(),ids=new Set(),out=[],service=[],authors={},years={};
for(const dir of dirs){let from=null,last=null;
 const files=fs.readdirSync(dir).filter(f=>/^messages\d*\.html$/.test(f)).sort((a,b)=>num(a)-num(b));
 if(!files.length)console.log('нет messages*.html в',dir,'— нужен экспорт в формате HTML');
 for(const f of files){
  const h=fs.readFileSync(path.join(dir,f),'utf8');
  for(const p of h.split(/<div class="message /).slice(1)){
   let id=+(p.match(/id="message(-?\d+)"/)||[])[1];
   if(p.startsWith('service')){const s=dec((p.match(/<div class="body details">([\s\S]*?)<\/div>/)||[,''])[1]);const dd=id<0&&Date.parse(s+' UTC');if(dd){const t=new Date(dd).toISOString().slice(0,19);if(!last||t>last)last=t} // строка с датой
    if(id>0&&s&&last&&!seen.has('s'+id+s)){seen.add('s'+id+s);service.push({t:last,text:s})}continue}
   const joined=p.startsWith('default clearfix joined');
   const fr=p.match(/<div class="from_name">\s*([\s\S]*?)<\/div>/); if(fr&&!joined)from=dec(fr[1].split('<span class="date')[0]).replace(/\s+via @\w+$/,'')||'Удалённый аккаунт';
   const d=p.match(/class="pull_right date details" title="(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d:\d\d)/);
   if(!d)continue; last=`${d[3]}-${d[2]}-${d[1]}T${d[4]}`; if(seen.has(id+last))continue; seen.add(id+last);
   while(ids.has(id))id+=1e9; ids.add(id); // группа переехала в супергруппу: номера в двух экспортах совпадают, а сообщения разные
   authors[from]=(authors[from]||0)+1;years[d[3]]=(years[d[3]]||0)+1;
   const m={id,t:last,who:whoOf(from)};if(m.who==='O')m.from=from;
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
   const rs=[...p.matchAll(/<span class="reaction[^"]*">\s*<span class="emoji">\s*([\s\S]*?)<\/span>([\s\S]*?)(?=<span class="reaction[ "]|$)/g)].map(x=>({e:dec(x[1]),by:[...x[2].matchAll(/title="([^"]+)"/g)].map(y=>whoOf(dec(y[1]))),n:+(x[2].match(/class="count">\s*(\d+)/)||[])[1]||undefined})); if(rs.length)m.react=rs;
   out.push(m);
 }}}
if(!C){console.log('Авторы, самые активные сверху:',Object.fromEntries(Object.entries(authors).sort((a,b)=>b[1]-a[1])),'\nГоды:',years,'\nСоздайте',cfgFile,'(формат в references/data-formats.md) и запустите снова.');process.exit(0)}
const year=String(C.year||'');const res=out.filter(m=>!year||m.t.startsWith(year)).sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:a.id-b.id);
if(!res.length){console.log('За',year,'сообщений нет. Годы в экспорте:',years);process.exit(1)}
fs.writeFileSync(path.join(outDir,'messages.json'),JSON.stringify(res));
fs.writeFileSync(path.join(outDir,'service.json'),JSON.stringify(service.filter(m=>!year||m.t.startsWith(year))));
const rest={};for(const m of res)if(m.who==='O')rest[m.from]=(rest[m.from]||0)+1;
const c={};for(const m of res){const w=P.NAME[m.who];c[w]??={};c[w].all=(c[w].all||0)+1;const k=(m.fwd?'fwd ':'')+(m.kind||(m.text?'text':'пусто'));c[w][k]=(c[w][k]||0)+1}
console.log('сообщений',res.length,'с',res[0].t,'по',res.at(-1).t);console.table(c);
const v=res.filter(m=>['voice','round','video'].includes(m.kind));
console.log('голосовые, кружки и видео:',v.length,'; файлы есть у',v.filter(m=>m.file).length,'; минут с файлами',Math.round(v.filter(m=>m.file).reduce((a,m)=>a+(m.sec||0),0)/60));
const noFile={};for(const m of res)if(m.kind&&!m.file&&['photo','voice','round','video'].includes(m.kind)){const k=m.t.slice(0,7)+' '+m.kind;noFile[k]=(noFile[k]||0)+1}
if(Object.keys(noFile).length)console.log('нет файла (экспорт без медиа или ограничение размера):',noFile);
for(const p of P.people)if(!res.some(m=>m.who===p.key))console.log('ВНИМАНИЕ: у участника',p.name,'нет сообщений, проверьте match в config.json');
if(Object.keys(rest).length)console.log(P.duo?'ВНИМАНИЕ: авторы не опознаны, поправьте match в config.json:':`Под именем «${P.NAME.O}» идут:`,rest);
