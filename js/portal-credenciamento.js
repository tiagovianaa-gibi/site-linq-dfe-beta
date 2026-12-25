import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  collection,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { loadJSON } from "./shared.js";

if (!window.RUNTIME_CONFIG || !window.RUNTIME_CONFIG.firebase) {
  console.error("Configuracao ausente: crie js/runtime-config.js a partir do example.");
  throw new Error("Configuracao ausente: crie js/runtime-config.js a partir do example.");
}

const firebaseConfig = window.RUNTIME_CONFIG.firebase;

const XLSX_URL = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm";
const JSPDF_URL = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm";
const JSZIP_URL = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm";

const A4_LANDSCAPE = { widthMm: 297, heightMm: 210 };
const A4_CANVAS = { widthPx: 1600, heightPx: 1131 };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const state = {
  user: null,
  perfil: null,
  index: null,
  participants: [],
  presencas: new Map(),
  eventsBound: false,
};

const ui = {
  section: document.getElementById("section-credenciamento"),
  adminCard: document.getElementById("credAdminCard"),
  quadCard: document.getElementById("credQuadCard"),
  presencaCard: document.getElementById("credPresencaCard"),
  perfilChip: document.getElementById("credPerfilChip"),
  perfilHint: document.getElementById("credPerfilHint"),
  etapa: document.getElementById("credEtapaSelect"),
  quadrilha: document.getElementById("credQuadrilhaSelect"),
  adminStatus: document.getElementById("credAdminStatus"),
  importBtn: document.getElementById("credImportListaBtn"),
  loadBtn: document.getElementById("credLoadPresencasBtn"),
  saveBtn: document.getElementById("credSavePresencasBtn"),
  fecharBtn: document.getElementById("credFecharEtapaBtn"),
  actionsGrid: document.getElementById("credActionsGrid"),
  list: document.getElementById("credPresencasLista"),
  markAll: document.getElementById("credMarcarTodosBtn"),
  unmarkAll: document.getElementById("credDesmarcarTodosBtn"),
  quadEtapa: document.getElementById("credQuadEtapaSelect"),
  quadSelect: document.getElementById("credQuadSelect"),
  quadSelectWrap: document.getElementById("credQuadSelectWrap"),
  quadStatus: document.getElementById("credQuadStatus"),
  gerarBtn: document.getElementById("credGerarCertificadosBtn"),
};

function setText(el, text) {
  if (el) el.textContent = text;
}

function statusAdmin(text) {
  setText(ui.adminStatus, text || "");
}

