# Lattes Manager, com interface redesenhada

Português · [English](README.en.md)

O [Lattes Manager](https://github.com/NEPEM-UFSC/lattes_manager) organiza o Currículo Lattes e os comprovantes de cada item. Os dados ficam em uma pasta sua, em um banco SQLite.

Este é um fork pessoal do app criado pelo Prof. Dr. Tiago Olivoto (LEMGAD/NEPEM/UFSC). Parti da versão 1.5.0 para redesenhar a interface e acrescentar um modo servidor, acessível pelo navegador. Não é a versão oficial. Para instalar no Windows, no macOS ou no Linux, use os [instaladores do projeto original](https://github.com/NEPEM-UFSC/lattes_manager/releases).

![Tela inicial com o total de registros, os itens sem comprovante e os comprovantes por categoria](docs/imagens/inicio.webp)

Todas as imagens usam dados fictícios.

## O que muda em relação ao original

- Redesenhei a interface para computador, tablet e celular, com tema claro e escuro.
- As pendências viraram uma fila. Ela mostra um registro por vez, e você solta o PDF na tela.
- No modo servidor, o app roda em um computador Linux e abre no navegador de outros aparelhos pelo Tailscale.
- Removi o cadastro de usuário, o envio de dados de uso e a atualização automática.
- As referências exportadas trazem todos os autores de cada produção.

A lista completa está no [CHANGELOG](CHANGELOG.md).

## Telas

### Produções

![Lista de produções com ano, tipo, título, periódico, Qualis, citações e comprovante](docs/imagens/producoes.webp)

### Pendências

![Fila de pendências com a área para soltar o PDF do registro atual](docs/imagens/pendencias.webp)

### Indicadores

![Indicadores com registros por ano e por categoria](docs/imagens/indicadores.webp)

### Gerar comprovantes

O app junta os comprovantes escolhidos em um único PDF, com capa e sumário. Você escolhe entre seis designs.

![Janela para gerar o PDF, com as miniaturas dos seis designs](docs/imagens/gerar-comprovantes.webp)

### Tema escuro

![Tela inicial no tema escuro](docs/imagens/inicio-escuro.webp)

### Celular

<img src="docs/imagens/celular.webp" width="560" alt="Tela inicial e lista de produções no celular">

## O que o app faz

- Importa o XML do Currículo Lattes e mostra o que é novo antes de gravar.
- Cadastra produções por DOI ou PDF, buscando metadados na Crossref e no OpenAlex.
- Vincula, renomeia e confere os comprovantes, apontando arquivos ausentes, sem registro ou duplicados.
- Sugere a categoria de documentos novos, com OCR para imagens.
- Simula a pontuação do currículo em baremas de concurso e progressão.
- Exporta para Excel, BibTeX, RIS, ABNT e Vancouver, além de gerar o XML para o Importar do Lattes.
- Faz e restaura backups do banco e dos comprovantes.

## Rodar como servidor

Uso este modo em um computador Ubuntu. Ele precisa de:

- [Rust](https://rustup.rs) estável
- as bibliotecas do WebKitGTK listadas em [ci.yml](.github/workflows/ci.yml)
- `xvfb`, `python3` e systemd
- [Tailscale](https://tailscale.com) conectado

```sh
git clone https://github.com/brunomartinsmv/lattes_manager.git
cd lattes_manager
bash servidor/instalar.sh
```

O script compila o app e cria o serviço `lattes-manager`, que só escuta em `http://127.0.0.1:8792`. Para abrir nos seus outros aparelhos:

```sh
tailscale serve --bg --https=8452 http://127.0.0.1:8792
```

O endereço é `https://<máquina>.<tailnet>.ts.net:8452`. O servidor só aceita o login do Tailscale de quem instalou. Os dados ficam em `~/.local/share/lattes-manager/dados`.

### Cópia para a nuvem (opcional)

Vem desligada. Quando ligada, o `rclone` copia o banco e os comprovantes para as pastas que você escolher, a cada 15 minutos. Configure antes o seu destino com `rclone config` e rode:

```sh
cp servidor/nuvem.env.exemplo ~/.config/lattes-manager/nuvem.env
nano ~/.config/lattes-manager/nuvem.env    # ponha os seus destinos
bash servidor/instalar.sh
```

Para desligar, apague o `nuvem.env` e rode o `instalar.sh` de novo.

## Desenvolver

```sh
cargo test --all-targets        # testes
cargo tauri dev                 # janela do app, com o Tauri CLI 2
```

A interface fica em `ui/` (HTML, CSS e JavaScript, sem bundler) e o backend em `src/` (Rust). As regras visuais estão em [AGENTS.md](AGENTS.md), e as decisões do redesenho em [docs/redesenho](docs/redesenho/README.md).

Este fork não publica instaladores. No dia a dia eu uso só o modo servidor, então ainda não testei o redesenho na janela de desktop.

## Privacidade

O app não envia o currículo nem os comprovantes ao projeto original nem a mim. Ele acessa a internet nestes casos:

- Quando você usa uma busca: Crossref, OpenAlex, ORCID, Google Scholar, Scopus ou o site da editora de um artigo. A busca envia o que for preciso para a consulta, como o DOI, o título ou o seu identificador.
- Quando você liga a cópia para a nuvem, que vem desligada.

## Autoria e licença

O Lattes Manager é do Prof. Dr. Tiago Olivoto, LEMGAD/NEPEM/UFSC. O redesenho e o modo servidor são de [Bruno Martins](https://github.com/brunomartinsmv).

[MIT](LICENSE). Os componentes em `ui/vendor/` mantêm as licenças dos projetos de origem.
