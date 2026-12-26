import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sanitizeNewsHtml as clean, safeUrl, semRascunho } from "../js/news-html.mjs";

test("remove código executável", () => {
  const attacks = [
    "<script>alert(1)</script>",
    "<script>alert(1)",
    "<img src=x onerror=alert(1)>",
    "<svg onload=alert(1)><a>x</a></svg>",
    '<a href="javascript:alert(1)">x</a>',
    '<a href="jav&#x09;ascript:alert(1)">x</a>',
    '<a href="java\nscript&colon;alert(1)">x</a>',
    '<a href=" &#1;javascript:alert(1)">x</a>',
    '<a href="data:text/html,<script>1</script>">x</a>',
    '<iframe src="https://exemplo.com"></iframe>',
    '<p style="background:url(javascript:alert(1))" onclick="alert(1)">x</p>',
    '<img src="a" title="><script>alert(1)</script>">',
    "<<script>script>alert(1)<</script>/script>",
    '<div "onmouseover="alert(1)">x</div>',
    "<math><mtext><style><img src=x onerror=alert(1)></style></mtext></math>",
    "<form action=//x><input onfocus=alert(1) autofocus></form>",
  ];
  for (const html of attacks) {
    const out = clean(html);
    assert.doesNotMatch(out, /<script|<svg|<iframe|<math|<form|<input|<style/i, html);
    assert.doesNotMatch(out, /<[^>]*\son\w+\s*=/i, html);
    assert.doesNotMatch(out, /(href|src|style)="[^"]*(javascript|data:text|url\()/i, html);
  }
});

test("mantém a formatação do editor", () => {
  const html = '<h2>Título</h2><p style="text-align: center">Oi <strong>você</strong> &amp; nós</p><ul><li>a</li></ul>';
  assert.equal(clean(html), html);
  assert.equal(clean('<a href="/circuito.html">x</a>'), '<a href="/circuito.html">x</a>');
});

test("fecha tags abertas e ignora fechamento solto", () => {
  assert.equal(clean("</div></article><p>a"), "<p>a</p>");
});

test("link do computador local vira link do site", () => {
  assert.equal(safeUrl("http://127.0.0.1:5500/central-de-dados/"), "/central-de-dados/");
  assert.equal(safeUrl("http://127.0.0.1.exemplo.com/"), "http://127.0.0.1.exemplo.com/");
});

test("não perde texto das notícias reais e é estável", () => {
  const text = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  for (const item of JSON.parse(readFileSync(new URL("../data/noticias.json", import.meta.url), "utf8"))) {
    const out = clean(item.conteudo);
    assert.equal(text(out), text(item.conteudo), item.slug);
    assert.equal(clean(out), out, item.slug);
  }
});

test("campo por preencher não vai ao ar", () => {
  assert.equal(semRascunho("<p>Vai de [INSERIR DATA INICIAL] a [INSERIR DATA FINAL]. Envie:</p>"), "<p>Envie:</p>");
  assert.equal(semRascunho("<p>Recebida pelo e-mail [INSERIR E-MAIL] ou pelo portal.</p>"), "<p>Recebida pelo portal.</p>");
  assert.equal(semRascunho("<p>Texto [sic] normal.</p>"), "<p>Texto [sic] normal.</p>");
});
