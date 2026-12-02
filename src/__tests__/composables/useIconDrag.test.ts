import { describe, it, expect } from 'vitest'
import { effectScope } from 'vue'
import { ICON_LAYOUT_KEY, useIconDrag } from '@/composables/useIconDrag'

function memoryStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
    removeItem: (key: string) => void delete data[key],
  }
}

function setup(storage = memoryStorage()) {
  const scope = effectScope()
  const drag = scope.run(() => useIconDrag(storage))!
  const el = document.createElement('button')
  el.getBoundingClientRect = () => ({ left: 16, top: 48, width: 112, height: 100 }) as DOMRect
  return { drag, el, storage, scope }
}

function press(drag: ReturnType<typeof useIconDrag>, el: HTMLElement, from: [number, number], to: [number, number]) {
  const event = new PointerEvent('pointerdown', { clientX: from[0], clientY: from[1], button: 0 })
  Object.defineProperty(event, 'currentTarget', { value: el })
  drag.onPointerDown('README.md', event)
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: to[0], clientY: to[1] }))
  window.dispatchEvent(new PointerEvent('pointerup', { clientX: to[0], clientY: to[1] }))
}

describe('useIconDrag', () => {
  it('moves an icon, saves the spot and swallows the click that ends the drag', () => {
    const { drag, el, storage } = setup()
    press(drag, el, [50, 80], [250, 180])
    expect(drag.offsets.value['README.md']).toEqual({ x: 200, y: 100 })
    expect(JSON.parse(storage.data[ICON_LAYOUT_KEY])).toEqual({ 'README.md': { x: 200, y: 100 } })
    expect(drag.consumeDragClick()).toBe(true)
    expect(drag.consumeDragClick()).toBe(false)
  })

  it('treats a tiny wiggle as a click', () => {
    const { drag, el } = setup()
    press(drag, el, [50, 80], [52, 81])
    expect(drag.arranged.value).toBe(false)
    expect(drag.consumeDragClick()).toBe(false)
  })

  it('restores a saved arrangement and tidies it away', () => {
    const storage = memoryStorage({ [ICON_LAYOUT_KEY]: JSON.stringify({ 'README.md': { x: 10, y: 20 }, bad: { x: 'no' } }) })
    const { drag } = setup(storage)
    expect(drag.styleFor('README.md')).toEqual({ transform: 'translate(10px, 20px)' })
    expect(drag.offsets.value.bad).toBeUndefined()
    drag.tidy()
    expect(drag.arranged.value).toBe(false)
    expect(storage.data[ICON_LAYOUT_KEY]).toBeUndefined()
  })
})
