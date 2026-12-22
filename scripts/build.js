// Собирает страницу «итоги года» в один HTML-файл (фото, звук и видео вшиты внутрь).
// node build.js ПАПКА_ДАННЫХ ПАПКА_МЕДИА страница.html        — страница
// node build.js ПАПКА_ДАННЫХ ПАПКА_МЕДИА want.json --want     — список фото и записей, которые нужно сжать (для media.py)
const fs=require('fs'),path=require('path');
const [,,dir,media,outFile,flag]=process.argv;
const J=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));const has=f=>fs.existsSync(path.join(dir,f));
const C=J('config.json'),M=J('messages.json'),S=J('stats.json');
const E=has('edit.json')?J('edit.json'):{};          // тексты страницы: обложка, карточки, номинации, итоги
const CU=has('curate.json')?J('curate.json'):null;   // отбор: фото и видео лент, голосовые внутри историй
const dups=has('dups.json')?J('dups.json'):{};       // кадр → лучший похожий кадр
const P=require('./people.js')(C),{NAME,duo:DUO,nameOf}=P; // DUO — чат двоих; иначе группа: другие графики и пузыри
const Y=String(C.year),W=DUO?P.keys:[...P.keys,...(S.byWho.O?['O']:[])],sum=o=>W.reduce((s,w)=>s+(o?.[w]||0),0);
const SPLIT=DUO&&!E.noRank; // графики сравнивают двоих; noRank прячет все числа по людям
const TITLE=C.title||P.people.map(p=>p.name).join(' и ');
const byId=new Map(M.map(m=>[m.id,m]));
const V=new Map();if(has('voice.jsonl'))for(const l of fs.readFileSync(path.join(dir,'voice.jsonl'),'utf8').split('\n'))if(l.trim()){try{const x=JSON.parse(l);V.set(x.id,require('./tails.js').untail(x.text))}catch{}}
const h=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const n=x=>Math.round(x).toLocaleString('ru-RU').replace(/\u00a0/g,'\u202f');
const pl=(x,a,b,c)=>{const d=x%10,e=x%100;return d===1&&e!==11?a:d>1&&d<5&&(e<12||e>14)?b:c};
const MN=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const TINT=['#DDE8F4','#E6E3F3','#E3EFE4','#EAF0D6','#DDEFD9','#F6EBC9','#FBE0C8','#FADAD0','#F3E1CF','#EBDCCF','#DFE0E6','#D8E6EE'];
const dt=d=>`${+d.slice(8,10)} ${MG[+d.slice(5,7)-1]}`;
const skip=new Set((E.skipIds||[]).map(Number));
const wanted=new Map();
const want=(id,x={})=>wanted.set(id,{id,...x,...(E.media?.[id]||{})});
const b64=(f,t)=>{const p=path.join(media,f);return fs.existsSync(p)?`data:${t};base64,${fs.readFileSync(p).toString('base64')}`:null};
const warn=[],nocap=[];

