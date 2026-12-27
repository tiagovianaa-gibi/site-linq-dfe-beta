/* Página inicial: abertura em sanfona, parede de nomes e as três últimas notícias. */
import{$,el,Danca,fontes,rola}from'./letras.js';
import{dados,parede,Sanfona,sorteia}from'./vitrine.js';

async function inicio() {
const [qs] = await Promise.all([dados(), fontes()]);

// No celular o título quebra em duas linhas, cada uma na largura toda.
const h = $('#t');
let linhas;
if (innerWidth < 700) {
  h.setAttribute('aria-label', h.textContent);
  h.textContent = '';
  h.append(...['O futuro', 'é junino'].map((x) => el('span', { textContent: x })));
  linhas = [...h.children].map((s) => { s.dataset.max = '.2'; return new Danca(s); });
} else linhas = [new Danca(h)];

// A letra larga do título acompanha a dobra aberta; o nome da quadrilha anda junto.
const quem = $('#quem'), nome = $('b', quem), cidade = $('span', quem);
let atual = '';
const sanfona = new Sanfona($('#sf'), sorteia(qs), (q, x, f, s) => {
  linhas.forEach((l, i) => l.poe(linhas.length > 1 && i ? 1 - f : f));
  if (q.nome !== atual) { atual = nome.textContent = q.nome; cidade.textContent = q.cidade; }
  const lim = s.W - quem.offsetWidth - 110;
  quem.style.transform = `translateX(${Math.max(16, Math.min(lim, x + (x < 16 ? 16 : 0))).toFixed(1)}px)`;
});

const pausa = $('#pausa');
const rotulo = () => { pausa.textContent = sanfona.pausa ? 'Mover' : 'Pausar'; pausa.setAttribute('aria-pressed', sanfona.pausa); };
pausa.onclick = () => { sanfona.pausa = !sanfona.pausa; rotulo(); };
rotulo();

let w = innerWidth;
addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; linhas.forEach((l) => l.mede()); } });

parede($('#parede'), qs, { cidade: $('#cidade'), az: $('#az'), conta: $('#conta') });
rola([...document.querySelectorAll('.r')].map((e) => new Danca(e)));

// Três últimas notícias. As que citam uma quadrilha no título ficam só na página de notícias,
// para nenhuma aparecer mais do que as outras na abertura do site.
const minusculas = (t) => (t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t);
const noticias = await fetch('/data/noticias.json').then((r) => r.json()).catch(() => []);
const comPagina = new Set(noticias.map((n) => n.slug));
const mostra = (lista) => $('#not').replaceChildren(...lista
  .filter((n) => n.titulo && n.data && n.slug && !qs.some((q) => n.titulo.toLowerCase().includes(q.nome.toLowerCase())))
  .sort((a, b) => b.data.localeCompare(a.data))
  .slice(0, 3)
  .map((n) => el('li', {}, el('a', { href: comPagina.has(n.slug) ? `/noticias/${encodeURIComponent(n.slug)}/` : `/noticia.html?slug=${encodeURIComponent(n.slug)}` },
    el('time', { dateTime: n.data, textContent: new Date(`${n.data}T12:00`).toLocaleDateString('pt-BR') }),
    el('span', { textContent: minusculas(n.titulo) })))));
mostra(noticias);

if (location.hash) $(location.hash)?.scrollIntoView();

// O arquivo acima só muda na sincronização, que pode levar horas. Aqui entra o que está publicado agora.
publicadas(noticias).then((l) => l.length && mostra(l)).catch(() => {});
}

// Consulta direta ao Firestore, sem o SDK, para a página continuar leve. Se falhar, fica a lista do arquivo.
async function publicadas(arquivo) {
  await import('/js/runtime-config.js');
  const { apiKey, projectId } = window.RUNTIME_CONFIG.firebase;
  const campos = ['titulo', 'slug', 'dataPublicacao', 'dataAtualizacao', 'dataCriacao'];
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: {
      select: { fields: campos.map((fieldPath) => ({ fieldPath })) },
      from: [{ collectionId: 'noticias' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'publicada' } } },
    } }),
  });
  if (!r.ok) return [];
  return (await r.json()).filter((x) => x.document).map(({ document: d }) => {
    const v = (c) => d.fields?.[c]?.timestampValue || d.fields?.[c]?.stringValue || '';
    const id = d.name.split('/').pop();
    return {
      titulo: v('titulo'),
      slug: v('slug') || arquivo.find((n) => n.id === id)?.slug,
      data: (v('dataPublicacao') || v('dataAtualizacao') || v('dataCriacao')).slice(0, 10),
    };
  });
}

inicio();
