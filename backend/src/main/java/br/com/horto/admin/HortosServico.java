package br.com.horto.admin;

import br.com.horto.comum.PropriedadesApp;
import br.com.horto.comum.portas.MesDaLoja;
import br.com.horto.comum.portas.PedidosDaLoja;
import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.endereco.DadosLoja;
import br.com.horto.endereco.Dominios;
import br.com.horto.endereco.Enderecos;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.Lojas;
import br.com.horto.endereco.NovaLoja;
import br.com.horto.endereco.ResultadoDns;
import br.com.horto.endereco.StatusLoja;
import br.com.horto.endereco.VisualDados;
import br.com.horto.midia.Midias;
import br.com.horto.midia.TipoMidia;
import br.com.horto.seguranca.Acessos;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
class HortosServico {

    private static final int PRODUTOS_NA_PREVIA = 12;

    private final Lojas lojas;
    private final Enderecos enderecos;
    private final Dominios dominios;
    private final Acessos acessos;
    private final Midias midias;
    private final PropriedadesApp app;
    private final ObjectProvider<ProdutosDaLoja> produtos;
    private final ObjectProvider<PedidosDaLoja> pedidos;

    HortosServico(Lojas lojas, Enderecos enderecos, Dominios dominios, Acessos acessos, Midias midias,
            PropriedadesApp app, ObjectProvider<ProdutosDaLoja> produtos, ObjectProvider<PedidosDaLoja> pedidos) {
        this.lojas = lojas;
        this.enderecos = enderecos;
        this.dominios = dominios;
        this.acessos = acessos;
        this.midias = midias;
        this.app = app;
        this.produtos = produtos;
        this.pedidos = pedidos;
    }

    HortosAdmin todos() {
        return HortosAdmin.de(resumir(lojas.todas()));
    }

    HortoDetalhe detalhe(long id) {
        return detalhar(lojas.exigir(id));
    }

    @Transactional
    HortoCriado criar(HortoNovo novo) {
        Contraste.exigir(novo.cores());
        LojaDados loja = lojas.criar(new NovaLoja(novo.slug(), novo.nome(), novo.cidade(), novo.whatsapp(),
                novo.modelo(), novo.cores()));
        String senha = acessos.criarParaLoja(loja.id(), novo.email());
        return new HortoCriado(detalhar(loja), senha);
    }

    @Transactional
    HortoDetalhe alterar(long id, HortoAlteracao dados) {
        LojaDados loja = lojas.alterarDados(id,
                new DadosLoja(dados.nome(), dados.cidade(), dados.whatsapp()), dados.versao());
        acessos.alterarEmail(id, dados.email());
        return detalhar(loja);
    }

    @Transactional
    VisualDados alterarVisual(long id, VisualEntrada entrada) {
        lojas.exigir(id);
        Contraste.exigir(entrada.cores());
        if (entrada.capaId() != null) {
            midias.exigir(id, entrada.capaId(), TipoMidia.CAPA);
        }
        if (entrada.logoId() != null) {
            midias.exigir(id, entrada.logoId(), TipoMidia.LOGO);
        }
        return lojas.alterarVisual(id, entrada.visual(), entrada.versao());
    }

    String receberFoto(long id, TipoMidia tipo, MultipartFile arquivo) {
        lojas.exigir(id);
        return midias.receber(id, tipo, arquivo);
    }

    DominioResposta definirDominio(long id, String dominio) {
        dominios.definir(id, dominio);
        return situacaoDoDominio(id, null);
    }

    DominioResposta verificarDominio(long id) {
        return situacaoDoDominio(id, dominios.verificar(id));
    }

    DominioResposta removerDominio(long id) {
        dominios.remover(id);
        return situacaoDoDominio(id, null);
    }

    String gerarSenha(long id) {
        return acessos.gerarNovaSenha(id);
    }

    HortoResumo alterarStatus(long id, StatusLoja status) {
        lojas.exigir(id);
        // As sessões caem antes de reativar: enquanto está pausada, ninguém abre outra.
        if (status == StatusLoja.ATIVA) {
            acessos.encerrarSessoes(id);
        }
        lojas.alterarStatus(id, status);
        return resumir(List.of(lojas.exigir(id))).getFirst();
    }

    private DominioResposta situacaoDoDominio(long id, ResultadoDns verificacao) {
        return new DominioResposta(Dominio.de(dominios.atual(id), app.ipPublico()), enderecos.oficial(id),
                verificacao);
    }

    private HortoDetalhe detalhar(LojaDados loja) {
        ProdutosDaLoja catalogo = produtos.getIfAvailable();
        return new HortoDetalhe(loja.id(), loja.slug(), loja.nome(), loja.cidade(), loja.whatsapp(),
                acessos.emails(List.of(loja.id())).get(loja.id()), loja.status(), loja.versao(),
                enderecos.incluso(loja.slug()), enderecos.oficial(loja.id()), loja.fazRetirada(),
                loja.fazEntrega(), loja.diasSemana(), lojas.visual(loja.id()),
                Dominio.de(dominios.atual(loja.id()), app.ipPublico()),
                catalogo == null ? List.of() : catalogo.catalogo(loja.id(), PRODUTOS_NA_PREVIA));
    }

    private List<HortoResumo> resumir(List<LojaDados> escolhidas) {
        List<Long> ids = escolhidas.stream().map(LojaDados::id).toList();
        Map<Long, VisualDados> visuais = lojas.visuais(ids);
        Map<Long, String> emails = acessos.emails(ids);
        Map<Long, String> oficiais = enderecos.oficiais(escolhidas);
        ProdutosDaLoja catalogo = produtos.getIfAvailable();
        PedidosDaLoja recebidos = pedidos.getIfAvailable();
        Map<Long, Long> qtdProdutos = catalogo == null ? Map.of() : catalogo.contar(ids);
        Map<Long, Long> qtdPedidos = recebidos == null ? Map.of() : recebidos.contar(ids);
        Map<Long, MesDaLoja> meses = recebidos == null ? Map.of() : recebidos.noMes(ids);
        return escolhidas.stream().map(loja -> {
            MesDaLoja mes = meses.getOrDefault(loja.id(), MesDaLoja.VAZIO);
            return new HortoResumo(loja.id(), loja.slug(), loja.nome(), emails.get(loja.id()), loja.status(),
                    oficiais.get(loja.id()), visuais.get(loja.id()).semVersao(),
                    qtdProdutos.getOrDefault(loja.id(), 0L), qtdPedidos.getOrDefault(loja.id(), 0L),
                    mes.pedidos(), mes.vendas());
        }).toList();
    }
}
