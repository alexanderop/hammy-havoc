import * as T from 'three'
import { equipmentModel } from './arsenal'
import { gear } from './equipment'
import { dispose } from './sculpt'
import { dropLife } from './sim/drops'
import type { Drop } from './arena'

function fallen(item: Drop) {
  const group = new T.Group()
  const prop = equipmentModel(item.slot.kind)
  prop.update(item.slot.ammo, 0, 0, 0)
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.52, 16),
    new T.MeshBasicMaterial({
      color: 0x100c27,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.scale.set(0.67, 1.52, 1)
  const glint = new T.Mesh(
    new T.RingGeometry(0.42, 0.46, 24),
    new T.MeshBasicMaterial({
      color: gear[item.slot.kind].color,
      transparent: true,
      depthWrite: false,
    }),
  )
  glint.rotation.x = -Math.PI / 2
  group.add(prop.model, shadow, glint)
  return {
    group,
    draw({ age, p, v, id }: Drop) {
      group.position.copy(p)
      const rolling = Math.min(0.64, age)
      const settled = Math.abs(v.y) < 0.6 && age > 0.4
      group.rotation.y = id * 2.4 + rolling * 4
      prop.model.rotation.set(
        Math.sin((rolling * Math.PI) / 0.64) * 1.7,
        0,
        Math.PI * (0.5 + 2 * (1 - rolling / 0.64) ** 2),
      )
      const scale = Math.min(1, (dropLife - age) * 3)
      prop.model.scale.setScalar(0.72 * scale)
      shadow.visible = glint.visible = settled
      shadow.position.y = -0.128
      glint.position.y = -0.115
      glint.material.opacity = scale * (0.55 + 0.25 * Math.sin(age * 5))
    },
  }
}

export class GroundGear {
  private live = new Map<number, ReturnType<typeof fallen>>()
  draw(scene: T.Scene, items: Drop[] = []) {
    for (const [id, model] of this.live) {
      if (items.some((item) => item.id === id)) continue
      scene.remove(model.group)
      dispose(model.group)
      this.live.delete(id)
    }
    for (const item of items) {
      let model = this.live.get(item.id)
      if (!model) {
        model = fallen(item)
        this.live.set(item.id, model)
        scene.add(model.group)
      }
      model.draw(item)
    }
  }
}
