//! Modo servidor: `lattes-app --servir 127.0.0.1:8792` publica a interface por HTTP, para usar o
//! app no navegador de outro computador (atrás do Tailscale Serve).
//!
//! A interface é a mesma do app. O `ponte.js` cria no navegador um `window.__TAURI__` que manda
//! cada comando para cá, e o comando roda pelo mesmo caminho do Tauri. Os diálogos de arquivo, os
//! downloads e a abertura de arquivos viram eventos que a página busca por long polling.

use std::collections::{HashMap, HashSet, VecDeque};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Condvar, Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tauri::ipc::{CallbackFn, InvokeBody, InvokeResponse, InvokeResponseBody};
use tauri::{AppHandle, Listener, Manager};
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

use crate::AppState;

const PONTE_JS: &str = include_str!("web/ponte.js");
const ESPERA_EVENTOS: Duration = Duration::from_secs(25);
const ESPERA_DIALOGO: Duration = Duration::from_secs(600);
const MAX_CORPO: u64 = 2 * 1024 * 1024 * 1024;
const EVENTOS_DO_APP: &[&str] = &["backup-progress", "citescore-progress", "update-progress"];
const CSP: &str = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; \
    frame-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; \
    base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

struct Evento {
    seq: u64,
    /// Página que deve receber; None = todas.
    cliente: Option<String>,
    corpo: Value,
}

struct Web {
    /// Muda a cada início do servidor; a página recarrega quando percebe a troca.
    inicio: String,
    /// Uploads e arquivos gerados para download.
    pasta: PathBuf,
    /// Pasta de entrada sincronizada do Google Drive (LATTES_ENTRADA), oferecida ao escolher pasta.
    entrada: Option<PathBuf>,
    /// Login do Tailscale autorizado e nomes de host aceitos.
    dono: String,
    hosts: Vec<String>,
    seq: AtomicU64,
    eventos: Mutex<VecDeque<Evento>>,
    aviso: Condvar,
    dialogos: Mutex<HashMap<String, mpsc::Sender<Vec<PathBuf>>>>,
    ultimo_cliente: Mutex<Option<String>>,
}

static WEB: OnceLock<Web> = OnceLock::new();

pub fn ativo() -> bool {
    WEB.get().is_some()
}

impl Web {
    fn publicar(&self, cliente: Option<String>, corpo: Value) {
        let mut fila = self.eventos.lock().unwrap();
        let seq = self.seq.fetch_add(1, Ordering::SeqCst) + 1;
        fila.push_back(Evento {
            seq,
            cliente,
            corpo,
        });
        while fila.len() > 500 {
            fila.pop_front();
        }
        self.aviso.notify_all();
    }

    fn para_quem_pediu(&self, corpo: Value) {
        let cliente = self.ultimo_cliente.lock().unwrap().clone();
        self.publicar(cliente, corpo);
    }

    fn perguntar(&self, mut corpo: Value) -> Vec<PathBuf> {
        let id = uuid::Uuid::new_v4().to_string();
        let (tx, rx) = mpsc::channel();
        self.dialogos.lock().unwrap().insert(id.clone(), tx);
        corpo["tipo"] = json!("dialogo");
        corpo["id"] = json!(id);
        self.para_quem_pediu(corpo);
        let r = rx.recv_timeout(ESPERA_DIALOGO).unwrap_or_default();
        self.dialogos.lock().unwrap().remove(&id);
        r
    }
}

// ==========================================
// Ganchos usados pelo resto do app
// ==========================================

/// Abre um endereço ou arquivo no navegador de quem pediu. None = não está no modo servidor.
pub fn abrir(alvo: &std::ffi::OsStr) -> Option<Result<(), String>> {
    let web = WEB.get()?;
    let texto = alvo.to_string_lossy();
    if texto.starts_with("https://") || texto.starts_with("http://") {
        web.para_quem_pediu(json!({ "tipo": "abrir", "url": texto }));
        return Some(Ok(()));
    }
    let p = Path::new(alvo);
    if p.is_file() {
        web.para_quem_pediu(json!({ "tipo": "abrir", "caminho": texto }));
        return Some(Ok(()));
    }
    Some(Err(format!(
        "A pasta fica no servidor ({texto}) e não abre pelo navegador."
    )))
}

/// Arquivo que o app terminou de gravar para o usuário: vira download na página.
pub fn arquivo_salvo(p: &Path) {
    let Some(web) = WEB.get() else { return };
    if p.starts_with(web.pasta.join("gerados")) {
        web.para_quem_pediu(json!({
            "tipo": "baixar",
            "caminho": p.to_string_lossy(),
            "nome": p.file_name().map(|n| n.to_string_lossy()),
        }));
    }
}

