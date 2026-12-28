// Interactive Guided Tour with smooth spotlight shading & step-by-step onboarding

import { escapeHtml } from "../utils.js";

const TOUR_STORAGE_KEY = "lattes_tour_seen_v1";

const TOUR_STEPS = [
  {
    id: "welcome",
    target: null,
    title: "Bem-vindo ao Lattes Manager",
    body: "<p>Organize seu currículo, anexe comprovantes e gere relatórios em PDF. Você pode rever este guia quando quiser em Configurações.</p>",
  },
  {
    id: "home-tabs",
    target: ".hm-tabs",
    placement: "bottom",
    title: "Tela inicial",
    body: "<p>Acompanhe pendências, estatísticas, atalhos e alterações recentes nas abas do início.</p>",
  },
  {
    id: "import",
    target: "#btn-import-menu",
    placement: "bottom",
    title: "Importar dados",
    body: "<p>Traga o XML do Lattes, importe vários arquivos em lote ou adicione uma produção por DOI.</p>",
  },
  {
    id: "new-record",
    target: "#btn-new-record",
    placement: "bottom",
    title: "Novo registro",
    body: "<p>Cadastre atividades manualmente ou pressione <kbd>Ctrl+N</kbd>. Você pode anexar vários comprovantes no mesmo registro.</p>",
  },
  {
    id: "categories",
    target: ".sidebar-nav",
    placement: "right",
    title: "Categorias do currículo",
    body: "<p>Navegue pelas seções do currículo no menu lateral. Cada categoria tem filtros, busca e edição em lote.</p>",
  },
  {
    id: "search",
    target: "#filter-bar .fb-search-input",
    placement: "bottom",
    title: "Busca na categoria",
    body: "<p>Filtre por título, revista, aluno, ano ou DOI sem diferenciar acentos. Pressione <kbd>Ctrl+K</kbd> para ir direto à busca.</p>",
  },
  {
    id: "charts",
    target: "#nav-graficos",
    placement: "right",
    title: "Indicadores",
    body: "<p>Veja gráficos da sua produção por ano, tipo, Qualis e cobertura de comprovantes.</p>",
  },
  {
    id: "tools",
    target: "#nav-ferramentas",
    placement: "right",
    title: "Ferramentas",
    body: "<p>Extraia DOIs, baixe PDFs abertos, padronize textos, confira arquivos e faça backups.</p>",
  },
  {
    id: "subfolders",
    target: "#nav-subpastas",
    placement: "right",
    title: "Subpastas",
    body: "<p>Cada tipo salva os comprovantes na subpasta configurada para ele.</p>",
  },
  {
    id: "report",
    target: "#btn-report",
    placement: "bottom",
    title: "Gerar comprovantes",
    body: "<p>Monte um PDF único com capa, sumário e os comprovantes do período escolhido.</p>",
  },
  {
    id: "mobile-nav",
    target: "#barra-inferior",
    placement: "top",
    title: "Menu principal",
    body: "<p>Use a barra inferior para navegar entre Home, Currículo, Ferramentas e Configurações.</p>",
  },
  {
    id: "settings-finish",
    target: "#nav-configuracoes",
    placement: "right",
    title: "Configurações",
    body: "<p>Troque a pasta de dados, ajuste a aparência e personalize as categorias aqui. Para rever este guia, use a opção Rever o tour.</p>",
  },
];

export class AppTour {
  constructor({ onBeforeStart = null } = {}) {
    this.onBeforeStart = onBeforeStart;
    this.active = false;
    this.index = 0;
    this.steps = TOUR_STEPS;
    this.root = null;
    this.backdrop = null;
    this.spotlight = null;
    this.card = null;
    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onResize = () => this.positionCurrent();
  }

