package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Descobre pelo host o que abrir. A resposta vem de um cache curto e decide só a tela. */
@Component
class ResolvedorDeEndereco {

    private final LojaRepositorio lojas;
    private final LojaDominioRepositorio dominios;
    private final PropriedadesApp app;
    private final Cache<String, Resolucao> cache = Caffeine.newBuilder()
            .maximumSize(10_000)
            .expireAfterWrite(Duration.ofSeconds(30))
            .build();

    ResolvedorDeEndereco(LojaRepositorio lojas, LojaDominioRepositorio dominios, PropriedadesApp app) {
        this.lojas = lojas;
        this.dominios = dominios;
        this.app = app;
    }

    Resolucao resolver(String hostInformado) {
        String host = NomeDeHost.normalizar(hostInformado);
        return host == null ? Resolucao.DESCONHECIDA : cache.get(host, this::procurar);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void aoMudar(LojaMudou evento) {
        cache.invalidateAll();
    }

    private Resolucao procurar(String host) {
        String base = app.dominioBase();
        if (host.equals(base) || host.equals("www." + base)) {
            return Resolucao.de(new ContextoEndereco.Neutro());
        }
        if (host.endsWith("." + base)) {
            return doSistema(host.substring(0, host.length() - base.length() - 1));
        }
        String dominio = host.startsWith("www.") ? host.substring(4) : host;
        return dominios.findByDominioAndStatus(dominio, StatusDominio.ATIVO)
                .flatMap(ativo -> lojas.findById(ativo.lojaId()))
                .map(loja -> daLoja(loja, host))
                .orElse(Resolucao.DESCONHECIDA);
    }

    private Resolucao doSistema(String rotulo) {
        return switch (rotulo) {
            case "admin" -> Resolucao.de(new ContextoEndereco.Admin());
            case "painel" -> Resolucao.de(new ContextoEndereco.Painel());
            default -> Optional.of(rotulo).filter(Slug::valido)
                    .flatMap(lojas::findBySlug)
                    .map(loja -> daLoja(loja, rotulo + "." + app.dominioBase()))
                    .orElse(Resolucao.DESCONHECIDA);
        };
    }

    private Resolucao daLoja(Loja loja, String host) {
        String oficial = dominios.findByLojaIdAndStatus(loja.id(), StatusDominio.ATIVO)
                .map(LojaDominio::dominio)
                .orElse(loja.slug() + "." + app.dominioBase());
        return new Resolucao(
                new ContextoEndereco.Loja(loja.id(), loja.slug(), loja.status() == StatusLoja.PAUSADA),
                host.equals(oficial) ? null : app.enderecoDe(oficial));
    }
}
