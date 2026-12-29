package br.com.horto.midia;

import br.com.horto.comum.sessao.UsuarioSessao;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
class EnvioPainelController {

    private final Midias midias;

    EnvioPainelController(Midias midias) {
        this.midias = midias;
    }

    @PostMapping("/api/painel/midia")
    @ResponseStatus(HttpStatus.CREATED)
    FotoEnviada enviar(@AuthenticationPrincipal UsuarioSessao usuario, @RequestParam MultipartFile arquivo) {
        return new FotoEnviada(midias.receber(usuario.lojaId(), TipoMidia.PRODUTO, arquivo));
    }
}