// --- заметки помощников раскладываем по месяцам
const months=Array.from({length:12},()=>({events:[],funny:[],voice:[],videos:[],photos:[],hard:[],lore:[],sum:[]}));
const monthOf=o=>{const d=o.date||byId.get(o.id||o.ids?.[0])?.t;return d&&d.startsWith(Y)?+d.slice(5,7)-1:-1};
for(const f of has('notes')?fs.readdirSync(path.join(dir,'notes')).filter(f=>f.endsWith('.json')).sort():[]){
  const N=J('notes/'+f),base=Math.max(0,(+f.slice(0,2)||1)-1);
  for(const k of ['events','funny','voice','videos','photos','hard'])for(const o of N[k]||[]){
    if(o.id&&skip.has(o.id))continue;
    if((E.skipTitles||[]).includes(o.title||o.what))continue;
    if((k==='events'||k==='funny')&&!/^\d{4}-\d\d-\d\d/.test(o.date||'')){const d=byId.get(o.id||o.ids?.[0]||o.photos?.[0])?.t;if(!d){warn.push(`notes/${f}: у записи «${o.title}» нет даты, она пропущена`);continue}o.date=d.slice(0,10)}
    const i=monthOf(o);months[i<0?base:i][k].push(o)}
  for(const l of N.lore||[])months[base].lore.push(l);
  if(N.summary)months[base].sum.push(N.summary);
  for(const [a,b] of N.near_dups||[])if(a&&b&&!dups[b]&&!dups[a])dups[b]=a; // пара: [лучший, хуже]
}
const VN=new Map();for(const m of months)for(const o of [...m.voice,...m.videos])VN.set(o.id,o);
const CAP=new Map();for(const m of months)for(const p of m.photos)if(p.caption)CAP.set(p.id,p.caption);
for(const [k,v] of Object.entries(E.captions||{}))CAP.set(+k,v);
const pool=new Set([...months.flatMap(m=>[...m.photos.map(p=>p.id),...m.events.flatMap(e=>e.photos||[]),...m.funny.flatMap(z=>z.photos||[])]),...(CU?.gallery||[]),...(CU?.videos||[]),...months.flatMap(m=>m.videos.map(v=>v.id))]);
const isDup=id=>{const k=dups[id];return k&&+k!==id&&pool.has(+k)&&!skip.has(+k)};

// --- кусочки страницы
const photo=(id,cap)=>{
  const m=byId.get(id);if(!m||m.kind!=='photo'||!m.file||skip.has(id)||isDup(id))return'';
  want(id);const u=b64(id+'.webp','image/webp');if(!u)return'';
  return`<figure class="ph"><img src="${u}" alt="${h(cap||'Фото из чата')}" loading="lazy">${cap?`<figcaption>${h(cap)}</figcaption>`:''}</figure>`};
