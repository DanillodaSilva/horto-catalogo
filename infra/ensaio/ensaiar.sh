#!/usr/bin/env bash
# Ensaia a produção nesta máquina, com dados inventados e um projeto vizinho falso.
#
#   bash infra/ensaio/ensaiar.sh
#
# Precisa de Linux, como root, com docker, age, rclone, flock, openssl, curl e jq. O registro de imagens é
# local, em 127.0.0.1. O "armazenamento externo" é uma pasta servida por WebDAV, atrás de um guarda que
# recusa trocar e apagar. Nada é enviado para fora.
# Opcionais: ENSAIO_IMAGEM (imagem pronta; sem ela, gera uma), ENSAIO_PASTA (pasta vazia de trabalho) e
# ENSAIO_SO_SAUDE=1 (só instala, publica a primeira versão e confere a saúde).
# No fim, remove só os contêineres, volumes, redes e etiquetas de imagem com o nome deste ensaio.
set -euo pipefail

raiz="$(cd "$(dirname "$(readlink -f "$0")")/../.." && pwd)"
nome="horto-ensaio-$(openssl rand -hex 4)"
pasta="${ENSAIO_PASTA:-$(mktemp -d)}"
horto="$pasta/horto"
proxy="$pasta/proxy"
externo="$pasta/externo"
bin="$horto/bin"
base_enderecos=horto.example.com
# registry:3
registro=registry@sha256:b16f50434f3fc0f545c4b340b166b0d80f229c027859729bff1407396d006586
caddy="$(sed -n 's/^ *image: \(caddy@sha256:[0-9a-f]*\)$/\1/p' "$raiz/infra/proxy/compose.yml")"
total=0
servidor=""

titulo() { printf '\n== %s (%s s)\n' "$*" "$SECONDS"; }
certo() { total=$((total + 1)); printf '  ok    %s\n' "$*"; }
falhou() { printf '  FALHA %s\n' "$*" >&2; exit 1; }
confere() { # <descrição> <comando...>
  local texto="$1"; shift
  if "$@"; then certo "$texto"; else falhou "$texto"; fi
}
igual() { [ "$1" = "$2" ] || { echo "  esperado [$2], veio [$1]" >&2; return 1; }; }
tem() { jq -e "$1" "$pasta/saida" > /dev/null; }
codigo() { # <código esperado> <descrição> <comando...>; a saída fica em $pasta/saida
  local esperado="$1" texto="$2" veio=0
  shift 2
  "$@" > "$pasta/saida" 2>&1 < /dev/null || veio=$?
  if [ "$veio" -ne "$esperado" ]; then
    tail -n 40 "$pasta/saida" >&2
    falhou "$texto: esperado código $esperado, veio $veio"
  fi
  certo "$texto (código $veio)"
}

memoria() {
  local servico
  titulo "Memória: agora e no pico"
  for servico in "$@"; do
    printf '  %s: %s MB, pico de %s MB\n' "$servico" \
      "$(($(docker exec "$nome-$servico-1" cat /sys/fs/cgroup/memory.current) / 1048576))" \
      "$(($(docker exec "$nome-$servico-1" cat /sys/fs/cgroup/memory.peak) / 1048576))"
  done
}

# shellcheck disable=SC2329 # chamada pelo trap
limpar() {
  local resultado=$? item
  set +e
  if [ "$resultado" -ne 0 ]; then
    echo "--- últimos registros do site (dados inventados) ---"
    docker logs --tail 40 "$nome-app-1" 2>&1
    find "$horto/estado/registros" -name migrar.log -exec tail -n 20 {} \; 2> /dev/null
  fi
  if [ -n "$servidor" ]; then kill "$servidor" 2> /dev/null; fi
  for item in $(docker ps -aq --filter "name=^$nome"); do
    docker rm -f -v "$item" > /dev/null 2>&1 # -v: também o volume sem nome do próprio contêiner
  done
  for item in $(docker volume ls -q --filter "name=^$nome"); do docker volume rm "$item" > /dev/null 2>&1; done
  for item in $(docker network ls -q --filter "name=^$nome"); do docker network rm "$item" > /dev/null 2>&1; done
  for item in $(docker image ls --format '{{.Repository}}:{{.Tag}}' | grep -F "$nome"); do docker image rm "$item" > /dev/null 2>&1; done
}
trap limpar EXIT

