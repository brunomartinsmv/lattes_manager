// Indicadores em SVG, sem dependências externas

import { api } from "../api.js";
import { CATEGORY_SCHEMAS, escapeHtml, showToast, pedeComprovante, temArquivo } from "../utils.js";
import { dicaSegura } from "./tools/chartTip.js";
import { PALETTE, SERIES, QUALIS_ORDER, arc } from "../paleta.js";


const label = (k) => CATEGORY_SCHEMAS[k]?.group || k;
const fmt = (n) => Number(n).toLocaleString("pt-BR");

export class ChartsView {
  constructor({ container }) {
    this.container = container;
    this.data = null;
    this.hidden = new Set(["dadosgerais"]);
    this.from = null;
    this.to = null;
    this.tip = document.createElement("div");
    this.tip.className = "chart-tip";
    document.body.appendChild(this.tip);
  }

  async show() {
    this.container.innerHTML = `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`;
    try {
      this.data = await api.getAllRecords();
    } catch (e) {
      showToast(`Erro ao carregar dados: ${e}`, "error");
      return;
    }
    try {
      this.scholarConfig = await api.getScholarConfig();
    } catch (_) {
      this.scholarConfig = null;
    }
    const years = this.allYears();
    if (this.from == null) {
      this.from = years[0];
      this.to = years[years.length - 1];
    }
    this.render();
  }

  allYears() {
    const s = new Set();
    for (const recs of Object.values(this.data || {})) for (const r of recs) if (r.ano > 1950 && r.ano < 2100) s.add(r.ano);
    // anos sem registro também entram, para o eixo do tempo ficar proporcional
    const anos = [...s];
    if (!anos.length) return [];
    const min = Math.min(...anos);
    return Array.from({ length: Math.max(...anos) - min + 1 }, (_, i) => min + i);
  }

  inRange(r) {
    return r.ano >= this.from && r.ano <= this.to;
  }

  cats() {
    return Object.keys(CATEGORY_SCHEMAS).filter((c) => !this.hidden.has(c) && this.data?.[c]?.length);
  }

