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
| Demonstração carregada por Java, não por SQL | A senha vem do `.env` e as fotos passam pelo mesmo tratamento das reais | Só roda em banco sem lojas e não sobe junto com produção |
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
