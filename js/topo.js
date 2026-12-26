/* Menu do celular e título das páginas curtas, iguais no site inteiro. */
import{$,Danca,fontes,parado}from'./letras.js';

const menu = $('.menu'), botao = $('.abre-menu');
const abre = (on) => {
  menu.classList.toggle('on', on);
  botao.setAttribute('aria-expanded', on);
  document.body.style.overflow = on ? 'hidden' : '';
  (on ? $('.fecha', menu) : botao).focus();
};
botao.onclick = () => abre(true);
$('.fecha', menu).onclick = () => abre(false);
menu.addEventListener('click', (e) => e.target.closest('a') && abre(false));
addEventListener('keydown', (e) => e.key === 'Escape' && menu.classList.contains('on') && abre(false));

// Título marcado com data-danca: ocupa a linha toda e as letras seguem o mouse (ou o tempo, no celular).
const h1 = $('h1[data-danca]');
if (h1) fontes().then(() => {
  const t = new Danca(h1);
  let f = 0, alvo = .5, livre = true, a = performance.now(), w = innerWidth;
  t.poe(parado ? .5 : 0);
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; t.mede(); } });
  if (parado) return;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { livre = false; alvo = e.clientX / innerWidth; } });
  const passo = (agora) => {
    if (livre) alvo = .5 + .5 * Math.sin((agora - a) / 1400 - 1.57);
    const v = f + (alvo - f) * .09;
    if (Math.abs(v - f) > .0005 && scrollY < innerHeight) t.poe(f = v);
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
});