  render() {
    const years = this.allYears();
    const range = years.filter((y) => y >= this.from && y <= this.to);
    const cats = this.cats();
    const d = this.data;
    const recsOf = (c) => (d[c] || []).filter((r) => this.inRange(r));

    const total = cats.reduce((a, c) => a + recsOf(c).length, 0);
    const prods = recsOf("producoes");
    const tipoCat = this.tipoCat || (d.producoes?.length ? "producoes" : Object.keys(CATEGORY_SCHEMAS).find((c) => d[c]?.length));
    const artigos = prods.filter((r) => /artigo/i.test(r.tipo || ""));
    const allR = cats.flatMap(recsOf);
    const pedem = cats.flatMap((c) => recsOf(c).filter((r) => pedeComprovante(c, r)));
    const withFile = pedem.filter(temArquivo).length;
    const perYear = {};
    for (const r of allR) perYear[r.ano] = (perYear[r.ano] || 0) + 1;
    const best = Object.entries(perYear).sort((a, b) => b[1] - a[1])[0];
    const last5 = range.slice(-5);
    const art5 = artigos.filter((r) => last5.includes(r.ano)).length / Math.max(1, last5.length);
    const topQ = prods.filter((r) => ["A1", "A2"].includes((r.qualis || "").toUpperCase())).length;

    // Google Scholar & citações
    const scCfg = this.scholarConfig;
    const prodsWithCitations = (d.producoes || []).filter((r) => (r.citations || 0) > 0);
    const hasScholar =
      (scCfg && ((scCfg.total_citations || 0) > 0 || (scCfg.graph && scCfg.graph.length > 0))) ||
      prodsWithCitations.length > 0;
    const totalCitations = scCfg?.total_citations ?? prodsWithCitations.reduce((acc, r) => acc + (r.citations || 0), 0);

    this.kpiRows = [
      ["Período", `${range[0] ?? ""} a ${range[range.length - 1] ?? ""}`],
      ["Registros no período", total],
      ["Produções", prods.length],
      ["Artigos publicados", artigos.length],
      [`Artigos por ano (últimos ${last5.length} anos)`, Number(art5.toFixed(2))],
      ["Produções Qualis A1 + A2", topQ],
      ...(hasScholar
        ? [
            ["Citações Google Scholar", totalCitations],
            ...(scCfg?.h_index != null ? [["Índice H (Google Scholar)", scCfg.h_index]] : []),
            ...(scCfg?.i10_index != null ? [["Índice i10 (Google Scholar)", scCfg.i10_index]] : []),
          ]
        : []),
      ["Ano mais produtivo", best ? `${best[0]} (${best[1]} registros)` : ""],
      ["Registros com PDF", withFile],
      ["% com PDF", allR.length ? Math.round((withFile / allR.length) * 100) : 0],
    ];
    this.ctx = { range, cats, recsOf, prods, hasScholar, scCfg };

    const temQualis = prods.some((r) => String(r.qualis || "").trim());
    this.container.innerHTML = `
      <div class="dash">
        <section class="dash-hero">
          <div class="hero-controls">
            <label>De <select id="ch-from">${years.map((y) => `<option ${y === this.from ? "selected" : ""}>${y}</option>`).join("")}</select></label>
            <label>Até <select id="ch-to">${years.map((y) => `<option ${y === this.to ? "selected" : ""}>${y}</option>`).join("")}</select></label>
            <div class="seg">
              ${[["Tudo", 0], ["10 anos", 10], ["5 anos", 5]]
                .filter(([, n]) => !n || years[years.length - 1] - n + 1 > years[0])
                .map(([t, n]) => {
                  const ativo = this.to === years[years.length - 1] && this.from === (n ? this.to - n + 1 : years[0]);
                  return `<button type="button" data-span="${n}" class="${ativo ? "on" : ""}">${t}</button>`;
                }).join("")}
            </div>
          </div>
          <div class="hero-export">
            <button type="button" class="btn btn-secondary btn-sm" data-exp="xlsx">Baixar Excel</button>
            <button type="button" class="btn btn-secondary btn-sm" data-exp="html">Baixar HTML</button>
            <button type="button" class="btn btn-secondary btn-sm" data-exp="print">Imprimir</button>
          </div>
          <div class="cat-chips">
            ${Object.keys(CATEGORY_SCHEMAS)
              .filter((c) => d[c]?.length)
              .map(
                (c) => `<button class="cat-chip ${this.hidden.has(c) ? "off" : ""}" data-cat="${c}" style="--c:${PALETTE[c]}">
                <i></i>${escapeHtml(label(c))}<b>${fmt(recsOf(c).length)}</b></button>`
              )
              .join("")}
          </div>
        </section>

        <section class="kpis">
          ${this.kpi("Registros", fmt(total), best ? `${fmt(best[1])} em ${best[0]}, o maior ano` : "")}
          ${this.kpi("Produções", fmt(prods.length))}
          ${artigos.length ? this.kpi("Artigos", fmt(artigos.length), `${fmt(Number(art5.toFixed(1)))} por ano nos últimos ${last5.length}`) : ""}
          ${hasScholar ? this.kpi("Citações no Google Scholar", fmt(totalCitations), scCfg?.h_index != null ? `Índice h ${scCfg.h_index}, i10 ${scCfg.i10_index ?? 0}` : `${prodsWithCitations.length} artigos citados`) : ""}
          ${topQ ? this.kpi("Qualis A1 ou A2", fmt(topQ), `de ${fmt(prods.length)} produções`) : ""}
          ${this.kpi("Com PDF", fmt(withFile), `de ${fmt(pedem.length)}`)}
        </section>

        <section class="grid-2">
          <div class="card card-wide"><div class="card-h"><h3>Registros por ano</h3></div><div id="ch-stack" class="chart"></div></div>
          <div class="card"><div class="card-h"><h3>Por categoria</h3></div><div id="ch-donut" class="chart"></div></div>
        </section>

        ${prods.length ? `<section class="grid-2 ${temQualis ? "" : "uma"}">
          <div class="card card-wide"><div class="card-h"><h3>Produções por tipo e ano</h3></div><div id="ch-area" class="chart"></div></div>
          ${temQualis ? `<div class="card"><div class="card-h"><h3>Qualis</h3></div><div id="ch-qualis" class="chart"></div></div>` : ""}
        </section>` : ""}

        ${hasScholar ? `
        <section class="grid-2">
          <div class="card card-wide">
            <div class="card-h">
              <h3>Citações por ano (Google Scholar)</h3>
              ${scCfg?.author_name ? `<span>Perfil de ${escapeHtml(scCfg.author_name)}</span>` : ""}
            </div>
            <div id="ch-scholar-citations" class="chart"></div>
          </div>
          <div class="card">
            <div class="card-h">
              <h3>Artigos mais citados</h3>
            </div>
            <div id="ch-top-cited" class="chart"></div>
          </div>
        </section>` : ""}

        <section class="grid-2">
          <div class="card card-wide"><div class="card-h"><h3>Categorias por ano</h3></div><div id="ch-heat" class="chart"></div></div>
          <div class="card"><div class="card-h"><h3>Crescimento acumulado</h3></div><div id="ch-cum" class="chart"></div></div>
        </section>

        <section class="grid-2">
          <div class="card"><div class="card-h"><h3>Periódicos e eventos</h3></div><div id="ch-journals" class="chart"></div></div>
          <div class="card"><div class="card-h"><h3>Tipos por categoria</h3>
            <select id="ch-tipo-cat" class="select-filter">${Object.keys(CATEGORY_SCHEMAS).filter((c) => d[c]?.length).map((c) => `<option value="${c}" ${c === tipoCat ? "selected" : ""}>${escapeHtml(label(c))}</option>`).join("")}</select></div>
            <div id="ch-tipos" class="chart"></div></div>
        </section>
      </div>`;

    this.bind(years);
    this.drawStack(range, cats, recsOf);
    this.drawDonut(cats, recsOf);
    if (prods.length) this.drawArea(range, prods);
    if (temQualis) this.drawQualis(prods);
    if (hasScholar) {
      this.drawScholarCitations(range, scCfg, prods);
      this.drawTopCited(prods);
    }
    this.drawHeat(range, cats, recsOf);
    this.drawCum(range, allR);
    this.drawJournals(prods);
    this.drawTipos(recsOf(tipoCat));
  }