/// Mesma interface do `rfd::FileDialog` usada pelo app: nativo no desktop, no navegador no modo
/// servidor.
#[derive(Default)]
pub struct FileDialog {
    titulo: String,
    nome: String,
    pasta: Option<PathBuf>,
    filtros: Vec<(String, Vec<String>)>,
}

impl FileDialog {
    pub fn new() -> Self {
        Self::default()
    }
    pub fn set_title(mut self, t: impl Into<String>) -> Self {
        self.titulo = t.into();
        self
    }
    pub fn set_file_name(mut self, n: impl Into<String>) -> Self {
        self.nome = n.into();
        self
    }
    pub fn set_directory(mut self, p: impl AsRef<Path>) -> Self {
        self.pasta = Some(p.as_ref().to_path_buf());
        self
    }
    pub fn add_filter(mut self, nome: impl Into<String>, ext: &[impl ToString]) -> Self {
        self.filtros
            .push((nome.into(), ext.iter().map(|e| e.to_string()).collect()));
        self
    }

    fn nativo(self) -> rfd::FileDialog {
        let mut d = rfd::FileDialog::new().set_title(self.titulo);
        if !self.nome.is_empty() {
            d = d.set_file_name(self.nome);
        }
        if let Some(p) = self.pasta {
            d = d.set_directory(p);
        }
        for (n, e) in self.filtros {
            d = d.add_filter(n, &e);
        }
        d
    }

    fn perguntar(&self, web: &Web, modo: &str) -> Vec<PathBuf> {
        let mut ext: Vec<&String> = self.filtros.iter().flat_map(|f| &f.1).collect();
        if ext.iter().any(|e| *e == "*") {
            ext.clear();
        }
        ext.sort();
        ext.dedup();
        let entrada = web
            .entrada
            .as_ref()
            .filter(|p| modo == "pasta" && p.is_dir());
        web.perguntar(json!({
            "modo": modo, "titulo": self.titulo, "extensoes": ext, "entrada": entrada,
        }))
    }

    pub fn pick_file(self) -> Option<PathBuf> {
        match WEB.get() {
            Some(w) => self.perguntar(w, "arquivo").into_iter().next(),
            None => self.nativo().pick_file(),
        }
    }
    pub fn pick_files(self) -> Option<Vec<PathBuf>> {
        match WEB.get() {
            Some(w) => Some(self.perguntar(w, "arquivos")).filter(|v| !v.is_empty()),
            None => self.nativo().pick_files(),
        }
    }
    pub fn pick_folder(self) -> Option<PathBuf> {
        match WEB.get() {
            Some(w) => self.perguntar(w, "pasta").into_iter().next(),
            None => self.nativo().pick_folder(),
        }
    }
    /// No servidor o destino é uma pasta temporária; o download sai quando o arquivo fica pronto.
    pub fn save_file(self) -> Option<PathBuf> {
        match WEB.get() {
            Some(w) => {
                let dir = w
                    .pasta
                    .join("gerados")
                    .join(uuid::Uuid::new_v4().to_string());
                std::fs::create_dir_all(&dir).ok()?;
                Some(dir.join(nome_seguro(&self.nome)))
            }
            None => self.nativo().save_file(),
        }
    }
}

fn nome_seguro(n: &str) -> String {
    let s: String = n
        .chars()
        .map(|c| {
            if c.is_control() || "/\\:*?\"<>|".contains(c) {
                '_'
            } else {
                c
            }
        })
        .collect();
    let s = s.trim().trim_start_matches('.').to_string();
    if s.is_empty() {
        "arquivo".into()
    } else {
        s
    }
}

// ==========================================
// Servidor
// ==========================================

/// Endereço pedido na linha de comando (`--servir 127.0.0.1:8792`).
pub fn endereco() -> Option<String> {
    let mut args = std::env::args().skip(1);
    while let Some(a) = args.next() {
        if a == "--servir" {
            return args.next();
        }
    }
    None
}

