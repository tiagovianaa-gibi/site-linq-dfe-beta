/*
  Notas do Circuito para a Central de Dados. A fonte é uma só:
    dashboard/assets/notas/{especial,acesso}-{ano}.xlsx   planilhas das notas
    dashboard/assets/notas/correcoes.json                 onde a apuração oficial difere
    dashboard/assets/notas/campeas.json                   campeãs antes de 2022 e pódios no Nacional
  Temporada nova: as duas planilhas na pasta e npm run build:dados.
  O comando para com erro se um total não fechar com a soma dos quesitos,
  ou se aparecer quadrilha, aba ou nota que ele não conhece.

  data/avaliadores.json: as cinco notas de cada quesito (98 = 9,8), na ordem das
  fichas em assets/notas e sem nomes. Aqui só são conferidas com as planilhas.

  data/abertos/: as mesmas notas em CSV, para baixar na Central e guardar em
  arquivo público. São gerados aqui; não editar à mão.
*/
const fs = require("fs");
const path = require("path");
const planilha = require("./planilha");

const ROOT = path.resolve(__dirname, "..");
const NOTAS = path.join(ROOT, "dashboard/assets/notas");
const ANOS = fs.readdirSync(NOTAS).map((f) => +(f.match(/^especial-(\d{4})\.xlsx$/) || [])[1]).filter(Boolean).sort();
const GRUPOS = { ESP: "especial", ACE: "acesso" };
// Cenas de cada temporada. Quando as de assets/cenas/m passarem a ser de outro ano,
// as que saem vão para assets/cenas/{ano} e esta lista muda junto.
const CENAS = { 2025: "assets/cenas/2025", 2026: "assets/cenas/m" };
// Nota máxima de um quesito em cada etapa.
const maxima = (ano, g) => (g === "ACE" && (ano === 2023 || ano === 2024) ? 50 : 30);
const ABAS = [[/^TOTAL$/, "total"], [/^COREO/, "cor"], [/^MARCA/, "mar"], [/^ANIMA/, "ani"], [/^FIGUR/, "fig"], [/^CASAL/, "cas"], [/^TRILH/, "tri"], [/^TEM[AÁ]T/, "tem"]];
const QUESITOS = ["cor", "mar", "ani", "fig", "cas", "tri", "tem"];
// Quadrilhas do histórico que não estão no cadastro.
const ANTIGAS = {
  "si-bobia-a-gente-pimba": "Si Bobiá a Gente Pimba", "sabugo-de-milho": "Sabugo de Milho", "sanfona-lascada": "Sanfona Lascada",
  "aquarela-nordestina": "Aquarela Nordestina", "oxente-vixe": "Oxente Vixe", "pula-fogueira": "Pula Fogueira", "saca-rolha": "Saca Rolha",
  "bambolea": "Bamboleá", "triscou-queimou": "Triscou Queimou", "flor-do-mamulengo": "Flor do Mamulengo", "caipiras-de-fe": "Caipiras de Fé",
};

const json = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/^junina /, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const soma = (l) => l.reduce((a, b) => a + (b || 0), 0);
const r1 = (v) => Math.round(v * 10) / 10;

