package br.com.horto.comum.site;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

/** Implementada por {@code endereco}, que sabe qual loja o visitante abriu. */
public interface DadosDoSite {

    MetaSite da(HttpServletRequest requisicao);

    /** Endereços completos das páginas da loja, para o sitemap. */
    List<String> paginas(HttpServletRequest requisicao);
}
