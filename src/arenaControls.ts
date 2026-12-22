import * as v from 'valibot'
import { integer } from './validation'
import { saved } from './savedSettings'

// Contexts are exclusive. A shared physical button is safe only when the
// actions can never run together (e.g. zoom and the offhand trigger).
const arena = ['solo', 'paired'] as const
const escort = ['damage', 'ability', 'escortPair'] as const
const foot = [...arena, ...escort] as const
const all = [...foot, 'ground', 'plane', 'mech'] as const
export type Context = (typeof all)[number]

function action<Id extends string>(
  id: Id,
  name: string,
  primary: string,
  alternate = '',
  contexts: readonly Context[] = all,
  command: string = primary,
) {
  return { id, name, primary, alternate, contexts, command }
}

// Commands are the same intent tokens used by the touch controls. Only
// desktop input passes through the binding table.
export const sections = [
  {
    name: 'Movement',
    rows: [
      action('forward', 'Move forward', 'KeyW'),
      action('back', 'Move back', 'KeyS'),
      action('left', 'Strafe left', 'KeyA'),
      action('right', 'Strafe right', 'KeyD'),
      action('crouch', 'Crouch / slide', 'ControlLeft', 'ControlRight', foot),
      action('jump', 'Jump / jetpack', 'Space'),
      action('dash', 'Dash / sprint / boost', 'ShiftLeft', 'ShiftRight'),
    ],
  },
  {
    name: 'Combat',
    rows: [
      action('fire', 'Fire', 'Mouse0', 'KeyJ', all, 'KeyJ'),
      action('aim', 'Aim', 'Mouse2', '', ['solo', 'damage'], 'Aim'),
      action('toggleZoom', 'Toggle zoom', 'KeyZ', 'Mouse1', ['solo', 'damage', 'ability']),
      action('altFire', 'Fire second weapon', 'Mouse2', 'KeyT', ['paired', 'escortPair'], 'KeyT'),
      action('swap', 'Switch weapon', 'KeyV', 'Wheel', arena, 'KeyQ'),
      action('slot1', 'Weapon slot 1', 'Digit1', '', arena, 'Slot1'),
      action('slot2', 'Weapon slot 2', 'Digit2', '', arena, 'Slot2'),
      action('reload', 'Reload', 'KeyR', '', foot),
      action('pair', 'Dual wield / stow', 'Digit5', '', foot, 'KeyX'),
      action('repulse', 'Repulsor', 'KeyC', '', arena, 'KeyL'),
      action('wall', 'Drop wall', 'Digit3', '', arena, 'KeyN'),
      action('drop', 'Throw objective / drop weapon', 'Digit4', '', arena, 'KeyU'),
      action('grapple', 'Grapple / release', 'KeyQ', 'Mouse4', arena, 'KeyF'),
      action('grenade', 'Throw grenade', 'KeyG', 'Mouse3', arena),
      action('changeBomb', 'Switch grenade', 'KeyN', '', arena, 'KeyH'),
      action('melee', 'Quick melee', 'KeyF', '', foot, 'KeyC'),
    ],
  },
  {
    name: 'Interaction',
    rows: [
      action('use', 'Interact / board / exit', 'KeyE'),
      action('ping', 'Team ping', 'KeyX', '', all, 'KeyP'),
      action('camera', 'Change camera', 'KeyH', '', foot, 'KeyV'),
      action('torch', 'Torch', 'KeyT', 'KeyO', arena, 'Torch'),
      action('dance', 'Dance', 'KeyB', '', foot),
      action('score', 'Scoreboard', 'Tab'),
      action('performance', 'Frame timing', 'F3'),
      action('pause', 'Pause', 'Escape'),
    ],
  },
  {
    name: 'Vehicles',
    rows: [
      action('seat', 'Switch seat', 'KeyQ', 'Wheel', ['ground']),
      action('roll', 'Kestrel roll', 'KeyQ', '', ['plane']),
      action('descend', 'Kestrel descend', 'KeyC', '', ['plane']),
      action('rocket', 'Kestrel rocket', 'Mouse2', '', ['plane'], 'Rocket'),
      action('dive', 'Crownwing dive', 'KeyC', 'Mouse2', ['mech']),
    ],
  },
  {
    name: 'Escort',
    rows: [
      action('ability', 'Barrier / aura', 'KeyY', 'Mouse2', ['ability', 'escortPair']),
      action('ultimate', 'Ultimate', 'KeyQ', '', escort),
      action('escortSwap', 'Switch gear', 'KeyG', 'Wheel', escort),
      action('tank', 'Choose Tank', 'Digit1', '', escort),
      action('damage', 'Choose Damage', 'Digit2', '', escort),
      action('support', 'Choose Support', 'Digit3', '', escort),
    ],
  },
  {
    name: 'Keyboard aiming',
    rows: [
      action('lookUp', 'Look up', 'ArrowUp'),
      action('lookDown', 'Look down', 'ArrowDown'),
      action('lookLeft', 'Look left', 'ArrowLeft'),
      action('lookRight', 'Look right', 'ArrowRight'),
    ],
  },
]
export type Action = (typeof sections)[number]['rows'][number]
export const actions = sections.flatMap<Action>((section) => section.rows)
export type ActionId = Action['id']
export type Preset = 'Gaming' | 'Standard'
export type Pair = [string, string]
export type Bindings = Record<ActionId, Pair>
export const storageKey = 'arenaControls.v3'
export const mouseStep = 0.000029
export const responseDefaults = {
  look: 25,
  aim: 100,
  sniper: 100,
  high: 100,
  dpi: 800,
  raw: true,
  invert: false,
  lowered: false,
  sniperHybrid: true,
  toggleAim: false,
  toggleCrouch: false,
  toggleSprint: false,
  autoSprint: false,
}
export function turnDistance(look: number, dpi: number) {
  return (2 * Math.PI * 2.54) / (mouseStep * look * dpi)
}

