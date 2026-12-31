package br.com.horto.comum.erro;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CodigoErroTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "PLANO_INSUFICIENTE | 403 | Esta função não faz parte do seu plano. | 0",
        "PAINEL_RESTRITO | 403 | A loja está fechada. Abra Minha assinatura para saber mais. | 0",
        "PLANO_EM_BREVE | 409 | Este plano ainda não está disponível. | 0",
        "COBRANCA_DESLIGADA | 409 | A cobrança não está disponível agora. Fale com o suporte. | 0",
        "COBRANCA_JA_LIGADA | 409 | A cobrança automática já está ligada. | 0",
        "LIMITE_COBRANCA | 429 | Muitas tentativas. Espere alguns minutos e tente de novo. | 600",
        "PAGAMENTO_INDISPONIVEL | 503 | O Mercado Pago não respondeu. Tente de novo em instantes. | 60"
    })
    void errosDePlanoECobrancaSeguemOContrato(CodigoErro codigo, int status, String mensagem, int esperar) {
        assertThat(codigo.status()).isEqualTo(status);
        assertThat(codigo.mensagem()).isEqualTo(mensagem);
        assertThat(codigo.esperarSegundos()).isEqualTo(esperar);
    }
}
