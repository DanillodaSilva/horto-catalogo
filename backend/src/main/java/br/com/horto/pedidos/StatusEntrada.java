package br.com.horto.pedidos;

import jakarta.validation.constraints.NotNull;

record StatusEntrada(@NotNull(message = "Escolha o status do pedido.") StatusPedido status) {}
