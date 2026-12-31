package br.com.horto.endereco;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.EscritorDeErro;
import br.com.horto.comum.web.CabecalhosSeguranca;
import br.com.horto.comum.web.Caminho;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Primeiro filtro: descobre o contexto e barra o que não pertence ao endereço, antes de ler a sessão. */
@Component
@Order(Integer.MIN_VALUE + 10)
class FiltroEndereco extends OncePerRequestFilter {

    private final ResolvedorDeEndereco resolvedor;
    private final CabecalhosSeguranca cabecalhos;
    private final EscritorDeErro escritor;
    private final HostDeDesenvolvimento hostDeDesenvolvimento;

    FiltroEndereco(ResolvedorDeEndereco resolvedor, CabecalhosSeguranca cabecalhos, EscritorDeErro escritor,
            ObjectProvider<HostDeDesenvolvimento> hostDeDesenvolvimento) {
        this.resolvedor = resolvedor;
        this.cabecalhos = cabecalhos;
        this.escritor = escritor;
        this.hostDeDesenvolvimento = hostDeDesenvolvimento.getIfAvailable();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
            throws ServletException, IOException {
        cabecalhos.aplicar(resposta);
        Resolucao resolucao = resolvedor.resolver(host(requisicao));
        ContextoEndereco contexto = resolucao.contexto();
        ContextoAtual.definir(requisicao, contexto);
        Caminho.marcarAvisoMp(requisicao, contexto instanceof ContextoEndereco.Painel);

        String caminho = Caminho.de(requisicao);
        boolean versao = caminho.equals("/api/versao");
        boolean api = Caminho.dentroDe(caminho, "/api");
        boolean restrito = !versao && (api || Caminho.dentroDe(caminho, "/midia"));
        if (api) {
            resposta.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        }

        if (restrito && !Caminho.ehAvisoMp(requisicao) && gruposDe(contexto).stream()
                .noneMatch(grupo -> Caminho.dentroDe(caminho, grupo))) {
            escritor.escrever(resposta, CodigoErro.NAO_ENCONTRADO);
        } else if (resolucao.redirecionarPara() != null && ehPagina(requisicao, caminho)) {
            redirecionar(requisicao, resposta, resolucao.redirecionarPara());
        } else if (restrito && contexto instanceof ContextoEndereco.Loja loja && loja.pausada()) {
            escritor.escrever(resposta, CodigoErro.LOJA_INDISPONIVEL);
        } else {
            cadeia.doFilter(requisicao, resposta);
        }
    }

    /** Só o cabeçalho Host vale: X-Forwarded-Host poderia ser escrito por qualquer visitante. */
    private String host(HttpServletRequest requisicao) {
        String escolhido = hostDeDesenvolvimento == null ? null : hostDeDesenvolvimento.de(requisicao);
        if (escolhido != null) {
            return escolhido;
        }
        String host = requisicao.getHeader(HttpHeaders.HOST);
        return host == null ? requisicao.getServerName() : host;
    }

    private static List<String> gruposDe(ContextoEndereco contexto) {
        return switch (contexto) {
            case ContextoEndereco.Admin admin -> List.of("/api/acesso", "/api/admin", "/midia");
            case ContextoEndereco.Painel painel -> List.of("/api/acesso", "/api/painel", "/midia");
            case ContextoEndereco.Loja loja -> List.of("/api/publico", "/midia");
            case ContextoEndereco.Neutro neutro -> List.of();
            case ContextoEndereco.Desconhecido desconhecido -> List.of();
        };
    }

    /** API, fotos e arquivos seguem no endereço antigo, para não quebrar uma página já aberta. */
    private static boolean ehPagina(HttpServletRequest requisicao, String caminho) {
        String metodo = requisicao.getMethod();
        return (metodo.equals("GET") || metodo.equals("HEAD"))
                && !Caminho.dentroDe(caminho, "/api")
                && !Caminho.dentroDe(caminho, "/midia")
                && !Caminho.dentroDe(caminho, "/assets");
    }

    private static void redirecionar(HttpServletRequest requisicao, HttpServletResponse resposta, String oficial) {
        String consulta = requisicao.getQueryString();
        resposta.setStatus(308);
        // Guardado pelo navegador, continuaria valendo depois de remover o domínio.
        resposta.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        resposta.setHeader(HttpHeaders.LOCATION,
                oficial + requisicao.getRequestURI() + (consulta == null ? "" : "?" + consulta));
    }
}
