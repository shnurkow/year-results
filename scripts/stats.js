// Цифры года для карточек и графиков. node stats.js ПАПКА_ДАННЫХ
// Вход: messages.json, config.json, voice.jsonl (если уже есть), words.json (свои словечки, если есть).
// Выход: stats.json. Короткая сводка печатается на экран.
const fs=require('fs'),path=require('path');const dir=process.argv[2];
const J=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));const has=f=>fs.existsSync(path.join(dir,f));
const M=J('messages.json');const C=J('config.json'),P=require('./people.js')(C);const W=[...P.keys,...(!P.duo&&M.some(m=>m.who==='O')?['O']:[])]; // O — остальные участники группы
const zero=()=>Object.fromEntries(W.map(w=>[w,0]));const sum=o=>W.reduce((s,w)=>s+o[w],0);const au=m=>m.from||m.who;
const V=new Map();if(has('voice.jsonl'))for(const l of fs.readFileSync(path.join(dir,'voice.jsonl'),'utf8').split('\n'))if(l.trim()){try{const x=JSON.parse(l);V.set(x.id,x.text||'')}catch{}}
const S={};const by=f=>Object.fromEntries(W.map(w=>[w,f(M.filter(m=>m.who===w))]));
const day=m=>m.t.slice(0,10),mon=m=>m.t.slice(0,7),ts=m=>Date.parse(m.t+'Z')/1000;
const own=M.filter(m=>!m.fwd);const T=m=>((m.text||'')+' '+(V.get(m.id)||'')).trim();
const wc=s=>(s.match(/[а-яёa-z]+/gi)||[]).length;
S.total=M.length;S.first=M[0].t;S.last=M.at(-1).t;S.byWho=by(a=>a.length);
S.kinds=by(a=>{const c={};for(const m of a){const k=m.fwd?'fwd':(m.kind||'text');c[k]=(c[k]||0)+1}return c});
S.chars=by(a=>a.filter(m=>!m.fwd&&m.text).reduce((s,m)=>s+m.text.length,0));
S.wordsText=by(a=>a.filter(m=>!m.fwd).reduce((s,m)=>s+wc(m.text||''),0));
S.wordsVoice=by(a=>a.filter(m=>!m.fwd).reduce((s,m)=>s+wc(V.get(m.id)||''),0));
S.sec={voice:by(a=>a.filter(m=>!m.fwd&&m.kind==='voice').reduce((s,m)=>s+(m.sec||0),0)),round:by(a=>a.filter(m=>!m.fwd&&m.kind==='round').reduce((s,m)=>s+(m.sec||0),0))};
S.months={};for(const m of M){const k=S.months[mon(m)]??={...zero(),voice:0,round:0,photo:0,days:new Set()};if(m.who in k)k[m.who]++;k.days.add(day(m));if(!m.fwd&&(m.kind==='voice'||m.kind==='round'))k[m.kind]+=m.sec||0;if(m.kind==='photo')k.photo++}
for(const k in S.months)S.months[k].days=S.months[k].days.size;
const D={};for(const m of M){const x=D[day(m)]??=zero();if(m.who in x)x[m.who]++}S.days=D;
const dl=Object.keys(D).sort();S.activeDays=dl.length;S.topDays=dl.map(d=>[d,sum(D[d])]).sort((a,b)=>b[1]-a[1]).slice(0,10);
S.silentDays=[];for(let t=Date.parse(dl[0]);t<=Date.parse(dl.at(-1));t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!D[d])S.silentDays.push(d)}
let best=[0],cur=[1,dl[0]];for(let i=1;i<dl.length;i++){if(Date.parse(dl[i])-Date.parse(dl[i-1])===864e5)cur[0]++;else{if(cur[0]>best[0])best=[...cur,dl[i-1]];cur=[1,dl[i]]}}if(cur[0]>best[0])best=[...cur,dl.at(-1)];S.streak=best;
S.gaps=M.slice(1).map((m,i)=>[Math.round((ts(m)-ts(M[i]))/360)/10,M[i].t,m.t,m.who]).sort((a,b)=>b[0]-a[0]).slice(0,10);
S.hour=by(a=>{const h=Array(24).fill(0);for(const m of a)h[+m.t.slice(11,13)]++;return h});
// кто пишет первым и последним за день (день начинается в 5 утра)
S.firstOfDay=zero();S.lastOfDay=zero();const L={};for(const m of M){const d=new Date(Date.parse(m.t+'Z')-5*36e5).toISOString().slice(0,10);(L[d]??=[m,m])[1]=m}for(const d in L){if(L[d][0].who in S.firstOfDay)S.firstOfDay[L[d][0].who]++;if(L[d][1].who in S.lastOfDay)S.lastOfDay[L[d][1].who]++}
// скорость ответа: смена автора, пауза меньше 6 часов
S.replyMedianSec=Object.fromEntries(W.map(w=>{const r=[];for(let i=1;i<M.length;i++)if(M[i].who===w&&au(M[i-1])!==au(M[i])){const g=ts(M[i])-ts(M[i-1]);if(g<21600)r.push(g)}r.sort((a,b)=>a-b);return[w,r[r.length>>1]||0]}));
const rx={loveYou:/(люблю тебя|тебя люблю|тебя (?:тоже|очень|сильно|реально|правда)(?: (?:очень|сильно))? люблю|люблю тя|тя люблю|лю тебя)/i,miss:/скуча|соскуч/i,laugh:/([ахп]{5,}|хих|ржу|ору\b|😂|🤣)/i,morning:/доброе утро|доброго утра|с добрым утром/i,night:/спокойной ночи|доброй ночи|сладких снов/i,sorry:/(?<![а-яё])(извини|прости)(?![а-яё])/i,thanks:/спасиб|спс/i,kiss:/целую|чмок|поцелу|💋|😘/i,hug:/обним|обнять|🫂|🤗/i};
if(C.kind==='work')for(const k of ['loveYou','miss','kiss','hug'])delete rx[k];
S.counts={};for(const k in rx)S.counts[k]=Object.fromEntries(W.map(w=>[w,own.filter(m=>m.who===w&&rx[k].test(T(m))).length]));
S.loveYouByMonth={};if(P.duo&&rx.loveYou)for(const m of own)if(rx.loveYou.test(T(m))){const k=mon(m);(S.loveYouByMonth[k]??=zero())[m.who]=(S.loveYouByMonth[k][m.who]||0)+1}
if(has('words.json')){const cw=J('words.json');S.custom={};for(const [k,r] of Object.entries(cw)){const re=new RegExp(r,'gi');S.custom[k]=Object.fromEntries(W.map(w=>[w,own.filter(m=>m.who===w).reduce((s,m)=>s+(T(m).match(re)||[]).length,0)]))}}
const em=/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n);
S.emoji=Object.fromEntries(W.map(w=>{const c={};for(const m of own)if(m.who===w&&m.text)for(const e of m.text.match(em)||[])c[e]=(c[e]||0)+1;return[w,top(c,15)]}));
S.react=Object.fromEntries(W.map(w=>{const c={};for(const m of M)for(const r of m.react||[])if(r.by.includes(w))c[r.e]=(c[r.e]||0)+1;return[w,top(c,12)]}));
const stop=new Set('и в не на я что а с у это ну как то но мне меня ты по так да все за же бы вот уже есть к если или из мы его от там о до для еще ещё они он она тебе нет только было когда тебя будет просто чтобы этого тоже можно этот где раз этом быть со нас чем том мой моя мои эти кто ее её их был была были надо под при без потом сейчас сегодня вообще очень может типа всё щас тут нужно завтра даже потому нам вам вас себя ни эту эта где-то хз ок ага какой какие какая почему зачем который которые хочу буду пока лучше через после один одна самое про мб чё че больше много сколько буквально тогда такой такая такие такое кстати вчера блин короче ладно давай'.split(' '));
const cnt=Object.fromEntries(W.map(w=>[w,{}])),all={};for(const m of own)if(m.text&&m.who in cnt)for(const w of m.text.toLowerCase().replace(/https?:\S+/g,'').match(/[а-яё]{3,}|[a-z]{4,}/g)||[])if(!stop.has(w)){cnt[m.who][w]=(cnt[m.who][w]||0)+1;all[w]=(all[w]||0)+1}
S.topWords=Object.fromEntries(W.map(w=>[w,top(cnt[w],40)]));
// слова, которые один пишет намного чаще всех остальных: [слово, сколько у него, сколько у остальных]
const size=o=>Object.values(o).reduce((a,b)=>a+b,0),nAll=size(all);
S.signature=Object.fromEntries(P.keys.map(p=>{const n=size(cnt[p])||1,r=nAll-size(cnt[p])||1,z=[];
  for(const w in cnt[p]){const a=cnt[p][w],b=all[w]-a;if(a+b<8)continue;const v=(Math.log((a+.5)/n)-Math.log((b+.5)/r))/Math.sqrt(1/(a+.5)+1/(b+.5));if(P.duo?v>0:v>2&&a/n>2*b/r)z.push([w,a,b,v])}
  return[p,z.sort((x,y)=>y[3]-x[3]).slice(0,30).map(x=>x.slice(0,3))]}));
