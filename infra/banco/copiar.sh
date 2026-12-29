#!/bin/bash
# Roda dentro do contêiner do MySQL. Manda o banco, em SQL compactado, para a saída, e deixa em
# /tmp/contagens.txt as linhas de cada tabela, contadas na própria cópia. A senha vem em MYSQL_PWD.
set -euo pipefail
umask 077
# Uma linha por INSERT, para contar; --hex-blob mantém tudo em texto.
mysqldump -h 127.0.0.1 -u horto_backup --single-transaction --quick --no-tablespaces --skip-extended-insert \
  --hex-blob --set-gtid-purged=OFF --default-character-set=utf8mb4 --triggers horto \
  | LC_ALL=C awk '
      BEGIN { printf "" > "/tmp/contagens.aberto" }
      { print; ultima = $0 }
      /^CREATE TABLE `/ { split($0, p, "`"); linhas[p[2]] += 0 }
      /^INSERT INTO `/ { split($0, p, "`"); linhas[p[2]]++ }
      END {
        # Sem esta marca, a cópia foi cortada.
        if (ultima !~ /^-- Dump completed/) exit 3
        for (t in linhas) print t "|" linhas[t] > "/tmp/contagens.aberto"
      }' \
  | gzip -6
LC_ALL=C sort /tmp/contagens.aberto > /tmp/contagens.txt
