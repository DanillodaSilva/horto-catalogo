# Mapa das telas: lojas vivas

Guia para construir as telas sem abrir a simulação (`prompts/horto-3d/loja-viva/`, aprovada pelo dono). Substitui o visual do MVP: onde `DESIGN.md` da raiz disser outra coisa, vale este arquivo. Ordem de força: prompt 1B, `docs/contratos.md` em dados, rotas e componentes, este guia, simulação. Textos entre aspas são exatos. `{assim}` vem do cadastro. **(novo)** não existia na simulação e foi definido aqui. Medidas em px, tiradas do CSS ou da tela em 1440 × 900, 768 × 1024 e 390 × 844.

Índice: 1 Base, 2 Peças comuns, 3 Mensagens comuns, 4 Os seis estilos, 5 Painel, 6 Administração, 7 Páginas do sistema, 8 Formatos, 9 Divergências, 10 Ajustes de acesso e fluidez, 11 Ajustes do teste (rodapés, animações, bola de luz e aviso de pedido), 12 Telas de venda.

## 1. Base

### 1.1 Cores
Oito cores por loja. As iniciais de cada estilo estão na seção 4.

| Variável | Uso em todos os estilos |
|---|---|
| `--fundo` | página, topo sólido, círculo do fechar |
| `--papel` | janelas, sacola, campos, cartões |
| `--faixa` | "Sobre", quadro sem foto, assinatura (menos onde a seção 4 disser outra) |
| `--botao` | botão cheio, coração marcado, contador das favoritas |
| `--preco` | botão com o mouse em cima, links |
| `--texto` | texto, chip e opção marcados, botão "+", aviso rápido |
| `--contorno` | divisórias, borda de chip e de quantidade |
| `--abertura` | cor da abertura da página e da primeira tela, véu das janelas |

Derivadas, nunca escolhidas à mão:

| Variável | Conta | Resultado medido |
|---|---|---|
| `--suave` | 72% texto + 28% fundo | 5,85 a 9,13 sobre fundo; não usar sobre `--faixa` na NOITE (1,85) |
| `--borda-campo` **(novo)** | 50% texto + 50% papel | 3,13 a 4,83 sobre papel. Troca o `#b98a96` da simulação, que dá 2,94 e é rosado em toda loja |
| `--texto-botao`, `--texto-faixa`, `--texto-abertura` | entre texto, papel e abertura, a de maior contraste | mínimo 4,5, conferido ao salvar. Sobre `--texto` usar `--fundo`; sobre `--preco`, a melhor das três |
| véu da janela | abertura a 60% (NOITE 78%) | troca o vinho fixo que aparece hoje nas seis |

Fixas: erro `#a10a2a` sobre `#fff3f3` (7,47), borda do erro `#b00d2f`; mensagem do WhatsApp `#173a1c` sobre `#dcf5d3` (10,88). Na NOITE: erro `#ff9fb1` sobre `#36111c`, borda `#ff8aa0`. Se `--papel` do cadastro for escuro (luminância abaixo de 0,2), usar o par de erro da NOITE e `color-scheme: dark`.

Cores marcadas como **fixas do estilo** na seção 4 são enfeite do estilo e não aparecem no editor.

### 1.2 Letra
- Títulos, marca, nome de produto e preço da assinatura: letra da loja, linha 1,04. Peso 400; Quicksand usa 600 nos títulos e 700 na marca e no `h1`.
- Resto: Nunito 400, 600 e 700. Corpo 17 / 1,55.
- `text-wrap: balance` nos títulos. Texto corrido até 44 caracteres de largura.

| Uso | 1440 | 768 | 390 | Regra |
|---|---|---|---|---|
| `h2` | 68 | 41 | 38 | `clamp(38px, 5.4vw, 68px)`; RODA `clamp(36px, 5vw, 64px)` |
| Nome no cartão | 26 | 21 (largo 26) | 21 (largo 26) | TRACO 27, RODA 22 |
| Preço no cartão | 19, 700 | igual | igual | |
| Marca no topo | 27 | igual | igual | TRACO 29, RODA 28, NOITE 20 até 860 |
| Nome da loja no rodapé | 26 a 30 | igual | igual | 11.1; com mais de 20 letras, 22 a 24 |
| Apoio, legenda | 15 | igual | igual | menor tamanho permitido: 14 |

**Textos longos (novo).** `h1`: até 32 letras, tamanho do estilo; de 33 a 46, × 0,78; de 47 a 60, × 0,62. Marca com mais de 18 letras: 20 px, até 2 linhas, depois reticências. Nome na abertura com mais de 20 letras: × 0,6. No rodapé, ver 11.1. Tudo com `overflow-wrap: anywhere`. O menu e os botões do topo não encolhem.

### 1.3 Largura e espaço
| Medida | 1440 | 768 | 390 |
|---|---|---|---|
| Margem lateral `--g`: `max(20px, calc((100vw - 1240px) / 2))` | 100 | 20 | 20 |
| Área útil | 1240 | 728 | 350 |
| Seção: em cima / embaixo | 96 / 80 | 64 / 64 | 64 / 64 |
| Grade, 4 colunas (3 em MATA e NOITE), vão 38 × 20 | 295 (400 na de 3) | 2 de 358, vão 28 × 12 | 2 de 169, vão 28 × 12 |

- Quebras: 900 (grade), 860 (seções em duas partes), 760 (janela do produto).
- A prévia da administração roda em um quadro próprio, então `vw`, `svh` e `position: fixed` valem como na simulação. Se o quadro for recusado pelo navegador (plano B dos contratos), trocar por `cqi`.
- `scroll-padding-top: 70px`.

### 1.4 Movimento
| Nome | Curva | Uso |
|---|---|---|
| `--sai` | `cubic-bezier(.2,.8,.2,1)` | quase tudo |
| `--mola` | `cubic-bezier(.3,1.7,.5,1)` | flores do buquê, entradas da RODA |

- Ao apertar: botão `scale(.97)`, chip `.96`, "+" `.9`, 160 ms.
- Botão com mouse: um círculo de `--preco` cresce do ponto em que o mouse entrou, 450 ms `--sai`. Fazer com um elemento redondo e `scale(0)` a `scale(1)`, dentro do botão com `overflow: hidden`.
- Foto do cartão com mouse: `scale(1.06)`, 900 ms `--sai`.
- Efeitos de mouse só em `@media (hover: hover)`.
- Mudança de cor de chip, opção e topo é imediata: cor de fundo não é animada.

**Três níveis.** Tudo o que se pode fazer é igual nos três.

| Nível | Quando | O que sobra |
|---|---|---|
| Completo | padrão | tudo |
| Leve | regra de `modoLeve.ts` | sem pétalas de fundo; abertura vira um sumiço de opacidade de 300 ms; "pôr na sacola" vira só o pulo da sacola (380 ms); coração sem pétalas; rodapé sem vaga-lumes e sem giro; cena de compra sem pétalas caindo e sem balanço; troca de foto em opacidade, 200 ms |
| Sem movimento | "Parar animações", ou o aparelho pedindo menos movimento sem "Ligar animações" (11.2) | sem abertura, voo, pétala, faixa correndo ou anel girando. Tudo aparece no estado final. A rolagem é direta |

## 2. Peças comuns

### 2.1 Topo
- Fixo, 12 em cima e embaixo, vão 28, altura 71. Da esquerda para a direita: marca (link para o alto), menu, coração das favoritas, sacola.
- Sobre a primeira tela é transparente; depois fica `--fundo` com linha `--contorno`, por uma camada própria com opacidade. **Ajuste:** ficar sólido quando qualquer texto da primeira tela chegar a 71 px do alto. Hoje o texto passa por baixo da marca em 390.
- Menu: Nunito 600, vão 26, área de 44 × 44 no mínimo. Some abaixo de **900** (na simulação, 760: em 768 os itens quebram em duas linhas). Traço de 1,5 cresce da esquerda, 300 ms.
- Ordem do menu: ideia do estilo, produtos, seção própria (só PETALA), sobre, "Assinatura". Item de seção que não existe também some. Textos na seção 4.
- Favoritas: círculo de 46, `--papel`, ícone 21, contador `--botao` com número 13/700, escondido em 0. `aria-label`: "Favoritas, {n}". O texto do contador usa `--texto-botao`.
- Sacola: pílula de 46, ícone 20 e número. `aria-label`: "Abrir sacola, {n} itens" ("1 item"). Conta unidades; a assinatura conta 1.
- Primeiro foco da página: link "Pular para as flores", visível só no teclado.

### 2.2 Grade de produtos
Cabeçalho: `h2` à esquerda; chips à direita, 34 acima da grade. Do produto mais novo para o mais antigo.

- **Chips:** altura 46, lateral 20, vão 8, quebram em linhas. "Todas" e as categorias com produto: "Buquês", "Arranjos", "Plantas", "Vasos". `aria-pressed`. O foco fica no chip tocado. Com uma só categoria, não aparecem.
- **Muitos produtos (novo):** acima de 12, mostrar 12 e o botão de contorno "Ver mais", centralizado, que traz mais 12 e leva o foco ao primeiro novo. Acima de 12 também aparece o campo "Buscar flor ou planta" antes dos chips, 46 de altura, sem diferenciar acento nem maiúscula.
- **Cartão:** foto 4:5, canto 18; coração de 46 a 12 do alto e da direita; nome 14 abaixo; preço à esquerda e "+" de 48 à direita. Foto, nome e coração abrem ou marcam; o "+" põe 1 na sacola. O nome é o botão lido pelo leitor de tela, com área de 44 (na simulação, 27). O botão da foto repete a ação e fica fora do teclado.
- `aria-label` do "+": "Colocar {produto} na sacola". Do coração: "Favoritar {produto}", com `aria-pressed`.
- **Cartão largo:** ocupa 2 colunas e, onde a grade tem 4, 2 linhas (610 de largura). Não existe no cadastro: sai da posição, conforme a tabela. Até 900 ocupa as 2 colunas, foto 1:1 (NOITE 4:3).
- Todo cartão largo tem altura definida antes da foto. Hoje, em MATA e NOITE, a foto larga sozinha na linha tem altura 0 até carregar e empurra a página. Usar `aspect-ratio: 820 / 500`.

| Estilo | Posições largas |
|---|---|
| PETALA | 1 e 6 de cada 10 |
| CORES, RODA | 1 e 7 de cada 10 |
| TRACO | 3 de cada 10 |
| MATA | 4 de cada 5 |
| NOITE | 1 de cada 4 |

- **Entrada:** uma vez por cartão, quando 12% dele aparece: a foto sobe como cortina, 900 ms `--sai`, atraso `coluna × 70 ms`. Fazer com duas camadas: o quadro sobe de `translateY(100%)` e a foto desce de `translateY(-100%)` junto, com a mesma curva.

| Estado | O que aparece |
|---|---|
| Carregando | esqueleto do 2.9 |
| Em falta | selo "Em falta" (`--papel` e `--texto`, 14/700, pílula de 32) no alto à esquerda; foto a 55% de opacidade; preço em `--suave`; sem "+" |
| Sem foto | quadro `--faixa` com o desenho de flor (`Flower2`), 72, na cor `--texto-faixa` |
| Loja sem produto | "Esta loja está preparando o catálogo. Volte em breve." As seções da ideia e da assinatura não existem |
| Busca vazia | "Nada por aqui. Tente outra palavra ou categoria." |

### 2.3 Janela do produto
- `dialog` de até 980 × (altura da tela − 24), canto 26. Duas colunas `1.05fr 1fr`: foto (mínimo 560, até 80vh) e texto com 34 de espaço, vão 16. Até 760: uma coluna, foto de 46vh, texto com 22 × 20.
- Ordem: `h2` nome (44; 36 em 390), descrição, "Tamanho" e "Cuidados" quando houver **(novo)**, preço (27/700), quantidade, linha com "Colocar na sacola" e coração.
- Quantidade: botões de 46, "Menos um" e "Mais um", de 1 a 20; o preço acompanha. "−" desligado em 1, "+" em 20. O número é `aria-live="polite"`.
- Fechar: "×" de 46 a 14 do canto, `aria-label` "Fechar". Também Esc, toque fora e o botão voltar.
- Entra em 450 ms `--sai`, de `scale(.94) translateY(20px)`. O fundo clareia em 300 ms.
- O endereço vira `/p/{id}` (`/produto/{id}` leva para lá); abrir direto mostra a casa com a janela aberta, sem abertura. O botão voltar fecha.
- "Colocar na sacola" fecha a janela, põe na hora, avisa "{produto} na sacola" e voa da foto grande.

| Estado | O que aparece |
|---|---|
| Em falta | selo "Em falta", sem quantidade, botão desligado "Em falta no momento". O coração continua |
| Produto não existe | vai para a casa com o aviso "Este produto não está mais no catálogo." |
| Já tem 20 | "O máximo é 20 de cada. Sua sacola ficou com 20." |
| 20 produtos diferentes | "Sua sacola já tem 20 produtos diferentes. Tire um para colocar outro." |

### 2.4 Sacola em 3 passos
Gaveta à direita, `min(520px, 100%)`, altura toda, entra em 450 ms `--sai` de `translateX(100%)`. Cabeçalho preso: `h2` 32 e "×" de 46, espaço 18 × 24. Corpo com 20 × 24 × 40 e vão 18. Ao trocar de passo, rola para o alto e o foco vai para o título. `/lista` abre a sacola. Fechar não perde nada enquanto a aba está aberta.

**Passo 1, "Sacola".** Linha: foto 84 × 100 (canto 12), nome 21, quantidade com botões de 44, valor. "−" em 1 tira o item: "Tirar: {produto}"; o foco vai para o próximo item ou para o título. A assinatura não tem quantidade: mostra "Tirar" **(novo)**. Depois "Total" (23/700), "A taxa de entrega é combinada com a loja." e "Preencher entrega".
Vazia: "Sua sacola está vazia. Que tal começar pelas flores da estação?" e "Ver flores".

**Passo 2, "Entrega".** Títulos de grupo na letra da loja, 27. Campo com 50 de altura, canto 14, rótulo 15/700 a 5. Opção com 52, duas colunas, vão 8. **Ajuste:** erro 6 abaixo do campo; hoje o contorno do foco cobre o texto do erro.

| Grupo | Campo | Erro |
|---|---|---|
| "Quem está comprando" | "Seu nome" (`name`, 80) | "Escreva seu nome." Com 1 letra: "Escreva o nome completo." |
| | "Seu WhatsApp" (`tel-national`, "(11) 90000-0000", máscara) | "Escreva o número com DDD." |
| "Quem vai receber" | "Eu mesmo" (marcado), "Outra pessoa" | |
| | "Nome de quem recebe", "Telefone de quem recebe" | "Escreva o nome de quem recebe." / "Escreva o número com DDD." |
| "Entrega" | "Entregar" (marcado), "Retirar na loja" | |
| | "Rua" | "Escreva a rua." |
| | "Número" | "Escreva o número." |
| | "Complemento (opcional)" | |
| | "Bairro" | "Escreva o bairro." |
| | "Cidade" | "Escreva a cidade." |
| | "Ponto de referência (opcional)" | |
| | "Dia" (data, mínimo e máximo do servidor, começa na primeira) | os três do 2.4.1 |
| | "Período": "Manhã", "Tarde" | |
| "Cartão" | "Mensagem (opcional)", 3 linhas, 160 letras; a partir de 130, "{n} de 160" **(novo)** | |

- Com uma só modalidade, a opção não aparece; o grupo diz "Entrega" ou "Retirada na loja".
- Com assinatura, abaixo de "Dia": "É o dia da primeira entrega." **(novo)**
- Trocar para "Retirar na loja" esconde o endereço sem apagar.
- Embaixo: "Total", "Conferir pedido" e, em contorno, "Voltar à sacola".

**Passo 3, "Seu pedido".** "É esta a mensagem que a loja recebe, já com tudo preenchido:", balão com canto `4px 20px 20px 20px`, "Enviar no WhatsApp", "Corrigir dados" (contorno). Apoio, no lugar da frase da simulação: "O número do pedido entra ao enviar." **(novo)** O botão cria o pedido; ocupado: "Enviando". Deu certo: cena de compra.

#### 2.4.1 Erros e mudanças no envio
Nada muda em silêncio, e o pedido só sai com um novo toque. A nova tentativa usa a mesma chave.

| Caso | Onde | Texto |
|---|---|---|
| Dia vazio | campo | "Escolha um dia." |
| Fora do prazo | campo | "Escolha um dia entre {primeira} e {última}." |
| Dia sem atendimento | campo | "A loja não atende nesse dia. Escolha outro." |
| Preço mudou | volta ao passo 1, aviso na linha | "O preço mudou de {antigo} para {novo}." |
| | aviso acima do botão, com o foco | "O total agora é {total}. Confira e envie de novo." |
| Assinatura mudou | passo 1, na linha | "A assinatura mudou de {antigo} para {novo} por mês." |
| Assinatura saiu | alto do passo 1 | "A loja não oferece mais esta assinatura. Ela saiu da sua sacola." |
| Item em falta ou excluído | alto do passo 1 | "{produto} está em falta e saiu da sua sacola." / "{produto} não está mais no catálogo e saiu da sua sacola." |
| Data deixou de valer | passo 2, no campo | "O dia {dia/mês} não está mais disponível. Escolha outro." |
| Modalidade saiu | passo 2 | "A loja mudou as opções de entrega. Confira a sua escolha." |
| Falhou | passo 3, acima do botão | "Não deu para enviar. Seus dados continuam aqui." e o botão vira "Tentar de novo" |
| Sem internet | igual | "Sem internet. Seus dados continuam aqui." e "Tentar de novo" |
| Muitos pedidos (429) | igual | "Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo." |

#### 2.4.2 Mensagem
O formato é o de `docs/contratos.md`, C5. A prévia do passo 3 usa a mesma função, com "Pedido" e o nome da loja, sem número, na primeira linha. "Quem recebe: a mesma pessoa" quando for quem compra. Mensagem de cartão cortada por tamanho: aviso acima do botão, "O cartão ficou grande demais e foi encurtado. Confira."