if(!P.duo){ // только для групп
  const own1={};for(const p of P.keys)for(const [w,a] of S.signature[p]){const k=a/(size(cnt[p])||1);if(!(own1[w]?.[1]>=k))own1[w]=[p,k]} // одно слово — у одного человека
  for(const p of P.keys)S.signature[p]=S.signature[p].filter(([w])=>own1[w][0]===p);
  const byId=new Map(M.map(m=>[m.id,m])),rn=m=>(m.react||[]).reduce((s,r)=>s+(r.n||r.by.length),0);
  S.members=new Set(M.map(au)).size;
  S.others=top(M.filter(m=>m.who==='O').reduce((c,m)=>(c[m.from]=(c[m.from]||0)+1,c),{}),30);
  S.reactGot=by(a=>a.reduce((s,m)=>s+rn(m),0));
  S.topReact=own.filter(rn).sort((a,b)=>rn(b)-rn(a)).slice(0,20).map(m=>[m.id,P.nameOf(m),m.t,rn(m),(m.text||m.kind||'').slice(0,80)]);
  const rp={};for(const m of M){const q=byId.get(m.reply);if(q&&au(q)!==au(m)){const k=P.nameOf(m)+' → '+P.nameOf(q);rp[k]=(rp[k]||0)+1}}S.replyPairs=top(rp,15); // кто кому отвечает
  S.questions=by(a=>a.filter(m=>!m.fwd&&/\?/.test(m.text||'')).length);
  S.links=by(a=>a.filter(m=>!m.fwd&&/https?:/.test(m.text||'')).length)}
