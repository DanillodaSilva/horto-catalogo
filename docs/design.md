# Mapa das telas
Guia para construir as telas sem abrir a simulação. Cores, letras e peças estão em `DESIGN.md`; aqui estão ordem, medidas e textos finais. Os textos entre aspas são exatos, com a pontuação mostrada. `{assim}` é valor do cadastro. Os itens marcados com **(novo)** não existiam na simulação aprovada e foram definidos aqui.

Índice: 1 Regras comuns, 2 Peças, 3 Mensagens comuns, 4 Site do horto, 5 Painel, 6 Administração, 7 Páginas do sistema, 8 Formatos.

## 1. Regras comuns
### 1.1 Medidas por largura
`clamp` usa `cqi` no site (contêiner da página). A tabela traz o valor que deve ser visto.

| Medida | 390 | 768 | 1440 | Regra |
|---|---|---|---|---|
| Margem lateral | 16 | 16 | 130 | `px-margem` (conteúdo até 1180) |
| Área útil | 358 | 736 | 1180 | |
| Espaço da seção | 28 em cima, 110 embaixo | igual | igual | 48 embaixo na seção do catálogo |
| Título de página | 31 | 34 | 46 | `text-h1` |
| Grade de produtos | 2 colunas de 172, vão 14 | 3 colunas, vão 15 | 4 colunas de 277, vão 24 | `repeat(auto-fill, minmax(min(calc(50% - 7px), 235px), 1fr))`, vão `clamp(14px, 2cqi, 24px)` |
| Cartões de horto | 1 coluna | 2 colunas | 3 colunas | `repeat(auto-fill, minmax(min(100%, 340px), 1fr))`, vão 18 |
| Duas partes (`duas`) | 1 coluna, vão 24 | 2 colunas, vão 31 | 2 colunas, vão 48 | `repeat(auto-fit, minmax(min(100%, 330px), 1fr))`, vão `clamp(24px, 4cqi, 48px)`, 20 acima, alinhado no alto |
| Caixa (`cx`) | 18 por dentro | 23 | 28 | `clamp(18px, 3cqi, 28px)` |
| Barra fixa da lista | aparece | não | não | só abaixo de 768 |
| Editor de visual | 1 coluna | 1 coluna | formulário + 390 | duas colunas a partir de 900 (`editor:`) |

Colunas estreitas e centralizadas, com 18 entre as partes: `max-w-acesso` (480) em entrar e trocar senha; `max-w-estreita` (660) em pedido pronto, horto criado, dados do horto e privacidade.

### 1.2 Estrutura do site e da prévia
```
div (tema em documentElement no site; classe "tema" na prévia)
  div @container       página: topo, main, rodapé
  barra fixa da lista  fora do contêiner, não existe na prévia
```

Os componentes da casa recebem os dados prontos (loja, produtos) e um `previa`. Na prévia: `inert`, sem ids repetidos, busca sem função, contagem 0, topo não fixo e links sem ação.

### 1.3 Comportamento
- Ao trocar de tela: rolar para o alto e focar o `h1` (`tabIndex={-1}`), sem contorno.
- Topo fixo (`sticky`), `bg-faixa`, 10 de espaço vertical, `z-index` 4.
- Título com botão ao lado: linha com `flex-wrap`, vão 12, título à esquerda e botão à direita. Em 390 o botão desce se não couber.
- "Voltar" é link de texto com seta para a esquerda, acima do `h1`.
- Navegação é link (`<a>`), ação é botão.
- Enter envia o formulário. Ao enviar com erro, focar o primeiro campo errado. O erro do campo some quando a pessoa digita nele.
- Erros aparecem ao enviar, não enquanto a pessoa digita pela primeira vez.
- Botão ocupado não aceita segundo toque.
- Depois de excluir ou tirar um item, o foco vai para o próximo item ou, se não houver, para o `h1`.

### 1.4 Ícones (lucide)
| Uso | Ícone |
|---|---|
| Lista | `ShoppingBag` |
| WhatsApp e pedir | `MessageCircle` |
| Voltar | `ChevronLeft` |
| Novo | `Plus` |
| Foto, capa e logo | `Camera` |
| Copiar | `Copy` |
| Sem foto, capa vazia, painel | `Flower2` |
| Vazio | `Sprout` |
| Certo | `Check` |
| Atenção e erro | `Info` |
| Ocupado | `LoaderCircle`, girando em 1 s |

## 2. Peças
| Peça | Detalhe |
|---|---|
| Logo | Círculo `bg-botao` com a inicial do nome em `font-titulo`, cor `texto-botao`; ou a imagem, cortada no círculo. 42 px (letra 20) no topo; 62 px com borda de 3 `--papel` no cartão de horto; 76 px (letra 34) no exemplo do Instagram |
| Foto | Quadro 9:10, `object-cover`, fundo `--faixa`. `alt` = nome do produto. Primeira linha da grade com carga normal, o resto com `loading="lazy"`. 480 na grade e nas linhas, 1.200 na página do produto e na capa |
| Cartão de produto | O cartão inteiro é um link para `/p/{id}`. Foto, nome (`font-titulo text-item`) e preço 700. Em falta: selo "Em falta" (`bg-papel text-texto`) a 10 px do alto e da esquerda |
| Chips | Uma linha com rolagem para o lado, vão 8, que encosta nas bordas da tela (`margin-inline: -16px; padding: 2px 16px`). `aria-pressed` |
| Linha de item | Colunas `76px 1fr auto`, vão 8 × 14, 14 em cima e embaixo. A foto ocupa as duas linhas; as ações ficam na segunda, nas colunas 2 e 3, com as pontas separadas |
| Números | Três colunas iguais em `bg-faixa rounded-loja`, 18 × 8 de espaço, 18 acima e abaixo, centralizado. Número 700 de `clamp(20px, 4vw, 28px)`; rótulo de 14 |
| Opções | `radio` ou `checkbox` nativo transparente cobrindo o rótulo, em `flex-wrap`, vão 8. Foco desenhado no rótulo |
| Modelo da página | 3 colunas, vão 8. Desenho de 62 px em `--contorno`, nome de 15. Marcado: borda dupla `--preco` e peso 700 |
| Combinação | 4 colunas, vão 8. Tira de 84% × 30 px, canto 8, com faixa, botão, preço e texto; nome de 15 embaixo |
| Área de foto | Borda tracejada de 1,5 `--contorno`, altura mínima 220, `bg-fundo`. Pílula `bg-papel` no meio com ícone. Com foto, a imagem cobre tudo e a pílula fica por cima |
| Soma | "Total" à esquerda em 18, valor à direita em 25, peso 700 |
| Vazio | Centralizado, vão 14, 60 em cima e embaixo: ícone `Sprout` de 38 em `--preco`, `h3`, frase e botão, quando houver |
| Esqueleto | Mesma forma do conteúdo, `bg-linha`: foto 9:10 e duas linhas de 13 px (100% e 50%), 12 de margem, canto 8. Sem brilho passando. O contêiner leva `aria-busy="true"` e o texto escondido "Carregando" |
| Diálogo | `h3`, frase, botões. Foco inicial em "Voltar". Esc e toque fora equivalem a "Voltar" |
| Aviso rápido | Sonner: embaixo, centro, a 88 px da borda, 2,2 s, `role="status"`. Um de cada vez |

