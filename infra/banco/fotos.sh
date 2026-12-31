#!/bin/bash
# Roda dentro do contêiner do MySQL. Lista os arquivos de foto que o banco diz existir.
# Uso: fotos.sh <banco> <opções do mysql...>
# A "media" fica de fora: foto antiga não tem esse arquivo e o site usa a "grande" no lugar.
set -euo pipefail
banco="$1"
shift
mysql "$@" --default-character-set=utf8mb4 -N -B "$banco" -e "
  SELECT CONCAT(m.loja_id, '/', CONVERT(m.id USING utf8mb4), '-', t.nome, IF(m.formato = 'PNG', '.png', '.jpg'))
  FROM midia m JOIN (SELECT 'pequena' nome UNION ALL SELECT 'grande' UNION ALL SELECT 'logo') t
    ON (m.tipo = 'LOGO') = (t.nome = 'logo')" | LC_ALL=C sort
