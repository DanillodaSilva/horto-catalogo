import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FocusEvent, type ReactNode, useRef, useState } from 'react'
import { useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { ErroApi } from '../../api/cliente'
import { mensagemDoErro } from '../../api/erros'
import {
  alterarProduto,
  criarProduto,
  enviarFotoDeProduto,
  excluirProduto,
} from '../../api/painel'
import type { CampoExtra as NomeDoCampoExtra, ProdutoPainel } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Area, Campo, Selecao } from '../../componentes/Campo'
import { Esqueleto } from '../../componentes/Carregando'
import { Confirmacao } from '../../componentes/Confirmacao'
import { EscolhaDeFoto } from '../../componentes/EscolhaDeFoto'
import { estiloDoBotao } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { SEM_PERGUNTAR } from '../../componentes/semPerguntar'
import { Vazio } from '../../componentes/Vazio'
import { Voltar } from '../../componentes/Voltar'
import { CATEGORIAS } from '../../util/categorias'
import { CampoExtra } from '../CampoExtra'
import { consultaDeProdutos, mudarProdutos, trocarProduto, useProdutos } from '../consultas'
import { Dados } from '../../gestao/Dados'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { esquemaDoProduto, valoresDoProduto } from '../produto'
import { useFormulario } from '../../gestao/useFormulario'
import { useTeclado } from '../useTeclado'
import { useTituloDoPainel } from '../useTituloDoPainel'

const COLUNAS =
  'mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-start gap-[clamp(24px,4cqi,48px)] max-[821px]:grid-cols-1'

const NOMES_DO_EXTRA = { OCASIOES: 'ocasioes', LUZ: 'luz', COR: 'cor' } as const

function Formulario({
  produto,
  campoExtra,
  children,
}: {
  produto?: ProdutoPainel
  /** O que esta loja pergunta a mais. Os outros dois voltam ao servidor como vieram. */
  campoExtra: NomeDoCampoExtra | null
  children?: ReactNode
}) {
  const cliente = useQueryClient()
  const navegar = useNavigate()
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const barra = useRef<HTMLDivElement>(null)
  useTeclado()

  /** Em campo de texto o navegador só garante a linha do cursor: o resto ficaria sob a barra. */
  function sairDeTrasDaBarra({ target }: FocusEvent) {
    requestAnimationFrame(() => {
      if (!barra.current) return
      const coberto =
        target.getBoundingClientRect().bottom + 12 - barra.current.getBoundingClientRect().top
      if (coberto > 0) window.scrollBy(0, coberto)
    })
  }

  const formulario = useFormulario({
    esquema: esquemaDoProduto,
    valores: valoresDoProduto(produto),
    versao: produto?.versao,
    campos: {
      nome: 'nome',
      precoCentavos: 'preco',
      categoria: 'categoria',
      descricao: 'descricao',
      tamanho: 'tamanho',
      cuidados: 'cuidados',
      // Os outros não têm onde mostrar: a recusa vira aviso acima do botão.
      ...(campoExtra && { [NOMES_DO_EXTRA[campoExtra]]: NOMES_DO_EXTRA[campoExtra] }),
    },
    enviar: async (dados, versao) => {
      if (produto && versao !== undefined) {
        const salvo = await alterarProduto(produto.id, { ...dados, versao }).catch((erro: unknown) => {
          // Excluído em outro aparelho: a lista nova mostra isso no lugar do formulário.
          if (erro instanceof ErroApi && erro.status === 404) {
            void cliente.invalidateQueries({ queryKey: consultaDeProdutos.queryKey })
          }
          throw erro
        })
        trocarProduto(cliente, salvo)
      } else {
        const salvo = await criarProduto(dados)
        mudarProdutos(cliente, (lista) => [salvo, ...lista])
      }
      avisar('Produto salvo')
      void navegar('/produtos', { state: SEM_PERGUNTAR })
    },
  })
  const { ref, campo, erroDe, falha, mudou, ocupado, aoEnviar, recomecar } = formulario
  const { setValue, clearErrors, control } = formulario
  const [fotoId, ocasioes, luz, cor] = useWatch({
    control,
    name: ['fotoId', 'ocasioes', 'luz', 'cor'],
  })

  async function atualizar() {
    const { produtos } = await cliente.fetchQuery({ ...consultaDeProdutos, staleTime: 0 })
    const novo = produtos.find(({ id }) => id === produto?.id)
    if (novo) recomecar(valoresDoProduto(novo), novo.versao)
  }

  return (
    <form ref={ref} noValidate className={COLUNAS} onSubmit={(evento) => void aoEnviar(evento)}>
      <EscolhaDeFoto
        fotoId={fotoId}
        enviar={enviarFotoDeProduto}
        aoMudar={(id) => setValue('fotoId', id, { shouldDirty: true })}
        aoOcupar={setEnviandoFoto}
        className="aspect-4/5 max-[821px]:aspect-auto max-[821px]:h-[300px]"
      />
      {/* Caixa partida em campos e barra: um item de grid não gruda embaixo (sticky). */}
      <div className="rounded-[24px] bg-papel [--dentro:clamp(18px,3cqi,28px)] *:px-(--dentro)">
        <div
          onFocus={sairDeTrasDaBarra}
          className="grid gap-[18px] pt-(--dentro) pb-[18px] max-[821px]:[&_:is(input,select,textarea)]:scroll-mb-44"
        >
          <Campo rotulo="Nome" maxLength={60} autoComplete="off" {...campo('nome')} />
          <Campo
            rotulo="Preço em reais"
            inputMode="decimal"
            placeholder="89,90"
            autoComplete="off"
            {...campo('preco')}
          />
          <Selecao rotulo="Categoria" opcoes={CATEGORIAS} {...campo('categoria')} />
          {campoExtra && (
            <CampoExtra
              qual={campoExtra}
              valores={{ ocasioes, luz, cor }}
              erro={erroDe(NOMES_DO_EXTRA[campoExtra])}
              aoMudar={(nome, valor) => {
                setValue(nome, valor as never, { shouldDirty: true })
                clearErrors(nome)
              }}
            />
          )}
          <Area rotulo="Descrição" rows={3} maxLength={300} {...campo('descricao')} />
          <Campo
            rotulo="Tamanho"
            maxLength={40}
            placeholder="Cerca de 40 cm"
            autoComplete="off"
            {...campo('tamanho')}
          />
          <Campo
            rotulo="Cuidados"
            maxLength={120}
            placeholder="Troque a água a cada dois dias."
            autoComplete="off"
            {...campo('cuidados')}
          />
        </div>
        {/* No celular, presa embaixo: dá para salvar logo depois do preço, com o teclado aberto. */}
        <div
          ref={barra}
          className="grid gap-3 rounded-b-[24px] bg-papel pb-(--dentro) max-[821px]:sticky max-[821px]:bottom-[max(var(--teclado,0px),var(--menu-embaixo))] max-[821px]:border-t max-[821px]:border-linha max-[821px]:py-2.5"
        >
          <FalhaAoSalvar
            falha={falha}
            mudou={mudou}
            atualizar={produto ? atualizar : undefined}
          />
          <div className="flex flex-wrap gap-3">
            <Botao type="submit" ocupado={ocupado} textoOcupado="Salvando" disabled={enviandoFoto}>
              Salvar produto
            </Botao>
            {children}
          </div>
        </div>
      </div>
      <SairSemSalvar mudou={mudou || enviandoFoto} />
    </form>
  )
}

