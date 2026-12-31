package br.com.horto.admin;

import br.com.horto.endereco.StatusLoja;
import br.com.horto.endereco.Visual;

record HortoResumo(long id, String slug, String nome, String email, StatusLoja status, String endereco,
        Visual visual, long produtos, long pedidos, long pedidosNoMes, long vendasNoMes) {}
