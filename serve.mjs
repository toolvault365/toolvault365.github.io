import http from 'node:http'
import {readFile} from 'node:fs/promises'

const files = new Map([
  ['/', 'text/html; charset=utf-8'],
  ['/index.html', 'text/html; charset=utf-8'],
  ['/app.js', 'text/javascript; charset=utf-8'],
  ['/app.css', 'text/css; charset=utf-8'],
  ['/icon.svg','image/svg+xml'],
  ['/toolbox.svg','image/svg+xml'],
  ['/manifest.webmanifest','application/manifest+json'],
  ['/icon-192.png','image/png'],
  ['/samples.webp','image/webp'],
  ['/icon-512.png','image/png']
])
http.createServer(async(req,res)=>{
  const path = req.url.split('?')[0]
  if(!files.has(path)) return res.writeHead(404).end()
  try {
    const filename = path==='/' ? 'index.html' : path.slice(1)
    const body = await readFile(new URL(filename,import.meta.url))
    res.writeHead(200,{'Content-Type':files.get(path),'Cache-Control':'no-store'})
    res.end(body)
  } catch {
    res.writeHead(500).end()
  }
}).listen(4385,'127.0.0.1',()=>console.log('ToolVault365 · http://localhost:4385/'))
