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
- Chaves do navegador, sempre com `comAlvo`: `localStorage` guarda `lista:v1` e `favoritas:v1`; `sessionStorage`, só `abertura:v1`, `movimento:v1` (`ligado` ou `parado`) e `leve:v1`. O painel guarda só `som-do-aviso:v1` e `aviso-do-computador:v1` (`desligado`; sem a chave, ligado) no `localStorage`. **Dado de quem compra não entra em nenhuma.** `pedido:v1`, da versão anterior, é apagada ao abrir a loja.
- Conjunto vazio (`ocasioes`, `luz`) é `[]`. Escolha única vazia (`cor`, `periodo` antigo) é `null`.
- Campo desconhecido no JSON, em qualquer nível e rota, é 400 `REQUISICAO_INVALIDA`, sem citar nome nem valor. Configuração: `spring.jackson.deserialization.fail-on-unknown-properties: true`.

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
`campos` é sempre objeto, `{}` quando vazio. Caminho com ponto e índice: `cores.texto`, `itens[0].quantidade`. O campo extra `dados` **(add)** existe só nos cinco conflitos de pedido.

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
| `ASSINATURA_MUDOU` | 409 | A assinatura mudou. Confira o novo valor. |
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

- **Limite absoluto de 7 dias**, para horto e administrador, mesmo com uso contínuo: o painel aberto consulta sozinho e nunca deixaria a sessão vencer. A hora da entrada fica na sessão (`entrouEm`) e trocar a senha a renova, porque a senha foi digitada. Sessão sem esse valor usa a criação. Vencida: a sessão é apagada e a chamada segue como a de quem não entrou, inclusive em `/api/acesso/eu` e `/entrar`. As 8 h sem uso continuam.

### 2.3 Público

**`GET /api/publico/loja`** → 200 `LojaPublica`. Produtos não excluídos, `criado_em` e `id` decrescentes, inclusive os em falta. Loja pausada: 503 `LOJA_INDISPONIVEL`, sem nome nem visual.
```json
{ "nome": "Flor de Exemplo", "cidade": "Centro", "whatsapp": "5500900000001",
  "endereco": "https://flordeexemplo.exemplo.com",
  "visual": { "modelo": "CORES", "cores": { "fundo": "#fffaf0", "papel": "#ffffff",
      "faixa": "#ffecb8", "botao": "#3a2100", "preco": "#3a2100", "texto": "#2a1b0c",
      "contorno": "#ffe3a0", "abertura": "#ffc62e" }, "letra": "GILDA", "cantos": 18,
      "capaId": "q8Zr0mT5yKc1bVn3xWd7Ag", "logoId": null,
      "frase": "Que cor tem o seu dia?", "apoio": null, "sobre": null },
  "fazRetirada": true, "fazEntrega": true,
  "datas": { "primeiras": ["2027-01-12","2027-01-13","2027-01-14","2027-01-15","2027-01-16"],
      "primeira": "2027-01-12", "ultima": "2027-03-12",
      "diasSemana": ["SEG","TER","QUA","QUI","SEX","SAB"] },
  "produtos": [ { "id": 31, "nome": "Girassóis", "categoria": "BUQUES",
      "precoCentavos": 3990, "descricao": null, "tamanho": null, "cuidados": null,
      "fotoId": null, "emFalta": false,
      "ocasioes": ["AMOR","CASA"], "luz": [], "cor": "AMARELO" } ],
  "clube": { "tamanhos": [ { "tamanho": "M", "nome": "Média", "apoio": "Enche um vaso", "precoCentavos": 11900 } ],
      "descontoSemanal": 10, "descontoQuinzenal": 5 } }
```
`clube` é `null` quando está desligado ou sem tamanho. `tamanhos`, `ocasioes` e `luz` saem na ordem do ENUM ou SET.

**Assinatura**, em inteiros:
```
desconto = SEMANAL: descontoSemanal | QUINZENAL: descontoQuinzenal | MENSAL: 0
entrega  = (precoCentavos * (100 - desconto) + 50) / 100        // divisão inteira
entregas = SEMANAL 4 | QUINZENAL 2 | MENSAL 1
mensal   = entrega * entregas
```
| Preço | Ritmo | Desconto | Entrega | Mensal |
|---|---|---|---|---|
| 11900 | SEMANAL | 10 | 10710 | 42840 |
| 11900 | QUINZENAL | 5 | 11305 | 22610 |
| 11900 | MENSAL | qualquer | 11900 | 11900 |
| 100 | SEMANAL | 30 | 70 | 280 |
| 200000 | SEMANAL | 0 | 200000 | 800000 |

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
  "itens": [ { "produtoId": 12, "quantidade": 2 } ],
  "dataDesejada": "2027-01-12", "periodo": "MANHA", "modalidade": "ENTREGA",
  "clube": { "tamanho": "M", "ritmo": "SEMANAL", "vistoCentavos": 42840 },
  "totalVistoCentavos": 86640 }
```
Resposta `PedidoCriado`, 201 na primeira vez e 200 na repetição da `chave`, sem conferir preço, data ou assinatura de novo:
```json
{ "numero": 12, "itens": [
    { "nome": "Peônias com eucalipto", "precoCentavos": 21900, "quantidade": 2, "subtotalCentavos": 43800 } ],
  "totalCentavos": 86640, "dataDesejada": "2027-01-12", "periodo": "MANHA", "modalidade": "ENTREGA",
  "clube": { "tamanho": "M", "ritmo": "SEMANAL", "nome": "Média", "centavos": 42840 } }
```
- `clube` é `null` sem assinatura. `vistoCentavos` **(add)** é o valor mensal que a pessoa viu. `totalVistoCentavos` = itens + `vistoCentavos`. A taxa de entrega fica fora.
- Uma assinatura por pedido, quantidade 1. `dataDesejada` é a data da primeira entrega.

| 400 `VALIDACAO` | Campo | Mensagem |
|---|---|---|
| `itens` vazio e sem `clube` | `itens` | Escolha um produto ou uma assinatura. |
| `itens` nulo, mais de 20, produto repetido | `itens` | as de hoje |
| quantidade fora de 1 a 20 | `itens[0].quantidade` | a de hoje |
| `periodo` nulo | `periodo` | Escolha manhã ou tarde. |
| `clube` sem `tamanho` ou `ritmo` | `clube.tamanho`, `clube.ritmo` | Escolha o tamanho. / Escolha de quanto em quanto tempo. |
| `vistoCentavos` nulo ou fora de 0 a 800000 | `clube.vistoCentavos` | Atualize a página. |
| `chave` que não é UUID | `chave` | a de hoje |

Nome, telefone, endereço, cartão ou qualquer outro campo extra: 400 `REQUISICAO_INVALIDA`. Valor fora de um ENUM também.

**Conflitos (409), por prioridade:** `ITEM_EM_FALTA`, `MODALIDADE_INDISPONIVEL`, `PRECO_MUDOU`, `ASSINATURA_MUDOU`, `DATA_INVALIDA`. Vem **um** código, mas `dados` traz **tudo** atualizado.
- `PRECO_MUDOU`: soma dos itens `OK` ≠ `totalVistoCentavos - vistoCentavos` (sem clube, `vistoCentavos` = 0).
- `ASSINATURA_MUDOU`: desligada, sem o tamanho pedido, ou valor calculado ≠ `vistoCentavos`. Mudança só de nome ou apoio não é conflito: vale o nome atual.
```json
{ "codigo": "ASSINATURA_MUDOU", "mensagem": "A assinatura mudou. Confira o novo valor.", "campos": {},
  "dados": {
    "itens": [ { "produtoId": 12, "situacao": "OK", "precoCentavos": 21900 } ],
    "totalCentavos": 88800, "fazRetirada": true, "fazEntrega": true,
    "datas": { "primeiras": ["2027-01-13"], "primeira": "2027-01-13", "ultima": "2027-03-12", "diasSemana": ["QUA"] },
    "clube": { "tamanhos": [ { "tamanho": "M", "nome": "Média", "apoio": null, "precoCentavos": 12500 } ],
               "descontoSemanal": 10, "descontoQuinzenal": 5 },
    "clubeEscolhido": { "situacao": "OK", "centavos": 45000 } } }
