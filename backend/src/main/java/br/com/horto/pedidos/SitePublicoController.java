package br.com.horto.pedidos;

import br.com.horto.clube.Clubes;
import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.comum.web.IpCliente;
import br.com.horto.endereco.ContextoAtual;
import br.com.horto.endereco.Enderecos;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.Lojas;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** O que o site da loja usa. A loja vem sempre do endereço acessado. */
@RestController
@RequestMapping("/api/publico")
class SitePublicoController {

    private static final int TODOS = 300;

    private final Lojas lojas;
    private final Enderecos enderecos;
    private final ProdutosDaLoja produtos;
    private final Agenda agenda;
    private final Clubes clubes;
    private final EnvioDePedido envio;

    SitePublicoController(Lojas lojas, Enderecos enderecos, ProdutosDaLoja produtos, Agenda agenda,
            Clubes clubes, EnvioDePedido envio) {
        this.lojas = lojas;
        this.enderecos = enderecos;
        this.produtos = produtos;
        this.agenda = agenda;
        this.clubes = clubes;
        this.envio = envio;
    }

    @GetMapping("/loja")
    LojaPublica loja(HttpServletRequest requisicao) {
        LojaDados loja = lojas.exigir(ContextoAtual.exigirLoja(requisicao).lojaId());
        // O endereço fica guardado em memória por alguns segundos; o banco sabe da pausa na hora.
        if (loja.pausada()) {
            throw new ErroApi(CodigoErro.LOJA_INDISPONIVEL);
        }
        return new LojaPublica(loja.nome(), loja.cidade(), loja.whatsapp(), enderecos.oficial(loja.id()),
                lojas.visual(loja.id()).semVersao(), loja.fazRetirada(), loja.fazEntrega(), agenda.de(loja),
                produtos.catalogo(loja.id(), TODOS), clubes.publico(loja.id()));
    }

    @PostMapping("/pedidos")
    ResponseEntity<PedidoCriado> pedir(HttpServletRequest requisicao, @Valid @RequestBody PedidoEntrada entrada) {
        EnvioDePedido.Envio resultado = envio.enviar(ContextoAtual.exigirLoja(requisicao).lojaId(), entrada,
                IpCliente.de(requisicao));
        return ResponseEntity.status(resultado.novo() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(resultado.pedido());
    }
}
