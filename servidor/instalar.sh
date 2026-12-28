#!/usr/bin/env bash
# Compila e instala o Lattes Manager local como serviço do usuário. Repita após atualizar o código.
set -euo pipefail
cd "$(dirname "$0")/.."
base="$HOME/.local/share/lattes-manager"
conf="$HOME/.config/lattes-manager/servidor.env"
nuvem="$HOME/.config/lattes-manager/nuvem.env"
app_conf="$HOME/.config/com.ufsc.lattes/config.json"

flock "$HOME/.cache/comando-pesado.lock" nice -n 10 cargo build --release
if grep -qa 'supabase\.co' target/release/lattes-app; then
  echo "O executável ainda contém o endereço do servidor de cadastro. Instalação cancelada." >&2
  exit 1
fi

install -d -m 700 "$base/dados" "$base/entrada" "$HOME/.cache/lattes-manager/tmp" "$(dirname "$conf")" "$(dirname "$app_conf")"
if [[ ! -f "$conf" ]]; then
  tailscale status --json | python3 -c '
import json, sys
d = json.load(sys.stdin); eu = d["Self"]
print("LATTES_DONO=" + d["User"][str(eu["UserID"])]["LoginName"])
print("LATTES_HOST=" + eu["DNSName"].rstrip("."))' > "$conf"
  chmod 600 "$conf"
fi
[[ -f "$app_conf" ]] || printf '{ "data_dir": "%s" }\n' "$base/dados" > "$app_conf"

install -m 755 target/release/lattes-app "$HOME/.local/bin/lattes-manager"
install -m 755 servidor/lattes-sync "$HOME/.local/bin/lattes-sync"
install -m 644 servidor/*.service servidor/*.timer "$HOME/.config/systemd/user/"
systemctl --user daemon-reload
systemctl --user enable lattes-manager.service
systemctl --user restart lattes-manager.service

# A cópia para a nuvem só liga quando a pessoa cria o nuvem.env.
if [[ -f "$nuvem" ]]; then
  systemctl --user enable lattes-sync.timer
  systemctl --user restart lattes-sync.timer
  echo "Cópia para a nuvem ligada, com os destinos de $nuvem"
else
  systemctl --user disable --now lattes-sync.timer
  echo "Cópia para a nuvem desligada. Para ligar, veja servidor/nuvem.env.exemplo"
fi
