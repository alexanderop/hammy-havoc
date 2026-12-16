import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import nodePath from 'node:path'
import { attach } from './rooms.ts'
const mime = new Map([
  ['.css', 'text/css'],
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.glb', 'model/gltf-binary'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.mp3', 'audio/mpeg'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
])
async function serve(req: IncomingMessage, res: ServerResponse) {
  const path = req.url?.split('?')[0] || '/'
  try {
    if (path !== '/' && !/^\/(art|assets|announcer|score)\/[a-zA-Z0-9_\-.]+$/.test(path))
      throw new Error('Unsupported asset path')
    const file = 'dist' + (path === '/' ? '/index.html' : path)
    const data = await readFile(file)
    res.writeHead(200, {
      'Content-Type': mime.get(nodePath.extname(file)) || 'application/octet-stream',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
}
const server = createServer((req, res) => {
  void serve(req, res).catch(() => res.destroy())
})
attach(server)
server.listen(Number(process.env['PORT']) || 3000, () => console.log('Hammy Havoc is running'))