### 2.5 Coração e favoritas
- Primeira marcação: oito pétalas de 13 × 21 saem do centro (`-31px`, `scale(1.25)` em 45%; somem a `-62px`), 900 ms, `cubic-bezier(.2,.8,.3,1)`. O coração vai de `.2` a `1.45`, `.9` e `1` em 620 ms. O coração do topo pula a 1,25 em 420 ms, depois de 380. Aviso: "{produto} nas favoritas". Desmarcar só muda o preenchimento.
- **Janela:** até 560, canto 26, espaço 28. `h2` "Suas favoritas" e "Guardadas neste aparelho." Linha: foto 78 × 92, nome, preço, "Pôr na sacola" e o coração marcado para tirar **(novo)**. Em 390, botão e coração descem para a segunda linha.
- Vazia: "Toque no coração de uma flor para guardar aqui." Em falta: selo no lugar do botão.
- Limite: "Você já guardou 100 flores. Tire uma para guardar outra." **(novo)**
- "Entre para guardar", nome, e-mail e "Sair da conta" não são construídos.

### 2.6 Assinatura de flores
Fica antes de "Sobre" (ou do rodapé). Duas colunas `1.1fr 1fr`, vão 50 × 80, 96 em cima e embaixo; uma coluna e 64 até 860. `h2` e frase são do estilo (seção 4).

1. **Ritmo** (`fieldset`, legenda escondida "Ritmo"): "Toda semana" (marcado), "A cada 15 dias", "Todo mês". Pílulas de 48.
2. **Tamanho** (legenda "Tamanho"): linhas de 80, canto 20, com nome, apoio e preço **por entrega**. Marcada: anda 12 para a direita (5 até 860) em 350 ms e ganha contorno de 3. Começa no do meio ou no primeiro que existir.
3. Valor do mês (letra da loja, 40), "por mês, {n} entregas" ("1 entrega") e "Assinar". `aria-live="polite"`.
4. **Baralho** (enfeite, `aria-hidden`): 4, 2 ou 1 cartas com moldura branca de 6, canto 20 e legenda: "Primeira semana" a "Quarta semana", "Primeira quinzena" e "Segunda quinzena", ou "Uma vez por mês". Caem de `translate(70%, -130%) rotate(40deg)`, 750 ms `--sai`, 110 entre elas. Desvios: ângulo `k × 8°`, onde `k` é a distância do meio. Fotos dos 4 produtos mais novos com foto, repetindo se faltar.

Os preços têm centavos, pela conta do prompt. "Assinar" avisa "Assinatura {tamanho} na sacola" e troca a que já estava lá. Setas do teclado mudam ritmo e tamanho.

### 2.7 Sobre e rodapé
**Sobre:** duas colunas iguais, `--faixa`. Foto de 420 a 680 de altura, texto com 90 × 60, `{sobre}` em 19, botão. Em 860, foto em cima (até 460) e texto com 48 × 20 × 64. Sem `{sobre}`, não existe. Foto: a do segundo produto mais novo com foto; se não houver, a capa; se não houver, `--faixa` com o desenho. O título é do estilo.

**Rodapé:** um conteúdo, seis composições. Medidas e desenho em 11.1; botão de animações em 11.2.

### 2.8 Abertura, pétalas, voo e cena de compra
**Abertura:** camada `z-index` 90, `aria-hidden`, sem receber clique em nenhum estilo. O primeiro toque ou tecla tira a camada e ainda vale na página. Remover o elemento ao fim.

**Pétalas:** um `<canvas>` acima da página, sem clique. Tamanho 8 a 23, queda de 32 a 78 px/s, balanço de 22; com mouse, o vento segue o movimento (limite de 160). Só PETALA e CORES têm chuva contínua, 26 no computador e 12 no celular, apenas na primeira tela. Estouro: 26 ao pôr na sacola, 34 ao trocar de cor ou parar a roda, dentro dos limites do prompt. As pétalas não podem passar sobre a pílula do produto por mais de 1 s: hoje o estouro cobre "Eu quero" em 390, então ele sai do centro do disco para cima.

**Voo padrão:** cópia da foto, 720 ms, `cubic-bezier(.45,.05,.3,1)`: no 60% está a 55% do caminho, 30 acima, com `scale(.42)`; termina com 28 de largura e metade da opacidade. No fim, a sacola pula a 1,18 em 380 ms e solta o estouro. **O número muda no toque**, não no fim do voo. Uma cópia por vez: novo toque troca a anterior (hoje, 30 toques criam 30 cópias).

**Cena de compra:** `dialog` na tela toda, `--abertura`, conteúdo no centro, vão 16. Buquê de até 330 (72% da largura, 44% da altura), `h2` `clamp(40px, 6.4vw, 76px)`, frase até 40 letras por linha e os botões "Abrir o WhatsApp" (cheio, com o foco) e "Voltar à loja" (contorno).

| Parte | Começa | Dura | Movimento |
|---|---|---|---|
| Botões | 0 | 0 | **ajuste:** visíveis desde o início, já na posição final (hoje só aparecem em 2,15 s) |
| Hastes, 5 | 0, + 90 ms | 700 | crescem da base |
| Flores, 5 | 450, + 120 ms | 750 | `scale(0) rotate(-140deg)`, `--mola` |
| Papel, 3 dobras | 1150, 1350, 1500 | 650 | giram 75° até fechar |
| Laço | 1750 | 600 | `scale(0)`, mola |
| Título e frase | 2000 | 600 | sobem 14 |
| Pétalas caindo | 1700 a 3200 | 2,6 a 5,2 s | 32 no computador, 16 no celular |
| Balanço | 2500 | 3,4 s, repete | 2,5° |

Frase: "Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá." Com assinatura: "Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido e combina a assinatura." Título na seção 4. A cena fica em `/pronto`. Sem pedido na memória (página recarregada), vai para a casa. Apoio, abaixo dos botões: "Se fechar ou recarregar esta página, a mensagem se perde." **(novo)**

### 2.9 Carregando, erro e sem internet
- **Carregando (novo):** antes de o tema chegar, branco com blocos `#ececec`, sem nome nem cor: topo de 71, primeira tela inteira e 4 cartões. Sem brilho passando. `aria-busy="true"` e "Carregando" escondido. A abertura começa quando tema, letra e capa estão prontos, ou depois de 800 ms.
- **Capa que não carrega:** fica a cor da primeira tela, com o texto. **Foto que não carrega:** mesmo quadro de produto sem foto.
- **Não abriu a loja (novo):** Nunito, `#2a2a2a` sobre branco: "Não deu para abrir a loja", "Confira sua internet e tente de novo.", "Tentar de novo".
- **Sem internet, com a loja aberta:** faixa abaixo do topo, `--texto` com `--fundo`, 14 × 20, `role="status"`: "Sem internet. Sua sacola está guardada." Some sozinha.
- **Aviso rápido:** pílula `--texto`, 14 × 24, 700, a 26 da borda, sobe em 400 ms e fica 2,4 s. Largura pelo conteúdo, até a tela menos 32 (hoje quebra em 3 linhas em 390 porque só usa metade da tela). `role="status"`, também por cima das janelas.

## 3. Mensagens comuns
| Situação | Onde | Texto |
|---|---|---|
| Carregando | esqueleto | "Carregando" (só leitor de tela) |
| Erro ao abrir uma tela | no lugar do conteúdo, no centro, com ícone `Info` | título "Não deu para carregar", texto "Confira sua internet e tente de novo.", botão "Tentar de novo" |
| Erro ao salvar | aviso de erro acima do botão | "Não deu para salvar. Tente de novo." |
| Sem internet, site | aviso de erro abaixo do topo | "Sem internet. Sua sacola está guardada." |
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
- "Sair sem salvar" vale para visual, assinaturas, novo horto, dados do horto, produto e atendimento, só se algo mudou.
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

## 4. Os seis estilos

Vale para todos:
- `h1` é `{frase}`, com uma exceção: na NOITE o letreiro é `{nome}` e `{frase}` vira o título de "Sobre".
- `{apoio}` é a frase da primeira tela nos seis. Os textos de exemplo e os iniciais do horto novo estão em `docs/contratos.md`; em CORES, NOITE e RODA o inicial é a instrução de uso. Vazio, não deixa espaço.
- Títulos de seção são texto do estilo, iguais em toda loja que o usa.
- Capa vazia: `--abertura` lisa com o desenho de flor, 160, a 20% de opacidade no lugar da foto.
- Primeira tela sem produto: o botão principal some.
- Foto real varia muito. O texto nunca depende da foto: cada estilo tem um véu fixo, descrito abaixo.
- Tempos de abertura já corrigidos para liberar a página em até 2 s. Entre parênteses, o valor da simulação quando mudou.

**Cores iniciais** (fundo, papel, faixa, botao, preco, texto, contorno, abertura):

| Estilo | Combinação | Valores |
|---|---|---|
| PETALA | Vinho | `#fff4f2 #ffffff #ffd9d6 #d81e5b #b31248 #33111f #efcfcd #2b0c1a` |
| MATA | Mata | `#f3f6ea #ffffff #d5e6c4 #2c7a3f #17552a #132a1b #d3dfc3 #0c2417` |
| CORES | Sol | `#fffaf0 #ffffff #ffecb8 #3a2100 #3a2100 #2a1b0c #ffe3a0 #ffc62e` |
| TRACO | Céu | `#fbfcfb #ffffff #dcebee #c53d1a #a9330f #16211d #d5dfdc #d9eef0` |
| NOITE | Noite | `#0e0d15 #17151f #d6ff5a #ff4f8b #d6ff5a #f5f2ea #34303f #08070d` |
| RODA | Chiclete | `#fff5fa #ffffff #ffd3e4 #d3165f #00563c #3a0a22 #ffc3da #ff8fbe` |

### 4.1 PETALA (`atelie.html`)
Italiana 400. Caveat 500 só no bilhete. Forma: canto 18 nas fotos, pílulas, bilhete com canto 4.

| Cor | Onde |
|---|---|
| `abertura` | primeira tela, rodapé, cena de compra |
| 86% abertura + 14% botao | "As flores são para" (simulação: `#43152a`) |
| `botao` | botões e a seção inteira do cartão, com `--texto-botao` |
| `faixa` | assinatura, "Sobre", frases sobre fundo escuro |
| Fixas | pétalas `#ffd3cf/#f08a94`, `#ffc2a8/#e8745f`, `#ffe6e1/#f3aeb4`, `#e85c80/#a8123f`; bilhete `#fffdf9` |

Menu: "Ocasiões", "Flores", "Cartão", "O ateliê", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início (tela inteira) | texto à esquerda, até 700; `h1` 124 / 0,94; capa à direita em 58% | `h1` 66, mesma divisão | capa na largura toda, 22% livre embaixo; texto embaixo, `h1` 54 |
| 2. "As flores são para" | `1.05fr 1fr`; opções 78 / 1,12; foto 702 × 860 | uma coluna; opções 43; foto 768 × 560 | opções 40, linha de 45; foto 390 × 475 |
| 3. "Flores da estação" | grade de 4 | 2 | 2 |
| 4. "O cartão fala por você" | duas colunas, vão 60; foto até 560; bilhete 68% da foto, saindo 6% à esquerda, `rotate(-4deg)` | uma coluna, vão 36 | bilhete 78%, 283 × 166, letra 23 |
| 5. Assinatura, 6. "Feito sem pressa", 7. Rodapé | peças comuns | | |

- Início: botões "Achar o buquê certo" (vai para 2) e "Ver todas as flores" (contorno). Véu: `linear-gradient(90deg, abertura 2%, 25% de abertura em 38%, transparente 65%)` mais 80% no alto até 24%. Em 390, de baixo para cima, 4% cheio até 35% no meio.
- Assinatura: "Flores sem precisar lembrar" / "Escolha o ritmo. A cada entrega, um buquê diferente com o que estiver mais bonito." Botão do Sobre: "Escolher flores". Cena: "Seu buquê está quase lá".

**Ideia própria, ocasião.** Lista de botões na letra da loja: "Um amor", "Minha mãe", "Um aniversário", "Pedir desculpa", "Minha casa" (`AMOR`, `MAE`, `ANIVERSARIO`, `DESCULPA`, `CASA`), só as que têm produto.
- Escolhida: branca, 18 para a direita, 450 ms. As outras: `--faixa` a 42% (3,2 de contraste, permitido porque a letra tem 40 ou mais). Foco leva a 100%.
- A foto troca em círculo a partir da esquerda, `scale(1.15)` a 1, 850 ms `--sai`. Embaixo dela, cartão branco (canto 22, a 20 das bordas) com nome, preço e "Ver buquê", que abre a janela. Em 768 e 390 o botão ocupa a linha toda. `aria-live="polite"`.
- Mostra o produto mais novo da ocasião. Botões com `aria-pressed`; Tab anda, Enter escolhe.
- Se a mensagem do cartão estiver vazia, "Ver buquê" sugere: "Eu escolheria você de novo.", "Mãe, obrigado por tudo que eu nem percebi.", "Feliz aniversário! Que seja um ano bonito.", "Errei. Posso tentar de novo?", "Para mim, porque hoje eu mereço."
- **Pouco produto:** menos de 2 ocasiões, "Acabaram de chegar" **(novo)** com os 3 mais novos no lugar das opções, mesma lista e mesma foto. Com 1 ou 2 produtos, mostra os que houver. Sem produto, a seção não existe.

**Cartão.** "Escreva aqui e veja como fica. Ele vai junto com o buquê." Campo "Sua mensagem", 160 letras, ligado ao campo "Mensagem (opcional)" da sacola nos dois sentidos. Vazio, o bilhete diz "Escreva algo bonito aqui". Ideias: as quatro primeiras ocasiões, pílulas de 44, trocam o texto e o bilhete balança em 480 ms. Com foco na seção, o bilhete endireita e cresce a 1,04 em 500 ms. Foto: o segundo produto mais novo. Bilhete de 160 letras: 23 e altura livre. O bilhete é `aria-hidden`.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Abertura: seis pétalas gigantes saem do centro, `translateY(-120vmax) scale(.6)`, giram 50° | 600 (750) | 1350 | `cubic-bezier(.7,0,.3,1)` |
| Nome no meio, `clamp(44px, 9vw, 120px)`: sobe e some crescendo a 1,3 | 0 / 700 (800) | 500 / 400 | ease |
| `h1`, linha por linha, de baixo | 0, + 100 | 1000 | `--sai` |
| Frase / botões | 500 / 620 | 700 | ease |
| Capa, `scale(1.28)` a `1.02` | 0 | 2400 | `--sai` |

Leve: sem chuva, sem crescimento da capa. Sem movimento: bilhete reto na troca, foto troca direto.

### 4.2 MATA (`vale.html`)
Quicksand: 700 no `h1`, 600 nos títulos, espaço entre letras −0,02em. Canto 26 nas fotos.

| Cor | Onde |
|---|---|
| `abertura` | primeira tela, rodapé, cena de compra |
| `botao` | botões e fundo da assinatura, com `--texto-botao` |
| Fixas | acento `#e9f56b` com texto `#132a1b` (botão da primeira tela e "Assinar"); bola da lua ao sol, em 11.3; fundos da luz, abaixo; folhas `#cfe89a/#5f9a3f`, `#8fc77a/#2c6b3a`, `#e9f56b/#8fae33`; coração `#c2224f` |

Menu: "Achar pela luz", "Plantas", "O horto", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início: 190svh, cena presa de 100svh | texto no centro, `h1` 144 / 0,9 | 77 | 52 |
| 2. "Quanta luz tem o seu cantinho?" | título e controle em duas colunas, vão 70; 3 plantas de 400 × 533, vão 20 | uma coluna; fila que rola, cartão de 553 | cartão de 266 × 355 (76%), o próximo aparece |
| 3. "Todas as plantas" | grade de **3** | 2 | 2 |
| 4. Assinatura, 5. "Planta boa é planta certa", 6. Rodapé | peças comuns | | |

- Início: capa com véu de 38% de preto (simulação: `brightness(.62)`), sombra no texto, botão "Achar a minha planta". As duas samambaias são desenho do estilo, 62% de largura cada, recortadas em transparência no próprio arquivo e já escurecidas a 72%, sem máscara nem filtro ao vivo.
- Assinatura: "Uma planta nova sem sair de casa" / "Diga o ritmo e a gente escolhe a próxima pela luz da sua casa." Botão do Sobre: "Escolher pela luz". Cena: "Sua planta vai para casa".

**Ideia própria, folhas e luz.** As folhas abrem com a rolagem: `a = 0,24 + 0,76 × rolagem da cena`; cada uma anda `a × 88%` para fora e gira `a × 9°`. Aplicar direto nas duas folhas, no laço único.

| Posição | Rótulo grande (20/700) | Fundo | Texto | Contraste |
|---|---|---|---|---|
| 0 `SOMBRA` | "Quase nada de luz" | `#0c2417` | branco | 16,4 |
| 1 `CLARO` (início) | "Claro, mas sem sol" | `#475431` | branco | 8,1 |
| 2 `MANHA` | "Sol de manhã" | `#949453` | `#020402` | 6,5 |
| 3 `PLENO` | "Sol o dia todo" | `#f3e27a` | `#020402` | 15,6 |

- Controle contínuo de 0 a 3, com bola de 46 que vai da lua ao sol: desenho, fundo, cor do texto e movimento em 11.3. Pontas: "Escuro" e "Sol o dia todo".
- Quatro camadas de fundo prontas; só a opacidade muda, junto com a bola.
- Até 3 plantas com aquela luz, as mais novas, que brotam de baixo: 700 ms `--sai`, 80 entre elas. Cartão: nome 28 e preço sobre degradê escuro de 86%. Toque abre a janela. A fila volta ao começo.
- Com 2 ou 3 posições preenchidas, o controle para na mais próxima que tem planta e só elas existem. **Pouco produto:** com menos de 2, título "Chegaram agora" **(novo)**, fundo da posição 1, sem controle, 3 mais novas.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Folhas entram, `translate(±34%) rotate(±8deg)` | 0 | 1500 | `--sai` |
| `h1` / frase / botão sobem 14 | 250 / 450 / 550 | 900 / 800 / 800 | ease |
| Folhas do estouro na sacola | fim do voo | até 1,9 s | |

