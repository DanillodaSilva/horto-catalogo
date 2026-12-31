import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { chaves } from '../../api/chaves'
import { mudarVenda } from '../../api/painel'
import type { Categoria, ProdutoPainel } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Aviso } from '../../componentes/Aviso'
import { Busca } from '../../componentes/Campo'
import { Chave } from '../../componentes/Chave'
import { Chips } from '../../componentes/Chips'
import { classes, estiloDoBotao } from '../../componentes/estilos'
import { Icone } from '../../componentes/Icone'
import { LinhaDeItem } from '../../componentes/LinhaDeItem'
import { Selo } from '../../componentes/Selo'
import { Vazio } from '../../componentes/Vazio'
import { CATEGORIAS } from '../../util/categorias'
import { formatarPreco } from '../../util/preco'
import { contar, normalizar } from '../../util/texto'
import { mudarProdutos, trocarProduto, useMudancaNaHora, useProdutos } from '../consultas'
import { Dados } from '../../gestao/Dados'
import { useTituloDoPainel } from '../useTituloDoPainel'

function Linha({ produto }: { produto: ProdutoPainel }) {
  const { id, nome, emFalta, precoCentavos, fotoId } = produto
  const cliente = useQueryClient()
  const mudar = useMudancaNaHora({
    chave: ['venda', id],
    lista: chaves.produtos,
    atual: !emFalta,
    aplicar: (aVenda) =>
      mudarProdutos(cliente, (lista) =>
        lista.map((um) => (um.id === id ? { ...um, emFalta: !aVenda } : um)),
      ),
    enviar: (aVenda) => mudarVenda(id, aVenda),
    aoConfirmar: (salvo) => trocarProduto(cliente, salvo),
  })
  return (
    <LinhaDeItem
      fotoId={fotoId}
      nome={nome}
      apagada={emFalta}
      valor={
        <Chave
          ligada={!emFalta}
          aria-label={`À venda: ${nome}`}
          aoMudar={(aVenda) => {
            void mudar(aVenda)
            avisar(`${nome}: ${aVenda ? 'à venda' : 'em falta'}`)
          }}
        />
      }
    >
      <span className="flex flex-wrap items-center gap-2.5">
        <b className={emFalta ? 'text-suave' : 'text-preco'}>{formatarPreco(precoCentavos)}</b>
        {emFalta && <Selo tom="ruim">Em falta</Selo>}
      </span>
      <Link to={`/produtos/${id}`} aria-label={`Editar ${nome}`} className={estiloDoBotao('texto')}>
        Editar
      </Link>
    </LinhaDeItem>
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
  const presentes = CATEGORIAS.filter(({ valor }) => produtos.some((p) => p.categoria === valor))
  const categoria = presentes.some(({ valor }) => valor === escolhida) ? escolhida : 'TUDO'
  const palavra = normalizar(busca)
  const visiveis = produtos.filter(
    (p) =>
      (categoria === 'TUDO' || p.categoria === categoria) && normalizar(p.nome).includes(palavra),
  )
  return (
    <>
      <div className="mt-[18px] mb-2 grid gap-3.5">
        <Busca rotulo="Buscar produto" valor={busca} aoMudar={setBusca} />
        <Chips
          rotulo="Categoria"
          opcoes={[{ valor: 'TUDO', rotulo: 'Tudo' }, ...presentes]}
          valor={categoria}
          aoMudar={setEscolhida}
        />
      </div>
      <p role="status" className="sr-only">
        {contar(visiveis.length, 'produto', 'produtos')}
      </p>
      {visiveis.length ? (
        <ul>
          {visiveis.map((produto) => (
            <Linha key={produto.id} produto={produto} />
          ))}
        </ul>
      ) : (
        <Vazio texto="Nada por aqui. Tente outra palavra ou categoria." />
      )}
    </>
  )
}

export function Produtos() {
  useTituloDoPainel('Meus produtos')
  const consulta = useProdutos()
  const [tocouNoLimite, setTocouNoLimite] = useState(false)
  const { data } = consulta
  const cheio = !!data && data.produtos.length >= data.limite
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Meus produtos</h1>
        <Link
          to="/produtos/novo"
          className={classes(estiloDoBotao(), 'flex-none')}
          onClick={(evento) => {
            if (!cheio) return
            evento.preventDefault()
            setTocouNoLimite(true)
          }}
        >
          <Icone de={Plus} />
          Novo produto
        </Link>
      </div>
      {cheio && tocouNoLimite && (
        <Aviso tom="atencao" className="mt-3">
          {`Você chegou ao limite de ${data.limite} produtos. Exclua um para cadastrar outro.`}
        </Aviso>
      )}
      <p className="mt-2 text-apoio text-suave">
        Desligue um produto e ele aparece como "Em falta" para o cliente.
      </p>
      <Dados consulta={consulta}>{({ produtos }) => <Lista produtos={produtos} />}</Dados>
    </>
  )
}
