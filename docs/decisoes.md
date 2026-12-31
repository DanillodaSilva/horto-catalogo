# Decisões do Horto

O que foi decidido, por quê e o que isso causa.

| Decisão | Motivo | Consequência |
|---|---|---|
| TypeScript 6 e ESLint 9, não as versões mais novas | Compatibilidade: o `typescript-eslint` aceita TypeScript abaixo de 6.1 e o plugin de acessibilidade (`jsx-a11y`) vai até o ESLint 9 | Atualizar só quando os plugins aceitarem |
| Repositório público | Pedido do dono | Nenhum segredo, foto real ou dado pessoal pode entrar; o CI procura segredos no histórico |
| PNG com nome `.jpg` é aceito; GIF e SVG são recusados | O tipo é conferido pelo conteúdo do arquivo, não pelo nome | O nome errado não atrapalha quem envia; só JPG e PNG entram |
| `cidade` é opcional | Nem todo horto quer mostrar | O site precisa funcionar sem ela |
| Coluna `midia.formato` | O logo pode ser PNG com fundo transparente | O sistema sabe se entrega JPEG ou PNG |
| Conflitos de pedido (409) trazem `dados`; existe o erro `MODALIDADE_INDISPONIVEL` | Mostrar todas as mudanças de uma vez, inclusive retirada ou entrega desligada | O cliente confere e toca de novo |
| Domínio com registro `AAAA` é recusado | Um registro sobrando levaria parte das visitas a outro servidor | O dono do domínio precisa apagar o `AAAA` |
| Domínio ativo é conferido todo dia | Um domínio vencido pode ser registrado por outra pessoa | Após 3 dias seguidos com outro destino, volta a pendente |
| Domínio de demonstração é `ateliepetala.test` | Um `.com.br` poderia ser de alguém | Ele fica sempre pendente |
| Demonstração carregada por Java, não por SQL | A senha vem do `.env` e as fotos passam pelo mesmo tratamento das reais | Cria só as lojas que faltam, pelo endereço; não sobe junto com produção |
| CSP permite estilo escrito na página (`style-src 'unsafe-inline'`) | Os componentes de aviso e de janela criam estilos ao rodar | A exceção é só para estilo; script continua bloqueado |
| Caddy geral, com certificado sob demanda (`on_demand`) | Um proxy atende vários projetos e os domínios dos hortos | O Horto responde quais nomes são dele antes de o certificado ser pedido |
| Permissões do banco por tabela | O site só precisa ler e gravar, não mexer na estrutura nem no histórico das migrations | Tabela nova precisa receber a permissão (`infra/banco/permissoes.sh`) |
| Backup externo: todas as cópias dos últimos 100 dias, com bloqueio contra apagar, no lugar de 14 diárias e 3 mensais | Quem invadir a VPS não consegue apagar as cópias | Ocupa mais espaço no armazenamento |
| Filtros do catálogo não vão para o endereço (URL) | Manter simples | Ao recarregar, a busca e a categoria voltam ao início |
| Sem virtualização da lista | O limite é de 300 produtos | Reavaliar se o limite aumentar |
| Borda dos campos com contraste abaixo de 3:1 | É o visual aprovado pelo dono | Pendência de acessibilidade conhecida |
| Verificação da skill Taste fica em FAIL, com 23 itens | As regras contrariam a tela aprovada (por exemplo, exigir que a primeira parte ocupe a tela toda) | O resultado não é tratado como aprovado |
| Site com limite de 960 MB e 37% para o heap, no lugar de 640 MB e 65%; VPS de 4 GB | Medido: com 640 MB, dois envios das fotos mais pesadas derrubavam o site | VPS maior; contar a memória do JPEG progressivo na trava de fotos talvez permita baixar, medindo de novo |
| JPEG com mais de 64 varreduras é recusado | Um arquivo preparado prendia o tratamento de fotos | Fotos comuns usam cerca de 10 |
| Se "Sair" falhar sem rede, o painel continua logado | A sessão segue aberta no servidor; dizer que saiu seria falso | A pessoa precisa tentar de novo, principalmente em aparelho de outra pessoa |

## Lojas vivas (30/12/2026)

