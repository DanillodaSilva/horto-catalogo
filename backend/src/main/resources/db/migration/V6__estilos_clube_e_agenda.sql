-- O MySQL não desfaz mudança de tabela: se parar no meio, a volta é pelo backup feito antes de publicar.

-- Estilos em três passos: ampliar a lista, converter e remover os antigos.
ALTER TABLE loja_visual
  MODIFY modelo ENUM('CAPA','VITRINE','REVISTA','PETALA','MATA','CORES','TRACO','NOITE','RODA') NOT NULL DEFAULT 'PETALA';
UPDATE loja_visual SET modelo = CASE modelo
  WHEN 'CAPA' THEN 'PETALA' WHEN 'VITRINE' THEN 'CORES' WHEN 'REVISTA' THEN 'MATA' ELSE modelo END;
ALTER TABLE loja_visual
  MODIFY modelo ENUM('PETALA','MATA','CORES','TRACO','NOITE','RODA') NOT NULL DEFAULT 'PETALA';

-- Letras e cor de abertura. Os visuais atuais abrem na cor do texto que já usavam.
ALTER TABLE loja_visual
  MODIFY letra ENUM('GILDA','CORMORANT','BELLOTA','ITALIANA','QUICKSAND','POIRET','TILTNEON','SHRIKHAND') NOT NULL DEFAULT 'GILDA',
  ADD COLUMN cor_abertura CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER cor_contorno;
UPDATE loja_visual SET cor_abertura = cor_texto;
ALTER TABLE loja_visual
  MODIFY cor_abertura CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL;
ALTER TABLE loja_visual DROP CHECK ck_visual_cores;
ALTER TABLE loja_visual ADD CONSTRAINT ck_visual_cores CHECK (
  REGEXP_LIKE(cor_fundo, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_papel, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_faixa, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_botao, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_preco, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_texto, '^#[0-9a-f]{6}\\z', 'c')
  AND REGEXP_LIKE(cor_contorno, '^#[0-9a-f]{6}\\z', 'c') AND REGEXP_LIKE(cor_abertura, '^#[0-9a-f]{6}\\z', 'c'));

-- Ocasião, luz e cor da planta.
ALTER TABLE produto
  ADD COLUMN ocasioes SET('AMOR','MAE','ANIVERSARIO','DESCULPA','CASA') NOT NULL DEFAULT '',
  ADD COLUMN luz SET('SOMBRA','CLARO','MANHA','PLENO') NOT NULL DEFAULT '',
  ADD COLUMN cor ENUM('AMARELO','VERMELHO','AZUL','BRANCO','ROSA') NULL;

-- Clube de assinatura: um por loja, com até três tamanhos.
CREATE TABLE clube (
  loja_id BIGINT NOT NULL, ativo BOOLEAN NOT NULL DEFAULT FALSE,
  desconto_semanal TINYINT NOT NULL DEFAULT 0, desconto_quinzenal TINYINT NOT NULL DEFAULT 0,
  versao INT NOT NULL DEFAULT 0,
  CONSTRAINT pk_clube PRIMARY KEY (loja_id),
  CONSTRAINT fk_clube_loja FOREIGN KEY (loja_id) REFERENCES loja (id),
  CONSTRAINT ck_clube_descontos CHECK (desconto_semanal BETWEEN 0 AND 30 AND desconto_quinzenal BETWEEN 0 AND 30)
) ENGINE=InnoDB;
CREATE TABLE clube_tamanho (
  loja_id BIGINT NOT NULL, tamanho ENUM('P','M','G') NOT NULL, nome VARCHAR(30) NOT NULL,
  apoio VARCHAR(40) NULL, preco_centavos BIGINT NOT NULL,
  CONSTRAINT pk_clube_tamanho PRIMARY KEY (loja_id, tamanho),
  CONSTRAINT fk_tamanho_clube FOREIGN KEY (loja_id) REFERENCES clube (loja_id),
  CONSTRAINT ck_tamanho_preco CHECK (preco_centavos BETWEEN 100 AND 200000)
) ENGINE=InnoDB;

-- periodo é nulo só nos pedidos anteriores. Assinatura: tudo preenchido ou tudo nulo; os IS NOT NULL são
-- necessários porque CHECK com resultado nulo passa.
ALTER TABLE pedido
  ADD COLUMN periodo ENUM('MANHA','TARDE') NULL,
  ADD COLUMN clube_tamanho ENUM('P','M','G') NULL,
  ADD COLUMN clube_ritmo ENUM('SEMANAL','QUINZENAL','MENSAL') NULL,
  ADD COLUMN clube_nome VARCHAR(30) NULL,
  ADD COLUMN clube_centavos BIGINT NULL,
  ADD CONSTRAINT ck_pedido_clube CHECK (
    (clube_tamanho IS NULL AND clube_ritmo IS NULL AND clube_nome IS NULL AND clube_centavos IS NULL)
    OR (clube_tamanho IS NOT NULL AND clube_ritmo IS NOT NULL AND clube_nome IS NOT NULL
        AND clube_centavos IS NOT NULL AND clube_centavos BETWEEN 100 AND 800000)),
  ADD INDEX ix_pedido_data (loja_id, data_desejada);
