// Tela inicial em cinco abas: visão geral, estatísticas, atalhos, categorias e atividade recente.

import { api } from "../api.js";
import { CATEGORY_SCHEMAS, escapeHtml, linkComprovante, pedeComprovante, showToast, temArquivo } from "../utils.js";
import { icone, iconeCategoria } from "../icons.js";

const ABAS = [
  ["overview", "home", "Visão geral"],
  ["stats", "chart", "Estatísticas"],
  ["shortcuts", "bolt", "Atalhos rápidos"],
  ["categories", "folder", "Categorias do currículo"],
  ["recent", "clock", "Atividade recente"],
];

const ATALHOS = [
  {
    titulo: "Cadastrar",
    itens: [
      ["action", "xml", "Importar XML do Lattes", "Currículo exportado do CNPq"],
      ["action", "doi", "Nova produção por DOI", "Preenche os dados e baixa o PDF aberto"],
      ["action", "pdf", "Cadastrar a partir de um PDF", "O app sugere a categoria e os campos"],
      ["action", "batch", "Importar vários arquivos", "Uma pasta inteira, com revisão"],
    ],
  },
  {
    titulo: "Comprovantes",
    itens: [
      ["action", "pendencias", "Resolver pendências", "Um registro por vez"],
      ["action", "linker", "Vincular arquivos das pastas", "Liga PDFs soltos aos registros"],
      ["action", "report", "Gerar comprovantes", "PDF único com capa e sumário"],
      ["tool", "renomear", "Renomear comprovantes", "001_titulo_do_trabalho.pdf"],
      ["tool", "verificar", "Verificar arquivos", "Encontra ausentes e sem registro"],
    ],
  },
  {
    titulo: "Produções",
    itens: [
      ["tool", "dois", "Extrair DOIs", "Do PDF ou pelo título, na Crossref"],
      ["tool", "pdfs", "Baixar PDFs por DOI", "Só os de acesso aberto"],
      ["tool", "qualis", "Completar Qualis", "Usa o que você já atribuiu à revista"],
      ["tool", "padronizar", "Padronizar textos", "Maiúsculas, espaços e nomes"],
      ["tool", "formatar", "Formatar nomes e datas", "ABNT, Vancouver, dd/mm/aaaa"],
    ],
  },
  {
    titulo: "Análise e segurança",
    itens: [
      ["action", "charts", "Indicadores", "Gráficos por ano, tipo e Qualis"],
      ["action", "backup", "Backup e restauração", "Registros e comprovantes em um .zip"],
      ["action", "tools", "Todas as ferramentas", ""],
    ],
  },
];

const PORTAIS = [
  ["Plataforma Lattes", "https://lattes.cnpq.br/"],
  ["Busca textual do Lattes", "https://buscatextual.cnpq.br/buscatextual/busca.do"],
  ["ORCID", "https://orcid.org/"],
  ["Periódicos CAPES", "https://www.periodicos.capes.gov.br/"],
  ["Diretório de grupos (DGP)", "https://lattes.cnpq.br/web/dgp"],
  ["Sucupira", "https://sucupira.capes.gov.br/"],
  ["Google Scholar", "https://scholar.google.com/"],
  ["Crossref", "https://search.crossref.org/"],
];

const DICAS = [
  ["Ctrl+K", "Busca na categoria aberta"],
  ["Ctrl+N", "Novo registro na categoria aberta"],
  ["Ctrl+B", "Recolhe o menu lateral"],
  ["Shift+clique", "Seleciona um intervalo de linhas"],
];

const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
const rotulo = (r) => r.titulo || r.descricao || r.disciplina || r.curso || r.aluno || `Registro #${r.id}`;
const nomeCat = (c) => CATEGORY_SCHEMAS[c]?.group || CATEGORY_SCHEMAS[c]?.name || c;
const comLink = (r) => !temArquivo(r) && Boolean(linkComprovante(r));

function dataDoLog(log) {
  const m = String(log || "").match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function ordemDoLog(log) {
  return String(log || "").match(/\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2})?/)?.[0].replace("T", " ") || "";
}