/// Prepara o modo servidor. Só aceita escutar no próprio computador e exige saber quem é o dono.
pub fn preparar(endereco: &str) -> Result<Server, String> {
    let addr: std::net::SocketAddr = endereco
        .parse()
        .map_err(|_| format!("Endereço inválido: {endereco}"))?;
    if !addr.ip().is_loopback() {
        return Err(
            "O modo servidor só escuta em 127.0.0.1; publique com o Tailscale Serve.".into(),
        );
    }
    let env = |k: &str| std::env::var(k).unwrap_or_default().trim().to_lowercase();
    let dono = env("LATTES_DONO");
    let host = env("LATTES_HOST");
    if dono.is_empty() || host.is_empty() {
        return Err(
            "Defina LATTES_DONO (login do Tailscale) e LATTES_HOST (nome na tailnet).".into(),
        );
    }
    let pasta = std::env::temp_dir().join("lattes-web");
    let _ = std::fs::remove_dir_all(&pasta);
    std::fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
    let pasta = crate::real_path(&pasta);
    let server = Server::http(addr).map_err(|e| e.to_string())?;
    WEB.set(Web {
        inicio: uuid::Uuid::new_v4().to_string(),
        pasta,
        entrada: std::env::var_os("LATTES_ENTRADA").map(|p| crate::real_path(Path::new(&p))),
        dono,
        hosts: vec![host],
        seq: AtomicU64::new(0),
        eventos: Mutex::default(),
        aviso: Condvar::new(),
        dialogos: Mutex::default(),
        ultimo_cliente: Mutex::default(),
    })
    .map_err(|_| "Servidor já iniciado".to_string())?;
    Ok(server)
}

pub fn iniciar(app: AppHandle, server: Server) {
    for nome in EVENTOS_DO_APP {
        app.listen_any(*nome, move |e| {
            let dados: Value = serde_json::from_str(e.payload()).unwrap_or(Value::Null);
            WEB.get().unwrap().publicar(
                None,
                json!({ "tipo": "evento", "nome": nome, "dados": dados }),
            );
        });
    }
    let server = Arc::new(server);
    std::thread::spawn(move || {
        for req in server.incoming_requests() {
            let app = app.clone();
            std::thread::spawn(move || atender(&app, req));
        }
    });
}

fn cabecalho<'a>(req: &'a Request, nome: &str) -> Option<&'a str> {
    req.headers()
        .iter()
        .find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(nome))
        .map(|h| h.value.as_str())
}

/// Pela tailnet: host conhecido e login do dono (cabeçalho que o Tailscale Serve define). Direto
/// no computador: só com host local. `Origin` de outro site é sempre recusado.
fn autorizado(host: &str, login: Option<&str>, origem: Option<&str>, web: &Web) -> bool {
    let host = host.to_lowercase();
    let nome = host.rsplit_once(':').map_or(host.as_str(), |(n, _)| n);
    if let Some(o) = origem {
        let o = o.to_lowercase();
        let o = o.split_once("://").map_or("", |(_, r)| r);
        if o != host {
            return false;
        }
    }
    if web.hosts.iter().any(|h| h == nome) {
        return login.is_some_and(|l| l.eq_ignore_ascii_case(&web.dono));
    }
    matches!(nome, "127.0.0.1" | "localhost") && login.is_none()
}

fn h(nome: &str, valor: &str) -> Header {
    Header::from_bytes(nome.as_bytes(), valor.as_bytes())
        .unwrap_or_else(|_| Header::from_bytes(&b"X-Invalido"[..], &b"1"[..]).unwrap())
}

fn responder(req: Request, status: u16, tipo: &str, corpo: Vec<u8>) {
    let gzip = comprimir(tipo, &corpo).filter(|_| aceita_gzip(&req));
    let comprimido = gzip.is_some();
    let mut r = Response::from_data(gzip.unwrap_or(corpo))
        .with_status_code(StatusCode(status))
        .with_header(h("Content-Type", tipo))
        .with_header(h("Cache-Control", "no-store"))
        .with_header(h("X-Content-Type-Options", "nosniff"))
        .with_header(h("Content-Security-Policy", CSP));
    if comprimido {
        r.add_header(h("Content-Encoding", "gzip"));
    }
    let _ = req.respond(r);
}

fn responder_json(req: Request, v: Value) {
    responder(req, 200, "application/json", v.to_string().into_bytes());
}

fn erro(req: Request, status: u16, msg: &str) {
    responder(req, status, "text/plain; charset=utf-8", msg.into());
}

