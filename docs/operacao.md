# Operação do Horto

Tarefas do dia a dia. No PC, a administração é `http://admin.localhost:5181` e o painel é `http://painel.localhost:5181`. Em produção, troque por `admin.SEUDOMINIO` e `painel.SEUDOMINIO`.

## Criar um horto

1. Na administração, toque em **Novo horto**.
2. Preencha nome, cidade ou bairro (opcional), WhatsApp e e-mail de login.
3. Confira o **Endereço do site**. **Ele não muda depois.**
4. Escolha um dos seis estilos e toque em **Criar horto**.

## Entregar o acesso

A tela seguinte mostra o link da loja, o painel, o login e a senha provisória.

- Toque em **Copiar acesso** e envie ao dono do horto.
- **A senha aparece só agora.** Se perder, gere outra.
- No primeiro acesso, o horto é obrigado a criar a própria senha (10 caracteres ou mais).

## Mudar o visual

Só a administração geral faz isso.

1. Em **Hortos**, toque em **Mudar visual** no cartão do horto.
2. Ajuste o estilo, as cores (combinações prontas ou uma a uma), a letra, os cantos, os textos, a capa e o logo.
3. Ao trocar o estilo, a tela pergunta se usa as cores e a letra dele ou mantém as suas.
4. Confira a prévia em **Celular** e **Computador**. Ela não mostra animações: depois de salvar, abra a loja para ver o movimento.
5. Toque em **Salvar visual**. **Descartar** volta ao que estava salvo. Cores que ficam ilegíveis não são salvas.

**O que o dono do horto vê:** nenhum menu, botão ou opção de estilo, cor, letra, capa ou frase. Em **Conta** aparece "Quer mudar algo na sua loja? Fale com quem cuida do seu site." No cadastro de produto, conforme a loja, aparece uma marcação: "Para que momento?" (PETALA), "Quanto de luz?" (MATA) ou "Qual cor aparece mais?" (CORES). Essas marcações alimentam a seção própria da loja.

## Assinatura de flores

Quem configura é o dono do horto, em **Assinaturas**.

1. Ligue **Oferecer assinatura na loja**.
2. Em cada tamanho oferecido (pequeno, médio, grande), preencha nome, explicação (opcional) e preço por entrega, de R$ 1,00 a R$ 2.000,00.
3. Escolha os descontos de "toda semana" e "a cada 15 dias", de 0 a 30%. "Todo mês" não tem desconto.
4. Confira a prévia do valor por mês e toque em **Salvar assinaturas**.

A conta por mês é: toda semana 4 entregas, a cada 15 dias 2, todo mês 1. Exemplo: R$ 119,00 com 10% toda semana dá R$ 107,10 por entrega e R$ 428,40 por mês.

A loja só mostra a assinatura com ela ligada e ao menos um tamanho. O cliente pede uma por vez, junto ou não de produtos, e a data escolhida é a da primeira entrega. **O sistema não cobra nem agenda as entregas seguintes**: o horto combina pelo WhatsApp.

## Pausar e reativar

Em **Meus hortos**, toque em **Pausar** ou **Reativar** e confirme.

- Pausado: o site mostra "Loja temporariamente indisponível", não aceita pedido e o painel do horto fica suspenso.
- Reativado: tudo volta como estava. O dono do horto precisa entrar de novo.

## Senha esquecida do horto

1. Na administração, abra **Dados e acesso** do horto.
2. Toque em **Gerar nova senha provisória** e confirme.
3. Copie e envie.

A senha antiga para de funcionar e quem estava no painel sai. Isso também libera um login bloqueado por tentativas erradas.

## Senha do administrador

**Não há tela para trocar, nem recuperação de senha.**

- O que existe hoje é a chamada `PUT /api/acesso/senha`, no endereço `admin.`, com `senhaAtual` e `senhaNova`. Precisa estar logado e enviar o token de segurança (CSRF). É tarefa para quem programa.
- A troca encerra as outras sessões do administrador.
- Quem **esqueceu** a senha não tem caminho no sistema. Mudar o `.env` não adianta: ele só vale na criação do administrador.
- **Guarde a senha em um gerenciador de senhas.**

## Domínio próprio de um horto

É opcional. Sem ele, a loja usa o endereço incluso (`nome-do-horto.SEUDOMINIO`).

1. Em **Mudar visual**, na caixa **Domínio próprio**, escreva o domínio e toque em **Salvar domínio**.
2. A tela mostra os registros que o dono do domínio precisa criar (um `A` e um `CNAME` para o `www`).
3. Não pode sobrar outro registro `A` nem `AAAA` no domínio.
4. Toque em **Verificar agora**.

