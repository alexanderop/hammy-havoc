import { controls } from './simulation'

export function inputDevice() {
  const held = new Set<string>()
  const pointers = new Map<number, string>()
  let itemPresses = 0
  let usingItem = false
  let shot = false
  let driftTap = false
  let padUse = false
  let usingPad = false
  function tap(code: string) {
    if (code === 'ShiftLeft' || code === 'ShiftRight') driftTap = true
    if (code === 'KeyE') itemPresses = Math.min(2, itemPresses + 1)
    if (code === 'Space' || code === 'Mouse') shot = true
  }
  function key(code: string, down: boolean) {
    if (down) {
      usingPad = false
      held.add(code)
      tap(code)
    } else held.delete(code)
  }
  function touch(event: PointerEvent, code: string) {
    if (event.currentTarget instanceof Element)
      event.currentTarget.setPointerCapture(event.pointerId)
    usingPad = false
    pointers.set(event.pointerId, code)
    tap(code)
  }
  function release(event: PointerEvent) {
    pointers.delete(event.pointerId)
  }
  function reset() {
    held.clear()
    pointers.clear()
    itemPresses = 0
    usingItem = false
    shot = false
    driftTap = false
  }
  function read() {
    const gamepad = navigator.getGamepads?.().find((g) => g?.mapping === 'standard')
    const axis = gamepad?.axes[0] ?? 0
    const down = (i: number) => !!gamepad?.buttons[i]?.pressed
    if (!gamepad) usingPad = false
    else if (Math.abs(axis) > 0.13 || gamepad.buttons.some((button) => button.pressed))
      usingPad = true
    const keys = new Set([...held, ...pointers.values()])
    const input = controls()
    input.steer =
      keys.has('KeyA') || keys.has('ArrowLeft')
        ? -1
        : keys.has('KeyD') || keys.has('ArrowRight')
          ? 1
          : Math.abs(axis) > 0.13
            ? Math.sign(axis) * Math.min(1, (Math.abs(axis) - 0.13) / 0.82)
            : 0
    input.gas = keys.has('KeyW') || keys.has('ArrowUp') || down(7) || down(0)
    input.brake = keys.has('KeyS') || keys.has('ArrowDown') || down(6)
    input.drift = driftTap || keys.has('ShiftLeft') || keys.has('ShiftRight') || down(5)
    input.fire = shot || keys.has('Space') || keys.has('Mouse') || down(2)
    // The simulation needs a released tick between presses. Buffer up to
    // both slots so two fast taps never collapse into a single held button.
    const pressed = down(1)
    if (pressed && !padUse) tap('KeyE')
    padUse = pressed
    input.use = !usingItem && itemPresses > 0
    usingItem = input.use
    if (input.use) itemPresses--
    shot = false
    driftTap = false
    return { input, usingPad, reverse: keys.has('KeyC') || down(4) }
  }
  return { key, touch, release, reset, read }
}
