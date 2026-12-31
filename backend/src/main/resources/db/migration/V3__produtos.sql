-- Produto excluído ganha excluido_em e continua existindo para os pedidos antigos.
CREATE TABLE produto (
  id             BIGINT NOT NULL AUTO_INCREMENT,
  loja_id        BIGINT NOT NULL,
  nome           VARCHAR(60) NOT NULL,
  categoria      ENUM('BUQUES','ARRANJOS','PLANTAS','VASOS') NOT NULL,
  preco_centavos BIGINT NOT NULL,
  descricao      VARCHAR(300) NULL,
  tamanho        VARCHAR(40) NULL,
  cuidados       VARCHAR(120) NULL,
  midia_id       CHAR(22) CHARACTER SET ascii COLLATE ascii_bin NULL,
  em_falta       BOOLEAN NOT NULL DEFAULT FALSE,
  excluido_em    DATETIME(6) NULL,
  versao         INT NOT NULL DEFAULT 0,
  criado_em      DATETIME(6) NOT NULL,
  CONSTRAINT pk_produto PRIMARY KEY (id),
  CONSTRAINT fk_produto_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT fk_produto_midia FOREIGN KEY (loja_id, midia_id) REFERENCES midia (loja_id, id),
  CONSTRAINT ck_produto_preco CHECK (preco_centavos BETWEEN 1 AND 999999),
  INDEX ix_produto_lista (loja_id, excluido_em, criado_em)
) ENGINE=InnoDB;
