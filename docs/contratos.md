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