```
- `dados.clube`: oferta atual da loja, igual a `GET /loja`; `null` se não há.
- `dados.clubeEscolhido`: `null` se o pedido não tinha assinatura; senão `OK` com o valor novo, ou `INDISPONIVEL` com `centavos: null`.
- `totalCentavos` soma os itens `OK` e a assinatura, se `OK`.
- Item excluído, de outra loja ou inexistente dá o mesmo `INDISPONIVEL`, sem distinguir.
- A `chave` nasce com a sacola e muda quando itens, assinatura, data, período ou modalidade mudam e depois de cada 409. Em falha de rede, repete a mesma.
- Nome, telefone, endereço e cartão não existem no contrato. O front nunca os coloca neste corpo.

### 2.4 Painel (a loja sai da sessão)

| Rota | Entrada | Saída |
|---|---|---|
| `GET /produtos` | — | 200 `{produtos, limite: 300, campoExtra}` |
| `POST /produtos` | `ProdutoEntrada` | 201 `ProdutoPainel` |
| `PUT /produtos/{id}` | `ProdutoEntrada` + `versao` | 200 `ProdutoPainel` |
| `GET /pedidos/agenda` | — | 200 `AgendaPainel` |
| `GET /pedidos?periodo=&status=&antesDe=&assinatura=` | — | 200 `PedidosPainel` |
| `GET /pedidos?dia=&ate=&status=` | — | 200 `PedidosPainel` |
| `GET /clube` | — | 200 `ClubePainel` |
| `PUT /clube` | `ClubeEntrada` | 200 `ClubePainel` |
| `GET /link` | — | 200 `LinkPainel` |
| `PUT /produtos/{id}/venda` | `{aVenda}` | 200 `ProdutoPainel` |
| `DELETE /produtos/{id}` | — | 204; repetido, 404 |
| `POST /midia` | multipart `arquivo` | 201 `{id}` |
| `PUT /pedidos/{numero}/status` | `{status}` | 200 `PedidoPainel` |
| `GET /atendimento` | — | 200 `Atendimento` |
| `PUT /atendimento` | `AtendimentoEntrada` | 200 `Atendimento` |

- Não há `GET /produtos/{id}`: a edição lê da lista em cache.
- `/venda` não confere `versao` (o último toque vale), mas aumenta. Excluir põe `midia_id = NULL`, e a foto sai na limpeza diária.
- `periodo`: `7D`, `30D` (padrão) ou `TUDO`. `7D` = desde 00:00 em SP de hoje − 6 dias, por `criado_em`; `30D`, hoje − 29.
- `resumo` cobre **todo** o período e ignora `status` e página: `recebidos` = todos; `vendidos` = `VENDIDO`; `valorVendidoCentavos` = soma dos `VENDIDO`.
- 30 por página, `numero` decrescente. Próxima página com `antesDe={menor numero recebido}`, que não repete item quando chega pedido novo. `existePedido` separa "nenhum pedido ainda" de "nenhum no período".
- Status aceita os três valores; repetir o atual responde 200.
- `Atendimento.primeiraData` é a do valor **salvo**.

**O painel nunca recebe nome de modelo, letra nem cores**, em nenhuma resposta. Não existe rota de visual. Sessão de horto em `/api/admin/**` recebe 404.

**Produtos**
```json
{ "nome": "Girassóis", "categoria": "BUQUES", "precoCentavos": 3990, "descricao": null,
  "tamanho": null, "cuidados": null, "fotoId": null,
  "ocasioes": ["AMOR"], "luz": [], "cor": null, "versao": 3 }
```
- `ocasioes` e `luz` são obrigatórios, sem repetição; `[]` é válido. Ausente ou nulo: 400 no campo, "Atualize a página." Assim uma aba antiga não apaga marcações.
- `campoExtra`: PETALA `OCASIOES`, MATA `LUZ`, CORES `COR`, os outros `null`. A tela mostra só esse campo e **devolve os outros dois como recebeu**. Trocar de estilo não apaga nada.
- O preço no cartão usa o mesmo `PUT`, com o produto inteiro e a `versao`.

**Agenda**
```json
{ "mes": "2026-12", "vendidoCentavos": 128400, "esperando": 3,
  "dias": [ { "data": "2026-12-30", "pedidos": 2 }, { "data": "2026-12-31", "pedidos": 0 },
            { "data": "2027-01-01", "pedidos": 0 }, { "data": "2027-01-02", "pedidos": 1 },
            { "data": "2027-01-03", "pedidos": 0 }, { "data": "2027-01-04", "pedidos": 0 },
            { "data": "2027-01-05", "pedidos": 0 } ] }
```
- Sempre 7 dias, de hoje (SP) a hoje + 6, por `data_desejada`, sem `NAO_VENDEU`.
- `vendidoCentavos`: `VENDIDO` com `status_em` em [dia 1 às 00:00 SP, dia 1 do mês seguinte às 00:00 SP). "Desfazer" (volta a `ENVIADO`) tira do total.
- `esperando`: todos os `ENVIADO`, de qualquer data.

**Pedidos**
```json
{ "resumo": { "recebidos": 1, "vendidos": 0, "valorVendidoCentavos": 0 },
  "pedidos": [ { "numero": 12, "itens": [ { "nome": "Girassóis", "precoCentavos": 3990, "quantidade": 1,
        "subtotalCentavos": 3990, "fotoId": "q8Zr0mT5yKc1bVn3xWd7Ag" } ],
      "totalCentavos": 46830, "dataDesejada": "2027-01-12", "periodo": "MANHA", "modalidade": "ENTREGA",
      "clube": { "tamanho": "M", "ritmo": "SEMANAL", "nome": "Média", "centavos": 42840 },
      "status": "ENVIADO", "criadoEm": "2027-01-10T13:05:00Z", "statusEm": "2027-01-10T13:05:00Z" } ],
  "temMais": false, "existePedido": true }
```
- `dia=AAAA-MM-DD` filtra por `data_desejada`. `ate` **(add)** estende a faixa até essa data, inclusive, para "Próximas entregas" (hoje a hoje + 6). Com `dia`: `periodo`, `antesDe` e `assinatura` são ignorados; ordem por data e `numero` crescentes; até 200 pedidos, e `temMais` avisa se cortou; `resumo` cobre a faixa; `NAO_VENDEU` aparece, para poder desfazer.
- `ate` sem `dia`, antes de `dia` ou mais de 31 dias depois, e data malformada: 400 `VALIDACAO` em `ate` ou `dia`.
- `assinatura=true` **(add)** traz só pedidos com assinatura, na paginação comum. O `resumo` também se limita a eles.
- `fotoId` é o do produto hoje; `null` se ele saiu do catálogo ou não tem foto.
- `periodo` é `null` nos pedidos anteriores à V6: a tela mostra só a data.

**Pedidos novos** (V7)
```json
{ "agora": "2027-01-10T13:05:20Z", "naoVistos": 1, "ultimoId": 57, "pedidos": [ { "id": 57, "numero": 12, "resumo": "Girassóis e mais 2",
    "totalCentavos": 46830, "data": "2027-01-12", "periodo": "MANHA", "modalidade": "ENTREGA",
    "criadoEm": "2027-01-10T13:05:00Z" } ] }
```
- `GET /api/painel/pedidos/novos`: os 20 não vistos mais novos, `id` decrescente. `naoVistos` conta todos. `ultimoId` é o maior `id` da loja, visto ou não; sem pedido, 0.
- `agora`: hora do servidor na resposta. O painel compara com `criadoEm` para avisar o que chegou desde que abriu, sem depender do relógio do aparelho.
- `resumo`: nome do primeiro item; com N itens a mais (linhas, não unidades), " e mais N"; assinatura junto conta como um a mais. Só assinatura: "Assinatura média, toda semana" (nome gravado no pedido, em minúsculas; "a cada 15 dias"; "uma vez por mês"). Nada de quem comprou.
- `POST /api/painel/pedidos/vistos`, corpo `{"ids": [57]}`, 1 a 100 ids positivos; fora disso, 400 `VALIDACAO` em `ids`. Responde 204 sempre que o corpo é válido: id repetido, já visto, inexistente ou de outra loja não muda nada e não é revelado. Um só `UPDATE` com `loja_id` e `visto_em IS NULL`.
- "Visto" é do horto, não do aparelho. `PUT .../status` também marca, se ainda não estava; desfazer não desmarca. É diferente de "esperando resposta".
- `PedidoPainel` ganha `id` e `visto` em todas as listas e na resposta do status.

**Assinaturas**
```json
{ "ativo": true, "descontoSemanal": 10, "descontoQuinzenal": 5,
  "tamanhos": [ { "tamanho": "P", "nome": "Pequena", "apoio": null, "precoCentavos": 7900 },
                { "tamanho": "M", "nome": "Média", "apoio": "Enche um vaso", "precoCentavos": 11900 } ],
  "versao": 1 }
```
- `PUT` recebe o mesmo formato e troca tudo. Loja que nunca salvou: `GET` devolve `ativo: false`, descontos 0, `tamanhos: []`, `versao: 0`.
- O primeiro `PUT`, com `versao: 0`, **cria a linha já com `versao` 1**. Criada com 0, um segundo envio simultâneo não seria recusado. Versão velha: 409 `VERSAO_DESATUALIZADA`.
- A transação trava a linha da loja antes (`travarParaPedido`), a mesma trava do pedido.
- Pedidos já feitos não mudam: nome e valor ficam gravados neles.

| Regra | Campo | Mensagem |
|---|---|---|
| desconto 0 a 30 | `descontoSemanal`, `descontoQuinzenal` | Use um desconto de 0 a 30%. |
| ligada exige 1 tamanho | `tamanhos` | Preencha pelo menos um tamanho para ligar. |
| até 3, sem repetir | `tamanhos` | Cada tamanho aparece uma vez. |
| nome 1 a 30 | `tamanhos[0].nome` | Escreva o nome do tamanho. |
| apoio até 40 | `tamanhos[0].apoio` | Use até 40 letras. |
| preço 100 a 200000 | `tamanhos[0].precoCentavos` | Use um preço de R$ 1,00 a R$ 2.000,00. |

**Meu link**
```json
{ "endereco": "https://flordeexemplo.exemplo.com", "nome": "Flor de Exemplo", "cidade": "Centro",
  "fotos": ["q8Zr0mT5yKc1bVn3xWd7Ag"] }
```
Até 6 fotos dos produtos mais novos com foto, incluindo os em falta. Sem `visual`, `frase` nem logo: a tela usa a primeira foto como imagem do perfil.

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
- Criar horto é uma transação única: loja, visual e usuário.
- WhatsApp: o servidor tira o que não é dígito, põe `55` se vierem 10 ou 11 dígitos e confere `^55\d{10,11}$`. `cidade` pode ser nula.
- `produtosPrevia`: até 12 mais novos. Vazio: o front usa os 6 de exemplo.
- Senha provisória: `SecureRandom`, só nesses dois retornos. No front fica em memória, **nunca** no `state` da rota, que o navegador grava no histórico.
- `HortoNovo` recebe `modelo` e as 8 `cores`. Letra, cantos, frase e apoio iniciais vêm da tabela do modelo.
- `HortoResumo` ganha `pedidosNoMes` (`criado_em` no mês em SP) e `vendasNoMes` (`VENDIDO` com `status_em` no mês). `HortosAdmin.resumo` ganha a soma dos dois. `pedidos` e `pedidosRecebidos` continuam.

`POST /hortos`:
```json
{ "nome": "Flor de Exemplo", "cidade": "Centro", "whatsapp": "00900000001", "email": "horto@exemplo.com",
  "slug": "flordeexemplo", "modelo": "PETALA",
  "cores": { "fundo": "#fff4f2", "papel": "#ffffff", "faixa": "#ffd9d6", "botao": "#d81e5b",
    "preco": "#b31248", "texto": "#33111f", "contorno": "#efcfcd", "abertura": "#2b0c1a" } }
```
`PUT /hortos/{id}/visual` (a resposta é igual, com a `versao` nova):
```json
{ "modelo": "PETALA", "cores": { "fundo": "#fff4f2", "papel": "#ffffff", "faixa": "#ffd9d6", "botao": "#d81e5b",
    "preco": "#b31248", "texto": "#33111f", "contorno": "#efcfcd", "abertura": "#2b0c1a" },
  "letra": "ITALIANA", "cantos": 18, "capaId": null, "logoId": null,
  "frase": "Dê flores que ninguém esquece", "apoio": null, "sobre": null, "versao": 4 }
```
Item de `GET /hortos`, só os números: `{ "produtos": 12, "pedidos": 40, "pedidosNoMes": 7, "vendasNoMes": 4 }`.
Resumo: `{ "noAr": 6, "pausados": 0, "pedidosRecebidos": 240, "pedidosNoMes": 31, "vendasNoMes": 18 }`.

**Modelos** (padrões ao criar horto e ao aceitar "as cores e a letra dele")

| Modelo | fundo | papel | faixa | botao | preco | texto | contorno | abertura | Letra | Cantos |
|---|---|---|---|---|---|---|---|---|---|---|
| `PETALA` | `#fff4f2` | `#ffffff` | `#ffd9d6` | `#d81e5b` | `#b31248` | `#33111f` | `#efcfcd` | `#2b0c1a` | `ITALIANA` | 18 |
| `MATA` | `#f3f6ea` | `#ffffff` | `#d5e6c4` | `#2c7a3f` | `#17552a` | `#132a1b` | `#d3dfc3` | `#0c2417` | `QUICKSAND` | 26 |
| `CORES` | `#fffaf0` | `#ffffff` | `#ffecb8` | `#3a2100` | `#3a2100` | `#2a1b0c` | `#ffe3a0` | `#ffc62e` | `GILDA` | 18 |
| `TRACO` | `#fbfcfb` | `#ffffff` | `#dcebee` | `#c53d1a` | `#a9330f` | `#16211d` | `#d5dfdc` | `#d9eef0` | `POIRET` | 26 |
| `NOITE` | `#0e0d15` | `#17151f` | `#d6ff5a` | `#ff4f8b` | `#d6ff5a` | `#f5f2ea` | `#34303f` | `#08070d` | `TILTNEON` | 10 |
| `RODA` | `#fff5fa` | `#ffffff` | `#ffd3e4` | `#d3165f` | `#00563c` | `#3a0a22` | `#ffc3da` | `#ff8fbe` | `SHRIKHAND` | 26 |

| Modelo | Frase inicial | Apoio inicial | `campoExtra` |
|---|---|---|---|
| `PETALA` | Dê flores que ninguém esquece | Buquês montados à mão, um por vez, com o cartão escrito do seu jeito. | `OCASIOES` |
| `MATA` | Traga o mato para casa | Plantas em vaso, prontas para viver com você. | `LUZ` |
| `CORES` | Que cor tem o seu dia? | Toque em uma cor. A gente mostra a flor. | `COR` |
| `TRACO` | Pouca flor, muito gesto | Hastes escolhidas uma a uma, para casas pequenas e dias grandes. | `null` |
| `NOITE` | Flores para depois do sol | Passe a luz pelo escuro. Achou uma flor? Toque nela. | `null` |
| `RODA` | Gira a flor, sai um buquê | Não sabe o que escolher? Deixe a flor decidir. | `null` |

**Contraste** (WCAG, limiar 0,04045, sem arredondar)
- `textoSobre(cor)` = entre `texto`, `papel` e `abertura`, o de maior contraste; no empate, vale essa ordem. Front e servidor usam a mesma conta.
- Mínimo **4,5** em todos os pares; cada falha marca o campo com 400 "Esta cor deixa o texto difícil de ler.":

| Campo | Par conferido |
|---|---|
| `cores.texto` | `texto` × `fundo` e `texto` × `papel` |
| `cores.faixa` | `textoSobre(faixa)` × `faixa` |
| `cores.botao` | `textoSobre(botao)` × `botao` |
| `cores.abertura` | `textoSobre(abertura)` × `abertura` |
| `cores.preco` | `preco` × `papel` |

- Título grande aceitaria 3, mas divide as cores com texto comum, então vale 4,5. `contorno` não leva texto.
- Preço nunca aparece sobre `fundo`, `faixa` ou `abertura`. Botão sobre a cor de abertura leva contorno ou outra cor: `botao` × `abertura` dá só 2,45 na RODA, 3,09 na MATA e 3,64 na PETALA.
- Cor fixa do desenho de um estilo (neon, amarelo da roda) fica no CSS dele, com o texto também fixo e conferido.

### 2.6 Fotos
`GET /midia/{id}/{tamanho}`:

| `tamanho` | Tipos | Maior lado |
|---|---|---|
| `pequena` | PRODUTO, CAPA | 480, JPEG |
| `media` | PRODUTO, CAPA | 800, JPEG com qualidade 0,72 (as outras, 0,82) |
| `grande` | PRODUTO, CAPA | 1.200, JPEG |
| `logo` | LOGO | 240, JPEG ou PNG |

- `media` nasceu com as lojas vivas. Foto enviada antes não tem esse arquivo: responder com a `grande`, sem erro.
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

### 3.5 Lojas vivas
O que muda ou se soma aos pacotes acima.

comum <- endereco <- seguranca <- midia <- admin
comum, endereco <- clube
comum, endereco, midia, clube <- produtos, pedidos      (pedidos também usa produtos)
```java
// comum.portas (add)
public enum Ocasiao { AMOR, MAE, ANIVERSARIO, DESCULPA, CASA }
public enum Luz { SOMBRA, CLARO, MANHA, PLENO }
public enum CorDaFlor { AMARELO, VERMELHO, AZUL, BRANCO, ROSA }
public record ProdutoPublico(long id, String nome, Categoria categoria, long precoCentavos, String descricao,
    String tamanho, String cuidados, String fotoId, boolean emFalta,
    List<Ocasiao> ocasioes, List<Luz> luz, CorDaFlor cor) {}
public interface PedidosDaLoja {
  Map<Long, Long> contar(Collection<Long> lojaIds);
  Map<Long, MesDaLoja> noMes(Collection<Long> lojaIds);   // loja ausente = zeros
}
public record MesDaLoja(long pedidos, long vendas) {}
// endereco
public enum CampoExtra { OCASIOES, LUZ, COR }
public enum Modelo { PETALA, MATA, CORES, TRACO, NOITE, RODA;
  /* letraPadrao(), cantosPadrao(), frasePadrao(), apoioPadrao(), campoExtra() */ }
