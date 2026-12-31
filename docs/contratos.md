# Contratos do Horto

Fonte: Etapas 2 a 7, 9.1 a 9.3 e 11 do prompt, `docs/design.md` e as configurações já criadas pela Infra. Decisões do prompt não são repetidas, só completadas. **(add)** marca o que não estava no prompt.

## 0. Convenções

- JSON em `camelCase`. Campo sem valor vai como `null`, nunca some. Lista vazia é `[]`.
- Dinheiro: inteiro em centavos (`...Centavos`). Instante: ISO 8601 UTC (`2027-01-12T13:05:00Z`). Data: `yyyy-MM-dd`. Hora: `HH:mm`.
- Texto opcional: aparar as pontas; vazio vira `null`. Caractere de controle é recusado (quebra de linha só em `descricao` e `sobre`).
- DTO de entrada usa `Long`, `Integer` e `Boolean` com `@NotNull`, nunca primitivo (ver 7, item 3).
- `/api/**` responde `Cache-Control: no-store` e `application/json`. Não existe CORS.
- `PUT` troca o recurso inteiro e devolve o estado novo, com a `versao` nova.
- O nome "Horto" só existe em `app.nome` e `marca.ts`. Cookie, `meta` e chave de armazenamento usam nomes neutros (`SESSAO`, `app:contexto`, `lista:v1`).
- **Repositório público**: segredo nunca tem valor padrão em YAML, script, teste, workflow ou documento. Variável de segredo vazia faz a partida falhar dizendo só o **nome** dela. E-mails de exemplo em `.test` ou `exemplo.com`.

## 1. Resolução de endereço

```java
package br.com.horto.endereco;

public sealed interface ContextoEndereco {
  record Admin() implements ContextoEndereco {}
  record Painel() implements ContextoEndereco {}
  record Loja(long lojaId, String slug, boolean pausada) implements ContextoEndereco {}
  record Neutro() implements ContextoEndereco {}
  record Desconhecido() implements ContextoEndereco {}
}
public final class ContextoAtual {               // lê o atributo da requisição
  public static ContextoEndereco de(HttpServletRequest r);
  public static ContextoEndereco.Loja exigirLoja(HttpServletRequest r); // senão, 404
}
```

### 1.1 Normalização do Host
1. Ler o cabeçalho `Host`. Se faltar (MockMvc), usar `request.getServerName()`. **Ignorar `X-Forwarded-Host`.**
2. Minúsculas com `Locale.ROOT`; tirar a porta e **um** ponto final.
3. Recusar (vira `Desconhecido`): vazio, mais de 253 caracteres, IPv6 com colchetes, IP, ou algo fora de `[a-z0-9.-]`.
4. Resolver nesta ordem:

| Host | Resultado |
|---|---|
| `DOMINIO_BASE`, `www.DOMINIO_BASE` | `Neutro`, sem redirecionar |
| `admin.DOMINIO_BASE` / `painel.DOMINIO_BASE` | `Admin` / `Painel` |
| `{slug}.DOMINIO_BASE`, um rótulo só e existente | `Loja` |
| domínio próprio `ATIVO` ou `www.` dele | `Loja` |
| resto, inclusive domínio `PENDENTE`, reservado e `www.{slug}.` | `Desconhecido` |

### 1.2 Ordem dos filtros

| Ordem | Filtro | Faz |
|---|---|---|
| Tomcat | `RemoteIpValve` (só `prod`) | IP e protocolo vindos do proxy |
| `Integer.MIN_VALUE + 10` | `FiltroEndereco` (`endereco`) | cabeçalhos de segurança, contexto, 308, 404 de grupo errado, 503 de loja pausada |
| `MIN_VALUE + 20` | `FiltroCorpo` (`comum`) | 32 KB; só `POST` com `multipart/form-data` nas duas rotas de foto passa disso. Conta os bytes lidos quando não há `Content-Length`. O `FormContentFilter` do Spring fica desligado: ele lê o corpo antes do login |
| `MIN_VALUE + 50` | `SessionRepositoryFilter` | Spring Session (ordem conferida no código) |
| `-100` | Spring Security | cadeias abaixo |
| dentro da cadeia 1, antes da autorização | `FiltroSessaoLoja` (`seguranca`) | loja suspensa e troca obrigatória |

Cadeias:
0. `EndpointRequest.toAnyEndpoint()`: porta 9090, `permitAll`, sem sessão nem CSRF. Não supor contexto preenchido aqui.
1. Contexto `Admin` ou `Painel`, em `/api/**` (menos `/api/versao`) e `/midia/**`: sessão, CSRF, `RequestCache` nulo, sem `formLogin` nem `httpBasic`.
2. Todo o resto: `STATELESS`, CSRF desligado. Libera `/api/publico/**`, `/api/versao`, `/midia/**`, página e assets; nega o resto de `/api/**` com 404. **É ela que garante a loja sem cookie.**

A checagem de grupo existe duas vezes (filtro e cadeia) e usa `getServletPath()`, já normalizado pelo Tomcat.

### 1.3 Grupos por contexto

| Contexto | Rotas que respondem |
|---|---|
| Admin | `/api/acesso`, `/api/admin`, `/midia` |
| Painel | `/api/acesso`, `/api/painel`, `/midia` |
| Loja | `/api/publico`, `/midia` |
| Neutro, Desconhecido | nenhuma API |
| todos | `/api/versao`, `/assets/**`, página |

Fora disso: 404 `NAO_ENCONTRADO`, antes de ler a sessão.

### 1.4 Redirecionamento 308
- Quando: `{slug}.DOMINIO_BASE` de loja com domínio `ATIVO`, e `www.{dominio}`.
- Só para `GET` e `HEAD` fora de `/api/`, `/midia/` e `/assets/`. API e fotos continuam respondendo no endereço antigo: uma página aberta durante a troca quebraria com redirecionamento entre origens.
- Destino: endereço oficial + caminho + consulta. O host vem do banco, nunca da requisição.
- **`Cache-Control: no-store` junto do 308.** Sem isso o navegador guarda o redirecionamento e "Remover domínio" não funciona para quem já visitou.
- Loja pausada: redireciona primeiro; o destino responde 503.

### 1.5 `X-Dev-Host`
- Lido por um bean `@Profile("dev")`. Valor `admin`, `painel` ou slug; equivale a `{valor}.DOMINIO_BASE`. Em qualquer outro perfil é ignorado. `prod` com `dev` ou `demo` não inicia.
- `<img>` não manda cabeçalho, então as fotos quebrariam no celular. A página `/_dev/{alvo}` grava o cookie `dev_host` (sem `HttpOnly`, só em dev) e o **proxy do Vite** copia esse cookie para `X-Dev-Host` em `/api` e `/midia`. O backend só conhece o cabeçalho.

### 1.6 Cache Caffeine
- `host normalizado → ContextoEndereco` e endereço oficial. TTL de 30 s, máximo 10.000, inclusive "desconhecido".
- `endereco` publica `LojaMudou(lojaId)`; um ouvinte `AFTER_COMMIT` faz `invalidateAll()`. Dispara ao criar loja, mudar status e definir, ativar, rebaixar ou remover domínio.
- O cache decide só a tela. **Pedido e painel conferem o status no banco.** Vale para 1 réplica; com 2, o atraso máximo é o TTL.