Desenhos dos modelos (`viewBox="0 0 62 62"`, preenchidos):

| Modelo | Nome na tela | `d` |
|---|---|---|
| `CAPA` | Foto de capa | `M0 0h62v30H0zM0 36h29v26H0zM33 36h29v26H33z` |
| `VITRINE` | Produtos primeiro | `M0 0h62v8H0zM0 14h18v21H0zM22 14h18v21H22zM44 14h18v21H44zM0 41h18v21H0zM22 41h18v21H22zM44 41h18v21H44z` |
| `REVISTA` | Revista | `M0 14a14 14 0 0 1 28 0v26H0zM34 8h28v6H34zM34 20h20v4H34zM34 28h24v4H34zM0 46h28v16H0zM34 50h28v12H34z` |

## 3. Mensagens comuns (novo)
| Situação | Onde | Texto |
|---|---|---|
| Carregando | esqueleto | "Carregando" (só leitor de tela) |
| Erro ao abrir uma tela | no lugar do conteúdo, como Vazio, com ícone `Info` | título "Não deu para carregar", texto "Confira sua internet e tente de novo.", botão "Tentar de novo" |
| Erro ao salvar | aviso de erro acima do botão | "Não deu para salvar. Tente de novo." |
| Sem internet, site | aviso de erro abaixo do topo | "Sem internet. Sua lista está guardada." |
| Sem internet, painel e admin | aviso de erro abaixo do topo | "Sem internet. Confira a conexão." |
| Sem internet, em formulário | aviso de erro acima do botão | "Sem internet. O que você escreveu continua aqui." |
| Conflito de versão (409) | aviso de atenção acima do botão | "Os dados mudaram. Atualize a página." e botão de contorno "Atualizar" |
| Atualizar com texto não salvo | diálogo | "Atualizar a página?" / "O que você escreveu aqui será trocado pelos dados novos." / "Atualizar" / "Voltar" |
| Sair sem salvar | diálogo | "Sair sem salvar?" / "O que você mudou será perdido." / "Sair sem salvar" (perigo) / "Voltar" |
| Sessão vencida | tela de entrar, aviso de atenção | "Sua sessão terminou. Entre de novo." |
| Muitos pedidos ao servidor (429) | aviso de erro | "Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo." |
| Campo recusado pelo servidor | no campo | a `mensagem` de `campos` |
| Copiado | aviso rápido | "Link copiado", "Acesso copiado" ou "Mensagem copiada" |
| Não deu para copiar | aviso rápido, 6 s | "Não deu para copiar. Segure o texto para selecionar." |

- O aviso "Sem internet" some sozinho quando a conexão volta, e a tela tenta de novo.
- Com dados já na tela, uma falha ao atualizar não apaga nada: só mostra o aviso.
- "Sair sem salvar" vale para visual, novo horto, dados do horto, produto e atendimento, só se algo mudou.
- Ocupado: "Salvando", "Entrando", "Enviando", "Criando", "Excluindo", "Verificando", "Gerando".

### 3.1 Fotos
| Situação | Texto |
|---|---|
| Enviando | pílula "Enviando foto" com ícone girando; "Salvar" fica desligado até terminar |
| Não abriu | "Não deu para abrir essa foto. Tente outra." |
| Tipo recusado | "Use uma foto JPG ou PNG." |
| Grande demais | "Essa foto é grande demais. Tente outra." |
| Falha de rede | "A foto não foi enviada. Tente de novo." e a pílula vira "Tentar de novo" |
| 60 por hora | "Muitas fotos em pouco tempo. Espere um pouco e tente de novo." |
| 1 GB da loja | "O espaço para fotos desta loja acabou. Fale com o suporte." |

O campo usa `accept="image/*"` sem `capture`, para o celular oferecer câmera e galeria. O erro aparece embaixo da área, em `--erro`.

## 4. Site do horto
### 4.1 Topo, rodapé e barra
**Topo** em todas as telas, menos em loja pausada: logo de 42 e nome (`font-titulo`, 23) à esquerda, link para `/`; à direita, botão `bg-papel text-texto` com `ShoppingBag` e a soma das unidades ("0" quando vazia), link para `/lista`, `aria-label` "Minha lista, {n} itens" ("1 item"). Nome longo quebra em até 2 linhas; o botão não encolhe.

**Rodapé** (`bg-faixa`, 30 em cima, 110 embaixo em 390 e 48 nas demais, vão 6), nesta ordem:
1. `h3` com `{nome}`
2. `{cidade}` (sem cidade, a linha não existe)
3. "WhatsApp: {número}", com o número como link para `https://wa.me/{número}`
4. "Atendimento: {dias}" **(novo)**, no formato da seção 8
5. link "Privacidade" para `/privacidade` **(novo)**

**Barra fixa** (só abaixo de 768, com item na lista, fora de `/lista`, `/pronto` e `/privacidade`): `bg-papel`, borda em cima, 10 de espaço mais a área segura. Botão cheio na largura toda, com `ShoppingBag`: "Ver lista ({unidades}) {total}", por exemplo "Ver lista (2) R$ 438,00". Na página do produto, este é o segundo botão cheio da tela, como na simulação.

### 4.2 Casa `/`
Título da aba: `{nome}`. Só existe um `h1`, a frase de abertura.