function statusQuad(text) {
  setText(ui.quadStatus, text || "");
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function slug(value) {
  return normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isLigaAdmin() {
  return state.perfil?.papel === "LIGA_ADMIN";
}

function isCredenciamento() {
  return state.perfil?.papel === "CREDENCIAMENTO";
}

function isQuadrilhaAdmin() {
  return state.perfil?.papel === "QUADRILHA_ADMIN";
}

function canUseOperacao() {
  return isLigaAdmin();
}

function canUseCertificados() {
  return isLigaAdmin() || isQuadrilhaAdmin();
}

function setRoleHeader() {
  if (!ui.perfilChip || !ui.perfilHint) return;
  const papel = state.perfil?.papel || "";
  const labels = {
    LIGA_ADMIN: "Adm Liga",
    CREDENCIAMENTO: "Operacao",
    QUADRILHA_ADMIN: "Quadrilha",
  };

  ui.perfilChip.textContent = labels[papel] || "Perfil";

  if (isLigaAdmin()) {
    ui.perfilHint.textContent = "Fluxo da Liga: validar planilhas em assets e liberar certificados por etapa.";
    return;
  }
  if (isCredenciamento()) {
    ui.perfilHint.textContent = "Perfil sem operacao neste modulo.";
    return;
  }
  if (isQuadrilhaAdmin()) {
    ui.perfilHint.textContent = "Acesso da quadrilha: download apenas dos certificados da propria quadrilha.";
    return;
  }
  ui.perfilHint.textContent = "Sem permissao para usar este modulo.";
}

async function loadPerfil(user) {
  const byEmail = user?.email ? doc(db, "users", user.email.toLowerCase()) : null;
  const byUid = user?.uid ? doc(db, "users", user.uid) : null;
  if (byEmail) {
    const snap = await getDoc(byEmail);
    if (snap.exists()) return snap.data();
  }
  if (byUid) {
    const snap = await getDoc(byUid);
    if (snap.exists()) return snap.data();
  }
  return null;
}

function inferHeader(headers, candidates = []) {
  return headers.find((h) => candidates.some((c) => normalize(h).includes(normalize(c)))) || "";
}

async function readRowsFromAsset(path, name = path) {
  const extension = String(name || "").split(".").pop().toLowerCase();

  if (extension === "csv") {
    const text = await fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Falha ao carregar ${path}`);
      return r.text();
    });
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
    if (!lines.length) return [];

    const sep = lines[0].includes(";") ? ";" : ",";
    const headers = lines[0].split(sep).map((x) => x.trim());
    return lines.slice(1).map((line) => {
      const cols = line.split(sep);
      const row = {};
      headers.forEach((h, i) => {
        row[h] = cols[i] ?? "";
      });
      return row;
    });
  }

  if (extension === "xlsx" || extension === "xls") {
    const XLSX = await import(XLSX_URL);
    const buffer = await fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Falha ao carregar ${path}`);
      return r.arrayBuffer();
    });
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { defval: "" });
  }

  throw new Error("Formato nao suportado.");
}

function getSelectedEtapa() {
  return ui.etapa?.value || "";
}

function getSelectedQuadrilha() {
  return ui.quadrilha?.value || "";
}

function getEtapaFromIndex(etapaId) {
  return (state.index?.etapas || []).find((e) => e.id === etapaId) || null;
}

function listQuadrilhasForEtapa(etapaId) {
  const etapa = getEtapaFromIndex(etapaId);
  return (etapa?.arquivos || []).map((item) => ({
    id: item.quadrilhaId || slug(item.quadrilhaNome || "quadrilha"),
    nome: item.quadrilhaNome || item.quadrilhaId || "Quadrilha",
    path: item.path || "",
  }));
}

function fillSelect(select, options, selected) {
  if (!select) return;
  select.innerHTML = options.map((o) => `<option value="${o.value}">${o.label}</option>`).join("");
  if (selected && options.some((o) => o.value === selected)) {
    select.value = selected;
  }
}

async function loadIndex() {
  state.index = (await loadJSON("data/credenciamento/index.json")) || { etapas: [] };
}

function setupSelects() {
  const etapas = state.index?.etapas || [];
  const etapaOptions = etapas.length
    ? etapas.map((e) => ({ value: e.id, label: e.nome || e.id }))
    : [{ value: "", label: "Nenhuma etapa no indice" }];

  fillSelect(ui.etapa, etapaOptions, ui.etapa?.value || "");
  fillSelect(ui.quadEtapa, etapaOptions, ui.quadEtapa?.value || "");

  const etapaId = getSelectedEtapa();
  const quadrilhas = listQuadrilhasForEtapa(etapaId);
  const quadOptions = quadrilhas.length
    ? quadrilhas.map((q) => ({ value: q.id, label: q.nome }))
    : [{ value: "", label: "Nenhuma quadrilha mapeada" }];
  fillSelect(ui.quadrilha, quadOptions, ui.quadrilha?.value || "");

  const quadEtapaId = ui.quadEtapa?.value || "";
  const quadEtapaQuadrilhas = listQuadrilhasForEtapa(quadEtapaId);
  const quadDownloadList =
    isQuadrilhaAdmin() && state.perfil?.quadrilhaId
      ? quadEtapaQuadrilhas.filter((q) => q.id === state.perfil.quadrilhaId)
      : quadEtapaQuadrilhas;
  const quadDownloadOptions = quadDownloadList.length
    ? quadDownloadList.map((q) => ({ value: q.id, label: q.nome }))
    : [{ value: "", label: "Nenhuma quadrilha mapeada para este perfil" }];
  fillSelect(ui.quadSelect, quadDownloadOptions, ui.quadSelect?.value || "");

  if (isQuadrilhaAdmin() && state.perfil?.quadrilhaId) {
    ui.quadSelect.value = state.perfil.quadrilhaId;
    ui.quadSelect.disabled = true;
    if (ui.quadSelectWrap) ui.quadSelectWrap.style.display = "none";
  } else if (ui.quadSelectWrap) {
    ui.quadSelectWrap.style.display = "block";
    ui.quadSelect.disabled = false;
  }

  refreshQuadDownloadStatus();
}

