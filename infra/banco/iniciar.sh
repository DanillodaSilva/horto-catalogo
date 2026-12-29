# shellcheck shell=bash
# Cria os três usuários do banco. A imagem do MySQL executa este arquivo só com o volume vazio.
#   horto_migracao  muda as tabelas (e monta uma restauração ao lado, em horto_novo)
#   horto_app       só lê e grava dados
#   horto_backup    só lê
for nome in DB_MIGRACAO_SENHA DB_SENHA DB_BACKUP_SENHA; do
  # Formato fechado: a senha entra no SQL abaixo.
  if ! [[ "${!nome}" =~ ^[A-Za-z0-9_-]{20,72}$ ]]; then
    echo "ERRO: $nome precisa ter de 20 a 72 letras, números, _ ou -." >&2
    exit 1
  fi
done
docker_process_sql --database=mysql <<SQL
CREATE USER 'horto_migracao'@'%' IDENTIFIED BY '$DB_MIGRACAO_SENHA';
CREATE USER 'horto_app'@'%' IDENTIFIED BY '$DB_SENHA';
CREATE USER 'horto_backup'@'%' IDENTIFIED BY '$DB_BACKUP_SENHA';
GRANT ALL ON horto.* TO 'horto_migracao'@'%';
GRANT ALL ON \`horto\\_novo\`.* TO 'horto_migracao'@'%';
GRANT ALL ON \`horto\\_antes\\_%\`.* TO 'horto_migracao'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON horto.* TO 'horto_app'@'%';
GRANT SELECT, SHOW VIEW, TRIGGER ON horto.* TO 'horto_backup'@'%';
SQL
