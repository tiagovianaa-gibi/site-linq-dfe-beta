import { formatDate, loadJSON, normalizeImageUrl } from "./shared.js";
import { escapeHtml, safeUrl } from "./news-html.mjs";

/*
  A inicial lê só data/noticias.json, que a sincronização refaz quando uma notícia
  é publicada, alterada ou apagada. Assim o celular não baixa o Firebase nem as
  capas em tamanho original.
*/
document.addEventListener("DOMContentLoaded", loadHomeNews);

async function loadHomeNews() {
  const grid = document.getElementById("home-news-list");
  if (!grid) return;

  const latest = ((await loadJSON("data/noticias.json")) || [])
    .slice()
    .sort((a, b) => new Date(b.data || "2000-01-01") - new Date(a.data || "2000-01-01"))
    .slice(0, 3);

  if (!latest.length) {
    grid.innerHTML = `<p class="muted">Nenhuma notícia cadastrada ainda.</p>`;
    return;
  }

  grid.innerHTML = latest
    .map((n) => {
      const imgSrc = normalizeImagePath(n.imagemCard || n.imagem || "");
      const imgStyle = buildImageStyle(n.imagemCardFit, n.imagemCardFocoX, n.imagemCardFocoY);
      const imgHtml = imgSrc
        ? `<img src="${imgSrc}" alt="${escapeHtml(n.titulo)}" loading="lazy" style="${imgStyle}" onerror="this.closest('.news-card').classList.add('no-image'); this.remove();">`
        : "";
      const dataTxt = n.data ? formatDate(n.data) : "";

      return `
        <article class="news-card">
          <a href="/noticias/${encodeURIComponent(n.slug)}/">
            ${imgHtml}
            <div class="news-card-body">
              ${dataTxt ? `<span class="news-date">${dataTxt}</span>` : ""}
              <h3>${escapeHtml(n.titulo)}</h3>
              ${n.resumo ? `<p>${escapeHtml(n.resumo)}</p>` : ""}
            </div>
          </a>
        </article>
      `;
    })
    .join("");
}

function normalizeImagePath(path = "") {
  return escapeHtml(safeUrl(normalizeImageUrl(path, "assets/banners/placeholder.jpg"), { image: true }));
}

function buildImageStyle(fit, focoX, focoY) {
  const finalFit = fit === "contain" ? "contain" : "cover";
  const x = Number.isFinite(focoX) ? focoX : 50;
  const y = Number.isFinite(focoY) ? focoY : 35;
  return `object-fit:${finalFit};object-position:${x}% ${y}%;`;
}