fn atender(app: &AppHandle, req: Request) {
    let web = WEB.get().unwrap();
    if !autorizado(
        cabecalho(&req, "Host").unwrap_or(""),
        cabecalho(&req, "Tailscale-User-Login"),
        cabecalho(&req, "Origin"),
        web,
    ) {
        return erro(req, 403, "Acesso negado");
    }
    let Ok(url) = tauri::Url::parse(&format!("http://local{}", req.url())) else {
        return erro(req, 400, "Endereço inválido");
    };
    let q: HashMap<String, String> = url.query_pairs().into_owned().collect();
    let caminho = url.path().to_string();
    // cabeçalho próprio: outro site não consegue enviá-lo sem CORS
    let da_pagina = cabecalho(&req, "X-Cliente").map(str::to_string);

    match (req.method().clone(), caminho.as_str()) {
        (Method::Get, "/__web/saude") => responder_json(req, json!({ "ok": true })),
        (Method::Get, "/__web/arquivo") => {
            let p = q.get("caminho").cloned().unwrap_or_default();
            enviar_arquivo(app, req, &p, q.contains_key("baixar"))
        }
        (Method::Get, "/__web/eventos") => match da_pagina {
            Some(c) => eventos(req, &c, q.get("desde").and_then(|s| s.parse().ok())),
            None => erro(req, 403, "Acesso negado"),
        },
        (Method::Post, c) if c.starts_with("/__web/") => {
            let Some(cliente) = da_pagina else {
                return erro(req, 403, "Acesso negado");
            };
            if let Some(cmd) = c.strip_prefix("/__web/comando/") {
                *web.ultimo_cliente.lock().unwrap() = Some(cliente);
                comando(app, req, cmd.to_string())
            } else if c == "/__web/enviar" {
                receber(req, &q)
            } else if c == "/__web/dialogo" {
                resposta_dialogo(req, &q)
            } else {
                erro(req, 404, "Não encontrado")
            }
        }
        (Method::Get | Method::Head, c) => pagina(app, req, c),
        _ => erro(req, 405, "Método não aceito"),
    }
}

/// Arquivo da interface pronto para envio.
struct Pagina {
    tipo: String,
    etag: String,
    corpo: Vec<u8>,
    gzip: Option<Vec<u8>>,
}

/// Comprime textos; None quando não compensa (imagens, fontes, respostas curtas).
fn comprimir(tipo: &str, corpo: &[u8]) -> Option<Vec<u8>> {
    let texto = ["text/", "application/json", "application/wasm", "image/svg"]
        .iter()
        .any(|t| tipo.starts_with(t))
        || tipo.contains("javascript");
    if !texto || corpo.len() < 1024 {
        return None;
    }
    let mut e = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::new(6));
    e.write_all(corpo).ok()?;
    e.finish().ok().filter(|z| z.len() < corpo.len())
}

fn aceita_gzip(req: &Request) -> bool {
    cabecalho(req, "Accept-Encoding").is_some_and(|v| {
        v.split(',')
            .any(|c| c.split(';').next().unwrap_or("").trim() == "gzip")
    })
}

/// Folhas de estilo do index.html, na ordem, juntas em um arquivo só.
fn juntar_css(html: &str, ler: impl Fn(&str) -> Option<Vec<u8>>) -> (String, Vec<u8>) {
    let re = regex::Regex::new(r#"\s*<link rel="stylesheet" href="(css/[^"]+)" ?/?>"#).unwrap();
    let mut css = Vec::new();
    for c in re.captures_iter(html) {
        css.extend(ler(&c[1]).unwrap_or_default());
        css.push(b'\n');
    }
    let html = re.replace_all(html, "").replacen(
        "</title>",
        "</title>\n  <link rel=\"stylesheet\" href=\"css/tudo.css\" />",
        1,
    );
    (html, css)
}

/// Versão da interface embutida: entra no caminho dos arquivos (`/v/<versão>/js/app.js`), que
/// assim podem ficar no cache do navegador sem revalidação.
fn versao(app: &AppHandle) -> &'static str {
    static VERSAO: OnceLock<String> = OnceLock::new();
    VERSAO.get_or_init(|| {
        let res = app.asset_resolver();
        let mut nomes: Vec<String> = res.iter().map(|(n, _)| n.to_string()).collect();
        nomes.sort();
        let mut h = Sha256::new();
        for n in nomes {
            h.update(n.as_bytes());
            h.update(res.get(n).map(|a| a.bytes).unwrap_or_default());
        }
        h.update(PONTE_JS);
        h.finalize()[..8].iter().map(|b| format!("{b:02x}")).collect()
    })
}

