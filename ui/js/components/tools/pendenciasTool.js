// Pendências como fila de trabalho: um registro por vez, com soltar o PDF, corrigir ou pular.

import { api } from "../../api.js";
import { CATEGORY_SCHEMAS, escapeHtml, getCategoryMappings, linkComprovante, showToast } from "../../utils.js";
import { icone } from "../../icons.js";

const TOOL_ID = "pendencias";
const ACEITOS = /\.(pdf|png|jpe?g)$/i;

// tipo: [rótulo do filtro, o que falta no registro, ferramenta que resolve em lote, texto do botão]
const TIPOS = {
  sem_comprovante: ["Sem comprovante", "Falta o comprovante", "linker", "Vincular arquivos em lote"],
  arquivo_ausente: ["Arquivo ausente", "O arquivo sumiu da pasta", "invalid_proofs", "Corrigir em lote"],
  so_link: ["Só link", "Tem link, falta o PDF", "pdfs", "Baixar PDFs em lote"],
  sem_doi: ["Artigo sem DOI", "Falta o DOI", "dois", "Extrair DOIs em lote"],
  sem_qualis: ["Artigo sem Qualis", "Falta o Qualis", "qualis", "Completar Qualis em lote"],
  sem_ano: ["Sem ano", "Falta o ano"],
  sem_titulo: ["Sem título", "Falta o título"],
};
const PEDE_ARQUIVO = new Set(["sem_comprovante", "arquivo_ausente", "so_link"]);

const nomeCat = (c) => CATEGORY_SCHEMAS[c]?.group || CATEGORY_SCHEMAS[c]?.name || c;
const comBarra = (p) => String(p || "").replaceAll("\\", "/");
const chaveDe = (r) => `${r.category}:${r.id}`;

/** Uma entrada por registro, com todas as pendências dele. */
function agrupar(itens) {
  const mapa = new Map();
  for (const it of itens) {
    const k = chaveDe(it);
    if (!mapa.has(k)) mapa.set(k, { category: it.category, id: it.id, titulo: it.titulo, resumo: it.resumo, ano: it.ano, tipo: it.tipo, faltas: [] });
    mapa.get(k).faltas.push({ tipo: it.kind, detalhe: it.detalhe });
  }
  return [...mapa.values()];
}

async function carregar(view, st) {
  if (st.carregando) return;
  st.carregando = true;
  try {
    const [report, registros, mappings] = await Promise.all([api.scanPendencias(), api.getAllRecords(), api.getSubfolderMappings()]);
    st.registros = new Map(Object.entries(registros).flatMap(([cat, l]) => l.map((r) => [`${cat}:${r.id}`, r])));
    st.mappings = mappings;
    st.todos = agrupar(report.itens || []);
    st.report = report;
  } catch (e) {
    st.erro = String(e);
  } finally {
    st.carregando = false;
  }
  if (view.active === TOOL_ID) renderPendenciasTool(view);
}

function filaDe(st) {
  const comTipo = (r) => (st.tipo === "todas" ? r.faltas.some((f) => f.tipo !== "so_link") : r.faltas.some((f) => f.tipo === st.tipo));
  return st.todos.filter(comTipo);
}

async function anexar(view, st, item, arquivos) {
  const validos = arquivos.filter((p) => ACEITOS.test(p));
  if (!validos.length) return showToast("Use um PDF ou uma imagem.", "error");
  const reg = st.registros.get(chaveDe(item));
  if (!reg) return showToast("Este registro não existe mais. Atualize a lista.", "error");
  const dados = {};
  if (!reg.folder) {
    const m = getCategoryMappings(item.category, st.mappings).find((x) => x.description === reg.tipo);
    if (m) dados.folder = m.folder;
  }
  const ausentes = new Set(item.faltas.filter((f) => f.tipo === "arquivo_ausente").map((f) => comBarra(f.detalhe)));
  if (ausentes.size) dados.attachments = (reg.attachments || []).filter((a) => !ausentes.has(comBarra(a.path)));
  st.enviando = true;
  renderPendenciasTool(view);
  try {
    await api.updateRecord(item.category, item.id, dados, null, validos);
    item.faltas = item.faltas.filter((f) => !PEDE_ARQUIVO.has(f.tipo));
    if (!item.faltas.length) st.todos = st.todos.filter((r) => r !== item);
    st.resolvidos += 1;
    showToast(validos.length === 1 ? "Comprovante anexado" : `${validos.length} comprovantes anexados`, "success");
    view.onChanged?.();
  } catch (e) {
    showToast(`Não foi possível anexar: ${e}`, "error", 6000);
  } finally {
    st.enviando = false;
  }
  if (view.active === TOOL_ID) renderPendenciasTool(view);
}