### 1.7 Endereços e DNS
- Propriedades **(add)**: `app.url.esquema` e `app.url.porta`. Dev: `http` e `5181`. Prod: `https` e vazia.
- Rota interna: `@Endpoint(id = "enderecopermitido")`, com `management.endpoints.web.base-path=/interno` e `path-mapping.enderecopermitido=endereco-permitido`, dá `/interno/endereco-permitido?domain=`. Responde 200 para `DOMINIO_BASE`, `www.`, `admin.`, `painel.`, slug existente (pausado também), domínio cadastrado e `www.` dele. Senão, 404. Corpo vazio.
- `interface ConsultaDns { RespostaDns consultar(String dominio); }`, com JNDI, dentro de um limite total de 3 s. Os testes trocam o bean.
- `ATIVO` exige que o conjunto de registros `A` seja exatamente `{IP_PUBLICO}` e que não haja `AAAA` **(add)**: um registro sobrando levaria parte das visitas a outro servidor.
- Verificar de novo um domínio já `ATIVO` nunca o rebaixa; só informa.
- Conferência diária dos domínios `ATIVO` (04:00 em SP). Na 3ª seguida em que o DNS **responde** com outro destino ou sem registro, o domínio volta a `PENDENTE`, com `verificadoEm` nulo, e o endereço incluso volta a ser o oficial. Resposta certa zera a contagem; falta de resposta não conta nem zera. Sem isso, quem registrasse um domínio vencido receberia os clientes do horto.

## 2. API

Tipos na seção 6.

### 2.1 Erro
```json
{ "codigo": "VALIDACAO", "mensagem": "Confira os campos marcados.",
  "campos": { "nome": "Escreva o nome do produto." } }
```
`campos` é sempre objeto, `{}` quando vazio. Caminho com ponto e índice: `cores.texto`, `itens[0].quantidade`. O campo extra `dados` **(add)** existe só nos quatro conflitos de pedido.

| `codigo` | HTTP | `mensagem` |
|---|---|---|
| `VALIDACAO` | 400 | Confira os campos marcados. |
| `REQUISICAO_INVALIDA` | 400 | Não deu para entender o pedido. |
| `CREDENCIAIS_INVALIDAS` | 401 | E-mail ou senha incorretos. |
| `NAO_AUTENTICADO` | 401 | Sua sessão terminou. Entre de novo. |
| `LOJA_SUSPENSA` | 403 | O acesso desta loja está suspenso. Fale com o suporte. |
| `TROCAR_SENHA` | 403 | Troque a senha provisória para continuar. |
| `CSRF_INVALIDO` | 403 | Não deu para confirmar o envio. Tente de novo. |
| `NAO_ENCONTRADO` | 404 | Não encontramos o que você procura. |
| `METODO_NAO_PERMITIDO` | 405 | Esta ação não existe neste endereço. |
| `VERSAO_DESATUALIZADA` | 409 | Os dados mudaram. Atualize a página. |
| `LIMITE_PRODUTOS` | 409 | Você chegou ao limite de 300 produtos. Exclua um para cadastrar outro. |
| `LIMITE_ESPACO` | 409 | O espaço para fotos desta loja acabou. Fale com o suporte. |
| `ITEM_EM_FALTA` | 409 | Um produto da lista não está disponível. |
| `PRECO_MUDOU` | 409 | O preço mudou. Confira o novo total. |
| `DATA_INVALIDA` | 409 | Esta data não está mais disponível. Escolha outra. |
| `MODALIDADE_INDISPONIVEL` **(add)** | 409 | A loja mudou as opções de entrega. Confira a sua escolha. |
| `CORPO_GRANDE` | 413 | Os dados enviados são grandes demais. |
| `FOTO_GRANDE` | 413 | Essa foto é grande demais. Tente outra. |
| `FOTO_TIPO` | 415 | Use uma foto JPG ou PNG. |
| `FOTO_INVALIDA` | 422 | Não deu para abrir essa foto. Tente outra. |
| `LOGIN_BLOQUEADO` | 429 | Muitas tentativas. Espere 15 minutos e tente de novo. |
| `LIMITE_PEDIDOS` | 429 | Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo. |
| `LIMITE_FOTOS` | 429 | Muitas fotos em pouco tempo. Espere um pouco e tente de novo. |
| `LOJA_INDISPONIVEL` | 503 | Loja temporariamente indisponível por questões internas. Tente de novo mais tarde. |
| `SERVIDOR_OCUPADO` | 503 | O sistema está ocupado. Tente de novo em instantes. |
| `ERRO_INTERNO` | 500 | Algo deu errado. Tente de novo. |

- 429 e 503 levam `Retry-After`. Os textos por campo são os de `docs/design.md`.
- Endereço, e-mail e domínio repetidos são 400 `VALIDACAO` com o campo marcado, inclusive quando quem pega é o índice único.
- `FOTO_GRANDE`: mais de 5 MB, de 16 megapixels ou de 64 milhões de bytes depois de aberta (pontos × canais × bytes por canal, lidos no cabeçalho), ou linha de mais de 1 MB. PNG com transparência: 16 megapixels em 8 bits, 8 em 16 bits. Formatos raros (cinza de 16 bits, cinza com transparência, JPEG de 4 canais) contam 4 bytes a mais por ponto, porque o Java faz outra cópia para reduzir.
- JPEG com mais de 64 varreduras é `FOTO_INVALIDA`, antes de abrir: cada uma repassa a foto inteira. Um progressivo comum tem perto de 10.
- Foto que ocupa mais de 32 milhões de bytes é aberta uma por vez.

### 2.2 Acesso (`painel.` e `admin.`)

| Rota | Entrada | Saída |
|---|---|---|
| `GET /api/acesso/eu` | — | 200 `Eu`; 401; 403 `LOJA_SUSPENSA` |
| `POST /api/acesso/entrar` | `{email, senha}` | 200 `Eu` |
| `POST /api/acesso/sair` | — | 204, mesmo sem sessão |
| `PUT /api/acesso/senha` | `{senhaAtual, senhaNova}` | 200 `Eu` |

**CSRF**
- Cookie `XSRF-TOKEN` (legível), cabeçalho `X-XSRF-TOKEN` em `POST`, `PUT` e `DELETE`, inclusive no login. O token só vale no cabeçalho; no corpo ou no endereço ele é ignorado.
- Painel e admin chamam `GET /eu` ao abrir: o cookie vem até na resposta 401.
- `entrar` e `sair` devolvem um cookie novo. O cliente lê o cookie a cada envio, sem guardar em variável.
- `CSRF_INVALIDO`: refazer `GET /eu` e repetir **uma** vez.

**Login**
- Conferir nesta ordem: limite de 30 por IP em 15 min, bloqueio, senha, papel do endereço, status da loja.
- 5 erros bloqueiam por 15 minutos com `LOGIN_BLOQUEADO`, **igual para e-mail que não existe**: nesse caso o contador fica no Caffeine, por hash do e-mail. Durante o bloqueio, a senha certa recebe a mesma resposta. O limite por IP também usa `LOGIN_BLOQUEADO`.
- E-mail inexistente e senha de mais de 72 bytes comparam com um hash fixo, para o tempo ficar parecido.
- E-mail com caractere fora do ASCII visível é tratado como inexistente, sem consultar o banco: a comparação do MySQL ignora acentos e caracteres invisíveis, e acharia a conta de um e-mail parecido.
- Conta no endereço errado: 401 comum, contando como erro.
- `LOJA_SUSPENSA` só com a senha certa; não cria sessão.

**Troca de senha**
- Vale para horto **e administrador**, que não tem tela no MVP. `senhaAtual` é **sempre** exigida, também no primeiro acesso (é a provisória).
- Atual errada: 400 em `campos.senhaAtual`, e soma no mesmo contador de tentativas.
- Nova: 10 a 72 **bytes** UTF-8, diferente da atual.
- Troca o id da sessão atual e encerra as outras.
- Com `trocarSenha: true`, só `/api/acesso/**` responde; o resto dá 403 `TROCAR_SENHA`.

**Sessão**
- Nome do principal: `u{usuario.id}`, nunca o e-mail (ver 7, item 5).
- Pausar: `FiltroSessaoLoja` lê o status no banco a cada chamada do painel, invalida a sessão e responde 403 `LOJA_SUSPENSA`; assim a tela mostra a mensagem certa. **Reativar apaga todas as sessões da loja**, então nenhuma antiga volta. Gerar senha também apaga.