CampoExtra campoExtra(long lojaId);                       // em Lojas; produtos não lê o visual
// clube: dono de clube e clube_tamanho
public enum TamanhoDoClube { P, M, G }
public enum RitmoDoClube { SEMANAL, QUINZENAL, MENSAL }
public interface Clubes {
  ClubePublico publico(long lojaId);                      // null se desligado ou sem tamanho
  Optional<ValorDoClube> valor(long lojaId, TamanhoDoClube t, RitmoDoClube r);
}
public record ValorDoClube(String nome, long centavos) {}
public final class CalculoDoClube { static long mensal(long preco, int descSemanal, int descQuinzenal, RitmoDoClube r); }
// pedidos
public enum PeriodoDoDia { MANHA, TARDE }
```
Controller `/api/painel/clube` no pacote `clube`; `/api/painel/pedidos/agenda` em `pedidos`. Os dois SET usam conversor no molde de `ConversorDiasSemana`, com lista vazia gravada como `''`. A carga de demonstração cria os seis hortos (regra em 4.5).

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
| V6 | `clube`, `clube_tamanho`; colunas em `loja_visual`, `produto` e `pedido` |
| V7 | `pedido.visto_em DATETIME(6) NULL`, preenchida com `criado_em` nos que já existem; índice `ix_pedido_visto (loja_id, visto_em, id)` |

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
-- V6
-- 1. modelo em três passos: ampliar, converter, remover
ALTER TABLE loja_visual
  MODIFY modelo ENUM('CAPA','VITRINE','REVISTA','PETALA','MATA','CORES','TRACO','NOITE','RODA') NOT NULL DEFAULT 'PETALA';
UPDATE loja_visual SET modelo = CASE modelo
  WHEN 'CAPA' THEN 'PETALA' WHEN 'VITRINE' THEN 'CORES' WHEN 'REVISTA' THEN 'MATA' ELSE modelo END;
ALTER TABLE loja_visual
  MODIFY modelo ENUM('PETALA','MATA','CORES','TRACO','NOITE','RODA') NOT NULL DEFAULT 'PETALA';
-- 2. letras e cor de abertura
ALTER TABLE loja_visual
  MODIFY letra ENUM('GILDA','CORMORANT','BELLOTA','ITALIANA','QUICKSAND','POIRET','TILTNEON','SHRIKHAND') NOT NULL DEFAULT 'GILDA',
  ADD COLUMN cor_abertura CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER cor_contorno;
UPDATE loja_visual SET cor_abertura = cor_texto;
ALTER TABLE loja_visual
  MODIFY cor_abertura CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL;
ALTER TABLE loja_visual DROP CHECK ck_visual_cores;
ALTER TABLE loja_visual ADD CONSTRAINT ck_visual_cores CHECK (
  REGEXP_LIKE(cor_fundo, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_papel, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_faixa, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_botao, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_preco, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_texto, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_contorno, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_abertura, '^#[0-9a-f]{6}\\z', 'c'));
-- 3. produto
ALTER TABLE produto
  ADD COLUMN ocasioes SET('AMOR','MAE','ANIVERSARIO','DESCULPA','CASA') NOT NULL DEFAULT '',
  ADD COLUMN luz SET('SOMBRA','CLARO','MANHA','PLENO') NOT NULL DEFAULT '',
  ADD COLUMN cor ENUM('AMARELO','VERMELHO','AZUL','BRANCO','ROSA') NULL;
-- 4. clube
CREATE TABLE clube (
  loja_id BIGINT NOT NULL, ativo BOOLEAN NOT NULL DEFAULT FALSE,
  desconto_semanal TINYINT NOT NULL DEFAULT 0, desconto_quinzenal TINYINT NOT NULL DEFAULT 0,
  versao INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_clube PRIMARY KEY (loja_id),
  CONSTRAINT fk_clube_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_clube_descontos CHECK (desconto_semanal BETWEEN 0 AND 30 AND desconto_quinzenal BETWEEN 0 AND 30)
) ENGINE=InnoDB;
CREATE TABLE clube_tamanho (
  loja_id BIGINT NOT NULL, tamanho ENUM('P','M','G') NOT NULL, nome VARCHAR(30) NOT NULL,
  apoio VARCHAR(40) NULL, preco_centavos BIGINT NOT NULL,
  CONSTRAINT pk_clube_tamanho PRIMARY KEY (loja_id, tamanho),
  CONSTRAINT fk_tamanho_clube FOREIGN KEY (loja_id) REFERENCES clube (loja_id),
  CONSTRAINT ck_tamanho_preco CHECK (preco_centavos BETWEEN 100 AND 200000)
) ENGINE=InnoDB;
-- 5. pedido
ALTER TABLE pedido
  ADD COLUMN periodo ENUM('MANHA','TARDE') NULL,
  ADD COLUMN clube_tamanho ENUM('P','M','G') NULL,
  ADD COLUMN clube_ritmo ENUM('SEMANAL','QUINZENAL','MENSAL') NULL,
  ADD COLUMN clube_nome VARCHAR(30) NULL,
  ADD COLUMN clube_centavos BIGINT NULL,
  ADD CONSTRAINT ck_pedido_clube CHECK (
    (clube_tamanho IS NULL AND clube_ritmo IS NULL AND clube_nome IS NULL AND clube_centavos IS NULL)
    OR (clube_tamanho IS NOT NULL AND clube_ritmo IS NOT NULL AND clube_nome IS NOT NULL
        AND clube_centavos IS NOT NULL AND clube_centavos BETWEEN 100 AND 800000)),
  ADD INDEX ix_pedido_data (loja_id, data_desejada);
```
- **Visual antigo:** só `modelo` muda e `cor_abertura` recebe `cor_texto`. Cores, letra, cantos, frase, capa e logo ficam como estavam. O banco confere só o formato das cores, não o contraste: visual antigo entre 3 e 4,5 continua no ar, e o editor pede a correção no próximo "Salvar".
- `CHECK` com valor nulo passa no MySQL, por isso os `IS NULL` e `IS NOT NULL` explícitos.
- `clube_centavos` mínimo de 100: a menor assinatura possível é a mensal de 100.
- `periodo` obrigatório é regra do servidor; no banco é nulo só nos pedidos anteriores.
- DDL no MySQL não tem rollback: se a V6 parar no meio, voltar pelo backup feito antes de publicar.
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
4. lê os produtos e, se houver, a assinatura (`Clubes.valor`); confere tudo; qualquer conflito -> 409 e rollback
5. INSERT pedido (numero = proximo_pedido, periodo e os quatro campos do clube) e INSERT itens (pode ser nenhum)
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

### 4.5 Carga de demonstração (só perfil `demo`)
- Seis endereços: `ateliepetala` PETALA, `hortodovale` MATA, `flordeexemplo` CORES, `linhaecaule` TRACO, `jasmimdanoite` NOITE, `donagira` RODA. Cria só os que faltam.
- Em um dos três antigos, põe visual, produtos que faltam pelo nome e clube **só se `cor_abertura = cor_texto`** (marca de linha recém-convertida). Assim, reiniciar não desfaz mudança feita no admin.
- Nunca apaga nem toca em outro endereço.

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
- `sitemap.xml`, só na loja ativa: `/`, `/privacidade` e `/p/{id}`. `/produto/{id}` é apelido: o front troca por `/p/{id}`. Pausada, 503. Outros contextos, 404.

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
- **`main.tsx` e `loja/` não importam `marca.ts`.** `main.tsx` e `painel/` não importam `tema/estilos` nem `loja/`: o painel usa um tema neutro só. `peso.mjs` falha se isso acontecer.
- Cada estilo é um `import()` próprio, escolhido por `visual.modelo`.
- `/_dev` fica em `src/config/dev/`, importado em `main.tsx` dentro de `if (import.meta.env.DEV)`, e some do build.
- Link do painel e prévia do endereço: derivar de `location.host`, tirando `admin.` ou `www.`.
- Em `vite:preloadError`, recarregar uma única vez: depois de publicar, os pedaços antigos não existem mais.

## 6. TypeScript

### 6.1 `frontend/src/api/tipos.ts`
O arquivo é a fonte; não há cópia aqui.
`urlFoto(id, tamanho)` monta `/midia/${id}/${tamanho}`. Todo `endereco` vem com `https://`; a tela tira.

### 6.2 Chaves do TanStack Query (`api/chaves.ts`)
```ts
export const chaves = {
  eu: ['eu'], loja: ['loja'], produtos: ['painel', 'produtos'],
  pedidos: (p: Periodo) => ['painel', 'pedidos', p], pedidosTodos: ['painel', 'pedidos'],
  agenda: ['painel', 'pedidos', 'agenda'], pedidosComAssinatura: ['painel', 'pedidos', 'assinatura'],
  pedidosDoDia: (dia: string, ate?: string) => ['painel', 'pedidos', 'dia', dia, ate ?? dia], clube: ['painel', 'clube'],
  pedidosNovos: ['painel', 'novos'],                           // fora de 'pedidos': invalidar a lista não a refaz
  atendimento: ['painel', 'atendimento'], link: ['painel', 'link'],
  hortos: ['admin', 'hortos'], horto: (id: number) => ['admin', 'horto', id],
} as const;
```

| Ação | Efeito |
|---|---|
| produto salvo, à venda, excluído | atualiza `produtos`; invalida `link` |
| status do pedido | muda na hora em todas as listas e volta se falhar; no fim invalida `pedidosTodos` (inclui agenda) |
| clube salvo | `setQueryData` com a resposta |
| atendimento | `setQueryData` com a resposta |
| visual | troca só `visual` em `horto(id)`; invalida `hortos` |
| domínio | troca só `dominio` e `endereco` em `horto(id)`; invalida `hortos` |
| entrar, sair, 401 | `queryClient.clear()` |

- Repetir sozinho só em leitura, 1 vez, em falha de rede ou 5xx; nunca em 4xx nem em gravação. `pedidos` usa `useInfiniteQuery` com `antesDe`.
- `loja` atualiza ao abrir `/lista` e ao voltar à aba.
- `api/cliente.ts` trata em um lugar só: 401 → `/entrar`; `LOJA_SUSPENSA` → `/entrar` com a mensagem; `TROCAR_SENHA` → `/trocar-senha`; CSRF.
- `lista:v1` = `{salvaEm, chave, itens, clube?: {tamanho, ritmo, vistoCentavos}, envio?: {data, periodo, modalidade}}`. Ler formato antigo sem erro. `favoritas:v1` = ids, até 100. Nome, telefone, endereço, cartão e texto da mensagem ficam só na memória da aba.