export function NovoProduto() {
  useTituloDoPainel('Novo produto')
  const consulta = useProdutos()
  return (
    <>
      <Voltar para="/produtos">Produtos</Voltar>
      <h1>Novo produto</h1>
      <Dados consulta={consulta} esqueleto={<EsqueletoDoFormulario />}>
        {({ campoExtra }) => <Formulario campoExtra={campoExtra} />}
      </Dados>
    </>
  )
}

function Excluir({ nome, exclusao }: { nome: string; exclusao: Exclusao }) {
  const [aberta, setAberta] = useState(false)
  return (
    <>
      <Botao variante="perigo" onClick={() => setAberta(true)}>
        Excluir
      </Botao>
      <Confirmacao
        aberta={aberta}
        titulo="Excluir este produto?"
        texto={`${nome} sai do catálogo e não volta. Se só acabou, marque como em falta.`}
        acao="Excluir"
        perigo
        ocupado={exclusao.isPending}
        textoOcupado="Excluindo"
        erro={
          exclusao.error &&
          mensagemDoErro(
            exclusao.error,
            'Não deu para excluir. Tente de novo.',
            'Sem internet. Confira a conexão.',
          )
        }
        aoConfirmar={() => exclusao.mutate()}
        aoVoltar={() => {
          setAberta(false)
          exclusao.reset()
        }}
      />
    </>
  )
}

function useExclusao(id: number) {
  const cliente = useQueryClient()
  const navegar = useNavigate()
  return useMutation({
    mutationFn: () =>
      excluirProduto(id).catch((erro: unknown) => {
        // Já não existia: o resultado é o que a pessoa queria.
        if (!(erro instanceof ErroApi && erro.status === 404)) throw erro
      }),
    onSuccess: () => {
      void navegar('/produtos', { state: SEM_PERGUNTAR })
      mudarProdutos(cliente, (lista) => lista.filter((um) => um.id !== id))
      avisar('Produto excluído')
    },
  })
}
type Exclusao = ReturnType<typeof useExclusao>

function EsqueletoDoFormulario() {
  return (
    <div className={COLUNAS}>
      <Esqueleto className="h-[300px] rounded-[22px]" />
      <div className="grid gap-[18px]">
        <Esqueleto className="h-[50px]" />
        <Esqueleto className="h-[50px]" />
        <Esqueleto className="h-[50px]" />
      </div>
    </div>
  )
}

export function EditarProduto() {
  useTituloDoPainel('Editar produto')
  const id = Number(useParams().id)
  const consulta = useProdutos()
  const exclusao = useExclusao(id)
  const existe = !consulta.data || consulta.data.produtos.some((um) => um.id === id)
  // Acabou de ser excluído aqui: a lista já está abrindo.
  if (exclusao.isSuccess) return null
  if (!existe) {
    return (
      <Vazio principal titulo="Este produto não existe mais">
        <Link to="/produtos" className={estiloDoBotao()}>
          Produtos
        </Link>
      </Vazio>
    )
  }
  return (
    <>
      <Voltar para="/produtos">Produtos</Voltar>
      <h1>Editar produto</h1>
      <Dados consulta={consulta} esqueleto={<EsqueletoDoFormulario />}>
        {({ produtos, campoExtra }) => {
          const produto = produtos.find((um) => um.id === id)
          return (
            produto && (
              <Formulario key={id} produto={produto} campoExtra={campoExtra}>
                <Excluir nome={produto.nome} exclusao={exclusao} />
              </Formulario>
            )
          )
        }}
      </Dados>
    </>
  )
}