/// Módulos que o `app.js` importa, direta ou indiretamente (os `import()` ficam para quando a
/// tela for aberta). Com a lista no HTML o navegador
/// baixa todos de uma vez, em vez de descobrir um nível por vez.
fn modulos(ler: impl Fn(&str) -> Option<Vec<u8>>) -> Vec<String> {
    let re =
        regex::Regex::new(r#"(?m)^\s*(?:import|export|\})[^;'"()]*['"](\.{1,2}/[^'"]+\.js)['"]"#)
            .unwrap();
    let base = tauri::Url::parse("http://local/js/app.js").unwrap();
    let mut achados = vec![base];
    let mut i = 0;
    while i < achados.len() {
        let atual = achados[i].clone();
        i += 1;
        let Some(b) = ler(atual.path().trim_start_matches('/')) else {
            continue;
        };
        for c in re.captures_iter(&String::from_utf8_lossy(&b)) {
            if let Ok(u) = atual.join(&c[1]) {
                if !achados.contains(&u) {
                    achados.push(u);
                }
            }
        }
    }
    // o próprio app.js já está no HTML
    achados[1..]
        .iter()
        .map(|u| u.path().trim_start_matches('/').to_string())
        .collect()
}

#[derive(Debug, PartialEq)]
enum Rota<'a> {
    Arquivo(&'a str),
    /// Endereço que não é de arquivo: volta para a página inicial.
    Inicio,
    Nenhuma,
}

/// O resolvedor do Tauri devolve o index.html para o que não existe; aqui só passa o que existe.
fn rota<'a>(rel: &'a str, versionado: bool, existe: impl Fn(&str) -> bool) -> Rota<'a> {
    if rel.is_empty() && !versionado {
        return Rota::Arquivo("index.html");
    }
    if ["__web/ponte.js", "css/tudo.css"].contains(&rel) || existe(rel) {
        return Rota::Arquivo(rel);
    }
    let ultimo = rel.rsplit('/').next().unwrap_or("");
    if versionado || rel.starts_with("__web/") || ultimo.contains('.') {
        Rota::Nenhuma
    } else {
        Rota::Inicio
    }
}

/// Arquivos da interface, embutidos no executável. Só mudam com um executável novo, então ficam
/// prontos (e comprimidos) na memória.
fn pagina(app: &AppHandle, req: Request, caminho: &str) {
    static PRONTAS: OnceLock<Mutex<HashMap<String, Arc<Pagina>>>> = OnceLock::new();
    static NOMES: OnceLock<HashSet<String>> = OnceLock::new();
    let v = versao(app);
    let sem_versao = caminho.strip_prefix("/v/").and_then(|c| c.split_once('/'));
    // endereço de outra versão (página aberta antes da atualização): responde sem guardar
    let atual = sem_versao.is_some_and(|(pedida, _)| pedida == v);
    let rel = sem_versao.map_or(caminho.trim_start_matches('/'), |(_, r)| r);
    let nomes = NOMES.get_or_init(|| {
        app.asset_resolver()
            .iter()
            .map(|(n, _)| n.trim_start_matches('/').to_string())
            .collect()
    });
    let rel = match rota(rel, sem_versao.is_some(), |r| nomes.contains(r)) {
        Rota::Arquivo(r) => r,
        Rota::Inicio => {
            let r = Response::empty(302)
                .with_header(h("Location", "/"))
                .with_header(h("Cache-Control", "no-store"));
            let _ = req.respond(r);
            return;
        }
        Rota::Nenhuma => return erro(req, 404, "Não encontrado"),
    };
    let fixo = atual && rel != "index.html";
    let prontas = PRONTAS.get_or_init(Mutex::default);
    let pronta = prontas.lock().unwrap().get(rel).cloned();
    let p = match pronta {
        Some(p) => p,
        None => {
            let ler = |r: &str| app.asset_resolver().get(r.to_string());
            let (tipo, corpo) = if rel == "__web/ponte.js" {
                ("text/javascript".to_string(), PONTE_JS.as_bytes().to_vec())
            } else if rel == "css/tudo.css" {
                let html = ler("index.html").map(|a| a.bytes).unwrap_or_default();
                let (_, css) = juntar_css(&String::from_utf8_lossy(&html), |r| {
                    ler(r).map(|a| a.bytes)
                });
                ("text/css".to_string(), css)
            } else if let Some(a) = ler(rel) {
                (a.mime_type, a.bytes)
            } else {
                return erro(req, 404, "Não encontrado");
            };
            let corpo = if rel == "index.html" {
                let pre: String = modulos(|r| ler(r).map(|a| a.bytes))
                    .iter()
                    .map(|m| format!("<link rel=\"modulepreload\" href=\"{m}\" />\n  "))
                    .collect();
                let (html, _) = juntar_css(&String::from_utf8_lossy(&corpo), |_| None);
                html.replacen(
                    "<script ",
                    &format!("<script src=\"__web/ponte.js\"></script>\n  {pre}<script "),
                    1,
                )
                .replace("href=\"css/", &format!("href=\"/v/{v}/css/"))
                .replace("=\"js/", &format!("=\"/v/{v}/js/"))
                .replace("=\"img/", &format!("=\"/v/{v}/img/"))
                .replace("=\"__web/", &format!("=\"/v/{v}/__web/"))
                .into_bytes()
            } else {
                corpo
            };
            let hash = Sha256::digest(&corpo);
            let p = Arc::new(Pagina {
                etag: hash[..12].iter().map(|b| format!("{b:02x}")).collect(),
                gzip: comprimir(&tipo, &corpo),
                tipo,
                corpo,
            });
            prontas.lock().unwrap().insert(rel.into(), p.clone());
            p
        }
    };
    let gzip = p.gzip.as_ref().filter(|_| aceita_gzip(&req));
    // sem versão no caminho, o navegador confere antes de usar (304 = continua igual)
    let igual = cabecalho(&req, "If-None-Match").is_some_and(|v| v.contains(&p.etag));
    let corpo = match (igual, gzip) {
        (true, _) => Vec::new(),
        (_, Some(z)) => z.clone(),
        _ => p.corpo.clone(),
    };
    let mut r = Response::from_data(corpo)
        .with_status_code(StatusCode(if igual { 304 } else { 200 }))
        .with_header(h("Content-Type", &p.tipo))
        .with_header(h(
            "Cache-Control",
            if fixo {
                "private, max-age=31536000, immutable"
            } else {
                "private, no-cache"
            },
        ))
        .with_header(h("ETag", &format!("W/\"{}\"", p.etag)))
        .with_header(h("Vary", "Accept-Encoding"))
        .with_header(h("X-Content-Type-Options", "nosniff"))
        .with_header(h("Content-Security-Policy", CSP));
    if gzip.is_some() && !igual {
        r.add_header(h("Content-Encoding", "gzip"));
    }
    let _ = req.respond(r);
}

