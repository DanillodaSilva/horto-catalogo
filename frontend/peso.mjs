// Confere o que o site do horto baixa ao abrir (gzip), a partir do manifesto do Vite:
// - o JavaScript da entrada, da loja e do estilo mais pesado cabe em 170 KB;
// - cada estilo, com o CSS dele, cabe em 25 KB;
// - o painel não alcança nada da loja nem tema/estilos.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const LIMITE_KB = 170
const LIMITE_DO_ESTILO_KB = 25
const LOJA = 'src/loja/index.tsx'
const MONTAGEM = 'src/config/montar.tsx'
const PAINEL = 'src/painel/index.tsx'
const ESTILOS = ['petala', 'mata', 'cores', 'traco', 'noite', 'roda']

const manifesto = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
const falhas = []

const kb = (bytes) => `${(bytes / 1024).toFixed(1).padStart(7)} KB`
const pesos = new Map()
function pesar(arquivo) {
  if (!pesos.has(arquivo)) pesos.set(arquivo, gzipSync(readFileSync(`dist/${arquivo}`)).length)
  return pesos.get(arquivo)
}
const somar = (arquivos) => [...arquivos].reduce((soma, arquivo) => soma + pesar(arquivo), 0)

/** Partes que descem junto com estas. `tambemDepois`: inclui as de import(). */
function alcancar(chaves, tambemDepois = false) {
  const vistas = new Set()
  const fila = [...chaves]
  while (fila.length) {
    const chave = fila.pop()
    if (vistas.has(chave)) continue
    vistas.add(chave)
    const parte = manifesto[chave]
    if (!parte) throw new Error(`${chave} não está no manifesto.`)
    fila.push(...(parte.imports ?? []), ...(tambemDepois ? (parte.dynamicImports ?? []) : []))
  }
  return vistas
}
const scripts = (chaves) =>
  new Set([...chaves].map((chave) => manifesto[chave].file).filter((arquivo) => arquivo.endsWith('.js')))
const folhas = (chaves) => new Set([...chaves].flatMap((chave) => manifesto[chave].css ?? []))

if (!manifesto[LOJA]) {
  console.error(`${LOJA} não virou um arquivo separado: carregue a loja com import().`)
  process.exit(1)
}

const base = alcancar(['index.html', MONTAGEM, LOJA])
const scriptsDaBase = scripts(base)
const folhasDaBase = folhas(base)
console.log('Base da loja')
for (const arquivo of scriptsDaBase) console.log(`${kb(pesar(arquivo))}  ${arquivo}`)
const totalDaBase = somar(scriptsDaBase)
console.log(`${kb(totalDaBase)}  JavaScript da base`)
console.log(`${kb(somar(folhasDaBase))}  CSS da base (não conta no limite)\n`)

console.log('Estilos, com o CSS de cada um')
let maisPesado = 0
for (const estilo of ESTILOS) {
  const chave = [`src/loja/estilos/${estilo}/index.tsx`, `src/loja/estilos/${estilo}/index.ts`].find(
    (nome) => manifesto[nome],
  )
  if (!chave) {
    falhas.push(`O estilo ${estilo} não virou um arquivo separado: confira estilos/registro.ts.`)
    continue
  }
  const partes = alcancar([chave])
  const js = somar([...scripts(partes)].filter((arquivo) => !scriptsDaBase.has(arquivo)))
  const css = somar([...folhas(partes)].filter((arquivo) => !folhasDaBase.has(arquivo)))
  maisPesado = Math.max(maisPesado, js)
  console.log(`${kb(js + css)}  ${estilo}`)
  if (js + css > LIMITE_DO_ESTILO_KB * 1024) {
    falhas.push(`O estilo ${estilo} passou de ${LIMITE_DO_ESTILO_KB} KB.`)
  }
}

const total = totalDaBase + maisPesado
console.log(`\n${kb(total)}  base com o estilo mais pesado (limite ${LIMITE_KB} KB)`)
console.log(`${kb(LIMITE_KB * 1024 - total)}  de folga`)
if (total > LIMITE_KB * 1024) falhas.push('O JavaScript inicial da loja passou do limite.')

// Pelo código, e não pelo manifesto: um módulo pequeno some dentro de um pedaço comum.
const fontes = new Map()
function importados(arquivo) {
  if (!fontes.has(arquivo)) {
    const codigo = readFileSync(arquivo, 'utf8').replace(/import type[^;]*?from\s*'[^']+'/g, '')
    const nomes = [...codigo.matchAll(/(?:from|import|import\()\s*'(\.[^']+)'/g)].map(([, nome]) => nome)
    fontes.set(arquivo, nomes.map((nome) => resolver(arquivo, nome)).filter(Boolean))
  }
  return fontes.get(arquivo)
}
function resolver(de, nome) {
  const caminho = new URL(nome, `file:///${de}`).pathname.slice(1)
  for (const fim of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    try {
      readFileSync(caminho + fim)
      return caminho + fim
    } catch {
      // Não é este.
    }
  }
  return null
}
const vistos = new Map([[PAINEL, null]])
for (const arquivo of vistos.keys()) {
  for (const outro of importados(arquivo)) if (!vistos.has(outro)) vistos.set(outro, arquivo)
}
const proibidos = [...vistos.keys()].filter((nome) => /^src\/(loja\/|tema\/estilos\.)/.test(nome))
for (const nome of proibidos) falhas.push(`O painel alcança ${nome}, por ${vistos.get(nome)}.`)
if (!proibidos.length) console.log(`\nO painel (${vistos.size} arquivos) não alcança a loja nem tema/estilos.`)

if (falhas.length) {
  console.error(`\n${falhas.join('\n')}`)
  process.exit(1)
}