| Decisão | Motivo | Consequência |
|---|---|---|
| O pedido leva `clube.vistoCentavos` | Sem ele o servidor não separa "o preço mudou" de "a assinatura mudou" | O front manda o valor mensal que estava na tela |
| `/p/{id}` continua sendo o endereço do produto; `/produto/{id}` é apelido | Os links já enviados e o mapa do site usam `/p/{id}` | Os dois abrem a mesma janela |
| A migration V6 não funciona com o site do MVP | Nada foi publicado: a primeira publicação aplica V1 a V6 juntas | Depois da V6, voltar ao MVP só pelo backup. Daqui em diante, ampliar em uma publicação e remover na seguinte |
| Campo desconhecido no JSON é recusado em toda a API | Impede que nome, telefone ou endereço cheguem ao servidor por engano | Cada corpo é montado campo a campo |
| Contraste mínimo de 4,5 em todos os pares de cor | As mesmas cores servem a título e a texto comum | O editor recusa mais combinações |
| `campoExtra` diz ao painel qual marcação pedir no produto | O horto precisa marcar momento, luz ou cor | Dá para deduzir a seção da loja, que o próprio horto já vê no site público; modelo, letra e cores não são enviados |
| Trocar o estilo não apaga as marcações dos produtos | Permite voltar atrás | Marcações antigas ficam guardadas |
| Recarregar a página depois do pedido perde o texto da mensagem | Ele traz endereço e fica só na memória | A tela avisa antes; o pedido continua no painel |
| Cantos da loja RODA ficam em 26, não 34 | É o máximo aceito no banco | A forma maior fica no desenho do estilo |
| A loja TRACO desenha com `stroke-dashoffset` | O traço é a ideia aprovada do estilo e não existe só com `transform` | Exceção única: uma vez por desenho, nunca em repetição, e só fica se passar no `npm run ritmo` |
| Busca e "Ver mais" a partir de 12 produtos | A simulação tem poucos produtos; um horto pode ter 300 | Lojas pequenas ficam iguais à simulação |
| Na loja NOITE, o letreiro é o nome da loja | O cadastro não tem um texto próprio para ele | A frase aparece em "Sobre" |
| Foto `media` de 800 px, com qualidade 0,72 | A capa abrir rápido no celular sem baixar a de 1200 | Foto antiga sem `media` usa a grande; não há conversão retroativa |
| Foto da primeira tela, letra da loja, Nunito e código do estilo começam a descer antes da loja desenhar | Medido com o processador 4 vezes mais lento: sem a letra pronta, o primeiro desenho custava de 430 a 840 ms; com ela, 89 ms | Mais pedidos logo no começo. Se um falhar, a loja pede de novo |
| A foto escolhida em `primeiraFoto` é a mesma que o estilo mostra, com o mesmo `sizes` | Diferente, o navegador baixa duas | Mudou a primeira tela de um estilo, mude `primeiraFoto`; há teste para os seis |
| O cartão da mensagem mantém as quebras de linha | A pessoa escreve o recado do jeito que quer que chegue | Outros caracteres de controle são tratados antes do envio |
| A página de privacidade diz que o texto passa ao WhatsApp e pode ficar no histórico do navegador | O texto vai dentro do link aberto | O site não grava os dados, mas não promete que nada fica no aparelho |
| Adiar o desenho da grade foi medido e descartado | Não houve ganho | A grade continua desenhada junto |
| Avisos do `gate.mjs` (skill de design) que contrariam a simulação aprovada não foram seguidos | A simulação é a fonte do visual | O resultado dessa verificação não é tratado como aprovação |

## Ajustes do teste (30/12/2026)

| Decisão | Motivo | Consequência |
|---|---|---|
| O desenho dos seis rodapés é ideia do gerador de prompts, feita sem o dono ver antes | Ele autorizou assim | Cada rodapé fica isolado no CSS e no enfeite do próprio estilo, fácil de trocar |
| Até 600 px, o enfeite de TRACO e RODA vai para a direita | À esquerda ficaria atrás do texto, que é alinhado à esquerda no celular | No computador, a flor da RODA continua saindo do canto esquerdo |
| Na seção de luz da loja MATA, o texto escuro é `#020402` e troca na posição 1,6 | Branco e o verde-escuro anterior empatavam em 3,9 de contraste no meio do caminho | Mínimo calculado de 4,52; os quatro fundos não mudaram |
| "Ligar animações" toca o enfeite do rodapé uma vez | Mostra na hora que o botão funcionou | A abertura da loja não se repete |
| "Visto" é do horto, não de cada aparelho | Quem atende é um só: vendo no celular, não precisa ver de novo no computador | Dois atendentes dividem a mesma marca |
| Trocar a senha recomeça os 7 dias da sessão | A senha acabou de ser digitada | Vale também para o administrador |
| O `id` do pedido passa a sair na API do painel | Marcar vários como vistos de uma vez | O número segue a contagem de todo o sistema; na tela e no endereço, continua o `numero` do horto |
| As folhas da loja MATA começam a entrar com a ponta à vista (34%, antes 70%) | Escondidas, só contavam como desenhadas no fim da animação, 1,5 s depois | A entrada fica um pouco mais curta do que na simulação aprovada; o dono pode pedir a antiga |
| A MATA abre com pouca folga | Mediana final de 2,40 s, mas medições anteriores da mesma versão foram até 2,57 s | A meta de 2,5 s não foi baixada; o próximo ganho exige diminuir o JavaScript comum das lojas |
| Consulta de pedidos novos corta em 8 s e repete uma vez | Uma consulta presa atrasava o aviso até 49 s | No pior caso com uma falha, o aviso sai em cerca de 28 s |
| Com dois hortos abertos no mesmo navegador, a aba antiga passa para o horto novo | O cookie é um só para o painel | Se a rede falhar bem na troca, ela pode mostrar o anterior até a consulta responder. Fechar de vez exige o servidor conferir o `id` do pedido |
| Nome de 50 letras chega a 3 linhas entre 600 e 767 px em PETALA e CORES | Caber em 2 pediria outra composição | Nada fica cortado; 1440, 768 e 390 ficam em até 2 |