Sem camada de abertura: a página já nasce usável. Sem chuva de fundo. Leve: folhas abrem até `a = .62` e param. Sem movimento: igual, e o início tem 100svh.

### 4.3 CORES (`flor.html`)
Gilda Display 400. Forma: foto do cartão com alto em arco (`999px 999px 18px 18px`); cartão largo com 18; disco redondo.

A loja usa um par vivo, `--f` (fundo forte) e `--t` (texto sobre ele). Ele pinta a primeira tela, a assinatura e a cena de compra, e gera `--fundo` (10% de f + branco), `--faixa` (38%) e `--contorno` (45%).

| Cor | f | t | f × t | Rodapé | Botão sobre branco |
|---|---|---|---|---|---|
| Amarelo | `#ffc62e` | `#3a2100` | 9,57 | `#3a2100` | t |
| Vermelho | `#c4122f` | `#fff1e6` | 5,46 | `#1d0d12` | f, texto branco |
| Azul | `#2f3fb4` | `#eef0ff` | 7,44 | `#1d0d12` | f, texto branco |
| Branco | `#f0ead9` | `#2f3a1c` | 10,03 | `#2f3a1c` | t |
| Rosa | `#f7a1b8` | `#4c0f26` | 7,66 | `#4c0f26` | t |

- Os cinco pares são fixos do estilo. Ao abrir valem as cores do cadastro, com `f = --abertura` e `t = --texto-abertura`; se `abertura` for uma das cinco, ela já vem marcada.
- **Correção:** em Vermelho e Azul, "Eu quero" fica claro sobre a pílula branca (1,1). Todo botão sobre branco usa a última coluna.

Menu: "Pela cor", "Flores", "A floricultura", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início (tela inteira) | `1.1fr 1fr`; `h1` 104 / 0,95; disco 677 (até 720) | uma coluna, disco em cima com 553; `h1` 55 | disco 343 (até 54svh); `h1` 52 |
| Botões de cor | 62, vão 12; marcada × 1,18 | 52 | 52 |
| Pílula do produto | embaixo à esquerda do disco, 363 × 76 | no centro, 6% para fora | até 92% da largura |
| 2. "Flores para levar hoje" | grade de 4 | 2 | 2 |
| 3. Assinatura | fundo f | | |
| 4. "Colorido de propósito" (Sobre) | faixa de 78svh, foto toda, título 96 embaixo à esquerda (até 11 letras por linha), texto à direita | título 54 | título 44, texto embaixo |
| 5. Rodapé | | | |

- Início: `{apoio}` ("Toque em uma cor. A gente mostra a flor."), cores, "Ver todas as flores". Véu do Sobre: de transparente em 20% a `rgb(30 14 4 / .85)`.
- Anel do disco: 24 traços, `inset: -5%`, uma volta em 60 s.
- Assinatura: "Sua casa sempre com cor" / frase da PETALA. Cena: "Lá vem cor!", laço `#c4122f`, miolo `#4a2a00`.

**Ideia própria, cor.** Botões redondos, `aria-label` com o nome, `aria-pressed`, grupo "Cores". Só as cores com produto.
1. Um círculo da cor nova cresce do botão tocado por trás do conteúdo da primeira tela, `scale(0)` a 1, 700 ms `--sai`; os textos mudam em 120 ms, sem passar por cinza. No fim, a base assume e o círculo sai. O resto da página troca de uma vez, porque está fora da tela. (Hoje a página toda é repintada por 800 ms.)
2. A foto entra em círculo, `rotate(-40deg) scale(1.3)` a normal, 900 ms `--sai`. Estouro de 34 pétalas da cor. A chuva de fundo muda de cor junto (hoje continua amarela).
3. Pílula: nome, preço e "Eu quero", que abre a janela.
4. Na grade, os produtos daquela cor ganham anel: 5 de `--fundo` e 4 de f.
- **Pouco produto:** menos de 2 cores, sem botões; pílula com o mais novo e, no lugar das cores, 3 miniaturas redondas de 62 dos mais novos, "Ver {produto}" **(novo)**.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Abertura: 5 cortinas redondas encolhem até o disco (74% × 50%; em 390, 50% × 32%), rosa, azul, vermelho, creme, laranja `#ff8a1f` | 250, + 170 | 800 cada | `cubic-bezier(.8,0,.2,1)` |
| `h1` por linha | 0, + 100 | 1000 | `--sai` |

Cada cortina é um círculo de 300vmax que vai de `scale(1)` a `scale(0)`: mesmo desenho, sem `clip-path`. Leve: troca de cor direta, anel parado, sem chuva. Sem movimento: igual.

### 4.4 TRACO (`linha.html`)
Poiret One 400, letras −0,02em, `h3` 27. Forma fixa do estilo: foto em pílula, canto 200 (larga 260); com mouse, canto 24. O canto do cadastro vale para janela e campos. Traços de 1,5 a 2.

| Cor | Onde |
|---|---|
| `abertura` | primeira tela |
| `faixa` | "Sobre" e assinatura (simulação: `#cfe6ea` na assinatura, 3 pontos mais escura; usar `faixa`) |
| `texto` | rodapé, fio, traços |
| `fundo` | abertura da página e cena de compra |
| `botao` | botões, sempre com `--texto-botao` |
| Fixa | coral `#e2502c`, só em traço (também no rodapé, 4,3) e coração marcado (3,8 sobre branco: nunca em texto nem em botão) |

Menu: "Na fila", "Todas", "O ateliê", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início (tela inteira) | capa em tudo; `h1` no alto, centro, 124, uma linha se couber; pílula embaixo, 1240 × 82 | `h1` 66; pílula em duas linhas | `h1` 74 / 0,86, até 2 linhas; cartão de canto 28, botão na largura toda |
| 2. "Penduradas para você" | peças de 330, vão 46, alturas 430, 360, 300, 410, 330, 440, 350, 400 e repete | igual | peças de 281 (72%) |
| 3. "Todas as hastes" | grade de 4; coração a 62 de baixo, encostado à direita | 2 | 2 |
| 4. Assinatura, 5. "Um vidro basta", 6. Rodapé | peças comuns | | |

- Início: `{apoio}` e "Ver as hastes" na pílula `--fundo`. **Véu novo:** de `abertura` cheia no alto até 24% e transparente em 60%, porque o título fica direto sobre a foto e uma capa escura o apagaria. Na capa de exemplo não se nota.
- `h1` de `{frase}` com mais de 28 letras: até 2 linhas em 1440.
- Assinatura: "Uma haste nova na sua mesa" / "Escolha o ritmo. A flor muda a cada entrega, o vidro continua o mesmo." Cartas em pílula. Botão do Sobre: "Escolher uma haste". Cena: "Feito em poucos traços", buquê só em contorno.

**Ideia própria, fila.** Um fio de 1,5 no alto cresce com a rolagem, de 18% a 100%. Cada peça pende dele por 24 de linha e balança pela velocidade do arrasto: até 9°, menos 20% e 40% nas vizinhas, e volta com `cubic-bezier(.3,1.8,.5,1)` em 700 ms, 70 ms depois de parar.
- Rolagem nativa com encaixe suave; arrastar com o dedo já funciona. Setas "←" e "→" de 54, "Anterior" e "Próxima", andam 380 e ficam desligadas nas pontas **(novo)**.
- Teclado: a fila é uma região com nome "Fila de flores"; Tab passa peça por peça e a traz para dentro da tela; Enter abre.
- Até 8 produtos, os mais novos. **Pouco produto:** com 1 a 3, centralizados, sem setas, fio inteiro. Sem foto: pílula com o desenho.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Abertura: caule e folha desenhados | 0 | 800 (1000) | ease-in-out |
| Oito pétalas em coral | 400 (550) | 800 (1000) | ease-in-out |
| Folha branca some | 1300 (1750) | 400 (500) | ease |
| Capa floresce em círculo do ponto 50% × 38% | 1150 (1550) | 1200 (1500) | `--sai` |
| `h1` / pílula | 1300 / 1450 (2100 / 2300) | 700 / 550 | ease |

**Voo:** um fio coral de 3 desenha uma curva da foto até a sacola em 710 ms e some em 1150; no fim, uma flor de 6 pétalas abre girando, 620 a 1420 ms. Leve: some só o papel branco, sem desenho; fila sem balanço. Sem movimento: fio inteiro, peças retas.

### 4.5 NOITE (`jasmim.html`)
Tilt Neon 400. Fundo escuro em tudo (`color-scheme: dark`). Canto 10 nas fotos.

| Cor | Onde |
|---|---|
| `abertura` | primeira tela, rodapé, cena de compra |
| `papel` | "Sobre", janelas, sacola |
| `faixa` | sacola e coração do topo, assinatura, aviso rápido, contorno do cartão com mouse; texto em cima: `--texto-faixa` |
| `botao` | botões, brilho do letreiro. Texto `--texto-botao` (6,4) |
| `texto` | chip marcado e "+", com `--fundo` por dentro |
| Fixas | letreiro `#ffd9e6`; botão pequeno `#23202e`; vaga-lume `#fbffe0`, `#d6ff5a` |

Na assinatura, tamanhos em `--fundo` com `--texto`; botão em `--abertura` com `--faixa`.
Menu: "Lanterna", "Flores", "A loja", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início (tela inteira, mínimo 600) | mural 4 × 2, vão 3; as fotos 1 e 6 ocupam 2 colunas; letreiro 130 / 0,92 embaixo à esquerda | mural 2 × 4; letreiro 69 | letreiro 52, botões embaixo |
| Luz: raio do claro | 330 (até 34% da largura) | 190 | 190 |
| 2. "Abertas depois do sol" | grade de **3** | 2 | 2 |
| 3. Assinatura, 4. Sobre com `{frase}` no título, 5. Rodapé | peças comuns | | |

- Início: letreiro `{nome}`, `{apoio}` ("Passe a luz pelo escuro. Achou uma flor? Toque nela."), "Acender tudo" / "Apagar" (`aria-pressed`) e "Ver a lista".
- Véu fixo: canto de baixo à esquerda, `linear-gradient(20deg, 88% até 12%, transparente 52%)`. **Novo:** 80% no alto, sumindo em 140, porque com tudo aceso o menu cai sobre flor branca.
- Assinatura: "Toda semana, uma noite acesa" / "Flores novas para a sua sexta, no ritmo que você escolher." Botão do Sobre: "Escolher agora". Cena: "A noite floresceu".
- Fotos da grade: escurecidas a 55%; com mouse ou foco, acendem em 500 ms com contorno de 2 em `--faixa`. No toque, acendem piscando ao entrar na tela, 1100 ms depois de 350. Usar véu preto com opacidade, sem filtro.

**Ideia própria, lanterna.** Duas camadas pintadas uma vez (escuro com furo e brilho amarelo) andam por `transform` atrás do dedo ou do mouse, 11% da distância por quadro. Sem toque por 2,6 s, passeia sozinha. O dedo na vertical rola a página.
- Camada do escuro com 2 × a largura e 2 × a altura da primeira tela, e não 300vmax: hoje ela tem 4320 × 4320, memória demais para celular simples.
- "Acender tudo" baixa o escuro a 15% em 900 ms. Fica ao lado do texto e é o caminho sem mira.
- Cada foto é botão com o nome do produto. Pelo teclado, a luz vai para a foto com foco. Tab passa pelas 6 e chega em "Acender tudo".
- **Pouco produto:** 2 a 5 com foto, repete, e as repetidas ficam fora do teclado e do leitor. Menos de 2: a capa em tudo, com lanterna. Em 390, a foto 6 fica atrás do texto: é a repetição que não faz falta.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Abertura: preto some | 700 (1000) | 700 (900) | ease |
| Letreiro pisca: apaga em 0, 8, 14, 30, 36 e 52% e acende em 4, 10, 32, 44 e 60% | 300 (500) | 1600 (1700) | passos |

O piscar tem até 4 clarões por segundo na simulação. **Limitar a 3** (tirar o par de 8 a 10%), por segurança de quem tem epilepsia. Fazer com duas cópias do texto, apagada e acesa, trocando só a opacidade; a cópia é `aria-hidden`.
**Voo:** 7 vaga-lumes de 84, 70 entre eles, 1100 ms, ondulando até a sacola. A foto clareia uma vez, 600 ms, com véu branco. Leve: lanterna só responde ao dedo. Sem movimento: a luz fica parada em 62% × 36%, segue o toque sem deslizar, e "Acender tudo" funciona.

### 4.6 RODA (`gira.html`)
Shrikhand 400, linha 1,02. Canto 34 nas fotos da grade e das cartas, fixo do estilo; o canto do cadastro (26) vale para janela e campos.

| Cor | Onde |
|---|---|
| `abertura` | primeira tela, com `--texto` (7,96); uma pétala do rodapé |
| `botao` | botões, "+", contorno de 2 pétalas |
| `preco` | rodapé, assinatura, seta da roda, contorno de 2 pétalas |
| Fixas | amarelo `#ffd400` (miolo, faixa, tamanhos; texto `#3a0a22`, 11,8); sombra do miolo `#c99700`; laranja `#ff5a2a` com `#2d0719` (Sobre e cena, 5,8) |

Menu: "Girar", "Flores", "A Dona", "Assinatura".

| Seção | 1440 | 768 | 390 |
|---|---|---|---|
| 1. Início | `1fr 1.15fr`; `h1` 109 / 0,92; roda 720 (até 86svh) | uma coluna, roda em cima com 512; `h1` 14vw, no máximo **72** | roda 343 (até 50svh); `h1` 55 |
| Miolo "Gira!" | 180, letra 45 | 128, 24 | 86, 24 |
| Cartão do sorteado | 480 × 92, canto 26 | igual | 350 × 78 |
| 2. Faixa amarela | 100 de altura, letra 60 | 75, 35 | 70, 30 |
| 3. "Escolhe com o olho" | grade de 4 | 2 | 2 |
| 4. Assinatura, 5. "Aqui flor não fica séria", 6. Rodapé | peças comuns | | |

- `h1` em 768 tinha 107 e empurrava "Quero essa" para fora da tela; com 72 cabe.
- Início: `{apoio}` ("Não sabe o que escolher? Deixe a flor decidir."), cartão com nome, preço e "Quero essa".
- Faixa (enfeite, `aria-hidden`): "Flor na mesa, riso na sala. Buquê na mão, abraço certo.", volta em 26 s, para fora da tela.
- Assinatura: "Surpresa com hora marcada" / "A gente gira a flor por você. O que sair, chega na sua porta." (a simulação cita "a Dona"). "A Dona", no menu, vira "A loja". Botão do Sobre: "Girar de novo". Cena: "Embrulhado e dançando".
- **Correção:** na assinatura, o botão com mouse fica verde sobre verde e some. Ali o botão é `#ffd400` com `#3a0a22`, com mouse branco. No Sobre e na cena de compra, `#2d0719` com branco (rosa sobre laranja dá 1,7).

**Ideia própria, sorteio.** Oito pétalas de 45°, foto dentro, contorno `botao`, laranja, amarelo e `preco` em sequência. A seta marca o alto.
- "Gira!" vira "Ôôô" e não aceita toque. Volta 16° em 9% do tempo, 4 voltas inteiras até a pétala escolhida, passa 7° e assenta: 3300 ms, `cubic-bezier(.12,.75,.12,1)`. O cartão muda só quando para, pulando em 600 ms, com 34 pétalas. A pétala é escolhida antes, nunca a mesma nem o mesmo produto.
- Teclado: "Gira!" vem antes de "Quero essa" (hoje vem depois); Enter ou espaço. O resultado sai em `aria-live="polite"`: "{produto}, {preço}". O desenho é `aria-hidden`.
- Girar o elemento HTML em volta do SVG, e não um grupo dentro dele.
- **Pouco produto:** 4 a 7, repete até 8. Menos de 4: foto do mais novo em círculo do mesmo tamanho com contorno de 12 amarelo, sem miolo nem seta, cartão continua. Só entram produtos com foto e à venda.

| Movimento | Começa | Dura | Curva |
|---|---|---|---|
| Abertura: oito pétalas gigantes giram 150° e saem | 0 e 250 | 1400 / 1200 | `cubic-bezier(.75,0,.3,1)` |
| Roda nasce, `scale(0) rotate(-200deg)` | 550 | 1200 | `cubic-bezier(.3,1.5,.5,1)` |
| `h1`, palavra por palavra | 1000, + 90 (no máximo 8 passos) | 700 | `cubic-bezier(.3,1.9,.5,1)` |
| Cartão com mouse, `translateY(-8px) rotate(-1.2deg)` | 0 | 400 | `cubic-bezier(.3,1.8,.5,1)` |
| Cartões ao entrar: pulo, no lugar da cortina | coluna × 70 | 700 | `--mola` |

O botão "Gira!" desce 7 ao apertar, 120 ms; a sombra é uma camada própria.
**Voo:** foto redonda de até 150 com borda branca de 5 cai no chão da tela, achata, quica e entra na sacola, 540° em 1150 ms; a sacola amassa em 480 ms. Leve: giro de 1200 ms com 1 volta; faixa parada. Sem movimento: o resultado muda direto e a pétala certa já está no alto.

### 4.7 Outras páginas da loja
- **Privacidade** (`/privacidade`): coluna de 660, `--fundo`, topo sólido, "Voltar à loja", `h1` 38 a 52. Textos:
  - "O que fica no seu navegador": "A sua sacola fica neste aparelho por 7 dias. As favoritas ficam até você tirar. Este site não usa cookies de propaganda nem de medição."
  - "Seus dados de entrega": "Nome, telefone, endereço e mensagem do cartão ficam só nesta aba enquanto você preenche. Eles não são gravados por este site e somem quando você fecha a página."
  - "O que o pedido guarda": "Quando você envia, guardamos o número do pedido, os produtos, as quantidades, os valores, a assinatura escolhida, o dia, o período e se é retirada ou entrega."
  - "O que vai pelo WhatsApp": "A mensagem leva os seus dados e só sai quando você a envia, do seu WhatsApp. A partir daí, a conversa é entre você e a loja."
  - "Fale com a loja": "Dúvidas ou pedidos sobre os seus dados: {nome}, WhatsApp {número}."
