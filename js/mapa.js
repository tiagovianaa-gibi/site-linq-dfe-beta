/* ============================================
   MAPA.JS - Logica do mapa com Leaflet
   ============================================ */

import { loadJSON, debounce, slugify } from './shared.js';

let map = null;
let markers = [];
let cidades = [];
let cidadesAbertas = [];
let quadrilhas = [];
let currentFilter = 'all';
let currentSearch = '';

function cleanText(str) {
  return (str || '').normalize('NFC').trim();
}

function normalizeSearch(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getQuadrilhaHref(quad) {
  return `quadrilha/${quad.slug || slugify(quad.nome || '')}.html`;
}

function setActiveFilterButton(grupo) {
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    const text = (btn.textContent || '').trim();
    const btnGroup = text === 'Todas' ? 'all' : text;
    btn.classList.toggle('active', btnGroup === grupo);
  });
}

function renderFallbackList(filtered) {
  const listRoot = document.getElementById('mapaListaFallback');
  const empty = document.getElementById('mapaListaEmpty');
  if (!listRoot) return;

  const cidades = new Map();
  filtered.forEach((quad) => {
    const cidade = cleanText(quad.cidade) || 'Cidade nao informada';
    if (!cidades.has(cidade)) cidades.set(cidade, []);
    cidades.get(cidade).push(quad);
  });

  const orderedCities = Array.from(cidades.keys()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!orderedCities.length) {
    listRoot.innerHTML = '';
    if (empty) empty.classList.remove('hidden');
    return;
  }

  if (empty) empty.classList.add('hidden');

  listRoot.innerHTML = orderedCities
    .map((cidade) => {
      const items = cidades
        .get(cidade)
        .slice()
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));

      const links = items
        .map((quad) => {
          const grupoClass = grupoDe(quad) === 'Especial' ? 'badge' : 'badge badge-secondary';
          return `<li style="display:flex; align-items:center; gap:8px; margin:0 0 6px;">
              <a href="${getQuadrilhaHref(quad)}">${cleanText(quad.nome)}</a>
              <span class="${grupoClass}">${grupoDe(quad)}</span>
            </li>`;
        })
        .join('');

      return `<article class="card"><div class="card-body">
          <h3 class="card-title" style="margin-bottom:10px;">${cidade}</h3>
          <ul class="link-list" style="display:block;">${links}</ul>
        </div></article>`;
    })
    .join('');
}

// O mapa mostra o grupo da temporada 2027.
const grupoDe = (q) => (q.grupo_2027 === 'especial' ? 'Especial' : 'Acesso');

function buildFilteredList() {
  let filtered = [...quadrilhas];

  if (currentFilter !== 'all') {
    filtered = filtered.filter((q) => grupoDe(q) === currentFilter);
  }

  if (currentSearch) {
    const searchLower = normalizeSearch(currentSearch);
    filtered = filtered.filter((q) =>
      normalizeSearch(q.nome).includes(searchLower) ||
      normalizeSearch(q.cidade).includes(searchLower)
    );
  }

  return filtered;
}

function initMap() {
  if (!window.L) return;

  map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false }).setView([-15.79, -47.87], 9);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    className: 'mapa-fundo',
  }).addTo(map);

  map.on('zoomend', desenharBolhas);
}

const tamanhoBolha = (total) => Math.min(44 + (total - 1) * 2, 64);

// Junta as cidades cujas bolhas se encostariam no zoom atual.
function agruparCidades() {
  const grupos = cidades.map((c) => ({
    cidades: [c],
    total: c.quadrilhas.length,
    ponto: map.project(c.coords),
  }));

  for (let i = 0; i < grupos.length; i++) {
    for (let j = i + 1; j < grupos.length; j++) {
      const a = grupos[i];
      const b = grupos[j];
      const minimo = (tamanhoBolha(a.total) + tamanhoBolha(b.total)) / 2 + 4;
      if (a.ponto.distanceTo(b.ponto) >= minimo) continue;

      const total = a.total + b.total;
      a.ponto = a.ponto.multiplyBy(a.total).add(b.ponto.multiplyBy(b.total)).divideBy(total);
      a.cidades.push(...b.cidades);
      a.total = total;
      grupos.splice(j, 1);
      // A bolha mudou de lugar e de tamanho: confere tudo de novo.
      i = -1;
      break;
    }
  }

  return grupos;
}

