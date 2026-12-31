# Changelog

Todas as mudanças relevantes deste projeto ficam neste arquivo.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/). As versões até a 1.5.0 são do projeto original, [NEPEM-UFSC/lattes_manager](https://github.com/NEPEM-UFSC/lattes_manager). O que vem depois é desta cópia pessoal.

## [Não publicado]

### Corrigido

- A fila de pendências mostra função, período, curso ou veículo. Antes, vínculos diferentes na mesma instituição apareciam iguais.

## [2.0.0] - 2026-12-28

### Adicionado

- Modo servidor: o app roda em uma máquina e abre no navegador das outras pela rede privada do Tailscale, só para o dono.
- Cópia para a nuvem com o `rclone`, e pasta de entrada para arquivos enviados por ela. Vem desligada; os destinos ficam em `nuvem.env`.
- Pendências em fila: um registro por vez, com arrastar e soltar do PDF.
- Barra inferior e telas próprias para celular.
- Endereço próprio para cada tela. Voltar e recarregar mantêm o lugar.
- Novidades de cada versão em Configurações › Sobre.

### Modificado

- Interface redesenhada: tela inicial em abas, um conjunto único de ícones e menos enfeite.
- Espaçamentos, cantos, pesos de letra e ícones seguem uma escala só. Nenhum texto fica abaixo de 12 px.
- No tablet, Configurações e as ferramentas cabem na tela. A tabela de Produções ainda pede rolagem lateral em algumas larguras. No celular, tabelas com seleção viram lista.
- No tema escuro, links, menus suspensos e a opção selecionada ficaram mais visíveis.
- O menu lateral segue o tema claro ou escuro. Recolhido, abre ao passar o mouse, sem empurrar o conteúdo.
- Configurações fica no rodapé do menu, com ícone de engrenagem. Tour e Sobre ficam dentro dela.
- "Com PDF" conta só registros com arquivo. Os que têm apenas link ou DOI aparecem separados.
- Endereço, idiomas, identificação, texto inicial, linhas de pesquisa e áreas de atuação não pedem comprovante.
- Categorias vazias ficam recolhidas no menu.
- Designs do PDF de comprovantes sem degradê, emoji, pílulas nem "Dossiê Consolidado". O sumário tem colunas separadas para quantidade e página.
- Prévia do design em tela inteira opaca, com setas fixas e as três páginas visíveis.
- Miniaturas dos designs e montagem do PDF mais rápidas.
- Em "Gerar comprovantes", o botão "Gerar PDF" fica fora da rolagem e os dados sensíveis aparecem ocultos.
- Carregamento mais leve: arquivos comprimidos e em cache, e telas baixadas só quando abertas.
- O servidor recusa registro vazio e ano fora de 1900 a 2100.

### Removido

- Cadastro obrigatório de usuário, envio de dados de uso e aba Usuários.
- Atualização automática.
- "Encargos" e "Disciplinas" em Configurações. As duas já faziam parte de Atuação.

### Corrigido

- A tela Ferramentas não passa mais da borda direita em janelas de 1280 px.
- O servidor recusa registro que só traz campos que a categoria não tem. Antes gravava um registro vazio.
- Padronizar textos mantém a maiúscula de estados, cidades, países e nomes como Tesla e Penman, e não mexe mais no trecho que já estava certo.
- Exportar referências usa todos os autores de cada produção, na ordem da publicação. Antes saía só o dono do currículo, com o nome repetido.
- CPF, RG, nascimento e telefone só entram na lista de "Dados gerais" do PDF se estiverem marcados para a capa.
- Endereço, idiomas e outros itens declarados não aparecem mais como "sem comprovante" no PDF.
- A prévia mostra a quantidade real de itens e numera as páginas sem saltos.
- O resumo do PDF gerado conta os arquivos incorporados, inclusive quando um registro tem mais de um.
- Anexar um arquivo não troca mais o DOI pelo nome do arquivo.
- Editar uma Atuação não apaga mais o título guardado.
- "Padronizar textos" não mexe em Dados gerais nem nas maiúsculas de nomes de instituições.
- Buscar `%` ou `_` procura o próprio caractere, em vez de trazer tudo.
- Excluir ou editar um registro que não existe mostra erro, em vez de fingir que deu certo.
- Categoria inválida mostra uma mensagem clara.
- Endereço de arquivo inexistente responde 404, e endereço de tela desconhecido volta para o início.

## [1.5.0] - 2026-12-14

### Adicionado

**Lattes**

- Exportar para o Lattes (XML): gera o arquivo para o Importar do Currículo Lattes com o que falta lá, com o que mudou desde uma data ou com tudo. Formação, atuação, projetos, prêmios e patentes ficam de fora, porque o Importar não os aceita.
- Checagem Cruzada: botão que exporta para XML os registros que só existem no app.
- Importação do .zip baixado da Plataforma Lattes, sem descompactar.
- Importação de cada vínculo profissional (emprego, bolsa, estágio) como registro de Atuação (issue 23 do projeto original).
- Formatar currículo: transforma o RTF do Lattes em PDF, com seis designs, ou em Word editável.

**Comprovantes**

- Páginas: o comprovante pode levar só as páginas escolhidas do PDF, sem alterar o original (issue 25 do projeto original).
- Opção de manter o nome original do arquivo ao anexar (issue 26 do projeto original).
- Seis designs para o PDF de comprovantes (Moderno, Clean, Acadêmico, Executivo, Editorial e Ofício), com prévia. O preview também permite trocar o design.
- Leitura de certificados: título, autores, evento, modalidade e ano saem do texto, sem consultar a Crossref.
- Leitura de artigos sem DOI: título, revista, autores, ISSN e volume saem da primeira página.
- Preenchimento do candidato e do título em declarações, atas e formulários de banca.

**Produções**

- Campo Autores, preenchido ao anexar o PDF e editável.
- Extrair autores em lote, com revisão antes de gravar.
- Sugestão do tipo pelo formato do PDF, quando a Crossref não informa.

**Baremas**

- Cadastro de baremas: cria e edita tabelas de pontuação com grupos, tetos, prioridade entre itens, várias categorias por item e prévia ao vivo.
- Filtros por fator de impacto, percentil, CiteScore e SJR, além do Qualis.
- Nota final proporcional entre candidatos.
- Modelos do PPGRGV/UFSC para mestrado e doutorado.
- Código do barema, para conferir se candidato e banca usam a mesma tabela.

**Concursos e bancas**

- Exportar currículo para inscrição, com os registros ligados aos itens do barema.
- Banca avaliadora: importa os pacotes dos candidatos, pontua, permite revisar cada nota com justificativa e gera a classificação, a ata em PDF e a planilha.
- Itens de nota com pesos e notas por avaliador, gráficos comparativos e revisão do currículo de cada candidato.
- Métricas das revistas nos artigos dos candidatos: Qualis, percentil, CiteScore, SJR e fator de impacto.
- Código da inscrição (SHA-256), que acusa pacote alterado.
- Aba Processos, com todos os processos seletivos e suas situações.

**Aplicativo**

- Busca na tela de Ferramentas.
- Dados sensíveis (CPF, RG, telefone, endereço e outros) ocultos na tela por padrão.
- Categoria e instituição no cadastro de usuário, com lista de 4.364 instituições.
- Aba Usuários em Sobre, com totais anônimos, mapa e gráficos.

### Modificado

- Formação: o grau (Graduação, Mestrado, Doutorado) passa a ser a subcategoria, e o nível é preenchido sozinho (issue 27 do projeto original).
- Registro com link ou DOI, mesmo sem arquivo, conta como "com comprovante" em todo o app.
- Classificação de comprovantes: reconhece documentos de defesa em inglês e usa o seu papel (membro, orientador ou aluno) para escolher a categoria.
- O aviso de "registro já cadastrado" ficou mais criterioso e ignora palavras genéricas.
- A busca do DOI pelo título exige que um autor apareça no PDF e que o ano seja próximo.
- Simulador de Pontuação mais simples. A edição do barema foi para uma ferramenta própria.
- A caixa de seleção das tabelas fica fixa ao rolar para os lados.
- O DOI aparece abaixo da revista no currículo do candidato.

### Corrigido

- Graduação e mestrado no mesmo curso não são mais tratados como repetidos na importação do XML. O mesmo vale para cargos iguais em anos diferentes e para participações no mesmo evento (issues 23 e 28 do projeto original).
- Idiomas são importados com o nome, e eventos, com o nome do evento (issue 23 do projeto original).
- Checagem Cruzada: o botão parava em "Importando…" e alguns itens nunca entravam (issue 22 do projeto original).
- O rótulo digitado em um anexo novo era descartado ao salvar.
- Banca de doutorado era sugerida como "Qualificação de doutorado".
- Barema importado na inscrição substituía o anterior.
- "Selecionar Arquivos" falhava ao editar um registro.
- Os PDFs de comprovantes falhavam com "Maximum call stack size exceeded".
- Linux: "Mostrar na pasta" seleciona o arquivo, e abrir arquivos não herda mais as bibliotecas do AppImage (issue 21 do projeto original).

## [1.4.0] - 2026-11-30

### Adicionado

- Cadastro de usuário obrigatório na primeira abertura, com nome, e-mail, país, estado e cidade.
- Envio do cadastro, da versão do app e do sistema ao servidor do projeto a cada abertura. O currículo e os comprovantes não são enviados.
- "Meu cadastro" em Sobre, para corrigir os dados.

### Modificado

- Política de privacidade atualizada.

## [1.3.1] - 2026-11-25

### Adicionado

- Tela com as novidades na primeira abertura depois de atualizar. Funciona sem internet.
- Aviso de que o projeto é independente, sem vínculo com o CNPq ou o Lattes.

### Corrigido

- A janela volta para a frente depois de atualizar. Às vezes ela reabria minimizada.

## [1.3.0] - 2026-11-25

### Adicionado

- Formação: ano de início e de conclusão. A tabela mostra o período.
- Formação: campo Nível, com sugestões conforme a subcategoria. Os registros existentes e a importação do XML são preenchidos sozinhos.

### Modificado

- Formação: o campo do curso e da instituição passa a se chamar "Descrição".
- Tela Sobre reorganizada, com logo maior e links do projeto.

### Corrigido

- Quadro de comprovantes do formulário aparecia claro no tema escuro.
- Atualização manual em computadores ARM oferece o instalador x64 quando não há um próprio.

## [1.2.0] - 2026-11-25

### Adicionado

- Aviso de versão nova ao abrir o app, com as novidades.
- Atualização automática no Windows, no macOS e no Linux (AppImage), com conferência da assinatura digital. No .deb e no .rpm, o app oferece o download do instalador.
- Opções para verificar agora, pular uma versão e desligar a verificação.
- README em inglês.

### Modificado

- Instaladores do Windows preparados para a assinatura de código da SignPath Foundation.
- A publicação recusa uma tag que não bate com a versão do app.
- Política de privacidade cita a verificação de atualizações.

## [1.1.0] - 2026-11-24

### Adicionado

**Ferramentas**

- Painel de pendências: registros sem comprovante, arquivo, DOI, Qualis, ano ou título.
- Qualis oficial da CAPES: lê a planilha da Sucupira e grava os estratos depois de uma prévia.
- Produção com discentes: mostra quais produções têm orientados como coautores e exporta para Excel.
- Pacote do interstício no Simulador de Pontuação: planilha e comprovantes só do que pontua no período.
- Diagnóstico da classificação de comprovantes.

**Cadastro**

- ISSN e autores nas produções.
- Situação e papel nas orientações.
- Aviso de título muito parecido já cadastrado.

**Leitura de comprovantes**

- OCR em qualquer PDF digitalizado, inclusive na segunda página.
- Comprovante com DOI é ligado direto à produção de mesmo DOI.
- Aviso quando o documento não cita o seu nome.

**Distribuição**

- Licença MIT.
- `SHA256SUMS.txt` e atestado de origem do GitHub em cada release.
- Política de assinatura de código e de privacidade.

### Modificado

- O papel descrito no documento (ouvinte, palestra, banca, coorientação) escolhe o tipo do registro.
- O ano sugerido é o da atividade, não o da emissão do certificado.
- Even3, Doity, Sympla, Sigaa e Sigpex servem de pista para a categoria.
- O banco é atualizado sozinho na primeira abertura, com cópia de segurança antes.
- Formatação e lint obrigatórios na integração contínua, com a versão do Rust fixa.

### Corrigido

- Linux e macOS: vincular um arquivo pelo caminho absoluto e usar a Vassoura de Comprovantes voltaram a funcionar.

### Segurança

- Dependências com vulnerabilidades conhecidas atualizadas: `zip`, `quick-xml`, `calamine`, `rusqlite` (com o SQLite embutido), `cookie` e `url`.
- Actions do GitHub fixadas por hash de commit.

## [1.0.0] - 2026-11-19

Primeira versão pública.

### Adicionado

- Foto de perfil, com opção de usá-la na capa do relatório.
- Gerador de comprovantes com subcategorias e ordem definida arrastando.
- QR codes dos links no fim do relatório.
- Extrair DOI dos artigos, pelo PDF anexado ou pelo título na Crossref, com prévia.
- Campo URL em todas as categorias e filtro com ou sem DOI/URL.
- Busca que ignora acentos e maiúsculas.
- Cópia de segurança do banco antes de cada atualização de esquema.

### Modificado

- Importações, conferência de arquivos, exportação e backup não congelam mais a janela.
- Cache dos registros nos indicadores, no relatório e nas ferramentas, e índices por ano e tipo.
- Cores ajustadas para contraste mínimo de 4,5:1 nos temas claros e escuros.
- Testes no Windows, no macOS e no Linux, e auditoria de dependências.

### Corrigido

- Empacotamento no macOS (binário universal).

### Segurança

- Abrir, excluir e renomear arquivos não aceitam caminhos fora da pasta do currículo, exceto para abrir os que o próprio app acabou de gravar.
- Política de segurança de conteúdo (CSP) na janela do app.

[Não publicado]: https://github.com/brunomartinsmv/lattes_manager/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.5.0...v2.0.0
[1.5.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/brunomartinsmv/lattes_manager/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/brunomartinsmv/lattes_manager/releases/tag/v1.0.0
