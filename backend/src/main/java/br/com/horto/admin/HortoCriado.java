package br.com.horto.admin;

record HortoCriado(HortoDetalhe horto, String senhaProvisoria) {

    @Override
    public String toString() {
        return "HortoCriado[...]";
    }
}