### 2.3 Público

**`GET /api/publico/loja`** → 200 `LojaPublica`. Produtos não excluídos, `criado_em` e `id` decrescentes, inclusive os em falta. Loja pausada: 503 `LOJA_INDISPONIVEL`, sem nome nem visual.
```json
{ "nome": "Flor de Exemplo", "cidade": "Centro", "whatsapp": "5500900000001",
  "endereco": "https://flordeexemplo.exemplo.com",
  "visual": { "modelo": "CAPA", "cores": { "fundo": "#faf5e6", "papel": "#fffdf6",
      "faixa": "#e1ebd3", "botao": "#c3d8ae", "preco": "#4d693b", "texto": "#463729",
      "contorno": "#b58e62" }, "letra": "GILDA", "cantos": 14,
      "capaId": "q8Zr0mT5yKc1bVn3xWd7Ag", "logoId": null,
      "frase": "Flores para alegrar o dia", "apoio": null, "sobre": null },
  "fazRetirada": true, "fazEntrega": true,
  "datas": { "primeiras": ["2027-01-12","2027-01-13","2027-01-14","2027-01-15","2027-01-16"],
      "primeira": "2027-01-12", "ultima": "2027-03-12",
      "diasSemana": ["SEG","TER","QUA","QUI","SEX","SAB"] },
  "produtos": [ { "id": 31, "nome": "Vaso de barro", "categoria": "VASOS",
      "precoCentavos": 3990, "descricao": null, "tamanho": null, "cuidados": null,
      "fotoId": null, "emFalta": false } ] }
```

**Datas**
```
base = hoje(SP) + antecedencia; se hora(SP) >= horaLimite: base += 1
enquanto dia(base) não está em diasSemana: base += 1        -> primeira
ultima = hoje(SP) + 60
primeiras = até 5 dias de trabalho a partir de "primeira", sem passar de "ultima"
"Outra data" vale se primeira <= d <= ultima e dia(d) está em diasSemana
```
`primeiras` pode ter só 4 datas: antecedência 30 com um único dia de trabalho.

**`POST /api/publico/pedidos`**
```json
{ "chave": "8f0e0c52-6a0f-4c7e-9a35-0d5f3a4b1c22",
  "itens": [ { "produtoId": 12, "quantidade": 2 }, { "produtoId": 31, "quantidade": 1 } ],
  "dataDesejada": "2027-01-12", "modalidade": "ENTREGA", "totalVistoCentavos": 47790 }
```
Resposta `PedidoCriado`, 201 na primeira vez e 200 na repetição da `chave`:
```json
{ "numero": 12, "itens": [
    { "nome": "Peônias com eucalipto", "precoCentavos": 21900, "quantidade": 2, "subtotalCentavos": 43800 },
    { "nome": "Vaso de barro", "precoCentavos": 3990, "quantidade": 1, "subtotalCentavos": 3990 } ],
  "totalCentavos": 47790, "dataDesejada": "2027-01-12", "modalidade": "ENTREGA" }
```
- 400 `VALIDACAO`: 0 ou mais de 20 itens, produto repetido, quantidade fora de 1 a 20, `chave` que não é UUID.
- Conflitos, por prioridade: `ITEM_EM_FALTA`, `MODALIDADE_INDISPONIVEL`, `PRECO_MUDOU`, `DATA_INVALIDA`. Vem **um** código, mas `dados` traz **tudo** atualizado, para a tela mostrar todas as mudanças de uma vez:
```json
{ "codigo": "PRECO_MUDOU", "mensagem": "O preço mudou. Confira o novo total.", "campos": {},
  "dados": {
    "itens": [ { "produtoId": 12, "situacao": "OK", "precoCentavos": 9500 },
               { "produtoId": 31, "situacao": "EM_FALTA", "precoCentavos": null } ],
    "totalCentavos": 19000, "fazRetirada": true, "fazEntrega": true,
    "datas": { "primeiras": ["2027-01-13"], "primeira": "2027-01-13",
               "ultima": "2027-03-12", "diasSemana": ["QUA"] } } }
```
  `totalCentavos` soma só os itens `OK`. Excluído, de outra loja e inexistente dão o mesmo `INDISPONIVEL`, sem distinguir. O navegador usa o nome e o preço antigo que já tem.
- Texto do cartão não existe no contrato. O front nunca o coloca nesse corpo.
- A `chave` nasce com a lista e muda quando itens, data ou modalidade mudam e depois de cada 409. Em falha de rede, repete a mesma.

### 2.4 Painel (a loja sai da sessão)

| Rota | Entrada | Saída |
|---|---|---|
| `GET /produtos` | — | 200 `{produtos: ProdutoPainel[], limite: 300}` |
| `POST /produtos` | `ProdutoEntrada` | 201 `ProdutoPainel` |
| `PUT /produtos/{id}` | `ProdutoEntrada` + `versao` | 200 `ProdutoPainel` |
| `PUT /produtos/{id}/venda` | `{aVenda}` | 200 `ProdutoPainel` |
| `DELETE /produtos/{id}` | — | 204; repetido, 404 |
| `POST /midia` | multipart `arquivo` | 201 `{id}` |
| `GET /pedidos?periodo=&status=&antesDe=` | — | 200 `PedidosPainel` |
| `PUT /pedidos/{numero}/status` | `{status}` | 200 `PedidoPainel` |
| `GET /atendimento` | — | 200 `Atendimento` |
| `PUT /atendimento` | `AtendimentoEntrada` | 200 `Atendimento` |
| `GET /link` | — | 200 `LinkPainel` |

- Não há `GET /produtos/{id}`: a edição lê da lista em cache.
- `/venda` não confere `versao` (o último toque vale), mas aumenta. Excluir põe `midia_id = NULL`, e a foto sai na limpeza diária.
- `periodo`: `7D`, `30D` (padrão) ou `TUDO`. `7D` = desde 00:00 em SP de hoje − 6 dias, por `criado_em`; `30D`, hoje − 29.
- `resumo` cobre **todo** o período e ignora `status` e página: `recebidos` = todos; `vendidos` = `VENDIDO`; `valorVendidoCentavos` = soma dos `VENDIDO`.
- 30 por página, `numero` decrescente. Próxima página com `antesDe={menor numero recebido}`, que não repete item quando chega pedido novo. `existePedido` separa "nenhum pedido ainda" de "nenhum no período".
- Status aceita os três valores; repetir o atual responde 200.
- `Atendimento.primeiraData` é a do valor **salvo**.
- `/link` traz endereço oficial, nome, cidade, frase, visual e até 3 fotos dos produtos mais novos com foto, incluindo os em falta.

### 2.5 Admin

| Rota | Entrada | Saída |
|---|---|---|
| `GET /hortos` | — | 200 `HortosAdmin`, por nome |
| `POST /hortos` | `HortoNovo` | 201 `{horto: HortoDetalhe, senhaProvisoria}` |
| `GET /hortos/{id}` | — | 200 `HortoDetalhe` |
| `PUT /hortos/{id}` | `HortoDados` + `versao` | 200 `HortoDetalhe` |
| `PUT /hortos/{id}/visual` | `VisualEntrada` + `versao` | 200 `VisualAdmin` |
| `POST /hortos/{id}/midia` | multipart `arquivo`, `tipo` = `CAPA` ou `LOGO` | 201 `{id}` |
| `PUT /hortos/{id}/dominio` | `{dominio}` | 200 `DominioResposta`, sempre `PENDENTE` |
| `POST /hortos/{id}/dominio/verificar` | — | 200 `DominioResposta` com `verificacao`; sem domínio, 404 |
| `DELETE /hortos/{id}/dominio` | — | 200 `DominioResposta` |
| `POST /hortos/{id}/senha` | — | 200 `{senhaProvisoria}` |
| `PUT /hortos/{id}/status` | `{status}` | 200 `HortoResumo` |

