package br.com.horto.comum.web;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Recusa caracteres de controle. Quebra de linha só onde {@code quebras} for verdadeiro. */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = SemControle.Validador.class)
public @interface SemControle {

    boolean quebras() default false;

    String message() default "Tire os caracteres especiais deste campo.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validador implements ConstraintValidator<SemControle, String> {

        private boolean quebras;

        @Override
        public void initialize(SemControle regra) {
            quebras = regra.quebras();
        }

        @Override
        public boolean isValid(String texto, ConstraintValidatorContext contexto) {
            return texto == null || texto.chars()
                    .noneMatch(c -> Character.isISOControl(c) && !(quebras && c == '\n'));
        }
    }
}