| Estado | O que significa |
|---|---|
| Pendente | ainda não vale; a loja usa o endereço incluso |
| Ativo | é o endereço oficial; o endereço incluso leva para ele |

**Conferência diária:** às 04:00 (horário de São Paulo), o sistema confere os domínios ativos. Se o domínio apontar para outro lugar, ou ficar sem registro, por **3 dias seguidos**, ele volta a **Pendente** e a loja volta ao endereço incluso. Se a consulta ficar sem resposta, o dia não conta. Uma resposta certa zera a contagem. Isso protege o cliente caso o domínio vença e outra pessoa o registre. Para voltar, acerte o DNS e toque em **Verificar agora**.

**Cuidado:** ao trocar de endereço (ativar ou remover um domínio), a sacola e as favoritas do cliente **se perdem**, porque o navegador guarda as duas por endereço. Ao remover, links com o domínio antigo param de abrir.

## O que "Enviado" quer dizer

O cliente tocou em **Enviar no WhatsApp** e o pedido foi criado. Não quer dizer que a mensagem chegou, nem que houve venda. O horto confere a conversa e marca **Vendi** ou **Não vendeu**. **Desfazer** volta atrás. Nome, telefone e endereço de quem comprou estão só na conversa.

## Limites

| O quê | Limite |
|---|---|
| Produtos por horto | 300 |
| Espaço de fotos por horto | 1 GB (ao encher, não aceita foto nova) |
| Arquivo de foto | 5 MB, JPG ou PNG, até 16 megapixels |
| Envio de fotos | 60 por hora por horto |
| Pedido | até 20 produtos diferentes, 20 unidades de cada |
| Pedidos do site | 20 a cada 10 minutos por endereço de rede |
| Login com senha errada | 5 erros bloqueiam por 15 minutos |
| Tentativas de login | 30 a cada 15 minutos por endereço de rede |

As contagens por endereço de rede ficam na memória e zeram quando o sistema reinicia. Quem sabe o e-mail de um horto pode bloquear o login errando 5 vezes. Gerar nova senha resolve.

## Limpeza de fotos

Todo dia às 03:30, o sistema apaga fotos com mais de 24 horas que não estão em uso (por exemplo, de produto excluído ou foto trocada).

## Se a internet cair ao salvar um produto

O produto pode ter sido salvo mesmo aparecendo erro. **Antes de tocar em salvar de novo, atualize a lista.** Senão, ele pode ficar repetido. Se repetir, exclua um.

Os pedidos do site não têm esse risco: repetir o mesmo envio devolve o mesmo pedido.

## Privacidade

**O que o sistema guarda:**

- dados da loja, incluindo o WhatsApp dela;
- e-mail de login e a senha embaralhada (nunca a senha em texto);
- produtos e fotos;
- assinatura de flores de cada horto (tamanhos, preços e descontos);
- pedidos: número, itens, quantidades, valores, assinatura escolhida, data, período, retirada ou entrega, situação.

**O que não guarda:** nome, telefone, endereço do cliente, texto do cartão e endereço de rede (IP).

**No navegador do cliente:** a sacola por 7 dias e as favoritas. Os dados de entrega e o texto da mensagem ficam só na memória da aba: recarregar a página apaga. Ao abrir o WhatsApp, o texto passa para ele e pode ficar no histórico do navegador. A loja não usa cookies de propaganda nem de medição. O painel e a administração usam cookies só para o login.

O conteúdo da conversa fica no WhatsApp, fora do sistema.

## Aviso de pedido novo

O painel aberto pergunta por pedidos novos a cada 20 segundos, em qualquer tela.

- **Sino:** mostra quantos pedidos o horto ainda não viu. "Visto" vale para todos os aparelhos do horto e é diferente de "esperando resposta".
- **Na hora:** mensagem na tela por 10 segundos, som e número no título da aba. O som só toca depois do primeiro clique na página: é regra do navegador. Dá para desligar no sino.
- **Avisar neste computador:** mostra a notificação do sistema quando a aba está escondida. Pede a permissão no toque. Não aparece em celular Android nem sem HTTPS.
- **Aba escondida:** o navegador pode atrasar as consultas; conte com até 1 minuto.
- **Painel fechado não avisa.** O pedido fica guardado e aparece no sino ao abrir.
- **Sem conexão:** depois de três falhas aparece uma faixa, que some sozinha quando volta.
- **Pedido sem mensagem no WhatsApp:** o pedido entra no painel quando o cliente termina a compra. Ele pode não ter enviado a mensagem.
- **Senha de novo a cada 7 dias**, mesmo com o painel aberto. Em computador compartilhado, use "Sair".

