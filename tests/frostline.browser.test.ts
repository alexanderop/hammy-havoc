import * as T from 'three'
import { expect, it } from 'vitest'
import type { Pad } from '../src/arena'
import { frostlineAudio } from '../src/maps/frostline/audio'
import { frostline } from '../src/maps/frostline/definition'
import { power } from '../src/maps/frostline/power'
import { Shapes } from '../src/shapes'

it('dims the vault floor when the sword is taken and relights it on respawn', () => {
  const scene = new T.Scene()
  const update = power(scene, new Shapes(), new Shapes(), frostline.terrain(frostline.radius(4)))
  const sword: Pad = { kind: 'sword', p: { x: 0, y: 0, z: 0 }, wait: 0 }
  const state = { pads: [{ ...sword, kind: 'refill' as const }, sword] }
  const down = new T.Raycaster(new T.Vector3(0, 1, 1.42), new T.Vector3(0, -1, 0))
  function brightness() {
    update(0, state)
    const lamp = down.intersectObjects(scene.children)[0]?.object
    if (!(lamp instanceof T.Mesh) || !(lamp.material instanceof T.MeshBasicMaterial))
      throw new TypeError('Missing floor light on the sword pad')
    return lamp.material.color.g
  }
  expect(brightness()).toBeGreaterThan(0.8)
  sword.wait = 25
  expect(brightness()).toBeLessThan(0.1)
  sword.wait = 0
  expect(brightness()).toBeGreaterThan(0.8)
})

it('turns the turbine with the listener and silences the entire room on pause and exit', async () => {
  const rate = 24_000
  const ctx = new OfflineAudioContext(2, rate * 4, rate)
  const mix = frostlineAudio(ctx, ctx.destination)
  const player = { p: { x: -3.35, y: 0, z: 25.5 }, v: { x: 0, y: 0, z: 0 }, warp: 0, dead: 0 }
  const look = { yaw: 0, pitch: 0 }
  const deck = { phase: 0, landing: 0, footstep: false }
  const update = () => mix.update(player, look, deck, [], undefined)
  update()
  const turn = ctx.suspend(1)
  const pause = ctx.suspend(2)
  const resume = ctx.suspend(2.5)
  const leave = ctx.suspend(3.5)
  const render = ctx.startRendering()
  await turn
  look.yaw = Math.PI
  update()
  await ctx.resume()
  await pause
  // The launch schedules a second chime. It must not leak into the menu.
  player.warp = 0.55
  update()
  mix.listen(false)
  await ctx.resume()
  await resume
  mix.listen(true)
  player.warp = 0
  update()
  await ctx.resume()
  await leave
  mix.stop()
  await ctx.resume()
  const result = await render
  function power(channel: number, from: number, to: number) {
    const data = result.getChannelData(channel).subarray(from * rate, to * rate)
    return data.reduce((sum, v) => sum + v * v, 0) / data.length
  }
  expect(power(0, 0.6, 1)).toBeGreaterThan(2 * power(1, 0.6, 1))
  expect(power(1, 1.6, 2)).toBeGreaterThan(2 * power(0, 1.6, 2))
  for (const ear of [0, 1]) {
    expect(power(ear, 2.3, 2.5)).toBeLessThan(1e-10)
    expect(power(ear, 3, 3.4)).toBeGreaterThan(1e-7)
    expect(power(ear, 3.6, 4)).toBe(0)
  }
})
