// Modo servidor: faz o navegador parecer o Tauri para a interface (ver src/web.rs).
(() => {
  const cliente = crypto.randomUUID();
  const ouvintes = new Map();
  const cab = { "X-Cliente": cliente };

  async function invoke(cmd, args = {}, opcoes = {}) {
    const binario = args instanceof Uint8Array || args instanceof ArrayBuffer;
    let r;
    try {
      r = await fetch(`/__web/comando/${cmd}`, {
        method: "POST",
        headers: { ...cab, ...(opcoes?.headers || {}), "Content-Type": binario ? "application/octet-stream" : "application/json" },
        body: binario ? args : JSON.stringify(args ?? {}),
      });
    } catch {
      throw "Sem conexão com o servidor do Lattes Manager.";
    }
    const tipo = r.headers.get("Content-Type") || "";
    if (r.status === 422) throw await r.json();
    if (!r.ok) throw await r.text();
    return tipo.startsWith("application/octet-stream") ? r.arrayBuffer() : r.json();
  }

  // Leituras da abertura, pedidas enquanto os módulos ainda baixam. Cada resposta serve uma vez.
  const adiantadas = new Map();
  for (const [cmd, args = {}] of [
    ["list_custom_categories"],
    ["get_setting", { key: "options.category_overrides" }],
    ["get_dropdown_options", { field: "category_order" }],
    ["get_app_stats"],
    ["get_subfolder_mappings", { categoryGroup: null, category_group: null }],
    ["get_dropdown_options", { field: "qualis" }],
    ["get_setting", { key: "profile" }],
    ["get_all_records"],
    ["scan_pendencias"],
  ]) {
    const pedido = invoke(cmd, args);
    pedido.catch(() => {});
    adiantadas.set(cmd + JSON.stringify(args), pedido);
  }
  setTimeout(() => adiantadas.clear(), 8000);

  function chamar(cmd, args, opcoes) {
    // Depois de uma gravação, o que foi adiantado já está velho.
    if (!/^(get|list|scan)_/.test(cmd)) adiantadas.clear();
    if (adiantadas.size) {
      const chave = cmd + JSON.stringify(args ?? {});
      const pronta = adiantadas.get(chave);
      adiantadas.delete(chave);
      if (pronta) return pronta;
    }
    return invoke(cmd, args, opcoes);
  }

  function emitir(nome, payload) {
    for (const fn of ouvintes.get(nome) || []) {
      try { fn({ event: nome, payload }); } catch (e) { console.error(e); }
    }
  }

  const urlArquivo = (caminho, baixar = false) =>
    `/__web/arquivo?caminho=${encodeURIComponent(caminho)}${baixar ? "&baixar=1" : ""}`;

  window.__TAURI__ = {
    core: { invoke: chamar, convertFileSrc: (c) => urlArquivo(c) },
    event: {
      listen: async (nome, fn) => {
        if (!ouvintes.has(nome)) ouvintes.set(nome, new Set());
        ouvintes.get(nome).add(fn);
        return () => ouvintes.get(nome).delete(fn);
      },
    },
  };

  // ---------- janelas ----------
  function janela(titulo) {
    const d = document.createElement("dialog");
    d.className = "janela";
    const h = document.createElement("h3");
    h.textContent = titulo;
    const texto = document.createElement("p");
    const acoes = document.createElement("div");
    acoes.className = "dd-actions";
    d.append(h, texto, acoes);
    const botao = (rotulo, classe, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn ${classe}`;
      b.textContent = rotulo;
      b.onclick = fn;
      acoes.append(b);
      return b;
    };
    document.body.append(d);
    d.addEventListener("close", () => d.remove());
    d.showModal();
    return { d, texto, botao };
  }

  // ---------- envio de arquivos ----------
  const EXT_PASTA = /\.(pdf|png|jpe?g|docx?|xlsx?|txt|xml|zip)$/i;

  async function enviarTodos(arquivos, aoAvancar = () => {}) {
    const lote = crypto.randomUUID();
    const caminhos = [];
    const usados = new Set();
    for (const [i, f] of arquivos.entries()) {
      aoAvancar(i, arquivos.length, f.name);
      let nome = f.webkitRelativePath || f.name;
      if (usados.has(nome)) nome = `${i}/${nome}`;
      usados.add(nome);
      const r = await fetch(`/__web/enviar?lote=${lote}&nome=${encodeURIComponent(nome)}`, { method: "POST", headers: cab, body: f });
      if (!r.ok) throw new Error(await r.text());
      caminhos.push((await r.json()).caminho);
    }
    return caminhos;
  }

  function dialogo(ev) {
    const pasta = ev.modo === "pasta";
    const { d, texto, botao } = janela(ev.titulo || "Selecionar arquivo");
    const exts = ev.extensoes || [];
    texto.textContent = pasta
      ? "Os documentos da pasta serão copiados para o servidor. Os originais ficam onde estão."
      : exts.length ? `Formatos: ${exts.join(", ")}` : "Escolha no seu dispositivo.";
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.hidden = true;
    if (pasta) entrada.webkitdirectory = true;
    else {
      entrada.multiple = ev.modo === "arquivos";
      // .lattespack não tem tipo conhecido no iOS e ficaria bloqueado
      if (exts.length && !exts.includes("lattespack")) entrada.accept = exts.map((e) => `.${e}`).join(",");
    }
    d.append(entrada);

    let respondido = false;
    const responder = (caminhos) => {
      if (respondido) return;
      respondido = true;
      fetch(`/__web/dialogo?id=${ev.id}`, { method: "POST", headers: cab, body: JSON.stringify(caminhos), keepalive: true });
      if (d.open) d.close();
    };
    d.addEventListener("close", () => responder([]));
    window.addEventListener("pagehide", () => responder([]), { once: true });
    botao("Cancelar", "btn-secondary", () => responder([]));
    if (ev.entrada) botao("Usar a Entrada do Drive", "btn-secondary", () => responder([ev.entrada]));
    const escolher = botao(pasta ? "Escolher pasta" : "Escolher arquivo", "btn-primary", () => entrada.click());
    entrada.onchange = async () => {
      const lista = [...entrada.files].filter((f) => !pasta || EXT_PASTA.test(f.name));
      if (!lista.length) {
        texto.textContent = "Nenhum documento encontrado.";
        return;
      }
      escolher.disabled = true;
      try {
        const caminhos = await enviarTodos(lista, (i, n, nome) => { texto.textContent = `Enviando ${i + 1} de ${n}: ${nome}`; });
        // pasta: devolve a raiz (o primeiro nível do caminho relativo)
        if (pasta) {
          const rel = lista[0].webkitRelativePath || lista[0].name;
          const base = caminhos[0].split("/").slice(0, -rel.split("/").length).join("/");
          responder([`${base}/${caminhos[0].slice(base.length + 1).split("/")[0]}`]);
        } else responder(caminhos);
      } catch (e) {
        texto.textContent = `Falha no envio: ${e.message || e}`;
        escolher.disabled = false;
      }
    };
  }

  function abrir(url) {
    // o navegador pode bloquear a aba, porque o pedido passou pelo servidor
    const w = window.open(url, "_blank");
    if (w) {
      try { w.opener = null; } catch { /* outra origem */ }
      return;
    }
    const { d, texto, botao } = janela("Abrir em outra aba");
    texto.textContent = "O navegador bloqueou a nova aba.";
    botao("Cancelar", "btn-secondary", () => d.close());
    botao("Abrir", "btn-primary", () => { window.open(url, "_blank", "noopener"); d.close(); });
  }

  function baixar(ev) {
    const a = document.createElement("a");
    a.href = urlArquivo(ev.caminho, true);
    a.download = ev.nome || "";
    document.body.append(a);
    a.click();
    a.remove();
  }

  function tratar(ev) {
    if (ev.tipo === "evento") emitir(ev.nome, ev.dados);
    else if (ev.tipo === "dialogo") dialogo(ev);
    else if (ev.tipo === "baixar") baixar(ev);
    else if (ev.tipo === "abrir") abrir(ev.url || urlArquivo(ev.caminho));
  }

  async function escutar() {
    let inicio = null;
    let seq = null;
    for (;;) {
      try {
        const r = await fetch(`/__web/eventos${seq === null ? "" : `?desde=${seq}`}`, { headers: cab });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        if (inicio && inicio !== j.inicio) return location.reload();
        inicio = j.inicio;
        seq = j.seq;
        j.eventos.forEach(tratar);
      } catch {
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    }
  }
  escutar();

  // ---------- arrastar arquivos para a página ----------
  const temArquivos = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  const posicao = (e) => ({ x: e.clientX * devicePixelRatio, y: e.clientY * devicePixelRatio });
  // durante o arraste o navegador só informa o tipo; o nome real vem ao soltar
  const provisorios = (e) => [...e.dataTransfer.items].filter((i) => i.kind === "file").map((i) => {
    if (i.type.includes("zip")) return "arquivo.zip";
    if (i.type.startsWith("image/")) return "arquivo.png";
    return i.type && i.type !== "application/pdf" ? "arquivo.bin" : "arquivo.pdf";
  });
  let nivel = 0;
  window.addEventListener("dragenter", (e) => {
    if (!temArquivos(e)) return;
    e.preventDefault();
    if (nivel++ === 0) emitir("tauri://drag-enter", { paths: provisorios(e), position: posicao(e) });
  });
  window.addEventListener("dragover", (e) => {
    if (!temArquivos(e)) return;
    e.preventDefault();
    emitir("tauri://drag-over", { position: posicao(e) });
  });
  window.addEventListener("dragleave", (e) => {
    if (!temArquivos(e)) return;
    nivel = Math.max(0, nivel - 1);
    if (nivel === 0) emitir("tauri://drag-leave", null);
  });
  // na captura: as telas têm um "drop" próprio, que depende do caminho local do arquivo
  window.addEventListener("drop", async (e) => {
    if (!temArquivos(e)) return;
    e.preventDefault();
    e.stopPropagation();
    nivel = 0;
    const position = posicao(e);
    const arquivos = [...e.dataTransfer.files];
    try {
      emitir("tauri://drag-drop", { paths: await enviarTodos(arquivos), position });
    } catch (err) {
      emitir("tauri://drag-leave", null);
      const { d, texto, botao } = janela("Falha no envio");
      texto.textContent = String(err.message || err);
      botao("Fechar", "btn-primary", () => d.close());
    }
  }, true);
})();