fn comando(app: &AppHandle, mut req: Request, cmd: String) {
    // só comandos do app: nada de plugins (`plugin:...`)
    if cmd.is_empty() || !cmd.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        return erro(req, 400, "Comando inválido");
    }
    let binario = cabecalho(&req, "Content-Type") == Some("application/octet-stream");
    let mut headers = tauri::http::HeaderMap::new();
    if let Some(v) = cabecalho(&req, "X-Filename").and_then(|v| v.parse().ok()) {
        headers.insert("x-filename", v);
    }
    let mut corpo = Vec::new();
    if req
        .as_reader()
        .take(MAX_CORPO)
        .read_to_end(&mut corpo)
        .is_err()
    {
        return erro(req, 400, "Falha ao receber os dados");
    }
    let body = if binario {
        InvokeBody::Raw(corpo)
    } else {
        match serde_json::from_slice(&corpo) {
            Ok(v) => InvokeBody::Json(v),
            Err(_) => return erro(req, 400, "JSON inválido"),
        }
    };
    let Some(w) = app.get_webview_window("main") else {
        return erro(req, 503, "Aplicativo iniciando");
    };
    let (tx, rx) = mpsc::channel();
    let pedido = tauri::webview::InvokeRequest {
        cmd,
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body,
        headers,
        invoke_key: app.invoke_key().to_string(),
    };
    AsRef::<tauri::Webview>::as_ref(&w).clone().on_message(
        pedido,
        Box::new(move |_, _, resposta, _, _| {
            let _ = tx.send(resposta);
        }),
    );
    match rx.recv() {
        Ok(InvokeResponse::Ok(InvokeResponseBody::Json(s))) => {
            responder(req, 200, "application/json", s.into_bytes())
        }
        Ok(InvokeResponse::Ok(InvokeResponseBody::Raw(b))) => {
            responder(req, 200, "application/octet-stream", b)
        }
        // 422 = o comando respondeu com erro (corpo: o valor do erro em JSON)
        Ok(InvokeResponse::Err(e)) => responder(
            req,
            422,
            "application/json",
            serde_json::to_vec(&e.0).unwrap_or_default(),
        ),
        Err(_) => erro(req, 500, "O comando terminou sem resposta"),
    }
}

