import type { Page } from '@playwright/test'

export async function traceVoicePlayback(page: Page) {
  await page.addInitScript(() => {
    // Trace actual voice playback separately from generated effects and preloading.
    const files = new WeakMap<ArrayBuffer, string>()
    const voices = new WeakMap<AudioBuffer, string>()
    // Each wrapper invokes the original with its dynamic receiver via call/apply.
    /* oxlint-disable typescript/unbound-method */
    const read = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function () {
      const data = await read.call(this)
      if (
        this.url.includes('/announcer/') ||
        this.url.includes('/aliens/') ||
        this.url.includes('/score/')
      )
        files.set(data, this.url.split('/').pop()!)
      return data
    }
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = async function (data, ...args) {
      const buffer = await decode.call(this, data, ...args)
      const file = files.get(data)
      if (file) voices.set(buffer, file)
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const file = this.buffer && voices.get(this.buffer)
      if (file && this.loop)
        document.body.dataset['music'] = (document.body.dataset['music'] || '') + file
      else if (file) {
        document.body.dataset['speech'] = (document.body.dataset['speech'] || '') + file
        document.body.dataset['voiceOffset'] = String(args[1] ?? 0)
      }
      start.apply(this, args)
    }
    /* oxlint-enable typescript/unbound-method */
  })
}
