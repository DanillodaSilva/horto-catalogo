import { Copy, Plus, ShoppingBag } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ErroSemInternet } from '../../api/cliente'
import type { DiaSemana, ProdutoPublico, Visual } from '../../api/tipos'
import { avisar, avisarCopia } from '../../componentes/avisar'
import { Aviso } from '../../componentes/Aviso'
import { Avisos } from '../../componentes/Avisos'
import { BarraFixa } from '../../componentes/BarraFixa'
import { Botao } from '../../componentes/Botao'
import { Area, Busca, Campo, CampoSenha, Selecao } from '../../componentes/Campo'
import { Carregando, GradeCarregando, LinhasCarregando } from '../../componentes/Carregando'
import { CartaoDeProduto } from '../../componentes/CartaoDeProduto'
import { Chave } from '../../componentes/Chave'
import { Chips } from '../../componentes/Chips'
import { Confirmacao } from '../../componentes/Confirmacao'
import { BotaoDeFoto, EscolhaDeFoto } from '../../componentes/EscolhaDeFoto'
import {
  caixa,
  classes,
  duas,
  gradeDeProdutos,
  gradeDesencontrada,
} from '../../componentes/estilos'
import { LinhaDeItem } from '../../componentes/LinhaDeItem'
import { Logo } from '../../componentes/Logo'
import { Numeros } from '../../componentes/Numeros'
import { Opcoes, OpcoesDeMarcar } from '../../componentes/Opcoes'
import { Quantidade } from '../../componentes/Quantidade'
import { Selo } from '../../componentes/Selo'
import { SemInternet } from '../../componentes/SemInternet'
import { Soma } from '../../componentes/Soma'
import { Tema } from '../../componentes/Tema'
import { ErroTela, Vazio } from '../../componentes/Vazio'
import { Voltar } from '../../componentes/Voltar'
import { COMBINACOES } from '../../tema/combinacoes'
import { MODELOS } from '../../tema/modelos'
import { CATEGORIAS } from '../../util/categorias'
import { copiar } from '../../util/copiar'
import { DIAS } from '../../util/datas'
import { formatarPreco } from '../../util/preco'

const PRODUTOS: ProdutoPublico[] = [
  ['Peônias com eucalipto', 21900, false],
  ['Vaso de barro', 3990, true],
  ['Arranjo de mesa com nome comprido para quebrar', 124990, false],
  ['Samambaia', 8990, false],
].map(([nome, preco, emFalta], indice) => ({
  id: indice + 1,
  nome: nome as string,
  categoria: 'BUQUES',
  precoCentavos: preco as number,
  descricao: null,
  tamanho: null,
  cuidados: null,
  fotoId: null,
  emFalta: emFalta as boolean,
}))

const LETRAS: Visual['letra'][] = ['GILDA', 'CORMORANT', 'BELLOTA', 'ITALIANA']

function esperar(ms: number) {
  return new Promise<void>((pronto) => setTimeout(pronto, ms))
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className={caixa}>
      <h3>{titulo}</h3>
      {children}
    </section>
  )
}

