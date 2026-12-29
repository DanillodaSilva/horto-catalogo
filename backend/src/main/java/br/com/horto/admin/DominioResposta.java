package br.com.horto.admin;

import br.com.horto.endereco.ResultadoDns;

record DominioResposta(Dominio dominio, String endereco, ResultadoDns verificacao) {}
