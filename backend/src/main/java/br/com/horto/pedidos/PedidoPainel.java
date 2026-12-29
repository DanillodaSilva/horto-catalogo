package br.com.horto.pedidos;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

record PedidoPainel(int numero, List<PedidoCriado.ItemDoPedido> itens, long totalCentavos, LocalDate dataDesejada,
        Modalidade modalidade, StatusPedido status, Instant criadoEm, Instant statusEm) {}