function gera() {
  const correcoes = json(path.join(NOTAS, "correcoes.json"));
  const nomes = { ...ANTIGAS };
  const cadastro = json(path.join(ROOT, "data/quadrilhas.json"));
  for (const q of cadastro) nomes[q.slug] = q.nome;
  const filiadas = json(path.join(ROOT, "data/vitrine.json")).map((q) => q.slug);
  const erros = [];
  const temporadas = [];
  const detalhe = [];
  const campeas = json(path.join(NOTAS, "campeas.json"));
  const avaliadores = json(path.join(ROOT, "data/avaliadores.json"));

  for (const ano of ANOS) for (const g of Object.keys(GRUPOS)) {
    const chave = `${ano}|${g}`;
    const quadrilhas = {};
    const abas = Object.entries(planilha(path.join(NOTAS, `${GRUPOS[g]}-${ano}.xlsx`))).map(([aba, linhas]) => [aba, (ABAS.find(([r]) => r.test(aba.trim().toUpperCase())) || [])[1], linhas]);
    const etapas = Math.max(0, ...(abas.find((a) => a[1] === "total") || [])[2].slice(0, 3).map((l) => l.filter((v) => /^\dª ETAPA/i.test(v)).length));
    if (etapas < 1) erros.push(`${chave}: a aba TOTAL não diz as etapas`);
    const desteAno = abas.map((a) => a[1]).filter((q) => q && q !== "total");
    for (const [aba, q, linhas] of abas) {
      if (!q) { erros.push(`${chave}: aba desconhecida, ${aba}`); continue; }
      const teto = q === "total" ? maxima(ano, g) * desteAno.length : maxima(ano, g);
      const lidas = new Set();
      for (const l of linhas) {
        const i = l.findIndex((v) => typeof v === "string" && nomes[slug(v)]);
        const k = l.findIndex((v) => typeof v === "string");
        if (i < 0 && k >= 0 && k < 3 && typeof l[k + 1] === "number" && l[k + 1] > 0) erros.push(`${chave}, ${aba}: quadrilha fora do cadastro, ${l[k]}`);
        if (i < 0 || lidas.has(slug(l[i]))) continue;
        const v = l.slice(i + 1, i + 1 + etapas).map((n) => (typeof n === "number" && n > 0 ? r1(n) : null));
        if (v.every((n) => n === null)) continue;
        while (v.length < etapas) v.push(null);
        if (v.some((n) => n > teto)) erros.push(`${chave}, ${aba}, ${l[i]}: nota acima de ${teto}`);
        lidas.add(slug(l[i]));
        (quadrilhas[slug(l[i])] ??= {})[q] = v;
      }
    }
    const lista = Object.entries(quadrilhas).map(([s, n]) => {
      Object.assign(n, correcoes.notas[chave]?.[s]);
      if (!n.total) { erros.push(`${chave} ${s}: sem total`); return null; }
      n.total.forEach((t, e) => {
        if (t === null) return;
        const desconto = correcoes.descontos[chave]?.[s]?.[e + 1] || 0;
        const quesitos = r1(soma(Object.entries(n).filter(([q]) => q !== "total").map(([, v]) => v[e])));
        if (Math.abs(quesitos - desconto - t) > 0.051) erros.push(`${chave} ${s}, etapa ${e + 1}: quesitos ${quesitos}, desconto ${desconto}, total ${t}`);
      });
      (avaliadores[chave]?.[s] || []).forEach((ficha, e) => {
        if (!ficha) return;
        if (n.total[e] === null) erros.push(`${chave} ${s}, etapa ${e + 1}: avaliadores em etapa sem nota`);
        for (const k of desteAno) {
          const v = ficha[k];
          if (!v || v.length !== 5 || v.some((x) => x < 0 || x > 100)) { erros.push(`${chave} ${s}, etapa ${e + 1}: notas de avaliador incompletas em ${k}`); continue; }
          const vale = (soma(v) - (maxima(ano, g) === 30 ? Math.max(...v) + Math.min(...v) : 0)) / 10;
          if (Math.abs(vale - n[k][e]) > 0.051) erros.push(`${chave} ${s}, etapa ${e + 1}, ${k}: avaliadores somam ${vale}, planilha ${n[k][e]}`);
        }
      });
      detalhe.push({ ano, g, s, n, quesitos: QUESITOS.filter((k) => desteAno.includes(k)), maxima: maxima(ano, g), descontos: correcoes.descontos[chave]?.[s] || {}, fichas: avaliadores[chave]?.[s] || [] });
      const q = {};
      for (const k of QUESITOS.filter((k) => desteAno.includes(k))) {
        const v = (n[k] || []).filter((x) => x !== null);
        if (!v.length) erros.push(`${chave} ${s}: sem ${k}`);
        q[k] = Math.round((soma(v) / v.length / maxima(ano, g)) * 1e6) / 1e5;
      }
      return { a: ano, g, s, p: 0, t: r1(soma(n.total)), et: n.total, q };
    }).filter(Boolean);
    // Desclassificada da temporada inteira: só o total oficial, sem nota de quesito.
    for (const [s, et] of Object.entries(correcoes.desclassificadas[chave] || {})) lista.push({ a: ano, g, s, p: 0, t: r1(soma(et)), et, q: {} });
    const antes = (a, b) => (correcoes.empates[chave] || []).some(([x, y]) => x === a.s && y === b.s);
    lista.sort((a, b) => b.t - a.t || (antes(a, b) ? -1 : antes(b, a) ? 1 : 0));
    lista.forEach((x, i) => {
      x.p = i + 1;
      if (i && lista[i - 1].t === x.t && !antes(lista[i - 1], x)) erros.push(`${chave}: falta o desempate entre ${lista[i - 1].s} e ${x.s}`);
    });
    temporadas.push(...lista);
  }
  const cenas = Object.entries(CENAS).sort((a, b) => b[0] - a[0]).map(([ano, pasta]) => ({
    a: +ano, d: `/${pasta}/`,
    t: Object.fromEntries(temporadas.filter((x) => x.a === +ano).map(({ s }) => {
      for (const ext of ["webp", "mp4"]) if (!fs.existsSync(path.join(ROOT, pasta, `${s}.${ext}`))) erros.push(`${ano} ${s}: falta a cena ${pasta}/${s}.${ext}`);
      const tema = cadastro.find((x) => x.slug === s)?.perfil?.[`tema_${ano}`];
      if (!tema) erros.push(`${ano} ${s}: sem tema no cadastro`);
      return [s, tema];
    })),
  }));
  const usados = new Set([...filiadas, ...temporadas.map((x) => x.s)]);
  return { erros, detalhe, dados: { n: Object.fromEntries([...usados].sort().map((s) => [s, nomes[s]])), f: filiadas, r: temporadas, c: campeas.especial, b: campeas.nacional, v: cenas } };
}

