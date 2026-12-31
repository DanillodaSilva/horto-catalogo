package br.com.horto.demo;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.multipart.MultipartFile;

/** Foto que veio junto com o sistema, no formato de um envio, para passar pelo mesmo tratamento. */
record FotoDoPacote(String nome, byte[] bytes) implements MultipartFile {

    static FotoDoPacote abrir(String nome) throws IOException {
        return new FotoDoPacote(nome, new ClassPathResource("db/demo/fotos/" + nome).getContentAsByteArray());
    }

    @Override
    public String getName() {
        return "arquivo";
    }

    @Override
    public String getOriginalFilename() {
        return nome;
    }

    @Override
    public String getContentType() {
        return "image/jpeg";
    }

    @Override
    public boolean isEmpty() {
        return bytes.length == 0;
    }

    @Override
    public long getSize() {
        return bytes.length;
    }

    @Override
    public byte[] getBytes() {
        return bytes;
    }

    @Override
    public InputStream getInputStream() {
        return new ByteArrayInputStream(bytes);
    }

    @Override
    public void transferTo(File destino) throws IOException {
        Files.write(destino.toPath(), bytes);
    }
}
