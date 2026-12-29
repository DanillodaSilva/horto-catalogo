package br.com.horto.admin;

import br.com.horto.endereco.StatusLoja;
import jakarta.validation.constraints.NotNull;

record StatusEntrada(@NotNull(message = "Escolha pausar ou reativar.") StatusLoja status) {}