- **Loja pausada:** visual de gestão, sem nome, logo nem cor da loja. `h1` "Loja temporariamente indisponível por questões internas", "Tente de novo mais tarde." Título da aba: "Loja indisponível". Vale para qualquer caminho.
- **404 na loja:** topo sólido e rodapé da loja. "Página não encontrada", "O endereço pode ter mudado. As flores continuam na loja.", "Ver as flores".
- **Logo:** com logo cadastrado, ele entra redondo, 42, antes do nome no topo. A simulação não tem logo.

## 5. Painel do horto
Títulos de aba: `{tela} | {nome do horto}`, com "({n}) " na frente quando há pedido novo (11.4); antes de entrar, `{tela} | Painel do horto`. Nada no painel fala de estilo, modelo, cor, letra, capa ou logo.

### 5.1 Base de gestão (painel, administração e páginas do sistema)
Troca a combinação Jardim do MVP. Gilda Display 400 nos títulos (`h1` 34 a 52, `h2` 29, `h3` 22), Nunito 16 / 1,5 no resto.

| Nome | Valor | Uso |
|---|---|---|
| fundo / papel | `#f7f3ea` / `#ffffff` | página / cartões, campos |
| mata | `#16301f` | menu, botão cheio, quadro do total |
| verde | `#2c7a3f` | botão com mouse, foco |
| claro | `#dcebcf` | dia com pedido, "Vendido", endereço |
| sol | `#ffd34e` | menu atual, total, dia escolhido, botão "novo" |
| rosa | `#f6b7c1` com `#46101f` | contador, em falta, pausada |
| tinta / suave | `#1d2b20` / `#5d6b5e` (5,08 no fundo) | texto / apoio |
| linha / borda de campo | `#e2dccd` / `#7f8a7d` | divisória / campo (na simulação `#8f998c`, 2,96) |
| erro | `#a3261d` | texto e borda de erro |

- Botão: 46 de altura, pílula, 700, lateral 20; cheio, sol ("novo") e contorno. Apertar `scale(.96)`. Perigo **(novo)**: contorno e texto em erro. Campo: 50, canto 14, rótulo 700 a 5, erro 14/600 a 6.
- Cartão e quadro: canto 24 a 30, sem borda. Janela: até 760, canto 26, espaço 30 (22 × 18 em 390), fundo mata a 60%.
- Foco: contorno de 3, verde sobre claro, **branco sobre mata** (hoje verde, 2,7).
- Seção entra subindo 12 em 350 ms, só ao trocar de tela. Cor não é animada.
- Interruptor: 52 × 32 em área de 44. Ligado verde.
- **Menu:** em 1440, coluna mata de 236, presa: nome do horto (26, até 2 linhas), "Avisos" (11.4) e itens de 50, canto 16. Até 820, barra embaixo de 66 com a área segura, itens de 50, letra 14, lateral 4, contador no canto do item; o conteúdo ganha 78 embaixo. No painel, uma barra de 56 em cima traz o nome do horto e o sino (11.4). Item atual com `aria-current="page"`.
- Itens: "Pedidos" (contador dos que esperam), "Produtos", "Assinaturas", "Meu link", "Conta". "Sair" fica no fim da coluna e, até 820, dentro de "Conta".
- Conteúdo: até 1500, espaço 36 × (20 a 52) × 80; 24 em cima até 820.
- **Carregando:** blocos `#e2dccd` na forma do conteúdo. **Erro:** seção 3. Com dados na tela, falha ao atualizar só mostra o aviso.

### 5.2 Entrar `/entrar`
Coluna de 480, uma caixa, sem topo:
1. Círculo de 42 em mata com `Flower2` branco e `h1` "Painel do horto" em 29 px. Não mostra logo de horto: o endereço é igual para todos.
2. "E-mail" (`type="email"`, `autocomplete="username"`)
3. "Senha" (`autocomplete="current-password"`), com botão de texto "Mostrar" / "Ocultar" dentro do campo, à direita
4. Botão cheio "Entrar"
5. Apoio: "Esqueceu a senha? Fale com o suporte."
6. Apoio, sempre visível e sem link: "Este é o painel do horto. A administração geral entra em outro endereço."

| Situação | Texto |
|---|---|
| Campo vazio | "Escreva o seu e-mail." / "Escreva a sua senha." |
| E-mail sem formato | "Coloque um e-mail válido." |
| Dados errados | aviso de erro acima do botão: "E-mail ou senha incorretos." A senha é apagada e recebe o foco |
| Bloqueio de 15 minutos | aviso de erro: "Muitas tentativas. Espere 15 minutos e tente de novo." O mesmo texto para e-mail que não existe |
| Suspenso (senha certa) | o formulário sai e a caixa mostra "O acesso desta loja está suspenso. Fale com o suporte." e o botão de texto "Voltar" |
| Suspenso com sessão aberta | volta para esta tela com a mesma mensagem |

### 5.3 Trocar senha `/trocar-senha`
Coluna de 480, uma caixa, sem menu; "Sair" embaixo, como botão de texto. Obrigatória no primeiro acesso: qualquer rota do painel leva para cá.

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

### 5.4 Pedidos `/` (tela inicial)
1. **Quadro do total**, `1.25fr 1fr`, mata, canto 30, 330 de altura: "Vendido em {mês}", valor em sol (92, 50 em 768 e 390), "{n} pedidos esperam a sua resposta" ("1 pedido espera a sua resposta", "Nenhum pedido esperando"). À direita, foto do produto mais novo; sem foto, claro com o desenho. Em 390 a foto fica em cima, 180. Em 1440 o valor diminui para caber até "R$ 999.999,99". `h1` escondido: "Pedidos".
2. **Título do dia** (`h2`, `aria-live`): "Próximas entregas", "Entregas de hoje" ou "Quinta-feira, 31 de dezembro". À direita, botão de contorno "Ver todos".
3. **7 dias**, de hoje em diante: cartões de 104, canto 20, vão 10, com "Hoje" ou "qui", o número (32) e "{n} pedidos" ("1 pedido", "Livre"). Com pedido: claro. Escolhido: sol, sobe 5 em 300 ms, `aria-pressed`. Tocar de novo limpa. Em 390, fila que rola, 112 cada, o próximo aparece.
4. **Pedidos**, vão 14: foto 86 × 104 (até 3, uma sobre a outra em 40; depois "+{n}"), "{qtd}x {produto} e …", "Pedido {numero}. Entregar, manhã, dia 31/12" ("Retirar", "hoje"), valor (22) e botões. Em 1000 ou menos os botões vão para baixo; em 390, foto de 66 × 84.
   - Com assinatura, linha própria: "Assinatura média, toda semana".
   - Item excluído: foto vira o desenho. Pedido antigo sem período: sem essa parte.
5. Pedido novo, frase fixa e avisos: 11.4.
6. Apoio no fim: "Os dados de quem comprou estão na conversa do WhatsApp." **(novo)**

| Status | Mostra |
|---|---|
| Esperando | "Vendi" (cheio), "Não vendeu" (contorno) |
| Vendido | selo claro "Vendido", "Desfazer" (contorno) |
| Não vendeu | selo `#ece8dc` "Não vendeu", "Desfazer" |

Muda na hora; o total conta até o novo valor em 800 ms (direto sem movimento) e o foco fica no pedido. Aviso ao vender: "Mais {valor} no mês". Servidor recusou: volta ao que era, com "Não deu para mudar. Tente de novo."

Vazios: dia sem pedido, "Dia livre. Bom para fotografar flores novas."; nenhum nos 7 dias, "Nenhuma entrega nos próximos 7 dias."; loja sem nenhum pedido, "Nenhum pedido ainda. Coloque seu link no Instagram para receber o primeiro." e botão "Meu link".

**"Ver todos" `/pedidos`:** "Pedidos" (voltar), `h1` "Todos os pedidos", períodos "7 dias", "30 dias" (padrão), "Tudo"; números "recebidos", "vendidos", "em vendas"; os mesmos cartões, com "Recebido em {dd/mm/aaaa}, {hh:mm}"; "Ver mais pedidos". Vazio no período: "Nenhum pedido neste período."

### 5.5 Produtos `/produtos`
`h1` "Produtos" e "Novo produto" (sol). Grade de no mínimo 215 por cartão, vão 26 × 18: 4 colunas em 1440, 3 em 768, 2 em 390 (169).
- **Cartão:** foto 4:5, canto 22, que abre o formulário; sobre ela, a 10 das bordas, pílula branca de 46 "Marcar em falta" / "Em falta. Voltar a vender" (rosa, foto cinza a 55%). Em 390, letra 14 e "Em falta. Voltar" para ficar em uma linha. Abaixo: nome (22) e "R$" com o campo de preço, 112 × 44. Botão de texto "Editar" **(novo)**: a simulação não tem caminho para o formulário.
- **Preço no cartão:** salva ao sair ou no Enter, só se mudou; Esc desfaz. Aviso: "{produto}: {preço}". Salvando: campo `aria-busy`. Erro no próprio campo, sem apagar o que foi digitado: "Escreva um preço maior que zero.", "O preço vai até R$ 9.999,99.", "Não deu para salvar. Tente de novo."
- Em falta muda na hora: "{produto}: em falta" ou "{produto}: à venda"; se falhar, volta.
- Acima de 12 produtos: busca "Buscar produto" e chips. Limite: "Você chegou ao limite de 300 produtos. Exclua um para cadastrar outro."
- Vazio: "Nenhum produto ainda" / "Cadastre o primeiro buquê, planta ou vaso para o catálogo abrir."

**Formulário** (`/produtos/novo`, `/produtos/:id`): "Produtos" (voltar), "Novo produto" ou "Editar produto", foto ao lado dos campos (em cima em 390).

Área de foto: "Escolher foto" ou "Trocar foto"; `aria-label` "Foto do produto". Opcional.

| Campo | Detalhe | Erro |
|---|---|---|
| "Nome" | até 60 | "Escreva o nome do produto." |
| "Preço em reais" | `inputmode="decimal"`, `placeholder` "89,90"; ao editar, vem como "89,90" | "Coloque um preço maior que zero, como 89,90." Acima do limite: "O preço vai até R$ 9.999,99." |
| "Categoria" | seletor: "Buquês", "Arranjos", "Plantas", "Vasos"; começa em "Buquês" | |
| "Descrição" | 3 linhas, até 300 | |
| "Tamanho" | até 40, `placeholder` "Cerca de 40 cm" | |
| "Cuidados" | até 120, `placeholder` "Troque a água a cada dois dias." | |

Embaixo: botão cheio "Salvar produto" e, ao editar, botão de perigo "Excluir". À venda ou em falta se muda só no cartão; produto novo nasce à venda. Salvo: volta para `/produtos` com "Produto salvo".

Excluir: "Excluir este produto?" / "{produto} sai do catálogo e não volta. Se só acabou, marque como em falta." / "Excluir" / "Voltar". Depois: "Produto excluído".

Produto que não existe: "Este produto não existe mais" e botão "Produtos".

**Campo extra (novo).** Aparece depois de "Categoria", conforme `campoExtra`; nulo, não aparece. Opções de 46, vão 8. Opcional.

| `campoExtra` | Rótulo | Escolha | Opções |
|---|---|---|---|
| `OCASIOES` | "Para que momento?" | várias | "Um amor", "Minha mãe", "Um aniversário", "Pedir desculpa", "Minha casa" |
| `LUZ` | "Quanto de luz?" | várias | "Quase nada de luz", "Claro, mas sem sol", "Sol de manhã", "Sol o dia todo" |
| `COR` | "Qual cor aparece mais?" | uma, com "Nenhuma dessas" | "Amarelo", "Vermelho", "Azul", "Branco", "Rosa", com amostra de 18 |

Apoio: "Ajuda o cliente a achar este produto na sua loja."

### 5.6 Assinaturas de flores `/assinaturas` (novo: não existe na simulação)
`h1` "Assinaturas de flores". Duas caixas (papel, canto 24, espaço 28); uma coluna até 1000.

**Caixa 1:**
1. Interruptor "Oferecer assinatura na loja". Desligado, o resto continua editável, com apoio "Hoje os clientes não veem esta parte."
2. Três blocos, "Tamanho pequeno", "Tamanho médio", "Tamanho grande", cada um com "Oferecer", "Nome" (30; começa "Pequena", "Média", "Grande"), "Explicação" (40, opcional, "Para a mesa de cabeceira") e "Preço por entrega".
3. "Desconto toda semana" e "Desconto a cada 15 dias", 0 a 30, com "%".
4. **Prévia**, claro, canto 22, `aria-live`: por tamanho, "Toda semana: {entrega} cada, {mensal} por mês", "A cada 15 dias: …", "Todo mês: …". Conta: 119,00 com 10% dá 107,10 e 428,40.
5. "Salvar assinaturas". Depois: "Assinaturas salvas".

Erros: "Escreva o nome.", "Escreva um preço entre R$ 1,00 e R$ 2.000,00.", "Use um número de 0 a 30.", "Ofereça pelo menos um tamanho para ligar." Conflito de versão: seção 3.

**Caixa 2,** "Pedidos com assinatura": os cartões do 5.4, só esses. Vazio: "Nenhuma assinatura ainda."

### 5.7 Meu link `/link`
`h1` "Seu link é a sua vitrine". Duas colunas `1fr 360px`, vão 50; uma até 1000. Endereço em claro, canto 22, 20/700, com "Copiar link" ("Link copiado"; falhou: "Copie o endereço ao lado") e "Ver como cliente" (contorno, nova aba). Depois: "No Instagram: Editar perfil, Links, Adicionar link externo. Cole e salve." e "O link é só a vitrine. Seu login e sua senha nunca vão para o Instagram."

Exemplo (`aria-hidden`): celular `#111`, canto 44, borda de 12; foto redonda de 78 (primeiro produto), nome do endereço, `{nome}`, endereço em `#0a4b9c` e 6 fotos quadradas, vão 2. Completa com o desenho. A frase da loja não aparece aqui, porque a rota deixa de trazer o visual.

### 5.8 Conta `/conta`
`h1` "Conta" e duas caixas lado a lado (uma coluna até 1000).

**Caixa "Atendimento"** (`h3`)
1. "Dias de trabalho": opções de marcar "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom", com o nome completo no `aria-label`
2. "Antecedência do pedido, em dias": número de 0 a 30, `inputmode="numeric"`; apoio "Use 0 para aceitar pedido para o mesmo dia."
3. "Hora limite": `type="time"`; apoio "A partir dessa hora, o pedido conta como feito no dia seguinte."
4. "Como o cliente recebe": duas linhas com chave, "Retirar na loja" e "Receber em casa"
5. Quadro claro: "Hoje, a primeira data para o cliente é {quarta, 13/01/2027}." É a data que o servidor devolveu. Com mudança não salva: "Salve para ver a primeira data."
6. Botão cheio "Salvar atendimento". Depois: "Atendimento salvo".

| Erro | Texto |
|---|---|
| Nenhum dia | "Marque pelo menos um dia de trabalho." |
| Antecedência | "Use um número de 0 a 30." |
| Hora vazia | "Escolha a hora limite." |
| Sem retirada nem entrega | "Deixe ligada a retirada, a entrega ou as duas." |

**Caixa "Senha"** (`h3`): "Senha atual", "Nova senha" (apoio "Use pelo menos 10 caracteres."), "Repita a nova senha" e botão de contorno "Trocar senha". Erros de 5.3. Depois, limpa os campos e avisa "Senha trocada".

No fim da página: "Quer mudar algo na sua loja? Fale com quem cuida do seu site." O horto não muda nome, cidade nem WhatsApp.

## 6. Administração geral
Base do 5.1. Títulos de aba: `{tela} | Administração geral`. Menu: "Seus hortos" no alto; "Hortos" (contador do total), "Novo horto" e "Sair".

### 6.1 Entrar `/entrar`
Como 5.2, com `h1` "Administração geral" e sem a linha "Esqueceu a senha?". No lugar do aviso fixo: "Esta é a administração geral. O painel do horto entra em outro endereço". Mesmos erros; não existe suspensão.

### 6.2 Hortos `/`
1. `h1` "Cada horto, uma cara" e "Criar horto".
2. **Soma**, sol, canto 28, espaço 26 × 32, números de 62 (38 em 390): "lojas no ar" ("loja no ar"), "pedidos no mês", "vendas confirmadas".
3. Acima de 6 hortos: busca "Buscar horto". "Nenhum horto com esse nome."
4. **Cartões** de no mínimo 390, vão 26: 2 colunas em 1440, 1 em 768 e 390. Papel, canto 28.
   - **Vitrine** 16:10, desenhada (não é captura): cor `abertura`, capa na posição daquele estilo, `{frase}` na letra da loja, marca pequena e um botão, com as cores reais. Uma miniatura por estilo: capa à direita (PETALA), centro com folhas (MATA), disco (CORES), título em cima (TRACO), mural escuro com letreiro (NOITE), flor de 8 pétalas (RODA). `aria-hidden`, sem animação. Com mouse, cresce 5% em 1 s. Pausada: cinza e escura.
   - Selo no alto à esquerda: "No ar" (branco) ou "Pausada" (rosa).
   - `h2` nome, endereço, "{n} pedidos" e "{n} vendas" do mês (30).
   - "Mudar visual" (cheio), "Pausar" / "Reativar" (contorno), "Ver o site" e "Dados e acesso" (texto).

| Diálogo | Título | Texto | Botão | Depois |
|---|---|---|---|---|
| Pausar | "Pausar {nome}?" | "O site mostra um aviso de indisponível e o horto não entra no painel. Nada é apagado." | "Pausar" (perigo) | "{nome} está pausada" |
| Reativar | "Reativar {nome}?" | "O site volta ao ar e o horto entra no painel de novo." | "Reativar" (cheio) | "{nome} voltou ao ar" |

Vazio: "Nenhum horto ainda" / "Crie o primeiro para ele cadastrar os produtos."

### 6.3 Criar horto `/hortos/novo`
Página, e não janela: a simulação só pede nome e WhatsApp, mas o sistema precisa de mais. "Hortos" (voltar), `h1` "Criar horto", "Escolha o estilo. As cores mudam depois."