function periodo(registros) {
  const limite = new Date().getFullYear() + 2;
  const anos = registros.map((r) => Number(r.ano)).filter((y) => Number.isInteger(y) && y >= 1950 && y <= limite);
  return anos.length ? [Math.min(...anos), Math.max(...anos)] : null;
}

export class HomeView {
  constructor(callbacks = {}) {
    this.el = callbacks.container;
    this.cb = callbacks;
    this.activeTab = "overview";
    this.filtroRecentes = "all";
    this.mostrarRecentes = 12;
    this.registros = [];
    this.ligarEventos();
  }

  setTab(aba, { focusTab = false } = {}) {
    if (!ABAS.some(([id]) => id === aba)) return;
    const mudou = this.activeTab !== aba;
    this.activeTab = aba;
    if (mudou) this.cb.onTab?.(aba);
    const botoes = [...this.el.querySelectorAll("[data-home-tab]")];
    if (!botoes.length) return;
    for (const b of botoes) {
      const on = b.dataset.homeTab === aba;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      if (!on) continue;
      if (focusTab) b.focus();
      b.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    this.renderAba();
  }

  ligarEventos() {
    this.el.addEventListener("keydown", (e) => {
      const aba = e.target.closest("[data-home-tab]");
      if (!aba || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      const i = ABAS.findIndex(([id]) => id === aba.dataset.homeTab) + (e.key === "ArrowRight" ? 1 : -1);
      this.setTab(ABAS[(i + ABAS.length) % ABAS.length][0], { focusTab: true });
    });

    this.el.addEventListener("click", (e) => {
      const alvo = e.target.closest("[data-home-tab],[data-recent-filter],[data-mais-recentes],[data-open-url],[data-home-new-cat],[data-home-tool],[data-peek],[data-anexar],[data-registro],[data-home-cat],[data-home-action]");
      if (!alvo) return;
      const d = alvo.dataset;
      const registro = (chave) => this.registros.find((r) => `${r.category}:${r.id}` === chave);
      if (d.homeTab) this.setTab(d.homeTab);
      else if (d.recentFilter) {
        this.filtroRecentes = d.recentFilter;
        this.mostrarRecentes = 12;
        this.renderAba();
      } else if (d.maisRecentes !== undefined) {
        this.mostrarRecentes += 24;
        this.renderAba();
      } else if (d.openUrl) api.openUrl(d.openUrl).catch((err) => showToast(`Não foi possível abrir o link: ${err}`, "error"));
      else if (d.homeNewCat) this.cb.onCreateInCategory?.(d.homeNewCat);
      else if (d.homeTool) this.cb.onOpenTool?.(d.homeTool);
      else if (d.peek) this.cb.onPreviewRecord?.(registro(d.peek));
      else if (d.anexar) this.cb.onOpenPendencias?.(d.anexar);
      else if (d.registro) this.cb.onOpenRecentRecord?.(registro(d.registro));
      else if (d.homeCat) this.cb.onNavigateCategory?.(d.homeCat);
      else this.acao(d.homeAction);
    });
  }

  acao(nome) {
    const mapa = {
      xml: "onOpenXmlImport", doi: "onOpenNewFromDoi", pdf: "onOpenNewFromPdf", batch: "onOpenBatchImport",
      report: "onOpenReport", linker: "onOpenLinker", charts: "onOpenCharts", backup: "onOpenBackup",
      tools: "onOpenTools", pendencias: "onOpenPendencias", subfolders: "onOpenSubfolders", settings: "onOpenSettings",
    };
    this.cb[mapa[nome]]?.();
  }

  async show() {
    // o total de pendências confere os arquivos no disco; vem junto para a tela não mudar depois
    const [perfil, todos, pendencias] = await Promise.all([
      api.getSetting("profile").catch(() => null)
        .then((salvo) => salvo?.values || api.getLattesProfile().catch(() => null)),
      api.getAllRecords().catch(() => null),
      api.scanPendencias().catch(() => null),
    ]);
    if (!todos) {
      this.el.innerHTML = `<div class="hm-wrap"><div class="hm-vazio"><p>Não foi possível ler os registros.</p><button type="button" class="btn btn-primary" id="hm-de-novo">Tentar de novo</button></div></div>`;
      this.el.querySelector("#hm-de-novo").addEventListener("click", () => this.show());
      return;
    }
    this.perfil = perfil || {};
    this.porCategoria = todos;
    this.pendencias = pendencias;
    this.registros = Object.entries(todos)
      .flatMap(([cat, lista]) => (lista || []).map((r) => ({ ...r, category: cat })))
      .sort((a, b) => ordemDoLog(b.log).localeCompare(ordemDoLog(a.log)) || Number(b.id) - Number(a.id));

    const nome = String(this.perfil.nome || "").trim().split(/\s+/)[0];
    this.cb.onTitle?.(nome ? `Olá, ${nome}` : "Início");

    this.el.innerHTML = `
      <div class="hm-wrap">
        <div class="hm-tabs" role="tablist" aria-label="Seções da tela inicial">
          ${ABAS.map(([id, ico, t]) => {
            const on = id === this.activeTab;
            return `<button type="button" role="tab" id="hm-tab-${id}" aria-controls="hm-painel" aria-selected="${on}" tabindex="${on ? 0 : -1}" class="hm-tab ${on ? "active" : ""}" data-home-tab="${id}">${icone(ico)}<span>${t}</span></button>`;
          }).join("")}
        </div>
        <div id="hm-painel" class="hm-painel" role="tabpanel"></div>
      </div>`;
    this.renderAba();
  }

  renderAba() {
    const painel = this.el.querySelector("#hm-painel");
    if (!painel) return;
    painel.setAttribute("aria-labelledby", `hm-tab-${this.activeTab}`);
    painel.innerHTML = {
      overview: () => this.visaoGeral(),
      stats: () => this.estatisticas(),
      shortcuts: () => this.atalhos(),
      categories: () => this.categorias(),
      recent: () => this.recentes(),
    }[this.activeTab]();
  }

  // ---------- visão geral ----------
  visaoGeral() {
    const total = this.registros.length;
    if (!total) {
      return `<div class="hm-vazio">
        <h2>Traga seu currículo do Lattes</h2>
        <p>Com o XML do CNPq, seus registros aparecem aqui e você passa a anexar os comprovantes de cada um.</p>
        <button type="button" class="btn btn-primary" data-home-action="xml">Importar XML do Lattes</button>
      </div>`;
    }
    const pedem = this.registros.filter((r) => pedeComprovante(r.category, r));
    const comPdf = pedem.filter(temArquivo).length;
    const soLink = pedem.filter(comLink).length;
    const semNada = pedem.filter((r) => !temArquivo(r) && !comLink(r)).sort((a, b) => (Number(b.ano) || 0) - (Number(a.ano) || 0) || a.category.localeCompare(b.category) || a.id - b.id);
    const prods = this.porCategoria.producoes || [];
    const anos = periodo(this.registros);
    const nPend = this.pendencias?.registros_com_pendencia;

    const kpi = (titulo, valor, sub, acao, texto) => `
      <button type="button" class="hm-kpi" ${acao}>
        <span class="hm-kpi-lbl">${titulo}</span>
        <b>${valor}</b>
        <span class="hm-kpi-sub">${sub}</span>
        <span class="hm-link">${texto}</span>
      </button>`;

    const porCat = Object.keys(CATEGORY_SCHEMAS)
      .map((c) => {
        const l = pedem.filter((r) => r.category === c);
        return { c, n: l.length, pdf: l.filter(temArquivo).length, link: l.filter(comLink).length };
      })
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n);

    return `
      <section class="hm-kpis" aria-label="Resumo">
        ${kpi("Registros", num(total), anos ? `de ${anos[0]} a ${anos[1]}` : "", 'data-home-action="charts"', "Ver indicadores")}
        ${kpi("Com PDF", num(comPdf), `de ${num(pedem.length)}${soLink ? `, e ${num(soLink)} só com link` : ""}`, 'data-home-action="linker"', "Vincular em lote")}
        ${nPend == null ? "" : kpi("Com pendência", num(nPend), `de ${plural(total, "registro", "registros")}`, 'data-home-action="pendencias"', nPend ? "Resolver pendências" : "Ver lista")}
        ${kpi("Produções", num(prods.length), prods.length ? `${num(prods.filter(linkComprovante).length)} com DOI ou link` : "", 'data-home-cat="producoes"', "Abrir produções")}
      </section>
      <div class="hm-dupla">
        <section class="hm-panel">
          <header><h2>Sem comprovante</h2>${semNada.length ? `<button type="button" class="hm-link" data-home-action="pendencias">Ver ${semNada.length === 1 ? "o item" : `os ${num(semNada.length)}`}</button>` : ""}</header>
          ${semNada.length
            ? `<ul class="hm-lista">${semNada.slice(0, 6).map((r) => `
              <li><button type="button" class="hm-linha" data-anexar="${escapeHtml(`${r.category}:${r.id}`)}">
                <span class="hm-ano">${r.ano || ""}</span><span class="hm-corta" title="${escapeHtml(rotulo(r))}">${escapeHtml(rotulo(r))}</span><span class="hm-link">Anexar</span>
              </button></li>`).join("")}</ul>`
            : `<p class="hm-nota">Todos os registros que pedem comprovante têm PDF ou link.</p>`}
        </section>
        <section class="hm-panel">
          <header><h2>Comprovantes por categoria</h2><span class="hm-legenda"><i class="pdf"></i>PDF<i class="link"></i>Só link</span></header>
          <ul class="hm-lista">${porCat.map(({ c, n, pdf, link }) => `
            <li><button type="button" class="hm-linha hm-barra-linha" data-home-cat="${escapeHtml(c)}" title="${pdf} com PDF, ${link} só com link, ${n - pdf - link} sem comprovante">
              <span class="hm-corta">${escapeHtml(nomeCat(c))}</span>
              <span class="hm-barra"><i class="pdf" style="width:${(pdf / n) * 100}%"></i><i class="link" style="width:${(link / n) * 100}%"></i></span>
              <span class="hm-fracao">${num(pdf)} de ${num(n)}</span>
            </button></li>`).join("")}</ul>
        </section>
      </div>`;
  }

  // ---------- estatísticas ----------
  estatisticas() {
    const anos = periodo(this.registros);
    const porAno = new Map();
    for (const r of this.registros) if (r.ano) porAno.set(Number(r.ano), (porAno.get(Number(r.ano)) || 0) + 1);
    const inicio = anos ? Math.max(anos[0], anos[1] - 14) : 0;
    const faixa = anos ? Array.from({ length: anos[1] - inicio + 1 }, (_, i) => inicio + i) : [];
    const maior = Math.max(1, ...faixa.map((y) => porAno.get(y) || 0));

    const prods = this.porCategoria.producoes || [];
    const estratos = new Map();
    for (const r of prods) {
      const q = String(r.qualis || "").trim().toUpperCase();
      if (q) estratos.set(q, (estratos.get(q) || 0) + 1);
    }
    const semQualis = prods.filter((r) => /^artigo/i.test(r.tipo || "") && !String(r.qualis || "").trim()).length;
    const semLink = prods.filter((r) => !linkComprovante(r)).length;
    const n = this.pendencias?.por_tipo || {};
    const completar = [
      [n.sem_comprovante, "sem PDF nem link", 'data-home-action="pendencias"', "Resolver"],
      [n.arquivo_ausente, "com arquivo ausente no disco", 'data-home-tool="invalid_proofs"', "Corrigir"],
      [semLink, semLink === 1 ? "produção sem DOI ou link" : "produções sem DOI ou link", 'data-home-tool="dois"', "Extrair DOIs"],
      [semQualis, semQualis === 1 ? "artigo sem Qualis" : "artigos sem Qualis", 'data-home-tool="qualis"', "Completar"],
    ].filter(([q]) => q);

    const disc = this.porCategoria.disciplinas || [];
    const horas = disc.reduce((s, r) => s + (Number(r.horas) || 0), 0);
    const alunos = disc.reduce((s, r) => s + (Number(r.alunos) || 0), 0);

    return `
      <section class="hm-panel">
        <header><h2>Registros por ano</h2><button type="button" class="hm-link" data-home-action="charts">Ver indicadores</button></header>
        ${faixa.length
          ? `<div class="hm-anos" role="img" aria-label="${faixa.map((y) => `${y}: ${porAno.get(y) || 0}`).join(", ")}">
              ${faixa.map((y) => {
                const q = porAno.get(y) || 0;
                return `<div class="hm-ano-col" title="${y}: ${plural(q, "registro", "registros")}"><div><span>${q || ""}</span><i style="--q:${q / maior}"></i></div><small>${y}</small></div>`;
              }).join("")}
            </div>`
          : `<p class="hm-nota">Registros com ano aparecem aqui, em ordem.</p>`}
      </section>
      <div class="hm-dupla">
        ${completar.length ? `<section class="hm-panel">
          <header><h2>Para completar</h2></header>
          <ul class="hm-lista">${completar.map(([q, t, acao, texto]) => `<li><button type="button" class="hm-linha" ${acao}><b class="hm-ano">${num(q)}</b><span class="hm-corta">${t}</span><span class="hm-link">${texto}</span></button></li>`).join("")}</ul>
        </section>` : ""}
        ${estratos.size ? `<section class="hm-panel">
          <header><h2>Qualis das produções</h2></header>
          <ul class="hm-lista">${[...estratos].sort((a, b) => a[0].localeCompare(b[0])).map(([q, c]) => `<li class="hm-linha hm-barra-linha"><span>${escapeHtml(q)}</span><span class="hm-barra"><i class="pdf" style="width:${(c / prods.length) * 100}%"></i></span><span class="hm-fracao">${num(c)} de ${num(prods.length)}</span></li>`).join("")}</ul>
        </section>` : ""}
        ${disc.length ? `<section class="hm-panel">
          <header><h2>Ensino</h2></header>
          <p class="hm-nota">${plural(disc.length, "disciplina", "disciplinas")}, ${num(horas)} horas${alunos ? ` e ${num(alunos)} alunos` : ""}</p>
        </section>` : ""}
      </div>`;
  }

  // ---------- atalhos ----------
  atalhos() {
    const orcid = this.perfil.orcid && (String(this.perfil.orcid).startsWith("http") ? this.perfil.orcid : `https://orcid.org/${this.perfil.orcid}`);
    const lattes = this.perfil.lattes_url;
    const portais = [
      ...(lattes && lattes !== "https://lattes.cnpq.br/" ? [["Meu currículo Lattes", lattes]] : []),
      ...PORTAIS.map(([t, u]) => (t === "ORCID" && orcid ? ["Meu ORCID", orcid] : [t, u])),
    ];
    return `
      <div class="hm-dupla">
        ${ATALHOS.map((g) => `<section class="hm-panel">
          <header><h2>${g.titulo}</h2></header>
          <ul class="hm-lista">${g.itens.map(([k, id, t, d]) => `<li><button type="button" class="hm-linha hm-atalho" data-home-${k}="${id}"><span>${t}</span><small>${d}</small>${icone("right", 16)}</button></li>`).join("")}</ul>
        </section>`).join("")}
        <section class="hm-panel">
          <header><h2>Portais acadêmicos</h2></header>
          <ul class="hm-lista">${portais.map(([t, u]) => `<li><button type="button" class="hm-linha hm-atalho" data-open-url="${escapeHtml(u)}"><span>${escapeHtml(t)}</span><small>${escapeHtml(u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0])}</small>${icone("external", 16)}</button></li>`).join("")}</ul>
        </section>
        <section class="hm-panel hm-so-teclado">
          <header><h2>Atalhos de teclado</h2></header>
          <ul class="hm-lista">${DICAS.map(([k, t]) => `<li class="hm-linha hm-tecla"><kbd>${k}</kbd><span>${t}</span></li>`).join("")}</ul>
        </section>
      </div>`;
  }

