package br.com.horto.comum.erro;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

/** Erros que nascem fora dos controllers, como um endereço recusado pelo servidor. */
@Controller
class ErroDoServidorController implements ErrorController {

    private final EscritorDeErro escritor;

    ErroDoServidorController(EscritorDeErro escritor) {
        this.escritor = escritor;
    }

    @RequestMapping("/error")
    void erro(HttpServletRequest requisicao, HttpServletResponse resposta) throws IOException {
        Object status = requisicao.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        escritor.escrever(resposta, codigoDe(status instanceof Integer numero ? numero : 404));
    }

    private static CodigoErro codigoDe(int status) {
        return switch (status) {
            case 404 -> CodigoErro.NAO_ENCONTRADO;
            case 405 -> CodigoErro.METODO_NAO_PERMITIDO;
            case 413 -> CodigoErro.CORPO_GRANDE;
            default -> status < 500 ? CodigoErro.REQUISICAO_INVALIDA : CodigoErro.ERRO_INTERNO;
        };
    }
}
