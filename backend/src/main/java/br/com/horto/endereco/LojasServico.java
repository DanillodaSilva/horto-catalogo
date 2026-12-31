package br.com.horto.endereco;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.comum.web.Versoes;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import javax.sql.DataSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class LojasServico implements Lojas {

    private static final int ESPERA_DA_TRAVA = 5;

    private final LojaRepositorio lojas;
    private final LojaVisualRepositorio visuais;
    private final ApplicationEventPublisher eventos;
    private final Relogio relogio;
    private final JdbcTemplate comEsperaCurta;

    LojasServico(LojaRepositorio lojas, LojaVisualRepositorio visuais, ApplicationEventPublisher eventos,
            Relogio relogio, DataSource banco) {
        this.lojas = lojas;
        this.visuais = visuais;
        this.eventos = eventos;
        this.relogio = relogio;
        this.comEsperaCurta = new JdbcTemplate(banco);
        this.comEsperaCurta.setQueryTimeout(ESPERA_DA_TRAVA);
    }

    @Override
    @Transactional(readOnly = true)
    public LojaDados exigir(long lojaId) {
        return lojas.findById(lojaId).orElseThrow(LojasServico::naoEncontrada).dados();
    }

    @Override
    @Transactional(readOnly = true)
    public List<LojaDados> todas() {
        return lojas.findAllByOrderByNomeAscIdAsc().stream().map(Loja::dados).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public VisualDados visual(long lojaId) {
        return visuais.findById(lojaId).orElseThrow(LojasServico::naoEncontrada).dados();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, VisualDados> visuais(Collection<Long> lojaIds) {
        return visuais.findAllById(lojaIds).stream()
                .collect(Collectors.toMap(LojaVisual::lojaId, LojaVisual::dados));
    }

    @Override
    @Transactional(readOnly = true)
    public CampoExtra campoExtra(long lojaId) {
        return visuais.findById(lojaId).orElseThrow(LojasServico::naoEncontrada).modelo().campoExtra();
    }

    @Override
    @Transactional
    public LojaDados criar(NovaLoja nova) {
        Slug.conferir(nova.slug());
        if (lojas.existsBySlug(nova.slug())) {
            throw slugEmUso();
        }
        Loja loja;
        try {
            loja = lojas.saveAndFlush(new Loja(nova, relogio.agora()));
        } catch (DataIntegrityViolationException e) {
            throw slugEmUso();
        }
        visuais.saveAndFlush(new LojaVisual(loja.id(), nova.modelo(), nova.cores()));
        eventos.publishEvent(new LojaCriada(loja.id()));
        eventos.publishEvent(new LojaMudou(loja.id()));
        return loja.dados();
    }

    @Override
    @Transactional
    public LojaDados alterarDados(long lojaId, DadosLoja dados, int versao) {
        return alterar(lojaId, versao, loja -> {
            loja.alterar(dados);
            return loja.dados();
        });
    }

    @Override
    @Transactional
    public LojaDados alterarAtendimento(long lojaId, DadosAtendimento atendimento, int versao) {
        return alterar(lojaId, versao, loja -> {
            loja.alterar(atendimento);
            return loja.dados();
        });
    }

    private LojaDados alterar(long lojaId, int versao, Function<Loja, LojaDados> mudanca) {
        Loja loja = lojas.travar(lojaId).orElseThrow(LojasServico::naoEncontrada);
        Versoes.conferir(versao, loja.versao());
        return mudanca.apply(loja);
    }

    @Override
    @Transactional
    public VisualDados alterarVisual(long lojaId, Visual visual, int versao) {
        LojaVisual atual = visuais.travar(lojaId).orElseThrow(LojasServico::naoEncontrada);
        Versoes.conferir(versao, atual.versao());
        atual.alterar(visual);
        return atual.dados();
    }

    @Override
    @Transactional
    public void alterarStatus(long lojaId, StatusLoja status) {
        if (!lojas.existsById(lojaId)) {
            throw naoEncontrada();
        }
        lojas.alterarStatus(lojaId, status.name());
        eventos.publishEvent(new LojaMudou(lojaId));
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public LojaTravada travarParaPedido(long lojaId) {
        return comEsperaCurta.query("select * from loja where id = ? for update",
                        (linha, numero) -> new LojaTravada(daLinha(linha), linha.getInt("proximo_pedido")), lojaId)
                .stream().findFirst().orElseThrow(LojasServico::naoEncontrada);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void avancarNumero(long lojaId) {
        comEsperaCurta.update("update loja set proximo_pedido = proximo_pedido + 1 where id = ?", lojaId);
    }

    private static LojaDados daLinha(ResultSet linha) throws SQLException {
        return new LojaDados(linha.getLong("id"), linha.getString("slug"), linha.getString("nome"),
                linha.getString("cidade"), linha.getString("whatsapp"),
                StatusLoja.valueOf(linha.getString("status")), linha.getBoolean("faz_retirada"),
                linha.getBoolean("faz_entrega"),
                new ConversorDiasSemana().convertToEntityAttribute(linha.getString("dias_semana")),
                linha.getInt("antecedencia_dias"), linha.getObject("hora_limite", LocalTime.class),
                linha.getInt("versao"));
    }

    private static ErroApi naoEncontrada() {
        return new ErroApi(CodigoErro.NAO_ENCONTRADO);
    }

    private static ErroApi slugEmUso() {
        return ErroApi.campo("slug", "Este endereço já está em uso. Escolha outro.");
    }
}