### 6.3 Estrutura da loja

#### C1. O que cada estilo implementa (`loja/comum/contrato.ts`)
```ts
export interface PropsDaPagina { loja: LojaDaPagina; previa: boolean }
export interface DefinicaoDoEstilo {
  /** Herói, ideia própria, <Grade>, <Clube> e sobre. Sem Topo, Rodape, janelas nem canvas. */
  Pagina: ComponentType<PropsDaPagina>
  /** Só o desenho. Quem controla tempo, toque e marca da aba é vivo/Abertura. */
  abertura: { Desenho: ComponentType<{ nome: string }>; duracaoMs: number } | null   // até 2000
  voo?: Voo                                                    // sem ele, "foto voa"
  petalas: { cores: readonly string[]; forma: 'petala' | 'folha' | 'brilho'; fundo: boolean }
  navegacao: readonly { rotulo: string; alvo: string }[]       // alvo = id de seção
  textos: { cenaTitulo: string; cenaApoio: string; clubeTitulo: string; clubeApoio: string }
  /** Só o desenho do rodapé, sem texto nem link. O conteúdo é de comum/Rodape; a composição, do CSS do estilo. */
  enfeiteDoRodape?: ComponentType
}
// estilos/<x>/index.tsx
export default { ... } satisfies DefinicaoDoEstilo
```
`LojaDaPagina` (em `loja/filtro.ts`) ganha `clube: ClubePublico | null`.

Regras para B e C:
- CSS todo dentro de `[data-estilo="petala"]` (o próprio nome). Nada em `:root`, `html` ou `body`; `@keyframes` com prefixo do estilo. A prévia do admin carrega vários estilos no mesmo documento.
- Usar só as variáveis do tema; cor fixa apenas com par de texto fixo.
- Nada de `requestAnimationFrame`, `setInterval`, `localStorage` ou `fetch` no estilo. Animação contínua só por `ritmo`.
- Usar `elemento.ownerDocument.defaultView`, nunca `window` ou `document` globais, para funcionar na prévia.
- Lógica comum que faltar é pedida ao Frontend A, não copiada.

#### C2. `loja/index.tsx`
Faz: consulta da loja, tema, `import()` do estilo pelo `modelo`, rotas, `Topo`, `Rodape`, janelas, canvas e abertura.
```ts
export function useLoja(): {
  loja: LojaDaPagina
  previa: boolean
  abrirProduto(id: number): void
  porNaSacola(produto: ProdutoPublico, quantidade: number, origem?: Element | null): void
  porAssinatura(tamanho: TamanhoDoClube, ritmo: RitmoDoClube, origem?: Element | null): void
  abrirSacola(): void
  abrirFavoritas(): void
  chuva(x: number, y: number, quantidade: number): void
}
```
| Endereço | Comportamento |
|---|---|
| `/` | página do estilo |
| `/p/:id` | página do estilo com a janela do produto. Voltar fecha. Aberta direto, fechar vai a `/` com `replace`. Produto inexistente: aviso e `/` |
| `/produto/:id` | troca por `/p/:id` com `replace` |
| `/lista` | página do estilo com a sacola aberta |
| `/pronto` | cena de compra, se houver pedido em memória; senão, `/` |
| `/privacidade`, 404 | páginas próprias |

- A `Pagina` fica montada nos quatro primeiros casos. `useFocoNoTitulo` só age em troca de página de verdade, não ao abrir janela.
- Estilo que falha ao carregar: vale o `vite:preloadError` atual e, se repetir, `EstiloNeutro`. A loja nunca fica em branco.

#### C3. `loja/comum`
```ts
Grade(p: { produtos: readonly ProdutoPublico[]; titulo?: string; comFiltro?: boolean })
JanelaDoProduto(p: { produto: ProdutoPublico; aoFechar(): void })
Topo(p: { navegacao: DefinicaoDoEstilo['navegacao'] })          // sacola e favoritas com contagem
Rodape()                                                         // "Parar animações", privacidade
Janela(p: { aberta: boolean; titulo: string; lado?: 'centro' | 'direita'; aoFechar(): void; children: ReactNode })
avisarNaLoja(texto: string): void                                // popover acima do <dialog>, role=status
EstiloNeutro: DefinicaoDoEstilo
// util/armazenamento.ts (também usado pelo painel): falha vira memória, nunca erro
ler(area: 'local' | 'aba', chave: string): string | null
gravar(area: 'local' | 'aba', chave: string, valor: string): boolean
apagar(area: 'local' | 'aba', chave: string): void
// secoes.ts, puro
opcoesDaSecao(produtos, campo: CampoExtra): { valor: string; produtos: ProdutoPublico[] }[]  // só à venda; menos de 2 = []
maisNovos(produtos, quantos: number): ProdutoPublico[]
paraRoda(produtos): ProdutoPublico[]     // 8; 4 a 7 repete; menos de 4 = [] (mostra foto)
paraMural(produtos): ProdutoPublico[]    // 6; 2 a 5 repete; menos de 2 = [] (mostra capa)
```
`Janela` usa `<dialog>` nativo com `showModal()`: devolve o foco, fecha com Esc e toque fora. O Radix continua só no painel e no admin.

#### C4. `loja/vivo`
```ts
// ritmo.ts: o único requestAnimationFrame
export type Passo = (dtMs: number, agora: number) => boolean     // false = dorme até acordar()
export function registrar(passo: Passo): { acordar(): void; parar(): void }
// Para com aba escondida ou sem passo ativo. dt limitado a 50 ms. Fora da tela, quem registrou devolve false.

// modoLeve.ts
export type Movimento = 'cheio' | 'leve' | 'parado'
export function useMovimento(): Movimento
export function movimentoAgora(): Movimento
export function escolherMovimento(escolha: 'ligado' | 'parado'): void   // botão do rodapé; grava movimento:v1
// Ordem: botão > aparelho; o modo leve vale por cima de 'ligado'. Nunca liga sozinho.
// Escreve data-movimento="cheio|leve|parado" no <html> da loja antes de montar, e a cada mudança.
// O CSS da loja usa esse atributo, nunca @media (prefers-reduced-motion). Painel e admin não têm o atributo e
// seguem o aparelho. O <html> do quadro da prévia leva sempre 'parado'.
export function contarQuadro(dtMs: number): void                 // chamado só por ritmo.ts
// 'parado': botão, ou prefers-reduced-motion sem escolha no botão. 'leve': reduced-data, saveData, deviceMemory <= 2,
// ou média < 45 qps em 2 janelas seguidas de 1 s COM animação. Vale até fechar a aba.

// usePetalas.ts
export function usePetalas(canvas: RefObject<HTMLCanvasElement | null>, config: {
  cores: readonly string[]; forma: 'petala' | 'folha' | 'brilho'; fundo: boolean; cena?: boolean
}): { chuva(x: number, y: number, quantidade: number): void }
// Máximo 60 (computador) e 24 (celular); na cena, 32 e 16. Densidade até 1,5. Acima do limite, reaproveita.

// vooAteSacola.ts
export interface PropsDoVoo { origem: DOMRect; destino: DOMRect; foto: string | null; camada: HTMLElement; sinal: AbortSignal }
export type Voo = (p: PropsDoVoo) => Promise<void>
export function vooAteSacola(p: { origem: Element; destino: Element; foto: string | null; voo?: Voo }): void
// Não devolve espera: o item já entrou. O voo novo aborta o anterior; a camada é removida ao terminar ou abortar.
// 'leve': só pulso na sacola. 'parado': nada.

// Abertura.tsx
export function Abertura(p: { nome: string; definicao: DefinicaoDoEstilo['abertura'] }): ReactNode
// Uma vez por aba. aria-hidden, pointer-events: none; um toque em qualquer lugar a encerra SEM perder o clique.
// 300 ms no modo leve; nada em 'parado' ou se já aconteceu. Página montada e legível por baixo.

// CenaDeCompra.tsx
export function CenaDeCompra(p: { titulo: string; apoio: string; linkDoWhatsapp: string;
  fotos: readonly (string | null)[]; aoVoltar(): void }): ReactNode
// O link existe desde o primeiro quadro, fora da camada animada.

// Coracao.tsx
export function Coracao(p: { produtoId: number; nome: string; className?: string }): ReactNode
// aria-pressed; oito pétalas só ao marcar; toques seguidos cancelam a anterior.
```

#### C5. `loja/sacola`
```ts
// estado.ts
export interface EstadoDaSacola {
  chave: string; itens: readonly ItemDaLista[]; clube: ClubeEscolhido | null
  envio: { data: string; periodo: PeriodoDoDia | ''; modalidade: Modalidade }
}
export function useSacola(): EstadoDaSacola & {
  unidades: number; totalCentavos: number
  colocar(p: ProdutoPublico, quantidade: number): 'colocado' | 'maximo' | 'cheia'
  mudarQuantidade(produtoId: number, quantidade: number): void
  escolherClube(c: ClubeEscolhido | null): void
  mudarEnvio(e: Partial<EstadoDaSacola['envio']>): void
  esvaziar(): void
}
// dados de quem compra: variável de módulo, nunca armazenamento
export interface DadosDaCompra {
  nome: string; telefone: string; outraPessoa: boolean; nomeRecebe: string; telefoneRecebe: string
  rua: string; numero: string; bairro: string; cidade: string; complemento: string; referencia: string; cartao: string
}
// validacao.ts
export type CampoDaCompra = keyof DadosDaCompra | 'data' | 'periodo' | 'modalidade'
export function validar(d: DadosDaCompra, envio: EstadoDaSacola['envio'], loja: LojaPublica): Partial<Record<CampoDaCompra, string>>
export const ORDEM_DOS_CAMPOS: readonly CampoDaCompra[]          // foco no primeiro com erro
// mensagem.ts
export function montarMensagem(nomeDaLoja: string, pedido: PedidoCriado, dados: DadosDaCompra): string
export function linkDoWhatsapp(whatsapp: string, mensagem: string): string
// telas
Sacola(p: { aoFechar(): void })      // passos: itens -> Entrega -> Conferir
Entrega(p: { erros; aoConferir(): void; aoVoltar(): void })
Conferir(p: { aoEnviar(): void; ocupado: boolean; erro: string | null; aoVoltar(): void })
```
- Reaproveitar `loja/lista.ts` (`conferir`, `colocar`, `novaChave`) e `loja/pedido.ts` (`aplicarConflito`, `erroDaData`, `modalidadesDaLoja`).
- **Envio:** POST; 200 ou 201 guarda o pedido em memória, esvazia a sacola e vai a `/pronto`. Erro ou 409: nada se perde. 409 atualiza a loja, avisa cada mudança com valor antigo e novo e volta a "Conferir". Assinatura `INDISPONIVEL` sai da sacola com aviso.
- **WhatsApp:** `<a href target="_blank" rel="noopener noreferrer">`, só no toque.
- **Limites (add; a simulação não tem):** rua 120, número 20, bairro 80, cidade 80, complemento 60, referência 120.

Mensagem, nesta ordem (linha sem valor não sai):
```
Pedido 12 - Flor de Exemplo
Olá! Quero fazer este pedido:

2x Peônias com eucalipto - R$ 438,00
Assinatura Média, toda semana (4 entregas por mês) - R$ 428,40 por mês
Total: R$ 866,40 + entrega

Comprador: ...
Quem recebe: ...
Entregar em: rua, número, complemento, bairro, cidade      (ou "Vou retirar na loja")
Referência: ...
Dia: 12/01/2027, manhã
Cartão: "..."
```
Sem "+ entrega" na retirada. Caracteres de controle saem; só o cartão mantém a quebra de linha, porque vale o que está no painel, não o texto. Acima de 6.000 caracteres codificados, os últimos itens viram "e mais N itens"; total e endereço nunca mudam. Só se ainda passar, o cartão é cortado, com aviso em "Conferir".

