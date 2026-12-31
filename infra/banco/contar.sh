#!/bin/bash
# Roda dentro do contêiner do MySQL. Conta as linhas de cada tabela, no formato de copiar.sh.
# Uso: contar.sh <banco> <opções do mysql...>
set -euo pipefail
banco="$1"
shift
tabelas="$(mysql "$@" -N -B -e "SELECT table_name FROM information_schema.tables WHERE table_schema = '$banco'")"
for tabela in $tabelas; do
  printf '%s|%s\n' "$tabela" "$(mysql "$@" -N -B -e "SELECT COUNT(*) FROM \`$banco\`.\`$tabela\`")"
done | LC_ALL=C sort
