// Sobre o aplicativo

import { api } from "../api.js";
import { escapeHtml } from "../utils.js";

/** Markdown do CHANGELOG (listas, "###", **negrito**, `código` e links) em HTML. */
function notasHtml(md) {
  const trecho = (t) =>
    escapeHtml(t)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
  return md
    .trim()
    .split(/\n{2,}/)
    .map((b) => {
      if (b.startsWith("### ")) return `<h3>${trecho(b.slice(4))}</h3>`;
      if (b.startsWith("- ")) return `<ul>${b.split("\n").map((l) => `<li>${trecho(l.slice(2))}</li>`).join("")}</ul>`;
      return `<p>${trecho(b)}</p>`;
    })
    .join("");
}

function versoesHtml(changelog) {
  return changelog
    .replace(/^\[[^\]]+\]: .*$/gm, "")
    .split(/^## /m)
    .slice(1)
    .filter((s) => s.includes("\n- "))
    .map((s, i) => {
      const [titulo, ...resto] = s.split("\n");
      const [, nome, data = ""] = titulo.match(/^\[(.+?)\](?: - (.+))?/) || [null, titulo];
      return `<details class="ab-versao" ${i ? "" : "open"}><summary><b>${escapeHtml(nome)}</b><span>${escapeHtml(data.split("-").reverse().join("/"))}</span></summary>${notasHtml(resto.join("\n"))}</details>`;
    })
    .join("");
}

export class AboutView {
  constructor({ container }) {
    this.el = container;
  }

  async show() {
    const [versao, pasta, changelog] = await Promise.all([
      api.getAppVersion().catch(() => ""),
      api.getDataDirInfo().catch(() => null),
      api.getChangelog().catch(() => ""),
    ]);
    this.el.innerHTML = `
      <div class="ab-wrap">
        <header class="ab-topo">
          <img src="img/logo.png" alt="" width="56" height="56" />
          <div><h2>Lattes Manager</h2><p>Versão ${escapeHtml(versao)}, instalação pessoal</p></div>
        </header>
        <section class="hm-panel">
          <header><h2>Seus dados</h2></header>
          <p class="hm-nota">Registros e comprovantes ficam nesta máquina${pasta?.data_dir ? `, em <code>${escapeHtml(pasta.data_dir)}</code>` : ""}. Esta versão não tem cadastro nem envia dados de uso ao projeto original.</p>
          <p class="hm-nota">Só saem daqui as consultas que você pede: o DOI, o título ou o ISSN para Crossref, OpenAlex, ORCID, Google Scholar ou Scopus.</p>
        </section>
        <section class="hm-panel">
          <header><h2>Autoria</h2></header>
          <p class="hm-nota">Software livre criado por Tiago Olivoto, na UFSC (LEMGAD e NEPEM). Esta é uma cópia adaptada para uso próprio.</p>
          <p class="hm-nota">Não é produto do CNPq, do MCTI nem da CAPES. Currículo Lattes, Plataforma Lattes e Qualis são citados só para descrever compatibilidade (art. 132, II, Lei nº 9.279/1996).</p>
          <p class="ab-links"><a href="https://olivoto.com.br/">olivoto.com.br</a><a href="https://nepemufsc.com/">nepemufsc.com</a><a href="https://github.com/NEPEM-UFSC/lattes_manager">Código original</a></p>
        </section>
        <section class="hm-panel">
          <header><h2>Novidades</h2></header>
          ${versoesHtml(changelog)}
        </section>
      </div>`;
  }
}
