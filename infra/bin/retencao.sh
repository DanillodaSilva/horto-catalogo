# shellcheck shell=bash
# Reconhece as cópias do Horto pelo nome, para limpar só as da VPS.
# Fora da VPS, quem apaga as antigas é o provedor, com regra própria: docs/PUBLICAR.md, passo 7.
so_nossos() { grep -E '^horto-[0-9]{8}T[0-9]{6}Z-(diario|publicacao|restauracao)$' || true; }
