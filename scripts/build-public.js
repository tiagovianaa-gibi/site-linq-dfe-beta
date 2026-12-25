#!/usr/bin/env node
"use strict";

/*
  Monta a pasta _site com SOMENTE o que o site usa.
  O deploy publica _site, nunca a raiz do repositório.

  Regra: lista do que entra. Arquivo ou pasta nova na raiz fica de fora
  até ser incluído aqui.
*/

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "_site");

const ROOT_FILES = new Set(["CNAME", "robots.txt", "sitemap.xml"]);
const ROOT_HTML_EXCLUDED = new Set(["preview-certificado.html"]);
const DIRS = [
  "assets",
  "bloco-arriuna",
  "central-de-dados",
  "cerimonia-trofeu",
  "css",
  "data",
  "js",
  "noticia",
  "noticias",
  "portal",
  "pre-junino",
  "quadrilha",
  "trofeu-quadrilheiro",
];
// Do painel antigo sobram o redirecionamento para a Central, o gerador de cartas
// (usado por cartas.html) e as imagens.
const DASHBOARD = /^dashboard\/(index\.html$|arriuna-card-generator\.html$|assets\/(fotos|logos)-quadrilhas\/)/;

// Extensões que o site serve. Planilhas não entram.
const ALLOWED_EXT = new Set([
  ".html", ".css", ".js", ".mjs", ".json", ".svg", ".png", ".jpg", ".jpeg", ".webp",
  ".gif", ".ico", ".mp4", ".wav", ".mp3", ".woff", ".woff2", ".pdf",
]);

// Listas de participantes nunca são publicadas.
const PRIVATE = /^assets\/credenciamento\/(?!certificados\/)/;

// TEMPORÁRIO: a emissão atual ainda lê esta planilha. Apagar esta linha depois
// de importar a lista no portal e conferir um certificado.
const TEMPORARY = new Set(["assets/credenciamento/etapa-1/amor-junino.xlsx"]);

// Gerado no workflow a partir dos Secrets; não é rastreado pelo git.
const GENERATED = ["js/runtime-config.js"];

function isPublic(file) {
  if (TEMPORARY.has(file)) return true;
  if (PRIVATE.test(file)) return false;
  if (!file.includes("/")) {
    return ROOT_FILES.has(file) || (file.endsWith(".html") && !ROOT_HTML_EXCLUDED.has(file));
  }
  if (!ALLOWED_EXT.has(path.extname(file).toLowerCase())) return false;
  return DASHBOARD.test(file) || DIRS.includes(file.split("/")[0]);
}

function main() {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 })
    .split("\0")
    .filter(Boolean);

  fs.rmSync(OUT, { recursive: true, force: true });

  let count = 0;
  let bytes = 0;
  const copy = (file) => {
    const from = path.join(ROOT, file);
    if (!fs.existsSync(from)) throw new Error(`Arquivo ausente: ${file}`);
    const to = path.join(OUT, file);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    count += 1;
    bytes += fs.statSync(to).size;
  };

  tracked.filter(isPublic).filter((f) => fs.existsSync(path.join(ROOT, f)) || process.env.CI).forEach(copy);
  GENERATED.forEach((file) => {
    if (fs.existsSync(path.join(ROOT, file))) copy(file);
    else if (process.env.CI) throw new Error(`Arquivo gerado ausente: ${file}`);
  });

  console.log(`[build-public] ${count} arquivos, ${(bytes / 1048576).toFixed(1)} MB em _site`);
}

if (require.main === module) main();
module.exports = { isPublic };
