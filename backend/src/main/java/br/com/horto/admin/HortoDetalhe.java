package br.com.horto.admin;

import br.com.horto.comum.portas.ProdutoPublico;
import br.com.horto.endereco.DiaSemana;
import br.com.horto.endereco.StatusLoja;
import br.com.horto.endereco.VisualDados;
import java.util.List;
import java.util.Set;

record HortoDetalhe(long id, String slug, String nome, String cidade, String whatsapp, String email,
        StatusLoja status, int versao, String enderecoIncluso, String endereco, boolean fazRetirada,
        boolean fazEntrega, Set<DiaSemana> diasSemana, VisualDados visual, Dominio dominio,
        List<ProdutoPublico> produtosPrevia) {}
