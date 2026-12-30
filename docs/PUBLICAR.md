# Publicar o Horto em uma VPS

A publicação está **desligada**: ainda não existe VPS, domínio nem segredo cadastrado. Este guia é para o dia em que existirem. Siga na ordem.

Cada comando diz onde rodar: **no PC** (PowerShell, na pasta do projeto) ou **na VPS** (pelo SSH). Troque o que está em MAIÚSCULAS.

> **Já foi ensaiado** com dados inventados, por `infra/ensaio/ensaiar.sh`: instalar, publicar, voltar, backup, restauração e vários endereços no mesmo proxy. **Ainda não foi usado**: VPS de verdade, SSH, domínio, certificado da Let's Encrypt e o registro de imagens do GitHub. Faça a primeira publicação com calma.

## Como funciona

- Você aperta um botão no GitHub. Ele gera a imagem do sistema e pede à VPS que troque a versão.
- A VPS faz um backup, troca o site e confere a saúde. Se a versão nova tiver defeito, a anterior volta sozinha.
- Se a versão nova mudar o banco (uma *migration*), a publicação para e pede que você digite o número dela.
- Voltar de versão **nunca** mexe no banco. Por isso toda migration precisa funcionar também com a versão anterior.
- Exceção: a migration V6 (lojas vivas) não serve ao site anterior a ela. Se um dia for preciso voltar para antes da V6, só restaurando o backup.

## 1. O que contratar

| | Só o Horto | Horto e outros projetos |
|---|---|---|
| Memória | **4 GB** | **4 GB ou mais** |
| Processador | 2 vCPU | 2 vCPU ou mais |
| Disco | 40 GB | 60 GB ou mais |
| Sistema | Ubuntu 24.04 | Ubuntu 24.04 |

De onde vêm os números (ensaio de 29/12/2026 no PC, com memória apertada, poucos dados e sem visitas; na VPS o uso pode ser maior):

| Serviço | Uso medido | Limite |
|---|---|---|
| Site (`app`), sem fotos grandes | 179 MB, pico de 181 MB (até 284 MB depois de ligar) | 960 MB |
| Banco (`mysql`) | 86 MB, pico de 336 MB | 768 MB |
| Proxy (`caddy`) | 45 MB, pico de 53 MB | 128 MB |
| Migrations, só durante a publicação | pico de 176 MB, só na conferência | 512 MB |

**Por que 4 GB:** abrir fotos grandes é o que mais gasta. Com dois envios ao mesmo tempo das piores fotos aceitas, o site chegou a **813 MB** no ensaio, e com limite de 640 ou 768 MB foi derrubado no meio do envio. Parte dessa memória continua ocupada depois. Em uma VPS de 2 GB, uma publicação logo em seguida poderia faltar memória.

Os limites somam 1.856 MB, fora as migrations e o sistema. O uso com muitas lojas e visitas **não foi medido**. Depois de uma semana no ar, confira na VPS:

```bash
sudo docker stats --no-stream
```

Deve aparecer uma linha por serviço, com o uso e o limite.

