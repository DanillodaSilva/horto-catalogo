#!/usr/bin/env bash
# Restaura uma cópia na VPS. Só root, à mão. O site precisa já ter sido publicado nesta máquina.
#
#   restaurar.sh <nome da cópia> CONFIRMO [--soma <hash>] [--sem-copia-antes]
#
# A chave privada do backup nunca vem para cá: o PC abre a cópia e manda o conteúdo por SSH para as filas
# que este programa mostra em "PASTA:". Passo a passo em docs/PUBLICAR.md.
# --soma: hash da cópia, anotado fora da VPS. Obrigatório se esta máquina não fez o backup.
# Nada é apagado: as tabelas de antes ficam em horto_antes_<data>, e nenhuma foto sai.
# Saída: 0 certo; 1 falhou; 2 pedido inválido; 3 restaurou, mas falta publicar com migration;
# 4 o backup de segurança falhou; 7 outra operação em andamento.
# shellcheck source-path=SCRIPTDIR source=comum.sh
. "$(dirname "$(readlink -f "$0")")/comum.sh"

uso="Uso: restaurar.sh <nome da cópia> CONFIRMO [--soma <hash>] [--sem-copia-antes]"
nome="${1:-}"
# O formato fechado já recusa "/" e "..".
[[ "$nome" =~ ^horto-[0-9]{8}T[0-9]{6}Z-(diario|publicacao|restauracao)$ ]] || parar 2 "$uso"
[ "${2:-}" = CONFIRMO ] || parar 2 "$uso"
shift 2
copia_antes=1
informada=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sem-copia-antes) copia_antes=""; shift ;;
    --soma)
      informada="${2:-}"
      [[ "$informada" =~ ^[0-9a-f]{64}$ ]] || parar 2 "--soma precisa do hash de 64 letras e números."
      shift 2
      ;;
    *) parar 2 "$uso" ;;
  esac
done
preparar
[ -f "$ESTADO/atual.env" ] || parar 1 "O site ainda não foi publicado nesta máquina. Publique antes de restaurar."
travar

# 1. A cópia é a que esta VPS fez, ou a que o dono anotou fora daqui?
esperada="$informada"
if [ -f "$ESTADO/somas" ]; then
  guardada="$(awk -v nome="$nome" '$2 == nome { soma = $1 } END { print soma }' "$ESTADO/somas")"
  if [ -n "$guardada" ]; then
    if [ -n "$informada" ] && [ "$informada" != "$guardada" ]; then
      parar 1 "O hash informado é diferente do guardado nesta VPS."
    fi
    esperada="$guardada"
  fi
fi
[ -n "$esperada" ] || parar 1 "Esta VPS não tem o hash desta cópia. Informe com --soma o hash anotado fora dela."

conferir_copia() { # <pasta>
  [ -f "$1/SHA256SUMS" ] || parar 1 "A cópia não existe ou está incompleta."
  [ "$(sha256sum < "$1/SHA256SUMS" | cut -d ' ' -f 1)" = "$esperada" ] \
    || parar 1 "A cópia não é a original: o hash não confere."
  if grep -qvE '^[0-9a-f]{64}  (banco\.sql\.gz\.age|fotos\.tar\.gz\.age|contagens\.txt|conteudo\.txt)$' "$1/SHA256SUMS"; then
    parar 1 "A cópia tem arquivo desconhecido."
  fi
  (cd "$1" && sha256sum --strict --quiet -c SHA256SUMS) || parar 1 "A cópia está corrompida."
}

parcial="$BASE/backups/.baixando-$nome"
apagar_parcial() {
  # Só o download desta cópia, dentro de backups/.
  if [ -n "$BASE" ] && [ -d "$parcial" ] && [ ! -L "$parcial" ]; then rm -r -- "$parcial"; fi
}

