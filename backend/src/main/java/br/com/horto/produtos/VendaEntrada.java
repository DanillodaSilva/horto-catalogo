package br.com.horto.produtos;

import jakarta.validation.constraints.NotNull;

record VendaEntrada(@NotNull(message = "Diga se o produto está à venda.") Boolean aVenda) {}
