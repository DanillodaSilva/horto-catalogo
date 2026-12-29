package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
class EnderecosServico implements Enderecos {

    private final PropriedadesApp app;
    private final Lojas lojas;
    private final LojaDominioRepositorio dominios;

    EnderecosServico(PropriedadesApp app, Lojas lojas, LojaDominioRepositorio dominios) {
        this.app = app;
        this.lojas = lojas;
        this.dominios = dominios;
    }

    @Override
    public String oficial(long lojaId) {
        return dominios.findByLojaIdAndStatus(lojaId, StatusDominio.ATIVO)
                .map(ativo -> app.enderecoDe(ativo.dominio()))
                .orElseGet(() -> incluso(lojas.exigir(lojaId).slug()));
    }

    @Override
    public Map<Long, String> oficiais(Collection<LojaDados> todas) {
        Map<Long, String> enderecos = new HashMap<>();
        todas.forEach(loja -> enderecos.put(loja.id(), incluso(loja.slug())));
        dominios.findByLojaIdInAndStatus(enderecos.keySet(), StatusDominio.ATIVO)
                .forEach(ativo -> enderecos.put(ativo.lojaId(), app.enderecoDe(ativo.dominio())));
        return enderecos;
    }

    @Override
    public String incluso(String slug) {
        return app.enderecoDe(slug + "." + app.dominioBase());
    }
}