| Modelo | Ordem dos blocos |
|---|---|
| `CAPA` | Capa, Catálogo (`grade`), Sobre nós, rodapé |
| `VITRINE` | Faixa de frase, Catálogo (`grade`), Sobre nós, rodapé |
| `REVISTA` | Abertura em arco, Sobre nós, Catálogo (`desencontrada`), rodapé |

**Capa**
- Foto de borda a borda, `cover`, centralizada. Altura mínima `clamp(330px, 44cqi, 500px)`: 330, 338 e 500.
- Sobre ela, cartão centralizado na vertical e alinhado à margem esquerda: até 430 de largura, 24 de margem vertical, 26 por dentro, 22 de canto, papel a 90%, vão 14.
- Dentro: `h1` `{frase}`, `{apoio}` e botão cheio "Ver as flores".
- Sem foto **(novo)**: fundo `--faixa`, mesma altura e mesmo cartão. A partir de 768, `Flower2` de 120 px em `--contorno`, no centro da metade direita.

**Faixa de frase** (Vitrine): `bg-faixa`, 22 em cima e embaixo, vão 6. `h1` `{frase}` em 25, 27 e 34 px; `{apoio}` embaixo. Sem botão: os produtos vêm logo a seguir.

**Abertura em arco** (Revista)
- Colunas `repeat(auto-fit, minmax(min(100%, 300px), 1fr))`, vão `clamp(20px, 4cqi, 56px)`, espaço vertical `clamp(24px, 5cqi, 60px)`, centralizado na vertical.
- Primeiro a foto: 4:5, canto `999px 999px 18px 18px`, até 430 de largura e 560 de altura, centralizada na coluna. Depois `h1` `{frase}` (36, 42 e 62 px), `{apoio}` e botão "Ver as flores", vão 18.
- Em 390 a foto vem em cima, com 358 de largura. Sem foto **(novo)**: arco `--faixa` com `Flower2` de 96 px em `--contorno`.

"Ver as flores" rola até o catálogo. Rolagem suave, ou direta com movimento reduzido. Some quando não há produto **(novo)**. `{apoio}` vazio não deixa espaço.

**Catálogo** (28 em cima, 48 embaixo)
1. Busca: campo de busca na largura toda, `placeholder` e `aria-label` "Buscar flor ou planta".
2. Chips: "Tudo", depois só as categorias com produto, nesta ordem: "Buquês", "Arranjos", "Plantas", "Vasos". 14 abaixo da busca e 22 acima da grade.
3. Produtos, do mais novo para o mais antigo. A busca ignora acento e maiúscula e vale junto com a categoria. O número de resultados é anunciado ao leitor de tela: "{n} produtos" ou "1 produto".

`grade`: conforme 1.1. `desencontrada`: 2 colunas nos três tamanhos, vão `clamp(18px, 3.5cqi, 44px)`; cartão sem fundo nem borda, foto 4:5 com `rounded-loja`, nome e preço centralizados com 2 de lateral; cartões pares descem `clamp(24px, 5cqi, 70px)`.

| Vazio | Texto |
|---|---|
| Busca sem resultado | "Nada por aqui. Tente outra palavra ou categoria." |
| Loja sem produto (sem busca nem chips) | "Esta loja está preparando o catálogo. Volte em breve." |

**Sobre nós**: `bg-faixa`, espaço vertical `clamp(30px, 5cqi, 56px)`, vão 12. `h2` "Sobre nós" e `{sobre}`. Sem texto, o bloco não existe.

**Carregando** **(novo)**: enquanto o tema não chega, fundo branco e esqueleto cinza `#ececec`, sem nome nem cor da Jardim, para uma loja não piscar com a cara de outra. Forma: topo de 62 px, bloco de 330 px e 4 cartões.

**Erro ao abrir a loja** **(novo)**: em Nunito, texto `#463729` sobre branco: "Não deu para abrir a loja", "Confira sua internet e tente de novo.", "Tentar de novo".

### 4.3 Produto `/p/:id`
Título da aba: `{produto} | {nome}`.

1. "Voltar à loja"
2. Duas colunas (`minmax(min(100%, 340px), 1fr)`, vão `clamp(20px, 4cqi, 52px)`, 12 acima, 48 abaixo): foto e informações. Em 390, a foto em cima.
   - Foto: 9:10, canto 22, até 620 de altura.
   - Informações, vão 16: selo com a categoria; `h1` nome; preço de 27 em `--preco`; descrição; linha com quantidade e botão cheio "Colocar na lista"; lista "Tamanho" e "Cuidados" (rótulo 700 em coluna de 90, borda em cima, vão 10).
3. `h2` "Combina também" e até 4 cartões na grade: primeiro os da mesma categoria, depois os outros, sem os em falta. Sem nenhum, o bloco não existe.

- Descrição, tamanho ou cuidados vazios não aparecem.
- Quantidade: começa em 1, de 1 a 20. "−" desligado em 1 e "+" em 20. `aria-label` "Menos" e "Mais"; o número é `aria-live="polite"`.
- "Colocar na lista": soma ao que já existe, volta a quantidade para 1 e mostra "Está na sua lista".

| Situação | O que aparece |
|---|---|
| Em falta | selo "Em falta" (ruim), foto apagada, preço em `--suave`, sem quantidade, botão desligado "Em falta no momento" |
| Passou de 20 unidades **(novo)** | fica em 20, com o aviso "O máximo é 20 de cada. Sua lista ficou com 20." |
| Já há 20 produtos diferentes **(novo)** | nada entra, com o aviso "Sua lista já tem 20 produtos diferentes. Tire um para colocar outro." |
| Produto não existe mais **(novo)** | Vazio: `h1` "Este produto não está mais no catálogo", "Veja o que a loja tem hoje.", botão "Ver as flores" |

### 4.4 Lista `/lista`
Título da aba: `Minha lista | {nome}`.

1. "Continuar vendo"
2. `h1` "Minha lista"
3. Avisos de mudança, se houver (abaixo)
4. Duas partes: itens e caixa do pedido. Em 390, itens em cima.

**Item**: foto; nome; valor da linha (preço × quantidade); na segunda linha, quantidade ("Menos {produto}", "Mais {produto}") e botão de texto "Tirar". "−" em 1 tira o item. Tocar no nome abre o produto.

