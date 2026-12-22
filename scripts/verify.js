// Проверки готовой страницы. node verify.js ПАПКА_ДАННЫХ страница.html want.json
// Ищет: повторы фраз, скрытые фото на странице, похожие кадры, личные данные, пароли и коды из чата.
const fs=require('fs'),path=require('path');const [,,dir,page,wantFile]=process.argv;
const J=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));const has=f=>fs.existsSync(path.join(dir,f));
const html=fs.readFileSync(page,'utf8');let bad=0;const say=(ok,msg,x)=>{if(!ok)bad++;console.log(ok?'ок ':'НЕТ',msg,ok?'':JSON.stringify(x).slice(0,600))};
const txt=html.replace(/data:[^"')\s]+/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/<script[\s\S]*?<\/script>/g,'').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/g,' ').replace(/\s+/g,' ');
const sent=txt.split(/(?<=[.!?…»])\s+/).map(x=>x.trim()).filter(x=>x.length>35);const c=new Map();for(const x of sent)c.set(x,(c.get(x)||0)+1);
const rep=[...c].filter(([k,v])=>v>1).map(([k,v])=>v+'× '+k.slice(0,80));say(!rep.length,'повторов фраз нет',rep);
const W=JSON.parse(fs.readFileSync(wantFile,'utf8')).map(w=>w.id);const E=has('edit.json')?J('edit.json'):{};
const skip=new Set((E.skipIds||[]).map(Number));
const sh=W.filter(i=>skip.has(i));say(!sh.length,'фото из списка «не показывать» на странице нет',sh);
const dups=has('dups.json')?J('dups.json'):{};const dd=W.filter(i=>dups[i]&&W.includes(+dups[i]));say(!dd.length,'обоих кадров из похожих пар на странице нет',dd);
const pii={'телефон':/(?<!\d)(\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?!\d)/g,'почта':/[\w.+-]+@[\w-]+\.[\w.]+/g,'номер карты':/(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)/g,'пароль':/парол[ьяеи][^.]{0,60}/gi};
for(const [k,r] of Object.entries(pii)){const m=txt.match(r)||[];say(!m.length,`${k}: не найдено (проверьте глазами, если найдено)`,m.slice(0,5))}
const MS=J('messages.json'),kw=/парол|passw|логин|login|\bpin\b|пин-?код|код от|wi-?fi|вай-?фай/i,sec=new Set();
MS.forEach((m,i)=>{if(!kw.test(m.text||''))return;for(const x of MS.slice(i,i+3))for(const t of (x.text||'').split(/\s+/)){const s=t.replace(/^[«"'(]+|[»"'),.;:]+$/g,'');if(s.length>=5&&/\d/.test(s)&&(/[a-zа-яё]/i.test(s)||s.length>=6)&&!/^\d+[a-zа-яё]{1,3}$/i.test(s))sec.add(s)}});
const leak=[...sec].filter(s=>txt.includes(s));say(!leak.length,'пароли и коды из чата на страницу не попали',leak.map(s=>s.slice(0,2)+'…'));
const mb=fs.statSync(page).size/1e6;console.log('размер страницы',mb.toFixed(1),'МБ',mb>200?'(тяжело для телефона)':'');
process.exitCode=bad?1:0;
