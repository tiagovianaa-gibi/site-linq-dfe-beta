// Central de Dados. As notas vêm de data/central.json (npm run build:dados).
// Anos, etapas, quesitos e tamanho dos grupos saem dos dados: temporada nova não pede mudança aqui.
fetch('/data/central.json').then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((D) => {
  const $ = (s, p = document) => p.querySelector(s);
  const QN = { cor: 'Coreografia', mar: 'Marcação', ani: 'Animação', fig: 'Figurino', cas: 'Casal de noivos', tri: 'Trilha sonora', tem: 'Temática' };
  const G = { ESP: 'Especial', ACE: 'Acesso' };
  const ANOS = [...new Set(D.r.map((r) => r.a))].sort(), A0 = ANOS[0], AZ = ANOS.at(-1);
  const Q = (l) => Object.keys(QN).filter((q) => l.some((r) => r && q in r.q));
  const virgula = (v, n) => v.toFixed(n).replace('.', ',');
  const pt = (v) => v == null ? '–' : virgula(v, 1), md = (v) => v == null ? '–' : virgula(v < 10 && v > 9.995 ? 9.99 : v, 2);
  const lista = (a, g) => D.r.filter((x) => x.a === a && x.g === g).sort((x, y) => x.p - y.p);
  const nome = (s) => D.n[s] || s, az = (a, b) => nome(a).localeCompare(nome(b), 'pt');
  const temporadas = (s) => D.r.filter((r) => r.s === s).sort((a, b) => b.a - a.a);
  const C1 = '#0c0c0d', C2 = '#e0261b';

  const op = [...D.f].sort(az), fora = [...new Set(D.r.map((r) => r.s))].filter((s) => !D.f.includes(s)).sort(az);
  const dancou = op.filter((s) => temporadas(s).length), sorteada = dancou[Math.floor(Math.random() * dancou.length)];
  const limpa = (z) => z.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^junina[ -]/, '').replace(/[^a-z0-9]/g, '');
  const acha = (v) => { const k = v && limpa(v); return k && Object.keys(D.n).find((z) => limpa(z) === k || limpa(D.n[z]) === k) || ''; };

  let ano, gr, s1, s2, errado, ab = null, qa = AZ, qg = 'ESP', ord = 'nome';
  const le = () => {
    const u = new URLSearchParams(location.search);
    ano = ANOS.includes(+u.get('ano')) ? +u.get('ano') : AZ;
    gr = u.get('grupo') === 'acesso' ? 'ACE' : 'ESP';
    s1 = acha(u.get('q')) || sorteada;
    s2 = acha(u.get('com'));
    if (s2 === s1) s2 = '';
    errado = ['q', 'com'].some((k) => u.get(k) && !acha(u.get(k)));
  };
  // Cada escolha vira um endereço: dá para compartilhar, e o botão voltar do navegador desfaz.
  const link = (secao) => {
    const u = new URLSearchParams(location.search), p = new URLSearchParams();
    if (ano !== AZ || gr !== 'ESP') { p.set('ano', ano); p.set('grupo', gr === 'ACE' ? 'acesso' : 'especial'); }
    if (secao === 'quadrilha' || u.get('q')) p.set('q', s1);
    if (s2) p.set('com', s2);
    errado = false;
    history.pushState(null, '', location.pathname + (p.size ? '?' + p : '') + '#' + secao);
  };
  const botoes = (el, vals, get, set) => {
    if (!el.children.length) el.innerHTML = vals.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('');
    const marca = () => el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v == get()));
    el.onclick = (e) => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); marca(); } };
    marca();
  };

  /* Resultados */
  const avaliada = (r) => Object.keys(r.q).length > 0;
  const falta = (x) => { if (!avaliada(x)) return 'desclassificada'; const e = x.et.map((v, i) => v == null ? `${i + 1}ª` : 0).filter(Boolean); return e.length ? `desclassificada na ${e.join(' e na ')} etapa` : ''; };
  function resultados(fala) {
    const l = lista(ano, gr), n = Math.max(...l.map((x) => x.et.length)), qs = Q(l);
    const aviso = (x, i) => [falta(x), l[i + 1]?.t === x.t && 'à frente no desempate'].filter(Boolean).join(', ');
    $('#res').innerHTML = `<table aria-label="Resultado do ${G[gr]} em ${ano}"><thead><tr><th class="p" scope="col">#</th><th class="e" scope="col">Quadrilha</th>${[...Array(n)].map((_, i) => `<th class="et" scope="col">${i + 1}ª etapa</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${l.map((x, i) => `<tr><td class="p">${x.p}º</td><td class="e" role="rowheader"><button class="nome" type="button" aria-expanded="${ab === x.s}" data-s="${x.s}">${nome(x.s)}</button>${aviso(x, i) ? `<small>${aviso(x, i)}</small>` : ''}</td>${x.et.map((v) => `<td class="et">${pt(v)}</td>`).join('')}<td class="t">${pt(x.t)}</td></tr>${ab === x.s ? `<tr class="abre"><td colspan="${n + 3}"><div class="qs so-cel">${x.et.map((v, e) => `<div><span class="cinza">${e + 1}ª etapa</span><b>${pt(v)}</b></div>`).join('')}</div>${avaliada(x) ? `<p class="cinza">Nota de cada quesito, de 0 a 10</p><div class="qs">${qs.map((q) => `<div><span class="cinza">${QN[q]}</span><b>${md(x.q[q])}</b></div>`).join('')}</div>` : '<p>Desclassificada, sem nota nos quesitos.</p>'}<p class="mais"><a href="#quadrilha" data-ver="${x.s}">Ver a trajetória</a></p></td></tr>` : ''}`).join('')}</tbody></table>`;
    if (fala) $('#fala').textContent = `${G[gr]} ${ano}, ${l.length} quadrilhas`;
  }
  const vai = (s) => { s1 = s; if (s2 === s1) s2 = ''; link('quadrilha'); quadrilha(); $('#quadrilha').scrollIntoView(); $('#q1').focus({ preventScroll: true }); };
  $('#res').onclick = (e) => {
    const b = e.target.closest('.nome'), v = e.target.closest('[data-ver]');
    if (b) { ab = ab === b.dataset.s ? null : b.dataset.s; resultados(); $(`#res [data-s="${b.dataset.s}"]`).focus({ preventScroll: true }); }
    if (v) { e.preventDefault(); vai(v.dataset.ver); }
  };

  /* Subidas e descidas: todas em ordem alfabética, todas do mesmo tamanho. */
  function trocas() {
    const l = [...new Set(D.r.map((r) => r.s))].sort(az), meio = Math.ceil(l.length / 2), n = { ESP: 0, ACE: 0 };
    const linha = (s) => {
      const t = temporadas(s).reverse();
      return `<tr><td class="e" role="rowheader"><button type="button" class="nome" data-ver="${s}">${nome(s)}</button></td>${ANOS.map((a) => {
        const i = t.findIndex((r) => r.a === a), r = t[i], mudou = i > 0 && t[i - 1].g !== r.g;
        if (!r) return '<td><span class="oculto">Não dançou</span></td>';
        if (mudou) n[r.g]++;
        return `<td><span class="cg ${r.g}${mudou ? ' mudou' : ''}"><span class="oculto">${G[r.g]}, ${mudou ? `veio do ${G[t[i - 1].g]}, ` : ''}</span>${mudou ? `<i aria-hidden="true">${r.g === 'ESP' ? '↑' : '↓'}</i>` : ''}${r.p}º</span></td>`;
      }).join('')}</tr>`;
    };
    const tabela = (p, k) => `<table aria-label="Grupo e colocação por ano, parte ${k + 1} de 2"><thead><tr><th class="e" scope="col">Quadrilha</th>${ANOS.map((a) => `<th scope="col">${a}</th>`).join('')}</tr></thead><tbody>${p.map(linha).join('')}</tbody></table>`;
    const corpo = [l.slice(0, meio), l.slice(meio)].map(tabela).join('');
    $('#mov').innerHTML = `<div class="leg"><span><i class="cg ESP"></i>Especial</span><span><i class="cg ACE"></i>Acesso</span><span><b class="mudou">↑</b> Foi para o Especial, ${n.ESP} vezes</span><span><b class="mudou">↓</b> Foi para o Acesso, ${n.ACE} vezes</span></div><div class="duas rolar">${corpo}</div>`;
  }
  $('#mov').onclick = (e) => { const v = e.target.closest('[data-ver]'); if (v) vai(v.dataset.ver); };

  /* Em cena: todas do mesmo tamanho, de A a Z. Só dançam as que estão no meio da tela. */
  let ca = D.v[0].a, pausada = matchMedia('(prefers-reduced-motion:reduce)').matches || !!navigator.connection?.saveData;
  const noMeio = new IntersectionObserver((l) => l.forEach((e) => { e.target.meio = e.isIntersecting; danca(e.target); }), { rootMargin: '-30% 0px -30% 0px' });
  function danca(b) {
    let v = $('video', b);
    if (!b.meio || pausada) return v?.pause();
    if (!v) { v = Object.assign(document.createElement('video'), { src: b.dataset.video, muted: true, loop: true, playsInline: true }); v.setAttribute('muted', ''); $('.q', b).append(v); }
    v.play().catch(() => {});
  }
  function cenas() {
    const { d, t } = D.v.find((x) => x.a === ca);
    noMeio.disconnect();
    $('#cenas').innerHTML = `<ul class="cenas">${Object.keys(t).sort(az).map((s) => { const r = D.r.find((z) => z.s === s && z.a === ca); return `<li><button type="button" data-ver="${s}" data-video="${d}${s}.mp4"><span class="q"><img src="${d}${s}.webp" alt="" width="420" height="560" loading="lazy" decoding="async"></span><b>${nome(s)}</b><span>${t[s]}</span><small>${G[r.g]}, ${r.p}º lugar</small></button></li>`; }).join('')}</ul>`;
    document.querySelectorAll('#cenas button').forEach((b) => noMeio.observe(b));
  }
  $('#cenas').onclick = (e) => { const v = e.target.closest('[data-ver]'); if (v) vai(v.dataset.ver); };
  const pausa = () => { $('#cp').textContent = pausada ? 'Tocar as cenas' : 'Pausar as cenas'; document.querySelectorAll('#cenas button').forEach(danca); };
  $('#cp').removeAttribute('aria-pressed');
  $('#cp').onclick = () => { pausada = !pausada; pausa(); };

  /* Quadrilha */
  // Uma coluna por ano, da altura do grupo naquele ano: o 7º de 7 fica no pé da coluna.
  function escada(ss, W) {
    const tam = (a, g) => lista(a, g).length, mais = (g) => Math.max(...ANOS.map((a) => tam(a, g)));
    const L = 82, R = 24, p = 15, e1 = 32, a0 = e1 + mais('ESP') * p + 30, H = a0 + mais('ACE') * p + 26, larg = Math.min(46, (W - L - R) / ANOS.length - 6);
    const x = (a) => L + (a - A0) * (W - L - R) / (AZ - A0 || 1), y = (r) => (r.g === 'ESP' ? e1 : a0) + (r.p - 1) * p;
    let o = `<svg class="g" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Colocação de ${ss.map(nome).join(' e de ')} em cada temporada. Os números estão na tabela abaixo.">`;
    for (const [g, t] of [['ESP', e1], ['ACE', a0]]) {
      o += `<text x="0" y="${t + 5}" class="v">${G[g]}</text>`;
      for (const a of ANOS) if (tam(a, g)) o += `<rect x="${x(a) - larg / 2}" y="${t - 13}" width="${larg}" height="${(tam(a, g) - 1) * p + 26}" fill="#f1f1f3"/>`;
    }
    for (const a of ANOS) o += `<text x="${x(a)}" y="${H - 4}" text-anchor="middle">${a}</text>`;
    ss.forEach((s, i) => {
      const l = temporadas(s).reverse();
      for (let k = 1; k < l.length; k++) o += `<line x1="${x(l[k - 1].a)}" y1="${y(l[k - 1])}" x2="${x(l[k].a)}" y2="${y(l[k])}" stroke="${i ? C2 : C1}" stroke-width="2" ${l[k].a - l[k - 1].a > 1 ? 'stroke-dasharray="4 5"' : ''}/>`;
    });
    ss.forEach((s, i) => temporadas(s).forEach((r) => {
      const u = ss.length > 1 && D.r.find((z) => z.s === ss[1 - i] && z.a === r.a), acima = u ? y(r) < y(u) : i === 0;
      o += `<g data-d="<b>${nome(s)}</b><br>${r.a}, ${G[r.g]}: ${r.p}º de ${tam(r.a, r.g)}, ${pt(r.t)} pontos"><circle cx="${x(r.a)}" cy="${y(r)}" r="18" fill="transparent"/><circle cx="${x(r.a)}" cy="${y(r)}" r="6" fill="${i ? C2 : C1}" stroke="#fff" stroke-width="2"/><text class="v halo" x="${x(r.a)}" y="${y(r) + (acima ? -11 : 21)}" text-anchor="middle">${r.p}º</text></g>`;
    }));
    return o + '</svg>';
  }
  // A temporada mais recente que as duas dançaram; se não houver, a última de cada uma.
  const ultimas = (ss) => { const t = ss.map((s) => temporadas(s).filter(avaliada)).filter((l) => l.length); if (!t.length) return []; const c = t[0].find((r) => t.every((l) => l.some((z) => z.a === r.a))); return t.map((l) => c ? l.find((r) => r.a === c.a) : l[0]); };
  const mesmo = (rs) => rs.every((r) => r.a === rs[0].a && r.g === rs[0].g);
  function notas(rs, W, cor) {
    const b = rs[0], qs = Q(rs), pares = lista(b.a, b.g).filter(avaliada), media = (q) => mesmo(rs) && q in b.q ? pares.reduce((t, r) => t + r.q[q], 0) / pares.length : null;
    const v = [...rs.flatMap((r) => qs.map((q) => r.q[q])), ...qs.map(media)].filter((n) => n != null), mi = Math.min(9.8, Math.floor(Math.min(...v) * 5) / 5), x = (n) => 10 + (n - mi) / (10 - mi) * (W - 20), h = 58, H = qs.length * h + 26;
    let o = `<svg class="g" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Notas de ${rs.map((r) => nome(r.s)).join(' e de ')} em cada quesito. Os números estão na tabela abaixo.">`;
    for (const n of [mi, (mi + 10) / 2, 10]) o += `<line x1="${x(n)}" x2="${x(n)}" y1="26" y2="${H - 22}" stroke="#dcdcdf"/><text x="${x(n)}" y="${H - 4}" text-anchor="${n === mi ? 'start' : n === 10 ? 'end' : 'middle'}" ${n === mi ? 'dx="-10"' : n === 10 ? 'dx="10"' : ''}>${virgula(n, 1)}</text>`;
    qs.forEach((q, i) => {
      const y = i * h + 14, m = media(q), t = y + 24;
      o += `<rect x="0" y="${y - 13}" width="${W}" height="19" fill="#fff"/><text x="0" y="${y}" class="v">${QN[q]}</text>`;
      rs.forEach((r, k) => { const d = W - (rs.length - 1 - k) * 66; o += `<circle cx="${d - 44}" cy="${y - 5}" r="4" fill="${cor(r.s)}"/><text x="${d}" y="${y}" class="v" text-anchor="end">${md(r.q[q])}</text>`; });
      if (m != null) o += `<rect x="${x(m) - 1.5}" y="${t - 12}" width="3" height="24" fill="#8a8a90" data-d="Média do ${G[b.g]} em ${b.a}: ${md(m)}"/>`;
      rs.forEach((r, k) => { if (r.q[q] != null) { const cy = t + (rs.length > 1 ? (k ? 6 : -6) : 0); o += `<g data-d="<b>${nome(r.s)}</b><br>${QN[q]} em ${r.a}: ${md(r.q[q])}"><circle cx="${x(r.q[q])}" cy="${cy}" r="12" fill="transparent"/><circle cx="${x(r.q[q])}" cy="${cy}" r="6" fill="${cor(r.s)}" stroke="#fff" stroke-width="2"/></g>`; } });
    });
    return o + '</svg>';
  }
  const ficha = (s) => D.f.includes(s) ? `<p class="mais"><a class="ir" href="/quadrilha/${s}.html">Conhecer ${nome(s)}</a></p>` : '';
  function todas(s) {
    const l = temporadas(s), qs = Q(l);
    return `<h3 class="sep">Todas as temporadas: ${nome(s)}</h3>${qs.length ? '<p class="arrasta cinza">Arraste a tabela para o lado.</p>' : ''}<div class="rolar calor${qs.length ? '' : ' curta'}" tabindex="0" role="region" aria-label="Temporadas de ${nome(s)}"><table><thead><tr><th class="e" scope="col">Ano</th><th scope="col">Colocação</th>${qs.map((q) => `<th scope="col">${QN[q]}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${l.map((r) => `<tr><td class="e" role="rowheader">${r.a} ${G[r.g]}</td><td><span>${r.p}º de ${lista(r.a, r.g).length}</span></td>${qs.map((q) => `<td><span>${md(r.q[q])}</span></td>`).join('')}<td><span><b>${pt(r.t)}</b></span></td></tr>`).join('')}</tbody></table></div>`;
  }
  /* Notas de cada avaliador: arquivo à parte, baixado só quando a pessoa chega perto. */
  let fichas = null, etapa = '';
  const chegou = new IntersectionObserver((l) => {
    if (!l.some((x) => x.isIntersecting)) return;
    chegou.disconnect();
    fetch('/data/avaliadores.json').then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((d) => { fichas = d; avaliadores(); })
      .catch((e) => { console.error('Avaliadores:', e); $('#av').innerHTML = '<p>Não foi possível carregar as notas de cada avaliador. Recarregue a página.</p>'; });
  }, { rootMargin: '900px' });
  const comFicha = (s) => temporadas(s).flatMap((r) => (fichas[`${r.a}|${r.g}`]?.[s] || []).map((f, e) => f && { r, e, f, id: `${r.a}-${e + 1}` })).filter(Boolean);
  function tabelaAv({ r, e, f }) {
    const qs = Q([r]).filter((q) => f[q]), cinco = r.g === 'ACE' && r.a === 2024, vale = (v) => (v.reduce((a, b) => a + b) - (cinco ? 0 : Math.max(...v) + Math.min(...v))) / 10;
    const fora = (v) => { if (cinco) return []; const M = v.indexOf(Math.max(...v)); return [M, v.findIndex((x, i) => i !== M && x === Math.min(...v))]; };
    const soma = Math.round(qs.reduce((t, q) => t + vale(f[q]), 0) * 10) / 10;
    return `<div><h4>${nome(r.s)}, ${G[r.g]}</h4><table aria-label="Notas dos avaliadores, ${nome(r.s)}, ${r.a}, ${e + 1}ª etapa"><thead><tr><th class="e" scope="col">Quesito</th>${[1, 2, 3, 4, 5].map((n) => `<th scope="col"><abbr title="Avaliador ${n}">A${n}</abbr></th>`).join('')}<th scope="col">Soma</th></tr></thead><tbody>${qs.map((q) => { const x = fora(f[q]); return `<tr><td class="e" role="rowheader">${QN[q]}</td>${f[q].map((v, i) => `<td>${x.includes(i) ? `<s>${pt(v / 10)}</s><span class="oculto">, não entra na soma</span>` : pt(v / 10)}</td>`).join('')}<td class="t">${pt(vale(f[q]))}</td></tr>`; }).join('')}</tbody><tfoot><tr><td class="e" colspan="6">${soma === r.et[e] ? 'Total da etapa' : `Total da etapa, com desconto de ${pt(soma - r.et[e])}`}</td><td class="t">${pt(r.et[e])}</td></tr></tfoot></table></div>`;
  }
  function avaliadores() {
    const el = $('#av'); if (!el || !fichas) return;
    const ss = [s1, s2].filter(Boolean), todas = ss.map(comFicha), ids = [...new Map(todas.flat().map((x) => [x.id, x])).values()].sort((a, b) => b.r.a - a.r.a || b.e - a.e);
    if (!ids.length) { el.innerHTML = '<p>As notas de cada avaliador vão de 2024 em diante, e não há ficha para esta escolha.</p>'; return; }
    if (!ids.some((x) => x.id === etapa)) etapa = (ids.find((x) => todas.every((l) => l.some((y) => y.id === x.id))) || ids[0]).id;
    const [a, e] = etapa.split('-'), cinco = todas.flat().some((x) => x.id === etapa && x.r.g === 'ACE' && x.r.a === 2024), corta = todas.flat().some((x) => x.id === etapa && !(x.r.g === 'ACE' && x.r.a === 2024));
    el.innerHTML = `<div class="busca"><label>Etapa<select id="qe">${ids.map((x) => `<option value="${x.id}"${x.id === etapa ? ' selected' : ''}>${x.r.a}, ${x.e + 1}ª etapa</option>`).join('')}</select></label></div><div class="fichas">${ss.map((s, i) => { const x = todas[i].find((y) => y.id === etapa); return x ? tabelaAv(x) : `<div><h4>${nome(s)}</h4><p>Sem ficha na ${e}ª etapa de ${a}.</p></div>`; }).join('')}</div>
      <p class="nota">${corta ? 'A maior e a menor nota de cada quesito, riscadas, não entram na soma. ' : ''}${cinco ? 'No Acesso de 2024, as cinco notas entraram na soma. ' : ''}O número do avaliador segue a ficha de cada etapa e pode não ser a mesma pessoa em outra.</p>`;
    $('#qe').onchange = (z) => { etapa = z.target.value; avaliadores(); $('#qe').focus({ preventScroll: true }); };
  }
  /* Cartão para Instagram (1080 x 1350): desenhado aqui mesmo, no mesmo modelo para todas. */
  const marca = new Image(); marca.src = '/assets/logos/liga.png';
  async function cartao(s) {
    await Promise.all([document.fonts.load('900 100px Anybody', nome(s)), document.fonts.load('600 30px "Hanken Grotesk"', nome(s)), marca.decode()].map((p) => p.catch(() => 0)));
    const W = 1080, H = 1350, M = 64, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
    const T = (t, px, py, f, cor = C1, al = 'left') => { x.font = f; x.fillStyle = cor; x.textAlign = al; x.fillText(t, px, py); };
    const titulo = (n) => `900 ${n}px Anybody, "Arial Black", sans-serif`, texto = (n, w = 600) => `${w} ${n}px "Hanken Grotesk", Arial, sans-serif`;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    // O nome ocupa sempre o mesmo espaço: a letra diminui até caber.
    const ps = nome(s).replace(/ (o|a|os|da|do|de|no|em) /g, ' $1\u00a0').toUpperCase().split(' ');
    let n = 150, ls;
    for (; n > 40; n -= 2) {
      x.font = titulo(n); ls = [''];
      for (const p of ps) { const j = `${ls.at(-1)} ${p}`.trim(); if (!ls.at(-1) || x.measureText(j).width <= W - 2 * M) ls[ls.length - 1] = j; else ls.push(p); }
      if (ls.length * n * .9 <= 300 && ls.every((l) => x.measureText(l).width <= W - 2 * M)) break;
    }
    ls.forEach((l, i) => T(l, M, M + n * .74 + i * n * .9, titulo(n)));
    T('Trajetória no Circuito de Quadrilhas Juninas', M, 414, texto(32, 500), '#55555a');
    T(`do Distrito Federal e Entorno, ${A0 === AZ ? AZ : `${A0} a ${AZ}`}`, M, 454, texto(32, 500), '#55555a');
    // Uma coluna por ano, do 1º ao último lugar de cada grupo.
    const tam = (a, g) => lista(a, g).length, mais = (g) => Math.max(...ANOS.map((a) => tam(a, g))), topo = 520, pe = 1130, vao = 84, alto = 56;
    const p = (pe - topo - vao - alto * 2) / (mais('ESP') + mais('ACE') - 2), y0 = { ESP: topo + alto / 2 }; y0.ACE = y0.ESP + (mais('ESP') - 1) * p + alto + vao;
    const L = M + 150, pas = (W - M - L) / ANOS.length, lar = Math.min(136, pas - 14), cx = (a) => L + (ANOS.indexOf(a) + .5) * pas, cy = (r) => y0[r.g] + (r.p - 1) * p;
    for (const g of ['ESP', 'ACE']) {
      T(G[g], M, y0[g] + 11, texto(32, 700));
      x.fillStyle = '#f1f1f3';
      for (const a of ANOS) if (tam(a, g)) x.fillRect(cx(a) - lar / 2, y0[g] - alto / 2, lar, (tam(a, g) - 1) * p + alto);
    }
    const l = temporadas(s).reverse();
    x.strokeStyle = C2; x.lineWidth = 8;
    l.forEach((r, i) => { if (!i) return; x.setLineDash(r.a - l[i - 1].a > 1 ? [18, 14] : []); x.beginPath(); x.moveTo(cx(l[i - 1].a), cy(l[i - 1])); x.lineTo(cx(r.a), cy(r)); x.stroke(); });
    x.setLineDash([]); x.lineWidth = 4; x.strokeStyle = C1;
    for (const r of l) {
      x.fillStyle = r.g === 'ESP' ? C1 : '#fff'; x.fillRect(cx(r.a) - lar / 2, cy(r) - alto / 2, lar, alto);
      x.strokeRect(cx(r.a) - lar / 2 + 2, cy(r) - alto / 2 + 2, lar - 4, alto - 4);
      T(`${r.p}º`, cx(r.a), cy(r) + 13, texto(38, 700), r.g === 'ESP' ? '#fff' : C1, 'center');
    }
    for (const a of ANOS) T(a, cx(a), pe + 44, texto(30), C1, 'center');
    x.fillStyle = C1; x.fillRect(M, 1210, W - 2 * M, 3);
    const h = 100; if (marca.naturalWidth) x.drawImage(marca, M, 1230, h * marca.naturalWidth / marca.naturalHeight, h);
    T('O Futuro é Junino', W - M, 1272, texto(32, 700), C1, 'right');
    T('linqdfe.com.br', W - M, 1312, texto(28, 500), '#55555a', 'right');
    return new Promise((ok, erro) => c.toBlob((b) => b ? ok(b) : erro('sem imagem'), 'image/png'));
  }
  const viuCartao = new IntersectionObserver((l) => l.filter((e) => e.isIntersecting).forEach(({ target: el }) => {
    viuCartao.unobserve(el);
    const s = el.dataset.cartao, b = $('button', el), img = $('img', el);
    cartao(s).then((blob) => {
      if (!el.isConnected) return;
      const arq = new File([blob], `trajetoria-${s}.png`, { type: 'image/png' }), url = URL.createObjectURL(blob);
      const baixa = () => { const a = Object.assign(document.createElement('a'), { href: url, download: arq.name }); document.body.append(a); a.click(); a.remove(); };
      // No celular, a folha de compartilhar salva na galeria ou abre direto no Instagram.
      const toque = matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [arq] });
      img.src = url; img.hidden = false; b.disabled = false;
      if (toque) b.textContent = 'Salvar ou compartilhar';
      b.onclick = () => toque ? navigator.share({ files: [arq] }).catch((e) => { if (e.name !== 'AbortError') baixa(); }) : baixa();
    }).catch((e) => { console.error('Cartão:', e); b.textContent = 'Não foi possível criar a imagem'; });
  }), { rootMargin: '400px' });
  const quadroCartao = (s) => `<div data-cartao="${s}"><div class="folha"><img alt="Cartão com a trajetória de ${nome(s)} no Circuito: ${temporadas(s).reverse().map((r) => `${r.a}, ${G[r.g]}, ${r.p}º`).join('; ')}." width="1080" height="1350" hidden></div><button type="button" class="baixa" aria-label="Baixar o cartão de ${nome(s)}" disabled>Baixar imagem</button></div>`;
  let desenha = null;
  function quadrilha() {
    $('#q1').value = s1; $('#q2').value = s2;
    for (const o of $('#q2').options) o.disabled = o.value === s1;
    const ss = [s1, s2].filter(Boolean), com = ss.filter((s) => temporadas(s).length), sem = ss.filter((s) => !com.includes(s));
    const cor = (s) => com.indexOf(s) ? C2 : C1, leg = (t, s) => `<span><i style="--c:${cor(s)}"></i>${t}</span>`;
    let o = errado ? '<p><b>O link trouxe uma quadrilha que não está nos dados.</b> Escolha outra na lista.</p>' : '';
    o += sem.map((s) => `<p>${nome(s)} ainda não tem temporada registrada entre ${A0} e ${AZ}.</p>`).join('');
    let rs = [];
    if (com.length) {
      rs = ultimas(com);
      o += `<div class="painel"><div><h3>Colocação em cada temporada</h3><div class="leg">${com.map((s) => leg(nome(s), s)).join('')}</div><div id="g1"></div><p class="nota">A coluna cinza vai do 1º ao último lugar do grupo naquele ano.</p></div>${!rs.length ? '' : `<div><h3>Notas por quesito${mesmo(rs) ? `, ${G[rs[0].g]} ${rs[0].a}` : ''}</h3><div class="leg">${rs.map((r) => leg(nome(r.s) + (mesmo(rs) ? '' : `, ${G[r.g]} ${r.a}`), r.s)).join('')}${mesmo(rs) ? '<span><i class="m" style="--c:#8a8a90"></i>Média do grupo</span>' : ''}</div><div id="g2"></div><p class="nota">Escala ampliada: não começa no zero, por isso a distância entre os pontos parece maior do que é.${mesmo(rs) ? '' : ' As duas foram avaliadas em grupos ou anos diferentes: as notas não servem para dizer quem foi melhor.'}</p></div>`}</div>${com.filter((s) => !temporadas(s).some(avaliada)).map((s) => `<p class="nota">${nome(s)} foi desclassificada e não tem nota nos quesitos.</p>`).join('')}${com.map(todas).join('')}`;
    }
    if (com.length) o += '<h3 class="sep">Nota de cada avaliador</h3><div id="av"><p class="cinza">Carregando as fichas…</p></div>';
    if (com.length) o += `<h3 class="sep">Cartão para Instagram</h3><p class="cinza">A trajetória em uma imagem pronta para publicar.</p><div class="cartoes">${com.map(quadroCartao).join('')}</div>`;
    document.querySelectorAll('#pan .cartoes img[src]').forEach((i) => URL.revokeObjectURL(i.src));
    $('#pan').innerHTML = o + ss.map(ficha).join('');
    document.querySelectorAll('[data-cartao]').forEach((e) => viuCartao.observe(e));
    if (fichas) avaliadores(); else if ($('#av')) chegou.observe($('#av'));
    desenha = com.length ? () => { if ($('#g1').clientWidth) { $('#g1').innerHTML = escada(com, Math.min(680, $('#g1').clientWidth)); if (rs.length) $('#g2').innerHTML = notas(rs, Math.min(520, $('#g2').clientWidth), cor); } } : null;
    desenha?.();
  }
  const ops = [['Filiadas', op], ['Já passaram pelo Circuito', fora]].map(([t, l]) => `<optgroup label="${t}">${l.map((s) => `<option value="${s}">${nome(s)}</option>`).join('')}</optgroup>`).join('');
  $('#q1').innerHTML = ops; $('#q2').innerHTML = '<option value="">Ninguém</option>' + ops;
  $('#q1').onchange = (e) => { s1 = e.target.value; if (s2 === s1) s2 = ''; link('quadrilha'); quadrilha(); };
  $('#q2').onchange = (e) => { s2 = e.target.value; link('quadrilha'); quadrilha(); };

  /* Desde 2001: uma ficha igual para cada ano. */
  function linhaDoTempo() {
    const slugDe = Object.fromEntries(Object.entries(D.n).map(([s, n]) => [n, s]));
    const quem = (n) => slugDe[n] && temporadas(slugDe[n]).length ? `<button type="button" class="nome" data-ver="${slugDe[n]}">${n}</button>` : `<b>${n}</b>`;
    const campea = (a, g) => { const r = lista(a, g)[0]; return r && nome(r.s); };
    const de = Math.min(...Object.keys(D.c)), anos = [...Array(AZ - de + 1)].map((_, i) => AZ - i);
    $('#tempo').innerHTML = `<ol class="tempo">${anos.map((a) => {
      const l = [['Especial', D.c[a] || campea(a, 'ESP')], ['Acesso', campea(a, 'ACE')], ['Nacional', D.b[a]?.[1], D.b[a]?.[0]]].filter((x) => x[1]);
      return `<li><h3 class="d">${a}</h3>${l.length ? `<dl>${l.map(([t, n, p]) => `<div><dt>${t}${p ? `, ${p.toLowerCase()}` : ''}</dt><dd>${quem(n)}</dd></div>`).join('')}</dl>` : '<p class="cinza">Sem edição oficial</p>'}</li>`;
    }).join('')}</ol>`;
  }
  $('#tempo').onclick = (e) => { const v = e.target.closest('[data-ver]'); if (v) vai(v.dataset.ver); };

  /* Quesitos */
  function quesitos() {
    const l = lista(qa, qg).filter(avaliada), qs = Q(l), mi = Math.min(...l.flatMap((r) => qs.map((q) => r.q[q])));
    if (!qs.includes(ord)) ord = 'nome';
    l.sort((a, b) => ord === 'nome' ? az(a.s, b.s) : b.q[ord] - a.q[ord] || az(a.s, b.s));
    // Entre 119 e 121 nem o branco nem o preto têm contraste suficiente: o cinza pula essa faixa.
    const cor = (n) => { let k = Math.round(246 - ((n - mi) / (10 - mi || 1)) ** 1.5 * 220); if (k > 118 && k < 122) k = 122; return `background:rgb(${k},${k},${k});color:${k < 122 ? '#fff' : '#0c0c0d'}`; };
    const cab = (o, t, d) => `<th class="${o === 'nome' ? 'e' : ''}" scope="col" aria-sort="${ord === o ? d : 'none'}"><button type="button" data-o="${o}">${t}</button></th>`;
    $('#cal').innerHTML = `<table aria-label="Nota de cada quesito, ${G[qg]} ${qa}"><thead><tr>${cab('nome', 'Quadrilha, A a Z', 'ascending')}${qs.map((q) => cab(q, QN[q], 'descending')).join('')}</tr></thead><tbody>${l.map((r) => `<tr><td class="e" role="rowheader">${nome(r.s)}</td>${qs.map((q) => `<td><span style="${cor(r.q[q])}">${md(r.q[q])}</span></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  $('#cal').onclick = (e) => { const b = e.target.closest('[data-o]'); if (b) { ord = b.dataset.o; quesitos(); $(`#cal [data-o="${ord}"]`).focus({ preventScroll: true }); } };

  /* Dica: mouse em cima ou toque; some ao rolar, tocar fora ou Esc. Os mesmos números estão escritos na página. */
  const dica = $('.dica'), some = () => dica.classList.remove('on');
  const mostra = (e) => {
    const t = e.target.closest?.('[data-d]');
    if (!t) return some();
    dica.innerHTML = t.dataset.d;
    dica.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8)) + 'px';
    dica.style.top = (e.clientY + 18 + dica.offsetHeight > innerHeight ? e.clientY - dica.offsetHeight - 12 : e.clientY + 18) + 'px';
    dica.classList.add('on');
  };
  addEventListener('pointermove', (e) => e.pointerType === 'mouse' && mostra(e));
  addEventListener('click', mostra);
  addEventListener('scroll', some, { passive: true });
  addEventListener('keydown', (e) => e.key === 'Escape' && some());

  const AN = [...ANOS].reverse().map((a) => [a, a]), GR = Object.entries(G);
  function tudo() {
    le(); ab = null;
    botoes($('#ra'), AN, () => ano, (v) => { ano = +v; ab = null; link('resultados'); resultados(1); });
    botoes($('#rg'), GR, () => gr, (v) => { gr = v; ab = null; link('resultados'); resultados(1); });
    resultados(); quadrilha();
  }
  tudo();
  trocas(); linhaDoTempo(); cenas(); pausa();
  botoes($('#ca'), D.v.map((x) => [x.a, x.a]), () => ca, (v) => { ca = +v; cenas(); });
  botoes($('#qa'), AN, () => qa, (v) => { qa = +v; quesitos(); });
  botoes($('#qg'), GR, () => qg, (v) => { qg = v; quesitos(); });
  quesitos();
  addEventListener('popstate', tudo);
  if (new URLSearchParams(location.search).get('q')) document.fonts.ready.then(() => $('#quadrilha').scrollIntoView({ behavior: 'instant' }));
  let larg = $('#pan').clientWidth; new ResizeObserver(() => { const w = $('#pan').clientWidth; if (larg !== w) { larg = w; desenha?.(); } }).observe($('#pan'));
}).catch((e) => {
  console.error('Central de Dados:', e);
  document.querySelector('.cd').classList.add('falhou');
  document.querySelector('#res').innerHTML = '<p>Não foi possível carregar as notas. Recarregue a página. Os resultados também estão em <a href="/temporada-2026.html">Temporada 2026</a>.</p>';
});