**Estilo:** 6 opções (`radio`), 3 por linha nos três tamanhos (99 de largura em 390), canto 18, miniatura 4:3 do 6.2 com dados de exemplo e nome. Marcada: borda verde de 4.

| Código | Nome | Combinação inicial |
|---|---|---|
| `PETALA` | "Romântico e escuro" | Vinho |
| `MATA` | "Mata e plantas" | Mata |
| `CORES` | "Colorido e alegre" | Sol |
| `TRACO` | "Delicado e claro" | Céu |
| `NOITE` | "Noite e neon" | Noite |
| `RODA` | "Divertido" | Chiclete |

**Dados**

| Campo | Detalhe | Erro |
|---|---|---|
| "Nome do horto" | até 50, `placeholder` "Horto das Acácias" | "Escreva o nome do horto." |
| "Cidade ou bairro" | até 50, pode ficar vazio | |
| "WhatsApp que recebe os pedidos" | `type="tel"`, `placeholder` "(00) 90000-0000" | "Coloque o número com DDD." |
| "E-mail do login do horto" | `type="email"`, `autocomplete="off"`, `placeholder` "dono@exemplo.com" | "Coloque um e-mail válido." / "Outro horto já usa este e-mail." |

**Endereço:** "Endereço do site", até 40; sugerido pelo nome até a pessoa mexer nele; tira acento, espaço e maiúscula enquanto digita. Apoio: "O link será **{slug}.{DOMINIO_BASE}**" (vazio: "nomedohorto") e "Este endereço não muda depois de criado."

| Erro do endereço | Texto |
|---|---|
| Curto | "Use pelo menos 3 letras ou números." |
| Em uso | "Já existe um horto com esse endereço." |
| Reservado | "Este endereço é reservado pelo sistema. Escolha outro." |

"Criar horto" (ocupado: "Criando") e "Cancelar". Nasce com cores, letra, cantos, frase e apoio iniciais do estilo (tabela em `docs/contratos.md`), sem capa, sobre vazio, assinatura desligada.

### 6.4 Horto criado `/hortos/:id/criado`
Coluna de 660, vão 18:
1. `h1` "{nome} está criado"
2. "Entregue estes dados ao dono do horto. Com eles, ele entra no painel e cadastra os produtos."
3. Quadro claro, 18 de espaço, vão 14:
   - "Link da loja", endereço e botão de contorno "Copiar link"
   - "Painel" e `painel.{DOMINIO_BASE}`
   - "Login" e e-mail
   - "Senha provisória": a senha em fonte de largura fixa, 20 px, 700, selecionável com um toque; apoio "Ela aparece só agora. No primeiro acesso, o horto troca por uma dele."
4. Botão cheio "Copiar acesso", com `Copy`; botão de contorno "Mudar visual"; botão de texto "Hortos"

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

### 6.5 Mudar visual `/hortos/:id/visual`
"Hortos" (voltar), `h1` "Visual de {nome}". A partir de 1100: formulário e prévia `minmax(0, 1fr) 460px`, prévia presa. Abaixo: prévia primeiro, presa, 38% da altura.

**Prévia:** a loja de verdade no quadro de `PreviaDaLoja`, `inert`, título "Prévia da loja". Troca "Celular" (390) e "Computador" (1280 reduzido para caber). Animações paradas. Abaixo, "Ver a loja" (nova aba) para conferir o movimento depois de salvar. Sem produtos: exemplos, com apoio "Com produtos de exemplo".

**Formulário:**
1. **Estilo:** as 6 opções do 6.3. Trocar pergunta: "Usar as cores e a letra deste estilo?" / "Usar as do estilo" (cheio) / "Manter as minhas" (contorno).
2. **Cores:** 9 combinações, círculo de 58 (metade abertura, metade botão), `aria-label` com o nome, `aria-pressed`, marcada com anel verde de 4. As seis iniciais da seção 4 e mais três, com os 8 valores que a simulação não tinha:

| Nome | fundo, papel, faixa, botao, preco, texto, contorno, abertura | Menor contraste |
|---|---|---|
| Azul | `#f5f6ff #ffffff #dfe3ff #2f3fb4 #25338f #161a3a #c9cffa #2f3fb4` | 8,43 |
| Rosa | `#fff5f7 #ffffff #ffdbe4 #4c0f26 #7a1f42 #33101d #f7c9d6 #f7a1b8` | 8,72 |
| Creme | `#fbf9f2 #ffffff #f0ead9 #2f3a1c #2f3a1c #23290f #ddd5bf #f0ead9` | 12,05 |

3. **Cores soltas** (recolhido): "Fundo", "Cartões", "Faixas", "Botões", "Botão com o mouse", "Textos", "Divisórias", "Abertura". Seletor nativo 50 × 44.
4. **Letra:** "Gilda Display", "Cormorant Infant", "Bellota", "Italiana", "Quicksand", "Poiret One", "Tilt Neon", "Shrikhand", cada nome na própria letra.
5. **Cantos:** 0 a 26, "{n} px". Muda foto comum, janela e campos. Arco (CORES), pílula (TRACO), disco e roda são do estilo e não mudam; apoio: "Este estilo tem formas próprias que não mudam."
6. **Textos:** "Frase da abertura" (60, "Escreva uma frase de abertura."), "Apoio" (120), "Sobre a loja" (300). Na NOITE, apoio na frase: "Neste estilo, o letreiro mostra o nome da loja, e a frase aparece mais abaixo."
7. **Imagens:** "Trocar capa" / "Escolher capa", "Tirar capa"; igual para logo. Erros do 3.1. CORES e RODA não usam capa na primeira tela com produtos cadastrados; apoio: "Aparece quando faltam produtos com foto."
8. "Salvar visual" e "Descartar", desligados sem mudança. Depois: "Visual salvo" / "Mudanças descartadas".

**Leitura** (`aria-live`), abaixo das cores:

| Resultado | Texto |
|---|---|
| Boa | "Leitura boa em textos, botões e títulos." |
| Algum par abaixo de 4,5 | em erro: "**Não dá para salvar assim:** {pares} ficam difíceis de ler. Mude {cores}." e "Salvar visual" desligado |

Pares e limite: os de `docs/contratos.md` (4,5 em todos). No campo recusado pelo servidor: "Esta cor deixa o texto difícil de ler." As cores fixas do estilo já estão medidas na seção 4.

### 6.6 Domínio próprio (na mesma tela)
Caixa separada, 18 abaixo do formulário, na mesma coluna, com envio próprio: não depende de "Salvar visual". `h3` "Domínio próprio (opcional)".

| Estado | Conteúdo |
|---|---|
| Sem domínio | campo "Domínio", `placeholder` "hortodoexemplo.com.br"; apoio "Sem domínio próprio, o horto usa {slug}.{DOMINIO_BASE}."; botão de contorno "Salvar domínio" |
| Pendente | domínio em 600 e selo "Pendente" (sol); instruções; botões "Verificar agora" (contorno) e "Remover domínio" (texto) |
| Ativo | domínio e selo "Ativo"; "Este é o endereço oficial da loja. O endereço incluso leva para ele."; apoio "Verificado em {dd/mm/aaaa}, {hh:mm}."; "Remover domínio" |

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
| Do próprio sistema, `localhost` ou IP | "Este endereço não pode ser usado. Escreva o domínio do horto." |

Remover: "Remover {dominio}?" / "A loja volta a usar {slug}.{DOMINIO_BASE}. Links com o domínio antigo param de abrir." / "Remover" (perigo) / "Voltar". Depois: "Domínio removido".

### 6.7 Dados e acesso `/hortos/:id/dados`
Coluna de 660: "Hortos" (voltar), `h1` "Dados do {nome}" e duas caixas.

**"Dados da loja"**: os quatro campos e erros de 6.3, preenchidos; endereço incluso como texto, com apoio "O endereço incluso não muda."; botão cheio "Salvar dados". Depois: "Dados salvos".

**"Acesso"**: "Se o horto perdeu a senha, gere outra e envie para ele." e botão de contorno "Gerar nova senha provisória".

Diálogo: "Gerar nova senha provisória?" / "A senha atual para de funcionar e quem está no painel precisa entrar de novo." / "Gerar senha" (cheio) / "Voltar".

Depois, a caixa mostra "Senha provisória", a senha e o apoio de 6.4, com o botão "Copiar acesso". Vale o mesmo aviso ao sair.

### 6.8 Não encontrado
Horto que não existe: "Este horto não existe" e botão "Hortos". Outra rota, no painel e no admin: `h1` "Página não encontrada", "Confira o endereço ou volte ao começo.", botão "Voltar ao começo".

## 7. Páginas do sistema
Base de gestão do 5.1, sem topo nem rodapé, conteúdo centralizado nas duas direções, largura até 480, vão 14, texto centralizado. Iguais nos três tamanhos.

| Página | Conteúdo |
|---|---|
| Neutra (`DOMINIO_BASE` e `www.`) | círculo de 62 mata com `Flower2` branco; `h1` `{marca.nome}`; "Catálogo online para floriculturas e hortos."; botão cheio "Entrar no painel" para `painel.{DOMINIO_BASE}`. Não cita hortos nem oferece contratação |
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

## 9. Divergências entre simulação e prompt
Vale a coluna da direita.

| Assunto | Simulação | Prompt 1B: o que construir |
|---|---|---|
| Favoritas | exige nome e e-mail | sem conta, no aparelho; não existe a janela de entrar |
| Assinatura, preço | arredonda para real inteiro (R$ 107, R$ 428) | centavos: 107,10 e 428,40 |
| Assinatura, tamanhos e descontos | fixos, 10% e 5% | do cadastro; seção só com `ativo` e 1 tamanho |
| Assinatura no menu | "Assinatura" | igual; no código, `clube` |
| Dados do comprador | guardados em `sessionStorage` | só na memória da aba |
| Datas | de amanhã em diante | regra do servidor |
| Mensagem | sem número | "Pedido {numero}" na primeira linha; formato dos contratos |
| Limite da mensagem | nenhum | 6.000 codificados; sobra vira "e mais N itens" |
| Criação do pedido | não existe | `POST` antes da cena; sacola só esvazia depois do sucesso |
| Botões da cena de compra | aparecem em 2,15 s | tocáveis desde o início |
| Número na sacola | muda quando o voo chega | muda no toque |
| Abertura | repete a cada carga; 1,5 a 3 s; em TRACO recebe clique | uma vez por aba, até 2 s, nunca impede clique |
| Sorteio com menos de 8 | não previsto | 4 a 7 repete; menos de 4, foto única |
| Ocasião, luz e cor | listas presas no código | produtos marcados; menos de 2 opções, 3 mais novos |
| Mural da NOITE | 6 fotos fixas | 6 com foto; 2 a 5 repete; menos de 2, capa |
| Pétalas | canvas a 1,75; até 26 de fundo, estouro sem limite | canvas a 1,5; teto de 60 e 24 (cena: 32 e 16) |
| Cores animadas (CORES, MATA, topo) | animam `background` | só `transform` e `opacity` |
| Cartões entram com `clip-path` | vários ao mesmo tempo | cortina por `transform` |
| Endereço do produto | não muda | `/p/{id}`, com `/produto/{id}` levando para lá (o prompt cita só o segundo; decidido em `docs/decisoes.md`) |
| "Mudar visual" | 9 combinações de 4 cores e frase | estilo, 8 cores, letra, cantos, imagens e textos |
| Vitrine na administração | captura de tela | desenhada com dados reais |
| Painel | 3 telas | mais "Assinaturas", "Conta", "Ver todos" e aviso do WhatsApp |

Decisões tomadas aqui por falta de definição, para o orquestrador confirmar:
1. Busca e "Ver mais" só acima de 12 produtos: a simulação tem no máximo 10, o sistema aceita 300.
2. Cartão largo por posição, sem campo novo no cadastro.
3. Na NOITE, o letreiro é o nome da loja e a frase vai para "Sobre".
4. Textos fixos do estilo ("Feito sem pressa", "Aqui flor não fica séria") se repetem em lojas do mesmo estilo; não há campo para eles.
5. Fotos do MVP são 480 e 1.200: conferir se bastam para capa em 1440 e se a primeira tela fica nos 600 KB no celular.

## 10. Ajustes de acesso e fluidez
Mudança mínima que mantém a cara aprovada. "Medido" foi visto na simulação; o resto veio da leitura do código.

| # | Onde | Problema | Ajuste |
|---|---|---|---|
| 1 | CORES, "Eu quero" em Vermelho e Azul | medido: 1,1 entre botão e pílula | botão em `f`, texto branco |
| 2 | RODA, "Assinar" com mouse | medido: verde sobre verde, some | amarelo `#ffd400`; com mouse, branco |
| 3 | RODA, rosa sobre verde e laranja | 1,7 entre botão e fundo | igual ao 2; no Sobre, `#2d0719` |
| 4 | Bordas de campo | 2,94 (loja), 2,96 (gestão) | `--borda-campo`; `#7f8a7d` |
| 5 | Foco | rosa sobre laranja 1,7; verde sobre mata 2,7 | contorno de 3 na cor do texto daquela seção |
| 6 | Contador das favoritas | branco sobre `#ff4f8b` 3,1 e `#ff4a1c` 3,4 | `--botao` com `--texto-botao` |
| 7 | Coral da TRACO com texto branco | 3,9 | botão sempre `#c53d1a` (5,2) |
| 8 | Nome no cartão | medido: 22 a 28 de altura | área de 44 com `::after`, sem mudar o desenho |
| 9 | Marca da NOITE; "Girar" no menu | medido: 40 de altura; 37 de largura | mínimo de 44 |
| 10 | Menu em 768 | medido: marca e itens em 2 linhas, topo de 98 | esconder abaixo de 900 |
| 11 | Topo transparente | medido: texto passa por baixo da marca | sólido quando o texto chega |
| 12 | TRACO, `h1` sobre a foto | ilegível com capa escura | véu no alto |
| 13 | NOITE com tudo aceso | menu sobre flor branca | véu no alto |
| 14 | NOITE, letreiro | 4 clarões em 1 s | no máximo 3; opacidade |
| 15 | Erro do campo | medido: coberto pelo foco | 6 de espaço |
| 16 | Aviso rápido em 390 | medido: 3 linhas | largura pelo conteúdo |
| 17 | MATA e NOITE, foto larga sozinha | medido: altura 0 até carregar | `aspect-ratio` fixo |
| 18 | `background`, `background-size` em topo, menu, chips, `#luz`, `--f` | repinta | camada com opacidade, círculo com `scale`, traço com `scaleX`, ou troca direta |
| 19 | `filter` animado (NOITE, voo, painel) | repinta | véu com opacidade |
| 20 | `clip-path` em cartões, botões e cortinas | repinta | cortina de duas camadas; círculo com `scale` |
| 21 | `border-radius` animado (TRACO) | repinta | troca direta do canto, com a foto crescendo 4% em 600 ms |
| 22 | `box-shadow` animado da bola de luz e do miolo | repinta | brilho e sombra em camada, com opacidade ou `transform` |
| 23 | `stroke-dashoffset` (abertura, fio, hastes) | repinta | hastes com `scale`; na TRACO fica, só na abertura e no voo, como **exceção pedida**. Se `npm run ritmo` reprovar, desenhar 4 pétalas em vez de 8 |
| 24 | NOITE, camada de 4320 × 4320 | memória | 2 × a primeira tela |
| 25 | MATA, `--a` na seção | recalcula tudo dentro | `transform` direto em cada folha |
| 26 | Voo repetido | medido: 30 toques, 30 cópias (limpam no fim) | uma por vez |
| 27 | Anel da CORES, faixa da RODA, balanço do buquê | não param fora da tela | parar fora da tela e com a aba escondida |
| 28 | "Parar animações" | não para os enfeites fora de `main` nem apaga o que já corre | parar tudo, cancelar o que corre |

**Exceção de `clip-path`:** só troca de foto (PETALA, CORES) e capa que floresce (TRACO), um elemento por vez.

**Teclado, caminho completo:** pular para as flores, marca, menu, favoritas, sacola, ideia do estilo, produtos, assinatura, sobre, rodapé. Janela e gaveta prendem o foco, fecham com Esc e devolvem o foco a quem abriu; se a janela fechou por "Colocar na sacola", o foco volta ao cartão.

## 11. Ajustes do teste
Pedidos do dono em 30/12/2026. Vence qualquer texto anterior deste arquivo. "Medido": desenhado fora do projeto, com as letras e cores reais, no Chromium.

### 11.1 Os seis rodapés
**Ideia do gerador de prompts, o dono pode mudar.** Cada um fica no CSS e no enfeite do próprio estilo, para trocar um sem tocar nos outros.

**Conteúdo**, irmãos diretos e nesta ordem dentro de `<footer class="rodape">`:
1. `.rodape-enfeite`, `aria-hidden`: o `enfeiteDoRodape` do estilo.
2. `<strong class="rodape-nome" data-nome={nome} data-longo>`: `{nome}`. `data-longo` com mais de 20 letras.
3. `<p class="rodape-dados">`: "{cidade} · Atendimento: {dias}". Sem cidade: "Atendimento: {dias}".
4. `.rodape-contato`: link `.botao` "Falar no WhatsApp" (nova aba, sem mensagem pronta) e `<span>` com o número, sem link. Na prévia, o botão é `<span>`.
5. `.rodape-fim`: "Privacidade" e o botão de animações.

O botão não usa `.bolha`: com mouse, sobe 2 em 160 ms, sem trocar de cor. Foco: 3 px em `--foco`, que aqui é a cor do texto do rodapé, e não `currentColor` (sumiria em volta do botão).

**Altura medida**, com o enfeite. Entre parênteses, nome de 50 letras. Nenhum passa da meta nem cria rolagem lateral, também em 1024, 601 e 320.