Contrate também um armazenamento de arquivos em **outro** provedor, para o backup. Ele **precisa** ter bloqueio contra apagar **e** trocar arquivos por um prazo. Este guia usa o [Cloudflare R2](https://developers.cloudflare.com/r2/buckets/bucket-locks/), que tem. Ficam guardados cerca de 100 dias de cópias completas: calcule 100 vezes o tamanho do banco e das fotos, mais uma cópia por publicação.

## 2. Escolher e comprar o domínio

- Um domínio só atende todos os hortos: `flordocampo.SEUDOMINIO.com.br`, `outro.SEUDOMINIO.com.br`.
- Escolha um nome curto e neutro. Ele aparece no link de todos os hortos.
- Compre no [Registro.br](https://registro.br) (`.com.br`) ou em outro registrador, no seu nome.
- Trocar de domínio depois muda o link de todos os hortos. Decida antes de divulgar.

## 3. Apontar o domínio (DNS)

No site onde comprou o domínio, crie dois registros do tipo **A** com o IP da VPS:

| Nome | Tipo | Valor |
|---|---|---|
| `@` (o próprio domínio) | A | IP da VPS |
| `*` (o curinga: qualquer nome antes do domínio) | A | IP da VPS |

Não crie registros `AAAA`. Para conferir, **no PC**, depois de alguns minutos:

```powershell
Resolve-DnsName qualquercoisa.SEUDOMINIO.com.br -Type A
```

Deve aparecer o IP da VPS. A mudança pode levar algumas horas.

## 4. Proteger a VPS

1. Crie um usuário seu com `sudo` e entre por chave SSH, não por senha.
2. Em `/etc/ssh/sshd_config`, use `PasswordAuthentication no` e `PermitRootLogin no`. Teste em outra janela antes de fechar a atual.
3. **Na VPS**, libere só o SSH e as portas do site:

   ```bash
   sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw enable
   ```

   Deve aparecer `Firewall is active`.
4. **Na VPS**, ligue as atualizações automáticas e instale os programas do backup:

   ```bash
   sudo apt install unattended-upgrades age rclone
   ```

5. Instale o Docker pelo [guia oficial](https://docs.docker.com/engine/install/ubuntu/).

O Docker abre portas **por fora** do `ufw`. Por isso nenhum serviço do Horto usa `ports`: não acrescente.

## 5. Instalar e preencher o `.env`

**No PC**, copie a pasta `infra` para a VPS:

```powershell
scp -r infra SEU_USUARIO@IP_DA_VPS:infra
```

**Na VPS**, instale:

```bash
sudo bash infra/bin/instalar.sh
```

Deve terminar com `Pronto. Backup diário agendado para as 4h40.` Ele cria `/opt/horto`, gera as senhas e nunca troca um `.env` que já existe.

**Na VPS**, preencha os campos vazios:

```bash
sudo nano /opt/horto/.env
```

| Campo | O que é |
|---|---|
| `ADMIN_EMAIL` | o seu e-mail, para entrar em `admin.SEUDOMINIO.com.br` |
| `DOMINIO_BASE` | o domínio puro: `SEUDOMINIO.com.br`, sem `https://` |
| `IP_PUBLICO` | o IP da VPS |
| `IMAGEM_REPOSITORIO` | `ghcr.io/`, seu usuário do GitHub em minúsculas e `/horto-catalogo` |
| `BACKUP_CHAVE_PUBLICA`, `BACKUP_DESTINO` | passo 7 |

Os campos com `SENHA` já vêm preenchidos. A do administrador é `ADMIN_SENHA_INICIAL`: guarde-a em um gerenciador de senhas. Ela só vale na criação do administrador; mudar depois no `.env` não troca a senha. As senhas do banco também não mudam só trocando o `.env`.

O arquivo é do `root`, modo 600. **Nunca** o copie para o PC, para o GitHub ou para uma conversa.

Opcionais, em linhas novas: `ESPACO_MINIMO_MB` (padrão 3000) e `ESPERA_SAUDE`, em segundos (padrão 240).

Para atualizar os arquivos de `infra` no futuro, repita os dois primeiros comandos. O botão de publicar não atualiza esses arquivos, de propósito.

## 6. Proxy e certificados

**Ainda não existe um proxy na VPS?** Na VPS:

```bash
sudo cp -r infra/proxy /opt/proxy
```

```bash
sudo docker compose -f /opt/proxy/compose.yml up -d
```

Deve aparecer `Container proxy-caddy-1 Started`.

**Já existe um proxy de outro projeto em `/opt/proxy`?** Não substitua nada. Faça três mudanças:

1. Copie só o arquivo do Horto:

   ```bash
   sudo cp infra/proxy/sites/horto.caddy /opt/proxy/sites/
   ```

2. No bloco `{ }` do começo de `/opt/proxy/Caddyfile`, acrescente o trecho `on_demand_tls` e o `log default` de `infra/proxy/Caddyfile`. Só pode haver **um** `on_demand_tls` por proxy.
3. Em `/opt/proxy/compose.yml`, ligue o Caddy também à rede `horto-borda`, como em `infra/proxy/compose.yml`.

Confira e aplique, na VPS. Se o primeiro comando mostrar erro, não rode o segundo:

```bash
sudo docker compose -f /opt/proxy/compose.yml run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile
```

```bash
sudo docker compose -f /opt/proxy/compose.yml up -d --force-recreate
```

**A rede `horto-borda` é só do Horto e do proxy.** Um contêiner de outro projeto nela falaria direto com o site e poderia inventar o próprio IP. Cada projeto tem a sua rede.

### Como os certificados funcionam

O Caddy cria o certificado na primeira visita de cada endereço. Antes, pergunta ao Horto se o endereço é dele. Um nome desconhecido fica sem certificado. A primeira visita demora alguns segundos a mais.

`horto.caddy` aceita qualquer nome, mas um projeto com endereço escrito no próprio arquivo tem preferência. O ensaio confere isso com um vizinho falso.

Limites da [Let's Encrypt](https://letsencrypt.org/docs/rate-limits/), lidos em 29/12/2026:

| Limite | Valor | O que significa aqui |
|---|---|---|
| Certificados novos por domínio registrado | 50 a cada 7 dias | **no máximo 50 hortos novos por semana** no seu domínio, contando `admin`, `painel` e o domínio puro |
| Mesmo conjunto de nomes | 5 a cada 7 dias | não apague o volume `proxy_dados`: ele guarda os certificados |
| Falhas de verificação por nome | 5 por hora | DNS errado: corrija e espere uma hora |
| Pedidos por conta | 300 a cada 3 horas | longe do uso previsto |

Domínio próprio de um horto tem a cota dele. Renovação coordenada pela Let's Encrypt (ARI) não conta nesses limites. Se vier a criar mais de 50 hortos por semana, será preciso um certificado curinga, com outra configuração.

Referência da sintaxe: [`on_demand_tls`](https://caddyserver.com/docs/caddyfile/options#on-demand-tls) e [On-Demand TLS](https://caddyserver.com/docs/automatic-https#on-demand-tls).

## 7. Backup

Roda todo dia por volta das 4h40 e antes de cada publicação. Leva o banco **e as fotos**, criptografados. Fora da VPS ficam **todas as cópias dos últimos 100 dias**, mais do que as 14 diárias e 3 mensais previstas. A VPS **nunca** apaga cópia de fora: quem apaga as antigas é o provedor. Na VPS ficam as 3 mais novas.

1. **No PC**, instale o `age` e crie o par de chaves, fora da pasta do projeto:

   ```powershell
   winget install FiloSottile.age
   ```

   ```powershell
   New-Item -ItemType Directory -Force "$HOME\.horto"
   ```

   ```powershell
   age-keygen -o "$HOME\.horto\chave-backup.txt"
   ```

   Aparece a chave **pública** (`age1...`): ela vai em `BACKUP_CHAVE_PUBLICA`.
2. Guarde `chave-backup.txt` também em um gerenciador de senhas. **Sem ela, nenhum backup abre. Nunca a coloque na VPS nem no GitHub.**
3. **Bloqueio obrigatório.** Sem ele, quem invadisse a VPS apagaria também os backups. No painel do Cloudflare, em **R2 object storage**, crie um bucket só do Horto e, em **Settings** do bucket:
   - Em **Bucket lock rules**, crie uma regra sem prefixo (vale para tudo), com prazo de **100 dias**.
   - Em **Object lifecycle rules**, crie uma regra que apague os objetos com **101 dias**.
4. Ainda no R2, crie um token de API com permissão **Object Read & Write**, só para esse bucket. **Nunca** use um token **Admin**: ele poderia remover o bloqueio. Ligue a verificação em duas etapas na conta do Cloudflare e não guarde a senha dela na VPS.
5. **Na VPS**, configure o armazenamento com o nome `copia` (tipo `s3`, provedor `Cloudflare`, o endereço e as chaves do token). Nas opções avançadas, ponha `no_check_bucket` como `true`:

   ```bash
   sudo rclone config --config /opt/horto/rclone.conf
   ```

   Em `BACKUP_DESTINO`, escreva `copia:NOME_DO_BUCKET`.
6. **Na VPS**, prove que o bloqueio funciona:

   ```bash
   sudo /opt/horto/bin/backup.sh conferir-destino
   ```

   Ele grava um arquivo de teste e tenta trocá-lo e apagá-lo. Deve terminar com `Certo: o destino não deixou trocar nem apagar.` Se aparecer `PERIGO`, volte ao item 3. **Enquanto esta prova não passar, a publicação é recusada** (código 4). Trocou `BACKUP_DESTINO`? Rode de novo.

   O teste não vê o **prazo**: confira no painel que são 100 dias. Repita este item uma vez por mês.

O primeiro backup acontece sozinho na primeira publicação.

### O backup está em dia?

Nada manda mensagem quando um backup falha. **Confira toda semana**, na VPS:

```bash
sudo /opt/horto/bin/publicar.sh versao
```

Deve aparecer `último backup bom:` com a data (em UTC) e há quantas horas foi. Só conta o backup enviado e conferido fora da VPS. Se passou de 48 horas, aparece também `AVISO: o backup está ATRASADO`. Cada publicação mostra a mesma linha no começo. Para ver o motivo:

```bash
sudo journalctl -u horto-backup --since -3d
```

**Uma vez por mês, prove que o backup serve.** Baixe a pasta de uma cópia para o PC e, com o Docker aberto:

```powershell
.\scripts\testar-restauracao.ps1 -Pasta C:\CAMINHO\horto-DATA-diario -ChavePrivada "$HOME\.horto\chave-backup.txt"
```

Deve terminar com `A cópia serve: tudo foi restaurado e conferido.` Ele usa um banco descartável, compara as contagens e confere se toda foto do banco existe. Não toca na VPS.

**No mesmo dia, guarde os hashes das cópias no PC.** Eles provam que ninguém trocou uma cópia, e são obrigatórios se a VPS se perder. **Na VPS**:

```bash
sudo install -m 600 -o "$USER" /opt/horto/estado/somas ~/somas.txt
```

**No PC**, sem substituir as listas antigas:

```powershell
scp SEU_USUARIO@IP_DA_VPS:somas.txt "$HOME\.horto\somas-$(Get-Date -Format yyyy-MM-dd).txt"
```

## 8. Proteger a `main` e guardar os segredos do GitHub

> **ATENÇÃO À ORDEM.** Primeiro proteja a `main`, depois crie o ambiente `producao` protegido, e só no passo 9 crie `PUBLICACAO_ATIVA`. Com a publicação ligada e a `main` aberta, quem conseguir gravar na `main` coloca o próprio código na VPS.

**Antes de tudo**, no GitHub:

- Em **Settings > Branches**, proteja a `main`: exija pull request e os trabalhos do CI, e não permita *force push*.
- Em **Settings > Actions > General**, exija aprovação para rodar o CI de quem é de fora.

O repositório é **público**. Os segredos ficam em um **ambiente protegido**, e não no repositório inteiro: só a `main` os alcança, e só depois da sua aprovação.

1. **No PC**, crie uma chave só para publicar. Tecle Enter nas duas perguntas de senha:

   ```powershell
   ssh-keygen -t ed25519 -f "$HOME\.horto\publicacao" -C publicacao
   ```

2. **Na VPS**, instale a parte **pública** (o conteúdo de `publicacao.pub`):

   ```bash
   sudo bash infra/bin/instalar.sh --chave-publicacao "ssh-ed25519 AAAA... publicacao"
   ```

   Essa chave não abre terminal e não usa o Docker. Só aceita `versao`, `publicar` e `voltar`.
3. **Na VPS**, veja a identidade do servidor:

   ```bash
   cat /etc/ssh/ssh_host_ed25519_key.pub
   ```

4. No GitHub, em **Settings > Environments > New environment**, crie `producao` e marque:
   - **Required reviewers**: você.
   - **Deployment branches and tags > Selected branches**: só `main`.
5. Dentro desse ambiente, em **Environment secrets**, crie:

   | Segredo | Valor |
   |---|---|
   | `VPS_ENDERECO` | IP da VPS |
   | `VPS_PORTA` | só se o SSH não usar a 22 |
   | `VPS_CHAVE_SSH` | todo o conteúdo do arquivo `publicacao` |
   | `VPS_SERVIDOR_CONHECIDO` | o IP, um espaço e as duas primeiras partes do item 3. Ex.: `203.0.113.10 ssh-ed25519 AAAA...`. Com outra porta: `[203.0.113.10]:2222 ssh-ed25519 AAAA...` |

6. Apague `publicacao` e `publicacao.pub` do PC.

As senhas do banco e do administrador **não** vão para o GitHub. O registro de cada publicação é público: ele mostra versões e nomes de migrations, nunca as mensagens do site, que ficam só na VPS.

## 9. Ligar a publicação

> **PARE e confira.** Só continue com os quatro itens prontos:
>
> - [ ] a `main` está protegida (passo 8);
> - [ ] o ambiente `producao` exige a sua aprovação e só aceita a `main` (passo 8);
> - [ ] os segredos estão **dentro** do ambiente `producao`, e não no repositório (passo 8);
> - [ ] `backup.sh conferir-destino` terminou com `Certo` (passo 7).

Em **Settings > Secrets and variables > Actions > Variables**, crie `PUBLICACAO_ATIVA` com o valor `true`. Para desligar tudo, apague a variável.

Sem ela, o botão termina com "Publicação desligada: falta a VPS".

## 10. Publicar

Em **Actions > Publicar > Run workflow**, na `main`, depois que o CI passar:

1. Escolha `publicar` e aprove quando o GitHub pedir.
2. Na primeira vez, ele para com "Migrations pendentes", porque o banco está vazio. Leia a lista, rode de novo e digite o número pedido em `confirmar_migration`.
3. Abra `https://admin.SEUDOMINIO.com.br`.
4. Em **seu perfil do GitHub > Packages > horto-catalogo**, confira se o pacote está como **Private**.

O site fica fora do ar cerca de um minuto na troca. O banco não reinicia.

| Código | O que aconteceu |
|---|---|
| 1 | Não publicou. A versão que estava no ar continua. |
| 2 | Pedido inválido. |
| 3 | Há migration sem confirmação. Nada mudou. |
| 4 | O backup falhou, por exemplo com o armazenamento externo fora do ar, ou falta provar o bloqueio do destino (passo 7). Nada foi publicado. |
| 5 | A versão nova tem defeito. A anterior já voltou. |
| 6 | A volta também falhou, ou não havia versão anterior. O site está parado. |
| 7 | Outra publicação ou backup está em andamento. |

**Uma migration falhou no meio?** O MySQL não desfaz a parte já aplicada. O site antigo continua no ar, mas a próxima publicação vai parar. Leia `/opt/horto/estado/registros/migrar.log` e, se preciso, restaure o backup feito logo antes (passo 14).

## 11. Criar o primeiro horto

1. Entre em `https://admin.SEUDOMINIO.com.br` com `ADMIN_EMAIL` e a senha do `.env`.
2. Crie o horto e escolha o endereço, como `flordocampo`.
3. Copie a senha provisória. Ela aparece uma vez só.
4. Abra `https://flordocampo.SEUDOMINIO.com.br`. A primeira visita demora alguns segundos.
5. O horto entra em `https://painel.SEUDOMINIO.com.br` e troca a senha.

## 12. Ligar um domínio próprio de um horto

1. Quem cuida do domínio cria os registros que a tela mostra: um **A** em `@` com o IP da VPS e um **CNAME** em `www` apontando para o domínio. Não pode sobrar outro registro `A` nem `AAAA` nesses nomes.
2. Na administração, abra o horto, escreva o domínio e aperte **Verificar**.
3. Com o DNS certo, ele passa a valer, e o endereço antigo leva ao novo. O certificado sai na primeira visita.

Cuidado: a lista que um cliente estava montando no endereço antigo não passa para o novo.

## 13. Voltar a versão

Em **Actions > Publicar > Run workflow**, escolha `voltar`. Coloca no ar a versão anterior e não mexe no banco. Repetir desfaz a volta.

Se o GitHub estiver fora do ar, **na VPS**:

```bash
sudo /opt/horto/bin/publicar.sh voltar
```

Deve terminar com `Pronto. No ar:` e o código da versão.

## 14. Restaurar um backup

Só em último caso: **tudo o que aconteceu depois da cópia sai do site**. A chave privada nunca vai para a VPS: o PC abre a cópia e manda o conteúdo pelo SSH.

1. **Na VPS**, veja os nomes das cópias:

   ```bash
   sudo rclone lsf --config /opt/horto/rclone.conf copia:NOME_DO_BUCKET
   ```

2. **No PC**, baixe a pasta da cópia e confira o hash:

   ```powershell
   .\scripts\testar-restauracao.ps1 -Pasta C:\CAMINHO\NOME_DA_COPIA -SoConferir
   ```

   Ele tem de ser igual ao da sua lista guardada (passo 7). Se for diferente, pare.
3. **Na VPS**, comece. O programa mostra uma `PASTA` temporária e fica esperando:

   ```bash
   sudo /opt/horto/bin/restaurar.sh NOME_DA_COPIA CONFIRMO --soma HASH
   ```

4. **No PC**, em outra janela, entre na pasta da cópia e mande uma parte por vez. Use o `cmd /c` como está, porque o PowerShell 5.1 estraga arquivos assim:

   ```powershell
   cd C:\CAMINHO\NOME_DA_COPIA
   ```

   ```powershell
   cmd /c "age -d -i ""$HOME\.horto\chave-backup.txt"" fotos.tar.gz.age | ssh SEU_USUARIO@IP_DA_VPS ""cat > PASTA/fotos"""
   ```

   ```powershell
   cmd /c "age -d -i ""$HOME\.horto\chave-backup.txt"" banco.sql.gz.age | ssh SEU_USUARIO@IP_DA_VPS ""cat > PASTA/banco"""
   ```

5. **Na VPS**, deve aparecer `Restauração pronta e site no ar.`

A VPS monta a cópia ao lado, confere conteúdo, contagens e fotos, faz um backup do que existe agora e só então troca. Nada é apagado: as tabelas de antes ficam no banco `horto_antes_DATA`. Se alguma foto já faltava quando a cópia foi feita, ela continua, e a **última linha** avisa quantos arquivos faltam.

- As senhas voltam a ser as da época da cópia, e todos precisam entrar de novo.
- **Código 3:** os dados voltaram, mas a cópia é de antes de uma migration e o site ficou parado. Publique de novo com `confirmar_migration`.
- **Armazenamento externo fora do ar:** acrescente `--sem-copia-antes`.
- **A conexão caiu?** Rode `sudo /opt/horto/bin/servicos.sh ligar`. Se os dados ainda forem os de antes, comece de novo.

## 15. Se o site cair

Primeiro, **na VPS**, veja o estado:

```bash
sudo /opt/horto/bin/servicos.sh situacao
```

Depois, ligue tudo. Não apaga nada:

```bash
sudo /opt/horto/bin/servicos.sh ligar
```

| Sinal | O que fazer |
|---|---|
| O site reinicia sem parar | `sudo docker logs --tail 100 horto-app-1`. Erro de configuração mostra o nome do campo do `.env` |
| Erro de certificado em um horto | Confira o DNS (passo 3 ou 12) e veja `sudo docker logs --tail 50 proxy-caddy-1` |
| Todos os endereços com erro 502 | O proxy está no ar e o site não. Rode `servicos.sh ligar` |
| Publicação terminou com código 6 | Rode `voltar`. Se não resolver, veja o registro do site |
| Disco cheio | `sudo docker system df` mostra quem ocupa. **Nunca** use `docker system prune` nem `down -v`: apagam dados e atingem os outros projetos |
| A chave de publicação vazou | Apague `PUBLICACAO_ATIVA`, crie outra chave e repita o passo 8 |
| A VPS se perdeu | Contrate outra, troque o IP no DNS, siga os passos 4 a 10 (com um token novo do armazenamento; apague o antigo) e depois o 14, com `--soma` |

O histórico fica em `/opt/horto/estado/historico.log`.

### Limpar espaço

Ficam para você apagar, uma por vez e pelo nome completo. **Não tem volta.**

- **Imagens antigas.** Guarde as duas que este comando mostra, a atual e a anterior:

  ```bash
  sudo grep -h APP_IMAGEM /opt/horto/estado/atual.env /opt/horto/estado/anterior.env
  ```

  ```bash
  sudo docker image ls --digests ghcr.io/SEU_USUARIO/horto-catalogo
  ```

  ```bash
  sudo docker image rm ghcr.io/SEU_USUARIO/horto-catalogo@sha256:DIGEST_ANTIGO
  ```

- **Banco de antes de uma restauração** (`horto_antes_DATA`), depois de alguns dias com tudo certo. O comando pede a senha `MYSQL_ROOT_SENHA` do `.env`. Nunca apague o banco `horto`:

  ```bash
  sudo docker exec -it horto-mysql-1 mysql -uroot -p -e "DROP DATABASE horto_antes_DATA"
  ```

## Custos do GitHub

Em repositório público, os minutos do Actions nas máquinas padrão são gratuitos. Se um dia o repositório virar privado, passam a contar na cota da conta, e o ambiente com aprovação deixa de existir no plano gratuito.
