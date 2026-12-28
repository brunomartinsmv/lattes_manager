// Cores e formas usadas pelos gráficos e pelas telas de registros.

// As seis primeiras de SERIES foram conferidas em claro e escuro, também para daltonismo.
export const PALETTE = {
  dadosgerais: "#8595ae",
  formacao: "#2f74e8",
  atuacao: "#0f9b8e",
  projetos: "#d9731a",
  producoes: "#8b5cf6",
  eventos: "#d6467f",
  orientacoes: "#5b8c1f",
  bancas: "#0284c7",
  patentes: "#b45309",
  inovacao: "#b8860b",
  educacao_popularizacao: "#0891b2",
  encargos: "#a16207",
  disciplinas: "#be185d",
};
export const SERIES = ["#2f74e8", "#0f9b8e", "#d9731a", "#8b5cf6", "#d6467f", "#5b8c1f", "#8595ae"];
export const QUALIS_ORDER = ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4", "B5", "C", "SQ"];
export const QUALIS_COLOR = ["#059669", "#0d9488", "#16a34a", "#65a30d", "#2563eb", "#4f46e5", "#7c3aed", "#9333ea", "#a21caf", "#d97706", "#94a3b8"];

export function arc(cx, cy, R, r, a0, a1) {
  if (a1 - a0 >= Math.PI * 2 - 0.02) a1 = a0 + Math.PI * 2 - 0.02;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
  return `M${p(R, a0)} A${R},${R} 0 ${large} 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 ${large} 0 ${p(r, a0)} Z`;
}
