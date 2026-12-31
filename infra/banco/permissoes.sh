#!/bin/bash
# Roda dentro do contêiner do MySQL, como administrador, depois das migrations. Dá ao site leitura e gravação
# em cada tabela, menos no histórico das migrations. Pode repetir. A senha vem em MYSQL_PWD.
set -euo pipefail
mysql -uroot -N -B -e "
  SELECT CONCAT('GRANT SELECT, INSERT, UPDATE, DELETE ON horto.\`', table_name, '\` TO ''horto_app''@''%'';')
  FROM information_schema.tables
  WHERE table_schema = 'horto' AND table_name <> 'flyway_schema_history'" | mysql -uroot
