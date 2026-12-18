import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
await build({
  entryPoints: ['main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['chrome105','safari16','firefox110'],
  legalComments: 'eof',
  loader: {'.woff2':'dataurl'},
  outfile: 'app.js'
})
const licenses = ['lucide/LICENSE','qrcode/license','jsqr/LICENSE','@fontsource-variable/noto-sans-thai/LICENSE']
const notices = await Promise.all(licenses.map(async file=>file+'\n\n'+await readFile('node_modules/'+file,'utf8')))
await writeFile('THIRD-PARTY.txt',notices.join('\n\n'))