#### C6. `favoritas` e `clube`
```ts
export function useFavoritas(): { ids: readonly number[]; tem(id: number): boolean; alternar(id: number): 'marcou' | 'desmarcou' | 'cheia' }
export function semExcluidas(ids: readonly number[], produtos: readonly ProdutoPublico[]): number[]   // só com a loja já carregada
Favoritas(p: { aoFechar(): void })
export function calcularClube(precoCentavos: number, desconto: number): { entregaCentavos: number }   // arredondamento
export function valorDoClube(clube: ClubePublico, tamanho: TamanhoDoClube, ritmo: RitmoDoClube):
  { entregaCentavos: number; entregas: 1 | 2 | 4; mensalCentavos: number } | null
Clube(p: { titulo: string; apoio: string })      // nada se loja.clube for nulo
```
O painel também mostra o valor mensal, mas não pode importar `loja/`. Por isso a conta fica em **`util/clube.ts`**, e `loja/clube/calculo.ts` só reexporta.

#### C7. Prévia do admin (`loja/PreviaDaLoja.tsx`)
```ts
export function PreviaDaLoja(p: { loja: LojaDaPagina; largura: 390 | 1280; altura: number }): ReactNode
```
- A loja de verdade é desenhada por `createPortal` em um `<iframe>` **sem `src`**, com cópia das folhas de estilo do documento e `transform: scale`. Assim as medidas de tela, `vw`, `svh` e `position: fixed` valem para o quadro.
- `previa: true` desliga rede, rotas, abertura, laço, canvas, voo e armazenamento; o conteúdo fica `inert` e o quadro tem `title` e `tabIndex={-1}`. `useMovimento()` devolve `'parado'` lá dentro.
- Produtos: `produtosPrevia`; vazio, os 6 de exemplo.
- **Não verificado:** a CSP não tem `frame-src`. Um quadro sem `src` não deve navegar nem ser bloqueado, mas é preciso conferir no build de produção, na onda 2. Plano B: contêiner com `transform`, `contain` e `@container`. Não afrouxar a CSP.

#### C8. Carga, CSP, tema e peso
- `loja/estilos/registro.ts`: `Record<Modelo, () => Promise<{ default: DefinicaoDoEstilo }>>`, seis `import()` literais. O `import()` cabe em `script-src 'self'`; as letras, em `font-src 'self'`.
- O `import()` começa assim que a resposta da loja chega. Se o maior conteúdo passar de 2,5 s, plano B: o servidor põe `modulepreload` do estilo e `preload` da capa no HTML, **só no contexto LOJA**.
- `tema/estilos.ts`: padrões dos seis (tabela A4), nome e miniatura. Só `loja/` e `admin/` importam. `tema/letras` sai de `main.tsx`; cada letra carrega com o estilo ou no editor. Quicksand passa a ter 500, 600 e 700. Caveat só dentro de `estilos/petala`.
- `tema/contraste.ts`: `textoSobre(cor, cores)` e `avaliarLeitura(cores): Partial<Record<keyof Cores, 'ruim'>>`. O tema gera `--texto-botao`, `--texto-faixa` e `--texto-abertura`.
- **`peso.mjs`**: base da loja + estilo mais pesado ≤ 170 KB; cada estilo (JS + CSS próprios) ≤ 25 KB gzip; falha se o painel alcançar `tema/estilos` ou `loja/`.
- **O orçamento é apertado:** no `dist` de 29/12 a loja soma 138,8 KB. Sobram 31,2 KB para motor, sacola, clube, favoritas e estilo, menos o que sair das telas antigas. O maior alvo é o pedaço `Preco` (54,4 KB): conferir o que vai junto com ele.

#### C9. Dono por arquivo e onda
| Arquivos | Onda 2 | Onda 3 |
|---|---|---|
| `api/tipos.ts`, `docs/contratos.md`, `.github/`, `infra/ensaio/ensaiar.sh` | orquestrador | orquestrador |
| `package.json` e lock, `peso.mjs`, `ritmo.mjs`, `vite.config.ts`, `vitest.setup.ts`, `index.html`, `src/main.tsx`, `src/estilos/*.css`, `tema/`, `sistema/`, `api/{chaves,publico,consultas}.ts` | Frontend A | A, se pedirem |
| `loja/` fora de `estilos/` (inclui `PreviaDaLoja`, `dadosDeTeste.ts`) | Frontend A | A, se pedirem |
| `loja/estilos/registro.ts` | Frontend A | ninguém |
| `loja/estilos/{petala,mata,cores}/` | A (provisórios) | Frontend B |
| `loja/estilos/{traco,noite,roda}/` | A (provisórios) | Frontend C |
| `componentes/`, `config/` (com `dev/Pecas.tsx`), `util/` | Frontend A | Frontend D; B e C pedem |
| `painel/`, `admin/`, `gestao/`, `api/{painel,admin}.ts` | A, só para compilar | Frontend D |
| `e2e/` | A, só tipos de `apoio.ts` e `fluxos.spec.ts` | QA na onda 4 |
| `db/migration/`, `infra/banco/`, `MigrationsTest.java` | Banco | — |
| resto de `backend/`, com `application.yml`, `demo/`, `db/demo/` | Backend | — |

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
| 20 | Jackson 3 ignora campo desconhecido por padrão | Ligar a recusa (seção 0) e testar todas as entradas e `hortos.json` |
| 21 | Aviso do Sonner fica atrás de `<dialog>` aberto | A loja usa aviso próprio |
| 22 | O jsdom do projeto não tem `showModal` | Complemento em `vitest.setup.ts` |

**Privacidade**: nenhuma tabela ou log recebe IP, nome, telefone, endereço ou cartão de quem compra. Eles existem só na memória da aba e na mensagem que a própria pessoa envia. O endereço `wa.me` com o texto é montado no navegador, sem passar pelo servidor da loja; ao abrir, o texto vai para o WhatsApp e pode ficar no histórico do navegador, e a página de privacidade diz isso.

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

## Vendas

Release 1 (1.1.0) em detalhe; 2 e 3 resumidas em V7 e V8. "MP" = Mercado Pago. Mudam seções anteriores: 1.2 e 1.3 (rota do aviso e 64 KB), 2.1 (erros), 2.2 (`Eu`) e 3.3 (`Lojas`). "Assinatura" aqui é a mensalidade do horto; a de flores é `clube`.

### V1. Banco: `V8__planos_e_mensalidade.sql`
```sql
CREATE TABLE plano (
  codigo ENUM('BASICO','VENDAS','COMPLETO') NOT NULL,
  preco_centavos BIGINT NOT NULL,
  versao INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_plano PRIMARY KEY (codigo),
  CONSTRAINT ck_plano_preco CHECK (preco_centavos BETWEEN 100 AND 1000000)
) ENGINE=InnoDB;
INSERT INTO plano (codigo, preco_centavos) VALUES ('BASICO', 9900), ('VENDAS', 19900), ('COMPLETO', 34900);

-- proximo_vencimento é o da primeira mensalidade ainda não paga, sempre de 1 a 28.
CREATE TABLE assinatura (
  loja_id BIGINT NOT NULL,
  plano ENUM('BASICO','VENDAS','COMPLETO') NOT NULL,
  preco_centavos BIGINT NOT NULL,
  status ENUM('CORTESIA','AGUARDANDO','EM_DIA','ATRASADA','FECHADA','CANCELADA') NOT NULL,
  cortesia_ate DATE NULL,
  proximo_vencimento DATE NOT NULL,
  mp_assinatura_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  mp_situacao ENUM('PENDENTE','AUTORIZADA','PAUSADA','CANCELADA') NULL,
  mp_valor_centavos BIGINT NULL,
  mp_conferida_em DATETIME(6) NULL,
  versao INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_assinatura PRIMARY KEY (loja_id),
  CONSTRAINT uk_assinatura_mp UNIQUE (mp_assinatura_id),
  CONSTRAINT fk_assinatura_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_assinatura_preco CHECK (preco_centavos BETWEEN 100 AND 1000000),
  CONSTRAINT ck_assinatura_dia CHECK (DAYOFMONTH(proximo_vencimento) <= 28),
  CONSTRAINT ck_assinatura_cortesia CHECK (
    (status <> 'CORTESIA' OR cortesia_ate IS NOT NULL)
    AND (cortesia_ate IS NULL OR cortesia_ate < proximo_vencimento)),
  CONSTRAINT ck_assinatura_mp CHECK (
    (mp_assinatura_id IS NULL AND mp_situacao IS NULL AND mp_valor_centavos IS NULL)
    OR (mp_assinatura_id IS NOT NULL AND mp_situacao IS NOT NULL AND mp_valor_centavos IS NOT NULL)),
  INDEX ix_assinatura_vencimento (status, proximo_vencimento)
) ENGINE=InnoDB;

CREATE TABLE cobranca (
  id BIGINT NOT NULL AUTO_INCREMENT,
  loja_id BIGINT NOT NULL,
  competencia CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  valor_centavos BIGINT NOT NULL,
  vencimento DATE NOT NULL,
  status ENUM('ABERTA','PAGA','FALHOU','CANCELADA') NOT NULL DEFAULT 'ABERTA',
  forma ENUM('MERCADO_PAGO','MANUAL') NULL,
  mp_pagamento_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  recebido_centavos BIGINT NULL,
  pago_em DATETIME(6) NULL,
  alerta ENUM('VALOR_DIFERENTE','ADIANTADA') NULL,
  criada_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_cobranca PRIMARY KEY (id),
  CONSTRAINT uk_cobranca_competencia UNIQUE (loja_id, competencia),
  CONSTRAINT uk_cobranca_mp UNIQUE (mp_pagamento_id),
  CONSTRAINT fk_cobranca_assinatura FOREIGN KEY (loja_id) REFERENCES assinatura (loja_id),
  CONSTRAINT ck_cobranca_competencia CHECK (REGEXP_LIKE(competencia, '^20[0-9]{2}-(0[1-9]|1[0-2])\\z')),
  CONSTRAINT ck_cobranca_valor CHECK (valor_centavos BETWEEN 100 AND 1000000),
  CONSTRAINT ck_cobranca_paga CHECK (
    (status = 'PAGA' AND pago_em IS NOT NULL AND forma IS NOT NULL AND recebido_centavos IS NOT NULL)
    OR (status <> 'PAGA' AND pago_em IS NULL AND forma IS NULL)),
  INDEX ix_cobranca_status (status, vencimento)
) ENGINE=InnoDB;

-- Só o que indica a consulta a fazer; o corpo do aviso não é guardado.
CREATE TABLE notificacao_mp (
  id BIGINT NOT NULL AUTO_INCREMENT,
  mp_evento VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tipo VARCHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  recurso VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  mp_usuario VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
  recebida_em DATETIME(6) NOT NULL,
  processada_em DATETIME(6) NULL,
  tentativas INT NOT NULL DEFAULT 0,
  proxima_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_notificacao_mp PRIMARY KEY (id),
  CONSTRAINT uk_notificacao_evento UNIQUE (mp_evento),
  INDEX ix_notificacao_fila (processada_em, proxima_em)
) ENGINE=InnoDB;

-- chave impede aviso repetido, com ou sem pedido. destino e dados são apagados quando o envio termina.
CREATE TABLE aviso_email (
  id BIGINT NOT NULL AUTO_INCREMENT,
  loja_id BIGINT NOT NULL,
  pedido_id BIGINT NULL,
  tipo VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  chave VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  destino VARCHAR(160) NULL,
  dados JSON NULL,
  status ENUM('PENDENTE','ENVIANDO','ENVIADO','FALHOU','DESCARTADO') NOT NULL DEFAULT 'PENDENTE',
  tentativas INT NOT NULL DEFAULT 0,
  proxima_em DATETIME(6) NOT NULL,
  vence_em DATETIME(6) NOT NULL,
  criado_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_aviso_email PRIMARY KEY (id),
  CONSTRAINT uk_aviso_chave UNIQUE (chave),
  CONSTRAINT fk_aviso_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT fk_aviso_pedido FOREIGN KEY (pedido_id) REFERENCES pedido (id),
  CONSTRAINT ck_aviso_destino CHECK (status NOT IN ('PENDENTE','ENVIANDO') OR destino IS NOT NULL),
  INDEX ix_aviso_fila (status, proxima_em)
) ENGINE=InnoDB;

CREATE TABLE trava_tarefa (
  nome VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  dono CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ate DATETIME(6) NOT NULL,
  CONSTRAINT pk_trava_tarefa PRIMARY KEY (nome)
) ENGINE=InnoDB;
INSERT INTO trava_tarefa (nome, ate) VALUES ('mensalidade', '2000-01-01'), ('conferencia-mp', '2000-01-01'),
  ('avisos-mp', '2000-01-01'), ('emails', '2000-01-01');

-- Fechada por falta de pagamento. Independe de status, que é a pausa feita à mão.
ALTER TABLE loja ADD COLUMN fechada_em DATETIME(6) NULL;

-- Hortos que já existem: Básico, com cortesia de 30 dias contando hoje (São Paulo, UTC-3). Vencimento em 29, 30
-- ou 31 passa para o dia 1 seguinte, e a cortesia vai até a véspera.
INSERT INTO assinatura (loja_id, plano, preco_centavos, status, cortesia_ate, proximo_vencimento)
SELECT v.id, 'BASICO', 9900, 'CORTESIA', v.vence - INTERVAL 1 DAY, v.vence
FROM (SELECT d.id, IF(DAYOFMONTH(d.dia) > 28, LAST_DAY(d.dia) + INTERVAL 1 DAY, d.dia) AS vence
      FROM (SELECT id, DATE(UTC_TIMESTAMP() - INTERVAL 3 HOUR) + INTERVAL 30 DAY AS dia FROM loja) d) v;
```
- **Permissões:** nada muda em `permissoes.sh`. Ele lê a lista de tabelas depois das migrations e já inclui as novas; `contar.sh` também. Conferir no ensaio.
- **Trava por tabela, com prazo**, porque `GET_LOCK` prenderia uma das 10 conexões do banco enquanto o MP ou o e-mail respondem. Pegar: `UPDATE trava_tarefa SET dono = ?, ate = ? WHERE nome = ? AND ate <= ?` (1 linha = conseguiu). Soltar: `ate = agora` com o mesmo `dono`. Se o prazo vencer no meio, a trava por linha ainda protege.
- **Horto novo:** `Lojas.criar` publica `LojaCriada(lojaId)`; `planos` ouve com `@EventListener`, **na mesma transação**, e grava Básico, preço atual do plano e cortesia de 30 dias. Vale para admin e demonstração. A tarefa `mensalidade` cria a linha que faltar (horto criado por versão antiga depois de uma volta).
- Voltar para a 1.0 depois da V8 funciona: ela ignora as tabelas novas, mas também ignora `fechada_em`, e loja fechada reabre.