for programa in docker age age-keygen rclone flock openssl setsid curl jq; do
  command -v "$programa" > /dev/null || falhou "falta instalar $programa"
done

da_senha() { sed -n "s/^$1=//p" "$horto/.env"; }
raiz_sql() { MYSQL_PWD="$(da_senha MYSQL_ROOT_SENHA)" docker exec -e MYSQL_PWD "$nome-mysql-1" mysql -uroot -N -B horto -e "$1"; }
app_sql() { MYSQL_PWD="$(da_senha DB_SENHA)" docker exec -e MYSQL_PWD "$nome-mysql-1" mysql -h127.0.0.1 -uhorto_app -N -B horto -e "$1"; }
no_ar() { docker exec "$nome-app-1" wget -q -O - http://127.0.0.1:8091/api/versao | jq -r .commit; }
trocar_env() { sed -i "s#^$1=.*#$1=$2#" "$horto/.env"; }
commit() { printf '%d%039d' "$1" 0; }
curto() { local c; c="$(commit "$1")"; printf '%s' "${c:0:7}"; }
publicar() { "$bin/publicar.sh" publicar "$(cat "$pasta/digest-$1")" "$(commit "$1")" "${@:2}"; } # <versão> [migration]

titulo "Registro local e imagens"
porta="$(shuf -i 20000-29999 -n 1)"
# Rede da máquina, só em 127.0.0.1: é onde o Docker procura.
docker run -d --name "$nome-registro" --network host -e "REGISTRY_HTTP_ADDR=127.0.0.1:$porta" --memory 128m "$registro" > /dev/null
repositorio="127.0.0.1:$porta/$nome"
imagem="${ENSAIO_IMAGEM:-}"
if [ -z "$imagem" ]; then
  imagem="$nome-base:local"
  docker build -q -t "$imagem" "$raiz" > /dev/null
fi
for _ in $(seq 30); do
  if docker exec "$nome-registro" wget -q -O /dev/null "http://127.0.0.1:$porta/v2/" 2> /dev/null; then break; fi
  sleep 1
done
criar_versao() { # <número>; instruções extras do Dockerfile na entrada padrão
  local obra="$pasta/imagem-$1"
  mkdir -p "$obra"
  printf 'CREATE TABLE ensaio (id INT PRIMARY KEY) ENGINE=InnoDB;\n' > "$obra/V900__ensaio.sql"
  {
    printf 'FROM %s\nENV APP_COMMIT=%s\n' "$imagem" "$(curto "$1")"
    printf 'LABEL org.opencontainers.image.revision=%s\n' "$(commit "$1")"
    cat
  } > "$obra/Dockerfile"
  docker build -q -t "$repositorio:v$1" "$obra" > /dev/null
  docker push -q "$repositorio:v$1" > /dev/null
  docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$repositorio:v$1" \
    | sed -n "s#^$repositorio@##p" | head -n 1 > "$pasta/digest-$1"
}
criar_versao 1 < /dev/null
criar_versao 2 << 'E'
COPY --chmod=755 V900__ensaio.sql /app/ensaio/
ENV SPRING_FLYWAY_LOCATIONS=classpath:db/migration,filesystem:/app/ensaio
E
criar_versao 3 <<< 'ENTRYPOINT ["sh", "-c", "echo defeito de ensaio; exit 1"]'
confere "3 versões inventadas no registro local" grep -qE '^sha256:[0-9a-f]{64}$' "$pasta/digest-3"

titulo "Instalação"
mkdir -p "$externo" "$horto" "$pasta/origem"
age-keygen -o "$pasta/chave.txt" 2> /dev/null
cp -R "$raiz/infra/." "$pasta/origem/"
printf 'PROJETO=%s\nREDE_BORDA=%s\nESPACO_MINIMO_MB=500\n' "$nome" "$nome-borda" >> "$pasta/origem/.env.prod.example"
instalar() { bash "$pasta/origem/bin/instalar.sh" --pasta "$horto" --sem-sistema > /dev/null; }
instalar
trocar_env ADMIN_EMAIL admin@example.com
trocar_env DOMINIO_BASE "$base_enderecos"
trocar_env IP_PUBLICO 203.0.113.10
trocar_env IMAGEM_REPOSITORIO "$repositorio"
trocar_env BACKUP_CHAVE_PUBLICA "$(age-keygen -y "$pasta/chave.txt")"
trocar_env BACKUP_DESTINO "$externo"
antes="$(sha256sum < "$horto/.env")"
instalar
confere "instalar de novo não troca o .env" igual "$(sha256sum < "$horto/.env")" "$antes"
confere ".env só para o dono" igual "$(stat -c %a "$horto/.env")" 600
confere "5 senhas geradas, com 48 caracteres" igual "$(grep -cE 'SENHA[A-Z_]*=[0-9a-f]{48}$' "$horto/.env")" 5

titulo "Porta do SSH"
d1="$(cat "$pasta/digest-1")"
mkdir -p "$pasta/falso"
printf '#!/bin/sh\necho "CHAMOU $*"\n' > "$pasta/falso/sudo"
chmod +x "$pasta/falso/sudo"
porta_ssh() { SSH_ORIGINAL_COMMAND="$1" PATH="$pasta/falso:$PATH" bash "$bin/porta-ssh.sh"; }
codigo 0 "aceita versao" porta_ssh versao
codigo 0 "aceita publicar com migration" porta_ssh "publicar $d1 $(commit 1) 7"
confere "chama só o programa fixo" grep -qx "CHAMOU -n /opt/horto/bin/publicar.sh publicar $d1 $(commit 1) 7" "$pasta/saida"
codigo 2 "recusa terminal" porta_ssh ""
codigo 2 "recusa outro programa" porta_ssh "bash -i"
codigo 2 "recusa argumento a mais" porta_ssh "voltar x"
codigo 2 "recusa comando emendado" porta_ssh "publicar $d1 $(commit 1) 7;id"
codigo 2 "recusa segunda linha" porta_ssh $'versao\nid'

titulo "Destino do backup"
codigo 1 "destino que deixa trocar ou apagar é recusado" "$bin/backup.sh" conferir-destino
codigo 4 "e bloqueia a publicação" publicar 1
porta_dav="$((porta + 1))"
porta_guarda="$((porta + 2))"
rclone serve webdav "$externo" --addr "127.0.0.1:$porta_dav" > "$pasta/dav.log" 2>&1 &
servidor=$!
cat > "$pasta/guarda.caddy" << E
{
	admin off
	auto_https off
}
http://127.0.0.1:$porta_guarda {
	bind 127.0.0.1
	@apagar method DELETE MOVE
	respond @apagar 403
	@trocar {
		method PUT
		file {
			root $externo
			try_files {path}
		}
	}
	respond @trocar 403
	reverse_proxy 127.0.0.1:$porta_dav
}
E
docker run -d --name "$nome-guarda" --network host --memory 64m -v "$pasta/guarda.caddy:/etc/caddy/Caddyfile:ro" \
  -v "$externo:$externo:ro" "$caddy" > /dev/null
