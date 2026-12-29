package br.com.horto.comum.erro;

import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;

/**
 * Transforma toda falha no formato único de erro. As mensagens das exceções não vão para a
 * resposta nem para o log, porque podem citar o valor recebido ou gravado.
 */
@RestControllerAdvice
class TratadorDeErros {

    private static final Logger log = LoggerFactory.getLogger(TratadorDeErros.class);

    @ExceptionHandler
    ResponseEntity<ErroResposta> daApi(ErroApi erro, HttpServletRequest requisicao) {
        CodigoErro codigo = erro.codigo();
        return responder(codigo, new ErroResposta(codigo, codigo.mensagem(), erro.campos(), erro.dados()),
                requisicao, HttpHeaders.EMPTY);
    }

    @ExceptionHandler
    ResponseEntity<ErroResposta> validacao(BindException erro, HttpServletRequest requisicao) {
        Map<String, String> campos = new LinkedHashMap<>();
        erro.getFieldErrors().forEach(e -> campos.putIfAbsent(e.getField(), e.getDefaultMessage()));
        CodigoErro codigo = CodigoErro.VALIDACAO;
        return responder(codigo, new ErroResposta(codigo, codigo.mensagem(), campos, null), requisicao,
                HttpHeaders.EMPTY);
    }

    @ExceptionHandler
    ResponseEntity<ErroResposta> corpoIlegivel(HttpMessageNotReadableException erro, HttpServletRequest requisicao) {
        for (Throwable causa = erro; causa != null; causa = causa.getCause()) {
            if (causa instanceof CorpoGrandeException) {
                return simples(CodigoErro.CORPO_GRANDE, requisicao);
            }
        }
        return simples(CodigoErro.REQUISICAO_INVALIDA, requisicao);
    }

    @ExceptionHandler
    ResponseEntity<ErroResposta> tipoErrado(MethodArgumentTypeMismatchException erro, HttpServletRequest requisicao) {
        boolean noCaminho = erro.getParameter().hasParameterAnnotation(PathVariable.class);
        return simples(noCaminho ? CodigoErro.NAO_ENCONTRADO : CodigoErro.REQUISICAO_INVALIDA, requisicao);
    }

    @ExceptionHandler
    ResponseEntity<ErroResposta> envio(MultipartException erro, HttpServletRequest requisicao) {
        return simples(erro instanceof MaxUploadSizeExceededException
                ? CodigoErro.FOTO_GRANDE : CodigoErro.REQUISICAO_INVALIDA, requisicao);
    }

    @ExceptionHandler({PessimisticLockingFailureException.class, QueryTimeoutException.class})
    ResponseEntity<ErroResposta> bancoOcupado(HttpServletRequest requisicao) {
        return simples(CodigoErro.SERVIDOR_OCUPADO, requisicao);
    }

    /** O visitante fechou a página antes do fim: não há a quem responder. */
    @ExceptionHandler
    void conexaoFechada(AsyncRequestNotUsableException erro) {
    }

    @ExceptionHandler
    ResponseEntity<ErroResposta> outros(Exception erro, HttpServletRequest requisicao) {
        if (erro instanceof ErrorResponse conhecido && conhecido.getStatusCode().is4xxClientError()) {
            CodigoErro codigo = switch (conhecido.getStatusCode().value()) {
                case 404 -> CodigoErro.NAO_ENCONTRADO;
                case 405 -> CodigoErro.METODO_NAO_PERMITIDO;
                default -> CodigoErro.REQUISICAO_INVALIDA;
            };
            return responder(codigo, ErroResposta.de(codigo), requisicao, conhecido.getHeaders());
        }
        log.error("Falha inesperada em {} {}: {}", requisicao.getMethod(), requisicao.getRequestURI(),
                ResumoDeFalha.de(erro));
        return simples(CodigoErro.ERRO_INTERNO, requisicao);
    }

    private ResponseEntity<ErroResposta> simples(CodigoErro codigo, HttpServletRequest requisicao) {
        return responder(codigo, ErroResposta.de(codigo), requisicao, HttpHeaders.EMPTY);
    }

    private ResponseEntity<ErroResposta> responder(CodigoErro codigo, ErroResposta corpo,
            HttpServletRequest requisicao, HttpHeaders cabecalhos) {
        log.debug("{} em {} {}", codigo, requisicao.getMethod(), requisicao.getRequestURI());
        ResponseEntity.BodyBuilder resposta = ResponseEntity.status(codigo.status())
                .headers(cabecalhos)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .contentType(MediaType.APPLICATION_JSON);
        if (codigo.esperarSegundos() > 0) {
            resposta.header(HttpHeaders.RETRY_AFTER, String.valueOf(codigo.esperarSegundos()));
        }
        return resposta.body(corpo);
    }
}