- **Visual e domínio salvam separadamente.** Domínio não muda `visual.versao`, e a resposta traz só domínio e endereço, para a tela não apagar o rascunho do visual.
- `loja.versao` (dados e atendimento) e `loja_visual.versao` são independentes. Mudar status não altera nenhuma.
- `HortoNovo` recebe as 7 `cores`; o nome da combinação fica só no front. Os demais valores iniciais: `docs/design.md` 6.3.
- Criar horto é uma transação única: loja, visual e usuário.
- WhatsApp: o servidor tira o que não é dígito, põe `55` se vierem 10 ou 11 dígitos e confere `^55\d{10,11}$`. `cidade` pode ser nula.
- `produtosPrevia`: até 12 mais novos. Vazio: o front usa os 6 de exemplo.
- Senha provisória: `SecureRandom`, só nesses dois retornos. No front fica em memória, **nunca** no `state` da rota, que o navegador grava no histórico.
- Contraste (WCAG, limiar 0,04045, sem arredondar): cor do texto do botão = `texto` ou `papel`, a de maior contraste (empate: `texto`). Abaixo de 3, 400 em `cores.texto`, `cores.botao` ou `cores.preco`.

### 2.6 Fotos
`GET /midia/{id}/{tamanho}`:

| `tamanho` | Tipos | Maior lado |
|---|---|---|
| `pequena` | PRODUTO, CAPA | 480, JPEG |
| `grande` | PRODUTO, CAPA | 1.200, JPEG |
| `logo` | LOGO | 240, JPEG ou PNG |

- Nunca ampliar. Combinação inválida, id de outra loja ou arquivo ausente: 404.
- Loja: `public, max-age=31536000, immutable`. Painel e admin: `private` no lugar de `public`; sem sessão, 401. Loja pausada: 503 com `no-store`.
- Arquivo: `{MIDIA_PASTA}/{lojaId}/{id}-{tamanho}.{jpg|png}`. Gravar em temporário e mover antes de confirmar a transação; se ela falhar, apagar.
- Tipo decidido pelos bytes, não pela extensão. Medidas lidas do cabeçalho antes de abrir. `Semaphore(2)`, espera de até 10 s, depois `SERVIDOR_OCUPADO`.

## 3. Pacotes Java

Dependências, sempre para a esquerda, sem ciclo:
```
comum <- endereco <- seguranca <- midia <- admin        (A)
comum, endereco, midia <- produtos <- pedidos           (B)
```
`admin`, `midia` e `endereco` nunca importam `produtos` nem `pedidos`: usam portas em `comum.portas`. Um pacote só acessa as **próprias** tabelas: `endereco` tem `loja`, `loja_visual`, `loja_dominio`; `seguranca`, `usuario`; `midia`, `midia`. Repositórios e entidades são `package-private`.

### 3.1 `comum`
```java
// comum.erro
public class ErroApi extends RuntimeException {
  public ErroApi(CodigoErro codigo);
  public ErroApi(CodigoErro codigo, Map<String,String> campos);
  public ErroApi(CodigoErro codigo, Object dados);
  public static ErroApi campo(String campo, String mensagem);
}
public enum CodigoErro { /* 2.1: status e mensagem */ }
public class EscritorDeErro { void escrever(HttpServletResponse r, CodigoErro c); } // filtros
// comum.tempo
public class Relogio { Instant agora(); LocalDate hoje(); LocalTime hora(); ZoneId fuso(); } // SP, sobre Clock
// comum.limite: janela fixa em memória; IPv6 agrupado por /64
public class LimiteUso { void exigir(String regra, String chave, int max, Duration janela, CodigoErro erro); }
// comum.web
public final class IpCliente { static String de(HttpServletRequest r); } // nunca gravar nem logar
public final class Versoes { static void conferir(int enviada, int atual); }
// comum.sessao
public record UsuarioSessao(long usuarioId, Long lojaId, Papel papel, boolean trocarSenha)
    implements AuthenticatedPrincipal, Serializable { /* serialVersionUID = 1; getName() = "u" + usuarioId */ }
// comum.site
public interface DadosDoSite { MetaSite da(HttpServletRequest r); }   // implementa: endereco
public record MetaSite(String contexto, int status, String titulo, String descricao, String url,
    String imagemUrl, String corTema, String icone, boolean noindex) {}
```

### 3.2 `comum.portas`: o que A declara para não depender de B
```java
public enum Categoria { BUQUES, ARRANJOS, PLANTAS, VASOS }
public record ProdutoPublico(long id, String nome, Categoria categoria, long precoCentavos,
    String descricao, String tamanho, String cuidados, String fotoId, boolean emFalta) {}

public interface ProdutosDaLoja {                         // implementa: produtos
  List<ProdutoPublico> catalogo(long lojaId, int max);    // prévia, sitemap
  List<String> primeirasFotos(long lojaId, int max);      // Meu link
  Map<Long, Long> contar(Collection<Long> lojaIds);
}
public interface PedidosDaLoja { Map<Long, Long> contar(Collection<Long> lojaIds); } // pedidos
public interface UsoDeMidia { Set<String> emUso(Collection<String> midiaIds); }      // produtos e admin
```
- A injeta `ObjectProvider<ProdutosDaLoja>` e `ObjectProvider<PedidosDaLoja>`, com lista vazia ou zero se faltar. Loja ausente no mapa vale 0.
- `midia` injeta `List<UsoDeMidia>` e **não limpa nada se a lista estiver vazia**. A de `loja_visual` fica em `admin`.

### 3.3 Serviços públicos de A
```java
// endereco
public interface Lojas {
  LojaDados exigir(long lojaId);                      // 404
  List<LojaDados> todas();
  VisualDados visual(long lojaId);
  Map<Long, VisualDados> visuais(Collection<Long> lojaIds);
  LojaDados criar(NovaLoja nova);
  LojaDados alterarDados(long lojaId, DadosLoja d, int versao);
  LojaDados alterarAtendimento(long lojaId, DadosAtendimento a, int versao);
  VisualDados alterarVisual(long lojaId, DadosVisual v, int versao);
  void alterarStatus(long lojaId, StatusLoja s);
  LojaTravada travarParaPedido(long lojaId);          // FOR UPDATE; Propagation.MANDATORY
  void avancarNumero(long lojaId);                    // MANDATORY
}
public record LojaTravada(LojaDados loja, int proximoPedido) {}
public interface Enderecos { String oficial(long lojaId); String incluso(String slug); }  // com esquema e porta
public interface Dominios {
  DominioDados atual(long lojaId);                    // null se não houver
  DominioDados definir(long lojaId, String digitado);
  ResultadoDns verificar(long lojaId);
  void remover(long lojaId);
}
// seguranca
public interface Acessos {
  String criarParaLoja(long lojaId, String email);    // devolve a senha provisória
  String gerarNovaSenha(long lojaId);                 // encerra sessões
  void alterarEmail(long lojaId, String email);
  Map<Long, String> emails(Collection<Long> lojaIds);
  void encerrarSessoes(long lojaId);
}
// midia
public interface Midias {
  String receber(long lojaId, TipoMidia tipo, MultipartFile arquivo);
  void exigir(long lojaId, String midiaId, TipoMidia tipo);  // senão, 400 no campo
}
```

### 3.4 B
```java
// produtos
public interface Produtos { List<ProdutoDoPedido> paraPedido(long lojaId, Collection<Long> ids); }
public record ProdutoDoPedido(long id, String nome, long precoCentavos, boolean emFalta) {} // sem excluídos
// pedidos: função pura
public final class CalculadoraDeDatas {
  static DatasPedido calcular(LocalDate hoje, LocalTime hora, int antecedencia, LocalTime limite, Set<DiaSemana> dias);
}
```

