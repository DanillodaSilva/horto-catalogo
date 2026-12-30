import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { chaves } from '../../api/chaves'
import { mudarVenda } from '../../api/painel'
import type { Categoria, ProdutoPainel } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Aviso } from '../../componentes/Aviso'
import { Busca } from '../../componentes/Campo'
import { Chips } from '../../componentes/Chips'
import { Esqueleto } from '../../componentes/Carregando'
import { classes, estiloDoBotao } from '../../componentes/estilos'
import { Foto } from '../../componentes/Foto'
import { Vazio } from '../../componentes/Vazio'
import { CATEGORIAS } from '../../util/categorias'
import { contar, normalizar } from '../../util/texto'
import {
  filaDoProduto,
  mudarProdutos,
  toqueRepetido,
  trocarProduto,
  useMudancaNaHora,
  useProdutos,
} from '../consultas'
import { Dados } from '../../gestao/Dados'
import { PrecoNoCartao } from '../PrecoNoCartao'
import { useTituloDoPainel } from '../useTituloDoPainel'

/** Acima disto aparecem a busca e as categorias. */
const CABEM_SEM_BUSCA = 12

function Cartao({ produto }: { produto: ProdutoPainel }) {
  const { id, nome, emFalta, fotoId } = produto
  const cliente = useQueryClient()
  const mudar = useMudancaNaHora({
    chave: ['venda', id],
    fila: filaDoProduto(id),
    lista: chaves.produtos,
    atual: !emFalta,
    aplicar: (aVenda) =>
      mudarProdutos(cliente, (lista) =>
        lista.map((um) => (um.id === id ? { ...um, emFalta: !aVenda } : um)),
      ),
    enviar: async (aVenda) => {
      const salvo = await mudarVenda(id, aVenda)
      // Mesmo com outro toque na fila: o preço que vier depois precisa da versão nova.
      mudarProdutos(cliente, (lista) =>
        lista.map((um) => (um.id === id ? { ...um, versao: salvo.versao } : um)),
      )
      return salvo
    },
    aoConfirmar: (salvo) => trocarProduto(cliente, salvo),
  })
  const editar = `/produtos/${id}`
  return (
    <li className={classes('g-produto', emFalta && 'g-em-falta')}>
      <div>
        {/* O caminho do teclado é o "Editar" de baixo. */}
        <Link to={editar} tabIndex={-1} aria-hidden="true">
          <Foto
            id={fotoId}
            alt=""
            tamanho="grande"
            sizes="(max-width: 700px) 50vw, 300px"
            apagada={emFalta}
            className="aspect-4/5"
          />
        </Link>
        <button
          type="button"
          className="g-falta"
          aria-label={`${emFalta ? 'Em falta. Voltar a vender' : 'Marcar em falta'}: ${nome}`}
          onClick={(evento) => {
            if (toqueRepetido(evento)) return
            void mudar(emFalta)
            avisar(`${nome}: ${emFalta ? 'à venda' : 'em falta'}`)
          }}
        >
          {emFalta ? (
            <>
              Em falta. Voltar<span className="max-[700px]:hidden"> a vender</span>
            </>
          ) : (
            'Marcar em falta'
          )}
        </button>
      </div>
      <h2 className="mt-3 mb-1.5 text-[22px]! wrap-anywhere">{nome}</h2>
      <PrecoNoCartao produto={produto} />
      <Link to={editar} aria-label={`Editar ${nome}`} className={estiloDoBotao('texto')}>
        Editar
      </Link>
    </li>
  )
}

function ProdutosCarregando() {
  return (
    <div className="g-produtos">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="grid gap-3">
            <Esqueleto className="aspect-4/5 rounded-[22px]" />
            <Esqueleto className="h-6 w-3/4" />
            <Esqueleto className="h-11 w-1/2" />
          </div>
      ))}
    </div>
  )
}

function Lista({ produtos }: { produtos: ProdutoPainel[] }) {
  const [busca, setBusca] = useState('')
  const [escolhida, setEscolhida] = useState<Categoria | 'TUDO'>('TUDO')
  if (!produtos.length) {
    return (
      <Vazio
        titulo="Nenhum produto ainda"
        texto="Cadastre o primeiro buquê, planta ou vaso para o catálogo abrir."
      />
    )
  }
  const temBusca = produtos.length > CABEM_SEM_BUSCA
  const presentes = CATEGORIAS.filter(({ valor }) => produtos.some((p) => p.categoria === valor))
  const categoria = temBusca && presentes.some(({ valor }) => valor === escolhida) ? escolhida : 'TUDO'
  const palavra = temBusca ? normalizar(busca) : ''
  const visiveis = produtos.filter(
    (p) =>
      (categoria === 'TUDO' || p.categoria === categoria) && normalizar(p.nome).includes(palavra),
  )
  return (
    <>
      {temBusca && (
        <div className="mb-6 grid gap-3.5">
          <Busca rotulo="Buscar produto" valor={busca} aoMudar={setBusca} />
          <Chips
            rotulo="Categoria"
            opcoes={[{ valor: 'TUDO', rotulo: 'Tudo' }, ...presentes]}
            valor={categoria}
            aoMudar={setEscolhida}
          />
          <p role="status" className="sr-only">
            {contar(visiveis.length, 'produto', 'produtos')}
          </p>
        </div>
      )}
      {visiveis.length ? (
        <ul className="g-produtos">
          {visiveis.map((produto) => (
            <Cartao key={produto.id} produto={produto} />
          ))}
        </ul>
      ) : (
        <Vazio texto="Nada por aqui. Tente outra palavra ou categoria." />
      )}
    </>
  )
}

export function Produtos() {
  useTituloDoPainel('Produtos')
  const consulta = useProdutos()
  const [tocouNoLimite, setTocouNoLimite] = useState(false)
  const { data } = consulta
  const cheio = !!data && data.produtos.length >= data.limite
  return (
    <>
      <div className="g-cabeca">
        <h1>Produtos</h1>
        <Link
          to="/produtos/novo"
          className={estiloDoBotao('sol')}
          onClick={(evento) => {
            if (!cheio) return
            evento.preventDefault()
            setTocouNoLimite(true)
          }}
        >
          Novo produto
        </Link>
      </div>
      {cheio && tocouNoLimite && (
        <Aviso tom="atencao" className="mb-6">
          {`Você chegou ao limite de ${data.limite} produtos. Exclua um para cadastrar outro.`}
        </Aviso>
      )}
      <Dados consulta={consulta} esqueleto={<ProdutosCarregando />}>
        {({ produtos }) => <Lista produtos={produtos} />}
      </Dados>
    </>
  )
}
