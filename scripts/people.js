// Участники чата из config.json: people — список, до 8 человек получают свою букву и цвет, остальные идут вместе под буквой O.
// Буквы G и K пропущены: ими в edit.json названы цвета карточек. Старый формат с полями A и B тоже понимаем.
const KEYS='ABCDEFHI';
module.exports=C=>{
  const all=C.people||[C.A,C.B].filter(Boolean),people=all.slice(0,KEYS.length).map((p,i)=>({...p,key:KEYS[i]}));
  const NAME=Object.fromEntries(people.map(p=>[p.key,p.name]));NAME.O=C.others||'Остальные';
  return{people,keys:people.map(p=>p.key),extra:all.slice(KEYS.length),NAME,duo:people.length===2,nameOf:m=>m.who==='O'?m.name||m.from||NAME.O:NAME[m.who]||''}};
