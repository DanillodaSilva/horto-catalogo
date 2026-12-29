package br.com.horto.admin;

import br.com.horto.comum.web.SemControle;
import br.com.horto.comum.web.Textos;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Modelo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record HortoNovo(
        @NotNull(message = Mensagens.NOME) @Size(max = 50, message = Mensagens.ATE_50) @SemControle String nome,
        @Size(max = 50, message = Mensagens.ATE_50) @SemControle String cidade,
        @Pattern(regexp = WhatsApp.FORMATO, message = Mensagens.WHATSAPP) String whatsapp,
        @NotNull(message = Mensagens.EMAIL) @Size(max = 160, message = Mensagens.EMAIL)
        @Pattern(regexp = Mensagens.FORMATO_EMAIL, message = Mensagens.EMAIL) String email,
        @NotNull(message = "Use pelo menos 3 letras ou números.")
        @Size(min = 3, message = "Use pelo menos 3 letras ou números.") String slug,
        @NotNull(message = Mensagens.MODELO) Modelo modelo,
        @NotNull(message = Mensagens.CORES) @Valid Cores cores) {

    HortoNovo {
        nome = Textos.limpar(nome);
        cidade = Textos.limpar(cidade);
        whatsapp = WhatsApp.normalizar(whatsapp);
        email = Textos.limpar(email);
        slug = Textos.limpar(slug);
    }
}
