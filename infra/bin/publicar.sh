#!/usr/bin/env bash
# Publica ou volta a versão do Horto. Único programa que o usuário de publicação consegue chamar.
#
#   publicar.sh publicar <sha256:...> <commit> [migration confirmada]
#   publicar.sh voltar
#   publicar.sh versao
#
# Entrada padrão de "publicar": o token do registro de imagens (uma linha; vazia se não precisar).
# Saída: 0 certo; 1 falhou e a versão que estava no ar continua; 2 pedido inválido;
# 3 há migration sem confirmação; 4 backup falhou; 5 versão com defeito, voltou sozinho;
# 6 versão com defeito e a volta também falhou; 7 outra operação em andamento.
# shellcheck source-path=SCRIPTDIR source=comum.sh
. "$(dirname "$(readlink -f "$0")")/comum.sh"

# Uso interno: a segunda chamada, que faz o trabalho separada de quem pediu.
trabalho=""
if [ "${1:-}" = --trabalho ]; then trabalho=1; shift; fi

acao="${1:-}"
digest="${2:-}"
commit="${3:-}"
confirmada="${4:-}"

# Confere tudo de novo: quem chama pode ser a internet.
case "$acao:$#" in
  publicar:3 | publicar:4)
    [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || parar 2 "Digest inválido."
    [[ "$commit" =~ ^[0-9a-f]{40}$ ]] || parar 2 "Commit inválido."
    [[ "$confirmada" =~ ^([0-9]{1,6}(\.[0-9]{1,6}){0,2})?$ ]] || parar 2 "Migration inválida."
    ;;
  voltar:1 | versao:1) ;;
  *) parar 2 "Uso: publicar <digest> <commit> [migration] | voltar | versao" ;;
esac

preparar

if [ "$acao" = versao ]; then
  for qual in atual anterior; do
    if [ -f "$ESTADO/$qual.env" ]; then
      dizer "$qual: $(campo "$ESTADO/$qual.env" APP_COMMIT)"
    else
      dizer "$qual: nenhuma"
    fi
  done
  if app_ligado; then dizer "site: ligado"; else dizer "site: parado"; fi
  ultimo_backup
  exit 0
fi

ler_token() { # [segundos]; deixa em $token
  token=""
  IFS= read -r -t "${1:-30}" -n 2049 token || true
  [ "${#token}" -le 2048 ] || parar 1 "O token do registro é grande demais."
  [[ "$token" =~ ^[A-Za-z0-9._~+/=-]*$ ]] || parar 1 "O token do registro tem caracteres inválidos."
}

# O trabalho roda em outra sessão: se a conexão cair no meio, ele termina assim mesmo.
if [ -z "$trabalho" ]; then
  token=""
  if [ "$acao" = publicar ]; then ler_token 30; fi
  registro="$ESTADO/registros/$(date -u +%Y%m%dT%H%M%SZ)-$acao-$$.log"
  : > "$registro"
  setsid "$BASE/bin/publicar.sh" --trabalho "$@" < <(printf '%s\n' "$token") > "$registro" 2>&1 &
  filho=$!
  unset token
  tail -n +1 --pid="$filho" -f "$registro" &
  acompanhamento=$!
  codigo=0
  wait "$filho" || codigo=$?
  wait "$acompanhamento" || true
  exit "$codigo"
fi

historico() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> "$ESTADO/historico.log"; }

# Troca o site para estado/<versão>.env. O banco não é tocado.
trocar() { # <atual|nova|anterior>
  VERSAO="$1" compose up -d --no-deps --force-recreate app || return 1
  VERSAO="$1" esperar_app "$(campo "$ESTADO/$1.env" APP_COMMIT)"
}

# O registro do site fica só na VPS: a saída deste programa aparece no GitHub, em repositório público.
guardar_registros() {
  local arquivo
  arquivo="$ESTADO/registros/$(date -u +%Y%m%dT%H%M%SZ)-site-$$.log"
  compose logs --no-color --no-log-prefix --tail 200 app > "$arquivo" 2>&1 || true
  chmod 600 "$arquivo"
  dizer "Últimas linhas do site, só na VPS: $arquivo"
}

# Depois de uma troca ruim, põe no ar o que está em estado/atual.env.
desfazer() {
  guardar_registros
  if [ ! -f "$ESTADO/atual.env" ]; then
    VERSAO=nova compose stop app || true
    historico "$acao FALHOU $commit, sem versão anterior"
    parar 6 "A versão tem defeito e não existe versão anterior. O site ficou parado."
  fi
  dizer "Voltando para a versão que estava no ar."
  if trocar atual; then
    historico "$acao FALHOU $commit, voltou sozinho"
    parar 5 "A versão tem defeito. A que estava no ar foi recolocada e está saudável."
  fi
  historico "$acao FALHOU $commit, a volta também falhou"
  parar 6 "A versão tem defeito e a volta também falhou. Veja docs/PUBLICAR.md, se o site cair."
}

travar

if [ "$acao" = voltar ]; then
  [ -f "$ESTADO/anterior.env" ] || parar 1 "Não existe versão anterior para voltar."
  imagem="$(campo "$ESTADO/anterior.env" APP_IMAGEM)"
  commit="$(campo "$ESTADO/anterior.env" APP_COMMIT)"
  docker image inspect "$imagem" > /dev/null 2>&1 || parar 1 "A imagem anterior não está mais nesta máquina."
  dizer "Voltando para $commit. O banco não muda."
  trocar anterior || desfazer
  cp "$ESTADO/atual.env" "$ESTADO/nova.env"
  mv "$ESTADO/anterior.env" "$ESTADO/atual.env"
  mv "$ESTADO/nova.env" "$ESTADO/anterior.env"
  historico "voltar OK $commit"
  dizer "Pronto. No ar: $commit"
  exit 0
