package br.com.horto.clube;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CalculoDoClubeTest {

    /** As três últimas caem em fração: 94,5 sobe para 95; 99,99 vai a 100; 148,5 sobe para 149. */
    @ParameterizedTest
    @CsvSource({"11900,10,5,SEMANAL,42840", "11900,10,5,QUINZENAL,22610", "11900,30,30,MENSAL,11900",
            "100,30,0,SEMANAL,280", "200000,0,0,SEMANAL,800000", "200000,30,30,QUINZENAL,280000",
            "100,0,0,MENSAL,100", "105,10,0,SEMANAL,380", "101,0,1,QUINZENAL,200", "150,1,0,SEMANAL,596"})
    void calculaSoComInteiros(long preco, int semanal, int quinzenal, RitmoDoClube ritmo, long esperado) {
        assertThat(CalculoDoClube.mensal(preco, semanal, quinzenal, ritmo)).isEqualTo(esperado);
    }
}
