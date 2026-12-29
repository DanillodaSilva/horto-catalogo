-- Instantes em UTC (DATETIME(6)); dinheiro sempre em centavos.
-- Nos CHECK, \\z é o fim real do texto: $ aceitaria uma quebra de linha no final.

CREATE TABLE loja (
  id                BIGINT NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nome              VARCHAR(50) NOT NULL,
  cidade            VARCHAR(50) NULL,
  whatsapp          VARCHAR(15) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status            ENUM('ATIVA','PAUSADA') NOT NULL DEFAULT 'ATIVA',
  faz_retirada      BOOLEAN NOT NULL DEFAULT TRUE,
  faz_entrega       BOOLEAN NOT NULL DEFAULT TRUE,
  dias_semana       SET('SEG','TER','QUA','QUI','SEX','SAB','DOM') NOT NULL DEFAULT 'SEG,TER,QUA,QUI,SEX,SAB',
  antecedencia_dias TINYINT NOT NULL DEFAULT 1,
  hora_limite       TIME NOT NULL DEFAULT '14:00:00',
  proximo_pedido    INT NOT NULL DEFAULT 1,
  versao            INT NOT NULL DEFAULT 0,
  criada_em         DATETIME(6) NOT NULL,
  CONSTRAINT pk_loja PRIMARY KEY (id),
  CONSTRAINT uk_loja_slug UNIQUE (slug),
  CONSTRAINT ck_loja_slug CHECK (REGEXP_LIKE(slug, '^[a-z0-9]{3,40}\\z', 'c')),
  CONSTRAINT ck_loja_whatsapp CHECK (REGEXP_LIKE(whatsapp, '^55[0-9]{10,11}\\z')),
  CONSTRAINT ck_loja_modalidade CHECK (faz_retirada OR faz_entrega),
  CONSTRAINT ck_loja_dias CHECK (dias_semana <> ''),
  CONSTRAINT ck_loja_antecedencia CHECK (antecedencia_dias BETWEEN 0 AND 30),
  CONSTRAINT ck_loja_proximo CHECK (proximo_pedido >= 1)
) ENGINE=InnoDB;

-- O id diferencia maiúsculas (ascii_bin). uk_midia_loja existe para as chaves
-- compostas, que fazem o banco recusar foto de outra loja.
CREATE TABLE midia (
  id        CHAR(22) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  loja_id   BIGINT NOT NULL,
  tipo      ENUM('PRODUTO','CAPA','LOGO') NOT NULL,
  formato   ENUM('JPEG','PNG') NOT NULL DEFAULT 'JPEG',
  largura   INT NOT NULL,
  altura    INT NOT NULL,
  bytes     BIGINT NOT NULL,
  criada_em DATETIME(6) NOT NULL,
  CONSTRAINT pk_midia PRIMARY KEY (id),
  CONSTRAINT uk_midia_loja UNIQUE (loja_id, id),
  CONSTRAINT fk_midia_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_midia_medidas CHECK (largura > 0 AND altura > 0 AND bytes > 0),
  INDEX ix_midia_criada (criada_em)
) ENGINE=InnoDB;

CREATE TABLE loja_visual (
  loja_id      BIGINT NOT NULL,
  modelo       ENUM('CAPA','VITRINE','REVISTA') NOT NULL DEFAULT 'CAPA',
  cor_fundo    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_papel    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_faixa    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_botao    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_preco    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_texto    CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cor_contorno CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  letra        ENUM('GILDA','CORMORANT','BELLOTA','ITALIANA','QUICKSAND') NOT NULL DEFAULT 'GILDA',
  cantos       TINYINT NOT NULL DEFAULT 14,
  capa_id      CHAR(22) CHARACTER SET ascii COLLATE ascii_bin NULL,
  logo_id      CHAR(22) CHARACTER SET ascii COLLATE ascii_bin NULL,
  frase        VARCHAR(60) NOT NULL,
  apoio        VARCHAR(120) NULL,
  sobre        VARCHAR(300) NULL,
  versao       INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_loja_visual PRIMARY KEY (loja_id),
  CONSTRAINT fk_visual_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT fk_visual_capa FOREIGN KEY (loja_id, capa_id) REFERENCES midia (loja_id, id),
  CONSTRAINT fk_visual_logo FOREIGN KEY (loja_id, logo_id) REFERENCES midia (loja_id, id),
  CONSTRAINT ck_visual_cantos CHECK (cantos BETWEEN 0 AND 26),
  CONSTRAINT ck_visual_cores CHECK (
        REGEXP_LIKE(cor_fundo,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_papel,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_faixa,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_botao,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_preco,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_texto,    '^#[0-9a-f]{6}\\z', 'c')
    AND REGEXP_LIKE(cor_contorno, '^#[0-9a-f]{6}\\z', 'c'))
) ENGINE=InnoDB;

CREATE TABLE usuario (
  id            BIGINT NOT NULL AUTO_INCREMENT,
  loja_id       BIGINT NULL,
  papel         ENUM('ADMIN','LOJA') NOT NULL,
  email         VARCHAR(160) NOT NULL,
  senha_hash    VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  trocar_senha  BOOLEAN NOT NULL,
  tentativas    INT NOT NULL DEFAULT 0,
  bloqueado_ate DATETIME(6) NULL,
  CONSTRAINT pk_usuario PRIMARY KEY (id),
  CONSTRAINT uk_usuario_email UNIQUE (email),
  CONSTRAINT uk_usuario_loja UNIQUE (loja_id),
  CONSTRAINT fk_usuario_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_usuario_papel CHECK (
    (papel = 'ADMIN' AND loja_id IS NULL) OR (papel = 'LOJA' AND loja_id IS NOT NULL))
) ENGINE=InnoDB;

-- Cópia do schema-mysql.sql do spring-session-jdbc 4.2.0. Os nomes ficam em
-- maiúsculas: o MySQL no Linux não encontra a tabela em minúsculas.
CREATE TABLE SPRING_SESSION (
	PRIMARY_ID CHAR(36) NOT NULL,
	SESSION_ID CHAR(36) NOT NULL,
	CREATION_TIME BIGINT NOT NULL,
	LAST_ACCESS_TIME BIGINT NOT NULL,
	MAX_INACTIVE_INTERVAL INT NOT NULL,
	EXPIRY_TIME BIGINT NOT NULL,
	PRINCIPAL_NAME VARCHAR(100),
	CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC;

CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
	SESSION_PRIMARY_ID CHAR(36) NOT NULL,
	ATTRIBUTE_NAME VARCHAR(200) NOT NULL,
	ATTRIBUTE_BYTES BLOB NOT NULL,
	CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
	CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID) REFERENCES SPRING_SESSION(PRIMARY_ID) ON DELETE CASCADE
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC;
