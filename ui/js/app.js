// Main Application Controller: Lattes Desktop Manager

import { api } from "./api.js";
import {
  CATEGORY_SCHEMAS,
  DEFAULT_DADOS_GERAIS_MAPPINGS,
  DEFAULT_ATUACAO_MAPPINGS,
  getCategoryMappings,
  showToast,
  escapeHtml,
  DEFAULT_QUALIS,
  registerCustomCategory,
  unregisterCustomCategories,
  applyCategoryOrder,
  readSavedCategoryOrder,
  writeSavedCategoryOrder,
  readSavedCategoryOverrides,
  writeSavedCategoryOverrides,
  applyCategoryOverrides,
  DEFAULT_CATEGORY_ORDER,
} from "./utils.js";
import { HomeView } from "./components/home.js";
import { TableView } from "./components/table.js";
import { FilterBar, matchesSearch } from "./components/filterBar.js";
import { PALETTE } from "./paleta.js";
import { REPORT_THEMES, getTheme } from "./pdf/themes.js";
import { applyTheme, easyClose } from "./theme.js";
import { icone, iconeCategoria, preencherIcones } from "./icons.js";

/**
 * Componente que só é baixado no primeiro uso. As chamadas de método esperam o carregamento;
 * `obter()` devolve a instância e `instancia` é null enquanto ela não existir.
 */
function sobDemanda(criar) {
  let espera = null;
  let instancia = null;
  const obter = () =>
    (espera ||= criar().then((c) => (instancia = c)).catch((e) => {
      espera = null; // permite tentar de novo depois de uma queda de conexão
      showToast(`Não foi possível carregar esta tela: ${e?.message || e}`, "error", 5000);
      throw e;
    }));
  return new Proxy({}, {
    get(_, nome) {
      if (nome === "obter") return obter;
      if (nome === "instancia") return instancia;
      if (nome === "then") return undefined;
      return (...args) => obter().then((c) => c[nome](...args));
    },
  });
}

const GROUP_BY_CATEGORY = {
  dadosgerais: "Dados gerais",
  formacao: "Formação",
  atuacao: "Atuação",
  encargos: "Encargos",
  disciplinas: "Disciplinas",
  projetos: "Projetos",
  producoes: "Produções",
  patentes: "Patentes",
  eventos: "Eventos",
  orientacoes: "Orientações",
  bancas: "Bancas",
};

class App {
  constructor() {
    this.currentCategory = "producoes";
    this.isSubpastasView = false;
    this.view = "home"; // home | records | subpastas | graficos | configuracoes | ferramentas
    this.qualis = DEFAULT_QUALIS.slice();
    this.records = [];
    this.mappings = [];
    this.stats = null;

    this.crossHintTimer = null;
    this.crossHintReqId = 0;

    // DOM Elements
    this.viewTitle = document.getElementById("view-title");
    this.allRecords = [];
    this.filterBar = new FilterBar({
      container: document.getElementById("filter-bar"),
      onChange: () => this.renderTable(),
      onSearchChange: (q) => this.scheduleCrossCategoryHints(q),
      onSelectCategory: (cat) => this.switchCategoryFromHint(cat),
    });
    this.segComp = document.getElementById("seg-comprovante");
    this.btnNewRecord = document.getElementById("btn-new-record");
    this.btnRefresh = document.getElementById("btn-refresh");
    this.btnEmptyNewRecord = document.getElementById("btn-empty-new-record");
    this.tableContainer = document.getElementById("table-container");
    this.subfoldersContainer = document.getElementById("subfolders-container");

    // Delete Modal Elements
    this.deleteModalOverlay = document.getElementById("delete-modal-overlay");
    this.deleteModalMessage = document.getElementById("delete-modal-message");
    this.deleteFileOption = document.getElementById("delete-file-option");
    this.deleteFileOptionLabel = this.deleteFileOption?.querySelector("span") || null;
    this.chkDeletePhysicalFile = document.getElementById("chk-delete-physical-file");
    this.btnCloseDeleteModal = document.getElementById("btn-close-delete-modal");
    this.btnCancelDelete = document.getElementById("btn-cancel-delete");
    this.btnConfirmDelete = document.getElementById("btn-confirm-delete");
    this.pendingDeleteRecord = null;
    this.pendingDeleteRecords = null;
    this._batchEditModal = null;
    this._batchEditTargetRecords = [];

    // Components
    this.previewer = sobDemanda(async () => new (await import("./components/previewer.js")).Previewer());
    window._previewer = this.previewer;
    window._app = this;
    window.app = this;

    this.tableView = new TableView({
      onEdit: (rec) => this.recordModal.openEdit(this.currentCategory, rec, this.mappings),
      onDuplicate: (rec) => this.recordModal.openDuplicate(this.currentCategory, rec, this.mappings),
      onDelete: (rec) => this.openDeleteConfirm(rec),
      onPreview: (rec) => this.previewer.open(rec, this.tableView.records),
      onReveal: async (rec) => {
        try {
          await api.revealInExplorer(rec.path);
          showToast("Abrindo a pasta do arquivo...", "info", 2000);
        } catch (err) {
          showToast(`Erro ao localizar arquivo: ${err}`, "error");
        }
      },
      onFetchPdf: (rec) => this.fetchPdfFor(rec),
      onOpenDoi: (rec) => {
        const d = (rec.identifier && /^10\./.test(String(rec.identifier).trim()))
          ? rec.identifier
          : (rec.doi || rec.url || rec.identifier);
        if (d) api.openDoi(d).catch((e) => showToast(`Erro ao abrir DOI: ${e}`, "error"));
      },
      onAttach: async (rec) => {
        const path = await api.selectPdfFile();
        if (path) this.attachDroppedFilesToRecord(rec, [].concat(path));
      },
      onLinkProof: (recs) => this.openProofPickerFor(recs),
      onBulkLinkProof: (recs) => this.openProofPickerFor(recs),
      onBulkDuplicate: (recs) => this.bulkDuplicateRecords(recs),
      onBulkEdit: (recs) => this.openBatchEditModal(recs),
      onBulkDelete: (recs) => this.openBatchDeleteConfirm(recs),
      onBulkUnlink: (recs) => this.bulkUnlinkProofs(recs),
      onBulkFetchPdfs: (recs) => this.batchFetchPdfs(recs),
      onBulkAutores: (recs) => this.extrairAutoresEmLote(recs),
      onFileDropOnRow: (rec, filePath) => this.attachDroppedFileToRecord(rec, filePath),
    });

    this.recordModal = sobDemanda(async () => {
      const { RecordModal } = await import("./components/modal.js");
      return new RecordModal({
        previewer: await this.previewer.obter(),
        onSaved: () => {
          this.loadRecords();
          this.loadStats();
        },
      });
    });

    this.subfoldersView = sobDemanda(async () => {
      const { SubfoldersView } = await import("./components/subfolders.js");
      return new SubfoldersView({
        onMappingAdded: () => {
          this.loadMappings();
          this.loadStats();
        },
        onAuditFolders: () => {
          this.showTools();
          this.toolsView.open("folders_audit");
        },
      });
    });

    this.chartsContainer = document.getElementById("charts-container");
    this.settingsContainer = document.getElementById("settings-container");
    this.chartsView = sobDemanda(async () => {
      const { ChartsView } = await import("./components/charts.js");
      return new ChartsView({ container: this.chartsContainer });
    });
    this.settingsView = sobDemanda(async () => {
      const { SettingsView } = await import("./components/settings.js");
      return new SettingsView({
        container: this.settingsContainer,
        onTheme: (t) => applyTheme(t),
        onTour: async () => {
          await this.showHome();
          this.tour.start(0);
        },
        onBackup: () => {
          this.showTools();
          this.toolsView.open("backup");
        },
        onCategories: async () => {
          await this.loadCustomCategories();
          await Promise.all([this.loadMappings(), this.loadStats()]);
          this.settingsView.setData(this.mappings, this.qualis, this.stats);
        },
        onChanged: async () => {
          await Promise.all([this.loadMappings(), this.loadQualis(), this.loadStats()]);
          this.settingsView.setData(this.mappings, this.qualis, this.stats);
          this.settingsView.render();
        },
      });
    });
    this.xmlImport = sobDemanda(async () => {
      const { XmlImportModal } = await import("./components/xmlImport.js");
      return new XmlImportModal({
        onImported: async () => {
          const unState = this.toolsView.instancia?.getState("scholar_unmatched");
          if (unState) {
            unState.data = null;
            unState.ignoredIds?.clear();
            unState.selectedScholarIds?.clear();
          }
          if (this.profilePanel.instancia) this.profilePanel.instancia.p = null;
          await Promise.all([this.loadStats(), this.loadMappings()]);
          if (this.view === "home") this.homeView.show();
          else if (this.view === "graficos") this.chartsView.show();
          else if (this.view === "records") this.switchCategory("producoes");
        },
      });
    });

    window.addEventListener("profile-updated", async () => {
      if (this.profilePanel.instancia) {
        this.profilePanel.instancia.p = null;
        if (this.currentCategory === "dadosgerais") {
          await this.profilePanel.show();
        }
      }
      if (this.view === "home") {
        this.homeView?.show();
      }
    });

    this.linker = sobDemanda(async () => {
      const { LinkerModal } = await import("./components/linker.js");
      return new LinkerModal({
        previewer: await this.previewer.obter(),
        onChanged: async () => {
          await Promise.all([this.loadStats(), this.loadMappings()]);
          if (this.view === "home") this.homeView.show();
          else if (this.view === "records") await this.loadRecords();
        },
      });
    });
    this.reportBuilder = sobDemanda(async () => {
      const { ReportBuilder } = await import("./components/reportBuilder.js");
      return new ReportBuilder({
        previewer: await this.previewer.obter(),
        onLink: () => this.linker.open(),
        onEditProfile: async () => {
          const perfil = await this.profilePanel.obter();
          perfil.mode = "both";
          perfil.collapsed = false;
          await this.switchCategory("dadosgerais");
        },
      });
    });
    this.profilePanel = sobDemanda(async () => {
      const { ProfilePanel } = await import("./components/profile.js");
      return new ProfilePanel({
        container: document.getElementById("profile-panel"),
        onSaved: () => {
          if (this.view === "home") this.homeView.show();
        },
        onNewRecord: () => this.recordModal.openCreate("dadosgerais", this.mappings),
        onModeChange: (mode) => this.syncProfileMode(mode),
      });
    });
    this.homeContainer = document.getElementById("home-container");
    this.toolsContainer = document.getElementById("tools-container");
    this.tour = sobDemanda(async () => {
      const { AppTour } = await import("./components/tour.js");
      return new AppTour();
    });
    this.homeView = new HomeView({
      container: this.homeContainer,
      onTitle: (title) => {
        this.homeTitle = title;
        if (this.view === "home") this.viewTitle.textContent = title;
      },
      onTab: (aba) => this.marcarRota(aba === "overview" ? "home" : `home/${aba}`),
      onNavigateCategory: (cat) => this.switchCategory(cat),
      onOpenXmlImport: () => this.xmlImport.open(),
      onOpenNewFromDoi: async () => {
        if (this.view !== "records" || this.currentCategory !== "producoes") await this.switchCategory("producoes");
        this.recordModal.openCreateDoi("producoes", this.mappings);
      },
      onOpenNewFromPdf: async () => {
        const path = await api.selectPdfFile();
        if (path) this.newFromFile(path);
      },
      onOpenBatchImport: () => this.batchImport.open(),
      onOpenReport: () => this.reportBuilder.open(),
      onOpenLinker: () => this.linker.open(),
      onOpenCharts: () => this.showCharts(),
      onOpenBackup: () => {
        this.showTools();
        this.toolsView.open("backup");
      },
      onOpenTool: (toolKey) => {
        this.showTools();
        if (toolKey) this.toolsView.open(toolKey);
      },
      onOpenTools: () => this.showTools(),
      onOpenPendencias: (chave) => this.abrirPendencias(chave),
      onOpenSubfolders: () => this.switchToSubpastasView(),
      onOpenSettings: () => this.showSettings(),
      onOpenAbout: () => this.showAbout(),
      onCreateInCategory: async (cat) => {
        await this.switchCategory(cat);
        this.recordModal.openCreate(cat, this.mappings);
      },
      onPreviewRecord: (rec) => this.previewer.open(rec),
      onOpenRecentRecord: (rec) => this.openRecordForEdit(rec?.category || "producoes", rec?.id, rec),
    });
    this.toolsView = sobDemanda(async () => {
      const { ToolsView } = await import("./components/tools.js");
      return new ToolsView({
        container: this.toolsContainer,
        openLinker: () => this.linker.open(),
        onRota: (k) => {
          if (this.view === "ferramentas") this.marcarRota(k ? `ferramentas/${k}` : "ferramentas");
        },
        onCreateWithData: (cat, data, cb) => this.openCreateRecordWithData(cat, data, cb),
        openRecord: (cat, id) => this.openRecordForEdit(cat, id),
        openReport: (pkg) => this.reportBuilder.open(pkg),
        previewer: await this.previewer.obter(),
        onChanged: async () => {
          await Promise.all([this.loadStats(), this.loadMappings()]);
          if (this.view === "home") this.homeView.show();
        },
      });
    });
    this.docAnalyzer = sobDemanda(async () => {
      const { DocAnalyzer } = await import("./components/docAnalyzer.js");
      return new DocAnalyzer({
        getMappings: () => this.mappings,
        onCreate: async (cat, tipo, campos, path) => {
          if (this.view !== "records" || cat !== this.currentCategory) await this.switchCategory(cat);
          // produções continuam com a leitura de DOI/Crossref; as demais já vêm classificadas
          await this.recordModal.openCreateWithFile(cat, path, this.mappings, cat === "producoes");
          const f = await this.recordModal.prefill(tipo, campos);
          if (f.length > 1) showToast(`Preenchido do documento: ${f.join(", ")}. Revise antes de salvar.`, "info", 4500);
        },
        onAttached: async (cat) => {
          await this.loadStats();
          if (this.view === "records") {
            if (cat !== this.currentCategory) await this.switchCategory(cat);
            else await this.loadRecords();
          }
        },
      });
    });

    this.batchImport = sobDemanda(async () => {
      const { BatchImport } = await import("./components/batchImport.js");
      return new BatchImport({
        getMappings: () => this.mappings,
        previewer: await this.previewer.obter(),
        onDone: async (cats) => {
          await this.loadStats();
          if (this.view === "home") {
            this.homeView.show();
          } else if (this.view === "records") {
            if (cats.length === 1 && cats[0] !== this.currentCategory) await this.switchCategory(cats[0]);
            else await this.loadRecords();
          }
        },
      });
    });

    this.bindEvents();
  }

