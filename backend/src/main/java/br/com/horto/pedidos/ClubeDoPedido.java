package br.com.horto.pedidos;

import br.com.horto.clube.RitmoDoClube;
import br.com.horto.clube.TamanhoDoClube;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/** Assinatura com o nome e o valor por mês do momento do pedido, que não acompanham a oferta. */
@Embeddable
public record ClubeDoPedido(
        @Column(name = "clube_tamanho") @Enumerated(EnumType.STRING) TamanhoDoClube tamanho,
        @Column(name = "clube_ritmo") @Enumerated(EnumType.STRING) RitmoDoClube ritmo,
        @Column(name = "clube_nome") String nome,
        @Column(name = "clube_centavos") Long centavos) {}