async function refreshQuadDownloadStatus() {
  const etapaId = ui.quadEtapa?.value || "";
  const quadrilhaId = ui.quadSelect?.value || "";
  if (!etapaId || !quadrilhaId) {
    statusQuad("Selecione etapa e quadrilha.");
    return;
  }
  if (isQuadrilhaAdmin() && state.perfil?.quadrilhaId && quadrilhaId !== state.perfil.quadrilhaId) {
    statusQuad("Seu login pode acessar apenas os certificados da propria quadrilha.");
    return;
  }

  statusQuad("Pronto para gerar os certificados.");
}

function participantesRef(etapaId, quadrilhaId) {
  return collection(db, "etapas", etapaId, "quadrilhas", quadrilhaId, "participantes");
}

function rowsToParticipantes(rows) {
  if (!rows.length) throw new Error("Arquivo sem linhas validas.");
  const headers = Object.keys(rows[0]);
  const cfg = state.index?.import_config || {};
  const nomeHeader = inferHeader(headers, cfg.nome_candidates || ["nome"]);
  const funcaoHeader = inferHeader(headers, cfg.funcao_candidates || ["funcao"]);
  const cidadeHeader = inferHeader(headers, cfg.cidade_candidates || ["cidade"]);
  if (!nomeHeader) throw new Error("Nao foi possivel identificar a coluna de nome.");

  // Guarda só o que o certificado usa. CPF e outros documentos não são importados.
  return rows
    .map((row, idx) => ({
      id: slug(`${row[nomeHeader] || "participante"}-${idx}`),
      nome: String(row[nomeHeader] || "").trim(),
      funcao: funcaoHeader ? String(row[funcaoHeader] || "").trim() : "",
      cidade: cidadeHeader ? String(row[cidadeHeader] || "").trim() : "",
    }))
    .filter((p) => p.nome);
}

async function loadParticipantes(etapaId, quadrilhaId) {
  try {
    const snap = await getDocs(participantesRef(etapaId, quadrilhaId));
    if (!snap.empty) {
      return snap.docs
        .map((d) => d.data())
        .sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
    }
  } catch (err) {
    // Antes das regras novas esta leitura é negada; usa a planilha publicada.
    if (err?.code !== "permission-denied") throw err;
  }
  const etapa = getEtapaFromIndex(etapaId);
  const path = (etapa?.arquivos || []).find((a) => a.quadrilhaId === quadrilhaId)?.path;
  return path ? rowsToParticipantes(await readRowsFromAsset(path)) : [];
}

function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] || null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