printf '[copia]\ntype = webdav\nvendor = other\nurl = http://127.0.0.1:%s\n' "$porta_guarda" > "$horto/rclone.conf"
trocar_env BACKUP_DESTINO copia:horto
for _ in $(seq 30); do
  if curl -s -o /dev/null "http://127.0.0.1:$porta_guarda/"; then break; fi
  sleep 1
done
codigo 0 "destino que recusa trocar e apagar é aceito" "$bin/backup.sh" conferir-destino
externo="$externo/horto"

titulo "1. Primeira instalação em banco vazio"
codigo 3 "banco vazio pede confirmação das migrations" publicar 1
ultima="$(sed -n 's/.*confirmar_migration=//p' "$pasta/saida" | head -n 1)"
confere "o site não subiu sem confirmação" test -z "$(docker ps -q --filter "name=^$nome-app-1$")"
codigo 0 "publicação com a confirmação $ultima" publicar 1 "$ultima"
confere "versão 1 no ar" igual "$(no_ar)" "$(curto 1)"
confere "o site lê e grava" app_sql "UPDATE loja SET versao = versao WHERE id = 0"
codigo 1 "o usuário do site não cria tabela" app_sql "CREATE TABLE invasao (id INT)"
codigo 1 "o usuário do site não apaga tabela" app_sql "DROP TABLE pedido"
codigo 1 "o usuário do site não altera o histórico das migrations" app_sql "DELETE FROM flyway_schema_history"
confere "usuário sem privilégio" igual "$(docker exec "$nome-app-1" id -u)" 10001
codigo 1 "sistema de arquivos só leitura" docker exec "$nome-app-1" sh -c 'touch /app/x 2> /dev/null || exit 1'

