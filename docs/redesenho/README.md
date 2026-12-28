# Redesenho da interface

Situação em 2026-12-26: feito no branch `redesign`. Todas as funções, as cinco abas da Home e a identidade visual (menu lateral, cartões) continuam.

## Decisões

- "Com PDF" conta só registros com arquivo. Registro com link ou DOI aparece separado, como "só com link".
- Endereço, idiomas, identificação, texto inicial, linhas de pesquisa e áreas de atuação não pedem comprovante. A regra existe em dois lugares e precisa mudar nos dois: `pede_comprovante` (`src/pendencias.rs`) e `pedeComprovante` (`ui/js/utils.js`).
- Categorias sem registro ficam recolhidas em "Categorias vazias" no menu.
- O menu lateral segue o tema. Recolhido, abre por cima da tela com o mouse; o botão no topo dele fixa ou recolhe. Tour e Sobre ficam em Configurações.
- Pendências mostra um registro por vez e aceita arrastar o PDF.
- As ferramentas só são baixadas quando alguém abre a tela.
- Anexar um arquivo não troca mais o DOI pelo nome do arquivo.
- "Padronizar textos" não mexe em Dados gerais nem baixa as maiúsculas de nomes de instituições em Formação e Atuação.

## Onde fica cada coisa

- `ui/css/variables.css`: cores, tamanhos de fonte (`--t-s`, `--t-m`, `--t-l`, `--t-xl`) e temas.
- `ui/css/base.css`: botões, campos, menu, barra inferior do celular, tabela.
- `ui/css/telas.css`: uma seção por tela.
- `ui/js/paleta.js`: cores dos gráficos.
- `ui/js/components/charts.js`: gráficos dos Indicadores.

## Regras para telas novas

- Um botão primário por tela.
- Cor só quando significa algo. Nada de degradê, borda colorida à esquerda, numeração decorativa ou caixa alta.
- Em 390 px nada rola para o lado, exceto abas e filtros.
- Tabela de ferramenta com caixa de seleção vira lista no celular (`telas.css`, `.tl-table`).

A interface fala com o backend só por `ui/js/api.js`.