export function renderPendenciasTool(view) {
  const st = view.state;
  st.tipo ??= "todas";
  st.resolvidos ??= 0;

  if (st.erro) {
    view.shell("Pendências", "", `<div class="hm-vazio"><p>Não foi possível conferir os registros: ${escapeHtml(st.erro)}</p><button type="button" class="btn btn-primary" id="fila-atualizar">Tentar de novo</button></div>`);
    view.el.querySelector("#fila-atualizar").addEventListener("click", () => {
      st.erro = null;
      renderPendenciasTool(view);
    });
    return;
  }
  if (!st.report) {
    view.shell("Pendências", "", `<div class="fila-card fila-esqueleto" aria-label="Conferindo registros e arquivos"></div>`);
    carregar(view, st);
    return;
  }

  let fila = filaDe(st);
  // aberto pela Home em um registro que só aparece em outro filtro
  if (st.atual && !fila.some((r) => chaveDe(r) === st.atual)) {
    const alvo = st.todos.find((r) => chaveDe(r) === st.atual);
    if (alvo) {
      st.tipo = alvo.faltas[0].tipo;
      fila = filaDe(st);
    }
  }
  let i = fila.findIndex((r) => chaveDe(r) === st.atual);
  if (i < 0) i = Math.min(st.indice || 0, Math.max(0, fila.length - 1));
  st.indice = i;
  const item = fila[i];
  st.atual = item ? chaveDe(item) : null;

  const contagem = (t) => st.todos.filter((r) => r.faltas.some((f) => f.tipo === t)).length;
  const filtros = [["todas", "Todas", st.todos.filter((r) => r.faltas.some((f) => f.tipo !== "so_link")).length], ...Object.entries(TIPOS).map(([t, [rotulo]]) => [t, rotulo, contagem(t)])]
    .filter(([t, , n]) => n || t === "todas" || t === st.tipo)
    .map(([t, rotulo, n]) => `<button type="button" class="fpill ${st.tipo === t ? "on" : ""}" aria-pressed="${st.tipo === t}" data-tipo="${t}">${rotulo} <b>${n}</b></button>`)
    .join("");

  let corpo;
  if (!item) {
    corpo = `<div class="hm-vazio">
      <h2>${st.resolvidos ? "Fila zerada" : "Nenhuma pendência"}</h2>
      <p>${st.tipo === "todas" ? "Seus registros têm comprovante e os dados essenciais." : "Nada neste filtro."}</p>
      ${st.tipo === "todas" ? "" : `<button type="button" class="btn btn-secondary" data-tipo="todas">Ver todas as pendências</button>`}
    </div>`;
  } else {
    const reg = st.registros.get(st.atual) || {};
    const arquivo = item.faltas.find((f) => PEDE_ARQUIVO.has(f.tipo));
    const outras = item.faltas.filter((f) => !PEDE_ARQUIVO.has(f.tipo));
    const link = linkComprovante(reg);
    const ondeMeta = [nomeCat(item.category), item.tipo, item.ano].filter(Boolean).join(", ");
    corpo = `
      <article class="fila-card">
        <header>
          <p class="fila-meta">${escapeHtml(ondeMeta)}</p>
          <span class="fila-pos">${i + 1} de ${fila.length}</span>
          <h3>${escapeHtml(item.titulo)}</h3>
          ${item.resumo ? `<p class="fila-resumo" title="${escapeHtml(item.resumo)}">${escapeHtml(item.resumo)}</p>` : ""}
        </header>
        ${arquivo ? `<button type="button" class="fila-solte" id="fila-solte" ${st.enviando ? "disabled" : ""}>
            ${icone("upload", 24)}
            <b>${st.enviando ? "Anexando…" : "Solte o PDF aqui"}</b>
            <span>${st.enviando ? "" : "ou clique para escolher"}</span>
          </button>
          ${arquivo.tipo === "arquivo_ausente" ? `<p class="fila-aviso">${TIPOS.arquivo_ausente[1]}: <code>${escapeHtml(arquivo.detalhe || "")}</code></p>` : ""}` : ""}
        ${outras.length ? `<p class="fila-falta">${outras.map((f) => TIPOS[f.tipo]?.[1] || f.tipo).join(". ")}.</p>` : ""}
        <footer>
          ${link ? `<button type="button" class="btn btn-secondary" id="fila-link">Abrir link</button>` : ""}
          <button type="button" class="btn ${arquivo ? "btn-secondary" : "btn-primary"}" id="fila-editar">Editar registro</button>
          <span class="fila-nav">
            <button type="button" class="btn btn-secondary btn-icone" id="fila-antes" ${i === 0 ? "disabled" : ""} title="Anterior (←)" aria-label="Anterior">${icone("left")}</button>
            <button type="button" class="btn btn-secondary" id="fila-pular" ${i >= fila.length - 1 ? "disabled" : ""} title="Próximo (→)">Pular</button>
          </span>
        </footer>
      </article>
      ${fila.length > 1 ? `<section class="hm-panel">
        <header><h2>Na fila</h2>${TIPOS[st.tipo]?.[2] ? `<button type="button" class="hm-link" id="fila-lote">${TIPOS[st.tipo][3]}</button>` : ""}</header>
        <ul class="hm-lista fila-lista">${fila.slice(0, st.mostrar || 8).map((r) => `<li><button type="button" class="hm-linha ${r === item ? "atual" : ""}" ${r === item ? 'aria-current="true"' : ""} data-ir-para="${escapeHtml(chaveDe(r))}">
          <span class="hm-ano">${r.ano ?? ""}</span><span class="hm-dois"><span class="hm-corta">${escapeHtml(r.titulo)}</span>${r.resumo ? `<span class="fila-resumo hm-corta">${escapeHtml(r.resumo)}</span>` : ""}</span><small>${r.faltas.map((f) => TIPOS[f.tipo]?.[0] || f.tipo).join(", ")}</small></button></li>`).join("")}</ul>
        ${fila.length > (st.mostrar || 8) ? `<button type="button" class="hm-link hm-mais" id="fila-mais">Mostrar mais</button>` : ""}
      </section>` : ""}`;
  }

  view.shell("Pendências", "", `<div class="fpills">${filtros}</div>${corpo}`);

  const el = view.el;
  const ir = (n) => {
    const r = fila[n];
    if (!r) return;
    st.atual = chaveDe(r);
    renderPendenciasTool(view);
  };
  const on = (id, fn) => el.querySelector(id)?.addEventListener("click", fn);
  el.querySelectorAll("[data-tipo]").forEach((b) =>
    b.addEventListener("click", () => {
      st.tipo = b.dataset.tipo;
      st.atual = null;
      st.indice = 0;
      st.mostrar = 8;
      renderPendenciasTool(view);
    })
  );
  el.querySelectorAll("[data-ir-para]").forEach((b) =>
    b.addEventListener("click", () => {
      st.atual = b.dataset.irPara;
      renderPendenciasTool(view);
      el.scrollTo?.({ top: 0 });
    })
  );
  on("#fila-antes", () => ir(i - 1));
  on("#fila-pular", () => ir(i + 1));
  on("#fila-mais", () => {
    st.mostrar = (st.mostrar || 8) + 20;
    renderPendenciasTool(view);
  });
  on("#fila-editar", () => {
    st.report = null; // ao voltar, a lista é refeita
    view.openRecord?.(item.category, item.id);
  });
  on("#fila-link", () => api.openUrl(linkComprovante(st.registros.get(st.atual))).catch((e) => showToast(`Não foi possível abrir o link: ${e}`, "error")));
  on("#fila-lote", () => {
    st.report = null;
    view.open(TIPOS[st.tipo][2] === "linker" ? "duplicatas" : TIPOS[st.tipo][2]);
  });
  on("#fila-solte", async () => {
    const caminho = await api.selectPdfFile();
    if (caminho) anexar(view, st, item, [].concat(caminho));
  });

  // arquivos soltos em qualquer ponto da tela vão para o registro aberto (ver bindFileDrop em app.js)
  const solte = el.querySelector("#fila-solte");
  window._filaDrop = {
    isOpen: () => Boolean(solte?.isConnected && solte.offsetParent && document.getElementById("record-modal-overlay").style.display !== "flex"),
    accepts: () => !st.enviando,
    setDragOver: (v) => solte.classList.toggle("sobre", v),
    handleDroppedFiles: (caminhos) => !st.enviando && anexar(view, st, item, caminhos),
  };
  if (!st.teclado) {
    st.teclado = true;
    document.addEventListener("keydown", (e) => {
      if (view.active !== TOOL_ID || !el.offsetParent || e.target.closest?.("input,select,textarea,dialog,[role=tablist]")) return;
      if (document.querySelector('.modal-overlay[style*="flex"], .preview-drawer.open')) return;
      if (e.key === "ArrowRight") el.querySelector("#fila-pular:not(:disabled)")?.click();
      if (e.key === "ArrowLeft") el.querySelector("#fila-antes:not(:disabled)")?.click();
    });
  }
}
