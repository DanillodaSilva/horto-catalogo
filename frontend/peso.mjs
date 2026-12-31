// Soma o JavaScript comprimido (gzip) que o site do horto baixa ao abrir: a entrada, a parte
// da loja (src/loja/index.tsx, carregada com import()) e tudo que elas importam direto.
import { existsSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const LIMITE_KB = 170
const LOJA = 'src/loja/index.tsx'

const manifesto = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
if (existsSync('src/loja') && !manifesto[LOJA]) {
  console.error(`${LOJA} não virou um arquivo separado: carregue a loja com import().`)
  process.exit(1)
}

const arquivos = new Set()
const visitados = new Set()
function juntar(chave) {
  if (visitados.has(chave)) return
  visitados.add(chave)
  const parte = manifesto[chave]
  if (parte.file.endsWith('.js')) arquivos.add(parte.file)
  parte.imports?.forEach(juntar)
}
juntar('index.html')
if (manifesto[LOJA]) juntar(LOJA)

let total = 0
for (const arquivo of arquivos) {
  const bytes = gzipSync(readFileSync(`dist/${arquivo}`)).length
  total += bytes
  console.log(`${(bytes / 1024).toFixed(1).padStart(7)} KB  ${arquivo}`)
}
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total (limite ${LIMITE_KB} KB)`)
if (total > LIMITE_KB * 1024) {
  console.error('O JavaScript inicial da loja passou do limite.')
  process.exit(1)
}
