# shellcheck shell=bash
# Quais cópias guardar: a mais nova de cada um dos 14 últimos dias e de cada um dos 3 últimos meses com cópia.
# Nada com menos de 48 horas sai. Recebe os nomes na entrada padrão. AGORA (segundos) só existe para testes.

so_nossos() { grep -E '^horto-[0-9]{8}T[0-9]{6}Z-(diario|publicacao|restauracao)$' || true; }

a_apagar() {
  local agora nome data momento dia mes guardar
  local -A dias=() meses=()
  agora="${AGORA:-$(date -u +%s)}"
  while read -r nome; do
    data="${nome:6:4}-${nome:10:2}-${nome:12:2} ${nome:15:2}:${nome:17:2}:${nome:19:2}"
    # Nome que não vira data nunca é apagado.
    momento="$(date -u -d "$data" +%s 2> /dev/null)" || continue
    read -r dia mes <<< "$(date -u -d "$data" '+%F %Y-%m')"
    guardar=""
    if [ $((agora - momento)) -lt 172800 ]; then guardar=1; fi
    if [ -z "${dias[$dia]:-}" ] && [ "${#dias[@]}" -lt 14 ]; then dias[$dia]=1; guardar=1; fi
    if [ -z "${meses[$mes]:-}" ] && [ "${#meses[@]}" -lt 3 ]; then meses[$mes]=1; guardar=1; fi
    if [ -z "$guardar" ]; then printf '%s\n' "$nome"; fi
  done < <(so_nossos | sort -r)
}
