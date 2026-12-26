// Letra que dança: cada letra alarga perto de `foco` (0 a 1) e a linha sempre ocupa a largura toda.
export const parado=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const $=(s,r=document)=>r.querySelector(s),el=(t,p={},...f)=>{const e=Object.assign(document.createElement(t),p);e.append(...f);return e};

export const LARG=[50,75,100,125,150];
export class Danca{
 constructor(e){this.e=e;const t=e.dataset.t||e.textContent.trim();e.dataset.t=t;e.classList.add('danca');e.setAttribute('aria-label',t);e.textContent='';this.linha=el('span');this.linha.setAttribute('aria-hidden','true');this.i=[...t].map(c=>el('i',{textContent:c===' '?'\u00a0':c}));this.linha.append(...this.i);e.append(this.linha);this.mede();}
 mede(){const cs=getComputedStyle(this.e);this.W=this.e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);this.e.style.fontSize='100px';this.linha.style.transform='';
  this.t=this.i.map(()=>[]);for(const w of LARG){this.i.forEach(i=>{i.style.width='';i.style.fontVariationSettings=`"wdth" ${w}`});this.i.forEach((i,k)=>this.t[k].push(i.getBoundingClientRect().width/100))}
  const soma=[0,.25,.5,.75,1].map(f=>this.calc(f).s).reduce((a,b)=>a+b)/5;this.fs=Math.min(this.W/soma,innerHeight*(+this.e.dataset.max||.34));this.e.style.fontSize=this.fs+'px';this.poe(this.f??.5)}
 calc(f){const n=this.i.length;let s=0;const l=this.i.map((_,k)=>{const d=((k+.5)/n-f)*n/2.1,w=52+98*Math.exp(-d*d),p=(w-50)/25,a=Math.min(3,p|0),x=this.t[k][a]+(this.t[k][a+1]-this.t[k][a])*(p-a);s+=x;return[w,x]});return{l,s}}
 poe(f){this.f=f;const{l,s}=this.calc(f);l.forEach(([w],k)=>this.i[k].style.fontVariationSettings=`"wdth" ${w.toFixed(1)}`);this.linha.style.transform=`scaleX(${(this.W/(s*this.fs)).toFixed(4)})`}
}
export const fontes=()=>Promise.all(['900 40px Anybody','500 16px "Hanken Grotesk"'].map(f=>document.fonts.load(f))).then(()=>document.fonts.ready).catch(()=>{});

// titulos: a letra larga atravessa a linha conforme a pagina rola
export function rola(ds){let q=0;const f=()=>{q=0;for(const d of ds){const r=d.e.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)continue;d.poe(Math.max(0,Math.min(1,1-(r.top+r.height/2)/innerHeight)))}};if(!parado)addEventListener('scroll',()=>q||=requestAnimationFrame(f),{passive:true});let w=innerWidth;addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;ds.forEach(d=>d.mede())}f()});f()}
