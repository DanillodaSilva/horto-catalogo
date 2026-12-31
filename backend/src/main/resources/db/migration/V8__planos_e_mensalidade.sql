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