**Caixa do pedido**, nesta ordem:
1. "Para quando?": as 5 primeiras datas que o servidor mandou, dia da semana em cima e dia e mês embaixo ("qua" / "13/01"), e "Outra data" **(novo)**. A primeira já vem marcada. "Outra data" abre logo abaixo o campo de data "Escolha a data", com mínimo e máximo do servidor.
2. "Como prefere?": "Retirar na loja" e "Receber em casa". Com uma só modalidade, ela aparece sozinha e já marcada.
3. "Mensagem do cartão (opcional)": 2 linhas, até 200 caracteres, `placeholder` "Feliz aniversário, com carinho". A partir de 160, contador de apoio "{n} de 200" **(novo)**.
4. "Total" e valor
5. Botão cheio, com `MessageCircle`: "Pedir pelo WhatsApp". Ocupado: "Enviando".
6. Apoio: "O pagamento e a taxa de entrega são combinados com a loja."

**Erros da data** **(novo)**

| Caso | Texto |
|---|---|
| Vazia | "Escolha uma data." |
| Fora do prazo | "Escolha uma data entre {primeira} e {última}." |
| Dia sem atendimento | "A loja não atende nesse dia. Escolha outra data." |

**Mudanças ao abrir ou ao enviar.** Nada muda em silêncio e o pedido só sai com um novo toque.

| Caso | Onde | Texto |
|---|---|---|
| Preço mudou | aviso de atenção dentro da linha do item | "O preço mudou de {antigo} para {novo}." |
| Preço mudou, ao enviar | também, aviso de atenção acima do botão, que recebe o foco | "O total agora é {total}. Confira e toque de novo em Pedir pelo WhatsApp." |
| Item em falta | aviso de atenção abaixo do `h1` | "{produto} está em falta e saiu da sua lista." |
| Item excluído | igual | "{produto} não está mais no catálogo e saiu da sua lista." |
| Data deixou de valer | aviso de atenção na parte da data, sem nenhuma marcada | "A data {dia/mês} não está mais disponível. Escolha outra." |
| Modalidade deixou de existir | aviso de atenção em "Como prefere?" | "A loja mudou as opções de entrega. Confira a sua escolha." |
| Envio falhou | aviso de erro acima do botão | "Não deu para enviar. Tente de novo." |
| Sem internet | igual | "Sem internet. Sua lista está guardada." |
| Muitos pedidos (429) | igual | "Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo." |

O aviso de preço fica até o pedido sair ou o item ser tirado. Os de item que saiu ficam até a pessoa deixar a tela. Nova tentativa usa a mesma `chave`, sem repetir o pedido.

**Vazia**: centralizado, `h1` "Sua lista está vazia", "Escolha uma flor e ela aparece aqui.", botão "Ver as flores" (vai para `/`). Se esvaziou porque os itens saíram, os avisos continuam em cima.

### 4.5 Pedido pronto `/pronto`
Título da aba: `Pedido pronto | {nome}`. Coluna de 660.

1. `h1` "Pedido pronto"
2. "O pedido só chega à loja quando você envia a mensagem no WhatsApp." **(novo, no lugar da frase de simulação)**
3. Texto do pedido: `bg-faixa`, canto `4px 18px 18px 18px`, 18 de espaço, mantendo as linhas
4. Botão cheio "Abrir o WhatsApp de novo" e botão de contorno "Copiar mensagem"
5. Botão de texto "Voltar à loja"

O navegador vai para o WhatsApp na mesma aba; esta tela é vista na volta. O texto fica só em `sessionStorage`, separado por loja: some ao fechar a aba.

Sem pedido: `h1` "Nenhum pedido aberto", "Escolha uma flor para começar." e botão "Ver as flores".

Mensagem (uma linha em branco entre os blocos; espaço comum depois de "R$"):

```
Olá! Quero fazer este pedido na {nome}:

Pedido {numero}
{qtd}x {produto} - {total da linha}

Total: {total} (entrega a combinar)
Data: {dd/mm/aaaa}
Entrega: vou mandar o endereço
Cartão: "{texto}"
```

Na retirada, sai " (entrega a combinar)" e a linha de entrega vira "Retirada na loja". Sem cartão, a última linha não existe.

### 4.6 Privacidade `/privacidade` (novo)
Título da aba: `Privacidade | {nome}`. Coluna de 660, vão 18, com "Voltar à loja" em cima.

- `h1` "Privacidade"
- `h2` "O que fica no seu navegador"
  "A sua lista fica guardada neste aparelho por 7 dias. O texto do último pedido fica só nesta aba e some quando você a fecha. Este site não usa cookies de propaganda nem de medição."
- `h2` "O que o pedido guarda"
  "Quando você toca em Pedir pelo WhatsApp, guardamos o número do pedido, os produtos, as quantidades, os valores, a data e se é retirada ou entrega. Não guardamos no pedido o seu nome, telefone, endereço nem a mensagem do cartão."
- `h2` "O que vai pelo WhatsApp"
  "A mensagem é enviada por você, do seu WhatsApp. A partir daí, a conversa é entre você e a loja."
- `h2` "Fale com a loja"
  "Dúvidas ou pedidos sobre os seus dados: {nome}, WhatsApp {número}." (número como link)

### 4.7 Loja pausada e página não encontrada
**Pausada**: sem topo, rodapé, nome, logo nem cores da loja (usa Jardim). Vazio, centralizado: `h1` "Loja temporariamente indisponível por questões internas", texto "Tente de novo mais tarde." Título da aba: "Loja indisponível". Sem botão. Vale para qualquer caminho.

**404 dentro da loja** **(novo)**: topo e rodapé da loja. `h1` "Página não encontrada", "O endereço pode ter mudado. As flores continuam na loja.", botão "Ver as flores".

## 5. Painel do horto
Visual Jardim, Gilda Display, cantos 14. Títulos de aba: `{tela} | Painel do horto`.

### 5.1 Topo
- 768 e 1440, uma linha: chips "Produtos", "Pedidos" e "Meu link" à esquerda; "Minha conta" e "Sair" (botões de texto) à direita.
- 390, duas linhas **(novo)**: na primeira, `{nome do horto}` (`font-titulo`, 20, cortado com reticências) à esquerda, "Minha conta" e "Sair" à direita; na segunda, os três chips. Espaço 8 em cima e embaixo, linha de 44, vão 8, chips de 48. O topo é fixo com `top: -52px`: ao rolar, ficam só os chips.
- `nav` com `aria-label` "Painel"; aba atual com `aria-current="page"` e estilo marcado. Novo e editar produto marcam "Produtos". Em `/conta`, nenhum chip fica marcado e "Minha conta" fica em 700.
- "Sair" encerra na hora e volta para `/entrar`.

