package br.com.horto.endereco;

import java.util.Collection;
import java.util.List;
import java.util.Map;

public interface Lojas {

    /** Loja inexistente vira 404. */
    LojaDados exigir(long lojaId);

    /** Por nome. */
    List<LojaDados> todas();

    VisualDados visual(long lojaId);

    Map<Long, VisualDados> visuais(Collection<Long> lojaIds);

    /** Marcação de produto que o estilo da loja usa; nulo se nenhuma. */
    CampoExtra campoExtra(long lojaId);

    LojaDados criar(NovaLoja nova);

    LojaDados alterarDados(long lojaId, DadosLoja dados, int versao);

    LojaDados alterarAtendimento(long lojaId, DadosAtendimento atendimento, int versao);

    VisualDados alterarVisual(long lojaId, Visual visual, int versao);

    void alterarStatus(long lojaId, StatusLoja status);

    /** Trava a linha da loja até o fim da transação de quem chama. Espera no máximo 5 segundos. */
    LojaTravada travarParaPedido(long lojaId);

    void avancarNumero(long lojaId);
}