fi

ler_token 30
# A imagem vem sempre do repositório do .env; de fora, só o digest.
repositorio="$(valor IMAGEM_REPOSITORIO)"
[[ "$repositorio" =~ ^[a-z0-9][a-z0-9.:/_-]+$ ]] || parar 1 "IMAGEM_REPOSITORIO inválido no .env."
imagem="$repositorio@$digest"

dizer "1/7 Conferindo configuração e espaço em disco"
if [ -f "$ESTADO/atual.env" ]; then ultimo_backup; fi
compose --profile ferramentas config -q || parar 1 "O .env ou o compose.prod.yml tem erro."
# Sem isto, quem invadisse a VPS apagaria também as cópias de fora.
destino="$(valor BACKUP_DESTINO)"
if [ -z "$destino" ] || [ "$(cat "$ESTADO/destino-conferido" 2> /dev/null || true)" != "$destino" ]; then
  parar 4 "Falta provar que o destino do backup não deixa apagar cópias. Na VPS: backup.sh conferir-destino"
fi
minimo="$(valor ESPACO_MINIMO_MB 3000)"
[[ "$minimo" =~ ^[0-9]+$ ]] || parar 1 "ESPACO_MINIMO_MB inválido no .env."
for pasta in "$BASE" "$(docker info -f '{{.DockerRootDir}}')"; do
  [ -d "$pasta" ] || continue
  livre="$(df -Pm "$pasta" | awk 'NR == 2 { print $4 }')"
  [ "$livre" -ge "$minimo" ] || parar 1 "Pouco espaço em disco: $livre MB livres, precisa de $minimo MB."
done

dizer "2/7 Baixando a imagem"
credencial=""
apagar_credencial() {
  # Só a pasta temporária criada logo abaixo, dentro de estado/.
  if [ -n "$credencial" ] && [[ "$credencial" =~ ^"$ESTADO"/\.credencial\.[A-Za-z0-9]{6}$ ]] \
    && [ -d "$credencial" ] && [ ! -L "$credencial" ]; then
    rm -r -- "$credencial"
  fi
  credencial=""
}
trap apagar_credencial EXIT
credencial="$(mktemp -d "$ESTADO/.credencial.XXXXXX")"
if [ -n "$token" ]; then
  printf '%s' "$token" | DOCKER_CONFIG="$credencial" docker login "${repositorio%%/*}" -u publicacao --password-stdin > /dev/null 2>&1 \
    || parar 1 "O registro de imagens recusou o acesso."
fi
unset token
DOCKER_CONFIG="$credencial" docker pull -q "$imagem" > /dev/null || parar 1 "Não foi possível baixar a imagem."
apagar_credencial
revisao="$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$imagem")"
[ "$revisao" = "$commit" ] || parar 1 "A imagem não é do commit pedido."
printf 'APP_IMAGEM=%s\nAPP_COMMIT=%s\n' "$imagem" "$commit" > "$ESTADO/nova.env"

dizer "3/7 Procurando migrations pendentes"
ligar_banco || parar 1 "O banco não ficou pronto."
if ! pendentes="$(VERSAO=nova compose run --rm -T --no-deps migrar pendentes < /dev/null 2> "$ESTADO/registros/migrar.log")"; then
  parar 1 "Não foi possível conferir as migrations. Detalhes só na VPS: $ESTADO/registros/migrar.log"
fi
pendentes="$(sed -n 's/^PENDENTE //p' <<< "$pendentes")"
if [ -n "$pendentes" ]; then
  ultima="$(tail -n 1 <<< "$pendentes" | cut -d ' ' -f 1)"
  dizer "Migrations pendentes:"
  dizer "$pendentes"
  if [ "$confirmada" != "$ultima" ]; then
    if [ -n "$confirmada" ]; then erro "A confirmação digitada ($confirmada) não é a última pendente."; fi
    parar 3 "Nada foi alterado. Para aplicar, publique de novo com confirmar_migration=$ultima"
  fi
else
  dizer "Nenhuma."
fi

dizer "4/7 Fazendo backup"
"$BASE/bin/backup.sh" publicacao < /dev/null || parar 4 "O backup falhou. Nada foi publicado."

dizer "5/7 Aplicando migrations"
if [ -n "$pendentes" ]; then
  VERSAO=nova compose run --rm -T --no-deps migrar migrar < /dev/null > "$ESTADO/registros/migrar.log" 2>&1 \
    || parar 1 "A migration falhou. O site não foi trocado. Detalhes só na VPS: $ESTADO/registros/migrar.log"
else
  dizer "Nada a aplicar."
fi
banco MYSQL_ROOT_SENHA bash /banco/permissoes.sh < /dev/null \
  || parar 1 "Não foi possível dar as permissões do banco. O site não foi trocado."

dizer "6/7 Trocando o site e conferindo a saúde"
trocar nova || desfazer

dizer "7/7 Guardando a versão anterior"
if [ -f "$ESTADO/atual.env" ] && ! cmp -s "$ESTADO/atual.env" "$ESTADO/nova.env"; then
  mv "$ESTADO/atual.env" "$ESTADO/anterior.env"
fi
mv "$ESTADO/nova.env" "$ESTADO/atual.env"
historico "publicar OK $commit"
dizer "Pronto. No ar: $commit"
