package br.com.horto.comum.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.comum.erro.CorpoGrandeException;
import br.com.horto.comum.erro.EscritorDeErro;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

class FiltroCorpoTest {

    private final FiltroCorpo filtro = new FiltroCorpo(new EscritorDeErro(new JsonMapper()));
    private int lidos = -1;

    @ParameterizedTest
    @CsvSource({"true, POST, /api/avisos/mercadopago, 65536", "false, POST, /api/avisos/mercadopago, 32768",
            "true, PUT, /api/avisos/mercadopago, 32768", "true, POST, /api/avisos/mercadopago/x, 32768",
            "true, POST, /api/painel/produtos, 32768"})
    void soOAvisoDoMercadoPagoPassaDe32Kb(boolean noPainel, String metodo, String caminho, int maximo)
            throws Exception {
        assertThat(enviar(noPainel, metodo, caminho, maximo, true)).isEqualTo(200);
        assertThat(lidos).isEqualTo(maximo);
        assertThat(enviar(noPainel, metodo, caminho, maximo, false)).isEqualTo(200);
        assertThat(lidos).isEqualTo(maximo);

        assertThat(enviar(noPainel, metodo, caminho, maximo + 1, true)).isEqualTo(413);
        assertThat(lidos).isEqualTo(-1);
        assertThatThrownBy(() -> enviar(noPainel, metodo, caminho, maximo + 1, false))
                .isInstanceOf(CorpoGrandeException.class);
    }

    @ParameterizedTest
    @CsvSource({"application/x-www-form-urlencoded", "multipart/form-data; boundary=x"})
    void avisoNaoAceitaFormulario(String tipo) throws Exception {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("POST", Caminho.AVISO_MP);
        requisicao.setServletPath(Caminho.AVISO_MP);
        requisicao.setContentType(tipo);
        Caminho.marcarAvisoMp(requisicao, true);
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        filtro.doFilter(requisicao, resposta, (r, s) -> lidos = 0);
        assertThat(resposta.getStatus()).isEqualTo(400);
        assertThat(lidos).isEqualTo(-1);
    }

    private int enviar(boolean noPainel, String metodo, String caminho, int tamanho, boolean dizOTamanho)
            throws Exception {
        MockHttpServletRequest requisicao = new MockHttpServletRequest(metodo, caminho) {
            @Override
            public long getContentLengthLong() {
                return dizOTamanho ? super.getContentLengthLong() : -1;
            }
        };
        requisicao.setServletPath(caminho);
        requisicao.setContentType("application/json");
        requisicao.setContent(new byte[tamanho]);
        Caminho.marcarAvisoMp(requisicao, noPainel);
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        lidos = -1;
        filtro.doFilter(requisicao, resposta, (r, s) -> lidos = r.getInputStream().readAllBytes().length);
        return resposta.getStatus();
    }
}