  kpi(titulo, valor, sub = "") {
    return `<div class="kpi"><div class="kpi-title">${escapeHtml(titulo)}</div><div class="kpi-value">${valor}</div>${sub ? `<div class="kpi-sub">${escapeHtml(sub)}</div>` : ""}</div>`;
  }

  bind(years) {
    const c = this.container;
    c.querySelectorAll("[data-exp]").forEach((b) =>
      b.addEventListener("click", () => ({ xlsx: () => this.exportXlsx(), html: () => this.exportHtml(), print: () => this.printDash() })[b.dataset.exp]())
    );
    c.querySelector("#ch-from").addEventListener("change", (e) => {
      this.from = Number(e.target.value);
      if (this.from > this.to) this.to = this.from;
      this.render();
    });
    c.querySelector("#ch-to").addEventListener("change", (e) => {
      this.to = Number(e.target.value);
      if (this.to < this.from) this.from = this.to;
      this.render();
    });
    c.querySelectorAll("[data-span]").forEach((b) =>
      b.addEventListener("click", () => {
        const n = Number(b.dataset.span);
        this.to = years[years.length - 1];
        this.from = n ? Math.max(years[0], this.to - n + 1) : years[0];
        this.render();
      })
    );
    c.querySelectorAll("[data-cat]").forEach((b) =>
      b.addEventListener("click", () => {
        const k = b.dataset.cat;
        this.hidden.has(k) ? this.hidden.delete(k) : this.hidden.add(k);
        this.render();
      })
    );
    c.querySelector("#ch-tipo-cat").addEventListener("change", (e) => {
      this.tipoCat = e.target.value;
      const recs = (this.data[this.tipoCat] || []).filter((r) => this.inRange(r));
      this.drawTipos(recs);
    });
  }

