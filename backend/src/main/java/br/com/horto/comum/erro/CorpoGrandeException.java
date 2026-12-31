package br.com.horto.comum.erro;

import java.io.IOException;

/** Lançada durante a leitura de um corpo que passou do limite sem ter dito o tamanho antes. */
public class CorpoGrandeException extends IOException {
}