| Controller | Pacote |
|---|---|
| `/api/versao`, página, `robots.txt`, `sitemap.xml` | `comum` |
| `/api/painel/link`, rota interna | `endereco` |
| `/api/acesso/**` | `seguranca` |
| `/midia/**`, `POST /api/painel/midia` | `midia` |
| `/api/admin/**` | `admin` |
| `/api/painel/produtos/**` | `produtos` |
| `/api/publico/loja`, `/api/publico/pedidos`, `/api/painel/pedidos`, `/api/painel/atendimento` | `pedidos` |

**Demonstração (add)**: `db/demo/hortos.json` e `db/demo/fotos/` (Banco); `br.com.horto.demo.CargaDemo`, `@Profile("demo")` (Backend B), que passa pelos serviços e só roda sem lojas. SQL não serve: a senha vem de `DEMO_SENHA` e as fotos passam pelo tratamento.

## 4. Banco

### 4.1 Ordem
Não há ciclo: `midia` depende só de `loja`, e `loja_visual` e `produto` dependem de `midia`.

| Versão | Tabelas |
|---|---|
| V1 | `loja`, `midia`, `loja_visual`, `usuario`, `SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES` |
| V2 | `loja_dominio` |
| V3 | `produto` |
| V4 | `pedido`, `pedido_item` |
| V5 | coluna `loja_dominio.conferencias_erradas` |

### 4.2 DDL
`A` abrevia `CHARACTER SET ascii COLLATE ascii_bin`. Todas `ENGINE=InnoDB`.
```sql
-- V1
CREATE TABLE loja (
  id BIGINT NOT NULL AUTO_INCREMENT, slug VARCHAR(40) A NOT NULL,
  nome VARCHAR(50) NOT NULL, cidade VARCHAR(50) NULL, whatsapp VARCHAR(15) A NOT NULL,
  status ENUM('ATIVA','PAUSADA') NOT NULL DEFAULT 'ATIVA',
  faz_retirada BOOLEAN NOT NULL DEFAULT TRUE, faz_entrega BOOLEAN NOT NULL DEFAULT TRUE,
  dias_semana SET('SEG','TER','QUA','QUI','SEX','SAB','DOM') NOT NULL DEFAULT 'SEG,TER,QUA,QUI,SEX,SAB',
  antecedencia_dias TINYINT NOT NULL DEFAULT 1, hora_limite TIME NOT NULL DEFAULT '14:00:00',
  proximo_pedido INT NOT NULL DEFAULT 1, versao INT NOT NULL DEFAULT 0, criada_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_loja PRIMARY KEY (id), CONSTRAINT uk_loja_slug UNIQUE (slug),
  CONSTRAINT ck_loja_slug CHECK (REGEXP_LIKE(slug, '^[a-z0-9]{3,40}\\z', 'c')),
  CONSTRAINT ck_loja_whatsapp CHECK (REGEXP_LIKE(whatsapp, '^55[0-9]{10,11}\\z')),
  CONSTRAINT ck_loja_modalidade CHECK (faz_retirada OR faz_entrega),
  CONSTRAINT ck_loja_dias CHECK (dias_semana <> ''),
  CONSTRAINT ck_loja_antecedencia CHECK (antecedencia_dias BETWEEN 0 AND 30),
  CONSTRAINT ck_loja_proximo CHECK (proximo_pedido >= 1));
CREATE TABLE midia (
  id CHAR(22) A NOT NULL, loja_id BIGINT NOT NULL, tipo ENUM('PRODUTO','CAPA','LOGO') NOT NULL,
  formato ENUM('JPEG','PNG') NOT NULL DEFAULT 'JPEG',          -- (add) para o logo transparente
  largura INT NOT NULL, altura INT NOT NULL, bytes BIGINT NOT NULL, criada_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_midia PRIMARY KEY (id), CONSTRAINT uk_midia_loja UNIQUE (loja_id, id),
  CONSTRAINT fk_midia_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_midia_medidas CHECK (largura > 0 AND altura > 0 AND bytes > 0),
  INDEX ix_midia_criada (criada_em));
CREATE TABLE loja_visual (
  loja_id BIGINT NOT NULL, modelo ENUM('CAPA','VITRINE','REVISTA') NOT NULL DEFAULT 'CAPA',
  cor_fundo CHAR(7) A NOT NULL, -- idem cor_papel, cor_faixa, cor_botao, cor_preco, cor_texto, cor_contorno
  letra ENUM('GILDA','CORMORANT','BELLOTA','ITALIANA','QUICKSAND') NOT NULL DEFAULT 'GILDA',
  cantos TINYINT NOT NULL DEFAULT 14, capa_id CHAR(22) A NULL, logo_id CHAR(22) A NULL,
  frase VARCHAR(60) NOT NULL, apoio VARCHAR(120) NULL, sobre VARCHAR(300) NULL, versao INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_loja_visual PRIMARY KEY (loja_id),
  CONSTRAINT fk_visual_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT fk_visual_capa FOREIGN KEY (loja_id, capa_id) REFERENCES midia (loja_id, id),
  CONSTRAINT fk_visual_logo FOREIGN KEY (loja_id, logo_id) REFERENCES midia (loja_id, id),
  CONSTRAINT ck_visual_cantos CHECK (cantos BETWEEN 0 AND 26),
  CONSTRAINT ck_visual_cores CHECK (REGEXP_LIKE(cor_fundo, '^#[0-9a-f]{6}\\z', 'c'))); -- repetir com AND nas 7
CREATE TABLE usuario (
  id BIGINT NOT NULL AUTO_INCREMENT, loja_id BIGINT NULL, papel ENUM('ADMIN','LOJA') NOT NULL,
  email VARCHAR(160) NOT NULL, senha_hash VARCHAR(100) A NOT NULL, trocar_senha BOOLEAN NOT NULL,
  tentativas INT NOT NULL DEFAULT 0, bloqueado_ate DATETIME(6) NULL,
  CONSTRAINT pk_usuario PRIMARY KEY (id), CONSTRAINT uk_usuario_email UNIQUE (email),
  CONSTRAINT uk_usuario_loja UNIQUE (loja_id),
  CONSTRAINT fk_usuario_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_usuario_papel CHECK ((papel='ADMIN' AND loja_id IS NULL) OR (papel='LOJA' AND loja_id IS NOT NULL)));
-- SPRING_SESSION*: copiar o schema-mysql.sql do jar do spring-session-jdbc, mantendo as MAIÚSCULAS
-- V2
CREATE TABLE loja_dominio (
  loja_id BIGINT NOT NULL, dominio VARCHAR(253) A NOT NULL,
  status ENUM('PENDENTE','ATIVO') NOT NULL DEFAULT 'PENDENTE', verificado_em DATETIME(6) NULL,
  CONSTRAINT pk_loja_dominio PRIMARY KEY (loja_id), CONSTRAINT uk_loja_dominio UNIQUE (dominio),
  CONSTRAINT fk_dominio_loja FOREIGN KEY (loja_id) REFERENCES loja (id));
-- V3
CREATE TABLE produto (
  id BIGINT NOT NULL AUTO_INCREMENT, loja_id BIGINT NOT NULL, nome VARCHAR(60) NOT NULL,
  categoria ENUM('BUQUES','ARRANJOS','PLANTAS','VASOS') NOT NULL, preco_centavos BIGINT NOT NULL,
  descricao VARCHAR(300) NULL, tamanho VARCHAR(40) NULL, cuidados VARCHAR(120) NULL,
  midia_id CHAR(22) A NULL, em_falta BOOLEAN NOT NULL DEFAULT FALSE, excluido_em DATETIME(6) NULL,
  versao INT NOT NULL DEFAULT 0, criado_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_produto PRIMARY KEY (id),
  CONSTRAINT fk_produto_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT fk_produto_midia FOREIGN KEY (loja_id, midia_id) REFERENCES midia (loja_id, id),
  CONSTRAINT ck_produto_preco CHECK (preco_centavos BETWEEN 1 AND 999999),
  INDEX ix_produto_lista (loja_id, excluido_em, criado_em));
-- V4
CREATE TABLE pedido (
  id BIGINT NOT NULL AUTO_INCREMENT, loja_id BIGINT NOT NULL, numero INT NOT NULL, chave CHAR(36) A NOT NULL,
  status ENUM('ENVIADO','VENDIDO','NAO_VENDEU') NOT NULL DEFAULT 'ENVIADO', total_centavos BIGINT NOT NULL,
  data_desejada DATE NOT NULL, modalidade ENUM('RETIRADA','ENTREGA') NOT NULL,
  criado_em DATETIME(6) NOT NULL, status_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_pedido PRIMARY KEY (id), CONSTRAINT uk_pedido_numero UNIQUE (loja_id, numero),
  CONSTRAINT uk_pedido_chave UNIQUE (loja_id, chave),
  CONSTRAINT fk_pedido_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_pedido_total CHECK (total_centavos >= 1), INDEX ix_pedido_periodo (loja_id, criado_em));
CREATE TABLE pedido_item (
  id BIGINT NOT NULL AUTO_INCREMENT, pedido_id BIGINT NOT NULL, ordem TINYINT NOT NULL,
  produto_id BIGINT NOT NULL, nome VARCHAR(60) NOT NULL, preco_centavos BIGINT NOT NULL, quantidade TINYINT NOT NULL,
  CONSTRAINT pk_pedido_item PRIMARY KEY (id), CONSTRAINT uk_item_ordem UNIQUE (pedido_id, ordem),
  CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id) REFERENCES pedido (id),
  CONSTRAINT fk_item_produto FOREIGN KEY (produto_id) REFERENCES produto (id),
  CONSTRAINT ck_item_quantidade CHECK (quantidade BETWEEN 1 AND 20),
  CONSTRAINT ck_item_preco CHECK (preco_centavos BETWEEN 1 AND 999999));
-- V5
ALTER TABLE loja_dominio ADD COLUMN conferencias_erradas INT NOT NULL DEFAULT 0;
```
- A chave composta `(loja_id, midia_id)` faz o banco recusar foto de outra loja. `uk_midia_loja` existe para isso.
- Nenhuma FK usa `ON DELETE` ou `ON UPDATE` com ação: o MySQL proíbe isso em coluna com `CHECK`.
- Id da foto: 16 bytes de `SecureRandom` em Base64 URL sem preenchimento (22 caracteres). Precisa de `ascii_bin`: na ordenação padrão, `A` e `a` seriam o mesmo id.