  // ---------- exportação ----------
  stamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /** Planilhas com os dados sumarizados do período/categorias selecionados. */
  buildSheets() {
    const { range, cats, recsOf, prods } = this.ctx;
    const all = cats.flatMap((c) => recsOf(c).map((r) => [c, r]));
    const period = `${this.from}–${this.to}`;
    const sheets = [];
    sheets.push({ name: "Resumo", title: `Indicadores do currículo, ${period}`, columns: ["Indicador", "Valor"], rows: this.kpiRows.map(([k, v]) => [k, v]) });
    sheets.push({
      name: "Ano x Categoria",
      title: `Registros por ano e categoria, ${period}`,
      columns: ["Ano", ...cats.map(label), "Total"],
      rows: [
        ...range.map((y) => {
          const v = cats.map((c) => recsOf(c).filter((r) => r.ano === y).length);
          return [y, ...v, v.reduce((a, b) => a + b, 0)];
        }),
        ["Total", ...cats.map((c) => recsOf(c).length), all.length],
      ],
    });
    const tipoRows = [];
    for (const c of cats) {
      const cnt = count(recsOf(c), (r) => r.tipo || "Sem tipo");
      for (const [t, n] of Object.entries(cnt).sort((a, b) => b[1] - a[1])) tipoRows.push([label(c), t, n, ...range.map((y) => recsOf(c).filter((r) => (r.tipo || "Sem tipo") === t && r.ano === y).length)]);
    }
    sheets.push({ name: "Tipos", title: "Registros por categoria e tipo", columns: ["Categoria", "Tipo", "Total", ...range.map(String)], rows: tipoRows });
    const q = count(prods.filter((r) => r.qualis && r.qualis.trim()), (r) => r.qualis.trim().toUpperCase());
    const qk = [...QUALIS_ORDER.filter((k) => q[k]), ...Object.keys(q).filter((k) => !QUALIS_ORDER.includes(k))];
    const qt = qk.reduce((a, k) => a + q[k], 0);
    sheets.push({ name: "Qualis", title: "Produções por estrato Qualis", columns: ["Estrato", "Produções", "%", ...range.map(String)], rows: qk.map((k) => [k, q[k], Number(((q[k] / qt) * 100).toFixed(1)), ...range.map((y) => prods.filter((r) => (r.qualis || "").trim().toUpperCase() === k && r.ano === y).length)]) });
    const js = {};
    for (const r of prods) {
      if (!r.journal || !r.journal.trim()) continue;
      const k = r.journal.trim();
      js[k] ||= { n: 0, q: "", ano: 0, anos: new Set() };
      js[k].n++;
      js[k].anos.add(r.ano);
      if ((r.ano || 0) >= js[k].ano && r.qualis) { js[k].q = r.qualis.toUpperCase(); js[k].ano = r.ano; }
    }
    sheets.push({ name: "Periódicos", title: "Periódicos, livros e eventos", columns: ["Periódico / evento", "Produções", "Qualis mais recente", "Anos"], rows: Object.entries(js).sort((a, b) => b[1].n - a[1].n).map(([j, o]) => [j, o.n, o.q, [...o.anos].filter(Boolean).sort().join(", ")]) });

    const citedProds = prods.filter((r) => (r.citations || 0) > 0).sort((a, b) => (b.citations || 0) - (a.citations || 0));
    if (citedProds.length > 0) {
      sheets.push({
        name: "Citações",
        title: `Produções com Citações (Google Scholar), ${period}`,
        columns: ["Título", "Ano", "Tipo", "Periódico / Evento", "Qualis", "Citações", "DOI / Identificador"],
        rows: citedProds.map((r) => [
          r.titulo || "",
          r.ano ?? null,
          r.tipo || "",
          r.journal || "",
          r.qualis || "",
          r.citations || 0,
          /^10\./.test(r.identifier || "") ? r.identifier : r.url || "",
        ]),
      });
    }

    sheets.push({
      name: "Registros",
      title: `Todos os registros do período, ${period}`,
      columns: ["Categoria", "Ano", "Tipo", "Título / descrição", "Detalhe", "Periódico / evento", "Qualis", "Citações", "DOI", "Comprovante", "Arquivo"],
      rows: all
        .sort((a, b) => (b[1].ano || 0) - (a[1].ano || 0))
        .map(([c, r]) => [
          label(c),
          r.ano ?? null,
          r.tipo || "",
          r.titulo || r.disciplina || r.descricao || "",
          [r.aluno, r.curso, r.titulo && r.descricao ? r.descricao : null, r.horas ? `${r.horas} h` : null].filter(Boolean).join(" · "),
          r.journal || "",
          r.qualis || "",
          r.citations ?? "",
          /^10\./.test(r.identifier || "") ? r.identifier : "",
          r.path ? "sim" : "não",
          r.path || "",
        ]),
    });
    return sheets;
  }

  async exportXlsx() {
    try {
      const target = await api.selectSavePath(`Indicadores_Lattes_${this.from}-${this.to}_${this.stamp()}.xlsx`, "xlsx");
      if (!target) return;
      const saved = await api.exportXlsx(this.buildSheets());
      showToast(`Planilha salva: ${saved.split(/[\\/]/).pop()}`, "success", 4500);
      api.revealInExplorer(saved).catch(() => {});
    } catch (e) {
      showToast(`Falha ao exportar: ${e}`, "error", 6000);
    }
  }

  /** Página HTML autônoma com o painel (estilos embutidos, abre em qualquer navegador). */
  async exportHtml() {
    try {
      const target = await api.selectSavePath(`Dashboard_Lattes_${this.from}-${this.to}_${this.stamp()}.html`, "html");
      if (!target) return;
      let css = "";
      for (const sh of document.styleSheets) {
        try {
          for (const r of sh.cssRules) css += r.cssText + "\n";
        } catch {}
      }
      const dash = this.container.querySelector(".dash").cloneNode(true);
      dash.querySelectorAll(".hero-controls, .hero-export").forEach((e) => e.remove());
      dash.querySelectorAll("select").forEach((s) => s.replaceWith(Object.assign(document.createElement("b"), { textContent: s.selectedOptions[0]?.textContent || "" })));
      const version = await api.getAppVersion().catch(() => "");
      const root = document.documentElement;
      const html = `<!doctype html><html lang="pt-BR" data-theme="${root.dataset.theme || "light"}" style="${escapeHtml(root.getAttribute("style") || "")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Indicadores do Currículo Lattes, ${this.from} a ${this.to}</title><style>${css}
body{overflow:auto!important;height:auto!important;background:var(--app-bg)} .dash{max-width:1280px;margin:0 auto;padding:24px} .export-foot{max-width:1280px;margin:0 auto 32px;padding:0 24px;color:var(--text-muted);font:12px system-ui}
*{animation:none!important} .grow,.slice,.cell,.hb-fill,.line{opacity:1!important;transform:none!important;stroke-dashoffset:0!important;width:var(--w)}</style></head>
<body>${dash.outerHTML}<div class="export-foot">Gerado com Lattes Manager v${escapeHtml(version)} em ${new Date().toLocaleString("pt-BR")}</div></body></html>`;
      const saved = await api.writeReport(new TextEncoder().encode(html));
      showToast(`Dashboard salvo: ${saved.split(/[\\/]/).pop()}`, "success", 4500);
      api.revealInExplorer(saved).catch(() => {});
    } catch (e) {
      showToast(`Falha ao salvar o dashboard: ${e}`, "error", 6000);
    }
  }