  formularioAberto() {
    return document.getElementById("record-modal-overlay").style.display === "flex";
  }

  /**
   * Novo registro a partir de um arquivo. PDFs vão para Produções (com extração de metadados)
   * a menos que você já esteja em outra categoria de registros.
   */
  async newFromFile(path) {
    // modal já aberto: só troca o anexo
    if (this.formularioAberto()) {
      this.recordModal.setSourceFile(path);
      return;
    }
    // classificação automática: propõe a atividade, extrai campos e procura o registro
    this.docAnalyzer.open(path);
  }

  /**
   * na linha de uma produção sem comprovante: DOI (ou busca pelo título) → PDF de acesso aberto
   * → anexa direto ao registro. Se o PDF não puder ser baixado, abre o registro com as opções.
   */
  async fetchPdfFor(rec) {
    const tv = this.tableView;
    if (tv.busy.has(rec.id)) return;
    const rerender = () => tv.render(this.currentCategory, this.records, this.allRecords.length);
    tv.busy.add(rec.id);
    rerender();
    try {
      let doi = /^10\.\d{4,9}\//.test(String(rec.identifier || "").trim()) ? rec.identifier.trim() : null;
      if (!doi) {
        if (String(rec.titulo || "").trim().length < 15) throw "registro sem DOI e com título curto demais para buscar";
        doi = await api.findDoiByTitle(rec.titulo);
        if (!doi) throw "nenhum DOI com esse título na Crossref. Abra o registro e cole o DOI";
      }
      const res = await api.resolveDoi(doi, true);
      if (res.pdf_path) {
        const data = { identifier: doi };
        if (!rec.folder) {
          const m = this.mappings.find((x) => x.category_group === "Produções" && x.description === rec.tipo);
          if (m) data.folder = m.folder;
        }
        await api.updateRecord("producoes", rec.id, data, res.pdf_path);
        const ver = { publicada: "versão publicada", aceita: "versão aceita", preprint: "preprint" }[res.pdf_versao] || "PDF";
        showToast(`PDF anexado (${ver}): ${String(rec.titulo || "").slice(0, 50)}`, "success", 4500);
        tv.busy.delete(rec.id);
        await this.loadRecords();
      } else {
        tv.busy.delete(rec.id);
        rerender();
        // abre o registro mostrando os links para baixar pelo navegador
        this.recordModal.openEdit("producoes", rec, this.mappings);
        this.recordModal.showDoiResult(res);
      }
    } catch (err) {
      tv.busy.delete(rec.id);
      rerender();
      showToast(`Não foi possível buscar o PDF: ${err}`, "error", 5000);
    }
  }