### 4.3 Pedido: transação e trava
```
fora da transação: validar o formato e contar o limite por IP
@Transactional(isolation = READ_COMMITTED)
1. SELECT ... FROM loja WHERE id = ? FOR UPDATE      <- PRIMEIRO comando da transação
2. loja PAUSADA -> 503
3. SELECT pedido por (loja_id, chave) -> existe: devolve 200, sem revalidar preço ou data
4. lê os produtos, confere tudo; qualquer conflito -> 409 e rollback
5. INSERT pedido (numero = proximo_pedido) e INSERT itens
6. UPDATE loja SET proximo_pedido = proximo_pedido + 1 WHERE id = ?
commit -> 201
```
- Mesma `chave` ao mesmo tempo: a segunda espera no passo 1 e encontra o pedido no passo 3. `READ_COMMITTED` garante que ela veja o que a primeira gravou.
- `INSERT pedido` pega trava compartilhada na linha da loja por causa da FK. Travar depois criaria risco de deadlock.
- Rede de segurança: se `uk_pedido_chave` ainda acusar repetição, abrir transação nova e devolver o existente. Espera por trava acima de 5 s: `SERVIDOR_OCUPADO`.
- A trava é por loja: uma não atrasa a outra.

### 4.4 Outras regras de gravação
- **`proximo_pedido` não é mapeado na entidade, e `status` fica `updatable = false`**, alterado por `UPDATE` próprio. O Hibernate regrava todas as colunas por padrão: salvar os dados da loja durante um pedido devolveria o número antigo.
- Erro de login, em um comando só, com `bloqueado_ate` **antes** de `tentativas`:
```sql
UPDATE usuario SET bloqueado_ate = IF(tentativas + 1 >= 5, ?, bloqueado_ate), tentativas = tentativas + 1 WHERE id = ?
```
  O MySQL aplica da esquerda para a direita; invertido, bloqueia no 4º erro. Gravar em transação própria, porque a exceção de login faria rollback. Bloqueio vencido zera a contagem antes; login certo zera os dois.
- Limite de 300 produtos: contar os não excluídos após travar a linha da loja.
- Limpeza diária (03:30 em SP): fotos com mais de 24 h, menos as de `UsoDeMidia`; apagar a linha, confirmar e só então apagar os arquivos. Se a FK recusar, pular.

## 5. Entrega do site

### 5.1 Página
- O `dist/` vai para `classes/site/`, **não** `static/`: o Spring Boot serviria o `index.html` cru em `/`. `/assets/**` → `classpath:/site/assets/`, com `spring.web.resources.add-mappings=false`.
- `GET` sem `/api`, `/midia`, `/assets` e sem ponto no último trecho devolve a página. Asset inexistente é 404, nunca a página.
- O modelo tem `<!--app:inicio--><title>Carregando</title><!--app:fim-->`; o servidor troca esse trecho. Em `prod`, sem as marcas, não inicia. Teste usa um modelo próprio em `src/test/resources/site/`.
- Tudo escapado com `HtmlUtils.htmlEscape`.

| Contexto | HTTP | Título | Indexação |
|---|---|---|---|
| Loja | 200 | `{nome}` | sim |
| Loja pausada | 503 + `Retry-After` | "Loja indisponível", sem dado da loja | `noindex` |
| Painel / Admin | 200 | "Painel do horto" / "Administração geral" | `noindex` |
| Neutro | 200 | `app.nome` | sim |
| Desconhecido | 404 | "Página não encontrada", sem nome do sistema | `noindex` |

- Trecho da loja: `title`, `description` (apoio; senão, frase), `canonical`, `og:title`, `og:description`, `og:url`, `og:type`, `og:locale=pt_BR`, `og:image` (só com capa: `{oficial}/midia/{capaId}/grande`), `theme-color` (`cores.fundo`) e ícone (logo ou SVG `data:` com a cor do botão).
- Sempre: `<meta name="app:contexto" content="LOJA|PAUSADA|PAINEL|ADMIN|NEUTRO|DESCONHECIDO">`. Em `LOJA`, também `<link rel="preload" as="fetch" href="/api/publico/loja" crossorigin="anonymous">`, que evita uma espera em fila no celular.

### 5.2 robots e sitemap
- Loja: libera tudo menos `/lista` e `/pronto`, com `Sitemap: {oficial}/sitemap.xml`. Painel e admin: não bloquear no `robots.txt`, senão o buscador não lê o `noindex`; usar também `X-Robots-Tag: noindex`.
- `sitemap.xml`, só na loja ativa: `/`, `/privacidade` e `/p/{id}`. Pausada, 503. Outros contextos, 404.

### 5.3 Cabeçalhos
Escritos em um lugar só (`comum`, chamado pelo `FiltroEndereco`); desligar os do Spring Security.
```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; form-action 'self';
  base-uri 'none'; frame-ancestors 'none'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: same-origin
Strict-Transport-Security: max-age=31536000      (só prod; sem includeSubDomains)
```
- `'unsafe-inline'` só em **estilo**: Sonner e a trava de rolagem do Radix criam `<style>` ao rodar. Script continua sem.
- Vite com `assetsInlineLimit: 0`, porque fonte em `data:` seria bloqueada.
- Cache: página `no-cache`; `/assets/**` `public, max-age=31536000, immutable`; 308 e 503 `no-store`. `server.compression.enabled=true`, com JSON, HTML, JS, CSS e SVG.

