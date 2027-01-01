/*
  Topo, menu e rodapé do site inteiro. Mudou aqui: npm run build:moldura.
  Todos os endereços começam por "/" para servir em qualquer pasta.
*/
const MENU = [
  ["Circuito", "/circuito.html", "circuito"],
  ["Quadrilhas", "/quadrilhas.html", "quadrilhas"],
  ["Dados", "/central-de-dados/", "dados"],
  ["Notícias", "/noticias.html", "noticias"],
  ["A Liga", "/#liga", "liga"],
];
const RODAPE = [
  ["Mapa das quadrilhas", "/mapa.html"],
  ["Acervo", "/acervo.html"],
  ["Fotos", "/fotos.html"],
  ["Documentos", "/documentos.html"],
  ["Diretoria", "/diretoria.html"],
  ["Entrar na Liga", "/novas-filiacoes.html"],
  ["Portal da Liga", "/portal.html"],
  ["Instagram", "https://instagram.com/linqdfe"],
  ["linqdfeadm@gmail.com", "mailto:linqdfeadm@gmail.com"],
];
const APOIE = ["Apoie a Liga", "/#apoie"];

// Em qual item do menu cada página fica marcada.
function secao(arquivo) {
  if (/^(circuito|grupo-|temporada-|campeoes|confebraq|edicoes|calendario|inscricao-avaliadores|portal\/sorteio)/.test(arquivo)) return "circuito";
  if (/^(quadrilha|filiadas|mapa)/.test(arquivo)) return "quadrilhas";
  if (/^noticia/.test(arquivo)) return "noticias";
  if (/^central-de-dados/.test(arquivo)) return "dados";
  if (/^(bloco|pre-junino|trofeu|diretoria|documentos|novas-filiacoes)/.test(arquivo)) return "liga";
  return "";
}

const link = ([nome, href], extra = "") => `<a href="${href}"${extra}>${nome}</a>`;

function topo(arquivo) {
  const aqui = secao(arquivo);
  const marca = (item) => (item[2] && item[2] === aqui ? ' aria-current="true"' : "");
  return `<!-- topo:inicio -->
<header class="topo">
  <a href="/" aria-label="Página inicial da Liga"><img src="/assets/logos/liga.png" alt="Liga Independente de Quadrilhas Juninas do DF e Entorno" height="42"></a>
  <nav aria-label="Principal">${MENU.map((i) => link(i, marca(i))).join("")}${link(APOIE, ' class="apoie"')}</nav>
  <button class="abre-menu" type="button" aria-expanded="false">Menu</button>
</header>
<div class="menu" role="dialog" aria-label="Menu"><button class="fecha" type="button">Fechar</button>${[...MENU, APOIE].map((i) => link(i, ` class="d"${marca(i)}`)).join("")}</div>
<script type="module" src="/js/topo.min.js"></script>
<!-- topo:fim -->`;
}

const rodape = () => `<!-- rodape:inicio -->
<footer class="rodape">
  <span>Liga Independente de Quadrilhas Juninas do DF e Entorno</span>
  <nav aria-label="Rodapé">${RODAPE.map((i) => link(i)).join("")}</nav>
</footer>
<!-- rodape:fim -->`;

const LETRAS = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,900&family=Hanken+Grotesk:wght@500..700&display=swap">
<link rel="stylesheet" href="/css/liga.min.css">`;

module.exports = { topo, rodape, LETRAS };
