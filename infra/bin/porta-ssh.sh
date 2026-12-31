#!/bin/bash
# Comando fixo da chave de publicação (authorized_keys). Aceita só três pedidos, nesta forma exata.
set -euo pipefail
pedido="${SSH_ORIGINAL_COMMAND:-}"
if [[ "$pedido" =~ ^publicar\ (sha256:[0-9a-f]{64})\ ([0-9a-f]{40})(\ ([0-9]{1,6}(\.[0-9]{1,6}){0,2}))?$ ]]; then
  argumentos=(publicar "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}")
  if [ -n "${BASH_REMATCH[4]}" ]; then argumentos+=("${BASH_REMATCH[4]}"); fi
elif [ "$pedido" = voltar ] || [ "$pedido" = versao ]; then
  argumentos=("$pedido")
else
  echo "Pedido recusado." >&2
  exit 2
fi
exec sudo -n /opt/horto/bin/publicar.sh "${argumentos[@]}"
