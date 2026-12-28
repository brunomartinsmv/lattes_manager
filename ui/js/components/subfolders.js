// Subfolders Management Component

import { escapeHtml, caminhoHtml, showToast, displayGroupLabel } from "../utils.js";
import { api } from "../api.js";
import { easyClose } from "../theme.js";

export class SubfoldersView {
  constructor({ onMappingAdded, onAuditFolders }) {
    this.container = document.getElementById("subfolders-container");
    this.modalOverlay = document.getElementById("subfolder-modal-overlay");
    this.form = document.getElementById("subfolder-form");
    this.btnCloseModal = document.getElementById("btn-close-subfolder-modal");
    this.btnCancel = document.getElementById("btn-cancel-subfolder");

    this.onMappingAdded = onMappingAdded;
    this.onAuditFolders = onAuditFolders;
    this.mappings = [];
    this.selectedGroup = "";

    this.bindEvents();
  }

  bindEvents() {
    this.btnCloseModal.addEventListener("click", () => this.closeModal());
    this.btnCancel.addEventListener("click", () => this.closeModal());
    this.modalOverlay.addEventListener("click", (e) => {
      if (e.target === this.modalOverlay && easyClose()) this.closeModal();
    });

    this.form.addEventListener("submit", (e) => this.handleSubmitNewMapping(e));

    this.container.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action='open-folder']");
      if (!btn) return;
      const folder = btn.dataset.folder;
      if (folder) {
        try {
          await api.openFolder(folder);
          showToast(`Abrindo pasta: ${folder}`, "info", 2000);
        } catch (err) {
          showToast(`Erro ao abrir pasta: ${err}`, "error");
        }
      }
    });
  }

  setMappings(mappings) {
    this.mappings = mappings || [];
    this.render();
  }

  render() {
    let filtered = this.mappings;
    if (this.selectedGroup) {
      filtered = filtered.filter(
        (m) => m.category_group.toLowerCase() === this.selectedGroup.toLowerCase()
      );
    }

    const groups = Array.from(new Set(this.mappings.map((m) => m.category_group))).sort();

    this.container.innerHTML = `
      <div class="sp-barra">
        <span class="conta">${filtered.length} ${filtered.length === 1 ? "subpasta" : "subpastas"}</span>
        <select id="select-subfolder-group" class="select-filter" aria-label="Categoria">
          <option value="">Todas as categorias (${this.mappings.length})</option>
          ${groups.map((g) => `<option value="${escapeHtml(g)}" ${this.selectedGroup.toLowerCase() === g.toLowerCase() ? "selected" : ""}>${escapeHtml(displayGroupLabel(g))}</option>`).join("")}
        </select>
        <button type="button" id="btn-audit-subfolders" class="btn btn-secondary" title="Procura pastas vazias, sem vínculo e arquivos soltos">Auditar pastas</button>
        <button type="button" id="btn-add-subfolder" class="btn btn-primary">Nova subpasta</button>
      </div>
      <div class="sp-tabela">
        <table class="data-table">
          <thead><tr><th>Tipo</th><th>Categoria</th><th>Pasta</th><th></th></tr></thead>
          <tbody>
            ${filtered.map((m) => `
              <tr data-id="${m.id}">
                <td><b>${escapeHtml(m.description)}</b></td>
                <td>${escapeHtml(displayGroupLabel(m.category_group))}</td>
                <td><code>${caminhoHtml(m.folder)}</code></td>
                <td><button type="button" class="btn btn-secondary btn-sm" data-action="open-folder" data-folder="${escapeHtml(m.folder)}">Abrir pasta</button></td>
              </tr>`).join("") || `<tr><td colspan="4">Nenhuma subpasta nesta categoria. Use Nova subpasta para criar uma.</td></tr>`}
          </tbody>
        </table>
      </div>`;

    // Attach listeners
    const groupSelect = document.getElementById("select-subfolder-group");
    if (groupSelect) {
      groupSelect.addEventListener("change", (e) => {
        this.selectedGroup = e.target.value;
        this.render();
      });
    }

    const btnAdd = document.getElementById("btn-add-subfolder");
    if (btnAdd) {
      btnAdd.addEventListener("click", () => this.openModal());
    }

    const btnAudit = document.getElementById("btn-audit-subfolders");
    if (btnAudit) {
      btnAudit.addEventListener("click", () => {
        if (this.onAuditFolders) this.onAuditFolders();
        else if (window._app) {
          window._app.showTools();
          window._app.toolsView.open("folders_audit");
        }
      });
    }
  }

  openModal() {
    this.form.reset();
    if (this.selectedGroup) {
      const groupSelect = document.getElementById("subfolder-group-select");
      if (groupSelect) groupSelect.value = this.selectedGroup;
    }
    this.modalOverlay.style.display = "flex";
  }

  closeModal() {
    this.modalOverlay.style.display = "none";
  }

  async handleSubmitNewMapping(e) {
    e.preventDefault();
    const group = document.getElementById("subfolder-group-select").value.trim();
    const desc = document.getElementById("subfolder-desc-input").value.trim();
    const folder = document.getElementById("subfolder-path-input").value.trim();

    if (!group || !desc || !folder) {
      showToast("Preencha todos os campos obrigatórios", "warning");
      return;
    }

    try {
      const created = await api.addSubfolderMapping(group, desc, folder);
      const idx = this.mappings.findIndex((m) => m.id === created.id);
      if (idx >= 0) {
        this.mappings[idx] = created;
      } else {
        this.mappings.push(created);
      }
      showToast("Subpasta adicionada.", "success");
      this.closeModal();
      this.render();

      if (this.onMappingAdded) {
        this.onMappingAdded(created);
      }
    } catch (err) {
      console.error("Falha ao adicionar mapeamento:", err);
      showToast(`Erro ao criar mapeamento: ${err}`, "error");
    }
  }
}