const usedMd=new Set();
const player=o=>{
  const m=byId.get(o.id);if(!m||!m.file||m.kind!=='voice'||usedMd.has(o.id))return'';usedMd.add(o.id);
  want(o.id,o.start_sec?{start:o.start_sec}:{});
  let tx=o.noText?'':V.get(o.id);if(tx&&o.start_sec)tx='…'+tx;
  const u=b64(o.id+'.m4a','audio/mp4');if(!u)return'';
  const s=Math.round((m.sec||0)-(o.start_sec||0)),len=s>0?` · ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'';
  return`<div class="voice"><div class="vh"><b class="who ${m.who}">${h(nameOf(m))}</b><span>${dt(m.t)}, ${m.t.slice(11,16)}${len}</span></div><audio controls preload="none" src="${u}"></audio><p>${h(E.why?.[o.id]||o.why)}</p>${tx?`<details><summary>Текст</summary><p>${h(tx)}</p></details>`:''}</div>`};
const SV={},svUsed=new Set();const addSV=(id,t)=>(SV[t]??=[]).push(+id);
if(CU?.storyVoices)for(const [id,t] of Object.entries(CU.storyVoices))addSV(id,t);else for(const m of months)for(const v of m.voice)if(v.story)addSV(v.id,v.story);
const sv=t=>{if(SV[t])svUsed.add(t);return(SV[t]||[]).map(id=>player(VN.get(id)||{id})).join('')}; // голосовые своей истории
const vfig=id=>{const m=byId.get(id),o=VN.get(id)||{};if(!m?.file||!['round','video'].includes(m.kind)||usedMd.has(id)||isDup(id))return'';usedMd.add(id);want(id,m.kind==='video'?{dur:30}:{});
  const u=b64(id+'.mp4','video/mp4');if(!u)return'';const ps=b64(id+'.jpg','image/jpeg'),cap=E.why?.[id]||o.caption||o.why||'';if(!cap)nocap.push(id);
  return`<figure class="ph vd"><video class="${m.kind}" controls playsinline preload="none" ${ps?`poster="${ps}"`:''} src="${u}"></video>${cap?`<figcaption>${h(cap)}</figcaption>`:''}</figure>`};
const br=t=>h(t).replace(/ \/ /g,'<br>');

// --- большие истории месяцев
const usedPh=new Set(E.cover?.photo?[+E.cover.photo]:[]); // фото обложки в главах не повторяется
const evPhotos=(e,max)=>(e.photos||[]).filter(i=>!usedPh.has(i)).map(i=>{const x=photo(i,'');if(x)usedPh.add(i);return x}).filter(Boolean).slice(0,max).join('');
const strip=e=>{const x=(e.photos||[]).filter(i=>!usedPh.has(i)).map(i=>{const p=photo(i,CAP.get(i)||'');if(p)usedPh.add(i);return p}).join('');return x?`<div class="strip" tabindex="0" role="region" aria-label="Лента: ${h(e.title)}">${x}</div>`:''};
const byDate=(a,b)=>(a.date||'')<(b.date||'')?-1:1;
const weight=(a,w)=>a.filter(x=>(x.weight||2)===w);
const norm=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/g,'');
const bigOf=m=>weight(m.events,3).sort(byDate).map(e=>{const st=e.strip?strip(e):'',p=e.strip?'':evPhotos(e,3);
    return`<article class="ev big ${p?'has':''} ${st?'wide':''}"><div class="tx"><time>${dt(e.date)}</time><h3>${h(e.title)}</h3><p>${h(e.story)}</p>${sv(e.title)}</div>${p?`<div class="eph">${p}</div>`:''}${st}</article>`}).join('');
const bigs=months.map(bigOf);
const bigTitles=new Set(months.flatMap(m=>weight(m.events,3).map(e=>norm(e.title))));

// --- самое смешное за год: лучшие по оценке, не больше funnyPer в месяц, по порядку дат
const ZV=[];for(let i=0;i<12;i++)ZV.push(...months[i].funny.filter(z=>(z.story||z.lines?.length)&&!bigTitles.has(norm(z.title))&&(z.score||0)>=(E.funnyMin??7)).sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,E.funnyPer||4));
ZV.sort((a,b)=>(a.date+(a.time||''))<(b.date+(b.time||''))?-1:1);
const zcard=z=>{const ph=(z.photos||[]).filter(i=>!usedPh.has(i)).map(i=>{const x=photo(i,CAP.get(i)||'');if(x)usedPh.add(i);return x}).filter(Boolean).slice(0,3).join('');
  const body=z.lines?.length?`${z.intro?`<p>${h(z.intro)}</p>`:''}<div class="zd">${z.lines.map((l,i)=>(i&&z.lines[i-1].who===l.who&&nameOf(z.lines[i-1])===nameOf(l)?'':`<div class="nm ${l.who}">${h(nameOf(l))}</div>`)+`<div class="b ${l.who}">${br(l.text)}</div>`).join('')}</div>`:`<p>${h(z.story)}</p>`;
  return`<article class="zv ${ph?'has':''}"><div class="tx"><time>${dt(z.date)}${z.time?', '+h(z.time):''}</time><h3>${h(z.title)}</h3>${body}${sv(z.title)}</div>${ph?`<div class="zph">${ph}</div>`:''}</article>`};
const funny=ZV.map(zcard).join('');

// --- главы месяцев
const tOf=id=>byId.get(id)?.t||'';
const live=i=>{const m=months[i];return E.months?.[i+1]||m.events.length||m.funny.length||m.photos.length||m.hard.length||[...(CU?.gallery||[]),...(CU?.videos||[])].some(id=>monthOf({id})===i)}; // есть ли что показать в месяце
const chapter=(m,i)=>{
  if(!live(i))return'';
  const key=`${Y}-${String(i+1).padStart(2,'0')}`,st=S.months[key]||{},ed=E.months?.[i+1]||{};
  const evCands=m.events.filter(e=>(e.weight||2)<3).flatMap(e=>(e.photos||[]).map(id=>({id,caption:CAP.get(id)||`${dt(e.date)}. ${e.title}`,weight:e.weight||2})));
  const seen=new Set();let cands=[...m.photos,...evCands].filter(p=>!usedPh.has(p.id)&&!seen.has(p.id)&&seen.add(p.id));
  let vids;
  if(CU){const keep=new Set(CU.gallery||[]);cands=cands.filter(p=>keep.has(p.id));
    for(const id of CU.gallery||[])if(monthOf({id})===i&&!seen.has(id)&&!usedPh.has(id)){seen.add(id);cands.push({id,caption:CAP.get(id)})}
    vids=(CU.videos||[]).filter(id=>monthOf({id})===i)}
  else{cands=cands.filter(p=>(p.weight||2)>=2).sort((a,b)=>(b.weight||2)-(a.weight||2)).slice(0,E.galleryMax||24);vids=m.videos.filter(v=>(v.weight||2)===3).map(v=>v.id)}
  const items=[...cands,...vids.map(id=>({id,video:1}))].sort((a,b)=>tOf(a.id)<tOf(b.id)?-1:1);
  const gal=items.map(p=>{if(p.video)return vfig(p.id);const c=CAP.get(p.id)||p.caption,x=photo(p.id,c);if(x){usedPh.add(p.id);if(!c)nocap.push(p.id)}return x}).join('');
  const vmin=Math.round(((st.voice||0)+(st.round||0))/60),tot=sum(st);
  const block=(t,c,x)=>x?`<h4>${t}</h4><div class="${c}">${x}</div>`:'';
  return`<section class="month" id="m${i+1}" style="--t:${TINT[i]}"><header><h2>${MN[i]}</h2>${ed.title?`<p class="lead">${h(ed.title)}</p>`:''}
<ul class="facts"><li><b>${n(tot)}</b> ${pl(tot,'сообщение','сообщения','сообщений')}</li>${vmin?`<li><b>${n(vmin)}</b> ${pl(vmin,'минута','минуты','минут')} голоса</li>`:''}${st.photo?`<li><b>${n(st.photo)}</b> фото</li>`:''}</ul>
<p class="sum">${h(ed.summary||m.sum.join(' '))}</p></header>
${bigs[i]?`<div class="bigs">${bigs[i]}</div>`:''}
${block(vids.length&&/<video/.test(gal)?'Фото и видео':'Фото','gal',gal)}
${m.hard.length?`<h4>Где было трудно</h4><ul class="hard">${m.hard.sort(byDate).map(x=>`<li><time>${x.date?dt(x.date):''}</time><p>${h(x.what)}${typeof x.resolved==='string'&&!/^(нет|да)\.?$/i.test(x.resolved)?` <span>${h(x.resolved)}</span>`:''}</p></li>`).join('')}</ul>`:''}
</section>`};
const chapters=months.map(chapter).join('\n');

// --- графики (масштаб подбирается под данные)
const nice=v=>{const p=10**Math.floor(Math.log10(Math.max(v,4)/4));for(const k of [1,2,2.5,5,10])if(k*p*4>=v)return k*p*4;return v};
const legend=`<div class="lg"><span class="A">${h(NAME.A)}</span><span class="B">${h(NAME.B)}</span></div>`;
const table=(head,rows)=>`<details class="tbl"><summary>Таблица</summary><div><table><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
const MK=MN.map((_,i)=>`${Y}-${String(i+1).padStart(2,'0')}`),SM=k=>({...Object.fromEntries(W.map(w=>[w,0])),...S.months[k]});
const grid=(gs,y,w)=>gs.map(g=>`<line x1="0" x2="${w}" y1="${y(g)}" y2="${y(g)}" class="gr"/><text x="0" y="${y(g)-4}" class="ax">${n(g)}</text>`).join('');
const monthsChart=!SPLIT?'':(()=>{const top=nice(Math.max(...MK.map(k=>SM(k).A+SM(k).B),4)),w=420,H=240,b=26,sc=v=>v/top*(H-b-18),bw=16,st=(w-40)/12,y0=H-b;
  return`<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Сообщения по месяцам">${grid([1,2,3,4].map(k=>top*k/4),g=>y0-sc(g),w)}${MK.map((k,i)=>{const m=SM(k),x=40+i*st+st/2-bw/2,ha=sc(m.A),hb=sc(m.B);
    return`<g data-tip="${MN[i]}: ${n(m.A+m.B)}. ${h(NAME.A)} ${n(m.A)}, ${h(NAME.B)} ${n(m.B)}"><rect x="${x+bw/2-st/2}" y="0" width="${st}" height="${H}" fill="transparent"/><rect x="${x}" y="${y0-ha}" width="${bw}" height="${ha}" class="fA"/>${hb>6?`<path d="M${x} ${y0-ha-2}v${-(hb-6)}q0-4 4-4h${bw-8}q4 0 4 4v${hb-6}z" class="fB"/>`:''}<text x="${x+bw/2}" y="${H-8}" class="ax c">${MN[i].slice(0,3).toLowerCase()}</text></g>`}).join('')}</svg>`})();
const hoursChart=!SPLIT?'':(()=>{const top=nice(Math.max(...S.hour.A,...S.hour.B,4)),w=420,H=240,b=26,ord=Array.from({length:24},(_,i)=>(i+5)%24),sc=v=>v/top*(H-b-16),x=i=>34+i*(w-56)/23;
  return`<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Сообщения по часам">${grid([1,2,3,4].map(k=>top*k/4),g=>H-b-sc(g),w)}${['B','A'].map(p=>`<polyline points="${ord.map((hh,i)=>`${x(i).toFixed(1)},${(H-b-sc(S.hour[p][hh])).toFixed(1)}`).join(' ')}" class="ln s${p}"/>`).join('')}${ord.map((hh,i)=>`<g data-tip="${hh}:00–${hh}:59. ${h(NAME.A)} ${n(S.hour.A[hh])}, ${h(NAME.B)} ${n(S.hour.B[hh])}"><rect x="${x(i)-8}" y="0" width="16" height="${H}" fill="transparent"/>${i%3===1?`<text x="${x(i)}" y="${H-6}" class="ax c">${hh}:00</text>`:''}</g>`).join('')}</svg>`})();
// группа: один ряд столбиков на весь чат и список «кто сколько написал»; доли каждого по месяцам — в таблице
const bars=(v,lab,tip,label)=>{const top=nice(Math.max(...v,4)),w=420,H=240,b=26,sc=x=>x/top*(H-b-18),st=(w-40)/v.length,bw=Math.min(16,st-3),y0=H-b;
  return`<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="${label}">${grid([1,2,3,4].map(k=>top*k/4),g=>y0-sc(g),w)}${v.map((x,i)=>{const a=40+i*st+st/2-bw/2,t=sc(x),r=Math.min(4,t,bw/2);
    return`<g data-tip="${h(tip(i))}: ${n(x)}"><rect x="${a+bw/2-st/2}" y="0" width="${st}" height="${H}" fill="transparent"/>${x?`<path d="M${a} ${y0}v${-(t-r)}q0-${r} ${r}-${r}h${bw-2*r}q${r} 0 ${r} ${r}v${t-r}z" class="fT"/>`:''}${lab(i)?`<text x="${a+bw/2}" y="${H-8}" class="ax c">${lab(i)}</text>`:''}</g>`}).join('')}</svg>`};
const HR=Array.from({length:24},(_,i)=>(i+5)%24);
const cols=E.noRank?[]:W,all1=E.noRank?['Всего']:[];
const gMonths=SPLIT?'':bars(MK.map(k=>sum(SM(k))),i=>MN[i].slice(0,3).toLowerCase(),i=>MN[i],'Сообщения по месяцам')+table(['Месяц',...all1,...cols.map(w=>h(NAME[w]))],MK.map((k,i)=>[MN[i],...all1.map(()=>n(sum(SM(k)))),...cols.map(w=>n(SM(k)[w]))]));
const gHours=SPLIT?'':bars(HR.map(x=>W.reduce((s,w)=>s+S.hour[w][x],0)),i=>i%3===1?HR[i]+':00':'',i=>`${HR[i]}:00–${HR[i]}:59`,'Сообщения по часам')+table(['Час',...all1,...cols.map(w=>h(NAME[w]))],HR.map(x=>[x+':00',...all1.map(()=>n(W.reduce((s,w)=>s+S.hour[w][x],0))),...cols.map(w=>n(S.hour[w][x]))]));
const rank=DUO||E.noRank?'':(()=>{const t=sum(S.byWho)||1,ks=P.keys.filter(w=>S.byWho[w]).sort((a,b)=>S.byWho[b]-S.byWho[a]),r=S.byWho.O?[...ks,'O']:ks,mx=Math.max(...r.map(w=>S.byWho[w]));
  return`<div class="ch"><h3>Кто сколько написал</h3><ul class="rk">${r.map(w=>`<li class="${w}"><span>${h(NAME[w])}</span><i><s style="width:${(S.byWho[w]/mx*100).toFixed(1)}%"></s></i><b>${n(S.byWho[w])}</b><em>${Math.round(S.byWho[w]/t*100)||'<1'}%</em></li>`).join('')}</ul></div>`})();
// пять оттенков календаря: границы подбираются под обычный оживлённый день этого чата
const TH=(()=>{const v=Object.values(S.days).map(sum).filter(Boolean).sort((a,b)=>a-b),p=v[Math.floor(v.length*.9)]||5,r=x=>{const k=10**Math.max(0,Math.floor(Math.log10(x))-1);return Math.max(1,Math.round(x/k/5)*k*5||Math.round(x))};
  const a=[.12,.32,.6,1].map(k=>r(p*k));for(let i=1;i<4;i++)a[i]=Math.max(a[i],a[i-1]+1);return a})();
const cal=(()=>{const lu=new Set([0]),lv=v=>{const l=!v?0:1+TH.filter(x=>v>=x).length;lu.add(l);return l},last=S.last.slice(0,10);let s='';
  for(let m=0;m<12;m++){const dn=new Date(Date.UTC(+Y,m+1,0)).getUTCDate();s+=live(m)?`<a class="cn" href="#m${m+1}">${MN[m].slice(0,3)}</a>`:`<span class="cn">${MN[m].slice(0,3)}</span>`;
    for(let d=1;d<=31;d++){const k=`${Y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(d>dn||k>last){s+='<i></i>';continue}
      const v=sum(S.days[k]);
      s+=`<i class="l${lv(v)}" data-tip="${d} ${MG[m]}: ${v?n(v)+' '+pl(v,'сообщение','сообщения','сообщений'):'тишина'}"></i>`}}
  return`<div class="cal">${s}</div><div class="calk"><span>тишина</span>${[...lu].sort().map(l=>`<i class="l${l}"></i>`).join('')}<span>${n(TH[3])} и больше за день</span></div>`})();

// --- общие разделы (тексты лежат в edit.json)
const cards=(E.cards||[]).map(c=>`<article class="card ${c.c||''}"><p class="ck">${h(c.k)}</p><p class="cv ${(L=>L>8?'xs':L>(/\d/.test(c.v)?6:4)?'sm':'')(/\d/.test(c.v)?Math.min(8,String(c.v).length):Math.max(...String(c.v).split(' ').map(x=>x.length)))}">${h(c.v)}</p><p class="ct">${h(c.t)}</p></article>`).join('');
const sigW=w=>(E.signature?.[w]||S.signature[w]||[]).slice(0,DUO?14:8);
const sig=w=>!sigW(w).length?'':`<div class="sig"><h3 class="who ${w}">${h(NAME[w])}</h3><ul>${sigW(w).map(([a,b])=>`<li><b>${h(a)}</b><span>${n(b)}</span></li>`).join('')}</ul></div>`;
const lore=(E.lore||months.flatMap(m=>m.lore)).map(l=>`<div class="lr"><dt>${h(l.name)}</dt><dd>${h(l.meaning)}${l.example?` <q>${h(String(l.example).replace(/^[«"]|[»"]$/g,''))}</q>`:''}</dd></div>`).join('');
const L=E.lists||{};
const listBlock=(t,a)=>a?.length?`<div class="lst"><h3>${t}</h3><ul>${a.map(x=>{if(typeof x!=='string'&&!(x.name&&x.who_is))warn.push(`список «${t}»: нужна строка или {name, who_is}, а пришло ${JSON.stringify(x)}`);return`<li>${typeof x==='string'?h(x):`<b>${h(x.name)}</b> ${h(x.who_is)}`}</li>`}).join('')}</ul></div>`:'';
const checks=a=>(a||[]).map(x=>`<li class="${x.s==='q'?'mb':x.s}"><p class="wq">${h(x.q)}</p><p>${h(x.r)}</p></li>`).join('');
const sect=(t,x)=>x?`<h3 class="hh">${t}</h3>${x}`:'';
const awards=(E.awards||[]).map(a=>`<article class="aw"><h3>${h(a.t)}</h3><p class="win ${a.who||''}">${h(a.w)}</p><p>${h(a.d)}</p></article>`).join('');

const FD=path.join(__dirname,'..','assets','fonts');
const font=(f,fam,w,r)=>`@font-face{font-family:${fam};font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(FD,f)).toString('base64')}) format('woff2');unicode-range:${r}}`;
const cy='U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',la='U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+2000-206F,U+20AC,U+2212';
const css=[font('Unbounded-cyrillic.woff2','Un','400 900',cy),font('Unbounded-latin.woff2','Un','400 900',la),font('Onest-cyrillic.woff2','On','400 800',cy),font('Onest-latin.woff2','On','400 800',la),fs.readFileSync(path.join(__dirname,'style.css'),'utf8')].join('\n');
const nav=months.map((m,i)=>live(i)?`<a href="#m${i+1}">${MN[i].slice(0,3)}</a>`:'').join('');
let cover='';if(E.cover?.photo){want(E.cover.photo);const u=b64(E.cover.photo+'.webp','image/webp');if(u)cover=`<img src="${u}" alt="${h(E.cover.alt)}" style="object-position:${E.cover.pos||'50% 30%'}">`}
const js=fs.readFileSync(path.join(__dirname,'page.js'),'utf8');
const FT=E.funnyTitle||'Самое смешное за год',FN=E.funnyNav||'Смешное';

const html=`<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(TITLE)}. ${Y}</title><style>${css}</style></head><body${DUO?'':' class="grp"'}>
<header class="cover${cover?'':' nop'}">${cover}<div>${!DUO&&C.title?`<p class="gt">${h(C.title)}</p>`:''}<p class="names">${P.people.map(p=>`<span class="${p.key}">${h(p.name)}</span>`).join('')}${W.includes('O')?`<span class="O">${h(NAME.O)}</span>`:''}</p><h1>${Y}</h1><p class="sub">${h(E.cover?.sub)}</p></div></header>
<nav aria-label="Месяцы"><a href="#top">Цифры</a>${nav}${funny?`<a href="#fun">${h(FN)}</a>`:''}<a href="#end">Итоги</a></nav>
<main><section id="top"><h2>Год в цифрах</h2>${cards?`<div class="deck" tabindex="0" role="region" aria-label="Карточки с цифрами">${cards}</div>`:''}
<div class="ch"><h3>Каждый день года</h3><p>Чем темнее клетка, тем больше сообщений. Нажмите на месяц, чтобы открыть его главу.</p>${cal}</div>
${rank}<div class="two">${SPLIT?`<div class="ch"><h3>Сообщения по месяцам</h3>${legend}${monthsChart}${table(['Месяц',h(NAME.A),h(NAME.B)],MK.map((k,i)=>[MN[i],n(SM(k).A),n(SM(k).B)]))}</div>
<div class="ch"><h3>В какие часы вы пишете</h3>${legend}${hoursChart}${table(['Час',h(NAME.A),h(NAME.B)],S.hour.A.map((v,i)=>[i+':00',n(v),n(S.hour.B[i])]))}</div>`:`<div class="ch"><h3>Сообщения по месяцам</h3>${gMonths}</div><div class="ch"><h3>В какие часы вы пишете</h3>${gHours}</div>`}</div>
${P.keys.length>1&&P.keys.some(w=>sigW(w).length)?`<div class="ch"><h3>Слова, которые выдают автора</h3><p>Эти слова один из вас пишет намного чаще ${DUO?'другого':'остальных'}. Число показывает, сколько раз за год.</p><div class="two">${P.keys.map(sig).join('')}</div></div>`:''}</section>
${chapters}
${funny?`<section id="fun"><h2>${h(FT)}</h2><p class="sum">${h(E.funnyLead||'Самые смешные истории года, от января до декабря.')}</p><div class="zvs">${funny}</div></section>`:''}
<section id="end"><h2>Итоги</h2>${sect('Номинации',awards&&`<div class="aws">${awards}</div>`)}${sect(h(E.wishesTitle||'Что загадали в начале года'),E.wishes&&`<ul class="wl">${checks(E.wishes)}</ul>`)}${sect(h(E.plansTitle||'«Надо бы…»'),E.plans&&`<ul class="wl">${checks(E.plans)}</ul>`)}${sect('Ваш словарь',lore&&`<dl class="lore">${lore}</dl>`)}
<div class="lists">${listBlock('Проекты года',L.projects)}${listBlock('Решения года',L.decisions)}${listBlock('Люди года',L.people)}${listBlock('Места',L.places)}${listBlock('Кино и сериалы',L.films_series)}${listBlock('Музыка',L.music)}${listBlock('Еда',L.food)}</div>
${E.finale?`<div class="fin">${E.finale.map(p=>p.who?`<div class="nm ${p.who}">${h(nameOf(p))}</div><div class="b ${p.who}">${br(p.text)}</div>`:`<p>${h(p)}</p>`).join('')}</div>`:''}</section></main>
<div id="tip" role="status"></div><script>${js}</script></body></html>`;

for(const t in SV)if(!svUsed.has(t))warn.push(`голосовые ${SV[t].join(',')} привязаны к истории «${t}», но такой большой истории или смешной карточки на странице нет`);
if(flag==='--want'){fs.writeFileSync(outFile,JSON.stringify([...wanted.values()]));console.log('нужно файлов',wanted.size)}
else{fs.writeFileSync(outFile,html);
  console.log('страница',(html.length/1e6).toFixed(1),'МБ; глав',months.filter((m,i)=>live(i)).length,'; смешных историй',ZV.length,'; фото',usedPh.size,'; голосовых',[...usedMd].filter(i=>byId.get(i)?.kind==='voice').length,'; видео и кружков',[...usedMd].filter(i=>byId.get(i)?.kind!=='voice').length)}
if(nocap.length)warn.push(`в ленте без подписи: ${nocap.join(",")}. Допиши подписи в заметках или в edit.json (captions для фото, why для видео)`);
for(const w of warn)console.log('ВНИМАНИЕ:',w);