## Fluidez

As lojas têm animação, e ela não pode travar.

### Metas

| Momento | Média mínima de quadros por segundo |
|---|---|
| Abertura | 55 |
| Parada na primeira tela | 55 |
| Rolagem | 50 |
| Pôr na sacola | 55 |
| Cena de compra | 50 |
| Arrastar a bola de luz, ida e volta (MATA) | 55, e nenhum quadro acima de 100 ms |
| Rolar até o rodapé e ficar 3 s | 50, e nenhum quadro acima de 100 ms |

Em todos: 95% dos quadros em até 34 ms, nenhum quadro acima de 150 ms e nenhuma tarefa acima de 100 ms. Ao carregar, com 4G lento simulado: maior conteúdo em até 2,5 s, deslocamento de layout até 0,1 e resposta ao toque até 200 ms.

### Como medir

Na pasta `frontend`, rode `npm run build` e depois `npm run ritmo`. Não deixe outro programa pesado rodando. O comando usa lojas de exemplo, sem servidor, e mostra a mediana de 3 rodadas. Detalhes no [README](../README.md#fluidez).

### Resultado

Medido em 30/12/2026, Chrome no PC, tela de 390 x 844, processador 4 vezes mais lento. Quadros por segundo (mediana de 3 rodadas) e maior conteúdo ao carregar em 4G lento:

| Estilo | Abertura | Parada | Rolagem | Rodapé | Sacola | Cena | Carga |
|---|---|---|---|---|---|---|---|
| PETALA | 57,5 | 60 | 55,4 | 57,4 | 58 | 59 | 2,27 s |
| MATA | não tem | 60 | 55,9 | 59,2 | 59,1 | 58,9 | 2,40 s |
| CORES | 58,3 | 60 | 54,8 | 58,9 | 58,6 | 59 | 2,36 s |
| TRACO | 58 | 60 | 56,9 | 57,7 | 57,8 | 58,3 | 2,32 s |
| NOITE | 59,5 | 60 | 54,9 | 58,5 | 59,1 | 58,6 | 2,25 s |
| RODA | 57,1 | 60 | 56,5 | 59,1 | 58,8 | 59,3 | 2,26 s |

Pior quadro: 83 ms. Resposta ao toque: até 128 ms. Bola de luz (MATA): 59,7, com pior quadro de 33 ms.

**A carga tem pouca folga, sobretudo na MATA:** medições anteriores da mesma versão foram de 2,44 a 2,57 s, e com o PC ocupado todos os estilos passam da meta. Na cena de compra, uma rodada da MATA e uma da TRACO tiveram tarefa de 114 e 109 ms (limite 100); nas duas repetições de cada uma, ficou em até 75 ms. Fora da MATA, Abertura, Parada e Sacola são de antes dos ajustes do teste, e Rolagem e Rodapé, de antes das últimas correções. A rolagem mostrava 60 até 30/12/2026 porque o gesto simulado não movia a página; agora a medição falha se ela não rolar.

### Se um celular travar

1. **Modo leve automático:** liga sozinho com economia de dados, aparelho com pouca memória (quando o navegador informa) ou quando os quadros ficam abaixo de 45 por segundo em dois segundos seguidos de animação. Tira as pétalas de fundo e o voo elaborado, encurta a abertura e mantém as funções. Vale até fechar a aba, sem aviso.
2. **Parar animações:** botão no rodapé da loja. Desliga tudo até fechar a aba. Quem já pede menos movimento no aparelho recebe a loja parada e vê **Ligar animações**: vale só naquela aba, e a loja nunca liga sozinha. No Windows, a opção fica em Configurações, Acessibilidade, Efeitos visuais, Efeitos de animação.
3. **Correção no sistema:** se um estilo não alcançar a meta, tire enfeite daquele estilo primeiro. Não baixe a meta para passar.

### Limites conhecidos

A medição é em Chrome no PC, com o processador desacelerado. A placa de vídeo do PC não é limitada. **Celular de verdade, iPhone e placa de vídeo fraca não foram testados.**

## Backup e publicação

Veja [PUBLICAR.md](PUBLICAR.md). Hoje não há servidor no ar.
