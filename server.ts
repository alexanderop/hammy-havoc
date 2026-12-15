import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import nodePath from 'node:path'
import { attach } from './rooms.ts'
const mime = new Map([
  ['.css', 'text/css'],
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.glb', 'model/gltf-binary'],
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.mp4', 'video/mp4'],
  ['.mp3', 'audio/mpeg'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
])
async function serve(req: IncomingMessage, res: ServerResponse) {
  const path = req.url?.split('?')[0] || '/'
  try {
    if (
      path !== '/' &&
      !/^\/(art|assets|announcer|aliens|score|film)\/[a-zA-Z0-9_\-.]+$/.test(path)
    )
      throw new Error('Unsupported asset path')
    const file = 'dist' + (path === '/' ? '/index.html' : path)
    if (path.startsWith('/film/')) {
      const { size } = await stat(file)
      const headers = { 'Content-Type': mime.get(nodePath.extname(file)), 'Accept-Ranges': 'bytes' }
      // Browsers probe a small range before requesting the rest of the film.
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
      const start = range ? Number(range[1]) : 0
      const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
        return
      }
      res.writeHead(range ? 206 : 200, {
        ...headers,
        'Content-Length': end - start + 1,
        ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
      })
      if (req.method === 'HEAD') res.end()
      else {
        const stream = createReadStream(file, { start, end })
        res.on('close', () => stream.destroy())
        stream.on('error', () => res.destroy()).pipe(res)
      }
      return
    }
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
