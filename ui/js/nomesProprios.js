// Nomes próprios que voltam a ter maiúscula quando um título em CAIXA ALTA vira frase.
// Ficam de fora os que também são palavra comum (Acre, Natal, Salvador, Vitória, Fortaleza, Palmas).
const NOMES = `
Mato Grosso do Sul|Mato Grosso|Rio Grande do Sul|Rio Grande do Norte|Rio de Janeiro|São Paulo|Santa Catarina
Minas Gerais|Espírito Santo|Distrito Federal|Goiás|Bahia|Sergipe|Alagoas|Pernambuco|Paraíba|Ceará|Piauí|Maranhão
Pará|Amapá|Amazonas|Roraima|Rondônia|Tocantins|Paraná
Cuiabá|Várzea Grande|Rondonópolis|Sinop|Cáceres|Barra do Garças|Chapada dos Guimarães|Campo Grande|Goiânia|Brasília
Belo Horizonte|Curitiba|Florianópolis|Porto Alegre|Porto Velho|Rio Branco|Boa Vista|Manaus|Macapá|São Luís
Teresina|João Pessoa|Recife|Maceió|Aracaju|Campinas|Ouro Preto
Brasil|Brazil|Argentina|Bolívia|Paraguai|Uruguai|Chile|Peru|Colômbia|Portugal|Espanha|França|Alemanha|Itália
Estados Unidos|United States|China|Japão|Índia|Moçambique|Angola|Europa|Europe|África|Africa|Ásia|Asia
América do Sul|América Latina|South America|Latin America|North America
Amazônia Legal|Amazônia|Pantanal|Mata Atlântica|Amazon|Atlantic Forest|Atlântico|Pacífico
Brazilian|Amazonian|American|European|African|Asian
Tesla|Navier|Stokes|Reynolds|Nusselt|Prandtl|Rayleigh|Bernoulli|Euler|Lagrange|Fourier|Laplace|Newton|Darcy
Penman|Monteith|Priestley|Hargreaves|Samani|Thornthwaite|Bowen|Köppen|Gauss|Poisson|Weibull|Monte Carlo|Bayes
Markov|Kalman|Pearson|Spearman|Einstein|Boltzmann|Maxwell|Schrödinger|Landsat|Sentinel|Python
`
  .trim()
  .split(/[|\n]/);

const POR_MINUSCULA = new Map(NOMES.map((n) => [n.toLocaleLowerCase("pt-BR"), n]));
// os mais longos primeiro: "Mato Grosso do Sul" antes de "Mato Grosso"
const RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${[...POR_MINUSCULA.keys()].sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}\\p{N}])`,
  "giu"
);

export const comNomesProprios = (s) => String(s || "").replace(RE, (m) => POR_MINUSCULA.get(m.toLocaleLowerCase("pt-BR")) || m);