/* Dados abertos: CSV com ponto e vírgula e vírgula decimal, que abre direto no Excel em português. */
const NOMES_Q = { cor: "Coreografia", mar: "Marcação", ani: "Animação", fig: "Figurino", cas: "Casal de noivos", tri: "Trilha sonora", tem: "Temática" };
const NOMES_G = { ESP: "Especial", ACE: "Acesso" };
function abertos({ dados, detalhe }) {
  const celula = (v) => { const t = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const csv = (cab, linhas) => "\uFEFF" + [cab, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
  const ordem = (a, b) => a.a - b.a || b.g.localeCompare(a.g) || a.p - b.p;
  const res = [...dados.r].sort(ordem), det = (r) => detalhe.find((d) => d.ano === r.a && d.g === r.g && d.s === r.s);
  const base = (r) => [r.a, NOMES_G[r.g], dados.n[r.s]];
  const etapas = res.flatMap((r) => r.et.map((t, e) => {
    const d = det(r), semNota = t === null || !d;
    return [...base(r), e + 1, semNota ? null : r1(soma(d.quesitos.map((q) => d.n[q][e]))), semNota ? null : d.descontos[e + 1] || 0, t, semNota ? "Desclassificada" : "Avaliada"];
  }));
  const quesitos = res.flatMap((r) => { const d = det(r); return d ? r.et.flatMap((t, e) => t === null ? [] : d.quesitos.map((q) => [...base(r), e + 1, NOMES_Q[q], d.n[q][e], d.maxima])) : []; });
  const avaliadores = res.flatMap((r) => (det(r)?.fichas || []).flatMap((f, e) => f ? det(r).quesitos.map((q) => [...base(r), e + 1, NOMES_Q[q], ...f[q].map((v) => v / 10)]) : []));
  const campeas = [
    ...Object.entries(dados.c).map(([a, n]) => [+a, "Circuito, Especial", "Campeã", n]),
    ...res.filter((r) => r.p === 1).map((r) => [r.a, `Circuito, ${NOMES_G[r.g]}`, "Campeã", dados.n[r.s]]),
    ...Object.entries(dados.b).map(([a, [p, n]]) => [+a, "Concurso Nacional da CONFEBRAQ", p, n]),
  ].sort((a, b) => a[0] - b[0]);
  const de = res[0].a, ate = res.at(-1).a, deAv = avaliadores[0][0];
  const arquivos = {
    "resultados.csv": csv(["ano", "grupo", "quadrilha", "colocacao", "total"], res.map((r) => [...base(r), r.p, r.t])),
    "etapas.csv": csv(["ano", "grupo", "quadrilha", "etapa", "soma_dos_quesitos", "desconto", "nota_da_etapa", "situacao"], etapas),
    "quesitos.csv": csv(["ano", "grupo", "quadrilha", "etapa", "quesito", "nota", "nota_maxima"], quesitos),
    "avaliadores.csv": csv(["ano", "grupo", "quadrilha", "etapa", "quesito", "avaliador_1", "avaliador_2", "avaliador_3", "avaliador_4", "avaliador_5"], avaliadores),
    "campeas.csv": csv(["ano", "disputa", "resultado", "quadrilha"], campeas),
  };
  const linhas = Object.fromEntries(Object.entries(arquivos).map(([f, t]) => [f, t.split("\r\n").length - 2]));
  arquivos["leia-me.txt"] = "\uFEFF" + `NOTAS DO CIRCUITO DE QUADRILHAS JUNINAS DO DISTRITO FEDERAL E ENTORNO
Liga Independente de Quadrilhas Juninas do DF e Entorno (LINQ-DFE)
https://linqdfe.com.br/central-de-dados/

O QUE HÁ AQUI
resultados.csv     Colocação e total oficial de cada quadrilha, ${de} a ${ate} (${linhas["resultados.csv"]} linhas)
etapas.csv         Nota de cada etapa, com a soma dos quesitos e o desconto (${linhas["etapas.csv"]} linhas)
quesitos.csv       Nota de cada quesito em cada etapa (${linhas["quesitos.csv"]} linhas)
avaliadores.csv    As cinco notas de cada quesito, ${deAv} a ${ate}, sem nomes (${linhas["avaliadores.csv"]} linhas)
campeas.csv        Campeãs do Circuito desde ${Math.min(...Object.keys(dados.c))} e pódios no Concurso Nacional (${linhas["campeas.csv"]} linhas)

FORMATO
Texto UTF-8, colunas separadas por ponto e vírgula, vírgula nos decimais.

COMO LER
- A colocação é a oficial, já com os descontos e os desempates do regulamento.
- O número de etapas e de quesitos mudou ao longo dos anos: totais de anos diferentes não se comparam.
- A nota do quesito em cada etapa vai até 30. No Acesso de 2023 e de 2024, vai até 50.
- De ${deAv} em diante, cada quesito tem cinco notas, de 0 a 10. A maior e a menor saem, e as outras três são somadas.
  No Acesso de 2024, as cinco foram somadas.
- Em 2024 e 2025, o Especial teve também o quesito Temática.
- "Desclassificada" é a quadrilha sem nota na etapa. Quando há um número em nota_da_etapa, é a pontuação oficial.
- O número do avaliador segue a ficha de cada etapa e pode não ser a mesma pessoa em outra.
- As campeãs do Acesso estão registradas a partir de ${de}.

DE ONDE VÊM
Das planilhas e das fichas de apuração da Liga. Onde a planilha e a apuração oficial eram diferentes, vale a apuração.
Os descontos de 2022 e 2023 são a diferença entre a soma dos quesitos e a nota oficial; as fichas desses anos não dizem o motivo.
As campeãs de antes de ${de} e os pódios no Concurso Nacional vêm do registro publicado no site da Liga.
`.replace(/\n/g, "\r\n");
  return arquivos;
}

if (require.main === module) {
  const tudo = gera(), { erros, dados } = tudo;
  if (erros.length) { console.error(erros.join("\n")); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, "data/central.json"), JSON.stringify(dados));
  fs.mkdirSync(path.join(ROOT, "data/abertos"), { recursive: true });
  for (const [f, texto] of Object.entries(abertos(tudo))) fs.writeFileSync(path.join(ROOT, "data/abertos", f), texto);
  console.log(`Dados: ${dados.r.length} participações, ${dados.f.length} filiadas.`);
}
module.exports = { gera, abertos };
