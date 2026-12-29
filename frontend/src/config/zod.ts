// Importar o Zod sempre daqui. Sem jitless, ele testaria new Function, que a CSP bloqueia.
import * as z from 'zod'

z.config({ jitless: true })

export { z }
