package br.com.horto.admin;

import br.com.horto.comum.erro.ErroApi;
import br.com.horto.endereco.VisualDados;
import br.com.horto.midia.FotoEnviada;
import br.com.horto.midia.TipoMidia;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/hortos")
class HortosController {

    private final HortosServico hortos;

    HortosController(HortosServico hortos) {
        this.hortos = hortos;
    }

    @GetMapping
    HortosAdmin todos() {
        return hortos.todos();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    HortoCriado criar(@Valid @RequestBody HortoNovo novo) {
        return hortos.criar(novo);
    }

    @GetMapping("/{id}")
    HortoDetalhe detalhe(@PathVariable long id) {
        return hortos.detalhe(id);
    }

    @PutMapping("/{id}")
    HortoDetalhe alterar(@PathVariable long id, @Valid @RequestBody HortoAlteracao dados) {
        return hortos.alterar(id, dados);
    }

    @PutMapping("/{id}/visual")
    VisualDados alterarVisual(@PathVariable long id, @Valid @RequestBody VisualEntrada visual) {
        return hortos.alterarVisual(id, visual);
    }

    @PostMapping("/{id}/midia")
    @ResponseStatus(HttpStatus.CREATED)
    FotoEnviada enviarFoto(@PathVariable long id, @RequestParam TipoMidia tipo, @RequestParam MultipartFile arquivo) {
        if (tipo == TipoMidia.PRODUTO) {
            throw ErroApi.campo("tipo", "Escolha capa ou logo.");
        }
        return new FotoEnviada(hortos.receberFoto(id, tipo, arquivo));
    }

    @PutMapping("/{id}/dominio")
    DominioResposta definirDominio(@PathVariable long id, @RequestBody DominioEntrada entrada) {
        return hortos.definirDominio(id, entrada.dominio());
    }

    @PostMapping("/{id}/dominio/verificar")
    DominioResposta verificarDominio(@PathVariable long id) {
        return hortos.verificarDominio(id);
    }

    @DeleteMapping("/{id}/dominio")
    DominioResposta removerDominio(@PathVariable long id) {
        return hortos.removerDominio(id);
    }

    @PostMapping("/{id}/senha")
    SenhaProvisoria gerarSenha(@PathVariable long id) {
        return new SenhaProvisoria(hortos.gerarSenha(id));
    }

    @PutMapping("/{id}/status")
    HortoResumo alterarStatus(@PathVariable long id, @Valid @RequestBody StatusEntrada entrada) {
        return hortos.alterarStatus(id, entrada.status());
    }
}
