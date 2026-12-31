package br.com.horto.pedidos;

import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.Lojas;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/painel/atendimento")
class AtendimentoController {

    private final Lojas lojas;
    private final Agenda agenda;

    AtendimentoController(Lojas lojas, Agenda agenda) {
        this.lojas = lojas;
        this.agenda = agenda;
    }

    @GetMapping
    Atendimento atual(@AuthenticationPrincipal UsuarioSessao usuario) {
        return montar(lojas.exigir(usuario.lojaId()));
    }

    @PutMapping
    Atendimento alterar(@AuthenticationPrincipal UsuarioSessao usuario,
            @Valid @RequestBody AtendimentoEntrada entrada) {
        if (!entrada.fazRetirada() && !entrada.fazEntrega()) {
            throw ErroApi.campo("fazRetirada", AtendimentoEntrada.RECEBE);
        }
        return montar(lojas.alterarAtendimento(usuario.lojaId(), entrada.dados(), entrada.versao()));
    }

    private Atendimento montar(LojaDados loja) {
        DatasPedido datas = agenda.de(loja);
        return new Atendimento(datas.diasSemana(), loja.antecedenciaDias(), loja.horaLimite(), loja.fazRetirada(),
                loja.fazEntrega(), loja.versao(), datas.primeira());
    }
}
