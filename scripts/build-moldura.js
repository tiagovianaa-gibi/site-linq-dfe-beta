/*
  Põe o topo, o menu, o rodapé e as letras da Liga em todas as páginas públicas.
  Pode rodar quantas vezes quiser. Ficam de fora o portal por dentro e a
  cerimônia do Troféu, que têm visual próprio.
*/
const fs = require("fs");
const path = require("path");
const { topo, rodape, LETRAS } = require("./moldura");

const ROOT = path.resolve(__dirname, "..");
const FORA = new Set(["portal-dashboard.html", "manutencao.html", "preview-certificado.html", "filiadas.html", "quadrilha.html", "cartas.html"]);
const PASTAS = ["noticia", "noticias", "bloco-arriuna", "pre-junino", "trofeu-quadrilheiro", "central-de-dados"];

function lista(dir, fundo) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const f = path.posix.join(dir, e.name);
    if (e.isDirectory()) return fundo ? lista(f, true) : [];
    return e.name.endsWith(".html") && !FORA.has(f) ? [f] : [];
  });
}

const troca = (html, novo, ...padroes) => {
  const p = padroes.find((x) => x.test(html));
  return p ? html.replace(p, () => novo) : html;
};

const arquivos = [...lista(".", false), ...PASTAS.flatMap((d) => lista(d, true)), "portal/sorteio-2026.html"];
let mudou = 0;
for (const f of arquivos) {
  const alvo = path.join(ROOT, f);
  const antes = fs.readFileSync(alvo, "utf8");
  const nl = antes.includes("\r\n") ? "\r\n" : "\n";
  let html = antes.replace(/\r\n/g, "\n");
  html = troca(html, topo(f), /<!-- topo:inicio -->[\s\S]*?<!-- topo:fim -->/, /<nav>[\s\S]*?<\/nav>/);
  html = troca(html, rodape(), /<!-- rodape:inicio -->[\s\S]*?<!-- rodape:fim -->/, /<footer class="site-footer"[\s\S]*?<\/footer>/);
  if (!html.includes("topo:inicio")) html = html.replace(/<body[^>]*>/, (b) => `${b}\n${topo(f)}`);
  if (!html.includes("rodape:inicio")) html = html.replace("</body>", () => `${rodape()}\n</body>`);
  if (!html.includes("/css/liga.min.css")) {
    html = html.replace(/<link rel="stylesheet" href="[^"]*css\/style\.min\.css"\s*\/?>/, (l) => `${l}\n${LETRAS}`);
  }
  // Páginas de conteúdo recebem o tratamento de letras e linhas da folha liga.css.
  if (html.includes("style.min.css")) {
    html = html.replace(/<main([^>]*)>/, (tudo, a) => {
      if (/class="[^"]*\bconteudo\b/.test(a)) return tudo;
      return /class="/.test(a) ? `<main${a.replace('class="', 'class="conteudo ')}>` : `<main class="conteudo"${a}>`;
    });
  }
  html = html.replace(/\n/g, nl);
  if (html !== antes) { fs.writeFileSync(alvo, html); mudou++; }
  if (!html.includes("/css/liga.min.css")) console.warn("sem folha de estilo:", f);
}
console.log(`Moldura: ${arquivos.length} páginas, ${mudou} atualizadas.`);