  hasSeen() {
    try {
      return localStorage.getItem(TOUR_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  markSeen() {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }

  maybeStartFirstRun() {
    if (this.hasSeen()) return false;
    setTimeout(() => {
      if (!this.active) this.start(0);
    }, 650);
    return true;
  }

  ensureDom() {
    if (this.root) return;
    const root = document.createElement("div");
    root.id = "app-tour-root";
    root.className = "tour-root";
    root.innerHTML = `
      <div class="tour-backdrop" id="tour-backdrop"></div>
      <div class="tour-spotlight" id="tour-spotlight"></div>
      <div class="tour-card" id="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title">
        <div class="tour-card-head">
          <div class="tour-head-meta">
            <span class="tour-step-counter" id="tour-step-counter"></span>
            <h3 class="tour-title" id="tour-title"></h3>
          </div>
          <button type="button" class="tour-close-btn" id="tour-close-btn" title="Fechar tour (Esc)">&times;</button>
        </div>
        <div class="tour-card-body" id="tour-card-body"></div>
        <div class="tour-tip" id="tour-tip" style="display:none;"></div>
        <div class="tour-card-foot">
          <button type="button" class="tour-skip-btn" id="tour-skip-btn">Pular tour</button>
          <div class="tour-dots" id="tour-dots"></div>
          <div class="tour-nav-btns">
            <button type="button" class="btn btn-secondary btn-sm" id="tour-prev-btn">Anterior</button>
            <button type="button" class="btn btn-primary btn-sm" id="tour-next-btn">Próximo</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    this.root = root;
    this.backdrop = root.querySelector("#tour-backdrop");
    this.spotlight = root.querySelector("#tour-spotlight");
    this.card = root.querySelector("#tour-card");

    root.querySelector("#tour-close-btn").addEventListener("click", () => this.finish());
    root.querySelector("#tour-skip-btn").addEventListener("click", () => this.finish());
    root.querySelector("#tour-prev-btn").addEventListener("click", () => this.prev());
    root.querySelector("#tour-next-btn").addEventListener("click", () => this.next());
    this.backdrop.addEventListener("click", () => this.finish());
  }

  getVisibleSteps() {
    return TOUR_STEPS.filter((step) => !step.target || Boolean(this.resolveTarget(step)));
  }

  async start(stepIndex = 0) {
    if (typeof this.onBeforeStart === "function") {
      try {
        await this.onBeforeStart();
      } catch {
        // ignore
      }
    }
    this.ensureDom();
    this.steps = this.getVisibleSteps();
    if (!this.steps.length) return;
    this.active = true;
    this.index = Math.max(0, Math.min(stepIndex, this.steps.length - 1));
    this.root.classList.add("open");
    window.addEventListener("keydown", this._onKeyDown, true);
    window.addEventListener("resize", this._onResize);
    window.addEventListener("scroll", this._onResize, true);
    this.renderStep();
  }

  prev() {
    for (let i = this.index - 1; i >= 0; i--) {
      const step = this.steps[i];
      if (!step.target || this.resolveTarget(step)) {
        this.index = i;
        this.renderStep();
        return;
      }
    }
  }

  next() {
    for (let i = this.index + 1; i < this.steps.length; i++) {
      const step = this.steps[i];
      if (!step.target || this.resolveTarget(step)) {
        this.index = i;
        this.renderStep();
        return;
      }
    }
    this.finish();
  }

  finish() {
    this.markSeen();
    this.active = false;
    window.removeEventListener("keydown", this._onKeyDown, true);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("scroll", this._onResize, true);
    if (this.root) {
      this.root.classList.remove("open");
    }
  }

  handleKeyDown(e) {
    if (!this.active) return;
    if (e.key === "Escape") {
      e.preventDefault();
      this.finish();
    } else if (e.key === "ArrowRight" || e.key === "Enter") {
      e.preventDefault();
      this.next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this.prev();
    }
  }

  resolveTarget(step) {
    if (!step?.target) return null;
    const el = document.querySelector(step.target);
    if (!el) return null;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    if (r.right <= 0 || r.left >= window.innerWidth) return null;
    return el;
  }

  renderStep() {
    const step = this.steps[this.index];
    if (!step || !this.root) return;

    const total = this.steps.length;
    this.root.querySelector("#tour-step-counter").textContent = `Passo ${this.index + 1} de ${total}`;
    this.root.querySelector("#tour-title").textContent = step.title;
    this.root.querySelector("#tour-card-body").innerHTML = step.body;

    const tipEl = this.root.querySelector("#tour-tip");
    if (step.tip) {
      tipEl.textContent = step.tip;
      tipEl.style.display = "block";
    } else {
      tipEl.style.display = "none";
    }

    const prevBtn = this.root.querySelector("#tour-prev-btn");
    const nextBtn = this.root.querySelector("#tour-next-btn");
    prevBtn.style.visibility = this.index === 0 ? "hidden" : "visible";
    nextBtn.textContent = this.index === total - 1 ? "Concluir" : "Próximo";

    const dotsEl = this.root.querySelector("#tour-dots");
    dotsEl.innerHTML = this.steps.map(
      (_, i) => `<button type="button" class="tour-dot ${i === this.index ? "active" : i < this.index ? "done" : ""}" data-tour-dot="${i}" title="Ir para o passo ${i + 1}"></button>`
    ).join("");
    dotsEl.querySelectorAll("[data-tour-dot]").forEach((d) =>
      d.addEventListener("click", () => {
        this.index = Number(d.dataset.tourDot);
        this.renderStep();
      })
    );

    // Subtle re-entrance animation on card content
    this.card.classList.remove("tour-card-enter");
    void this.card.offsetWidth;
    this.card.classList.add("tour-card-enter");

    const el = this.resolveTarget(step);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
    requestAnimationFrame(() => this.positionCurrent());
  }

  positionCurrent() {
    if (!this.active || !this.root) return;
    const step = this.steps[this.index];
    const el = this.resolveTarget(step);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;

    if (!el) {
      // Centered modal style (no spotlight cutout)
      this.backdrop.classList.add("solid");
      this.spotlight.classList.remove("visible");
      this.card.classList.add("centered");
      this.card.style.left = "";
      this.card.style.top = "";
      return;
    }

    this.backdrop.classList.remove("solid");
    this.card.classList.remove("centered");

    const rect = el.getBoundingClientRect();
    const sx = Math.max(4, rect.left - pad);
    const sy = Math.max(4, rect.top - pad);
    // Item do menu: o destaque não passa da borda do menu.
    const limite = el.closest(".sidebar")?.getBoundingClientRect().right ?? vw;
    const sw = Math.min(limite - sx - 4, rect.width + pad * 2);
    const sh = Math.min(vh - sy - 4, rect.height + pad * 2);

    this.spotlight.style.left = `${sx}px`;
    this.spotlight.style.top = `${sy}px`;
    this.spotlight.style.width = `${sw}px`;
    this.spotlight.style.height = `${sh}px`;
    this.spotlight.classList.add("visible");

    // Measure card and position smartly without clipping viewport
    const cardRect = this.card.getBoundingClientRect();
    const cw = cardRect.width || 420;
    const ch = cardRect.height || 260;
    const gap = 16;

    let left = sx + sw + gap;
    let top = sy;

    if (step.placement === "bottom") {
      left = sx + sw / 2 - cw / 2;
      top = sy + sh + gap;
      if (top + ch > vh - 16) {
        top = sy - ch - gap;
      }
    } else if (step.placement === "right") {
      left = sx + sw + gap;
      top = sy + Math.min(sh / 2 - ch / 2, 40);
      if (left + cw > vw - 16) {
        left = sx - cw - gap;
      }
    } else if (step.placement === "left") {
      left = sx - cw - gap;
      top = sy;
    } else {
      left = sx + sw / 2 - cw / 2;
      top = sy - ch - gap;
    }

    // Clamp inside viewport
    left = Math.max(16, Math.min(left, vw - cw - 16));
    top = Math.max(16, Math.min(top, vh - ch - 16));

    this.card.style.left = `${Math.round(left)}px`;
    this.card.style.top = `${Math.round(top)}px`;
  }
}