  printDash() {
    document.body.classList.add("print-dash");
    const done = () => {
      document.body.classList.remove("print-dash");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 50);
  }

  // ---------- tooltip ----------
  attachTip(root) {
    root.querySelectorAll("[data-tip]").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        this.tip.innerHTML = dicaSegura(el.getAttribute("data-tip"));
        this.tip.style.opacity = "1";
        const w = this.tip.offsetWidth;
        const x = e.clientX + 14 + w > window.innerWidth ? e.clientX - w - 14 : e.clientX + 14;
        this.tip.style.transform = `translate(${x}px, ${e.clientY + 14}px)`;
      });
      el.addEventListener("mouseleave", () => (this.tip.style.opacity = "0"));
    });
  }

  empty(el) {
    el.innerHTML = `<div class="chart-empty">Sem dados no período</div>`;
  }

  // ---------- gráficos ----------
  drawStack(range, cats, recsOf) {
    const el = this.container.querySelector("#ch-stack");
    if (!range.length) return this.empty(el);
    const W = largura(el), H = 300, P = { l: 38, r: 10, t: 10, b: 28 };
    const rows = range.map((y) => {
      const o = { y, total: 0 };
      for (const c of cats) {
        o[c] = recsOf(c).filter((r) => r.ano === y).length;
        o.total += o[c];
      }
      return o;
    });
    const max = niceMax(Math.max(1, ...rows.map((r) => r.total)));
    const bw = (W - P.l - P.r) / rows.length;
    const sy = (v) => ((H - P.t - P.b) * v) / max;
    let s = gridY(W, H, P, max);
    rows.forEach((r, i) => {
      let acc = 0;
      const x = P.l + i * bw + bw * 0.15;
      const w = bw * 0.7;
      const tip = `<b>${r.y}</b>, ${r.total} registros<br>` + cats.filter((c) => r[c]).map((c) => `<i style="background:${PALETTE[c]}"></i>${escapeHtml(label(c))}: <b>${r[c]}</b>`).join("<br>");
      s += `<g class="bar-g" data-tip="${escapeHtml(tip)}">`;
      cats.forEach((c, ci) => {
        if (!r[c]) return;
        const h = sy(r[c]);
        const y = H - P.b - sy(acc) - h;
        s += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0, h - 1)}" rx="${ci === cats.length - 1 ? 3 : 1}" fill="${PALETTE[c]}"/>`;
        acc += r[c];
      });
      s += `<rect x="${P.l + i * bw}" y="${P.t}" width="${bw}" height="${H - P.t - P.b}" fill="transparent"/></g>`;
      const step = Math.ceil((rows.length * 42) / (W - P.l - P.r));
      if (i % step === 0) s += `<text class="eixo" x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${r.y}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="svg">${s}</svg>`;
    this.attachTip(el);
  }

  drawDonut(cats, recsOf) {
    const el = this.container.querySelector("#ch-donut");
    const parts = cats.map((c) => ({ c, n: recsOf(c).length })).filter((p) => p.n).sort((a, b) => b.n - a.n);
    const tot = parts.reduce((a, p) => a + p.n, 0);
    if (!tot) return this.empty(el);
    const R = 90, r = 58, cx = 110, cy = 110;
    let a0 = -Math.PI / 2, s = "";
    parts.forEach((p, i) => {
      const a1 = a0 + (p.n / tot) * Math.PI * 2;
      s += `<path class="slice" d="${arc(cx, cy, R, r, a0, a1 - (parts.length > 1 ? Math.min(0.012, (a1 - a0) * 0.3) : 0))}" fill="${PALETTE[p.c]}" data-tip="<b>${escapeHtml(label(p.c))}</b><br>${p.n} registros, ${((p.n / tot) * 100).toFixed(0)}%"/>`;
      a0 = a1;
    });
    s += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donut-n">${fmt(tot)}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="eixo">registros</text>`;
    const legend = parts
      .map((p) => `<div class="lg"><i style="background:${PALETTE[p.c]}"></i><span>${escapeHtml(label(p.c))}</span><b>${((p.n / tot) * 100).toFixed(0)}%</b></div>`)
      .join("");
    el.innerHTML = `<div class="donut-wrap"><svg viewBox="0 0 220 220" class="svg donut">${s}</svg><div class="legend">${legend}</div></div>`;
    this.attachTip(el);
  }

  drawArea(range, prods) {
    const el = this.container.querySelector("#ch-area");
    if (!range.length || !prods.length) return this.empty(el);
    const tipos = Object.entries(count(prods, (r) => r.tipo || "Outros")).sort((a, b) => b[1] - a[1]);
    const top = tipos.slice(0, 6).map((t) => t[0]);
    const key = (r) => (top.includes(r.tipo) ? r.tipo : "Outros");
    const series = [...top, ...(tipos.length > 6 ? ["Outros"] : [])];
    const W = largura(el), H = 280, P = { l: 38, r: 12, t: 10, b: 28 };
    const vals = series.map((t) => range.map((y) => prods.filter((r) => r.ano === y && key(r) === t).length));
    const max = niceMax(Math.max(1, ...vals.flat()));
    const sx = (i) => P.l + (range.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (range.length - 1));
    const sy = (v) => H - P.b - ((H - P.t - P.b) * v) / max;
    let s = gridY(W, H, P, max);
    vals.forEach((v, i) => {
      const pts = v.map((n, j) => [sx(j), sy(n)]);
      const line = `M${pts.map((p) => p.join(",")).join(" L")}`;
      s += `<path class="line" d="${line}" stroke="${SERIES[i]}" />`;
      pts.forEach(([x, y], j) => { if (v[j]) s += `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${SERIES[i]}"/>`; });
    });
    range.forEach((y, j) => {
      const tip = `<b>${y}</b><br>` + series.map((t, i) => (vals[i][j] ? `<i style="background:${SERIES[i]}"></i>${escapeHtml(t)}: <b>${vals[i][j]}</b>` : "")).filter(Boolean).join("<br>");
      const w = (W - P.l - P.r) / Math.max(1, range.length - 1);
      const x0 = Math.max(P.l, sx(j) - w / 2), x1 = Math.min(W - P.r, sx(j) + w / 2);
      s += `<rect class="hover-col" x="${x0}" y="${P.t}" width="${x1 - x0}" height="${H - P.t - P.b}" data-tip="${escapeHtml(tip || `<b>${y}</b><br>sem produções`)}"/>`;
      const step = Math.ceil((range.length * 42) / (W - P.l - P.r));
      if (j % step === 0) s += `<text class="eixo" x="${sx(j)}" y="${H - 8}" text-anchor="middle">${y}</text>`;
    });
    const legend = series.map((t, i) => `<div class="lg"><i style="background:${SERIES[i]}"></i><span>${escapeHtml(t)}</span></div>`).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="svg">${s}</svg><div class="legend legend-row">${legend}</div>`;
    this.attachTip(el);
  }

  drawQualis(prods) {
    const el = this.container.querySelector("#ch-qualis");
    const c = count(prods.filter((r) => r.qualis && r.qualis.trim()), (r) => r.qualis.trim().toUpperCase());
    const keys = [...QUALIS_ORDER.filter((q) => c[q]), ...Object.keys(c).filter((q) => !QUALIS_ORDER.includes(q))];
    if (!keys.length) return this.empty(el);
    const max = Math.max(...keys.map((k) => c[k]));
    const tot = keys.reduce((a, k) => a + c[k], 0);
    el.innerHTML = `<div class="hbars">${keys
      .map((k, i) => {
        return `<div class="hbar" data-tip="<b>Qualis ${escapeHtml(k)}</b><br>${c[k]} produções, ${((c[k] / tot) * 100).toFixed(0)}%">
          <span class="hb-l">${escapeHtml(k)}</span><div class="hb-track"><div class="hb-fill" style="--w:${(c[k] / max) * 100}%;background:var(--primary)"></div></div><b>${c[k]}</b></div>`;
      })
      .join("")}</div>`;
    this.attachTip(el);
  }

  drawHeat(range, cats, recsOf) {
    const el = this.container.querySelector("#ch-heat");
    if (!range.length || !cats.length) return this.empty(el);
    const W = Math.max(300, el.clientWidth || 760), L = W < 500 ? 92 : 130, T = 4, ch = 30;
    const cw = (W - L - 4) / range.length;
    const H = T + ch * cats.length + 24;
    const m = cats.map((c) => range.map((y) => recsOf(c).filter((r) => r.ano === y).length));
    const max = Math.max(1, ...m.flat());
    let s = "";
    cats.forEach((c, i) => {
      s += `<text class="eixo" x="${L - 8}" y="${T + i * ch + ch / 2 + 4}" text-anchor="end">${escapeHtml(label(c))}</text>`;
      range.forEach((y, j) => {
        const v = m[i][j];
        const op = 0.35 + 0.65 * Math.sqrt(v / max);
        s += `<rect class="cell" x="${L + j * cw + 1}" y="${T + i * ch + 1}" width="${cw - 2}" height="${ch - 2}" rx="4" fill="${v ? "var(--primary)" : "var(--surface-3)"}" fill-opacity="${v ? op : 1}" data-tip="<b>${escapeHtml(label(c))}</b>, ${y}<br>${v} registro(s)"/>`;
        if (v) s += `<text class="valor${op < 0.85 ? " claro" : ""}" x="${L + j * cw + cw / 2}" y="${T + i * ch + ch / 2 + 4}" text-anchor="middle">${v}</text>`;
      });
    });
    const step = Math.ceil((range.length * 42) / (W - L));
    range.forEach((y, j) => {
      if (j % step === 0) s += `<text class="eixo" x="${L + j * cw + cw / 2}" y="${H - 6}" text-anchor="middle">${y}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="svg">${s}</svg>`;
    this.attachTip(el);
  }

  drawCum(range, allR) {
    const el = this.container.querySelector("#ch-cum");
    if (!range.length) return this.empty(el);
    let acc = 0;
    const v = range.map((y) => (acc += allR.filter((r) => r.ano === y).length));
    const W = largura(el), H = 280, P = { l: 36, r: 10, t: 12, b: 26 };
    const max = niceMax(Math.max(1, ...v));
    const sx = (i) => P.l + (range.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (range.length - 1));
    const sy = (n) => H - P.b - ((H - P.t - P.b) * n) / max;
    const pts = v.map((n, i) => [sx(i), sy(n)]);
    const line = `M${pts.map((p) => p.join(",")).join(" L")}`;
    let s = gridY(W, H, P, max);
    s += `<path class="area" d="${line} L${sx(v.length - 1)},${H - P.b} L${sx(0)},${H - P.b} Z" fill="var(--primary)" fill-opacity=".12"/><path class="line" d="${line}" stroke="var(--primary)"/>`;
    pts.forEach(([x, y], i) => (s += `<rect class="dot" x="${x - 4}" y="${y - 4}" width="8" height="8" data-tip="<b>${range[i]}</b><br>${fmt(v[i])} acumulados"/>`));
    s += `<text class="eixo" x="${sx(0)}" y="${H - 6}" text-anchor="start">${range[0]}</text><text class="eixo" x="${sx(v.length - 1)}" y="${H - 6}" text-anchor="end">${range[range.length - 1]}</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="svg">${s}</svg>`;
    this.attachTip(el);
  }

  drawJournals(prods) {
    const el = this.container.querySelector("#ch-journals");
    const c = count(prods.filter((r) => r.journal && r.journal.trim()), (r) => r.journal.trim());
    const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!top.length) return this.empty(el);
    const max = top[0][1];
    el.innerHTML = `<div class="hbars">${top
      .map(
        ([j, n], i) => `<div class="hbar wide" data-tip="<b>${escapeHtml(j)}</b><br>${n} produções">
        <span class="hb-l" title="${escapeHtml(j)}">${escapeHtml(j)}</span><div class="hb-track"><div class="hb-fill" style="--w:${(n / max) * 100}%;background:var(--primary)"></div></div><b>${n}</b></div>`
      )
      .join("")}</div>`;
    this.attachTip(el);
  }

  drawTipos(recs) {
    const el = this.container.querySelector("#ch-tipos");
    const top = Object.entries(count(recs, (r) => r.tipo || "Sem tipo")).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!top.length) return this.empty(el);
    const max = top[0][1];
    el.innerHTML = `<div class="hbars">${top
      .map(
        ([t, n], i) => `<div class="hbar wide" data-tip="<b>${escapeHtml(t)}</b><br>${n} registros">
        <span class="hb-l" title="${escapeHtml(t)}">${escapeHtml(t)}</span><div class="hb-track"><div class="hb-fill" style="--w:${(n / max) * 100}%;background:var(--primary)"></div></div><b>${n}</b></div>`
      )
      .join("")}</div>`;
    this.attachTip(el);
  }

  drawScholarCitations(range, scCfg, prods) {
    const el = this.container.querySelector("#ch-scholar-citations");
    if (!el) return;

    let rows = [];
    let isScholarGraph = false;
    if (scCfg?.graph && scCfg.graph.length > 0) {
      const graphYears = scCfg.graph.filter((g) => g.year >= this.from && g.year <= this.to);
      if (graphYears.length > 0) {
        if (range.length > 0 && range[0] <= graphYears[0].year) {
          rows = range.map((y) => {
            const found = scCfg.graph.find((g) => g.year === y);
            return { y, n: found ? found.citations : 0 };
          });
        } else {
          rows = graphYears.map((g) => ({ y: g.year, n: g.citations }));
        }
        isScholarGraph = true;
      }
    }

    if (!rows.length) {
      rows = range.map((y) => ({
        y,
        n: prods.filter((r) => r.ano === y).reduce((acc, r) => acc + (r.citations || 0), 0),
      }));
    }

    if (!rows.length || rows.every((r) => r.n === 0)) return this.empty(el);

    const W = largura(el), H = 280, P = { l: 44, r: 16, t: 16, b: 28 };
    const max = niceMax(Math.max(1, ...rows.map((r) => r.n)));
    const bw = (W - P.l - P.r) / rows.length;
    const sy = (v) => ((H - P.t - P.b) * v) / max;

    let s = gridY(W, H, P, max);

    rows.forEach((r, i) => {
      const x = P.l + i * bw + bw * 0.16;
      const w = bw * 0.68;
      const h = sy(r.n);
      const y = H - P.b - h;
      const tip = `<b>${r.y}</b><br>${fmt(r.n)} citações<br>${isScholarGraph ? "citações recebidas no ano (Google Scholar)" : "soma das produções deste ano"}`;
      s += `<g class="bar-g" data-tip="${escapeHtml(tip)}">`;
      if (h > 0) {
        s += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0, h)}" rx="3" fill="var(--primary)"/>`;
      }
      s += `<rect x="${P.l + i * bw}" y="${P.t}" width="${bw}" height="${H - P.t - P.b}" fill="transparent"/></g>`;

      const step = Math.ceil((rows.length * 42) / (W - P.l - P.r));
      if (i % step === 0) {
        s += `<text class="eixo" x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${r.y}</text>`;
      }
    });

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="svg">${s}</svg>`;
    this.attachTip(el);
  }

  drawTopCited(prods) {
    const el = this.container.querySelector("#ch-top-cited");
    if (!el) return;
    const cited = prods
      .filter((r) => (r.citations || 0) > 0)
      .sort((a, b) => (b.citations || 0) - (a.citations || 0))
      .slice(0, 7);

    if (!cited.length) return this.empty(el);
    const maxCits = cited[0].citations || 1;

    el.innerHTML = `<div class="top-cited-list">${cited
      .map((r, i) => {
        const cits = r.citations || 0;
        const pct = Math.round((cits / maxCits) * 100);
        const tip = `<b>#${i + 1} ${escapeHtml(r.titulo || "Sem título")}</b><br>${r.ano ? `${r.ano}, ` : ""}${escapeHtml(r.journal || r.tipo || "Artigo")}${r.qualis ? `, Qualis ${escapeHtml(r.qualis)}` : ""}<br><b>${fmt(cits)}</b> citações`;
        return `<div class="top-cited-item" data-tip="${escapeHtml(tip)}">
          <span class="top-cited-rank">${i + 1}</span>
          <div class="top-cited-info">
            <div class="top-cited-title" title="${escapeHtml(r.titulo || "")}">${escapeHtml(r.titulo || "Sem título")}</div>
            <div class="top-cited-meta">${r.ano ? `${r.ano}, ` : ""}${escapeHtml(r.journal || r.tipo || "Artigo")}${r.qualis ? `, Qualis ${escapeHtml(r.qualis)}` : ""}</div>
          </div>
          <div class="top-cited-count">
            <span class="top-cited-badge">${fmt(cits)}</span>
            <div class="top-cited-bar"><div class="top-cited-bar-fill" style="width:${pct}%"></div></div>
          </div>
        </div>`;
      })
      .join("")}</div>`;
    this.attachTip(el);
  }
}

// ---------- helpers ----------
function count(arr, fn) {
  const o = {};
  for (const x of arr) {
    const k = fn(x);
    o[k] = (o[k] || 0) + 1;
  }
  return o;
}

function niceMax(v) {
  if (v <= 4) return v;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return v;
}

/** Linhas de grade só em valores inteiros (contagens). */
function gridY(W, H, P, max) {
  const passos = [5, 4, 3, 2, 1].find((n) => Number.isInteger(max / n));
  let s = "";
  for (let i = 0; i <= passos; i++) {
    const y = H - P.b - ((H - P.t - P.b) * i) / passos;
    s += `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text class="eixo" x="${P.l - 6}" y="${y + 4}" text-anchor="end">${fmt((max * i) / passos)}</text>`;
  }
  return s;
}

/** Largura do gráfico na tela, para o texto não encolher no celular. */
const largura = (el) => Math.max(260, el.clientWidth || 760);