  // ---------- categorias ----------
  categorias() {
    const linhas = Object.keys(CATEGORY_SCHEMAS)
      .filter((c) => !CATEGORY_SCHEMAS[c].legacy)
      .map((c) => {
        const lista = this.porCategoria[c] || [];
        const pedem = lista.filter((r) => pedeComprovante(c, r));
        return { c, n: lista.length, pedem: pedem.length, pdf: pedem.filter(temArquivo).length, link: pedem.filter(comLink).length, anos: periodo(lista) };
      });
    const linha = ({ c, n, pedem, pdf, link, anos }) => `
      <li class="hm-cat">
        <button type="button" class="hm-linha" data-home-cat="${escapeHtml(c)}">
          ${iconeCategoria(CATEGORY_SCHEMAS[c].icon)}
          <span class="hm-corta">${escapeHtml(nomeCat(c))}</span>
          <span class="hm-cat-anos">${anos ? (anos[0] === anos[1] ? anos[0] : `${anos[0]} a ${anos[1]}`) : ""}</span>
          <span class="hm-barra">${pedem ? `<i class="pdf" style="width:${(pdf / pedem) * 100}%"></i><i class="link" style="width:${(link / pedem) * 100}%"></i>` : ""}</span>
          <span class="hm-fracao">${pedem ? `${num(pdf)} de ${num(pedem)} com PDF` : n ? plural(n, "registro", "registros") : ""}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-sm" data-home-new-cat="${escapeHtml(c)}" title="Novo registro em ${escapeHtml(nomeCat(c))}">Novo</button>
      </li>`;
    const cheias = linhas.filter((x) => x.n);
    const vazias = linhas.filter((x) => !x.n);
    return `
      <section class="hm-panel">
        <header><h2>Com registros</h2><span class="hm-acoes"><button type="button" class="hm-link" data-home-action="subfolders">Subpastas</button><button type="button" class="hm-link" data-home-action="settings">Editar categorias</button></span></header>
        ${cheias.length ? `<ul class="hm-lista">${cheias.map(linha).join("")}</ul>` : `<p class="hm-nota">Importe o XML do Lattes para preencher as categorias.</p>`}
      </section>
      ${vazias.length ? `<section class="hm-panel"><header><h2>Vazias</h2></header><ul class="hm-lista">${vazias.map(linha).join("")}</ul></section>` : ""}`;
  }