### 5.2 Entrar `/entrar`
Coluna de 480, uma caixa, sem topo:
1. Círculo de 42 `bg-botao` com `Flower2` e `h1` "Painel do horto" em 29 px. Não mostra logo de horto: o endereço é igual para todos.
2. "E-mail" (`type="email"`, `autocomplete="username"`)
3. "Senha" (`autocomplete="current-password"`), com botão de texto "Mostrar" / "Ocultar" dentro do campo, à direita **(novo)**
4. Botão cheio "Entrar"
5. Apoio: "Esqueceu a senha? Fale com o suporte." **(novo)**

| Situação | Texto |
|---|---|
| Campo vazio | "Escreva o seu e-mail." / "Escreva a sua senha." |
| E-mail sem formato | "Coloque um e-mail válido." |
| Dados errados | aviso de erro acima do botão: "E-mail ou senha incorretos." A senha é apagada e recebe o foco |
| Bloqueio de 15 minutos | aviso de erro: "Muitas tentativas. Espere 15 minutos e tente de novo." O mesmo texto para e-mail que não existe |
| Suspenso (senha certa) | o formulário sai e a caixa mostra "O acesso desta loja está suspenso. Fale com o suporte." e o botão de texto "Voltar" |
| Suspenso com sessão aberta | volta para esta tela com a mesma mensagem |

### 5.3 Trocar senha `/trocar-senha` (novo)
Coluna de 480, uma caixa, sem abas; "Sair" embaixo, como botão de texto. Obrigatória no primeiro acesso: qualquer rota do painel leva para cá.

1. `h1` "Crie a sua senha" (29 px)
2. "Esta é a primeira vez que você entra. Troque a senha provisória por uma só sua."
3. "Senha provisória" (`current-password`)
4. "Nova senha" (`new-password`), com apoio "Use pelo menos 10 caracteres."
5. "Repita a nova senha"
6. Botão cheio "Salvar e entrar". Depois, vai para `/` com o aviso "Senha trocada".

| Erro | Texto |
|---|---|
| Vazio | "Escreva a senha." |
| Curta | "Use pelo menos 10 caracteres." |
| Mais de 72 bytes | "Essa senha é longa demais. Use uma menor." |
| Diferentes | "As duas senhas não são iguais." |
| Atual errada | "A senha provisória não confere." (em Minha conta: "A senha atual não confere.") |
| Igual à atual | "Escolha uma senha diferente da atual." |

### 5.4 Meus produtos `/`
1. `h1` "Meus produtos" e botão cheio "Novo produto", com `Plus`
2. Apoio: "Desligue um produto e ele aparece como "Em falta" para o cliente."
3. Busca "Buscar produto" e chips "Tudo" mais as categorias com produto **(novo)**, mesmas medidas do site. Só aparecem com ao menos um produto.
4. Linhas de item: foto; nome; chave; na segunda linha, preço e botão de texto "Editar". Lista na largura toda nos três tamanhos.

- Chave: `role="switch"`, `aria-label` "À venda: {produto}". Desligada: foto apagada e selo "Em falta" ao lado do preço **(novo)**.
- Muda na hora, com aviso rápido "{produto}: à venda" ou "{produto}: em falta". Se falhar, a chave volta e o aviso é "Não deu para mudar. Tente de novo."

| Vazio | Texto |
|---|---|
| Sem produto | "Nenhum produto ainda" / "Cadastre o primeiro buquê, planta ou vaso para o catálogo abrir." (o botão é o do alto) |
| Busca sem resultado | "Nada por aqui. Tente outra palavra ou categoria." |

Limite de 300 **(novo)**: "Novo produto" continua ativo e, ao tocar, aparece o aviso de atenção abaixo do título: "Você chegou ao limite de 300 produtos. Exclua um para cadastrar outro."

### 5.5 Novo produto `/produtos/novo` e editar `/produtos/:id`
1. "Meus produtos" (voltar)
2. `h1` "Novo produto" ou "Editar produto"
3. Duas partes: área de foto e caixa com os campos. Em 390, foto em cima.

Área de foto: "Escolher foto" ou "Trocar foto"; `aria-label` "Foto do produto". A foto é opcional.

| Campo | Detalhe | Erro |
|---|---|---|
| "Nome" | até 60 | "Escreva o nome do produto." |
| "Preço em reais" | `inputmode="decimal"`, `placeholder` "89,90"; ao editar, vem como "89,90" | "Coloque um preço maior que zero, como 89,90." Acima do limite: "O preço vai até R$ 9.999,99." **(novo)** |
| "Categoria" | seletor: "Buquês", "Arranjos", "Plantas", "Vasos"; começa em "Buquês" | |
| "Descrição" | 3 linhas, até 300 | |
| "Tamanho" | até 40, `placeholder` "Cerca de 40 cm" | |
| "Cuidados" **(novo)** | até 120, `placeholder` "Troque a água a cada dois dias." | |

Embaixo: botão cheio "Salvar produto" e, ao editar, botão de perigo "Excluir". À venda ou em falta se muda só na lista; produto novo nasce à venda. Salvo: volta para `/` com "Produto salvo".

Excluir: "Excluir este produto?" / "{produto} sai do catálogo e não volta. Se só acabou, marque como em falta." / "Excluir" / "Voltar". Depois: "Produto excluído".

Produto que não existe **(novo)**: "Este produto não existe mais" e botão "Meus produtos".

### 5.6 Pedidos `/pedidos`
1. `h1` "Pedidos"
2. Chips de período **(novo)**: "7 dias", "30 dias" (padrão) e "Tudo", 18 abaixo do título; `aria-label` do grupo: "Período"
3. Números: "recebidos", "vendidos" e "em vendas" (soma dos vendidos)
4. Apoio: ""Enviado" quer dizer que o cliente tocou em Pedir pelo WhatsApp. Você marca se a venda aconteceu."
5. Cartões do mais novo para o mais antigo, em `duas` (1 coluna em 390, 2 em 768, até 3 em 1440). Vão interno 12:
   - `h3` "Pedido {numero}" e selo "Enviado", "Vendido" ou "Não vendeu"
   - uma linha por item: "{qtd}x {produto}"
   - apoio: "{Retirada ou Entrega}, para {dd/mm/aaaa}" e, na linha de baixo, "Recebido em {dd/mm/aaaa}, {hh:mm}" **(novo)**
   - "Total" e valor
   - botões conforme o status
