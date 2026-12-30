# Horto

Um sistema só para várias floriculturas e hortos. Cada horto tem o próprio site e o próprio painel. O cliente põe flores na sacola e envia o pedido pelo WhatsApp. Não há pagamento no site.

São três partes:

- **Administração** (dono do sistema): cria os hortos, muda o visual, pausa e reativa.
- **Painel** (dono do horto): pedidos da semana, aviso de pedido novo, produtos, assinatura de flores, atendimento e link.
- **Site da loja** (cliente): catálogo, favoritas, sacola, assinatura de flores e pedido.

A publicação em servidor está preparada, mas **desligada**.

## As lojas

Há seis estilos de loja, todos animados. Só a administração geral escolhe o estilo, as cores, a letra, a capa e os textos. O dono do horto não vê essas opções.

| Estilo | O que a loja tem de diferente |
|---|---|
| PETALA | "As flores são para" (escolha por ocasião), com bilhete escrito na tela |
| MATA | folhas que abrem com a rolagem e controle de luz |
| CORES | tocar em uma cor muda a loja |
| TRACO | fila de flores penduradas |
| NOITE | lanterna no escuro, com "Acender tudo" |
| RODA | girar a flor sorteia um produto |

- **Favoritas:** o cliente toca no coração. Ficam guardadas no aparelho dele, sem conta, até 100.
- **Assinatura de flores:** o cliente escolhe o tamanho e o ritmo (toda semana, a cada 15 dias ou todo mês) e envia junto com o pedido. A cobrança é combinada com a loja; o sistema não cobra.
- **Dados de quem compra** (nome, telefone, endereço e cartão): vão só na mensagem do WhatsApp. O servidor não recebe e o banco não guarda.

## O que precisa

Os passos são para Windows, no PowerShell.

