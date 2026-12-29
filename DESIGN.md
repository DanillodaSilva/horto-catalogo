# Design do Horto

Catálogo online de floriculturas e hortos de bairro. Quem compra chega pelo Instagram, no celular. O visual é claro, limpo e delicado, e lembra natureza. As telas, com medidas e textos, estão em `docs/design.md`. Os valores vivem em `frontend/src/estilos/`.

Origem: simulação e design system aprovados pelo dono do produto. Se uma regra geral contrariar a tela aprovada, vale a tela aprovada.

## Cores

Cada loja tem 7 cores. O painel, o admin, a página neutra e o 404 usam sempre a combinação Jardim.

| Variável | Utilitário | Nome no editor | Uso |
|---|---|---|---|
| `--fundo` | `bg-fundo` | Fundo | a página toda |
| `--papel` | `bg-papel` | Cartões | cartões, campos, caixas, barra fixa |
| `--faixa` | `bg-faixa` | Faixas | topo, rodapé, "Sobre nós", números, quadro sem foto |
| `--botao` | `bg-botao` | Botões | botão cheio, chip e opção marcados, círculo da logo |
| `--preco` | `text-preco` | Preços | preço, link, botão de texto, foco, chave ligada |
| `--texto` | `text-texto` | Textos | todo texto comum |
| `--contorno` | `border-contorno` | Contornos | borda de campo, de botão de contorno e da área de foto |

| Combinação | fundo | papel | faixa | botão | preço | texto | contorno |
|---|---|---|---|---|---|---|---|
| Jardim (padrão) | `#faf5e6` | `#fffdf6` | `#e1ebd3` | `#c3d8ae` | `#4d693b` | `#463729` | `#b58e62` |
| Pétala | `#fcf3f0` | `#fffcfa` | `#f6dfd9` | `#eebfb6` | `#97504a` | `#4b3234` | `#c79a8a` |
| Mata | `#f1f3e8` | `#fcfdf7` | `#d5e0c6` | `#35573c` | `#35573c` | `#26331f` | `#8f9c74` |
| Sol | `#fdf6df` | `#fffdf4` | `#f8e6ae` | `#efc862` | `#7d5a12` | `#46351a` | `#c39a4b` |

Derivadas, nunca escolhidas à mão:
- `--suave` (`text-suave`), texto de apoio: 80% texto + 20% fundo.
- `--linha` (`border-linha`), divisórias, borda de cartão e esqueleto: 34% contorno + 66% fundo.
- `--texto-botao` (`text-texto-botao`): `--texto` ou `--papel`, a que tiver mais contraste com `--botao`. Empate: `--texto`. Só a Mata usa `--papel`.

Fixas em todas as lojas: `--erro` `#9c3d2c` sobre `--erro-claro` `#f8e2da`; selo "Enviado" `#f0e2cc` (`bg-selo-enviado`), só no painel.

### Contraste (WCAG, medido)

| Par | Jardim | Pétala | Mata | Sol |
|---|---|---|---|---|
| texto sobre fundo | 10,48 | 10,65 | 11,88 | 10,88 |
| texto sobre botão | 7,48 | 7,07 | 7,96 | 7,35 |
| preço sobre papel | 6,07 | 5,77 | 7,96 | 6,16 |
| apoio sobre fundo | 5,85 | 5,93 | 6,56 | 6,01 |
| apoio sobre faixa | 5,17 | 5,09 | 5,37 | 5,23 |
| preço sobre faixa | 5,01 | 4,63 | 5,93 | 5,06 |

Erro sobre erro claro: 5,42. Os três primeiros pares são os que o editor confere: abaixo de 4,5 avisa, abaixo de 3 não salva.

A borda de campo (`--contorno` sobre `--papel`) fica entre 2,44 e 2,94, abaixo dos 3,0 recomendados para borda. É o visual aprovado. Por isso o rótulo visível é obrigatório e a borda nunca é o único sinal de foco ou de erro.

## Tema

- Site da loja: aplicar as 7 cores, `--texto-botao`, `--cantos` e `--letra-titulo` em `document.documentElement`, com `style.setProperty`. Diálogos e avisos abrem fora da página e herdam dali.
- Prévia do editor, cartões de "Meus hortos" e exemplo do Instagram: aplicar no próprio elemento, com a classe `tema`.
- `--cantos` leva unidade (`14px`). `--letra-titulo` leva aspas (`"Gilda Display"`).
- Nunca definir `--suave` e `--linha` por código: elas se recalculam sozinhas.

## Tipografia

Títulos na letra da loja, com `font-size-adjust: .47` e peso 400. Textos, botões, campos e preços sempre em Nunito, 400, 600 e 700.

| Letra | Pacote | Peso do arquivo |
|---|---|---|
| Gilda Display (padrão) | `@fontsource/gilda-display` | 400 |
| Cormorant Infant | `@fontsource/cormorant-infant` | 500 |
| Bellota | `@fontsource/bellota` | 400 |
| Italiana | `@fontsource/italiana` | 400 |
| Quicksand | `@fontsource/quicksand` | 500 |

O site baixa Nunito e a letra da loja. As cinco letras só são carregadas no editor de visual.

| Uso | Utilitário | Tamanho |
|---|---|---|
| Título de página | `h1`, `text-h1` | 31 a 46 px |
| Título na Revista | `text-h1-revista` | 36 a 62 px |
| Título na Vitrine | `text-h1-vitrine` | 25 a 34 px |
| Título de seção | `h2`, `text-h2` | 27 px |
| Título de caixa | `h3`, `text-h3` | 21 px |
| Nome de produto | `font-titulo text-item` | 18 px |
| Preço na página do produto | `text-preco-grande` 700 | 27 px |
| Total | `text-total` 700 | 25 px |
| Texto comum | `text-corpo` | 16 px, linha 1,55 |
| Apoio | `text-apoio text-suave` | 15 px |
| Selo, erro de campo, rótulo de número | `text-mini` | 14 px (menor tamanho permitido) |

