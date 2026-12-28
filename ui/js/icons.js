// Ícones de linha da interface: um só conjunto, 24x24, cor herdada do texto.

const P = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3-7 8-7s8 3 8 7",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 2.5-6 6.5-6s6.5 2 6.5 6M16 4a3.5 3.5 0 0 1 0 7M18 14.5c2.3.7 3.5 2.6 3.5 5.5",
  cap: "M12 5L2 10l10 5 10-5zM6 12v5c3 2.7 9 2.7 12 0v-5M22 10v5",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  flask: "M9 3h6M10 3v6L4.5 19a1.4 1.4 0 0 0 1.2 2h12.6a1.4 1.4 0 0 0 1.2-2L14 9V3M7.5 15h9",
  doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14",
  bulb: "M9 18h6M10 21h4M8.5 15A6 6 0 1 1 15.5 15c-.6.6-.8 1.2-.8 3H9.300c0-1.800-.2-2.400-.8-3z",
  rocket: "M9 15l-4 4M7 11l3-5c2-2.500 5.500-3 10-3 0 4.500-.5 8-3 10l-5 3zM7 11l6 6M7 11l-3 .5M13 17l-.5 3",
  megaphone: "M4 10v4h4l9 5V5l-9 5zM20 10v4M7 14l1.500 6",
  calendar: "M4 6h16v15H4zM4 10.500h16M8 3v4M16 3v4",
  scale: "M12 4v16M8 20h8M5 7h14M5 7l-3 7c1.800 1.500 4.200 1.500 6 0zM19 7l-3 7c1.800 1.500 4.200 1.500 6 0z",
  building: "M4 21h16M6 21V9l6-5 6 5v12M10 21v-5h4v5M10 11h4",
  folder: "M3 6h6l2 2.500h10V19H3z",
  chart: "M4 4v16h16M8.500 16v-5M13 16V7M17.500 16v-3",
  tools: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  gear: "M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.500v.1",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500l-2 5-5 2 2-5z",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2",
  download: "M12 4v11M7 11l5 5 5-5M4 20h16",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5",
  moon: "M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z",
  sidebar: "M4 5h16v14H4zM9.500 5v14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.200 16.200L21 21",
  eye: "M2 12c2.500-4.500 6-6.500 10-6.500s7.500 2 10 6.500c-2.500 4.500-6 6.500-10 6.500S4.500 16.500 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  link: "M10 14a4 4 0 0 0 5.700 0l3.600-3.600a4 4 0 0 0-5.700-5.700L12.300 6M14 10a4 4 0 0 0-5.700 0l-3.600 3.600a4 4 0 0 0 5.700 5.700l1.300-1.300",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  edit: "M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  clip: "M20 11.500l-8.300 8.300a5 5 0 0 1-7-7l8.800-8.800a3.300 3.300 0 0 1 4.700 4.700l-8.700 8.700a1.700 1.700 0 0 1-2.400-2.400l7.900-7.900",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.500l4.500 4.500L19 7",
  plus: "M12 5v14M5 12h14",
  more: "M5.500 12h.1M12 12h.1M18.500 12h.1",
  down: "M7 10l5 5 5-5",
  right: "M10 7l5 5-5 5",
  left: "M14 7l-5 5 5 5",
  refresh: "M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  save: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  alert: "M12 4L2.500 20h19zM12 10v4.500M12 17.200v.1",
  tag: "M4 4h8l8.500 8.500-8 8L4 12zM8 8h.1",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 5 4 5M16 6h4c0 3-1.500 5-4 5M12 14v4M8 20h8",
  leaf: "M5 19C5 9 10 5 20 4c0 11-4 16-12 15M5 21c1-5 4-8 9-10",
  heart: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20z",
  monitor: "M3 5h18v11H3zM9 20h6M12 16v4",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  mic: "M9 4.500h6v9H9zM5.500 12a6.500 6.500 0 0 0 13 0M12 18.500V21",
  image: "M4 5h16v14H4zM8.500 11a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM4 17l5-4 3 2.500 4-4.500 4 4",
};

// Ícones guardados como emoji por versões anteriores (e nos esquemas das categorias).
const DE_EMOJI = {
  "👤": "user", "🎓": "cap", "💼": "briefcase", "🏛": "building", "📚": "book", "📖": "book", "🔬": "flask", "🧪": "flask",
  "📄": "doc", "📑": "doc", "📋": "doc", "💡": "bulb", "🚀": "rocket", "📢": "megaphone", "📣": "megaphone", "🎙": "calendar",
  "🎤": "mic", "👥": "users", "⚖": "scale", "🗂": "folder", "📁": "folder", "📊": "chart", "📈": "chart", "🏆": "trophy",
  "🌱": "leaf", "🌿": "leaf", "🌐": "globe", "🌍": "globe", "💻": "monitor", "🖥": "monitor", "⚙": "gear", "🔧": "tools",
  "🩺": "heart", "🏥": "building", "🏢": "building", "🏫": "building", "🖊": "edit", "✏": "edit", "📎": "clip", "📌": "tag", "🔖": "tag",
};

/** Ícones oferecidos para as categorias do usuário. */
export const ICONES_CATEGORIA = [
  "folder", "doc", "book", "cap", "briefcase", "building", "flask", "bulb", "rocket", "trophy", "chart", "calendar",
  "mic", "megaphone", "user", "users", "scale", "globe", "leaf", "heart", "monitor", "tools", "tag", "image",
];

/** SVG de um ícone pelo nome. */
export function icone(nome, tamanho = 20) {
  return `<svg class="ico${nome === "more" ? " ico-more" : ""}" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[nome] || P.doc}"/></svg>`;
}

/** Nome do ícone de uma categoria. Aceita os emojis guardados por versões anteriores. */
export function nomeIcone(valor) {
  const v = String(valor || "").trim();
  if (P[v]) return v;
  return DE_EMOJI[v.replace(/\uFE0F/g, "")] || "folder";
}

export const iconeCategoria = (valor, tamanho) => icone(nomeIcone(valor), tamanho);

/** Preenche os `<span data-ico="nome">` de um trecho fixo de HTML. */
export function preencherIcones(raiz = document) {
  raiz.querySelectorAll("[data-ico]").forEach((el) => {
    if (!el.firstElementChild) el.innerHTML = icone(el.dataset.ico, Number(el.dataset.tam) || 20);
  });
}
