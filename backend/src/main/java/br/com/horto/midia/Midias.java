package br.com.horto.midia;

import org.springframework.web.multipart.MultipartFile;

public interface Midias {

    /** Confere, trata e guarda a foto. Devolve o id. */
    String receber(long lojaId, TipoMidia tipo, MultipartFile arquivo);

    /** Foto inexistente, de outra loja ou de outro tipo vira erro no campo correspondente. */
    void exigir(long lojaId, String midiaId, TipoMidia tipo);
}
