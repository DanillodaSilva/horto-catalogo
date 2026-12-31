package br.com.horto.produtos;

import br.com.horto.endereco.CampoExtra;
import java.util.List;

/** {@code campoExtra}: a marcação que o formulário mostra; nulo se a loja não usa nenhuma. */
record ProdutosPainel(List<ProdutoPainel> produtos, int limite, CampoExtra campoExtra) {}
