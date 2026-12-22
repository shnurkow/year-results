(()=>{
// подсказки на графиках и календаре
const t=document.getElementById('tip');
const show=e=>{const g=e.target.closest?.('[data-tip]');if(!g){t.className='';return}
  t.textContent=g.dataset.tip;t.className='on';const r=g.getBoundingClientRect(),w=t.offsetWidth;
  t.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';t.style.top=Math.max(8,r.top-t.offsetHeight-8)+'px'};
addEventListener('pointerover',show);addEventListener('click',show);
addEventListener('scroll',()=>{t.className=''},{passive:true});
// играет только одна запись
document.addEventListener('play',e=>document.querySelectorAll('audio,video').forEach(a=>{if(a!==e.target)a.pause()}),true);
// текущий месяц в меню
const links=[...document.querySelectorAll('nav a')],nav=document.querySelector('nav');
const o=new IntersectionObserver(x=>x.forEach(y=>{if(!y.isIntersecting)return;
  links.forEach(l=>{const c=l.hash==='#'+y.target.id;l.classList.toggle('cur',c);if(c)nav.scrollTo({left:l.offsetLeft-innerWidth/2+30})})}),{rootMargin:'-20% 0px -75% 0px'});
document.querySelectorAll('section[id]').forEach(x=>o.observe(x));
addEventListener('scroll',()=>{if(scrollY<innerHeight/2)links.forEach(l=>l.classList.remove('cur'))},{passive:true}); // на обложке ничего не подсвечено
})();