export function defaults(preset: Preset): Bindings {
  // SAFETY: ActionId is derived from this list, so every ID gets a pair.
  const result = Object.fromEntries(
    actions.map((a) => [a.id, [a.primary, a.alternate]]),
  ) as Bindings
  if (preset === 'Standard') {
    result['grenade'][1] = 'Mouse1'
    result['grapple'][1] = ''
    result['toggleZoom'][1] = ''
  }
  return result
}
const labels = {
  Mouse0: 'Left click',
  Mouse1: 'Middle click',
  Mouse2: 'Right click',
  Mouse3: 'Mouse 4',
  Mouse4: 'Mouse 5',
  Wheel: 'Wheel',
  WheelUp: 'Wheel up',
  WheelDown: 'Wheel down',
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  Escape: 'Esc',
  ControlLeft: 'Ctrl',
  ControlRight: 'Right Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Right Alt',
  ArrowUp: '↑',
  ArrowLeft: '←',
  ArrowDown: '↓',
  ArrowRight: '→',
  Backquote: '`',
  Minus: '−',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Backslash: '\\',
  Comma: ',',
  Period: '.',
  Slash: '/',
}
export function label(code: string) {
  if (Object.hasOwn(labels, code)) {
    // SAFETY: Only own keys of the label table reach this lookup.
    return labels[code as keyof typeof labels]
  }
  return code.replace(/^(Key|Digit)/, '') || '—'
}
// Right click belongs to the offhand when paired. Support can still
// switch auras with Y or its replacement without stowing the offhand.
function contexts(action: Action, code: string): readonly Context[] {
  if (action.id === 'ability' && code === 'Mouse2') return ['ability']
  // With a pair drawn, T fires the left hand. The other torch key still works.
  if (action.id === 'torch' && code === 'KeyT') return ['solo']
  return action.contexts
}
export function overlaps(a: string, b: string) {
  return (
    a === b || (a === 'Wheel' && b.startsWith('Wheel')) || (b === 'Wheel' && a.startsWith('Wheel'))
  )
}
export function conflicts(bindings: Bindings, action: Action, code: string) {
  return actions.filter(
    (a) =>
      a.id !== action.id &&
      contexts(a, code).some((c) => contexts(action, code).includes(c)) &&
      bindings[a.id].some((key) => overlaps(key, code)),
  )
}
export function lookup(bindings: Bindings, context: Context) {
  const map = new Map<string, string>()
  for (const a of actions) {
    for (const key of bindings[a.id]) {
      if (key && contexts(a, key).includes(context)) map.set(key, a.command)
    }
  }
  return map
}
export function validCode(code: string) {
  return /^(Key[A-Z]|Digit\d|F(?:[1-9]|1\d|2[0-4])|Mouse[0-4]|Wheel(Up|Down)?|Space|Tab|Arrow(Up|Down|Left|Right)|(?:Shift|Alt|Control)(?:Left|Right)|Numpad(?:\d|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal)|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Backslash|Comma|Period|Slash|Home|End|Insert|PageUp|PageDown|CapsLock|IntlBackslash)$/.test(
    code,
  )
}
const lookSensitivity = v.pipe(v.number(), v.minValue(1), v.maxValue(180))
const sensitivity = integer(20, 180)
const pairSchema = v.strictTuple([v.string(), v.string()])
const schema = v.pipe(
  v.string(),
  v.parseJson(),
  v.object({
    preset: v.picklist(['Standard', 'Gaming']),
    bindings: v.record(v.string(), pairSchema),
    look: v.optional(lookSensitivity),
    dpi: v.optional(integer(50, 64_000), 800),
    high: v.optional(sensitivity),
    sniperHybrid: v.optional(v.boolean(), true),
    toggleAim: v.optional(v.boolean(), false),
    toggleCrouch: v.optional(v.boolean(), false),
    toggleSprint: v.optional(v.boolean(), false),
    autoSprint: v.optional(v.boolean(), false),
    aim: sensitivity,
    sniper: sensitivity,
    invert: v.boolean(),
    raw: v.boolean(),
    lowered: v.optional(v.boolean(), false),
  }),
)
/** Actions that saved layouts from before they existed do not have. */
const later = new Set<ActionId>(['slot1', 'slot2', 'crouch', 'repulse', 'wall', 'drop'])
export function readControls(storage: Pick<Storage, 'getItem'>) {
  const current = storage.getItem(storageKey)
  const legacy = storage.getItem('arenaControls.v2')
  const oldLook = saved('sensitivity', storage)
  const base: ControlSettings = {
    ...responseDefaults,
    look: oldLook === 85 ? responseDefaults.look : oldLook,
    preset: 'Gaming',
    bindings: defaults('Gaming'),
  }
  const parsed = v.safeParse(schema, current ?? legacy ?? storage.getItem('arenaControls.v1'))
  if (!parsed.success) return base
  const { bindings, look, high, ...options } = parsed.output
  const restored = defaults(options.preset)
  const profile = {
    ...base,
    ...options,
    look: look ?? base.look,
    high: high ?? options.sniper,
    bindings: restored,
  }
  if (current === null) {
    // Migrate only intact presets. Keep a custom layout together, even across key swaps.
    const previous = defaults(options.preset)
    const v1 = legacy === null
    Object.assign(previous, {
      swap: [v1 ? 'KeyQ' : 'KeyN', 'Wheel'],
      wall: [v1 ? 'KeyN' : 'KeyQ', ''],
      pair: ['KeyX', ''],
      repulse: ['KeyL', ''],
      drop: ['KeyU', ''],
      camera: ['KeyV', ''],
      grapple: ['KeyF', previous.grapple[1]],
      changeBomb: ['KeyH', ''],
      melee: ['KeyC', ''],
      ping: ['KeyP', options.preset === 'Gaming' ? 'Mouse1' : ''],
      toggleZoom: ['KeyZ', ''],
    })
    if (
      actions.every(({ id }) => {
        const row = bindings[id]
        return row
          ? row[0] === previous[id][0] && row[1] === previous[id][1]
          : id === 'torch' || later.has(id)
      })
    )
      return profile
    Object.assign(restored, previous)
  }
  for (const action of actions) {
    const row = bindings[action.id]
    if (!row && (action.id === 'torch' || (current === null && later.has(action.id)))) continue
    if (!row || (row[0] && overlaps(row[0], row[1]))) return base
    if (action.id === 'pause' && row[0] !== 'Escape') return base
    for (const [index, code] of row.entries()) {
      if (!code || (action.id === 'pause' && index === 0)) continue
      if (!validCode(code)) return base
    }
    restored[action.id] = row
  }
  for (const action of actions) {
    if (bindings[action.id]) continue
    for (const [index, code] of restored[action.id].entries()) {
      if (code && conflicts(restored, action, code).length > 0) restored[action.id][index] = ''
    }
  }
  if (
    actions.some((a) =>
      restored[a.id].some((code) => code && conflicts(restored, a, code).length > 0),
    )
  )
    return base
  return profile
}
export type ControlSettings = typeof responseDefaults & {
  preset: Preset
  bindings: Bindings
}
export function lookScale(
  settings: ControlSettings,
  amount: number,
  power: number,
  sniper: boolean,
  focus = 0,
) {
  const multiplier =
    (sniper ? settings.sniper + (settings.high - settings.sniper) * focus : settings.aim) / 100
  return (settings.look * (1 + (multiplier - 1) * amount)) / power
}