### V2. Estados

**Princípio:** cada pagamento aprovado paga a cobrança aberta; sem aberta, paga o próximo vencimento. Há no máximo uma aberta, sempre a de `proximo_vencimento`. Datas em São Paulo, pelo `Relogio`.

`dias = hoje - proximo_vencimento`. O status sai de uma função pura, na ordem:

| # | Condição | Status |
|---|---|---|
| 1 | dono encerrou | `CANCELADA`, até nova cortesia ou pagamento à mão |
| 2 | `dias >= 5` e nenhum bloqueio (abaixo), ou já `FECHADA` com `dias >= 0` | `FECHADA` |
| 3 | `dias >= 1`, ou `dias = 0` com cobrança `FALHOU` | `ATRASADA` |
| 4 | `hoje <= cortesia_ate` | `CORTESIA` |
| 5 | já pagou alguma vez | `EM_DIA` |
| 6 | senão (dia 0 da primeira cobrança) | `AGUARDANDO` |

**Bloqueios do fechamento** (fica `ATRASADA` e tenta na rodada seguinte):
- o aviso do dia 4 não foi criado em dia anterior (servidor parado, cópia restaurada, cobrança recém-ligada);
- cobrança automática `AUTORIZADA` e o MP não foi consultado com sucesso hoje;
- cobrança aberta (`ABERTA` ou `FALHOU`) com `VALOR_DIFERENTE`, até o dono resolver.

**Dias.** Exemplo: horto criado em 05/01/2027.

| `dias` | Data | O que acontece |
|---|---|---|
| — | 03/02 | 30º dia: último da cortesia (`cortesia_ate`) |
| -3 | 01/02 | cria a cobrança `ABERTA` com o preço do momento; e-mail "vence em 3 dias" |
| 0 | 04/02 | 31º dia: vencimento. Sem cobrança automática: e-mail "vence hoje". Com ela: e-mail só se o MP recusar |
| 1 | 05/02 | `ATRASADA` e faixa no painel. Com cobrança automática sem confirmação, sai agora o e-mail do dia 0 |
| 2 | 06/02 | e-mail |
| 4 | 08/02 | e-mail: "a loja fecha amanhã" |
| 5 | 09/02, 00:00 | `FECHADA` na primeira rodada, até 00:05 |

- Mesma tabela para fim de cortesia, cobrança recusada e cobrança automática desligada.
- E-mail sai a partir das 9h. Só vale a etapa mais recente: servidor parado do dia -3 ao 2 manda apenas a do dia 2. Chave `mensalidade:{cobrancaId}:{etapa}`; vence no começo da etapa seguinte. Com `VALOR_DIFERENTE` na cobrança aberta, não cria e-mail e descarta os pendentes dela.
- **Dias 29 a 31:** `ajustar(d)` = d até o dia 28; senão, dia 1 do mês seguinte. Horto criado em 30/12/2026: 30 dias depois é 29/01, vence em 01/02 e a cortesia vai até 31/01. Próximo vencimento = `ajustar(vencimento + 1 mês)`; como nunca passa de 28, o dia não muda. `competencia` = mês do vencimento.

**Cobrança**

| De | Evento | Para |
|---|---|---|
| — | `dias >= -3`, ou pagamento sem cobrança aberta | `ABERTA` |
| `ABERTA`, `FALHOU` | aprovado com valor e moeda certos | `PAGA`; avança o vencimento |
| `ABERTA`, `FALHOU` | aprovado com outro valor ou moeda | não muda; guarda `mp_pagamento_id`, `recebido_centavos` e `VALOR_DIFERENTE` |
| `ABERTA` | recusado, cobrança em nova tentativa (`recycling`) ou cancelada no MP | `FALHOU` (ainda pode virar `PAGA`) |
| `ABERTA`, `FALHOU` | pagamento à mão | `PAGA`, `MANUAL` (ou `MERCADO_PAGO`, ao aceitar valor diferente) |
| `ABERTA`, `FALHOU` | cortesia nova ou contrato encerrado | `CANCELADA` |
| `CANCELADA` | novo vencimento na mesma competência | `ABERTA`, a mesma linha com valor e data novos |

- `processed` no MP não é aprovado: vale `payment.status`. `approved` paga; `rejected` e `cancelled` falham; o resto não muda nada. Recusa só vale se a data do débito for a partir de 3 dias antes do vencimento da cobrança aberta.
- Pagamento com `dias < -3` cria a cobrança já `PAGA`, com alerta `ADIANTADA`.
- **Pagou com a loja `FECHADA` ou `CANCELADA`:** se `proximo_vencimento <= hoje`, o ciclo recomeça no dia do pagamento: `ajustar(hoje + 1 mês)`. Se ainda é futuro (só em `CANCELADA`), avança um mês como nos outros casos: não perde o que já pagou nem repete a competência (vence em 04/04, encerrado e pago em 12/03: próximo em 04/05). Nos demais, o vencimento não muda de dia.

**Transações**
1. Consultar o MP **fora** da transação.
2. `READ_COMMITTED`; primeiro comando: `SELECT ... FROM assinatura WHERE loja_id = ? FOR UPDATE`. Ordem fixa das travas: `assinatura`, `cobranca`, `loja`. Pedido só trava `loja`; não há ciclo.
3. `mp_pagamento_id` já gravado: fim, sem mudar nada, salvo `VALOR_DIFERENTE` com `devolvido` verdadeiro: limpa `alerta`, `mp_pagamento_id` e `recebido_centavos` e reavalia. Pagamento já devolvido nunca marca `VALOR_DIFERENTE`. Senão, reavaliar tudo com os dados lidos **depois** da trava.
4. No mesmo commit: cobrança, assinatura, `loja.fechada_em` e fila de e-mail.

| Caso | Resultado |
|---|---|
| Dois avisos ao mesmo tempo, ou repetido | o segundo espera e acha o `mp_pagamento_id`; `uk_cobranca_mp` é a última barreira |
| Aviso perdido | `conferencia-mp`, a cada 5 min, acha o pagamento |
| Pagamento chega depois de fechar | paga, recomeça o ciclo e reabre na hora |
| Resposta perdida ao criar a assinatura no MP | nenhum dinheiro saiu: sem o link, ninguém autoriza. O próximo toque cria outra |
| Dois toques em "Autorizar" | gravar só se `mp_assinatura_id` ainda for o lido no começo; quem perdeu cancela a sua no MP e devolve o link da gravada |
| Assinatura cancelada ou pausada no MP | não fecha na hora; o painel mostra "Cobrança automática desligada" e segue a tabela de dias |
| À mão e automático juntos | os dois contam: o segundo paga o mês seguinte. Nada é devolvido sozinho |
| Cortesia com cobrança automática ligada | o MP continua cobrando; o valor paga o mês depois da cortesia. O admin avisa |
| Preço novo | grava em `assinatura` na hora; cobrança já aberta não muda. O `PUT` no MP sai quando `mp_valor_centavos` é diferente e não há cobrança aberta |
| `mp_situacao` fora de ordem | `PENDENTE` nunca troca `AUTORIZADA`; `CANCELADA` é final para aquele id |

**Troca de cartão:** se `podeAutorizar` e houver assinatura anterior não `CANCELADA` (`PENDENTE`, `PAUSADA` ou `AUTORIZADA`), "Autorizar" cancela a anterior, **confirma por GET** e só então cria outra. Se a `PENDENTE` já virou `AUTORIZADA`: 409 `COBRANCA_JA_LIGADA`. Pagamento atrasado da antiga ainda é aceito: o horto é achado por `external_reference` = `mensalidade-{lojaId}`, em recurso lido com o token do dono.

**Loja fechada (RN28, RN29)**
- `fechada_em` só muda por `Lojas.fechar` e `reabrir`, chamados por `planos.mensalidade`. Os dois publicam `LojaMudou`: o cache cai no commit; no pior caso, 30 s. A coluna fica `updatable = false`, como `status`.
- `LojaDados` ganha `fechada()` e `indisponivel()` (= pausada ou fechada). `ResolvedorDeEndereco`, `SitePublicoController` e `EnvioDePedido` passam a usar `indisponivel()`; o site mostra o mesmo aviso 503. `AcessoServico` e `FiltroSessaoLoja` continuam usando `pausada()`: pausado não entra, fechado entra.
- Reativar à mão não limpa `fechada_em`, e pagar não tira a pausa. O site só volta quando os dois permitem.
- Painel de loja fechada: abre `/api/acesso/**`, `/api/painel/pedidos/**`, `/api/painel/assinatura/**` e `/midia/**` (na release 3, também `/api/painel/reembolsos/**`). O resto dá 403 `PAINEL_RESTRITO`. A lista fica no `FiltroSessaoLoja`, que lê o banco a cada chamada.

**Tarefas** (`TarefaUnica`, com trava)

| Nome | Intervalo | Prazo | Faz |
|---|---|---|---|
| `mensalidade` | 5 min | 5 min | cria a linha que falta, abre cobrança, avalia status, enfileira e-mail. Sem rede |
| `conferencia-mp` | 5 min | 10 min | até 50 por rodada, a mais antiga em `mp_conferida_em` antes: atrasadas, vencidas hoje, `PENDENTE`, `VALOR_DIFERENTE` e preço a atualizar |
| `avisos-mp` | 5 s | 5 min | processa `notificacao_mp`; falha espera 1, 5, 15 e 60 min; na 10ª para e registra. Apaga os processados com mais de 90 dias |
| `emails` | 15 s | 5 min | envia até 20 por rodada |

`spring.task.scheduling.pool.size: 3`: hoje uma tarefa lenta seguraria todas. `app.tarefas.ligadas: false` nos testes, que chamam a tarefa direto.

### V3. API da release 1
Entradas com `@NotNull`, campo desconhecido recusado e `versao` como nas outras rotas.

