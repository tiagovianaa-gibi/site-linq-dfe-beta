/*
  Tudo o que o site mostra das quadrilhas nasce de data/quadrilhas.json:
    data/vitrine.json        sanfona e parede de nomes
    quadrilha/<slug>.html    ficha de cada uma (cria a que faltar)
    index.html e quadrilhas.html   lista em texto e dados para os buscadores
    grupo-especial.html e grupo-acesso.html   painel com as quadrilhas de cada grupo
  O grupo da temporada está em grupo_2027; o campo "grupo" é o de 2026.
  Quadrilha nova: entra no cadastro, com a foto em assets/fotos-quadrilhas/, e
  npm run build:quadrilhas. Se houver a cena em assets/cenas/<slug>.mp4 e .webp
  (e as versões de celular em assets/cenas/m/), ela entra no lugar da foto.
*/
const fs = require("fs");
const path = require("path");
const { topo, rodape, LETRAS } = require("./moldura");

const ROOT = path.resolve(__dirname, "..");
const BASE = "https://linqdfe.com.br";
const FORA = new Set(["xuva-de-prata", "sol-de-maria"]);

const at = (f) => path.join(ROOT, f);
const json = (f) => JSON.parse(fs.readFileSync(at(f), "utf8").replace(/^\uFEFF/, ""));
const tem = (f) => fs.existsSync(at(f));
const h = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (o) => JSON.stringify(o, null, 2).replace(/</g, "\\u003c");
// "a confirmar" no cadastro é campo vazio na ficha.
const certo = (v) => (v && !/confirmar/i.test(v) ? v.trim().replace(/^["“]|["”]$/g, "") : "");
const grava = (f, txt) => {
  const nl = tem(f) && fs.readFileSync(at(f), "utf8").includes("\r\n") ? "\r\n" : "\n";
  fs.writeFileSync(at(f), txt.replace(/\r\n/g, "\n").replace(/\n/g, nl));
};

const cores = json("scripts/quadrilhas-cores.json");
const arquivo = json("data/historico_circuito.json");
// Títulos do Especial antes de 2022 e pódios no Nacional.
const campeas = json("dashboard/assets/notas/campeas.json");
const quadrilhas = json("data/quadrilhas.json")
  .filter((q) => !FORA.has(q.slug))
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

function historico(q) {
  const grupo = (g) => (/acesso/i.test(g || "") ? "Acesso" : /especial/i.test(g || "") ? "Especial" : "-");
  const pontos = (v) => (typeof v === "number" ? v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : v || "-");
  const anos = (q.historico || []).map((x) => [x.ano, grupo(x.grupo || q[`grupo_${x.ano}`] || q.grupo), x.pos, x.pontos ?? x.total]);
  const falta = (ano) => !anos.some((x) => x[0] === ano);
  for (const ano of [2025, 2026]) {
    if (falta(ano) && q[`posicao_${ano}`]) anos.push([ano, grupo(q[`grupo_${ano}`] || q.grupo), q[`posicao_${ano}`], q[`pontos${ano}`]]);
  }
  for (const ano of [2024, 2023, 2022]) {
    for (const g of ["acesso", "especial"]) {
      const x = (arquivo[ano]?.[g] || []).find((i) => i.quadrilha === q.nome);
      if (x && falta(ano)) anos.push([ano, grupo(g), x.pos, x.total]);
    }
  }
  for (const [ano, nome] of Object.entries(campeas.especial)) if (nome === q.nome && falta(+ano)) anos.push([+ano, "Especial", 1]);
  return [
    ...anos.map((x) => [x[0], x[1], +x[2] === 1 ? "Campeã" : x[2] ? `${x[2]}º` : "-", pontos(x[3])]),
    ...Object.entries(campeas.nacional).filter(([, x]) => x[1] === q.nome).map(([ano, x]) => [+ano, "CONFEBRAQ", `${x[0]} nacional`, "-"]),
  ].sort((a, b) => b[0] - a[0]);
}

const frases = (t) => (t.match(/.+?[.!?]+(?=\s|$)/g) || [t]).map((x) => x.trim());