filas=""
parado=""
# shellcheck disable=SC2329 # chamada pelo trap
encerrar() {
  local resultado=$? parte
  set +e
  apagar_parcial
  if [ -n "$filas" ] && [ -d "$filas" ]; then
    for parte in fotos banco; do
      if [ -p "$filas/$parte" ]; then
        # Abrir e fechar solta quem ainda espera para mandar esta parte.
        : <> "$filas/$parte"
        rm -- "$filas/$parte"
      fi
    done
    rmdir -- "$filas"
  fi
  if [ "$resultado" -ne 0 ] && [ -n "$parado" ]; then
    dizer "O site está parado. Veja docs/PUBLICAR.md antes de ligar."
  fi
}
trap encerrar EXIT
trap 'exit 130' INT TERM

pasta="$BASE/backups/$nome"
[ ! -L "$pasta" ] || parar 1 "A pasta da cópia é um atalho. Recusada."
if [ -d "$pasta" ]; then
  conferir_copia "$pasta"
else
  dizer "Baixando a cópia"
  apagar_parcial
  destino="$(valor BACKUP_DESTINO)"
  rclone copy --contimeout 15s --timeout 120s "${destino%/}/$nome" "$parcial" \
    || parar 1 "Não foi possível baixar a cópia."
  conferir_copia "$parcial"
  mv -- "$parcial" "$pasta"
fi
[ -f "$pasta/banco.sql.gz.age" ] && [ -f "$pasta/conteudo.txt" ] || parar 1 "A cópia não tem o banco."
[ -s "$pasta/contagens.txt" ] || parar 1 "A cópia não tem nenhuma tabela."
tem_fotos=""
if [ -f "$pasta/fotos.tar.gz.age" ]; then tem_fotos=1; fi

ligar_banco || parar 1 "O banco não ficou pronto."
marca="$(date -u +%Y%m%d%H%M%S)"
imagem="$(imagem_do_banco)"
# O usuário das migrations só alcança horto, horto_novo e horto_antes_*. O administrador não participa.
sql() { banco DB_MIGRACAO_SENHA mysql -h 127.0.0.1 -u horto_migracao -N -B -e "$1" < /dev/null; }
# Roda no volume das fotos, sem rede e com o mesmo usuário do site.
nas_fotos() { # <comando do sh> [argumentos]
  docker run -i --rm --network none --user 10001:10001 --cap-drop ALL --security-opt no-new-privileges \
    --read-only --memory 128m --entrypoint sh -v "$VOLUME_MIDIA:/midia" "$imagem" -euc "$@"
}

# 2. Filas: o conteúdo passa por elas sem ser gravado. Só quem chamou o sudo escreve.
quem="${SUDO_UID:-0}"
[[ "$quem" =~ ^[0-9]+$ ]] || parar 1 "Usuário do sudo inválido."
filas="$(mktemp -d /run/horto-XXXXXX)"
chmod 711 "$filas"
for parte in fotos banco; do
  mkfifo -m 600 "$filas/$parte"
  chown "$quem" "$filas/$parte"
done
# Entrega uma parte a um comando e confere, na passagem, se é o conteúdo desta cópia.
entregar() { # <parte> <arquivo> <comando...>
  local recebida certa
  certa="$(awk -v nome="$2" '$2 == nome { print $1 }' "$pasta/conteudo.txt")"
  dizer "Esperando a parte $1"
  # O comando pode terminar sem ler os últimos bytes; o cat lê o resto, para a soma ser do conteúdo inteiro.
  recebida="$({ timeout --foreground 3600 cat "$filas/$1" | tee /dev/fd/5 \
    | { certo=0; "${@:3}" >&2 || certo=$?; cat > /dev/null; exit "$certo"; }; } 5>&1 | sha256sum | cut -d ' ' -f 1)" || return 1
  if [ -z "$certa" ] || [ "$recebida" != "$certa" ]; then
    erro "O que chegou em $1 não é o conteúdo desta cópia."
    return 1
  fi
}
dizer "Hash desta cópia: $esperada"
dizer "No PC, confira que a sua cópia tem o mesmo hash e mande as partes."
dizer "PASTA: $filas"

# 3. Monta tudo ao lado, sem parar nada.
if [ -n "$tem_fotos" ]; then
  entregar fotos fotos.tar.gz nas_fotos "mkdir /midia/.restaurando-$marca && tar -xzf - -C /midia/.restaurando-$marca --no-same-permissions" \
    || parar 1 "As fotos não chegaram inteiras. Nada foi trocado."
