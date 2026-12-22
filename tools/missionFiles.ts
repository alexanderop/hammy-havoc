import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import * as v from 'valibot'
import { missionDraft } from '../src/campaign/kit/draftFile.ts'

const folder = fileURLToPath(new URL('../src/campaign/missions/', import.meta.url))
const limit = 128 * 1024

async function read(request: IncomingMessage) {
  let text = ''
  for await (const part of request) {
    text += String(part)
    if (text.length > limit) throw new Error('That map is too large')
  }
  return v.parse(missionDraft, JSON.parse(text))
}

/** Lets the Mission Workshop save into the repository. Development only. */
export function missionFiles(): Plugin {
  return {
    name: 'mission-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__mission', (request, response) => {
        const { origin, host } = request.headers
        const answer = (status: number, text: string) => {
          response.statusCode = status
          response.end(text)
        }
        // Another page open in the same browser must not be able to write here.
        if (request.method !== 'POST' || !origin || new URL(origin).host !== host) {
          answer(403, 'Only the workshop can save')
          return
        }
        read(request)
          .then(async ({ id, map, story }) => {
            const home = folder + id
            if (story && existsSync(home)) {
              answer(409, 'There already is a mission called ' + id)
              return
            }
            await mkdir(home, { recursive: true })
            if (story) await writeFile(home + '/story.ts', story)
            await writeFile(home + '/map.txt', map)
            answer(200, 'src/campaign/missions/' + id)
          })
          .catch((error: unknown) => {
            answer(400, error instanceof Error ? error.message : 'Could not save')
          })
      })
    },
  }
}