if [ -n "${ENSAIO_SO_SAUDE:-}" ]; then
  memoria app mysql
  titulo "Só a primeira instalação: $total conferências"
  exit 0
fi

titulo "Proxy e vizinho"
cp -R "$raiz/infra/proxy" "$proxy"
# A única diferença para o Caddyfile de verdade: certificados internos, de teste.
sed -i '0,/^{$/s//{\n\tlocal_certs\n\tskip_install_trust/' "$proxy/Caddyfile"
cat > "$proxy/sites/vizinho.caddy" << 'E'
vizinho.example.net {
	reverse_proxy vizinho-app:8080
}
E
cat > "$proxy/ensaio.yml" << E
services:
  caddy:
    ports: !reset []
    networks: [horto, vizinho]
networks:
  vizinho:
    external: true
    name: $nome-vizinho
E
docker network create "$nome-vizinho" > /dev/null
docker run -d --name "$nome-vizinho" --network "$nome-vizinho" --network-alias vizinho-app --memory 64m "$caddy" \
  caddy respond --listen :8080 --body 'resposta do vizinho' > /dev/null
vizinho="$(docker inspect -f '{{.State.StartedAt}}' "$nome-vizinho")"
# O nome do projeto do proxy também começa com o nome do ensaio.
do_proxy() { REDE_BORDA="$nome-borda" docker compose -p "$nome-proxy" -f "$proxy/compose.yml" -f "$proxy/ensaio.yml" "$@"; }
do_proxy up -d > "$pasta/saida" 2>&1 || { cat "$pasta/saida"; falhou "o proxy não subiu"; }
ip="$(docker inspect -f "{{(index .NetworkSettings.Networks \"$nome-borda\").IPAddress}}" "$nome-proxy-caddy-1")"
for _ in $(seq 30); do
  if docker exec "$nome-proxy-caddy-1" cat /data/caddy/pki/authorities/local/root.crt > "$pasta/raiz.crt" 2> /dev/null; then break; fi
  sleep 1
done
# Acessa pelo proxy, com o nome certo e conferindo o certificado.
abrir() { # <endereço> <caminho> [opções do curl]
  curl -sS --max-time 30 --resolve "$1:443:$ip" --resolve "$1:80:$ip" --cacert "$pasta/raiz.crt" "${@:3}" "https://$1$2"
}
situacao_http() { abrir "$1" "$2" -o /dev/null -w '%{http_code}' "${@:3}"; }
chamar() { # <endereço> <método> <caminho> [opções do curl]; guarda cookies por endereço
  local pote="$pasta/cookies-$1" ficha
  touch "$pote"
  ficha="$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$pote")"
  abrir "$1" "$3" -b "$pote" -c "$pote" -X "$2" -H "X-XSRF-TOKEN: $ficha" "${@:4}"
}
json=(-H 'Content-Type: application/json' -d)
admin="admin.$base_enderecos"
painel="painel.$base_enderecos"

entrar() { # <endereço> <e-mail> <senha>
  chamar "$1" GET /api/acesso/eu > /dev/null
  chamar "$1" POST /api/acesso/entrar "${json[@]}" "$(jq -n --arg e "$2" --arg s "$3" '{email: $e, senha: $s}')"
}
entrar "$admin" admin@example.com "$(da_senha ADMIN_SENHA_INICIAL)" > "$pasta/saida"
confere "o administrador entra, por HTTPS" tem '.email or .papel or .nome'
criar_horto() { # <endereço> <nome>
  chamar "$admin" POST /api/admin/hortos "${json[@]}" "$(jq -n --arg s "$1" --arg n "$2" '{nome: $n, cidade: "Centro",
    whatsapp: "5500900000001", email: ($s + "@example.com"), slug: $s, modelo: "PETALA", cores: {fundo: "#faf5e6",
    papel: "#fffdf6", faixa: "#e1ebd3", botao: "#c3d8ae", preco: "#4d693b", texto: "#463729", contorno: "#b58e62", abertura: "#463729"}}')"
}
criar_horto primeiro "Horto Primeiro" > "$pasta/primeiro.json"
criar_horto segundo "Horto Segundo" > "$pasta/segundo.json"
id="$(jq -r .horto.id "$pasta/primeiro.json")"
confere "dois hortos criados" test "$id" != null -a "$(jq -r .horto.id "$pasta/segundo.json")" != null
provisoria="$(jq -r .senhaProvisoria "$pasta/primeiro.json")"
nova="$(openssl rand -hex 12)"
entrar "$painel" primeiro@example.com "$provisoria" > /dev/null
chamar "$painel" PUT /api/acesso/senha "${json[@]}" "$(jq -n --arg a "$provisoria" --arg n "$nova" '{senhaAtual: $a, senhaNova: $n}')" > /dev/null
foto="$(chamar "$painel" POST /api/painel/midia -F "arquivo=@$raiz/backend/src/main/resources/db/demo/fotos/rosas.jpg;type=image/jpeg" | jq -r .id)"
confere "foto enviada pelo proxy, com sistema só leitura" test "${#foto}" -eq 22
criar_produto() { # <nome> <foto>
  chamar "$painel" POST /api/painel/produtos "${json[@]}" "$(jq -n --arg n "$1" --arg f "$2" '{nome: $n, categoria: "VASOS",
    precoCentavos: 3990, descricao: null, tamanho: null, cuidados: null, fotoId: $f,
    ocasioes: [], luz: [], cor: null, versao: null}')"
}
criar_produto "Rosas do ensaio" "$foto" > "$pasta/saida"
confere "produto criado" tem .id

