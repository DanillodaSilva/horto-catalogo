package br.com.horto.pedidos;

import br.com.horto.comum.sessao.UsuarioSessao;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/painel/pedidos")
class PedidosController {

    private final PedidosServico pedidos;

    PedidosController(PedidosServico pedidos) {
        this.pedidos = pedidos;
    }

    /** Com {@code dia}, a lista é pelo dia desejado, e período, página e assinatura não contam. */
    @GetMapping
    PedidosPainel listar(@AuthenticationPrincipal UsuarioSessao usuario,
            @RequestParam(defaultValue = "30D") String periodo,
            @RequestParam(required = false) StatusPedido status,
            @RequestParam(required = false) Integer antesDe,
            @RequestParam(defaultValue = "false") boolean assinatura,
            @RequestParam(required = false) String dia,
            @RequestParam(required = false) String ate) {
        FaixaDeDias dias = FaixaDeDias.ler(dia, ate);
        return dias == null ? pedidos.listar(usuario.lojaId(), periodo, status, antesDe, assinatura)
                : pedidos.listarPorDia(usuario.lojaId(), dias, status);
    }

    @GetMapping("/agenda")
    AgendaPainel agenda(@AuthenticationPrincipal UsuarioSessao usuario) {
        return pedidos.agenda(usuario.lojaId());
    }

    /** O painel aberto pergunta de tempos em tempos. */
    @GetMapping("/novos")
    PedidosNovos novos(@AuthenticationPrincipal UsuarioSessao usuario) {
        return pedidos.novos(usuario.lojaId());
    }

    @PostMapping("/vistos")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void marcarVistos(@AuthenticationPrincipal UsuarioSessao usuario, @Valid @RequestBody VistosEntrada entrada) {
        pedidos.marcarVistos(usuario.lojaId(), entrada.conferidos());
    }

    @PutMapping("/{numero}/status")
    PedidoPainel mudarStatus(@AuthenticationPrincipal UsuarioSessao usuario, @PathVariable int numero,
            @Valid @RequestBody StatusEntrada entrada) {
        return pedidos.mudarStatus(usuario.lojaId(), numero, entrada.status());
    }
}
