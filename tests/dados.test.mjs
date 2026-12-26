import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import gerador from "../scripts/build-dados.js";
import publico from "../scripts/build-public.js";

const tudo = gerador.gera(), { erros, dados } = tudo;

test("total de cada etapa fecha com quesitos e descontos", () => assert.deepEqual(erros, []));

test("data/central.json está em dia com as planilhas", () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL("../data/central.json", import.meta.url), "utf8")), JSON.parse(JSON.stringify(dados)));
});

test("cadastro e Central mostram o mesmo resultado", () => {
  const cadastro = JSON.parse(readFileSync(new URL("../data/quadrilhas.json", import.meta.url), "utf8").replace(/^\uFEFF/, ""));
  for (const q of cadastro) for (const ano of [2025, 2026]) {
    const r = dados.r.find((x) => x.s === q.slug && x.a === ano);
    if (!r || !q[`pontos${ano}`]) continue;
    assert.equal(r.t, q[`pontos${ano}`], `${q.nome} ${ano}, pontos`);
    assert.equal(r.p, Number(q[`posicao_${ano}`]), `${q.nome} ${ano}, colocação`);
  }
});

test("a página diz as temporadas que os dados têm", () => {
  const html = readFileSync(new URL("../central-de-dados/index.html", import.meta.url), "utf8");
  const anos = dados.r.map((r) => r.a), [de, ate] = [Math.min(...anos), Math.max(...anos)];
  assert.ok(html.includes(`de ${de} a ${ate}`) && html.includes(`"${de}/${ate}"`), `atualizar o texto da Central para ${de} a ${ate}`);
  assert.ok(html.includes(`/temporada-${ate}.html`), `falta o link da temporada ${ate}`);
});

test("notas dos avaliadores: sem nomes e completas em cada ficha", () => {
  const texto = readFileSync(new URL("../data/avaliadores.json", import.meta.url), "utf8"), fichas = JSON.parse(texto);
  for (const r of dados.r.filter((r) => r.a >= 2024)) r.et.forEach((t, e) => assert.equal(Boolean(fichas[`${r.a}|${r.g}`]?.[r.s]?.[e]), t !== null, `${r.a} ${r.s}, etapa ${e + 1}: ficha`));
  for (const [chave, l] of Object.entries(fichas)) for (const [s, etapas] of Object.entries(l)) {
    const r = dados.r.find((x) => `${x.a}|${x.g}` === chave && x.s === s);
    assert.ok(r && etapas.length === r.et.length, `${chave} ${s}`);
    etapas.forEach((f, e) => f && assert.deepEqual(Object.keys(f).sort(), Object.keys(r.q).sort(), `${chave} ${s}, etapa ${e + 1}`));
  }
});

test("campeãs e pódios são os mesmos das páginas do site", () => {
  const ent = { aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ccedil: "ç", atilde: "ã", Ecirc: "Ê", ecirc: "ê", ordm: "º" };
  const texto = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/&(\w+);/g, (m, e) => ent[e] || m).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const pagina = texto("campeoes-circuito.html").split("Linha do tempo das campeãs")[1], nacional = texto("confebraq.html");
  const campeas = { ...dados.c };
  for (const r of dados.r) if (r.g === "ESP" && r.p === 1) campeas[r.a] = dados.n[r.s];
  assert.equal((pagina.match(/\b20\d\d\b/g) || []).length, Object.keys(campeas).length);
  for (const [a, n] of Object.entries(campeas)) assert.ok(pagina.includes(`${a} ${n} `), `${a} ${n}`);
  for (const [a, [p, n]] of Object.entries(dados.b)) assert.match(nacional, new RegExp(`${a} ${p} - ${n}`), `Nacional ${a}`);
});

test("dados abertos: em dia, publicados e com contas que fecham", () => {
  const le = (f) => readFileSync(new URL(`../data/abertos/${f}`, import.meta.url), "utf8");
  for (const [f, texto] of Object.entries(gerador.abertos(tudo))) { assert.equal(le(f), texto, f); assert.ok(publico.isPublic(`data/abertos/${f}`), f); }
  assert.ok(!publico.isPublic("dashboard/assets/notas/acesso-2026.xlsx") && !publico.isPublic("data/outra.csv"));
  // Só com o que está escrito nos arquivos: avaliadores -> quesitos -> etapas -> resultados.
  const csv = (f) => le(f).replace(/^\uFEFF/, "").trim().split("\r\n").slice(1).map((l) => l.split(";").map((v) => (/^-?\d+(,\d+)?$/.test(v) ? Number(v.replace(",", ".")) : v)));
  const junta = (l, n) => { const m = new Map(); for (const x of l) { const k = x.slice(0, n).join("|"); m.set(k, [...(m.get(k) || []), x]); } return m; };
  const perto = (a, b, m) => assert.ok(Math.abs(a - b) < 0.051, `${m}: ${a} e ${b}`), soma = (l) => l.reduce((a, b) => a + b, 0);
  const quesitos = junta(csv("quesitos.csv"), 5), porEtapa = junta(csv("quesitos.csv"), 4), etapas = junta(csv("etapas.csv"), 3);
  for (const x of csv("avaliadores.csv")) { const k = x.slice(0, 5).join("|"), n = x.slice(5), [q] = quesitos.get(k); perto(soma(n) - (q[6] === 30 ? Math.max(...n) + Math.min(...n) : 0), q[5], k); }
  for (const x of csv("etapas.csv")) { const k = x.slice(0, 4).join("|"); if (x[7] !== "Avaliada") { assert.ok(!porEtapa.has(k), k); continue; } perto(soma(porEtapa.get(k).map((q) => q[5])), x[4], k); perto(x[4] - x[5], x[6], k); }
  for (const x of csv("resultados.csv")) { const k = x.slice(0, 3).join("|"); perto(soma(etapas.get(k).map((e) => e[6] || 0)), x[4], k); }
});