6. Botão de contorno "Ver mais pedidos", centralizado, se houver outra página **(novo)**

| Status | Botões |
|---|---|
| Enviado | "Marcar vendido" (cheio) e "Não vendeu" (contorno) |
| Vendido | "Não vendeu" (contorno) |
| Não vendeu | "Marcar vendido" (contorno) |

Aviso rápido: "Pedido {numero}: vendido" ou "Pedido {numero}: não vendeu". Falhou: "Não deu para mudar. Tente de novo." e o status anterior volta.

Vazio: "Nenhum pedido ainda. Coloque seu link no Instagram para receber o primeiro." Com pedidos fora do período **(novo)**: "Nenhum pedido neste período."

### 5.7 Meu link `/link`
1. `h1` "Meu link"
2. Duas partes. Em 390, uma abaixo da outra.

**Parte 1**, vão 20:
- Quadro `bg-faixa rounded-loja`, 18 de espaço, vão 14: apoio "Este é o endereço da sua loja"; endereço sem `https://`, 600, `clamp(18px, 3vw, 23px)`, quebrando onde precisar; botão cheio "Copiar link", com `Copy`, e botão de contorno "Ver como cliente" (nova aba). Copia com `https://`.
- `h3` "Como pôr no Instagram" e lista numerada: "Toque em Copiar link.", "No Instagram, abra seu perfil e toque em Editar perfil.", "Em Links, cole o endereço e salve."
- Apoio: "O link é só a vitrine. Seu login e sua senha nunca vão para o Instagram."

**Parte 2**: apoio "Exemplo de como fica no perfil" e o exemplo, com `aria-hidden`: até 390, fundo `#fff`, texto `#222`, borda `#ddd`, canto 22, 22 de espaço, letra do sistema 15 / 1,45. Logo de 76 (com o tema da loja) ao lado de `{nome}` em negrito e `{cidade}`; `{frase}`; endereço em `#24508c`; três primeiras fotos quadradas, vão 3, encostadas nas bordas. Com menos de 3 fotos, completar com quadros sem foto.

### 5.8 Minha conta `/conta` (novo)
`h1` "Minha conta" e duas caixas em `duas`.

**Caixa "Atendimento"** (`h3`)
1. "Dias de trabalho": opções de marcar "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom", com o nome completo no `aria-label`
2. "Antecedência do pedido, em dias": número de 0 a 30, `inputmode="numeric"`; apoio "Use 0 para aceitar pedido para o mesmo dia."
3. "Hora limite": `type="time"`; apoio "A partir dessa hora, o pedido conta como feito no dia seguinte."
4. "Como o cliente recebe": duas linhas com chave, "Retirar na loja" e "Receber em casa"
5. Quadro `bg-faixa`: "Hoje, a primeira data para o cliente é {quarta, 13/01/2027}." É a data que o servidor devolveu. Com mudança não salva: "Salve para ver a primeira data."
6. Botão cheio "Salvar atendimento". Depois: "Atendimento salvo".

| Erro | Texto |
|---|---|
| Nenhum dia | "Marque pelo menos um dia de trabalho." |
| Antecedência | "Use um número de 0 a 30." |
| Hora vazia | "Escolha a hora limite." |
| Sem retirada nem entrega | "Deixe ligada a retirada, a entrega ou as duas." |

**Caixa "Senha"** (`h3`): "Senha atual", "Nova senha" (apoio "Use pelo menos 10 caracteres."), "Repita a nova senha" e botão de contorno "Trocar senha". Erros de 5.3. Depois, limpa os campos e avisa "Senha trocada".

O horto não muda nome, cidade, WhatsApp nem visual. Apoio no fim da página: "Para mudar o nome, o WhatsApp ou o visual da loja, fale com o suporte."

## 6. Administração geral
Visual Jardim. Títulos de aba: `{tela} | Administração geral`.

**Topo**: "Administração geral" (`font-titulo`, 23) à esquerda, link para `/`; "Sair" (botão de texto) à direita **(novo)**. Igual nos três tamanhos.

### 6.1 Entrar `/entrar` (novo)
Como 5.2, com `h1` "Administração geral" e sem a linha "Esqueceu a senha?". Mesmos erros; não existe suspensão.

### 6.2 Meus hortos `/`
1. `h1` "Meus hortos" e botão cheio "Novo horto", com `Plus`
2. Números: "no ar", "pausados" e "pedidos recebidos"
3. Com mais de 6 hortos **(novo)**: busca "Buscar horto", pelo nome. Sem resultado: "Nenhum horto com esse nome."
4. Cartões, 22 acima, com o tema de cada loja (classe `tema`, `bg-papel`):
   - tira de 92 com a capa (sem capa, `--faixa`) e logo de 62, a 18 da esquerda, descendo 22 sobre o corpo
   - corpo com 32 em cima, 18 nos lados e embaixo, vão 10
   - `h3` `{nome}` e selo "No ar" ou "Pausado"
   - endereço oficial em `--preco`, 600, quebrando onde precisar
   - apoio: "{n} produtos, {n} pedidos" e, embaixo, "Login: {e-mail}"
   - "Mudar visual" (cheio), "Ver o site" (contorno, nova aba), "Dados e acesso" (texto) e "Pausar" ou "Reativar" (texto)

| Diálogo | Título | Texto | Botão | Depois |
|---|---|---|---|---|
| Pausar | "Pausar {nome}?" | "O site mostra um aviso de indisponível e o horto não entra no painel. Nada é apagado." | "Pausar" (perigo) | "{nome} foi pausado" |
| Reativar **(novo)** | "Reativar {nome}?" | "O site volta ao ar e o horto entra no painel de novo." | "Reativar" (cheio) | "{nome} voltou ao ar" |

Vazio **(novo)**: "Nenhum horto ainda" / "Crie o primeiro para ele cadastrar os produtos."

### 6.3 Novo horto `/hortos/novo`
1. "Meus hortos" (voltar)
2. `h1` "Novo horto"
3. Duas caixas em `duas`

**"Dados da loja"**

