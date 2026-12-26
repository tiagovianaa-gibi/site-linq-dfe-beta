/*
  Vitrine das quadrilhas: a sanfona da abertura e a parede de nomes.
  Tudo nasce de data/vitrine.json, que sai do cadastro (npm run build:quadrilhas).
  Entrou quadrilha, as dobras e a parede se redividem sozinhas, todas do mesmo tamanho.
*/
import{$,el,parado,LARG}from'./letras.js';
export const sorteia=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const ficha=q=>'/quadrilha/'+q.slug+'.html';
// ?teste=40 mostra o site com 40 quadrilhas.
export async function dados(){const l=await fetch('/data/vitrine.json').then(r=>r.json()),m=innerWidth<700?'m/':'',n=+new URLSearchParams(location.search).get('teste');
 const qs=l.map(q=>q.foto?{...q,imagem:'/assets/fotos-quadrilhas/'+q.foto}:{...q,imagem:`/assets/cenas/${m}${q.slug}.webp`,video:`/assets/cenas/${m}${q.slug}.mp4`});
 for(let i=0;n>qs.length;i++)qs.push({...qs[i],nome:'Quadrilha nova '+(i+1)});return qs}
export function cena(q,toca){const f=[el('img',{src:q.imagem,alt:'',decoding:'async'})];if(q.video&&toca&&!parado){const v=el('video',{src:q.video,muted:true,loop:true,playsInline:true,autoplay:true});v.setAttribute('muted','');f.push(v)}return f}

