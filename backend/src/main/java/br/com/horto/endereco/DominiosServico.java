package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.tempo.Relogio;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
class DominiosServico implements Dominios {

    private final LojaDominioRepositorio dominios;
    private final Lojas lojas;
    private final ConsultaDns dns;
    private final PropriedadesApp app;
    private final Relogio relogio;
    private final ApplicationEventPublisher eventos;
    private final TransactionTemplate transacao;

    DominiosServico(LojaDominioRepositorio dominios, Lojas lojas, ConsultaDns dns, PropriedadesApp app,
            Relogio relogio, ApplicationEventPublisher eventos, TransactionTemplate transacao) {
        this.dominios = dominios;
        this.lojas = lojas;
        this.dns = dns;
        this.app = app;
        this.relogio = relogio;
        this.eventos = eventos;
        this.transacao = transacao;
    }

    @Override
    public DominioDados atual(long lojaId) {
        return dominios.findById(lojaId).map(LojaDominio::dados).orElse(null);
    }

    @Override
    @Transactional
    public DominioDados definir(long lojaId, String digitado) {
        lojas.exigir(lojaId);
        String dominio = NomeDeDominio.normalizar(digitado, app.dominioBase());
        try {
            LojaDominio salvo = dominios.saveAndFlush(new LojaDominio(lojaId, dominio));
            eventos.publishEvent(new LojaMudou(lojaId));
            return salvo.dados();
        } catch (DataIntegrityViolationException e) {
            throw ErroApi.campo("dominio", "Outro horto já usa este domínio.");
        }
    }

    /** A consulta fica fora da transação, para não prender uma conexão do banco esperando o DNS. */
    @Override
    public ResultadoDns verificar(long lojaId) {
        String dominio = dominios.findById(lojaId).map(LojaDominio::dominio)
                .orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
        ResultadoDns resultado = avaliar(dns.consultar(dominio));
        if (resultado.situacao() == ResultadoDns.Situacao.ATIVO) {
            transacao.executeWithoutResult(status -> {
                if (dominios.ativar(lojaId, dominio, relogio.agora()) == 0) {
                    throw new ErroApi(CodigoErro.VERSAO_DESATUALIZADA);
                }
                eventos.publishEvent(new LojaMudou(lojaId));
            });
        }
        return resultado;
    }

    /** Um registro sobrando, mesmo com o certo presente, levaria parte das visitas a outro servidor. */
    private ResultadoDns avaliar(RespostaDns resposta) {
        var encontrados = Stream.concat(resposta.a().stream(), resposta.aaaa().stream()).distinct().toList();
        ResultadoDns.Situacao situacao;
        if (!resposta.respondeu()) {
            situacao = ResultadoDns.Situacao.SEM_RESPOSTA;
        } else if (encontrados.isEmpty()) {
            situacao = ResultadoDns.Situacao.SEM_REGISTRO;
        } else if (Set.copyOf(encontrados).equals(Set.of(app.ipPublico()))) {
            situacao = ResultadoDns.Situacao.ATIVO;
        } else {
            situacao = ResultadoDns.Situacao.OUTRO_DESTINO;
        }
        return new ResultadoDns(situacao, encontrados);
    }

    @Override
    @Transactional
    public void remover(long lojaId) {
        lojas.exigir(lojaId);
        dominios.deleteById(lojaId);
        eventos.publishEvent(new LojaMudou(lojaId));
    }
}
