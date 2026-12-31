import type { ComponentProps } from 'react'
import { Campo } from '../componentes/Campo'

type Ligar = (nome: 'nome' | 'cidade' | 'whatsapp' | 'email') => Omit<
  ComponentProps<typeof Campo>,
  'rotulo'
>

/** Os quatro campos de "Dados da loja", em novo horto e em dados do horto. */
export function CamposDaLoja({ campo }: { campo: Ligar }) {
  return (
    <>
      <Campo
        rotulo="Nome do horto"
        maxLength={50}
        placeholder="Horto das Acácias"
        autoComplete="off"
        {...campo('nome')}
      />
      <Campo rotulo="Cidade ou bairro" maxLength={50} autoComplete="off" {...campo('cidade')} />
      <Campo
        rotulo="WhatsApp que recebe os pedidos"
        type="tel"
        placeholder="(00) 90000-0000"
        autoComplete="off"
        {...campo('whatsapp')}
      />
      <Campo
        rotulo="E-mail do login do horto"
        type="email"
        maxLength={160}
        placeholder="dono@exemplo.com"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        {...campo('email')}
      />
    </>
  )
}
