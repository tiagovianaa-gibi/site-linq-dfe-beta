/*
  Limpeza do HTML das notícias. Um só código para o painel, as páginas públicas
  e o gerador (scripts/build-noticias.js).

  Só sai o que está nas listas abaixo: o texto é escapado e cada tag é remontada
  do zero. Script, iframe, eventos (onclick...) e links javascript: não passam.
*/

const TAGS = new Set([
  "p", "br", "hr", "div", "span", "b", "strong", "i", "em", "u", "s", "sub", "sup",
  "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tr", "th", "td",
]);
const VOID_TAGS = new Set(["br", "hr", "img"]);
const RENAME = { h1: "h2" };
// O conteúdo destas tags é descartado junto com elas.
const DROP_CONTENT = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math", "template",
  "noscript", "textarea", "title", "select", "xmp", "noembed", "noframes",
]);
const CLASSES = new Set(["noticia-lead"]);
const STYLES = {
  color: /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i,
  "font-weight": /^(normal|bold|[1-9]00)$/i,
  "font-style": /^(normal|italic)$/i,
  "text-align": /^(left|right|center|justify)$/i,
  "text-decoration": /^(none|underline|line-through)$/i,
};
const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", colon: ":",
  tab: "\t", newline: "\n", sol: "/", lpar: "(", rpar: ")",
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(value) {
  return String(value).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (match, code) => {
    if (code[0] === "#") {
      const hex = code[1] === "x" || code[1] === "X";
      const point = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
    }
    return NAMED[code.toLowerCase()] ?? match;
  });
}

/** Tira do texto publicado o que ficou por preencher, como "[INSERIR DATA]". */
export function semRascunho(html) {
  return String(html ?? "")
    .replace(/pelo e-mail \[INSERIR[^\]]*\] ou /gi, "")
    .replace(/[^.!?<>]*\[INSERIR[^\]]*\][^.!?<>]*[.!?]?\s*/gi, "");
}

/** Devolve o endereço se for seguro, ou "" se não for. */
export function safeUrl(value, { image = false } = {}) {
  // eslint-disable-next-line no-control-regex
  let url = String(value ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, "").trim();
  if (!url) return "";
  // Link copiado do computador de quem escreveu vira link do próprio site.
  url = url.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?=\/|$)/i, "") || "/";
  const scheme = url.replace(/\s+/g, "").match(/^([a-z][a-z0-9+.-]*):/i);
  if (!scheme) return url.startsWith("\\") ? "" : url;
  if (/^https?$/i.test(scheme[1])) return url;
  if (image) return /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(url) ? url : "";
  return /^(mailto|tel)$/i.test(scheme[1]) ? url : "";
}

function cleanStyle(value) {
  return value
    .split(";")
    .map((part) => {
      const at = part.indexOf(":");
      if (at < 0) return "";
      const name = part.slice(0, at).trim().toLowerCase();
      const val = part.slice(at + 1).trim();
      return STYLES[name]?.test(val) ? `${name}: ${val}` : "";
    })
    .filter(Boolean)
    .join("; ");
}

function cleanAttributes(tag, source) {
  const attrs = {};
  const pattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;
  for (const match of source.matchAll(pattern)) {
    const name = match[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  const out = [];
  const add = (name, value) => out.push(` ${name}="${escapeHtml(value)}"`);

  if (tag === "a") {
    const href = safeUrl(attrs.href);
    if (href) add("href", href);
    if (attrs.target === "_blank") {
      add("target", "_blank");
      add("rel", "noopener noreferrer");
    }
  }
  if (tag === "img") {
    const src = safeUrl(attrs.src, { image: true });
    if (!src) return null;
    add("src", src);
    add("alt", attrs.alt || "");
    ["width", "height"].forEach((name) => {
      if (/^\d{1,4}$/.test(attrs[name] || "")) add(name, attrs[name]);
    });
    add("loading", "lazy");
  }
  if (tag === "td" || tag === "th") {
    ["colspan", "rowspan"].forEach((name) => {
      if (/^\d{1,2}$/.test(attrs[name] || "")) add(name, attrs[name]);
    });
  }
  const classes = (attrs.class || "").split(/\s+/).filter((name) => CLASSES.has(name));
  if (classes.length) add("class", classes.join(" "));
  const style = cleanStyle(attrs.style || "");
  if (style) add("style", style);
  return out.join("");
}

const escapeText = (text) => text.replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sanitizeNewsHtml(input) {
  const html = String(input ?? "").replace(/\u0000/g, "");
  const tagPattern = /<(\/?)([a-z][a-z0-9:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/iy;
  const open = [];
  let out = "";
  let pos = 0;

  while (pos < html.length) {
    const next = html.indexOf("<", pos);
    if (next < 0) {
      out += escapeText(html.slice(pos));
      break;
    }
    out += escapeText(html.slice(pos, next));

    if (html.startsWith("<!--", next)) {
      const end = html.indexOf("-->", next + 4);
      pos = end < 0 ? html.length : end + 3;
      continue;
    }

    tagPattern.lastIndex = next;
    const match = tagPattern.exec(html);
    if (!match) {
      out += "&lt;";
      pos = next + 1;
      continue;
    }
    pos = tagPattern.lastIndex;
    const closing = match[1] === "/";
    const raw = match[2].toLowerCase();
    const tag = RENAME[raw] || raw;

    if (DROP_CONTENT.has(raw)) {
      if (!closing) {
        const end = new RegExp(`</${raw}[\\s>/]`, "i").exec(html.slice(pos));
        if (!end) break;
        const close = html.indexOf(">", pos + end.index);
        pos = close < 0 ? html.length : close + 1;
      }
      continue;
    }
    if (!TAGS.has(tag)) continue;

    if (closing) {
      const at = open.lastIndexOf(tag);
      if (at < 0) continue;
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    const attributes = cleanAttributes(tag, match[3]);
    if (attributes === null) continue;
    out += `<${tag}${attributes}>`;
    if (!VOID_TAGS.has(tag)) open.push(tag);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}
