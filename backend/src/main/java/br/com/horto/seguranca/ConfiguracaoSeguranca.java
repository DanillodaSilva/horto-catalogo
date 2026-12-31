package br.com.horto.seguranca;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.EscritorDeErro;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.comum.web.Caminho;
import br.com.horto.endereco.ContextoAtual;
import br.com.horto.endereco.ContextoEndereco;
import br.com.horto.endereco.Lojas;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.util.matcher.RequestMatcher;

@Configuration(proxyBeanMethods = false)
class ConfiguracaoSeguranca {

    static final Set<String> SEM_LOGIN = Set.of("/api/acesso/entrar", "/api/acesso/sair");

    /** Porta interna: saúde e a pergunta do proxy. */
    @Bean
    @Order(0)
    SecurityFilterChain cadeiaInterna(HttpSecurity http) throws Exception {
        return semRecursosProntos(http)
                .securityMatcher(EndpointRequest.toAnyEndpoint())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(regras -> regras.anyRequest().permitAll())
                .build();
    }

    /** Painel e administração: as únicas rotas com sessão. */
    @Bean
    @Order(1)
    SecurityFilterChain cadeiaComSessao(HttpSecurity http, SecurityContextRepository contextos,
            CsrfTokenRepository csrf, EscritorDeErro escritor, Lojas lojas, Relogio relogio) throws Exception {
        return semRecursosProntos(http)
                .securityMatcher(ConfiguracaoSeguranca::usaSessao)
                .securityContext(contexto -> contexto.securityContextRepository(contextos))
                .csrf(protecao -> protecao.csrfTokenRepository(csrf)
                        .csrfTokenRequestHandler(new TokenSoNoCabecalho()))
                .addFilterAfter(new FiltroLimiteDaSessao(relogio), SecurityContextHolderFilter.class)
                .addFilterBefore(new FiltroSessaoLoja(lojas, escritor), AuthorizationFilter.class)
                .authorizeHttpRequests(regras -> regras
                        .requestMatchers(semLogin()).permitAll()
                        .requestMatchers(grupo("/api/admin")).hasRole("ADMIN")
                        .requestMatchers(grupo("/api/painel")).hasRole("LOJA")
                        .requestMatchers(grupo("/api/acesso"), grupo("/midia")).authenticated()
                        .anyRequest().denyAll())
                .exceptionHandling(erros -> erros
                        .authenticationEntryPoint((requisicao, resposta, e) ->
                                escritor.escrever(resposta, CodigoErro.NAO_AUTENTICADO))
                        .accessDeniedHandler((requisicao, resposta, e) -> escritor.escrever(resposta,
                                e instanceof CsrfException ? CodigoErro.CSRF_INVALIDO : CodigoErro.NAO_ENCONTRADO)))
                .build();
    }

    /** Site dos hortos, aviso do Mercado Pago e o resto: sem sessão, então ninguém recebe cookie. */
    @Bean
    @Order(2)
    SecurityFilterChain cadeiaPublica(HttpSecurity http, EscritorDeErro escritor) throws Exception {
        RequestMatcher api = grupo("/api");
        RequestMatcher avisoMp = Caminho::ehAvisoMp;
        return semRecursosProntos(http)
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(regras -> regras
                        .requestMatchers(grupo("/api/publico"), grupo("/api/versao"), avisoMp).permitAll()
                        .requestMatchers(api).denyAll()
                        .anyRequest().permitAll())
                .exceptionHandling(erros -> erros.authenticationEntryPoint((requisicao, resposta, e) ->
                        escritor.escrever(resposta, CodigoErro.NAO_ENCONTRADO)))
                .build();
    }

    /** Os cabeçalhos de segurança saem de um lugar só, o FiltroEndereco. */
    private static HttpSecurity semRecursosProntos(HttpSecurity http) throws Exception {
        return http.headers(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable);
    }

    private static boolean usaSessao(HttpServletRequest requisicao) {
        ContextoEndereco contexto = ContextoAtual.de(requisicao);
        String caminho = Caminho.de(requisicao);
        return (contexto instanceof ContextoEndereco.Admin || contexto instanceof ContextoEndereco.Painel)
                && !caminho.equals("/api/versao")
                && !Caminho.ehAvisoMp(requisicao)
                && (Caminho.dentroDe(caminho, "/api") || Caminho.dentroDe(caminho, "/midia"));
    }

    private static RequestMatcher semLogin() {
        return requisicao -> SEM_LOGIN.contains(Caminho.de(requisicao));
    }

    private static RequestMatcher grupo(String prefixo) {
        return requisicao -> Caminho.dentroDe(Caminho.de(requisicao), prefixo);
    }

    @Bean
    PasswordEncoder codificadorDeSenha() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityContextRepository contextosNaSessao() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    CsrfTokenRepository tokensCsrf() {
        CookieCsrfTokenRepository tokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        tokens.setCookieCustomizer(cookie -> cookie.sameSite("Lax").path("/"));
        return tokens;
    }

    /** Vazio de propósito: sem ele, o Spring Boot cria um usuário e escreve a senha no log. */
    @Bean
    UserDetailsService semUsuarioPadrao() {
        return new InMemoryUserDetailsManager();
    }
}
