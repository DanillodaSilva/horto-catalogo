# shellcheck shell=bash
# Funções dos scripts da VPS. Não executar diretamente.
set -euo pipefail
umask 077
# Nada de fora escolhe os programas, a versão ou a configuração. O Compose daria preferência a estas variáveis.
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
unset VERSAO RCLONE_CONFIG APP_IMAGEM PROJETO REDE_BORDA MYSQL_ROOT_SENHA DB_MIGRACAO_SENHA DB_SENHA \
  DB_BACKUP_SENHA ADMIN_EMAIL ADMIN_SENHA_INICIAL DOMINIO_BASE IP_PUBLICO

BASE="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
ENV_FILE="$BASE/.env"
ESTADO="$BASE/estado"

dizer() { printf '%s\n' "$*"; }
erro() { printf 'ERRO: %s\n' "$*" >&2; }
parar() { # <código> <mensagem>
  erro "$2"
  exit "$1"
}

# Lê uma configuração sem executar o arquivo.
valor() { # <NOME> [padrão]
  local linha
  linha="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 || true)"
  linha="${linha#*=}"
  linha="${linha%$'\r'}"
  case "$linha" in
    \'*\') linha="${linha#\'}"; linha="${linha%\'}" ;;
    \"*\") linha="${linha#\"}"; linha="${linha%\"}" ;;
  esac
  printf '%s' "${linha:-${2:-}}"
}

# shellcheck disable=SC2034 # VOLUME_MIDIA é usada por quem inclui este arquivo
preparar() {
  [ -f "$ENV_FILE" ] || parar 1 "Falta $ENV_FILE. Rode antes bin/instalar.sh."
  mkdir -p "$ESTADO/registros" "$BASE/backups"
  PROJETO="$(valor PROJETO horto)"
  [[ "$PROJETO" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || parar 1 "PROJETO inválido no .env."
  VOLUME_MIDIA="${PROJETO}_midia"
  export RCLONE_CONFIG="$BASE/rclone.conf"
}

# Uma operação por vez. Quem é chamado de dentro de outra herda o arquivo aberto e a mesma trava:
# conferir isso, e não uma variável, impede que alguém de fora finja estar travado.
travar() { # [segundos de espera]
  if [ "$(readlink "/proc/$$/fd/9" 2> /dev/null || true)" != "$ESTADO/trava" ]; then exec 9> "$ESTADO/trava"; fi
  flock -w "${1:-0}" 9 || parar 7 "Outra operação está em andamento. Nada foi feito."
}

# Compose com a imagem de estado/<VERSAO>.env; "atual" se não disser.
compose() {
  local versao="$ESTADO/${VERSAO:-atual}.env"
  local arquivos=(--env-file "$ENV_FILE")
  if [ -f "$versao" ]; then arquivos+=(--env-file "$versao"); fi
  docker compose -p "$PROJETO" --project-directory "$BASE" -f "$BASE/compose.prod.yml" "${arquivos[@]}" "$@"
}

# Comando dentro do contêiner do MySQL. A senha vai por variável, nunca como argumento.
banco() { # <NOME da senha no .env> <comando...>
  MYSQL_PWD="$(valor "$1")" compose exec -T -e MYSQL_PWD mysql "${@:2}"
}

ligar_banco() {
  # Sem recriar: publicar o site nunca reinicia o banco.
  compose up -d --no-recreate --wait --wait-timeout 240 mysql
}

imagem_do_banco() { docker inspect -f '{{.Config.Image}}' "$(compose ps -q mysql)"; }

campo() { # <arquivo de versão> <NOME>
  sed -n "s/^$2=//p" "$1"
}

app_ligado() {
  [ -n "$(compose ps -q --status running app 2> /dev/null)" ]
}

# Diz quando foi o último backup bom e avisa se passou de 48 horas. Só data: a saída pode ir ao GitHub.
ultimo_backup() {
  local quando horas
  if [ ! -f "$ESTADO/backup-ok" ]; then
    dizer "último backup bom: nenhum"
    return 0
  fi
  quando="$(stat -c %Y "$ESTADO/backup-ok")"
  horas=$((($(date +%s) - quando) / 3600))
  dizer "último backup bom: $(date -u -d "@$quando" '+%F %H:%M') UTC, há $horas horas"
  if [ "$horas" -ge 48 ]; then
    dizer "AVISO: o backup está ATRASADO, passou de 48 horas. Veja docs/PUBLICAR.md, passo 7."
  fi
}

# Espera o contêiner ficar saudável e responder com o commit certo.
esperar_app() { # <commit>
  local prazo id saude reinicios resposta
  prazo=$((SECONDS + $(valor ESPERA_SAUDE 240)))
  while [ "$SECONDS" -lt "$prazo" ]; do
    id="$(compose ps -aq app)"
    if [ -n "$id" ]; then
      saude="$(docker inspect -f '{{.State.Health.Status}}' "$id" 2> /dev/null || true)"
      reinicios="$(docker inspect -f '{{.RestartCount}}' "$id" 2> /dev/null || echo 0)"
      if [ "$saude" = healthy ]; then
        resposta="$(compose exec -T app wget -q -O - http://127.0.0.1:8091/api/versao 2> /dev/null < /dev/null || true)"
        # A API mostra só o commit curto.
        if [[ "$resposta" == *"\"commit\":\"${1:0:7}\""* ]]; then return 0; fi
        erro "O site respondeu, mas com outra versão."
        return 1
      fi
      if [ "$reinicios" -ge 3 ]; then
        erro "O site não consegue iniciar: reiniciou $reinicios vezes."
        return 1
      fi
    fi
    sleep 3
  done
  erro "O site não ficou saudável dentro do prazo."
  return 1
}