### 5.4 Escolha da parte no front
- Uma entrada (`src/main.tsx`), com `import()` de `./loja/App`, `./painel/App` ou `./admin/App`. As páginas de sistema (pausada, neutra, 404) são pedaços próprios.
- Contexto: `meta app:contexto`; sem ela (Vite), cookie `dev_host`; senão, primeiro rótulo do host: `admin`, `painel`, sem rótulo ou `www` = neutro, resto = loja.
- **`main.tsx` e `loja/` não importam `marca.ts`**: só painel, admin e a página neutra.
- `/_dev` fica em `src/config/dev/`, importado em `main.tsx` dentro de `if (import.meta.env.DEV)`, e some do build.
- Link do painel e prévia do endereço: derivar de `location.host`, tirando `admin.` ou `www.`.
- Em `vite:preloadError`, recarregar uma única vez: depois de publicar, os pedaços antigos não existem mais.

## 6. TypeScript

### 6.1 `frontend/src/api/tipos.ts`
```ts
export type Contexto = 'LOJA' | 'PAUSADA' | 'PAINEL' | 'ADMIN' | 'NEUTRO' | 'DESCONHECIDO';
export type DiaSemana = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM';
export type Categoria = 'BUQUES' | 'ARRANJOS' | 'PLANTAS' | 'VASOS';
export type Modalidade = 'RETIRADA' | 'ENTREGA';
export type StatusPedido = 'ENVIADO' | 'VENDIDO' | 'NAO_VENDEU';
export type StatusLoja = 'ATIVA' | 'PAUSADA';
export type Modelo = 'CAPA' | 'VITRINE' | 'REVISTA';
export type Letra = 'GILDA' | 'CORMORANT' | 'BELLOTA' | 'ITALIANA' | 'QUICKSAND';
export type Periodo = '7D' | '30D' | 'TUDO';
export type TamanhoFoto = 'pequena' | 'grande' | 'logo';

export type CodigoErro =
  | 'VALIDACAO' | 'REQUISICAO_INVALIDA' | 'CREDENCIAIS_INVALIDAS' | 'NAO_AUTENTICADO'
  | 'LOJA_SUSPENSA' | 'TROCAR_SENHA' | 'CSRF_INVALIDO' | 'NAO_ENCONTRADO' | 'METODO_NAO_PERMITIDO'
  | 'VERSAO_DESATUALIZADA' | 'LIMITE_PRODUTOS' | 'LIMITE_ESPACO' | 'ITEM_EM_FALTA' | 'PRECO_MUDOU'
  | 'DATA_INVALIDA' | 'MODALIDADE_INDISPONIVEL' | 'CORPO_GRANDE' | 'FOTO_GRANDE' | 'FOTO_TIPO'
  | 'FOTO_INVALIDA' | 'LOGIN_BLOQUEADO' | 'LIMITE_PEDIDOS' | 'LIMITE_FOTOS' | 'LOJA_INDISPONIVEL'
  | 'SERVIDOR_OCUPADO' | 'ERRO_INTERNO';
export interface ErroResposta {
  codigo: CodigoErro; mensagem: string; campos: Record<string, string>; dados?: PedidoConflito;
}

export interface Eu {
  papel: 'ADMIN' | 'LOJA'; email: string; trocarSenha: boolean; loja: { nome: string } | null;
}

export interface Cores {
  fundo: string; papel: string; faixa: string; botao: string; preco: string; texto: string; contorno: string;
}
export interface Visual {
  modelo: Modelo; cores: Cores; letra: Letra; cantos: number;
  capaId: string | null; logoId: string | null;
  frase: string; apoio: string | null; sobre: string | null;
}
export interface VisualAdmin extends Visual { versao: number }
export type VisualEntrada = VisualAdmin;

export interface ProdutoPublico {
  id: number; nome: string; categoria: Categoria; precoCentavos: number;
  descricao: string | null; tamanho: string | null; cuidados: string | null;
  fotoId: string | null; emFalta: boolean;
}
export interface Datas { primeiras: string[]; primeira: string; ultima: string; diasSemana: DiaSemana[] }
export interface LojaPublica {
  nome: string; cidade: string | null; whatsapp: string; endereco: string; visual: Visual;
  fazRetirada: boolean; fazEntrega: boolean; datas: Datas; produtos: ProdutoPublico[];
}

export interface PedidoEntrada {
  chave: string; itens: { produtoId: number; quantidade: number }[];
  dataDesejada: string; modalidade: Modalidade; totalVistoCentavos: number;
}
export interface PedidoItem { nome: string; precoCentavos: number; quantidade: number; subtotalCentavos: number }
export interface PedidoCriado {
  numero: number; itens: PedidoItem[]; totalCentavos: number; dataDesejada: string; modalidade: Modalidade;
}
export interface PedidoConflito {
  itens: { produtoId: number; situacao: 'OK' | 'EM_FALTA' | 'INDISPONIVEL'; precoCentavos: number | null }[];
  totalCentavos: number; fazRetirada: boolean; fazEntrega: boolean; datas: Datas;
}

export interface ProdutoPainel extends ProdutoPublico { versao: number; criadoEm: string }
export type ProdutoEntrada = Omit<ProdutoPublico, 'id' | 'emFalta'>;
export type ProdutoAlteracao = ProdutoEntrada & { versao: number };
export interface PedidoPainel extends PedidoCriado { status: StatusPedido; criadoEm: string; statusEm: string }
export interface PedidosPainel {
  resumo: { recebidos: number; vendidos: number; valorVendidoCentavos: number };
  pedidos: PedidoPainel[]; temMais: boolean; existePedido: boolean;
}
export interface AtendimentoEntrada {
  diasSemana: DiaSemana[]; antecedenciaDias: number; horaLimite: string;
  fazRetirada: boolean; fazEntrega: boolean; versao: number;
}
export interface Atendimento extends AtendimentoEntrada { primeiraData: string }
export interface LinkPainel {
  endereco: string; nome: string; cidade: string | null; frase: string; visual: Visual; fotos: string[];
}

export interface HortoDados { nome: string; cidade: string | null; whatsapp: string; email: string }
export interface HortoNovo extends HortoDados { slug: string; modelo: Modelo; cores: Cores }
export type HortoAlteracao = HortoDados & { versao: number };
export interface HortoResumo {
  id: number; slug: string; nome: string; email: string; status: StatusLoja;
  endereco: string; visual: Visual; produtos: number; pedidos: number;
}
export interface HortosAdmin {
  resumo: { noAr: number; pausados: number; pedidosRecebidos: number }; hortos: HortoResumo[];
}
export interface Dominio {
  dominio: string; status: 'PENDENTE' | 'ATIVO'; verificadoEm: string | null;
  registros: { tipo: 'A' | 'CNAME'; nome: string; valor: string }[];
}
export interface HortoDetalhe extends HortoDados {
  id: number; slug: string; status: StatusLoja; versao: number;
  enderecoIncluso: string; endereco: string; fazRetirada: boolean; fazEntrega: boolean;
  diasSemana: DiaSemana[]; visual: VisualAdmin; dominio: Dominio | null; produtosPrevia: ProdutoPublico[];
}
export interface DominioResposta {
  dominio: Dominio | null; endereco: string;
  verificacao: { situacao: 'ATIVO' | 'OUTRO_DESTINO' | 'SEM_REGISTRO' | 'SEM_RESPOSTA'; encontrados: string[] } | null;
}
export interface HortoCriado { horto: HortoDetalhe; senhaProvisoria: string }
```
`urlFoto(id, tamanho)` monta `/midia/${id}/${tamanho}`. Todo `endereco` vem com `https://`; a tela tira.