| Rota | Endereço e papel | Entrada | Saída |
|---|---|---|---|
| `GET /api/admin/planos` | admin, ADMIN | — | `PlanosAdmin` |
| `PUT /api/admin/planos/{codigo}` | admin, ADMIN | `{precoCentavos, versao}` | `PlanoAdmin` |
| `GET /api/admin/hortos/{id}/assinatura` | admin, ADMIN | — | `AssinaturaAdmin` |
| `PUT /api/admin/hortos/{id}/assinatura` | admin, ADMIN | `{plano, precoCentavos, cortesiaAte, versao}` | `AssinaturaAdmin` |
| `POST .../assinatura/pagamento-manual` | admin, ADMIN | `{vencimento}` | `AssinaturaAdmin` |
| `POST .../assinatura/encerrar` | admin, ADMIN | `{versao}` | `AssinaturaAdmin` |
| `GET /api/painel/assinatura` | painel, LOJA | — | `AssinaturaPainel` |
| `POST /api/painel/assinatura/autorizar` | painel, LOJA | `{email}` | `{endereco}` |
| `POST /api/avisos/mercadopago?data.id=` | painel, sem login | corpo do MP | 200 vazio |

```ts
type Plano = 'BASICO' | 'VENDAS' | 'COMPLETO'
type StatusAssinatura = 'CORTESIA' | 'AGUARDANDO' | 'EM_DIA' | 'ATRASADA' | 'FECHADA' | 'CANCELADA'
type CobrancaAutomatica = 'DESLIGADA' | 'PENDENTE' | 'LIGADA'      // PAUSADA e CANCELADA no MP = DESLIGADA
type Alerta = 'VALOR_DIFERENTE' | 'ADIANTADA'
interface Cobranca { competencia: string; valorCentavos: number; vencimento: string
  status: 'ABERTA' | 'PAGA' | 'FALHOU' | 'CANCELADA'; forma: 'MERCADO_PAGO' | 'MANUAL' | null; pagoEm: string | null }
interface CobrancaAdmin extends Cobranca { recebidoCentavos: number | null; alerta: Alerta | null }
interface AssinaturaComum { plano: Plano; precoCentavos: number; status: StatusAssinatura; cortesiaAte: string | null
  proximoVencimento: string; fechaEm: string | null            // vencimento + 5; null se CANCELADA
  cobrancaAutomatica: CobrancaAutomatica; cobrancaAtiva: boolean }  // cobrancaAtiva = servidor com MP ligado
interface AssinaturaAdmin extends AssinaturaComum { lojaId: number; cobrancas: CobrancaAdmin[]; versao: number }
interface AssinaturaPainel extends AssinaturaComum { podeAutorizar: boolean; valorEmConferencia: boolean; cobrancas: Cobranca[]   // últimas 12
  planos: { codigo: Plano; precoCentavos: number; emBreve: boolean }[] }
interface PlanoAdmin { codigo: Plano; precoCentavos: number; emBreve: boolean; versao: number }
interface PlanosAdmin { cobrancaAtiva: boolean; planos: PlanoAdmin[]
  resumo: { mes: string; cortesia: number; aguardando: number; emDia: number; atrasadas: number; fechadas: number
    canceladas: number; previstoCentavos: number; recebidoCentavos: number }
  hortos: { id: number; nome: string; plano: Plano; precoCentavos: number; status: StatusAssinatura
    proximoVencimento: string; cobrancaAutomatica: CobrancaAutomatica; alerta: Alerta | null }[] }
// Eu.loja vira { nome: string; fechada: boolean }; HortoResumo e HortoDetalhe ganham fechada: boolean
```
- `previsto` = cobranças que vencem no mês, menos as `CANCELADA`, mais o preço de quem vence no mês e ainda não tem cobrança. `recebido` = `recebidoCentavos` das `PAGA` com `pagoEm` no mês (SP).
- `HortosAdmin.resumo.noAr` deixa de contar loja fechada.
- Mudar o preço de um plano vale para contratos novos; quem já assina mantém o preço combinado, que muda em cada horto.
- `podeAutorizar` = cobrança ligada no servidor, plano disponível, status diferente de `CANCELADA`, `valorEmConferencia` falso e: cobrança automática que não está `LIGADA`, ou `LIGADA` com cobrança `FALHOU` ou `dias >= 1` (troca de cartão). O `POST` confere a mesma regra; `CANCELADA` ou em conferência: 409 `COBRANCA_DESLIGADA`.
- `valorEmConferencia` = a cobrança aberta tem `VALOR_DIFERENTE`. O painel não mostra "em atraso" a quem pagou.
- `ADIANTADA` é um alerta informativo: a API só o mostra até a cobrança seguinte abrir. `VALOR_DIFERENTE` some quando o dono aceita o valor ou quando a consulta ao MP mostra que aquele pagamento não está mais aprovado (o dono devolveu por lá); a conferência inclui essas cobranças.
- `PUT` da assinatura: `cortesiaAte` aceita `null`, que não muda a cortesia (única exceção ao `@NotNull`). Salvar o horto sem trocar de plano é permitido mesmo em plano "em breve"; trocar para um deles é 409.
- `cortesiaAte`: igual ao atual (não muda) ou de `max(hoje, proximoVencimento - 1)` até hoje + 365. Cortesia nunca encurta o que foi pago. Vencimento novo = `ajustar(cortesiaAte + 1)` e `cortesia_ate` = véspera dele.
- `pagamento-manual` recebe o `vencimento` que está na tela. Se já mudou, 409 `VERSAO_DESATUALIZADA`: toque duplo não paga dois meses. Também aceita um `VALOR_DIFERENTE`.
- `encerrar`: cancela no MP primeiro (sem resposta, 503 e nada muda), depois `CANCELADA` e loja fechada, sem novos avisos.
- `email` é o da conta do MP do horto, exigido por eles. Não é gravado nem vai para log. A tela sugere o e-mail do login. O servidor só devolve `endereco` em `https` e de host do Mercado Pago. Limite: 5 por horto a cada 10 min.

| Código novo | HTTP | Mensagem |
|---|---|---|
| `PLANO_INSUFICIENTE` | 403 | Esta função não faz parte do seu plano. (`dados.plano` = o mínimo) |
| `PAINEL_RESTRITO` | 403 | A loja está fechada. Abra Minha assinatura para saber mais. |
| `PLANO_EM_BREVE` | 409 | Este plano ainda não está disponível. |
| `COBRANCA_DESLIGADA` | 409 | A cobrança não está disponível agora. Fale com o suporte. |
| `COBRANCA_JA_LIGADA` | 409 | A cobrança automática já está ligada. |
| `LIMITE_COBRANCA` | 429 | Muitas tentativas. Espere alguns minutos e tente de novo. (600 s) |
| `PAGAMENTO_INDISPONIVEL` | 503 | O Mercado Pago não respondeu. Tente de novo em instantes. (60 s) |

Campos: `precoCentavos` "Use um preço de R$ 1,00 a R$ 10.000,00."; `cortesiaAte` "Escolha uma data a partir de {data}."; `email` "Escreva o e-mail da sua conta do Mercado Pago."

**"Em breve":** `app.planos.disponiveis: BASICO` no `application.yml`, igual em todo perfil e **sem variável de ambiente**: só um PR libera. A release 2 acrescenta `VENDAS`; o prompt 3, `COMPLETO`.
- Ninguém atribui um plano fora da lista, nem o admin: 409 `PLANO_EM_BREVE`. O preço dele já pode ser editado.
- Horto que esteja nele (só pela demonstração) não gera cobrança, aviso nem fechamento, e `autorizar` responde 409.
- Painel e admin mostram nome, preço e "Em breve", sem botão. Não há cadeado no menu na release 1: ele aparece com a primeira função pronta.

**Caminho do aviso do MP**
1. `Caminho.AVISO_MP = "/api/avisos/mercadopago"`. A liberação exige **contexto `Painel` + `POST` + caminho exato**, em um método só, usado pelos três pontos abaixo. Subcaminho, outro método e outro endereço: 404.
2. `FiltroEndereco`: aceita essa combinação além dos grupos. Os grupos não mudam.
3. `FiltroCorpo`: 64 KB só nela; o resto continua em 32 KB. Formulário continua recusado.
4. `ConfiguracaoSeguranca`: `usaSessao` devolve falso para ela, que cai na cadeia pública (sem sessão nem CSRF) com um `permitAll` próprio antes do `denyAll` de `/api`.
5. Caddy: `request_body` de 64 KB para esse caminho. Quem garante "só em `painel.`" é o servidor: o arquivo do proxy não conhece `DOMINIO_BASE`.

**Recebimento:** ler o corpo como `byte[]` e `JsonNode` (o MP manda campos que a regra geral recusaria).
- Manifesto `id:{data.id minúsculo};request-id:{x-request-id};ts:{ts};`, sem o trecho ausente. HMAC-SHA256 em hexadecimal com `MP_WEBHOOK_SEGREDO`, comparado com `MessageDigest.isEqual`. Errada: 401 `NAO_AUTENTICADO`; 60 erradas por IP em 10 min: 429. `ts` antigo não é recusado: a repetição só causa outra consulta.
- `recurso` = `data.id` da URL, `[A-Za-z0-9_-]{1,64}`: é o único dado assinado e entra em URL. O do corpo é ignorado. Tipo sem processador: 200, sem gravar.
- `mp_evento` = `id` do corpo; sem ele, `sha256:` + hash do corpo. Repetido: 200. Gravar e responder; nunca chamar o MP nesse pedido. `DESLIGADO`: 404.

### V4. Interfaces Java
```
comum <- endereco <- seguranca <- planos.mensalidade
comum <- planos.recursos (ouve endereco.LojaCriada)      comum <- avisos
comum <- pagamentos.mercadopago <- pagamentos.avisos
planos.mensalidade usa também: planos.recursos, avisos, pagamentos.mercadopago e pagamentos.avisos
```
```java
// comum.tarefa
public class TarefaUnica { public boolean rodar(String nome, Duration prazo, Runnable tarefa); }  // false = outra rodando
// endereco
public record LojaCriada(long lojaId) {}
void fechar(long lojaId); void reabrir(long lojaId);                 // em Lojas; MANDATORY; repetir não muda nada
// planos.recursos: dono de `plano` e da criação da linha de `assinatura`
public enum Plano { BASICO, VENDAS, COMPLETO }
public enum Recurso { VENDER_NO_SITE(VENDAS), CLIENTES(VENDAS), RESULTADOS(VENDAS), CAMPANHAS(COMPLETO), EQUIPE(COMPLETO), MONTAGEM(COMPLETO); Plano minimo(); }
public interface RecursosDoPlano { boolean libera(long lojaId, Recurso r); void exigir(long lojaId, Recurso r); boolean disponivel(Plano p); }
@Target({TYPE, METHOD}) public @interface ExigeRecurso { Recurso value(); }  // interceptor: painel 403; site da loja 404
// pagamentos.mercadopago
public interface MensalidadeNoMercadoPago {
  AssinaturaMp criar(NovaAssinaturaMp nova);
  AssinaturaMp consultar(String id);
  AssinaturaMp mudarValor(String id, long centavos);
  AssinaturaMp cancelar(String id);
  List<CobrancaMp> cobrancas(String assinaturaId);
  CobrancaMp cobranca(String id);
  boolean devolvido(String pagamentoId); // GET /v1/payments/{id}: refunded, cancelled ou charged_back. Não achou ou falhou = exceção, nada muda
}
public record NovaAssinaturaMp(long lojaId, String email, String motivo, long centavos, Instant inicio, String volta) {}
public record AssinaturaMp(String id, Long lojaId, SituacaoMp situacao, long centavos, String linkDeAutorizacao) {} // lojaId null = não é nossa
public record CobrancaMp(String id, String assinaturaId, Long lojaId, String pagamentoId, ResultadoMp resultado, long centavos, String moeda, LocalDate debito) {}
public enum SituacaoMp { PENDENTE, AUTORIZADA, PAUSADA, CANCELADA }
public enum ResultadoMp { ESPERANDO, APROVADO, FALHOU, OUTRO }
public class FalhaNoMercadoPago extends RuntimeException { public Motivo motivo(); }  // INDISPONIVEL, NAO_ENCONTRADO, RECUSADO, SEM_ACESSO
// pagamentos.avisos
public interface ProcessadorDeAviso { Set<String> tipos(); void processar(AvisoMp aviso); }  // exceção = tentar depois
public record AvisoMp(String tipo, String recurso, String mpUsuario) {}
// avisos
public interface FilaDeEmails { void por(NovoEmail e); }             // MANDATORY; chave repetida não faz nada
public record NovoEmail(long lojaId, Long pedidoId, TipoDeEmail tipo, String chave, String destino,
    Map<String, String> dados, Instant enviarEm, Instant venceEm) {}
public enum TipoDeEmail { MENSALIDADE_3_DIAS, MENSALIDADE_DIA_0, MENSALIDADE_DIA_2, MENSALIDADE_DIA_4 }
```
- `planos.mensalidade` implementa os processadores de `subscription_preapproval` e `subscription_authorized_payment`. A release 2 soma outros sem editar `pagamentos.avisos`.
- Rota do painel sem `@ExigeRecurso` é do Básico. Um teste lista as rotas do painel e falha quando surge uma nova fora da lista e sem anotação. A RN01 é provada com um controller só de teste.
- `RestClient`: 5 s para conectar, 15 s para responder, sem seguir redirecionamento, sem log de corpo nem de cabeçalho. Só GET repete sozinho, uma vez. Centavos viram decimal com `BigDecimal`, nunca `double`; valor com fração de centavo é recusado.
- `POST /preapproval`: `reason` até 60 letras ("Horto - plano Básico"), `external_reference`, `payer_email`, `back_url` = `https://painel.{base}/minha-assinatura`, `status: pending`, `auto_recurring` mensal em BRL e `start_date` = o maior entre vencimento às 09:00 -03:00 e agora + 10 min. Valor = o da cobrança aberta, se houver; senão, o combinado. A volta à tela não prova nada: vale a consulta.
- **E-mail:** gravar `ENVIANDO` e confirmar **antes** de enviar. Recusa do servidor de e-mail volta à fila (1, 5, 30, 120 e 360 min; depois, `FALHOU`). Marcar um e-mail por vez, logo antes de enviar: `status = ENVIANDO`, `tentativas + 1` e `proxima_em = agora + 10 min`. `ENVIANDO` com `proxima_em` vencida vira `FALHOU` e apaga `destino` e `dados`, sem reenviar: melhor perder um aviso que mandar dois. O resultado só é gravado com `WHERE id = ? AND status = 'ENVIANDO'`. Só volta à fila conexão que não abriu ou recusa explícita do servidor; tempo esgotado depois de começar a enviar é `FALHOU`. Limites do SMTP: 10 s para conectar, 15 s para ler e para escrever (o padrão é esperar sem fim). Passou de `vence_em`: `DESCARTADO`.

