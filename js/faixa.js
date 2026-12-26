// Faixa de cenas, todas do mesmo tamanho. Sem data-cenas, as quadrilhas sao sorteadas a cada visita.
// Com data-cenas="slug=legenda|slug=legenda", mostra so as indicadas, com a legenda embaixo.
import{el,parado}from'./letras.js';
import{dados,cena,sorteia}from'./vitrine.js';
const caixa=document.querySelector('.faixa');
if(caixa)dados().then(qs=>{
 const n=innerWidth<700?3:5;
 const fixas=(caixa.dataset.cenas||'').split('|').filter(Boolean).map(t=>{const[s,l]=t.split('='),q=qs.find(q=>q.slug===s);return q&&{...q,legenda:l}}).filter(Boolean);
 for(const q of fixas.length?fixas:sorteia(qs).slice(0,n)){
  // a versao leve da cena basta para o tamanho da faixa
  const leve=q.video&&!fixas.length?{...q,imagem:`/assets/cenas/m/${q.slug}.webp`,video:`/assets/cenas/m/${q.slug}.mp4`}:q;
  const a=el('a',{href:'/quadrilha/'+q.slug+'.html'}),f=el('span',{className:'q'});
  f.style.background=q.cor||'';f.append(...cena(leve,true));a.append(f,el('b',{textContent:q.nome}));if(q.legenda)a.append(el('small',{textContent:q.legenda}));caixa.append(a);
 }
 if(!parado)new IntersectionObserver(([e])=>caixa.querySelectorAll('video').forEach(v=>e.isIntersecting?v.play().catch(()=>{}):v.pause())).observe(caixa);
});
