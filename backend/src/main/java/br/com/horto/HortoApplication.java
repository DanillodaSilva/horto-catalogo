package br.com.horto;

import br.com.horto.comum.PropriedadesMercadoPago;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.flywaydb.core.api.MigrationInfo;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationPreparedEvent;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration;
import org.springframework.context.ApplicationListener;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

@SpringBootApplication
@ConfigurationPropertiesScan
public class HortoApplication {

    static final int SENHA_MINIMA_EM_PROD = 20;
    static final int SEGREDO_MINIMO_EM_PROD = 32;

    private static final List<String> DO_BANCO = List.of("DB_URL", "DB_USUARIO", "DB_SENHA");
    private static final Pattern DOMINIO = Pattern.compile(
            "([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])");
    /** Finais que nunca existem na internet. */
    private static final Pattern FINAL_LOCAL = Pattern.compile(
            ".*\\.(localhost|localdomain|local|lan|home|internal|intranet|test|invalid|arpa)");

    private static final List<String> DO_MERCADO_PAGO = List.of("MP_ACCESS_TOKEN", "MP_WEBHOOK_SEGREDO");
    private static final List<String> DO_EMAIL = List.of(
            "EMAIL_HOST", "EMAIL_PORTA", "EMAIL_USUARIO", "EMAIL_SENHA", "EMAIL_REMETENTE");
    private static final Pattern URL_LOCAL = Pattern.compile(
            "https?://(127\\.0\\.0\\.1|localhost|\\[::1])(:\\d{1,5})?");

    public static void main(String[] args) {
        // "migrar" aplica as migrations e termina; "pendentes" só lista. Não sobem o site.
        if (args.length > 0 && List.of("migrar", "pendentes").contains(args[0])) {
            executarMigrations(args);
            return;
        }
        SpringApplication app = new SpringApplication(HortoApplication.class);
        app.addListeners((ApplicationListener<ApplicationPreparedEvent>)
                evento -> conferirAmbiente(evento.getApplicationContext().getEnvironment()));
        app.run(args);
    }