fn eventos(req: Request, cliente: &str, desde: Option<u64>) {
    let web = WEB.get().unwrap();
    let limite = Instant::now() + ESPERA_EVENTOS;
    let mut fila = web.eventos.lock().unwrap();
    // primeira busca: só devolve a posição atual
    let Some(desde) = desde else {
        let seq = web.seq.load(Ordering::SeqCst);
        drop(fila);
        return responder_json(
            req,
            json!({ "inicio": web.inicio, "seq": seq, "eventos": [] }),
        );
    };
    loop {
        let novos: Vec<&Value> = fila
            .iter()
            .filter(|e| e.seq > desde && e.cliente.as_deref().is_none_or(|c| c == cliente))
            .map(|e| &e.corpo)
            .collect();
        let agora = Instant::now();
        if !novos.is_empty() || agora >= limite {
            let v = json!({ "inicio": web.inicio, "seq": web.seq.load(Ordering::SeqCst), "eventos": novos });
            drop(fila);
            return responder_json(req, v);
        }
        fila = web.aviso.wait_timeout(fila, limite - agora).unwrap().0;
    }
}

/// Recebe um arquivo: `lote` agrupa os de uma mesma escolha e `nome` pode ter subpastas.
fn receber(mut req: Request, q: &HashMap<String, String>) {
    let web = WEB.get().unwrap();
    let Some(lote) = q.get("lote").and_then(|l| uuid::Uuid::parse_str(l).ok()) else {
        return erro(req, 400, "Lote inválido");
    };
    let mut destino = web.pasta.join("recebidos").join(lote.to_string());
    for parte in q.get("nome").map_or("arquivo", |n| n.as_str()).split('/') {
        destino.push(nome_seguro(parte));
    }
    let gravar = |req: &mut Request| -> std::io::Result<()> {
        std::fs::create_dir_all(destino.parent().unwrap())?;
        let mut f = std::fs::File::create(&destino)?;
        std::io::copy(&mut req.as_reader().take(MAX_CORPO), &mut f)?;
        Ok(())
    };
    match gravar(&mut req) {
        Ok(()) => responder_json(req, json!({ "caminho": destino.to_string_lossy() })),
        Err(e) => erro(req, 500, &format!("Falha ao gravar o arquivo: {e}")),
    }
}

/// Resposta de um diálogo: caminhos de uploads anteriores (vazio = cancelado).
fn resposta_dialogo(mut req: Request, q: &HashMap<String, String>) {
    let web = WEB.get().unwrap();
    let mut s = String::new();
    let _ = req.as_reader().take(4 * 1024 * 1024).read_to_string(&mut s);
    let caminhos: Vec<PathBuf> = serde_json::from_str::<Vec<PathBuf>>(&s)
        .unwrap_or_default()
        .into_iter()
        .filter(|p| {
            dentro(p, &web.pasta.join("recebidos"))
                || web.entrada.as_ref().is_some_and(|e| dentro(p, e))
        })
        .collect();
    let tx = q
        .get("id")
        .and_then(|id| web.dialogos.lock().unwrap().remove(id));
    if let Some(tx) = tx {
        let _ = tx.send(caminhos);
    }
    responder_json(req, json!({ "ok": true }));
}

fn dentro(p: &Path, raiz: &Path) -> bool {
    !p.components().any(|c| c == Component::ParentDir) && crate::real_path(p).starts_with(raiz)
}