titulo "6. Endereços pelo proxy"
da_loja() { abrir "$1" /api/publico/loja | jq -r .nome; }
confere "primeiro horto" igual "$(da_loja "primeiro.$base_enderecos")" "Horto Primeiro"
confere "segundo horto" igual "$(da_loja "segundo.$base_enderecos")" "Horto Segundo"
confere "a foto abre no site" igual "$(situacao_http "primeiro.$base_enderecos" "/midia/$foto/pequena")" 200
confere "a foto não abre no outro horto" igual "$(situacao_http "segundo.$base_enderecos" "/midia/$foto/pequena")" 404
abrir "primeiro.$base_enderecos" / -D "$pasta/cabecalhos" -o "$pasta/pagina.html"
confere "a página é do horto" grep -q '<title>Horto Primeiro</title>' "$pasta/pagina.html"
confere "a página pede para conferir a versão" grep -qi '^cache-control: no-cache' "$pasta/cabecalhos"
arquivo="$(grep -oE '/assets/[^"]+\.js' "$pasta/pagina.html" | head -n 1)"
abrir "primeiro.$base_enderecos" "$arquivo" -D "$pasta/cabecalhos" -o /dev/null
confere "arquivo com hash vale 1 ano" grep -qi '^cache-control: .*max-age=31536000' "$pasta/cabecalhos"
chamar "$admin" PUT "/api/admin/hortos/$id/dominio" "${json[@]}" '{"dominio": "flores.example.net"}' > /dev/null
# Nome que não existe: só há resposta se a consulta sair para a internet. O site espera até 3 s por vez.
for _ in $(seq 5); do
  chamar "$admin" POST "/api/admin/hortos/$id/dominio/verificar" > "$pasta/saida"
  if tem '.verificacao.situacao != "SEM_RESPOSTA"'; then break; fi
done
confere "o site consulta o DNS de fora, pela borda" igual "$(jq -r .verificacao.situacao "$pasta/saida")" SEM_REGISTRO
raiz_sql "UPDATE loja_dominio SET status = 'ATIVO', verificado_em = UTC_TIMESTAMP(6)"
for _ in $(seq 45); do
  if [ "$(da_loja flores.example.net 2> /dev/null || true)" = "Horto Primeiro" ]; then break; fi
  sleep 1
done
confere "domínio próprio, com certificado" igual "$(da_loja flores.example.net)" "Horto Primeiro"
confere "o endereço antigo leva ao domínio próprio" igual \
  "$(abrir "primeiro.$base_enderecos" / -o /dev/null -w '%{http_code} %{redirect_url}')" "308 https://flores.example.net/"
codigo 35 "endereço desconhecido fica sem certificado" abrir ninguem.example.org /
codigo 35 "horto que não existe fica sem certificado" abrir "naoexiste.$base_enderecos" /
confere "a pergunta do certificado não é pública" igual \
  "$(situacao_http "$admin" "/interno/endereco-permitido?domain=$admin")" 404
