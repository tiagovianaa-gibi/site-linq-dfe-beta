// Lê um .xlsx sem dependência: devolve { "nome da aba": [[células], ...] }.
const fs = require("fs");
const zlib = require("zlib");

function arquivos(buf) {
  const out = {};
  const fim = buf.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  let p = buf.readUInt32LE(fim + 16);
  for (let i = buf.readUInt16LE(fim + 10); i > 0; i--) {
    const [metodo, tam] = [buf.readUInt16LE(p + 10), buf.readUInt32LE(p + 20)];
    const [n, x, c, onde] = [buf.readUInt16LE(p + 28), buf.readUInt16LE(p + 30), buf.readUInt16LE(p + 32), buf.readUInt32LE(p + 42)];
    const nome = buf.toString("utf8", p + 46, p + 46 + n).replace(/\\/g, "/");
    const ini = onde + 30 + buf.readUInt16LE(onde + 26) + buf.readUInt16LE(onde + 28);
    const dado = buf.subarray(ini, ini + tam);
    if (nome.endsWith(".xml") || nome.endsWith(".rels")) out[nome] = (metodo ? zlib.inflateRawSync(dado) : dado).toString("utf8");
    p += 46 + n + x + c;
  }
  return out;
}

const limpa = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, "&");
const texto = (xml) => limpa([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
const atr = (s, a) => (s.match(new RegExp(`(?:^|\\s)${a}="([^"]*)"`)) || [])[1];
const coluna = (ref) => [...ref.replace(/\d/g, "")].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;

module.exports = function planilha(arquivo) {
  const z = arquivos(fs.readFileSync(arquivo));
  const frases = [...(z["xl/sharedStrings.xml"] || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texto(m[1]));
  const rel = Object.fromEntries([...z["xl/_rels/workbook.xml.rels"].matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [atr(m[1], "Id"), atr(m[1], "Target")]));
  return Object.fromEntries([...z["xl/workbook.xml"].matchAll(/<sheet\s([^>]*)>/g)].map(([, s]) => {
    const alvo = rel[atr(s, "r:id")].replace(/^\//, "");
    const xml = z[alvo.startsWith("xl/") ? alvo : `xl/${alvo}`];
    const linhas = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(([, r]) => {
      const cels = [];
      for (const [, a, c = ""] of r.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const v = (c.match(/<v[^>]*>([\s\S]*?)<\/v>/) || [])[1];
        const tipo = atr(a, "t");
        const valor = tipo === "inlineStr" ? texto(c) : v == null ? null : tipo === "s" ? frases[v] : tipo === "str" ? limpa(v) : tipo === "e" ? null : Number(v);
        cels[coluna(atr(a, "r"))] = valor;
      }
      return Array.from(cels, (v) => v ?? null);
    });
    return [limpa(atr(s, "name")), linhas];
  }));
};