  askPreviewMode(groupName, count, filtered, designInicial) {
    return new Promise((resolve) => {
      let compress = false;
      let design = getTheme(designInicial).id;

      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      overlay.style.display = "flex";
      overlay.innerHTML = `
        <div class="modal-dialog modal-dialog-sm">
          <header class="modal-header">
            <h3 class="modal-title">Comprovantes de ${escapeHtml(groupName)}</h3>
            <button type="button" class="btn-close-modal" data-cancel aria-label="Fechar">&times;</button>
          </header>
          <div class="modal-body">
            <p class="hm-nota">${count === 1 ? "1 comprovante" : `${count} comprovantes`}${filtered ? ", conforme os filtros" : ""}.</p>
            <div class="form-group">
              <span class="form-label">Qualidade</span>
              <div class="seg">
                <button type="button" data-qual="high" class="on">Original</button>
                <button type="button" data-qual="compact">Compactada</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="previa-layout">Layout</label>
              <select data-design id="previa-layout" class="form-select">${REPORT_THEMES.map((t) => `<option value="${t.id}" ${t.id === design ? "selected" : ""}>${t.name}</option>`).join("")}</select>
            </div>
          </div>
          <footer class="modal-footer">
            <button type="button" class="btn btn-secondary" data-mode="first">Só a primeira página</button>
            <button type="button" class="btn btn-primary" data-mode="full">Arquivos inteiros</button>
          </footer>
        </div>`;
      document.getElementById("app")?.appendChild(overlay);

      overlay.querySelector("[data-design]")?.addEventListener("change", (e) => { design = e.target.value; });
      overlay.querySelectorAll("[data-qual]").forEach((btn) => {
        btn.addEventListener("click", () => {
          compress = btn.dataset.qual === "compact";
          overlay.querySelectorAll("[data-qual]").forEach((b) => b.classList.toggle("on", b === btn));
        });
      });

      const finish = (firstPageOnly) => {
        overlay.remove();
        resolve(firstPageOnly === null ? null : { firstPageOnly, compress, design });
      };
      overlay.querySelector('[data-mode="first"]')?.addEventListener("click", () => finish(true));
      overlay.querySelector('[data-mode="full"]')?.addEventListener("click", () => finish(false));
      overlay.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => finish(null)));
      overlay.addEventListener("click", (e) => { if (e.target === overlay) finish(null); });
    });
  }

  /**
   * Preview comprovantes: monta em memória um PDF com os comprovantes dos registros
   * exibidos na categoria atual (respeita busca e filtros) e abre no visualizador interno.
   */
  async previewCategoryProofs(forceOpts = null) {
    if (this._buildingPreview) {
      showToast("Já há uma pré-visualização sendo montada. Aguarde terminar.", "info");
      return;
    }

    const cat = this.currentCategory;
    const schema = CATEGORY_SCHEMAS[cat];
    const recs = (this.tableView.records || []).filter((r) => r.path && String(r.path).trim());
    if (!schema || !recs.length) {
      showToast("Nenhum registro exibido possui comprovante para pré-visualizar", "info");
      return;
    }
    const filtered = recs.length < this.allRecords.filter((r) => r.path && String(r.path).trim()).length;

    let firstPageOnly = false;
    let compress = false;
    // layout (design do PDF): o último escolhido fica guardado
    let design = getTheme(await api.getSetting("preview_design").catch(() => null)).id;
    if (forceOpts !== null && typeof forceOpts === "object") {
      firstPageOnly = Boolean(forceOpts.firstPageOnly);
      compress = Boolean(forceOpts.compress);
      if (forceOpts.design) design = getTheme(forceOpts.design).id;
    } else if (forceOpts !== null) {
      firstPageOnly = Boolean(forceOpts);
      compress = false;
    } else {
      const chosen = await this.askPreviewMode(schema.group, recs.length, filtered, design);
      if (chosen === null) return;
      firstPageOnly = chosen.firstPageOnly;
      compress = chosen.compress;
      design = chosen.design;
    }
    api.setSetting("preview_design", design).catch(() => { });

    const title = `Comprovantes de ${schema.group}`;
    const plural = (n) => (n === 1 ? "1 comprovante" : `${n} comprovantes`);
    const sub = `${plural(recs.length)}${filtered ? ", conforme os filtros" : ""}`;
    const previewer = await this.previewer.obter();
    const token = previewer.openPending(title, sub);
    this._buildingPreview = true;
    try {
      const { buildCategoryPreview } = await import("./components/reportBuilder.js");
      const res = await buildCategoryPreview(cat, recs, {
        firstPageOnly,
        compress,
        design,
        onProgress: ({ done, total, label }) =>
          previewer.setProgress(token, `${done} de ${total}: ${label}`, (done / total) * 100),
      });
      if (!previewer.isActive(token)) return; // fechado ou trocado durante a montagem
      if (!res) {
        previewer.close();
        return;
      }
      const slug = (s) =>
        String(s || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^A-Za-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
      let authorName = this.profilePanel.instancia?.p?.values?.nome || "";
      if (!authorName) {
        try {
          const prof = await api.getSetting("profile");
          authorName = prof?.values?.nome || "";
        } catch { }
      }
      const catSlug = slug(schema.group || cat).toLowerCase() || "comprovantes";
      const authorSlug = slug(authorName) || "lattes";
      const previewFilename = `preview_${catSlug}_${authorSlug}.pdf`;
      let absPath = null;
      try {
        absPath = await api.writePreviewTemp(previewFilename, res.bytes);
      } catch { }

      const mb = (res.bytes.length / 1048576).toFixed(1).replace(".", ",");
      const extra = res.failed.length ? `, ${res.failed.length} de fora` : "";
      previewer.openPdfBytes(
        res.bytes,
        previewFilename,
        `${plural(res.attached)}${extra}, ${res.pages} páginas, ${mb} MB`,
        {
          absPath,
          firstPageOnly,
          compress,
          design,
          onToggle: (next) => this.previewCategoryProofs(next),
        }
      );
      if (res.failed.length) {
        showToast(`${res.failed.length} comprovante(s) não puderam ser incorporados: ${res.failed.slice(0, 3).join("; ")}${res.failed.length > 3 ? "…" : ""}`, "error", 7000);
      }
    } catch (err) {
      console.error(err);
      if (previewer.isActive(token)) previewer.close();
      showToast(`Falha ao montar a pré-visualização: ${err?.message || err}`, "error", 7000);
    } finally {
      this._buildingPreview = false;
    }
  }

  /** Vincula um ou múltiplos arquivos arrastados diretamente sobre a linha de um registro. */
  async attachDroppedFilesToRecord(rec, files) {
    const list = Array.isArray(files) ? files : [files].filter(Boolean);
    if (!rec || !list.length) return;
    const cat = this.currentCategory;
    const data = {};
    const idStr = String(rec.identifier || "").trim();
    if (/^10\.\d{4,9}\//.test(idStr)) {
      data.identifier = idStr;
    }
    if (!rec.folder) {
      const groupName = CATEGORY_SCHEMAS[cat]?.dbGroup || GROUP_BY_CATEGORY[cat] || CATEGORY_SCHEMAS[cat]?.name;
      const m = this.mappings.find(
        (x) => (!groupName || x.category_group === groupName) && x.description === rec.tipo
      );
      if (m) data.folder = m.folder;
    }

    const rawDesc = rec.titulo || rec.descricao || rec.disciplina || `Registro #${rec.id}`;
    const shortDesc = String(rawDesc).length > 52 ? `${String(rawDesc).slice(0, 49)}...` : String(rawDesc);

    try {
      await api.updateRecord(cat, rec.id, data, null, list);
      const count = list.length;
      showToast(
        `${count} comprovante${count > 1 ? "s vinculados" : " vinculado"} a "${shortDesc}"`,
        "success",
        3500
      );
      await Promise.all([this.loadRecords(), this.loadStats()]);
    } catch (err) {
      console.error("Erro ao vincular comprovante(s):", err);
      showToast(`Erro ao vincular comprovante(s): ${err}`, "error");
    }
  }

  /** Compatibilidade: anexa um arquivo ao registro */
  attachDroppedFileToRecord(rec, filePath) {
    return this.attachDroppedFilesToRecord(rec, [filePath]);
  }

  /** Arrastar arquivos do Explorer para a janela (eventos nativos do Tauri). */
  async bindFileDrop() {
    const ev = window.__TAURI__?.event;
    if (!ev?.listen) return;
    const overlay = document.getElementById("drop-overlay");
    const ok = (paths) => (paths || []).filter((p) => /\.(pdf|png|jpe?g)$/i.test(p));
    let draggingValidFiles = false;
    // telas com área de soltar própria: banca (.zip dos candidatos) e fila de pendências
    const zipDrop = () => [window._activeZipDrop, window._filaDrop].find((d) => d?.isOpen?.()) || null;

    const findHoveredRowId = (pos) => {
      if (!pos || this.view !== "records" || this.formularioAberto()) return null;
      const dpr = window.devicePixelRatio || 1;
      const attempts = dpr !== 1 ? [[pos.x / dpr, pos.y / dpr], [pos.x, pos.y]] : [[pos.x, pos.y]];
      for (const [cx, cy] of attempts) {
        if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
        const els = document.elementsFromPoint(cx, cy) || [];
        for (const el of els) {
          const tr = el?.closest?.("tr[data-id]");
          if (tr && this.tableView.tbody?.contains(tr)) return tr.dataset.id;
        }
      }
      return null;
    };

    try {
      await ev.listen("tauri://drag-enter", (e) => {
        const zd = zipDrop();
        if (zd) {
          overlay.classList.remove("on");
          zd.setDragOver(zd.accepts(e.payload?.paths));
          return;
        }
        const valid = ok(e.payload?.paths);
        draggingValidFiles = valid.length > 0;
        if (window._activeProofPicker?.isOpen?.()) {
          window._activeProofPicker.setDragOver(draggingValidFiles);
          return;
        }
        if (this.formularioAberto()) {
          document.getElementById("file-dropzone")?.classList.toggle("drag-over", draggingValidFiles);
          overlay.classList.remove("on");
          return;
        }
        const rowId = findHoveredRowId(e.payload?.position);
        this.tableView.setDropTarget(rowId);
        overlay.classList.toggle("on", draggingValidFiles && !rowId);
      });

      await ev.listen("tauri://drag-over", (e) => {
        if (zipDrop()) return;
        if (!draggingValidFiles) return;
        if (window._activeProofPicker?.isOpen?.()) {
          window._activeProofPicker.setDragOver(true);
          return;
        }
        if (this.formularioAberto()) {
          document.getElementById("file-dropzone")?.classList.add("drag-over");
          overlay.classList.remove("on");
          return;
        }
        const rowId = findHoveredRowId(e.payload?.position);
        this.tableView.setDropTarget(rowId);
        overlay.classList.toggle("on", !rowId);
      });

      await ev.listen("tauri://drag-leave", () => {
        draggingValidFiles = false;
        zipDrop()?.setDragOver(false);
        if (window._activeProofPicker?.isOpen?.()) {
          window._activeProofPicker.setDragOver(false);
          return;
        }
        document.getElementById("file-dropzone")?.classList.remove("drag-over");
        overlay.classList.remove("on");
        this.tableView.setDropTarget(null);
      });

      await ev.listen("tauri://drag-drop", async (e) => {
        document.getElementById("file-dropzone")?.classList.remove("drag-over");
        overlay.classList.remove("on");
        this.tableView.setDropTarget(null);

        const zd = zipDrop();
        if (zd) {
          draggingValidFiles = false;
          zd.setDragOver(false);
          zd.handleDroppedFiles(e.payload?.paths || []);
          return;
        }

        if (window._activeProofPicker?.isOpen?.()) {
          window._activeProofPicker.setDragOver(false);
          draggingValidFiles = false;
          const files = ok(e.payload?.paths);
          if (files.length > 0) {
            await window._activeProofPicker.handleDroppedFiles(files);
          }
          return;
        }

        // Se o modal de registro está aberto: inclui TODOS os arquivos arrastados no formulário
        if (this.formularioAberto()) {
          draggingValidFiles = false;
          const files = ok(e.payload?.paths);
          if (!files.length) return showToast("Arraste um PDF ou imagem", "info", 2500);
          this.recordModal.addSourceFiles(files);
          return;
        }

        const droppedRowId =
          findHoveredRowId(e.payload?.position) ??
          (window._hoveredRecordId != null ? String(window._hoveredRecordId) : null);
        draggingValidFiles = false;

        const files = ok(e.payload?.paths);
        if (!files.length) return showToast("Arraste um PDF ou imagem", "info", 2500);

        // Se soltou sobre uma linha específica da tabela: vincula todos os arquivos àquele registro
        if (droppedRowId != null && this.view === "records") {
          const rec =
            this.tableView.records.find((r) => String(r.id) === String(droppedRowId)) ||
            this.allRecords.find((r) => String(r.id) === String(droppedRowId));
          if (rec) {
            await this.attachDroppedFilesToRecord(rec, files);
            return;
          }
        }

        // Se soltou na área geral: múltiplos arquivos abrem importação em lote; 1 arquivo abre docAnalyzer
        if (files.length > 1) {
          return this.batchImport.open(files);
        }
        this.newFromFile(files[0]);
      });
    } catch (err) {
      console.warn("Arrastar-e-soltar indisponível:", err);
    }
  }

  /** Mostra apenas o container da view pedida e ajusta a topbar. */
  setView(view) {
    this.view = view;
    this.isSubpastasView = view === "subpastas";
    const isRecords = view === "records";
    const telas = {
      home: [this.homeContainer, "flex"],
      records: [this.tableContainer, "flex"],
      subpastas: [this.subfoldersContainer, "flex"],
      graficos: [this.chartsContainer, "block"],
      configuracoes: [this.settingsContainer, "flex"],
      ferramentas: [this.toolsContainer, "block"],
    };
    for (const [id, [el, display]] of Object.entries(telas)) el.style.display = id === view ? display : "none";
    document.body.dataset.view = view;
    this.btnNewRecord.style.display = isRecords || view === "subpastas" ? "" : "none";
    // um botão primário por tela: onde se cadastra, o relatório é secundário
    const report = document.getElementById("btn-report");
    report.classList.toggle("btn-primary", view === "home");
    report.classList.toggle("btn-secondary", view !== "home");
    document.querySelectorAll(".sidebar .nav-item").forEach((el) => {
      const c = el.dataset.category;
      const ativo = isRecords ? c === this.currentCategory : c === view;
      el.classList.toggle("active", ativo);
      el.firstElementChild.toggleAttribute("aria-current", ativo);
    });
    const aba = { home: "home", ferramentas: "ferramentas", records: "curriculo" }[view] || "mais";
    document.querySelectorAll("#barra-inferior button").forEach((b) => {
      b.classList.toggle("active", (b.dataset.ir || b.dataset.folha) === aba);
    });
  }

  /** Guarda a tela no endereço, para voltar pelo navegador e recarregar no mesmo lugar. */
  marcarRota(rota) {
    if (this._abrindoRota || location.hash === `#${rota}`) return;
    const primeira = !location.hash && rota === "home";
    history[primeira ? "replaceState" : "pushState"](null, "", `#${rota}`);
  }

  async abrirRota(hash) {
    const [tela, sub] = decodeURIComponent(String(hash || "").replace(/^#/, "")).split("/");
    this._abrindoRota = true;
    try {
      if (CATEGORY_SCHEMAS[tela]) await this.switchCategory(tela);
      else if (tela === "graficos") this.showCharts();
      else if (tela === "configuracoes") this.showSettings();
      else if (tela === "subpastas") this.switchToSubpastasView();
      else if (tela === "sobre") this.showAbout();
      else if (tela === "ferramentas") {
        if (this.view !== "ferramentas" || !sub) this.showTools();
        if (sub) await this.toolsView.open(sub);
      } else {
        this.homeView.setTab(sub || "overview");
        if (this.view !== "home" || !this.homeView.registros.length) await this.showHome();
      }
    } finally {
      this._abrindoRota = false;
    }
  }

  /** Fila de pendências, começando pelo registro indicado ("categoria:id"). */
  abrirPendencias(chave = null) {
    this.showTools();
    this.toolsView.abrirPendencias(chave);
  }

  async showHome() {
    this.setView("home");
    this.marcarRota(this.homeView.activeTab === "overview" ? "home" : `home/${this.homeView.activeTab}`);
    this.viewTitle.textContent = this.homeTitle || "\u00a0";
    await this.homeView.show();
  }

  async loadQualis() {
    try {
      const saved = await api.getDropdownOptions("qualis");
      if (Array.isArray(saved) && saved.length) this.qualis = saved.includes("") ? saved : ["", ...saved];
    } catch (err) {
      console.error("Falha ao carregar opções de Qualis:", err);
    }
    const f = CATEGORY_SCHEMAS.producoes.fields.find((x) => x.name === "qualis");
    if (f) f.options = this.qualis.slice();
  }

  showCharts() {
    this.setView("graficos");
    this.marcarRota("graficos");
    this.viewTitle.textContent = "Indicadores";
    this.chartsView.show();
  }

  showTools() {
    this.setView("ferramentas");
    this.marcarRota("ferramentas");
    this.viewTitle.textContent = "Ferramentas";
    this.toolsView.show();
  }

  showAbout() {
    this.showSettings();
    this.settingsView.abrirSecao("__sobre");
  }

  /** Categorias criadas pelo usuário: esquema, cor, item no menu lateral e no modal de subpastas. */
  async loadCustomCategories() {
    const [lista, remoteOv, remoteOrder] = await Promise.all([
      api.listCustomCategories().catch((err) => console.warn("Categorias personalizadas indisponíveis:", err)),
      api.getSetting("options.category_overrides").catch(() => null),
      api.getDropdownOptions("category_order").catch(() => null),
    ]);
    const list = lista || [];
    unregisterCustomCategories();
    list.forEach((c, i) => {
      registerCustomCategory(c, i);
      PALETTE[c.key] = CATEGORY_SCHEMAS[c.key].color;
    });
    let savedOverrides = readSavedCategoryOverrides();
    try {
      if (remoteOv !== null && remoteOv !== undefined) {
        const parsed = typeof remoteOv === "string" ? JSON.parse(remoteOv) : remoteOv;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          savedOverrides = writeSavedCategoryOverrides(parsed);
        }
      }
    } catch { }
    applyCategoryOverrides(savedOverrides);

    let savedOrder = readSavedCategoryOrder();
    if (Array.isArray(remoteOrder) && remoteOrder.length) {
      savedOrder = remoteOrder
        .map((k) => (k === "x_atuacao" ? "atuacao" : k))
        .filter((k) => typeof k === "string" && CATEGORY_SCHEMAS[k] && !CATEGORY_SCHEMAS[k]?.legacy);
      for (const def of DEFAULT_CATEGORY_ORDER) {
        if (!savedOrder.includes(def) && CATEGORY_SCHEMAS[def]) savedOrder.push(def);
      }
      writeSavedCategoryOrder(savedOrder);
    }
    const orderedKeys = applyCategoryOrder(savedOrder);

    const ul = document.getElementById("nav-category-list");
    ul.querySelectorAll("[data-custom]").forEach((li) => li.remove());
    for (const c of list) {
      const li = document.createElement("li");
      li.className = "nav-item";
      li.dataset.category = c.key;
      li.dataset.custom = "1";
      li.innerHTML = `<button type="button" class="nav-link"><span class="nav-icon"></span><span class="nav-label"></span><span class="nav-count" id="badge-${escapeHtml(c.key)}"></span></button>`;
      ul.appendChild(li);
    }
    const itemsByCat = new Map([...ul.children].map((li) => [li.dataset.category, li]));
    for (const [key, li] of itemsByCat) {
      const s = CATEGORY_SCHEMAS[key];
      if (!s) continue;
      const ic = li.querySelector(".nav-icon");
      const lb = li.querySelector(".nav-label");
      if (ic) ic.innerHTML = iconeCategoria(s.icon);
      if (lb) lb.textContent = s.group || s.name || key;
    }
    for (const key of orderedKeys) {
      const li = itemsByCat.get(key);
      if (li) ul.appendChild(li);
    }
    for (const [key, li] of itemsByCat) {
      if (!CATEGORY_SCHEMAS[key] || CATEGORY_SCHEMAS[key].legacy) li.remove();
      else if (!orderedKeys.includes(key)) ul.appendChild(li); // sem posição escolhida: no fim
    }
    const sel = document.getElementById("subfolder-group-select");
    if (sel) {
      sel.querySelectorAll("[data-custom]").forEach((o) => o.remove());
      for (const s of Object.values(CATEGORY_SCHEMAS)) {
        if (s.custom) continue;
        const dbG = (s.dbGroup || s.group || "").toLowerCase();
        const opt = [...sel.options].find((o) => !o.dataset.custom && o.value.toLowerCase() === dbG);
        if (opt) opt.textContent = s.group || s.name || opt.value;
      }
      for (const c of list) sel.insertAdjacentHTML("beforeend", `<option data-custom="1" value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`);
    }
    if (this.view === "records" && CATEGORY_SCHEMAS[this.currentCategory] == null) await this.switchCategory("producoes");
    else if (this.view === "records" && CATEGORY_SCHEMAS[this.currentCategory]) {
      const cur = CATEGORY_SCHEMAS[this.currentCategory];
      this.viewTitle.textContent = cur.name;
    }
    this.setView(this.view);
    if (this.stats) this.updateSidebarStats(this.stats);
  }

  showSettings() {
    this.setView("configuracoes");
    this.marcarRota("configuracoes");
    this.viewTitle.textContent = "Configurações";
    this.settingsView.setData(this.mappings, this.qualis, this.stats);
    this.settingsView.render();
  }

  async init() {
    preencherIcones();
    const regua = document.createElement("div");
    regua.style.cssText = "position:absolute;visibility:hidden;width:80px;overflow-y:scroll";
    document.body.append(regua);
    document.documentElement.style.setProperty("--sb", `${80 - regua.clientWidth}px`);
    regua.remove();
    const rota = location.hash;
    const naHome = !rota || rota.startsWith("#home");
    if (naHome) this.homeView.activeTab = rota.split("/")[1] || "overview";
    // tudo em paralelo: a Home não espera o menu, nem o menu espera a Home
    const base = Promise.all([this.loadCustomCategories(), this.loadStats(), this.loadMappings(), this.loadQualis()]);
    if (naHome) await Promise.all([base, this.showHome()]);
    else {
      await base;
      await this.abrirRota(rota);
    }
    window.addEventListener("popstate", () => this.abrirRota(location.hash));

    let tourVisto = "1";
    try {
      tourVisto = localStorage.getItem("lattes_tour_seen_v1");
    } catch { }
    if (!tourVisto) this.tour.maybeStartFirstRun();

    // com a tela pronta, deixa em cache o que costuma ser aberto em seguida
    const ocioso = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    ocioso(() => {
      import("./components/modal.js");
      import("./components/tools.js");
    });
  }

  bindEvents() {
    // Home (Sidebar + Marca)
    document.getElementById("nav-home")?.addEventListener("click", () => this.showHome());
    document.querySelector(".sidebar-header .brand").addEventListener("click", () => this.showHome());

    // Category Navigation (Sidebar)
    // delegação: vale também para categorias criadas depois
    document.getElementById("nav-category-list").addEventListener("click", (e) => {
      const item = e.target.closest(".nav-item");
      if (item?.dataset.category) this.switchCategory(item.dataset.category);
    });

    // Subpastas Nav Link
    const navSubpastas = document.getElementById("nav-subpastas");
    if (navSubpastas) {
      navSubpastas.addEventListener("click", () => this.switchToSubpastasView());
    }
    document.getElementById("nav-graficos")?.addEventListener("click", () => this.showCharts());
    document.getElementById("nav-configuracoes")?.addEventListener("click", () => this.showSettings());
    document.getElementById("nav-ferramentas")?.addEventListener("click", () => this.showTools());
    document.getElementById("btn-import-xml")?.addEventListener("click", () => this.xmlImport.open());
    document.getElementById("btn-batch-import")?.addEventListener("click", () => this.batchImport.open());
    document.getElementById("btn-report")?.addEventListener("click", () => this.reportBuilder.open());
    document.getElementById("btn-linker")?.addEventListener("click", () => this.linker.open());
    document.getElementById("btn-preview-comprovantes")?.addEventListener("click", () => this.previewCategoryProofs());
    let esperaLargura;
    window.addEventListener("resize", () => {
      clearTimeout(esperaLargura);
      esperaLargura = setTimeout(() => this.view === "graficos" && this.chartsView.instancia?.data && this.chartsView.render(), 200);
    });
    this.setupSidebarToggle();
    const themeBtn = document.getElementById("btn-theme-toggle");
    const syncThemeBtn = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      themeBtn.querySelector(".ti").innerHTML = icone(dark ? "sun" : "moon");
      themeBtn.querySelector(".tl").textContent = dark ? "Tema claro" : "Tema escuro";
    };
    syncThemeBtn();
    themeBtn.addEventListener("click", () => {
      applyTheme({ mode: document.documentElement.dataset.theme === "dark" ? "light" : "dark" });
      syncThemeBtn();
      if (this.view === "configuracoes") this.settingsView.render();
    });

    // Filtro de comprovante (com/sem)
    this.segComp.querySelectorAll("[data-comp]").forEach((b) =>
      b.addEventListener("click", () => {
        this.filterBar.comp = b.dataset.comp;
        this.filterBar.render();
        this.renderTable();
      })
    );

    this.ligarMenu("btn-import-menu", "import-menu");
    this.ligarMenu("btn-acoes-tabela", "acoes-tabela");
    this.ligarFolha();
    document.getElementById("btn-mais-categorias").addEventListener("click", () => {
      this.mostrarVazias = !this.mostrarVazias;
      this.agruparVazias();
    });

    // Novo a partir de PDF (menu Importar)
    document.getElementById("btn-new-from-pdf")?.addEventListener("click", async () => {
      const path = await api.selectPdfFile();
      if (path) this.newFromFile(path);
    });
    this.bindFileDrop();

    // Novo por DOI (menu Importar e barra da tabela de Produções)
    const newByDoi = async () => {
      if (this.view !== "records" || this.currentCategory !== "producoes") await this.switchCategory("producoes");
      this.recordModal.openCreateDoi("producoes", this.mappings);
    };
    document.getElementById("btn-new-from-doi")?.addEventListener("click", newByDoi);
    document.getElementById("btn-add-doi")?.addEventListener("click", newByDoi);

    // Atalhos
    document.addEventListener("keydown", async (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (this.view !== "records") {
          await this.switchCategory(this.currentCategory || "producoes");
        }
        const busca = document.querySelector("#filter-bar .fb-search-input");
        busca?.focus();
        busca?.select();
      } else if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        this.toggleSidebar();
      } else if (mod && e.key.toLowerCase() === "n" && this.view === "records") {
        e.preventDefault();
        this.recordModal.openCreate(this.currentCategory, this.mappings);
      }
    });

    // Action Buttons
    this.btnNewRecord.addEventListener("click", () => {
      if (this.isSubpastasView) {
        this.subfoldersView.openModal();
      } else {
        this.recordModal.openCreate(this.currentCategory, this.mappings);
      }
    });

    if (this.btnEmptyNewRecord) {
      this.btnEmptyNewRecord.addEventListener("click", () => {
        this.recordModal.openCreate(this.currentCategory, this.mappings);
      });
    }

    this.btnRefresh.addEventListener("click", () => {
      this.loadRecords();
      this.loadStats();
      showToast("Dados atualizados", "info", 1500);
    });


    // Delete Modal Events
    this.btnCloseDeleteModal.addEventListener("click", () => this.closeDeleteModal());
    this.btnCancelDelete.addEventListener("click", () => this.closeDeleteModal());
    this.deleteModalOverlay.addEventListener("click", (e) => {
      if (e.target === this.deleteModalOverlay && easyClose()) this.closeDeleteModal();
    });
    this.btnConfirmDelete.addEventListener("click", () => this.handleConfirmDelete());
  }

  syncProfileMode(mode = this.profilePanel.instancia?.mode || "both") {
    const isDadosGerais = this.view === "records" && this.currentCategory === "dadosgerais";
    this.tableContainer.classList.remove("pf-mode-both", "pf-mode-records", "pf-mode-profile");
    if (isDadosGerais) {
      this.tableContainer.classList.add(`pf-mode-${mode}`);
    }
  }

  /** Abre a categoria e o registro para edição (usado pela tela inicial e pelas ferramentas). */
  async openRecordForEdit(cat, id, fallback = null) {
    await this.switchCategory(cat);
    if (id == null) return;
    const loaded = this.allRecords.find((x) => Number(x.id) === Number(id)) || fallback;
    if (loaded) this.recordModal.openEdit(cat, loaded, this.mappings);
    else showToast(`Registro #${id} não encontrado em ${cat}.`, "error");
  }

  async switchCategory(category) {
    const isDadosGerais = category === "dadosgerais";
    this.currentCategory = category;
    this.setView("records");
    this.marcarRota(category);
    this.tableContainer.classList.remove("profile-only");
    this.tableContainer.classList.toggle("with-profile", isDadosGerais);
    this.btnNewRecord.querySelector(".lbl").textContent = "Novo registro";
    const addDoi = document.getElementById("btn-add-doi");
    if (addDoi) addDoi.style.display = category === "producoes" ? "" : "none";

    const schema = CATEGORY_SCHEMAS[category];
    if (schema) {
      this.viewTitle.textContent = schema.name;
    }
    if (isDadosGerais) {
      await this.profilePanel.show();
      this.syncProfileMode(this.profilePanel.instancia.mode);
      this.tableContainer.scrollTop = 0;
    } else {
      this.profilePanel.instancia?.hide();
      this.syncProfileMode("both");
    }
    await this.loadRecords();
  }

  switchToSubpastasView() {
    this.setView("subpastas");
    this.marcarRota("subpastas");
    this.btnNewRecord.querySelector(".lbl").textContent = "Nova subpasta";

    this.viewTitle.textContent = "Subpastas";

    this.subfoldersView.setMappings(this.mappings);
  }

  async loadRecords() {
    if (this.view !== "records") return;
    const cat = this.currentCategory;
    this.tableView.setLoading(true);
    try {
      const records = await api.getRecords(cat, {});
      if (cat !== this.currentCategory) return; // usuário trocou de categoria durante o carregamento
      this.allRecords = records || [];
      const schema = CATEGORY_SCHEMAS[cat];
      const groupName = (schema?.dbGroup || GROUP_BY_CATEGORY[cat] || schema?.group || "").toLowerCase();
      const catMappings = getCategoryMappings(cat, this.mappings || []);
      const defaultTipos = catMappings.map((m) => m.description).filter(Boolean);
      this.filterBar.setRecords(cat, this.allRecords, defaultTipos);
      if (cat === "dadosgerais") {
        this.profilePanel.setRecordsCount(this.allRecords.length);
      }
      this.renderTable();
      if (String(this.filterBar.search || "").trim().length >= 3) {
        this.updateCrossCategoryHints(this.filterBar.search.trim());
      } else {
        this.filterBar.setCrossCategoryHints([]);
      }
    } catch (err) {
      console.error("Falha ao carregar registros:", err);
      showToast(`Erro ao carregar registros: ${err}`, "error");
      this.tableView.render(cat, []);
    } finally {
      this.tableView.setLoading(false);
    }
  }

  scheduleCrossCategoryHints(searchText = this.filterBar.search) {
    clearTimeout(this.crossHintTimer);
    const q = String(searchText || "").trim();
    if (q.length < 3 || this.view !== "records") {
      this.crossHintReqId++;
      this.filterBar.setCrossCategoryHints([]);
      return;
    }
    this.crossHintTimer = setTimeout(() => {
      this.updateCrossCategoryHints(q);
    }, 250);
  }

  async updateCrossCategoryHints(q) {
    const reqId = ++this.crossHintReqId;
    const current = String(this.filterBar.search || "").trim();
    if (current.length < 3 || current !== q || this.view !== "records") {
      this.filterBar.setCrossCategoryHints([]);
      return;
    }
    try {
      const allByCat = await api.getAllRecords();
      if (reqId !== this.crossHintReqId) return;
      if (!allByCat || typeof allByCat !== "object") {
        this.filterBar.setCrossCategoryHints([]);
        return;
      }
      const hints = [];
      for (const [cat, recs] of Object.entries(allByCat)) {
        if (cat === this.currentCategory || !Array.isArray(recs)) continue;
        let count = 0;
        for (const r of recs) {
          if (matchesSearch(r, q)) count++;
        }
        if (count > 0) {
          const label = GROUP_BY_CATEGORY[cat] || CATEGORY_SCHEMAS[cat]?.name || cat;
          hints.push({ category: cat, label, count });
        }
      }
      hints.sort((a, b) => b.count - a.count);
      this.filterBar.setCrossCategoryHints(hints);
    } catch (err) {
      if (reqId === this.crossHintReqId) {
        console.warn("Falha ao consultar busca entre categorias:", err);
        this.filterBar.setCrossCategoryHints([]);
      }
    }
  }

  async switchCategoryFromHint(category) {
    if (!category || category === this.currentCategory) return;
    await this.switchCategory(category);
  }

  /** Aplica busca + pílulas aos registros carregados e redesenha a tabela. */
  renderTable() {
    this.records = this.filterBar.filtered();
    this.segComp.querySelectorAll("[data-comp]").forEach((b) => b.classList.toggle("on", b.dataset.comp === this.filterBar.comp));
    this.tableView.render(this.currentCategory, this.records, this.allRecords.length);
  }

  async loadMappings() {
    try {
      this.mappings = await api.getSubfolderMappings();
      await this.seedDadosGeraisMappings();
      this.recordModal.instancia?.setMappings(this.mappings);
      this.subfoldersView.instancia?.setMappings(this.mappings);
    } catch (err) {
      console.error("Falha ao carregar mapeamentos:", err);
    }
  }

  async seedDadosGeraisMappings() {
    const SEED_KEY = "lattes_seeded_default_mappings_v2";
    try {
      if (localStorage.getItem(SEED_KEY) === "1" || this._seedingDefaultMappings) return;
    } catch {
      if (this._seedingDefaultMappings) return;
    }
    this._seedingDefaultMappings = true;
    try {
      const fold = (s) =>
        String(s || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .trim()
          .toLowerCase();
      let added = false;

      // Seed Dados gerais
      const existingDG = new Set(
        this.mappings
          .filter((m) => fold(m.category_group) === "dados gerais")
          .map((m) => fold(m.description))
      );
      for (const item of DEFAULT_DADOS_GERAIS_MAPPINGS) {
        if (!existingDG.has(fold(item.description))) {
          await api.addSubfolderMapping("Dados gerais", item.description, item.folder);
          existingDG.add(fold(item.description));
          added = true;
        }
      }

      // Seed Atuação
      const existingAtu = new Set(
        this.mappings
          .filter((m) => fold(m.category_group) === "atuacao")
          .map((m) => fold(m.description))
      );
      for (const item of DEFAULT_ATUACAO_MAPPINGS) {
        if (!existingAtu.has(fold(item.description))) {
          await api.addSubfolderMapping("Atuação", item.description, item.folder);
          existingAtu.add(fold(item.description));
          added = true;
        }
      }

      if (added) {
        this.mappings = await api.getSubfolderMappings();
      }
      try {
        localStorage.setItem(SEED_KEY, "1");
      } catch { }
    } catch (err) {
      console.warn("Falha no seed de subcategorias padrão:", err);
    } finally {
      this._seedingDefaultMappings = false;
    }
  }

  async loadStats() {
    try {
      this.stats = await api.getAppStats();
      if (!this.stats) return;
      this.updateSidebarStats(this.stats);
    } catch (err) {
      console.error("Falha ao carregar estatísticas:", err);
    }
  }

  updateSidebarStats(stats) {
    const counts = stats?.counts_by_category || {};
    document.querySelectorAll("#nav-category-list .nav-item").forEach((li) => {
      const n = Number(counts[li.dataset.category] || 0);
      li.classList.toggle("vazia", n === 0);
      li.querySelector(".nav-count").textContent = n || "";
    });
    this.agruparVazias();
  }

  /** Categorias sem registro ficam recolhidas no fim da lista. */
  agruparVazias() {
    const ul = document.getElementById("nav-category-list");
    const vazias = [...ul.querySelectorAll(".vazia")];
    const cheias = ul.children.length - vazias.length;
    const agrupar = cheias > 0 && vazias.length > 0;
    ul.append(...vazias);
    ul.classList.toggle("recolher-vazias", agrupar && !this.mostrarVazias);
    const btn = document.getElementById("btn-mais-categorias");
    btn.hidden = !agrupar;
    btn.setAttribute("aria-expanded", String(Boolean(this.mostrarVazias)));
    btn.querySelector(".nav-label").textContent = this.mostrarVazias ? "Ocultar vazias" : "Categorias vazias";
    btn.querySelector(".nav-count").textContent = this.mostrarVazias ? "" : vazias.length;
  }

  /** Botão que abre um menu suspenso; fecha ao escolher, clicar fora ou com Esc. */
  ligarMenu(idBotao, idMenu) {
    const btn = document.getElementById(idBotao);
    const menu = document.getElementById(idMenu);
    const abrir = (v) => {
      menu.classList.toggle("open", v);
      btn.setAttribute("aria-expanded", String(v));
    };
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll(".menu-pop.open").forEach((m) => m !== menu && m.classList.remove("open"));
      abrir(!menu.classList.contains("open"));
    });
    document.addEventListener("click", () => abrir(false));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !menu.classList.contains("open")) return;
      abrir(false);
      btn.focus();
    });
  }

  /** Celular: barra inferior e a folha que ela abre (categorias, adicionar, mais). */
  ligarFolha() {
    const folha = document.getElementById("folha");
    const item = (ico, texto, attr, extra = "") =>
      `<button type="button" class="folha-item" ${attr}>${ico}<span>${escapeHtml(texto)}</span>${extra}</button>`;
    const doMenu = (seletor) =>
      [...document.querySelectorAll(seletor)]
        .map((li) => item(li.querySelector(".nav-icon").innerHTML, li.querySelector(".nav-label").textContent, `data-nav="${escapeHtml(li.dataset.category)}"`, `<b>${li.querySelector(".nav-count")?.textContent || ""}</b>`))
        .join("");
    const conteudo = {
      curriculo: () => {
        const cheias = doMenu("#nav-category-list .nav-item:not(.vazia)");
        const vazias = doMenu("#nav-category-list .nav-item.vazia");
        return `<h2>Currículo</h2>${cheias}${vazias && cheias ? `<details><summary>Categorias vazias</summary>${vazias}</details>` : vazias}`;
      },
      adicionar: () => {
        const cat = this.view === "records" ? this.currentCategory : "producoes";
        return `<h2>Adicionar</h2>
          ${item(icone("plus"), `Novo registro em ${CATEGORY_SCHEMAS[cat].group || CATEGORY_SCHEMAS[cat].name}`, `data-novo="${cat}"`)}
          ${item(icone("doc"), "A partir de um arquivo", 'data-botao="btn-new-from-pdf"')}
          ${item(icone("folder"), "Vários arquivos", 'data-botao="btn-batch-import"')}
          ${item(icone("link"), "Por DOI", 'data-botao="btn-new-from-doi"')}
          ${item(icone("download"), "XML do Lattes", 'data-botao="btn-import-xml"')}`;
      },
      mais: () => {
        const escuro = document.documentElement.dataset.theme === "dark";
        return `<h2>Mais</h2>
          ${item(icone("doc"), "Gerar comprovantes", 'data-botao="btn-report"')}
          ${doMenu('#nav-gestao .nav-item:not([data-category="ferramentas"])')}
          ${doMenu("#nav-rodape .nav-item")}
          ${item(icone(escuro ? "sun" : "moon"), escuro ? "Tema claro" : "Tema escuro", 'data-botao="btn-theme-toggle"')}`;
      },
    };
    document.getElementById("barra-inferior").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b?.dataset.ir) document.getElementById(`nav-${b.dataset.ir}`).click();
      else if (b) {
        folha.innerHTML = conteudo[b.dataset.folha]();
        folha.showModal();
      }
    });
    folha.addEventListener("click", (e) => {
      if (e.target === folha) return folha.close(); // toque fora
      const b = e.target.closest("button");
      if (!b) return;
      folha.close();
      if (b.dataset.nav) document.querySelector(`.sidebar .nav-item[data-category="${b.dataset.nav}"] .nav-link`).click();
      else if (b.dataset.novo) this.homeView.cb.onCreateInCategory(b.dataset.novo);
      else document.getElementById(b.dataset.botao).click();
    });
  }

  ensureBatchEditModal() {
    if (this._batchEditModal) return this._batchEditModal;
    const overlay = document.createElement("div");
    overlay.id = "batch-edit-modal-overlay";
    overlay.className = "modal-overlay";
    overlay.style.display = "none";
    overlay.innerHTML = `
      <div class="modal-dialog batch-modal-dialog">
        <header class="modal-header">
          <h3 class="modal-title" id="batch-edit-modal-title">Alterar em lote</h3>
          <button type="button" class="btn-close-modal" data-batch-close>&times;</button>
        </header>
        <form id="batch-edit-form" class="modal-form">
          <div class="modal-body">
            <div class="batch-hint" id="batch-edit-hint"></div>
            <div class="batch-form-grid" id="batch-edit-fields"></div>
          </div>
          <footer class="modal-footer">
            <button type="button" class="btn btn-secondary" data-batch-close>Cancelar</button>
            <button type="submit" class="btn btn-primary" id="btn-confirm-batch-edit">Aplicar</button>
          </footer>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);

    const close = () => {
      overlay.style.display = "none";
      this._batchEditTargetRecords = [];
    };
    overlay.querySelectorAll("[data-batch-close]").forEach((b) => b.addEventListener("click", close));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay && easyClose()) close();
    });
    overlay.querySelector("#batch-edit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      this.handleConfirmBatchEdit();
    });

    this._batchEditModal = { overlay, close };
    return this._batchEditModal;
  }

  async openProofPickerFor(records) {
    if (!records?.length) return;
    const { ProofPickerModal } = await import("./components/proofPicker.js");
    new ProofPickerModal({
      currentCategory: this.currentCategory,
      records,
      previewer: await this.previewer.obter(),
      onSelect: () => {
        this.loadRecords();
        this.loadStats();
      },
    }).open();
  }

  async openCreateRecordWithData(category, initialData = {}, onSaved = null) {
    const modal = await this.recordModal.obter();
    if (onSaved) {
      const origOnSaved = modal.onSaved;
      modal.onSaved = async () => {
        modal.onSaved = origOnSaved;
        if (typeof origOnSaved === "function") await origOnSaved();
        onSaved();
      };
    }
    modal.openCreateWithData(category, initialData, this.mappings);
  }

  async bulkDuplicateRecords(records) {
    if (!records?.length) return;
    const cat = this.currentCategory;
    const count = records.length;
    if (!window.confirm(`Duplicar ${count} registro(s)?`)) return;
    try {
      this.tableView.setBulkBusy(true, `Duplicando ${count} registro(s)...`);
      for (const rec of records) {
        const copyData = { ...rec };
        delete copyData.id;
        delete copyData.log;
        await api.createRecord(cat, copyData, null);
      }
      showToast(`${count} registro(s) duplicado(s) com sucesso!`, "success", 3500);
      await Promise.all([this.loadRecords(), this.loadStats()]);
    } catch (err) {
      showToast(`Erro ao duplicar em lote: ${err}`, "error");
    } finally {
      this.tableView.setBulkBusy(false);
    }
  }

  openBatchEditModal(records) {
    if (!records?.length) return;
    const modal = this.ensureBatchEditModal();
    this._batchEditTargetRecords = records.slice();
    const cat = this.currentCategory;
    const schema = CATEGORY_SCHEMAS[cat] || { name: cat, fields: [] };

    const titleEl = modal.overlay.querySelector("#batch-edit-modal-title");
    if (titleEl) {
      titleEl.textContent = `Alterar em lote: ${schema.name || cat}`;
    }

    const hintEl = modal.overlay.querySelector("#batch-edit-hint");
    hintEl.textContent = `${records.length === 1 ? "1 registro" : `${records.length} registros`}. Campos em branco não mudam.`;

    const groupMappings = getCategoryMappings(cat, this.mappings || []);
    const fieldsEl = modal.overlay.querySelector("#batch-edit-fields");

    let fieldsHtml = "";
    for (const field of schema.fields || []) {
      const isFull = field.width === "full";
      const fieldId = `batch-field-${field.name}`;

      if (field.type === "tipo_select") {
        const mappingTipos = groupMappings.map((m) => m.description).filter(Boolean);
        const schemaTipos = field.options || [];
        const recordTipos = (this.allRecords || []).map((r) => r.tipo).filter(Boolean);
        const selectedRecordTipos = records.map((r) => r.tipo).filter(Boolean);

        const seenTipos = new Set();
        const tipoOptions = [];
        for (const opt of [...mappingTipos, ...schemaTipos, ...recordTipos, ...selectedRecordTipos]) {
          const clean = String(opt || "").trim();
          if (!clean) continue;
          const key = clean.toLowerCase();
          if (!seenTipos.has(key)) {
            seenTipos.add(key);
            tipoOptions.push(clean);
          }
        }
        tipoOptions.sort((a, b) => a.localeCompare(b, "pt-BR"));

        fieldsHtml += `
          <div class="batch-field ${isFull ? "batch-field-full" : ""}">
            <label for="${fieldId}">${escapeHtml(field.label)}</label>
            <select id="${fieldId}" data-batch-field="${field.name}" data-field-type="select">
              <option value="">(Manter atual)</option>
              ${tipoOptions.map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join("")}
            </select>
          </div>
        `;
      } else if (field.type === "select") {
        let opts = field.options || [];
        if (field.name === "qualis" && cat === "producoes") {
          opts = [
            ...new Set([
              ...this.qualis.filter(Boolean),
              ...DEFAULT_QUALIS.filter(Boolean),
            ]),
          ];
        }
        fieldsHtml += `
          <div class="batch-field ${isFull ? "batch-field-full" : ""}">
            <label for="${fieldId}">${escapeHtml(field.label)}</label>
            <select id="${fieldId}" data-batch-field="${field.name}" data-field-type="select">
              <option value="">(Manter atual)</option>
              ${opts.map((o) => {
          // opção simples ("Sim") ou { value, label }
          const v = o && typeof o === "object" ? o.value : o;
          const l = o && typeof o === "object" ? o.label : o || "Nenhum";
          return `<option value="${escapeHtml(v)}">${escapeHtml(l)}</option>`;
        }).join("")}
            </select>
          </div>
        `;
      } else if (field.type === "number") {
        const minAttr = field.min != null ? `min="${field.min}"` : (field.name === "ano" || field.name === "ano_fim" ? 'min="1900"' : "");
        const maxAttr = field.max != null ? `max="${field.max}"` : (field.name === "ano" || field.name === "ano_fim" ? 'max="2100"' : "");
        fieldsHtml += `
          <div class="batch-field ${isFull ? "batch-field-full" : ""}">
            <label for="${fieldId}">${escapeHtml(field.label)}</label>
            <input type="number" id="${fieldId}" data-batch-field="${field.name}" data-field-type="number"
                   ${minAttr} ${maxAttr} placeholder="${escapeHtml(field.placeholder || "Manter atual")}" />
          </div>
        `;
      } else if (field.type === "textarea") {
        fieldsHtml += `
          <div class="batch-field ${isFull ? "batch-field-full" : ""}">
            <label for="${fieldId}">${escapeHtml(field.label)}</label>
            <textarea id="${fieldId}" data-batch-field="${field.name}" data-field-type="textarea"
                      placeholder="${escapeHtml(field.placeholder || "Deixe em branco para manter os valores atuais...")}"></textarea>
          </div>
        `;
      } else {
        // text, doi, link
        fieldsHtml += `
          <div class="batch-field ${isFull ? "batch-field-full" : ""}">
            <label for="${fieldId}">${escapeHtml(field.label)}</label>
            <input type="text" id="${fieldId}" data-batch-field="${field.name}" data-field-type="text"
                   placeholder="${escapeHtml(field.placeholder || "Manter atual")}" />
          </div>
        `;
      }
    }

    fieldsEl.innerHTML = fieldsHtml;
    modal.overlay.style.display = "flex";
  }

  async handleConfirmBatchEdit() {
    const records = this._batchEditTargetRecords || [];
    if (!records.length || !this._batchEditModal) return;

    const modal = this._batchEditModal;
    const inputs = modal.overlay.querySelectorAll("[data-batch-field]");
    const data = {};

    for (const el of inputs) {
      const name = el.dataset.batchField;
      const ftype = el.dataset.fieldType;
      const val = (el.value || "").trim();
      if (!val) continue;

      if (ftype === "number") {
        const num = Number(val);
        if (Number.isNaN(num)) {
          showToast(`Valor inválido no campo ${name}`, "error");
          return;
        }
        if ((name === "ano" || name === "ano_fim") && (num < 1900 || num > 2100)) {
          showToast("Informe um ano válido entre 1900 e 2100", "error");
          return;
        }
        data[name] = num;
      } else {
        data[name] = val;
      }
    }

    const cat = this.currentCategory;
    if (data.tipo) {
      const groupMappings = getCategoryMappings(cat, this.mappings || []);
      const m = groupMappings.find((x) => x.description.trim().toLowerCase() === data.tipo.trim().toLowerCase());
      if (m?.folder) {
        data.folder = m.folder;
      }
    }

    if (!Object.keys(data).length) {
      showToast("Selecione ou preencha ao menos um campo para alterar em lote", "info");
      return;
    }

    const btn = modal.overlay.querySelector("#btn-confirm-batch-edit");
    const ids = records.map((r) => r.id);

    try {
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Aplicando...";
      }
      if (typeof api.batchUpdateRecords === "function") {
        await api.batchUpdateRecords(cat, ids, data);
      } else {
        for (const r of records) {
          await api.updateRecord(cat, r.id, { ...data });
        }
      }
      showToast(`${ids.length} registro(s) atualizado(s) com sucesso`, "success");
      modal.close();
      this.tableView.clearSelection();
      await Promise.all([this.loadRecords(), this.loadStats()]);
    } catch (err) {
      console.error("Erro na alteração em lote:", err);
      showToast(`Erro ao alterar registros em lote: ${err}`, "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Aplicar";
      }
    }
  }

  /** Lê os autores nos comprovantes das produções selecionadas e abre a revisão. */
  async extrairAutoresEmLote(records) {
    if (this.currentCategory !== "producoes" || !records?.length) return;
    const { abrirExtratorAutores } = await import("./components/autoresExtractor.js");
    abrirExtratorAutores({
      records,
      onSaved: async () => {
        await this.loadRecords();
      },
    });
  }

  async batchFetchPdfs(records) {
    if (this.currentCategory !== "producoes" || !records?.length) return;
    const targets = records.filter(
      (r) => !(r.path && String(r.path).trim()) && /^10\.\d{4,9}\//.test(String(r.identifier || "").trim())
    );
    if (!targets.length) {
      showToast("Nenhum registro selecionado possui DOI sem comprovante", "info");
      return;
    }

    let downloaded = 0;
    let notFound = 0;
    let failed = 0;
    this.tableView.setBulkBusy(true, `Buscando PDFs 0/${targets.length}...`);

    try {
      for (let i = 0; i < targets.length; i++) {
        const rec = targets[i];
        this.tableView.setBulkBusy(true, `Buscando PDF ${i + 1}/${targets.length}...`);
        const doi = String(rec.identifier).trim();
        try {
          const res = await api.resolveDoi(doi, true);
          if (res?.pdf_path) {
            const data = { identifier: doi };
            if (!rec.folder) {
              const m = this.mappings.find(
                (x) => x.category_group === "Produções" && x.description === rec.tipo
              );
              if (m) data.folder = m.folder;
            }
            await api.updateRecord("producoes", rec.id, data, res.pdf_path);
            downloaded++;
          } else {
            notFound++;
          }
        } catch (err) {
          console.warn(`Falha ao baixar PDF do DOI ${doi}:`, err);
          failed++;
        }
      }
    } finally {
      this.tableView.setBulkBusy(false, "");
    }

    await Promise.all([this.loadRecords(), this.loadStats()]);
    const parts = [`${downloaded} PDF(s) baixado(s)`];
    if (notFound) parts.push(`${notFound} sem acesso aberto`);
    if (failed) parts.push(`${failed} erro(s)`);
    showToast(parts.join(", "), downloaded > 0 ? "success" : "info", 4500);
  }

  openDeleteConfirm(record) {
    this.pendingDeleteRecord = record;
    this.pendingDeleteRecords = null;
    const desc = record.titulo || record.descricao || record.disciplina || `Registro #${record.id}`;
    this.deleteModalMessage.textContent = `Tem certeza que deseja excluir '${desc}' (ID: ${record.id})?`;
    this.btnConfirmDelete.textContent = "Excluir";

    if (this.deleteFileOptionLabel) {
      this.deleteFileOptionLabel.textContent = "Excluir também o arquivo comprovante do disco";
    }
    if (record.path) {
      this.deleteFileOption.style.display = "block";
      this.chkDeletePhysicalFile.checked = false;
    } else {
      this.deleteFileOption.style.display = "none";
      this.chkDeletePhysicalFile.checked = false;
    }

    this.deleteModalOverlay.style.display = "flex";
  }

  /**
   * Menu lateral recolhido (só ícones). A escolha do usuário fica salva; sem escolha, recolhe
   * sozinho em janelas estreitas (< 1100 px).
   */
  setupSidebarToggle() {
    const KEY = "lm.sidebar";
    const ler = () => {
      try {
        return localStorage.getItem(KEY);
      } catch {
        return null;
      }
    };
    const aplicar = () => {
      const pref = ler();
      const recolhido = pref === "collapsed" || (pref !== "expanded" && window.innerWidth < 1100);
      document.body.classList.toggle("sidebar-collapsed", recolhido);
      const btn = document.getElementById("btn-sidebar-toggle");
      if (btn) {
        btn.title = `${recolhido ? "Manter o menu aberto" : "Recolher o menu"} (Ctrl+B)`;
        btn.setAttribute("aria-label", btn.title);
      }
    };
    this.toggleSidebar = () => {
      const recolhido = document.body.classList.contains("sidebar-collapsed");
      try {
        localStorage.setItem(KEY, recolhido ? "expanded" : "collapsed");
      } catch {
        // sem armazenamento: vale só nesta sessão
        document.body.classList.toggle("sidebar-collapsed", !recolhido);
        return;
      }
      aplicar();
    };
    const menu = document.querySelector(".sidebar");
    document.getElementById("btn-sidebar-toggle").addEventListener("click", () => {
      menu.classList.remove("aberto");
      this.toggleSidebar();
    });
    window.addEventListener("resize", () => {
      if (!ler()) aplicar();
    });
    // recolhido, o menu abre por cima da tela com o mouse ou o foco do teclado
    let espera;
    const abrir = (sim, ms) => {
      clearTimeout(espera);
      espera = setTimeout(() => menu.classList.toggle("aberto", sim), ms);
    };
    menu.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && abrir(true, 120));
    menu.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && abrir(false, 200));
    menu.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && abrir(true, 0));
    menu.addEventListener("focusout", (e) => !menu.contains(e.relatedTarget) && !menu.matches(":hover") && abrir(false, 0));
    aplicar();
  }

  /** Desvincula os comprovantes dos registros selecionados; os arquivos ficam na pasta. */
  async bulkUnlinkProofs(records) {
    if (!records?.length) return;
    const nArq = records.reduce((s, r) => s + Math.max(r.path ? 1 : 0, (r.attachments || []).length), 0);
    const ok = window.confirm(
      `Desvincular os comprovantes de ${records.length} registro(s) (${nArq} arquivo(s))?\n\n` +
      "Os registros continuam no banco e os arquivos continuam na pasta. Só o vínculo é removido. " +
      "Depois, os arquivos aparecem como órfãos em Ferramentas › Verificar arquivos, onde podem ser revinculados ou apagados."
    );
    if (!ok) return;
    try {
      const n = await api.batchUnlinkAttachments(this.currentCategory, records.map((r) => r.id));
      showToast(`Comprovantes desvinculados de ${n} registro(s). Os arquivos continuam na pasta.`, "success", 4500);
      this.tableView.clearSelection();
      await Promise.all([this.loadRecords(), this.loadStats()]);
    } catch (err) {
      showToast(`Erro ao desvincular: ${err}`, "error");
    }
  }

  openBatchDeleteConfirm(records) {
    if (!records?.length) return;
    this.pendingDeleteRecord = null;
    this.pendingDeleteRecords = records.slice();
    const withFiles = records.filter((r) => Boolean(r.path && String(r.path).trim())).length;

    this.deleteModalMessage.textContent = `Tem certeza que deseja excluir ${records.length} registro(s) selecionado(s)?`;
    this.btnConfirmDelete.textContent = `Excluir (${records.length})`;

    if (withFiles > 0) {
      if (this.deleteFileOptionLabel) {
        this.deleteFileOptionLabel.textContent = `Também apagar arquivos PDF vinculados? (${withFiles} arquivo(s))`;
      }
      this.deleteFileOption.style.display = "block";
      this.chkDeletePhysicalFile.checked = false;
    } else {
      this.deleteFileOption.style.display = "none";
      this.chkDeletePhysicalFile.checked = false;
    }

    this.deleteModalOverlay.style.display = "flex";
  }

  closeDeleteModal() {
    this.deleteModalOverlay.style.display = "none";
    this.pendingDeleteRecord = null;
    this.pendingDeleteRecords = null;
  }

  async handleConfirmDelete() {
    const deleteFile = this.chkDeletePhysicalFile.checked;

    if (this.pendingDeleteRecords?.length) {
      const records = this.pendingDeleteRecords.slice();
      const ids = records.map((r) => r.id);
      const cat = this.currentCategory;
      try {
        this.btnConfirmDelete.disabled = true;
        this.btnConfirmDelete.textContent = "Excluindo...";

        if (typeof api.batchDeleteRecords === "function") {
          await api.batchDeleteRecords(cat, ids, deleteFile);
        } else {
          for (const r of records) {
            await api.deleteRecord(cat, r.id, deleteFile);
          }
        }
        showToast(
          deleteFile
            ? `${ids.length} registro(s) e arquivos vinculados excluídos`
            : `${ids.length} registro(s) excluído(s) do banco de dados`,
          "success"
        );
        this.closeDeleteModal();
        this.tableView.clearSelection();
        await Promise.all([this.loadRecords(), this.loadStats()]);
      } catch (err) {
        console.error("Erro na exclusão em lote:", err);
        showToast(`Erro ao excluir selecionados: ${err}`, "error");
      } finally {
        this.btnConfirmDelete.disabled = false;
        this.btnConfirmDelete.textContent = "Excluir";
      }
      return;
    }

    if (!this.pendingDeleteRecord) return;

    const id = this.pendingDeleteRecord.id;

    try {
      this.btnConfirmDelete.disabled = true;
      this.btnConfirmDelete.textContent = "Excluindo...";

      await api.deleteRecord(this.currentCategory, id, deleteFile);
      showToast(
        deleteFile
          ? "Registro e arquivo comprovante excluídos com sucesso"
          : "Registro excluído do banco de dados",
        "success"
      );

      this.closeDeleteModal();
      await Promise.all([this.loadRecords(), this.loadStats()]);
    } catch (err) {
      console.error("Erro ao excluir registro:", err);
      showToast(`Erro ao excluir: ${err}`, "error");
    } finally {
      this.btnConfirmDelete.disabled = false;
      this.btnConfirmDelete.textContent = "Excluir";
    }
  }
}

// Intercepta qualquer clique em link externo (http/https ou doi.org) para abrir no navegador padrão do sistema
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  const href = a.getAttribute("href");
  if (!href) return;
  if (href.startsWith("http://") || href.startsWith("https://")) {
    e.preventDefault();
    e.stopPropagation();
    api.openUrl(href).catch((err) => showToast(`Erro ao abrir link: ${err}`, "error"));
  }
});

// Bootstrap on DOM ready
document.addEventListener("DOMContentLoaded", () => {
  const app = new App();
  app.init().catch(console.error);
});