function Amostra() {
  const [ligada, setLigada] = useState(true)
  const [categoria, setCategoria] = useState('TUDO')
  const [data, setData] = useState<string | null>('12')
  const [dias, setDias] = useState<DiaSemana[]>(['SEG', 'QUA'])
  const [quantos, setQuantos] = useState(1)
  const [busca, setBusca] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [dialogo, setDialogo] = useState(false)
  const [foto, setFoto] = useState<string | null>(null)
  const [redeCaiu, setRedeCaiu] = useState(true)

  async function enviarFoto(reduzida: Blob) {
    await esperar(600)
    if (redeCaiu) {
      setRedeCaiu(false)
      throw new ErroSemInternet()
    }
    avisar(`${reduzida.type}, ${Math.round(reduzida.size / 1024)} KB`)
    return { id: 'exemplo' }
  }

  return (
    <div className="grid gap-6">
      <Voltar para="/">Voltar à loja</Voltar>
      <h1>Flores para alegrar o dia</h1>
      <div className={classes(duas, 'mt-0')}>
        <Bloco titulo="Botões">
          <div className="flex flex-wrap gap-3">
            <Botao icone={Plus}>Novo produto</Botao>
            <Botao variante="contorno" icone={Copy} onClick={() => void copiar('teste').then((ok) => avisarCopia(ok, 'Link copiado'))}>
              Copiar link
            </Botao>
            <Botao variante="texto">Editar</Botao>
            <Botao variante="perigo" onClick={() => setDialogo(true)}>
              Excluir
            </Botao>
            <Botao disabled>Desligado</Botao>
            <Botao
              ocupado={ocupado}
              textoOcupado="Salvando"
              onClick={() => {
                setOcupado(true)
                void esperar(1500).then(() => setOcupado(false))
              }}
            >
              Salvar produto
            </Botao>
            <Botao ocupado textoOcupado="Enviando">
              Pedir pelo WhatsApp
            </Botao>
          </div>
        </Bloco>

        <Bloco titulo="Campos">
          <Busca rotulo="Buscar flor ou planta" valor={busca} aoMudar={setBusca} />
          <Campo rotulo="Nome" defaultValue="Buquê do campo" />
          <Campo
            rotulo="Preço em reais"
            placeholder="89,90"
            inputMode="decimal"
            erro="Coloque um preço maior que zero, como 89,90."
          />
          <CampoSenha
            rotulo="Nova senha"
            autoComplete="new-password"
            apoio="Use pelo menos 10 caracteres."
          />
          <Selecao rotulo="Categoria" opcoes={CATEGORIAS} />
          <Area rotulo="Descrição" rows={3} />
          <Campo rotulo="Escolha a data" type="date" />
        </Bloco>

        <Bloco titulo="Escolhas">
          <Chips
            rotulo="Categorias"
            opcoes={[{ valor: 'TUDO', rotulo: 'Tudo' }, ...CATEGORIAS]}
            valor={categoria}
            aoMudar={setCategoria}
          />
          <Opcoes
            titulo="Para quando?"
            opcoes={['12', '13', '14'].map((dia) => ({
              valor: dia,
              rotulo: (
                <>
                  qua
                  <br />
                  {dia}/01
                </>
              ),
            }))}
            valor={data}
            aoMudar={setData}
          />
          <OpcoesDeMarcar
            titulo="Dias de trabalho"
            opcoes={DIAS.map(({ id, curto, nome }) => ({ valor: id, rotulo: curto, nome }))}
            valores={dias}
            aoMudar={setDias}
            erro={dias.length === 0 ? 'Marque pelo menos um dia de trabalho.' : null}
          />
          <div className="flex items-center gap-6">
            <Chave ligada={ligada} aoMudar={setLigada} aria-label="À venda" />
            <Quantidade valor={quantos} aoMudar={setQuantos} />
          </div>
        </Bloco>

        <Bloco titulo="Selos, avisos e soma">
          <div className="flex flex-wrap items-center gap-2">
            <Selo>Vendido</Selo>
            <Selo tom="enviado">Enviado</Selo>
            <Selo tom="ruim">Não vendeu</Selo>
            <Selo tom="claro">Em falta</Selo>
            <Logo nome="Flor" logoId={null} />
            <Logo nome="Ateliê" logoId={null} tamanho="cartao" />
            <Logo nome="Mata" logoId={null} tamanho="perfil" />
          </div>
          <Aviso tom="bom">Hoje, a primeira data para o cliente é quarta, 13/01/2027.</Aviso>
          <Aviso tom="atencao">
            Os dados mudaram. Atualize a página.
            <Botao variante="contorno">Atualizar</Botao>
          </Aviso>
          <Aviso tom="erro">Não deu para salvar. Tente de novo.</Aviso>
          <Numeros
            itens={[
              { valor: 12, rotulo: 'recebidos' },
              { valor: 8, rotulo: 'vendidos' },
              { valor: formatarPreco(124990), rotulo: 'em vendas' },
            ]}
          />
          <Soma centavos={47790} />
          <Botao variante="contorno" onClick={() => avisar('Está na sua lista')}>
            Aviso rápido
          </Botao>
        </Bloco>

        <Bloco titulo="Foto">
          <EscolhaDeFoto fotoId={foto} enviar={enviarFoto} aoMudar={setFoto} />
          <BotaoDeFoto
            nome="logo"
            fotoId={foto}
            enviar={enviarFoto}
            aoMudar={setFoto}
            aoTirar={() => setFoto(null)}
          />
          <div className="flex gap-4">
            {MODELOS.map(({ id, nome, desenho }) => (
              <svg key={id} viewBox="0 0 62 62" className="size-[62px] fill-contorno" role="img" aria-label={nome}>
                <path d={desenho} />
              </svg>
            ))}
          </div>
        </Bloco>

        <Bloco titulo="Linhas">
          <ul>
            {PRODUTOS.slice(0, 3).map((produto) => (
              <LinhaDeItem
                key={produto.id}
                fotoId={null}
                nome={produto.nome}
                valor={<b>{formatarPreco(produto.precoCentavos)}</b>}
              >
                <Quantidade valor={1} aoMudar={() => undefined} produto={produto.nome} />
                <Botao variante="texto">Tirar</Botao>
              </LinhaDeItem>
            ))}
          </ul>
        </Bloco>
      </div>

      <div className={gradeDeProdutos}>
        {PRODUTOS.map((produto) => (
          <CartaoDeProduto key={produto.id} produto={produto} />
        ))}
      </div>
      <div className={gradeDesencontrada}>
        {PRODUTOS.map((produto) => (
          <CartaoDeProduto key={produto.id} produto={produto} desencontrado />
        ))}
      </div>
      <Carregando>
        <GradeCarregando />
        <LinhasCarregando />
      </Carregando>
      <Vazio titulo="Nenhum produto ainda" texto="Cadastre o primeiro buquê, planta ou vaso." />
      <ErroTela aoTentar={() => avisar('Tentando')} />

      <Confirmacao
        aberta={dialogo}
        titulo="Excluir este produto?"
        texto="Peônias sai do catálogo e não volta. Se só acabou, marque como em falta."
        acao="Excluir"
        perigo
        aoConfirmar={() => setDialogo(false)}
        aoVoltar={() => setDialogo(false)}
      />
    </div>
  )
}

function Folha() {
  return (
    <>
      <SemInternet>Sem internet. Sua lista está guardada.</SemInternet>
      {COMBINACOES.map(({ id, nome, cores }, indice) => (
        <Tema
          key={id}
          visual={{ cores, letra: LETRAS[indice] ?? 'GILDA', cantos: [14, 26, 4, 14][indice] ?? 14 }}
          className="@container"
        >
          <section id={id} className="px-margem py-7">
            <p className="text-apoio text-suave">{nome}</p>
            <Amostra />
          </section>
        </Tema>
      ))}
      <BarraFixa>
        <Botao icone={ShoppingBag}>Ver lista (2) {formatarPreco(43800)}</Botao>
      </BarraFixa>
      <Avisos />
    </>
  )
}

const rotas = createMemoryRouter([{ path: '*', element: <Folha /> }])

/** Todas as peças nas 4 combinações: http://localhost:5181/_dev/pecas */
export default function Pecas() {
  return <RouterProvider router={rotas} />
}