| Estilo | 1440 (até 200) | 768 (até 240) | 390 (até 300) | Reconhece-se por |
|---|---|---|---|---|
| PETALA | 190 (183) | 182 (202) | 256 (275) | borda de pétalas; nome à esquerda, contato à direita |
| MATA | 178 (173) | 178 (200) | 226 (248) | samambaia à direita; tudo à esquerda, contato e fim na mesma linha |
| CORES | 141 (141) | 141 (141) | 236 (256) | faixa de cinco cores; três colunas |
| TRACO | 196 (191) | 196 (218) | 230 (252) | flor de linha cujo caule vira a divisória; tudo no centro |
| NOITE | 151 (151) | 174 (193) | 229 (248) | nome em neon no meio; dados à esquerda, contato à direita |
| RODA | 188 (183) | 188 (210) | 226 (248) | meia flor na borda; texto à direita |

Até 600 px, todos empilham à esquerda e só o enfeite diferencia. Nele, TRACO e RODA passam o desenho para a direita, longe do texto; em 390 o desenho começa em 286 (vaga-lumes, em 246), e o texto ao lado dele termina em 217.

| Estilo | Fundo / texto | Contraste | Botão: fundo `--rb` / letra `--rl` | Contraste |
|---|---|---|---|---|
| PETALA | `--abertura` / `--texto-abertura` | 17,9 | `--botao` / `--texto-botao` | 4,9 |
| MATA | `--abertura` / `--texto-abertura` | 16,4 | `#e9f56b` / `#132a1b` | 12,9 |
| CORES | `--rodape-fundo` / `--rodape-texto` atuais | 9,3 a 16,0 | `--rt` / `--rf` | igual |
| TRACO | `--texto` / `--fundo` | 16,1 | `--botao` / `--texto-botao` | 5,2 |
| NOITE | `--abertura` / `--texto-abertura` | 17,9; nome apagado 6,6, aceso 14,7 | `--faixa` / `--texto-faixa` | 17,5 |
| RODA | `--preco` / `--texto-preco` | 8,8 | `--roda-amarelo` / `--roda-no-amarelo` | 11,8 |

**Enfeites**

| Estilo | Marcação dentro de `.rodape-enfeite` |
|---|---|
| PETALA | `<i/><i/>`: fileira de trás (58% abertura + 42% botao) e da frente (cor do rodapé). Fica **para fora**, sobre os últimos 44, 36 ou 27 px da seção anterior; o texto de toda seção e página termina 60 ou mais acima do rodapé, então só fundo ou foto fica coberto |
| MATA | `<picture>` com `folha-direita-em-pe.webp` em `(max-aspect-ratio: 4/5)` e `folha-direita.webp` no resto: os mesmos endereços da primeira tela, sem baixar nada novo. O degradê é da `::after`, parada |
| CORES | nada: é o fundo do próprio elemento, sempre com as cinco cores fixas |
| TRACO | `<svg viewBox="0 0 120 132">` e `<i/>` (a linha). Pétala `M0 0C-10 -8 -9 -24 0 -30C9 -24 10 -8 0 0`, 6 vezes, `rotate(0, 60 ... 300)`, em `<g transform="translate(44 40)">` com `<circle r="3.5">`; caule `M44 70C46 92 44 112 62 123C72 130 92 131.25 120 131.25`; folha `M46 96C32 94 25 85 23 75C36 76 44 84 46 96`. Todo caminho com `pathLength={1}` e ponta reta |
| NOITE | seis `<i/>` (quatro até 600 px). O nome aceso é a `::after` do nome |
| RODA | `<div><svg viewBox="-270 -270 540 540">`: a `PETALA` de `desenho.ts` 8 vezes, `rotate(n × 45)`, em `--botao`, `--roda-laranja`, `--roda-amarelo`, `--abertura`, e repete; `<circle r="62">` em `--roda-sombra` e `r="54">` em `--roda-amarelo`. Quem gira é a `<div>` |

Marcação e CSS dos seis juntos: 2,9 KB comprimidos, fora as folhas, que já existem.

**Receita medida.** `.petala` abrevia `[data-estilo='petala']` e `.petala.rodape`, `[data-estilo='petala'] .rodape`; o mesmo para os outros. As regras de até 600 px precisam vencer as de cada estilo (aqui, `.rodape.rodape`).

```css
.rodape{--rf:var(--rodape-fundo,var(--abertura));--rt:var(--rodape-texto,var(--texto-abertura));--foco:var(--rt);position:relative;isolation:isolate;display:grid;background:var(--rf);color:var(--rt);font-size:14px;line-height:1.5;padding:var(--cima) var(--g) var(--baixo)}
.rodape-enfeite{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.rodape-nome{font-size:var(--nome,28px);line-height:1.1;overflow-wrap:anywhere;text-wrap:balance}
.rodape-nome[data-longo]{font-size:24px}
.rodape-dados{margin-top:4px}
.rodape-contato{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}.rodape-contato span{font-size:15px}
.rodape .botao{display:inline-flex;align-items:center;min-height:46px;padding:6px 18px;border-radius:99px;background:var(--rb);color:var(--rl);font-weight:700;font-size:16px;line-height:1.25;text-decoration:none}
.rodape-fim{display:flex;gap:0 20px}.rodape-fim>*{display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-underline-offset:4px}
.mata .rodape-nome{letter-spacing:-.02em}
/* PETALA */
.petala.rodape{--cima:24px;--baixo:12px;--nome:30px;grid-template:"n c" auto "d c" auto "f c" auto/1fr auto;column-gap:32px}
.petala .rodape-nome{grid-area:n}.petala .rodape-dados{grid-area:d}.petala .rodape-contato{grid-area:c;align-self:center}.petala .rodape-fim{grid-area:f;margin-top:8px}
.petala .rodape-enfeite{inset:auto 0 100%;height:44px;--p:160px}
.petala .rodape-enfeite i{position:absolute;inset:0;background:var(--rf);mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 44' preserveAspectRatio='none'%3E%3Cpath d='M0 44C6 14 44 0 80 0C116 0 154 14 160 44Z'/%3E%3C/svg%3E") 50% 100%/var(--p) 100% repeat-x}
.petala .rodape-enfeite i:first-child{background:color-mix(in srgb,var(--abertura) 58%,var(--botao));mask-position:calc(50% + var(--p)/2) 100%;top:8px}
/* MATA */
.mata.rodape{--cima:30px;--baixo:30px;grid-template:"n n" auto "d d" auto "c f" auto/auto 1fr;column-gap:28px}
.mata .rodape-nome,.mata .rodape-dados{max-width:min(640px,100% - 210px)}.mata .rodape-nome{grid-area:n}.mata .rodape-dados{grid-area:d}.mata .rodape-contato{grid-area:c;margin-top:16px}.mata .rodape-fim{grid-area:f;margin-top:16px;align-self:center}
.mata .rodape-enfeite{left:auto;width:min(460px,100vw - 578px)}
.mata .rodape-enfeite img{display:block;width:100%;height:100%;object-fit:cover;object-position:0 62%}
.mata .rodape-enfeite::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--rf),transparent 45%),linear-gradient(var(--rf),transparent 55%)}
/* CORES */
.cores.rodape{--cima:40px;--baixo:24px;--nome:26px;grid-template:"n c f" auto "d c f" 1fr/1.2fr 1fr auto;column-gap:clamp(28px,3vw,40px)}
.cores .rodape-nome[data-longo]{font-size:22px}
.cores .rodape-nome{grid-area:n}.cores .rodape-dados{grid-area:d}.cores .rodape-contato{grid-area:c;align-self:start}.cores .rodape-fim{grid-area:f;flex-direction:column;margin-top:-11px}
.cores .rodape-enfeite{bottom:auto;height:12px;background:linear-gradient(90deg,#ffc62e 20%,#c4122f 0 40%,#2f3fb4 0 60%,#f0ead9 0 80%,#f7a1b8 0)}
/* TRACO */
.traco.rodape{--cima:18px;--baixo:6px;justify-items:center;text-align:center}
.traco .rodape-nome,.traco .rodape-dados{max-width:min(640px,100% - 288px)}.traco .rodape-dados{margin-top:2px}.traco .rodape-contato{margin-top:12px}.traco .rodape-fim{margin-top:16px}
.traco .rodape-enfeite{inset:auto var(--g) 50px;height:132px;overflow:visible}
.traco .rodape-enfeite svg{position:absolute;left:0;bottom:0;width:120px;height:132px;fill:none;stroke:var(--traco-coral);stroke-width:2}
.traco .rodape-enfeite i{position:absolute;left:120px;right:0;bottom:0;height:2px;background:var(--traco-coral)}
/* NOITE */
.noite.rodape{--cima:38px;--baixo:38px;--nome:30px;grid-template:"d n c" auto "f n c" auto/1fr auto 1fr;column-gap:32px}
.noite .rodape-nome{grid-area:n;align-self:center;max-width:380px;text-align:center;position:relative;color:color-mix(in srgb,var(--rt) 60%,var(--rf))}
.noite .rodape-nome::after{content:attr(data-nome);content:attr(data-nome)/"";position:absolute;inset:0;color:color-mix(in srgb,var(--botao) 18%,var(--rt));text-shadow:0 0 14px color-mix(in srgb,var(--botao) 70%,transparent),0 0 34px var(--botao)}
.noite .rodape-dados{grid-area:d;margin:0}.noite .rodape-fim{grid-area:f;margin-top:4px}.noite .rodape-contato{grid-area:c;justify-self:end;flex-direction:column;align-items:flex-end}
.noite .rodape-enfeite i{position:absolute;left:var(--x);top:var(--y);width:22px;height:22px;margin:-11px;border-radius:50%;background:radial-gradient(#fbffe0 10%,#d6ff5a 18%,rgb(214 255 90/.3) 34%,transparent 68%);opacity:.8}
.noite .rodape-enfeite i:nth-child(1){--x:3%;--y:40%}.noite .rodape-enfeite i:nth-child(2){--x:31%;--y:28%}.noite .rodape-enfeite i:nth-child(3){--x:34%;--y:76%}.noite .rodape-enfeite i:nth-child(4){--x:67%;--y:70%}.noite .rodape-enfeite i:nth-child(5){--x:73%;--y:30%}.noite .rodape-enfeite i:nth-child(6){--x:96%;--y:64%}
/* RODA */
.roda.rodape{--cima:20px;--baixo:10px;justify-items:end;text-align:right}
.roda .rodape-nome,.roda .rodape-dados{max-width:min(720px,100% - 150px)}.roda .rodape-dados{margin-top:2px}.roda .rodape-contato{margin-top:12px;flex-direction:row-reverse}.roda .rodape-fim{margin-top:2px}
.roda .rodape-enfeite div{--d:340px;position:absolute;width:var(--d);height:var(--d);left:calc(var(--d)/-2);top:calc(62% - var(--d)/2)}
.roda .rodape-enfeite svg{display:block;width:100%;height:100%}.roda .rodape-enfeite path{stroke:var(--rf);stroke-width:10}
@media(max-width:900px){.petala .rodape-enfeite{height:36px;--p:132px}
.noite.rodape{--cima:30px;--baixo:22px;grid-template:"n n" auto "d c" auto "f c" auto/1fr auto}.noite .rodape-nome{justify-self:center;margin-bottom:14px}
.noite .rodape-enfeite i:nth-child(1){--x:8%;--y:22%}.noite .rodape-enfeite i:nth-child(2){--x:22%;--y:30%}.noite .rodape-enfeite i:nth-child(3){--x:80%;--y:20%}.noite .rodape-enfeite i:nth-child(4){--x:92%;--y:32%}.noite .rodape-enfeite i:nth-child(5){--x:50%;--y:62%}.noite .rodape-enfeite i:nth-child(6){--x:58%;--y:84%}
.roda .rodape-enfeite div{--d:280px}}
@media(max-width:900px) and (max-aspect-ratio:4/5){.mata .rodape-enfeite img{object-position:0 48%}}
@media(max-width:600px){.rodape.rodape{display:flex;flex-direction:column;align-items:flex-start;text-align:left;--cima:22px;--baixo:12px}
.rodape.rodape .rodape-nome,.rodape.rodape .rodape-dados{max-width:none;text-align:left;margin:0;align-self:auto}.rodape.rodape .rodape-dados{margin-top:4px}
.rodape.rodape .rodape-contato{flex-direction:column;align-items:flex-start;align-self:auto;margin-top:14px;gap:6px}.rodape.rodape .rodape-fim{flex-direction:row;margin-top:4px;align-self:auto}
.petala .rodape-enfeite{height:27px;--p:98px}
.mata .rodape-enfeite{top:auto;width:104px;height:140px}
.rodape.cores{--cima:34px}
.rodape.traco{--baixo:8px}.rodape.traco .rodape-fim{margin-top:12px}.traco .rodape-enfeite{bottom:52px;height:92px}.traco .rodape-enfeite svg{left:auto;right:0;width:84px;height:92px;transform:scaleX(-1);stroke-width:2.9}.traco .rodape-enfeite i{left:0;right:84px}
.noite .rodape-enfeite i:nth-child(1){--x:66%;--y:50%}.noite .rodape-enfeite i:nth-child(2){--x:90%;--y:44%}.noite .rodape-enfeite i:nth-child(3){--x:76%;--y:72%}.noite .rodape-enfeite i:nth-child(4){--x:93%;--y:88%}.noite .rodape-enfeite i:nth-child(n+5){display:none}
.rodape.rodape.roda .rodape-dados{max-width:290px}.roda .rodape-enfeite div{--d:180px;left:auto;right:-90px;top:auto;bottom:-12px}}
```

**Movimento.** "Aparece" é a primeira vez que 20% do rodapé entra na tela (`useAVista`, 0,2). "À vista" liga e desliga a cada entrada, com `animation-play-state`. Só `cheio` e `leve` escondem o estado inicial; sem JavaScript de observação, tudo nasce pronto.

| Estilo | Gatilho | O que faz | Duração e curva |
|---|---|---|---|
| PETALA | aparece | cada fileira sobe de `translateY(12px)` a 0; a de trás, 90 ms depois | 700, `--sai` |
| MATA | aparece | a `img` sobe de `translateY(100%)` a 0, cortada pelo quadro | 1100, `--sai` |
| CORES | aparece | `scaleX(0)` a 1, origem à esquerda | 900, `--sai` |
| TRACO | aparece | `stroke-dashoffset` 1 a 0: pétalas de 0 a 200 (+40 cada), 420 cada; caule em 350, 400; folha em 600, 250. Linha `scaleX(0)` a 1 em 750, 450, origem na flor | total 1200, `ease-out`; linha `--sai` |
| NOITE | aparece | opacidade da `::after`: 0; 1 em 18%; 0 em 26%; 1 em 44% e fica. Dois clarões | 900, `steps(1)` |
| NOITE | à vista | vaga-lumes: `translate(14px, -10px)` e opacidade de 0,8 a 0,3, ida e volta; o segundo, o quarto e o sexto andam ao contrário | 5, 6, 7, 5,5, 6,5 e 8 s, `ease-in-out` |
| RODA | à vista | `rotate(0)` a `360deg`; para no ângulo em que está | 40 s, `linear`, repete |

- **Leve:** os movimentos de uma vez continuam. Sem vaga-lumes (`display: none`) e flor da RODA parada.
- **Sem movimento:** tudo no estado final: pétalas no alto, folha inteira, faixa e traço completos, nome aceso, vaga-lumes acesos e parados, flor em 0 grau.

### 11.2 "Ligar animações" e "Parar animações"
- Último item da linha final do rodapé, depois de "Privacidade". Botão de texto igual ao link: 14 px, sublinhado, 44 de altura, largura mínima de 105 para a linha não andar quando o texto troca. Aparece sempre, em todos os aparelhos.
- Parado: "Ligar animações". Cheio ou leve: "Parar animações". Só o texto diz o estado: sem `aria-pressed`, que diria duas vezes. O foco fica no botão, e o leitor de tela lê o nome novo. Nenhum aviso na tela.
- Ligar mostra na hora o enfeite do próprio rodapé, uma vez: é a confirmação de que funcionou. Não repete a abertura nem a entrada dos cartões. Parar deixa tudo no estado final, sem sumir com nada.
- Na prévia da administração: "Parar animações", sem ação, como hoje.

### 11.3 Bola da lua ao sol (MATA)
Medidas da caixa do controle: altura 56 (toque), rótulo 14 acima, pontas 14 abaixo. Com esses 14, nenhum brilho encosta no texto antes de a cor trocar. O centro da bola anda de 23 a `largura - 23`: `x = 23 + (largura - 46) × posicao / 3`.

**De trás para a frente**, todas centradas na bola:

| Peça | Desenho |
|---|---|
| Brilhos | círculos de 120. Frio: `radial-gradient(closest-side, #bcd3ff 26%, transparent)`. Quente: igual, `#ffd400` |
| Linha | 3 de altura, largura toda, cantos redondos, `currentColor`, por cima dos brilhos e parada |
| Raios | SVG de 80, `viewBox="-40 -40 80 80"`: 12 traços `M0 -30V-37`, a cada 30 graus, `#a84600`, 3,5, ponta redonda. Encolhidos (0,6) ficam escondidos atrás da bola |
| Bola | círculo de 46 com `overflow: hidden`, fundo `#3b4a66` (o céu antes do sol) e anel de 2 por fora em `#132a1b` (`box-shadow` fixo) |
| Lua, dentro | SVG `0 0 46 46`, `#e9edf2` inteiro. Crateras `#c9d1da`: (16,5; 16) raio 4,2; (26; 26,5) raio 5,2; (14,5; 28,5) raio 2,6; (27,5; 13,5) raio 2,2. Sombra por cima de tudo: degradê radial com centro em 30% × 42% e raio 80%, `#0c2417` de 0 em 50% a 0,82 em 78%. A luz vem da esquerda |
| Sol, dentro | círculo de 46 em `#ff9d3c`, e outro igual em `#ffe45c` por cima |
| Borda | 3 em branco, por dentro e acima da lua e do sol |

A borda dupla aparece nos quatro fundos: branco 16,4 e 8,1 nos dois escuros; anel escuro 4,8 e 11,6 nos dois claros. Agarrada: `cursor: grabbing`, sem crescer. Foco: `outline` de 3 em `currentColor`, a 5 da bola, quando o `input` tem `:focus-visible`. O `input` real fica transparente por cima, com 56 de altura.

**Aparência** (contas do prompt)