// A Liga escolhe a planilha no computador e a lista vai para o Firestore,
// visível só para a Liga e para a própria quadrilha.
async function importLista() {
  if (!isLigaAdmin()) {
    statusQuad("Somente a Liga pode importar listas.");
    return;
  }
  const etapaId = ui.quadEtapa?.value || "";
  const quadrilhaId = ui.quadSelect?.value || "";
  if (!etapaId || !quadrilhaId) {
    statusQuad("Selecione etapa e quadrilha.");
    return;
  }
  const file = await pickFile(".xlsx,.xls,.csv");
  if (!file) return;

  try {
    statusQuad("Lendo a planilha...");
    const url = URL.createObjectURL(file);
    let participantes;
    try {
      participantes = rowsToParticipantes(await readRowsFromAsset(url, file.name));
    } finally {
      URL.revokeObjectURL(url);
    }
    if (!participantes.length) {
      statusQuad("Nenhum participante encontrado na planilha.");
      return;
    }
    if (participantes.length > 400) {
      statusQuad("Lista grande demais: o limite e de 400 participantes por quadrilha.");
      return;
    }

    const ref = participantesRef(etapaId, quadrilhaId);
    const atuais = await getDocs(ref);
    const nomeQuadrilha = ui.quadSelect.selectedOptions[0]?.textContent || quadrilhaId;
    const aviso = atuais.empty
      ? `Importar ${participantes.length} participante(s) para ${nomeQuadrilha}?`
      : `${nomeQuadrilha} ja tem ${atuais.size} participante(s). Substituir por ${participantes.length}?`;
    if (!window.confirm(aviso)) {
      statusQuad("Importacao cancelada.");
      return;
    }

    // Primeiro grava os novos e só depois apaga quem saiu da lista.
    const novosIds = new Set(participantes.map((p) => p.id));
    const gravar = writeBatch(db);
    participantes.forEach((p) => gravar.set(doc(ref, p.id), p));
    await gravar.commit();
    const saiu = atuais.docs.filter((d) => !novosIds.has(d.id));
    for (let i = 0; i < saiu.length; i += 400) {
      const apagar = writeBatch(db);
      saiu.slice(i, i + 400).forEach((d) => apagar.delete(d.ref));
      await apagar.commit();
    }
    statusQuad(`${participantes.length} participante(s) importados. Certificados prontos para gerar.`);
  } catch (err) {
    console.error("Erro ao importar lista:", err);
    statusQuad(
      err?.code === "permission-denied"
        ? "Sem permissao para importar. As regras novas do Firebase precisam estar publicadas."
        : `Falha ao importar lista. ${err?.message || ""}`
    );
  }
}

async function loadPresencas() {
  if (!canUseOperacao()) {
    statusAdmin("Somente a Liga pode operar presenca.");
    return;
  }
  const etapaId = getSelectedEtapa();
  const quadrilhaId = getSelectedQuadrilha();
  if (!etapaId || !quadrilhaId) {
    statusAdmin("Selecione etapa e quadrilha.");
    return;
  }

  try {
    statusAdmin("Carregando lista de participantes...");

    const [partSnap, presSnap] = await Promise.all([
      getDocs(collection(db, "etapas", etapaId, "quadrilhas", quadrilhaId, "participantes")),
      getDocs(collection(db, "etapas", etapaId, "quadrilhas", quadrilhaId, "presencas")),
    ]);

    state.participants = partSnap.docs
      .map((d) => d.data())
      .sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
    state.presencas = new Map(presSnap.docs.map((d) => [d.id, d.data()?.presente === true]));

    if (!state.participants.length) {
      ui.list.innerHTML = '<p class="muted">Nenhum participante importado para esta quadrilha.</p>';
      statusAdmin("Sem participantes.");
      return;
    }

    ui.list.innerHTML = state.participants
      .map((p) => {
        const checked = state.presencas.get(p.id) ? "checked" : "";
        return `
          <label class="cred-presenca-item">
            <input type="checkbox" data-participante-id="${p.id}" ${checked}>
            <span>
              <strong>${escapeHtml(p.nome)}</strong>
              <small class="muted notas-small">${escapeHtml(p.funcao || "Participante")}</small>
            </span>
          </label>
        `;
      })
      .join("");

    statusAdmin(`${state.participants.length} participante(s) carregados.`);
  } catch (err) {
    console.error("Erro ao carregar participantes:", err);
    statusAdmin("Falha ao carregar participantes.");
  }
}