function ficha(q, i) {
  const p = q.perfil || {};
  const cena = tem(`assets/cenas/${q.slug}.webp`);
  const video = tem(`assets/cenas/${q.slug}.mp4`);
  const tema = certo(p.tema_2026);
  const sobre = certo(p.temporada_2026_descricao);
  const texto = frases(sobre || p.bio || "");
  const resto = [texto.slice(1).join(" "), sobre ? p.bio || "" : ""].filter(Boolean);
  const insta = certo(q.instagram).replace("@", "");
  const url = `${BASE}/quadrilha/${q.slug}.html`;
  const capa = `${BASE}/assets/fotos-quadrilhas/${q.foto_capa || q.foto}`;
  const titulo = h(`${q.nome} | Quadrilha Junina | LINQ-DFE`);
  const desc = h(`${q.nome}, quadrilha junina de ${q.cidade}.${tema ? ` Tema 2026: ${tema}.` : ""} Elenco, história, resultados no Circuito e contato para contratar.`);
  const fatos = [["Cidade", q.cidade], ["Grupo em 2027", { especial: "Especial", acesso: "Acesso" }[q.grupo_2027]], ["Na dança há", certo(p.idade_grupo)], ["Marcador", certo(p.marcador)], ["Noivos", certo(p.casal_noivos_2026)], ["Elenco", certo(p.elenco_aproximado)]].filter((x) => x[1]);
  const linhas = historico(q);
  const n = quadrilhas.length;
  const [ant, pro] = [quadrilhas[(i - 1 + n) % n], quadrilhas[(i + 1) % n]];
  const imagem = cena
    ? `<img src="/assets/cenas/${q.slug}.webp" srcset="/assets/cenas/m/${q.slug}.webp 360w, /assets/cenas/${q.slug}.webp 600w" sizes="(max-width: 900px) 100vw, 40vw" alt="${h(q.nome)} em apresentação" fetchpriority="high">`
    : `<img src="/assets/fotos-quadrilhas/${q.foto}" alt="${h(q.nome)} em apresentação" fetchpriority="high">`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-2LS730BX44"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-2LS730BX44');
</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<meta name="description" content="${desc}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="/assets/logos/linq-dfe.png">
<link rel="apple-touch-icon" href="/assets/logos/linq-dfe.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="LINQ-DFE">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${titulo}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${capa}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${titulo}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${capa}">
<script type="application/ld+json">
${ld({ "@context": "https://schema.org", "@type": "DanceGroup", name: q.nome, areaServed: q.cidade, description: texto[0] || undefined, url, image: capa, sameAs: insta ? [`https://instagram.com/${insta}`] : undefined, memberOf: { "@type": "Organization", name: "LINQ-DFE", url: `${BASE}/`, logo: `${BASE}/assets/logos/linq-dfe.png` } })}
</script>
${LETRAS}
<link rel="stylesheet" href="/css/vitrine.min.css">
</head>
<body>
${topo("quadrilha/")}
<main>
  <h1 class="d fnome" data-danca data-max=".3">${h(q.nome)}</h1>
  <div class="fpar">
    <div class="q" id="cena"${video ? ` data-video="/assets/cenas/${q.slug}.mp4"` : ""}${cores[q.slug] ? ` style="background:${cores[q.slug]}"` : ""}>${imagem}</div>
    <div>
${tema ? `      <p class="rot">O espetáculo de 2026</p>\n      <p class="tema">“${h(tema)}”</p>\n` : ""}${texto[0] ? `      <div class="hist">
        <p>${h(texto[0])}</p>
${resto.length ? `        <details><summary>Ler a história</summary>${resto.map((t) => `<p>${h(t)}</p>`).join("")}</details>\n` : ""}      </div>
` : ""}      <ul class="fatos">${fatos.map(([a, b]) => `<li><span>${a}</span><b>${h(b)}</b></li>`).join("")}</ul>
${insta ? `      <a class="vai" href="https://instagram.com/${h(insta)}" target="_blank" rel="noopener">Contratar pelo Instagram</a>\n` : ""}    </div>
  </div>
  <section class="s"><h2 class="d">No Circuito</h2>
${linhas.length ? `    <table><thead><tr><th>Ano</th><th>Grupo</th><th>Posição</th><th>Pontos</th></tr></thead><tbody>
${linhas.map((l) => `      <tr>${l.map((v) => `<td>${h(v)}</td>`).join("")}</tr>`).join("\n")}
    </tbody></table>` : `    <p class="rot">Ainda sem histórico cadastrado no Circuito.</p>`}
  </section>
  <nav class="fvizinhas" aria-label="Outras quadrilhas"><a class="d" href="/quadrilha/${ant.slug}.html"><small>Anterior</small>${h(ant.nome)}</a><a class="d" href="/quadrilha/${pro.slug}.html"><small>Próxima</small>${h(pro.nome)}</a></nav>
</main>
${rodape()}
<script type="module" src="/js/quadrilha.min.js"></script>
</body>
</html>
`;
}

// 1. vitrine
const vitrine = quadrilhas.map((q) => ({
  slug: q.slug,
  nome: q.nome,
  cidade: q.cidade,
  cor: cores[q.slug] || "",
  ...(tem(`assets/cenas/${q.slug}.mp4`) ? {} : { foto: q.foto }),
}));
grava("data/vitrine.json", `[\n${vitrine.map((q) => `  ${JSON.stringify(q)}`).join(",\n")}\n]\n`);

// 2. fichas
quadrilhas.forEach((q, i) => grava(`quadrilha/${q.slug}.html`, ficha(q, i)));

// 3. lista em texto e dados para os buscadores
const lista = quadrilhas.map((q) => `<li><a class="d" href="/quadrilha/${q.slug}.html">${h(q.nome)}<small>${h(q.cidade)}</small></a></li>`).join("\n");
const itens = ld({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", name: "LINQ-DFE", url: `${BASE}/`, logo: `${BASE}/assets/logos/linq-dfe.png`, sameAs: ["https://instagram.com/linqdfe"] },
    {
      "@type": "ItemList",
      name: "Quadrilhas Filiadas - LINQ-DFE",
      itemListOrder: "https://schema.org/ItemListUnordered",
      numberOfItems: quadrilhas.length,
      itemListElement: quadrilhas.map((q, i) => ({ "@type": "ListItem", position: i + 1, name: q.nome, url: `${BASE}/quadrilha/${q.slug}.html` })),
    },
  ],
});
for (const f of ["index.html", "quadrilhas.html"]) {
  const html = fs.readFileSync(at(f), "utf8")
    .replace(/(<!-- quadrilhas:inicio -->)[\s\S]*?(<!-- quadrilhas:fim -->)/, (_, a, b) => `${a}\n${lista}\n${b}`)
    .replace(/(<script type="application\/ld\+json" id="lista-quadrilhas">)[\s\S]*?(<\/script>)/, (_, a, b) => `${a}\n${itens}\n${b}`);
  grava(f, html);
}

// 4. painel de logos de cada grupo
for (const [f, g] of [["grupo-especial.html", "especial"], ["grupo-acesso.html", "acesso"]]) {
  const logos = quadrilhas.filter((q) => q.grupo_2027 === g).map((q) => `<a class="hero-logo-item" href="quadrilha/${q.slug}.html" aria-label="${h(q.nome)}">
          <img class="hero-logo" src="assets/logos-quadrilhas/${q.logo}" data-candidates="assets/logos-quadrilhas/${q.logo}" alt="Logo ${h(q.nome)}">
        </a>`).join("\n");
  grava(f, fs.readFileSync(at(f), "utf8").replace(/(<div class="hero-logo-wall"[^>]*>)[\s\S]*?(<\/div>)/, (_, a, b) => `${a}\n${logos}\n${b}`));
}

const semCena = vitrine.filter((q) => q.foto).map((q) => q.nome);
console.log(`${quadrilhas.length} quadrilhas: vitrine, fichas e lista prontas.${semCena.length ? ` Com foto no lugar da cena: ${semCena.join(", ")}.` : ""}`);
