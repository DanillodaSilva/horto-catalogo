#!/usr/bin/env bash
# Liga ou para os serviços. Só root, à mão. Nada aqui apaga dados.
#   servicos.sh ligar      o banco, e o site se já foi publicado
#   servicos.sh parar      os dois
#   servicos.sh situacao   mostra o estado e a idade do último backup
# shellcheck source-path=SCRIPTDIR source=comum.sh
. "$(dirname "$(readlink -f "$0")")/comum.sh"
preparar
case "${1:-}" in
  ligar)
    travar
    lista=(mysql)
    if [ -f "$ESTADO/atual.env" ]; then lista+=(app); fi
    compose up -d --wait --wait-timeout 300 "${lista[@]}"
    ;;
  parar)
    travar
    compose stop
    ;;
  situacao)
    compose ps -a
    if [ -f "$ESTADO/backup-ok" ]; then
      dizer "Último backup certo há $((($(date +%s) - $(stat -c %Y "$ESTADO/backup-ok")) / 3600)) horas."
    else
      dizer "Nenhum backup feito ainda."
    fi
    ;;
  *) parar 2 "Uso: servicos.sh ligar | parar | situacao" ;;
esac
