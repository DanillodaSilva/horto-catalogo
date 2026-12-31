package br.com.horto.clube;

import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.web.Versoes;
import br.com.horto.endereco.Lojas;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ClubesServico implements Clubes {

    private final ClubeRepositorio clubes;
    private final Lojas lojas;

    ClubesServico(ClubeRepositorio clubes, Lojas lojas) {
        this.clubes = clubes;
        this.lojas = lojas;
    }

    @Override
    @Transactional(readOnly = true)
    public ClubePublico publico(long lojaId) {
        return clubes.findById(lojaId).map(Clube::publico).orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ValorDoClube> valor(long lojaId, TamanhoDoClube tamanho, RitmoDoClube ritmo) {
        return clubes.findById(lojaId).flatMap(clube -> clube.valor(tamanho, ritmo));
    }

    @Override
    @Transactional(readOnly = true)
    public ClubePainel painel(long lojaId) {
        return clubes.findById(lojaId).map(Clube::painel).orElse(ClubePainel.NUNCA_SALVO);
    }

    /** A trava da loja vem primeiro, como no pedido: a oferta não muda enquanto um pedido a confere. */
    @Override
    @Transactional
    public ClubePainel salvar(long lojaId, ClubeEntrada entrada) {
        if (entrada.tamanhos().stream().map(ClubeEntrada.Tamanho::tamanho).distinct().count()
                < entrada.tamanhos().size()) {
            throw ErroApi.campo("tamanhos", ClubeEntrada.REPETIDO);
        }
        if (entrada.ativo() && entrada.tamanhos().isEmpty()) {
            throw ErroApi.campo("tamanhos", "Preencha pelo menos um tamanho para ligar.");
        }
        lojas.travarParaPedido(lojaId);
        Clube clube = clubes.findById(lojaId).orElseGet(() -> new Clube(lojaId));
        Versoes.conferir(entrada.versao(), clube.versao());
        clube.alterar(entrada);
        return clubes.saveAndFlush(clube).painel();
    }
}
