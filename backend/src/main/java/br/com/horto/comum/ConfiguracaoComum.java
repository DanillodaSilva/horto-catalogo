package br.com.horto.comum;

import java.time.Clock;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.cfg.EnumFeature;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
class ConfiguracaoComum {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    /**
     * Sem isso, o número 0 valeria como o primeiro item de qualquer lista fechada, e um preço com fração de
     * centavo seria cortado em silêncio.
     */
    @Bean
    JsonMapperBuilderCustomizer leituraRigorosa() {
        return builder -> builder.enable(EnumFeature.FAIL_ON_NUMBERS_FOR_ENUMS)
                .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT);
    }
}
