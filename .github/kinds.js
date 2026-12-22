// Проверка на двух выдуманных группах: друзья и рабочий чат. Голосовые и фото проверяет smoke.sh.
// node .github/kinds.js ПАПКА_СКИЛЛА [ПАПКА_РЕЗУЛЬТАТА — тогда страницы останутся для просмотра]
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const SK=path.resolve(process.argv[2]),keep=process.argv[3],T=keep?path.resolve(keep):fs.mkdtempSync(path.join(os.tmpdir(),'yr-'));
const ok=(c,m)=>{if(!c){console.error('ОШИБКА:',m);process.exit(1)}};
const run=(s,...a)=>{const r=spawnSync(process.execPath,[path.join(SK,'scripts',s),...a],{encoding:'utf8'});return{out:r.stdout+r.stderr,code:r.status}};
const must=(s,...a)=>{const r=run(s,...a);ok(!r.code,s+'\n'+r.out);return r.out};
let seed=7;const rnd=n=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return Math.floor(((t^t>>>14)>>>0)/4294967296*n)}; // одинаковые числа при каждом запуске

// --- экспорт в том виде, в каком его пишет Telegram Desktop
const p2=x=>String(x).padStart(2,'0');
const msg=(id,t,from,text,x={})=>`<div class="message default clearfix" id="message${id}">
<div class="body">
<div class="pull_right date details" title="${t.slice(8,10)}.${t.slice(5,7)}.${t.slice(0,4)} ${t.slice(11)} UTC+03:00">${t.slice(11,16)}</div>
<div class="from_name">
${from}${x.bot?` <span class="details"> via @${x.bot}</span>`:''}
</div>
${x.reply?`<div class="reply_to details">
In reply to <a href="#go_to_message${x.reply}" onclick="return GoToMessage(${x.reply})">this message</a>
</div>
`:''}<div class="text">
${text}
</div>
${x.react?`<span class="reactions">
<span class="reaction">
<span class="emoji">
😂
</span>
<span class="count">
${x.react}
</span>
</span>
</span>
`:''}</div>
</div>`;
const service=(id,text)=>`<div class="message service" id="message${id}">
<div class="body details">
${text}
</div>
</div>`;
const write=(dir,a)=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'messages.html'),`<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body><div class="history">\n${a.join('\n')}\n</div></body></html>`)};
// год болтовни: чем раньше человек в списке, тем чаще пишет; script — важные реплики по датам
const year=(people,phrases,script,hours)=>{const a=[];let id=100;
  for(let d=0;d<365;d++){const day=new Date(Date.UTC(2025,0,1+d)),k=day.toISOString().slice(0,10),L=(script[k]||[]).map((s,i)=>[`${p2(12+(i/60|0))}:${p2(i%60)}:00`,...s]);
    if(!hours.week||day.getUTCDay()%6)for(let i=0;i<rnd(14);i++){const w=Math.min(rnd(people.length),rnd(people.length)),own=phrases[people[w]]||phrases.all;L.push([`${p2(hours.from+rnd(hours.to-hours.from))}:${p2(rnd(60))}:${p2(rnd(60))}`,people[w],(rnd(3)?phrases.all:own)[rnd((rnd(3)?phrases.all:own).length)]||phrases.all[0]])}
    a.push(service(-1-d,`${+k.slice(8)} ${day.toLocaleString('en',{month:'long',timeZone:'UTC'})} 2025`));
    for(const [t,from,text,x] of L.sort((a,b)=>a[0]<b[0]?-1:1))a.push(from===null?service(++id,text):msg(++id,`${k}T${t}`,from,text,x))}
  return a};

// --- 1. друзья: восемь человек, «Аня» и «Таня» рядом, двое в config.json не названы
const FR=['Таня Котова','Аня','Родион','Глаша','Ярослав','Варвара','Витя Дальний','Редкий Гость'];
const fr=year(FR,{all:['кто сегодня идёт?','я за','ахахаха','давайте в субботу','не могу, работа','ору','ладно, уговорили','где встречаемся?'],'Родион':['плов сам себя не сварит','казан беру','плов'],'Варвара':['настолки у меня','кубики нашлись','настолки'],'Аня':['удочка моя','удочка сохнет']},{
  '2025-05-10':[['Родион','я забыл казан'],['Варвара','Родион. Ты вёз ТОЛЬКО казан.'],['Ярослав','😂😂😂',{react:6}],['Редкий Гость','варим в тазу']],
  '2025-05-11':[[null,'Варвара changed group title to «Казан не забыт»']],
  '2025-08-02':[['Аня','удочка уплыла',{react:5}],['Глаша','в каком смысле уплыла'],['Аня','в прямом. По реке.']]},{from:9,to:24});
