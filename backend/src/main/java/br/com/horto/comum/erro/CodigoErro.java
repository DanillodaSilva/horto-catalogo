package br.com.horto.comum.erro;

public enum CodigoErro {
    VALIDACAO(400, "Confira os campos marcados."),
    REQUISICAO_INVALIDA(400, "Não deu para entender o pedido."),
    CREDENCIAIS_INVALIDAS(401, "E-mail ou senha incorretos."),
    NAO_AUTENTICADO(401, "Sua sessão terminou. Entre de novo."),
    LOJA_SUSPENSA(403, "O acesso desta loja está suspenso. Fale com o suporte."),
    TROCAR_SENHA(403, "Troque a senha provisória para continuar."),
    CSRF_INVALIDO(403, "Não deu para confirmar o envio. Tente de novo."),
    PLANO_INSUFICIENTE(403, "Esta função não faz parte do seu plano."),
    PAINEL_RESTRITO(403, "A loja está fechada. Abra Minha assinatura para saber mais."),
    NAO_ENCONTRADO(404, "Não encontramos o que você procura."),
    METODO_NAO_PERMITIDO(405, "Esta ação não existe neste endereço."),
    VERSAO_DESATUALIZADA(409, "Os dados mudaram. Atualize a página."),
    LIMITE_PRODUTOS(409, "Você chegou ao limite de 300 produtos. Exclua um para cadastrar outro."),
    LIMITE_ESPACO(409, "O espaço para fotos desta loja acabou. Fale com o suporte."),
    ITEM_EM_FALTA(409, "Um produto da lista não está disponível."),
    PRECO_MUDOU(409, "O preço mudou. Confira o novo total."),
    ASSINATURA_MUDOU(409, "A assinatura mudou. Confira o novo valor."),
    DATA_INVALIDA(409, "Esta data não está mais disponível. Escolha outra."),
    MODALIDADE_INDISPONIVEL(409, "A loja mudou as opções de entrega. Confira a sua escolha."),
    PLANO_EM_BREVE(409, "Este plano ainda não está disponível."),
    COBRANCA_DESLIGADA(409, "A cobrança não está disponível agora. Fale com o suporte."),
    COBRANCA_JA_LIGADA(409, "A cobrança automática já está ligada."),
    CORPO_GRANDE(413, "Os dados enviados são grandes demais."),
    FOTO_GRANDE(413, "Essa foto é grande demais. Tente outra."),
    FOTO_TIPO(415, "Use uma foto JPG ou PNG."),
    FOTO_INVALIDA(422, "Não deu para abrir essa foto. Tente outra."),
    LOGIN_BLOQUEADO(429, "Muitas tentativas. Espere 15 minutos e tente de novo.", 900),
    LIMITE_PEDIDOS(429, "Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.", 600),
    LIMITE_FOTOS(429, "Muitas fotos em pouco tempo. Espere um pouco e tente de novo.", 900),
    LIMITE_COBRANCA(429, "Muitas tentativas. Espere alguns minutos e tente de novo.", 600),
    LOJA_INDISPONIVEL(503,
            "Loja temporariamente indisponível por questões internas. Tente de novo mais tarde.", 3600),
    SERVIDOR_OCUPADO(503, "O sistema está ocupado. Tente de novo em instantes.", 10),
    PAGAMENTO_INDISPONIVEL(503, "O Mercado Pago não respondeu. Tente de novo em instantes.", 60),
    ERRO_INTERNO(500, "Algo deu errado. Tente de novo.");

    private final int status;
    private final String mensagem;
    private final int esperarSegundos;

    CodigoErro(int status, String mensagem) {
        this(status, mensagem, 0);
    }

    CodigoErro(int status, String mensagem, int esperarSegundos) {
        this.status = status;
        this.mensagem = mensagem;
        this.esperarSegundos = esperarSegundos;
    }

    public int status() {
        return status;
    }

    public String mensagem() {
        return mensagem;
    }

    /** Valor do Retry-After; 0 quando o cabeçalho não se aplica. */
    public int esperarSegundos() {
        return esperarSegundos;
    }
}