async function savePresencas() {
  if (!canUseOperacao()) {
    statusAdmin("Somente a Liga pode operar presenca.");
    return;
  }
  const etapaId = getSelectedEtapa();
  const quadrilhaId = getSelectedQuadrilha();
  if (!etapaId || !quadrilhaId) {
    statusAdmin("Selecione etapa e quadrilha.");
    return;
  }

  try {
    const checks = Array.from(ui.list.querySelectorAll("input[type='checkbox'][data-participante-id]"));
    if (!checks.length) {
      statusAdmin("Nenhuma lista carregada.");
      return;
    }

    statusAdmin("Salvando organizacao...");

    for (const check of checks) {
      const pid = check.getAttribute("data-participante-id");
      await setDoc(
        doc(db, "etapas", etapaId, "quadrilhas", quadrilhaId, "presencas", pid),
        {
          participanteId: pid,
          presente: check.checked,
          marcadoEm: serverTimestamp(),
          marcadoPor: {
            uid: state.user?.uid || null,
            email: state.user?.email || null,
            papel: state.perfil?.papel || null,
          },
        },
        { merge: true }
      );
    }

    statusAdmin("Organizacao salva com sucesso.");
  } catch (err) {
    console.error("Erro ao salvar organizacao:", err);
    statusAdmin("Falha ao salvar organizacao.");
  }
}

async function fecharEtapa() {
  if (!canUseOperacao()) {
    statusAdmin("Somente a Liga pode publicar etapa.");
    return;
  }
  const etapaId = getSelectedEtapa();
  const quadrilhaId = getSelectedQuadrilha();
  if (!etapaId || !quadrilhaId) {
    statusAdmin("Selecione etapa e quadrilha.");
    return;
  }

  try {
    const total = (await loadParticipantes(etapaId, quadrilhaId)).length;
    statusAdmin(
      total > 0
        ? `Certificados publicados para download (${total} participante(s)).`
        : "Nenhum participante encontrado na planilha para publicar certificados."
    );
    refreshQuadDownloadStatus();
  } catch (err) {
    console.error("Erro ao fechar etapa:", err);
    statusAdmin("Falha ao fechar etapa.");
  }
}