### 6.2 Chaves do TanStack Query (`api/chaves.ts`)
```ts
export const chaves = {
  eu: ['eu'], loja: ['loja'], produtos: ['painel', 'produtos'],
  pedidos: (p: Periodo) => ['painel', 'pedidos', p], pedidosTodos: ['painel', 'pedidos'],
  atendimento: ['painel', 'atendimento'], link: ['painel', 'link'],
  hortos: ['admin', 'hortos'], horto: (id: number) => ['admin', 'horto', id],
} as const;
```

| Ação | Efeito |
|---|---|
| produto salvo, à venda, excluído | atualiza `produtos`; invalida `link` |
| status do pedido | invalida `pedidosTodos` (muda a soma) |
| atendimento | `setQueryData` com a resposta |
| visual | troca só `visual` em `horto(id)`; invalida `hortos` |
| domínio | troca só `dominio` e `endereco` em `horto(id)`; invalida `hortos` |
| entrar, sair, 401 | `queryClient.clear()` |

- Repetir sozinho só em leitura, 1 vez, em falha de rede ou 5xx; nunca em 4xx nem em gravação. `pedidos` usa `useInfiniteQuery` com `antesDe`.
- `loja` atualiza ao abrir `/lista` e ao voltar à aba.
- `api/cliente.ts` trata em um lugar só: 401 → `/entrar`; `LOJA_SUSPENSA` → `/entrar` com a mensagem; `TROCAR_SENHA` → `/trocar-senha`; CSRF.
- Lista: `localStorage['lista:v1']` com `{salvaEm, chave, itens: [{produtoId, nome, precoVistoCentavos, fotoId, quantidade}]}`. O navegador já separa por endereço; em `/_dev` acrescentar o alvo à chave. O texto do cartão **não** entra aqui; o do último pedido fica em `sessionStorage`.

## 7. Armadilhas e decisões

| # | Armadilha | Decisão |
|---|---|---|
| 1 | `server.forward-headers-strategy` está obsoleta no Boot 4.2; usar a antiga e a nova juntas impede a partida | `server.request.header.forwarded.strategy=web-server`, só em `prod` |
| 2 | Jackson 3: pacote `tools.jackson`, `JsonMapper` imutável, exceções sem `IOException` | Personalizar com `JsonMapperBuilderCustomizer`. As anotações continuam em `com.fasterxml.jackson.annotation` |
| 3 | Jackson 3 falha com `null` em primitivo, e o erro sai sem o nome do campo | Tipos objeto com `@NotNull` nas entradas |
| 4 | Login feito em controller não roda sozinho a troca de sessão e de CSRF | Trocar o id, salvar com `SecurityContextRepository` e gravar token novo com `generateToken` + `saveToken` |
| 5 | `PRINCIPAL_NAME` tem 100 caracteres e o e-mail pode ter 160 | Principal `u{id}`; também evita e-mail na tabela de sessão |
| 6 | Sessão serializada quebra se a classe mudar | `UsuarioSessao` pequeno, `serialVersionUID` fixo; ao trocar a versão do Spring Security, avaliar limpar as sessões |
| 7 | Tabela em maiúsculas no MySQL do Linux | Criar `SPRING_SESSION` em maiúsculas; em minúsculas ela não é encontrada |
| 8 | `ddl-auto: validate` tende a recusar `SET`, `ENUM`, `CHAR` e `TINYINT` | `none`, com teste que grava e lê cada entidade. `SET` por `AttributeConverter<Set<DiaSemana>, String>` |
| 9 | `hibernate.jdbc.time_zone=UTC` pode deslocar `TIME` se a JVM estiver em outro fuso (14:00 vira 17:00) | JVM em UTC em todo lugar, inclusive testes; São Paulo só no `Relogio`. Teste que grava e lê 14:00 |
| 10 | `@SpringBootTest` não traz mais o MockMvc; `@MockBean` foi removido | `@AutoConfigureMockMvc` e `@MockitoBean`. Mandar `.header("Host", "painel.localhost")` |
| 11 | O Hibernate registra "Duplicate entry 'e-mail'" | Desligar o log de erro SQL dele e testar a saída |
| 12 | O erro de leitura do JSON pode citar o valor recebido | Em 4xx, registrar só código, método e caminho sem consulta |
| 13 | Log de acesso com IP | `server.tomcat.accesslog` desligado. No Caddy, tirar IP do visitante, cookies e a parte após `?` |
| 14 | A orientação EXIF só é aplicada se o Thumbnailator receber arquivo ou fluxo | Não passar `BufferedImage`; testar foto em pé |
| 15 | O Zod 4 testa `new Function`, e a CSP acusa violação | `z.config({ jitless: true })` em `main.tsx` |
| 16 | bcrypt recusa mais de 72 bytes ao gerar | Validar bytes, não caracteres |
| 17 | Domínio da simulação (`ateliepetala.com.br`) pode ser de alguém; `ATIVO` faria a demonstração redirecionar para lá | `ateliepetala.test`, `PENDENTE` |
| 18 | Trocar de domínio muda a origem: a lista guardada no navegador se perde | Aceito; registrar em `docs/operacao.md` |
| 19 | Qualquer pessoa pode bloquear um login errando 5 vezes | Aceito pelo prompt; o suporte gera outra senha, que também zera o bloqueio |

**Privacidade**: nenhuma tabela ou log recebe IP, telefone de cliente ou texto do cartão. O IP existe só em memória, nos limites. O único telefone gravado é o WhatsApp da própria loja.

## 8. O que foi conferido

**Em documentação ou código oficial**
- Boot 4.0 a 4.2: starters `webmvc`, `flyway` e `session-jdbc` e seus `-test`; `@AutoConfigureMockMvc`; propriedades de `forwarded`; `spring.session.jdbc.*`; base e mapeamento de caminho do Actuator.
- `server.tomcat.remoteip.internal-proxies` na 4.2.1 já traz por padrão as redes privadas, **em CIDR**. A página de instruções ainda mostra expressão regular.
- Spring Security: `csrf.spa()` usa `XSRF-TOKEN` e já emite o cookie em qualquer resposta da cadeia. Isso foi lido no ramo `main`, não na versão exata do projeto.
- Ordem do filtro do Spring Session e `schema-mysql.sql`; padrões do Jackson 3; Testcontainers 2 (`testcontainers-mysql`); travas e `CHECK` do MySQL 8.4; limite do bcrypt; sondagem do Zod.

**Em MySQL 8.4.11 temporário, já removido**
- As 8 tabelas do sistema foram criadas. Recusados como esperado: dias vazios, foto de outra loja, exclusão de foto em uso e administrador com loja.
- 10 pedidos simultâneos com a mesma `chave`: 1 gravado, 9 repetidos. 10 com chaves distintas da anterior e entre si, exceto uma que coincidiu com a primeira e voltou como repetida: 9 novos, números 2 a 10, sem falha.
- Bloqueio no 4º erro quando a ordem do `UPDATE` está invertida; `SPRING_SESSION` não encontrada em minúsculas.
- Mudou depois do teste e **não foi reexecutado**: `cidade` nula e, em `loja_visual`, as outras 6 cores, `letra`, `frase`, `apoio` e `sobre`.

**Não confirmado; testar na implementação**
- `validate` com `SET` e `ENUM` (8), deslocamento de `TIME` (9), nome do logger do Hibernate (11), `<style>` do Sonner e do Radix (5.3), filtros de log do Caddy (13), aviso do Actuator para o id escolhido, tempo máximo do JNDI e preload aproveitado pelo `fetch`.
- React Router 8, TypeScript 7 e Caddy `on_demand_tls` não foram consultados. Nenhum código Java ou TypeScript deste documento foi compilado.

