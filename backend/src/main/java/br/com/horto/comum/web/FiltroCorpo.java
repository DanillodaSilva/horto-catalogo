package br.com.horto.comum.web;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.CorpoGrandeException;
import br.com.horto.comum.erro.EscritorDeErro;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Limita o corpo a 32 KB, ou 64 KB no aviso do Mercado Pago. A foto tem o limite próprio do multipart. */
@Component
@Order(Integer.MIN_VALUE + 20)
class FiltroCorpo extends OncePerRequestFilter {

    static final int MAXIMO = 32 * 1024;
    static final int MAXIMO_DO_AVISO = 64 * 1024;
    private static final Pattern ROTA_DE_FOTO = Pattern.compile("/api/(painel|admin/hortos/\\d{1,19})/midia");

    private final EscritorDeErro escritor;

    FiltroCorpo(EscritorDeErro escritor) {
        this.escritor = escritor;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
            throws ServletException, IOException {
        int maximo = Caminho.ehAvisoMp(requisicao) ? MAXIMO_DO_AVISO : MAXIMO;
        if (ehEnvioDeFoto(requisicao)) {
            cadeia.doFilter(requisicao, resposta);
        } else if (requisicao.getContentLengthLong() > maximo) {
            escritor.escrever(resposta, CodigoErro.CORPO_GRANDE);
        } else if (ehFormulario(requisicao)) {
            // O servidor lê formulários por conta própria, sem passar pela contagem abaixo.
            escritor.escrever(resposta, CodigoErro.REQUISICAO_INVALIDA);
        } else {
            cadeia.doFilter(new CorpoContado(requisicao, maximo), resposta);
        }
    }

    /** Outro método ou tipo na mesma rota faria um filtro ler tudo para a memória antes do login. */
    private static boolean ehEnvioDeFoto(HttpServletRequest requisicao) {
        return requisicao.getMethod().equals("POST")
                && tipoDe(requisicao).split(";", 2)[0].strip().equals("multipart/form-data")
                && ROTA_DE_FOTO.matcher(Caminho.de(requisicao)).matches();
    }

    private static boolean ehFormulario(HttpServletRequest requisicao) {
        String tipo = tipoDe(requisicao);
        return tipo.startsWith("multipart/") || tipo.startsWith("application/x-www-form-urlencoded");
    }

    private static String tipoDe(HttpServletRequest requisicao) {
        String tipo = requisicao.getContentType();
        return tipo == null ? "" : tipo.strip().toLowerCase(Locale.ROOT);
    }

    private static class CorpoContado extends HttpServletRequestWrapper {

        private final int maximo;
        private ServletInputStream entrada;

        CorpoContado(HttpServletRequest requisicao, int maximo) {
            super(requisicao);
            this.maximo = maximo;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (entrada == null) {
                entrada = new EntradaContada(super.getInputStream(), maximo);
            }
            return entrada;
        }

        @Override
        public BufferedReader getReader() throws IOException {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }

    private static class EntradaContada extends ServletInputStream {

        private final ServletInputStream origem;
        private final int maximo;
        private long lidos;

        EntradaContada(ServletInputStream origem, int maximo) {
            this.origem = origem;
            this.maximo = maximo;
        }

        @Override
        public int read() throws IOException {
            int lido = origem.read();
            contar(lido < 0 ? 0 : 1);
            return lido;
        }

        @Override
        public int read(byte[] destino, int inicio, int tamanho) throws IOException {
            int quantidade = origem.read(destino, inicio, tamanho);
            contar(Math.max(quantidade, 0));
            return quantidade;
        }

        private void contar(int quantidade) throws CorpoGrandeException {
            lidos += quantidade;
            if (lidos > maximo) {
                throw new CorpoGrandeException();
            }
        }

        @Override
        public boolean isFinished() {
            return origem.isFinished();
        }

        @Override
        public boolean isReady() {
            return origem.isReady();
        }

        @Override
        public void setReadListener(ReadListener ouvinte) {
            origem.setReadListener(ouvinte);
        }
    }
}