fr.push(msg(99001,'2025-12-30T20:00:00','Глаша','картинка дня',{bot:'pic'}));
// --- 2. рабочий чат: суммы, ссылка, пароль и клиент не должны попасть на страницу
const WK=['Ольга Мирная','Тихон Громов','Инна','Руслан','Стажёр Костя'];
const wk=year(WK,{all:['принято','посмотрю после обеда','созвон в 11','готово, проверьте','кто сегодня дежурит?','поправил'],'Тихон Громов':['сборка упала','сборка зелёная'],'Инна':['макет обновила','макет в папке']},{
  '2025-03-14':[['Ольга Мирная','запускаемся сегодня'],['Тихон Громов','выкатил, полёт нормальный',{react:4}]],
  '2025-06-20':[['Ольга Мирная','клиент Ромашка-Строй подписал на 1 200 000 руб'],['Руслан','доступ: https://panel.example.com пароль Leto2025!']],
  '2025-10-03':[['Стажёр Костя','я нажал не ту кнопку'],['Инна','какую'],['Стажёр Костя','красную']]},{from:9,to:19,week:1});

const make=(name,exp,cfg,note,edit)=>{const D=path.join(T,name,'data'),E=path.join(T,name,'export'),W=path.join(T,name,'work');
  fs.mkdirSync(path.join(D,'notes'),{recursive:true});fs.mkdirSync(path.join(W,'media'),{recursive:true});write(E,exp);const J=(f,x)=>fs.writeFileSync(path.join(D,f),JSON.stringify(x));
  ok(/Авторы/.test(must('parse.js',D,E)),'первый запуск не показал авторов');
  J('config.json',cfg);must('parse.js',D,E);must('stats.js',D);must('chunks.js',D,path.join(W,'chunks'));
  for(const m in note)J(`notes/${m}.json`,note[m]);J('edit.json',edit);
  const page=path.join(W,'page.html'),want=path.join(W,'want.json');must('build.js',D,path.join(W,'media'),want,'--want');must('build.js',D,path.join(W,'media'),page);
  const v=run('verify.js',D,page,want);ok(!v.code,name+': verify.js\n'+v.out);
  const R=f=>JSON.parse(fs.readFileSync(path.join(D,f),'utf8'));
  return{D,W,page,want,J,M:R('messages.json'),S:R('stats.json'),html:fs.readFileSync(page,'utf8'),chunk:f=>fs.readFileSync(path.join(W,'chunks',f),'utf8')}};

const f=make('friends',fr,{year:2025,kind:'friends',title:'Казан не забыт',others:'Остальные',people:FR.slice(0,6).map(n=>({name:n.split(' ')[0]}))},
 {'05':{summary:'Май прошёл у огня.',events:[{date:'2025-05-10',title:'Казан',story:'Родион вёз на дачу одну вещь и забыл её дома. Плов варили в тазу.',weight:3}],funny:[{date:'2025-05-10',title:'Только казан',score:9,lines:[{who:'C',text:'я забыл казан'},{who:'F',text:'Родион. Ты вёз ТОЛЬКО казан.'},{who:'O',name:'Редкий Гость',text:'варим в тазу'}]}],lore:[{name:'Вёз только казан',meaning:'Человек забыл единственное, что ему поручили.'}]},
  '08':{summary:'Август достался реке.',events:[{date:'2025-08-02',title:'Удочка уплыла',story:'Аня оставила удочку у воды, и ночью вода поднялась.',weight:3}]}},
 {cover:{sub:'Год, когда мы научились проверять багажник.'},cards:[{k:'Участников',v:'8',t:'Шестеро пишут почти каждый день.',c:'K'},{k:'Самый голосистый',v:'Таня',t:'Чаще всех пишет в чат.',c:'A'},{k:'Плов',v:'Родион',t:'Вспоминал о нём чаще остальных.',c:'C'}],awards:[{t:'Забывчивость года',who:'C',w:'Родион',d:'За казан.'},{t:'Появление года',w:'Редкий Гость',d:'За таз.'}],finale:['До встречи у огня.',{who:'F',text:'казан проверили?'}]});