function loadImageAsCanvas(path, targetSize) {
  if (!path) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const width = targetSize?.widthPx || img.naturalWidth || img.width;
      const height = targetSize?.heightPx || img.naturalHeight || img.height;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      resolve({ canvas, width, height });
    };
    img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${path}`));
    img.src = path;
  });
}

function buildCertificateDoc(jsPDF, template, participante, quadrilhaNome, etapaNome, etapaData) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const hoje = new Date();
  const dataEmissao = new Intl.DateTimeFormat("pt-BR").format(hoje);
  const cidade = "Brasília";
  const layout = {
    centerX: 148,
    subtitleY: Number(template?.subtitle_y_mm) || 50,
    titleY: Number(template?.title_y_mm) || 62,
    introY: Number(template?.intro_y_mm) || 86,
    nameY: Number(template?.name_y_mm) || 104,
    quadY: Number(template?.quad_y_mm) || 120,
    etapaY: Number(template?.etapa_y_mm) || 130,
    dataY: Number(template?.data_y_mm) || 140,
    cidadeY: Number(template?.cidade_y_mm) || 146,
    funcaoY: Number(template?.funcao_y_mm) || 154,
    emissaoY: Number(template?.emissao_y_mm) || 168,
    signY: Number(template?.sign_y_mm) || 188,
    signLineY: Number(template?.sign_line_y_mm) || 181,
    signLeftX: Number(template?.sign_left_x_mm) || 72,
    signRightX: Number(template?.sign_right_x_mm) || 224,
    signLineLeftX1: Number(template?.sign_line_left_x1_mm) || 35,
    signLineLeftX2: Number(template?.sign_line_left_x2_mm) || 110,
    signLineRightX1: Number(template?.sign_line_right_x1_mm) || 185,
    signLineRightX2: Number(template?.sign_line_right_x2_mm) || 260,
  };
  const fontSizes = {
    subtitle: Number(template?.subtitle_size) || 22,
    title: Number(template?.title_size) || 12,
    intro: Number(template?.intro_size) || 14,
    name: Number(template?.name_size) || 20,
    body: Number(template?.body_size) || 13,
    data: Number(template?.data_size) || 11,
    cidade: Number(template?.cidade_size) || 11,
    emission: Number(template?.emission_size) || 11,
    sign: Number(template?.sign_size) || 11,
  };

  if (template?.backgroundCanvas?.canvas) {
    pdf.addImage(
      template.backgroundCanvas.canvas,
      "PNG",
      0,
      0,
      A4_LANDSCAPE.widthMm,
      A4_LANDSCAPE.heightMm
    );
  }

  if (template?.logoCanvas?.canvas) {
    const logoWidth = Number(template?.logo_width_mm) || 40;
    const logoX = Number(template?.logo_x_mm) || 15;
    const logoY = Number(template?.logo_y_mm) || 12;
    const ratio = template.logoCanvas.height / template.logoCanvas.width;
    const logoHeight = logoWidth * ratio;
    pdf.addImage(template.logoCanvas.canvas, "PNG", logoX, logoY, logoWidth, logoHeight);
  }

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(fontSizes.subtitle);
  pdf.text(template?.subtitulo || "Certificado de Participacao", layout.centerX, layout.subtitleY, {
    align: "center",
  });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(fontSizes.title);
  pdf.text(template?.titulo_evento || "Circuito de Quadrilhas Juninas", layout.centerX, layout.titleY, {
    align: "center",
  });

  pdf.setFontSize(fontSizes.intro);
  pdf.text("Certificamos que", layout.centerX, layout.introY, { align: "center" });

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(fontSizes.name);
  pdf.text(participante.nome || "Participante", layout.centerX, layout.nameY, { align: "center" });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(fontSizes.body);
  pdf.text(`da quadrilha ${quadrilhaNome}`, layout.centerX, layout.quadY, { align: "center" });
  pdf.text(`participou da etapa ${etapaNome}.`, layout.centerX, layout.etapaY, { align: "center" });
  pdf.text(`Data da etapa: ${etapaData || "--"}`, layout.centerX, layout.dataY, { align: "center" });
  if (participante.cidade) {
    pdf.setFontSize(fontSizes.cidade);
    pdf.text(`Cidade da etapa: ${participante.cidade}`, layout.centerX, layout.cidadeY, {
      align: "center",
    });
    pdf.setFontSize(fontSizes.body);
  }
  pdf.text(`Funcao: ${participante.funcao || "Participante"}`, layout.centerX, layout.funcaoY, {
    align: "center",
  });

  pdf.setFontSize(fontSizes.emission);
  pdf.text(`${cidade}, ${dataEmissao}`, layout.centerX, layout.emissaoY, { align: "center" });

  pdf.setFontSize(fontSizes.sign);
  pdf.text(template?.assinatura_1 || "LINQ-DFE", layout.signLeftX, layout.signY, { align: "center" });
  pdf.text(template?.assinatura_2 || "Diretoria LINQ-DFE", layout.signRightX, layout.signY, {
    align: "center",
  });
  pdf.line(layout.signLineLeftX1, layout.signLineY, layout.signLineLeftX2, layout.signLineY);
  pdf.line(layout.signLineRightX1, layout.signLineY, layout.signLineRightX2, layout.signLineY);

  return pdf;
}

function safeFilename(text) {
  return slug(text).replace(/[^a-z0-9-]/g, "");
}

async function gerarCertificadosZip() {
  const etapaId = ui.quadEtapa?.value || "";
  const quadrilhaId = ui.quadSelect?.value || "";
  if (!etapaId || !quadrilhaId) {
    statusQuad("Selecione etapa e quadrilha.");
    return;
  }
  if (isQuadrilhaAdmin() && state.perfil?.quadrilhaId && quadrilhaId !== state.perfil.quadrilhaId) {
    statusQuad("Seu login pode acessar apenas os certificados da propria quadrilha.");
    return;
  }

  try {
    statusQuad("Carregando certificados prontos...");

    const etapa = getEtapaFromIndex(etapaId);
    const participantes = await loadParticipantes(etapaId, quadrilhaId);

    if (!participantes.length) {
      statusQuad("Nenhum participante apto para gerar certificado.");
      return;
    }

    statusQuad("Gerando certificados...");

    const [{ jsPDF }, zipModule] = await Promise.all([import(JSPDF_URL), import(JSZIP_URL)]);
    const JSZip = zipModule.default;
    const zip = new JSZip();

    const quadrilha = listQuadrilhasForEtapa(etapaId).find((q) => q.id === quadrilhaId);
    const template = { ...(state.index?.template || {}) };

    try {
      template.backgroundCanvas = await loadImageAsCanvas(template.background, A4_CANVAS);
    } catch (err) {
      console.warn("Falha ao carregar fundo do certificado:", err);
    }

    try {
      template.logoCanvas = await loadImageAsCanvas(template.logo);
    } catch (err) {
      console.warn("Falha ao carregar logo do certificado:", err);
    }

    for (const participante of participantes) {
      const docPdf = buildCertificateDoc(
        jsPDF,
        template,
        participante,
        quadrilha?.nome || quadrilhaId,
        etapa?.nome || etapaId,
        etapa?.data || ""
      );
      const blob = docPdf.output("blob");
      const name = `certificado-${safeFilename(participante.nome)}.pdf`;
      zip.file(name, blob);
    }

    const zipBlob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zipBlob);
    a.download = `certificados-${safeFilename(etapa?.nome || etapaId)}-${safeFilename(quadrilha?.nome || quadrilhaId)}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);

    statusQuad(`${participantes.length} certificado(s) gerados e baixados.`);
  } catch (err) {
    console.error("Erro ao gerar certificados:", err);
    statusQuad("Falha ao gerar certificados.");
  }
}

