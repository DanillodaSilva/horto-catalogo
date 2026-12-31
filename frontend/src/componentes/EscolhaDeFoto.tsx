import { Camera, LoaderCircle } from 'lucide-react'
import { type ChangeEvent, type ReactNode, useId } from 'react'
import { urlFoto } from '../api/foto'
import { classes, estiloDoBotao } from './estilos'
import { Icone } from './Icone'
import { type EnvioDeFoto, useEnvioDeFoto } from './useEnvioDeFoto'

type Props = Omit<EnvioDeFoto, 'tipo'> & { fotoId: string | null }

const COBRE_TUDO = 'absolute inset-0 size-full opacity-0'

/** Sem `capture`, para o celular oferecer a câmera e a galeria. */
function CampoDeArquivo({
  rotulo,
  idDoErro,
  desligado,
  aoEscolher,
}: {
  rotulo: string
  idDoErro: string | undefined
  desligado: boolean
  aoEscolher: (arquivo: File) => void
}) {
  function aoMudar(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    // Limpar deixa escolher o mesmo arquivo outra vez.
    evento.target.value = ''
    if (arquivo) aoEscolher(arquivo)
  }
  return (
    <input
      type="file"
      accept="image/*"
      aria-label={rotulo}
      aria-invalid={idDoErro ? true : undefined}
      aria-describedby={idDoErro}
      disabled={desligado}
      onChange={aoMudar}
      className={COBRE_TUDO}
    />
  )
}

function ErroDaFoto({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-mini font-semibold text-erro">
      {children}
    </p>
  )
}

/** Área grande, com a foto do produto. */
export function EscolhaDeFoto({
  fotoId,
  className,
  ...envio
}: Props & {
  /** Medidas do quadro. */
  className?: string
}) {
  const { enviando, erro, previa, escolher, tentarDeNovo } = useEnvioDeFoto({
    ...envio,
    tipo: 'foto',
  })
  const id = useId()
  const imagem = previa ?? (fotoId && urlFoto(fotoId, 'grande'))
  return (
    <div className="grid gap-[7px]">
      <div
        className={classes(
          'relative grid min-h-[220px] place-items-center overflow-hidden rounded-[22px] border-[1.5px] border-dashed border-contorno bg-papel',
          'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-preco',
          className,
        )}
      >
        {imagem && (
          <img
            src={imagem}
            alt=""
            width={1200}
            height={1200}
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <span
          role="status"
          className="relative flex min-h-11 items-center gap-2 rounded-full bg-papel px-4 py-[9px] font-bold"
        >
          <Icone
            de={enviando ? LoaderCircle : Camera}
            className={enviando ? 'animate-spin' : undefined}
          />
          {enviando
            ? 'Enviando foto'
            : tentarDeNovo
              ? 'Tentar de novo'
              : imagem
                ? 'Trocar foto'
                : 'Escolher foto'}
        </span>
        {tentarDeNovo && !enviando ? (
          <button
            type="button"
            aria-label="Enviar a foto de novo"
            aria-describedby={`${id}-erro`}
            onClick={tentarDeNovo}
            className={COBRE_TUDO}
          />
        ) : (
          <CampoDeArquivo
            rotulo="Foto do produto"
            idDoErro={erro ? `${id}-erro` : undefined}
            desligado={enviando}
            aoEscolher={escolher}
          />
        )}
      </div>
      {erro && <ErroDaFoto id={`${id}-erro`}>{erro}</ErroDaFoto>}
    </div>
  )
}

/** Botão de contorno, para capa e logo: "Escolher capa", "Trocar capa" e "Tirar capa". */
export function BotaoDeFoto({
  fotoId,
  nome,
  aoTirar,
  ...envio
}: Props & { nome: 'capa' | 'logo'; aoTirar: () => void }) {
  const { enviando, erro, escolher, tentarDeNovo } = useEnvioDeFoto({
    ...envio,
    tipo: nome === 'logo' ? 'logo' : 'foto',
  })
  const id = useId()
  const rotulo = `${fotoId ? 'Trocar' : 'Escolher'} ${nome}`
  return (
    <div className="grid justify-items-start gap-[7px]">
      <div className="flex flex-wrap items-center gap-3">
        {tentarDeNovo && !enviando ? (
          <button type="button" className={estiloDoBotao('contorno')} onClick={tentarDeNovo}>
            <Icone de={Camera} />
            Tentar de novo
          </button>
        ) : (
          <span
            className={classes(
              estiloDoBotao('contorno'),
              'relative has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-preco',
            )}
          >
            <Icone
              de={enviando ? LoaderCircle : Camera}
              className={enviando ? 'animate-spin' : undefined}
            />
            <span role="status">{enviando ? 'Enviando foto' : rotulo}</span>
            <CampoDeArquivo
              rotulo={rotulo}
              idDoErro={erro ? `${id}-erro` : undefined}
              desligado={enviando}
              aoEscolher={escolher}
            />
          </span>
        )}
        {fotoId && !enviando && (
          <button type="button" className={estiloDoBotao('texto')} onClick={aoTirar}>
            Tirar {nome}
          </button>
        )}
      </div>
      {erro && <ErroDaFoto id={`${id}-erro`}>{erro}</ErroDaFoto>}
    </div>
  )
}