S.weekday=Array(7).fill(0);for(const m of M)S.weekday[(new Date(m.t+'Z').getUTCDay()+6)%7]++; // с понедельника
S.longest=own.filter(m=>m.text).sort((a,b)=>b.text.length-a.text.length).slice(0,6).map(m=>[m.id,au(m),m.t,m.text.length]);
S.longVoice=own.filter(m=>m.kind==='voice'&&m.sec).sort((a,b)=>b.sec-a.sec).slice(0,8).map(m=>[m.id,au(m),m.t,m.sec]);
const night=M.filter(m=>+m.t.slice(11,13)<5);S.night=Object.fromEntries(W.map(w=>[w,night.filter(m=>m.who===w).length]));
let run=1,b=[0];for(let i=1;i<own.length;i++){if(au(own[i])===au(own[i-1])&&ts(own[i])-ts(own[i-1])<600){run++;if(run>b[0])b=[run,au(own[i]),own[i].t]}else run=1}S.monologue=b;
const hrs={};for(const m of M){const k=m.t.slice(0,13);hrs[k]=(hrs[k]||0)+1}S.topHour=top(hrs,3);
const vd={};for(const m of own)if(m.kind==='voice')vd[day(m)]=(vd[day(m)]||0)+(m.sec||0);S.topVoiceDay=top(vd,3).map(([k,v])=>[k,Math.round(v/60)]);
S.repeat=(()=>{const c={};for(const m of own)if(m.text&&!m.kind){const k=m.text.toLowerCase().trim();c[k]=(c[k]||0)+1}return top(c,40)})();
fs.writeFileSync(path.join(dir,'stats.json'),JSON.stringify(S,null,1));
const {days,topWords,signature,repeat,...show}=S;console.log(JSON.stringify(show));
