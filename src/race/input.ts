import { controls } from './simulation'

export function inputDevice() {
  const held = new Set<string>()
  const pointers = new Map<number, string>()
  let queued = false
  let shot = false
  let padUse = false
  function tap(code: string) {
    if (code === 'KeyE') queued = true
    if (code === 'Space' || code === 'Mouse') shot = true
  }
  function key(code: string, down: boolean) {
    if (down) {
      held.add(code)
      tap(code)
    } else held.delete(code)
  }
  function touch(event: PointerEvent, code: string) {
    if (event.currentTarget instanceof Element)
      event.currentTarget.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, code)
    tap(code)
  }
  function release(event: PointerEvent) {
    pointers.delete(event.pointerId)
  }
  function reset() {
    held.clear()
    pointers.clear()
    queued = false
    shot = false
  }
  function read() {
    const gamepad = navigator.getGamepads?.().find((g) => g?.mapping === 'standard')
    const axis = gamepad?.axes[0] ?? 0
    const down = (i: number) => !!gamepad?.buttons[i]?.pressed
    const keys = new Set([...held, ...pointers.values()])
    const input = controls()
    input.steer =
      keys.has('KeyA') || keys.has('ArrowLeft')
        ? -1
        : keys.has('KeyD') || keys.has('ArrowRight')
          ? 1
          : Math.abs(axis) > 0.13
            ? axis
            : 0
    input.gas = keys.has('KeyW') || keys.has('ArrowUp') || down(7) || down(0)
    input.brake = keys.has('KeyS') || keys.has('ArrowDown') || down(6)
    input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || down(5)
    input.fire = shot || keys.has('Space') || keys.has('Mouse') || down(2)
    // The host queues one press across two ticks. Holding a button must not spend the next item.
    const pressed = down(1)
    input.use = queued || (pressed && !padUse)
    padUse = pressed
    queued = false
    shot = false
    return { input, reverse: keys.has('KeyC') || down(4) }
  }
  return { key, touch, release, reset, read }
}
