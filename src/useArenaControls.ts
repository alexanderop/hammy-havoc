import { inject, provide, reactive, watch, computed, type InjectionKey } from 'vue'
import { label, readControls, storageKey, actions, sections, type ActionId } from './arenaControls'

function createControls() {
  const settings = reactive(readControls(localStorage))
  const key = (id: ActionId) => label(settings.bindings[id].find(Boolean) ?? '')
  const keys = (id: ActionId) =>
    settings.bindings[id]
      .filter(Boolean)
      .map((code) => label(code))
      .join(' / ') || '—'
  const movement = computed(() => [key('forward'), key('left'), key('back'), key('right')].join(''))
  function hint(text: string) {
    return text.replaceAll(/\{(\w+)\}/g, (original: string, id: string) => {
      if (id === 'movement') return movement.value
      const action = actions.find((a) => a.id === id)
      if (!action) return original
      return id === 'fire' || id === 'swap' ? keys(action.id) : key(action.id)
    })
  }
  const guide = computed(() =>
    sections.flatMap((section) =>
      section.rows.map((row) => ({ id: row.id, name: row.name, keys: keys(row.id) })),
    ),
  )
  watch(settings, ({ look, ...controls }) => {
    localStorage.setItem('sensitivity', String(look))
    localStorage.setItem(storageKey, JSON.stringify(controls))
  })
  return { settings, key, keys, guide, movement, hint }
}
const controlsKey: InjectionKey<ReturnType<typeof createControls>> = Symbol('arena controls')
export function provideControls() {
  const controls = createControls()
  provide(controlsKey, controls)
  return controls
}
export function useArenaControls() {
  return inject(controlsKey, createControls, true)
}
