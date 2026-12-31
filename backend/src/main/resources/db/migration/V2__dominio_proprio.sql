CREATE TABLE loja_dominio (
  loja_id       BIGINT NOT NULL,
  dominio       VARCHAR(253) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status        ENUM('PENDENTE','ATIVO') NOT NULL DEFAULT 'PENDENTE',
  verificado_em DATETIME(6) NULL,
  CONSTRAINT pk_loja_dominio PRIMARY KEY (loja_id),
  CONSTRAINT uk_loja_dominio UNIQUE (dominio),
  CONSTRAINT fk_dominio_loja FOREIGN KEY (loja_id) REFERENCES loja (id)
) ENGINE=InnoDB;