**Simulador** (`pagamentos.mercadopago.simulador`)
- `MP_MODO=SIMULADO`. As classes têm `@Profile("dev & !prod")`, e `HortoApplication` recusa `prod` com `SIMULADO`: são duas barreiras, com teste de cada.
- `criar` devolve o próprio `/minha-assinatura` e autoriza em 2 s. Avisos saem assinados, com segredo sorteado na partida, para `127.0.0.1` com `X-Dev-Host: painel`, e passam por todo o caminho real.
- Comandos em `POST http://127.0.0.1:{porta de gestão}/interno/simulador` (9090; na faixa k, 9100+k), exposto só em `application-dev.yml`: `{"lojaId": 1, "acao": "APROVAR"}`, `RECUSAR`, `PENDENTE`, `REPETIR_AVISO`, `TROCAR_ORDEM`, `DEMORAR`, `CAIR_NO_MEIO`, `CANCELAR`. Devolução e Pix entram na release 2.
- **Testes sem internet:** `BaseIntegracao` liga `REAL` com `MP_URL` do WireMock em `127.0.0.1`. Fora de `prod`, `REAL` só aceita endereço local ou o oficial; um teste confere que a base usa o local. E-mail: `JavaMailSender` falso.

### V5. Variáveis

| Variável | Sem valor | Observação |
|---|---|---|
| `MP_MODO` | `DESLIGADO` | `SIMULADO` no `.env.example` |
| `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SEGREDO` | aceito, menos em `REAL` | conta e aplicação do dono |
| `MP_URL` | endereço oficial | em `prod`, só o oficial |
| `EMAIL_HOST`, `EMAIL_PORTA`, `EMAIL_USUARIO`, `EMAIL_SENHA`, `EMAIL_REMETENTE` | não envia; os avisos vencem na fila | obrigatórias em `prod` com `REAL`. Dev: Mailpit, `127.0.0.1:1025`, sem usuário |

- `prod` com `REAL` recusa iniciar se faltar uma, citando só o nome. **`prod` com `DESLIGADO` inicia como hoje**: ensaio e CI não precisam de chave. No Compose, `${MP_MODO:-DESLIGADO}` e `${VAR:-}`, nunca `:?`.
- `DESLIGADO`: não cobra, não avisa nem fecha ninguém. Cortesia com menos de 7 dias é esticada todo dia, para ninguém fechar logo depois de ligar. Pagamento à mão funciona. Não cancela o que já existe no MP: ao religar, a conferência busca.
- `MP_CLIENT_ID`, `MP_CLIENT_SECRET` e `CHAVE_CRIPTOGRAFIA` entram só na release 2.
- `EMAIL_SENHA` vem de fora: `instalar.sh` e `criar-env.ps1` **não** podem sorteá-la, e ela fica fora da regra de 20 caracteres.
- `management.health.mail.enabled: false`: sem isso, e-mail fora do ar derruba a saúde e a publicação.

### V6. Dono de cada arquivo compartilhado, release 1

| Arquivos | Onda 1 | Onda 2 | Onda 3 | Onda 4 |
|---|---|---|---|---|
| `backend/pom.xml`, `frontend/package.json` e lock, `ci.yml`, `docker-compose.yml` (Mailpit), `iniciar.ps1`, `frontend/vite.config.ts` | Infra | — | — | — |
| `.env.example`, `criar-env.ps1`, `infra/` menos `banco/` | — | Infra | — | — |
| `db/migration/`, `infra/banco/`, `MigrationsTest` | — | Banco | — | — |
| `application*.yml`, `HortoApplication` e teste, `BaseIntegracao`, `CodigoErro`, `comum/` | — | Backend base | — | — |
| `endereco/`, `ConfiguracaoSeguranca`, `GruposPorEnderecoTest` | — | Backend base | — | mensalidade |
| `FiltroSessaoLoja`, `AcessoServico`, `Eu`, Java `admin/`, `pedidos/` (só `indisponivel()`) | — | — | — | mensalidade |
| `planos/recursos/` / `pagamentos/avisos/` / `avisos/` e `resources/email/` | — | — | um agente cada | — |
| `api/tipos.ts`, `api/chaves.ts`, novos `api/planos.ts` e `api/assinatura.ts` | — | — | Frontend base | — |
| `frontend/src/admin/` (rotas e menu) | — | — | — | tela de planos |
| `frontend/src/painel/` (rotas e menu), `api/cliente.ts`, `gestao/` | — | — | — | tela de assinatura |
| `demo/`, `db/demo/`, `ContrasteTest` | — | — | — | demonstração |

- **PRs a mais:** `feat/base-planos` (onda 2, `backend-developer`, parte de `feat/banco-planos`): rota do aviso, erros, variáveis, `LojaCriada`, `TarefaUnica`. `feat/api-planos` (onda 3, `frontend-developer`): tipos e chamadas.
- **Ordem na onda 2:** banco, base, cliente do MP. Infra em paralelo.
- **Ordem na onda 4:** mensalidade, fechar loja, e só então as duas telas e a demonstração. Os três pacotes da onda 3 não se importam entre si.
- Telas: admin `/planos` e `/hortos/:id/assinatura`; painel `/minha-assinatura` (`/assinaturas` já é a de flores). A faixa de atraso divide o lugar com a dos avisos de pedido, em `painel/Estrutura.tsx`. Ao receber `PAINEL_RESTRITO`, refazer `/eu`; com `fechada`, o menu mostra só Pedidos e Minha assinatura, com "Sair" sempre à vista.
- Demonstração: `ateliepetala` no Vendas, `hortodovale` no Completo e os outros no Básico. Dois hortos **novos**, `hortoatrasado` (dia 3) e `hortofechado` (dia 6). A cada partida, a carga acerta as datas: os seis atuais nunca fecham. `CargaDemoTest` e `ContrasteTest` esperam 6 hortos e precisam mudar.
- CI: em PR para `release/*`, só `segredos`, `backend` e `frontend`. `imagem`, `e2e`, `mudancas` e `ensaio` com `if: github.event_name == 'push' || github.base_ref == 'main'`.

### V7. Release 2: compra (resumo)
- **V9:** `conta_pagamento`, `loja_venda`, `loja_horario`, `bairro_entrega`, `cliente`, `pedido_entrega`, `pedido_historico`, `pagamento` e colunas de `pedido`, como na Etapa 3 do prompt. `conta_pagamento` ganha `renovando_ate`: o refresh serve uma vez, então só um renova por vez.
- **Etapas:** `AGUARDANDO_PAGAMENTO` → `NOVO` → `EM_PREPARO` → `PRONTO` → `SAIU` (só entrega) → `CONCLUIDO`; `AGUARDANDO_PAGAMENTO` → `EXPIRADO` → `NOVO` se pago fora do prazo, com selo; `CANCELADO` a partir de `NOVO`.
- **Pagamento:** `CRIADO` → `PENDENTE` → `APROVADO`, `RECUSADO` ou `EXPIRADO`; `EXPIRADO` → `APROVADO`; `APROVADO` → `DEVOLVIDO` ou `CONTESTADO`. Um `APROVADO` por pedido; outro aprovado gera alerta para devolver.
- **Criar cobrança:** gravar `pagamento` com `chave` e confirmar; chamar o MP com ela no `X-Idempotency-Key`; gravar a resposta. Sem resposta, repetir com a **mesma** chave e corpo.
- **Interface trocável:** `VendaNoMercadoPago { pix(..); cartao(..); consultar(..); devolver(..) }`, com `VendaPorOrders` e `VendaPorPayments`. A escolha é `app.mercado-pago.api-de-venda`, fixa no código depois do teste com a conta do vendedor.
- **Aviso:** `notificacao_mp.mp_usuario` diz qual conta consultar; conta desconhecida não é consultada. Processadores: `orders`, `payment` e `mp-connect`.
- **Fronteiras:** `pagamentos.conta` é a única que decifra o acesso; `pedidos` pede cobrança a `pagamentos.cobranca` e recebe o resultado por porta em `comum.portas`; `entregas` calcula faixa, vaga e taxa.
- **Atenção:** `status` de `pedido` tem padrão `ENVIADO`. Agenda, sino, contagens e resumos precisam separar por `canal`; senão, pedido não pago aparece como novo. A regra "o pedido não guarda dado pessoal" (2.3, seção 7 e página de privacidade) muda nesta release.
- Baixar de plano impede vender, não atender: etapas e reembolso de pedido pago não levam `@ExigeRecurso`.

### V8. Release 3: pós-venda (resumo)
- **V10:** `reembolso`, `conta_cliente`, `codigo_acesso`, `sessao_cliente`, `favorita`. **Sem `clube_assinatura`.**
- **Reembolso:** `EM_ANALISE` → `PROCESSANDO` → `APROVADO` ou `FALHOU`; `EM_ANALISE` → `RECUSADO`; `FALHOU` → `PROCESSANDO` com a mesma `chave`. `APROVADO` só depois de consulta que confirme. Um aberto por pedido, com coluna gerada e índice único.
- **Conta:** sessão própria, com cookie só no endereço da loja e só depois do login; o visitante comum continua sem cookie. O código de acesso não passa pela fila com o número aberto.
- **Assinatura de flores (RN35, RN36): continua pelo WhatsApp.** A documentação não diz que dá para criar cobrança recorrente em nome do vendedor. Não existem `clube_assinatura`, `/api/publico/clube/assinar`, `/cancelar` nem tela de cobrança; saem os PRs `feat/clube-cobranca` e `feat/tela-clube`. O teste 18 passa a provar que essas rotas não existem e que o pedido pelo WhatsApp funciona.