function toggleTodos(mark) {
  ui.list.querySelectorAll("input[type='checkbox'][data-participante-id]").forEach((el) => {
    el.checked = mark;
  });
}

function applyRoleUI() {
  const showOperacao = canUseOperacao();
  const showCertificados = canUseCertificados();

  if (ui.adminCard) ui.adminCard.style.display = showOperacao ? "block" : "none";
  if (ui.presencaCard) ui.presencaCard.style.display = "none";
  if (ui.quadCard) ui.quadCard.style.display = showCertificados ? "block" : "none";

  if (ui.importBtn) ui.importBtn.style.display = isLigaAdmin() ? "" : "none";
  if (ui.fecharBtn) ui.fecharBtn.style.display = isLigaAdmin() ? "" : "none";
  if (ui.loadBtn) ui.loadBtn.style.display = "none";
  if (ui.saveBtn) ui.saveBtn.style.display = "none";
  if (ui.actionsGrid) {
    ui.actionsGrid.classList.toggle("cred-actions-grid--cred", isCredenciamento());
  }
}

function bindEvents() {
  if (state.eventsBound) return;
  state.eventsBound = true;

  ui.etapa?.addEventListener("change", setupSelects);
  ui.quadEtapa?.addEventListener("change", setupSelects);
  ui.quadSelect?.addEventListener("change", refreshQuadDownloadStatus);
  ui.importBtn?.addEventListener("click", importLista);
  ui.loadBtn?.addEventListener("click", loadPresencas);
  ui.saveBtn?.addEventListener("click", savePresencas);
  ui.fecharBtn?.addEventListener("click", fecharEtapa);
  ui.gerarBtn?.addEventListener("click", gerarCertificadosZip);
  ui.markAll?.addEventListener("click", () => toggleTodos(true));
  ui.unmarkAll?.addEventListener("click", () => toggleTodos(false));

  const navCred = document.querySelector('.portal-nav-link[data-section="credenciamento"]');
  if (navCred)
    navCred.addEventListener("click", () => {
      statusAdmin("");
      refreshQuadDownloadStatus();
    });
}

async function initForUser() {
  await loadIndex();
  setRoleHeader();
  applyRoleUI();
  setupSelects();
  bindEvents();
}

onAuthStateChanged(auth, async (user) => {
  if (!ui.section) return;
  if (!user) return;

  state.user = user;
  state.perfil = await loadPerfil(user);
  await initForUser();
});
