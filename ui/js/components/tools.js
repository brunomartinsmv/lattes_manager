// Ferramentas: utilidades ligadas aos registros e aos arquivos do app.

import { api } from "../api.js";
import { comNomesProprios } from "../nomesProprios.js";
import { CATEGORY_SCHEMAS, escapeHtml, caminhoHtml, showToast, renderTipoBadge } from "../utils.js";
import { ProofPickerModal } from "./proofPicker.js";
import { icone, iconeCategoria } from "../icons.js";
import { MESES, fmtDate, parseDate } from "../datas.js";

// ---------- formatação de textos ----------
const LOWER_PT = new Set(["a", "à", "ao", "aos", "as", "às", "com", "da", "das", "de", "do", "dos", "e", "em", "na", "nas", "no", "nos", "o", "os", "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "sem", "sob", "sobre", "um", "uma", "entre", "após", "contra", "y", "del", "la", "van", "von", "der", "di", "du", "le"]);
const LOWER_EN = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "nor", "of", "on", "or", "over", "the", "to", "via", "with", "vs"]);
const ROMAN = /^(?:xl|x{1,3}(?:ix|iv|v?i{0,3})?|(?:ix|iv|v?i{1,3}|v))$/i;

const ACRONYMS = {
  ufsc: "UFSC", ufsm: "UFSM", udesc: "UDESC", unesp: "UNESP", usp: "USP",
  ufrgs: "UFRGS", ufs: "UFS", utfpr: "UTFPR", ufv: "UFV", ufpel: "UFPel",
  ufg: "UFG", ufms: "UFMS", ufmt: "UFMT", ufpr: "UFPR", ufrpe: "UFRPE",
  unideau: "UNIDEAU", ideau: "IDEAU", cnpq: "CNPq", capes: "CAPES",
  fapesc: "FAPESC", fapergs: "FAPERGS", fapesp: "FAPESP", fapemig: "FAPEMIG",
  inpi: "INPI", ibge: "IBGE", embrapa: "Embrapa", epagri: "Epagri",
  rbras: "RBras", seagro: "SEAGRO", sepe: "SEPE", sepex: "SEPEX",
  sica: "SICA", combraf: "COMBRAF", cbmp: "CBMP", sbmp: "SBMP", rbmp: "RBMP",
  sbpc: "SBPC", sodebras: "SODEBRAS", rbas: "RBAS", geafip: "GEAFIP",
  ccr: "CCR", dcaa: "DCAA", gems: "GEMS", "gems-r": "GEMS-R", sigpex: "SIGPEX",
  pdse: "PDSE", rgv: "RGV", moop: "MOOP", tbm: "TBM", gamlss: "GAMLSS",
  anova: "ANOVA", reml: "REML", blup: "BLUP", ammi: "AMMI", mgidi: "MGIDI",
  waasb: "WAASB", waas: "WAAS", "fai-blup": "FAI-BLUP", mtsi: "MTSI",
  mgdii: "MGDII", spad: "SPAD", dgci: "DGCI", rgb: "RGB", vant: "VANT",
  uav: "UAV", qtl: "QTL", gwas: "GWAS", dna: "DNA", rna: "RNA", pcr: "PCR",
  ieee: "IEEE", acm: "ACM", plos: "PLOS", bmc: "BMC", csa: "CSA",
  tcc: "TCC", ic: "IC", ppg: "PPG", app: "APP", ai: "AI", ia: "IA",
  ml: "ML", iot: "IoT", cfd: "CFD", ndvi: "NDVI", modis: "MODIS", lstm: "LSTM",
  inpe: "INPE", inmet: "INMET", lnls: "LNLS", cnpem: "CNPEM", ifusp: "IFUSP", ifgw: "IFGW",
  unicamp: "UNICAMP", unemat: "UNEMAT", ifmt: "IFMT", ufrj: "UFRJ", ufmg: "UFMG", ufpe: "UFPE",
  procev: "PROCEV", ppgfa: "PPGFA",
};

const KEEP_PROPER = new Set([
  "Brasil", "Brazil", "Southern", "Santa", "Catarina", "Rio", "Grande", "Sul", "Paraná", "São", "Paulo",
  "Minas", "Gerais", "Goiás", "Bahia", "Sergipe", "Luís", "Eduardo", "Magalhães", "Florianópolis",
  "Frederico", "Westphalen", "Jacutinga", "Getúlio", "Vargas", "Barra", "Azul", "Cacique", "Doble",
  "Oeste", "Paulista", "Sicredi", "Sucupira", "Tiago", "Olivoto", "Poatã", "Estrada", "Secretaria", "Municipal",
  "Encontro", "Nacional", "ImageR", "Pliman", "Metan", "McGLM", "Rotella", "Benefarm", "Ativa", "Gaussian",
  "Pearson's", "Gower's",
  "Linum", "Glycine", "Avena", "Triticum", "Zea", "Phaseolus", "Sclerotinia", "Azospirillum", "Trichoderma",
  "Thricoderma", "Spodoptera", "Humulus", "Allium", "Cucurbita", "Capsicum", "Fragaria", "Medicago",
  "Cymopsis", "Brachiaria", "Urochloa", "Brassica", "Hordeum", "Secale", "Oryza", "Solanum", "Ipomoea",
]);

const ABBREV_DOT_RE = /(?:\b(?:L|sp|spp|var|cv|subsp|Jr|Sr|Dr|Prof|Inc|Ltd|Co|et al|etc|org|ed|vol|fig|tab|cap|art|no|n|p|pp)|(?:^|[(\s])[A-Z])\.$/i;
const CAMEL_RE = /^(?:[A-Z]+[a-z]+[A-Z]|[a-z]+[A-Z])[A-Za-z0-9À-ÿ]*$/;
const CAP_PREP_WORDS = new Set(["De", "Da", "Do", "Dos", "Das", "Pelo", "Pela", "Para", "Com", "Em"]);

function capFirst(w) {
  return w ? w[0].toLocaleUpperCase("pt-BR") + w.slice(1) : w;
}

function splitToken(w) {
  const m = w.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
  return m ? [m[1], m[2], m[3]] : ["", w, ""];
}

function capWord(w) {
  if (!w) return w;
  // palavras com hífen: Mato-Grossense
  return w
    .split("-")
    .map((p) => capFirst(p))
    .join("-");
}

/** "JOÃO DA SILVA" → "João da Silva" (partículas em minúsculo, siglas preservadas). */
export function titleCaseName(s) {
  return String(s || "")
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w, i) => {
      if (ROMAN.test(w) && i > 0) return w.toUpperCase();
      const l = w.toLocaleLowerCase("pt-BR");
      if (i > 0 && LOWER_PT.has(l)) return l;
      return capWord(l);
    })
    .join(" ");
}

function fixJournalToken(w, i, forceCap, allUpper) {
  if (!allUpper && /^\(online\)$/.test(w)) return w;
  const [pre, core, post] = splitToken(w);
  if (!core) return w;
  const low = core.toLocaleLowerCase("pt-BR");
  if (core.includes("/")) {
    const sub = core.split("/").map((p) => {
      const lp = p.toLocaleLowerCase("pt-BR");
      if (ACRONYMS[lp]) return ACRONYMS[lp];
      if (!allUpper && p.length >= 2 && p === p.toLocaleUpperCase("pt-BR") && /\p{L}/u.test(p)) return p;
      if (forceCap || (!allUpper && p[0] && p[0] === p[0].toLocaleUpperCase("pt-BR") && p[0] !== p[0].toLocaleLowerCase("pt-BR"))) {
        return capFirst(lp);
      }
      if (LOWER_PT.has(lp) || LOWER_EN.has(lp)) return lp;
      return capFirst(lp);
    });
    return pre + sub.join("/") + post;
  }
  if (ACRONYMS[low]) return pre + ACRONYMS[low] + post;
  if (ROMAN.test(core) && (core.length >= 2 || i === 0 || allUpper)) return pre + core.toUpperCase() + post;
  if (!allUpper && core.length >= 2 && core === core.toLocaleUpperCase("pt-BR") && /^\p{L}+$/u.test(core)) return w;
  if (i > 0 && !forceCap && (LOWER_PT.has(low) || LOWER_EN.has(low))) return pre + low + post;
  if (core.includes("-")) {
    const hy = core.split("-").map((hp, hi) => {
      const hl = hp.toLocaleLowerCase("pt-BR");
      if (ACRONYMS[hl]) return ACRONYMS[hl];
      if (!allUpper && hp.length >= 2 && hp === hp.toLocaleUpperCase("pt-BR") && /^\p{L}+$/u.test(hp)) return hp;
      if (hi > 0 && (LOWER_PT.has(hl) || LOWER_EN.has(hl))) return hl;
      return capFirst(hl);
    });
    return pre + hy.join("-") + post;
  }
  return pre + capFirst(low) + post;
}

/** Títulos de periódico: "JOURNAL OF PHYTOPATHOLOGY" → "Journal of Phytopathology" (siglas preservadas). */
export function titleCaseJournal(s) {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  if (!t) return t;
  const words = t.split(" ");
  if (words.length === 1 && t === t.toLocaleUpperCase("pt-BR") && t.split("-").every((p) => ACRONYMS[p.toLocaleLowerCase("pt-BR")] || p.length <= 6)) {
    return t;
  }
  const letters = [...t].filter((ch) => /\p{L}/u.test(ch));
  const allUpper = letters.length > 0 && letters.every((ch) => ch === ch.toLocaleUpperCase("pt-BR"));
  return words
    .map((w, i) => {
      const prev = i > 0 ? words[i - 1] : "";
      const forceCap = i === 0 || prev.endsWith(":") || ["-", "–", "—"].includes(prev);
      return fixJournalToken(w, i, forceCap, allUpper);
    })
    .join(" ");
}

/** Normaliza siglas, algarismos romanos e preposições capitalizadas sem forçar Title Case em descrições em frase. */
function normalizeAcronymsAndPreps(s) {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  if (!t || isUpperText(t)) return s;
  const words = t.split(" ");
  if (words.length === 1 && t === t.toLocaleUpperCase("pt-BR")) return s;
  return words
    .map((w, i) => {
      const [pre, core, post] = splitToken(w);
      if (!core) return w;
      if (core.includes("/")) {
        const sub = core.split("/").map((p) => ACRONYMS[p.toLocaleLowerCase("pt-BR")] || p);
        return pre + sub.join("/") + post;
      }
      const low = core.toLocaleLowerCase("pt-BR");
      // Evita alterar termos ambíguos se já minúsculos como palavra comum no meio de frase (ex.: ia, ml)
      if (ACRONYMS[low] && !(core === low && ["ia", "ml", "ai"].includes(low))) {
        return pre + ACRONYMS[low] + post;
      }
      if (ROMAN.test(core) && core.length >= 2 && /[A-Z]/.test(core)) {
        return pre + core.toUpperCase() + post;
      }
      const prev = i > 0 ? words[i - 1] : "";
      const afterBreak = i === 0 || /[:.!?]$/.test(prev) || ["-", "–", "—"].includes(prev);
      if (!afterBreak && CAP_PREP_WORDS.has(core)) {
        return pre + low + post;
      }
      return w;
    })
    .join(" ");
}

/** Sentence case: só a 1ª letra (e siglas/nomes científicos preservados se misto). */
export function sentenceCase(s) {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  if (!t) return t;
  const isUpper = t === t.toUpperCase();
  const body = isUpper ? comNomesProprios(t.toLocaleLowerCase("pt-BR")) : t;
  return body[0].toLocaleUpperCase("pt-BR") + body.slice(1);
}

function isUpperSegment(seg) {
  const s = String(seg || "").trim();
  if (!s || s !== s.toLocaleUpperCase("pt-BR")) return false;
  const alphaWords = s
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}]/gu, ""))
    .filter((w) => w.length >= 2);
  if (alphaWords.length < 2) return false;
  const nonAcroLong = alphaWords.filter((w) => w.length >= 4 && !ACRONYMS[w.toLocaleLowerCase("pt-BR")]);
  return nonAcroLong.length >= 1;
}

/** Detecta textos inteiramente em MAIÚSCULAS ou com segmento relevante em MAIÚSCULAS. */
export function isUpperText(s) {
  const t = String(s || "").trim();
  if (!t) return false;
  if (isUpperSegment(t)) return true;
  return t.split(/[:–—]|\s-\s/).some((seg) => isUpperSegment(seg));
}

function smartSentenceSegment(seg) {
  const s = String(seg || "").trim().replace(/\s+/g, " ");
  if (!s) return s;
  const words = s.split(" ");
  const res = words
    .map((w, i) => {
      const [pre, core, post] = splitToken(w);
      if (!core) return w;
      const low = core.toLocaleLowerCase("pt-BR");
      let tok;
      if (ACRONYMS[low]) {
        tok = ACRONYMS[low];
      } else if (core.includes("-") && core.split("-").every((p) => !p || ACRONYMS[p.toLocaleLowerCase("pt-BR")])) {
        tok = core
          .split("-")
          .map((p) => (p ? ACRONYMS[p.toLocaleLowerCase("pt-BR")] : p))
          .join("-");
      } else if (ROMAN.test(core) && (i === 0 || core.length >= 2)) {
        tok = core.toUpperCase();
      } else if (core.length === 1 && core.toUpperCase() === "R" && i > 0) {
        tok = "R";
      } else {
        tok = i === 0 ? capFirst(low) : low;
      }
      return pre + tok + post;
    })
    .join(" ");
  return comNomesProprios(res ? res[0].toLocaleUpperCase("pt-BR") + res.slice(1) : res);
}

// IONS (e IONS ELO) é sigla em nome de evento. Em título de trabalho é palavra comum ("heavy ions"), por isso não está em ACRONYMS.
const siglasDeEvento = (s) => s.replace(/\bIons\b( Elo\b)?/g, (m) => m.toUpperCase());

/** Formata textos em MAIÚSCULAS preservando siglas, algarismos romanos e nomes de eventos. */
export function formatUpperText(s, cat = "") {
  if (!isUpperText(s)) return s;
  const t = String(s).trim().replace(/\s+/g, " ");
  if (cat === "eventos" && isUpperSegment(t)) return siglasDeEvento(titleCaseJournal(t));
  // só o trecho em maiúsculas muda; o que já está em caixa mista fica como está
  const tudo = isUpperSegment(t);
  return t
    .split(/(: | [-–—] )/)
    .map((p, i) => {
      if (i % 2 || !(tudo || isUpperSegment(p))) return p;
      // em eventos, o primeiro trecho é o nome do evento
      return cat === "eventos" && i === 0 ? siglasDeEvento(titleCaseJournal(p)) : smartSentenceSegment(p);
    })
    .join("");
}

