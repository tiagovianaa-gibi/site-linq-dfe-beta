/*
  Gera o sitemap.xml com as páginas públicas que podem ser indexadas.
  Página com <meta name="robots" content="noindex..."> fica de fora sozinha.
*/
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BASE_URL = "https://linqdfe.com.br";

// Pastas com index.html próprio.
const FOLDERS = ["noticias", "central-de-dados", "bloco-arriuna", "trofeu-quadrilheiro", "pre-junino"];
// Não é publicada (ver scripts/build-public.js).
const EXCLUDE = new Set(["preview-certificado.html"]);

const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const isIndexable = (file) => !/<meta\s+name="robots"[^>]*noindex/i.test(read(file));
const htmlFiles = (dir) =>
  fs.readdirSync(path.join(ROOT, dir)).filter((name) => name.endsWith(".html")).sort();

function main() {
  const urls = [];
  const add = (loc, file, lastmod) => {
    if (isIndexable(file)) urls.push({ loc: `${BASE_URL}/${loc}`, lastmod });
  };

  htmlFiles(".")
    .filter((name) => !EXCLUDE.has(name))
    // noticias.html e filiadas.html apontam (canonical) para outro endereço.
    .filter((name) => name !== "noticias.html")
    .forEach((name) => add(name === "index.html" ? "" : name, name));
  FOLDERS.forEach((dir) => add(`${dir}/`, `${dir}/index.html`));
  htmlFiles("quadrilha").forEach((name) => add(`quadrilha/${name}`, `quadrilha/${name}`));
  JSON.parse(read("data/noticias.json")).forEach((item) => {
    const day = String(item.data || "").slice(0, 10);
    add(
      `noticias/${item.slug}/`,
      `noticias/${item.slug}/index.html`,
      /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ""
    );
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(({ loc, lastmod }) =>
      ["  <url>", `    <loc>${loc}</loc>`, lastmod && `    <lastmod>${lastmod}</lastmod>`, "  </url>"]
        .filter(Boolean)
        .join("\n")
    ),
    "</urlset>",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), xml, "utf8");
  console.log(`sitemap.xml: ${urls.length} páginas.`);
}

main();
