package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
class EnderecosPermitidos {

    private final LojaRepositorio lojas;
    private final LojaDominioRepositorio dominios;
    private final String base;

    EnderecosPermitidos(LojaRepositorio lojas, LojaDominioRepositorio dominios, PropriedadesApp app) {
        this.lojas = lojas;
        this.dominios = dominios;
        this.base = app.dominioBase();
    }

    /** Inclui loja pausada e domínio ainda pendente, que já precisam do certificado. */
    boolean permite(String informado) {
        String host = NomeDeHost.normalizar(informado);
        if (host == null) {
            return false;
        }
        if (Set.of(base, "www." + base, "admin." + base, "painel." + base).contains(host)) {
            return true;
        }
        if (host.endsWith("." + base)) {
            String rotulo = host.substring(0, host.length() - base.length() - 1);
            return Slug.valido(rotulo) && lojas.existsBySlug(rotulo);
        }
        return dominios.existsByDominio(host.startsWith("www.") ? host.substring(4) : host);
    }
}
