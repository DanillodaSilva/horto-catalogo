-- Conferências diárias seguidas em que o DNS respondeu com outro destino.
ALTER TABLE loja_dominio ADD COLUMN conferencias_erradas INT NOT NULL DEFAULT 0;
