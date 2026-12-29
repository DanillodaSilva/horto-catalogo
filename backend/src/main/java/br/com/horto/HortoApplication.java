package br.com.horto;

import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationPreparedEvent;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

@SpringBootApplication
@ConfigurationPropertiesScan
public class HortoApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(HortoApplication.class);
        app.addListeners((ApplicationListener<ApplicationPreparedEvent>)
                evento -> conferirAmbiente(evento.getApplicationContext().getEnvironment()));
        app.run(args);
    }

    /** Para a partida com uma mensagem clara, que cita só nomes de variáveis, nunca valores. */
    static void conferirAmbiente(Environment ambiente) {
        boolean prod = ambiente.acceptsProfiles(Profiles.of("prod"));
        boolean demo = ambiente.acceptsProfiles(Profiles.of("demo"));
        if (prod && (demo || ambiente.acceptsProfiles(Profiles.of("dev")))) {
            throw new IllegalStateException("O perfil prod não pode subir junto com dev ou demo.");
        }

        List<String> obrigatorias = new ArrayList<>(
                List.of("DB_URL", "DB_USUARIO", "DB_SENHA",
                "ADMIN_EMAIL", "ADMIN_SENHA_INICIAL", "DOMINIO_BASE", "IP_PUBLICO", "MIDIA_PASTA"));
        if (demo) {
            obrigatorias.add("DEMO_SENHA");
        }
        List<String> faltando = obrigatorias.stream()
                .filter(nome -> ambiente.getProperty(nome, "").isBlank())
                .toList();
        if (!faltando.isEmpty()) {
            throw new IllegalStateException("Variáveis de ambiente obrigatórias sem valor: "
                    + String.join(", ", faltando) + ". Veja .env.example.");
        }
    }
}