| Campo | Detalhe | Erro |
|---|---|---|
| "Nome do horto" | até 50, `placeholder` "Horto das Acácias" | "Escreva o nome do horto." |
| "Cidade ou bairro" | até 50, pode ficar vazio | |
| "WhatsApp que recebe os pedidos" | `type="tel"`, `placeholder` "(00) 90000-0000" | "Coloque o número com DDD." |
| "E-mail do login do horto" | `type="email"`, `autocomplete="off"`, `placeholder` "dono@exemplo.com" | "Coloque um e-mail válido." / "Outro horto já usa este e-mail." |

**"Endereço e visual"**
- "Endereço do site": até 40; sugerido pelo nome até a pessoa mexer nele; acentos, espaços e maiúsculas são tirados enquanto digita. Apoio: "O link será **{slug}.{DOMINIO_BASE}**" (vazio: "nomedohorto") e "Este endereço não muda depois de criado." **(novo)**
- "Cores para começar": 4 combinações, com Jardim marcada
- "Modelo da página": 3 modelos, com "Foto de capa" marcado
- Botão cheio "Criar horto"
- Apoio: "Dá para mudar as cores e o modelo depois, em "Mudar visual"." (na simulação dizia "tudo", mas o endereço não muda)

| Erro do endereço | Texto |
|---|---|
| Curto | "Use pelo menos 3 letras ou números." |
| Em uso | "Este endereço já está em uso. Escolha outro." |
| Reservado **(novo)** | "Este endereço é reservado pelo sistema. Escolha outro." |

Horto novo nasce com frase "Flores para alegrar o dia", apoio "Monte sua lista e combine a retirada ou a entrega pelo WhatsApp.", sobre vazio, Gilda Display, cantos 14 e sem capa.

### 6.4 Horto criado `/hortos/:id/criado`
Coluna de 660, vão 18:
1. `h1` "{nome} está criado"
2. "Entregue estes dados ao dono do horto. Com eles, ele entra no painel e cadastra os produtos."
3. Quadro `bg-faixa`, 18 de espaço, vão 14:
   - "Link da loja", endereço e botão de contorno "Copiar link"
   - "Painel" e `painel.{DOMINIO_BASE}` **(novo)**
   - "Login" e e-mail
   - "Senha provisória" **(novo)**: a senha em fonte de largura fixa, 20 px, 700, selecionável com um toque; apoio "Ela aparece só agora. No primeiro acesso, o horto troca por uma dele."
4. Botão cheio "Copiar acesso", com `Copy`; botão de contorno "Ajustar o visual"; botão de texto "Meus hortos"

"Copiar acesso" copia:

```
Acesso do {nome}

Painel: https://painel.{DOMINIO_BASE}
Login: {e-mail}
Senha provisória: {senha}

Link da loja: https://{endereço oficial}
No primeiro acesso, o sistema pede uma senha nova.
```

A senha vive só na memória da tela. Sair sem copiar: diálogo "Você já guardou a senha?" / "Ela não aparece de novo. Se perder, gere outra em Dados e acesso." / "Já guardei" / "Voltar". Ao recarregar, no lugar da senha: "A senha não aparece de novo. Se precisar, gere outra em Dados e acesso.", e o botão cheio vira "Dados e acesso".

### 6.5 Visual `/hortos/:id/visual`
1. "Meus hortos" (voltar)
2. `h1` "Visual do {nome}"
3. Editor, 18 acima

| Largura | Disposição |
|---|---|
| 900 ou mais | colunas `minmax(0, 1fr) 390px`, vão 28; prévia à direita, fixa a 84 do alto |
| menos de 900 | prévia primeiro, fixa a 62 do alto, `bg-fundo`, `z-index` 3, 8 em cima e 12 embaixo; formulário depois, vão 16 |

**Prévia**: apoio centralizado "Prévia ao vivo" ou, sem produtos, "Prévia ao vivo, com produtos de exemplo" (escondido abaixo de 900). Moldura com `@container`, 390 de largura, altura `min(700px, 100vh - 170px)`, canto 32, borda de 8 `--papel`, contorno de 1 `--linha` e sombra `0 14px 34px #46372930`. Abaixo de 900: até 390 de largura, centralizada, altura `min(300px, 38vh)`, canto 24, borda de 6. Rola sozinha, `tabindex="0"`, `aria-label` "Prévia do site"; o conteúdo é `inert`. Usa os componentes do site, com a classe `tema`.

**Formulário** (uma caixa), nesta ordem:
1. "Modelo da página"
2. "Combinação de cores". Mexer em uma cor desmarca a combinação; voltar aos valores exatos marca de novo.
3. "Ajuste fino das cores": colunas de no mínimo 130, vão 8. Seletor de cor nativo de 50 × 44 e nome ao lado, nesta ordem: "Fundo", "Cartões", "Faixas", "Botões", "Preços", "Textos", "Contornos". Resultado da leitura embaixo, `aria-live="polite"`.
4. "Letra dos títulos": seletor com "Gilda Display", "Cormorant Infant", "Bellota", "Italiana", "Quicksand"
5. "Cantos arredondados": controle deslizante de 0 a 26, altura 44, com o valor "{n} px" ao lado do rótulo **(novo)**
6. "Frase de abertura": até 60. Erro: "Escreva uma frase de abertura."
7. "Texto de apoio": até 120
8. "Sobre nós": 3 linhas, até 300
9. "Trocar capa" e "Trocar logo" (contorno, com `Camera`). Sem imagem: "Escolher capa" e "Escolher logo". Com imagem, botão de texto "Tirar capa" e "Tirar logo" **(novo)**. Erros de 3.1.
10. Botão cheio "Salvar visual" e botão de contorno "Descartar", desligados sem mudança

| Leitura | Texto |
|---|---|
| Tudo com 4,5 ou mais | apoio: "Leitura boa em textos, botões e preços." |
| Algum par abaixo de 4,5 | em `--erro`: "**Difícil de ler:** {pares}. Deixe uma das cores mais escura." Deixa salvar |
| Algum par abaixo de 3 **(novo)** | em `--erro`: "**Não dá para salvar assim:** {pares} quase não aparecem. Escureça {cores}." "Salvar visual" desligado |

Pares: "textos" (texto sobre fundo), "botões" (texto do botão sobre botão), "preços" (preço sobre papel), unidos por vírgula e "e". Cores a escurecer, na mesma ordem: "Textos", "Botões", "Preços".

