package br.com.horto.pedidos;

import static br.com.horto.endereco.DiaSemana.QUA;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.horto.endereco.DiaSemana;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CalculadoraDeDatasTest {

    private static final LocalTime DUAS = LocalTime.of(14, 0);
    private static final Set<DiaSemana> SEG_A_SAB = EnumSet.range(DiaSemana.SEG, DiaSemana.SAB);

    /** 11/01/2027 é segunda-feira. */
    @ParameterizedTest
    @CsvSource({
            "2027-01-11, 13:59:59.999, 2027-01-12",
            "2027-01-11, 14:00, 2027-01-13",
            "2027-01-11, 15:00, 2027-01-13",
            "2027-01-16, 10:00, 2027-01-18",
            "2027-01-15, 14:00, 2027-01-18",
            "2026-12-31, 10:00, 2027-01-01",
            "2026-12-31, 14:00, 2027-01-02",
            "2028-02-28, 10:00, 2028-02-29"})
    void primeiraData(LocalDate hoje, LocalTime hora, LocalDate esperada) {
        assertThat(CalculadoraDeDatas.calcular(hoje, hora, 1, DUAS, SEG_A_SAB).primeira()).isEqualTo(esperada);
    }

    @Test
    void cincoPrimeirasPulamODomingo() {
        DatasPedido datas = CalculadoraDeDatas.calcular(LocalDate.of(2027, 1, 14), LocalTime.of(9, 0), 1, DUAS,
                SEG_A_SAB);
        assertThat(datas.primeiras()).extracting(LocalDate::getDayOfMonth).containsExactly(15, 16, 18, 19, 20);
        assertThat(datas.diasSemana()).containsExactlyElementsOf(SEG_A_SAB);
    }

    @Test
    void outraDataSoDentroDoPrazoEEmDiaDeTrabalho() {
        LocalDate hoje = LocalDate.of(2027, 1, 11);
        DatasPedido datas = CalculadoraDeDatas.calcular(hoje, LocalTime.of(9, 0), 1, DUAS, SEG_A_SAB);
        assertThat(datas.ultima()).isEqualTo(LocalDate.of(2027, 3, 12));
        assertThat(datas.aceita(datas.primeira())).isTrue();
        assertThat(datas.aceita(datas.ultima())).isTrue();
        assertThat(datas.aceita(datas.ultima().plusDays(1))).isFalse();
        assertThat(datas.aceita(hoje)).isFalse();
        assertThat(datas.aceita(LocalDate.of(2027, 1, 17))).isFalse();
    }

    @Test
    void antecedenciaMaximaComUmDiaDeTrabalhoAindaTemDatas() {
        for (int dia = 0; dia < 7; dia++) {
            LocalDate hoje = LocalDate.of(2027, 1, 11).plusDays(dia);
            DatasPedido datas = CalculadoraDeDatas.calcular(hoje, LocalTime.of(23, 59), 30, DUAS, Set.of(QUA));
            assertThat(datas.primeiras()).hasSizeBetween(4, 5).allMatch(datas::aceita);
            assertThat(datas.primeira()).isAfterOrEqualTo(hoje.plusDays(31));
        }
    }

    @Test
    void antecedenciaZeroAceitaHojeAntesDaHoraLimite() {
        LocalDate hoje = LocalDate.of(2027, 1, 11);
        assertThat(CalculadoraDeDatas.calcular(hoje, LocalTime.of(8, 0), 0, DUAS, SEG_A_SAB).primeira())
                .isEqualTo(hoje);
        assertThat(CalculadoraDeDatas.calcular(hoje, LocalTime.MIDNIGHT, 0, LocalTime.MIDNIGHT, SEG_A_SAB).primeira())
                .isEqualTo(hoje.plusDays(1));
    }
}