  // ---------- recentes ----------
  recentes() {
    const f = this.filtroRecentes;
    const lista = this.registros.filter((r) => (f === "with_file" ? temArquivo(r) : f === "pending" ? !temArquivo(r) && pedeComprovante(r.category, r) : true));
    const botao = (k, t) => `<button type="button" class="${f === k ? "on" : ""}" aria-pressed="${f === k}" data-recent-filter="${k}">${t}</button>`;
    return `
      <section class="hm-panel">
        <header><h2>Últimas alterações</h2><div class="seg" role="group" aria-label="Filtrar">${botao("all", "Todos")}${botao("with_file", "Com PDF")}${botao("pending", "Sem PDF")}</div></header>
        ${lista.length
          ? `<ul class="hm-lista">${lista.slice(0, this.mostrarRecentes).map((r) => {
              const chave = escapeHtml(`${r.category}:${r.id}`);
              return `<li class="hm-cat">
                <button type="button" class="hm-linha hm-recente" data-registro="${chave}">
                  <span class="hm-ano">${r.ano || ""}</span>
                  <span class="hm-dois"><span class="hm-corta">${escapeHtml(rotulo(r))}</span><small>${escapeHtml(nomeCat(r.category))}${r.tipo ? `, ${escapeHtml(r.tipo)}` : ""}</small></span>
                  <span class="hm-fracao">${dataDoLog(r.log)}</span>
                </button>
                ${temArquivo(r) ? `<button type="button" class="ibtn" data-peek="${chave}" title="Ver comprovante" aria-label="Ver comprovante">${icone("eye")}</button>` : `<span class="ibtn-vazio"></span>`}
              </li>`;
            }).join("")}</ul>
            ${lista.length > this.mostrarRecentes ? `<button type="button" class="hm-link hm-mais" data-mais-recentes>Mostrar mais</button>` : ""}`
          : `<p class="hm-nota">${f === "with_file" ? "Registros com PDF anexado aparecem aqui." : "Nenhum registro sem PDF."}</p>`}
      </section>`;
  }
}