Texto corrido tem no máximo 62 caracteres por linha.

## Espaço, cantos e largura

- Espaços: 4, 8, 12, 16, 24, 32 e 48 px (`1 2 3 4 6 8 12` no Tailwind). Outra medida só quando `docs/design.md` trouxer o número.
- `rounded-loja`: cantos da loja, 0 a 26 px, em botões, campos, cartões, opções e números. `rounded-caixa`: 22 px, em caixas, foto grande, cartão da capa e diálogos. `rounded-miniatura`: 10 px, foto de linha. `rounded-full`: chips, selos, avisos rápidos e logo.
- Conteúdo com até 1180 px e margem lateral mínima de 16 px: `px-margem`.
- Sombra só na moldura da prévia. Cartão e caixa usam borda `--linha`.
- Medidas que mudam com a largura usam `cqi` e variantes de contêiner (`@3xl:`), nunca `vw`, em tudo o que fica em `loja/`. A prévia tem 390 px dentro de uma janela de 1440.

## Componentes

- **Botão**: altura mínima 48 px, espaço 9 × 20 px, `rounded-loja`, ícone a 9 px do texto. Cheio: `bg-botao text-texto-botao`, peso 700. Contorno: transparente, borda `--contorno`, peso 600. Texto: `--preco`, sublinhado a 4 px, lateral 4 px. Perigo: `bg-erro-claro text-erro`. Passar o mouse: brilho 96%. Apertar: 90%. Desligado: `bg-linha text-suave`. Ocupado: ícone girando, texto no gerúndio, `aria-busy`, sem mudar de largura.
- **Campo**: rótulo 700 sempre visível, a 7 px do campo. Altura mínima 50 px, espaço 11 × 15 px, borda `--contorno`, `bg-papel`. Erro: borda `--erro` e texto de 14 px embaixo, ligados por `aria-invalid` e `aria-describedby`.
- **Chip**: 44 px, 6 × 17 px, redondo, borda `--linha`, `bg-papel`. Marcado: `bg-botao text-texto-botao`, 700.
- **Opção** (data, retirada, dias): 46 px, 5 × 16 px, `rounded-loja`. Marcada como o chip.
- **Cartão de produto**: borda `--linha`, foto 9:10, nome e preço com 12 × 14 × 15 px. Em falta: foto com 45% de opacidade e 60% sem cor, preço em `--suave` e selo no alto à esquerda.
- **Linha de item**: foto quadrada de 76 px, nome, valor à direita, ações na segunda linha, divisória `--linha`.
- **Caixa**: `bg-papel`, borda `--linha`, 22 px de canto, espaço interno de 18 a 28 px, 18 px entre as partes.
- **Selo**: 14 px, 600, redondo, 3 × 12 px. Normal `bg-faixa text-preco`; Enviado `bg-selo-enviado text-texto`; ruim `bg-erro-claro text-erro`.
- **Quantidade**: dois botões de 46 px com "−" e "+", número 700 no meio.
- **Chave**: 52 × 32 px dentro de uma área de toque de 44 px. Ligada `--preco`, desligada `--linha` com borda `--contorno`.
- **Aviso na página**: 14 × 16 px, `rounded-loja`, ícone e texto. Bom `bg-faixa`; atenção 24% contorno + 76% papel; erro `bg-erro-claro text-erro`.
- **Aviso rápido**: pílula `bg-texto text-papel`, embaixo e no centro, 2,2 segundos.
- **Diálogo**: até 400 px, 22 px de canto, 26 px de espaço, fundo escurecido `#46372980`. Botão da ação primeiro, "Voltar" depois.
- **Sem foto**: quadro `--faixa` com ícone de flor de 38 px em `--preco`.
- **Ícones**: lucide, 22 px, traço 1,6, na cor do texto. Decorativos com `aria-hidden`.

## Movimento

Só responde a uma ação: cor e brilho 150 ms, aviso rápido 250 ms, foto do cartão cresce 4% em 500 ms com `cubic-bezier(.2,.7,.2,1)`, apenas com mouse. Nada entra animado ao rolar. Tudo desligado com `prefers-reduced-motion`.

## Voz

Frases curtas, como o atendente do bairro. Dizer o que aconteceu e o que fazer.

| Escreva | Evite |
|---|---|
| Colocar na lista | Adicionar ao carrinho |
| Em falta | Item indisponível |
| Não deu para enviar. Tente de novo. | Erro 500 |
| R$ 1.249,90 e 12/01/2027 | R$1249.9 e 2027-01-12 |

## Faça

- Um botão cheio por tela. Exceção aprovada: cartões repetidos de "Meus hortos" e "Pedidos", um por cartão.
- Toque de no mínimo 44 px e foco visível.
- Foto real da loja, com o nome do produto no `alt`.
- Cada loja com modelo, cores e letra próprios.

## Não faça

- Tema escuro, degradê, vidro, brilho, sombra em cartão ou emoji.
- Depoimento, nota, selo, prazo, número ou promessa que a loja não cadastrou.
- Nome do sistema ou de outro horto no site de uma loja.
- Cor escrita direto no componente ou paleta do Tailwind (foi removida: `bg-white` não gera nada).
- Texto só dentro do campo (`placeholder` é exemplo, nunca rótulo).
