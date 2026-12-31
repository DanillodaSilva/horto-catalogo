# Operação do Horto

Tarefas do dia a dia. No PC, a administração é `http://admin.localhost:5181` e o painel é `http://painel.localhost:5181`. Em produção, troque por `admin.SEUDOMINIO` e `painel.SEUDOMINIO`.

## Criar um horto

1. Na administração, toque em **Novo horto**.
2. Preencha nome, cidade ou bairro (opcional), WhatsApp e e-mail de login.
3. Confira o **Endereço do site**. **Ele não muda depois.**
4. Escolha as cores e toque em **Criar horto**.

## Entregar o acesso

A tela seguinte mostra o link da loja, o painel, o login e a senha provisória.

- Toque em **Copiar acesso** e envie ao dono do horto.
- **A senha aparece só agora.** Se perder, gere outra.
- No primeiro acesso, o horto é obrigado a criar a própria senha (10 caracteres ou mais).

## Mudar o visual

Em **Meus hortos**, toque em **Mudar visual**. Ajuste, veja a prévia e toque em **Salvar visual**. **Descartar** volta ao que estava salvo. Cores que ficam ilegíveis não são salvas.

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

**Cuidado:** ao trocar de endereço (ativar ou remover um domínio), a lista que o cliente estava montando **se perde**, porque o navegador guarda a lista por endereço. Ao remover, links com o domínio antigo param de abrir.

## O que "Enviado" quer dizer

O cliente tocou em **Pedir pelo WhatsApp**. Não quer dizer que a mensagem foi enviada, nem que houve venda. O horto confere a conversa e marca **Marcar vendido** ou **Não vendeu**.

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
- pedidos: número, itens, quantidades, valores, data, retirada ou entrega, situação.

**O que não guarda:** nome, telefone, endereço do cliente, texto do cartão e endereço de rede (IP).

**No navegador do cliente:** a lista por 7 dias e o texto do último pedido até fechar a aba. A loja não usa cookies de propaganda nem de medição. O painel e a administração usam cookies só para o login.

O conteúdo da conversa fica no WhatsApp, fora do sistema.

## Backup e publicação

Veja [PUBLICAR.md](PUBLICAR.md). Hoje não há servidor no ar.