const contar = (n) => `${n} ${n === 1 ? 'quadrilha' : 'quadrilhas'}`;

function desenharBolhas() {
  if (!map) return;
  markers.forEach((marker) => marker.remove());

  markers = agruparCidades().map((grupo) => {
    const lado = tamanhoBolha(grupo.total);
    const nomes = grupo.cidades.map((c) => cleanText(c.cidade)).join(', ');
    const aberta = grupo.cidades.some((c) => cidadesAbertas.includes(c));
    const rotulo = `${nomes}: ${contar(grupo.total)}`;

    const marker = L.marker(map.unproject(grupo.ponto), {
      icon: L.divIcon({
        className: `mapa-bolha${aberta ? ' aberta' : ''}`,
        html: String(grupo.total),
        iconSize: [lado, lado],
      }),
      title: rotulo,
    }).addTo(map);

    marker.getElement().setAttribute('aria-label', rotulo);
    marker.on('click', () => abrirCidades(grupo.cidades));
    return marker;
  });
}

function abrirCidades(lista) {
  cidadesAbertas = lista;
  renderCidades();
  desenharBolhas();

  // Cidades juntas: aproxima para separar.
  if (lista.length > 1) enquadrar(lista);
}

function renderCidades() {
  const painel = document.getElementById('mapaCidade');
  if (!painel) return;

  painel.innerHTML = cidadesAbertas
    .slice()
    .sort((a, b) => a.cidade.localeCompare(b.cidade, 'pt-BR'))
    .map(({ cidade, quadrilhas: quads }) => {
      const itens = quads
        .slice()
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((q) => `<li><a href="${getQuadrilhaHref(q)}">${cleanText(q.nome)}</a><span>${grupoDe(q)}</span></li>`)
        .join('');
      return `<div><h3>${cleanText(cidade)}</h3><ul class="mapa-quadrilhas">${itens}</ul></div>`;
    })
    .join('') || '<p>Toque em um número para ver as quadrilhas da cidade.</p>';
}

function enquadrar(lista) {
  map.fitBounds(L.latLngBounds(lista.map((c) => c.coords)), {
    paddingTopLeft: [36, 36],
    paddingBottomRight: [36, 44],
    maxZoom: 13,
    animate: false,
  });
}

function addMarkers(filtered) {
  if (!map) return;

  const porCidade = new Map();
  filtered.forEach((quad) => {
    if (!quad.coords || quad.coords.lat == null || quad.coords.lng == null) return;
    if (!porCidade.has(quad.cidade)) {
      porCidade.set(quad.cidade, { cidade: quad.cidade, quadrilhas: [], coords: quad.coords });
    }
    porCidade.get(quad.cidade).quadrilhas.push(quad);
  });

  cidades = [...porCidade.values()];
  cidadesAbertas = cidades.length === 1 ? [...cidades] : [];
  renderCidades();
  if (cidades.length) enquadrar(cidades);
  desenharBolhas();
}

function render() {
  const filtered = buildFilteredList();
  renderFallbackList(filtered);
  addMarkers(filtered);
}

window.filterMapa = function filterMapa(grupo) {
  currentFilter = grupo;
  setActiveFilterButton(grupo);
  render();
};

async function init() {
  initMap();

  const excludedSlugs = new Set(['xuva-de-prata', 'sol-de-maria']);
  const loaded = (await loadJSON('data/quadrilhas.json')) || [];
  quadrilhas = loaded.filter((q) => {
    const slug = (q.slug || slugify(q.nome || '')).toLowerCase();
    return !excludedSlugs.has(slug);
  });
  render();

  const searchInput = document.getElementById('searchMapa');
  if (searchInput) {
    const debouncedSearch = debounce(() => {
      currentSearch = searchInput.value;
      render();
    }, 300);

    searchInput.addEventListener('input', debouncedSearch);
  }

}

init();