const cnt=n=>fr.filter(x=>x.includes(`from_name">\n${n}\n`)).length;
ok(f.S.byWho.B===cnt('Аня')&&f.S.byWho.A===cnt('Таня Котова'),'сообщения Ани и Тани перепутаны');
ok(f.S.byWho.O===cnt('Витя Дальний')+cnt('Редкий Гость')&&f.S.members===8,'остальные участники посчитаны неверно');
ok(f.M.at(-1).who==='D'||f.M.some(m=>m.id===99001&&m.who==='D'),'сообщение через бота потеряло автора');
ok(f.S.topReact[0][3]===6,'реакции группы не посчитаны');
ok(/РЕДКИЙ ГОСТЬ: варим/.test(f.chunk('05.txt'))&&/\[служебное\].*Казан не забыт/.test(f.chunk('05.txt')),'в кусках нет имени участника или нового названия группы');
ok(f.html.includes('class="nm O">Редкий Гость<')&&f.html.includes('Кто сколько написал')&&!/undefined|NaN/.test(f.html.replace(/<(script|style)[^]*?<\/\1>/g,'')),'страница группы собрана неверно');

const w=make('work',wk,{year:2025,kind:'work',title:'Команда сайта',people:WK.map(n=>({name:n.replace('Стажёр ','').split(' ')[0],match:[n]}))},
 {'03':{summary:'В марте команда запустила сайт.',events:[{date:'2025-03-14',title:'Запуск',story:'Тихон выкатил новую версию в пятницу, и она не упала.',weight:3}]},'10':{summary:'Осень проверила всех на внимательность.',events:[{date:'2025-10-03',title:'Красная кнопка',story:'Костя нажал не ту кнопку, и отдел час пил чай.',weight:3}]}},
 {cover:{sub:'Год запусков.'},hideWords:['Ромашка-Строй'],lists:{projects:[{name:'Сайт.',who_is:'Запущен в марте.'}],decisions:['По пятницам не выкатываем.']},awards:[{t:'Кнопка года',who:'E',w:'Костя',d:'Теперь на ней крышка.'}]});
ok(!('loveYou' in w.S.counts)&&w.S.weekday[5]+w.S.weekday[6]===0,'цифры рабочего чата неверны');
ok(w.html.includes('Проекты года')&&w.html.includes('Решения года'),'нет проектов и решений');
// проверка должна ловить суммы, ссылки, пароли и клиентов
w.J('edit.json',{hideWords:['Ромашка-Строй'],cover:{sub:'Ромашка-Строй, 1 200 000 руб, panel.example.com, Leto2025!'}});must('build.js',w.D,path.join(w.W,'media'),path.join(w.W,'bad.html'));
const v=run('verify.js',w.D,path.join(w.W,'bad.html'),w.want);ok(v.code===1&&['сумма','ссылка','hideWords','пароли'].every(x=>new RegExp('НЕТ[^\\n]*'+x).test(v.out)),'verify.js пропустил рабочие данные\n'+v.out);
for(const s of ['Ромашкой-Строй','1,2 млн','1 200 000','Leto2025']){w.J('edit.json',{hideWords:['Ромашк'],cover:{sub:s}});must('build.js',w.D,path.join(w.W,'media'),path.join(w.W,'bad.html'));ok(run('verify.js',w.D,path.join(w.W,'bad.html'),w.want).code===1,'verify.js пропустил «'+s+'»')}
// noRank прячет числа по людям; месяц только с вступлением остаётся; ссылки календаря ведут на главы
w.J('edit.json',{noRank:true,months:{7:{title:'Тихий июль'}}});must('build.js',w.D,path.join(w.W,'media'),path.join(w.W,'nr.html'));const q=fs.readFileSync(path.join(w.W,'nr.html'),'utf8');
ok(!q.includes('Кто сколько написал')&&!q.includes('<th>Ольга')&&q.includes('<th>Всего')&&q.includes('Тихий июль'),'noRank или глава без событий');
ok([...q.matchAll(/href="#(m\d+)"/g)].every(x=>q.includes(`id="${x[1]}"`)),'ссылка календаря никуда не ведёт');
console.log('ГРУППЫ: ПРОВЕРКА ПРОЙДЕНА');
if(!keep)fs.rmSync(T,{recursive:true,force:true});else console.log(f.page+'\n'+w.page);