/// Só entrega o que está na pasta do currículo, na pasta de uploads/gerados ou que o app gravou
/// para o usuário.
fn enviar_arquivo(app: &AppHandle, req: Request, caminho: &str, baixar: bool) {
    let web = WEB.get().unwrap();
    let st = app.state::<AppState>();
    let p = PathBuf::from(caminho);
    let permitido = p.is_absolute()
        && (dentro(&p, &crate::real_path(&st.root_dir))
            || dentro(&p, &web.pasta)
            || st.is_saved(&p));
    if !permitido || !p.is_file() {
        return erro(req, 404, "Arquivo não encontrado");
    }
    let ext = p
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    // tipos que podem rodar script (html, svg, xml) nunca abrem na origem do app
    let (tipo, na_pagina) = match ext.as_str() {
        "pdf" => ("application/pdf", true),
        "png" => ("image/png", true),
        "jpg" | "jpeg" => ("image/jpeg", true),
        "txt" | "csv" | "bib" | "ris" | "json" => ("text/plain; charset=utf-8", true),
        _ => ("application/octet-stream", false),
    };
    let nome = p
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let codificado: String = nome
        .bytes()
        .map(|b| {
            if b.is_ascii_alphanumeric() || b"-_.".contains(&b) {
                (b as char).to_string()
            } else {
                format!("%{b:02X}")
            }
        })
        .collect();
    let modo = if na_pagina && !baixar {
        "inline"
    } else {
        "attachment"
    };
    match std::fs::File::open(&p) {
        Ok(f) => {
            let _ = req.respond(
                Response::from_file(f)
                    .with_header(h("Content-Type", tipo))
                    .with_header(h("Cache-Control", "no-store"))
                    .with_header(h("X-Content-Type-Options", "nosniff"))
                    .with_header(h(
                        "Content-Disposition",
                        &format!("{modo}; filename*=UTF-8''{codificado}"),
                    )),
            );
        }
        Err(e) => erro(req, 500, &e.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn web() -> Web {
        Web {
            inicio: String::new(),
            pasta: PathBuf::new(),
            entrada: None,
            dono: "ana@exemplo.org".into(),
            hosts: vec!["casa.rede.ts.net".into()],
            seq: AtomicU64::new(0),
            eventos: Mutex::default(),
            aviso: Condvar::new(),
            dialogos: Mutex::default(),
            ultimo_cliente: Mutex::default(),
        }
    }

    #[test]
    fn so_o_dono_entra() {
        let w = web();
        let host = "casa.rede.ts.net:8452";
        assert!(autorizado(host, Some("Ana@exemplo.org"), None, &w));
        assert!(!autorizado(host, None, None, &w));
        assert!(!autorizado(host, Some("eva@exemplo.org"), None, &w));
        assert!(autorizado("127.0.0.1:8792", None, None, &w));
        assert!(!autorizado("atacante.com", None, None, &w));
        let site = Some("https://atacante.com");
        assert!(!autorizado("127.0.0.1:8792", None, site, &w));
        assert!(!autorizado(host, Some("ana@exemplo.org"), site, &w));
        let proprio = Some("https://casa.rede.ts.net:8452");
        assert!(autorizado(host, Some("ana@exemplo.org"), proprio, &w));
    }

    #[test]
    fn arquivo_inexistente_nao_vira_index() {
        let r = |c, v| rota(c, v, |n| n == "js/app.js" || n == "index.html");
        assert_eq!(r("", false), Rota::Arquivo("index.html"));
        assert_eq!(r("js/app.js", true), Rota::Arquivo("js/app.js"));
        assert_eq!(r("css/tudo.css", true), Rota::Arquivo("css/tudo.css"));
        assert_eq!(r("js/sumiu.js", true), Rota::Nenhuma);
        assert_eq!(r("js/sumiu.js", false), Rota::Nenhuma);
        assert_eq!(r("", true), Rota::Nenhuma);
        assert_eq!(r("__web/nada", false), Rota::Nenhuma);
        assert_eq!(r("a/b", false), Rota::Inicio);
    }

    #[test]
    fn segue_os_imports() {
        let arquivos = HashMap::from([
            (
                "js/app.js",
                "import { a } from \"./a.js\";\nimport {\n  b,\n} from './c/b.js';",
            ),
            ("js/a.js", ""),
            ("js/c/b.js", "export { a } from \"../a.js\";"),
        ]);
        let m = modulos(|r| arquivos.get(r).map(|s| s.as_bytes().to_vec()));
        assert_eq!(m, ["js/a.js", "js/c/b.js"]);
    }

    #[test]
    fn css_vira_um_arquivo() {
        let html = "<title>x</title>\n  <link rel=\"stylesheet\" href=\"css/a.css\" />\n  \
                    <link rel=\"stylesheet\" href=\"css/b.css\" />\n  <script src=\"js/x.js\">";
        let (html, css) = juntar_css(html, |r| Some(format!("/*{r}*/").into_bytes()));
        assert_eq!(css, b"/*css/a.css*/\n/*css/b.css*/\n");
        assert_eq!(html.matches("stylesheet").count(), 1);
        assert!(html.contains("css/tudo.css"));
    }

    #[test]
    fn nomes_nao_saem_da_pasta() {
        assert_eq!(nome_seguro(".."), "arquivo");
        assert_eq!(nome_seguro("a/b.pdf"), "a_b.pdf");
        assert_eq!(nome_seguro("Certidão 1.pdf"), "Certidão 1.pdf");
        assert!(!dentro(Path::new("/tmp/x/../y"), Path::new("/tmp/x")));
    }
}
