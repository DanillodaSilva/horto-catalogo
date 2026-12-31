#!/usr/bin/env bash
# Prepara a VPS para o Horto, ou atualiza estes scripts. Pode rodar de novo: nunca troca o .env nem apaga dados.
#
#   sudo infra/bin/instalar.sh [--chave-publicacao "ssh-ed25519 AAAA..."]
#
# Só para ensaio: --pasta <dir> (outra pasta) e --sem-sistema (não cria usuário, sudo nem agendamento).
set -euo pipefail
umask 022

origem="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
pasta=/opt/horto
usuario=publicador-horto
sistema=1
chave=""
parar() { echo "ERRO: $*" >&2; exit 1; }
while [ $# -gt 0 ]; do
  case "$1" in
    --chave-publicacao) chave="${2:?falta a chave pública}"; shift 2 ;;
    --pasta) pasta="${2:?falta a pasta}"; shift 2 ;;
    --sem-sistema) sistema=""; shift ;;
    *) parar "opção desconhecida: $1" ;;
  esac
done
if [ -n "$sistema" ]; then
  [ "$(id -u)" -eq 0 ] || parar "rode como root."
  [ "$pasta" = /opt/horto ] || parar "--pasta só vale com --sem-sistema."
fi
for programa in docker age rclone flock openssl sha256sum setsid; do
  command -v "$programa" > /dev/null || parar "falta instalar: $programa"
done
docker compose version > /dev/null 2>&1 || parar "falta o Docker Compose."
if [ -n "$chave" ] && ! [[ "$chave" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9@._-]+)?$ ]]; then
  parar "a chave de publicação precisa ser uma chave PÚBLICA ssh-ed25519, em uma linha."
fi

mkdir -p "$pasta"/{bin,banco,estado/registros,backups}
chmod 700 "$pasta/estado" "$pasta/backups"
install -m 755 "$origem"/bin/*.sh "$pasta/bin/"
install -m 644 "$origem"/banco/* "$pasta/banco/"
install -m 644 "$origem/compose.prod.yml" "$pasta/"

if [ ! -f "$pasta/.env" ]; then
  provisorio="$(umask 077 && mktemp "$pasta/.env.XXXXXX")"
  echo '# Senhas do Horto. Não copie para lugar nenhum.' > "$provisorio"
  while IFS= read -r linha; do
    if [[ "$linha" =~ ^[A-Z_]*SENHA[A-Z_]*=$ ]]; then
      printf '%s%s\n' "$linha" "$(openssl rand -hex 24)"
    elif [[ "$linha" =~ ^[A-Z_]+= ]]; then
      printf '%s\n' "$linha"
    fi
  done < "$origem/.env.prod.example" >> "$provisorio"
  mv -n "$provisorio" "$pasta/.env"
  echo "Criado $pasta/.env, com senhas aleatórias. Complete os campos vazios."
else
  echo "O .env já existe e não foi alterado."
fi
chmod 600 "$pasta/.env"

rede="$(sed -n 's/^REDE_BORDA=//p' "$pasta/.env")"
rede="${rede:-horto-borda}"
docker network inspect "$rede" > /dev/null 2>&1 || docker network create "$rede" > /dev/null

if [ -z "$sistema" ]; then
  echo "Arquivos prontos em $pasta."
  exit 0
fi

chown -R root:root "$pasta"

if [ -n "$chave" ]; then
  if ! id "$usuario" > /dev/null 2>&1; then
    # Senha impossível: a conta só entra com a chave.
    useradd --system --create-home --home-dir "/home/$usuario" --shell /bin/sh "$usuario"
    usermod -p '*' "$usuario"
  fi
  if grep -qwE 'docker|sudo|wheel|admin' <<< "$(id -nG "$usuario")"; then
    parar "o usuário $usuario não pode estar nos grupos docker, sudo, wheel ou admin."
  fi
  # A pasta e o arquivo são do root: a conta não consegue trocar a própria chave.
  install -d -m 755 -o root -g root "/home/$usuario" "/home/$usuario/.ssh"
  printf 'restrict,command="/opt/horto/bin/porta-ssh.sh" %s\n' "$chave" > "/home/$usuario/.ssh/authorized_keys"
  chmod 644 "/home/$usuario/.ssh/authorized_keys"
  regra="$(mktemp)"
  echo "$usuario ALL=(root) NOPASSWD: /opt/horto/bin/publicar.sh" > "$regra"
  visudo -cqf "$regra" || parar "a regra do sudo ficou inválida."
  install -m 440 -o root -g root "$regra" /etc/sudoers.d/horto
  rm -- "$regra"
  echo "Usuário $usuario pronto, sem acesso ao Docker."
fi

install -m 644 "$origem"/systemd/horto-backup.* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now horto-backup.timer
echo "Pronto. Backup diário agendado para as 4h40."
