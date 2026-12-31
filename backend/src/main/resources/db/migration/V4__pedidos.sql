-- O pedido não guarda dado pessoal: sem nome, telefone, endereço, IP ou texto do cartão.
CREATE TABLE pedido (
  id             BIGINT NOT NULL AUTO_INCREMENT,
  loja_id        BIGINT NOT NULL,
  numero         INT NOT NULL,
  chave          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status         ENUM('ENVIADO','VENDIDO','NAO_VENDEU') NOT NULL DEFAULT 'ENVIADO',
  total_centavos BIGINT NOT NULL,
  data_desejada  DATE NOT NULL,
  modalidade     ENUM('RETIRADA','ENTREGA') NOT NULL,
  criado_em      DATETIME(6) NOT NULL,
  status_em      DATETIME(6) NOT NULL,
  CONSTRAINT pk_pedido PRIMARY KEY (id),
  CONSTRAINT uk_pedido_numero UNIQUE (loja_id, numero),
  CONSTRAINT uk_pedido_chave UNIQUE (loja_id, chave),
  CONSTRAINT fk_pedido_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_pedido_total CHECK (total_centavos >= 1),
  INDEX ix_pedido_periodo (loja_id, criado_em)
) ENGINE=InnoDB;

-- nome e preco_centavos são os do momento do pedido e não acompanham o produto.
CREATE TABLE pedido_item (
  id             BIGINT NOT NULL AUTO_INCREMENT,
  pedido_id      BIGINT NOT NULL,
  ordem          TINYINT NOT NULL,
  produto_id     BIGINT NOT NULL,
  nome           VARCHAR(60) NOT NULL,
  preco_centavos BIGINT NOT NULL,
  quantidade     TINYINT NOT NULL,
  CONSTRAINT pk_pedido_item PRIMARY KEY (id),
  CONSTRAINT uk_item_ordem UNIQUE (pedido_id, ordem),
  CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id) REFERENCES pedido (id),
  CONSTRAINT fk_item_produto FOREIGN KEY (produto_id) REFERENCES produto (id),
  CONSTRAINT ck_item_quantidade CHECK (quantidade BETWEEN 1 AND 20),
  CONSTRAINT ck_item_preco CHECK (preco_centavos BETWEEN 1 AND 999999)
) ENGINE=InnoDB;
