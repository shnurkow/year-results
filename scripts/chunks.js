// Раскладывает год на текстовые куски для чтения помощниками: по месяцу, а большой месяц делится на части.
// node chunks.js ПАПКА_ДАННЫХ ПАПКА_КУСКОВ [предел знаков в куске, по умолчанию 300000]
// Файлы: 01.txt, 02a.txt, 02b.txt… Голосовые подставляются из voice.jsonl, если расшифровка уже есть.
const fs=require('fs'),path=require('path');const [,,dir,out,lim]=process.argv;const LIMIT=+lim||300000;
const M=JSON.parse(fs.readFileSync(path.join(dir,'messages.json'),'utf8'));const C=JSON.parse(fs.readFileSync(path.join(dir,'config.json'),'utf8'));
const P=require('./people.js')(C),NM=m=>P.nameOf(m).toUpperCase();const sf=path.join(dir,'service.json');
const SV=!P.duo&&fs.existsSync(sf)?JSON.parse(fs.readFileSync(sf,'utf8')).map(s=>({...s,sys:1})):[]; // в группе: новое название, кто пришёл и ушёл
const V=new Map();const vf=path.join(dir,'voice.jsonl');if(fs.existsSync(vf))for(const l of fs.readFileSync(vf,'utf8').split('\n'))if(l.trim()){try{const x=JSON.parse(l);V.set(x.id,x.text)}catch{}}
const clean=require('./tails.js').untail; // убирает хвосты, которые модель речи дописывает в тишине
const name={photo:'фото',video:'видео',round:'кружок',voice:'гс',sticker:'стикер',gif:'гифка',call:'звонок',file:'файл',audio:'аудио'};
const render=ms=>{let s='',d='',w='',lt=0;
 for(const m of ms){const dd=m.t.slice(0,10);if(dd!==d){s+=`\n\n== ${dd} ==`;d=dd;w=''}
  if(m.sys){s+=`\n${m.t.slice(11,16)} [служебное] ${m.text}`;w='';continue}
  const T=Date.parse(m.t+'Z'),nm=NM(m);if(w!==nm||T-lt>6e5){s+=`\n${m.t.slice(11,16)} ${nm}: `;w=nm}else s+=' | ';lt=T;
  let x='';if(m.fwd)x+=`[переслано от ${m.fwd}] `;
  if(m.kind){let v='';if(m.kind==='voice'||m.kind==='round'||m.kind==='video')v=V.has(m.id)?clean(V.get(m.id)):(m.kind==='video'?'':'(не расшифровано)');
   x+=`[${name[m.kind]} #${m.id}${m.sec?' '+m.sec+'с':''}${m.name?' '+m.name:''}]${v?' «'+v+'»':''} `}
  let t=(m.text||'').replace(/\n+/g,' / ');if(m.fwd&&t.length>250)t=t.slice(0,250)+'…';x+=t;if(m.react)x+=` {${m.react.map(r=>{const k=r.n||r.by.length;return r.e+(!P.duo&&k>1?k:'')}).join('')}}`;s+=x.trim()}
 return s.trim()};
fs.mkdirSync(out,{recursive:true});
for(let mo=1;mo<=12;mo++){const key=String(mo).padStart(2,'0');const of=a=>a.filter(m=>m.t.slice(5,7)===key),sv=of(SV);let ms=of(M);if(!ms.length)continue;if(sv.length)ms=[...ms,...sv].sort((a,b)=>a.t<b.t?-1:a.t>b.t?1:0);
 const full=render(ms);const parts=Math.ceil(full.length/LIMIT);
 if(parts<=1){fs.writeFileSync(path.join(out,key+'.txt'),full);console.log(key,'сообщений',ms.length,'знаков',full.length);continue}
 const days=[...new Set(ms.map(m=>m.t.slice(0,10)))];const per=Math.ceil(days.length/parts);
 for(let p=0;p<parts;p++){const ds=new Set(days.slice(p*per,(p+1)*per));const sub=ms.filter(m=>ds.has(m.t.slice(0,10)));if(!sub.length)continue;
  const k=key+String.fromCharCode(97+p);const s=render(sub);fs.writeFileSync(path.join(out,k+'.txt'),s);console.log(k,'сообщений',sub.length,'знаков',s.length,'с',[...ds][0],'по',[...ds].at(-1))}}
