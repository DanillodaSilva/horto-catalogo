package br.com.horto.seguranca;

import br.com.horto.comum.sessao.Papel;

record Eu(Papel papel, String email, boolean trocarSenha, LojaDoUsuario loja) {

    record LojaDoUsuario(String nome) {}
}