| `posicao` | Lua: opacidade, subida | Sol: opacidade, desvio, amarelo | Raios: opacidade, escala, giro | Brilho frio / quente (escala) | O que se vê |
|---|---|---|---|---|---|
| 0 | 1; 0 | 0; 70%; 0 | 0 | 0,35 / 0 | lua com crateras e sombra à direita, halo azulado, fundo quase preto |
| 0,75 | 0,75; 7,5% | 0,5; 49%; 0 | 0 | 0,16 / 0 | lua mais fraca, um arco laranja nascendo embaixo |
| 1,5 | 0,13; 26% | 1; 14%; 0,11 | 0; 0,6; 0 | 0 / 0,33 (0,67) | sol laranja quase inteiro, fresta de céu azul no alto |
| 2,25 | 0 | 1; 0; 0,67 | 0,71; 0,89; 21 graus | 0 / 0,67 (0,83) | sol dourado com raios curtos |
| 3 | 0 | 1; 0; 1 | 1; 1; 30 graus | 0 / 1 (1) | sol amarelo cheio, 12 raios, halo dourado, fundo claro |

Em 1, onde o controle começa: lua a 0,54 e sol a 0,78, subindo pela metade. É o amanhecer, e não a lua cheia.

**Cor do texto.** Branco enquanto `posicao < 1,6`; `#020402` a partir de 1,6, de uma vez, sem transição. Vale para título, rótulo, linha e pontas.
- O texto escuro atual, `#132a1b`, não serve: ele e o branco empatam em 3,9 (posição 1,76), e nenhum ajuste de um fundo contínuo escapa desse empate. Com `#020402` o empate é 4,54, sem mudar nenhuma das quatro cores aprovadas.
- Medido de 0 a 3, de 0,001 em 0,001, com os brilhos: **mínimo 4,52**, logo antes de 1,6.

| De 0,1 em 0,1 | Contraste com a cor em uso |
|---|---|
| 0 a 0,9, branco | 16,4 15,5 14,6 13,7 12,8 11,9 11,0 10,2 9,5 8,8 |
| 1,0 a 1,5, branco | 8,1 7,4 6,7 6,0 5,5 5,0 |
| 1,6 a 2,2, `#020402` | 4,6 5,0 5,5 6,0 6,5 7,2 7,9 |
| 2,3 a 3,0, `#020402` | 8,7 9,5 10,4 11,4 12,4 13,4 14,5 15,6 |

Fundo em 1,5: `#6e7442`; em 1,6: `#757a45`. As camadas usam a opacidade do prompt, sem `transition`.

**Deslize:** `posicao = de + (para - de) × (1 - (1 - p)³)`, com `p = min(1, tempo / duração)`. Toque na linha e teclado: 350 ms. Ao soltar: `min(350, 160 + 380 × distância)`, com a distância em posições, para um ajuste pequeno não se arrastar. Tocar na linha e já mover o dedo: o destino passa a ser o dedo, no mesmo tempo restante, e depois a bola fica embaixo dele. Agarrar a bola fora do centro guarda essa diferença, para não pular.

**Leve:** igual. **Sem movimento:** acompanha o arrasto com o mesmo desenho; ao soltar, tocar ou usar o teclado, vai direto.

### 11.4 Aviso de pedido novo no painel
Amarelo (`--sol` com `--texto`, 10,4) quer dizer "novo"; rosa continua sendo "esperando resposta". Ícone: `Bell`, do `lucide-react`, já instalado, 22 px, traço 1,6.

**Onde fica o sino**
- **Acima de 820:** na coluna, entre o nome do horto e "Pedidos": item de 50, canto 16, largura toda, com `Bell`, "Avisos" e o número à direita. 14 abaixo dele até "Pedidos". Texto `#d8e6d3` sobre mata (11,0). Aberto: fundo branco a 9%.
- **Até 820 (768 e 390):** barra de 56 no alto, presa (`position: sticky`), fundo mata, lateral `--margem`, `z-index` 7: nome do horto em 22, uma linha com reticências, e o sino à direita, 48 × 48, só o ícone em 24. Número no canto do ícone. Com ela, `scroll-padding` de cima vira 72. Não rola com o conteúdo e fica fora do menu de baixo.
- Um sino só no documento, com a mesma lista nos dois lugares. A administração não tem sino nem barra.
- **Número:** pílula `--sol`, 14/700, altura 22, mínimo 22, lateral 6. Some em 0; "99+" acima de 99. Ao chegar pedido: o sino balança uma vez, `rotate(12deg)`, `-10`, `6`, 0, origem no alto, 600 ms, e o número vai de `scale(.6)` a 1 em 240 ms `--sai`. Sem movimento: só troca.
- **Nome lido:** "Avisos, nenhum pedido novo", "Avisos, 1 pedido novo" ou "Avisos, {n} pedidos novos", com o número exato mesmo acima de 99.

**Lista** (`Popover` do Radix)
- 1440: 400 de largura, à direita da coluna, a 12 dela, alinhada ao alto do sino. Até 820: `min(400px, 100vw - 24px)`, 8 abaixo da barra, encostada à direita. Altura até `min(600px, 100dvh - 96px)`; só a parte dos pedidos rola.
- `--papel`, canto 24, sombra `0 20px 50px rgb(22 48 31 / .25)`. Entra em 180 ms `--sai`, opacidade e 6 de subida; sai em 120.
- **Cabeça**, 18 × 18 × 10: "Pedidos novos" (`h2`, 22) e, embaixo, "Deixe o painel aberto para receber avisos." em 15 `--suave`.
- **Linha:** botão da largura toda, mínimo 76, 12 × 18, divisória `--linha`. Em cima, resumo (16/700, até 2 linhas) e total à direita (16/700, sem quebrar). Embaixo, 15 em `--suave` (5,6): "{entrega}" e "{há quanto tempo}", separados por " · ". Com mouse, fundo `--fundo`; foco de 3 por dentro.
- **Pé**, preso, separado por linha, 12 × 18: "Marcar todos como vistos" (contorno, largura toda, 46), só com pedido; depois som e aviso do computador, linhas de 48.

| Estado | O que aparece |
|---|---|
| Carregando | 3 blocos de 76 em `--linha`, canto 14, `aria-busy`; "Carregando" escondido |
| Vazio | `Bell` de 38 em verde e "Nenhum pedido novo.", no centro, 32 em cima e embaixo |
| Erro sem nada na tela | "Não deu para carregar os avisos." e "Tentar de novo" (contorno) |
| Erro com lista na tela | a lista fica. A faixa de falha, abaixo, explica |
| Sem internet | com lista: acima dela, aviso de atenção "Sem internet. Esta lista pode estar atrasada."; sem lista: "Sem internet. Os avisos voltam junto com a conexão." |
| Mais de 20 | depois do vigésimo, "E mais {n} pedidos novos." ("E mais 1 pedido novo.") e o link "Ver todos os pedidos", para `/pedidos` |
| Marcando | "Marcando" no botão; as linhas saem quando o servidor confirma. Se sobrar, entram as próximas |
| Não marcou | acima do botão: "Não deu para marcar. Tente de novo." |

- **Entrega:** "Entrega" ou "Retirada" + dia + período. Dia: "hoje", "amanhã" ou "dia 31/12" (com o ano se for outro: "dia 02/01/2027"). Período: "de manhã" ou "à tarde"; sem período, nada. Ex.: "Entrega amanhã de manhã", "Retirada dia 31/12 à tarde".
- **Há quanto tempo:** até 59 s, ou relógio adiantado, "agora mesmo"; "há 1 minuto", "há {n} minutos"; de 60 minutos, "há 1 hora", "há {n} horas"; de 24 horas, "há 1 dia", "há {n} dias"; acima de 7 dias, "em 24/12". Sempre para baixo; recalcula a cada consulta.
- Abrir não marca nada. O foco vai para o título da lista; Esc e toque fora fecham e devolvem o foco ao sino. Tocar em um pedido fecha e marca.

**Som e aviso do computador**

| Caso | O que aparece |
|---|---|
| Som | `Chave` com o rótulo "Som de pedido novo", ligada no começo. Ligar toca o som uma vez, como prova |
| Som bloqueado pelo navegador | no lugar da `Chave`, botão de texto "Toque para ativar o som". Tocar ativa, toca uma vez e volta a `Chave`. Some sozinho se outro clique já liberar |
| Permissão ainda não pedida | botão de contorno, largura toda: "Avisar neste computador" |
| Janela de permissão aberta | igual, com "Aguardando" |
| Fechou sem responder | volta ao botão, sem mensagem |
| Permitido | `Chave` "Avisar neste computador", ligada |
| Negado | texto de 15, sem botão: "O navegador bloqueou os avisos. Para liberar, toque no ícone ao lado do endereço do site e permita as notificações." |
| Sem suporte, sem HTTPS ou celular sem notificação por página | nada |

A escolha da segunda `Chave` precisa de uma chave nova no aparelho (sugestão: `aviso-do-computador:v1` com `desligado`); só `som-do-aviso:v1` está nos contratos.

Notificação do sistema: "Pedido novo" com o resumo; vários, "{n} pedidos novos" com "Toque para abrir o painel.".

**Mensagem na tela**
- Peça própria, e não o aviso rápido, que apagaria a anterior e duraria 2,2 s. Fixa, `z-index` 30. 1440: a 20 do alto e da direita, 380 de largura. Até 820: 8 abaixo da barra, 12 das laterais, largura toda até 440. `--texto` com `--papel` (14,8), canto 20, 14 × 16.
- "Pedido novo" (16/700), resumo e total em 15, até 2 linhas; "Ver pedido" (`sol`, 46) e "×" de 44, "Fechar aviso". Vários na mesma consulta: "3 pedidos novos", "Veja quais são na lista." e "Ver pedidos", que abre `/pedidos`.
- Fica 10 s; o tempo para com o mouse ou o foco nela. Entra em 300 ms `--sai`, de `translateY(-16px)` e opacidade 0; sai em 160. Sem movimento: aparece e some.
- Chegou outro com ela aberta: vira uma só, soma e recomeça os 10 s. `role="status"`, sem roubar o foco. Não aparece ao abrir o painel. Com a lista do sino aberta, também não: a linha nova já está à vista.
- **"Ver pedido"** e a linha do sino vão para `/`. O cartão está na semana: rola até ele. Lista cortada: escolhe o dia dele. Entrega depois dos 7 dias: vai para `/pedidos`, onde os novos vêm primeiro. O cartão fica no meio da tela e o título dele recebe o foco. Se nem lá estiver: "Este pedido não está mais na lista."

**Na lista de Pedidos**
- **"1 pedido novo"** / "{n} pedidos novos": pílula `sol` de 46 com seta para cima, no centro, presa a 12 do alto (68 até 820), `z-index` 6. Só quando a lista não pode mudar sozinha: página rolada mais de 80, dedo ou botão apertado, ou foco dentro de um cartão. Tocar atualiza, vai ao começo da lista e põe o foco no primeiro cartão novo. Sem isso, a lista se atualiza direto.
- **Cartão não visto:** selo "Novo", `sol`, 14/700, 3 × 10, sobre a primeira foto, a 8 do alto e da esquerda, com "Novo." antes do título para o leitor de tela; e barra de 6 em `--preco` (5,3) na borda esquerda, de cima a baixo, recortada pelo canto de 24. As duas peças ficam por cima do cartão, então nada anda quando somem, em 300 ms de opacidade.
- **Destaque de 2 s:** contorno de 3 em `--preco`, em camada própria sobre o cartão: 1600 ms parado e 400 sumindo. Sem movimento: some de uma vez aos 2 s.
- **Frase fixa**, 15 em `--suave`, até 62 letras por linha, 16 acima do primeiro cartão, em `/` e em `/pedidos`, mesmo com a lista vazia: "O pedido aparece aqui quando o cliente termina a compra. Se a mensagem não chegou no seu WhatsApp, ele pode não ter enviado."

**Faixa de falha:** depois de 3 falhas seguidas, no lugar do "Sem internet" (abaixo da barra ou do alto do conteúdo), `Aviso` de atenção, `role="status"`: "Os pedidos pararam de atualizar. Tentando de novo." Sem botão e sem fechar; some quando voltar. Aparelho sem internet: só "Sem internet. Confira a conexão.", nunca as duas.

**Título da aba:** "(2) Pedidos | Ateliê Pétala"; "(99+)" acima de 99; sem número em 0. Muda junto com o sino.

## 12. Telas de venda
Pagamento, pedidos e mensalidade. `docs/contratos.md` (V2, V3, V6 a V8) vale sobre o prompt e sobre esta seção. Aqui não há simulação: tudo é **(novo)**. Textos entre aspas são exatos.

### 12.1 Regras comuns
- Painel e administração: base do 5.1. Loja: o visual de cada horto. O painel nunca fala de estilo, cor ou letra da loja.
- Nenhuma cor, letra ou componente novo. Caixas: classe `caixa`; duas colunas: `duas`. Peças: `Botao`, `Campo`, `Selecao`, `Chips`, `Aviso`, `Selo`, `Numeros`, `Confirmacao`, `Carregando`, `Esqueleto`, `Vazio`, `ErroTela`, `Voltar`, `Preco`, `SairSemSalvar`, `Dados`, `FalhaAoSalvar` e `avisar`.
- Largura útil do conteúdo: cerca de 1100 em 1440, 728 em 768, 350 em 390. Sem rolagem lateral; nada de `<table>`: listas em linhas que viram blocos até 820.
- Toque de 44 no mínimo, foco do 5.1, texto com 4,5 no mínimo, ordem do teclado igual à da tela. A cor nunca é o único sinal: todo selo tem texto.
- Cada tela tem um `h1`, que recebe o foco (`useFocoNoTitulo`); cada caixa, um `h2`. Listas são `ul`. Cada botão repetido leva o nome do horto ou o mês no `aria-label`.
- Carregando, erro com "Tentar de novo" e falha ao atualizar: `Dados`. Sem internet: seção 3. Salvando: `Botao` ocupado. Erro de ação: `Aviso` de erro acima do botão, com a mensagem do servidor (`mensagemDoErro`), sem apagar o que foi digitado.
- Datas "12/01/2027" (`formatarData`), valores por `formatarPreco`, competência "fevereiro de 2027" (`nomeDoMes` mais o ano). "Hoje" é o de São Paulo (`diaDoInstante`).

| Situação | Selo no painel | Selo na administração | Tom |
|---|---|---|---|
| `CORTESIA` | "Sem cobrança até {cortesiaAte}" | "Cortesia" | `normal` |
| `AGUARDANDO` | "Aguardando pagamento" | igual | `neutro` |
| `EM_DIA` | "Em dia" | igual | `normal` |
| `ATRASADA` | "Em atraso" | igual | `ruim` |
| `FECHADA` | "Loja fechada" | igual | `ruim` |
| `CANCELADA` | "Contrato encerrado" | "Encerrado" | `neutro` |

Cobrança: `ABERTA` "Em aberto" (`neutro`), `PAGA` "Paga" (`normal`), `FALHOU` "Não passou" (`ruim`), `CANCELADA` "Cancelada" (`neutro`). Forma: "Mercado Pago" ou "À mão" (no painel, "Registrado pelo suporte").

### 12.2 Administração: `/planos`
**Objetivo:** ver quem precisa de atenção, quanto entra no mês e ajustar preços. Título: "Planos | Administração geral". Menu: novo item "Planos", depois de "Novo horto"; "Hortos" deixa de ficar atual em `/planos`.

**Ordem:** `h1` "Planos e mensalidades", resumo, hortos, preços.
1. **Resumo**, `h2` "{Mês de ano}": `Numeros` com "previsto" e "recebido"; outro com "em dia", "cortesia", "aguardando", "atrasados", "fechados", "encerrados".
2. **Alertas**, só se houver: `Aviso` de atenção por horto, com link "Abrir {nome}" para `/hortos/:id/assinatura`.
   - `VALOR_DIFERENTE`: "{nome}: chegou um pagamento com valor diferente. A loja não fecha enquanto você não resolver."
   - `ADIANTADA`: "{nome}: um pagamento chegou antes da hora e já contou como mensalidade paga."
3. **Hortos**, `h2`: `Chips` "Todos", "Atrasados", "Fechados", "Em dia" ("Em dia" junta `EM_DIA`, `CORTESIA` e `AGUARDANDO`). Ordem: com alerta, fechados, atrasados, depois por vencimento. Linha inteira é um link (mínimo 64): nome, plano, preço, "Vence em {data}" (encerrado: sem data), "Cobrança automática ligada", "aguardando" ou "desligada", selo e, com alerta, selo "Valor diferente" ou "Paga antes da hora".
4. **Preços**, `h2`: três `caixa`, uma por plano, com `Campo` "Preço por mês, em reais" (`inputmode="decimal"`, `lerPreco`), botão "Salvar preço" e, se `emBreve`, selo `neutro` "Em breve" (o preço pode ser editado). Apoio: "Vale para contratos novos. Quem já assina mantém o preço combinado."

**Composição:** 1440, linha de horto em colunas e preços em 3; 768, linha em 2 níveis e preços em 1; 390, linha em bloco (nome e selo em cima), `Numeros` quebra de linha, chips rolam.

| Estado | O que aparece |
|---|---|
| Carregando | esqueletos: dois de 110 e quatro linhas |
| Sem hortos | `Vazio` "Nenhum horto ainda" e botão "Criar horto" |
| Filtro sem resultado | "Nenhum horto nesta situação." |
| `cobrancaAtiva` falso | `Aviso` de atenção no alto: "A cobrança está desligada no servidor. Ninguém é cobrado, avisado ou fechado. O pagamento à mão funciona." |
| Preço inválido | no campo: "Use um preço de R$ 1,00 a R$ 10.000,00." |
| Salvo | `avisar` "Preço salvo" |
| Conflito (409) | `FalhaAoSalvar` com "Atualizar" |

Sair com preço não salvo: `SairSemSalvar`.

**Aceite:** os três filtros mostram só a sua situação; alerta aparece no alto e na linha; salvar um preço não muda o preço de horto existente; com `cobrancaAtiva` falso o aviso aparece; nada rola para o lado em 390.

