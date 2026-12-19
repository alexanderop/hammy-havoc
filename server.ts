import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile, access, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import nodePath from 'node:path'
import { Config, Context, Effect, Layer, Schedule } from 'effect'
import { NodeRuntime } from '@effect/platform-node'
import { attach } from './rooms.ts'
import { Matchmaker } from './matchmaker.ts'

const mime = new Map([
  ['.css', 'text/css'],
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.glb', 'model/gltf-binary'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.mp3', 'audio/mpeg'],
  ['.vtt', 'text/vtt; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
])

// Stream only the requested bytes so a seek doesn't buffer a whole film per viewer.
async function trailer(req: IncomingMessage, res: ServerResponse) {
  const file = 'dist/trailer/reveal.mp4'
  const { size } = await stat(file)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Content-Type', 'video/mp4')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  const range = req.method === 'GET' && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  let start = 0
  let end = size - 1
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
    if (start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
      return
    }
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') res.end()
  else await pipeline(createReadStream(file, { start, end }), res)
}

async function serve(req: IncomingMessage, res: ServerResponse) {
  const path = req.url?.split('?')[0] || '/'
  if (path === '/trailer' || path === '/trailer/index.html') {
    res.writeHead(308, { Location: '/trailer/' }).end()
    return
  }
  if (path === '/trailer/reveal.mp4') return trailer(req, res)
  const page = path === '/' || path === '/trailer/'
  if (!page && !/^\/(art|assets|announcer|score|sound|trailer)\/[a-zA-Z0-9_\-.]+$/.test(path)) {
    res.writeHead(404).end()
    return
  }
  const file = 'dist' + path + (page ? 'index.html' : '')
  const data = await readFile(file)
  res.writeHead(200, {
    'Content-Type': mime.get(nodePath.extname(file)) || 'application/octet-stream',
    'Content-Length': data.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': path.startsWith('/assets/')
      ? 'public,max-age=31536000,immutable'
      : page
        ? 'no-store'
        : 'public,max-age=3600',
  })
  res.end(req.method === 'HEAD' ? undefined : data)
}

class Rooms extends Context.Service<Rooms, Matchmaker>()('Hammy/Rooms') {}
const rooms = Layer.effect(
  Rooms,
  Effect.gen(function* () {
    const limit = yield* Config.Int('MAX_ROOMS').pipe(Config.withDefault(40))
    if (limit < 1 || limit > 100)
      return yield* Effect.fail(new RangeError('MAX_ROOMS must be 1–100'))
    return new Matchmaker(limit)
  }),
)

const main = Effect.gen(function* () {
  const port = yield* Config.Int('PORT').pipe(Config.withDefault(3000))
  const registry = yield* Rooms
  yield* Effect.tryPromise(() => access('dist/index.html'))
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end()
      return
    }
    if (req.url === '/health') {
      const { ready } = host.status()
      res
        .writeHead(ready ? 200 : 503, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        })
        .end(JSON.stringify({ ready }))
      return
    }
    void serve(req, res).catch(() => {
      if (!res.destroyed && !res.headersSent) res.writeHead(404).end()
    })
  })
  const host = attach(server, registry, true)
  yield* Effect.addFinalizer(() =>
    Effect.sync(() => {
      host.shutdown()
      server.close()
      server.closeAllConnections()
    }),
  )
  yield* Effect.callback<void, Error>((resume) => {
    server.once('error', (error) => resume(Effect.fail(error)))
    server.listen(port, '0.0.0.0', () => resume(Effect.void))
  })
  yield* Effect.log('Hammy Havoc is running', { port })
  yield* Effect.sync(host.status).pipe(
    Effect.flatMap((status) => Effect.log('Multiplayer', status)),
    Effect.repeat(Schedule.spaced('60 seconds')),
    Effect.forkScoped,
  )
  yield* Effect.never
})
NodeRuntime.runMain(main.pipe(Effect.provide(rooms), Effect.scoped))