Salvar: fica na tela e avisa "Visual salvo". (A simulação voltava para "Meus hortos"; ficar permite cuidar do domínio logo abaixo.) Descartar: volta ao último salvo, com "Mudanças descartadas".

### 6.6 Domínio próprio (na mesma tela)
Caixa separada, 18 abaixo do formulário, na mesma coluna, com envio próprio: não depende de "Salvar visual". `h3` "Domínio próprio (opcional)".

| Estado | Conteúdo |
|---|---|
| Sem domínio | campo "Domínio", `placeholder` "hortodoexemplo.com.br"; apoio "Sem domínio próprio, o horto usa {slug}.{DOMINIO_BASE}."; botão de contorno "Salvar domínio" |
| Pendente **(novo)** | domínio em 600 e selo "Pendente" (`bg-selo-enviado`); instruções; botões "Verificar agora" (contorno) e "Remover domínio" (texto) |
| Ativo **(novo)** | domínio e selo "Ativo"; "Este é o endereço oficial da loja. O endereço incluso leva para ele."; apoio "Verificado em {dd/mm/aaaa}, {hh:mm}."; "Remover domínio" |

**Instruções do pendente**: "Peça ao dono do domínio para criar estes dois registros, no site onde ele foi comprado:"

| Tipo | Nome | Valor |
|---|---|---|
| A | {dominio} | {IP_PUBLICO} |
| CNAME | www.{dominio} | {dominio} |

Em 390, cada registro vira um bloco de rótulo e valor. Cada valor tem um botão de copiar com `aria-label` "Copiar {valor}". Apoio: "A mudança pode levar algumas horas para valer. Até lá, a loja continua no endereço incluso."

| Resultado de "Verificar agora" | Texto |
|---|---|
| Certo | aviso rápido "Domínio ativo" e a caixa muda de estado |
| Aponta para outro lugar | aviso de atenção: "O domínio aponta para {encontrado}. Falta trocar o registro A para {IP_PUBLICO}." |
| Sem registro | aviso de atenção: "Ainda não encontramos o registro A. Confira se ele aponta para {IP_PUBLICO}." |
| Sem resposta em 3 s | aviso de erro: "A consulta demorou demais. Tente de novo em alguns minutos." |

| Erro do campo | Texto |
|---|---|
| Vazio ou sem formato | "Escreva como hortodoexemplo.com.br." |
| Já usado | "Outro horto já usa este domínio." |
| Do próprio sistema, `localhost` ou IP **(novo)** | "Este endereço não pode ser usado. Escreva o domínio do horto." |

Remover **(novo)**: "Remover {dominio}?" / "A loja volta a usar {slug}.{DOMINIO_BASE}. Links com o domínio antigo param de abrir." / "Remover" (perigo) / "Voltar". Depois: "Domínio removido".

### 6.7 Dados e acesso `/hortos/:id/dados` (novo)
Coluna de 660: "Meus hortos" (voltar), `h1` "Dados do {nome}" e duas caixas.

**"Dados da loja"**: os quatro campos e erros de 6.3, preenchidos; endereço incluso como texto, com apoio "O endereço incluso não muda."; botão cheio "Salvar dados". Depois: "Dados salvos".

**"Acesso"**: "Se o horto perdeu a senha, gere outra e envie para ele." e botão de contorno "Gerar nova senha provisória".

Diálogo: "Gerar nova senha provisória?" / "A senha atual para de funcionar e quem está no painel precisa entrar de novo." / "Gerar senha" (cheio) / "Voltar".

Depois, a caixa mostra "Senha provisória", a senha e o apoio de 6.4, com o botão "Copiar acesso". Vale o mesmo aviso ao sair.

### 6.8 Não encontrado (novo)
Horto que não existe: "Este horto não existe" e botão "Meus hortos". Outra rota, no painel e no admin: `h1` "Página não encontrada", "Confira o endereço ou volte ao começo.", botão "Voltar ao começo".

## 7. Páginas do sistema (novo)
Visual Jardim, sem topo nem rodapé, conteúdo centralizado nas duas direções, largura até 480, vão 14, texto centralizado. Iguais nos três tamanhos.

| Página | Conteúdo |
|---|---|
| Neutra (`DOMINIO_BASE` e `www.`) | círculo de 62 `bg-botao` com `Flower2`; `h1` `{marca.nome}`; "Catálogo online para floriculturas e hortos."; botão cheio "Entrar no painel" para `painel.{DOMINIO_BASE}`. Não cita hortos nem oferece contratação |
| 404 (endereço desconhecido) | `h1` "Página não encontrada"; "Confira o endereço e tente de novo." Sem botão, nome do sistema nem lista |
| `/_dev/{alvo}` (só `dev`) | guarda a escolha e vai para `/`. Enquanto isso: "Abrindo {alvo}" |
| `/_dev` (só `dev`) | `h1` "Escolher endereço"; apoio "Só para desenvolvimento."; botões de contorno "Administração geral" e "Painel do horto"; campo "Endereço da loja", `placeholder` "flordeexemplo", e botão "Abrir loja"; botão de texto "Limpar escolha". Alvo inválido: "Endereço não encontrado. Confira e tente de novo." |

## 8. Formatos
| Dado | Regra | Exemplo |
|---|---|---|
| Preço | `pt-BR`, 2 casas, espaço que não quebra depois de "R$" (comum na mensagem) | R$ 1.249,90 |
| Data | dia, mês e ano com 4 dígitos | 12/01/2027 |
| Data na opção | semana com 3 letras, sem ponto, e dia/mês | qua, 13/01 |
| Data com semana | nome sem "-feira" | quarta, 13/01/2027 |
| Hora | 24 horas | 14:32 |
| Telefone | sem o 55; 11 ou 10 dígitos | (00) 90000-0001 |
| Dias, 7 marcados | "todos os dias" | |
| Dias, 3 ou mais seguidos | "{primeiro} a {último}", semana de segunda a domingo | segunda a sábado |
| Dias, outros casos | vírgula e "e" | segunda, quarta e sexta |
| Quantidade | singular em 1 | 1 produto, 2 produtos, 0 produtos |
| Endereço na tela | sem `https://`; ao copiar, com | flordeexemplo.{DOMINIO_BASE} |

Textos longos sem espaço (endereço, e-mail, nome) quebram com `overflow-wrap: anywhere`. Todo texto digitado aparece como texto puro.
