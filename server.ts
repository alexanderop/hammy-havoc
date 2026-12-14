import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { attach } from './rooms.ts'
const mime: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const server = createServer(async (req, res) => {
  const path = req.url?.split('?')[0] || '/'
  try {
    if (path !== '/' && !/^\/(art|assets|announcer|aliens|score)\/[a-zA-Z0-9_\-.]+$/.test(path))
      throw Error()
    const file = 'dist' + (path === '/' ? '/index.html' : path)
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
attach(server)
server.listen(Number(process.env.PORT) || 3000, () => console.log('Hammy Havoc is running'))
