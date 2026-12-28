# Lattes Manager, with a redesigned interface

[Português](README.md) · English

Organizes the Brazilian [Lattes CV](https://lattes.cnpq.br) and the documents that prove each entry. Your data stays in a folder of yours, in a SQLite database. The interface is in Brazilian Portuguese.

This is a fork of [Lattes Manager](https://github.com/NEPEM-UFSC/lattes_manager), created by Prof. Tiago Olivoto (LEMGAD/NEPEM/UFSC). It starts from version 1.5.0 and changes the interface and the way the app runs. It is not the official version. To install the app on Windows, macOS or Linux, use the [original project's installers](https://github.com/NEPEM-UFSC/lattes_manager/releases).

![Home screen with record totals, entries missing a document and documents by category](docs/imagens/inicio.webp)

All screenshots use fictional data. The [Portuguese README](README.md#telas) shows the other screens.

## What changes from the original

- The interface was redesigned for desktop, tablet and phone, with light and dark themes.
- Pending items are now a queue: one record at a time, and you drop the PDF on the screen.
- The app can also run as a server on a Linux computer, and you open it in the browser of your other devices over Tailscale.
- User registration, usage reporting and automatic updates were removed.
- Exported references include every author of each publication.

See the [CHANGELOG](CHANGELOG.md) (in Portuguese) for the full list.

## Run it as a server

I use this mode on an Ubuntu computer. It needs stable [Rust](https://rustup.rs), the WebKitGTK libraries listed in [ci.yml](.github/workflows/ci.yml), `xvfb`, `python3`, systemd and a connected [Tailscale](https://tailscale.com).

```sh
git clone https://github.com/brunomartinsmv/lattes_manager.git
cd lattes_manager
bash servidor/instalar.sh
tailscale serve --bg --https=8452 http://127.0.0.1:8792
```

The server listens on `127.0.0.1` only and accepts only the Tailscale login of whoever installed it. Data is stored in `~/.local/share/lattes-manager/dados`.

### Cloud copy (optional)

It is off by default. When enabled, `rclone` copies the database and documents to the remotes you choose, every 15 minutes. Set up your remote with `rclone config` first, then:

```sh
cp servidor/nuvem.env.exemplo ~/.config/lattes-manager/nuvem.env
nano ~/.config/lattes-manager/nuvem.env    # set your remotes
bash servidor/instalar.sh
```

To turn it off, delete `nuvem.env` and run `instalar.sh` again.

## Privacy

The app does not send your CV or documents to the original project or to me. It goes online when you use a lookup (Crossref, OpenAlex, ORCID, Google Scholar, Scopus or a publisher's site) and when you enable the cloud copy, which is off by default.

## Credits and license

Lattes Manager is by Prof. Tiago Olivoto, LEMGAD/NEPEM/UFSC. The redesign and server mode are by [Bruno Martins](https://github.com/brunomartinsmv).

[MIT](LICENSE). Components in `ui/vendor/` keep their original licenses.
