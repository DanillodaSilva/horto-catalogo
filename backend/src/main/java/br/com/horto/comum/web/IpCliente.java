package br.com.horto.comum.web;

import jakarta.servlet.http.HttpServletRequest;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;

/** Chave de limite por visitante. Nunca gravar nem registrar em log. */
public final class IpCliente {

    private IpCliente() {}

    public static String de(HttpServletRequest requisicao) {
        String ip = requisicao.getRemoteAddr();
        if (ip == null || !ip.contains(":")) {
            return String.valueOf(ip);
        }
        try {
            InetAddress endereco = InetAddress.getByName(ip);
            // Uma casa costuma receber um bloco /64 inteiro de IPv6.
            return endereco instanceof Inet6Address
                    ? HexFormat.of().formatHex(Arrays.copyOf(endereco.getAddress(), 8)) + "/64"
                    : endereco.getHostAddress();
        } catch (UnknownHostException e) {
            return ip;
        }
    }
}
