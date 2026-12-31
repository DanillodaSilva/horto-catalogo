package br.com.horto.clube;

import br.com.horto.comum.sessao.UsuarioSessao;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/painel/clube")
class ClubeController {

    private final Clubes clubes;

    ClubeController(Clubes clubes) {
        this.clubes = clubes;
    }

    @GetMapping
    ClubePainel atual(@AuthenticationPrincipal UsuarioSessao usuario) {
        return clubes.painel(usuario.lojaId());
    }

    @PutMapping
    ClubePainel salvar(@AuthenticationPrincipal UsuarioSessao usuario, @Valid @RequestBody ClubeEntrada entrada) {
        return clubes.salvar(usuario.lojaId(), entrada);
    }
}