/** Converte títulos em Title Case (Iniciais Maiúsculas) para Sentence case com preservação contextual. */
export function titleCaseToSentence(s) {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  if (!t || t === t.toLocaleUpperCase("pt-BR")) return s;
  const words = t.split(" ");
  if (words.length < 5) return s;
  if (/^(Defesa de|Qualificação de|Monitoria\s|Banca\s|Estágio Supervisionado|Comissão\s|Seleção\s|Supervisão\s|Programa Poatã|Site pessoal)/i.test(t)) {
    return s;
  }
  const contentAfter = [];
  const capAfter = [];
  for (let i = 1; i < words.length; i++) {
    const prev = words[i - 1];
    if (/[:!?]$/.test(prev) || ["-", "–", "—"].includes(prev) || (prev.endsWith(".") && !ABBREV_DOT_RE.test(prev))) continue;
    const bare = words[i].replace(/[^\p{L}\p{N}']/gu, "");
    const low = bare.toLocaleLowerCase("pt-BR");
    if (bare.length < 4 || LOWER_PT.has(low) || LOWER_EN.has(low) || bare === bare.toLocaleUpperCase("pt-BR")) continue;
    if (KEEP_PROPER.has(bare) || CAMEL_RE.test(bare) || /^[A-Z]+\d+/.test(bare)) continue;
    contentAfter.push(bare);
    if (bare[0] && bare[0] === bare[0].toLocaleUpperCase("pt-BR") && bare[0] !== bare[0].toLocaleLowerCase("pt-BR")) {
      capAfter.push(bare);
    }
  }
  if (contentAfter.length < 3 || capAfter.length / contentAfter.length < 0.55) return s;

  // "18ª Escola Mato-grossense de Física": depois do ordinal vem o nome do evento
  const doEvento = new Set();
  words.forEach((w, i) => {
    if (!/^\d+[ªºᵃᵒ°◦]$/.test(w)) return;
    for (let k = i + 1; k < words.length && (/^\p{Lu}/u.test(words[k]) || LOWER_PT.has(words[k])); k++) doEvento.add(k);
  });

  const frase = words
    .map((w, i) => {
      if (doEvento.has(i)) return w;
      const prev = i > 0 ? words[i - 1] : "";
      const startClause = i === 0 || /[:!?]$/.test(prev) || ["-", "–", "—"].includes(prev) || (prev.endsWith(".") && !ABBREV_DOT_RE.test(prev));
      const [pre, core, post] = splitToken(w);
      if (!core) return w;
      const low = core.toLocaleLowerCase("pt-BR");
      let tok;
      if (core.length >= 2 && core === core.toLocaleUpperCase("pt-BR") && /\p{L}/u.test(core)) {
        tok = core;
      } else if (ACRONYMS[low] && !(core === low && ["ia", "ml", "ai"].includes(low))) {
        tok = ACRONYMS[low];
      } else if (KEEP_PROPER.has(core) || CAMEL_RE.test(core) || /^[A-Z]+\d+/.test(core)) {
        tok = core;
      } else if (core.length === 1 && (core === "R" || core === "I" || (core === "L" && post.startsWith(".")))) {
        tok = core;
      } else if (ROMAN.test(core) && core.length >= 2) {
        tok = core.toUpperCase();
      } else if (core.includes("-")) {
        tok = core
          .split("-")
          .map((p, pi) => {
            if (!p) return p;
            const pl = p.toLocaleLowerCase("pt-BR");
            if (p.length >= 2 && p === p.toLocaleUpperCase("pt-BR") && /\p{L}/u.test(p)) return p;
            if (ACRONYMS[pl] && !(p === pl && ["ia", "ml", "ai"].includes(pl))) return ACRONYMS[pl];
            if (KEEP_PROPER.has(p) || CAMEL_RE.test(p)) return p;
            return pi === 0 && startClause ? capFirst(pl) : pl;
          })
          .join("-");
      } else {
        tok = startClause ? capFirst(low) : low;
      }
      return pre + tok + post;
    })
    .join(" ");
  return comNomesProprios(frase);
}

/** Limpa espaços, pontuação sobrando, traços assimétricos e siglas minúsculas comuns. */
export function cleanSpacesAndPunct(s) {
  let t = String(s || "");
  if (!t.trim()) return s;
  t = t
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+([,.;:?!)\]])/g, "$1")
    .replace(/([(\[])\s+/g, "$1")
    .replace(/([,;])([\p{L}])/gu, "$1 $2")
    .replace(/\s+-([\p{L}]{2,})/gu, " - $1")
    .replace(/\b(de|em|para|por):\s+/gi, "$1 ");
  if (t.endsWith("'") && (t.match(/'/g) || []).length === 1) {
    t = t.slice(0, -1).trim();
  }
  if (/[,;:]\s*$/.test(t)) {
    t = t.replace(/[,;:]+\s*$/, "").trim();
  } else if (t.endsWith(".") && !ABBREV_DOT_RE.test(t)) {
    t = t.slice(0, -1).trim();
  }
  t = t
    .replace(/\bai-based\b/gi, "AI-based")
    .replace(/\bimagens aéreas rgb\b/gi, "imagens aéreas RGB")
    .replace(/\(app\)/gi, "(APP)");
  return t;
}

/** "Tiago Olivoto" → "OLIVOTO, T." (ABNT) */
export function abntName(s) {
  const parts = titleCaseName(s).split(" ").filter(Boolean);
  if (parts.length < 2) return parts.join(" ").toUpperCase();
  let last = parts.pop();
  if (/^(Filho|Júnior|Junior|Neto|Sobrinho|Jr\.?)$/i.test(last) && parts.length > 1) last = `${parts.pop()} ${last}`;
  const ini = parts.filter((p) => !LOWER_PT.has(p.toLowerCase())).map((p) => `${p[0].toUpperCase()}.`).join(" ");
  return `${last.toUpperCase()}, ${ini}`;
}

/** "Tiago Olivoto" → "Olivoto T" (Vancouver) */
export function vancouverName(s) {
  const parts = titleCaseName(s).split(" ").filter(Boolean);
  if (parts.length < 2) return parts.join(" ");
  const last = parts.pop();
  return `${last} ${parts.filter((p) => !LOWER_PT.has(p.toLowerCase())).map((p) => p[0].toUpperCase()).join("")}`;
}

export function fileSafe(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// ---------- catálogo ----------
const TOOL_CLASSES = [
  { id: "sync", title: "Comparar e completar" },
  { id: "producoes", title: "Produções e métricas" },
  { id: "arquivos", title: "Comprovantes e pastas" },
  { id: "concursos", title: "Concursos e bancas" },
  { id: "utilitarios", title: "Textos, exportação e backup" },
];

/**
 * Processa `items` com até `concurrency` tarefas ao mesmo tempo (fila compartilhada),
 * parando de pegar novos itens quando `stop()` fica verdadeiro.
 */
async function runPool(items, concurrency, fn, stop = () => false) {
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length && !stop()) {
      const item = items[cursor++];
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, () => worker()));
}

/** Busca na Crossref com uma nova tentativa quando ela pede para diminuir o ritmo (429) ou cai a conexão. */
async function comRetentativa(fn) {
  try {
    return await fn();
  } catch (e) {
    if (!/429|too many|timed out|timeout|tempo esgotado|conex/i.test(String(e))) throw e;
    await new Promise((r) => setTimeout(r, 2500));
    return fn();
  }
}

/** A Crossref limita requisições simultâneas: a busca pelo título usa no máximo isto. */
const CROSSREF_MAX = 5;
// Categorias que o Importar do Lattes aceita (espelha export_lattes::CATEGORIAS).
const LATTES_EXPORT_CATS = new Set(["producoes", "patentes", "orientacoes", "bancas", "eventos"]);

// [id, título, descrição, classe]
const TOOLS = [
  ["pendencias", "Pendências", "Um registro por vez: solte o PDF ou corrija o que falta", "sync"],
  ["cross_check", "Comparar com o XML do Lattes", "Diferenças entre o app e o Lattes", "sync"],
  ["orcid_sync", "Comparar com o ORCID", "Importa os artigos que faltam aqui", "sync"],
  ["scholar_unmatched", "Comparar com o Google Scholar", "Artigos do Scholar que faltam aqui", "sync"],
  ["timemachine", "Comparar versões do Lattes", "O que mudou entre dois XMLs", "sync"],
  ["lattes_export", "Exportar para o Lattes", "XML para o Importar do Currículo Lattes", "sync"],
  ["duplicatas", "Duplicatas e vínculos", "Liga arquivos soltos e mostra registros repetidos", "sync"],
  ["openalex_metrics", "Métricas do OpenAlex", "Citações, índice h, acesso aberto e coautores", "producoes"],
  ["scholar", "Citações do Google Scholar", "Índice h, i10 e citações", "producoes"],
  ["citescore", "CiteScore e percentil", "Métricas da Scopus para as revistas dos seus artigos", "producoes"],
  ["qualis_oficial", "Qualis oficial da CAPES", "Importa a planilha e confere pelo ISSN ou nome", "producoes"],
  ["qualis", "Completar Qualis", "Repete o estrato que você já deu à mesma revista", "producoes"],
  ["dois", "Extrair DOIs", "Lê do PDF anexado ou busca o título na Crossref", "producoes"],
  ["pdfs", "Baixar PDFs por DOI", "Anexa os que têm acesso aberto", "producoes"],
  ["bibliometria", "Bibliometria e coautoria", "Rede de coautores e gráficos", "producoes"],
  ["discentes", "Produção com discentes", "Trabalhos com orientados, por ano e nível", "producoes"],
  ["vassoura", "Procurar comprovantes no computador", "Liga os PDFs de uma pasta", "arquivos"],
  ["invalid_proofs", "Corrigir arquivos ausentes", "Registros com arquivo apagado", "arquivos"],
  ["verificar", "Verificar arquivos", "Ausentes na pasta e arquivos sem registro", "arquivos"],
  ["folders_audit", "Limpar pastas", "Pastas vazias, sem vínculo e arquivos soltos", "arquivos"],
  ["renomear", "Renomear comprovantes", "001_titulo_do_trabalho.pdf", "arquivos"],
  ["diagnostico", "Testar a classificação", "Quanto o app acerta a categoria dos seus arquivos", "arquivos"],
  ["score_calculator", "Simular pontuação", "Quanto seu currículo pontua em um barema", "concursos"],
  ["baremas", "Baremas", "Grupos, itens, pesos e tetos dos editais", "concursos"],
  ["inscricao", "Pacote para inscrição", ".zip com registros e comprovantes", "concursos"],
  ["banca", "Banca avaliadora", "Importa candidatos, pontua, classifica e gera a ata", "concursos"],
  ["curriculo_rtf", "Formatar currículo do Lattes", "Do RTF da plataforma para um PDF", "utilitarios"],
  ["bib_exporter", "Exportar referências", "BibTeX, RIS, ABNT e Vancouver", "utilitarios"],
  ["padronizar", "Padronizar textos", "Maiúsculas, espaços e nomes, com prévia", "utilitarios"],
  ["formatar", "Formatar nomes e datas", "ABNT, Vancouver, ISO, por extenso", "utilitarios"],
  ["backup", "Backup e restauração", "Registros e comprovantes em um arquivo", "utilitarios"],
];

// Ferramentas em arquivo próprio, baixadas quando abertas: [arquivo, função].
const SOB_DEMANDA = {
  pendencias: ["pendenciasTool", "renderPendenciasTool"],
  qualis_oficial: ["qualisTool", "renderQualisTool"],
  discentes: ["discentesTool", "renderDiscentesTool"],
  lattes_export: ["lattesExportTool", "renderLattesExportTool"],
  bibliometria: ["biblioTool", "renderBiblioTool"],
  citescore: ["citescoreTool", "renderCitescoreTool"],
  diagnostico: ["diagnosticoTool", "renderDiagnosticoTool"],
  orcid_sync: ["academicTools", "renderOrcidSyncTool"],
  openalex_metrics: ["academicTools", "renderOpenAlexTool"],
  score_calculator: ["scoreAndBibTools", "renderScoreCalculatorTool"],
  bib_exporter: ["scoreAndBibTools", "renderBibExporterTool"],
  baremas: ["baremaEditor", "renderBaremaEditor"],
  inscricao: ["bancaTool", "renderInscricaoTool"],
  banca: ["bancaTool", "renderBancaTool"],
  curriculo_rtf: ["curriculoRtfTool", "renderCurriculoRtfTool"],
};

export class ToolsView {
  constructor({ container, onChanged, openLinker, fetchPdf, onCreateWithData, openRecord, openReport, onRota, previewer = null }) {
    this.el = container;
    this.previewer = previewer;
    this.onChanged = onChanged;
    this.openLinker = openLinker;
    this.fetchPdf = fetchPdf;
    this.onCreateWithData = onCreateWithData;
    this.openRecord = openRecord;
    this.openReport = openReport;
    this.onRota = onRota;
    this.active = null;
    this.activeClass = "all";
    this.states = {};
  }

  get state() {
    if (!this.active) return {};
    return (this.states[this.active] ||= {});
  }

  set state(v) {
    if (this.active) this.states[this.active] = v;
  }

  getState(k) {
    return (this.states[k] ||= {});
  }

  isRunning(k) {
    const s = this.states[k];
    return Boolean(
      s && (s.running || s.scholarSyncing || s.scanning || s.batchFindingDois || s.openalexSyncing || s.orcidSyncing)
    );
  }

  syncBackgroundBadge() {
    const runningKeys = Object.keys(this.states).filter((k) => this.isRunning(k));
    const navBtn = document.getElementById("nav-ferramentas");
    if (!navBtn) return;
    let badge = navBtn.querySelector(".bg-run-badge");
    if (runningKeys.length > 0) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "nav-count bg-run-badge";
        navBtn.appendChild(badge);
      }
      badge.textContent = `${runningKeys.length}`;
      badge.title = "Tarefa rodando em segundo plano";
    } else if (badge) {
      badge.remove();
    }
  }

  show() {
    this.active = null;
    this.render();
    this.syncBackgroundBadge();
  }

  render() {
    // gaveta de edição do Cadastro de baremas (fica no <body>): some ao sair da ferramenta
    if (this.active !== "baremas") document.getElementById("be-drawer-root")?.remove();
    if (this.active) return this.renderTool();
    const pilula = (id, titulo) =>
      `<button type="button" class="fpill ${this.activeClass === id ? "on" : ""}" aria-pressed="${this.activeClass === id}" data-tool-class="${id}">${titulo}</button>`;
    this.el.innerHTML = `
      <div class="tl-wrap">
        <div class="tl-search">
          <input type="search" id="tl-q" class="form-input" placeholder="Buscar ferramenta" value="${escapeHtml(this.query || "")}" aria-label="Buscar ferramenta" autocomplete="off" spellcheck="false" />
          <div class="fpills">${pilula("all", "Todas")}${TOOL_CLASSES.map((c) => pilula(c.id, c.title)).join("")}</div>
        </div>
        <div class="tl-sections"></div>
      </div>`;

    this.el.querySelectorAll("[data-tool-class]").forEach((b) =>
      b.addEventListener("click", () => {
        this.activeClass = b.dataset.toolClass;
        this.query = "";
        this.render();
      })
    );
    const q = this.el.querySelector("#tl-q");
    q.addEventListener("input", () => {
      this.query = q.value;
      this.renderSections();
    });
    q.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && q.value) {
        e.stopPropagation();
        q.value = this.query = "";
        this.renderSections();
      } else if (e.key === "Enter") {
        const first = this.el.querySelector(".tl-sections [data-tool]");
        if (first) this.open(first.dataset.tool);
      }
    });
    this.renderSections();
  }

  /** Lista de ferramentas, filtrada pela classe e pela busca (só esta parte é redesenhada ao digitar). */
  renderSections() {
    const fold = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const termos = fold(this.query).split(/\s+/).filter(Boolean);
    const casa = ([id, titulo, desc, classe]) => {
      const texto = fold(`${id} ${titulo} ${desc} ${TOOL_CLASSES.find((c) => c.id === classe).title}`);
      return termos.every((w) => texto.includes(w));
    };
    const linha = ([id, titulo, desc]) => {
      const estado = this.isRunning(id) ? "Em execução" : this.states[id]?.finished ? "Concluído" : "";
      return `<li><button type="button" class="hm-linha hm-atalho" data-tool="${id}"><span>${escapeHtml(titulo)}</span><small>${escapeHtml(desc)}</small>${estado ? `<span class="badge">${estado}</span>` : ""}${icone("right", 16)}</button></li>`;
    };
    // buscando, procura em todas as classes
    const classes = this.activeClass === "all" || termos.length ? TOOL_CLASSES : TOOL_CLASSES.filter((c) => c.id === this.activeClass);
    const html = classes
      .map((cls) => {
        const itens = TOOLS.filter((t) => t[3] === cls.id && casa(t));
        return itens.length ? `<section class="hm-panel"><header><h2>${cls.title}</h2></header><ul class="hm-lista">${itens.map(linha).join("")}</ul></section>` : "";
      })
      .join("");
    const box = this.el.querySelector(".tl-sections");
    box.innerHTML = html || `<p class="hm-nota">Nenhuma ferramenta com “${escapeHtml(this.query.trim())}”.</p>`;
    box.querySelectorAll("[data-tool]").forEach((b) => b.addEventListener("click", () => this.open(b.dataset.tool)));
  }

  open(k) {
    if (k === "duplicatas") return this.openLinker?.();
    if (!TOOLS.some((t) => t[0] === k)) return this.show();
    this.active = k;
    this.onRota?.(k);
    return this.render();
  }

  /** Fila de pendências começando em um registro ("categoria:id"). */
  abrirPendencias(chave = null) {
    const st = this.getState("pendencias");
    st.report = null;
    st.atual = chave;
    return this.open("pendencias");
  }

  shell(title, sub, body) {
    this.el.innerHTML = `
      <div class="tl-wrap">
        <div class="tl-head">
          <button type="button" class="ibtn" data-back title="Voltar para Ferramentas" aria-label="Voltar para Ferramentas">${icone("left", 20)}</button>
          <div><h2>${escapeHtml(title)}</h2>${sub ? `<p>${sub}</p>` : ""}</div>
        </div>
        <div class="tl-body">${body}</div>
      </div>`;
    this.el.querySelector("[data-back]").addEventListener("click", () => {
      this.active = null;
      this.onRota?.(null);
      this.render();
    });
  }

  async renderTool() {
    const alvo = this.active;
    const sobDemanda = SOB_DEMANDA[alvo];
    if (sobDemanda) {
      const [arquivo, funcao] = sobDemanda;
      try {
        const modulo = await import(`./tools/${arquivo}.js`);
        if (this.active === alvo) modulo[funcao](this);
      } catch (e) {
        console.error(e);
        this.shell(TOOLS.find((t) => t[0] === alvo)[1], "", `<p class="hm-nota">Não foi possível carregar esta ferramenta. Confira a conexão e abra de novo.</p>`);
      }
      return;
    }
    return {
      scholar: () => this.toolScholar(),
      scholar_unmatched: () => this.toolScholarUnmatched(),
      vassoura: () => this.toolVassoura(),
      invalid_proofs: () => this.toolInvalidProofs(),
      timemachine: () => this.toolTimeMachine(),
      cross_check: () => this.toolCrossCheck(),
      backup: () => this.toolBackup(),
      formatar: () => this.toolFormat(),
      padronizar: () => this.toolTidy(),
      renomear: () => this.toolRename(),
      verificar: () => this.toolCheck(),
      folders_audit: () => this.toolFoldersAudit(),
      qualis: () => this.toolQualis(),
      pdfs: () => this.toolPdfs(),
      dois: () => this.toolDois(),
    }[alvo]?.();
  }

  // ===== GOOGLE SCHOLAR (SERPAPI) =====
  async toolScholar() {
    const st = this.state;
    st.scholarConfig ??= null;
    st.scholarLoading ??= false;
    st.scholarSyncing ??= false;
    st.scholarReport ??= null;

    if (!st.scholarConfig && !st.scholarLoading) {
      st.scholarLoading = true;
      try {
        st.scholarConfig = await api.getScholarConfig();
      } catch (e) {
        console.error(e);
      } finally {
        st.scholarLoading = false;
      }
    }

    const cfg = st.scholarConfig || {};
    const rep = st.scholarReport;

    let body = "";

    if (st.scholarSyncing) {
      body = `
        <div class="loading-state" style="display:flex; flex-direction:column; gap:16px; padding:48px 0;">
          <div class="spinner"></div>
          <div style="font-size:var(--t-m); font-weight:500;">Consultando o Google Scholar…</div>
        </div>
      `;
    } else {
      const hasMetrics = cfg.total_citations != null || cfg.h_index != null || cfg.i10_index != null || Boolean(cfg.last_sync);
      const hasCreds = Boolean(cfg.author_id && cfg.serpapi_key);
      body = `
        <div class="scholar-tool-wrap">
          ${hasMetrics ? `
          <div class="scholar-metrics-row">
            <div class="scholar-metric-card">
              <div class="scholar-metric-val">${cfg.total_citations != null ? Number(cfg.total_citations).toLocaleString("pt-BR") : ""}</div>
              <div class="scholar-metric-lbl">Total de citações</div>
            </div>
            <div class="scholar-metric-card">
              <div class="scholar-metric-val">${cfg.h_index != null ? cfg.h_index : ""}</div>
              <div class="scholar-metric-lbl">Índice h</div>
            </div>
            <div class="scholar-metric-card">
              <div class="scholar-metric-val">${cfg.i10_index != null ? cfg.i10_index : ""}</div>
              <div class="scholar-metric-lbl">Índice i10</div>
            </div>
            <div class="scholar-metric-card">
              <div class="scholar-metric-val" style="font-size:var(--t-m); font-weight:600; line-height:2.2;">${cfg.last_sync || "Nunca"}</div>
              <div class="scholar-metric-lbl">Última sincronização</div>
            </div>
          </div>
          ` : ""}

          <div class="fila-card scholar-card">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <h3 style="margin:0; font-size:var(--t-l); font-weight:600;">Acesso</h3>
              ${cfg.author_name ? `<span class="badge" style="background:var(--surface-2); color:var(--text-muted); font-size:var(--t-s);">Autor: <b>${escapeHtml(cfg.author_name)}</b></span>` : ""}
            </div>

            <div class="form-grid">
              <div>
                <label class="form-label" style="display:block; margin-bottom:8px;">ID ou link do perfil no Google Scholar</label>
                <input type="text" id="tool-scholar-id" class="form-input" style="width:100%;" placeholder="Ex.: J_1kLk8AAAAJ ou URL do perfil" value="${escapeHtml(cfg.author_id || "")}" />
              </div>
              <div>
                <label class="form-label" style="display:block; margin-bottom:8px;">Chave da SerpApi</label>
                <div style="display:flex; gap:8px;">
                  <input type="password" id="tool-scholar-key" class="form-input" style="flex:1;" placeholder="Cole sua chave SerpApi" value="${escapeHtml(cfg.serpapi_key || "")}" />
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-toggle-tool-key" style="padding:0 12px;" title="Mostrar ou ocultar chave" aria-label="Mostrar ou ocultar chave">${icone("eye", 16)}</button>
                </div>
              </div>
            </div>

            <div style="font-size:var(--t-s); color:var(--text-muted);">
              100 buscas mensais gratuitas em <a href="#" id="tool-serpapi-link" style="color:var(--link); text-decoration:underline;">serpapi.com</a>.
            </div>

            <div style="margin-top:16px; display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
              <button type="button" class="btn ${hasCreds ? "btn-secondary" : "btn-primary"}" id="btn-tool-save-scholar">Salvar credenciais</button>
              <button type="button" class="btn ${hasCreds ? "btn-primary" : "btn-secondary"}" id="btn-tool-sync-scholar">Sincronizar citações</button>
              <button type="button" class="btn btn-secondary" id="btn-tool-goto-unmatched">Ver ausentes no Lattes</button>
            </div>
          </div>

          ${rep ? `
            <div class="fila-card scholar-card">
              <h3 style="margin-bottom:8px; font-size:var(--t-l); font-weight:600; color:var(--success);">
                ${escapeHtml(rep.author_name || "Resultado")}
              </h3>
              <p style="font-size:var(--t-m); color:var(--text-muted); margin-bottom:16px;">
                <b>${rep.scholar_articles_found}</b> ${rep.scholar_articles_found === 1 ? "artigo encontrado" : "artigos encontrados"} no Google Scholar, <b>${rep.matched_count}</b> ${rep.matched_count === 1 ? "produção atualizada" : "produções atualizadas"}.
              </p>
              ${rep.updated_items && rep.updated_items.length > 0 ? `
                <div class="scholar-table-wrap">
                  <table class="scholar-table">
                    <thead>
                      <tr>
                        <th>Ano</th>
                        <th>Título</th>
                        <th style="text-align:center;">Citações</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${rep.updated_items.map(it => `
                        <tr>
                          <td style="color:var(--text-muted);">${it.ano || ""}</td>
                          <td style="font-weight:500;">
                            ${escapeHtml(it.titulo)}
                            ${it.scholar_title && it.scholar_title.toLowerCase() !== it.titulo.toLowerCase() ? `<div style="font-size:var(--t-s); color:var(--text-muted); margin-top:2px;">Scholar: ${escapeHtml(it.scholar_title)}</div>` : ""}
                          </td>
                          <td style="text-align:center; white-space:nowrap;">
                            <span class="badge-citations">${it.citations_after}</span>
                          </td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
              ` : `<p style="font-size:var(--t-m); color:var(--text-muted);">Nenhuma produção precisou ser atualizada.</p>`}
            </div>
          ` : ""}
        </div>
      `;
    }

    this.shell(
      "Citações do Google Scholar",
      "",
      body
    );

    if (st.scholarSyncing) return;

    const toggleBtn = this.el.querySelector("#btn-toggle-tool-key");
    const keyInput = this.el.querySelector("#tool-scholar-key");
    if (toggleBtn && keyInput) {
      toggleBtn.addEventListener("click", () => {
        keyInput.type = keyInput.type === "password" ? "text" : "password";
      });
    }

    const serpLink = this.el.querySelector("#tool-serpapi-link");
    if (serpLink) {
      serpLink.addEventListener("click", (e) => {
        e.preventDefault();
        api.openUrl("https://serpapi.com");
      });
    }

    const idInput = this.el.querySelector("#tool-scholar-id");
    const saveBtn = this.el.querySelector("#btn-tool-save-scholar");
    if (saveBtn && idInput && keyInput) {
      saveBtn.addEventListener("click", async () => {
        const authorId = idInput.value.trim();
        const apiKey = keyInput.value.trim();
        try {
          saveBtn.disabled = true;
          await api.saveScholarConfig(authorId, apiKey);
          st.scholarConfig = await api.getScholarConfig();
          showToast("Credenciais salvas.", "success");
          this.toolScholar();
        } catch (e) {
          showToast(`Erro ao salvar: ${e}`, "error");
        } finally {
          saveBtn.disabled = false;
        }
      });
    }

    const syncBtn = this.el.querySelector("#btn-tool-sync-scholar");
    if (syncBtn && idInput && keyInput) {
      syncBtn.addEventListener("click", async () => {
        const authorId = idInput.value.trim();
        const apiKey = keyInput.value.trim();
        if (!authorId) {
          showToast("Informe o ID ou URL do Google Scholar.", "warning");
          idInput.focus();
          return;
        }
        if (!apiKey) {
          showToast("Informe sua chave SerpApi.", "warning");
          keyInput.focus();
          return;
        }

        try {
          st.scholarSyncing = true;
          this.syncBackgroundBadge();
          this.toolScholar();
          showToast("Consultando o Google Scholar…", "info", 4000);
          const rep = await api.syncScholarCitations(authorId, apiKey);
          st.scholarReport = rep;
          st.scholarConfig = await api.getScholarConfig();
          const unState = this.getState("scholar_unmatched");
          if (unState) {
            unState.data = null;
            unState.ignoredIds?.clear();
            unState.selectedScholarIds?.clear();
          }
          showToast(`Sincronização concluída: ${rep.matched_count} ${rep.matched_count === 1 ? "artigo atualizado" : "artigos atualizados"}.`, "success", 4000);
          this.onChanged && this.onChanged();
        } catch (e) {
          console.error(e);
          showToast(`Falha na sincronização: ${e}`, "error", 6000);
        } finally {
          st.scholarSyncing = false;
          this.syncBackgroundBadge();
          if (this.active === "scholar") this.toolScholar();
          else if (this.active === null && document.body.dataset.view === "ferramentas") this.render();
        }
      });
    }

    this.el.querySelector("#btn-tool-goto-unmatched")?.addEventListener("click", () => {
      this.open("scholar_unmatched");
    });
  }

  // ===== ARTIGOS DO SCHOLAR AUSENTES NO LATTES =====
  async toolScholarUnmatched() {
    const st = this.state;
    st.filterQuery ??= "";
    st.registeredIds ??= new Set();
    st.ignoredIds ??= new Set();
    st.selectedScholarIds ??= new Set();

    if (!st.data && !st.loading) {
      st.loading = true;
      this.shell(
        "Comparar com o Google Scholar",
        "",
        `<div class="loading-state" style="display:flex; flex-direction:column; gap:16px; padding:48px 0;"><div class="spinner"></div><div>Carregando publicações do Google Scholar…</div></div>`
      );
      try {
        st.data = await api.getUnmatchedScholarArticles(Boolean(st.forceRefresh));
      } catch (e) {
        st.error = String(e);
      } finally {
        st.loading = false;
        st.forceRefresh = false;
      }
      if (this.active !== "scholar_unmatched") return;
    }

    if (st.error) {
      this.shell(
        "Comparar com o Google Scholar",
        "",
        `<div class="fila-card">
          <b style="font-weight:600;">${escapeHtml(st.error)}</b>
          <p style="font-size:var(--t-m); color:var(--text-muted); max-width:60ch;">
            Configure o ID do Google Scholar e a chave da SerpApi antes de consultar.
          </p>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="btn btn-primary" data-go-scholar>Configurar Scholar</button>
            <button type="button" class="btn btn-secondary" data-retry-unmatched>Tentar novamente</button>
          </div>
        </div>`
      );
      this.el.querySelector("[data-go-scholar]")?.addEventListener("click", () => this.open("scholar"));
      this.el.querySelector("[data-retry-unmatched]")?.addEventListener("click", () => {
        st.error = null;
        st.data = null;
        this.toolScholarUnmatched();
      });
      return;
    }

    const rep = st.data || { author_name: "", total_scholar: 0, total_matched: 0, unmatched: [] };
    const allUnmatched = rep.unmatched || [];
    const remainingUnmatched = allUnmatched.filter((it, idx) => {
      const sId = it.scholar_id || String(idx);
      return !st.registeredIds.has(sId) && !st.ignoredIds.has(sId);
    });
    const q = (st.filterQuery || "").trim().toLowerCase();
    const visibleList = remainingUnmatched.filter((it) => {
      if (!q) return true;
      const t = (it.title || "").toLowerCase();
      const j = (it.journal || "").toLowerCase();
      const y = String(it.year || "");
      const a = (it.authors || "").toLowerCase();
      const d = (it.doi || "").toLowerCase();
      return t.includes(q) || j.includes(q) || y.includes(q) || a.includes(q) || d.includes(q);
    });

    const missingDoiCount = remainingUnmatched.filter((it) => !it.doi || !String(it.doi).trim()).length;
    const isBatchRunning = Boolean(st.batchFindingDois);
    const batchProg = st.batchProgress || { current: 0, total: 0, found: 0, currentTitle: "" };

    const renderDoiCell = (doi, sId) => {
      const hasDoi = Boolean(doi && String(doi).trim());
      const doiClean = hasDoi ? String(doi).trim() : "";
      if (hasDoi) {
        return `
          <div style="display:inline-flex; align-items:center; gap:4px;">
            <button type="button" class="btn-doi-link" data-open-doi="${escapeHtml(doiClean)}" style="background:none;border:none;padding:0;display:inline-flex;align-items:center;gap:4px;font-family:monospace;font-size:var(--t-s);color:var(--link);text-decoration:underline;text-underline-offset:2px;cursor:pointer;" title="Abrir DOI ${escapeHtml(doiClean)} no navegador"><span style="max-width:115px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(doiClean)}</span>
            </button>
            <button type="button" class="btn-copy-doi ibtn" data-copy-doi="${escapeHtml(doiClean)}" style="padding:2px 4px; font-size:var(--t-s); line-height:1; border-radius:var(--radius-xs); opacity:0.85;" title="Copiar DOI (${escapeHtml(doiClean)})" aria-label="Copiar DOI">
              ${icone("copy", 16)}
            </button>
          </div>
        `;
      }
      return `
        <button type="button" class="btn btn-secondary btn-xs" data-find-doi="${escapeHtml(sId)}" style="font-size:var(--t-s); padding:3px 8px;">
          Buscar DOI
        </button>
      `;
    };

    this.shell(
      "Comparar com o Google Scholar",
      "",
      `<div class="scholar-tool-wrap">
        <div class="scholar-metrics-row">
          <div class="scholar-metric-card">
            <div class="scholar-metric-val">${rep.total_scholar}</div>
            <div class="scholar-metric-lbl">No Google Scholar</div>
          </div>
          <div class="scholar-metric-card">
            <div class="scholar-metric-val" style="color:var(--success);">${rep.total_matched + st.registeredIds.size}</div>
            <div class="scholar-metric-lbl">No Lattes</div>
          </div>
          <div class="scholar-metric-card">
            <div class="scholar-metric-val" style="color:${remainingUnmatched.length > 0 ? "var(--warning)" : "var(--success)"};">
              ${remainingUnmatched.length}
            </div>
            <div class="scholar-metric-lbl">Ausentes no Lattes</div>
          </div>
          ${rep.author_name ? `
          <div class="scholar-metric-card">
            <div class="scholar-metric-val" style="font-size:var(--t-m); font-weight:600; line-height:2.2;">
              ${escapeHtml(rep.author_name)}
            </div>
            <div class="scholar-metric-lbl">Autor</div>
          </div>` : ""}
        </div>

        <div style="margin-top:16px; display:flex; gap:12px; align-items:center; flex-wrap:wrap; justify-content:space-between;">
          <div style="flex:1; min-width:260px; max-width:480px;">
            <input type="search" id="scholar-unmatched-search" class="form-input" placeholder="Filtrar por título, periódico, ano ou DOI" value="${escapeHtml(st.filterQuery || "")}" style="width:100%;" />
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${st.selectedScholarIds.size > 0 ? `
              <button type="button" class="btn btn-secondary btn-sm" id="btn-scholar-ignore-selected" style="color:var(--danger, #ef4444); font-weight:600;" title="Ocultar selecionados até a próxima sincronização">
                Ignorar selecionados (${st.selectedScholarIds.size})
              </button>
            ` : ""}
            ${isBatchRunning ? `
              <button type="button" class="btn btn-secondary btn-sm" id="btn-scholar-stop-batch-doi" style="color:var(--danger); font-weight:600;" title="Interromper busca de DOIs">
                Parar busca (${batchProg.current}/${batchProg.total})
              </button>
            ` : `
              <button type="button" class="btn ${missingDoiCount > 0 ? "btn-primary" : "btn-secondary"} btn-sm" id="btn-scholar-find-all-dois" ${missingDoiCount === 0 ? "disabled" : ""} title="Busca o DOI dos artigos pendentes pela Crossref">
                Buscar DOIs${missingDoiCount > 0 ? ` (${missingDoiCount})` : ""}
              </button>
            `}
            <button type="button" class="btn ${missingDoiCount === 0 && !isBatchRunning ? "btn-primary" : "btn-secondary"} btn-sm" id="btn-scholar-force-refresh" title="Recarrega os artigos do Google Scholar" ${isBatchRunning ? "disabled" : ""}>
              Atualizar do Scholar
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-scholar-view-metrics" title="Abrir citações e métricas do Google Scholar">
              Ver métricas
            </button>
          </div>
        </div>

        ${st.ignoredIds.size > 0 ? `
          <div style="margin-top:16px; padding:8px 16px; background:var(--surface-2); border-radius:var(--radius-lg); border:1px solid var(--border-light); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
            <div style="font-size:var(--t-s); color:var(--text-secondary); display:flex; align-items:center; gap:8px;">
              <span><b>${st.ignoredIds.size}</b> ${st.ignoredIds.size === 1 ? "artigo ignorado" : "artigos ignorados"} até a próxima sincronização.</span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-restore-ignored-scholar" style="font-size:var(--t-s); padding:4px 12px; white-space:nowrap;" title="Restaurar artigos ignorados">
              Restaurar ignorados (${st.ignoredIds.size})
            </button>
          </div>
        ` : ""}

        ${isBatchRunning ? `
          <div style="margin-top:12px; padding:8px 16px; background:var(--surface-2); border-radius:var(--radius-lg); border:1px solid var(--border-light);">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:var(--t-s); margin-bottom:8px;">
              <span id="scholar-batch-progress-label"><b>Buscando DOIs…</b> ${batchProg.current} de ${batchProg.total} ${batchProg.total === 1 ? "analisado" : "analisados"}, <b style="color:var(--success);">${batchProg.found} ${batchProg.found === 1 ? "encontrado" : "encontrados"}</b></span>
              <span style="color:var(--text-muted); font-size:var(--t-s); max-width:280px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" id="scholar-batch-cur-title">${escapeHtml(batchProg.currentTitle || "")}</span>
            </div>
            <div class="tl-progress" style="margin:0;"><i style="width:${batchProg.total ? Math.round((batchProg.current / batchProg.total) * 100) : 0}%"></i></div>
          </div>
        ` : ""}

        ${remainingUnmatched.length === 0 ? `
          <div class="tl-empty" style="margin-top:24px;">
            <b>Todos os artigos do Google Scholar já estão em Produções.</b>
            <p style="color:var(--text-muted); font-size:var(--t-m); margin-top:8px;">${rep.total_matched} de ${rep.total_scholar} correspondidos.</p>
          </div>
        ` : `
          <div class="tl-table" style="margin-top:16px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:38px; text-align:center;">
                    <input type="checkbox" id="scholar-select-all" title="Selecionar todos os artigos visíveis" />
                  </th>
                  <th style="width:40px; text-align:center;">#</th>
                  <th style="width:65px; text-align:center;">Ano</th>
                  <th>Título</th>
                  <th style="width:230px;">Periódico</th>
                  <th style="width:75px; text-align:center;">Citações</th>
                  <th style="width:185px;">DOI</th>
                  <th style="width:145px; text-align:center;">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${visibleList.length === 0 ? `
                  <tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-muted);">Nenhum artigo corresponde à busca. Limpe o filtro para ver todos.</td></tr>
                ` : visibleList.map((it, idx) => {
        const sId = it.scholar_id || String(allUnmatched.indexOf(it));
        const isRegistered = st.registeredIds.has(sId);
        const isSelected = st.selectedScholarIds.has(sId);
        return `
                    <tr data-row-id="${escapeHtml(sId)}" class="${isSelected ? "row-selected" : ""}">
                      <td style="text-align:center;">
                        <input type="checkbox" class="scholar-row-chk" data-scholar-id="${escapeHtml(sId)}" ${isSelected ? "checked" : ""} />
                      </td>
                      <td style="text-align:center; color:var(--text-muted); font-size:var(--t-s);">${idx + 1}</td>
                      <td style="text-align:center; font-weight:600;">${it.year || ""}</td>
                      <td>
                        <div style="font-weight:600; line-height:1.35; margin-bottom:3px;">
                          ${it.link ? `<a href="${escapeHtml(it.link)}" target="_blank" rel="noopener" style="color:var(--text); text-decoration:none;" class="hover-underline" title="Abrir artigo no Google Scholar">${escapeHtml(it.title)}</a>` : escapeHtml(it.title)}
                        </div>
                        ${it.authors ? `<div style="font-size:var(--t-s); color:var(--text-muted);">${escapeHtml(it.authors)}</div>` : ""}
                      </td>
                      <td style="font-size:var(--t-s); color:var(--text-secondary); line-height:1.3;">
                        ${it.journal ? escapeHtml(it.journal) : '<span style="color:var(--text-muted); font-style:italic;">Não informado</span>'}
                      </td>
                      <td style="text-align:center;">
                        <span class="badge" style="color:var(--success); font-weight:600; font-size:var(--t-s); padding:2px 8px; border-radius:var(--radius-lg);">
                          ${it.citations != null ? it.citations : 0}
                        </span>
                      </td>
                      <td data-cell-doi="${escapeHtml(sId)}">
                        ${renderDoiCell(it.doi, sId)}
                      </td>
                      <td style="text-align:center;">
                        ${isRegistered ? `
                          <span class="badge" style="color:var(--success); font-weight:600; font-size:var(--t-s); padding:3px 8px; border-radius:var(--radius-sm);">
                            Cadastrado
                          </span>
                        ` : `
                          <div style="display:flex; gap:8px; justify-content:center; align-items:center;">
                            <button type="button" class="btn btn-secondary btn-xs" data-create-art="${escapeHtml(sId)}" style="white-space:nowrap; padding:4px 12px; font-size:var(--t-s); font-weight:600; border-radius:var(--radius-sm);" title="Cadastrar em Produções">
                              Cadastrar
                            </button>
                            <button type="button" class="btn btn-secondary btn-xs" data-ignore-art="${escapeHtml(sId)}" style="padding:4px 8px; font-size:var(--t-s); border-radius:var(--radius-sm);" title="Ignorar até a próxima sincronização" aria-label="Ignorar">
                              ${icone("close", 16)}
                            </button>
                          </div>
                        `}
                      </td>
                    </tr>
                  `;
      }).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>`
    );

    const searchInput = this.el.querySelector("#scholar-unmatched-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        st.filterQuery = e.target.value;
        this.toolScholarUnmatched();
      });
      if (document.activeElement !== searchInput && st.filterQuery) {
        searchInput.focus();
        searchInput.setSelectionRange(st.filterQuery.length, st.filterQuery.length);
      }
    }

    this.el.querySelector("#btn-scholar-force-refresh")?.addEventListener("click", () => {
      st.forceRefresh = true;
      st.data = null;
      st.ignoredIds?.clear();
      st.selectedScholarIds?.clear();
      this.toolScholarUnmatched();
    });

    this.el.querySelector("#btn-scholar-ignore-selected")?.addEventListener("click", () => {
      const count = st.selectedScholarIds.size;
      if (count === 0) return;
      st.selectedScholarIds.forEach((id) => st.ignoredIds.add(id));
      st.selectedScholarIds.clear();
      showToast(`${count} ${count === 1 ? "artigo ignorado" : "artigos ignorados"} até a próxima sincronização.`, "info", 3500);
      this.toolScholarUnmatched();
    });

    this.el.querySelector("#btn-restore-ignored-scholar")?.addEventListener("click", () => {
      const count = st.ignoredIds.size;
      st.ignoredIds.clear();
      showToast(`${count} ${count === 1 ? "artigo restaurado" : "artigos restaurados"}.`, "success", 3000);
      this.toolScholarUnmatched();
    });

    const selectAllChk = this.el.querySelector("#scholar-select-all");
    if (selectAllChk && visibleList.length > 0) {
      const visibleIds = visibleList.map((it) => it.scholar_id || String(allUnmatched.indexOf(it)));
      const selectedCount = visibleIds.filter((id) => st.selectedScholarIds.has(id)).length;
      selectAllChk.checked = selectedCount === visibleIds.length;
      selectAllChk.indeterminate = selectedCount > 0 && selectedCount < visibleIds.length;
      selectAllChk.addEventListener("change", (e) => {
        const checked = e.target.checked;
        visibleIds.forEach((id) => {
          if (checked) st.selectedScholarIds.add(id);
          else st.selectedScholarIds.delete(id);
        });
        this.toolScholarUnmatched();
      });
    }

    this.el.querySelector("#btn-scholar-view-metrics")?.addEventListener("click", () => {
      this.open("scholar");
    });

    const tabela = this.el.querySelector(".tl-table");
    if (tabela) {
      tabela.addEventListener("change", (e) => {
        const chk = e.target.closest(".scholar-row-chk");
        if (chk) {
          const sId = chk.dataset.scholarId;
          if (chk.checked) st.selectedScholarIds.add(sId);
          else st.selectedScholarIds.delete(sId);
          this.toolScholarUnmatched();
        }
      });

      tabela.addEventListener("click", async (e) => {
        const ignoreBtn = e.target.closest("[data-ignore-art]");
        if (ignoreBtn) {
          const sId = ignoreBtn.dataset.ignoreArt;
          st.ignoredIds.add(sId);
          st.selectedScholarIds.delete(sId);
          showToast("Artigo ignorado (oculto até a próxima sincronização).", "info", 3000);
          this.toolScholarUnmatched();
          return;
        }
        const openDoiBtn = e.target.closest("[data-open-doi]");
        if (openDoiBtn) {
          e.preventDefault();
          const d = openDoiBtn.dataset.openDoi;
          if (d) api.openDoi(d).catch((err) => showToast(`Erro ao abrir DOI: ${err}`, "error"));
          return;
        }

        const copyDoiBtn = e.target.closest("[data-copy-doi]");
        if (copyDoiBtn) {
          e.preventDefault();
          e.stopPropagation();
          const d = copyDoiBtn.dataset.copyDoi;
          if (d) {
            let copied = false;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(d);
                copied = true;
              }
            } catch {}
            if (!copied) {
              try {
                const ta = document.createElement("textarea");
                ta.value = d;
                ta.style.position = "fixed";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
                copied = true;
              } catch {}
            }
            if (copied) {
              const prevHtml = copyDoiBtn.innerHTML;
              copyDoiBtn.innerHTML = icone("check", 16);
              copyDoiBtn.style.color = "var(--success)";
              setTimeout(() => {
                if (copyDoiBtn) {
                  copyDoiBtn.innerHTML = prevHtml;
                  copyDoiBtn.style.color = "";
                }
              }, 1800);
              showToast(`DOI copiado: ${d}`, "success", 2500);
            } else {
              showToast("Não foi possível copiar para a área de transferência.", "error");
            }
          }
          return;
        }

        const openUrlBtn = e.target.closest("[data-open-url]");
        if (openUrlBtn) {
          e.preventDefault();
          const u = openUrlBtn.dataset.openUrl;
          if (u) api.openUrl(u).catch((err) => showToast(`Erro ao abrir link: ${err}`, "error"));
          return;
        }

        const findBtn = e.target.closest("[data-find-doi]");
        if (findBtn) {
          const sId = findBtn.dataset.findDoi;
          const item = allUnmatched.find((x, i) => (x.scholar_id || String(i)) === sId);
          if (!item) return;
          findBtn.disabled = true;
          findBtn.innerHTML = "Buscando...";
          try {
            const doi = await api.findDoiByTitle(item.title);
            if (doi) {
              item.doi = doi;
              const cell = this.el.querySelector(`[data-cell-doi="${sId}"]`);
              if (cell) {
                cell.innerHTML = renderDoiCell(doi, sId);
              }
              showToast(`DOI encontrado: ${doi}`, "success", 3000);
            } else {
              findBtn.disabled = false;
              findBtn.innerHTML = "Não encontrado";
              setTimeout(() => { if (findBtn) findBtn.innerHTML = "Buscar DOI"; }, 2500);
            }
          } catch (err) {
            findBtn.disabled = false;
            findBtn.innerHTML = "Erro";
            showToast(String(err), "error");
          }
          return;
        }

        const createBtn = e.target.closest("[data-create-art]");
        if (createBtn) {
          const sId = createBtn.dataset.createArt;
          const item = allUnmatched.find((x, i) => (x.scholar_id || String(i)) === sId);
          if (!item) return;

          const initialData = {
            titulo: item.title,
            ano: item.year,
            journal: item.journal || "",
            identifier: item.doi || "",
            tipo: "Artigos completos",
            citations: item.citations != null ? item.citations : null,
          };

          const onSavedCallback = () => {
            st.registeredIds.add(sId);
            st.selectedScholarIds.delete(sId);
            showToast("Artigo cadastrado em Produções.", "success", 3500);
            this.toolScholarUnmatched();
            this.onChanged && this.onChanged();
          };

          if (this.onCreateWithData) {
            this.onCreateWithData("producoes", initialData, onSavedCallback);
          } else if (window._app) {
            window._app.openCreateRecordWithData("producoes", initialData, onSavedCallback);
          }
        }
      });
    }

    this.el.querySelector("#btn-scholar-find-all-dois")?.addEventListener("click", async () => {
      const candidates = remainingUnmatched.filter((it) => !it.doi || !String(it.doi).trim());
      if (!candidates.length) {
        showToast("Todas as publicações visíveis já possuem DOI.", "info");
        return;
      }
      st.batchFindingDois = true;
      st.batchStop = false;
      st.batchProgress = { current: 0, total: candidates.length, found: 0, currentTitle: "" };
      this.syncBackgroundBadge();
      this.toolScholarUnmatched();

      const CONCURRENCY = 3;
      let cursor = 0;

      const worker = async () => {
        while (cursor < candidates.length && !st.batchStop) {
          const item = candidates[cursor++];
          const sId = item.scholar_id || String(allUnmatched.indexOf(item));
          st.batchProgress.currentTitle = item.title ? (item.title.length > 45 ? item.title.slice(0, 45) + "…" : item.title) : "";

          const cell = this.el.querySelector(`[data-cell-doi="${sId}"]`);
          if (cell) cell.innerHTML = `<span style="font-size:var(--t-s); color:var(--text-muted);">buscando…</span>`;

          try {
            const doi = await api.findDoiByTitle(item.title);
            if (doi) {
              item.doi = doi;
              st.batchProgress.found++;
              if (cell) cell.innerHTML = renderDoiCell(doi, sId);
            } else {
              if (cell) cell.innerHTML = renderDoiCell(null, sId);
            }
          } catch {
            if (cell) cell.innerHTML = renderDoiCell(null, sId);
          }

          st.batchProgress.current++;

          const bar = this.el.querySelector(".tl-progress i");
          if (bar) bar.style.width = `${Math.round((st.batchProgress.current / candidates.length) * 100)}%`;
          const lbl = this.el.querySelector("#scholar-batch-progress-label");
          if (lbl) {
            lbl.innerHTML = `<b>Buscando DOIs…</b> ${st.batchProgress.current} de ${candidates.length} ${candidates.length === 1 ? "analisado" : "analisados"}, <b style="color:var(--success);">${st.batchProgress.found} ${st.batchProgress.found === 1 ? "encontrado" : "encontrados"}</b>`;
          }
          const curEl = this.el.querySelector("#scholar-batch-cur-title");
          if (curEl) curEl.textContent = st.batchProgress.currentTitle;
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, candidates.length) }, () => worker()));

      const foundTotal = st.batchProgress ? st.batchProgress.found : 0;
      st.batchFindingDois = false;
      st.batchProgress = null;
      this.syncBackgroundBadge();
      showToast(`Busca concluída: ${foundTotal} ${foundTotal === 1 ? "DOI encontrado" : "DOIs encontrados"}.`, foundTotal > 0 ? "success" : "info", 4000);
      this.toolScholarUnmatched();
    });

    this.el.querySelector("#btn-scholar-stop-batch-doi")?.addEventListener("click", () => {
      st.batchStop = true;
      const btn = this.el.querySelector("#btn-scholar-stop-batch-doi");
      if (btn) btn.textContent = "Parando…";
    });
  }

  // ===== VASSOURA DE COMPROVANTES =====
  async toolVassoura() {
    const st = this.state;
    st.filter ??= "all";
    st.moveFiles ??= false;
    st.sel ??= new Set();

    if (!st.folder) {
      this.shell(
        "Procurar comprovantes no computador",
        "",
        `<div class="vs-welcome">
          <div class="vs-hero">
            <h3>Escolha uma pasta com comprovantes</h3>
            <p>O app lê o texto dos PDFs e sugere o vínculo com registros sem comprovante.</p>
          </div>
          <div class="vs-actions">
            <button type="button" class="btn btn-primary" data-vs="pick">Escolher pasta</button>
          </div>
          <div class="dd-note">Por padrão os arquivos são copiados; você pode optar por mover para a pasta do Lattes.</div>
        </div>`
      );

      this.el.querySelector('[data-vs="pick"]')?.addEventListener("click", async () => {
        try {
          const folder = await api.pickFolder("Escolha a pasta com os comprovantes");
          if (!folder) return;
          st.folder = folder;
          st.scanning = true;
          this.toolVassoura();
          st.matches = await api.scanVassoura(folder);
          st.sel = new Set(st.matches.map((_, i) => i));
          st.scanning = false;
          this.toolVassoura();
        } catch (e) {
          st.scanning = false;
          showToast(`Erro ao varrer pasta: ${e}`, "error");
          this.toolVassoura();
        }
      });
      return;
    }

    if (st.scanning) {
      this.shell(
        "Procurar comprovantes no computador",
        `Pasta: <code>${escapeHtml(st.folder)}</code>`,
        `<div class="loading-state" style="display:flex; flex-direction:column; gap:16px;">
          <div class="spinner"></div>
          <div>Lendo os PDFs da pasta…</div>
        </div>`
      );
      return;
    }

    const matches = st.matches || [];
    const highMatches = matches.filter((m) => m.score >= 70);
    const medMatches = matches.filter((m) => m.score < 70);

    const filtered = st.filter === "high" ? highMatches : st.filter === "med" ? medMatches : matches;
    const mb = (b) => (b / 1048576).toFixed(1).replace(".", ",") + " MB";

    this.shell(
      "Procurar comprovantes no computador",
      `Pasta: <code>${escapeHtml(st.folder)}</code>`,
      `<div class="vs-container">
        <div class="tl-bar">
          ${matches.length ? `<div class="seg tl-seg-sm">
            <button type="button" data-flt="all" class="${st.filter === "all" ? "on" : ""}">Todos (${matches.length})</button>
            ${highMatches.length ? `<button type="button" data-flt="high" class="${st.filter === "high" ? "on" : ""}">Alta confiança ≥70% (${highMatches.length})</button>` : ""}
            ${medMatches.length ? `<button type="button" data-flt="med" class="${st.filter === "med" ? "on" : ""}">Média confiança (${medMatches.length})</button>` : ""}
          </div>` : ""}
          <div style="flex:1"></div>
          <button type="button" class="btn ${matches.length ? "btn-secondary" : "btn-primary"} btn-sm" data-vs="pick-other">Trocar pasta</button>
        </div>

        ${matches.length ? `
          <div class="vs-opt-bar">
            <label class="vs-mode-opt">
              <input type="checkbox" data-vs="move" ${st.moveFiles ? "checked" : ""}/>
              <span>Mover arquivos originais (desmarcado: copia o arquivo)</span>
            </label>
            <div style="flex:1"></div>
            <button type="button" class="btn btn-secondary btn-sm" data-vs="all">${st.sel.size === matches.length ? "Desmarcar todos" : "Marcar todos"}</button>
            <button type="button" class="btn btn-primary btn-sm" data-vs="apply" ${!st.sel.size ? "disabled" : ""}>
              Vincular (${st.sel.size})
            </button>
          </div>

          <div class="tl-table">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:36px"></th>
                  <th style="width:105px">Confiança</th>
                  <th>Arquivo</th>
                  <th>Registro correspondente</th>
                  <th>Destino</th>
                  <th style="width:60px">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((m) => {
        const globalIdx = matches.indexOf(m);
        const isHigh = m.score >= 70;
        const scoreColor = isHigh ? "var(--success)" : "var(--warning)";
        return `
                    <tr>
                      <td>
                        <input type="checkbox" data-idx="${globalIdx}" ${st.sel.has(globalIdx) ? "checked" : ""}/>
                      </td>
                      <td>
                        <span class="badge" style="color:${scoreColor}; font-weight:600;">
                          ${m.score}%
                        </span>
                      </td>
                      <td>
                        <div class="vs-file-info">
                          <b title="${escapeHtml(m.file_path)}">${escapeHtml(m.file_name)}</b>
                          <small class="muted">${mb(m.file_size)}, ${escapeHtml(m.match_reason)}</small>
                        </div>
                      </td>
                      <td>
                        <div class="vs-rec-info">
                          <span class="badge badge-tipo">${escapeHtml(m.category_label)}</span>
                          ${m.record_year ? `<span class="badge" style="background:var(--surface-3);color:var(--text-secondary)">${m.record_year}</span>` : ""}
                          <div class="vs-rec-title">${escapeHtml(m.record_title)}</div>
                          ${m.record_extra ? `<small class="muted">${escapeHtml(m.record_extra)}</small>` : ""}
                        </div>
                      </td>
                      <td class="mono sm" title="${escapeHtml(m.suggested_folder + "\\" + m.suggested_filename)}">
                        <small style="color:var(--link)">${escapeHtml(m.suggested_folder)}</small><br>
                        ${escapeHtml(m.suggested_filename)}
                      </td>
                      <td style="text-align:right">
                        <button type="button" class="ibtn" data-open="${escapeHtml(m.file_path)}" title="Abrir PDF" aria-label="Abrir PDF">${icone("eye", 16)}</button>
                        <button type="button" class="ibtn" data-reveal="${escapeHtml(m.file_path)}" title="Mostrar na pasta" aria-label="Mostrar na pasta">${icone("folder", 16)}</button>
                      </td>
                    </tr>
                  `;
      }).join("")}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="tl-empty">
            Nenhum comprovante compatível nesta pasta. Escolha outra pasta para procurar.
          </div>
        `}
      </div>`
    );

    this.el.querySelectorAll("[data-flt]").forEach((b) => b.addEventListener("click", () => {
      st.filter = b.dataset.flt;
      this.toolVassoura();
    }));

    this.el.querySelector('[data-vs="pick-other"]')?.addEventListener("click", async () => {
      st.folder = null;
      st.matches = null;
      this.toolVassoura();
    });

    this.el.querySelector('[data-vs="move"]')?.addEventListener("change", (e) => {
      st.moveFiles = e.target.checked;
    });

    this.el.querySelector('[data-vs="all"]')?.addEventListener("click", () => {
      if (st.sel.size === matches.length) {
        st.sel.clear();
      } else {
        st.sel = new Set(matches.map((_, i) => i));
      }
      this.toolVassoura();
    });

    this.el.querySelectorAll("[data-idx]").forEach((chk) => chk.addEventListener("change", () => {
      const idx = Number(chk.dataset.idx);
      if (chk.checked) st.sel.add(idx);
      else st.sel.delete(idx);
      const applyBtn = this.el.querySelector('[data-vs="apply"]');
      if (applyBtn) {
        applyBtn.textContent = `Vincular (${st.sel.size})`;
        applyBtn.disabled = !st.sel.size;
      }
    }));

    this.el.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", () => {
      api.openFile(btn.dataset.open).catch((e) => showToast(`Erro ao abrir: ${e}`, "error"));
    }));

    this.el.querySelectorAll("[data-reveal]").forEach((btn) => btn.addEventListener("click", () => {
      api.revealInExplorer(btn.dataset.reveal).catch((e) => showToast(`Erro: ${e}`, "error"));
    }));

    this.el.querySelector('[data-vs="apply"]')?.addEventListener("click", async () => {
      const todo = [...st.sel].map((i) => matches[i]).filter(Boolean);
      if (!todo.length) return;
      const actionWord = st.moveFiles ? "mover e vincular" : "copiar e vincular";
      if (!window.confirm(`Deseja ${actionWord} ${todo.length} ${todo.length === 1 ? "comprovante" : "comprovantes"}?`)) return;

      const itemsToApply = todo.map((m) => ({
        file_path: m.file_path,
        category: m.category,
        record_id: m.record_id,
        suggested_folder: m.suggested_folder,
        suggested_filename: m.suggested_filename,
      }));

      try {
        const res = await api.applyVassoura(itemsToApply, st.moveFiles);
        const errTxt = res.errors.length ? `, ${res.errors.length} ${res.errors.length === 1 ? "erro" : "erros"}` : "";
        showToast(`${res.ok} ${res.ok === 1 ? "comprovante vinculado" : "comprovantes vinculados"}${errTxt}.`, res.errors.length ? "warning" : "success", 4000);
        st.matches = matches.filter((m) => !st.sel.has(matches.indexOf(m)));
        st.sel.clear();
        this.onChanged && this.onChanged();
        this.toolVassoura();
      } catch (e) {
        showToast(`Erro ao aplicar: ${e}`, "error");
      }
    });
  }

  // ===== PROCURAR COMPROVANTES INVÁLIDOS =====
  async toolInvalidProofs() {
    const st = this.state;
    st.searchQuery ??= "";
    st.categoryFilter ??= "all";
    st.selectedKeys ||= new Set();

    const itemKey = (it) => `${it.category}:${it.id}:${it.path}`;

    if (!st.fc && !st.fcLoading) {
      st.fcLoading = true;
      this.shell(
        "Corrigir arquivos ausentes",
        "",
        `<div class="loading-state" style="display:flex; flex-direction:column; gap:16px; padding:48px 0;">
          <div class="spinner"></div>
          <div>Verificando os arquivos vinculados…</div>
        </div>`
      );
      try {
        st.fc = await api.checkFiles();
      } catch (e) {
        showToast(`Erro ao verificar arquivos: ${e}`, "error");
        st.fc = { total_vinculados: 0, ausentes: [], orfaos: [], orfaos_bytes: 0 };
      } finally {
        st.fcLoading = false;
      }
      if (this.active !== "invalid_proofs") return;
    }

    const fc = st.fc || { total_vinculados: 0, ausentes: [], orfaos: [], orfaos_bytes: 0 };
    const allAusentes = fc.ausentes || [];
    const totalInvalid = allAusentes.length;
    const totalValid = Math.max(0, fc.total_vinculados - totalInvalid);

    // Contagem de inválidos por categoria para as pílulas de filtro
    const catCounts = {};
    for (const item of allAusentes) {
      catCounts[item.category] = (catCounts[item.category] || 0) + 1;
    }

    // Filtragem por busca e categoria
    const q = (st.searchQuery || "").trim().toLowerCase();
    const filtered = allAusentes.filter((item) => {
      if (st.categoryFilter !== "all" && item.category !== st.categoryFilter) {
        return false;
      }
      if (!q) return true;
      const t = (item.titulo || "").toLowerCase();
      const n = (item.nivel || "").toLowerCase();
      const p = (item.path || "").toLowerCase();
      const c = (item.category || "").toLowerCase();
      const catLabel = (CATEGORY_SCHEMAS[item.category]?.name || "").toLowerCase();
      const y = String(item.ano || "");
      const id = String(item.id);
      return t.includes(q) || n.includes(q) || p.includes(q) || c.includes(q) || catLabel.includes(q) || y.includes(q) || id.includes(q);
    });

    const activeCat = st.categoryFilter;
    const validKeys = new Set(allAusentes.map(itemKey));
    for (const k of [...st.selectedKeys]) {
      if (!validKeys.has(k)) st.selectedKeys.delete(k);
    }
    const selectedCount = st.selectedKeys.size;
    const filteredSelectedCount = filtered.filter((it) => st.selectedKeys.has(itemKey(it))).length;
    const allFilteredSelected = filtered.length > 0 && filteredSelectedCount === filtered.length;

    this.shell(
      "Corrigir arquivos ausentes",
      "",
      `<div class="tl-invalid-wrap" style="display:flex; flex-direction:column; gap:16px;">
        ${totalInvalid > 0 ? `
        <div class="tl-stats" style="grid-template-columns: repeat(3, 1fr);">
          <div class="bad">
            <b>${totalInvalid}</b>
            <span>${totalInvalid === 1 ? "arquivo ausente" : "arquivos ausentes"}</span>
          </div>
          <div class="good">
            <b>${totalValid}</b>
            <span>${totalValid === 1 ? "comprovante íntegro" : "comprovantes íntegros"}</span>
          </div>
          <div>
            <b>${fc.total_vinculados}</b>
            <span>${fc.total_vinculados === 1 ? "vínculo verificado" : "vínculos verificados"}</span>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; background:var(--surface-bg); padding:12px 16px; border:1px solid var(--border-light); border-radius:var(--radius-lg);">
          <div style="position:relative; flex:1; min-width:260px; max-width:420px;">
            <input type="text" id="inv-search-input" class="form-input" placeholder="Buscar por atividade, categoria, nível ou arquivo" value="${escapeHtml(st.searchQuery)}" style="width:100%; padding-left:32px; font-size:var(--t-s);" />
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-recheck-invalid" title="Verificar pastas e arquivos novamente">
              Reanalisar
            </button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-clear-selected-invalid" ${selectedCount === 0 ? "disabled" : ""} title="Remove o vínculo dos registros selecionados (permanecem sem comprovante)">
              Desvincular selecionados (${selectedCount})
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-clear-all-invalid" title="Remove os vínculos quebrados de todos os registros ausentes">
              Desvincular todos (${totalInvalid})
            </button>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
          <button type="button" class="filter-pill ${activeCat === "all" ? "active" : ""}" data-cat-filter="all" style="font-size:var(--t-s); padding:4px 12px; border-radius:var(--radius-lg); cursor:pointer;">
            Todas as categorias <span class="badge" style="margin-left:4px; font-size:var(--t-s);">${totalInvalid}</span>
          </button>
          ${Object.keys(catCounts).map((catKey) => {
        const sc = CATEGORY_SCHEMAS[catKey];
        const name = sc?.name || sc?.group || catKey;
        const icon = iconeCategoria(sc?.icon);
        const count = catCounts[catKey];
        const isActive = activeCat === catKey;
        return `
              <button type="button" class="filter-pill ${isActive ? "active" : ""}" data-cat-filter="${escapeHtml(catKey)}" style="font-size:var(--t-s); padding:4px 12px; border-radius:var(--radius-lg); cursor:pointer;">
                <span>${icon}</span> ${escapeHtml(name)} <span class="badge" style="margin-left:4px; font-size:var(--t-s);">${count}</span>
              </button>
            `;
      }).join("")}
        </div>
        ` : ""}

        ${totalInvalid === 0 ? `
          <div class="tl-empty" style="padding:16px;">
            <div style="font-size:var(--t-l); font-weight:600; color:var(--success-text); margin-bottom:8px;">Nenhum arquivo ausente.</div>
            <div style="color:var(--text-secondary); font-size:var(--t-m); margin:0 0 16px; line-height:1.5;">
              Todos os ${fc.total_vinculados} vínculos apontam para arquivos existentes na pasta.
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-recheck-invalid">Verificar de novo</button>
          </div>
        ` : filtered.length === 0 ? `
          <div class="tl-empty" style="padding:32px 16px; text-align:center;">
            Nenhum arquivo ausente corresponde à busca. Limpe o filtro para ver todos.
          </div>
        ` : `
          <div class="tl-table" style="max-height: 58vh;">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width: 38px; text-align: center;">
                    <input type="checkbox" id="inv-select-all" title="Selecionar todos visíveis" ${allFilteredSelected ? "checked" : ""} />
                  </th>
                  <th style="width: 130px;">Categoria</th>
                  <th style="width: 140px;">Nível</th>
                  <th>Atividade</th>
                  <th style="min-width: 220px;">Arquivo ausente</th>
                  <th style="width: 210px; text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((item, idx) => {
        const sc = CATEGORY_SCHEMAS[item.category];
        const catName = sc?.name || sc?.group || item.category;
        const icon = iconeCategoria(sc?.icon);
        const k = itemKey(item);
        const isChecked = st.selectedKeys.has(k);
        return `
                    <tr data-idx="${idx}">
                      <td style="text-align: center; vertical-align: middle;">
                        <input type="checkbox" class="inv-row-chk" data-key="${escapeHtml(k)}" ${isChecked ? "checked" : ""} />
                      </td>
                      <td>
                        <span class="badge badge-tipo" style="display:inline-flex; align-items:center; gap:4px; font-weight:600;">
                          <span>${icon}</span>
                          <span>${escapeHtml(catName)}</span>
                        </span>
                      </td>
                      <td>${renderTipoBadge(item.nivel)}</td>
                      <td>
                        <div style="font-weight:600; color:var(--text-primary); line-height:1.35; font-size:var(--t-m);">
                          ${escapeHtml(item.titulo)}
                        </div>
                        <div style="font-size:var(--t-s); color:var(--text-muted); margin-top:2px;">
                          Registro #${item.id}${item.ano ? `, ${item.ano}` : ""}
                        </div>
                      </td>
                      <td>
                        <div style="display:flex; flex-direction:column; gap:4px;">
                          <code class="mono" style="color:var(--danger); font-size:var(--t-s); word-break:break-all;" title="${escapeHtml(item.path)}">
                            ${escapeHtml(item.path)}
                          </code>
                          <div>
                            <span class="badge" style="background:var(--danger-bg); color:var(--danger); border:1px solid var(--danger-border); font-size:var(--t-s); font-weight:600; padding:2px 8px;">
                              Ausente na pasta
                            </span>
                          </div>
                        </div>
                      </td>
                      <td style="text-align: right; white-space: nowrap;">
                        <div style="display:flex; gap:8px; justify-content:flex-end; align-items:center;">
                          <button type="button" class="btn btn-secondary btn-sm" data-action="link-proof" data-idx="${idx}" title="Escolher um comprovante válido">
                            Vincular comprovante
                          </button>
                          <button type="button" class="btn btn-secondary btn-sm" data-action="clear-proof" data-idx="${idx}" title="Desvincular este arquivo (registro fica sem comprovante)" aria-label="Desvincular">
                            ${icone("trash", 16)}
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
      }).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>`
    );

    // Ajusta estado indeterminado do checkbox principal
    const selectAllEl = this.el.querySelector("#inv-select-all");
    if (selectAllEl) {
      selectAllEl.indeterminate = filteredSelectedCount > 0 && filteredSelectedCount < filtered.length;
    }

    const syncSelectionUi = () => {
      const btnSel = this.el.querySelector("#btn-clear-selected-invalid");
      if (btnSel) {
        btnSel.disabled = st.selectedKeys.size === 0;
        btnSel.textContent = `Desvincular selecionados (${st.selectedKeys.size})`;
      }
      if (selectAllEl) {
        const visSel = filtered.filter((it) => st.selectedKeys.has(itemKey(it))).length;
        selectAllEl.checked = filtered.length > 0 && visSel === filtered.length;
        selectAllEl.indeterminate = visSel > 0 && visSel < filtered.length;
      }
    };

    // Bindings de Eventos
    const searchInput = this.el.querySelector("#inv-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        st.searchQuery = e.target.value;
        this.toolInvalidProofs();
      });
      if (document.activeElement !== searchInput && st.searchQuery) {
        searchInput.focus();
        searchInput.setSelectionRange(st.searchQuery.length, st.searchQuery.length);
      }
    }

    this.el.querySelectorAll("[data-cat-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.categoryFilter = btn.dataset.catFilter;
        this.toolInvalidProofs();
      });
    });

    this.el.querySelector("#btn-recheck-invalid")?.addEventListener("click", () => {
      st.fc = null;
      st.selectedKeys.clear();
      this.toolInvalidProofs();
    });

    selectAllEl?.addEventListener("change", () => {
      const checked = selectAllEl.checked;
      for (const it of filtered) {
        const k = itemKey(it);
        if (checked) st.selectedKeys.add(k);
        else st.selectedKeys.delete(k);
      }
      this.el.querySelectorAll(".inv-row-chk").forEach((chk) => { chk.checked = checked; });
      syncSelectionUi();
    });

    this.el.querySelectorAll(".inv-row-chk").forEach((chk) => {
      chk.addEventListener("change", () => {
        const k = chk.dataset.key;
        if (chk.checked) st.selectedKeys.add(k);
        else st.selectedKeys.delete(k);
        syncSelectionUi();
      });
    });

    this.el.querySelector("#btn-clear-selected-invalid")?.addEventListener("click", async () => {
      const selectedItems = allAusentes.filter((it) => st.selectedKeys.has(itemKey(it)));
      if (!selectedItems.length) return;
      const n = selectedItems.length;
      if (!window.confirm(`Desvincular o arquivo ausente de ${n} ${n === 1 ? "registro selecionado" : "registros selecionados"}?\nOs registros continuam no sistema sem comprovante.`)) return;
      const r = await api.clearMissingLinks(selectedItems).catch((e) => ({ ok: 0, erros: [String(e)] }));
      showToast(`${r.ok} ${r.ok === 1 ? "vínculo removido" : "vínculos removidos"}.`, r.erros.length ? "error" : "success");
      const clearedSet = new Set(selectedItems.map(itemKey));
      for (const k of clearedSet) st.selectedKeys.delete(k);
      st.fc = null;
      this.toolInvalidProofs();
      this.onChanged && this.onChanged();
    });

    this.el.querySelector("#btn-clear-all-invalid")?.addEventListener("click", async () => {
      const n = allAusentes.length;
      if (!window.confirm(`Remover os vínculos quebrados de todos os ${n} ${n === 1 ? "registro" : "registros"}?\nOs registros continuam no sistema sem comprovante.`)) return;
      const r = await api.clearMissingLinks(allAusentes).catch((e) => ({ ok: 0, erros: [String(e)] }));
      showToast(`${r.ok} ${r.ok === 1 ? "vínculo removido" : "vínculos removidos"}.`, r.erros.length ? "error" : "success");
      st.fc = null;
      st.selectedKeys.clear();
      this.toolInvalidProofs();
      this.onChanged && this.onChanged();
    });

    // Ações na tabela
    const tableEl = this.el.querySelector(".tl-table");
    if (tableEl) {
      tableEl.addEventListener("click", async (e) => {
        const linkBtn = e.target.closest("[data-action='link-proof']");
        if (linkBtn) {
          const idx = Number(linkBtn.dataset.idx);
          const item = filtered[idx];
          if (!item) return;

          new ProofPickerModal({
            currentCategory: item.category,
            records: [{
              id: item.id,
              category: item.category,
              title: item.titulo,
              ano: item.ano,
              path: item.path,
              tipo: item.nivel,
            }],
            onSelect: (chosen) => {
              showToast(`Comprovante "${chosen.file}" vinculado ao registro #${item.id}.`, "success", 4000);
              // Remove este item da lista de ausentes
              fc.ausentes = fc.ausentes.filter((x) => !(x.id === item.id && x.category === item.category && x.path === item.path));
              this.toolInvalidProofs();
              this.onChanged && this.onChanged();
            },
          }).open();
          return;
        }

        const clearBtn = e.target.closest("[data-action='clear-proof']");
        if (clearBtn) {
          const idx = Number(clearBtn.dataset.idx);
          const item = filtered[idx];
          if (!item) return;

          if (!window.confirm(`Remover o link do comprovante ausente do registro #${item.id} ("${item.titulo}")?\nO registro continuará no sistema sem comprovante.`)) return;

          const r = await api.clearMissingLinks([item]).catch((e) => ({ ok: 0, erros: [String(e)] }));
          if (r.ok) {
            showToast(`Vínculo inválido removido do registro #${item.id}`, "success");
            st.selectedKeys.delete(itemKey(item));
            st.fc = null;
            this.toolInvalidProofs();
            this.onChanged && this.onChanged();
          } else {
            showToast(`Erro ao remover vínculo: ${r.erros.join(", ")}`, "error");
          }
        }
      });
    }
  }

  // ===== LATTES TIME MACHINE (COMPARADOR) =====
  async toolTimeMachine() {
    const st = this.state;
    st.mode ??= "db";
    st.statusFilter ??= "all";
    st.catFilter ??= "all";

    if (!st.diff) {
      this.shell(
        "Comparar versões do Lattes",
        "",
        `<div class="tm-welcome">
          <div class="tm-hero">
            <h3>Escolha as versões</h3>
            <p>Compare um XML do Lattes com o banco atual ou dois arquivos XML entre si.</p>
          </div>

          <div class="seg tl-seg" >
            <button type="button" data-tm-mode="db" class="${st.mode === "db" ? "on" : ""}">Banco atual × novo XML</button>
            <button type="button" data-tm-mode="two_xmls" class="${st.mode === "two_xmls" ? "on" : ""}">Dois arquivos XML</button>
          </div>

          <div class="tm-pick-box">
            ${st.mode === "db" ? `
              <div class="tm-file-slot">
                <span class="muted">Base:</span> <b>Banco atual</b>
              </div>
              <div class="tm-file-slot" style="margin-top:12px">
                <span class="muted">Novo XML:</span>
                <b>${st.newXml ? escapeHtml(st.newXml.split(/[\\/]/).pop()) : "Nenhum arquivo selecionado"}</b>
                <button type="button" class="btn btn-secondary btn-sm" data-tm="pick-new">Escolher XML</button>
              </div>
            ` : `
              <div class="tm-file-slot">
                <span class="muted">XML anterior:</span>
                <b>${st.oldXml ? escapeHtml(st.oldXml.split(/[\\/]/).pop()) : "Nenhum selecionado"}</b>
                <button type="button" class="btn btn-secondary btn-sm" data-tm="pick-old">Escolher XML anterior</button>
              </div>
              <div class="tm-file-slot" style="margin-top:12px">
                <span class="muted">XML recente:</span>
                <b>${st.newXml ? escapeHtml(st.newXml.split(/[\\/]/).pop()) : "Nenhum selecionado"}</b>
                <button type="button" class="btn btn-secondary btn-sm" data-tm="pick-new">Escolher XML recente</button>
              </div>
            `}

            <div style="margin-top:16px;">
              <button type="button" class="btn btn-primary" data-tm="run" ${!st.newXml || (st.mode === "two_xmls" && !st.oldXml) ? "disabled" : ""}>
                Comparar
              </button>
            </div>
          </div>
        </div>`
      );

      this.el.querySelectorAll("[data-tm-mode]").forEach((b) => b.addEventListener("click", () => {
        st.mode = b.dataset.tmMode;
        this.toolTimeMachine();
      }));

      this.el.querySelector('[data-tm="pick-new"]')?.addEventListener("click", async () => {
        try {
          const path = await api.selectXmlFile();
          if (path) {
            st.newXml = path;
            this.toolTimeMachine();
          }
        } catch (e) {
          showToast(`Erro: ${e}`, "error");
        }
      });

      this.el.querySelector('[data-tm="pick-old"]')?.addEventListener("click", async () => {
        try {
          const path = await api.selectXmlFile();
          if (path) {
            st.oldXml = path;
            this.toolTimeMachine();
          }
        } catch (e) {
          showToast(`Erro: ${e}`, "error");
        }
      });

      this.el.querySelector('[data-tm="run"]')?.addEventListener("click", async () => {
        this.shell(
          "Comparar versões do Lattes",
          "",
          `<div class="loading-state" style="display:flex; flex-direction:column; gap:16px;">
            <div class="spinner"></div>
            <div>Comparando as duas versões…</div>
          </div>`
        );
        try {
          st.diff = await api.diffLattesXml(st.newXml, st.mode === "two_xmls" ? st.oldXml : null);
          this.toolTimeMachine();
        } catch (e) {
          st.diff = null;
          showToast(`Falha na comparação: ${e}`, "error");
          this.toolTimeMachine();
        }
      });
      return;
    }

    const diff = st.diff;
    let list = [];
    if (st.statusFilter === "added" || st.statusFilter === "all") {
      list.push(...diff.added.map((x) => ({ ...x, _kind: "added" })));
    }
    if (st.statusFilter === "modified" || st.statusFilter === "all") {
      list.push(...diff.modified.map((x) => ({ ...x, _kind: "modified" })));
    }
    if (st.statusFilter === "removed" || st.statusFilter === "all") {
      list.push(...diff.removed.map((x) => ({ ...x, _kind: "removed" })));
    }

    if (st.catFilter !== "all") {
      list = list.filter((x) => x.category === st.catFilter);
    }

    const totalDiff = diff.total_added + diff.total_modified + diff.total_removed;
    this.shell(
      "Comparar versões do Lattes",
      `${escapeHtml(diff.title_old)} (${escapeHtml(diff.date_old || "anterior")}) e ${escapeHtml(diff.title_new)} (${escapeHtml(diff.date_new || "recente")})`,
      `<div class="tm-container">
        <div class="tm-stats-grid">
          ${diff.total_added ? `<div class="tm-stat-card good"><b>+${diff.total_added}</b><span>Novos</span></div>` : ""}
          ${diff.total_modified ? `<div class="tm-stat-card warn"><b>Δ${diff.total_modified}</b><span>Alterados</span></div>` : ""}
          ${diff.total_removed ? `<div class="tm-stat-card bad"><b>-${diff.total_removed}</b><span>Ausentes</span></div>` : ""}
          ${diff.total_unchanged ? `<div class="tm-stat-card info"><b>=${diff.total_unchanged}</b><span>Inalterados</span></div>` : ""}
        </div>

        <div class="tl-bar">
          ${totalDiff ? `<div class="seg tl-seg-sm">
            <button type="button" data-tm-st="all" class="${st.statusFilter === "all" ? "on" : ""}">Todos (${totalDiff})</button>
            ${diff.total_added ? `<button type="button" data-tm-st="added" class="${st.statusFilter === "added" ? "on" : ""}">Novos (+${diff.total_added})</button>` : ""}
            ${diff.total_modified ? `<button type="button" data-tm-st="modified" class="${st.statusFilter === "modified" ? "on" : ""}">Alterados (Δ${diff.total_modified})</button>` : ""}
            ${diff.total_removed ? `<button type="button" data-tm-st="removed" class="${st.statusFilter === "removed" ? "on" : ""}">Ausentes (-${diff.total_removed})</button>` : ""}
          </div>` : ""}
          <div style="flex:1"></div>
          <button type="button" class="btn btn-secondary btn-sm" data-tm="copy">Copiar relatório</button>
          <button type="button" class="btn btn-primary btn-sm" data-tm="reset">Nova comparação</button>
        </div>

        ${diff.categories.some((c) => (c.added + c.modified + c.removed) > 0) ? `
        <div class="tm-cat-pills">
          <button type="button" class="tm-pill ${st.catFilter === "all" ? "on" : ""}" data-cat="all">Todas as categorias</button>
          ${diff.categories.filter((c) => (c.added + c.modified + c.removed) > 0).map((c) => `
            <button type="button" class="tm-pill ${st.catFilter === c.category ? "on" : ""}" data-cat="${escapeHtml(c.category)}">
              ${escapeHtml(c.category_label)} (${c.added + c.modified + c.removed})
            </button>
          `).join("")}
        </div>` : ""}

        ${list.length ? `
          <div class="tl-table">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:100px">Situação</th>
                  <th style="width:170px">Categoria</th>
                  <th style="width:60px">Ano</th>
                  <th>Título e alterações</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((it) => {
        let badge = "";
        if (it._kind === "added") badge = '<span class="badge" style="color:var(--success);font-weight:600;">Novo</span>';
        else if (it._kind === "modified") badge = '<span class="badge" style="color:var(--warning);font-weight:600;">Alterado</span>';
        else badge = '<span class="badge" style="color:var(--danger);font-weight:600;">Ausente</span>';

        return `
                    <tr>
                      <td>${badge}</td>
                      <td>
                        <span class="badge badge-tipo">${escapeHtml(it.category_label)}</span><br>
                        <small class="muted">${escapeHtml(it.tipo)}</small>
                      </td>
                      <td>${it.ano || ""}</td>
                      <td>
                        <div style="font-weight:600; color:var(--text-primary); margin-bottom:4px;">
                          ${escapeHtml(it.titulo)}
                        </div>
                        ${it._kind === "modified" && it.changes ? `
                          <div class="tm-diff-block">
                            ${it.changes.map((c) => `
                              <div class="tm-diff-line">
                                <b style="color:var(--text-secondary)">${escapeHtml(c.field_label)}:</b>
                                <span class="tl-old">${escapeHtml(c.old_val)}</span>
                                <span class="tl-new">${escapeHtml(c.new_val)}</span>
                              </div>
                            `).join("")}
                          </div>
                        ` : it.extra ? `<small class="muted">${escapeHtml(it.extra)}</small>` : ""}
                      </td>
                    </tr>
                  `;
      }).join("")}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="tl-empty">
            Nenhuma alteração para este filtro. Escolha outro filtro ou faça uma nova comparação.
          </div>
        `}
      </div>`
    );

    this.el.querySelectorAll("[data-tm-st]").forEach((b) => b.addEventListener("click", () => {
      st.statusFilter = b.dataset.tmSt;
      this.toolTimeMachine();
    }));

    this.el.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => {
      st.catFilter = b.dataset.cat;
      this.toolTimeMachine();
    }));

    this.el.querySelector('[data-tm="reset"]')?.addEventListener("click", () => {
      st.diff = null;
      st.newXml = null;
      st.oldXml = null;
      this.toolTimeMachine();
    });

    this.el.querySelector('[data-tm="copy"]')?.addEventListener("click", async () => {
      const lines = [];
      lines.push("Relatório de alterações entre versões do Lattes");
      lines.push(`Base: ${diff.title_old} (${diff.date_old || "anterior"})`);
      lines.push(`Nova: ${diff.title_new} (${diff.date_new || "recente"})`);
      lines.push(`Data do relatório: ${new Date().toLocaleDateString("pt-BR")}`);
      lines.push("");
      lines.push("Resumo:");
      lines.push(`- Novos registros: ${diff.total_added}`);
      lines.push(`- Registros alterados: ${diff.total_modified}`);
      lines.push(`- Registros ausentes: ${diff.total_removed}`);
      lines.push(`- Inalterados: ${diff.total_unchanged}`);
      lines.push("");

      if (diff.added.length) {
        lines.push("Novos registros:");
        for (const it of diff.added) {
          lines.push(`+ [${it.category_label}] (${it.ano || "s/ ano"}) ${it.titulo}${it.extra ? `, ${it.extra}` : ""}`);
        }
        lines.push("");
      }

      if (diff.modified.length) {
        lines.push("Registros alterados:");
        for (const it of diff.modified) {
          lines.push(`Δ [${it.category_label}] (${it.ano || "s/ ano"}) ${it.titulo}`);
          for (const c of it.changes) {
            lines.push(`    - ${c.field_label}: ${c.old_val} para ${c.new_val}`);
          }
        }
        lines.push("");
      }

      const txt = lines.join("\n");
      try {
        await navigator.clipboard.writeText(txt);
        showToast("Relatório copiado.", "success", 3000);
      } catch {
        showToast("Erro ao copiar para a área de transferência.", "error");
      }
    });
  }

  // ===== CHECAGEM CRUZADA (BD × XML: INTERSEÇÃO, UNIÃO, DIFERENÇAS) =====
  async toolCrossCheck() {
    const st = this.state;
    st.xmlPath ??= localStorage.getItem("lattes_last_xcheck_xml") || null;
    st.result ??= null;
    st.loading ??= false;
    st.setFilter ??= "only_xml"; // "union" | "intersection" | "only_xml" | "only_db"
    st.catFilter ??= "all";
    st.query ??= "";
    st.selectedXmlIndices ??= new Set();
    st.importing ??= false;

    const runCheck = async (path) => {
      if (!path) return;
      st.loading = true;
      this.toolCrossCheck();
      try {
        st.result = await api.crossCheckLattesXml(path);
        st.selectedXmlIndices = new Set();
        localStorage.setItem("lattes_last_xcheck_xml", path);
      } catch (e) {
        st.result = null;
        showToast(`Falha na checagem cruzada: ${e}`, "error");
      } finally {
        st.loading = false;
        this.toolCrossCheck();
      }
    };

    if (!st.result) {
      this.shell(
        "Comparar com o XML do Lattes",
        "",
        `<div class="fila-card">
          <div class="tm-picker-grid">
            <div class="tm-picker-card" style="display:flex; flex-direction:column; align-items:flex-start; gap:8px;">
              <div class="tm-picker-lbl" style="font-weight:600;">Arquivo XML do Currículo Lattes</div>
              <div class="tm-picker-val muted">${st.xmlPath ? escapeHtml(st.xmlPath) : "Nenhum arquivo selecionado"}</div>
              <button type="button" class="btn btn-secondary btn-sm" id="xc-pick-xml">Selecionar XML</button>
            </div>
          </div>
          <div>
            <button type="button" class="btn btn-primary" id="xc-run" ${!st.xmlPath || st.loading ? "disabled" : ""}>
              ${st.loading ? "Comparando…" : "Comparar"}
            </button>
          </div>
        </div>`
      );

      this.el.querySelector("#xc-pick-xml")?.addEventListener("click", async () => {
        try {
          const p = await api.selectXmlFile();
          if (p) {
            st.xmlPath = p;
            this.toolCrossCheck();
          }
        } catch (e) {
          showToast(String(e), "error");
        }
      });

      this.el.querySelector("#xc-run")?.addEventListener("click", () => runCheck(st.xmlPath));
      return;
    }

    const res = st.result;
    const covPct = res.total_union > 0 ? Math.round((res.total_intersection / res.total_union) * 100) : 100;

    // Indexed items so we can track selection of only_xml items reliably
    const indexedItems = res.items.map((it, idx) => ({ ...it, _idx: idx }));
    const q = (st.query || "").trim().toLowerCase();
    const filtered = indexedItems.filter((it) => {
      if (st.setFilter !== "union" && it.status !== st.setFilter) return false;
      if (st.catFilter !== "all" && it.category !== st.catFilter) return false;
      if (q) {
        const hay = `${it.titulo || ""} ${it.tipo || ""} ${it.extra || ""} ${it.ano || ""} ${it.category_label || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const visibleOnlyXml = filtered.filter((it) => it.status === "only_xml" && it.xml_item);
    const allVisibleXmlSelected = visibleOnlyXml.length > 0 && visibleOnlyXml.every((it) => st.selectedXmlIndices.has(it._idx));
    // "Só no Banco" exportável para o Importar do Lattes: na aba "Só no Banco" vale o
    // filtro atual (categoria/busca); fora dela, todos.
    const soBanco = (st.setFilter === "only_db" ? filtered : indexedItems).filter(
      (it) => it.status === "only_db" && it.db_id != null
    );
    const exportDb = soBanco.filter((it) => LATTES_EXPORT_CATS.has(it.category));
    const foraDoImportar = soBanco.length - exportDb.length;

    this.shell(
      "Comparar com o XML do Lattes",
      `${escapeHtml(res.xml_name)}${res.xml_date ? ` (${escapeHtml(res.xml_date)})` : ""}, ${covPct}% em comum`,
      `<div class="tm-container">
        <div class="tm-stats-grid">
          <div class="tm-stat-card tm-stat-unchanged" data-xc-set="union" style="cursor:pointer;" title="Ver união (BD ∪ XML)">
            <b>∪ ${res.total_union}</b>
            <span>União (BD ∪ XML)</span>
          </div>
          <div class="tm-stat-card tm-stat-added" data-xc-set="intersection" style="cursor:pointer;" title="Ver em ambos (BD ∩ XML)">
            <b>∩ ${res.total_intersection}</b>
            <span>Em ambos (BD ∩ XML)</span>
          </div>
          <div class="tm-stat-card tm-stat-modified" data-xc-set="only_xml" style="cursor:pointer;" title="Ver o que falta no banco (XML \\ BD)">
            <b>+${res.total_only_xml}</b>
            <span>Só no XML</span>
          </div>
          <div class="tm-stat-card tm-stat-removed" data-xc-set="only_db" style="cursor:pointer;" title="Ver o que está só no banco (BD \\ XML)">
            <b>-${res.total_only_db}</b>
            <span>Só no banco</span>
          </div>
        </div>

        <div style="margin: 16px 0;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <b style="font-size:var(--t-m); color:var(--text-secondary);">Resumo por categoria</b>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" id="xc-recheck" ${st.loading ? "disabled" : ""}>Reanalisar</button>
              ${exportDb.length ? `<button type="button" class="btn ${visibleOnlyXml.length ? "btn-secondary" : "btn-primary"} btn-sm" id="xc-export-db" ${st.exporting ? "disabled" : ""} title="Gera um XML para o Importar do Lattes com os registros que estão só no banco${st.setFilter === "only_db" ? " (respeitando a categoria e a busca atuais)" : ""}.${foraDoImportar ? ` ${foraDoImportar} ficam de fora: formação, atuação, projetos e afins não entram no Importar.` : ""}">${st.exporting ? "Gerando XML…" : `Exportar ${exportDb.length} para XML`}</button>` : ""}
              <button type="button" class="btn btn-secondary btn-sm" id="xc-copy-report">Copiar relatório</button>
              <button type="button" class="btn btn-secondary btn-sm" id="xc-change-xml">Trocar XML</button>
            </div>
          </div>
          <div class="tl-table sm" style="max-height:260px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th style="text-align:right;">No banco</th>
                  <th style="text-align:right;">No XML</th>
                  <th style="text-align:right;">Em ambos</th>
                  <th style="text-align:right;">Só no XML</th>
                  <th style="text-align:right;">Só no banco</th>
                  <th style="text-align:right;">União</th>
                  <th style="text-align:right;">Cobertura</th>
                </tr>
              </thead>
              <tbody>
                ${res.categories.map((c) => {
                  const pct = c.union_count > 0 ? Math.round((c.intersection / c.union_count) * 100) : 100;
                  const activeRow = st.catFilter === c.category ? 'class="row-selected"' : "";
                  return `<tr ${activeRow}>
                    <td>
                      <button type="button" class="btn-link" data-xc-cat-jump="${escapeHtml(c.category)}" data-xc-set-jump="union" style="background:none;border:0;color:var(--text-primary);font-weight:600;cursor:pointer;padding:0;text-align:left;">
                        ${escapeHtml(c.category_label)}
                      </button>
                    </td>
                    <td style="text-align:right;" class="mono">${c.db_count}</td>
                    <td style="text-align:right;" class="mono">${c.xml_count}</td>
                    <td style="text-align:right;">
                      <button type="button" data-xc-cat-jump="${escapeHtml(c.category)}" data-xc-set-jump="intersection" style="background:none;border:0;color:var(--success,#10b981);font-weight:600;cursor:pointer;padding:2px 8px;" class="mono">${c.intersection}</button>
                    </td>
                    <td style="text-align:right;">
                      <button type="button" data-xc-cat-jump="${escapeHtml(c.category)}" data-xc-set-jump="only_xml" style="background:none;border:0;color:${c.only_in_xml ? "var(--warning,#f59e0b)" : "var(--text-muted)"};font-weight:700;cursor:pointer;padding:2px 6px;" class="mono">${c.only_in_xml}</button>
                    </td>
                    <td style="text-align:right;">
                      <button type="button" data-xc-cat-jump="${escapeHtml(c.category)}" data-xc-set-jump="only_db" style="background:none;border:0;color:${c.only_in_db ? "var(--danger,#ef4444)" : "var(--text-muted)"};font-weight:700;cursor:pointer;padding:2px 6px;" class="mono">${c.only_in_db}</button>
                    </td>
                    <td style="text-align:right;">
                      <button type="button" data-xc-cat-jump="${escapeHtml(c.category)}" data-xc-set-jump="union" style="background:none;border:0;color:var(--text-primary);font-weight:600;cursor:pointer;padding:2px 8px;" class="mono">${c.union_count}</button>
                    </td>
                    <td style="text-align:right;" class="mono">${pct}%</td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="tl-bar" style="flex-wrap:wrap; gap:12px; align-items:center;">
          <div class="seg tl-seg">
            <button type="button" data-xc-set="union" class="${st.setFilter === "union" ? "on" : ""}">União (${res.total_union})</button>
            <button type="button" data-xc-set="intersection" class="${st.setFilter === "intersection" ? "on" : ""}">Em ambos (${res.total_intersection})</button>
            <button type="button" data-xc-set="only_xml" class="${st.setFilter === "only_xml" ? "on" : ""}">Só no XML (${res.total_only_xml})</button>
            <button type="button" data-xc-set="only_db" class="${st.setFilter === "only_db" ? "on" : ""}">Só no banco (${res.total_only_db})</button>
          </div>
          <select id="xc-cat-select" class="form-select" style="width:auto; min-width:190px; height:32px; padding:0 12px;">
            <option value="all" ${st.catFilter === "all" ? "selected" : ""}>Todas as categorias</option>
            ${res.categories.map((c) => `<option value="${escapeHtml(c.category)}" ${st.catFilter === c.category ? "selected" : ""}>${escapeHtml(c.category_label)} (${c.union_count})</option>`).join("")}
          </select>
          <input type="text" id="xc-search" class="form-input" value="${escapeHtml(st.query)}" placeholder="Filtrar por título, tipo ou ano" style="flex:1; min-width:180px; height:32px;" />
        </div>

        ${visibleOnlyXml.length > 0 ? `
          <div class="tl-bar" style="flex-wrap:wrap; gap:12px; margin-top:8px; background:var(--surface-2); border:1px solid var(--border-light); border-radius:var(--radius-md); padding:8px 12px;">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:var(--t-m);">
              <input type="checkbox" id="xc-select-all-xml" ${allVisibleXmlSelected ? "checked" : ""} />
              Selecionar ${visibleOnlyXml.length === 1 ? "o item visível" : `todos os ${visibleOnlyXml.length} itens visíveis`}
            </label>
            <div style="flex:1"></div>
            <button type="button" class="btn btn-primary btn-sm" id="xc-import-sel" ${st.selectedXmlIndices.size === 0 || st.importing ? "disabled" : ""}>
              ${st.importing ? "Importando…" : `Importar selecionados (${st.selectedXmlIndices.size})`}
            </button>
          </div>
        ` : ""}

        <div style="font-size:var(--t-s); color:var(--text-secondary); margin:8px 0 4px;">
          <b>${filtered.length}</b> ${filtered.length === 1 ? "registro" : "registros"}
        </div>

        <div class="tl-table" style="max-height: 460px;">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  ${visibleOnlyXml.length > 0 ? '<th style="width:34px;"></th>' : ""}
                  <th style="width:128px;">Conjunto</th>
                  <th style="width:72px;">Ano</th>
                  <th style="width:165px;">Categoria</th>
                  <th>Título</th>
                  <th style="width:92px; text-align:right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.slice(0, 600).map((it) => {
                  const badge = it.status === "intersection"
                    ? '<span class="badge" style="color:var(--success,#10b981);">Em ambos</span>'
                    : it.status === "only_xml"
                      ? '<span class="badge" style="color:var(--warning,#f59e0b);">Só no XML</span>'
                      : '<span class="badge" style="color:var(--danger,#ef4444);">Só no banco</span>';
                  const chkCell = visibleOnlyXml.length > 0
                    ? `<td>${it.status === "only_xml" && it.xml_item ? `<input type="checkbox" data-xc-xml-chk="${it._idx}" ${st.selectedXmlIndices.has(it._idx) ? "checked" : ""} />` : ""}</td>`
                    : "";
                  const diffsHtml = it.field_diffs?.length
                    ? `<div class="tm-diff-block" style="margin-top:8px;">
                        ${it.field_diffs.map((d) => `<div class="tm-diff-line"><b style="color:var(--text-secondary)">${escapeHtml(d.field_label)}:</b> <span class="tl-old">${escapeHtml(d.old_val)}</span> <span class="tl-arr">para</span> <span class="tl-new">${escapeHtml(d.new_val)}</span></div>`).join("")}
                      </div>`
                    : "";
                  const actionsHtml = it.status === "only_xml" && it.xml_item
                    ? `<button type="button" class="ibtn" data-xc-import-one="${it._idx}" title="Importar para o banco" aria-label="Importar">${icone("download", 16)}</button>`
                    : it.status === "only_db" && it.db_id != null
                      ? `<button type="button" class="ibtn" data-xc-del-db="${it.db_id}" data-xc-del-cat="${escapeHtml(it.category)}" title="Excluir do banco" aria-label="Excluir">${icone("trash", 16)}</button>`
                      : "";
                  return `<tr>
                    ${chkCell}
                    <td>${badge}</td>
                    <td class="mono">${it.ano || ""}</td>
                    <td>
                      <div style="font-weight:600; font-size:var(--t-s);">${escapeHtml(it.category_label)}</div>
                      ${it.tipo ? `<div style="font-size:var(--t-s); color:var(--text-secondary);">${escapeHtml(it.tipo)}</div>` : ""}
                    </td>
                    <td>
                      <div style="font-weight:600;">${escapeHtml(it.titulo || "")}</div>
                      <div style="font-size:var(--t-s); color:var(--text-secondary); display:flex; gap:8px; flex-wrap:wrap; margin-top:2px;">
                        ${it.extra ? `<span>${escapeHtml(it.extra)}</span>` : ""}
                        ${it.db_id != null ? `<span class="mono">#${it.db_id}</span>` : ""}
                        ${it.has_proof ? `<span style="color:var(--success,#10b981);">Comprovante</span>` : ""}
                      </div>
                      ${diffsHtml}
                    </td>
                    <td style="text-align:right; white-space:nowrap;">${actionsHtml}</td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          ` : `<div class="tl-empty">Nenhum registro neste filtro. Troque o conjunto ou limpe a busca.</div>`}
        </div>
      </div>`
    );

    // Bind events
    this.el.querySelectorAll("[data-xc-set]").forEach((el) =>
      el.addEventListener("click", () => {
        st.setFilter = el.dataset.xcSet;
        this.toolCrossCheck();
      })
    );

    this.el.querySelectorAll("[data-xc-cat-jump]").forEach((el) =>
      el.addEventListener("click", () => {
        st.catFilter = el.dataset.xcCatJump;
        st.setFilter = el.dataset.xcSetJump || "union";
        this.toolCrossCheck();
      })
    );

    this.el.querySelector("#xc-cat-select")?.addEventListener("change", (e) => {
      st.catFilter = e.target.value;
      this.toolCrossCheck();
    });

    this.el.querySelector("#xc-search")?.addEventListener("input", (e) => {
      st.query = e.target.value;
      const pos = e.target.selectionStart;
      this.toolCrossCheck();
      const inp = this.el.querySelector("#xc-search");
      if (inp) {
        inp.focus();
        if (pos != null) inp.setSelectionRange(pos, pos);
      }
    });

    this.el.querySelector("#xc-recheck")?.addEventListener("click", () => runCheck(st.xmlPath));
    this.el.querySelector("#xc-change-xml")?.addEventListener("click", () => {
      st.result = null;
      st.selectedXmlIndices = new Set();
      this.toolCrossCheck();
    });

    const updateImportBtn = () => {
      const btn = this.el.querySelector("#xc-import-sel");
      if (btn) {
        btn.disabled = st.selectedXmlIndices.size === 0 || st.importing;
        btn.textContent = st.importing ? "Importando…" : `Importar selecionados (${st.selectedXmlIndices.size})`;
      }
    };

    this.el.querySelector("#xc-select-all-xml")?.addEventListener("change", (e) => {
      for (const it of visibleOnlyXml) {
        if (e.target.checked) st.selectedXmlIndices.add(it._idx);
        else st.selectedXmlIndices.delete(it._idx);
      }
      this.el.querySelectorAll("[data-xc-xml-chk]").forEach((c) => {
        c.checked = e.target.checked;
      });
      updateImportBtn();
    });

    this.el.querySelectorAll("[data-xc-xml-chk]").forEach((c) =>
      c.addEventListener("change", () => {
        const idx = Number(c.dataset.xcXmlChk);
        if (c.checked) st.selectedXmlIndices.add(idx);
        else st.selectedXmlIndices.delete(idx);
        const selAll = this.el.querySelector("#xc-select-all-xml");
        if (selAll) selAll.checked = visibleOnlyXml.length > 0 && visibleOnlyXml.every((it) => st.selectedXmlIndices.has(it._idx));
        updateImportBtn();
      })
    );

    this.el.querySelector("#xc-import-sel")?.addEventListener("click", async () => {
      const chosen = [...st.selectedXmlIndices]
        .map((i) => res.items[i]?.xml_item)
        .filter(Boolean);
      if (!chosen.length || st.importing) return;
      st.importing = true;
      updateImportBtn();
      try {
        const n = await api.importLattesXml(chosen, true);
        st.importing = false; // antes de refazer a checagem, que redesenha o botão
        showToast(`${n} ${n === 1 ? "registro importado" : "registros importados"} para o banco.`, "success");
        if (this.onChanged) await this.onChanged();
        await runCheck(st.xmlPath);
      } catch (e) {
        st.importing = false;
        updateImportBtn();
        showToast(`Erro ao importar: ${e}`, "error");
      }
    });

    this.el.querySelectorAll("[data-xc-import-one]").forEach((b) =>
      b.addEventListener("click", async () => {
        const item = res.items[Number(b.dataset.xcImportOne)]?.xml_item;
        if (!item || st.importing) return;
        st.importing = true;
        b.disabled = true;
        try {
          await api.importLattesXml([item], true);
          st.importing = false;
          showToast("Registro importado para o banco.", "success");
          if (this.onChanged) await this.onChanged();
          await runCheck(st.xmlPath);
        } catch (e) {
          st.importing = false;
          b.disabled = false;
          showToast(`Erro ao importar: ${e}`, "error");
        }
      })
    );

    this.el.querySelectorAll("[data-xc-del-db]").forEach((b) =>
      b.addEventListener("click", async () => {
        const id = Number(b.dataset.xcDelDb);
        const cat = b.dataset.xcDelCat;
        if (!window.confirm(`Excluir o registro #${id} de "${cat}" do banco? Os arquivos na pasta são mantidos.`)) return;
        try {
          await api.deleteRecord(cat, id, false);
          showToast("Registro excluído do banco.", "success");
          if (this.onChanged) await this.onChanged();
          await runCheck(st.xmlPath);
        } catch (e) {
          showToast(`Erro ao excluir: ${e}`, "error");
        }
      })
    );

    this.el.querySelector("#xc-export-db")?.addEventListener("click", async () => {
      if (st.exporting || !exportDb.length) return;
      st.exporting = true;
      this.toolCrossCheck();
      try {
        const r = await api.exportLattesSalvar(
          exportDb.map((it) => [it.category, it.db_id]),
          st.xmlPath || null
        );
        if (r) {
          const extra = [
            r.ignorados ? `${r.ignorados} sem lugar no Importar ficaram de fora` : "",
            r.avisos?.length ? `${r.avisos.length} ${r.avisos.length === 1 ? "aviso" : "avisos"}` : "",
          ].filter(Boolean).join(", ");
          showToast(`XML gerado com ${r.itens} ${r.itens === 1 ? "item" : "itens"}${extra ? ` (${extra})` : ""}. Use-o em Lattes › Importar.`, "success", 7000);
          api.revealInExplorer(r.path).catch(() => {});
        }
      } catch (e) {
        showToast(String(e), "error", 8000);
      } finally {
        st.exporting = false;
        this.toolCrossCheck();
      }
    });

    this.el.querySelector("#xc-copy-report")?.addEventListener("click", async () => {
      const lines = [
        "Comparação: banco de dados e XML do Lattes",
        `XML: ${res.xml_name}${res.xml_date ? ` (${res.xml_date})` : ""}`,
        `Data: ${new Date().toLocaleDateString("pt-BR")}`,
        "",
        `- União (BD ∪ XML): ${res.total_union}`,
        `- Em ambos (BD ∩ XML): ${res.total_intersection} (${covPct}%)`,
        `- Só no XML (XML \\ BD): ${res.total_only_xml}`,
        `- Só no banco (BD \\ XML): ${res.total_only_db}`,
        "",
        "Resumo por categoria:",
        ...res.categories.map(
          (c) => `${c.category_label}: BD=${c.db_count}, XML=${c.xml_count}, em ambos=${c.intersection}, só no XML=${c.only_in_xml}, só no banco=${c.only_in_db}, união=${c.union_count}`
        ),
      ];
      const onlyXml = res.items.filter((i) => i.status === "only_xml");
      if (onlyXml.length) {
        lines.push("", "Só no XML:");
        for (const it of onlyXml) {
          lines.push(`+ [${it.category_label}] (${it.ano || "s/ ano"}) ${it.titulo}`);
        }
      }
      const onlyDb = res.items.filter((i) => i.status === "only_db");
      if (onlyDb.length) {
        lines.push("", "Só no banco:");
        for (const it of onlyDb) {
          lines.push(`- [${it.category_label}] #${it.db_id || "?"} (${it.ano || "s/ ano"}) ${it.titulo}`);
        }
      }
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        showToast("Relatório copiado.", "success", 3000);
      } catch {
        showToast("Erro ao copiar para a área de transferência.", "error");
      }
    });
  }

  // ===== 1. formatador =====
  toolFormat() {
    const st = this.state;
    st.mode ||= "nomes";
    st.input ??= "";
    const modes = st.mode === "nomes"
      ? [["proprio", "Nome próprio", titleCaseName], ["abnt", "ABNT", abntName], ["vanc", "Vancouver", vancouverName], ["upper", "Maiúsculas", (s) => s.trim().toLocaleUpperCase("pt-BR")], ["arquivo", "nome_de_arquivo", fileSafe]]
      : st.mode === "titulos"
        ? [["sent", "Frase", sentenceCase], ["title", "Título", titleCaseJournal], ["arquivo", "nome_de_arquivo", fileSafe]]
        : [["br", "dd/mm/aaaa", (s) => { const d = parseDate(s); return d ? fmtDate(d, "br") : "não reconhecida"; }], ["iso", "aaaa-mm-dd", (s) => { const d = parseDate(s); return d ? fmtDate(d, "iso") : "não reconhecida"; }], ["ext", "Por extenso", (s) => { const d = parseDate(s); return d ? fmtDate(d, "ext") : "não reconhecida"; }], ["abnt", "ABNT (13 nov. 2026)", (s) => { const d = parseDate(s); return d ? fmtDate(d, "abnt") : "não reconhecida"; }]];
    st.out ||= modes[0][0];
    if (!modes.find((m) => m[0] === st.out)) st.out = modes[0][0];
    const fn = modes.find((m) => m[0] === st.out)[2];
    const lines = st.input.split(/\n/);
    const out = lines.map((l) => (l.trim() ? fn(l) : "")).join("\n");
    const sep = st.mode === "nomes" && st.out === "abnt" ? "; " : "\n";
    this.shell(
      "Formatar nomes e datas",
      "Uma entrada por linha; nomes separados por ponto e vírgula também entram.",
      `<div class="seg tl-seg">${[["nomes", "Nomes"], ["titulos", "Títulos"], ["datas", "Datas"]].map(([k, t]) => `<button type="button" data-mode="${k}" class="${st.mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="tl-fmt">
        <div><div class="rb-label">Entrada</div>
          <textarea id="fmt-in" class="form-textarea tl-area" placeholder="${st.mode === "nomes" ? "JOÃO DA SILVA\nmaria de souza santos" : st.mode === "titulos" ? "JOURNAL OF PLANT BREEDING\nSELEÇÃO GENÔMICA EM MILHO" : "13/11/2026\n2026-11-13\n13 de novembro de 2026"}">${escapeHtml(st.input)}</textarea></div>
        <div><div class="rb-label">Resultado</div>
          <div class="seg tl-seg-sm">${modes.map(([k, t]) => `<button type="button" data-out="${k}" class="${st.out === k ? "on" : ""}">${t}</button>`).join("")}</div>
          <textarea id="fmt-out" class="form-textarea tl-area out" readonly>${escapeHtml(sep === "; " ? out.split("\n").filter(Boolean).join("; ") : out)}</textarea>
          <button type="button" class="btn btn-primary btn-sm" data-copy>Copiar resultado</button></div>
      </div>`
    );
    const inp = this.el.querySelector("#fmt-in");
    inp.addEventListener("input", () => {
      // aceita "Nome A; Nome B" e transforma em linhas
      st.input = st.mode === "nomes" ? inp.value.replace(/\s*;\s*/g, "\n") : inp.value;
      const pos = inp.selectionStart;
      this.toolFormat();
      const ni = this.el.querySelector("#fmt-in");
      ni.focus();
      ni.selectionStart = ni.selectionEnd = Math.min(pos, ni.value.length);
    });
    this.el.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { st.mode = b.dataset.mode; st.out = null; this.toolFormat(); }));
    this.el.querySelectorAll("[data-out]").forEach((b) => b.addEventListener("click", () => { st.out = b.dataset.out; this.toolFormat(); }));
    this.el.querySelector("[data-copy]").addEventListener("click", async () => {
      const v = this.el.querySelector("#fmt-out").value;
      try {
        await navigator.clipboard.writeText(v);
        showToast("Copiado", "success", 1500);
      } catch {
        this.el.querySelector("#fmt-out").select();
        document.execCommand("copy");
      }
    });
  }

  // ===== 2. padronizar registros =====
  async toolTidy() {
    const st = this.state;
    if (!st.data) {
      this.shell("Padronizar textos", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      st.data = await api.getAllRecords();
      st.target ||= "todos";
    }
    // Dados gerais guarda nome próprio, endereço e links: mexer nas maiúsculas estraga.
    const allCats = Array.from(new Set([...Object.keys(CATEGORY_SCHEMAS), ...Object.keys(st.data || {})])).filter((c) => c !== "dadosgerais");
    const ALL_TEXT_FIELDS = ["titulo", "descricao", "aluno", "journal", "disciplina", "curso"];
    const UPPER_FIELDS = ["titulo", "descricao", "disciplina", "curso"];
    // Nas demais categorias a descrição traz nome de instituição, evento ou curso.
    const INICIAIS_CATS = ["producoes", "projetos", "patentes", "inovacao", "educacao_popularizacao", "orientacoes", "bancas"];
    const FIELD_LABELS = {
      titulo: "Título",
      descricao: "Descrição",
      journal: "Periódico / Evento",
      disciplina: "Disciplina",
      curso: "Curso",
      aluno: "Orientando / Candidato",
    };

    const transformField = (cat, field, val, mode) => {
      if (mode === "espacos") return cleanSpacesAndPunct(val);
      if (mode === "titulo_upper") {
        const misto = cat === "formacao" && val !== val.toLocaleUpperCase("pt-BR");
        return UPPER_FIELDS.includes(field) && !misto ? formatUpperText(val, cat) : val;
      }
      if (mode === "iniciais") return INICIAIS_CATS.includes(cat) && (field === "titulo" || field === "descricao") ? titleCaseToSentence(val) : val;
      if (mode === "journal") {
        if (cat === "producoes" && field === "journal") return titleCaseJournal(val);
        if (
          (cat === "eventos" && field === "descricao") ||
          (cat === "formacao" && field === "descricao") ||
          (cat === "encargos" && field === "descricao") ||
          (cat === "disciplinas" && (field === "disciplina" || field === "curso"))
        ) {
          return normalizeAcronymsAndPreps(val);
        }
        return val;
      }
      if (mode === "aluno") return (cat === "orientacoes" || cat === "bancas") && field === "aluno" ? titleCaseName(val) : val;
      if (mode === "todos") {
        let cur = transformField(cat, field, val, "espacos");
        cur = transformField(cat, field, cur, "titulo_upper");
        cur = transformField(cat, field, cur, "journal");
        cur = transformField(cat, field, cur, "iniciais");
        cur = transformField(cat, field, cur, "aluno");
        return cur;
      }
      return val;
    };

    const TARGETS = [
      ["todos", "Todos"],
      ["titulo_upper", "Títulos em maiúsculas"],
      ["iniciais", "Iniciais maiúsculas"],
      ["journal", "Periódicos, eventos e cursos"],
      ["espacos", "Espaços, pontuação e siglas"],
      ["aluno", "Nomes de orientandos e candidatos"],
    ];

    const collectChanges = (mode) => {
      const list = [];
      for (const c of allCats) {
        for (const r of st.data[c] || []) {
          for (const f of ALL_TEXT_FIELDS) {
            const v = r[f];
            if (typeof v !== "string" || !v.trim()) continue;
            const nv = transformField(c, f, v, mode);
            if (nv && nv !== v) list.push({ c, id: r.id, f, v, nv });
          }
        }
      }
      return list;
    };

    const changesByTarget = Object.fromEntries(TARGETS.map(([k]) => [k, collectChanges(k)]));
    if (!changesByTarget[st.target]) st.target = "todos";
    const label = TARGETS.find(([k]) => k === st.target)[1];
    const changes = changesByTarget[st.target];
    st.changes = changes;
    st.sel ||= new Set();
    if (st.lastTarget !== st.target) {
      st.sel = new Set(changes.map((_, i) => i));
      st.lastTarget = st.target;
    }
    this.shell(
      "Padronizar textos",
      "",
      `<div class="seg tl-seg">${TARGETS.map(([k, t]) => `<button type="button" data-target="${k}" class="${st.target === k ? "on" : ""}">${escapeHtml(t)}${changesByTarget[k].length ? ` <span class="tl-tab-cnt">${changesByTarget[k].length}</span>` : ""}</button>`).join("")}</div>
      ${changes.length
        ? `<div class="tl-bar"><span><b>${changes.length}</b> ${changes.length === 1 ? "alteração sugerida" : "alterações sugeridas"}</span>
            <button type="button" class="btn btn-secondary btn-sm" data-all>${st.sel.size ? "Desmarcar todas" : "Marcar todas"}</button>
            <button type="button" class="btn btn-primary btn-sm" data-apply>Aplicar (${st.sel.size})</button></div>
          <div class="tl-table"><table class="data-table"><thead><tr><th style="width:36px"></th><th style="width:170px">Categoria</th><th>Antes</th><th>Depois</th></tr></thead><tbody>
          ${changes.slice(0, 400).map((x, i) => `<tr><td><input type="checkbox" data-i="${i}" ${st.sel.has(i) ? "checked" : ""}/></td><td><span class="badge badge-tipo">${escapeHtml(CATEGORY_SCHEMAS[x.c]?.group || x.c)}</span><small class="tl-field-sub">${escapeHtml(FIELD_LABELS[x.f] || x.f)}</small></td><td class="tl-old">${escapeHtml(x.v)}</td><td class="tl-new">${escapeHtml(x.nv)}</td></tr>`).join("")}
          </tbody></table></div>`
        : `<div class="tl-empty">Nada a padronizar em <b>${escapeHtml(label)}</b>.</div>`}`
    );
    this.el.querySelectorAll("[data-target]").forEach((b) => b.addEventListener("click", () => { st.target = b.dataset.target; this.toolTidy(); }));
    this.el.querySelectorAll("[data-i]").forEach((c) => c.addEventListener("change", () => { c.checked ? st.sel.add(+c.dataset.i) : st.sel.delete(+c.dataset.i); this.el.querySelector("[data-apply]").textContent = `Aplicar (${st.sel.size})`; }));
    this.el.querySelector("[data-all]")?.addEventListener("click", () => { st.sel = st.sel.size ? new Set() : new Set(changes.map((_, i) => i)); this.toolTidy(); });
    this.el.querySelector("[data-apply]")?.addEventListener("click", async () => {
      const todo = [...st.sel].map((i) => changes[i]).filter(Boolean);
      if (!todo.length) return;
      // agrupa por registro
      const by = new Map();
      for (const x of todo) {
        const k = `${x.c}:${x.id}`;
        by.set(k, { ...(by.get(k) || { c: x.c, id: x.id, data: {} }) });
        by.get(k).data[x.f] = x.nv;
      }
      let ok = 0, err = 0;
      for (const { c, id, data } of by.values()) {
        try {
          await api.updateRecord(c, id, data);
          ok++;
        } catch {
          err++;
        }
      }
      showToast(`${ok} ${ok === 1 ? "registro atualizado" : "registros atualizados"}${err ? `, ${err} ${err === 1 ? "erro" : "erros"}` : ""}.`, err ? "error" : "success", 3500);
      st.data = null;
      st.lastTarget = null;
      this.onChanged && this.onChanged();
      this.toolTidy();
    });
  }

  // ===== 3. renomear =====
  async toolRename() {
    const st = this.state;
    if (!st.items) {
      this.shell("Renomear comprovantes", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      try {
        st.items = await api.previewFileRenames();
      } catch (e) {
        st.items = [];
        showToast(`Erro: ${e}`, "error");
      }
      st.sel = new Set(st.items.map((_, i) => i));
    }
    const items = st.items;
    const base = (p) => p.split("\\").pop();
    this.shell(
      "Renomear comprovantes",
      "Padrão: <code>NNN_titulo_do_registro.pdf</code> (minúsculas, sem acentos).",
      items.length
        ? `<div class="tl-bar"><span><b>${items.length}</b> ${items.length === 1 ? "arquivo fora do padrão" : "arquivos fora do padrão"}</span>
            <button type="button" class="btn btn-secondary btn-sm" data-all>${st.sel.size ? "Desmarcar todos" : "Marcar todos"}</button>
            <button type="button" class="btn btn-primary btn-sm" data-apply>Renomear (${st.sel.size})</button></div>
          <div class="tl-table"><table class="data-table"><thead><tr><th style="width:36px"></th><th style="width:130px">Categoria</th><th>Nome atual</th><th>Novo nome</th></tr></thead><tbody>
          ${items.map((x, i) => `<tr><td><input type="checkbox" data-i="${i}" ${st.sel.has(i) ? "checked" : ""}/></td><td><span class="badge badge-tipo">${escapeHtml(CATEGORY_SCHEMAS[x.category]?.group || x.category)}</span></td><td class="tl-old mono" title="${escapeHtml(x.old_path)}">${caminhoHtml(base(x.old_path))}</td><td class="tl-new mono" title="${escapeHtml(x.titulo)}">${caminhoHtml(base(x.new_path))}</td></tr>`).join("")}
          </tbody></table></div>
          <p class="dd-note">Feche os PDFs abertos em outros programas antes de renomear.</p>`
        : `<div class="tl-empty">Todos os comprovantes já seguem o padrão de nomes.</div>`
    );
    this.el.querySelectorAll("[data-i]").forEach((c) => c.addEventListener("change", () => { c.checked ? st.sel.add(+c.dataset.i) : st.sel.delete(+c.dataset.i); this.el.querySelector("[data-apply]").textContent = `Renomear (${st.sel.size})`; }));
    this.el.querySelector("[data-all]")?.addEventListener("click", () => { st.sel = st.sel.size ? new Set() : new Set(items.map((_, i) => i)); this.toolRename(); });
    this.el.querySelector("[data-apply]")?.addEventListener("click", async () => {
      const todo = [...st.sel].map((i) => items[i]);
      if (!todo.length || !window.confirm(`Renomear ${todo.length} ${todo.length === 1 ? "arquivo" : "arquivos"} na pasta?`)) return;
      try {
        const r = await api.applyFileRenames(todo);
        showToast(`${r.ok} ${r.ok === 1 ? "arquivo renomeado" : "arquivos renomeados"}${r.erros.length ? `, ${r.erros.length} ${r.erros.length === 1 ? "erro" : "erros"}` : ""}.`, r.erros.length ? "error" : "success", 4000);
        if (r.erros.length) console.warn(r.erros);
        st.errors = r.erros;
      } catch (e) {
        showToast(`Erro: ${e}`, "error");
      }
      st.items = null;
      this.onChanged && this.onChanged();
      this.toolRename();
    });
  }

  // ===== 4. verificar =====
  async toolCheck() {
    const st = this.state;
    if (!st.fc) {
      this.shell("Verificar arquivos", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      try {
        st.fc = await api.checkFiles();
      } catch (e) {
        showToast(`Erro: ${e}`, "error");
        st.fc = { total_vinculados: 0, ausentes: [], orfaos: [], orfaos_bytes: 0 };
      }
    }
    const fc = st.fc;
    const mb = (b) => (b / 1048576).toFixed(1).replace(".", ",") + " MB";
    this.shell(
      "Verificar arquivos",
      "",
      `<div class="tl-stats">
        <div class="${fc.ausentes.length ? "bad" : "good"}"><b>${fc.ausentes.length}</b><span>${fc.ausentes.length === 1 ? "arquivo ausente" : "arquivos ausentes"}</span></div>
        <div class="${fc.orfaos.length ? "warn" : "good"}"><b>${fc.orfaos.length}</b><span>${fc.orfaos.length === 1 ? "arquivo sem registro" : "arquivos sem registro"} (${mb(fc.orfaos_bytes)})</span></div>
        <div class="good"><b>${fc.total_vinculados - fc.ausentes.length}</b><span>vínculos íntegros</span></div>
      </div>
      <div class="tl-bar" style="margin-bottom:16px;">
        <span class="muted">Pastas vazias ou sem vínculo podem ser limpas em outra tela.</span>
        <div style="flex:1"></div>
        <button type="button" class="btn btn-secondary btn-sm" data-open-folders>Limpar pastas</button>
      </div>
      ${fc.ausentes.length ? `<div class="tl-bar" style="margin-bottom:12px; border:1px solid var(--border-light); border-radius:var(--radius-lg); padding:8px 12px;">
        <span class="muted" style="flex:1; min-width:240px;">Se arquivos foram renomeados ou movidos, o reparo procura o novo arquivo na mesma pasta e atualiza o vínculo.</span>
        <button type="button" class="btn btn-primary btn-sm" data-repair>Reparar vínculos</button>
      </div>
      <h3 class="tl-h3">Arquivos ausentes
        <button type="button" class="btn btn-secondary btn-sm" data-clear>Remover vínculos quebrados</button>
        <button type="button" class="btn btn-secondary btn-sm" data-open-invalid style="margin-left:8px;">Corrigir arquivos ausentes</button>
      </h3>
        <div class="tl-table sm"><table class="data-table"><tbody>${fc.ausentes.map((x) => `<tr><td style="width:130px"><span class="badge badge-tipo">${escapeHtml(CATEGORY_SCHEMAS[x.category]?.group || x.category)}</span></td><td>#${x.id} ${escapeHtml(x.titulo)}</td><td class="mono tl-old">${escapeHtml(x.path)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${fc.orfaos.length ? `<h3 class="tl-h3">Arquivos sem registro <button type="button" class="btn ${fc.ausentes.length ? "btn-secondary" : "btn-primary"} btn-sm" data-link>Vincular arquivos</button></h3>
        <div class="tl-table sm"><table class="data-table"><tbody>${fc.orfaos.slice(0, 500).map((f) => `<tr><td class="mono">${escapeHtml(f)}</td><td style="width:90px;text-align:right"><button type="button" class="ibtn" data-reveal="${escapeHtml(f)}" title="Mostrar na pasta" aria-label="Mostrar na pasta">${icone("folder", 16)}</button></td></tr>`).join("")}</tbody></table></div>` : ""}
      ${!fc.ausentes.length && !fc.orfaos.length ? '<div class="tl-empty">Todos os vínculos estão corretos e não há arquivos sem registro.</div>' : ""}`
    );
    this.el.querySelector("[data-open-folders]")?.addEventListener("click", () => this.open("folders_audit"));
    this.el.querySelector("[data-link]")?.addEventListener("click", () => this.openLinker && this.openLinker());
    this.el.querySelector("[data-open-invalid]")?.addEventListener("click", () => this.open("invalid_proofs"));
    this.el.querySelectorAll("[data-reveal]").forEach((b) => b.addEventListener("click", () => api.revealInExplorer(b.dataset.reveal).catch(() => { })));
    this.el.querySelector("[data-repair]")?.addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      try {
        const r = await api.repairFileLinks();
        const resto = r.sem_solucao?.length || 0;
        const parts = [`${r.corrigidos} ${r.corrigidos === 1 ? "vínculo reapontado" : "vínculos reapontados"}`];
        if (r.orfaos_removidos) parts.push(`${r.orfaos_removidos} ${r.orfaos_removidos === 1 ? "anexo órfão removido" : "anexos órfãos removidos"}`);
        if (resto) parts.push(`${resto} sem arquivo correspondente`);
        showToast(`${parts.join(", ")}.`, resto ? "info" : "success", 6000);
      } catch (err) {
        showToast(`Erro ao reparar: ${err}`, "error");
      }
      st.fc = null;
      this.onChanged && this.onChanged();
      this.toolCheck();
    });
    this.el.querySelector("[data-clear]")?.addEventListener("click", async () => {
      const n = fc.ausentes.length;
      if (!window.confirm(`Remover o vínculo de ${n} ${n === 1 ? "registro" : "registros"} com arquivos ausentes?\nOs registros continuam sem comprovante.`)) return;
      const r = await api.clearMissingLinks(fc.ausentes).catch((e) => ({ ok: 0, erros: [String(e)] }));
      showToast(`${r.ok} ${r.ok === 1 ? "vínculo removido" : "vínculos removidos"}.`, r.erros.length ? "error" : "success");
      st.fc = null;
      this.onChanged && this.onChanged();
      this.toolCheck();
    });
  }

  // ===== 4b. auditoria e limpeza de pastas =====
  async toolFoldersAudit() {
    const st = this.state;
    st.tab ??= "empty";
    st.emptyFilter ??= "all";
    st.removeMappingsWithEmpty ??= false;

    if (!st.audit) {
      this.shell(
        "Limpar pastas",
        "",
        `<div class="loading-state" style="display:flex; flex-direction:column; gap:16px;"><div class="spinner"></div><div>Analisando pastas e vínculos…</div></div>`
      );
      try {
        st.audit = await api.scanRootFolders();
        st.selEmpty = new Set(
          (st.audit.empty_folders || [])
            .filter((f) => !f.is_mapped && !f.is_parent_of_mapped)
            .map((f) => f.rel_path)
        );
        st.selOrphanFiles = new Set();
        st.selMissing = new Set();
      } catch (e) {
        showToast(`Erro ao auditar pastas: ${e}`, "error");
        st.audit = {
          root_path: "",
          total_disk_folders: 0,
          empty_folders: [],
          unmapped_folders: [],
          folders_with_unlinked_files: [],
          missing_disk_folders: [],
        };
      }
    }

    const audit = st.audit;
    const emptyAll = audit.empty_folders || [];
    const unmappedAll = audit.unmapped_folders || [];
    const orphanFolders = audit.folders_with_unlinked_files || [];
    const missingDisk = audit.missing_disk_folders || [];

    const emptyFiltered = emptyAll.filter((f) => {
      if (st.emptyFilter === "unmapped") return !f.is_mapped && !f.is_parent_of_mapped;
      if (st.emptyFilter === "mapped") return f.is_mapped;
      return true;
    });

    const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
    const joinAbs = (root, rel) => {
      const r = String(root || "").replace(/[\\/]+$/, "");
      const p = String(rel || "").replace(/^[\\/]+/, "").replace(/\//g, "\\");
      return `${r}\\${p}`;
    };

    const groupOptions = Array.from(
      new Set(
        Object.values(CATEGORY_SCHEMAS)
          .filter((s) => !s.legacy)
          .map((s) => s.dbGroup || s.group)
      )
    );

    const statusBadge = (f) => {
      if (f.is_mapped) {
        return `<span class="badge badge-tipo">${escapeHtml(f.category_group || "")}</span> <small class="muted">${escapeHtml(f.description)}</small>`;
      }
      if (f.is_parent_of_mapped) {
        return `<span class="badge" style="background:var(--surface-3);color:var(--text-secondary);">Pasta-pai de subpastas</span>`;
      }
      return `<span class="badge" style="color:var(--warning);font-weight:600;">Sem vínculo</span>`;
    };

    let tabBody = "";

    if (st.tab === "empty") {
      const selCount = emptyFiltered.filter((f) => st.selEmpty.has(f.rel_path)).length;
      const allEmptyChecked = emptyFiltered.length > 0 && emptyFiltered.every((f) => st.selEmpty.has(f.rel_path));
      const nUnmappedEmpty = emptyAll.filter((f) => !f.is_mapped && !f.is_parent_of_mapped).length;
      const nMappedEmpty = emptyAll.filter((f) => f.is_mapped).length;
      tabBody = `
        <div class="tl-bar" style="flex-wrap:wrap; gap:12px;">
          <div class="seg tl-seg-sm">
            <button type="button" data-eflt="all" class="${st.emptyFilter === "all" ? "on" : ""}">Todas vazias${emptyAll.length ? ` (${emptyAll.length})` : ""}</button>
            <button type="button" data-eflt="unmapped" class="${st.emptyFilter === "unmapped" ? "on" : ""}">Sem vínculo${nUnmappedEmpty ? ` (${nUnmappedEmpty})` : ""}</button>
            <button type="button" data-eflt="mapped" class="${st.emptyFilter === "mapped" ? "on" : ""}">Mapeadas${nMappedEmpty ? ` (${nMappedEmpty})` : ""}</button>
          </div>
          <label class="tl-chk" style="margin-left:8px;">
            <input type="checkbox" data-rm-map ${st.removeMappingsWithEmpty ? "checked" : ""}/>
            Remover também o vínculo em Subpastas
          </label>
          <div style="flex:1"></div>
          <button type="button" class="btn btn-primary btn-sm" data-del-empty-sel ${selCount ? "" : "disabled"}>
            Remover vazias (${selCount})
          </button>
        </div>
        ${emptyFiltered.length ? `
          <div class="tl-table"><table class="data-table">
            <thead><tr>
              <th style="width:36px"><input type="checkbox" data-empty-all ${allEmptyChecked ? "checked" : ""}/></th>
              <th>Caminho</th>
              <th style="width:320px">Vínculo em Subpastas</th>
              <th style="width:220px; text-align:right;">Ações</th>
            </tr></thead>
            <tbody>
              ${emptyFiltered.map((f, i) => `
                <tr>
                  <td><input type="checkbox" data-empty-chk="${escapeHtml(f.rel_path)}" ${st.selEmpty.has(f.rel_path) ? "checked" : ""}/></td>
                  <td class="mono">${escapeHtml(f.rel_path)}${f.subdirs_count ? ` <small class="muted">(${f.subdirs_count} ${f.subdirs_count === 1 ? "subpasta vazia" : "subpastas vazias"})</small>` : ""}</td>
                  <td>${statusBadge(f)}</td>
                  <td style="text-align:right; white-space:nowrap;">
                    ${!f.is_mapped && !f.is_parent_of_mapped ? `<button type="button" class="btn btn-secondary btn-sm" data-quick-link-empty="${i}" title="Vincular esta pasta a uma categoria">Vincular</button>` : ""}
                    <button type="button" class="ibtn" data-open-rel="${escapeHtml(f.rel_path)}" title="Abrir pasta" aria-label="Abrir pasta">${icone("folder", 16)}</button>
                    <button type="button" class="ibtn" data-del-empty-one="${escapeHtml(f.rel_path)}" title="Remover pasta" aria-label="Remover pasta">${icone("trash", 16)}</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table></div>
        ` : `<div class="tl-empty">Nenhuma pasta vazia neste filtro.</div>`}
      `;
    } else if (st.tab === "unmapped") {
      tabBody = unmappedAll.length ? `
        <p class="dd-note" style="margin-bottom:12px;">Pastas na pasta raiz sem entrada em <b>Subpastas</b>.</p>
        <div class="tl-table"><table class="data-table">
          <thead><tr>
            <th>Pasta</th>
            <th style="width:120px">Arquivos</th>
            <th style="width:200px">Categoria</th>
            <th style="width:210px">Tipo</th>
            <th style="width:210px; text-align:right;">Ações</th>
          </tr></thead>
          <tbody>
            ${unmappedAll.map((f, i) => `
              <tr data-unmapped-row="${i}">
                <td>
                  <div class="mono" style="font-weight:600;">${escapeHtml(f.rel_path)}</div>
                  ${f.linked_files_count ? `<small style="color:var(--success)">${f.linked_files_count} ${f.linked_files_count === 1 ? "vinculado" : "vinculados"}${f.unlinked_files_count ? ", " : ""}</small>` : ""}
                  ${f.unlinked_files_count ? `<small style="color:var(--warning)">${f.unlinked_files_count} ${f.unlinked_files_count === 1 ? "arquivo sem vínculo" : "arquivos sem vínculo"}</small>` : !f.linked_files_count ? `<small class="muted">Pasta vazia</small>` : ""}
                </td>
                <td><b>${f.total_tree_files}</b><small class="muted"> arq.</small></td>
                <td>
                  <select class="form-select" data-link-group="${i}" style="font-size:var(--t-s);">
                    ${groupOptions.map((g) => `<option value="${escapeHtml(g)}" ${g.toLowerCase() === String(f.suggested_group || "").toLowerCase() ? "selected" : ""}>${escapeHtml(g)}</option>`).join("")}
                  </select>
                </td>
                <td>
                  <input type="text" class="form-input" data-link-desc="${i}" value="${escapeHtml(f.description)}" style="font-size:var(--t-s); width:100%;"/>
                </td>
                <td style="text-align:right; white-space:nowrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-bind-unmapped="${i}" title="Cadastrar em Subpastas">Vincular</button>
                  ${f.unlinked_files_count ? `<button type="button" class="ibtn" data-import-unmapped="${i}" title="Importar ${f.unlinked_files_count} ${f.unlinked_files_count === 1 ? "arquivo" : "arquivos"} em lote" aria-label="Importar em lote">${icone("download", 16)}</button>` : ""}
                  <button type="button" class="ibtn" data-open-rel="${escapeHtml(f.rel_path)}" title="Abrir pasta" aria-label="Abrir pasta">${icone("folder", 16)}</button>
                  <button type="button" class="ibtn" data-del-unmapped="${i}" title="${f.linked_files_count ? "Contém arquivos vinculados a registros" : "Excluir pasta"}" aria-label="Excluir pasta">${icone("trash", 16)}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table></div>
      ` : `<div class="tl-empty">Todas as pastas já estão vinculadas em Subpastas.</div>`;
    } else if (st.tab === "orphan_files") {
      const totalOrphanFiles = orphanFolders.reduce((acc, f) => acc + f.unlinked_files_count, 0);
      tabBody = orphanFolders.length ? `
        <div class="tl-bar" style="flex-wrap:wrap; gap:12px;">
          <span><b>${orphanFolders.length}</b> ${orphanFolders.length === 1 ? "pasta" : "pastas"} com <b>${totalOrphanFiles}</b> ${totalOrphanFiles === 1 ? "arquivo sem registro" : "arquivos sem registro"}</span>
          <div style="flex:1"></div>
          <button type="button" class="btn btn-secondary btn-sm" data-open-linker>Vincular arquivos</button>
          <button type="button" class="btn btn-primary btn-sm" data-del-orphan-sel ${st.selOrphanFiles.size ? "" : "disabled"}>
            Excluir selecionados (${st.selOrphanFiles.size})
          </button>
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${orphanFolders.map((f, fi) => {
        const allFolderChecked = f.unlinked_files.length > 0 && f.unlinked_files.every((rf) => st.selOrphanFiles.has(rf));
        return `
            <div data-orphan-folder-card="${fi}" style="border:1px solid var(--border-light); border-radius:var(--radius-lg); background:var(--surface-2); overflow:hidden;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 16px; background:var(--surface-3); flex-wrap:wrap;">
                <div style="display:flex; align-items:center; gap:12px;">
                  <input type="checkbox" data-orphan-folder-chk="${fi}" ${allFolderChecked ? "checked" : ""} title="Marcar ou desmarcar todos os arquivos desta pasta" style="cursor:pointer; width:16px; height:16px; flex-shrink:0;" />
                  <div>
                    <span class="mono" style="font-weight:600;">${escapeHtml(f.rel_path)}</span>
                    ${f.is_mapped ? ` <span class="badge badge-tipo">${escapeHtml(f.category_group || "")}: ${escapeHtml(f.description)}</span>` : ` <span class="badge" style="color:var(--warning);">Pasta sem vínculo</span>`}
                    <div style="font-size:var(--t-s); color:var(--text-secondary); margin-top:2px;">
                      <b>${f.unlinked_files_count}</b> ${f.unlinked_files_count === 1 ? "arquivo sem registro" : "arquivos sem registro"} (${fmtSize(f.unlinked_bytes)})${f.linked_files_count ? `, ${f.linked_files_count} ${f.linked_files_count === 1 ? "vinculado" : "vinculados"}` : ""}
                    </div>
                  </div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-import-folder="${fi}">Importar em lote (${f.unlinked_files_count})</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-open-rel="${escapeHtml(f.rel_path)}">Abrir pasta</button>
                </div>
              </div>
              <div class="tl-table sm" style="border:0; border-radius:0; max-height:220px;">
                <table class="data-table"><tbody>
                  ${f.unlinked_files.map((rf) => {
          const fname = rf.split(/[\\/]/).pop();
          return `<tr>
                      <td style="width:36px"><input type="checkbox" data-orphan-chk="${escapeHtml(rf)}" data-orphan-chk-folder="${fi}" ${st.selOrphanFiles.has(rf) ? "checked" : ""}/></td>
                      <td class="mono">${escapeHtml(fname)}</td>
                      <td style="width:120px; text-align:right; white-space:nowrap;">
                        <button type="button" class="ibtn" data-open-file-rel="${escapeHtml(rf)}" title="Abrir arquivo" aria-label="Abrir arquivo">${icone("eye", 16)}</button>
                        <button type="button" class="ibtn" data-reveal-rel="${escapeHtml(rf)}" title="Mostrar na pasta" aria-label="Mostrar na pasta">${icone("folder", 16)}</button>
                        <button type="button" class="ibtn" data-del-orphan-one="${escapeHtml(rf)}" title="Excluir arquivo" aria-label="Excluir arquivo">${icone("trash", 16)}</button>
                      </td>
                    </tr>`;
        }).join("")}
                </tbody></table>
              </div>
            </div>`;
      }).join("")}
        </div>
      ` : `<div class="tl-empty">Nenhum arquivo sem registro nas pastas do currículo.</div>`;
    } else if (st.tab === "missing_disk") {
      const allMissingChecked = missingDisk.length > 0 && missingDisk.every((f) => st.selMissing.has(f.rel_path));
      const selIds = missingDisk.filter((f) => st.selMissing.has(f.rel_path) && f.mapping_id != null).map((f) => f.mapping_id);
      tabBody = missingDisk.length ? `
        <div class="tl-bar" style="flex-wrap:wrap; gap:12px;">
          <span><b>${missingDisk.length}</b> ${missingDisk.length === 1 ? "subpasta sem pasta no disco" : "subpastas sem pasta no disco"}</span>
          <div style="flex:1"></div>
          <button type="button" class="btn btn-primary btn-sm" data-create-missing-sel ${st.selMissing.size ? "" : "disabled"}>Criar pastas (${st.selMissing.size})</button>
          <button type="button" class="btn btn-secondary btn-sm" data-del-missing-sel ${selIds.length ? "" : "disabled"}>Remover vínculos (${selIds.length})</button>
        </div>
        <div class="tl-table"><table class="data-table">
          <thead><tr>
            <th style="width:36px"><input type="checkbox" data-missing-all ${allMissingChecked ? "checked" : ""}/></th>
            <th style="width:200px">Categoria</th>
            <th style="width:220px">Subcategoria</th>
            <th>Caminho</th>
            <th style="width:110px">Registros</th>
            <th style="width:150px; text-align:right;">Ações</th>
          </tr></thead>
          <tbody>
            ${missingDisk.map((f) => `
              <tr>
                <td><input type="checkbox" data-missing-chk="${escapeHtml(f.rel_path)}" ${st.selMissing.has(f.rel_path) ? "checked" : ""}/></td>
                <td><span class="badge badge-tipo">${escapeHtml(f.category_group || "")}</span></td>
                <td><b>${escapeHtml(f.description)}</b></td>
                <td class="mono">${escapeHtml(f.rel_path)}</td>
                <td>${f.records_using_folder ? `<span class="badge" style="color:var(--warning);">${f.records_using_folder} reg.</span>` : ""}</td>
                <td style="text-align:right; white-space:nowrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-create-one="${escapeHtml(f.rel_path)}" title="Criar pasta no disco">Criar</button>
                  <button type="button" class="ibtn" data-del-map-one="${f.mapping_id}" data-rec-cnt="${f.records_using_folder}" title="Remover mapeamento" aria-label="Remover mapeamento">${icone("trash", 16)}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table></div>
      ` : `<div class="tl-empty">Todas as subpastas mapeadas existem no disco.</div>`;
    }

    this.shell(
      "Limpar pastas",
      `Pasta raiz: <code>${escapeHtml(audit.root_path)}</code> (${audit.total_disk_folders} ${audit.total_disk_folders === 1 ? "pasta" : "pastas"})`,
      `
        <div class="tl-stats" style="grid-template-columns: repeat(4, 1fr); margin-bottom:16px;">
          <div class="${emptyAll.length ? "warn" : "good"}"><b>${emptyAll.length}</b><span>${emptyAll.length === 1 ? "pasta vazia" : "pastas vazias"}</span></div>
          <div class="${unmappedAll.length ? "bad" : "good"}"><b>${unmappedAll.length}</b><span>sem vínculo</span></div>
          <div class="${orphanFolders.length ? "warn" : "good"}"><b>${orphanFolders.length}</b><span>com arquivos soltos</span></div>
          <div class="${missingDisk.length ? "warn" : "good"}"><b>${missingDisk.length}</b><span>faltando no disco</span></div>
        </div>

        <div class="tl-bar" style="flex-wrap:wrap; gap:12px; margin-bottom:16px;">
          <div class="seg tl-seg-sm">
            <button type="button" data-ftab="empty" class="${st.tab === "empty" ? "on" : ""}">Pastas vazias${emptyAll.length ? ` (${emptyAll.length})` : ""}</button>
            <button type="button" data-ftab="unmapped" class="${st.tab === "unmapped" ? "on" : ""}">Sem vínculo${unmappedAll.length ? ` (${unmappedAll.length})` : ""}</button>
            <button type="button" data-ftab="orphan_files" class="${st.tab === "orphan_files" ? "on" : ""}">Arquivos soltos${orphanFolders.length ? ` (${orphanFolders.length})` : ""}</button>
            <button type="button" data-ftab="missing_disk" class="${st.tab === "missing_disk" ? "on" : ""}">Faltando no disco${missingDisk.length ? ` (${missingDisk.length})` : ""}</button>
          </div>
          <div style="flex:1"></div>
          <button type="button" class="btn btn-secondary btn-sm" data-rescan>Revarrer</button>
        </div>

        ${tabBody}
      `
    );

    const rescan = async () => {
      st.audit = null;
      this.onChanged && (await this.onChanged());
      this.toolFoldersAudit();
    };

    this.el.querySelectorAll("[data-ftab]").forEach((b) =>
      b.addEventListener("click", () => {
        st.tab = b.dataset.ftab;
        this.toolFoldersAudit();
      })
    );
    this.el.querySelector("[data-rescan]")?.addEventListener("click", () => {
      st.audit = null;
      this.toolFoldersAudit();
    });
    this.el.querySelectorAll("[data-open-rel]").forEach((b) =>
      b.addEventListener("click", () => api.openFolder(b.dataset.openRel).catch((e) => showToast(String(e), "error")))
    );
    this.el.querySelectorAll("[data-reveal-rel]").forEach((b) =>
      b.addEventListener("click", () => api.revealInExplorer(b.dataset.revealRel).catch((e) => showToast(String(e), "error")))
    );
    this.el.querySelectorAll("[data-open-file-rel]").forEach((b) =>
      b.addEventListener("click", () => api.openFile(b.dataset.openFileRel).catch((e) => showToast(String(e), "error")))
    );

    // Tab 1 events (Pastas em branco)
    this.el.querySelectorAll("[data-eflt]").forEach((b) =>
      b.addEventListener("click", () => {
        st.emptyFilter = b.dataset.eflt;
        this.toolFoldersAudit();
      })
    );
    this.el.querySelector("[data-rm-map]")?.addEventListener("change", (e) => {
      st.removeMappingsWithEmpty = e.target.checked;
    });
    this.el.querySelector("[data-empty-all]")?.addEventListener("change", (e) => {
      for (const f of emptyFiltered) {
        e.target.checked ? st.selEmpty.add(f.rel_path) : st.selEmpty.delete(f.rel_path);
      }
      this.toolFoldersAudit();
    });
    this.el.querySelectorAll("[data-empty-chk]").forEach((c) =>
      c.addEventListener("change", () => {
        c.checked ? st.selEmpty.add(c.dataset.emptyChk) : st.selEmpty.delete(c.dataset.emptyChk);
        const btn = this.el.querySelector("[data-del-empty-sel]");
        const n = emptyFiltered.filter((f) => st.selEmpty.has(f.rel_path)).length;
        if (btn) {
          btn.disabled = n === 0;
          btn.textContent = `Remover vazias (${n})`;
        }
      })
    );
    this.el.querySelector("[data-del-empty-sel]")?.addEventListener("click", async () => {
      const list = emptyFiltered.filter((f) => st.selEmpty.has(f.rel_path)).map((f) => f.rel_path);
      if (!list.length) return;
      const msg = st.removeMappingsWithEmpty
        ? `Remover ${list.length} ${list.length === 1 ? "pasta vazia" : "pastas vazias"} do disco e apagar seus vínculos em Subpastas?`
        : `Remover ${list.length} ${list.length === 1 ? "pasta vazia" : "pastas vazias"} do disco?`;
      if (!window.confirm(msg)) return;
      try {
        const res = await api.removeAuditedFolders(list, st.removeMappingsWithEmpty, false);
        showToast(`${res.ok} ${res.ok === 1 ? "pasta removida" : "pastas removidas"}${res.erros.length ? `, ${res.erros.length} ${res.erros.length === 1 ? "aviso" : "avisos"}` : ""}.`, res.erros.length ? "warning" : "success", 4000);
        if (res.erros.length) console.warn(res.erros);
      } catch (e) {
        showToast(`Erro ao remover pastas: ${e}`, "error");
      }
      await rescan();
    });
    this.el.querySelectorAll("[data-del-empty-one]").forEach((b) =>
      b.addEventListener("click", async () => {
        const p = b.dataset.delEmptyOne;
        if (!window.confirm(`Remover a pasta vazia "${p}" do disco?`)) return;
        try {
          const res = await api.removeAuditedFolders([p], st.removeMappingsWithEmpty, false);
          if (res.ok) showToast(`Pasta "${p}" removida.`, "success");
          else showToast(res.erros.join("; ") || "Não foi possível remover.", "error");
        } catch (e) {
          showToast(String(e), "error");
        }
        await rescan();
      })
    );
    this.el.querySelectorAll("[data-quick-link-empty]").forEach((b) =>
      b.addEventListener("click", async () => {
        const f = emptyFiltered[Number(b.dataset.quickLinkEmpty)];
        if (!f) return;
        try {
          const folderRel = `${f.rel_path.replace(/[\\/]+$/, "")}\\`;
          await api.addSubfolderMapping(f.suggested_group, f.description, folderRel);
          showToast(`Pasta "${f.rel_path}" vinculada em ${f.suggested_group} › ${f.description}`, "success", 3500);
        } catch (e) {
          showToast(`Erro ao vincular pasta: ${e}`, "error");
        }
        await rescan();
      })
    );

    // Tab 2 events (Pastas sem vínculo)
    this.el.querySelectorAll("[data-bind-unmapped]").forEach((b) =>
      b.addEventListener("click", async () => {
        const idx = Number(b.dataset.bindUnmapped);
        const f = unmappedAll[idx];
        const grp = this.el.querySelector(`[data-link-group="${idx}"]`)?.value?.trim();
        const desc = this.el.querySelector(`[data-link-desc="${idx}"]`)?.value?.trim();
        if (!f || !grp || !desc) return showToast("Informe categoria e descrição para vincular", "warning");
        try {
          const folderRel = `${f.rel_path.replace(/[\\/]+$/, "")}\\`;
          await api.addSubfolderMapping(grp, desc, folderRel);
          showToast(`Vinculada: ${grp} › ${desc}`, "success", 3500);
        } catch (e) {
          showToast(`Erro ao vincular: ${e}`, "error");
        }
        await rescan();
      })
    );
    this.el.querySelectorAll("[data-import-unmapped]").forEach((b) =>
      b.addEventListener("click", () => {
        const f = unmappedAll[Number(b.dataset.importUnmapped)];
        if (!f || !window._app?.batchImport) return;
        const files = (f.unlinked_files || []).map((rf) => ({ path: joinAbs(audit.root_path, rf), name: rf.split(/[\\/]/).pop(), size: 0 }));
        if (files.length) window._app.batchImport.open(files);
      })
    );
    this.el.querySelectorAll("[data-del-unmapped]").forEach((b) =>
      b.addEventListener("click", async () => {
        const f = unmappedAll[Number(b.dataset.delUnmapped)];
        if (!f) return;
        if (f.linked_files_count > 0) {
          return showToast("Esta pasta contém comprovantes vinculados a registros e não pode ser excluída.", "warning", 4500);
        }
        const delFiles = f.total_tree_files > 0;
        const msg = delFiles
          ? `A pasta "${f.rel_path}" contém ${f.total_tree_files} ${f.total_tree_files === 1 ? "arquivo sem vínculo" : "arquivos sem vínculo"}.\nExcluir permanentemente a pasta e esses arquivos?`
          : `Excluir permanentemente a pasta "${f.rel_path}" do disco?`;
        if (!window.confirm(msg)) return;
        try {
          const res = await api.removeAuditedFolders([f.rel_path], false, delFiles);
          if (res.ok) showToast(`Pasta "${f.rel_path}" excluída.`, "success");
          else showToast(res.erros.join("; ") || "Erro ao excluir pasta.", "error");
        } catch (e) {
          showToast(String(e), "error");
        }
        await rescan();
      })
    );

    // Tab 3 events (Arquivos soltos)
    this.el.querySelector("[data-open-linker]")?.addEventListener("click", () => this.openLinker && this.openLinker());
    this.el.querySelectorAll("[data-import-folder]").forEach((b) =>
      b.addEventListener("click", () => {
        const f = orphanFolders[Number(b.dataset.importFolder)];
        if (!f || !window._app?.batchImport) return;
        const files = (f.unlinked_files || []).map((rf) => ({ path: joinAbs(audit.root_path, rf), name: rf.split(/[\\/]/).pop(), size: 0 }));
        if (files.length) window._app.batchImport.open(files);
      })
    );
    const updateOrphanSelBtn = () => {
      const btn = this.el.querySelector("[data-del-orphan-sel]");
      if (btn) {
        btn.disabled = st.selOrphanFiles.size === 0;
        btn.textContent = `Excluir selecionados (${st.selOrphanFiles.size})`;
      }
    };
    const syncFolderChk = (fi) => {
      const f = orphanFolders[Number(fi)];
      const folderChk = this.el.querySelector(`[data-orphan-folder-chk="${fi}"]`);
      if (!f || !folderChk) return;
      const files = f.unlinked_files || [];
      const selectedCount = files.filter((rf) => st.selOrphanFiles.has(rf)).length;
      folderChk.checked = files.length > 0 && selectedCount === files.length;
      folderChk.indeterminate = selectedCount > 0 && selectedCount < files.length;
    };
    orphanFolders.forEach((_, fi) => syncFolderChk(fi));

    this.el.querySelectorAll("[data-orphan-folder-chk]").forEach((fc) =>
      fc.addEventListener("change", () => {
        const fi = fc.dataset.orphanFolderChk;
        const f = orphanFolders[Number(fi)];
        if (!f) return;
        for (const rf of f.unlinked_files || []) {
          if (fc.checked) st.selOrphanFiles.add(rf);
          else st.selOrphanFiles.delete(rf);
        }
        this.el.querySelectorAll(`[data-orphan-chk-folder="${fi}"]`).forEach((c) => {
          c.checked = fc.checked;
        });
        fc.indeterminate = false;
        updateOrphanSelBtn();
      })
    );
    this.el.querySelectorAll("[data-orphan-chk]").forEach((c) =>
      c.addEventListener("change", () => {
        c.checked ? st.selOrphanFiles.add(c.dataset.orphanChk) : st.selOrphanFiles.delete(c.dataset.orphanChk);
        if (c.dataset.orphanChkFolder != null) syncFolderChk(c.dataset.orphanChkFolder);
        updateOrphanSelBtn();
      })
    );
    this.el.querySelector("[data-del-orphan-sel]")?.addEventListener("click", async () => {
      const files = [...st.selOrphanFiles];
      if (!files.length) return;
      if (!window.confirm(`Excluir permanentemente ${files.length} ${files.length === 1 ? "arquivo sem registro" : "arquivos sem registro"} do disco?`)) return;
      try {
        const res = await api.deleteOrphanFiles(files);
        showToast(`${res.ok} ${res.ok === 1 ? "arquivo excluído" : "arquivos excluídos"}${res.erros.length ? `, ${res.erros.length} ${res.erros.length === 1 ? "erro" : "erros"}` : ""}.`, res.erros.length ? "warning" : "success");
      } catch (e) {
        showToast(String(e), "error");
      }
      await rescan();
    });
    this.el.querySelectorAll("[data-del-orphan-one]").forEach((b) =>
      b.addEventListener("click", async () => {
        const rf = b.dataset.delOrphanOne;
        if (!window.confirm(`Excluir o arquivo "${rf}" do disco?`)) return;
        try {
          const res = await api.deleteOrphanFiles([rf]);
          if (res.ok) showToast("Arquivo excluído do disco.", "success");
          else showToast(res.erros.join("; ") || "Erro ao excluir.", "error");
        } catch (e) {
          showToast(String(e), "error");
        }
        await rescan();
      })
    );

    // Tab 4 events (Subpastas faltando no disco)
    this.el.querySelector("[data-missing-all]")?.addEventListener("change", (e) => {
      for (const f of missingDisk) {
        e.target.checked ? st.selMissing.add(f.rel_path) : st.selMissing.delete(f.rel_path);
      }
      this.toolFoldersAudit();
    });
    this.el.querySelectorAll("[data-missing-chk]").forEach((c) =>
      c.addEventListener("change", () => {
        c.checked ? st.selMissing.add(c.dataset.missingChk) : st.selMissing.delete(c.dataset.missingChk);
        const btnC = this.el.querySelector("[data-create-missing-sel]");
        const btnD = this.el.querySelector("[data-del-missing-sel]");
        const selIds2 = missingDisk.filter((f) => st.selMissing.has(f.rel_path) && f.mapping_id != null).map((f) => f.mapping_id);
        if (btnC) {
          btnC.disabled = st.selMissing.size === 0;
          btnC.textContent = `Criar pastas (${st.selMissing.size})`;
        }
        if (btnD) {
          btnD.disabled = selIds2.length === 0;
          btnD.textContent = `Remover vínculos (${selIds2.length})`;
        }
      })
    );
    this.el.querySelector("[data-create-missing-sel]")?.addEventListener("click", async () => {
      const paths = [...st.selMissing];
      if (!paths.length) return;
      try {
        const res = await api.createMissingMappedFolders(paths);
        showToast(`${res.ok} ${res.ok === 1 ? "pasta criada" : "pastas criadas"} no disco.`, res.erros.length ? "warning" : "success");
      } catch (e) {
        showToast(String(e), "error");
      }
      await rescan();
    });
    this.el.querySelector("[data-del-missing-sel]")?.addEventListener("click", async () => {
      const ids = missingDisk.filter((f) => st.selMissing.has(f.rel_path) && f.mapping_id != null).map((f) => f.mapping_id);
      if (!ids.length) return;
      if (!window.confirm(`Remover ${ids.length} ${ids.length === 1 ? "mapeamento" : "mapeamentos"} de Subpastas?`)) return;
      try {
        const res = await api.removeUnlinkedMappings(ids);
        showToast(`${res.ok} ${res.ok === 1 ? "mapeamento removido" : "mapeamentos removidos"}.`, res.erros.length ? "warning" : "success");
      } catch (e) {
        showToast(String(e), "error");
      }
      await rescan();
    });
    this.el.querySelectorAll("[data-create-one]").forEach((b) =>
      b.addEventListener("click", async () => {
        try {
          const res = await api.createMissingMappedFolders([b.dataset.createOne]);
          if (res.ok) showToast("Pasta criada no disco.", "success");
          else showToast(res.erros.join("; ") || "Erro.", "error");
        } catch (e) {
          showToast(String(e), "error");
        }
        await rescan();
      })
    );
    this.el.querySelectorAll("[data-del-map-one]").forEach((b) =>
      b.addEventListener("click", async () => {
        const id = Number(b.dataset.delMapOne);
        const recCnt = Number(b.dataset.recCnt || 0);
        const msg = recCnt > 0
          ? `Atenção: há ${recCnt} ${recCnt === 1 ? "registro" : "registros"} apontando para esta pasta. Remover o mapeamento de Subpastas?`
          : "Remover este mapeamento de Subpastas?";
        if (!window.confirm(msg)) return;
        try {
          const res = await api.removeUnlinkedMappings([id]);
          if (res.ok) showToast("Mapeamento removido.", "success");
          else showToast(res.erros.join("; ") || "Erro.", "error");
        } catch (e) {
          showToast(String(e), "error");
        }
        await rescan();
      })
    );
  }

  // ===== 5. qualis =====
  async toolQualis() {
    const st = this.state;
    if (!st.data) st.data = await api.getAllRecords();
    const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const prods = (st.data.producoes || []).slice().sort((a, b) => (b.ano || 0) - (a.ano || 0));
    const known = new Map();
    for (const r of prods) if (r.qualis && r.qualis.trim() && r.journal && !known.has(norm(r.journal))) known.set(norm(r.journal), { q: r.qualis.trim().toUpperCase(), ano: r.ano });
    const cands = prods.filter((r) => !(r.qualis || "").trim() && r.journal && known.has(norm(r.journal))).map((r) => ({ r, ...known.get(norm(r.journal)) }));
    st.sel ||= new Set(cands.map((x) => x.r.id));
    this.shell(
      "Completar Qualis",
      "Repete o estrato mais recente da mesma revista; confira mudanças entre quadriênios.",
      cands.length
        ? `<div class="tl-bar"><span><b>${cands.length}</b> ${cands.length === 1 ? "produção sem Qualis com revista conhecida" : "produções sem Qualis com revista conhecida"}</span><button type="button" class="btn btn-primary btn-sm" data-apply>Aplicar (${st.sel.size})</button></div>
          <div class="tl-table"><table class="data-table"><thead><tr><th style="width:36px"></th><th style="width:60px">Ano</th><th>Título</th><th>Periódico</th><th style="width:110px">Qualis</th></tr></thead><tbody>
          ${cands.map((x) => `<tr><td><input type="checkbox" data-id="${x.r.id}" ${st.sel.has(x.r.id) ? "checked" : ""}/></td><td>${x.r.ano || ""}</td><td>${escapeHtml(x.r.titulo || "")}</td><td>${escapeHtml(x.r.journal)}</td><td><b class="tl-new">${escapeHtml(x.q)}</b> <small class="muted">(de ${x.ano || "?"})</small></td></tr>`).join("")}
          </tbody></table></div>`
        : `<div class="tl-empty">Nenhuma produção sem Qualis com revista já classificada no cadastro.</div>`
    );
    this.el.querySelectorAll("[data-id]").forEach((c) => c.addEventListener("change", () => { c.checked ? st.sel.add(+c.dataset.id) : st.sel.delete(+c.dataset.id); this.el.querySelector("[data-apply]").textContent = `Aplicar (${st.sel.size})`; }));
    this.el.querySelector("[data-apply]")?.addEventListener("click", async () => {
      let ok = 0;
      for (const x of cands.filter((x) => st.sel.has(x.r.id))) {
        try {
          await api.updateRecord("producoes", x.r.id, { qualis: x.q });
          ok++;
        } catch { }
      }
      showToast(`Qualis preenchido em ${ok} ${ok === 1 ? "produção" : "produções"}.`, "success");
      st.data = null;
      st.sel = null;
      this.onChanged && this.onChanged();
      this.toolQualis();
    });
  }

  // ===== 6. PDFs em lote =====
  async toolPdfs() {
    const st = this.state;
    if (!st.data) {
      this.shell("Baixar PDFs por DOI", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      st.data = await api.getAllRecords();
    }
    const isDoi = (s) => /^10\.\d{4,9}\//.test(String(s || "").trim());
    st.log ||= {};
    st.i ??= 0;
    st.concurrency ??= 8;

    // Apenas documentos sem comprovante QUE POSSUEM DOI cadastrado entram na fila
    if (!st.snapshot) {
      st.snapshot = (st.data.producoes || [])
        .filter((r) => !(r.path && r.path.trim()) && isDoi(r.identifier))
        .sort((a, b) => (b.ano || 0) - (a.ano || 0));
    }

    const cands = st.snapshot;
    const running = Boolean(st.running);
    const finished = Boolean(st.finished);
    const done = cands.filter((r) => st.log[r.id]?.s === "ok").length;
    const skipped = cands.filter((r) => st.log[r.id]?.s === "skip" || st.log[r.id]?.s === "err").length;

    const renderRowStatus = (r) => {
      const l = st.log[r.id];
      if (!l) return `<span style="color:var(--text-muted)">Aguardando</span>`;
      return escapeHtml(l.m);
    };

    this.shell(
      "Baixar PDFs por DOI",
      "Busca PDFs em acesso aberto para produções com DOI sem comprovante.",
      cands.length
        ? `<div class="tl-stats" style="grid-template-columns: repeat(3, 1fr); margin-bottom: 16px;">
            <div><b data-kpi-total>${cands.length}</b><span>${cands.length === 1 ? "produção com DOI sem comprovante" : "produções com DOI sem comprovante"}</span></div>
            <div class="good"><b data-kpi-done>${done}</b><span>${done === 1 ? "PDF salvo" : "PDFs salvos"}</span></div>
            <div class="${skipped ? "warn" : ""}"><b data-kpi-skip>${skipped}</b><span>sem acesso aberto</span></div>
          </div>

          ${finished ? `
            <div style="padding:12px 16px; border-radius:var(--radius-lg); margin-bottom:16px; border:1px solid var(--border-light); background:var(--surface-2); display:flex; align-items:center; justify-content:space-between; gap:12px;">
              <div>
                <b style="font-size:var(--t-m); color:${done > 0 ? "var(--success-text)" : "var(--text-primary)"};">
                  ${done > 0 ? `${done} ${done === 1 ? "PDF salvo" : "PDFs salvos"} em Produções.` : "Nenhum PDF em acesso aberto foi encontrado."}
                </b>
                <div style="font-size:var(--t-s); color:var(--text-secondary); margin-top:2px;">
                  ${done > 0 ? "Os arquivos foram renomeados e vinculados aos registros." : "Para artigos fechados, clique no DOI para baixar pelo navegador."}
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-refresh-list>Atualizar lista</button>
            </div>
          ` : ""}

          <div class="tl-bar" style="flex-wrap:wrap; gap:12px;">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span style="font-size:var(--t-s); color:var(--text-secondary);">Simultâneos:</span>
              <div class="seg tl-seg-sm">
                ${[5, 8, 10, 15].map((n) => `
                  <button type="button" class="${st.concurrency === n ? "on" : ""}" data-conc="${n}" ${running ? "disabled" : ""} title="Buscar até ${n} DOIs ao mesmo tempo">${n}x</button>
                `).join("")}
              </div>
            </div>
            <div style="display:flex; gap:8px; align-items:center; margin-left:auto;">
              <span data-progress-label style="font-size:var(--t-s); color:var(--text-secondary);">
                ${running ? `Processando ${st.i} de ${cands.length}…` : `${done} ${done === 1 ? "PDF encontrado" : "PDFs encontrados"}`}
              </span>
              ${running
          ? '<button type="button" class="btn btn-secondary btn-sm" data-stop>Parar</button>'
          : `<button type="button" class="btn btn-primary btn-sm" data-run ${!cands.length ? "disabled" : ""}>Baixar PDFs (${cands.length})</button>`}
            </div>
          </div>

          <div class="tl-progress" style="display:${running ? "block" : "none"};"><i data-progress-bar style="width:${cands.length ? Math.round((st.i / cands.length) * 100) : 0}%"></i></div>

          <div class="tl-table"><table class="data-table lista-cel"><thead><tr><th style="width:60px">Ano</th><th>Título</th><th style="width:210px">DOI</th><th style="width:250px">Situação</th></tr></thead><tbody>
          ${cands.map((r) => {
            const l = st.log[r.id];
            const cleanDoi = String(r.identifier || "").trim();
            return `<tr data-id="${r.id}">
              <td>${r.ano || ""}</td>
              <td>${escapeHtml(r.titulo || "")}</td>
              <td class="mono" style="font-size:var(--t-s);">
                <button type="button" data-open-doi="${escapeHtml(cleanDoi)}" style="background:none;border:0;padding:0;font:inherit;color:var(--link);cursor:pointer;text-align:left;text-decoration:underline;text-underline-offset:2px;" title="Abrir DOI no navegador">${escapeHtml(cleanDoi)}</button>
              </td>
              <td class="tl-st ${l?.s || ""}" data-status-id="${r.id}">${renderRowStatus(r)}</td>
            </tr>`;
          }).join("")}
          </tbody></table></div>
          <p class="dd-note">Para preencher DOIs ausentes, use antes a ferramenta <b>Extrair DOIs</b>.</p>`
        : `<div class="tl-empty">Todas as produções com DOI já têm comprovante.</div>`
    );

    this.el.querySelector(".tl-table")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-open-doi]");
      if (btn) api.openDoi(btn.dataset.openDoi).catch((err) => showToast(`Erro ao abrir DOI: ${err}`, "error"));
    });

    this.el.querySelectorAll("[data-conc]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (st.running) return;
        st.concurrency = Number(btn.dataset.conc) || 8;
        this.toolPdfs();
      })
    );

    this.el.querySelector("[data-refresh-list]")?.addEventListener("click", () => {
      st.data = null;
      st.snapshot = null;
      st.log = {};
      st.finished = false;
      st.i = 0;
      this.toolPdfs();
    });

    this.el.querySelector("[data-stop]")?.addEventListener("click", () => (st.stop = true));

    this.el.querySelector("[data-run]")?.addEventListener("click", async () => {
      const stPdfs = this.getState("pdfs");
      stPdfs.running = true;
      stPdfs.finished = false;
      stPdfs.stop = false;
      stPdfs.i = 0;
      stPdfs.log = {};
      this.syncBackgroundBadge();
      this.toolPdfs();

      const updateInline = (id, stateObj) => {
        if (this.active !== "pdfs") return;
        const cell = this.el.querySelector(`[data-status-id="${id}"]`);
        if (cell) {
          cell.className = `tl-st ${stateObj.s || ""}`;
          cell.textContent = stateObj.m;
        }
        const okCount = cands.filter((x) => stPdfs.log[x.id]?.s === "ok").length;
        const skipCount = cands.filter((x) => stPdfs.log[x.id]?.s === "skip" || stPdfs.log[x.id]?.s === "err").length;
        const kpiDone = this.el.querySelector("[data-kpi-done]");
        const kpiSkip = this.el.querySelector("[data-kpi-skip]");
        const pLabel = this.el.querySelector("[data-progress-label]");
        const pBar = this.el.querySelector("[data-progress-bar]");
        if (kpiDone) kpiDone.textContent = String(okCount);
        if (kpiSkip) kpiSkip.textContent = String(skipCount);
        if (pLabel) pLabel.textContent = `Processando ${stPdfs.i} de ${cands.length}… (${okCount} PDFs encontrados)`;
        if (pBar) pBar.style.width = `${cands.length ? Math.round((stPdfs.i / cands.length) * 100) : 0}%`;
      };

      const CONCURRENCY = stPdfs.concurrency || 8;
      let cursor = 0;
      const worker = async () => {
        while (cursor < cands.length && !stPdfs.stop) {
          const r = cands[cursor++];
          stPdfs.log[r.id] = { s: "run", m: "buscando PDF…" };
          updateInline(r.id, stPdfs.log[r.id]);
          try {
            const doi = String(r.identifier || "").trim();
            const res = await api.resolveDoi(doi, true);
            if (res.pdf_path) {
              await api.updateRecord("producoes", r.id, { identifier: doi }, res.pdf_path);
              stPdfs.log[r.id] = { s: "ok", m: `Salvo em Produções (${res.pdf_versao || "PDF"})` };
            } else {
              const reason = res.oa_status === "closed"
                ? "Acesso fechado pela editora"
                : (res.falhas?.[0] ? String(res.falhas[0]).slice(0, 55) : "PDF não disponível");
              stPdfs.log[r.id] = { s: "skip", m: reason };
            }
          } catch (e) {
            stPdfs.log[r.id] = { s: "err", m: String(e).slice(0, 60) };
          }
          stPdfs.i++;
          updateInline(r.id, stPdfs.log[r.id]);
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, cands.length) }, () => worker()));

      const foundTotal = cands.filter((x) => stPdfs.log[x.id]?.s === "ok").length;
      stPdfs.running = false;
      stPdfs.finished = true;
      stPdfs.data = null;
      this.syncBackgroundBadge();
      this.onChanged && this.onChanged();
      showToast(
        `${foundTotal} ${foundTotal === 1 ? "PDF salvo" : "PDFs salvos"} em Produções.`,
        foundTotal > 0 ? "success" : "info",
        5000
      );
      if (this.active === "pdfs") this.toolPdfs();
      else if (this.active === null && document.body.dataset.view === "ferramentas") this.render();
    });
  }


  // ===== 7. extrair DOI dos artigos =====
  async toolDois() {
    const st = this.state;
    if (!st.data) {
      this.shell("Extrair DOIs", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      st.data = await api.getAllRecords();
    }
    const isDoi = (s) => /^10\.\d{4,9}\//.test(String(s || "").trim());
    const hasPdf = (r) => Boolean(r.path && r.path.trim().toLowerCase().endsWith(".pdf"));
    const cands = (st.data.producoes || []).filter((r) => !isDoi(r.identifier)).sort((a, b) => (b.ano || 0) - (a.ano || 0));
    st.found ||= {}; // id -> { doi, fonte } ou { m, s } quando não achou
    st.sel ||= new Set();
    st.online ??= true;
    st.concurrency ??= 8;
    const run = Boolean(st.running);
    const comPdf = cands.filter(hasPdf).length;
    const nAchados = () => cands.filter((r) => st.found[r.id]?.doi).length;

    // mesma marcação usada no desenho inicial e nas atualizações de uma linha só
    const chkHtml = (r) => (st.found[r.id]?.doi ? `<input type="checkbox" data-id="${r.id}" ${st.sel.has(r.id) ? "checked" : ""}/>` : "");
    const cellHtml = (r) => {
      const f = st.found[r.id];
      if (f?.doi)
        return `<span class="mono">${escapeHtml(f.doi)}</span>
          <button type="button" class="ibtn" data-open="${escapeHtml(f.doi)}" title="Abrir em doi.org para conferir" aria-label="Abrir em doi.org">${icone("external", 16)}</button>
          <small class="tl-src">${f.fonte === "pdf" ? "do PDF" : "Crossref, confira"}</small>`;
      if (f) return escapeHtml(f.m || "");
      return hasPdf(r) ? "" : "sem PDF anexado";
    };
    const contador = () => {
      const ach = nAchados();
      return `<b>${cands.length}</b> ${cands.length === 1 ? "produção sem DOI" : "produções sem DOI"}, ${comPdf} com PDF${ach ? `, <b>${ach}</b> ${ach === 1 ? "encontrado" : "encontrados"}` : ""}`;
    };

    this.shell(
      "Extrair DOIs",
      "Lê o DOI do PDF anexado ou busca pelo título na Crossref.",
      cands.length
        ? `<div class="tl-bar">
            <span data-count>${contador()}</span>
            <label class="tl-chk"><input type="checkbox" data-online ${st.online ? "checked" : ""} ${run ? "disabled" : ""}/> procurar pelo título na Crossref</label>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span style="font-size:var(--t-s); color:var(--text-secondary);">Simultâneos:</span>
              <div class="seg tl-seg-sm">
                ${[2, 4, 8, 12].map((n) => `<button type="button" class="${st.concurrency === n ? "on" : ""}" data-conc="${n}" ${run ? "disabled" : ""} title="Ler até ${n} PDFs ao mesmo tempo (Crossref usa no máximo ${CROSSREF_MAX})">${n}x</button>`).join("")}
              </div>
            </div>
            ${run
          ? '<button type="button" class="btn btn-secondary btn-sm" data-stop>Parar</button>'
          : `<button type="button" class="btn ${nAchados() ? "btn-secondary" : "btn-primary"} btn-sm" data-run>Procurar DOIs</button>`}
            ${nAchados() && !run ? `<button type="button" class="btn btn-primary btn-sm" data-apply>Gravar DOIs (${st.sel.size})</button>` : ""}
          </div>
          ${run ? `<div class="tl-progress"><i style="width:${Math.round((st.i / Math.max(1, st.n || 1)) * 100)}%"></i></div><p class="dd-note" data-fase>${escapeHtml(st.fase || "")}</p>` : ""}
          <div class="tl-table"><table class="data-table"><thead><tr><th style="width:36px"></th><th style="width:60px">Ano</th><th>Título</th><th style="width:320px">DOI encontrado</th></tr></thead><tbody>
          ${cands
          .map(
            (r) => `<tr><td data-chk="${r.id}">${chkHtml(r)}</td>
                <td>${r.ano || ""}</td>
                <td>${escapeHtml(r.titulo || "")}</td>
                <td class="tl-st ${st.found[r.id]?.s || ""}" data-cell="${r.id}">${cellHtml(r)}</td></tr>`
          )
          .join("")}
          </tbody></table></div>
          <p class="dd-note">O DOI encontrado pelo título na Crossref casa a partir de 85% do texto; confira antes de gravar.</p>`
        : `<div class="tl-empty">Todas as produções já têm DOI cadastrado.</div>`
    );

    // Durante a varredura só mudam a linha da vez e a barra: redesenhar o painel
    // inteiro a cada arquivo fazia a tela piscar e perder a rolagem.
    const pintarLinha = (r) => {
      if (this.active !== "dois") return;
      const cel = this.el.querySelector(`[data-cell="${r.id}"]`);
      if (!cel) return;
      cel.className = `tl-st ${st.found[r.id]?.s || ""}`;
      cel.innerHTML = cellHtml(r);
      const chk = this.el.querySelector(`[data-chk="${r.id}"]`);
      if (chk) chk.innerHTML = chkHtml(r);
    };
    const pintarBarra = () => {
      if (this.active !== "dois") return;
      const fill = this.el.querySelector(".tl-progress i");
      if (fill) fill.style.width = `${Math.round((st.i / Math.max(1, st.n || 1)) * 100)}%`;
      const lbl = this.el.querySelector("[data-count]");
      if (lbl) lbl.innerHTML = contador();
      const fase = this.el.querySelector("[data-fase]");
      if (fase) fase.textContent = `${st.fase || ""}, ${st.i} de ${st.n}`;
    };
    const refresh = () => {
      if (this.active === "dois") this.toolDois();
      else if (this.active === null && document.body.dataset.view === "ferramentas") this.render();
    };

    this.el.querySelector("[data-online]")?.addEventListener("change", (e) => (st.online = e.target.checked));
    this.el.querySelector("[data-stop]")?.addEventListener("click", () => (st.stop = true));
    this.el.querySelectorAll("[data-conc]").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (st.running) return;
        st.concurrency = Number(btn.dataset.conc) || 8;
        this.toolDois();
      })
    );

    // delegação: os botões e caixas das linhas são recriados durante a varredura
    const tabela = this.el.querySelector(".tl-table");
    tabela?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (b) api.openDoi(b.dataset.open).catch(() => { });
    });
    tabela?.addEventListener("change", (e) => {
      const c = e.target.closest("[data-id]");
      if (!c) return;
      c.checked ? st.sel.add(+c.dataset.id) : st.sel.delete(+c.dataset.id);
      const b = this.el.querySelector("[data-apply]");
      if (b) b.textContent = `Gravar DOIs (${st.sel.size})`;
    });

    this.el.querySelector("[data-run]")?.addEventListener("click", async () => {
      const stDois = this.getState("dois");
      stDois.running = true;
      stDois.finished = false;
      stDois.stop = false;
      stDois.i = 0;
      stDois.found = {};
      stDois.sel = new Set();
      const comPdfList = cands.filter(hasPdf);
      stDois.n = comPdfList.length + (stDois.online ? cands.length : 0);
      this.syncBackgroundBadge();
      await refresh(); // mostra a barra de progresso e o botão Parar

      const conc = stDois.concurrency || 8;
      const parar = () => stDois.stop;

      // 1) DOI declarado dentro do PDF — sem rede, vários arquivos ao mesmo tempo
      stDois.fase = `Lendo os PDFs (${Math.min(conc, comPdfList.length || 1)} ao mesmo tempo)`;
      pintarBarra();
      await runPool(comPdfList, conc, async (r) => {
        stDois.found[r.id] = { m: "lendo o PDF…", s: "run" };
        pintarLinha(r);
        try {
          const doi = await api.extractRecordDoi("producoes", r.id);
          if (doi) {
            stDois.found[r.id] = { doi, fonte: "pdf", s: "ok" };
            stDois.sel.add(r.id);
          } else {
            stDois.found[r.id] = { m: "sem DOI no arquivo", s: "skip" };
          }
        } catch (e) {
          stDois.found[r.id] = { m: String(e).slice(0, 60), s: "err" };
        }
        stDois.i++;
        pintarLinha(r);
        pintarBarra();
      }, parar);

      // 2) o que sobrou: busca pelo título na Crossref (limite de simultâneas da Crossref)
      if (stDois.online && !stDois.stop) {
        const resto = cands.filter((x) => !stDois.found[x.id]?.doi && String(x.titulo || "").trim().length >= 15);
        const concCr = Math.min(conc, CROSSREF_MAX);
        stDois.fase = `Procurando pelo título na Crossref (${Math.min(concCr, resto.length || 1)} ao mesmo tempo)`;
        pintarBarra();
        await runPool(resto, concCr, async (r) => {
          stDois.found[r.id] = { m: "procurando na Crossref…", s: "run" };
          pintarLinha(r);
          try {
            const doi = await comRetentativa(() => api.findDoiByTitle(r.titulo));
            if (doi) {
              stDois.found[r.id] = { doi, fonte: "crossref", s: "warn" };
              stDois.sel.add(r.id);
            } else {
              stDois.found[r.id] = { m: "não encontrado", s: "skip" };
            }
          } catch (e) {
            stDois.found[r.id] = { m: String(e).slice(0, 60), s: "err" };
          }
          stDois.i++;
          pintarLinha(r);
          pintarBarra();
        }, parar);
      }
      // itens que ficaram "em andamento" ao parar voltam a aguardar
      for (const r of cands) if (stDois.found[r.id]?.s === "run") delete stDois.found[r.id];
      stDois.fase = "";
      stDois.running = false;
      stDois.finished = true;
      this.syncBackgroundBadge();
      const foundCount = cands.filter((r) => stDois.found[r.id]?.doi).length;
      showToast(`Busca concluída: ${foundCount} ${foundCount === 1 ? "DOI encontrado" : "DOIs encontrados"}.`, foundCount > 0 ? "success" : "info", 4000);
      refresh(); // troca a barra pelo botão "Gravar"
    });

    this.el.querySelector("[data-apply]")?.addEventListener("click", async () => {
      const todo = cands.filter((r) => st.sel.has(r.id) && st.found[r.id]?.doi);
      if (!todo.length) return;
      let ok = 0;
      const erros = [];
      await runPool(todo, st.concurrency || 8, async (r) => {
        try {
          await api.updateRecord("producoes", r.id, { identifier: st.found[r.id].doi });
          ok++;
        } catch (e) {
          erros.push(`#${r.id}: ${e}`);
        }
      });
      showToast(`${ok} ${ok === 1 ? "DOI gravado" : "DOIs gravados"}${erros.length ? `, ${erros.length} ${erros.length === 1 ? "erro" : "erros"}` : ""}.`, erros.length ? "error" : "success", 4000);
      st.data = null;
      st.found = {};
      st.sel = new Set();
      this.onChanged && this.onChanged();
      refresh();
    });
  }

  // ===== COFRE PORTÁTIL DE COMPROVANTES (BACKUP & RESTAURAÇÃO) =====
  async toolBackup() {
    const st = this.state;
    st.include ??= true;
    if (!st.est) {
      this.shell("Backup e restauração", "", `<div class="loading-state" style="display:flex"><div class="spinner"></div></div>`);
      try {
        st.est = await api.backupEstimate();
      } catch (e) {
        st.est = { files: 0, bytes: 0, db_bytes: 0, folders: [] };
        showToast(`Não foi possível calcular o tamanho: ${e}`, "error");
      }
      if (this.active !== "backup") return;
    }
    const mb = (b) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(2).replace(".", ",")} GB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`);
    const e = st.est;
    const ins = st.ins;
    const catName = (t) => CATEGORY_SCHEMAS[t]?.group || (t === "custom_records" ? "Categorias personalizadas" : t);
    const busy = st.running;
    const prog = st.prog
      ? `<div class="bk-prog"><div class="tl-progress"><i style="width:${Math.round((st.prog.done / Math.max(1, st.prog.total)) * 100)}%"></i></div>
         <small>${st.prog.done}/${st.prog.total}, ${escapeHtml(String(st.prog.name || "").split("/").pop())}</small></div>`
      : busy ? `<div class="bk-prog"><div class="tl-progress"><i class="indet"></i></div><small>${escapeHtml(st.step || "Trabalhando…")}</small></div>` : "";

    let restoreBody;
    if (!ins) {
      restoreBody = `<p class="bk-p">Escolha um arquivo <b>.lattespack</b>, <b>.zip</b> ou <b>lattes.db</b>. Antes de substituir, o app guarda uma cópia de segurança do banco atual.</p>
        <button type="button" class="btn btn-secondary" data-bk="pick" ${busy ? "disabled" : ""}>Escolher arquivo</button>`;
    } else {
      const m = ins.manifest;
      const hasFiles = ins.kind === "zip" && ins.files > 0;
      const shaHtml = ins.sha256
        ? `<div class="bk-sha"><span><b>SHA-256:</b></span> <code>${escapeHtml(ins.sha256)}</code></div>`
        : "";

      restoreBody = `<div class="bk-file"><span class="bk-ic">${icone(ins.kind === "zip" ? "folder" : "save", 20)}</span><div>
          <b>${escapeHtml(ins.path.split(/[\\/]/).pop())}</b>
          <small>${mb(ins.bytes)}${m ? `, criado em ${escapeHtml(m.created)}, v${escapeHtml(m.version)}` : ins.kind === "db" ? ", banco avulso (só registros)" : ""}</small></div>
          <button type="button" class="btn-icon-subtle" data-bk="pick" ${busy ? "disabled" : ""}>Trocar</button></div>
        ${shaHtml}
        <div class="bk-counts"><b>${ins.records}</b> ${ins.records === 1 ? "registro" : "registros"}${hasFiles ? `, <b>${ins.files}</b> ${ins.files === 1 ? "comprovante" : "comprovantes"}` : ""}
          <span>${ins.counts.filter((c) => c[1]).map(([t, n]) => `${escapeHtml(catName(t))} ${n}`).join(", ")}</span></div>
        <div style="margin: 12px 0;">
          <button type="button" class="btn btn-secondary btn-sm" data-bk="verify" ${busy ? "disabled" : ""}>Testar integridade</button>
        </div>
        <label class="bk-opt"><input type="checkbox" data-bko="restoreDb" ${st.restoreDb ? "checked" : ""}/><span><b>Restaurar registros</b><small>Substitui todos os registros atuais pelos do backup.</small></span></label>
        ${hasFiles ? `<label class="bk-opt"><input type="checkbox" data-bko="restoreFiles" ${st.restoreFiles ? "checked" : ""}/><span><b>Restaurar comprovantes</b><small>Copia os arquivos para a pasta de dados.</small></span></label>
        <label class="bk-opt sub ${st.restoreFiles ? "" : "off"}"><input type="checkbox" data-bko="overwrite" ${st.overwrite ? "checked" : ""} ${st.restoreFiles ? "" : "disabled"}/><span><b>Substituir arquivos existentes</b><small>Desmarcado: mantém os arquivos atuais e traz só os que faltam.</small></span></label>` : ""}
        <button type="button" class="btn btn-danger" data-bk="restore" ${busy || !(st.restoreDb || (hasFiles && st.restoreFiles)) ? "disabled" : ""}>Restaurar backup</button>`;
    }

    this.shell(
      "Backup e restauração",
      "",
      `<div class="bk-grid">
        <section class="bk-card">
          <div class="bk-h"><div><h3>Exportar backup</h3><small>Arquivo .lattespack ou .zip</small></div></div>
          <label class="bk-opt"><input type="radio" name="bk-inc" value="0" ${!st.include ? "checked" : ""}/><span><b>Só os registros</b><small>Banco SQLite, ${mb(e.db_bytes)}</small></span></label>
          <label class="bk-opt"><input type="radio" name="bk-inc" value="1" ${st.include ? "checked" : ""}/><span><b>Registros, fotos e comprovantes</b><small>${e.files} ${e.files === 1 ? "arquivo" : "arquivos"}, ${mb(e.bytes + e.db_bytes)}</small></span></label>
          <button type="button" class="btn btn-primary" data-bk="create" ${busy ? "disabled" : ""}>Exportar backup</button>
          <button type="button" class="btn-icon-subtle" data-bk="quick" ${busy ? "disabled" : ""} title="Cópia datada do lattes.db na pasta backups">Cópia rápida do banco</button>
        </section>
        <section class="bk-card">
          <div class="bk-h"><div><h3>Restaurar backup</h3><small>Recupera registros e comprovantes</small></div></div>
          ${restoreBody}
        </section>
      </div>
      ${prog}
      ${st.result ? `<div class="bk-result ${st.result.ok ? "ok" : "err"}">${st.result.html}</div>` : ""}
      ${e.folders.length ? `<p class="dd-note">Guarde uma cópia fora do computador. Pastas incluídas: ${e.folders.map((f) => `<code>${escapeHtml(f)}</code>`).join(" ")}</p>` : `<p class="dd-note">Guarde uma cópia fora do computador.</p>`}`
    );

    const o = this.el;
    o.querySelectorAll('input[name="bk-inc"]').forEach((r) => r.addEventListener("change", () => { st.include = r.value === "1"; this.toolBackup(); }));
    o.querySelectorAll("[data-bko]").forEach((c) => c.addEventListener("change", () => { st[c.dataset.bko] = c.checked; this.toolBackup(); }));
    const on = (k, fn) => o.querySelector(`[data-bk="${k}"]`)?.addEventListener("click", fn);

    on("quick", async () => {
      try {
        const b = await api.backupDatabase();
        st.result = { ok: true, html: `Cópia do banco criada (${mb(b.bytes)}), ${b.total} ${b.total === 1 ? "cópia" : "cópias"} na pasta backups.` };
        api.revealInExplorer(b.path).catch(() => { });
      } catch (err) {
        st.result = { ok: false, html: `Falha: ${escapeHtml(String(err))}` };
      }
      this.toolBackup();
    });

    on("create", async () => {
      let path;
      try {
        path = await api.pickBackupTarget(st.include);
      } catch (err) {
        return showToast(String(err), "error");
      }
      if (!path) return;
      st.running = true;
      st.step = "Compactando backup…";
      st.prog = null;
      st.result = null;
      this.toolBackup();
      const stop = await api.onBackupProgress((p) => {
        st.prog = p;
        if (this.active === "backup") this.toolBackup();
      });
      try {
        const r = await api.createBackup(path, st.include);
        st.result = {
          ok: true,
          html: `<b>Backup exportado</b> (${mb(r.bytes)}${r.files ? `, ${r.files} ${r.files === 1 ? "comprovante" : "comprovantes"}` : ", só registros"})<br><code>${escapeHtml(r.path)}</code> <button type="button" class="btn-icon-subtle" data-bk="show">Mostrar na pasta</button>`,
          path: r.path,
        };
        showToast("Backup exportado.", "success", 3500);
      } catch (err) {
        st.result = { ok: false, html: `Falha na exportação: ${escapeHtml(String(err))}` };
      } finally {
        stop && stop();
        st.running = false;
        st.prog = null;
      }
      if (this.active === "backup") this.toolBackup();
    });
    on("show", () => st.result?.path && api.revealInExplorer(st.result.path).catch(() => { }));

    on("pick", async () => {
      let path;
      try {
        path = await api.pickBackupFile();
      } catch (err) {
        return showToast(String(err), "error");
      }
      if (!path) return;
      st.running = true;
      st.step = "Lendo arquivo e calculando SHA-256…";
      st.result = null;
      this.toolBackup();
      try {
        st.ins = await api.inspectBackup(path);
        st.restoreDb = st.ins.has_db;
        st.restoreFiles = st.ins.kind === "zip" && st.ins.files > 0;
        st.overwrite = false;
      } catch (err) {
        st.ins = null;
        st.result = { ok: false, html: `Não foi possível ler o arquivo: ${escapeHtml(String(err))}` };
      } finally {
        st.running = false;
      }
      if (this.active === "backup") this.toolBackup();
    });

    on("verify", async () => {
      if (!ins?.path) return;
      st.running = true;
      st.step = "Testando integridade (CRC32 e SQLite)…";
      st.result = null;
      this.toolBackup();
      try {
        const rep = await api.verifyBackupIntegrity(ins.path);
        st.result = {
          ok: rep.is_valid,
          html: `<b>${rep.is_valid ? "Backup íntegro" : "Inconsistências encontradas"}</b>: ${escapeHtml(rep.message)}<br>
                 <small>Arquivos testados: ${rep.total_files_tested}, registros no banco: ${rep.db_records}${rep.crc_errors.length ? `<br>Erros de CRC: ${rep.crc_errors.join(", ")}` : ""}</small>`,
        };
        showToast(rep.is_valid ? "Backup íntegro." : "Problemas encontrados no backup.", rep.is_valid ? "success" : "warning", 3500);
      } catch (err) {
        st.result = { ok: false, html: `Falha na verificação: ${escapeHtml(String(err))}` };
      } finally {
        st.running = false;
      }
      if (this.active === "backup") this.toolBackup();
    });

    on("restore", async () => {
      const ins = st.ins;
      const what = [st.restoreDb && `substituir todos os registros atuais pelos ${ins.records} ${ins.records === 1 ? "registro" : "registros"} do backup`, st.restoreFiles && ins.files && `copiar ${ins.files} ${ins.files === 1 ? "comprovante" : "comprovantes"}${st.overwrite ? " (substituindo os existentes)" : ""}`].filter(Boolean);
      if (!window.confirm(`Restaurar o backup vai:\n\n- ${what.join("\n- ")}\n\nUma cópia de segurança do banco atual será guardada na pasta backups. Continuar?`)) return;
      st.running = true;
      st.step = "Restaurando…";
      st.prog = null;
      st.result = null;
      this.toolBackup();
      const stop = await api.onBackupProgress((p) => {
        st.prog = p;
        if (this.active === "backup") this.toolBackup();
      });
      try {
        const r = await api.restoreBackup(ins.path, Boolean(st.restoreDb), Boolean(st.restoreFiles && ins.files), Boolean(st.overwrite));
        const parts = [r.db_restored && "registros restaurados", (r.files_written || r.files_skipped) && `${r.files_written} ${r.files_written === 1 ? "arquivo copiado" : "arquivos copiados"}${r.files_skipped ? `, ${r.files_skipped} já existiam` : ""}`].filter(Boolean);
        st.result = {
          ok: !r.errors.length,
          html: `<b>Backup restaurado</b>${parts.length ? `: ${parts.join(", ")}` : ""}${r.safety_copy ? `<br><small>Cópia do banco anterior: <code>${escapeHtml(r.safety_copy)}</code></small>` : ""}${r.errors.length ? `<details><summary>${r.errors.length} ${r.errors.length === 1 ? "aviso" : "avisos"}</summary><ul>${r.errors.slice(0, 50).map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul></details>` : ""}
            ${r.db_restored ? `<br><button type="button" class="btn btn-primary btn-sm" data-bk="reload">Recarregar o app</button>` : ""}`,
        };
        st.ins = null;
        st.est = null;
        if (r.db_restored) setTimeout(() => location.reload(), 4000);
        this.onChanged && this.onChanged();
      } catch (err) {
        st.result = { ok: false, html: `Falha na restauração: ${escapeHtml(String(err))}` };
      } finally {
        stop && stop();
        st.running = false;
        st.prog = null;
      }
      if (this.active === "backup") this.toolBackup();
    });
    on("reload", () => location.reload());
  }
}
