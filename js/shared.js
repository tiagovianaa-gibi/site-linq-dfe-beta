/* ============================================
   SHARED.JS - Funções Compartilhadas
   ============================================ */

/**
 * Carrega um arquivo JSON
 * VOCS S" MUDA AQUI: caminho dos arquivos JSON em /data/
 */
export async function loadJSON(path) {
  try {
    const response = await fetch(withRoot(path));
    if (!response.ok) {
      throw new Error(`Erro ao carregar ${path}: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Erro ao carregar JSON:', error);
    return null;
  }
}

const ROOT_URL = new URL("/", window.location.origin).href;

function withRoot(path) {
  if (!path) return path;
  if (path.startsWith("http") || path.startsWith("/")) return path;
  return new URL(path, ROOT_URL).href;
}


/**
 * Converte string para slug (sem acentos, com hífens)
 * Ex: "Arroxa o Nó" ?' "arroxa-o-no"
 */
export function slugify(text) {
  if (!text) return '';
  
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^\w\s-]/g, '') // Remove caracteres especiais
    .replace(/\s+/g, '-') // Espaços para hífens
    .replace(/-+/g, '-') // Múltiplos hífens para um só
    .trim();
}

function normalizeImagePath(value, folder) {
  if (!value) return "";
  if (value.includes("/")) return value;
  if (!folder) return value;
  return `${folder}/${value}`;
}

function hasImageExtension(value) {
  return /\.(png|jpe?g)$/i.test(value || "");
}

export function buildPhotoCandidates(value, folder = "assets/fotos-quadrilhas") {
  if (!value) return [];
  const normalized = normalizeImagePath(value, folder);
  if (hasImageExtension(normalized)) {
    return [withRoot(normalized)];
  }
  return [
    withRoot(`${normalized}.png`),
    withRoot(`${normalized}.jpg`),
    withRoot(`${normalized}.jpeg`),
  ];
}

export function setupImageFallbacks(root = document) {
  const images = root.querySelectorAll("img[data-candidates]");
  images.forEach((img) => {
    const candidates = (img.dataset.candidates || "")
      .split("|")
      .filter(Boolean);
    if (!candidates.length) return;
    let index = 0;
    img.addEventListener("error", () => {
      index += 1;
      if (index < candidates.length) {
        img.src = candidates[index];
        return;
      }
      const fallback = img.dataset.fallback;
      if (fallback) {
        img.src = fallback;
      } else {
        img.style.display = "none";
      }
    });
  });
}

export function applyImageCandidates(img, candidates, fallback) {
  if (!img || !Array.isArray(candidates) || candidates.length === 0) {
    if (img && fallback) img.src = withRoot(fallback);
    return;
  }
  img.dataset.candidates = candidates.join("|");
  if (fallback) img.dataset.fallback = withRoot(fallback);
  img.src = candidates[0];
  setupImageFallbacks(img.parentElement || img);
}

/**
 * Aplica focal point na imagem (foco no rosto)
 * VOCS S" MUDA AQUI: ajuste focal no JSON (x, y de 0 a 1)
 */
export function applyFocal(img, focal) {
  if (!img || !focal) return;
  
  const x = (focal.x || 0.5) * 100;
  const y = (focal.y || 0.18) * 100;
  
  img.style.objectPosition = `${x}% ${y}%`;
  img.style.objectFit = 'cover';
}

// ===== Captura de erros globais (pode ser enviada a um webhook/Sentry) =====
const ERROR_LOG_ENDPOINT = window?.ENV_ERROR_WEBHOOK || null;

function reportError(payload) {
  if (!ERROR_LOG_ENDPOINT || typeof fetch !== 'function') return;
  try {
    fetch(ERROR_LOG_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch (_) {
    // ignore
  }
}

window.addEventListener('error', (event) => {
  reportError({
    type: 'error',
    message: event.message,
    filename: event.filename,
    lineno: event.lineno,
    colno: event.colno,
  });
});

window.addEventListener('unhandledrejection', (event) => {
  reportError({
    type: 'unhandledrejection',
    reason: event.reason ? event.reason.toString() : 'unknown',
  });
});

/**
 * Retorna URL da foto da quadrilha
 * Prioridade: foto no JSON ?' slug automático ?' placeholder
 * VOCS S" MUDA AQUI: caminho das fotos em assets/fotos-quadrilhas/
 */
export function getQuadrilhaPhoto(quadrilha, useCapa = false) {
  // Se pedir capa e tiver foto_capa, usa ela
  if (useCapa && quadrilha.foto_capa) {
    const candidates = buildPhotoCandidates(quadrilha.foto_capa);
    return candidates[0] || withRoot("assets/banners/placeholder.jpg");
  }
  
  // Usa foto normal
  if (quadrilha.foto) {
    const candidates = buildPhotoCandidates(quadrilha.foto);
    return candidates[0] || withRoot("assets/banners/placeholder.jpg");
  }
  
  // Fallback: tenta slug
  const slug = quadrilha.slug || slugify(quadrilha.nome);
  if (slug) {
    const candidates = buildPhotoCandidates(slug);
    return candidates[0] || withRoot("assets/banners/placeholder.jpg");
  }

  return withRoot("assets/banners/placeholder.jpg");
}

export function getQuadrilhaPhotoCandidates(quadrilha, useCapa = false) {
  if (useCapa && quadrilha.foto_capa) return buildPhotoCandidates(quadrilha.foto_capa);
  if (quadrilha.foto) return buildPhotoCandidates(quadrilha.foto);
  const slug = quadrilha.slug || slugify(quadrilha.nome);
  return slug ? buildPhotoCandidates(slug) : [];
}

/**
 * Aplica foco em rosto para cards de destaque (campeãs/destaques)
 */
export function applyFaceCrop(img) {
  if (!img) return;
  img.style.objectFit = 'cover';
  img.style.objectPosition = '50% 30%'; // sobe o foco para preservar rosto
}

/** Dropdown de Quadrilhas no menu principal */
async function initQuadrilhaDropdown(dataUrl) {
  const menu = document.querySelector('.nav-quadrilha-menu');
  const li = menu ? menu.closest('li') : null;
  if (!li || !menu) return;

  // Evita reprocessar
  if (menu.dataset.loaded === 'true') return;

  const data = await loadJSON(dataUrl || 'data/quadrilhas.json');
  if (!Array.isArray(data) || !data.length) {
    menu.innerHTML = '<span class="dropdown-empty">N&#227;o foi poss&#237;vel carregar.</span>';
    return;
  }

  const excludedSlugs = new Set(["xuva-de-prata", "sol-de-maria"]);
  const sorted = [...data]
    .filter((q) => !excludedSlugs.has((q.slug || slugify(q.nome || "")).toLowerCase()))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  menu.innerHTML = sorted
    .map(q => {
      const href = `/quadrilha/${q.slug || slugify(q.nome)}.html`;
      return `<a href="${href}">${q.nome}</a>`;
    })
    .join('');
  menu.dataset.loaded = 'true';
}

// Executa assim que o DOM estiver pronto
const runWhenReady = (fn) => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  } else {
    fn();
  }
};

function initRankingFilters() {
  const scopes = document.querySelectorAll('[data-ranking-scope]');
  scopes.forEach((scope) => {
    const select = scope.querySelector('[data-ranking-filter] select');
    const panels = Array.from(scope.querySelectorAll('[data-ranking-panel]'));
    if (!select || panels.length === 0) return;

    const updatePanels = () => {
      const value = select.value;
      panels.forEach((panel) => {
        const key = panel.getAttribute('data-ranking-panel');
        const shouldShow = value === 'all' || value === key;
        panel.style.display = shouldShow ? '' : 'none';
      });
    };

    select.addEventListener('change', updatePanels);
    updatePanels();
  });
}

function setupAccessibilityHelpers() {
  const nav = document.querySelector('nav');
  if (nav && !nav.getAttribute('aria-label')) {
    nav.setAttribute('aria-label', 'Navegação principal');
  }

  const main = document.querySelector('main');
  if (main && !main.getAttribute('role')) {
    main.setAttribute('role', 'main');
  }

  const footer = document.querySelector('footer');
  if (footer && !footer.getAttribute('aria-label')) {
    footer.setAttribute('aria-label', 'Rodapé');
  }
}

runWhenReady(initRankingFilters);
runWhenReady(setupAccessibilityHelpers);

// "2026-08-11" sem hora é lido como UTC e, no Brasil, viraria o dia 10.
function parseLocalDate(value) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  return new Date(dateOnly ? `${value}T00:00:00` : value);
}

/**
 * Formata data para exibição
 */
export function formatDate(dateString) {
  if (!dateString) return '';
  
  const date = parseLocalDate(dateString);
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return date.toLocaleDateString('pt-BR', options);
}

/**
 * Formata data curta (DD/MM/YYYY)
 */
export function formatDateShort(dateString) {
  if (!dateString) return '';
  
  const date = parseLocalDate(dateString);
  return date.toLocaleDateString('pt-BR');
}

/**
 * Sanitiza HTML básico (prevenção XSS)
 */
export function sanitizeHTML(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Cria elemento com fallback
 */
export function createElement(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content) el.innerHTML = content;
  return el;
}

/**
 * Debounce para otimizar buscas
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Normaliza string para busca (remove acentos, lowercase)
 */
export function normalize(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Evita codificar duas vezes (%20 virar %2520).
function safeDecodeUri(value) {
  try {
    return decodeURI(value);
  } catch (e) {
    return value;
  }
}

/**
 * Troca a capa do Firebase Storage (original, vários MB) pela cópia reduzida que a
 * sincronização guarda em assets/noticias/. Sem cópia, mantém o endereço original.
 */
export function useLocalNewsImages(items, localItems) {
  const files = new Set(
    (localItems || [])
      .flatMap((n) => [n.imagem, n.imagemCard])
      .filter((path) => /^assets\/noticias\//.test(path || ''))
      .map((path) => path.split('/').pop())
  );
  const localById = new Map((localItems || []).map((n) => [n.id, n]));
  const pick = (item, field) => {
    const url = String(item[field] || '');
    if (/^data:/i.test(url)) return localById.get(item.id)?.[field] || url;
    if (!/^https:\/\/firebasestorage\./i.test(url)) return url;
    const name = safeDecodeUri(url.split('?')[0]).split(/%2F|\//i).pop();
    return files.has(name) ? `assets/noticias/${name}` : url;
  };
  items.forEach((item) => {
    item.imagem = pick(item, 'imagem');
    item.imagemCard = pick(item, 'imagemCard');
  });
  return items;
}

/** Miniatura (480 px) de uma foto de quadrilha; ver scripts/optimize-images.js. */
export function getMiniPhoto(url) {
  return String(url || '').replace('fotos-quadrilhas/', 'fotos-quadrilhas/mini/');
}

/**
 * Normaliza uma URL de imagem para uso no site
 * - aceita string ou objeto { url }
 * - converte gs:// para URL https do Firebase Storage
 * - remove barras iniciais para funcionar no GitHub Pages
 * - codifica espa?õos e caracteres especiais
 */
export function normalizeImageUrl(value, fallback = '') {
  let url = value;

  if (url && typeof url === 'object') {
    if (typeof url.url === 'string') {
      url = url.url;
    } else if (typeof url.path === 'string') {
      url = url.path;
    } else if (Array.isArray(url) && url.length) {
      url = url[0];
    }
  }

  url = (url || '').toString().trim();
  if (!url) return fallback;

  // gs://bucket/path/file => https://firebasestorage.googleapis.com/v0/b/bucket/o/path/file?alt=media
  if (/^gs:\/\//i.test(url)) {
    try {
      const withoutScheme = url.replace(/^gs:\/\//i, '');
      const [bucket, ...rest] = withoutScheme.split('/');
      const path = rest.join('/');
      if (bucket && path) {
        return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`;
      }
    } catch (e) {
      // segue para fallback
    }
  }

  // http/https mant?m como est?
  if (/^https?:\/\//i.test(url)) return url;

  // Remove barra inicial para n?"o quebrar caminho no GitHub Pages
  const clean = url.replace(/^\/+/, '');
  if (!clean) return fallback;

  // Se veio s?ü o nome do arquivo (ex.: "foto.jpg"), presume pasta de noticias
  // para evitar 404 no GitHub Pages quando o Firestore salva apenas o basename
  if (!clean.includes('/') && /\.(jpg|jpeg|png|gif|webp|avif)$/i.test(clean)) {
    return `assets/noticias/${encodeURI(safeDecodeUri(clean))}`;
  }

  // Codifica espa?õos e caracteres especiais sem quebrar slashes
  return encodeURI(safeDecodeUri(clean));
}