const VAZIO='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export class Sanfona{
 constructor(caixa,qs,aoMover){this.unica=new URLSearchParams(location.search).get('fechada')!=='mosaico';Object.assign(this,{caixa,qs,aoMover,ab:parado?1:0,quieta:parado?0:this.unica?1900:1200,p:0,alvo:0,livre:true,pausa:parado,t:0,espera:1500});
  this.d=qs.map((q,i)=>{const a=el('a',{href:ficha(q),draggable:false});a.setAttribute('aria-label',q.nome+', '+q.cidade);a.style.background=q.cor||'';a.append(...cena(this.unica?{...q,imagem:VAZIO}:q));if(this.unica){const u=el('i',{className:'pub'});a.append(u)}a.addEventListener('focus',()=>{if(a.matches(':focus-visible')){this.livre=false;this.alvo=i}});a.addEventListener('blur',()=>this.livre=true);a.addEventListener('click',e=>{if(this.arrastou||Math.abs(this.p-i)>.6){e.preventDefault();this.alvo=i;this.t=0}});caixa.append(a);return a});
  Promise.all(this.unica?[Object.assign(new Image,{src:'/assets/fundos/arquibancada.webp'}).decode().catch(()=>{})]:this.d.map(a=>a.firstChild.decode().catch(()=>{}))).then(()=>this.fotos=true);this.mede();const vai=e=>{const r=caixa.getBoundingClientRect();this.alvo=Math.max(0,Math.min(qs.length-1,Math.floor((e.clientX-r.left)/r.width*qs.length)))};
  caixa.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){this.livre=false;vai(e)}else if(this.x0!=null){if(Math.abs(e.clientX-this.x0)>6)this.arrastou=true;if(this.arrastou){this.livre=false;vai(e)}}});
  caixa.addEventListener('pointerdown',e=>{this.x0=e.clientX;this.arrastou=false});
  const solta=()=>{this.x0=null;this.livre=true;this.alvo=Math.round(this.alvo);this.t=0};caixa.addEventListener('pointerleave',solta);caixa.addEventListener('pointercancel',solta);caixa.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')solta()});
  addEventListener('resize',()=>{this.mede();this.desenha()});
  new IntersectionObserver(([e])=>{this.vista=e.isIntersecting;if(this.vista)this.liga()}).observe(caixa);this.desenha()}
 mede(){this.W=this.caixa.clientWidth;this.H=this.caixa.clientHeight;const n=this.qs.length;this.aberta=Math.min(this.W*(this.W<700?.6:.36),this.H*.95);this.min=(this.W-this.aberta)/n;this.caixa.style.setProperty('--w',this.W+'px');this.caixa.style.setProperty('--iw',Math.ceil(this.aberta+this.min+4)+'px')}
 liga(){if(this.raf)return;let a=performance.now();const q=t=>{if(!this.vista||document.hidden){this.raf=0;return}const dt=Math.min(50,t-a);a=t;this.passo(dt);this.raf=requestAnimationFrame(q)};this.raf=requestAnimationFrame(q);document.addEventListener('visibilitychange',()=>!document.hidden&&this.liga(),{once:true})}
 passo(dt){const n=this.qs.length;if(this.livre&&this.quieta>0&&!this.pausa){if(this.fotos)this.quieta-=dt;this.desenha();this.videos();return}this.quieta=0;const ab0=this.ab;this.ab+=(1-this.ab)*(1-Math.exp(-dt/220));if(this.ab>.999)this.ab=1;if(this.livre&&!this.pausa&&this.d[this.atual].firstChild.complete){this.t+=dt;if(this.t>this.espera){this.t=0;this.alvo=(Math.round(this.alvo)+1)%n}}
  const antes=this.p;this.p+=(this.alvo-this.p)*(1-Math.exp(-dt/(Math.abs(this.alvo-this.p)>3?170:115)));if(Math.abs(this.alvo-this.p)<.002)this.p=this.alvo;if(antes!==this.p||ab0!==this.ab||!this.pronto)this.desenha();this.videos()}
 desenha(){this.pronto=true;const g=this.qs.map((_,i)=>{const d=(i-this.p)/.62;return Math.exp(-d*d)}),s=g.reduce((a,b)=>a+b);let x=0,c=0,m=-1;
  g.forEach((v,i)=>{const w=(this.min+this.aberta*v/s)*this.ab+this.W/this.qs.length*(1-this.ab),e=this.d[i].style;if(this.unica){const u=this.d[i].lastElementChild.className==='pub'?this.d[i].lastElementChild:this.d[i].querySelector('.pub');u.style.transform=`translateX(${(-x).toFixed(2)}px)`;u.style.opacity=(1-Math.min(1,Math.max(0,(v-.12)/.4))*this.ab).toFixed(3)}e.transform=`translateX(${x.toFixed(2)}px)`;e.width=(w+.6).toFixed(2)+'px';if(v>m){m=v;this.atual=i;c=x}x+=w});
  this.aoMover?.(this.quieta>0?{nome:this.qs.length+' quadrilhas',cidade:'Distrito Federal e Entorno'}:this.qs[this.atual],c,(this.p+.5)/this.qs.length,this)}
 videos(){this.d.forEach((a,i)=>{const im=a.firstChild;if(this.unica&&!im.dataset.ok&&(Math.abs(i-this.p)<2.6||Math.abs(i-this.alvo)<1)){im.dataset.ok=1;im.src=this.qs[i].imagem}const perto=Math.abs(i-this.p)<1.3;let v=a.querySelector('video');if(perto&&!v&&this.qs[i].video&&!this.pausa&&this.fotos){v=el('video',{src:this.qs[i].video,muted:true,loop:true,playsInline:true});v.addEventListener('playing',()=>v.classList.add('on'),{once:true});a.insertBefore(v,a.querySelector('.pub'));v.play().catch(()=>{})}else if(v&&!perto&&!v.paused)v.pause();else if(v&&perto&&v.paused&&!this.pausa)v.play().catch(()=>{});else if(v&&this.pausa&&!v.paused)v.pause()})}
}
// Parede de nomes: toda quadrilha ocupa a mesma largura e a mesma altura. A que esta sob o mouse
// (ou no meio da tela, no celular) abre como sanfona, com a danca dentro das letras.
// tom claro da cor do figurino: entra so onde a cena e escura, para o nome continuar legivel
const claro=c=>{const v=(c||'#888888').match(/\w\w/g).map(x=>parseInt(x,16)),k=125/Math.max(...v);return`rgb(${v.map(x=>Math.min(255,x*k|0))})`};
class Nome{
 constructor(q){this.q=q;this.a=el('a',{href:ficha(q)});this.a.setAttribute('aria-label',q.nome+', '+q.cidade);this.i=[...q.nome].map(c=>el('i',{textContent:c===' '?'\u00a0':c}));this.n=el('span',{className:'d nm'},...this.i);this.c=el('small',{textContent:q.cidade});this.f=el('div',{className:'fd'});this.a.append(this.f,el('div',{className:'cm'},this.n),this.c);this.li=el('li',{},this.a)}
 tabela(){this.n.style.fontSize='100px';this.n.style.transform='';this.t=this.i.map(()=>[]);for(const w of LARG){this.i.forEach(i=>i.style.fontVariationSettings=`"wdth" ${w}`);this.i.forEach((i,k)=>this.t[k].push(i.offsetWidth?i.getBoundingClientRect().width/100:0))}}
 larg(k,w){const p=(w-50)/25,a=Math.min(3,p|0);return this.t[k][a]+(this.t[k][a+1]-this.t[k][a])*(p-a)}
 soma(w){return this.i.reduce((s,_,k)=>s+this.larg(k,w),0)}
 base(em){let a=50,b=150;for(let i=0;i<14;i++){const m=(a+b)/2;this.soma(m)<em?a=m:b=m}this.w=(a+b)/2}
 letras(f,o){const n=this.i.length;let s=0;this.i.forEach((e,k)=>{let w=this.w;if(o>.02){const d=((k+.5)/n-f)*3.2;w=Math.max(50,Math.min(150,w+o*75*(Math.exp(-d*d)-.5)))}s+=this.larg(k,w);const v=w.toFixed(1);if(e.v!==v)e.style.fontVariationSettings=`"wdth" ${e.v=v}`});this.s=s}
}
export function parede(caixa,qs,{cidade,az,conta}){
 const todos=qs.map(q=>new Nome(q));let ordem=sorteia(todos),vis=[],cols=[];const toque=matchMedia('(hover:none)');
 caixa.textContent='';caixa.classList.add('viva');caixa.append(...todos.map(n=>n.li));for(const n of todos)n.tabela();
 // metricas da letra: altura das maiusculas e posicao da linha de base
 const g=document.createElement('canvas').getContext('2d');g.font='900 100px Anybody';const mH=g.measureText('H'),mB=g.measureText('x'),CAP=mH.actualBoundingBoxAscent/100,A=mB.fontBoundingBoxAscent/100,D=mB.fontBoundingBoxDescent/100,BASE=(1-A-D)/2+A;
 let W,fs,h0,P=10;
 const arruma=()=>{const nc=caixa.clientWidth<760?1:2,gap=20;W=(caixa.clientWidth-gap*(nc-1))/nc;fs=(W-P*2)/7.3;h0=fs*CAP*1.6;for(const n of todos){n.n.style.fontSize=fs+'px';n.base(7.3);n.letras(.5,0)}
  const por=Math.ceil(vis.length/nc);cols=[];for(let c=0;c<nc;c++){const ns=vis.slice(c*por,c*por+por);if(!ns.length)continue;const H=ns.length*h0+Math.max(0,2.1-.15*ns.length)*h0;cols.push({ns,x:c*(W+gap),H,k:0,ak:0,p:0,alvo:0,f:.5})}
  caixa.style.height=Math.max(...cols.map(c=>c.H),0)+'px';for(const n of todos){n.a.style.width=W+'px';n.li.hidden=!vis.includes(n)}cols.forEach(desenha)};
 const desenha=c=>{const n=c.ns.length,ab=2.1*h0,min=(c.H-ab)/n,gs=c.ns.map((_,i)=>{const d=(i-c.p)/.55;return Math.exp(-d*d)}),s=gs.reduce((a,b)=>a+b)||1;let y=0;
  c.ns.forEach((m,i)=>{const o=c.k*gs[i],h=h0*(1-c.k)+(min+ab*gs[i]/s)*c.k,on=o>.3,st=m.a.style,tira=24*o,sy=(h-tira)/h0;if(m.on!==on){m.on=on;m.a.classList.toggle('on',on);on?abre(m):fecha(m)}
   st.transform=`translate(${c.x}px,${y.toFixed(2)}px)`;st.height=h.toFixed(2)+'px';m.letras(c.f,o);const b=h-tira-h0*.2*sy;m.n.style.top=(b-BASE*fs)+'px';m.n.style.transformOrigin=`0 ${BASE*fs}px`;m.n.style.transform=`scale(${((W-P*2)/(m.s*fs)).toFixed(4)},${sy.toFixed(4)})`;m.c.style.opacity=on?Math.min(1,o*1.3):0;y+=h})};
 const abre=m=>{clearTimeout(m.x);m.x=setTimeout(()=>{if(!m.f.firstChild){m.f.style.background=m.q.cor||'';m.f.append(...cena(m.q,true),el('i',{className:'luz'}));m.f.lastChild.style.background=claro(m.q.cor)}m.f.querySelector('video')?.play().catch(()=>{})},90)},fecha=m=>{clearTimeout(m.x);m.f.querySelector('video')?.pause()};
 let raf=0,ant=0;const anda=()=>{if(!raf){ant=performance.now();raf=requestAnimationFrame(passo)}};
 const passo=t=>{const dt=Math.min(50,t-ant);ant=t;let vivo=false;for(const c of cols){const e=parado?1:1-Math.exp(-dt/90),q=(a,b)=>Math.abs(b-a)<.002?b:a+(b-a)*e,k=q(c.k,c.ak),p=q(c.p,c.alvo),f=q(c.f,c.af??.5);if(k!==c.k||p!==c.p||f!==c.f){c.k=k;c.p=p;c.f=f;desenha(c);vivo=true}}raf=vivo?requestAnimationFrame(passo):0};
 const mira=(c,i,f)=>{c.alvo=Math.max(0,Math.min(c.ns.length-1,i));if(!c.k)c.p=c.alvo;c.ak=1;if(f!=null)c.af=f;anda()},solta=c=>{c.ak=0;anda()};
 caixa.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=caixa.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;for(const c of cols)x>=c.x&&x<=c.x+W&&y<c.H?mira(c,Math.floor(y/c.H*c.ns.length),(x-c.x)/W):solta(c)});
 caixa.addEventListener('pointerleave',e=>e.pointerType==='mouse'&&cols.forEach(solta));
 caixa.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))for(const c of cols){const i=c.ns.findIndex(m=>m.a===e.target);i<0?solta(c):mira(c,i,.5)}});caixa.addEventListener('focusout',()=>cols.forEach(solta));
 const rolar=()=>{if(!toque.matches)return;const r=caixa.getBoundingClientRect();if(r.bottom<-50||r.top>innerHeight+50)return cols.forEach(c=>c.k&&solta(c));for(const c of cols){const y=innerHeight*.5-r.top,i=Math.floor(y/c.H*c.ns.length);i<-1||i>c.ns.length?solta(c):mira(c,i,Math.max(0,Math.min(1,y/c.H*c.ns.length-i)))}};
 addEventListener('scroll',rolar,{passive:true});let lw=innerWidth;addEventListener('resize',()=>{if(innerWidth!==lw){lw=innerWidth;arruma()}});
 const cs=[...new Set(qs.map(q=>q.cidade))].sort((a,b)=>a.localeCompare(b,'pt-BR'));cidade.append(...cs.map(c=>el('option',{value:c,textContent:c})));
 const mostra=()=>{const c=cidade.value;for(const m of todos){m.on&&fecha(m);m.on=false;m.a.classList.remove('on')}vis=ordem.filter(m=>!c||m.q.cidade===c);caixa.append(...vis.map(m=>m.li));conta.textContent=vis.length+(vis.length===1?' quadrilha':' quadrilhas');arruma();rolar()};
 cidade.onchange=mostra;az.onclick=()=>{const on=az.getAttribute('aria-pressed')!=='true';az.setAttribute('aria-pressed',on);ordem=on?[...todos].sort((a,b)=>a.q.nome.localeCompare(b.q.nome,'pt-BR')):sorteia(todos);mostra()};
 mostra();return{cols:()=>cols}
}
