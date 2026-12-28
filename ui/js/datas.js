// Leitura e formatação de datas.

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES_ABBR = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };

/** Entende 13/11/2026, 2026-11-13, 13.11.26, "13 de novembro de 2026", "Nov 13, 2026", 20261113. */
export function parseDate(s) {
  const t = String(s || "").trim().toLowerCase();
  let m;
  const y2 = (y) => (y < 100 ? (y > 50 ? 1900 + y : 2000 + y) : y);
  if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return [+m[1], +m[2], +m[3]];
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) return [y2(+m[3]), +m[2], +m[1]];
  if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/))) return [+m[1], +m[2], +m[3]];
  if ((m = t.match(/^(\d{1,2})\s*(?:de\s+)?([a-zç]+)\.?\s*(?:de\s+)?(\d{4})/))) {
    const mi = MESES.indexOf(m[2]) + 1 || MES_ABBR[m[2].slice(0, 3)];
    if (mi) return [+m[3], mi, +m[1]];
  }
  if ((m = t.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/))) {
    const mi = MES_ABBR[m[1].slice(0, 3)];
    if (mi) return [+m[3], mi, +m[2]];
  }
  return null;
}

export function fmtDate([y, mo, d], kind) {
  const p = (n) => String(n).padStart(2, "0");
  switch (kind) {
    case "br": return `${p(d)}/${p(mo)}/${y}`;
    case "iso": return `${y}-${p(mo)}-${p(d)}`;
    case "ext": return `${d} de ${MESES[mo - 1]} de ${y}`;
    case "abnt": return `${d} ${MESES[mo - 1].slice(0, 3)}${MESES[mo - 1].length > 4 ? "." : ""} ${y}`;
    case "ano": return String(y);
    default: return "";
  }
}
