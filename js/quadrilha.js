/* Ficha da quadrilha: o texto já vem pronto na página; aqui entra só a cena em movimento. */
import{$,el,parado}from'./letras.js';

const caixa = $('#cena');
const video = caixa?.dataset.video;
if (video && !parado) {
  const v = el('video', { src: innerWidth < 700 ? video.replace('/cenas/', '/cenas/m/') : video, muted: true, loop: true, playsInline: true, autoplay: true });
  v.setAttribute('muted', '');
  caixa.append(v);
}

// Endereço antigo (quadrilha.html?id= ou ?slug=) leva à ficha.
if (location.pathname.endsWith('/quadrilha.html')) {
  const p = new URLSearchParams(location.search);
  const id = p.get('id'), slug = (p.get('slug') || p.get('q') || '').toLowerCase();
  fetch('/data/quadrilhas.json').then((r) => r.json()).then((qs) => {
    const q = qs.find((x) => (id && String(x.id) === id) || (slug && [x.slug, x.nome.toLowerCase()].includes(slug)));
    location.replace(q ? `/quadrilha/${q.slug}.html` : '/quadrilhas.html');
  }).catch(() => location.replace('/quadrilhas.html'));
}