confere "a saúde não é pública" igual "$(situacao_http "$admin" /interno/health)" 404
confere "HTTP leva ao HTTPS" igual "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' \
  --resolve "$admin:80:$ip" "http://$admin/x")" "308 https://$admin/x"
head -c 6400000 /dev/zero > "$pasta/grande"
confere "corpo acima de 6 MB é recusado" igual "$(chamar "$painel" POST /api/painel/midia -o /dev/null -w '%{http_code}' \
  -F "arquivo=@$pasta/grande;type=image/jpeg")" 413
confere "o vizinho responde no próprio endereço" igual "$(abrir vizinho.example.net /)" "resposta do vizinho"
confere "o Horto não capturou o caminho do vizinho" igual "$(abrir vizinho.example.net /api/versao)" "resposta do vizinho"
dados() { raiz_sql "SELECT CONCAT((SELECT COUNT(*) FROM loja), '/', (SELECT COUNT(*) FROM produto), '/', (SELECT COUNT(*) FROM midia))"; }
confere "dados do ensaio no banco" igual "$(dados)" 2/1/1
tem_ensaio() { raiz_sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'horto' AND table_name = 'ensaio'"; }

titulo "2. Publicação com migration"
banco_antes="$(docker inspect -f '{{.State.StartedAt}}' "$nome-mysql-1")"
codigo 3 "sem confirmação, para" publicar 2
codigo 3 "confirmação errada, para" publicar 2 899
confere "nada mudou no banco" igual "$(tem_ensaio)" 0
confere "versão 1 continua no ar" igual "$(no_ar)" "$(curto 1)"
APP_IMAGEM=nada:nada PROJETO=outro codigo 0 "com a versão certa, segue; ignora variáveis de fora" publicar 2 900
confere "a tabela nova existe" igual "$(tem_ensaio)" 1
confere "e o site grava nela" app_sql "INSERT INTO ensaio VALUES (1); DELETE FROM ensaio"
confere "versão 2 no ar" igual "$(no_ar)" "$(curto 2)"
confere "o banco não reiniciou" igual "$(docker inspect -f '{{.State.StartedAt}}' "$nome-mysql-1")" "$banco_antes"

titulo "Pedidos inválidos e trava"
codigo 2 "digest inválido" "$bin/publicar.sh" publicar sha256:abc "$(commit 1)"
codigo 2 "migration com comando escondido" "$bin/publicar.sh" publicar "$d1" "$(commit 1)" '1;id'
codigo 2 "ação desconhecida" "$bin/publicar.sh" apagar
codigo 1 "imagem de outro commit" "$bin/publicar.sh" publicar "$d1" "$(commit 2)"
exec 8> "$horto/estado/trava"
flock 8
codigo 7 "outra operação em andamento" publicar 1
exec 8>&-

titulo "3. Versão que não fica saudável"
codigo 5 "volta sozinha" publicar 3
confere "a saída, que vai ao GitHub, não tem o registro do site" test -z "$(grep 'defeito de ensaio' "$pasta/saida" || true)"
confere "versão 2 no ar de novo" igual "$(no_ar)" "$(curto 2)"
confere "os dados continuam lá" igual "$(dados)" 2/1/1

titulo "4. Volta pedida à mão"
codigo 0 "voltar" "$bin/publicar.sh" voltar
confere "versão 1 no ar" igual "$(no_ar)" "$(curto 1)"
confere "voltar não mexe no banco" igual "$(tem_ensaio) $(dados)" "1 2/1/1"
codigo 0 "voltar de novo desfaz a volta" "$bin/publicar.sh" voltar
confere "versão 2 no ar" igual "$(no_ar)" "$(curto 2)"
codigo 0 "mostra a versão" "$bin/publicar.sh" versao
confere "com a data do último backup bom" grep -q '^último backup bom: 20' "$pasta/saida"
confere "sem aviso, porque está em dia" test -z "$(grep AVISO "$pasta/saida" || true)"
touch -d '3 days ago' "$horto/estado/backup-ok"
codigo 0 "mostra a versão, com backup de 3 dias" "$bin/publicar.sh" versao
confere "avisa que está atrasado" grep -q '^AVISO: o backup está ATRASADO' "$pasta/saida"

titulo "5. Backup e restauração"
sleep 1 # nome diferente do backup anterior
codigo 0 "backup diário" "$bin/backup.sh" diario
copia="$(find "$externo" -mindepth 1 -maxdepth 1 -name '*-diario' -printf '%f\n' | sort | tail -n 1)"
confere "a cópia não tem conteúdo aberto" test -z "$(find "$externo/$copia" -name '*.gz')"
confere "o banco está criptografado" igual "$(head -c 18 "$externo/$copia/banco.sql.gz.age")" age-encryption.org
confere "as contagens são as do banco" grep -qx 'produto|1' "$externo/$copia/contagens.txt"
confere "a cópia tem as fotos" test "$(age -d -i "$pasta/chave.txt" "$externo/$copia/fotos.tar.gz.age" | tar -tz | grep -c "$foto-")" -eq 3
confere "na VPS ficam no máximo 3 cópias" test "$(find "$horto/backups" -mindepth 1 -maxdepth 1 | wc -l)" -le 3
touch -d '3 days ago' "$horto/estado/backup-ok"
docker stop "$nome-guarda" > /dev/null
codigo 4 "armazenamento fora do ar bloqueia a publicação" publicar 1
confere "e a publicação avisa que o backup está atrasado" grep -q '^AVISO: o backup está ATRASADO' "$pasta/saida"
docker start "$nome-guarda" > /dev/null

if command -v pwsh > /dev/null; then
  codigo 0 "testar-restauracao.ps1 aprova a cópia" pwsh -NoProfile -File "$raiz/scripts/testar-restauracao.ps1" \
    -Pasta "$externo/$copia" -ChavePrivada "$pasta/chave.txt"
  sed -n 's/^/        /p' "$pasta/saida" | tail -n 5
else
  echo "  AVISO sem pwsh: testar-restauracao.ps1 NÃO foi ensaiado aqui"
fi

# Outra cópia, agora com uma foto que o banco cita e não existe: 2 arquivos, pequena e grande.
raiz_sql "INSERT INTO midia (id, loja_id, tipo, formato, largura, altura, bytes, criada_em)
  SELECT 'ensaio-foto-que-falta0', loja_id, tipo, formato, largura, altura, bytes, criada_em FROM midia WHERE id = '$foto'"
codigo 0 "backup com foto faltando" "$bin/backup.sh" diario
copia="$(find "$externo" -mindepth 1 -maxdepth 1 -name '*-diario' -printf '%f\n' | sort | tail -n 1)"

# Faz o papel do PC: abre a cópia e manda cada parte para a fila que restaurar.sh mostra em "PASTA:".
restaurar() { # <pasta da cópia no PC> <argumentos...>
  local origem="$1" filas="" resultado=0 trabalho parte
  shift
  "$bin/restaurar.sh" "$@" > "$pasta/restauracao" 2>&1 < /dev/null &
  trabalho=$!
  for _ in $(seq 180); do
    filas="$(sed -n 's/^PASTA: //p' "$pasta/restauracao")"
    if [ -n "$filas" ] || ! kill -0 "$trabalho" 2> /dev/null; then break; fi
    sleep 1
  done
  if [ -n "$filas" ]; then
    for parte in fotos:fotos.tar.gz banco:banco.sql.gz; do
      { age -d -i "$pasta/chave.txt" "$origem/${parte#*:}.age" | head -c "${CORTAR_EM:-999999999}" \
        | timeout 120 sh -c "cat > '$filas/${parte%%:*}'"; } || break
    done
  fi
  wait "$trabalho" || resultado=$?
  cat "$pasta/restauracao"
  return "$resultado"
}
raiz_sql "UPDATE produto SET nome = 'Depois do backup'"
docker exec "$nome-app-1" sh -c "rm /midia/*/$foto-*"
confere "a foto sumiu" igual "$(situacao_http flores.example.net "/midia/$foto/grande")" 404
codigo 2 "recusa nome com .." "$bin/restaurar.sh" "../$copia" CONFIRMO
codigo 2 "sem CONFIRMO não restaura" "$bin/restaurar.sh" "$copia"
CORTAR_EM=300 codigo 1 "recusa envio cortado" restaurar "$externo/$copia" "$copia" CONFIRMO
mv "$horto/estado/somas" "$pasta/somas"
codigo 1 "VPS que não fez a cópia pede o hash" restaurar "$externo/$copia" "$copia" CONFIRMO
confere "nada foi trocado até aqui" igual "$(raiz_sql 'SELECT nome FROM produto')" "Depois do backup"
soma="$(sha256sum < "$externo/$copia/SHA256SUMS" | cut -d ' ' -f 1)"
codigo 0 "restaura com o hash informado" restaurar "$externo/$copia" "$copia" CONFIRMO --soma "$soma"
confere "a última linha conta as fotos que faltam" grep -q '^AVISO: faltam 2 arquivos de foto' <<< "$(tail -n 1 "$pasta/saida")"
codigo 1 "o histórico das migrations continua protegido" app_sql "DELETE FROM flyway_schema_history"
confere "os dados do backup voltaram" igual "$(raiz_sql 'SELECT nome FROM produto')" "Rosas do ensaio"
confere "contagens iguais" igual "$(dados)" 2/1/2
confere "a foto voltou" igual "$(situacao_http flores.example.net "/midia/$foto/grande")" 200
confere "o banco de antes ficou guardado" igual "$(raiz_sql "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name LIKE 'horto\\_antes\\_%'")" 1
confere "os logins antigos não valem" igual "$(chamar "$painel" GET /api/acesso/eu -o /dev/null -w '%{http_code}')" 401
confere "a separação entre hortos continua no banco" test "$(raiz_sql "SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema = 'horto' AND unique_constraint_schema = 'horto'")" -ge 6
confere "nenhuma cópia externa foi apagada" test "$(find "$externo" -name SHA256SUMS | wc -l)" -gt 3

titulo "Registros do proxy"
segredo="valor-$(openssl rand -hex 8)"
abrir "$admin" "/x?ficha=$segredo" -H "Authorization: Bearer $segredo" -H "Cookie: a=$segredo" -H "Referer: https://a/?$segredo" -o /dev/null
docker stop "$nome-app-1" > /dev/null
confere "com o site parado, o Horto responde 502" igual "$(situacao_http "$admin" "/y?ficha=$segredo")" 502
confere "e o vizinho continua no ar" igual "$(abrir vizinho.example.net /)" "resposta do vizinho"
docker start "$nome-app-1" > /dev/null
docker logs "$nome-proxy-caddy-1" > "$pasta/proxy.log" 2>&1
confere "as visitas aparecem sem a parte depois de ?" grep -q '"uri":"/x"' "$pasta/proxy.log"
confere "o erro 502 também" grep -q '"uri":"/y"' "$pasta/proxy.log"
confere "sem segredo da URL, do cookie ou da autorização" test -z "$(grep -F "$segredo" "$pasta/proxy.log" || true)"
confere "sem IP do visitante" test -z "$(grep -E '"(remote_ip|client_ip|remote_port)"|"User-Agent"' "$pasta/proxy.log" || true)"

titulo "7. Isolamento"
# shellcheck disable=SC2046 # um argumento por contêiner
confere "nenhuma porta do banco ou do site aberta" test -z "$(docker inspect -f '{{range $p, $h := .HostConfig.PortBindings}}{{$p}}{{end}}' \
  $(docker ps -q --filter "label=com.docker.compose.project=$nome") | tr -d '\n')"
confere "o banco não está na borda" igual \
  "$(docker inspect -f '{{range $n, $x := .NetworkSettings.Networks}}{{$n}} {{end}}' "$nome-mysql-1")" "${nome}_interna "
confere "o vizinho não alcança o site nem o banco" test -z \
  "$(docker exec "$nome-vizinho" sh -c 'getent hosts horto-app mysql' || true)"
confere "o vizinho não reiniciou" igual "$(docker inspect -f '{{.State.StartedAt}} {{.State.Running}}' "$nome-vizinho")" "$vizinho true"
confere "o vizinho continua respondendo" igual "$(abrir vizinho.example.net /)" "resposta do vizinho"
sed -n 's/^[A-Z_]*SENHA[A-Z_]*=\(.*\)$/\1/p' "$horto/.env" > "$pasta/segredos"
printf '%s\n%s\n' "$provisoria" "$nova" >> "$pasta/segredos"
for servico in app mysql; do docker logs "$nome-$servico-1" > "$pasta/$servico.log" 2>&1; done
confere "nenhuma senha nos registros" test -z \
  "$(grep -rlFf "$pasta/segredos" "$horto/estado" "$pasta/app.log" "$pasta/mysql.log" "$pasta/proxy.log" || true)"

memoria app mysql proxy-caddy

titulo "Tudo certo: $total conferências"