fi
sql "DROP DATABASE IF EXISTS horto_novo; CREATE DATABASE horto_novo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
entregar banco banco.sql.gz banco DB_MIGRACAO_SENHA \
  bash -o pipefail -c 'gunzip | mysql -h 127.0.0.1 -u horto_migracao --default-character-set=utf8mb4 horto_novo' \
  || parar 1 "O banco não chegou inteiro. Nada foi trocado."
if ! diff "$pasta/contagens.txt" \
  <(banco DB_MIGRACAO_SENHA bash /banco/contar.sh horto_novo -h 127.0.0.1 -u horto_migracao < /dev/null) > /dev/null; then
  parar 1 "As contagens não batem. Nada foi trocado."
fi
resumo_fotos=""
if [ -n "$tem_fotos" ]; then
  faltando="$(banco DB_MIGRACAO_SENHA bash /banco/fotos.sh horto_novo -h 127.0.0.1 -u horto_migracao < /dev/null \
    | nas_fotos "cd /midia/.restaurando-$marca; while read -r foto; do [ -s \"\$foto\" ] || echo \"\$foto\"; done")"
  # Só avisa: o conteúdo é o do backup, então a foto já faltava antes dele.
  if [ -n "$faltando" ]; then
    resumo_fotos="AVISO: faltam $(wc -l <<< "$faltando") arquivos de foto. Já faltavam quando a cópia foi feita."
    dizer "$resumo_fotos"
  fi
fi
# Um login aberto na época da cópia não pode voltar a valer.
sql "DELETE FROM horto_novo.SPRING_SESSION"

# 4. Guarda o estado de agora e troca. As fotos entram por cima: o nome de cada uma nunca se repete.
if [ -n "$copia_antes" ]; then
  "$BASE/bin/backup.sh" restauracao < /dev/null || parar 4 "O backup de segurança falhou. Nada foi trocado."
fi
dizer "Parando o site"
parado=1
compose stop app
if [ -n "$tem_fotos" ]; then
  nas_fotos "cp -a /midia/.restaurando-$marca/. /midia/ && rm -r /midia/.restaurando-$marca" < /dev/null \
    || parar 1 "As fotos não foram copiadas. O banco não foi trocado."
fi
tabelas() { sql "SELECT table_name FROM information_schema.tables WHERE table_schema = '$1'"; }
troca=""
for tabela in $(tabelas horto); do troca+="horto.\`$tabela\` TO horto_antes_$marca.\`$tabela\`, "; done
for tabela in $(tabelas horto_novo); do troca+="horto_novo.\`$tabela\` TO horto.\`$tabela\`, "; done
# Um único RENAME: ou troca todas as tabelas, ou nenhuma.
sql "CREATE DATABASE horto_antes_$marca; RENAME TABLE ${troca%, }" || parar 1 "O banco não foi trocado."
dizer "Banco trocado. O de antes ficou em horto_antes_$marca."

# 5. Liga de novo.
if ! pendentes="$(compose run --rm -T --no-deps migrar pendentes < /dev/null 2> "$ESTADO/registros/migrar.log")"; then
  parar 1 "Os dados voltaram, mas não foi possível conferir as migrations."
fi
pendentes="$(sed -n 's/^PENDENTE //p' <<< "$pendentes")"
if [ -n "$pendentes" ]; then
  parado=""
  dizer "A cópia é de antes destas migrations:"
  dizer "$pendentes"
  dizer "O site ficou parado. Publique de novo, com confirmar_migration, para aplicá-las."
  if [ -n "$resumo_fotos" ]; then dizer "$resumo_fotos"; fi
  exit 3
fi
compose up -d --no-deps app
esperar_app "$(campo "$ESTADO/atual.env" APP_COMMIT)" || parar 1 "Os dados voltaram, mas o site não subiu."
parado=""
dizer "Restauração pronta e site no ar."
if [ -n "$resumo_fotos" ]; then dizer "$resumo_fotos"; fi
