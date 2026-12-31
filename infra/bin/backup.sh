#!/usr/bin/env bash
# Copia o banco e as fotos, criptografa e envia para fora da VPS.
# Uso: backup.sh [diario|publicacao|restauracao]
#      backup.sh conferir-destino   prova que o destino não deixa esta VPS apagar nem trocar uma cópia
# Nada aqui apaga cópia externa: quem invadisse a VPS poderia fazer o mesmo. Isso é do provedor.
# O conteúdo nunca toca o disco sem criptografia. Só a chave privada, que fica com o dono, abre.
# shellcheck source-path=SCRIPTDIR source=comum.sh
. "$(dirname "$(readlink -f "$0")")/comum.sh"
# shellcheck source-path=SCRIPTDIR source=retencao.sh
. "$BASE/bin/retencao.sh"
# comum.sh já liga; fica aqui porque sem isto uma cópia cortada pareceria certa.
set -o pipefail

motivo="${1:-diario}"
[[ "$motivo" =~ ^(diario|publicacao|restauracao|conferir-destino)$ ]] \
  || parar 2 "Uso: backup.sh [diario|publicacao|restauracao|conferir-destino]"
preparar
travar 1800

chave="$(valor BACKUP_CHAVE_PUBLICA)"
destino="$(valor BACKUP_DESTINO)"
destino="${destino%/}"
[[ "$chave" =~ ^age1[a-z0-9]{20,}$ ]] || parar 1 "BACKUP_CHAVE_PUBLICA precisa ser a chave pública do age (age1...)."
[ -n "$destino" ] || parar 1 "Falta BACKUP_DESTINO no .env."
limites=(--contimeout 15s --timeout 120s --retries 3 --low-level-retries 3)

if [ "$motivo" = conferir-destino ]; then
  : > "$ESTADO/destino-conferido"
  teste="$destino/teste-$(date -u +%Y%m%dT%H%M%SZ)-$$/teste.txt"
  ler() { rclone cat "${limites[@]}" "$teste"; }
  rclone rcat "${limites[@]}" "$teste" <<< original || parar 1 "O destino não aceitou o arquivo de teste."
  [ "$(ler)" = original ] || parar 1 "O destino não devolveu o arquivo de teste."
  # O que vale é o arquivo continuar lá, igual, e não o código que o rclone devolve.
  rclone rcat --retries 1 "$teste" <<< trocado > /dev/null 2>&1 || true
  [ "$(ler 2> /dev/null || true)" = original ] || parar 1 "PERIGO: o destino deixou TROCAR um arquivo. Falta o bloqueio no provedor."
  rclone deletefile --retries 1 "$teste" > /dev/null 2>&1 || true
  [ "$(ler 2> /dev/null || true)" = original ] || parar 1 "PERIGO: o destino deixou APAGAR um arquivo. Falta o bloqueio no provedor."
  printf '%s\n' "$destino" > "$ESTADO/destino-conferido"
  dizer "Certo: o destino não deixou trocar nem apagar. Confira no provedor se o prazo do bloqueio é de 100 dias."
  exit 0
fi

nome="horto-$(date -u +%Y%m%dT%H%M%SZ)-$motivo"
pasta="$BASE/backups/$nome"
incompleto=""

# Só apaga pasta de verdade, com nome de cópia nossa (sem "/" nem ".."), dentro de backups/.
apagar_local() { # <nome da cópia>
  if [ -n "$BASE" ] && [ -n "$(so_nossos <<< "$1")" ] && [ -d "$BASE/backups/$1" ] && [ ! -L "$BASE/backups/$1" ]; then
    rm -r -- "$BASE/backups/$1"
  fi
}
apagar_incompleto() { if [ -n "$incompleto" ]; then apagar_local "$nome"; fi; }
trap apagar_incompleto EXIT
mkdir "$pasta"
incompleto=1

# Criptografa a entrada e anota o SHA-256 do conteúdo aberto, que só passa pela memória. Com ele,
# restaurar.sh sabe se o que o PC mandou é mesmo o conteúdo desta cópia.
guardar() { # <nome do arquivo aberto>
  local soma
  soma="$({ tee /dev/fd/5 | age -r "$chave" -o "$pasta/$1.age" > /dev/null; } 5>&1 | sha256sum | cut -d ' ' -f 1)"
  printf '%s  %s\n' "$soma" "$1" >> "$pasta/conteudo.txt"
}

# O banco vem antes das fotos: assim toda foto citada na cópia já estava gravada.
dizer "Copiando o banco"
banco DB_BACKUP_SENHA bash /banco/copiar.sh < /dev/null | guardar banco.sql.gz
banco DB_BACKUP_SENHA cat /tmp/contagens.txt < /dev/null > "$pasta/contagens.txt"
if docker volume inspect "$VOLUME_MIDIA" > /dev/null 2>&1; then
  dizer "Copiando as fotos"
  # A imagem do banco já está aqui e tem o tar. Código 1: um arquivo mudou durante a leitura.
  { docker run --rm --network none --user 0:0 --cap-drop ALL --cap-add DAC_READ_SEARCH --read-only \
    --security-opt no-new-privileges --memory 128m --entrypoint tar -v "$VOLUME_MIDIA:/midia:ro" "$(imagem_do_banco)" \
    -czf - -C /midia --exclude='*.tmp' --exclude='./.restaurando-*' . || [ $? -eq 1 ]; } | guardar fotos.tar.gz
fi
somas="$(cd "$pasta" && sha256sum -- *)"
printf '%s\n' "$somas" > "$pasta/SHA256SUMS"

dizer "Enviando a cópia para fora da VPS"
rclone copy "${limites[@]}" "$pasta" "$destino/$nome" || parar 1 "O armazenamento externo não aceitou a cópia."
# --download compara o conteúdo inteiro, mesmo em serviço que não informa hash.
rclone check "${limites[@]}" --one-way --download "$pasta" "$destino/$nome" 2> /dev/null \
  || parar 1 "A cópia enviada não é igual à original."
incompleto=""

# O hash guardado aqui prova a origem na restauração: o SHA256SUMS ao lado da cópia pode ser refeito.
soma="$(sha256sum < "$pasta/SHA256SUMS" | cut -d ' ' -f 1)"
printf '%s  %s\n' "$soma" "$nome" >> "$ESTADO/somas"
touch "$ESTADO/backup-ok"
dizer "Backup pronto e conferido: $nome"
dizer "Hash da cópia, para anotar fora da VPS: $soma"

# Na VPS ficam só as 3 mais novas, também criptografadas.
while read -r velha; do
  apagar_local "$velha"
done < <(find "$BASE/backups" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | so_nossos | sort -r | tail -n +4)