- [Git](https://git-scm.com)
- Java 21
- Node 24 (24.15 ou mais novo)
- Docker Desktop, **aberto**
- Internet na primeira vez

## Subir do zero

Baixe o projeto:

```powershell
git clone https://github.com/DanillodaSilva/horto-catalogo.git
```

Entre na pasta:

```powershell
cd horto-catalogo
```

Suba tudo:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\iniciar.ps1
```

O script cria o `.env` com senhas aleatórias (se ele não existir), sobe o MySQL, compila o backend, instala o frontend (se faltar) e abre os dois. A primeira vez demora mais. Espere aparecer `Pronto:`.

Para parar, aperte `Ctrl+C` na mesma janela.

## Endereços

Abra no Chrome ou no Edge:

| Parte | Endereço |
|---|---|
| Administração | http://admin.localhost:5181 |
| Painel do horto | http://painel.localhost:5181 |
| Loja PETALA (Ateliê Pétala) | http://ateliepetala.localhost:5181 |
| Loja MATA (Horto do Vale) | http://hortodovale.localhost:5181 |
| Loja CORES (Flor de Exemplo) | http://flordeexemplo.localhost:5181 |
| Loja TRACO (Linha & Caule) | http://linhaecaule.localhost:5181 |
| Loja NOITE (Jasmim da Noite) | http://jasmimdanoite.localhost:5181 |
| Loja RODA (Dona Gira) | http://donagira.localhost:5181 |

A demonstração é conferida a cada partida no perfil `demo` (o `iniciar.ps1` usa `dev,demo`). Ela cria as lojas que faltam, procurando pelo endereço, com produtos, pedidos de exemplo e assinatura ligada. Nas três mais antigas (`flordeexemplo`, `ateliepetala`, `hortodovale`) de um banco anterior aos estilos, aplica o visual novo uma vez e acrescenta os produtos que faltam. Não apaga nada nem mexe em outras lojas. Não sobe junto com produção.

## Como entrar

As senhas estão **só no arquivo `.env`**, na pasta do projeto. Abra no editor. Não envie esse arquivo para ninguém.

| Onde | E-mail | Senha (nome no `.env`) |
|---|---|---|
| Administração | valor de `ADMIN_EMAIL` | `ADMIN_SENHA_INICIAL` |
| Painel, Ateliê Pétala | `petala@exemplo.com` | `DEMO_SENHA` |
| Painel, Horto do Vale | `vale@exemplo.com` | `DEMO_SENHA` |
| Painel, Flor de Exemplo | `flor@exemplo.com` | `DEMO_SENHA` |
| Painel, Linha & Caule | `linha@exemplo.com` | `DEMO_SENHA` |
| Painel, Jasmim da Noite | `jasmim@exemplo.com` | `DEMO_SENHA` |
| Painel, Dona Gira | `gira@exemplo.com` | `DEMO_SENHA` |

`ADMIN_SENHA_INICIAL` só vale quando o administrador é criado. Mudar no `.env` depois não troca a senha.

Não apague o `.env` se o banco já existe: as senhas novas não abririam o banco antigo.

## Testar no celular

Celular e PC na mesma rede Wi-Fi.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\iniciar.ps1 -Celular
```

O script mostra endereços como `http://IP-DO-PC:5181/_dev/painel`. Se não abrir, o Firewall do Windows pode estar bloqueando o Node. Use só em rede de confiança: o sistema fica acessível para quem está nela.

## Testes

### Backend

Precisa de Java 21 no `JAVA_HOME` e do Docker aberto (o teste usa um MySQL descartável).

```powershell
cd backend
```

```powershell
.\mvnw.cmd -B verify
```

### Frontend

A partir da pasta do projeto:

```powershell
cd frontend
```

```powershell
npm ci
```

```powershell
npm run lint
```

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run peso
```

`build` já confere os tipos.

`peso` usa o site gerado pelo `build`. Falha se o JavaScript inicial da loja, com o estilo mais pesado, passar de 170 KB, se um estilo passar de 25 KB ou se o painel alcançar código da loja.

### Fluidez

Também usa o site gerado pelo `build`. Precisa do Google Chrome. Não precisa de servidor nem de banco.

```powershell
npm run ritmo
```

Mede os seis estilos em tela de 390 x 844, com o processador 4 vezes mais lento, em 3 rodadas, e falha se ficar fora da meta. Demora. Para medir só uma parte:

```powershell
npm run ritmo -- --estilo petala --momento cena,rolagem --rodadas 1
```

Momentos: `abertura`, `parada`, `rolagem`, `sacola`, `cena` e `carga`. Não roda no CI. Metas e cuidados em [Operação](docs/operacao.md#fluidez).

### Loja sem servidor

Para ver as lojas sem backend nem banco, depois do `build`:

```powershell
npm run loja-falsa
```

Os endereços usam o nome do estilo, como http://petala.localhost:5191 (e `mata`, `cores`, `traco`, `noite`, `roda`). Aperte `Ctrl+C` para parar.

### Ponta a ponta

Deixe o sistema no ar (`iniciar.ps1`). Precisa do Google Chrome e do `npm ci` feito. Os testes criam hortos de teste no seu banco local.

Abra outro PowerShell na pasta do projeto. Carregue o e-mail e a senha do administrador nessa janela, sem mostrar na tela:

```powershell
Get-Content .env | Where-Object { $_ -match '^ADMIN_(EMAIL|SENHA_INICIAL)=' } | ForEach-Object { $nome, $valor = $_ -split '=', 2; Set-Item "env:$nome" $valor }
```

```powershell
cd frontend
```

```powershell
npm run e2e
```

**Limites:** o sistema aceita 30 logins por endereço de rede a cada 15 minutos e 20 pedidos a cada 10 minutos. Rodar várias vezes seguidas estoura e os testes falham. Espere 15 minutos, ou pare e suba o sistema de novo (a contagem fica na memória). Feche a janela ao terminar, para a senha não ficar carregada.

## Pastas

| Pasta | O que tem |
|---|---|
| `backend/` | servidor em Java (Spring Boot) e migrations do banco |
| `frontend/` | site, painel e administração em React; testes em `e2e/` |
| `scripts/` | subir o ambiente e testar a restauração de backup |
| `infra/` | arquivos para publicar em VPS |
| `docs/` | documentação |
| `.github/workflows/` | testes automáticos e publicação |

## Segurança e variáveis

**Este repositório é público.** Nunca envie ao Git:

- o `.env` ou qualquer senha;
- chaves e certificados (`*.pem`, `*.key`, `*.age`);
- cópias do banco (`*.sql.gz`);
- fotos de lojas reais (pasta `midia/`);
- dados de pessoas reais.

O `.gitignore` já ignora os arquivos `.env`, chaves, cópias e a pasta de fotos. Confira mesmo assim antes de enviar.

| Variável | Para que serve |
|---|---|
| `DB_URL`, `DB_USUARIO`, `DB_SENHA` | acesso do sistema ao banco |
| `DB_ROOT_SENHA` | senha principal do MySQL local |
| `ADMIN_EMAIL`, `ADMIN_SENHA_INICIAL` | primeiro administrador |
| `DEMO_SENHA` | senha dos painéis de demonstração |
| `DOMINIO_BASE` | domínio do sistema (no PC, `localhost`) |
| `IP_PUBLICO` | IP para onde os domínios próprios devem apontar |
| `MIDIA_PASTA` | pasta das fotos |

O modelo é o `.env.example`, sem valores secretos.

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| `A porta ... já está em uso` | O sistema usa 8091, 9090 e 5181. Feche o outro programa, ou a outra janela do `iniciar.ps1`. O MySQL usa a 3311. |
| `O Docker não está respondendo` | Abra o Docker Desktop, espere ficar pronto e rode de novo. |
| `Java 21 não encontrado` | Instale o Java 21. Se o `JAVA_HOME` aponta para outra versão, o script procura no `PATH`. Para o `mvnw` sozinho, aponte o `JAVA_HOME` para o 21. |
| `cmd`, `taskkill` ou `mvnw` não são reconhecidos | O `PATH` está sem o `System32`. O `iniciar.ps1` corrige sozinho. Fora dele, rode `$env:PATH = "$env:SystemRoot\System32;$env:PATH"` na janela. |
| Script bloqueado pelo PowerShell | Use o comando com `-ExecutionPolicy Bypass`, como acima. |
| `O MySQL não ficou saudável` | Veja o motivo com `docker compose logs mysql`. |

## Documentos

- [Operação: tarefas do dia a dia](docs/operacao.md)
- [Decisões e motivos](docs/decisoes.md)
- [Publicar em uma VPS](docs/PUBLICAR.md)
- [Contratos técnicos](docs/contratos.md)
- [Visual e textos das telas](docs/design.md)

## Licença

Não há licença definida para este projeto.
