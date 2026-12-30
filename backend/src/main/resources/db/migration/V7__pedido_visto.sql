-- Quando o horto viu o pedido no painel; nulo é pedido novo. Os que já existem entram como vistos, para ninguém
-- receber aviso antigo. O índice vem depois, para não ser remontado durante o preenchimento.
ALTER TABLE pedido ADD COLUMN visto_em DATETIME(6) NULL;
UPDATE pedido SET visto_em = criado_em;
ALTER TABLE pedido ADD INDEX ix_pedido_visto (loja_id, visto_em, id);