## Vendas (31/12/2026)

| Decisão | Motivo | Consequência |
|---|---|---|
| Vencimento sempre do dia 1 ao 28; 29, 30 e 31 passam para o dia 1 seguinte | O Mercado Pago só aceita dia fixo de 1 a 28, e assim o dia nunca muda | A primeira cortesia pode ter até 3 dias a mais |
| Horto novo também começa no Básico com 30 dias de cortesia | Mesma regra dos que já existem | O dono pode mudar em cada horto |
| Pagou com a loja fechada: o mês recomeça no dia do pagamento | Não cobrar pelo tempo em que a loja ficou fechada | O dia de vencimento muda |
| Pagamento a mais conta para o mês seguinte | Nenhum dinheiro some nem é devolvido sozinho | O dono vê "Adiantada" e decide se devolve |
| Valor diferente do combinado não fecha a loja | O Mercado Pago não diz quando o preço novo passa a valer | O dono precisa resolver na administração |
| Só fecha depois do aviso do dia 4 e, com cobrança automática, de consultar o Mercado Pago no dia | Não fechar quem pagou nem quem não foi avisado | Com o Mercado Pago fora do ar, o fechamento atrasa |
| Loja fechada fica em `loja.fechada_em`, separada da pausa | Pagar não desfaz a pausa do dono, e o pedido confere tudo na mesma trava | `planos` avisa `endereco` ao fechar e reabrir |
| Status `CANCELADA` = contrato encerrado pelo dono | Pausar a loja não para a cobrança no cartão | "Encerrar" cancela no Mercado Pago, fecha a loja e para os avisos |
| Cancelar no Mercado Pago não fecha a loja na hora | O mês pago vale até o fim | Segue os mesmos avisos e os 5 dias |
| Mudar o preço de um plano não muda quem já assina | O preço combinado é de cada horto | Reajuste é feito horto por horto |
| Vendas e Completo ficam "em breve" em configuração do código, sem variável | Ninguém cobra por função que não existe | Liberar exige PR |
| `MP_MODO=DESLIGADO` é o padrão, também em produção | Ainda não há chaves; o ensaio do CI continua igual | Sem cobrança, aviso ou fechamento; a cortesia se estica até ligar |
| Trava das tarefas por tabela, não `GET_LOCK` | `GET_LOCK` prende uma conexão durante chamadas externas | Tarefa nova precisa de uma linha em migration |
| Aviso por e-mail é único por `chave`, não por pedido e tipo | A mensalidade não tem pedido, e nulo não conta como repetido no MySQL | Cada aviso monta a própria chave |
| Na dúvida, o e-mail não é repetido | Cada aviso sai uma vez só | Uma queda no meio do envio pode perder um aviso |
| `forma` da cobrança é `MERCADO_PAGO` ou `MANUAL`, não `CARTAO` e `PIX` | O pagamento pode sair do cartão ou do saldo, e Pix não entra | A tela não mostra o meio usado |
| O horto informa o e-mail da conta do Mercado Pago | Eles recusam se não corresponder | Usado na hora, sem gravar |
| Assinatura de flores continua pelo WhatsApp (RN35) | A documentação não confirma cobrança recorrente em nome do vendedor | Sem tabela, rota ou tela de cobrança |
| Vendas no site atrás de interface, com Orders ou Payments | Orders com a conta do vendedor não está escrito na documentação | A escolha é feita depois do teste |
| Thymeleaf puro, só para e-mail | O starter ligaria páginas do Spring MVC sem necessidade | Modelos em `resources/email/` |
| Faixa "vence hoje" no dia 0, sem e-mail quando a loja fecha ou reabre | O aviso do dia 4 já diz que fecha no dia seguinte | O horto vê a reabertura no painel |
| Para recusar um pagamento de valor diferente, o dono devolve no Mercado Pago | Evita uma segunda forma de devolver dinheiro na release 1 | O alerta some na conferência seguinte |
| PR pequeno roda segredos, backend e frontend | Economiza tempo do CI | e2e, imagem e ensaio só no PR para a `main` |
