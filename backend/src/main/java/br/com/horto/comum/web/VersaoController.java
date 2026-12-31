package br.com.horto.comum.web;

import br.com.horto.comum.PropriedadesApp;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class VersaoController {

    private final PropriedadesApp app;

    VersaoController(PropriedadesApp app) {
        this.app = app;
    }

    @GetMapping("/api/versao")
    Versao versao() {
        return new Versao(app.commit());
    }

    record Versao(String commit) {}
}
