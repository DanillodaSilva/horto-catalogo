package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.comum.erro.ErroApi;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class NomesTest {

    @ParameterizedTest
    @CsvSource({"https://www.Flor.Exemplo.com/loja?x=1,flor.exemplo.com", "FLOR.exemplo.com.,flor.exemplo.com",
            "http://flor.exemplo.com#a,flor.exemplo.com", "www.www.flor.exemplo.com,flor.exemplo.com",
            "florícola.exemplo.com,xn--florcola-f2a.exemplo.com"})
    void dominioDigitadoEhNormalizado(String digitado, String esperado) {
        assertThat(NomeDeDominio.normalizar(digitado, "sistema.exemplo.com")).isEqualTo(esperado);
    }

    @ParameterizedTest
    @ValueSource(strings = {"sistema.exemplo.com", "https://loja.sistema.exemplo.com/", "www.sistema.exemplo.com",
            "localhost", "x.localhost", "127.0.0.1", "10.0.0.1:80", "http://192.0.2.10/a", "[::1]", "2001:db8::1",
            "sistema。exemplo。com"})
    void enderecoProibido(String digitado) {
        assertThatThrownBy(() -> NomeDeDominio.normalizar(digitado, "sistema.exemplo.com"))
                .isInstanceOfSatisfying(ErroApi.class, e -> assertThat(e.campos().get("dominio"))
                        .startsWith("Este endereço não pode ser usado."));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " ", "semponto", "a..b.com", "-a.com", "a_b.com", "a b.com", "exemplo.com:8080",
            "usuario@exemplo.com", "<script>.com", "exemplo.123"})
    void dominioSemFormato(String digitado) {
        assertThatThrownBy(() -> NomeDeDominio.normalizar(digitado, "sistema.exemplo.com"))
                .isInstanceOfSatisfying(ErroApi.class, e -> assertThat(e.campos().get("dominio"))
                        .startsWith("Escreva como"));
    }

    @Test
    void dominioVazioTemMensagemPropria() {
        assertThatThrownBy(() -> NomeDeDominio.normalizar(null, "sistema.exemplo.com"))
                .isInstanceOf(ErroApi.class);
    }

    @Test
    void hostMuitoLongoOuComCaractereEstranhoEhRecusado() {
        assertThat(NomeDeHost.normalizar("a".repeat(254))).isNull();
        assertThat(NomeDeHost.normalizar("flor.exemplo.com/..")).isNull();
        assertThat(NomeDeHost.normalizar("")).isNull();
        assertThat(NomeDeHost.normalizar("Flor.Exemplo.com:443")).isEqualTo("flor.exemplo.com");
    }
}
