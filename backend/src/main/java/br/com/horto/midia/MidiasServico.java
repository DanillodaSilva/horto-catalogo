package br.com.horto.midia;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.limite.LimiteUso;
import br.com.horto.comum.tempo.Relogio;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
class MidiasServico implements Midias {

    private static final long MAXIMO_DO_ARQUIVO = 5L * 1024 * 1024;
    private static final long ESPACO_POR_LOJA = 1024L * 1024 * 1024;
    private static final int FOTOS_POR_HORA = 60;
    private static final int ESPERA_SEGUNDOS = 10;

    private final MidiaRepositorio midias;
    private final TratamentoDeFoto tratamento;
    private final ArquivosDeFoto arquivos;
    private final LimiteUso limite;
    private final Relogio relogio;
    private final SecureRandom sorteio = new SecureRandom();
    /** Cada foto aberta ocupa dezenas de megabytes. As pesadas ainda esperam a vez em TratamentoDeFoto. */
    private final Semaphore vagas = new Semaphore(2, true);

    MidiasServico(MidiaRepositorio midias, TratamentoDeFoto tratamento, ArquivosDeFoto arquivos,
            LimiteUso limite, Relogio relogio) {
        this.midias = midias;
        this.tratamento = tratamento;
        this.arquivos = arquivos;
        this.limite = limite;
        this.relogio = relogio;
    }

    @Override
    public String receber(long lojaId, TipoMidia tipo, MultipartFile arquivo) {
        limite.exigir("fotos", String.valueOf(lojaId), FOTOS_POR_HORA, Duration.ofHours(1),
                CodigoErro.LIMITE_FOTOS);
        if (arquivo.getSize() > MAXIMO_DO_ARQUIVO) {
            throw new ErroApi(CodigoErro.FOTO_GRANDE);
        }
        if (midias.espacoUsado(lojaId) >= ESPACO_POR_LOJA) {
            throw new ErroApi(CodigoErro.LIMITE_ESPACO);
        }
        FotoTratada foto = tratarNaVez(arquivo, tipo);
        Midia midia = new Midia(novoId(), lojaId, tipo, foto, relogio.agora());
        try {
            arquivos.gravar(midia, foto.versoes());
            midias.saveAndFlush(midia);
        } catch (RuntimeException e) {
            arquivos.apagar(midia);
            throw e;
        }
        return midia.id();
    }

    @Override
    public void exigir(long lojaId, String midiaId, TipoMidia tipo) {
        if (!midias.existsByIdAndLojaIdAndTipo(midiaId, lojaId, tipo)) {
            throw ErroApi.campo(tipo.campo(), "Não encontramos essa foto. Envie de novo.");
        }
    }

    /** {@code lojaId} nulo procura em todas as lojas: só a administração pode pedir assim. */
    Optional<FotoGuardada> buscar(Long lojaId, String id, String nomeDoTamanho) {
        Optional<TamanhoFoto> tamanho = TamanhoFoto.porNome(nomeDoTamanho);
        Optional<Midia> midia = lojaId == null ? midias.findById(id) : midias.findByIdAndLojaId(id, lojaId);
        return midia
                .filter(m -> tamanho.isPresent() && TamanhoFoto.de(m.tipo()).contains(tamanho.get()))
                .map(m -> new FotoGuardada(m.formato(), new FileSystemResource(arquivo(m, tamanho.get()))))
                .filter(foto -> Files.isRegularFile(foto.arquivo().getFile().toPath()));
    }

    /** Foto enviada antes de existir a {@code media} não tem esse arquivo: vale a {@code grande}. */
    private Path arquivo(Midia midia, TamanhoFoto tamanho) {
        Path arquivo = arquivos.caminho(midia, tamanho);
        return tamanho == TamanhoFoto.MEDIA && !Files.isRegularFile(arquivo)
                ? arquivos.caminho(midia, TamanhoFoto.GRANDE) : arquivo;
    }

    private FotoTratada tratarNaVez(MultipartFile arquivo, TipoMidia tipo) {
        try {
            if (!vagas.tryAcquire(ESPERA_SEGUNDOS, TimeUnit.SECONDS)) {
                throw new ErroApi(CodigoErro.SERVIDOR_OCUPADO);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ErroApi(CodigoErro.SERVIDOR_OCUPADO);
        }
        try {
            byte[] bytes = arquivo.getBytes();
            return tratamento.tratar(bytes, tratamento.identificar(bytes), tipo);
        } catch (IOException e) {
            throw new ErroApi(CodigoErro.FOTO_INVALIDA);
        } finally {
            vagas.release();
        }
    }

    private String novoId() {
        byte[] bytes = new byte[16];
        sorteio.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    record FotoGuardada(FormatoMidia formato, FileSystemResource arquivo) {}
}
