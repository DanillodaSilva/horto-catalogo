package br.com.horto.endereco;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Hashtable;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import javax.naming.Context;
import javax.naming.NameNotFoundException;
import javax.naming.NamingEnumeration;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.DirContext;
import javax.naming.directory.InitialDirContext;
import org.springframework.stereotype.Component;

@Component
class ConsultaDnsJndi implements ConsultaDns {

    private static final Duration LIMITE = Duration.ofSeconds(3);

    @Override
    public RespostaDns consultar(String dominio) {
        ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
        try {
            Future<RespostaDns> consulta = executor.submit(() ->
                    new RespostaDns(true, registros(dominio, "A"), registros(dominio, "AAAA")));
            return consulta.get(LIMITE.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return RespostaDns.SEM_RESPOSTA;
        } catch (ExecutionException | TimeoutException e) {
            return RespostaDns.SEM_RESPOSTA;
        } finally {
            executor.shutdownNow();
        }
    }

    /** Um tipo por vez: pedir vários juntos vira uma consulta ANY, que muitos servidores recusam. */
    private static List<String> registros(String dominio, String tipo) throws NamingException {
        Hashtable<String, String> ambiente = new Hashtable<>();
        ambiente.put(Context.INITIAL_CONTEXT_FACTORY, "com.sun.jndi.dns.DnsContextFactory");
        ambiente.put("com.sun.jndi.dns.timeout.initial", "1000");
        ambiente.put("com.sun.jndi.dns.timeout.retries", "2");
        DirContext contexto = new InitialDirContext(ambiente);
        try {
            Attribute valores = contexto.getAttributes("dns:/" + dominio + ".", new String[] {tipo}).get(tipo);
            List<String> encontrados = new ArrayList<>();
            if (valores != null) {
                NamingEnumeration<?> lista = valores.getAll();
                while (lista.hasMore()) {
                    encontrados.add(String.valueOf(lista.next()));
                }
            }
            return encontrados;
        } catch (NameNotFoundException e) {
            return List.of();
        } finally {
            contexto.close();
        }
    }
}