    static void executarMigrations(String... args) {
        SpringApplication app = new SpringApplication(Migrations.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        app.addListeners((ApplicationListener<ApplicationPreparedEvent>)
                evento -> conferir(evento.getApplicationContext().getEnvironment(), DO_BANCO));
        app.run(args).close();
    }

    /** Para a partida com uma mensagem clara, que cita só nomes de variáveis, nunca valores. */
    static void conferirAmbiente(Environment ambiente) {
        List<String> obrigatorias = new ArrayList<>(DO_BANCO);
        obrigatorias.addAll(List.of("ADMIN_EMAIL", "ADMIN_SENHA_INICIAL", "DOMINIO_BASE", "IP_PUBLICO", "MIDIA_PASTA"));
        if (ambiente.acceptsProfiles(Profiles.of("demo"))) {
            obrigatorias.add("DEMO_SENHA");
        }
        conferir(ambiente, obrigatorias);
        conferirMercadoPago(ambiente);
    }

    private static void conferirMercadoPago(Environment ambiente) {
        boolean prod = ambiente.acceptsProfiles(Profiles.of("prod"));
        String modo = ambiente.getProperty("MP_MODO", "").strip().toUpperCase(Locale.ROOT);
        if (!List.of("", "DESLIGADO", "SIMULADO", "REAL").contains(modo)) {
            throw new IllegalStateException("MP_MODO precisa ser DESLIGADO, SIMULADO ou REAL.");
        }
        if (modo.equals("SIMULADO") && !ambiente.acceptsProfiles(Profiles.of("dev & !prod"))) {
            throw new IllegalStateException("MP_MODO=SIMULADO só vale com o perfil dev, nunca em prod.");
        }
        boolean real = modo.equals("REAL");
        String url = ambiente.getProperty("MP_URL", "").strip();
        boolean oficial = url.isEmpty() || url.equals(PropriedadesMercadoPago.URL_OFICIAL);
        // O token do dono vai em toda chamada: outro endereço o entregaria a estranhos.
        if (!oficial && (prod || real && !URL_LOCAL.matcher(url).matches())) {
            throw new IllegalStateException("MP_URL precisa ser o endereço oficial do Mercado Pago"
                    + (prod ? "." : " ou um deste computador."));
        }
        if (real) {
            List<String> obrigatorias = new ArrayList<>(DO_MERCADO_PAGO);
            if (prod) {
                obrigatorias.addAll(DO_EMAIL);
            }
            exigir(ambiente, obrigatorias);
            // Quem adivinhasse o segredo assinaria avisos falsos.
            if (prod && ambiente.getProperty("MP_WEBHOOK_SEGREDO", "").strip().length() < SEGREDO_MINIMO_EM_PROD) {
                throw new IllegalStateException("No perfil prod, use pelo menos " + SEGREDO_MINIMO_EM_PROD
                        + " caracteres em: MP_WEBHOOK_SEGREDO.");
            }
        }
    }

    private static void exigir(Environment ambiente, List<String> obrigatorias) {
        List<String> faltando = obrigatorias.stream()
                .filter(nome -> ambiente.getProperty(nome, "").isBlank())
                .toList();
        if (!faltando.isEmpty()) {
            throw new IllegalStateException("Variáveis de ambiente obrigatórias sem valor: "
                    + String.join(", ", faltando) + ". Veja .env.example.");
        }
    }

    private static void conferir(Environment ambiente, List<String> obrigatorias) {
        boolean prod = ambiente.acceptsProfiles(Profiles.of("prod"));
        if (prod && ambiente.acceptsProfiles(Profiles.of("dev | demo"))) {
            throw new IllegalStateException("O perfil prod não pode subir junto com dev ou demo.");
        }
        exigir(ambiente, obrigatorias);
        if (prod) {
            conferirProducao(ambiente, obrigatorias);
        }
    }

    private static void conferirProducao(Environment ambiente, List<String> obrigatorias) {
        List<String> curtas = obrigatorias.stream()
                .filter(nome -> nome.contains("SENHA"))
                .filter(nome -> ambiente.getProperty(nome, "").strip().length() < SENHA_MINIMA_EM_PROD)
                .toList();
        if (!curtas.isEmpty()) {
            throw new IllegalStateException("No perfil prod, use pelo menos " + SENHA_MINIMA_EM_PROD
                    + " caracteres em: " + String.join(", ", curtas) + ".");
        }
        if (obrigatorias.contains("DOMINIO_BASE")) {
            String dominio = ambiente.getProperty("DOMINIO_BASE", "").strip().toLowerCase(Locale.ROOT);
            // IP não passa pelo formato: a última parte precisa começar com letra.
            if (!DOMINIO.matcher(dominio).matches() || FINAL_LOCAL.matcher(dominio).matches()) {
                throw new IllegalStateException(
                        "No perfil prod, DOMINIO_BASE precisa ser um domínio da internet, sem https:// nem porta.");
            }
        }
    }
}

/**
 * Só o necessário para o Flyway. Fica fora de {@link HortoApplication} e sem anotação de componente: dentro
 * dela, a aplicação normal também carregaria esta estratégia e deixaria de aplicar as migrations.
 */
@ImportAutoConfiguration({DataSourceAutoConfiguration.class, FlywayAutoConfiguration.class})
class Migrations {

    @Bean
    FlywayMigrationStrategy estrategia(ApplicationArguments argumentos) {
        return flyway -> {
            if (argumentos.getNonOptionArgs().contains("migrar")) {
                flyway.migrate();
            } else {
                // infra/bin/publicar.sh lê estas linhas.
                Arrays.stream(flyway.info().pending()).map(Migrations::linha).forEach(System.out::println);
            }
        };
    }

    private static String linha(MigrationInfo migration) {
        return "PENDENTE " + migration.getVersion() + " " + migration.getDescription();
    }
}
