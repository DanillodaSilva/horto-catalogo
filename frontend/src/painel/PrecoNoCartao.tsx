import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { chaves } from '../api/chaves'
import { ErroApi } from '../api/cliente'
import { mensagemDoErro } from '../api/erros'
import { alterarProduto } from '../api/painel'
import type { ProdutoPainel, ProdutosPainel } from '../api/tipos'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { classes, estiloDoCampo } from '../componentes/estilos'
import { formatarPreco, lerPreco, PRECO_MAXIMO_CENTAVOS, precoNoCampo } from '../util/preco'
import { consultaDeProdutos, filaDoProduto, mudarProdutos } from './consultas'
import { corpoDoProduto } from './produto'

/** Salva ao sair do campo ou no Enter, só se mudou. Esc desfaz. */
export function PrecoNoCartao({ produto }: { produto: ProdutoPainel }) {
  const { id, nome, precoCentavos } = produto
  const cliente = useQueryClient()
  const idDoErro = useId()
  // null: o campo acompanha o preço salvo.
  const [rascunho, setRascunho] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [conflito, setConflito] = useState(false)
  const saindo = useRef<number | null>(null)

  const gravacao = useMutation({
    scope: { id: filaDoProduto(id) },
    mutationFn: (centavos: number) => {
      // Lido só agora: outra gravação deste produto pode ter acabado de mudar a versão.
      const atual = cliente
        .getQueryData<ProdutosPainel>(chaves.produtos)
        ?.produtos.find((um) => um.id === id)
      return alterarProduto(id, {
        ...corpoDoProduto({ ...(atual ?? produto), precoCentavos: centavos }),
        versao: (atual ?? produto).versao,
      })
    },
    onSuccess: (salvo) => {
      // "Em falta" pode ter sido tocado enquanto o preço ia: vale o que está na tela.
      mudarProdutos(cliente, (lista) =>
        lista.map((um) => (um.id === id ? { ...salvo, emFalta: um.emFalta } : um)),
      )
      setRascunho((texto) => (texto && lerPreco(texto) !== salvo.precoCentavos ? texto : null))
      avisar(`${nome}: ${formatarPreco(salvo.precoCentavos)}`)
    },
    onError: (falha) => {
      if (falha instanceof ErroApi && falha.codigo === 'VERSAO_DESATUALIZADA') setConflito(true)
      else if (falha instanceof ErroApi && falha.status === 404) {
        void cliente.invalidateQueries({ queryKey: chaves.produtos })
      }
      const doCampo = falha instanceof ErroApi && falha.campos.precoCentavos
      setErro(
        doCampo ||
          mensagemDoErro(falha, 'Não deu para salvar. Tente de novo.', 'Sem internet. Tente de novo.'),
      )
    },
    onSettled: () => {
      saindo.current = null
    },
  })

  function salvar() {
    if (rascunho === null) return
    const centavos = lerPreco(rascunho)
    if (centavos === null) return setErro('Escreva um preço maior que zero.')
    if (centavos > PRECO_MAXIMO_CENTAVOS) return setErro('O preço vai até R$ 9.999,99.')
    if (centavos === precoCentavos) return desfazer()
    // Enter e, logo depois, sair do campo: uma gravação só.
    if (saindo.current === centavos) return
    saindo.current = centavos
    setErro(null)
    setConflito(false)
    gravacao.mutate(centavos)
  }

  function desfazer() {
    setRascunho(null)
    setErro(null)
    setConflito(false)
  }

  function aoTeclar(evento: KeyboardEvent) {
    if (evento.key === 'Enter') salvar()
    if (evento.key === 'Escape') desfazer()
  }

  async function atualizar() {
    try {
      await cliente.fetchQuery({ ...consultaDeProdutos, staleTime: 0 })
      desfazer()
    } catch (falha) {
      setErro(mensagemDoErro(falha, 'Não deu para carregar. Tente de novo.', 'Sem internet. Tente de novo.'))
    }
  }

  return (
    <div className="grid justify-items-start gap-1.5">
      <label className="flex flex-wrap items-center gap-x-2 font-bold">
        R$
        <input
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          className={classes(estiloDoCampo, 'min-h-11! w-[112px]! px-3! py-1!')}
          aria-label={`Preço de ${nome}, em reais`}
          aria-busy={gravacao.isPending || undefined}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idDoErro : undefined}
          value={rascunho ?? precoNoCampo(precoCentavos)}
          onChange={(evento) => {
            setRascunho(evento.target.value)
            setErro(null)
            setConflito(false)
          }}
          // No conflito, sair do campo é ir ao "Atualizar": gravar de novo tiraria o botão dali.
          onBlur={() => !conflito && salvar()}
          onKeyDown={aoTeclar}
        />
      </label>
      {erro && (
        <p id={idDoErro} role="alert" className="text-mini font-semibold text-erro">
          {erro}
        </p>
      )}
      {conflito && erro && (
        <Botao variante="contorno" aria-label={`Atualizar o preço de ${nome}`} onClick={() => void atualizar()}>
          Atualizar
        </Botao>
      )}
    </div>
  )
}