**Na lista `/` (6.2):** cada cartão ganha o link de texto "Assinatura". Loja com `fechada` troca "No ar" por selo `ruim` "Fechada" (pausada e fechada: "Pausada"); "lojas no ar" não conta fechadas.

### 12.3 Administração: `/hortos/:id/assinatura`
**Objetivo:** plano, preço, cortesia, pagamento à mão, encerramento e histórico de um horto. Título: "Assinatura | Administração geral".

**Ordem:** `Voltar` "Hortos"; `h1` "Assinatura de {nome}"; selo; avisos; "Situação"; "Contrato"; "Cobranças"; "Encerrar contrato".
1. **Situação** (`caixa`, lista `dl`): "Próximo vencimento", "Fecha em" (some se `fechaEm` nulo), "Cortesia até" (só com data futura ou hoje), "Cobrança automática" ("Ligada", "Aguardando autorização", "Desligada"). Botão cheio "Marcar como paga".
2. **Contrato** (`caixa`): `Selecao` "Plano" (os `emBreve` desligados, com "(Em breve)"), `Campo` "Preço por mês, em reais", `Campo` `type="date"` "Cortesia até" (mínimo: o maior entre hoje e a véspera do vencimento; máximo: hoje mais 365), botão "Salvar contrato". Trocar o plano preenche o preço atual dele. Apoio do preço: "Cobrança já aberta não muda."
3. **Cobranças:** linha com competência, vencimento, valor, selo, forma e "paga em {data, hora}". Com `VALOR_DIFERENTE`: "Esperado {valor}, recebido {recebido}." e botão de contorno "Aceitar e marcar como paga". Com `ADIANTADA`: "Chegou antes da hora."
4. **Encerrar:** texto "Fecha a loja agora e para as cobranças e os avisos." e botão de perigo "Encerrar contrato". Some se já `CANCELADA`.

**Composição:** 1440, "Situação" e "Contrato" lado a lado (`duas`) e o resto embaixo, largura toda; 768 e 390, uma coluna, botões de largura toda em 390.

**Confirmações** (`Confirmacao`; o foco começa em "Voltar")

| Ação | Título | Texto | Botão / ocupado |
|---|---|---|---|
| Pagamento à mão | "Marcar como paga?" | "A mensalidade de {nome} com vencimento em {data}, de {valor}, fica paga. Não dá para desfazer pela tela." | "Marcar como paga" / "Salvando" |
| Valor diferente | "Aceitar este valor?" | "Chegaram {recebido} em vez de {valor}. A mensalidade de {mês} fica paga. Não dá para desfazer pela tela." | "Aceitar e marcar como paga" / "Salvando" |
| Encerrar | "Encerrar o contrato de {nome}?" | "A loja fecha agora e a cobrança automática é cancelada. Para voltar, dê uma nova cortesia ou registre um pagamento." | "Encerrar contrato" (perigo) / "Encerrando" |

O `{data}` e o `{valor}` são os da cobrança aberta; sem ela, `proximoVencimento` e `precoCentavos`. O pedido envia o `vencimento` mostrado.

| Estado | O que aparece |
|---|---|
| Carregando | 2 blocos de 220 e 4 linhas |
| Horto que não existe | "Este horto não existe mais" e botão "Hortos" |
| Sem cobranças | "Nenhuma cobrança ainda." |
| Cortesia com cobrança automática ligada | `Aviso` de atenção em "Contrato": "A cobrança automática continua. O que for cobrado paga o mês depois da cortesia." |
| `cobrancaAtiva` falso | o aviso do 12.2 |
| Plano em breve (demonstração) | "Este plano ainda não está disponível. Nada é cobrado." |
| `CANCELADA` | `Aviso` de atenção: "Contrato encerrado. Para reativar, dê uma nova cortesia ou registre um pagamento." |
| Loja pausada à mão | "A loja está pausada. Pagar não tira a pausa." |
| Salvo | `avisar` "Contrato salvo", "Pagamento registrado" ou "Contrato encerrado"; o foco vai para o `h2` da caixa se o botão sumiu |
| 409 no pagamento | no diálogo: "Os dados mudaram. Atualize a página." e a tela busca de novo |
| 409 no contrato ou no encerrar | `FalhaAoSalvar` |
| `PAGAMENTO_INDISPONIVEL` | no diálogo, que fica aberto: "O Mercado Pago não respondeu. Tente de novo em instantes." Nada muda |
| Erros de campo | preço: o do 12.2; cortesia: "Escolha uma data a partir de {data}." |

**Aceite:** toque duplo em "Marcar como paga" registra um só mês; encerrar sem resposta do Mercado Pago não muda o selo; data de cortesia menor que o mínimo mostra o erro no campo; o histórico lista competência, valor e forma.

### 12.4 Painel: `/minha-assinatura`
**Objetivo:** o horto vê o que paga e quando, e liga a cobrança automática. Título: "Minha assinatura | {nome do horto}".

**Menu:** acima de 820, item "Minha assinatura" na coluna, antes de "Conta". Até 820, fica fora da barra e vira um link no alto de "Conta" (`Moldura` ganha um item "só na coluna", como já faz com "Sair"). Não confundir com "Assinaturas", que é a de flores.

**Ordem:** `h1` "Minha assinatura"; "Seu plano"; "Cobrança automática"; "Cobranças"; "Planos".
1. **Seu plano** (`caixa`): nome do plano (29), selo, "{valor} por mês", "Próximo vencimento: {data}". Em cortesia: "Você não paga nada até {cortesiaAte}. O primeiro vencimento é {data}." Se a cobrança aberta tem outro valor, mostrar o dela em "Próximo pagamento: {valor}".
2. **Cobrança automática** (`caixa`), conforme a tabela.
3. **Cobranças:** até 12, mais novas primeiro: competência, vencimento, valor, selo, "Paga em {data}".
4. **Planos:** três cartões com nome, preço, lista e selo: "Seu plano" no atual, "Em breve" nos `emBreve`. Sem botão e sem cadeado no menu nesta release.

| Plano | Lista |
|---|---|
| "Básico" | "Catálogo no seu endereço", "Pedidos pelo WhatsApp", "Assinaturas de flores pelo WhatsApp" |
| "Vendas" | "Tudo do Básico", "Pagamento no site", "Clientes e resultados das vendas" |
| "Completo" | "Tudo do Vendas", "Campanhas", "Acesso para a equipe", "Montagem de buquê" |

**Composição:** 1440, "Seu plano" e "Cobrança automática" lado a lado, "Cobranças" em linhas de uma só altura, planos em 3; 768, uma coluna, planos em 1; 390, cobrança em bloco (competência e selo em cima, valor e data embaixo), botão de largura toda.

**Formulário de ligar** (quando `podeAutorizar` e `cobrancaAtiva`):
- Texto: "Todo mês o valor sai sozinho, por cartão de crédito ou saldo do Mercado Pago. Você autoriza no site do Mercado Pago."
- `Campo` "E-mail da sua conta do Mercado Pago" (`type="email"`, `autocomplete="email"`, já preenchido com o do login). Apoio: "Usamos só para abrir o Mercado Pago. Não fica guardado." Erro: "Escreva o e-mail da sua conta do Mercado Pago."
- Botão cheio "Ligar cobrança automática"; ocupado "Abrindo o Mercado Pago". Ao receber `endereco`, grava a marca de "foi ao Mercado Pago" no aparelho (`gravar`) e vai na mesma aba.

| Situação | Selo | Texto e ação |
|---|---|---|
| `DESLIGADA` | "Desligada" | o formulário. Se já houve cobrança paga pelo Mercado Pago: "A cobrança automática está desligada." antes dele |
| `PENDENTE` | "Aguardando" | "A autorização ainda não foi confirmada." e, se `podeAutorizar`, o formulário com botão "Abrir o Mercado Pago de novo" |
| `LIGADA`, sem `podeAutorizar` | "Ligada" | "O Mercado Pago cobra em cada vencimento." |
| `LIGADA` e `podeAutorizar` | "Ligada" | "A última cobrança ainda não foi confirmada. Você pode trocar o cartão ou a conta." e o formulário com "Trocar forma de pagamento" |
| `cobrancaAtiva` falso | sem selo | "A cobrança automática não está disponível agora. Fale com o suporte." |
| Plano em breve | sem selo | "Este plano ainda não está disponível. Nada é cobrado." |
| `CANCELADA` | sem selo | "Contrato encerrado. Fale com o suporte para voltar." |

**Volta do Mercado Pago** (há a marca e a situação ainda não é `LIGADA`): `Aviso` de atenção, `role="status"`: "Você voltou do Mercado Pago. Ainda estamos conferindo a autorização, pode levar alguns minutos." A tela consulta a cada 10 s por 2 minutos; depois, "Ainda não confirmou. Você pode fechar e voltar mais tarde." e botão "Conferir de novo". Ao ficar `LIGADA`, apaga a marca e mostra `Aviso` bom: "Cobrança automática ligada." Voltar nunca vale como prova.

| Estado | O que aparece |
|---|---|
| Carregando | 2 blocos de 200 e 3 linhas |
| Sem cobranças | "Nenhuma cobrança ainda." |
| `ATRASADA` | `Aviso` de atenção no alto, com o texto da faixa (12.5), sem o link |
| `FECHADA` | `Aviso` de atenção: "Sua loja está fechada para os clientes. Ela reabre quando o pagamento for confirmado." |
| `PAGAMENTO_INDISPONIVEL`, `LIMITE_COBRANCA`, `COBRANCA_DESLIGADA`, `PLANO_EM_BREVE` | a mensagem do servidor acima do botão; o e-mail continua no campo |
| `COBRANCA_JA_LIGADA` | a mensagem e a tela busca de novo |
| Sem internet ao ligar | "Sem internet. O que você escreveu continua aqui." |

**Aceite:** o botão não aparece com `podeAutorizar` ou `cobrancaAtiva` falso; um toque duplo abre um só caminho; voltar sem autorizar mostra "Ainda estamos conferindo" e nunca "ligada"; planos `emBreve` não têm botão; o horto entende o valor e a data sem rolar em 1440.

### 12.5 Faixa de atraso e painel restrito
**Faixa** (`painel/Estrutura.tsx`): `Aviso` de atenção com link "Ver minha assinatura", em `px-margem pt-3`, em todas as telas menos `/minha-assinatura`. Sem fechar. Some com `cobrancaAtiva` falso, plano em breve ou status fora da tabela. `{valor}` é o da cobrança aberta.

| Quando | Texto |
|---|---|
| Dia 0, `AGUARDANDO` ou `EM_DIA`, cobrança não `LIGADA` | "Sua mensalidade de {valor} vence hoje." |
| `ATRASADA`, até a antevéspera de `fechaEm` | "Ainda não recebemos a mensalidade de {vencimento}. Para a loja continuar no ar, regularize até {fechaEm menos 1}." |
| `ATRASADA`, véspera de `fechaEm` | "Ainda não recebemos a mensalidade de {vencimento}. A loja fecha amanhã." |
| `ATRASADA`, em `fechaEm` ou depois | "A mensalidade está em atraso e a loja pode fechar a qualquer momento." |

Convivência com os avisos de pedido (11.4): em cima, "Sem internet" ou "Os pedidos pararam de atualizar"; embaixo, esta faixa, 12 entre elas. O sino e a mensagem de pedido novo não mudam. A faixa não recebe foco nem é `alert`.

**Painel restrito** (`eu.loja.fechada`, ou ao receber `PAINEL_RESTRITO`, que refaz `/eu`):
- Menu: só "Pedidos" e "Minha assinatura", com "Sair" sempre à vista, também até 820 (`sairSoNaColuna` falso). Sino e nome do horto continuam.
- Qualquer outra rota vai para `/minha-assinatura`. Depois de pago, `/eu` é refeito e o menu volta.
- Em Pedidos: faixa "Sua loja está fechada para os clientes. Os pedidos que você já recebeu continuam aqui." com "Ver minha assinatura". Se `CANCELADA`: "Contrato encerrado. Fale com o suporte. Os pedidos continuam aqui."
- Pedidos não chama rota bloqueada: a foto do total fica no desenho e o vazio não oferece "Meu link".

**Aceite:** a faixa muda de texto em cada dia do exemplo do V2; faixa e aviso de falha aparecem juntos sem sobrepor em 390; com a loja fechada o menu tem exatamente 2 itens mais "Sair"; `/produtos` leva para `/minha-assinatura` sem tela de erro.

### 12.6 E-mails da mensalidade
Texto simples, com nome do horto, e link para `/minha-assinatura` no fim: "Ver minha assinatura: {link}". Assinatura "Equipe Horto". Sem anexo, sem número inventado.

| Tipo | Assunto | Texto |
|---|---|---|
| `MENSALIDADE_3_DIAS` | "Sua mensalidade vence em {vencimento}" | "Olá, {horto}. A mensalidade de {valor} vence em {vencimento}. Se a cobrança automática já está ligada, você não precisa fazer nada." |
| `MENSALIDADE_DIA_0` | "Mensalidade de {vencimento}: ainda não recebemos" | "Olá, {horto}. Ainda não recebemos a mensalidade de {valor}, com vencimento em {vencimento}. Em Minha assinatura você confere a forma de pagamento. Se já pagou, desconsidere." |
| `MENSALIDADE_DIA_2` | "Sua mensalidade está em atraso" | "Olá, {horto}. A mensalidade de {valor}, de {vencimento}, continua em aberto. Regularize quando puder para a loja continuar no ar. Se precisar de ajuda, fale com o suporte." |
| `MENSALIDADE_DIA_4` | "Sua loja fecha amanhã" | "Olá, {horto}. Ainda não recebemos a mensalidade de {valor}. Sem o pagamento, a loja fecha amanhã para os clientes. O painel continua aberto para os pedidos já recebidos." |

O `DIA_0` pode sair no dia 1 (cobrança automática sem confirmação), por isso não diz "hoje".

### 12.7 Releases 2 e 3 (resumo)
Serão detalhadas, com os três tamanhos, todos os estados e textos, antes de cada release. A assinatura de flores continua no WhatsApp: não há tela de cobrança dela.

**Release 2: compra**
| Tela | Objetivo e passos | Estados principais | Textos-chave |
|---|---|---|---|
| Loja, `/comprar` | 3 passos com progresso: Dados, Entrega, Pagamento; voltar não apaga nada | valores mudaram (409), bairro não atendido, dia esgotado, CEP sem resposta, loja sem venda ligada | "Comprar", "Pedir pelo WhatsApp", "Pagar", "Ainda não entregamos nesse bairro", "Esgotado" |
| Loja, `/pagar/:token` | pagar com Pix ou cartão | aguardando, aprovado, recusado, expirado, sem internet | "Copiar código", "Gerar outro Pix" |
| Loja, `/pedido/:token` | acompanhar etapas, resumo, contato | aguardando pagamento, cada etapa, expirado, cancelado | "Falar com a loja", "Pedir reembolso" |
| Painel, Pedidos | colunas "Novo", "Em preparo", "Pronto", "Saiu" e "Concluído" (abas até 820), ordem por horário; um toque avança, voltar confirma | atrasado, pago fora do prazo, vazio por coluna | "Pago fora do prazo: confirme o horário" |
| Painel, detalhe e impressão | itens, quem recebe, surpresa, cartão, endereço, valores, histórico; uma folha A4 | sem endereço (retirada), mapa | "Abrir no mapa", "Avisar no WhatsApp", "Imprimir" |
| Painel, Ajustes | formas de venda, Mercado Pago, horários, preparo, limite, bairros em lote ("Centro; 12,00"); lista "Para começar a vender" | conta desconectada, linha inválida | "Reconecte sua conta do Mercado Pago" |

Baixar de plano impede vender, não atender: os pedidos já pagos seguem com todas as etapas e o reembolso.

**Release 3: pós-venda**
| Tela | Objetivo e passos | Estados principais | Textos-chave |
|---|---|---|---|
| Painel, Reembolsos | menu com contador; ver pedido e motivo; aprovar tudo, parte ou recusar com explicação | em análise, processando, aprovado, falhou, vencido (2 dias úteis, em vermelho) | "Falar no WhatsApp", "Tentar de novo" |
| Loja, pedir reembolso | pelo link do pedido, com motivo, até 7 dias depois de concluído | enviado, em análise, resposta, prazo encerrado (mostra o contato) | nunca dizer que a recusa é definitiva |
| Loja, Entrar | nome, e-mail e código de 6 números (10 minutos) | código errado, vencido, muitos pedidos; resposta igual para e-mail que existe ou não | "Enviar código" |
| Loja, Minha conta | favoritas, sair, apagar conta; convite ao favoritar com "Agora não" | sem favoritas, apagando (confirma) | "Sair", "Apagar minha conta" |

No painel restrito, a release 3 acrescenta "Reembolsos".

### 12.8 Decidido depois deste guia
As regras estão no V3 do contrato. O que muda nas telas:
1. A faixa "vence hoje" do dia 0 vale.
2. `valorEmConferencia` verdadeiro: a faixa e o aviso do 12.4 viram "Recebemos um pagamento com valor diferente do combinado. O suporte está conferindo e a loja continua no ar." e o selo vira "Em conferência" (`neutro`). Só fora de `FECHADA`. Em `FECHADA`, o selo continua "Loja fechada" e o aviso é "Recebemos um pagamento com valor diferente do combinado. O suporte está conferindo. A loja reabre quando ele for confirmado." Em conferência, a caixa "Cobrança automática" não mostra formulário nem "Fale com o suporte".
3. `PAINEL_RESTRITO` tem mensagem neutra; o motivo vem do status, como no 12.5.
4. `podeAutorizar` tem regra única no contrato; a tela só obedece.
5. "Cortesia até" pode ficar vazio, e aí não muda.
6. `ADIANTADA` some sozinha quando a cobrança seguinte abre. Em `VALOR_DIFERENTE`, apoio abaixo do botão: "Para recusar, devolva o valor no Mercado Pago. O aviso some depois da conferência."
7. Não há e-mail quando a loja fecha ou reabre.

**Em aberto:** as listas dos planos (12.4) são texto proposto, para o dono aprovar no teste e rever antes de tirar o "Em breve". Na release 2, falta definir como "Vendi" e "Não vendeu" convivem com as colunas do site.
