# Design do Horto

Catálogo online de floriculturas e hortos de bairro. Quem compra chega pelo Instagram, no celular.

**O guia completo é [`docs/design.md`](docs/design.md):** cores, letras, medidas, textos, animações, os seis estilos, painel e administração. Este arquivo é só o resumo. Em caso de diferença, vale o guia; nos dados e nas rotas, vale `docs/contratos.md`.

## Em resumo

- **Lojas:** seis estilos, cada um com composição e animação próprias: PETALA, MATA, CORES, TRACO, NOITE e RODA. O visual foi aprovado pelo dono em uma simulação.
- **Quem muda:** só a administração geral (estilo, 8 cores, letra, cantos, capa, logo e textos).
- **Cores:** fundo, cartões, faixas, botões, botão com o mouse, textos, divisórias e abertura. O texto sobre cada cor é calculado, e o editor não salva com contraste abaixo de 4,5.
- **Letras:** títulos na letra da loja (Gilda Display, Cormorant Infant, Bellota, Italiana, Quicksand, Poiret One, Tilt Neon ou Shrikhand); o resto em Nunito. Caveat só no bilhete do PETALA.
- **Movimento:** três níveis (completo, leve e sem movimento). Ver a seção 1.4 do guia.
- **Painel e administração:** visual de gestão próprio, igual para todos os hortos.

## Sempre

- Toque de no mínimo 44 px, foco visível e rótulo nos campos.
- Nenhuma ação espera a animação para acontecer.
- Sem depoimento, nota, prazo ou promessa que a loja não cadastrou.

Os valores vivem em `frontend/src/tema/`, `frontend/src/estilos/` e em cada pasta de `frontend/src/loja/estilos/`.
