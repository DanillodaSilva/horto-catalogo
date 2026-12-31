# Pagamentos: o que sabemos do Mercado Pago

Consulta em 31/12/2026, na documentação oficial, por ferramenta que resume a página. **Nada foi testado com o Mercado Pago ainda.** Regras e tabelas: `contratos.md`, "Vendas".

## Na documentação

| Assunto | O que diz | Página |
|---|---|---|
| Criar mensalidade | `POST /preapproval` sem plano, `status: pending` e link em `init_point`. Exige `reason` (até 60 letras), `payer_email` e `back_url`; `external_reference` até 255 | [1] |
| E-mail do pagador | Conferido no pagamento; se não corresponder, é recusado | [1] |
| Datas | `start_date` futura, até 2 anos. `billing_day` só de 1 a 28 | [1], [2] |
| Falha | Pode haver novas tentativas, sem número fixo. Cobrança vencida pode pausar ou cancelar a assinatura | [2] |
| `processed` | Não quer dizer aprovado: olhar o pagamento | [2] |
| Meios | Cartão de crédito e saldo. Pix e boleto só até 15/03/2027 e só pela API. Sem Pix automático | [3] |
| Aviso | `x-signature` com `ts` e `v1`; responder 200 ou 201 em até 22 s; repete a cada 15 min e depois mais espaçado | [4] |
| Venda | `POST /v1/orders` com `X-Idempotency-Key`; mesma chave com corpo diferente dá 409 | [5] |
| Pix | Validade mínima de 30 min (`PT30M`) | [6] |
| Devolução | `POST /v1/orders/{id}/refund`; exige saldo | [7] |
| Conta do horto | OAuth com PKCE S256 e `offline_access`; acesso de 180 dias; renovação de uso único | [8] |

## Não confirmado

- Quando vale o valor novo depois de `PUT /preapproval/{id}`.
- Se `POST /preapproval` aceita chave de idempotência.
- O que acontece sem `start_date`, com data muito próxima, ou se o horto autoriza depois dela.
- Se o reenvio de um aviso repete o `id`, e a tolerância do `ts`.
- Se Orders funciona com o acesso do vendedor (OAuth). Payments está documentado para esse uso.
- O que acontece com Pix pago depois de expirar.
- Se a devolução pode ficar pendente. Tratamos como pendente até a consulta confirmar.
- Cobrança recorrente em nome do vendedor. **Por isso a assinatura de flores continua pelo WhatsApp.**

## Testar no ambiente de teste

| # | Teste | Release | Data | Resultado |
|---|---|---|---|---|
| 1 | Criar, autorizar e voltar ao painel; `back_url` aceita endereço de teste? | 1 | — | não executado |
| 2 | Autorizar com e-mail diferente do informado | 1 | — | não executado |
| 3 | `start_date` futura, em 10 min e já vencida ao autorizar | 1 | — | não executado |
| 4 | Aprovada, recusada, nova tentativa; nomes dos campos em `authorized_payments` | 1 | — | não executado |
| 5 | Mudar o valor e ver a cobrança seguinte | 1 | — | não executado |
| 6 | Cancelar pela API e pela conta do pagador; aviso recebido | 1 | — | não executado |
| 7 | Assinatura do aviso real, inclusive em letra maiúscula; `id` no reenvio | 1 | — | não executado |
| 8 | Estorno e contestação da mensalidade: qual aviso chega | 1 | — | não executado |
| 9 | Orders com acesso do vendedor: Pix, cartão, consulta e devolução | 2 | — | não executado |
| 10 | Pix pago perto do fim e depois de expirar | 2 | — | não executado |
| 11 | Renovar o acesso duas vezes com o mesmo código | 2 | — | não executado |
| 12 | Devolver parte, tudo, duas vezes e sem saldo | 3 | — | não executado |

Taxas: não ficam no código nem aqui, porque mudam. O horto consulta em [9] e na própria conta.

[1]: https://www.mercadopago.com.br/developers/pt/reference/online-payments/subscriptions/create-preapproval/post
[2]: https://www.mercadopago.com.br/developers/pt/docs/subscriptions/integration-configuration/subscription-no-associated-plan/authorized-payments
[3]: https://www.mercadopago.com.br/developers/en/docs/subscriptions/how-tos/payment-methods-by-country
[4]: https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
[5]: https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-api/create-order/post
[6]: https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/payment-integration/websites/pix
[7]: https://www.mercadopago.com.br/developers/en/reference/online-payments/checkout-api/refund-order/post
[8]: https://www.mercadopago.com.br/developers/pt/docs/security/oauth/creation.md
[9]: https://www.mercadopago.com.br/ajuda/33399
