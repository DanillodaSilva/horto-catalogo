package br.com.horto.produtos;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.portas.ProdutoPublico;
import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.comum.portas.UsoDeMidia;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.comum.web.Versoes;
import br.com.horto.endereco.Lojas;
import br.com.horto.midia.Midias;
import br.com.horto.midia.TipoMidia;
import br.com.horto.produtos.ProdutoRepositorio.FotoAtual;
import br.com.horto.produtos.ProdutoRepositorio.PorLoja;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ProdutosServico implements Produtos, ProdutosDaLoja, UsoDeMidia {

    static final int LIMITE = 300;

    private final ProdutoRepositorio produtos;
    private final Lojas lojas;
    private final Midias midias;
    private final Relogio relogio;

    ProdutosServico(ProdutoRepositorio produtos, Lojas lojas, Midias midias, Relogio relogio) {
        this.produtos = produtos;
        this.lojas = lojas;
        this.midias = midias;
        this.relogio = relogio;
    }

    ProdutosPainel todos(long lojaId) {
        return new ProdutosPainel(maisNovos(lojaId, LIMITE).stream().map(Produto::painel).toList(), LIMITE,
                lojas.campoExtra(lojaId));
    }

    /** A trava da loja vem primeiro: sem ela, dois cadastros ao mesmo tempo passariam do limite. */
    @Override
    @Transactional
    public ProdutoPainel criar(long lojaId, ProdutoEntrada entrada) {
        lojas.travarParaPedido(lojaId);
        if (produtos.countByLojaIdAndExcluidoEmIsNull(lojaId) >= LIMITE) {
            throw new ErroApi(CodigoErro.LIMITE_PRODUTOS);
        }
        conferirFoto(lojaId, entrada.fotoId());
        return produtos.saveAndFlush(new Produto(lojaId, entrada, relogio.agora())).painel();
    }

    @Transactional
    ProdutoPainel alterar(long lojaId, long id, ProdutoEntrada entrada) {
        Produto produto = exigir(lojaId, id);
        if (entrada.versao() == null) {
            throw ErroApi.campo("versao", ProdutoEntrada.ATUALIZE);
        }
        Versoes.conferir(entrada.versao(), produto.versao());
        conferirFoto(lojaId, entrada.fotoId());
        produto.alterar(entrada);
        return produto.painel();
    }

    /** Vale o último toque, por isso não confere a versão. */
    @Transactional
    ProdutoPainel mudarVenda(long lojaId, long id, boolean aVenda) {
        Produto produto = exigir(lojaId, id);
        produto.mudarVenda(aVenda);
        return produto.painel();
    }

    @Transactional
    void excluir(long lojaId, long id) {
        exigir(lojaId, id).excluir(relogio.agora());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProdutoDoPedido> paraPedido(long lojaId, Collection<Long> ids) {
        return produtos.findByLojaIdAndExcluidoEmIsNullAndIdIn(lojaId, ids).stream()
                .map(Produto::doPedido).toList();
    }

    @Override
    public Map<Long, String> fotos(long lojaId, Collection<Long> ids) {
        return ids.isEmpty() ? Map.of() : produtos.fotosDe(lojaId, ids).stream()
                .collect(Collectors.toMap(FotoAtual::getId, FotoAtual::getMidiaId));
    }

    @Override
    public List<ProdutoPublico> catalogo(long lojaId, int max) {
        return maisNovos(lojaId, max).stream().map(Produto::publico).toList();
    }

    @Override
    public List<String> primeirasFotos(long lojaId, int max) {
        return produtos.fotos(lojaId, Limit.of(max));
    }

    @Override
    public Map<Long, Long> contar(Collection<Long> lojaIds) {
        return produtos.contar(lojaIds).stream()
                .collect(Collectors.toMap(PorLoja::getLojaId, PorLoja::getQuantidade));
    }

    @Override
    public Set<String> emUso(Collection<String> midiaIds) {
        return produtos.fotosEmUso(midiaIds);
    }

    private List<Produto> maisNovos(long lojaId, int max) {
        return produtos.findByLojaIdAndExcluidoEmIsNullOrderByCriadoEmDescIdDesc(lojaId, Limit.of(max));
    }

    private Produto exigir(long lojaId, long id) {
        return produtos.travar(lojaId, id).orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
    }

    private void conferirFoto(long lojaId, String fotoId) {
        if (fotoId != null) {
            midias.exigir(lojaId, fotoId, TipoMidia.PRODUTO);
        }
    }
}
